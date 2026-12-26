import { Box3, Group, Mesh, Raycaster, Vector3 } from 'three'
import { afterAll, expect, it } from 'vitest'
import {
  addHenesysWorld, HENESYS_BUILDINGS, resolveHenesysWorldCollision, sampleHenesysGroundY,
  ropeBridge, sampleHenesysWalkY, samplePathDist, shortBridge,
} from '../.vitepress/theme/maplestory/components/forestHenesysWorld'
import { addWindmillCottages } from '../.vitepress/theme/maplestory/components/forestWindmillCottages'

const scene = new Group()
const house = HENESYS_BUILDINGS.halfTimber
const world = addHenesysWorld(scene)
const cottages = addWindmillCottages(scene, {
  windmill: HENESYS_BUILDINGS.windmill,
  houses: [{ ...house, variant: 'halfTimber' }, { ...HENESYS_BUILDINGS.blue, variant: 'blue' }],
})
afterAll(() => {
  cottages.dispose()
  world.dispose()
})
scene.updateMatrixWorld(true)
const door = cottages.cottages.find(c => c.key === 'halfTimber')!
const stairs = scene.getObjectByName('HalfTimber Stone Stairs') as Mesh
const ground = scene.getObjectByName('Henesys Ground')!
const village = scene.getObjectByName('Henesys World')!
const forward = new Vector3(door.doorNormal.x, 0, door.doorNormal.z)
const right = new Vector3(forward.z, 0, -forward.x)
const down = new Vector3(0, -1, 0)

// Use the actual door as the reference, independently of the stair mesh transform.
function point(z: number, side = 0, y = 1.4) {
  return new Vector3(door.doorWorld.x, y, door.doorWorld.z)
    .addScaledVector(forward, z - 0.81).addScaledVector(right, side)
}

it('has one flight on the door axis, clear of the cottage, fence and flowers', () => {
  expect(scene.getObjectsByProperty('name', stairs.name)).toHaveLength(1)
  for (const side of [-0.54, 0, 0.54]) {
    for (const z of [1.05, 1.32, 1.58, 1.76, 1.95, 2.14, 2.33, 2.52, 2.71, 2.9]) {
      const hits = new Raycaster(point(z, side), down).intersectObject(scene)
      const visible = hits.filter(h => h.object !== ground && h.point.y > -0.04)
      expect([...new Set(visible.map(h => h.object.name))]).toEqual([stairs.name])
    }
  }
  const v = new Vector3()
  const origin = point(0, 0, 0)
  let frameBottom = Infinity
  cottages.group.traverse(m => {
    if (!(m instanceof Mesh)) return
    const pos = m.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).sub(origin)
      if (v.y > 1.9 || Math.abs(v.dot(right)) > 0.57) continue
      const z = v.dot(forward)
      if (m.name === 'Cottages Timber' && z >= 0.87 && z <= 0.96) frameBottom = Math.min(frameBottom, v.y)
      if (z > 0.96 && z < 3) throw new Error(`${m.name} obstructs stairs at z=${z}`)
    }
  })
  expect(frameBottom - door.outsideStand.y).toBeCloseTo(0.021, 5)
})

