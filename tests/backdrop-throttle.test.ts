// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import {
  cancelBackdropFrame, getBackdropActivity, requestBackdropFrame,
  subscribeBackdropActivity, useBackdropActivity,
} from '../.vitepress/theme/background/backdropThrottle'

const idle = { modalOpen: false, resultPage: false, scrolling: false, targetFps: 60, paused: false }
const scope = () => {
  const owner = effectScope()
  owner.run(useBackdropActivity)
  return owner
}
const cleanup: (() => void)[] = []

afterEach(() => {
  vi.unstubAllGlobals()
  cleanup.splice(0).forEach(stop => stop())
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

it('is safe to read and subscribe during SSR', () => {
  vi.stubGlobal('window', undefined)
  vi.stubGlobal('document', undefined)
  const notify = vi.fn()
  subscribeBackdropActivity(notify)()
  expect(notify).toHaveBeenCalledWith(idle)
  expect(getBackdropActivity()).toEqual(idle)
})

it('tracks mounted overlays and native dialog open state independently', async () => {
  document.body.innerHTML = '<dialog class="maple-tools-dialog"></dialog>'
  const dialog = document.querySelector('dialog')!
  const notify = vi.fn()
  cleanup.push(subscribeBackdropActivity(notify))
  expect(getBackdropActivity()).toEqual(idle)
  dialog.open = true
  await Promise.resolve()
  expect(notify).toHaveBeenLastCalledWith({ ...idle, modalOpen: true, paused: true })
  expect(document.documentElement.classList.contains('hb-backdrop-paused')).toBe(true)
  const overlay = document.createElement('div')
  overlay.className = 'maple-ui-modal'
  document.body.append(overlay)
  dialog.open = false
  await Promise.resolve()
  expect(getBackdropActivity().paused).toBe(true)
  overlay.hidden = true
  await Promise.resolve()
  expect(getBackdropActivity()).toEqual(idle)
  overlay.hidden = false
  await Promise.resolve()
  expect(getBackdropActivity().paused).toBe(true)
  overlay.remove()
  await Promise.resolve()
  expect(document.documentElement.classList.contains('hb-backdrop-paused')).toBe(false)
  expect(getBackdropActivity()).toEqual(idle)
})

it('keeps the backdrop moving behind search but pauses for a second modal', async () => {
  cleanup.push(subscribeBackdropActivity(vi.fn()))
  document.body.innerHTML = '<section class="fuwari-search-panel" role="dialog" aria-modal="true"></section>'
  await Promise.resolve()
  expect(getBackdropActivity()).toEqual(idle)
  expect(document.documentElement.classList.contains('hb-backdrop-paused')).toBe(false)

  document.body.insertAdjacentHTML('beforeend', '<section role="dialog" aria-modal="true"></section>')
  await Promise.resolve()
  expect(getBackdropActivity()).toMatchObject({ modalOpen: true, paused: true })
  expect(document.documentElement.classList.contains('hb-backdrop-paused')).toBe(true)

  document.body.lastElementChild!.remove()
  await Promise.resolve()
  expect(getBackdropActivity()).toEqual(idle)
  expect(document.documentElement.classList.contains('hb-backdrop-paused')).toBe(false)
})

it('keeps the backdrop live behind the theme picker dialog for instant preview', async () => {
  cleanup.push(subscribeBackdropActivity(vi.fn()))
  document.body.innerHTML = '<dialog class="hb-picker" open></dialog>'
  await Promise.resolve()
  expect(getBackdropActivity()).toEqual(idle)
  expect(document.documentElement.classList.contains('hb-backdrop-paused')).toBe(false)
})

it('caps result pages to 30 fps without pausing during scroll and resets when leaving results', async () => {
  const main = document.createElement('main')
  document.body.append(main)
  cleanup.push(subscribeBackdropActivity(vi.fn()))
  window.dispatchEvent(new Event('scroll'))
  expect(getBackdropActivity()).toEqual(idle)
  main.dataset.mapleResult = 'true'
  await Promise.resolve()
  expect(getBackdropActivity()).toEqual({ ...idle, resultPage: true, targetFps: 30 })
  window.dispatchEvent(new Event('scroll'))
  expect(getBackdropActivity()).toEqual({ ...idle, resultPage: true, targetFps: 30, paused: false })
  expect(document.documentElement.classList.contains('hb-backdrop-paused')).toBe(false)
  delete main.dataset.mapleResult
  await Promise.resolve()
  expect(getBackdropActivity()).toEqual(idle)
})

it('pauses on modal open on result pages and restores 30 fps when closed', async () => {
  document.body.innerHTML = '<main data-maple-result="true"></main>'
  cleanup.push(subscribeBackdropActivity(vi.fn()))
  window.dispatchEvent(new Event('scroll'))
  const wrapper = document.createElement('div')
  wrapper.innerHTML = '<section role="dialog" aria-modal="true"></section>'
  document.body.append(wrapper)
  await Promise.resolve()
  expect(getBackdropActivity()).toMatchObject({ scrolling: false, modalOpen: true, paused: true })
  expect(document.documentElement.classList.contains('hb-backdrop-paused')).toBe(true)
  wrapper.remove()
  await Promise.resolve()
  expect(getBackdropActivity()).toMatchObject({ resultPage: true, targetFps: 30, paused: false })
  expect(document.documentElement.classList.contains('hb-backdrop-paused')).toBe(false)
})

it.each([60, 120, 144])('renders at native %i Hz outside results and 30 fps throughout result scrolling, pausing only for dialogs', async hz => {
  let frame: FrameRequestCallback | undefined
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { frame = cb; return 1 })
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => { frame = undefined })
  cleanup.push(subscribeBackdropActivity(vi.fn()))
  let draws = 0
  const draw = () => {
    draws++
    requestBackdropFrame(draw)
  }
  requestBackdropFrame(draw)
  for (let i = 0; i < hz; i++) frame!(i * 1000 / hz)
  expect(draws).toBe(hz)
  document.body.innerHTML = '<main data-maple-result="true"></main><dialog></dialog>'
  await Promise.resolve()
  for (let i = 0; i < hz; i++) frame!(1000 + i * 1000 / hz)
  expect(draws).toBe(hz + 30)
  draws = 0
  for (let i = 0; i < hz; i++) {
    window.dispatchEvent(new Event('scroll'))
    const tick = frame!
    frame = undefined
    tick(2000 + i * 1000 / hz)
    expect(draws).toBe(1 + Math.floor(i * 30 / hz))
  }
  const dialog = document.querySelector('dialog')!
  dialog.open = true
  await Promise.resolve()
  window.dispatchEvent(new Event('scroll'))
  expect(frame).toBeUndefined()
  const cancelled = vi.fn()
  cancelBackdropFrame(requestBackdropFrame(cancelled))
  expect(frame).toBeUndefined()
  dialog.open = false
  await Promise.resolve()
  window.dispatchEvent(new Event('scroll'))
  frame!(3000)
  expect(draws).toBe(31)
  expect(cancelled).not.toHaveBeenCalled()
})

