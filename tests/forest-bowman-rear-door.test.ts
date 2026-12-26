import { Box3, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh, Triangle, Vector3 } from 'three'
import { expect, it } from 'vitest'
import {
  addBowmanSchool, BOWMAN_SCHOOL_SPEC as school,
} from '../.vitepress/theme/maplestory/components/forestBowmanSchool'
import {
  resolveHenesysWorldCollision, sampleHenesysGroundWalkY, sampleHenesysGroundY,
} from '../.vitepress/theme/maplestory/components/forestHenesysWorld'

const doors = ['front', 'rear'] as const
type Door = typeof doors[number]

function point(id: Door, distance: number, side = 0) {
  const yaw = school.yaw + (id === 'rear' ? 118 * Math.PI / 180 : 0)
  return new Vector3(school.x + distance * Math.sin(yaw) + side * Math.cos(yaw), school.y + 0.24,
    school.z + distance * Math.cos(yaw) - side * Math.sin(yaw))
}

it.for(doors)('clears the entire %s swing including rings, straps and beveled edges', (id, { onTestFinished }) => {
  const house = addBowmanSchool(new Group())
  onTestFinished(() => house.dispose())
  const root = house.group
  root.updateMatrixWorld(true)
  const door = root.getObjectByName(`school_${id}_door`)!
  const hinges = ['left', 'right'].map(side => door.getObjectByName(`school_${id}_${side}_hinge`)!)
  const toDoor = door.matrixWorld.clone().invert()
  const sweep = new Box3(new Vector3(-1, 0.26, 3), new Vector3(1, 2.6, 5.35))
  const passage = new Box3(new Vector3(-0.62, 0.25, 3.88), new Vector3(0.62, 1.49, 5.4))
  const headroom = new Box3(new Vector3(-0.34, 1.49, 3.88), new Vector3(0.34, 1.9, 5.4))
  const beltGap = new Box3(new Vector3(-0.73, 0.25, 4.2), new Vector3(0.73, 2.8, 4.8))
  const steps = new Box3(new Vector3(-0.84, 0.12, 4.1), new Vector3(0.84, 1.9, 5.4))
  const obstacles: { face: Triangle; name: string }[] = []
  let bushCount = 0
  root.traverse(mesh => {
    if (!(mesh instanceof Mesh) || hinges.includes(mesh.parent!)) return
    const { attributes, index } = mesh.geometry
    const local = toDoor.clone().multiply(mesh.matrixWorld)
    const name = mesh.name || mesh.geometry.type
    const timber = name === 'school_timber' || name === 'school_mid_band'
    const bush = id === 'rear' && mesh instanceof InstancedMesh && name === 'school_bush'
    for (let i = 0; i < (mesh instanceof InstancedMesh ? mesh.count : 1); i++) {
      const matrix = local.clone()
      if (mesh instanceof InstancedMesh) {
        const instance = new Matrix4()
        mesh.getMatrixAt(i, instance)
        matrix.multiply(instance)
      }
      mesh.geometry.computeBoundingBox()
      const bounds = mesh.geometry.boundingBox!.clone().applyMatrix4(matrix)
      if (id === 'rear' && mesh.parent === door) expect(bounds.max.y).toBeLessThan(2.17)
      if (!bounds.intersectsBox(sweep) && !timber && !bush) continue
      const vertices = Array.from({ length: attributes.position.count }, (_, v) =>
        new Vector3().fromBufferAttribute(attributes.position, v).applyMatrix4(matrix))
      if (bush) {
        bushCount++
        expect(Math.min(...vertices.map(v => Math.hypot(v.x, v.z))), `bush ${i + 1}`).toBeGreaterThan(4.15 + 0.05)
      }
      const vertex = (v: number) => vertices[index ? index.getX(v) : v]
      for (let j = 0; j < (index?.count ?? vertices.length); j += 3) {
        const face = new Triangle(vertex(j), vertex(j + 1), vertex(j + 2))
        if (id === 'rear' && ((timber && beltGap.intersectsTriangle(face)) || (bush && steps.intersectsTriangle(face))
          || passage.intersectsTriangle(face) || headroom.intersectsTriangle(face))) {
          throw new Error(`${name} blocks rear arch at ${face.getMidpoint(new Vector3()).toArray()}`)
        }
        if (sweep.intersectsTriangle(face)) obstacles.push({ face, name })
      }
    }
  })

  if (id === 'rear') expect(bushCount).toBe(30)
  house.toggleDoor(true, id)
  const samples = 180
  for (const [i, hinge] of hinges.entries()) {
    const angle = hinge.rotation.y
    expect(angle).toBeCloseTo((i === 0 ? 1 : -1) * (id === 'front' ? 1 : -1) * Math.PI / 2)
    const parts = hinge.children.map(child => {
      const mesh = child as Mesh
      const pos = mesh.geometry.attributes.position
      const vertices = Array.from({ length: pos.count }, (_, v) =>
        new Vector3().fromBufferAttribute(pos, v).applyMatrix4(mesh.matrix))
      const radius = Math.max(...vertices.map(v => Math.hypot(v.x, v.z)))
      // Even at the extreme corner neither leaf can reach the opposite half.
      expect(Math.abs(hinge.position.x) - radius).toBeGreaterThan(0.001)
      // Inflate by the maximum motion between a pose and its nearest sample.
      const margin = radius * Math.abs(angle) / (2 * samples)
      const box = new Box3().setFromPoints(vertices).expandByScalar(margin)
      // Bound the arched top by tangent planes through the outermost actual vertices.
      const planes = mesh.geometry instanceof ExtrudeGeometry ? Array.from({ length: 48 }, (_, k) => {
        const a = Math.PI / 2 * k / 48
        const n = new Vector3((i === 0 ? -1 : 1) * Math.cos(a), Math.sin(a), 0)
        return { n, max: Math.max(...vertices.map(v => n.dot(v))) + margin }
      }) : []
      return { box, planes }
    })
    const tri = new Triangle()
    for (let j = 0; j <= samples; j++) {
      hinge.rotation.y = angle * j / samples
      hinge.updateMatrix()
      const inverse = hinge.matrix.clone().invert()
      for (const { face, name } of obstacles) {
        tri.a.copy(face.a).applyMatrix4(inverse)
        tri.b.copy(face.b).applyMatrix4(inverse)
        tri.c.copy(face.c).applyMatrix4(inverse)
        for (const { box, planes } of parts) {
          if (!box.intersectsTriangle(tri)) continue
          if (planes.some(({ n, max }) => Math.min(n.dot(tri.a), n.dot(tri.b), n.dot(tri.c)) > max)) continue
          throw new Error(`${hinge.name} vs ${name} at ${90 * j / samples}° near ${face.getMidpoint(new Vector3()).toArray()}`)
        }
      }
    }
  }
})