it('buries all four corners of every tread and closes every riser down to the road', () => {
  const { position, normal } = stairs.geometry.attributes
  const tops: Vector3[] = []
  const bottoms: Vector3[] = []
  for (let i = 0; i < position.count; i++) {
    const v = new Vector3().fromBufferAttribute(position, i).applyMatrix4(stairs.matrixWorld)
    if (normal.getY(i) > 0.9) tops.push(v)
    if (normal.getY(i) < -0.9) bottoms.push(v)
  }
  expect(tops.length).toBe(8 * 4)
  expect(bottoms.length).toBe(tops.length)
  for (const v of bottoms) {
    expect(burial(v)).toBeGreaterThanOrEqual(0.22)
  }
  const origin = point(0, 0, 0)
  const edges = [...new Set(tops.map(v => +v.clone().sub(origin).dot(forward).toFixed(5)))].sort((a, b) => a - b)
  expect(edges).toHaveLength(9)
  for (const side of [-0.55, 0, 0.55]) {
    const foot = point(edges.at(-1)! + 0.002, side)
    expect(samplePathDist(foot.x, foot.z).dist).toBeLessThan(0.675)
    let lower = new Raycaster(foot, down).intersectObject(village)[0].point.y
    expect(Math.abs(lower - sampleHenesysWalkY(foot.x, foot.z))).toBeLessThan(0.01)
    for (let i = edges.length - 1; i > 0; i--) {
      const front = edges[i]
      if (i > 1) expect(front - edges[i - 1]).toBeCloseTo(0.19)
      const mid = point((edges[i - 1] + front) / 2, side)
      const top = new Raycaster(mid, down).intersectObject(stairs)[0].point.y
      expect(top - lower).toBeGreaterThan(0.14)
      expect(top - lower).toBeLessThan(0.19)
      expect(sampleHenesysWalkY(mid.x, mid.z)).toBeCloseTo(top, 5)
      for (const y of [lower + 0.001, (lower + top) / 2, top - 0.001]) {
        const ray = new Raycaster(point(front + 0.04, side, y), forward.clone().negate())
        expect(ray.intersectObject(stairs)[0].distance).toBeCloseTo(0.04, 5)
      }
      lower = top
    }
  }
})

it('keeps the floor, sill, opening and landing distinct below the entire door swing', () => {
  const floor = new Raycaster(point(0.68), down).intersectObject(scene.getObjectByName('HalfTimber Interior plank')!)[0].point.y
  const sill = new Raycaster(point(0.83), down).intersectObject(scene.getObjectByName('Cottages CrazyStone')!)[0].point.y
  const hole = new Raycaster(point(0.75), down).intersectObject(scene.getObjectByName('Cottages Plaster')!)[0].point.y
  const landing = new Raycaster(point(1.1), down).intersectObject(stairs)[0].point.y
  expect(floor - house.y).toBeCloseTo(0.260, 5)
  expect(sill - house.y).toBeCloseTo(0.248, 5)
  expect(hole - house.y).toBeCloseTo(0.236, 5)
  expect(landing).toBeLessThan(hole - 0.01)
  expect(door.outsideStand.y).toBeCloseTo(landing, 5)
  checkDoorSwing('halfTimber', 'HalfTimber SingleDoorPivot', floor)
})

function checkDoorSwing(key: 'halfTimber' | 'blue', pivotName: string, floor: number) {
  const pivot = scene.getObjectByName(pivotName)!
  cottages.setDoorOpen(key, true)
  const openAngle = pivot.rotation.y
  expect(Math.abs(openAngle)).toBeGreaterThan(1.4)
  for (let i = 0; i <= 60; i++) {
    pivot.rotation.y = openAngle * i / 60
    pivot.updateMatrixWorld(true)
    expect(new Box3().setFromObject(pivot, true).min.y).toBeGreaterThan(floor)
  }
  cottages.setDoorOpen(key, false)
}

it('walks from the main road into the hall and back without snagging or floating', () => {
  const route = Array.from({ length: 164 }, (_, i) => point(3.307 - i * 0.02))
  let prev = route[0]
  let feetY = sampleHenesysWalkY(prev.x, prev.z)
  let entered = false
  const surfaces = [village, scene.getObjectByName('HalfTimber Interior plank')!, scene.getObjectByName('Cottages CrazyStone')!]
  for (const p of [...route, ...route.slice().reverse()]) {
    cottages.updateProximity(p.x, feetY + 1.4, p.z, 1 / 60)
    const move = resolveHenesysWorldCollision(p.x, p.z, prev.x, prev.z, 0.32, { feetY })
    const room = cottages.resolveCollision(prev.x, prev.z, move.x, move.z, 0.28)
    expect(Math.hypot(room.x - p.x, room.z - p.z)).toBeLessThan(1e-6)
    if (room.insideKey === 'halfTimber') entered = true
    const y = sampleHenesysWalkY(room.x, room.z)
    // Mirror forestScene's open-door floor overlap.
    const atDoor = door.state.doorOpen && Math.hypot(p.x - door.doorWorld.x, p.z - door.doorWorld.z) <= 0.85
    const next = room.floorY ?? (atDoor ? Math.max(y, door.floorWorldY) : y)
    const hit = new Raycaster(p, down).intersectObjects(surfaces)[0]
    expect(Math.abs(next - hit.point.y)).toBeLessThan(0.05)
    expect(Math.abs(next - feetY)).toBeLessThan(0.19)
    prev = p
    feetY = next
  }
  expect(entered).toBe(true)
  expect(door.state.playerInside).toBe(false)
})

