import { Group, Raycaster, Vector3 } from 'three'
import { afterAll, describe, expect, it } from 'vitest'
import { HENESYS_BUILDINGS as buildings } from '../.vitepress/theme/maplestory/components/forestHenesysWorld'
import { addWindmillCottages } from '../.vitepress/theme/maplestory/components/forestWindmillCottages'

const scene = new Group()
const system = addWindmillCottages(scene, {
  windmill: buildings.windmill,
  houses: (['orange', 'yellow', 'blue', 'halfTimber'] as const).map(variant => ({ ...buildings[variant], variant })),
})
afterAll(() => system.dispose())
scene.updateMatrixWorld(true)

for (const door of system.cottages) {
  const { doorWorld: origin, doorNormal: n, key } = door
  const point = (f: number, l = 0) => new Vector3(origin.x + n.x * f + n.z * l, door.floorWorldY, origin.z + n.z * f - n.x * l)
  const move = (a: Vector3, b: Vector3) => system.resolveCollision(a.x, a.z, b.x, b.z, 0.28)

  describe(key, () => {
    it('clears standing eye height at the actual timber arch', () => {
      const ray = new Raycaster(point(0.02).setY(door.floorWorldY + 1), new Vector3(0, 1, 0))
      const top = ray.intersectObject(scene.getObjectByName('Cottages Timber')!)[0].point.y
      expect(top - door.floorWorldY).toBeCloseTo(key === 'halfTimber' ? 1.702 : 1.692, 2)
      system.setDoorOpen(key, true)
      scene.updateMatrixWorld(true)
      const path = new Raycaster(point(0.8).setY(door.floorWorldY + 1.62), new Vector3(-n.x, 0, -n.z), 0, 1.32)
      expect(path.intersectObject(scene).map(hit => hit.object.name)).toEqual([])
      expect(top - door.floorWorldY).toBeGreaterThanOrEqual(1.62)
      expect(top - door.floorWorldY).toBeLessThan(1.76)
      expect(door.doorHalfWidth).toBeCloseTo(0.51)
      expect(door.interiorEyeHeight).toBeCloseTo(1.05)
    })

    it('waits for the leaf and allows crossing in both directions', () => {
      system.setDoorOpen(key, false)
      const a = point(0.6)
      const b = point(-0.5, 0.08)
      expect(move(a, b)).toMatchObject({ hitWall: true, insideKey: null })
      door.state.doorOpen = true
      door.state.openAmount = 0.1
      expect(move(a, b)).toMatchObject({ hitWall: true, insideKey: null })
      door.state.openAmount = 0.6
      expect(move(a, b)).toMatchObject({ hitWall: false, insideKey: key })
      const stand = new Vector3().copy(door.insideStand)
      expect(move(stand, a)).toMatchObject({ hitWall: false, insideKey: null })
      expect(move(b, a)).toMatchObject({ hitWall: false, insideKey: null })
      expect(move(point(-0.1, 0.1), point(0.2, -0.1))).toMatchObject({ hitWall: false, insideKey: null })
      const outside = point(0.03)
      system.updateProximity(outside.x, outside.y + 1.4, outside.z, 0)
      expect(door.state.playerInside).toBe(false)
    })

    it('blocks jambs, diagonal shortcuts, sides and back even when fully open', () => {
      system.setDoorOpen(key, true)
      for (const side of [-1, 1]) {
        for (const [a, b] of [
          [point(0.6, side * 0.25), point(-0.2, side * 0.25)],
          [point(0.4, side * 0.45), point(-0.3)],
          [point(-0.7, side * 3), point(-0.7)],
          [point(-1, side * 3), point(-0.2)],
        ]) {
          const result = move(a, b)
          expect(result).toMatchObject({ hitWall: true, insideKey: null })
          system.updateProximity(result.x, a.y + 1.4, result.z, 0)
          expect(door.state.playerInside).toBe(false)
        }
      }
      expect(move(point(-4), point(-0.3))).toMatchObject({ hitWall: true, insideKey: null })
    })

    if (key === 'windmill' || key === 'halfTimber') {
      it('walks through the internal connection', () => {
        const [start, , end] = door.interiorZones
        const a = new Vector3(start.cx, 0, start.cz)
        const b = new Vector3(end.cx, 0, end.cz)
        const count = key === 'windmill' ? 13 : 20
        const path = new Raycaster(a.clone().setY(door.floorWorldY + 1.4), b.clone().sub(a).normalize(), 0.4, 1.05)
        expect(path.intersectObject(scene).map(hit => hit.object.name)).toEqual([])
        for (let i = 0; i < count; i++) {
          expect(move(a.clone().lerp(b, i / 20), a.clone().lerp(b, (i + 1) / 20)))
            .toMatchObject({ hitWall: false, insideKey: key })
        }
        if (key === 'windmill') expect(move(a, b).hitWall).toBe(true)
      })
    }
  })
}
