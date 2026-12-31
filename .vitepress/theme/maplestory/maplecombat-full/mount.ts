import { createApp, nextTick, ref, toRaw, watch, watchEffect, type App as VueApp } from 'vue'
import { createPinia, disposePinia, getActivePinia, setActivePinia } from 'pinia'
import type { DashboardData } from '../types'
import type {
  MapleCombatSection,
  MapleCombatSectionResult,
} from '../components/FullMapleCombatEmbed'
import App from './App.vue'
import { createMapleCombatAutoFill } from './autoFill'
import { useBuffsStore } from '@maplecombat/stores/buffs'
import { useCharacterStore } from '@maplecombat/stores/character'
import { useStateSlotsStore, type StateSlotId } from '@maplecombat/stores/stateSlots'
import { isScenarioField, isSharedField, isWeightedField } from '@maplecombat/stores/stateSlots'
import { useUiStore, type ViewKey } from '@maplecombat/stores/ui'
import { fieldDefById, fieldDefs } from '@maplecombat/constants/fields'
import { emptyBuffState } from '@maplecombat/core/buffs/delta'
import { applyDensity } from '@maplecombat/composables/useDensity'
import {
  bindCompactThemeHost,
  releaseCompactThemeHost,
  setCompactTheme,
  type CompactTheme,
} from '@maplecombat/composables/useTheme'
import {
  mapleCombatStorage,
  setMapleCombatStorageScope,
  unchanged,
} from '@maplecombat/services/storage'
import {
  configureEquipmentCatalog,
  currentEquipmentNewFields,
  currentEquipmentOldFields,
} from '@maplecombat/services/equipmentCatalog'
import { exportSaveData, parseImportedData } from '@maplecombat/services/saveData'

import segmentCss from '../../styles/liquid-segmented.css?inline'
import embedCss from './styles/embed-overrides.css?inline'

export interface MapleCombatMountOptions {
  data: DashboardData
  theme: CompactTheme
  section: MapleCombatSection
  onDirtyChange?: (dirty: boolean) => void
  onResultChange?: (result: MapleCombatSectionResult) => void
}

export interface MapleCombatController {
  resetFromCharacter(): string
  clearAll(): void
  exportBackup(): Promise<void>
  importBackup(file: File): Promise<void>
  setSection(section: MapleCombatSection): void
  setTheme(theme: CompactTheme): void
  unmount(): void
}

const INITIALIZED_KEY = 'holybearAutoFillVersion'
const AUTO_FILL_VERSION = '2026-08-23-v12'
const AUTO_FILL_SNAPSHOT_KEY = 'holybearAutoFillSnapshotV2'
const embeddedCss = embedCss + segmentCss

// 上游公式要求照遊戲「來源顯示」填入，Nexon API 並沒有提供這些完整拆分。
// v11 曾把可歸屬來源小計寫進這些欄位；升級時只清掉仍等於舊自動值的資料，
// 使用者已自行核對／修改的數字必須保留。
const GAME_TOOLTIP_FIELDS = [
  'baseMain', 'percentMain', 'noApplyMain', 'skillBaseMain', 'skillPercentMain',
  'baseSub', 'percentSub', 'noApplySub', 'skillBaseSub', 'skillPercentSub',
  'baseSubtwo', 'percentSubtwo', 'noApplySubtwo', 'skillBaseSubtwo', 'skillPercentSubtwo',
  'atk', 'percentAtk', 'noApplyAtk', 'skillAtk', 'skillPercentAtk',
  'dmg', 'skillDmg', 'bossDmg', 'skillBossDmg', 'critDmg', 'skillCritDmg',
  'effBaseMain', 'effPercentMain', 'effNoApplyMain',
  'effBaseSub', 'effPercentSub', 'effNoApplySub',
  'effBaseSubtwo', 'effPercentSubtwo', 'effNoApplySubtwo',
  'effAtk', 'effPercentAtk', 'effNoApplyAtk', 'effDmg', 'effBossDmg', 'effCritDmg',
] as const

interface AutoFillSnapshot {
  values: Record<string, string | boolean>
  buffLevels: Record<string, number>
  soulOrb?: { value: number; stat: string; fullSoul: boolean }
}

const sameValue = (left: unknown, right: unknown) => String(left ?? '') === String(right ?? '')

const autoFillValue = (id: string, value: unknown): string | boolean => {
  const field = fieldDefById[id]
  if (field?.kind === 'checkbox') return value === true || value === 'true'
  return String(value ?? '')
}

