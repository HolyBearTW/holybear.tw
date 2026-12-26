import {
  Box3, BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh,
  Matrix4, Mesh, PlaneGeometry, Ray, RingGeometry, TorusGeometry, Triangle, Vector3,
} from 'three'
import { expect, it } from 'vitest'
import {
  addForestMagicLibrary, MAGIC_LIBRARY_CENTER, MAGIC_LIBRARY_STAND_POSE,
} from '../.vitepress/theme/maplestory/components/forestMagicLibrary'

function triangles(mesh: Mesh) {
  const { index, attributes } = mesh.geometry
  const vertices = Array.from({ length: attributes.position.count }, (_, i) =>
    new Vector3().fromBufferAttribute(attributes.position, i).applyMatrix4(mesh.matrixWorld)
  )
  const faces = []
  for (let i = 0; i < (index?.count ?? vertices.length); i += 3) {
    const a = vertices[index ? index.getX(i) : i]
    const b = vertices[index ? index.getX(i + 1) : i + 1]
    const c = vertices[index ? index.getX(i + 2) : i + 2]
    faces.push({ face: new Triangle(a, b, c), box: new Box3().setFromPoints([a, b, c]) })
  }
  return faces
}

// Separating axes for two triangles, including in-plane axes for coplanar faces.
function separated(a: Triangle, b: Triangle, clearance: number) {
  const edges = (t: Triangle) => [t.b.clone().sub(t.a), t.c.clone().sub(t.b), t.a.clone().sub(t.c)]
  const separates = (axis: Vector3) => {
    const a0 = axis.dot(a.a), a1 = axis.dot(a.b), a2 = axis.dot(a.c)
    const b0 = axis.dot(b.a), b1 = axis.dot(b.b), b2 = axis.dot(b.c)
    const margin = clearance * axis.length()
    return Math.max(a0, a1, a2) + margin < Math.min(b0, b1, b2) || Math.max(b0, b1, b2) + margin < Math.min(a0, a1, a2)
  }
  const na = a.getNormal(new Vector3()), nb = b.getNormal(new Vector3())
  if (separates(na) || separates(nb)) return true
  const ea = edges(a), eb = edges(b)
  const axis = new Vector3()
  return ea.some(u => separates(axis.crossVectors(na, u)) || eb.some(v => separates(axis.crossVectors(u, v))))
    || eb.some(v => separates(axis.crossVectors(nb, v)))
}

it('keeps mirrored leaves clear of the doorway throughout their inward swing', ({ onTestFinished }) => {
  const library = addForestMagicLibrary(new Group())
  onTestFinished(() => library.dispose())
  const root = library.group
  root.updateMatrixWorld(true)
  const hinges = ['left', 'right'].map(side => root.getObjectByName(`library_door_${side}_hinge`)!)
  const leaves = hinges.map(hinge => hinge.children.find(c => c instanceof Mesh && c.geometry instanceof ExtrudeGeometry) as Mesh)
  let radius = 0
  const mirrored = leaves.map((leaf, i) => {
    const pos = leaf.geometry.attributes.position
    return new Set(Array.from({ length: pos.count }, (_, j) => {
      const v = new Vector3().fromBufferAttribute(pos, j).applyMatrix4(leaf.matrixWorld).sub(root.position)
      radius = Math.max(radius, Math.hypot(v.x - hinges[i].position.x, v.z - hinges[i].position.z))
      v.z *= i === 0 ? -1 : 1
      return v.toArray().map(n => n.toFixed(6)).join(',')
    }))
  })
  expect(mirrored[0]).toEqual(mirrored[1])
  // Even the farthest beveled corner cannot cross the centre plane.
  expect(hinges[1].position.z - radius).toBeGreaterThan(0.001)
  const [left, right] = leaves.map(leaf => new Box3().setFromObject(leaf, true))
  const sill = new Box3().setFromObject(root.getObjectByName('library_door_threshold')!, true)
  expect(left.min.y - sill.max.y).toBeCloseTo(0.006, 6)
  expect(right.min.z - left.max.z).toBeCloseTo(0.012, 6)
  const obstacles = ['door_brass_trim', 'door_wood_frame', 'inner_wall', 'door_threshold'].map(name => ({
    name, faces: triangles(root.getObjectByName('library_' + name) as Mesh),
  }))
  library.toggleDoor(true)
  const angles = hinges.map(hinge => hinge.rotation.y)
  expect(angles[0]).toBeCloseTo(Math.PI / 2)
  expect(angles[1]).toBeCloseTo(-angles[0])
  // At most half a sample separates any pose from a tested pose. Expand by the corresponding
  // arc length so even triangle motion between samples is covered by the separation check.
  const samples = 360
  const clearance = radius * angles[0] / (2 * samples)
  for (let j = 0; j <= samples; j++) {
    for (const [i, leaf] of leaves.entries()) {
      hinges[i].rotation.y = angles[i] * j / samples
      hinges[i].updateMatrixWorld(true)
      const bounds = new Box3().setFromObject(leaf, true)
      bounds.expandByScalar(clearance)
      const panels = triangles(leaf)
      for (const p of panels) p.box.expandByScalar(clearance)
      for (const { name, faces } of obstacles) {
        const hit = faces.some(({ face, box }) => bounds.intersectsBox(box) && bounds.intersectsTriangle(face)
          && panels.some(p => box.intersectsBox(p.box) && !separated(face, p.face, clearance)))
        expect(hit, `${hinges[i].name} vs ${name} at ${90 * j / samples}°`).toBe(false)
      }
    }
  }
})

