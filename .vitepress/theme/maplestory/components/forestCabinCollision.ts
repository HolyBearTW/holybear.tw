import { LOFT_WARDROBE } from './forestCabinWardrobe'
import { LOFT_BED, NIGHTSTAND } from './forestLoftLayout'

type Point = [number, number]

function circle(x: number, z: number, r: number) {
  return { kind: 'circle', x, z, r } as const
}

function box(x: number, z: number, yaw: number, hx: number, hz: number, maxPad = Infinity) {
  return { kind: 'obb', x, z, yaw, hx, hz, maxPad } as const
}

function localToWorld(x: number, z: number, yaw: number, lx: number, lz: number): Point {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  return [x + lx * c + lz * s, z - lx * s + lz * c]
}

const hearthYaw = 0.88
function hearth(lx: number, lz: number, hx: number, hz: number, maxPad: number) {
  return box(...localToWorld(2.02, 7.16, hearthYaw, lx, lz), hearthYaw, hx, hz, maxPad)
}

export const CABIN_GROUND_COLLIDERS = [
  box(-1.54, 6.76, -1.76, 0.76, 0.32),
  circle(-0.41, 6.74, 0.30),
  box(-2.60, 4.74, -0.31, 0.26, 0.63),
  circle(-2.02, 4.92, 0.18),
  box(0, 8.20, 0, 1.27, 0.20),
  hearth(-0.47, -0.02, 0.16, 0.25, 0.16),
  hearth(0.47, -0.02, 0.16, 0.25, 0.16),
  // 爐背前緣在局部 Z = 0.14，保留走到火堆 Z = 0.02 的空間。
  hearth(0, 0.24, 0.58, 0.10, 0.12),
  circle(1.26, 7.71, 0.14),
  circle(2.52, 6.27, 0.14),
  box(2.66, 5.76, 0.12, 0.23, 0.39),
  circle(-2.02, 3.46, 0.16),
  circle(1.90, 3.22, 0.14),
  box(2.34, 3.68, -0.96, 0.31, 0.15),
  circle(2.26, 4.18, 0.16),
  circle(-1.35, 4.05, 0.18),
  circle(-2.28, 6.35, 0.12),
  circle(2.60, 6.35, 0.12),
] as const

export const CABIN_LOFT_COLLIDERS = [
  box(LOFT_BED.x, LOFT_BED.z, LOFT_BED.yaw, 0.78, 0.43),
  circle(NIGHTSTAND.x, NIGHTSTAND.z, 0.18),
  box(LOFT_WARDROBE.x, LOFT_WARDROBE.z, LOFT_WARDROBE.yaw, 0.37, 0.18),
  box(-2.42, 6.95, Math.atan2(2.42, 5.55 - 6.95), 0.36, 0.13),
  box(1.32, 7.72, 0, 0.33, 0.15),
  box(0.26, 7.85, 0, 0.60, 0.21),
  circle(0.58, 8.02, 0.15),
  circle(2.45, 6.32, 0.15),
] as const

function pushCircle2D(px: number, pz: number, ox: number, oz: number, r: number): Point {
  const dx = px - ox, dz = pz - oz
  const distance = Math.hypot(dx, dz)
  if (distance >= r) return [px, pz]
  if (!distance) return [ox + r, oz]
  return [ox + dx * r / distance, oz + dz * r / distance]
}

function pushObb2D(px: number, pz: number, ox: number, oz: number, yaw: number,
  hx: number, hz: number, pad: number): Point {
  const dx = px - ox, dz = pz - oz
  const c = Math.cos(yaw), s = Math.sin(yaw)
  let lx = dx * c - dz * s, lz = dx * s + dz * c
  const nx = lx - Math.max(-hx, Math.min(hx, lx))
  const nz = lz - Math.max(-hz, Math.min(hz, lz))
  const distance = Math.hypot(nx, nz)
  if (distance > 0) {
    if (distance >= pad) return [px, pz]
    const scale = pad / distance - 1
    lx += nx * scale
    lz += nz * scale
  } else if (hx - Math.abs(lx) < hz - Math.abs(lz)) {
    lx = (lx < 0 ? -1 : 1) * (hx + pad)
  } else {
    lz = (lz < 0 ? -1 : 1) * (hz + pad)
  }
  return localToWorld(ox, oz, yaw, lx, lz)
}

export function resolveCabinFurnitureCollision(x: number, z: number, feetY: number, playerRadius = 0.22): Point {
  if (Math.hypot(x, z - 5.55) > 3.35) return [x, z]
  // 樓梯中段（含兩端附近）不屬於任一樓層。
  if (feetY >= -0.95 && feetY < 1.05) return [x, z]

  const colliders = feetY < -0.95 ? CABIN_GROUND_COLLIDERS : CABIN_LOFT_COLLIDERS
  for (let pass = 0; pass < 2; pass++) {
    const startX = x, startZ = z
    for (const obj of colliders) {
      const point = obj.kind === 'circle'
        ? pushCircle2D(x, z, obj.x, obj.z, obj.r + playerRadius)
        : pushObb2D(x, z, obj.x, obj.z, obj.yaw, obj.hx, obj.hz, Math.min(playerRadius, obj.maxPad))
      x = point[0]
      z = point[1]
    }
    if (x === startX && z === startZ) break
  }
  return [x, z]
}
