import {
  BoxGeometry, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Shape, SphereGeometry,
  type BufferGeometry, type Object3D,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const LOFT_WARDROBE = { x: 1.96, y: 1.45, z: 7.12, yaw: -2.28 } as const
export const LOFT_WARDROBE_SCALE = 0.88

export interface CabinWardrobeHandle {
  root: Group
  isNearWardrobe(px: number, py: number, pz: number, radius?: number): boolean
  dispose(): void
}

export function addCabinWardrobe(parent: Object3D): CabinWardrobeHandle {
  const root = new Group()
  root.name = 'loftWardrobe'
  const { x, y, z, yaw } = LOFT_WARDROBE
  root.position.set(x, y, z)
  root.rotation.y = yaw
  root.scale.setScalar(LOFT_WARDROBE_SCALE)
  parent.add(root)

  const walnut = new MeshStandardMaterial({ color: 0x673826 })
  const panel = new MeshStandardMaterial({ color: 0x995334 })
  const trim = new MeshStandardMaterial({ color: 0xc48049 })
  const brass = new MeshStandardMaterial({ color: 0xffc563, metalness: .52, roughness: .32 })
  const mirror = new MeshStandardMaterial({
    color: 0xd6efff, emissive: 0x63869e, roughness: .14, metalness: .65,
  })
  const glint = new MeshStandardMaterial({ color: 0xf4fcff, emissive: 0x94baca })

  // Batch indexed details by finish, keeping the non-indexed crown separate.
  const batches = new Map<MeshStandardMaterial, BufferGeometry[]>()
  function detail(material: MeshStandardMaterial, geometry: BufferGeometry) {
    if (!batches.has(material)) batches.set(material, [])
    batches.get(material)!.push(geometry)
  }
  const cube = new BoxGeometry()
  function box(material: MeshStandardMaterial, w: number, h: number, d: number,
    cx: number, cy: number, cz: number, angle = 0) {
    detail(material, cube.clone().scale(w, h, d).rotateZ(angle).translate(cx, cy, cz))
  }

  box(walnut, .8, 1.28, .36, 0, .68, -.03)
  box(walnut, .86, .07, .4, 0, .035, -.01)
  box(trim, .84, .018, .394, 0, .079, -.01)
  box(panel, .74, .15, .026, 0, .174, .159)
  box(trim, .8, .018, .39, 0, .265, -.01)
  for (const side of [-1, 1]) {
    const cx = side * .192
    box(panel, .372, 1, .026, cx, .79, .159)
    for (const edge of [-1, 1]) {
      box(trim, .018, .944, .018, cx + edge * .153, .79, .18)
      box(trim, .288, .018, .018, cx, .79 + edge * .463, .18)
    }
    for (const [kx, ky] of [[cx, .174], [side * .046, .75]]) {
      detail(brass, new SphereGeometry(.021, 10, 6).translate(kx, ky, .189))
    }
  }
  box(walnut, .26, .88, .012, -.192, .79, .176)
  box(panel, .236, .856, .012, -.192, .79, .184)
  box(mirror, .288, .908, .012, .192, .79, .177)
  box(glint, .019, .321, .002, .192, 1.01, .185, -.86)
  box(glint, .007, .21, .002, .229, .966, .185, -.86)

  // Brass hanger and curled hook on the raised left panel.
  function stroke(ax: number, ay: number, bx: number, by: number) {
    box(brass, Math.hypot(bx - ax, by - ay) + .003, .009, .006,
      -.192 + (ax + bx) / 2, .91 + (ay + by) / 2, .194, Math.atan2(by - ay, bx - ax))
  }
  stroke(-.09, 0, .09, 0)
  stroke(-.09, 0, 0, .047)
  stroke(.09, 0, 0, .047)
  stroke(0, .047, .018, .069)
  stroke(.018, .069, .01, .087)
  stroke(.01, .087, -.01, .087)
  stroke(-.01, .087, -.018, .072)

  box(walnut, .86, .05, .4, 0, 1.32, -.01)
  box(trim, .84, .016, .406, 0, 1.34, -.007)
  const arch = new Shape()
  arch.moveTo(-.4, 1.34)
  arch.bezierCurveTo(-.18, 1.34, -.16, 1.48, 0, 1.48)
  arch.bezierCurveTo(.16, 1.48, .18, 1.34, .4, 1.34)
  arch.closePath()
  const crown = new ExtrudeGeometry(arch, { depth: .045, bevelEnabled: false, curveSegments: 10 })
  root.add(new Mesh(crown.translate(0, 0, .14), panel))
  for (const side of [-1, 1]) {
    detail(trim, new SphereGeometry(1, 10, 6).scale(.067, .017, .009)
      .rotateZ(-side * .33).translate(side * .092, 1.392, .186))
  }
  box(brass, .054, .054, .014, 0, 1.414, .19, Math.PI / 4)

  cube.dispose()
  const geometries: BufferGeometry[] = [crown]
  for (const [material, pieces] of batches) {
    const geometry = mergeGeometries(pieces)
    for (const piece of pieces) piece.dispose()
    geometries.push(geometry)
    root.add(new Mesh(geometry, material))
  }

  return {
    root,
    isNearWardrobe(px, py, pz, radius = 2.05) {
      return parent.visible && root.parent === parent && py >= 1.05 && py <= 2.4
        && Math.hypot(px, pz - 5.55) <= 3.05 && Math.hypot(px - x, pz - z) <= radius
    },
    dispose() {
      root.removeFromParent()
      for (const geometry of geometries) geometry.dispose()
      for (const material of batches.keys()) material.dispose()
      batches.clear()
      geometries.length = 0
    },
  }
}