it('keeps the library base belt level and both open ends buried in the west door frame', ({ onTestFinished }) => {
  const library = addForestMagicLibrary(new Group())
  onTestFinished(() => library.dispose())
  const exterior = library.group.getObjectByName('library_exterior')!
  const belts = exterior.children.filter((child): child is Mesh<TorusGeometry> =>
    child instanceof Mesh && child.geometry instanceof TorusGeometry && child.position.y < 2.65
  )
  expect(belts).toHaveLength(1)
  const [belt] = belts
  belt.updateMatrix()
  const { attributes, index, parameters } = belt.geometry
  const vertices = Array.from({ length: attributes.position.count }, (_, i) =>
    new Vector3().fromBufferAttribute(attributes.position, i).applyMatrix4(belt.matrix)
  )

  // Check faces as well as the endpoints, so a triangle spanning the gap cannot slip through.
  const doorway = new Box3(new Vector3(-7, 0, -0.9), new Vector3(-5, 2.65, 0.9))
  const face = new Triangle()
  const indices = index!.array
  for (let i = 0; i < indices.length; i += 3) {
    face.setFromPointsAndIndices(vertices, indices[i], indices[i + 1], indices[i + 2])
    expect(doorway.intersectsTriangle(face)).toBe(false)
  }
  const bounds = new Box3().setFromPoints(vertices)
  expect(bounds.min.y).toBeGreaterThanOrEqual(0.18 - 0.14)
  expect(bounds.max.y).toBeLessThanOrEqual(0.18 + 0.14)

  // Opposite vertices on each tube cross-section give its center.
  const stride = parameters.tubularSegments + 1
  const centers = vertices.slice(0, stride).map((v, i) =>
    v.clone().lerp(vertices[i + stride * parameters.radialSegments / 2], 0.5)
  )
  for (const center of centers) expect(center.y).toBeCloseTo(0.18, 6)
  expect(centers[0].z).toBeCloseTo(-centers[stride - 1].z, 6)
  expect(Math.abs(centers[0].z)).toBeCloseTo(1.07, 2)

  const wood = exterior.getObjectByName('library_door_wood_frame') as Mesh
  wood.updateMatrix()
  const frame = new Box3().setFromBufferAttribute(wood.geometry.attributes.position).applyMatrix4(wood.matrix)
  for (const end of [0, stride - 1]) {
    for (let i = end; i < vertices.length; i += stride) {
      const { x, z } = vertices[i]
      expect(x).toBeGreaterThan(frame.min.x)
      expect(x).toBeLessThan(frame.max.x)
      expect(Math.abs(z)).toBeGreaterThan(0.9)
      expect(Math.abs(z)).toBeLessThan(1.14)
    }
  }
})

