// @vitest-environment jsdom
import { resolve } from 'node:path'
import vue from '@vitejs/plugin-vue'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { build } from 'vite'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import FullMapleCombatEmbed from '../.vitepress/theme/maplestory/components/FullMapleCombatEmbed'
import type { MapleCombatController } from '../.vitepress/theme/maplestory/maplecombat-full/mount'
import type { DashboardData } from '../.vitepress/theme/maplestory/types'

type Calculator = typeof import('../.vitepress/theme/maplestory/maplecombat-full/mount')
  & typeof import('../.vitepress/theme/maplestory/maplecombat-full/stores/character')
  & typeof import('../.vitepress/theme/maplestory/maplecombat-full/stores/buffs')
  & typeof import('../.vitepress/theme/maplestory/maplecombat-full/stores/ui')
  & Pick<typeof import('vue'), 'nextTick'>

let calc: Calculator
const mountMapleCombat = vi.fn<Calculator['mountMapleCombat']>()
vi.mock('../.vitepress/theme/maplestory/maplecombat-full/mount', () => ({ mountMapleCombat }))

// 與 maplecombat-perf 一樣，在記憶體中編譯含別名與圖示 glob 的實際 Vue 元件。
beforeAll(async () => {
  const output = await build({
    configFile: false, logLevel: 'error', publicDir: false,
    resolve: { alias: { '@maplecombat': resolve('.vitepress/theme/maplestory/maplecombat-full') } },
    plugins: [vue(), {
      name: 'calculator-test-entry',
      enforce: 'pre',
      load: id => id.endsWith('maple-combat-lazy-mount.test.ts') ? `
        export { nextTick } from 'vue'
        export * from '@maplecombat/mount'
        export * from '@maplecombat/stores/character'
        export * from '@maplecombat/stores/buffs'
        export * from '@maplecombat/stores/ui'
      ` : null,
    }],
    build: {
      write: false, minify: false,
      lib: { entry: 'tests/maple-combat-lazy-mount.test.ts', name: 'calculator', formats: ['iife'] },
    },
  })
  const result = Array.isArray(output) ? output[0] : output
  if (!('output' in result)) throw new Error('Expected a single in-memory Vite build')
  calc = new Function(result.output[0].code + '\nreturn calculator')()
}, 20000)

const data = {
  ocid: 'lazy',
  basic: { character_class: '英雄', character_name: '測試' },
  equipment: { item_equipment: [
    { item_equipment_slot: '武器', item_name: '武器', item_total_option: { attack_power: '527' } },
    { item_equipment_slot: '戒指1', item_name: '規範戒指', special_ring_level: 4 },
  ] },
} as unknown as DashboardData

let host: HTMLElement
let controller: MapleCombatController | undefined
beforeEach(() => {
  localStorage.clear()
  host = document.body.appendChild(document.createElement('div'))
})