it('slides along both edges and allows unobstructed travel across the road', () => {
  for (const side of [-1, 1]) {
    for (const z of [1.4, 1.77, 1.96, 2.15, 2.34, 2.53, 2.72, 2.91]) for (const inside of [false, true]) {
      const prev = point(z + 0.03, inside ? 0 : side)
      const next = point(z, inside ? side : 0)
      const feetY = sampleHenesysWalkY(prev.x, prev.z)
      const move = resolveHenesysWorldCollision(next.x, next.z, prev.x, prev.z, 0.32, { feetY })
      expect(move.hit).toBe(true)
      const delta = new Vector3(move.x, 0, move.z).sub(point(z, 0, 0))
      expect(delta.dot(right)).toBeCloseTo(side * (inside ? 0.24 : 0.88))
      expect(delta.dot(forward)).toBeCloseTo(0)
    }
    const prev = point(3.31, side)
    const next = point(3.31, -side)
    const result = resolveHenesysWorldCollision(next.x, next.z, prev.x, prev.z, 0.32, { feetY: sampleHenesysWalkY(prev.x, prev.z) })
    expect(result.hit).toBe(false)
  }
})

function burial(p: Vector3) {
  const grass = new Raycaster(new Vector3(p.x, 2, p.z), down).intersectObject(ground)[0].point.y
  return Math.min(sampleHenesysGroundY(p.x, p.z), grass) - p.y
}

it('embeds the blue porch in the slope without raising the landing into the door', () => {
  const blue = HENESYS_BUILDINGS.blue
  const entry = cottages.cottages.find(c => c.key === 'blue')!
  const stone = scene.getObjectByName('Cottages CarvedStone')!
  const axis = new Vector3(entry.doorNormal.x, 0, entry.doorNormal.z)
  const across = new Vector3(axis.z, 0, -axis.x)
  const local = (z: number, x = 0, y = 0) => new Vector3(blue.x, y, blue.z)
    .addScaledVector(axis, z).addScaledVector(across, x)
  // Cast from below, just inside the rounded edges and at the original floating spot.
  const up = down.clone().negate()
  const samples = [new Vector3(14.9931, -2, 17.3237)]
  for (const x of [-0.558, 0.558]) {
    for (const z of [1.512, 2.448]) samples.push(local(z, x, -2))
  }
  for (const p of samples) {
    const bottom = new Raycaster(p, up).intersectObject(stone)[0].point
    expect(burial(bottom)).toBeGreaterThanOrEqual(0.15)
  }
  const landing = new Raycaster(local(2.08), down).intersectObject(stone)[0].point.y
  const floor = new Raycaster(local(1.2), down).intersectObject(scene.getObjectByName('Blue Interior plank')!)[0].point.y
  expect(landing).toBeCloseTo(entry.outsideStand.y, 5)
  expect(floor).toBeCloseTo(entry.floorWorldY, 5)
  expect(floor - landing).toBeCloseTo(0.010, 5)
  checkDoorSwing('blue', 'Blue SingleDoorPivot', floor)
})