it('separates doorway arch frames and bridge planks from the deck to avoid z-fighting', ({ onTestFinished }) => {
  const library = addForestMagicLibrary(new Group())
  onTestFinished(() => library.dispose())
  library.group.updateMatrixWorld(true)

  const exterior = library.group.getObjectByName('library_exterior')!
  const archFrames = exterior.children.filter((child): child is Mesh<ExtrudeGeometry> =>
    child instanceof Mesh && child.geometry instanceof ExtrudeGeometry && Math.abs(child.position.x + 5.67) < 0.05
  )
  expect(archFrames).toHaveLength(2)

  // Both arch frames must not share the same inner wall Z plane (|z| separation >= 2.5cm).
  const innerAbsZs = archFrames.map((mesh) => {
    const pos = mesh.geometry.getAttribute('position')
    let minAbsZ = Infinity
    const v = new Vector3()
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrix)
      if (v.y <= 1.76) {
        minAbsZ = Math.min(minAbsZ, Math.abs(v.z))
      }
    }
    return minAbsZ
  }).sort((a, b) => a - b)
  expect(innerAbsZs[0]).toBeLessThan(0.9)
  expect(innerAbsZs[1]).toBeGreaterThan(0.92)
  expect(innerAbsZs[1] - innerAbsZs[0]).toBeGreaterThan(0.025)

  // Bridge planks must not extend deeply into the circular deck at y = 0.
  const bridge = library.group.getObjectByName('library_starlight_bridge')!
  const plankInst = bridge.children.find((child): child is InstancedMesh => child instanceof InstancedMesh)!
  expect(plankInst).toBeDefined()
  plankInst.geometry.computeBoundingBox()
  const halfH = (plankInst.geometry.boundingBox!.max.y - plankInst.geometry.boundingBox!.min.y) * 0.5
  const m = new Matrix4()
  const pos = new Vector3()
  let maxPlankX = -Infinity
  let minPlankTopY = Infinity
  for (let i = 0; i < plankInst.count; i++) {
    plankInst.getMatrixAt(i, m)
    pos.setFromMatrixPosition(m)
    maxPlankX = Math.max(maxPlankX, pos.x)
    minPlankTopY = Math.min(minPlankTopY, pos.y + halfH)
  }
  expect(maxPlankX).toBeLessThan(-6.6)
  expect(minPlankTopY).toBeGreaterThan(0.012)

  const beams = bridge.children.filter((child): child is Mesh<BoxGeometry> =>
    child instanceof Mesh && child.geometry instanceof BoxGeometry && child.geometry.parameters.height === 0.24
  )
  expect(beams).toHaveLength(2)
  for (const beam of beams) {
    const beamTop = new Box3().setFromObject(beam).max.y
    for (let i = 0; i < plankInst.count; i++) {
      plankInst.getMatrixAt(i, m)
      const bottom = plankInst.geometry.boundingBox!.clone().applyMatrix4(m.premultiply(plankInst.matrixWorld)).min.y
      expect(beamTop - bottom).toBeGreaterThan(0)
      expect(beamTop - bottom).toBeLessThan(0.011)
    }
  }

  // Trace the actual 48-sided rim at the two ends of the rotated plank's flat top edge.
  // The deck is convex, so overlap at both ends covers the entire edge.
  const deck = exterior.children.find(c => c instanceof Mesh && c.geometry instanceof CylinderGeometry
    && c.geometry.parameters.radiusTop === 6.9) as Mesh
  const deckTop = new Box3().setFromObject(deck).max.y
  const rim = triangles(deck)
  plankInst.getMatrixAt(plankInst.count - 1, m)
  m.premultiply(plankInst.matrixWorld)
  const points = plankInst.geometry.attributes.position
  const top = Array.from({ length: points.count }, (_, i) => new Vector3().fromBufferAttribute(points, i))
    .filter(v => v.y === plankInst.geometry.boundingBox!.max.y)
  const endX = Math.max(...top.map(v => v.x))
  const edge = top.filter(v => v.x === endX).sort((a, b) => a.z - b.z)
  expect(edge.at(-1)!.z - edge[0].z).toBeGreaterThan(2.36)
  for (const point of [edge[0], edge.at(-1)!]) {
    point.applyMatrix4(m)
    const ray = new Ray(new Vector3(point.x - 1, deckTop - 1e-6, point.z), new Vector3(1, 0, 0))
    const contact = new Vector3()
    expect(rim.some(({ face }) => ray.intersectTriangle(face.a, face.b, face.c, true, contact))).toBe(true)
    expect(point.x).toBeGreaterThan(contact.x)
    expect(point.y - deckTop).toBeGreaterThan(0.012)
  }
})