afterEach(() => {
  controller?.unmount()
  controller = undefined
  host.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('mounts only the initial tab and mode, then keeps visited panels and input state', async () => {
  controller = await calc.mountMapleCombat(host, { data, section: 'character', theme: 'light' })
  const root = host.shadowRoot!
  const ui = calc.useUiStore()
  // The shared component's document stylesheet does not cross this shadow boundary.
  expect(root.querySelector('style')!.textContent).toMatch(/\.liquid-segmented-fallback button\s*\{[^}]*background:\s*transparent/)
  // 相同角色在延後掛載前為 1,755 個元素、230 個 input。保留少量版面調整空間。
  expect(root.querySelectorAll('*').length).toBeLessThan(1100)
  expect(root.querySelectorAll('input').length).toBeLessThan(130)
  expect(root.querySelectorAll('.view-panel')).toHaveLength(1)
  expect(root.querySelector('#effStatsMode, .equipment-change-result, .weighted-analysis-view')).toBeNull()
  const main = root.querySelector<HTMLInputElement>('#baseMain')!
  main.value = '12345'
  main.dispatchEvent(new Event('input'))
  calc.useCharacterStore().copyCombatDataToEff()
  ui.calculatorMode = 'effStats'
  await calc.nextTick()
  const eff = root.querySelector<HTMLInputElement>('#effBaseMain')!
  expect(eff.value).toBe('12345')
  expect(root.querySelector<HTMLElement>('#calculatorMode')!.style.display).toBe('none')
  expect(root.querySelectorAll('#jobSearchInput')).toHaveLength(1)
  eff.value = '12888'
  eff.dispatchEvent(new Event('input'))
  ui.calculatorMode = 'calculator'
  await calc.nextTick()
  expect(root.querySelector('#baseMain')).toBe(main)
  expect(main.value).toBe('12345')

  controller.setSection('equipment')
  await calc.nextTick()
  const equipment = root.querySelector<HTMLInputElement>('#eqNewAtk')!
  expect(equipment.value).toBe('527')
  equipment.value = '640'
  equipment.dispatchEvent(new Event('input'))
  controller.setSection('weighted')
  await calc.nextTick()
  const weighted = root.querySelector<HTMLElement>('.weighted-analysis-view')!
  expect(weighted.style.display).toBe('')
  ui.activeView = 'equipmentChange'
  await calc.nextTick()
  expect(weighted.querySelector('.weighted-equipment-view')).not.toBeNull()

  controller.setSection('efficiency')
  await calc.nextTick()
  expect(root.querySelector('#equipmentEfficiencyResult')).not.toBeNull()
  expect(weighted.style.display).toBe('none')
  expect(weighted.querySelector('.weighted-efficiency-toolbar')).toBeNull()
  controller.setSection('weighted')
  await calc.nextTick()
  expect(root.querySelector('.weighted-analysis-view')).toBe(weighted)
  expect(weighted.querySelector('.weighted-equipment-view')).not.toBeNull()
  controller.setSection('equipment')
  await calc.nextTick()
  expect(root.querySelector('#eqNewAtk')).toBe(equipment)
  expect(equipment.value).toBe('640')
  controller.setSection('character')
  ui.calculatorMode = 'effStats'
  await calc.nextTick()
  expect(root.querySelector('#effBaseMain')).toBe(eff)
  expect(eff.value).toBe('12888')
})

it('hydrates API values, applies Buff changes and restores drafts with character panels absent', async () => {
  const onResultChange = vi.fn()
  controller = await calc.mountMapleCombat(host, { data, section: 'equipment', theme: 'dark', onResultChange })
  const root = host.shadowRoot!
  const store = calc.useCharacterStore()
  const buffs = calc.useBuffsStore()
  expect(root.querySelector('.character-input-view')).toBeNull()
  expect(store.selectedJobName).toBe('英雄')
  expect(store.fields).toMatchObject({ currentWeaponAtk: '527', eqOldAtk: '527', eqNewAtk: '527' })
  expect(buffs.preferredLevel('skill:規範戒指')).toBe(4)
  expect(buffs.apiDetectedBuffIdSet.has('skill:規範戒指')).toBe(true)
  store.setFieldsBatch({ baseMain: '12345', atk: '3210', eqNewAtk: '727', soulWeaponEnabled: true })
  buffs.setLevel('skill:無雙之力', 1)
  await calc.nextTick()
  expect(store.fields.soulWeaponEnabled).toBe(false)
  const baselinePower = store.powerValue(store.powerWithBuff)
  const projectedPower = store.powerValue(store.equipmentChangedPower)
  expect(baselinePower).toBeGreaterThan(0)
  expect(projectedPower).toBeGreaterThan(baselinePower)
  expect(onResultChange).toHaveBeenLastCalledWith(expect.objectContaining({ section: 'equipment', baselinePower, projectedPower }))

  controller.setSection('buffs')
  await calc.nextTick()
  expect(onResultChange).toHaveBeenLastCalledWith(expect.objectContaining({ section: 'buffs', projectedPower: baselinePower }))
  expect(calc.useUiStore().buffPanelOpen).toBe(true)
  calc.useUiStore().calculatorMode = 'effStats'
  store.setField('effBaseMain', '8333')
  controller.unmount()
  expect(root.childElementCount).toBe(0)
  controller = await calc.mountMapleCombat(host, { data, section: 'character', theme: 'light' })
  expect(root.querySelector('#calculatorMode')).toBeNull()
  expect(root.querySelector<HTMLInputElement>('#effBaseMain')!.value).toBe('8333')
  expect(calc.useCharacterStore().fields).toMatchObject({ baseMain: '12345', eqNewAtk: '727' })
  expect(calc.useBuffsStore().state['skill:無雙之力']).toBe(1)
})

it('paints the shell first, cancels pending frames and disposes a late controller after reopening', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  const app = createRoot(host)
  const onReadyChange = vi.fn()
  const props = { data, onReadyChange, onDirtyChange: vi.fn(), onResultChange: vi.fn() }
  const first = { unmount: vi.fn() } as unknown as MapleCombatController
  const second = { unmount: vi.fn(), setSection: vi.fn() } as unknown as MapleCombatController
  let finishMount!: (value: MapleCombatController) => void
  mountMapleCombat.mockReturnValueOnce(new Promise(resolve => { finishMount = resolve })).mockResolvedValueOnce(second)

  act(() => app.render(React.createElement(FullMapleCombatEmbed, { ...props, section: 'character' })))
  // Reserve the embedded host's 680px minimum height during the desktop opening animation.
  expect(host.querySelector('[role=status]')!.classList.contains('sm:min-h-[680px]')).toBe(true)
  vi.advanceTimersToNextFrame()
  expect(mountMapleCombat).not.toHaveBeenCalled()
  act(() => app.render(null))
  vi.advanceTimersToNextFrame()
  await vi.dynamicImportSettled()
  expect(mountMapleCombat).not.toHaveBeenCalled()

  act(() => app.render(React.createElement(FullMapleCombatEmbed, { ...props, section: 'character' })))
  vi.advanceTimersToNextFrame()
  act(() => app.render(React.createElement(FullMapleCombatEmbed, { ...props, section: 'equipment' })))
  vi.advanceTimersToNextFrame()
  await vi.dynamicImportSettled()
  expect(mountMapleCombat).toHaveBeenCalledExactlyOnceWith(expect.any(HTMLElement), expect.objectContaining({ section: 'equipment' }))
  act(() => app.render(null))
  act(() => app.render(React.createElement(FullMapleCombatEmbed, { ...props, section: 'buffs' })))
  await act(async () => {
    vi.advanceTimersToNextFrame()
    vi.advanceTimersToNextFrame()
    await vi.dynamicImportSettled()
  })
  expect(host.querySelector('[role=status]')).toBeNull()
  await act(async () => finishMount(first))
  expect(first.unmount).toHaveBeenCalledOnce()
  expect(onReadyChange.mock.calls.filter(([ready]) => ready)).toHaveLength(1)
  act(() => app.render(React.createElement(FullMapleCombatEmbed, { ...props, section: 'weighted' })))
  expect(second.setSection).toHaveBeenCalledWith('weighted')
  expect(mountMapleCombat).toHaveBeenCalledTimes(2)
  act(() => app.unmount())
  expect(second.unmount).toHaveBeenCalledOnce()
  expect(onReadyChange).toHaveBeenLastCalledWith(false)
})