for (const [name, route, startY] of [['ropeBridge', ropeBridge, -1.50], ['shortBridge', shortBridge, -2.18]] as const) {
  const [ax, , az] = route.pose(0)
  const [bx, , bz] = route.pose(1)
  const origin = new Vector3(ax, 0, az)
  const axis = new Vector3(bx - ax, 0, bz - az)
  const length = axis.length()
  axis.normalize()
  const across = new Vector3(axis.z, 0, -axis.x)
  // Independently project onto forestScene's CONNECTOR_DECKS, including the actual village endpoint.
  const endY = sampleHenesysWalkY(bx, bz)
  const deck = (s: number) => startY + (endY - startY) * s / length
  const at = (s: number, side: number) => origin.clone().addScaledVector(axis, s).addScaledVector(across, side).setY(2)
  const steps = scene.getObjectByName('Henesys Connector Stone Stairs') as Mesh

  it(`${name} has five solid, overlapping stones embedded across the cliff`, () => {
    const { position, normal } = steps.geometry.attributes
    const bottoms: Vector3[] = []
    for (let i = 0; i < position.count; i++) {
      if (normal.getY(i) > -0.99) continue
      const p = new Vector3().fromBufferAttribute(position, i).applyMatrix4(steps.matrixWorld)
      if (Math.abs(p.clone().sub(origin).dot(across)) < 1) bottoms.push(p)
    }
    expect(bottoms).toHaveLength(20)
    const spans: { start: number; end: number }[] = []
    let depth = Infinity
    for (let i = 0; i < bottoms.length; i += 4) {
      const corners = bottoms.slice(i, i + 4)
      for (const [j, p] of corners.entries()) {
        const q = corners[(j + 1) % 4]
        depth = Math.min(depth, burial(p), burial(p.clone().lerp(q, 0.5)))
      }
      const s = corners.map(p => p.clone().sub(origin).dot(axis))
      spans.push({ start: Math.min(...s), end: Math.max(...s) })
    }
    expect(depth).toBeGreaterThanOrEqual(0.15)
    spans.sort((a, b) => a.start - b.start)
    for (let i = 1; i < spans.length; i++) {
      const overlap = spans[i - 1].end - spans[i].start
      expect(overlap).toBeGreaterThan(0.01)
      expect(overlap).toBeLessThan(0.04)
    }
  })

  it(`${name} follows the walkable ramp from the moss rock to the village without grass or road poking through`, () => {
    let error = 0, minClear = Infinity
    for (const side of [-0.55, 0, 0.55]) {
      let prev = at(0, side)
      for (let i = 0; i <= 40; i++) {
        const s = length * i / 40
        const p = at(s, side)
        const hits = new Raycaster(p, down).intersectObject(village)
        expect(hits[0].object === steps, `${name} at ${s} m, side ${side} m`).toBe(true)
        const y = hits[0].point.y
        error = Math.max(error, Math.abs(y - deck(s)))
        minClear = Math.min(minClear, y - hits.find(h => h.object === ground)!.point.y)
        const move = resolveHenesysWorldCollision(p.x, p.z, prev.x, prev.z, 0.32, { feetY: deck(s) })
        expect(Math.hypot(move.x - p.x, move.z - p.z)).toBeLessThan(1e-6)
        prev = p
      }
    }
    expect(error).toBeLessThan(0.015)
    expect(minClear).toBeGreaterThan(0.01)
    for (let i = 0; i <= 4; i++) {
      const [x, , z] = route.pose(i / 4)
      const p = new Vector3(x, 2, z)
      const y = new Raycaster(p, down).intersectObject(steps)[0].point.y
      expect(y).toBeCloseTo(deck(p.sub(origin).dot(axis)), 5)
    }
    for (const side of [-0.55, 0, 0.55]) {
      const road = new Raycaster(at(length + 0.03, side), down).intersectObject(village)[0]
      expect(road.object !== steps && road.object !== ground).toBe(true)
      expect(Math.abs(road.point.y - endY)).toBeLessThan(0.025)
    }
  })
}