it('overlaps the carpet trim and keeps the lantern caps away from the sign face', ({ onTestFinished }) => {
  const library = addForestMagicLibrary(new Group())
  onTestFinished(() => library.dispose())
  library.group.updateMatrixWorld(true)
  const interior = library.group.getObjectByName('library_interior_structure')!
  const rug = interior.children.find(c => c instanceof Mesh && c.geometry instanceof CircleGeometry
    && c.geometry.parameters.radius === 3.15) as Mesh<CircleGeometry>
  const rim = interior.children.find(c => c instanceof Mesh && c.geometry instanceof RingGeometry) as Mesh<RingGeometry>
  expect(rug.geometry.parameters.radius - rim.geometry.parameters.innerRadius).toBeCloseTo(0.005, 6)
  expect(rim.position.y - rug.position.y).toBeCloseTo(0.006, 6)

  const exterior = library.group.getObjectByName('library_exterior')!
  const sign = exterior.children.find(group => group.children.some(c => c instanceof Mesh && c.geometry instanceof PlaneGeometry))!
  const face = sign.children.find(c => c instanceof Mesh && c.geometry instanceof PlaneGeometry)!
  const caps = sign.children.filter(c => c instanceof Mesh && c.geometry instanceof ConeGeometry)
  expect(caps).toHaveLength(2)
  const panel = new Box3().setFromObject(face, true)
  for (const cap of caps) {
    const box = new Box3().setFromObject(cap, true)
    expect(Math.max(box.min.z - panel.max.z, panel.min.z - box.max.z)).toBeGreaterThan(0.019)
  }
})

it('keeps 3D Grendel grounded and clear of the desk while greeting visitors on both floors', ({ onTestFinished }) => {
  const library = addForestMagicLibrary(new Group())
  onTestFinished(() => library.dispose())
  const root = library.group
  root.updateMatrixWorld(true)
  const pivot = root.getObjectByName('npc_grendel_pivot')!
  const model = pivot.getObjectByName('npc_3d_grendel')!
  const head = model.getObjectByName('head')!
  const plate = pivot.getObjectByName('npc_grendel_nameplate')!
  const desk = new Box3().setFromObject(root.getObjectByName('library_grendel_desk')!, true)
  const feet = pivot.getWorldPosition(new Vector3())
  const bounds = new Box3().setFromObject(model, true)
  expect(pivot.rotation.y).toBeCloseTo(-Math.PI / 2)
  expect(feet.y).toBeCloseTo(MAGIC_LIBRARY_CENTER.y + 0.28)
  expect(bounds.max.x - bounds.min.x).toBeGreaterThan(0.5)
  expect(bounds.max.y - feet.y).toBeCloseTo(1.85)
  expect(plate.position.y).toBeCloseTo(1.85 + 0.24)
  expect(desk.min.x - feet.x).toBeCloseTo(0.66)

  let t = 0
  for (const side of [-1, 1]) {
    const camera = feet.clone().add(new Vector3(0, side < 0 ? 1.5 : 5, side * 3))
    for (let i = 0; i < 30; i++) {
      t += 0.1
      library.update(t, 0.1, false, false, 0, camera)
      bounds.setFromObject(model, true)
      expect(bounds.min.y).toBeCloseTo(feet.y, 6)
      expect(desk.min.x - bounds.max.x).toBeGreaterThan(0.05)
    }
    expect(pivot.rotation.y + Math.PI / 2).toBeCloseTo(side * 0.66, 4)
    expect(head.rotation.y * side).toBeGreaterThan(0)
    if (side > 0) expect(head.rotation.x).toBeLessThan(-0.1)
    const toCamera = camera.sub(plate.getWorldPosition(new Vector3())).normalize()
    expect(plate.getWorldDirection(new Vector3()).dot(toCamera)).toBeCloseTo(1, 6)
  }
})

