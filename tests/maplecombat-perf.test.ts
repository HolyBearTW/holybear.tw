// @vitest-environment jsdom
import { resolve } from 'node:path'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { DashboardData } from '../.vitepress/theme/maplestory/types'

type Calculator = typeof import('../.vitepress/theme/maplestory/maplecombat-full/mount')
  & typeof import('../.vitepress/theme/maplestory/maplecombat-full/stores/character')
  & typeof import('../.vitepress/theme/maplestory/maplecombat-full/stores/stateSlots')
  & typeof import('../.vitepress/theme/maplestory/maplecombat-full/stores/buffs')
  & typeof import('../.vitepress/theme/maplestory/maplecombat-full/services/equipmentCatalog')
  & typeof import('../.vitepress/theme/maplestory/maplecombat-full/core/weightedStates')
  & Pick<typeof import('vue'), 'nextTick'>
  & Pick<typeof import('pinia'), 'createPinia' | 'setActivePinia'>

let calc: Calculator
// @maplecombat 與圖示 glob 只在 VitePress 中設定。以相同別名在記憶體編譯實際 Vue 元件。
beforeAll(async () => {
  const output = await build({
    configFile: false, logLevel: 'error', publicDir: false,
    resolve: { alias: { '@maplecombat': resolve('.vitepress/theme/maplestory/maplecombat-full') } },
    plugins: [vue(), {
      name: 'calculator-test-entry',
      enforce: 'pre',
      load: id => id.endsWith('maplecombat-perf.test.ts') ? `
        export { nextTick } from 'vue'
        export { createPinia, setActivePinia } from 'pinia'
        export * from '@maplecombat/mount'
        export * from '@maplecombat/stores/character'
        export * from '@maplecombat/stores/stateSlots'
        export * from '@maplecombat/stores/buffs'
        export * from '@maplecombat/services/equipmentCatalog'
        export * from '@maplecombat/core/weightedStates'
      ` : null,
    }],
    build: {
      write: false, minify: false,
      lib: { entry: 'tests/maplecombat-perf.test.ts', name: 'calculator', formats: ['iife'] },
    },
  })
  const result = Array.isArray(output) ? output[0] : output
  if (!('output' in result)) throw new Error('Expected a single in-memory Vite build')
  const { code } = result.output[0]
  calc = new Function(code + '\nreturn calculator')()
}, 20000)

