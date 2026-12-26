import { defineStore } from 'pinia'
import { computed, reactive, ref } from 'vue'
import { mapleCombatStorage } from '@maplecombat/services/storage'
import { fieldDefs, fieldDefById } from '@maplecombat/constants/fields'
import { hydrateField, persistField, runStorageMigrations, getStoredString } from './persist'
import { useBuffsStore } from './buffs'
import { getDefaultJobByCategory, getJobByName, getJobStatLabelsByName } from '@maplecombat/data/jobs'
import { weaponDatabase, zeroWeaponDatabase } from '@maplecombat/data/weapons'
import { parseFamSources } from '@maplecombat/core/familiar'
import { applySoulWeaponBonuses } from '@maplecombat/core/soulWeapon'
import type { BuffDelta, FieldValues, JobCategory, PowerResult, WeaponSetKey } from '@maplecombat/core/types'
import {
  calculatePower,
  powerValue,
  resolveCombatFormulaInputs,
  type CombatPowerContext,
} from '@maplecombat/core/combatPower'
import { calculateEquipmentOutput, resolveActualFormulaInputs } from '@maplecombat/core/actualDamage'
import {
  getEquipmentActualDelta,
  getEquipmentDelta,
  type EquipmentFamSources,
} from '@maplecombat/core/equipmentDelta'
import {
  calculateCombatWeaponAttackBasis,
  calculateWeaponCorrectionValue,
  resolveWeaponDataKey,
  runWeaponCorrection,
  type WeaponCorrectionInput,
} from '@maplecombat/core/weaponCorrection'
import {
  getCombatBuffDelta,
  getEffBuffDelta,
  getEffBuffIgnoreFactor,
  type BuffComputeContext,
} from '@maplecombat/core/buffs/delta'
import {
  calculateWeightedSummary,
  prepareWeightedMetrics,
  prepareWeightedSlots,
  weightMetrics,
} from '@maplecombat/core/weightedStates'
import { normalizeSavedData, type SaveDataV1 } from '@maplecombat/services/saveData'
import { isWeightedField, useStateSlotsStore, type WorkspaceSlotId } from './stateSlots'

// 戰鬥力資料 ↔ 實戰資料 欄位對應
const combatToEffFieldMap: Record<string, string> = {
  baseMain: 'effBaseMain',
  percentMain: 'effPercentMain',
  noApplyMain: 'effNoApplyMain',
  baseSub: 'effBaseSub',
  percentSub: 'effPercentSub',
  noApplySub: 'effNoApplySub',
  includeSecondSub: 'effIncludeSecondSub',
  baseSubtwo: 'effBaseSubtwo',
  percentSubtwo: 'effPercentSubtwo',
  noApplySubtwo: 'effNoApplySubtwo',
  atk: 'effAtk',
  percentAtk: 'effPercentAtk',
  noApplyAtk: 'effNoApplyAtk',
  dmg: 'effDmg',
  bossDmg: 'effBossDmg',
  critDmg: 'effCritDmg',
  famFinal: 'effFamFinal',
  adjDAHP: 'effBaseHP',
}

// 舊版無 workspace 的 JSON 不含這些欄位；匯入時缺少代表使用預設空值，不能沿用目前畫面殘值。
const fieldsAddedAfterLegacySaveFormats = new Set([
  'adjEventCritDmg',
  'adjBarrierMainStat',
  'adjBarrierSubStat',
  'adjBarrierAtk',
  'adjBarrierMainStatPercent',
  'soulWeaponEnabled',
  'soulWeaponGrade',
  'soulWeaponLevel',
  'soulWeaponPowerIncrease',
  'soulWeaponOptionStat',
  'soulWeaponOptionValue',
])

// 換算偏好、塔戒與換裝欄位不參與角色本身的戰力或實戰公式。
const formulaFields = fieldDefs.filter(({ kind, id }) =>
  kind !== 'checkbox' && !isWeightedField(id) && !id.startsWith('towerRing'),
)
const equipmentFields = fieldDefs.filter(({ id }) => id.startsWith('eqOld') || id.startsWith('eqNew'))

