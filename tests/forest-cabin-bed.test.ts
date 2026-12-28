import { Group, Mesh, MeshBasicMaterial, Sprite, Texture, TextureLoader, Vector3 } from 'three'
import { describe, expect, it, vi } from 'vitest'
import { addCabinBed } from '../.vitepress/theme/maplestory/components/forestCabinBed'
import { LOFT_BED, NIGHTSTAND } from '../.vitepress/theme/maplestory/components/forestLoftLayout'

describe('loft sleeper', () => {
  it('switches cached full-body outfits and restores the original covered pose', () => {
    const cabin = new Group()
    const fixed = new Mesh()
    fixed.position.set(LOFT_BED.x, 1.935, LOFT_BED.z - .22)
    cabin.add(fixed)
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) })
    let finishLoading: () => void = () => {}
    const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation((url, onLoad) => {
      const map = new Texture()
      map.name = url
      if (url.includes('pajamas-uncovered')) {
        finishLoading = () => {
          map.image = {}
          onLoad?.(map)
        }
      } else map.image = {}
      return map
    })
    try {
      const bed = addCabinBed(cabin)
      const hug = cabin.getObjectByName('hoyoungHead') as Mesh
      const open = cabin.getObjectByName('uncoveredHug') as Mesh
      const quilt = cabin.getObjectByName('sharedQuilt')!
      const original = [hug.position.clone(), hug.scale.clone(), hug.material.map]
      const visibility = () => [hug.visible, quilt.visible, fixed.visible, open.visible]
      bed.setSleeping(true)
      expect(bed.isBlanketOpen()).toBe(false)
      expect(load.mock.calls.some(([url]) => url.includes('uncovered'))).toBe(false)
      bed.setBlanketOpen(true)
      expect(bed.isBlanketOpen()).toBe(true)
      expect(visibility()).toEqual([true, true, true, false])
      bed.setBlanketOpen(false)
      finishLoading()
      expect(visibility()).toEqual([true, true, true, false])
      bed.setBlanketOpen(true)
      expect(visibility()).toEqual([false, false, false, true])
      const maps = new Set<Texture>()
      for (const [bear, tiger, style] of [
        ['default', 'default', 'pajamas'],
        ['boxers', 'default', 'boxers'],
        ['boxers', 'whiteBriefs', 'white-briefs'],
        ['whiteBriefs', 'boxers', 'white-briefs'],
        ['default', 'boxers', 'boxers'],
        ['default', 'default', 'pajamas'],
      ] as const) {
        bed.setOutfit(bear)
        bed.setHoyoungOutfit(tiger)
        expect(open.material.map.name).toContain(`cosleep-${style}-uncovered-hd2d.webp`)
        maps.add(open.material.map)
      }
      const height = open.scale.y
      bed.update(.85, false)
      expect(open.scale.y).toBeGreaterThan(height)
      bed.update(0, false)
      bed.setBlanketOpen(false)
      expect(visibility()).toEqual([true, true, true, false])
      expect([hug.position, hug.scale, hug.material.map]).toEqual(original)
      bed.setBlanketOpen(true)
      bed.setCoSleepEnabled(false)
      expect(quilt.visible).toBe(true)
      bed.setCoSleepEnabled(true)
      bed.setSleeping(false)
      expect(fixed.visible).toBe(true)
      bed.setSleeping(true)
      expect(open.visible).toBe(true)
      expect(load.mock.calls.filter(([url]) => url.includes('uncovered'))).toHaveLength(3)
      const releases = [...maps, open.material].map(resource => vi.spyOn(resource, 'dispose'))
      bed.dispose()
      expect(fixed.visible).toBe(true)
      for (const release of releases) expect(release).toHaveBeenCalledTimes(1)
    } finally {
      load.mockRestore()
      vi.unstubAllGlobals()
    }
  })

  it('starts hidden and detaches on disposal', () => {
    const cabin = new Group()
    const bed = addCabinBed(cabin)
    expect(bed.isSleeping()).toBe(false)
    expect(cabin.getObjectByName('sleeperRoot')!.visible).toBe(false)
    expect(() => bed.dispose()).not.toThrow()
    expect(cabin.children).toHaveLength(0)
  })

  it('retints the same portrait and bubbles when the weather changes', () => {
    const cabin = new Group()
    const bed = addCabinBed(cabin)
    const portrait = (cabin.getObjectByName('sleepingHead') as Mesh).material as MeshBasicMaterial
    const bubbles = cabin.getObjectByName('sleeperRoot')!.children.filter(child => child instanceof Sprite)
    expect(bed.getVariant()).toBe('ice')
    for (const [variant, color, bubble] of [
      ['purple', 0xf4eaff, 0xdcc4ff],
      ['ice', 0xffffff, 0x9beeff],
    ] as const) {
      bed.setVariant(variant)
      expect(bed.getVariant()).toBe(variant)
      expect(portrait.color.getHex()).toBe(color)
      for (const sprite of bubbles) expect(sprite.material.color.getHex()).toBe(bubble)
    }
    bed.dispose()
  })

  it('retains the mirrored portrait and adjusts the quilt for the selected outfit', () => {
    const cabin = new Group()
    const bed = addCabinBed(cabin)
    const portrait = cabin.getObjectByName('sleepingHead') as Mesh
    expect(portrait.scale.x).toBeLessThan(0)
    expect(bed.getOutfit()).toBe('default')
    for (const outfit of ['beginner', 'paladin', 'boxers', 'whiteBriefs', 'default'] as const) {
      bed.setOutfit(outfit)
      expect(bed.getOutfit()).toBe(outfit)
      expect(cabin.getObjectByName('sleepingHead')).toBe(portrait)
      expect(cabin.getObjectByName('sharedQuilt')!.position.x > 0).toBe(outfit === 'boxers' || outfit === 'whiteBriefs')
    }
    bed.dispose()
  })

  it('keeps both outfits independent under one fold and restores solo sleep', () => {
    const cabin = new Group()
    const bed = addCabinBed(cabin)
    const pair = cabin.getObjectByName('coSleep')!
    const quilt = cabin.getObjectByName('sharedQuilt')!
    expect(bed.getHoyoungOutfit()).toBe('default')
    bed.setSleeping(true)
    expect(pair.visible).toBe(true)
    for (const outfit of ['bandage', 'boxers', 'whiteBriefs', 'default'] as const) {
      bed.setHoyoungOutfit(outfit)
      expect(bed.getHoyoungOutfit()).toBe(outfit)
      expect(quilt.position.x > 0).toBe(outfit === 'boxers' || outfit === 'whiteBriefs')
      expect(bed.getOutfit()).toBe('default')
    }
    bed.setHoyoungOutfit('boxers')
    bed.setCoSleepEnabled(false)
    expect(pair.visible).toBe(false)
    expect(quilt.position.x).toBe(0)
    bed.setOutfit('boxers')
    bed.setCoSleepEnabled(true)
    expect(pair.visible).toBe(true)
    expect(bed.getHoyoungOutfit()).toBe('boxers')
    bed.setHoyoungOutfit('default')
    expect(quilt.position.x).toBeGreaterThan(0)
    bed.dispose()
  })

  it('shares breathing and hides both sleepers and all effects on waking', () => {
    const cabin = new Group()
    const bed = addCabinBed(cabin)
    const root = cabin.getObjectByName('sleeperRoot')!
    const pair = root.getObjectByName('coSleep')!
    const initial = pair.getObjectByName('hoyoungHead')!.scale.y
    bed.setSleeping(true)
    bed.setVariant('purple')
    bed.update(.85, false)
    const bear = root.getObjectByName('sleepingHead')!
    const cub = pair.getObjectByName('hoyoungHead')!
    expect(cub.getWorldPosition(new Vector3()).y).toBeCloseTo(bear.getWorldPosition(new Vector3()).y, 6)
    const raised = cub.scale.y
    expect(raised).toBeGreaterThan(initial)
    for (const name of ['hoyoungZ0', 'hoyoungZ1']) {
      const bubble = pair.getObjectByName(name) as Sprite
      expect(bubble.material.color.getHex()).toBe(0xc4fbff)
      expect(bubble.material.opacity).toBeGreaterThan(0)
    }
    bed.setSleeping(false)
    bed.update(2.55, false)
    expect(cub.scale.y).toBe(raised)
    const visible: string[] = []
    root.traverseVisible(part => visible.push(part.name))
    expect(visible).toEqual([])
    expect(() => bed.dispose()).not.toThrow()
    expect(cabin.children).toHaveLength(0)
  })

  it('places the companion on the outer pillow facing the foot of the bed', () => {
    const cabin = new Group()
    const bed = addCabinBed(cabin)
    const root = cabin.getObjectByName('sleeperRoot')!
    const { x, y, z, yaw } = bed.getCompanionSleepPose()
    const local = root.worldToLocal(new Vector3(x, y, z))
    expect(local.x).toBeCloseTo(-.49)
    expect(local.z).toBeCloseTo(.18)
    expect(Math.abs(local.x) + .15).toBeLessThan(1.51 / 2)
    expect(Math.abs(local.z) + .15).toBeLessThan(.85 / 2)
    expect(y).toBeCloseTo(2.265)
    expect(yaw).toBeCloseTo(LOFT_BED.yaw + Math.PI / 2)
    bed.dispose()
  })

  it('requires a visible loft and checks both horizontal distances', () => {
    const cabin = new Group()
    const bed = addCabinBed(cabin)
    expect(bed.isNearLoftBed(-.2, 1.45, 6.7)).toBe(true)
    expect(bed.isNearLoftBed(-.2, 1.45, 6.7, .9)).toBe(false)
    expect(bed.isNearLoftBed(-.2, -1.73, 6.7)).toBe(false)
    expect(bed.isNearLoftBed(-4, 1.45, 6.7, 5)).toBe(false)
    cabin.visible = false
    expect(bed.isNearLoftBed(-.2, 1.45, 6.7)).toBe(false)
    bed.dispose()
  })

  it('animates only while visible, asleep and unpaused', () => {
    const cabin = new Group()
    const bed = addCabinBed(cabin)
    bed.setSleeping(true)
    const root = cabin.getObjectByName('sleeperRoot')!
    const body = root.getObjectByName('sleepingBody')!
    const sprites = root.children.filter(child => child instanceof Sprite)
    expect(bed.isSleeping()).toBe(true)
    expect(root.visible).toBe(true)
    expect(sprites).toHaveLength(3)
    const y = sprites[0].position.y
    bed.update(.85, false)
    expect(body.position.y).toBeGreaterThan(0)
    expect(sprites[0].position.y).toBeGreaterThan(y)
    const raised = body.position.y
    bed.update(2, true)
    expect(body.position.y).toBe(raised)
    cabin.visible = false
    bed.update(2, false)
    expect(body.position.y).toBe(raised)
    cabin.visible = true
    bed.setSleeping(false)
    bed.update(2, false)
    expect(root.visible).toBe(false)
    expect(body.position.y).toBe(raised)
    bed.dispose()
  })

  it('keeps the camera indoors and the waking player in the east aisle', () => {
    const bed = addCabinBed(new Group())
    const camera = bed.getSleepCameraPose()
    expect(Math.hypot(camera.x, camera.z - 5.55)).toBeLessThanOrEqual(2.75)
    expect(camera.y).toBeGreaterThanOrEqual(1.8)
    expect(camera.y).toBeLessThanOrEqual(3.6)
    const { x, feetY, z } = bed.getWakePose()
    expect(feetY).toBe(1.45)
    expect(bed.isNearLoftBed(x, feetY, z)).toBe(true)
    expect(x).toBeGreaterThan(LOFT_BED.x + .62)
    expect(z).toBeGreaterThan(6.04)
    expect(z).toBeLessThan(7.4)
    expect(Math.hypot(x - NIGHTSTAND.x, z - NIGHTSTAND.z)).toBeGreaterThan(.32)
    bed.dispose()
  })
})