it.for(doors)('walks out and back through the %s door on the actual Henesys ground', (id, { onTestFinished }) => {
  const house = addBowmanSchool(new Group(), { getGroundY: sampleHenesysGroundY })
  onTestFinished(() => house.dispose())
  const hinge = house.group.getObjectByName(`school_${id}_left_hinge`)!
  for (const speed of [4.8, 8.5, 12.24]) {
    let p = point(id, 0)
    for (const dir of [1, -1]) {
      const steps = Math.ceil(9 / (speed / 60))
      for (let i = 1; i <= steps; i++) {
        const distance = dir === 1 ? Math.min(9, speed * i / 60) : Math.max(0, 9 - speed * i / 60)
        const q = point(id, distance)
        const world = resolveHenesysWorldCollision(q.x, q.z, p.x, p.z, 0.32, { feetY: p.y })
        const step = house.resolveCollision(p.x, p.z, world.x, world.z, p.y, false, 0.28)
        expect(step.hit).toBe(false)
        expect(step.x).toBeCloseTo(q.x, 6)
        expect(step.z).toBeCloseTo(q.z, 6)
        const floors = house.getFloorHits(q.x, q.z, p.y).filter(h => h.y <= p.y + 0.45)
        const ground = sampleHenesysGroundWalkY(q.x, q.z)
        q.y = Math.max(ground, ...floors.map(h => h.y))
        if (id === 'rear') {
          expect(Math.abs(q.y - p.y)).toBeLessThan(0.083)
          if (distance < 4.8) expect(q.y).toBeCloseTo(school.y + 0.24)
          if (distance >= 5.4) expect(q.y).toBeCloseTo(ground)
        }
        house.update(i / 60, 1 / 60, false, false, 0, q.clone().setY(q.y + 1.48))
        if (Math.abs(distance - 4.45) < 0.11) expect(Math.abs(hinge.rotation.y)).toBeGreaterThan(1.3)
        p = q
      }
      expect(house.isInside(p.x, p.z)).toBe(dir < 0)
      for (let frame = 0; frame < 120; frame++) house.update(frame / 60, 1 / 60, false, false, 0)
      expect(hinge.rotation.y).toBeCloseTo(0, 6)
    }
  }
})