export const useCharacterStore = defineStore('character', () => {
  const buffs = useBuffsStore()
  const slots = useStateSlotsStore()

  runStorageMigrations()

  // ── 欄位狀態（值保持原始字串：空字串 ≠ 0 的語意） ──
  const fields = reactive<Record<string, string | boolean>>({})
  fieldDefs.forEach((def) => {
    fields[def.id] = hydrateField(def)
  })

  // ── 職業狀態 ──
  const savedJobName = getStoredString('selectedJobName', '')
  const savedJobCategory = getStoredString('selectedJob', 'normal')
  const startupJob = getJobByName(savedJobName) || getDefaultJobByCategory(savedJobCategory)
  const selectedJobName = ref(startupJob.name)
  const selectedJob = ref<JobCategory>(startupJob.category)
  const effSelectedJob = ref<JobCategory>(startupJob.category)

  const isZeroJob = computed(() => selectedJobName.value === '神之子')
  const isRuinFinalJob = computed(
    () => selectedJob.value === 'da' || selectedJobName.value === '惡魔殺手',
  )
  const includeSecondSub = computed(
    () => selectedJob.value === 'xenon' || selectedJob.value === 'dual',
  )
  const statLabels = computed(() => getJobStatLabelsByName(selectedJobName.value))

  const str = (id: string) => String(fields[id] ?? '')
  const num = (id: string) => +String(fields[id] ?? '') || 0

  // ── 武器攻擊校正 ──
  const weaponCorrectionInput = computed<WeaponCorrectionInput>(() => ({
    weaponSet: str('weaponSet'),
    flameLevel: parseInt(str('flameLevel')) || 0,
    scrollAtk: parseInt(str('scrollAtk')) || 0,
    starCount: parseInt(str('starCount')) || 0,
    currentWeaponAtk: parseInt(str('currentWeaponAtk')) || 0,
    jobCategory: selectedJob.value,
    isZeroJob: isZeroJob.value,
  }))
  const weaponCorrection = computed(() => runWeaponCorrection(weaponCorrectionInput.value))
  const combatSoulOrbWeaponAtk = computed(() =>
    calculateCombatWeaponAttackBasis(weaponCorrectionInput.value, buffs.combatCorrections),
  )
  const weaponSetData = computed(() => {
    const db = isZeroJob.value ? zeroWeaponDatabase : weaponDatabase
    return db[(db[str('weaponSet') as WeaponSetKey] ? str('weaponSet') : 'fortune') as WeaponSetKey]
  })

  // ── 計算輸入（欄位數值 + 衍生的 adjWeaponAtk/baseAtk） ──
  const numericFields = computed<FieldValues>(() => {
    const out: FieldValues = {}
    for (const { id } of formulaFields) out[id] = num(id)
    out.adjWeaponAtk = weaponCorrection.value.correction
    out.baseAtk = weaponCorrection.value.baseAtk
    return applySoulWeaponBonuses(out, fields, statLabels.value, selectedJob.value)
  })

  function combatCtx(useBuff: boolean): CombatPowerContext {
    const wIn = weaponCorrectionInput.value
    const resolvedKey = resolveWeaponDataKey(wIn)
    return {
      jobCategory: selectedJob.value,
      jobName: selectedJobName.value,
      weaponSet: str('weaponSet'),
      genesisFinalChecked: fields.genesisFinalCheck === true,
      useBuff,
      combatCorrections: { ...buffs.combatCorrections },
      overseasGenesisAtkDelta:
        calculateWeaponCorrectionValue('genesis', wIn) -
        calculateWeaponCorrectionValue(resolvedKey, wIn),
      xenonPowerCoefficientRaw: str('adjXenonPowerCoefficient'),
      daPowerCoefficientRaw: str('adjDAPowerCoefficient'),
      famFinalSources: parseFamSources(str('famFinalSources')),
    }
  }

  // 實戰公式 context：帶入實戰萌獸終傷逐條來源（空時退回 overseasFamMult）。
  function effCtx(ignoreFactor: number) {
    return {
      effJob: effSelectedJob.value,
      ignoreFactor,
      effFamFinalSources: parseFamSources(str('effFamFinalSources')),
    }
  }

  function buffCtx(mode: 'combat' | 'eff'): BuffComputeContext {
    return {
      job: mode === 'combat' ? selectedJob.value : effSelectedJob.value,
      statLabels: statLabels.value,
      currentWeaponAtk: num('currentWeaponAtk'),
      combatWeaponAtk: combatSoulOrbWeaponAtk.value,
      soulOrb: buffs.soulOrb,
      apiDetectedBuffIds: buffs.apiDetectedBuffIdSet,
    }
  }

  // ── Buff delta ──
  const combatBuffDelta = computed<BuffDelta>(() =>
    getCombatBuffDelta(buffs.table, buffs.state, buffCtx('combat')),
  )
  const effBuffDelta = computed<BuffDelta>(() =>
    getEffBuffDelta(buffs.table, buffs.state, buffCtx('eff')),
  )
  const effIgnoreFactor = computed(() =>
    getEffBuffIgnoreFactor(buffs.table, buffs.state, buffs.soulOrb),
  )

  // ── 戰鬥力 / 實戰輸出 ──
  function computePower(useBuff: boolean, delta: FieldValues = {}): PowerResult {
    return calculatePower(
      numericFields.value,
      combatCtx(useBuff),
      delta,
      useBuff ? combatBuffDelta.value : {},
    )
  }

  function computeEffOutput(useBuff: boolean, delta: FieldValues = {}): number {
    return calculateEquipmentOutput(
      numericFields.value,
      effCtx(useBuff ? effIgnoreFactor.value : 1),
      delta,
      useBuff ? effBuffDelta.value : {},
    )
  }

  const powerNoBuff = computed(() => computePower(false))
  const powerWithBuff = computed(() => computePower(true))
  const effOutputNoBuff = computed(() => computeEffOutput(false))
  const effOutputWithBuff = computed(() => computeEffOutput(true))

  // ── 數值預覽：直接取正式公式採用的校正後中間值 ──
  const combatPreviewNoBuff = computed(() =>
    resolveCombatFormulaInputs(numericFields.value, combatCtx(false)),
  )
  const combatPreviewWithBuff = computed(() =>
    resolveCombatFormulaInputs(numericFields.value, combatCtx(true), {}, combatBuffDelta.value),
  )
  const effPreviewNoBuff = computed(() => resolveActualFormulaInputs(numericFields.value, effCtx(1)))
  const effPreviewWithBuff = computed(() =>
    resolveActualFormulaInputs(
      numericFields.value,
      effCtx(effIgnoreFactor.value),
      {},
      effBuffDelta.value,
    ),
  )

  // ── 裝備變更 ──
  const equipmentCombatFamSources = computed<EquipmentFamSources>(() => ({
    base: parseFamSources(str('famFinalSources')),
    old: parseFamSources(str('eqOldFamFinalSources')),
    new: parseFamSources(str('eqNewFamFinalSources')),
  }))
  const equipmentActualFamSources = computed<EquipmentFamSources>(() => ({
    base: parseFamSources(str('effFamFinalSources')),
    old: parseFamSources(str('eqOldFamFinalSources')),
    new: parseFamSources(str('eqNewFamFinalSources')),
  }))
  const equipmentInputs = computed(() => {
    const out = { ...numericFields.value }
    for (const { id } of equipmentFields) out[id] = num(id)
    return out
  })
  const equipmentDelta = computed(() =>
    getEquipmentDelta(equipmentInputs.value, selectedJob.value, equipmentCombatFamSources.value),
  )
  // 換裝前後必須沿用相同的 Buff 情境，否則上方已勾選 Buff，
  // 換裝後戰力卻仍會停在未套用 Buff 的數值。
  const equipmentChangedPower = computed(() => computePower(true, equipmentDelta.value))
  const equipmentActualGain = computed<number | null>(() => {
    const baseOutput = computeEffOutput(true)
    if (!baseOutput || baseOutput <= 0 || !isFinite(baseOutput)) return null
    const changedOutput = computeEffOutput(
      true,
      getEquipmentActualDelta(
        equipmentInputs.value,
        selectedJob.value,
        equipmentActualFamSources.value,
      ),
    )
    if (!isFinite(changedOutput)) return null
    return ((changedOutput - baseOutput) / baseOutput) * 100
  })

  // 摘要與換算共用五情境。權重只在最後一步讀取，調整占比時沿用各情境結果。
  const weightedSlots = computed(() => prepareWeightedSlots(slots.workspace, buffs.table))
  const weightedSummary = computed(() =>
    calculateWeightedSummary(slots.workspace, buffs.table, weightedSlots.value),
  )
  const metricGains = computed(() =>
    prepareWeightedMetrics(slots.workspace, weightedSlots.value, fields.effShowCombatGain === true),
  )
  const weightedMetrics = computed(() =>
    weightMetrics(metricGains.value, weightedSummary.value.effectiveWeights),
  )

  // ── 欄位操作 ──
  function updateField(id: string, value: string | boolean, batch: boolean): boolean {
    if (!fieldDefById[id] || fields[id] === value) return false
    fields[id] = value
    persistField(id, value)
    slots.saveField(id, value, batch)
    if (id === 'weaponSet') handleWeaponChange(true)
    return true
  }

  function setField(id: string, value: string | boolean): void {
    updateField(id, value, false)
  }

  function setFieldsBatch(values: Record<string, string | boolean>): void {
    let changed = false
    for (const [id, value] of Object.entries(values)) {
      if (updateField(id, value, true)) changed = true
    }
    if (changed) slots.persist()
  }

  /** weaponSet 連動：回填卷軸/星力預設、同步創世終傷勾選 */
  function handleWeaponChange(shouldResetDefaults: boolean): void {
    const db = isZeroJob.value ? zeroWeaponDatabase : weaponDatabase
    let setKey = str('weaponSet')
    if (!db[setKey as WeaponSetKey]) {
      setKey = 'fortune'
      fields.weaponSet = setKey
      persistField('weaponSet', setKey)
      slots.saveField('weaponSet', setKey)
    }
    const setData = db[setKey as WeaponSetKey]
    if (shouldResetDefaults) {
      setField('scrollAtk', String(setData.defaultScroll))
      if (setData.hideSubFields) setField('starCount', '22')
    }
    syncGenesisFinalFromWeaponSet()
  }

  function syncGenesisFinalFromWeaponSet(): void {
    const setKey = str('weaponSet')
    const shouldApply = setKey === 'fortune' || setKey === 'fortune2' || setKey === 'genesis'
    setField('genesisFinalCheck', shouldApply)
  }

  // ── 職業切換 ──
  function persistJob(name: string, category: string): void {
    const keys = { selectedJob: category, selectedJobName: name, effSelectedJob: category }
    for (const [id, value] of Object.entries(keys)) {
      if (mapleCombatStorage.getItem(id) !== value) mapleCombatStorage.setItem(id, value)
    }
  }

  function selectJobByName(jobName: string, options: { category?: string } = {}): void {
    const job = getJobByName(jobName) || getDefaultJobByCategory(options.category || 'normal')
    selectedJob.value = job.category
    selectedJobName.value = job.name
    effSelectedJob.value = job.category
    persistJob(job.name, job.category)
    slots.saveSharedJob({
      selectedJob: job.category,
      selectedJobName: job.name,
      effSelectedJob: job.category,
    })
    syncGenesisFinalFromWeaponSet()
  }

  // ── 跨模式複製 ──
  function copyMappedFields(fieldMap: Record<string, string>): void {
    setFieldsBatch(Object.fromEntries(
      Object.entries(fieldMap).map(([srcId, destId]) => [destId, fields[srcId]]),
    ))
  }

  function copyCombatDataToEff(): void {
    copyMappedFields(combatToEffFieldMap)
  }

  function copyEffDataToCombat(): void {
    const reversed = Object.fromEntries(
      Object.entries(combatToEffFieldMap).map(([combatId, effId]) => [effId, combatId]),
    )
    copyMappedFields(reversed)
  }

  // ── 匯出/匯入 ──
  function collectSaveData(): SaveDataV1 {
    slots.saveRuntimeSnapshot(
      fields,
      {
        selectedJob: selectedJob.value,
        selectedJobName: selectedJobName.value,
        effSelectedJob: effSelectedJob.value,
      },
      buffs.collectState(),
    )
    const values: Record<string, unknown> = {}
    fieldDefs.forEach((def) => {
      values[def.id] = fields[def.id]
    })
    return {
      app: 'maplecombat',
      version: 2,
      savedAt: new Date().toISOString(),
      selectedJob: selectedJob.value,
      selectedJobName: selectedJobName.value,
      effSelectedJob: effSelectedJob.value,
      values,
      buffState: buffs.collectState(),
      workspace: slots.exportWorkspace(),
    }
  }

  function applySaveData(raw: unknown): void {
    const saveData = normalizeSavedData(raw)

    if (saveData.workspace && slots.importWorkspace(saveData.workspace)) {
      applyWorkspaceSlot(slots.workspace.activeSlot)
      return
    }

    fieldDefs.forEach((def) => {
      if (!Object.prototype.hasOwnProperty.call(saveData.values, def.id)) {
        if (fieldsAddedAfterLegacySaveFormats.has(def.id)) {
          fields[def.id] = def.default
          persistField(def.id, def.default)
        }
        return
      }
      const value = saveData.values[def.id]
      if (def.kind === 'checkbox') {
        const checked = value === true || value === 'true'
        fields[def.id] = checked
        persistField(def.id, checked)
      } else if (def.kind === 'select') {
        if (!def.options || !def.options.includes(String(value))) return
        fields[def.id] = String(value)
        persistField(def.id, String(value))
      } else {
        fields[def.id] = String(value ?? '')
        persistField(def.id, fields[def.id])
      }
    })

    const job = saveData.selectedJob || 'normal'
    const savedJobByName = getJobByName(saveData.selectedJobName)
    const importJob = savedJobByName || getDefaultJobByCategory(job)
    selectJobByName(importJob.name)

    if (saveData.buffState) {
      buffs.applyState(saveData.buffState)
    }

    handleWeaponChange(false)
    slots.saveRuntimeSnapshot(
      fields,
      {
        selectedJob: selectedJob.value,
        selectedJobName: selectedJobName.value,
        effSelectedJob: effSelectedJob.value,
      },
      buffs.collectState(),
    )
  }

  function coerceWorkspaceField(id: string, value: string | boolean): string | boolean {
    const def = fieldDefById[id]
    if (!def) return value
    if (def.kind === 'checkbox') return value === true || value === 'true'
    if (def.kind === 'select' && def.options && !def.options.includes(String(value))) return def.default
    return String(value ?? '')
  }

  function applyWorkspaceSlot(slot: WorkspaceSlotId): void {
    const values = slots.snapshotValues(slot)
    fieldDefs.forEach((def) => {
      const value = coerceWorkspaceField(def.id, values[def.id] ?? def.default)
      if (fields[def.id] === value) return
      fields[def.id] = value
      persistField(def.id, value)
    })

    const job =
      getJobByName(slots.workspace.shared.selectedJobName) ||
      getDefaultJobByCategory(slots.workspace.shared.selectedJob)
    selectedJob.value = job.category
    selectedJobName.value = job.name
    effSelectedJob.value = job.category
    persistJob(job.name, job.category)

    if (slot !== 'weighted') {
      const state = slots.workspace.states.find((entry) => entry.id === slot)
      if (state?.buffState) buffs.applyState(state.buffState)
      else {
        buffs.resetDefaults()
        buffs.applyState({ master: true, levels: {}, soulOrb: { value: 0, stat: 'percentStr' } })
      }
    }

    handleWeaponChange(false)
  }

  function activateWorkspaceSlot(slot: WorkspaceSlotId): void {
    if (slot === slots.workspace.activeSlot) {
      slots.flush()
      return
    }
    slots.saveRuntimeSnapshot(
      fields,
      {
        selectedJob: selectedJob.value,
        selectedJobName: selectedJobName.value,
        effSelectedJob: effSelectedJob.value,
      },
      buffs.collectState(),
    )
    slots.setActiveSlot(slot)
    applyWorkspaceSlot(slot)
    slots.flush()
  }

  function reloadWorkspaceSlot(slot: WorkspaceSlotId = slots.workspace.activeSlot): void {
    applyWorkspaceSlot(slot)
  }

  slots.ensureInitialized(
    fields,
    {
      selectedJob: selectedJob.value,
      selectedJobName: selectedJobName.value,
      effSelectedJob: effSelectedJob.value,
    },
    buffs.collectState(),
  )
  applyWorkspaceSlot(slots.workspace.activeSlot)

  return {
    fields,
    selectedJob,
    selectedJobName,
    effSelectedJob,
    isZeroJob,
    isRuinFinalJob,
    includeSecondSub,
    statLabels,
    weaponCorrection,
    combatSoulOrbWeaponAtk,
    weaponSetData,
    numericFields,
    combatBuffDelta,
    effBuffDelta,
    effIgnoreFactor,
    powerNoBuff,
    powerWithBuff,
    effOutputNoBuff,
    effOutputWithBuff,
    combatPreviewNoBuff,
    combatPreviewWithBuff,
    effPreviewNoBuff,
    effPreviewWithBuff,
    equipmentDelta,
    equipmentChangedPower,
    equipmentActualGain,
    weightedSummary,
    weightedMetrics,
    computePower,
    computeEffOutput,
    setField,
    setFieldsBatch,
    selectJobByName,
    copyCombatDataToEff,
    copyEffDataToCombat,
    collectSaveData,
    applySaveData,
    activateWorkspaceSlot,
    reloadWorkspaceSlot,
    powerValue,
  }
})
