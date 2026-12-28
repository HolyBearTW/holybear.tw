import { Group, Points, Texture, TextureLoader } from 'three'
import { describe, expect, it, vi } from 'vitest'
import { addCabinAppliances } from '../.vitepress/theme/maplestory/components/forestCabinAppliances'
import { createHearthAudio } from '../.vitepress/theme/maplestory/components/forestHearthAudio'

describe('cabin hearth', () => {
  function setup() {
    const cabin = new Group()
    const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture())
    const hearth = addCabinAppliances(cabin)
    load.mockRestore()
    const embers = cabin.getObjectByName('hearthEmbers') as Points
    return { cabin, hearth, embers }
  }

  it('uses one points draw and freezes both buffers while paused or hidden', () => {
    const { cabin, hearth, embers } = setup()
    expect(embers).toBeInstanceOf(Points)
    const { position, color } = embers.geometry.attributes
    expect(position.count).toBe(28)
    hearth.update(0, false, true)
    expect(embers.geometry.drawRange.count).toBe(14)
    hearth.update(1, false)
    expect(embers.geometry.drawRange.count).toBe(28)
    const before = position.array.slice()
    hearth.update(2, true)
    cabin.visible = false
    hearth.update(3, false)
    expect(position.array).toEqual(before)
    expect(position).toMatchObject({ version: 2 })
    expect(color).toMatchObject({ version: 2 })
    expect(hearth.fireLight.intensity).toBe(0)
    const dispose = vi.spyOn(embers.geometry, 'dispose')
    hearth.dispose()
    expect(dispose).toHaveBeenCalledOnce()
  })

  it('limits interaction to the ground floor inside the visible cabin', () => {
    const { cabin, hearth } = setup()
    expect(hearth.isNearHearth(1.6, -1.73, 5.9)).toBe(true)
    expect(hearth.isNearHearth(1.6, -1.73, 5.9, 1)).toBe(false)
    expect(hearth.isNearHearth(1.6, 0.8, 5.9)).toBe(false)
    expect(hearth.isNearHearth(3.6, -1.73, 7.6)).toBe(false)
    expect(hearth.hearthDistance(2.02, -0.38, 7.16)).toBeCloseTo(1)
    cabin.visible = false
    expect(hearth.isNearHearth(1.6, -1.73, 5.9)).toBe(false)
    hearth.dispose()
  })

  it('keeps bursts in the opening and decays independently of the cooldown', () => {
    const { hearth, embers } = setup()
    hearth.update(0, false)
    expect(hearth.stokeFire().stoked).toBe(true)
    expect(hearth.getStokeLevel()).toBe(1)
    expect(hearth.stokeFire()).toEqual({ stoked: false, cooldownRemaining: 1.8 })
    const pos = embers.geometry.attributes.position
    let top = 0
    let side = 0
    for (let frame = 1; frame <= 600; frame++) {
      hearth.update(frame / 60, false)
      if (frame === 1) expect(hearth.fireLight.intensity).toBeGreaterThan(4.8)
      if (frame === 300) expect(hearth.getStokeLevel()).toBeCloseTo(Math.exp(-2.1))
      for (let i = 0; i < pos.count; i++) {
        top = Math.max(top, pos.getY(i))
        side = Math.max(side, Math.abs(pos.getX(i)))
      }
    }
    expect(top).toBeLessThanOrEqual(0.82)
    expect(side).toBeLessThanOrEqual(0.280001)
    expect(hearth.getStokeLevel()).toBeLessThan(0.02)
    expect(hearth.fireLight.intensity).toBeLessThan(4.25)
    expect(hearth.stokeFire().stoked).toBe(true)
    hearth.dispose()
  })
})

it('unlocks lazily, reuses two buffers, attenuates and suspends silent playback', () => {
  const param = () => ({
    value: 0, setTargetAtTime: vi.fn(), setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(),
  })
  const node = () => ({ connect: vi.fn(), disconnect: vi.fn() })
  const ctx = {
    sampleRate: 48000, currentTime: 1, state: 'suspended', destination: {},
    createBuffer: vi.fn((_: number, size: number) => ({ getChannelData: () => new Float32Array(size) })),
    createBufferSource: vi.fn(() => ({ ...node(), start: vi.fn(), stop: vi.fn() })),
    createGain: vi.fn(() => ({ ...node(), gain: param() })),
    createBiquadFilter: () => ({ ...node(), frequency: param(), Q: param() }),
    suspend: vi.fn(async () => { ctx.state = 'suspended' }),
    resume: vi.fn(async () => { ctx.state = 'running' }),
    close: vi.fn(async () => { ctx.state = 'closed' }),
  }
  const createContext = vi.fn(() => ctx as unknown as AudioContext)
  const audio = createHearthAudio({ createContext })
  audio.update(0, 1, true)
  audio.setMuted(true)
  audio.playStoke()
  expect(createContext).not.toHaveBeenCalled()
  audio.setMuted(false)
  audio.unlock()
  audio.update(0, 1, true)
  expect(audio.isActive()).toBe(true)
  expect(ctx.createBufferSource).toHaveBeenCalledTimes(2)
  const gain = ctx.createGain.mock.results[0].value.gain.setTargetAtTime
  expect(gain).toHaveBeenLastCalledWith(0.16, 1, 0.12)
  audio.update(0.05, 3.9, true)
  expect(gain.mock.lastCall[0]).toBeCloseTo(0.04)
  audio.playStoke()
  expect(ctx.createBufferSource).toHaveBeenCalledTimes(7)
  expect(ctx.createBuffer).toHaveBeenCalledTimes(2)
  expect(ctx.createBufferSource.mock.results.slice(2).map(r => r.value.start.mock.calls[0][0]))
    .toEqual([1, 1, 1.055, 1.13, 1.23])
  audio.update(1, 6.5, true)
  audio.update(1.5, 7, true)
  expect(ctx.suspend).not.toHaveBeenCalled()
  audio.update(1.6, 7, true)
  expect(ctx.suspend).toHaveBeenCalledOnce()
  audio.update(2, 1, true)
  expect(ctx.resume).toHaveBeenCalledTimes(2)
  audio.update(3, 1, false)
  audio.update(3.6, 1, false)
  expect(ctx.suspend).toHaveBeenCalledTimes(2)
  audio.update(4, 1, true)
  audio.setMuted(true)
  expect(gain).toHaveBeenLastCalledWith(0, 1, 0.12)
  expect(audio.isActive()).toBe(false)
  audio.dispose()
  expect(ctx.createBufferSource.mock.results[0].value.stop).toHaveBeenCalledOnce()
  expect(ctx.close).toHaveBeenCalledOnce()
})