it('shares a single observer without scroll listeners and disposes pending work with the last owner', async () => {
  document.body.innerHTML = '<main data-maple-result="true"></main><dialog></dialog>'
  const dialog = document.querySelector('dialog')!
  const observe = vi.spyOn(MutationObserver.prototype, 'observe')
  const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect')
  const add = vi.spyOn(window, 'addEventListener')
  const first = scope()
  const second = scope()
  cleanup.push(() => first.stop(), () => second.stop())
  expect(observe).toHaveBeenCalledTimes(1)
  expect(add.mock.calls.filter(([event]) => event === 'scroll')).toHaveLength(0)
  first.stop()
  expect(disconnect).not.toHaveBeenCalled()
  dialog.open = true
  await Promise.resolve()
  const abandoned = vi.fn()
  requestBackdropFrame(abandoned)
  expect(document.documentElement.classList.contains('hb-backdrop-paused')).toBe(true)
  second.stop()
  expect(disconnect).toHaveBeenCalledTimes(1)
  expect(document.documentElement.classList.contains('hb-backdrop-paused')).toBe(false)
  expect(getBackdropActivity()).toEqual(idle)
  const next = scope()
  requestBackdropFrame(vi.fn())
  next.stop()
  expect(abandoned).not.toHaveBeenCalled()
})