beforeEach(() => {
  localStorage.clear()
  calc.setActivePinia(calc.createPinia())
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const data = {
  ocid: 'test',
  basic: { character_class: '英雄', character_name: 'test' },
  equipment: { item_equipment: [
    { item_equipment_slot: '武器', item_name: '武器', item_total_option: { attack_power: '527' } },
    { item_equipment_slot: '帽子', item_name: '帽子', item_total_option: { str: '124' } },
  ] },
} as unknown as DashboardData

const actual = {
  effBaseMain: '12345', effPercentMain: '329.75', effBaseSub: '1289', effBaseSubtwo: '1098',
  effAtk: '4321', effPercentAtk: '101', effDmg: '89', effBossDmg: '312.5', effCritDmg: '101.2',
  effIgnoreDefense: '96.37', effFamFinal: '44', effFamFinalSources: '20,20,2,2', effBaseHP: '421010',
}

const workspaceKey = 'holybear:maplecombat:test:mapleCombatCompactWorkspaceV1'
const saved = () => JSON.parse(localStorage.getItem(workspaceKey)!)

it('coalesces initial API merge, the equipment selector and scenario changes', async () => {
  const writes = vi.spyOn(Storage.prototype, 'setItem')
  const workspaceWrites = () => writes.mock.calls.filter(([key]) => key === workspaceKey).length
  const onResultChange = vi.fn()
  const onDirtyChange = vi.fn()
  const controller = await calc.mountMapleCombat(document.createElement('div'), {
    data, section: 'character', theme: 'dark', onResultChange, onDirtyChange,
  })
  const store = calc.useCharacterStore()
  expect(workspaceWrites()).toBe(1)
  expect(writes.mock.calls.length).toBeLessThan(100)
  expect(onDirtyChange).toHaveBeenLastCalledWith(false)
  writes.mockClear()
  const stringify = vi.spyOn(JSON, 'stringify')
  calc.selectedEquipmentKey.value = '帽子-1'
  await calc.nextTick()
  expect(workspaceWrites()).toBe(1)
  expect(writes).toHaveBeenCalledTimes(6) // 部位鍵、左右各兩個有變動的欄位、工作區
  expect(stringify.mock.calls.filter(([v]) => v?.states && v?.weighted)).toHaveLength(1)
  expect(saved().weighted.values).toMatchObject({ eqOldBaseMain: '124', eqNewBaseMain: '124' })
  expect(onDirtyChange).toHaveBeenLastCalledWith(true)
  expect(onResultChange).toHaveBeenCalledTimes(1)
  writes.mockClear()
  store.activateWorkspaceSlot('state2')
  await calc.nextTick()
  expect(workspaceWrites()).toBe(1)
  expect(writes.mock.calls.length).toBeLessThan(10)
  controller.unmount()
})

it('writes all 38 changed equipment keys once and skips an unchanged batch', () => {
  const store = calc.useCharacterStore()
  calc.configureEquipmentCatalog(data)
  const values = { ...calc.currentEquipmentOldFields(), ...calc.currentEquipmentNewFields() }
  expect(Object.keys(values)).toHaveLength(38)
  store.setFieldsBatch(Object.fromEntries(Object.keys(values).map(id => [id, '777'])))
  const writes = vi.spyOn(Storage.prototype, 'setItem')
  calc.applySelectedEquipment(store.setFieldsBatch)
  expect(writes.mock.calls.filter(([key]) => key.endsWith('WorkspaceV1'))).toHaveLength(1)
  expect(writes).toHaveBeenCalledTimes(39)
  const persisted = JSON.parse(writes.mock.calls[38][1])
  expect(persisted.version).toBe(1)
  expect(persisted.weighted.values).toMatchObject(values)
  for (const [key, value] of Object.entries(values)) {
    expect(store.fields[key]).toBe(value)
    expect(writes.mock.calls.some(([id, v]) => id.endsWith(':' + key) && v === value)).toBe(true)
  }
  writes.mockClear()
  calc.applySelectedEquipment(store.setFieldsBatch)
  expect(writes).not.toHaveBeenCalled()
})

it('keeps power live, debounces typing and flushes synchronously on switch, hide and teardown', async () => {
  vi.useFakeTimers()
  const controller = await calc.mountMapleCombat(document.createElement('div'), {
    data, section: 'character', theme: 'light',
  })
  const store = calc.useCharacterStore()
  store.setFieldsBatch({ atk: '2222', baseMain: '1000' })
  const writes = vi.spyOn(Storage.prototype, 'setItem')
  const before = store.powerNoBuff
  store.setField('baseMain', '112')
  vi.advanceTimersByTime(100)
  store.setField('baseMain', '1123')
  vi.advanceTimersByTime(149)
  expect(store.powerNoBuff).not.toEqual(before)
  expect(saved().shared.values.baseMain).toBe('1000')
  vi.advanceTimersByTime(1)
  expect(writes.mock.calls.filter(([key]) => key === workspaceKey)).toHaveLength(1)
  expect(saved().shared.values.baseMain).toBe('1123')

  store.setField('effBaseMain', '6789')
  store.activateWorkspaceSlot('state2')
  expect(saved().activeSlot).toBe('state2')
  expect(saved().states[0].values.effBaseMain).toBe('6789')
  store.setField('effBaseMain', '321')
  window.dispatchEvent(new Event('pagehide'))
  expect(saved().states[1].values.effBaseMain).toBe('321')
  store.setField('baseMain', '456')
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  document.dispatchEvent(new Event('visibilitychange'))
  expect(saved().shared.values.baseMain).toBe('456')
  store.setField('baseMain', '987')
  calc.useBuffsStore().setSoulOrbValue(17)
  controller.unmount()
  expect(saved().states[1].buffState.soulOrb.value).toBe(17)
  expect(saved().shared.values.baseMain).toBe('987')

  const other = await calc.mountMapleCombat(document.createElement('div'), {
    data: { ...data, ocid: 'other' }, section: 'character', theme: 'light',
  })
  vi.advanceTimersByTime(200)
  expect(calc.useCharacterStore().fields.baseMain).not.toBe('987')
  expect(saved().shared.values.baseMain).toBe('987')
  other.unmount()
  const restored = await calc.mountMapleCombat(document.createElement('div'), {
    data, section: 'character', theme: 'light',
  })
  expect(calc.useCharacterStore().fields.baseMain).toBe('987')
  expect(calc.useCharacterStore().fields.effBaseMain).toBe('321')
  expect(calc.useBuffsStore().soulOrb.value).toBe(17)
  restored.unmount()
})

it('pauses conversion while hidden and restores the latest results and local controls', async () => {
  const host = document.body.appendChild(document.createElement('div'))
  const controller = await calc.mountMapleCombat(host, { data, section: 'character', theme: 'light' })
  const root = host.shadowRoot!
  const store = calc.useCharacterStore()
  const output = vi.spyOn(store, 'computeEffOutput')
  store.setFieldsBatch(actual)
  await calc.nextTick()
  expect(output).not.toHaveBeenCalled()
  controller.setSection('efficiency')
  await calc.nextTick()
  expect(output).toHaveBeenCalledTimes(14)
  const panel = root.querySelector<HTMLDetailsElement>('#effCustomPanel')!
  panel.open = true
  panel.dispatchEvent(new Event('toggle'))
  const ring = '#towerRingSection input[type=checkbox]'
  root.querySelector<HTMLInputElement>(ring)!.click()
  store.setField('effSelectedMetric1', 'critDmg')
  await calc.nextTick()
  expect(root.querySelector<HTMLInputElement>(ring)!.checked).toBe(true)
  const before = root.querySelector('#equipmentEfficiencyTable')!.textContent
  controller.setSection('character')
  await calc.nextTick()
  output.mockClear()
  const preferred = vi.spyOn(calc.useBuffsStore(), 'preferredLevel')
  store.setField('effAtk', '1234')
  store.setField('towerRingTotalSharePercent', '62')
  await calc.nextTick()
  expect(output).not.toHaveBeenCalled()
  expect(preferred.mock.calls.some(([id]) => id === 'skill:規範戒指')).toBe(false)
  controller.setSection('efficiency')
  await calc.nextTick()
  expect(output).toHaveBeenCalledTimes(14)
  expect(root.querySelector('#equipmentEfficiencyTable')!.textContent).not.toBe(before)
  expect(root.querySelector<HTMLDetailsElement>('#effCustomPanel')!.open).toBe(true)
  expect(root.querySelector<HTMLInputElement>(ring)!.checked).toBe(true)
  expect(root.querySelector('[data-panel-index="1"]')?.getAttribute('data-metric-key')).toBe('critDmg')
  expect(preferred.mock.calls.some(([id]) => id === 'skill:規範戒指')).toBe(true)
  controller.unmount()
  host.remove()
})

// 6dacbf8c 原公式的五情境結果，保留每個數值的完整精度。
const golden = {
  xenon: {
    currentPower: {"type":"range","high":188929157,"low":214119712},
    combatBuffPower: 701981319.457114, combatBuffGain: 227.84525670252816,
    actualBuffGain: 184.31590081367085, equipmentChangedPower: 729285916.1281533,
    equipmentBattleGain: 3.8915154052301824, equipmentActualGain: 5.560801465241529,
    metrics: [
      [0.007692723165062225, 0.008350740895265704],
      [0.2181640455674641, 0.2153105740354559],
      [0.001756554312135041, 0.0018567821500072587],
      [0.001756554312135041, 0.0018567821500072587],
      [0.02395940081755205, 0.04270591603144856],
      [0.001756554312135041, 0.0018567821500072587],
      [0.001756554312135041, 0.0018567821500072587],
      [0.020604382081370477, 0.02228136540084676],
      [0.001756554312135041, 0.0018567821500072587],
      [0.011205831789327858, 0.012064277584880772],
      [0.26272782846639675, 0.2802978747638314],
      [0.057544547933917466, 0.057129276259584374],
      [0.3030068789601736, 0.30865394557022896],
      [0.14781966001479635, 0.13774105064156605],
      [0.14781966001479635, 0.13774105064156605],
      [0.3888024883359407, 0.36941262380693735],
      [0.10297302836491246, 0],
    ],
  },
  normal: {
    currentPower: {"type":"single","value":289705269},
    combatBuffPower: 960053848.0514632, combatBuffGain: 231.38984712475602,
    actualBuffGain: 183.93007916161162, equipmentChangedPower: 999118840.851665,
    equipmentBattleGain: 4.071302779945553, equipmentActualGain: 5.677616570919406,
    metrics: [
      [0.00800136721455704, 0.008960133323244463],
      [0.22691784180903632, 0.22884553390783768],
      [0.0018270357633670298, 0.0019899476141619185],
      [0.0004567589408433079, 0.0004974758920423649],
      [0.006230191953054477, 0.01094480652287778],
      [0.0004567589408433079, 0.0004974758920423649],
      [0.00845812615539602, 0.009457617962121754],
      [0.23314803376209256, 0.23979032601389078],
      [0.057544547933923225, 0.055447156856898515],
      [0.3030068789601742, 0.3064227298840052],
      [0.14781966001480765, 0.14367815637985354],
      [0.14781966001480765, 0.14367815637985354],
      [0.3888024883359379, 0.3694126339248673],
      [0.1029730283649112, 0],
    ],
  },
  da: {
    currentPower: {"type":"range","high":51590461,"low":45520995},
    combatBuffPower: 142066751.13118064, combatBuffGain: 212.09061034623835,
    actualBuffGain: 178.3272786378751, equipmentChangedPower: 144856608.91927347,
    equipmentBattleGain: 1.9639617798919011, equipmentActualGain: 3.6496226937723204,
    metrics: [
      [0.002122637847439624, 0.0023955485944823713],
      [0.07429232466007997, 0.06767302531442258],
      [0, 0.0005988080916585325],
      [0.0028714627552701446, 0.0036250455486974593],
      [0.036190975298696415, 0.05996165642275021],
      [0.002653297309289624, 0.002620221675432545],
      [0.0028714627552701446, 0.0036250455486974593],
      [0.036190975298696415, 0.05996165642275021],
      [0.05754454793391503, 0.05712926145791352],
      [0.30300687896016953, 0.3086538073945437],
      [0.1478196600148082, 0.13774098006535682],
      [0.1478196600148082, 0.13774098006535682],
      [0.3888024883359231, 0.36941272296299876],
      [0.1029730283649145, 0],
    ],
  },
  dual: {
    currentPower: {"type":"single","value":308275495},
    combatBuffPower: 985949862.049445, combatBuffGain: 219.8275172826971,
    actualBuffGain: 178.70550480674908, equipmentChangedPower: 1026491870.4762866,
    equipmentBattleGain: 4.11211612679185, equipmentActualGain: 5.716622311625841,
    metrics: [
      [0.007952846705983877, 0.008052906317660279],
      [0.22984143359680465, 0.23152117376101855],
      [0.0018505751497336711, 0.0020132429140953386],
      [0.0005007058277973513, 0.0006967228686941717],
      [0.0063104612605969085, 0.011518629748957124],
      [0.0004626437874439499, 0.0005033238059116531],
      [0.0004626437874439499, 0.0005033238059116531],
      [0.005426811626598616, 0.005536412792944386],
      [0.0004626437874439499, 0.0005033238059116531],
      [0.008916196321201176, 0.009252954122988991],
      [0.2415787064839801, 0.24857614310762896],
      [0.05754454793392087, 0.05712929471533201],
      [0.30300687896017503, 0.30865390701094386],
      [0.147819660014813, 0.13774104316573704],
      [0.147819660014813, 0.13774104316573704],
      [0.3888024883359364, 0.3694126189475936],
      [0.10297302836491434, 0],
    ],
  },
}

it('matches pre-optimization summary and each actual/combat gain exactly', () => {
  calc.useCharacterStore()
  const buffs = calc.useBuffsStore()
  const stateSlots = calc.useStateSlotsStore()
  stateSlots.flush()
  const workspace = stateSlots.exportWorkspace()
  Object.assign(workspace.shared.values, {
    baseMain: '11357', baseSub: '2144', baseSubtwo: '999', percentMain: '313.2', atk: '4329',
    percentAtk: '96.5', dmg: '83', critDmg: '97.7', bossDmg: '339', currentWeaponAtk: '891',
    famFinal: '44', famFinalSources: '20,20,2,2', adjDAHP: '432345', soulWeaponEnabled: true,
    soulWeaponLevel: '83', soulWeaponOptionStat: 'ignoreDefense', soulWeaponOptionValue: '12.5',
  })
  Object.assign(workspace.weighted.values, {
    eqNewAtk: '135', eqOldAtk: '83', eqNewPercentMain: '13', eqNewIgnoreDefense: '15',
    eqNewFamFinalSources: '25', eqOldFamFinalSources: '20', effUnitAtk: '2.75',
  })
  workspace.states.forEach((s, i) => {
    workspace.weighted.weights[s.id] = [11.3, 4, 21.7, 24, 38.1][i]
    Object.assign(s.values, actual, { effAtk: String(3921 + i * 99) })
    s.buffState = buffs.collectState()
    s.buffState.soulOrb.value = 3 * i
    s.buffState.levels['skill:規範戒指'] = i
  })
  for (const [job, name] of [['xenon','傑諾'], ['normal','神之子'], ['da','惡魔復仇者'], ['dual','影武者']] as const) {
    Object.assign(workspace.shared, { selectedJob: job, selectedJobName: name, effSelectedJob: job })
    const { slots, ...summary } = calc.calculateWeightedSummary(workspace, buffs.table)
    const metrics = calc.buildWeightedMetrics(workspace, buffs.table, true)
    const { metrics: expected, ...totals } = golden[job]
    expect(slots).toHaveLength(5)
    expect(summary).toEqual({
      ...totals,
      effectiveWeights: {"state1":11.402623612512615,"state2":4.036326942482341,"state3":21.8970736629667,"state4":24.217961654894047,"state5":38.4460141271443},
      usedFallbackWeights: false,
    })
    expect(metrics.map(m => [m.gain, m.combatGain])).toEqual(expected)
    stateSlots.importWorkspace(workspace)
    const store = calc.useCharacterStore()
    store.setField('effShowCombatGain', true)
    expect(store.weightedSummary).toEqual({ ...summary, slots })
    expect(store.weightedMetrics).toEqual(metrics)
    stateSlots.flush()
  }
})

it('reuses the five scenario calculations on weight changes and ignores invalid zero-weight slots', () => {
  const store = calc.useCharacterStore()
  const slots = calc.useStateSlotsStore()
  store.setFieldsBatch({ ...actual, baseMain: '12500', atk: '4210' })
  const results = store.weightedSummary.slots
  const metrics = store.weightedMetrics
  expect(metrics.every(m => Number.isFinite(m.gain))).toBe(true)
  slots.setWeight('state2', 50)
  expect(store.weightedMetrics.every(m => Number.isNaN(m.gain))).toBe(true)
  slots.setWeight('state2', 0)
  slots.setWeight('state1', 0)
  expect(store.weightedSummary.usedFallbackWeights).toBe(true)
  expect(store.weightedMetrics).toEqual(metrics)
  store.weightedSummary.slots.forEach((slot, i) => {
    expect(slot.fields).toBe(results[i].fields)
    expect(slot.powerWithBuff).toBe(results[i].powerWithBuff)
  })
  slots.flush()
})
