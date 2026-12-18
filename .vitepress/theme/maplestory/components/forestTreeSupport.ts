import { CylinderGeometry } from 'three'

// Local origin is the centre of the timber seat. The fork grows inwards
// from the same bend as the trunk and ends underneath the adjacent deck.
export function treeSupport(height: number, radius: number, side: number, phase: number, fork = false) {
  const length = fork ? 2.35 : height
  const geo = new CylinderGeometry(1, 1, length, 18, fork ? 10 : 32, true)
  const { position, uv } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const depth = length / 2 - position.getY(i)
    const t = depth / length
    const a = uv.getX(i) * Math.PI * 2
    const bend = Math.sin(depth * .84 + phase) - Math.sin(phase)
    const flare = .8 + .27 * Math.exp(-depth * 3) + .93 * t ** 3
    const ribs = 1 + .065 * Math.sin(5 * a + depth * .55) + .04 * Math.cos(3 * a - depth)
    const r = radius * ribs * (fork ? .32 + t * .31 : flare)
    const reach = fork ? (1 - t) ** 1.55 : 0
    position.setXYZ(i,
      position.getX(i) * r + side * (.24 * bend - .72 * reach),
      -depth - reach * .34,
      position.getZ(i) * r + .15 * Math.sin(depth * 1.2) - Math.sign(phase) * .46 * reach)
    uv.setY(i, -depth * .39)
  }
  geo.computeVertexNormals()
  return geo
}
