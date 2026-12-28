import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Group, Points, Sprite, Texture, TextureLoader, Vector3 } from 'three'
import { createHoyoungCompanion, type HoyoungUpdateParams } from '../.vitepress/theme/maplestory/components/forestHoyoungCompanion'

describe('Hoyoung companion', () => {
  let companion: ReturnType<typeof createHoyoungCompanion>
  let params: HoyoungUpdateParams
  const attack = vi.fn()
  const mob = { id: 'slime', x: 8, y: .6, z: 0, hp: 20 }

  beforeEach(() => {
    vi.spyOn(TextureLoader.prototype, 'load').mockReturnValue(new Texture())
    companion = createHoyoungCompanion()
    new Group().add(companion.root)
    attack.mockClear()
    params = {
      player: { x: 0, feetY: 0, z: 0, yaw: 0 },
      cameraPos: new Vector3(0, 4, 8), dt: .05, targets: [], peaceful: false,
      onAttack: attack, damageBonus: 3,
    }
  })
  afterEach(() => {
    if (companion.root.parent) companion.dispose()
    vi.restoreAllMocks()
  })

  it('smooths a short move and snaps after a teleport, sampling the new floor', () => {
    const { root, update, cloudRoot } = companion
    update(params)
    expect(root.position.toArray()).toEqual([-1.15, 0, -.25])
    params.player.x = 2
    update(params)
    expect(root.position.x).toBeCloseTo(-1.15 + 2 * (1 - Math.exp(-.24)))
    expect(cloudRoot.rotation.x).toBeCloseTo(.14)
    const trail = root.getObjectByName('nimbusTrail') as Points
    expect(trail.visible).toBe(true)
    expect(trail.geometry.attributes.position.count).toBe(12)
    params.player.x = 20
    params.sampleGroundY = x => x / 2
    update(params)
    expect(root.position.toArray()).toEqual([18.85, 18.85 / 2, -.25])
    expect(trail.visible).toBe(false)
  })

  it.each(['cloud', 'walk'] as const)('redirects unsafe goals and steps over a loft opening (%s)', mode => {
    companion.setTravelMode(mode)
    const safe = { x: 1.1, y: 1.45, z: -.25 }
    const resolve = vi.fn((x: number, z: number) => x < 0 || (x > 1.1 && x < 2) || x > 4
      ? safe : { x, z, y: 1.45 })
    params.resolveFollowSpot = resolve
    params.player.feetY = 1.3
    companion.update(params)
    expect(resolve).toHaveBeenCalledWith(-1.15, -.25)
    expect(companion.root.position.toArray()).toEqual([1.1, 1.45, -.25])
    params.player.x = 4
    companion.update(params)
    expect(resolve).toHaveBeenCalledWith(2.85, -.25)
    expect(companion.root.position.toArray()).toEqual([1.1, 1.45, -.25])
    params.targets = [mob]
    companion.update(params)
    expect(resolve.mock.calls.some(([x]) => x > 4)).toBe(true)
    expect(companion.root.position.toArray()).toEqual([1.1, 1.45, -.25])
  })

  it('grounds the walker, keeps the shadow still and restores the cloud', () => {
    const { root, cloudRoot, spriteMesh, update, setTravelMode, getTravelMode } = companion
    const [cloud, shadow] = cloudRoot.children
    expect(getTravelMode()).toBe('cloud')
    update({ ...params, dt: 0 })
    expect(root.scale.y).toBe(.76)
    expect(cloudRoot.position.y * root.scale.y).toBeCloseTo(.40)
    params.player.x = 2
    update(params)
    setTravelMode('walk')
    expect(getTravelMode()).toBe('walk')
    params.sampleGroundY = () => 3
    update(params)
    expect(root.position.y).toBe(3)
    expect(cloud.visible).toBe(false)
    expect(shadow.visible).toBe(true)
    expect(cloudRoot.position.y).toBe(0)
    expect(spriteMesh.position.y).toBeGreaterThan(0)
    expect(root.getObjectByName('nimbusTrail')!.visible).toBe(false)
    for (let i = 0; i < 30; i++) update(params)
    expect(spriteMesh.position.y).toBe(0)
    companion.setSleeping(true)
    companion.setSleeping(false)
    expect(cloud.visible).toBe(false)
    setTravelMode('cloud')
    expect(cloud.visible).toBe(true)
  })

  it.each(['cloud', 'walk'] as const)('approaches, bursts twice and returns in peace (%s)', mode => {
    companion.setTravelMode(mode)
    const { root, update } = companion
    params.targets = [{ ...mob, hp: 0, x: 0 }, { ...mob, id: 'far', x: 11 }, mob]
    update(params)
    expect(root.position.x).toBeGreaterThan(-1.15)
    expect(attack).not.toHaveBeenCalled()
    for (let i = 0; i < 30 && !attack.mock.calls.length; i++) update(params)
    expect(attack).toHaveBeenCalledWith({ targetId: 'slime', damage: 17, x: 8, y: .6, z: 0 })
    const blades = root.getObjectsByProperty('name', 'windBlade')
    expect(blades).toHaveLength(2)
    expect(blades[0].visible).toBe(true)
    expect(blades[0].children).toHaveLength(2)
    const burst = root.getObjectByName('cloudBurst') as Points
    expect(burst.geometry.attributes.position.count).toBe(14)
    expect(burst.visible).toBe(true)
    for (let i = 0; i < 7; i++) update(params)
    expect(burst.visible).toBe(false)
    update(params)
    expect(blades[0].visible).toBe(false)
    expect(burst.visible).toBe(true)
    expect(burst.geometry.attributes.position.getX(0)).toBe(8)
    for (let i = 8; i < 26; i++) update(params)
    expect(attack).toHaveBeenCalledTimes(1)
    update(params)
    expect(attack).toHaveBeenCalledTimes(2)
    expect(blades[1].visible).toBe(true)
    params.peaceful = true
    for (let i = 0; i < 50; i++) update(params)
    expect(attack).toHaveBeenCalledTimes(2)
    expect(root.position.x).toBeCloseTo(-1.15)
  })

  it('detects within companion range alone and returns when the target disappears', () => {
    const { root, update } = companion
    update(params)
    params.player.x = 6
    params.targets = [{ ...mob, x: -8 }]
    update(params)
    expect(root.position.x).toBeLessThan(-1.15)
    params.targets = []
    for (let i = 0; i < 40; i++) update(params)
    expect(root.position.x).toBeCloseTo(4.85)
    expect(attack).not.toHaveBeenCalled()
  })
  it('keeps the equipped outfit in bed and restores the cloud on waking', () => {
    const { root, cloudRoot, spriteMesh, setSleeping, update } = companion
    const texture = new Texture()
    companion.setOutfitTexture(texture)
    const outfit = spriteMesh.material.map
    setSleeping(true, { x: 1, y: 3, z: 4, yaw: .2 })
    params.targets = [{ ...mob, x: 1, z: 4 }]
    update(params)
    expect(root.position.toArray()).toEqual([1, 3, 4])
    expect(cloudRoot.children.filter(c => c.visible)).toEqual([spriteMesh])
    expect(root.children.filter(c => c instanceof Sprite && c.visible)).toHaveLength(2)
    expect(attack).not.toHaveBeenCalled()
    setSleeping(false)
    expect(cloudRoot.children.every(c => c.visible)).toBe(true)
    expect(spriteMesh.material.map).toBe(outfit)
    expect(outfit?.source).toBe(texture.source)
    texture.dispose()
  })

  it('skips paused or hidden frames and detaches on disposal', () => {
    const { root, update } = companion
    params.sampleGroundY = vi.fn(() => 0)
    params.paused = true
    update(params)
    params.paused = false
    root.visible = false
    update(params)
    expect(params.sampleGroundY).not.toHaveBeenCalled()
    expect(() => companion.dispose()).not.toThrow()
    expect(root.parent).toBeNull()
  })

  it.each(['cloud', 'walk'] as const)('wakes and tracks airborne player physics without seeking enemies (%s)', mode => {
    const { root, cloudRoot, update, setControlled, isControlled, getWorldPosition } = companion
    companion.setTravelMode(mode)
    companion.setSleeping(true)
    root.visible = false
    expect(isControlled()).toBe(false)
    setControlled(true)
    expect(isControlled()).toBe(true)
    expect(root.visible).toBe(true)
    expect(cloudRoot.children[0].visible).toBe(mode === 'cloud')
    expect(root.children.some(c => c instanceof Sprite && c.visible)).toBe(false)
    params.sampleGroundY = vi.fn(() => -5)
    params.targets = [mob]
    params.player = { x: 7, feetY: 2, z: 1, yaw: .8 }
    update(params)
    const initial = getWorldPosition()
    params.player.x = 7.2
    params.player.feetY = 3
    update(params)
    expect(initial.toArray()).toEqual([7, 2, 1])
    const out = new Vector3()
    expect(getWorldPosition(out)).toBe(out)
    expect(out.toArray()).toEqual([7.2, 3, 1])
    expect(cloudRoot.rotation.y).toBeCloseTo(.8)
    expect(root.getObjectByName('nimbusTrail')!.visible).toBe(mode === 'cloud')
    expect(params.sampleGroundY).not.toHaveBeenCalled()
    expect(attack).not.toHaveBeenCalled()
    setControlled(false)
    update(params)
    expect(params.sampleGroundY).toHaveBeenCalled()
  })

  function burstOrigin() {
    const burst = companion.root.getObjectByName('cloudBurst') as Points
    expect(burst.visible).toBe(true)
    return burst.localToWorld(new Vector3().fromBufferAttribute(burst.geometry.attributes.position, 0))
  }

  it('fires forward and at a target without cooldown and bursts at both world destinations', () => {
    const { root, update, effectAnchor, triggerManualAttack } = companion
    companion.setControlled(true)
    params.player.yaw = Math.PI / 2
    update(params)
    const origin = effectAnchor.getWorldPosition(new Vector3())
    triggerManualAttack()
    const blades = root.getObjectsByProperty('name', 'windBlade')
    expect(blades[0].visible).toBe(true)
    expect(blades[0].getWorldPosition(new Vector3()).distanceTo(origin)).toBeCloseTo(0)
    update(params)
    const target = new Vector3(-3, 4, 2)
    triggerManualAttack(target)
    expect(blades[1].visible).toBe(true)
    params.player.x = 20
    for (let i = 0; i < 7; i++) update(params)
    expect(blades[0].visible).toBe(false)
    expect(burstOrigin().distanceTo(origin.add(new Vector3(6.2, 0, 0)))).toBeCloseTo(0)
    update(params)
    expect(blades[1].visible).toBe(false)
    expect(burstOrigin().distanceTo(target)).toBeCloseTo(0)
    expect(attack).not.toHaveBeenCalled()
  })

  it('bursts immediately at the fan for tempest', () => {
    companion.setControlled(true)
    companion.update(params)
    companion.triggerTempestPose()
    expect(burstOrigin().distanceTo(companion.effectAnchor.getWorldPosition(new Vector3()))).toBeCloseTo(0)
    companion.update({ ...params, dt: .35 })
    expect(companion.root.getObjectByName('cloudBurst')!.visible).toBe(false)
  })
})