it('admits a 56 cm player at 61% open and blocks sideways motion at the beveled face', ({ onTestFinished }) => {
  const library = addForestMagicLibrary(new Group())
  onTestFinished(() => library.dispose())
  const { z, floorY } = MAGIC_LIBRARY_STAND_POSE
  library.toggleDoor()
  library.update(0, -Math.log(1 - 0.609) / 10, false, false, 0)
  expect(library.resolveCollision(6.87, z, 6.95, z, floorY, false).hit).toBe(true)
  library.update(0, 0.001, false, false, 0)
  const hinge = library.group.getObjectByName('library_door_left_hinge')!
  expect(hinge.rotation.y / (Math.PI / 2)).toBeCloseTo(0.61, 2)
  let x = 6.87
  for (let i = 0; i < 25; i++) {
    const step = library.resolveCollision(x, z, x + 0.08, z, floorY, false)
    expect(step.x).toBeCloseTo(x + 0.08, 6)
    expect(step.z).toBeCloseTo(z, 6)
    x = step.x
  }
  library.update(0, 0, true, false, 0)
  library.group.updateMatrixWorld(true)
  const leaf = new Box3().setFromObject(hinge.children[0], true)
  const side = library.resolveCollision(8.12, z - 0.45, 8.12, z - 0.55, floorY, false)
  expect(side.hit).toBe(true)
  expect(side.z - leaf.max.z).toBeCloseTo(0.28, 6)
})

it.for([4.8, 8.5, 12.24])('walks out from the library stop at %s m/s without a push or pause', (speed, { onTestFinished }) => {
  const library = addForestMagicLibrary(new Group())
  onTestFinished(() => library.dispose())
  const { x: startX, z, floorY } = MAGIC_LIBRARY_STAND_POSE
  let x: number = startX
  const dt = 1 / 60
  for (let i = 0; i < Math.ceil(4 / (speed * dt)); i++) {
    const next = x - speed * dt
    const step = library.resolveCollision(x, z, next, z, floorY, false, 0.28)
    expect(step.x).toBeCloseTo(next, 6)
    expect(step.z).toBeCloseTo(z, 6)
    expect(library.getFloorHits(step.x, step.z, floorY).some(hit => hit.y === floorY)).toBe(true)
    x = step.x
    library.update(i * dt, dt, false, false, 0)
  }
  expect(x).toBeLessThan(MAGIC_LIBRARY_CENTER.x - 6.9)
  expect(library.group.getObjectByName('library_door_left_hinge')!.rotation.y).toBeGreaterThan(1.48)
})

it.for([0, -0.45, 0.45])('holds a paused manual close and reopens without a shove at offset %s', (offset, { onTestFinished }) => {
  const library = addForestMagicLibrary(new Group())
  onTestFinished(() => library.dispose())
  const { z: centerZ, floorY } = MAGIC_LIBRARY_STAND_POSE
  const z = centerZ + offset
  library.update(0, 0, true, false, 0)
  expect(library.toggleDoor(true)).toBe(true)
  expect(library.toggleDoor(true)).toBe(false)
  const hinge = library.group.getObjectByName('library_door_left_hinge')!
  const outside = library.resolveCollision(6.87, z, 7.1, z, floorY, false)
  expect(Math.hypot(outside.x - MAGIC_LIBRARY_CENTER.x, outside.z - centerZ)).toBeCloseTo(5.85 + 0.28, 6)
  // Between the wall midline (7.35) and the closed leaf (7.638) the player is still outside.
  const inJamb = library.resolveCollision(7.5, z, 7.58, z, floorY, false)
  expect(inJamb.x).toBeLessThan(7.638 - 0.28)
  let x = 8.1
  for (let i = 0; i < 10; i++) {
    x = library.resolveCollision(x, z, x - 0.08, z, floorY, false).x
    expect(x).toBeGreaterThanOrEqual(7.969)
    expect(hinge.rotation.y).toBe(0)
  }
  library.update(0, 1 / 60, false, false, 0)
  expect(library.toggleDoor()).toBe(true)
  for (let i = 0; i < 20; i++) {
    library.update(i / 60, 1 / 60, false, false, 0)
    const step = library.resolveCollision(x, z, x - 0.08, z, floorY, false)
    expect(step.x).toBeCloseTo(x - 0.08, 6)
    expect(step.z).toBeCloseTo(z, 6)
    x = step.x
  }
})
