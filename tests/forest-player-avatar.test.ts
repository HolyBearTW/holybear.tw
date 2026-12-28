import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, Points, Texture, TextureLoader, Vector3 } from 'three'
import { describe, expect, it, vi } from 'vitest'
import { createPlayerAvatar } from '../.vitepress/theme/maplestory/components/forestPlayerAvatar'

const camera = new Vector3()
const pose = { x: 1, feetY: 2, z: 3, yaw: .73, speed: 0, airborne: false, paused: false }

describe('forest player avatar', () => {
  it('follows Hoyoung on foot, snaps after a reset or teleport and exposes world coordinates', () => {
    const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture())
    const avatar = createPlayerAvatar()
    avatar.root.visible = true
    const leader = { x: 0, feetY: 0, z: 0, yaw: 0 }
    const frame = { dt: .05, cameraPos: camera, leader, targets: [], peaceful: true, sampleGroundY: (x: number) => x / 2 }
    avatar.updateCompanion(frame)
    expect(avatar.getWorldPosition().toArray()).toEqual([-1.15, -.575, -.25])
    leader.x = 4
    avatar.updateCompanion(frame)
    expect(avatar.root.position.x).toBeCloseTo(-1.15 + 4 * (1 - Math.exp(-.24)))
    expect(avatar.root.position.y).toBe(avatar.root.position.x / 2)
    for (let i = 0; i < 6; i++) avatar.updateCompanion(frame)
    expect(avatar.root.getObjectByName('stepDust')!.visible).toBe(true)
    leader.z = 20
    avatar.updateCompanion(frame)
    expect(avatar.root.position.z).toBe(19.75)
    avatar.resetFollow()
    leader.z++
    avatar.updateCompanion(frame)
    const parent = new Mesh()
    parent.position.z = 3
    parent.add(avatar.root)
    const out = new Vector3()
    expect(avatar.getWorldPosition(out)).toBe(out)
    expect(out.z).toBe(23.75)
    avatar.dispose()
    load.mockRestore()
  })

  it('redirects the initial offset, interpolated step and pursuit goal onto the loft', () => {
    const load = vi.spyOn(TextureLoader.prototype, 'load').mockReturnValue(new Texture())
    const avatar = createPlayerAvatar()
    avatar.root.visible = true
    const leader = { x: 0, feetY: 1.3, z: 0, yaw: 0 }
    const resolveFollowSpot = vi.fn((x: number, z: number) => x < 0 || (x > 1.1 && x < 2) || x > 4
      ? { x: 1.1, y: 1.45, z: -.25 } : { x, z, y: 1.45 })
    const frame = { dt: .05, cameraPos: camera, leader, targets: [], peaceful: false, resolveFollowSpot }
    avatar.updateCompanion(frame)
    expect(resolveFollowSpot).toHaveBeenCalledWith(-1.15, -.25)
    expect(avatar.root.position.toArray()).toEqual([1.1, 1.45, -.25])
    leader.x = 4
    avatar.updateCompanion(frame)
    expect(resolveFollowSpot).toHaveBeenCalledWith(2.85, -.25)
    expect(avatar.root.position.toArray()).toEqual([1.1, 1.45, -.25])
    avatar.updateCompanion({ ...frame, targets: [{ id: 'mob', x: 8, y: 1, z: 0, hp: 50 }] })
    expect(resolveFollowSpot.mock.calls.some(([x]) => x > 4)).toBe(true)
    expect(avatar.root.position.toArray()).toEqual([1.1, 1.45, -.25])
    avatar.dispose()
    load.mockRestore()
  })

  it('only pursues and strikes live targets when armed outside peaceful mode', () => {
    const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture())
    const avatar = createPlayerAvatar()
    avatar.root.visible = true
    const leader = { x: 0, feetY: 1, z: 0, yaw: 0 }
    const target = { id: 'mob', x: 8, y: 1, z: 0, hp: 50 }
    const onAttack = vi.fn()
    const frame = { dt: .05, cameraPos: camera, leader, targets: [{ ...target, id: 'dead', x: 0, hp: 0 }, target], peaceful: true, onAttack }
    for (let i = 0; i < 30; i++) avatar.updateCompanion(frame)
    frame.peaceful = false
    avatar.setShowWeapon(false)
    for (let i = 0; i < 30; i++) avatar.updateCompanion(frame)
    expect(avatar.root.position.x).toBe(-1.15)
    expect(onAttack).not.toHaveBeenCalled()
    avatar.setShowWeapon(true)
    avatar.updateCompanion(frame)
    expect(avatar.root.position.x).toBeGreaterThan(-1.15)
    expect(onAttack).not.toHaveBeenCalled()
    for (let i = 0; i < 30 && !onAttack.mock.calls.length; i++) avatar.updateCompanion(frame)
    expect(onAttack).toHaveBeenCalledWith({ targetId: 'mob', damage: 16, x: 8, y: 1, z: 0 })
    expect(avatar.root.getObjectByName('slash')!.visible).toBe(true)
    for (let i = 0; i < 24; i++) avatar.updateCompanion(frame)
    expect(onAttack).toHaveBeenCalledOnce()
    avatar.updateCompanion({ ...frame, damage: 25 })
    expect(onAttack).toHaveBeenLastCalledWith(expect.objectContaining({ damage: 25 }))
    avatar.dispose()
    load.mockRestore()
  })

  it('keeps equipment state while hidden and animates the legs, dust and slash', () => {
    const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture())
    const avatar = createPlayerAvatar()
    const { root, update, triggerAttack } = avatar
    expect(root.visible).toBe(false)
    expect(root.children.map(child => child.name)).toEqual(['hd2dSpriteMesh', 'slash', 'stepDust'])
    for (const id of ['beginnerSword', 'mapleSword', 'elvenBow', 'workGlove', ''] as const) {
      avatar.setWeapon(id)
      expect(root.userData.weapon).toBe(id)
    }
    avatar.setOutfit('paladin')
    update(0, .01, pose, camera)
    expect(load).not.toHaveBeenCalled()
    root.visible = true
    const [sprite, slash, dust] = root.children
    const pos = (sprite as Mesh).geometry.attributes.position as BufferAttribute
    const base = pos.array.slice()
    update(.05, .05, { ...pose, speed: 3 }, camera)
    expect(root.position.toArray()).toEqual([1, 2, 3])
    expect(sprite.rotation.z).toBe(0)
    expect(pos.count).toBe(9 * 13)
    expect(pos.getY(111)).toBeGreaterThan(pos.getY(113))
    expect(dust.visible).toBe(false)
    update(.35, .3, { ...pose, speed: 3 }, camera)
    expect(pos.getY(113)).toBeGreaterThan(pos.getY(111))
    expect(dust.visible).toBe(true)
    update(.2, .1, { ...pose, airborne: true }, camera)
    expect(sprite.scale.y).toBeGreaterThan(1)
    expect(pos.getY(111)).toBeCloseTo(.06)
    expect(dust.visible).toBe(false)
    triggerAttack()
    update(.34, .14, pose, camera)
    expect(sprite.position.z).toBeCloseTo(-.14)
    expect(pos.array).toEqual(base)
    const version = pos.version
    update(.35, .01, pose, camera)
    expect(pos.version).toBe(version)
    update(1, .66, { ...pose, paused: true, x: 9 }, camera)
    expect(root.position.x).toBe(1)
    expect(slash.visible).toBe(true)
    update(1.14, .14, pose, camera)
    expect(slash.visible).toBe(false)
    avatar.dispose()
    load.mockRestore()
  })

  it('loads only visible sheets, tracks camera quarters and reuses the slash', () => {
    const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture())
    const avatar = createPlayerAvatar()
    const { root, update } = avatar
    const sprite = root.getObjectByName('hd2dSpriteMesh') as Mesh<BufferGeometry, MeshBasicMaterial>
    const slash = root.getObjectByName('slash') as Mesh<BufferGeometry, MeshBasicMaterial>
    root.visible = true
    const released = vi.fn()
    for (const style of ['ice', 'purple', 'boxers', 'beginner', 'paladin'] as const) {
      if (style === 'ice' || style === 'purple') {
        avatar.setOutfit('default')
        avatar.setVariant(style)
      } else avatar.setOutfit(style)
      expect(sprite.visible).toBe(true)
      const shared = style === 'beginner' || style === 'paladin'
      for (const type of ['toned', 'soft'] as const) {
        avatar.setBodyType(type)
        for (const frame of [2, 0, 1, 3]) {
          const angle = pose.yaw + Math.PI + frame * Math.PI / 2
          camera.set(pose.x + Math.sin(angle), 4, pose.z + Math.cos(angle))
          update(0, 0, pose, camera)
          expect(sprite.material.map!.offset.x).toBe(frame / 4)
          expect(sprite.getWorldDirection(new Vector3()).x).toBeCloseTo(Math.sin(angle))
        }
        expect(load).toHaveBeenLastCalledWith(expect.stringContaining(style + (!shared && type === 'soft' ? '-soft' : '') + '.webp'), expect.any(Function))
        sprite.material.map!.addEventListener('dispose', released)
      }
      avatar.triggerAttack()
      update(0, .14, pose, camera)
      expect(slash.visible).toBe(true)
      expect(slash.material.color.getHex()).toBe(style === 'ice' ? 0x55eeff : 0xb85cff)
      expect(slash.material.opacity).toBeCloseTo(.5)
      update(0, .14, pose, camera)
      expect(slash.visible).toBe(false)
    }
    expect(load).toHaveBeenCalledTimes(8)
    avatar.dispose()
    expect(released).toHaveBeenCalledTimes(8)
    load.mockRestore()
  })

  it('lazily loads and reuses four unarmed sheets while keeping armor unchanged', () => {
    const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture())
    const avatar = createPlayerAvatar()
    const sprite = avatar.root.children[0] as Mesh<BufferGeometry, MeshBasicMaterial>
    avatar.root.visible = true
    avatar.update(0, 0, pose, camera)
    const armed = sprite.material.map
    expect(avatar.getCurrentTexture()).toBeInstanceOf(Texture)
    expect(avatar.getCurrentTexture()).toBe(armed)
    const released = vi.fn()
    avatar.setShowWeapon(false)
    expect(load).toHaveBeenCalledTimes(1)
    for (const style of ['ice', 'purple', 'boxers', 'boxers-soft', 'beginner', 'paladin'] as const) {
      if (style === 'ice' || style === 'purple') avatar.setVariant(style)
      else avatar.setOutfit(style === 'boxers-soft' ? 'boxers' : style)
      avatar.setBodyType(style === 'boxers-soft' ? 'soft' : 'toned')
      avatar.update(0, 0, pose, camera)
      expect(avatar.getCurrentTexture()).toBe(sprite.material.map)
      const suffix = style === 'beginner' || style === 'paladin' ? '' : '-unarmed'
      expect(load).toHaveBeenLastCalledWith(expect.stringContaining(style + suffix + '.webp'), expect.any(Function))
      sprite.material.map!.addEventListener('dispose', released)
    }
    avatar.setOutfit('default')
    avatar.setVariant('ice')
    avatar.setShowWeapon(true)
    avatar.update(0, 0, pose, camera)
    expect(sprite.material.map).toBe(armed)
    avatar.setShowWeapon(false)
    avatar.setBodyType('soft')
    avatar.update(0, 0, pose, camera)
    expect(sprite.material.map).toBe(load.mock.results[1].value)
    expect(load).toHaveBeenCalledTimes(7)
    avatar.dispose()
    expect(released).toHaveBeenCalledTimes(6)
    load.mockRestore()
  })

  it('releases sprite, dust and slash resources once', () => {
    const { root, dispose } = createPlayerAvatar()
    const resources = new Set()
    let released = 0
    root.traverse(node => {
      if (!(node instanceof Mesh || node instanceof Points)) return
      for (const resource of [node.geometry, node.material, node.material.map]) {
        if (!resource || resources.has(resource)) continue
        resources.add(resource)
        resource.addEventListener('dispose', () => released++)
      }
    })
    expect(() => dispose()).not.toThrow()
    expect(released).toBe(resources.size)
  })
})

