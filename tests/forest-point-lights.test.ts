import { Group, PointLight, Scene, Texture, TextureLoader, Vector3 } from 'three'
import { expect, it, vi } from 'vitest'
import { addBowmanSchool } from '../.vitepress/theme/maplestory/components/forestBowmanSchool'
import { CABIN_LAMP } from '../.vitepress/theme/maplestory/components/forestCabin'
import { addCabinAppliances } from '../.vitepress/theme/maplestory/components/forestCabinAppliances'
import { addHenesysTownShops } from '../.vitepress/theme/maplestory/components/forestHenesysTownShops'
import { HENESYS_BUILDINGS } from '../.vitepress/theme/maplestory/components/forestHenesysWorld'
import { addForestMagicLibrary } from '../.vitepress/theme/maplestory/components/forestMagicLibrary'
import { createPbrLibrary } from '../.vitepress/theme/maplestory/components/forestPbrMaterials'
import { updateInteriorLamp } from '../.vitepress/theme/maplestory/components/forestScene'
import { addWindmillCottages } from '../.vitepress/theme/maplestory/components/forestWindmillCottages'

it('shares one root lamp across the windmill, mushroom cottages and timber inn', ({ onTestFinished }) => {
  const scene = new Scene()
  const lamp = new PointLight()
  scene.add(lamp)
  const variants = ['orange', 'yellow', 'blue', 'halfTimber'] as const
  const village = addWindmillCottages(scene, {
    externalInteriorLight: true,
    windmill: HENESYS_BUILDINGS.windmill,
    houses: variants.map(variant => ({ ...HENESYS_BUILDINGS[variant], variant })),
  })
  onTestFinished(() => village.dispose())
  expect(village.group.getObjectsByProperty('isPointLight', true)).toHaveLength(0)
  const offsets = {
    windmill: new Vector3(.16, 1.69, -.14),
    orange: new Vector3(0, 1.84, -.08),
    yellow: new Vector3(0, 1.84, -.06),
    blue: new Vector3(0, 1.80, -.08),
    halfTimber: new Vector3(-.14, 1.58, .04),
  }
  for (const key of ['windmill', ...variants] as const) {
    const { center, yaw, scale } = village.cottages.find(c => c.key === key)!
    const position = offsets[key].multiplyScalar(scale).applyAxisAngle(new Vector3(0, 1, 0), yaw)
      .add(new Vector3(center.x, center.y, center.z))
    for (const night of [false, true]) {
      village.update(1, 0, 0, night, 0, 0, 0, lamp.color, 1, 100, false, false)
      expect(village.updateProximity(center.x, center.y + 1.5, center.z, .1).insideCottageKey).toBe(key)
      updateInteriorLamp(lamp, 0, village.interiorLight)
      expect(lamp.position.distanceTo(position)).toBeLessThan(1e-6)
      expect(lamp.color.getHex()).toBe(0xffcb88)
      expect(lamp.intensity).toBeCloseTo(night ? 2.55 : 1.85)
      expect(lamp).toMatchObject({ distance: 5.2, decay: 1.8, visible: true })
    }
    village.updateProximity(90, 2, 90, .1)
    expect(village.interiorLight.intensity).toBe(0)
    updateInteriorLamp(lamp, 0, village.interiorLight)
    expect(lamp).toMatchObject({ intensity: 0, visible: true })
  }
  expect(scene.getObjectsByProperty('isPointLight', true)).toEqual([lamp])
})