it.for([4.42, 4.8])('smoothly clears a stationary player at rear z=%f on manual close', (z, { onTestFinished }) => {
  const house = addBowmanSchool(new Group())
  onTestFinished(() => house.dispose())
  const hinge = house.group.getObjectByName('school_rear_left_hinge')!
  const p = point('rear', z)
  house.toggleDoor(true, 'rear')
  expect(house.toggleDoor(false, 'rear')).toBe(false)
  let maxStep = 0
  for (let frame = 1; frame <= 120; frame++) {
    house.update(frame / 60, 1 / 60, false, false, 0, p.clone().setY(p.y + 1.48))
    const step = house.resolveCollision(p.x, p.z, p.x, p.z, p.y, false)
    const movement = Math.hypot(step.x - p.x, step.z - p.z)
    maxStep = Math.max(maxStep, movement)
    p.set(step.x, p.y, step.z)
  }
  expect(Math.abs(hinge.rotation.y)).toBe(0)
  expect(maxStep).toBeLessThanOrEqual(0.15)
  expect(Math.hypot(p.x - school.x, p.z - school.z)).toBeCloseTo(4.15 - 0.28, 6)
})

it('keeps an approaching player outside during and after a manual rear close', ({ onTestFinished }) => {
  const house = addBowmanSchool(new Group())
  onTestFinished(() => house.dispose())
  const p = point('rear', 5.35)
  const walk = point('rear', 0).sub(point('rear', 4.8 / 60))
  house.toggleDoor(true, 'rear')
  house.toggleDoor(false, 'rear')
  for (let frame = 1; frame <= 120; frame++) {
    house.update(frame / 60, 1 / 60, false, false, 0, p.clone().setY(p.y + 1.48))
    const step = house.resolveCollision(p.x, p.z, p.x + walk.x, p.z + walk.z, p.y, false)
    expect(Math.hypot(step.x - p.x, step.z - p.z)).toBeLessThanOrEqual(0.15)
    expect(Math.hypot(step.x - school.x, step.z - school.z)).toBeGreaterThanOrEqual(4.45 + 0.28)
    p.set(step.x, p.y, step.z)
  }
})

it('selects each entrance independently and holds a manual close from both sides', ({ onTestFinished }) => {
  const house = addBowmanSchool(new Group())
  onTestFinished(() => house.dispose())
  for (const id of doors) {
    const hinge = house.group.getObjectByName(`school_${id}_left_hinge`)!
    for (const dir of [1, -1]) {
      const p = point(id, dir === 1 ? 3.5 : 5.1)
      expect(house.isNearDoor(p.x, p.z)).toBe(true)
      expect(house.isNearDoor(p.x, p.z, 0.2)).toBe(false)
      expect(house.nearbyDoor(p.x, p.z)).toBe(id)
      expect(house.nearbyDoor(p.x, p.z, 2.25, school.y + 2.35)).toBeNull()
      const camera = p.clone().setY(p.y + 1.48)
      house.update(0, 0, true, false, 0, camera)
      expect(Math.abs(hinge.rotation.y)).toBeCloseTo(Math.PI / 2)
      expect(house.toggleDoor(true, id)).toBe(false)
      house.update(0, 0, true, false, 0, camera)
      const q = point(id, dir === 1 ? 4 : 4.6)
      const blocked = house.resolveCollision(p.x, p.z, q.x, q.z, p.y, false)
      expect(blocked.hit).toBe(true)
      expect(hinge.rotation.y).toBeCloseTo(0)
      expect(house.toggleDoor(true, id)).toBe(true)
      expect(house.resolveCollision(p.x, p.z, q.x, q.z, p.y, false).hit).toBe(false)
      house.update(0, 0, true, false, 0, point(id, 0).setY(p.y + 1.48))
    }
  }
  expect(house.toggleDoor(true)).toBe(true)
  expect(house.group.getObjectByName('school_rear_left_hinge')!.rotation.y).toBeCloseTo(0)
  house.update(0, 0.06, false, false, 0)
  house.toggleDoor(false, 'rear')
  house.update(0, 0.08, false, false, 0)
  const p = point('rear', 5, 0)
  const q = point('rear', 5, 0.38)
  expect(house.resolveCollision(p.x, p.z, q.x, q.z, p.y, false).hit).toBe(true)
})