const readAutoFillSnapshot = (): AutoFillSnapshot | null => {
  try {
    const parsed = JSON.parse(mapleCombatStorage.getItem(AUTO_FILL_SNAPSHOT_KEY) || 'null')
    return parsed && typeof parsed === 'object' ? (parsed as AutoFillSnapshot) : null
  } catch {
    return null
  }
}

/**
 * 完整計算機只從 React lazy modal 呼叫；Pinia、原作者介面、CSS 與 Buff 圖片
 * 都留在此動態 chunk，避免增加楓之谷首頁或角色查詢的初次載入成本。
 */
export async function mountMapleCombat(
  host: HTMLElement,
  options: MapleCombatMountOptions,
): Promise<MapleCombatController> {
  const scope = options.data.ocid || options.data.basic.character_name || 'anonymous'
  setMapleCombatStorageScope(scope)
  configureEquipmentCatalog(options.data)
  applyDensity(host)
  bindCompactThemeHost(host, options.theme)

  const shadow = host.shadowRoot || host.attachShadow({ mode: 'open' })
  shadow.replaceChildren()
  const style = document.createElement('style')
  style.textContent = embeddedCss
  const root = document.createElement('div')
  root.id = 'app'
  shadow.append(style, root)

  const autoFill = createMapleCombatAutoFill(options.data)
  const previousPinia = getActivePinia()
  const pinia = createPinia()
  setActivePinia(pinia)
  const character = useCharacterStore(pinia)
  const buffs = useBuffsStore(pinia)
  const slots = useStateSlotsStore(pinia)
  const ui = useUiStore(pinia)
  const activeSection = ref(options.section)
  let lastResult: MapleCombatSectionResult | undefined
  let lastScenarioSlot: StateSlotId =
    slots.workspace.activeSlot === 'weighted' ? 'state1' : slots.workspace.activeSlot
  let lastWeightedView: ViewKey = 'characterInput'

  const publishResult = () => {
    let baselinePower = character.powerValue(character.powerNoBuff)
    let projectedPower = baselinePower
    let actualPercentChange: number | null = null

    const percentGain = (before: number, after: number) => {
      if (!Number.isFinite(before) || !Number.isFinite(after) || before <= 0) return null
      return (after / before - 1) * 100
    }

    if (activeSection.value === 'buffs' || activeSection.value === 'efficiency') {
      projectedPower = character.powerValue(character.powerWithBuff)
      actualPercentChange = percentGain(character.effOutputNoBuff, character.effOutputWithBuff)
    } else if (activeSection.value === 'equipment') {
      baselinePower = character.powerValue(character.powerWithBuff)
      projectedPower = character.powerValue(character.equipmentChangedPower)
      actualPercentChange = character.equipmentActualGain
    } else if (activeSection.value === 'weighted') {
      const summary = character.weightedSummary
      if (ui.activeView === 'characterInput') {
        projectedPower = summary.combatBuffPower
        actualPercentChange = summary.actualBuffGain
      } else if (ui.activeView === 'equipmentChange') {
        baselinePower = summary.combatBuffPower
        projectedPower = summary.equipmentChangedPower
        actualPercentChange = summary.equipmentActualGain
      }
    }

    const result = { section: activeSection.value, baselinePower, projectedPower, actualPercentChange }
    if (unchanged(result, lastResult)) return
    lastResult = result
    options.onResultChange?.(result)
  }

  const applyApiData = (force = false) => {
    const previous = readAutoFillSnapshot()
    const firstV2Merge = mapleCombatStorage.getItem(INITIALIZED_KEY) !== AUTO_FILL_VERSION
    const overwriteApiFields = force || firstV2Merge || !previous
    const workspace = structuredClone(toRaw(slots.workspace))
    const state1 = workspace.states.find((state) => state.id === 'state1') || workspace.states[0]
    if (!state1) return

    workspace.shared.selectedJob = autoFill.saveData.selectedJob
    workspace.shared.selectedJobName = autoFill.saveData.selectedJobName
    workspace.shared.effSelectedJob = autoFill.saveData.effSelectedJob

    if (firstV2Merge && previous) {
      GAME_TOOLTIP_FIELDS.forEach((id) => {
        const previousValue = previous.values?.[id]
        if (previousValue === undefined) return
        const target = isSharedField(id)
          ? workspace.shared.values
          : isScenarioField(id)
            ? state1.values
            : workspace.weighted.values
        if (sameValue(target[id], previousValue)) target[id] = fieldDefById[id]?.default ?? ''
      })
    }

    const snapshotValues: Record<string, string | boolean> = {}
    autoFill.autoFilledFields.forEach((id) => {
      const next = autoFillValue(id, autoFill.saveData.values[id])
      snapshotValues[id] = next
      const target = isSharedField(id)
        ? workspace.shared.values
        : isScenarioField(id)
          ? state1.values
          : workspace.weighted.values
      const current = target[id]
      const previousValue = previous?.values?.[id]
      const isStillAutoFilled = previousValue !== undefined && sameValue(current, previousValue)
      const isEmptyOrDefault = current === undefined || sameValue(current, fieldDefById[id]?.default)
      if (overwriteApiFields || isStillAutoFilled || isEmptyOrDefault) target[id] = next
    })

    // 「原裝備」永遠代表上方所選的現役裝備；每次開啟／重新帶入時都以
    // 最新 API 覆蓋左欄。右側新裝備與其他手動情境仍照原本邏輯保留。
    Object.entries(currentEquipmentOldFields()).forEach(([id, value]) => {
      const next = autoFillValue(id, value)
      snapshotValues[id] = next
      const target = isSharedField(id)
        ? workspace.shared.values
        : isScenarioField(id)
          ? state1.values
          : workspace.weighted.values
      target[id] = next
    })

    const newEquipmentFields = currentEquipmentNewFields()
    const newEquipmentIsEmpty = Object.keys(newEquipmentFields).every((id) => {
      const target = isSharedField(id)
        ? workspace.shared.values
        : isScenarioField(id)
          ? state1.values
          : workspace.weighted.values
      return target[id] === undefined || sameValue(target[id], fieldDefById[id]?.default)
    })
    Object.entries(newEquipmentFields).forEach(([id, value]) => {
      const next = autoFillValue(id, value)
      const target = isSharedField(id)
        ? workspace.shared.values
        : isScenarioField(id)
          ? state1.values
          : workspace.weighted.values
      const previousValue = previous?.values?.[id]
      const isStillAutoFilled = previousValue !== undefined && sameValue(target[id], previousValue)
      if (force || newEquipmentIsEmpty || isStillAutoFilled) target[id] = next
      snapshotValues[id] = next
    })

    const apiBuffState = autoFill.saveData.buffState
    const currentBuffState = overwriteApiFields
      ? apiBuffState
        ? JSON.parse(JSON.stringify(apiBuffState))
        : buffs.collectState()
      : state1.buffState
        ? JSON.parse(JSON.stringify(state1.buffState))
      : apiBuffState
        ? JSON.parse(JSON.stringify(apiBuffState))
        : buffs.collectState()
    const snapshotBuffLevels: Record<string, number> = {}
    if (apiBuffState) {
      autoFill.autoFilledBuffIds.forEach((id) => {
        const next = Number(apiBuffState.levels[id]) || 0
        snapshotBuffLevels[id] = next
        const current = Number(currentBuffState.levels[id]) || 0
        const previousValue = previous?.buffLevels?.[id]
        if (overwriteApiFields || previousValue === undefined || current === previousValue) {
          currentBuffState.levels[id] = next
        }
      })
      if (autoFill.soulOrbFromApi) {
        const nextSoul = { ...apiBuffState.soulOrb }
        const currentSoul = currentBuffState.soulOrb
        const isStillAutoFilled = previous?.soulOrb && JSON.stringify(currentSoul) === JSON.stringify(previous.soulOrb)
        if (overwriteApiFields || !previous?.soulOrb || isStillAutoFilled) currentBuffState.soulOrb = nextSoul
      }
      currentBuffState.apiDetectedBuffIds = [...(apiBuffState.apiDetectedBuffIds || [])]
      state1.buffState = currentBuffState
      // v10 修正舊版把上游預設當成角色現況的問題。只在版本遷移時清理其餘
      // 情境的假定 Buff；同版重新帶入仍保留使用者自己建立的情境。
      if (firstV2Merge) {
        workspace.states.forEach((state) => {
          state.buffState = JSON.parse(JSON.stringify(apiBuffState))
        })
      }
    }

    slots.importWorkspace(workspace)
    character.reloadWorkspaceSlot()
    Object.entries(autoFill.preferredBuffLevels).forEach(([id, level]) => {
      buffs.rememberPreferredLevel(id, level)
    })
    if (firstV2Merge) mapleCombatStorage.setItem(INITIALIZED_KEY, AUTO_FILL_VERSION)
    const snapshot = JSON.stringify({
      values: snapshotValues,
      buffLevels: snapshotBuffLevels,
      soulOrb: autoFill.soulOrbFromApi && apiBuffState ? apiBuffState.soulOrb : undefined,
    } satisfies AutoFillSnapshot)
    if (mapleCombatStorage.getItem(AUTO_FILL_SNAPSHOT_KEY) !== snapshot) {
      mapleCombatStorage.setItem(AUTO_FILL_SNAPSHOT_KEY, snapshot)
    }
  }

  applyApiData()

  const clearAll = () => {
    const workspace = structuredClone(toRaw(slots.workspace))
    const emptyLevels = emptyBuffState(buffs.table)
    const emptyState = {
      master: true,
      levels: emptyLevels,
      soulOrb: { value: 0, stat: 'percentStr', fullSoul: false },
      combatCorrections: { mentor: false, empress: false, genesis: false },
    }

    fieldDefs.forEach((field) => {
      if (isSharedField(field.id)) workspace.shared.values[field.id] = field.default
      else if (isWeightedField(field.id)) workspace.weighted.values[field.id] = field.default
    })
    workspace.states.forEach((state) => {
      fieldDefs.forEach((field) => {
        if (isScenarioField(field.id)) state.values[field.id] = field.default
      })
      state.buffState = JSON.parse(JSON.stringify(emptyState))
    })
    slots.importWorkspace(workspace)
    character.reloadWorkspaceSlot()
    options.onDirtyChange?.(true)
    publishResult()
  }

  const setSection = (section: MapleCombatSection) => {
    activeSection.value = section
    host.dataset.calculatorSection = section
    if (section === 'weighted') {
      if (slots.workspace.activeSlot !== 'weighted') {
        lastScenarioSlot = slots.workspace.activeSlot
        character.activateWorkspaceSlot('weighted')
        ui.activeView = lastWeightedView
      }
      publishResult()
      return
    }
    if (slots.workspace.activeSlot === 'weighted') {
      lastWeightedView = ui.activeView
      character.activateWorkspaceSlot(lastScenarioSlot)
    }
    if (section === 'equipment') ui.activeView = 'equipmentChange'
    else if (section === 'efficiency') ui.activeView = 'valueConversion'
    else ui.activeView = 'characterInput'
    if (section === 'buffs') ui.buffPanelOpen = true
    publishResult()
  }
  setSection(options.section)

  const app: VueApp = createApp(App)
  app.use(pinia)
  app.mount(root)
  await nextTick()

  slots.flush()
  const baselineFields = { ...character.fields }
  const baselineBuffs = buffs.collectState()
  const baselineWorkspace = structuredClone(toRaw(slots.workspace))
  const stopDirtyWatch = watch(
    () => !unchanged(character.fields, baselineFields)
      || !unchanged(slots.workspace, baselineWorkspace)
      || !unchanged(buffs.collectState(), baselineBuffs),
    (dirty) => options.onDirtyChange?.(dirty),
    { flush: 'post', immediate: true },
  )
  const stopResultWatch = watchEffect(publishResult, { flush: 'post' })

  const flush = () => {
    // 同一事件內卸載時，Buff 的 Vue watcher 可能仍在佇列中。
    slots.saveBuffForActive(buffs.collectState())
    slots.flush()
  }
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') flush()
  }
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', onVisibilityChange)

  return {
    resetFromCharacter() {
      applyApiData(true)
      options.onDirtyChange?.(true)
      publishResult()
      return autoFill.summary
    },
    clearAll,
    async exportBackup() {
      await exportSaveData(character.collectSaveData())
    },
    async importBackup(file) {
      const contents = await file.text()
      character.applySaveData(parseImportedData(contents))
      await nextTick()
      options.onDirtyChange?.(true)
      publishResult()
    },
    setSection,
    setTheme(theme) {
      setCompactTheme(theme)
    },
    unmount() {
      stopDirtyWatch()
      stopResultWatch()
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      flush()
      app.unmount()
      disposePinia(pinia)
      if (getActivePinia() === pinia) setActivePinia(previousPinia)
      releaseCompactThemeHost(host)
      shadow.replaceChildren()
    },
  }
}