it('keeps a single root lamp while visiting the library, school and shops without lighting options', ({ onTestFinished }) => {
  const scene = new Scene()
  const lamp = new PointLight()
  scene.add(lamp)
  const library = addForestMagicLibrary(scene)
  const school = addBowmanSchool(scene)
  const shops = addHenesysTownShops(scene)
  onTestFinished(() => {
    library.dispose()
    school.dispose()
    shops.dispose()
  })
  const shop = shops.specs[0]
  const door = shops.getDoorAnchor(shop.key)
  const far = new Vector3(90, 2, 90)
  const cases = [
    {
      building: library, center: library.group.position,
      near: library.group.localToWorld(new Vector3(-6, 1.5, 0)),
      position: library.group.localToWorld(new Vector3(0, 4.4, 0)),
      color: 0xffcf88, distance: 18, decay: 1.4, day: 2.6, night: 3.8,
    },
    {
      building: school, center: school.group.position,
      near: school.group.localToWorld(new Vector3(0, 1.5, 6)),
      position: school.group.localToWorld(new Vector3(0, 4.15, .15)),
      color: 0xffcb80, distance: 14.5, decay: 1.6, day: 2.1, night: 3.2,
    },
    {
      building: shops, center: shop,
      near: new Vector3(door.doorX, door.doorY + 1.5, door.doorZ),
      position: new Vector3(shop.x, shop.y + 1.88, shop.z),
      color: 0xffcf8a, distance: 7.2, decay: 1.7, day: 2.2, night: 3.4,
    },
  ]
  for (const { building, center, near, position, color, distance, decay, day, night } of cases) {
    const { interiorLight } = building
    expect(building.group.getObjectsByProperty('isPointLight', true)).toHaveLength(0)
    building.update(0, .1, false, false, 0, near)
    expect(interiorLight.intensity).toBeGreaterThan(0)
    expect(interiorLight.intensity).toBeLessThan(day)
    for (const dark of [false, true]) {
      building.update(1, .1, true, dark, 0, center)
      lamp.color.setHex(0xffe3c2) // atmosphere.applyMood
      updateInteriorLamp(lamp, 5, interiorLight)
      expect(lamp.visible).toBe(true)
      expect(lamp.position.distanceTo(position)).toBeLessThan(1e-6)
      expect(lamp.color.getHex()).toBe(color)
      expect(lamp.intensity).toBeCloseTo(dark ? night : day)
      expect(lamp.distance).toBe(distance)
      expect(lamp.decay).toBe(decay)
    }
    for (let i = 0; i < 12; i++) building.update(2 + i * .1, .1, false, false, 0, far)
    expect(interiorLight.intensity).toBe(0)
    lamp.color.setHex(0xffe3c2)
    updateInteriorLamp(lamp, 5, interiorLight)
    expect(lamp.position.toArray()).toEqual([CABIN_LAMP.x, CABIN_LAMP.y - .32, CABIN_LAMP.z])
    expect(lamp.color.getHex()).toBe(0xffe3c2)
    expect(lamp).toMatchObject({ intensity: 5, distance: 10.5, decay: 1.35, visible: true })
    updateInteriorLamp(lamp, 0, interiorLight)
    expect(lamp.intensity).toBe(0)
    expect(lamp.visible).toBe(true)
  }
  expect(scene.getObjectsByProperty('isPointLight', true)).toEqual([lamp])
})

it('keeps four lights visible when hiding the cabin and preserves the rotated fireplace animation', ({ onTestFinished }) => {
  const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture())
  onTestFinished(() => load.mockRestore())
  const scene = new Scene()
  const cabin = new Group()
  cabin.visible = false
  scene.add(cabin, new PointLight(), new PointLight(), new PointLight())
  const appliances = addCabinAppliances(cabin)
  onTestFinished(() => appliances.dispose())
  const { fireLight } = appliances
  scene.add(fireLight)
  const fire = cabin.getObjectByName('fireplaceFlame')!
  expect(fireLight.intensity).toBe(0)
  for (const visible of [true, false, true]) {
    cabin.visible = visible
    appliances.update(0, false)
    const lights: PointLight[] = []
    scene.traverseVisible(object => {
      if (object instanceof PointLight) lights.push(object)
    })
    expect(lights).toHaveLength(4)
    expect(fireLight.intensity).toBeCloseTo(visible ? 3.8 + .13 * Math.sin(.7) : 0)
    const local = new Vector3(0, .45 + .007 * Math.sin(.5), -.38 + .006 * Math.cos(1.1))
    expect(fireLight.position.distanceTo(fire.localToWorld(local))).toBeLessThan(1e-6)
  }
  cabin.visible = false
  appliances.update(1, true)
  expect(fireLight.intensity).toBe(0)
  cabin.visible = true
  appliances.update(1, true)
  expect(fireLight.intensity).toBeCloseTo(3.8 + .13 * Math.sin(.7))
  expect(fireLight.visible).toBe(true)
})

it('queues each triplanar texture when its asynchronous load finishes', async ({ onTestFinished }) => {
  vi.stubGlobal('document', {})
  const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation((_url, ready) => {
    const texture: ReturnType<TextureLoader['load']> = new Texture()
    queueMicrotask(() => ready?.(texture))
    return texture
  })
  const queued: Texture[] = []
  const pbr = createPbrLibrary({ tier: 'high', onTextureReady: texture => queued.push(texture) })
  onTestFinished(() => {
    pbr.dispose()
    load.mockRestore()
    vi.unstubAllGlobals()
  })
  pbr.create({ kind: 'wood-plank' })
  expect(queued).toHaveLength(0)
  await Promise.resolve()
  expect(queued).toHaveLength(3)
  expect(queued).toEqual(load.mock.results.map(result => result.value))
  expect(queued.every(texture => texture.version > 0)).toBe(true)
})