it('loads all four white briefs sheets without a DOM and reuses the ankle patch after it loads', () => {
  const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture({} as HTMLImageElement))
  const redraw = vi.fn()
  const avatar = createPlayerAvatar(redraw)
  avatar.root.visible = true
  avatar.setOutfit('whiteBriefs')
  avatar.setAnkleCharm(false)
  for (const body of ['toned', 'soft'] as const) for (const armed of [true, false]) {
    avatar.setBodyType(body)
    avatar.setShowWeapon(armed)
    avatar.update(0, 0, pose, camera)
    expect(load.mock.calls.at(-1)![0]).toContain(`white-briefs${body === 'soft' ? '-soft' : ''}${armed ? '' : '-unarmed'}.webp`)
  }
  const base = avatar.getCurrentTexture()
  const patch = { complete: false, naturalWidth: 2048, onload: vi.fn(), src: '' }
  const ctx = { drawImage: vi.fn(), clearRect: vi.fn() }
  vi.stubGlobal('document', { createElement: (tag: string) => tag === 'img' ? patch : { getContext: () => ctx } })
  try {
    avatar.update(0, 0, pose, camera)
    expect(avatar.getCurrentTexture()).toBe(base)
    expect(patch.src).toContain('holybear-feet-bare-patch.webp')
    patch.complete = true
    patch.onload()
    const bare = avatar.getCurrentTexture()!
    expect(bare).not.toBe(base)
    expect(redraw).toHaveBeenCalledOnce()
    expect(ctx.clearRect).toHaveBeenCalledWith(0, 500, 2048, 140)
    expect(ctx.drawImage).toHaveBeenLastCalledWith(patch, 0, 500)
    expect(bare.repeat.toArray()).toEqual([.25, 1])
    avatar.setAnkleCharm(true)
    avatar.update(0, 0, pose, camera)
    expect(avatar.getCurrentTexture()).toBe(base)
    avatar.setAnkleCharm(false)
    avatar.update(0, 0, pose, camera)
    expect(avatar.getCurrentTexture()).toBe(bare)
    expect(ctx.clearRect).toHaveBeenCalledOnce()
    const release = vi.spyOn(bare, 'dispose')
    avatar.dispose()
    expect(release).toHaveBeenCalledOnce()
  } finally {
    vi.unstubAllGlobals()
    load.mockRestore()
  }
})

