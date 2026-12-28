import { Group, Mesh, MeshBasicMaterial, Sprite, Texture, Vector3 } from 'three'
import { expect, it, vi } from 'vitest'
import { addCabinLounge } from '../.vitepress/theme/maplestory/components/forestCabinLounge'

it('shows the lounge on demand and freezes steam while paused or hidden', () => {
  const parent = new Group()
  const lounge = addCabinLounge(parent)
  expect(lounge.isActive()).toBe(false)
  expect(lounge.root.visible).toBe(false)
  lounge.setActive(true)
  expect(lounge.root.visible).toBe(true)
  expect(lounge.root.getObjectByName('coffeeMug')).toBeInstanceOf(Mesh)
  const steam = lounge.root.getObjectsByProperty('isSprite', true) as Sprite[]
  expect(steam).toHaveLength(5)
  const camera = new Vector3()
  lounge.update(1, camera, false)
  const start = steam[0].position.clone()
  lounge.update(2, camera, true)
  expect(steam[0].position).toEqual(start)
  parent.visible = false
  lounge.update(2, camera, false)
  expect(steam[0].position).toEqual(start)
  parent.visible = true
  lounge.update(2, camera, false)
  expect(steam[0].position).not.toEqual(start)
  lounge.setActive(false)
  expect(lounge.root.visible).toBe(false)
  lounge.dispose()
  expect(parent.children).toHaveLength(0)
})

it('selects four views relative to the TV without mutating caller textures', () => {
  const lounge = addCabinLounge(new Group())
  const guest = lounge.root.getObjectByName('loungeGuest') as Mesh
  const sheet = new Texture()
  const dispose = vi.spyOn(sheet, 'dispose')
  lounge.setOutfitTexture(sheet)
  lounge.setActive(true)
  expect(guest.visible).toBe(true)
  const seat = guest.getWorldPosition(new Vector3())
  expect(seat.y).toBeCloseTo(-1.45)
  const direction = new Vector3(1.753, .345, 6.935).sub(seat)
  const up = new Vector3(0, 1, 0)
  const map = (guest.material as MeshBasicMaterial).map!
  for (let i = 0; i < 4; i++) {
    lounge.update(i, seat.clone().add(direction), false)
    expect(map.offset.x).toBe(i / 4)
    direction.applyAxisAngle(up, Math.PI / 2)
  }
  expect(sheet.offset.x).toBe(0)
  expect(sheet.repeat.x).toBe(1)
  const release = vi.spyOn(map, 'dispose')
  lounge.setOutfitTexture(new Texture())
  expect(release).toHaveBeenCalledOnce()
  lounge.setOutfitTexture()
  expect(guest.visible).toBe(false)
  expect(() => lounge.dispose()).not.toThrow()
  expect(dispose).not.toHaveBeenCalled()
})

it('only allows sitting near the ground-floor sofa inside the cabin', () => {
  const lounge = addCabinLounge(new Group())
  expect(lounge.isNearSofa(-.85, -1.73, 6.25)).toBe(true)
  expect(lounge.isNearSofa(-.85, 1.45, 6.25)).toBe(false)
  expect(lounge.isNearSofa(6, -1.73, 6.25)).toBe(false)
  expect(lounge.isNearSofa(-3.1, -1.73, 7.9)).toBe(false)
  expect(lounge.isNearSofa(0, -1.73, 4)).toBe(false)
  lounge.dispose()
})

it('shares the sofa, reuses unchanged sheets and recenters the remaining guest', () => {
  const lounge = addCabinLounge(new Group())
  const first = lounge.root.getObjectByName('loungeGuest') as Mesh
  const second = lounge.root.getObjectByName('loungeGuest2') as Mesh
  const a = new Texture(), b = new Texture()
  expect(second.visible).toBe(false)
  lounge.setActive(true)
  lounge.setSeatTextures(a, b, 1, .84)
  expect([first.scale.y, second.scale.y]).toEqual([1, .84])
  expect([first.visible, second.visible]).toEqual([true, true])
  expect([first.position.x, second.position.x]).toEqual([-.32, .32])
  expect(first.geometry).not.toBe(second.geometry)
  const left = (first.material as MeshBasicMaterial).map!
  const right = (second.material as MeshBasicMaterial).map!
  const release = vi.spyOn(right, 'dispose')
  lounge.update(1, new Vector3(.18, -.38, 4.12), false)
  lounge.setSeatTextures(a, b, .84, 1)
  expect([first.scale.y, second.scale.y]).toEqual([.84, 1])
  expect((second.material as MeshBasicMaterial).map).toBe(right)
  expect(release).not.toHaveBeenCalled()
  lounge.setSeatTextures(a)
  expect(first.scale.y).toBe(1)
  expect(first.visible).toBe(true)
  expect(first.position.x).toBe(0)
  expect(second.visible).toBe(false)
  expect((first.material as MeshBasicMaterial).map).toBe(left)
  expect(release).toHaveBeenCalledOnce()
  lounge.setSeatTextures(a, b)
  const dispose = vi.spyOn((second.material as MeshBasicMaterial).map!, 'dispose')
  lounge.dispose()
  expect(dispose).toHaveBeenCalledOnce()
})

it('keeps hips grounded on the cushion, shins past the front lip, and full billboard width', () => {
  const lounge = addCabinLounge(new Group())
  lounge.setActive(true)
  for (const second of [undefined, new Texture()]) {
    lounge.setSeatTextures(new Texture(), second)
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4
      lounge.update(i, lounge.root.localToWorld(new Vector3(4 * Math.sin(angle), 0, 4 * Math.cos(angle))), false)
      for (const name of second ? ['loungeGuest', 'loungeGuest2'] : ['loungeGuest']) {
        const guest = lounge.root.getObjectByName(name) as Mesh
        const { position, uv } = guest.geometry.attributes
        const rows: number[] = []
        let minFootZ = Infinity
        let hipZ = 0
        for (let v = 0; v < position.count; v++) {
          const row = Math.round(uv.getY(v) * 12)
          rows[row] = guest.position.y + position.getY(v)
          if (row === 0 && Math.abs(uv.getX(v) - .5) < .01) minFootZ = Math.min(minFootZ, guest.position.z + position.getZ(v))
          if (row === 4 && Math.abs(uv.getX(v) - .5) < .01) hipZ = guest.position.z + position.getZ(v)
        }
        expect(rows).toHaveLength(13)
        expect(rows[0] + .54).toBeCloseTo(.08)
        expect(rows[4]).toBeGreaterThan(0)
        expect(hipZ).toBeGreaterThan(-.32)
        expect(hipZ).toBeLessThan(0)
        expect(minFootZ).toBeLessThan(-.35)
        for (let r = 1; r < rows.length; r++) expect(rows[r] - rows[r - 1]).toBeGreaterThan(.07999)
      }
    }
  }
  lounge.dispose()
})