it.each(['ice', 'purple'] as const)('keeps the %s scythe tip without restoring the red cord', variant => {
  const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture({} as HTMLImageElement))
  const avatar = createPlayerAvatar()
  avatar.root.visible = true
  avatar.setVariant(variant)
  avatar.setAnkleCharm(false)
  const original = new Uint8ClampedArray(2048 * 140 * 4)
  const feet = new Uint8ClampedArray(original.length)
  original.set([55, 63, 112, 255, 158, 32, 28, 255], 120 * 4)
  const ctx = {
    drawImage: vi.fn(), clearRect: vi.fn(), putImageData: vi.fn(),
    getImageData: vi.fn().mockReturnValueOnce({ data: original }).mockReturnValueOnce({ data: feet }),
  }
  const patch = { complete: true, naturalWidth: 2048, src: '' }
  vi.stubGlobal('document', { createElement: (tag: string) => tag === 'img' ? patch : { getContext: () => ctx } })
  try {
    avatar.update(0, 0, pose, camera)
    expect(patch.src).toContain(`feet-bare-${variant === 'ice' ? 'default' : 'purple'}-patch.webp`)
    expect(Array.from(feet.slice(480, 488))).toEqual([55, 63, 112, 255, 0, 0, 0, 0])
    expect(ctx.putImageData).toHaveBeenCalledOnce()
    if (variant === 'ice') expect(ctx.drawImage).toHaveBeenLastCalledWith(patch, 1042, 0, 512, 140, 1024, 500, 512, 140)
    else expect(ctx.drawImage).toHaveBeenCalledTimes(2)
  } finally {
    avatar.dispose()
    vi.unstubAllGlobals()
    load.mockRestore()
  }
})
