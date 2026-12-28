import * as T from 'three'
import type { HoyoungAttackEvent, HoyoungCombatTarget, HoyoungUpdateParams } from './forestHoyoungCompanion'
import beginnerUrl from '../assets/holybear-hd2d-beginner.webp?url'
import paladinUrl from '../assets/holybear-hd2d-paladin.webp?url'
import iceUrl from '../assets/holybear-hd2d-ice.webp?url'
import iceSoftUrl from '../assets/holybear-hd2d-ice-soft.webp?url'
import purpleUrl from '../assets/holybear-hd2d-purple.webp?url'
import purpleSoftUrl from '../assets/holybear-hd2d-purple-soft.webp?url'
import boxersUrl from '../assets/holybear-hd2d-boxers.webp?url'
import boxersSoftUrl from '../assets/holybear-hd2d-boxers-soft.webp?url'

import iceUnarmedUrl from '../assets/holybear-hd2d-ice-unarmed.webp?url'
import purpleUnarmedUrl from '../assets/holybear-hd2d-purple-unarmed.webp?url'
import boxersUnarmedUrl from '../assets/holybear-hd2d-boxers-unarmed.webp?url'
import boxersSoftUnarmedUrl from '../assets/holybear-hd2d-boxers-soft-unarmed.webp?url'
import whiteBriefsUrl from '../assets/holybear-hd2d-white-briefs.webp?url'
import whiteBriefsSoftUrl from '../assets/holybear-hd2d-white-briefs-soft.webp?url'
import whiteBriefsUnarmedUrl from '../assets/holybear-hd2d-white-briefs-unarmed.webp?url'
import whiteBriefsSoftUnarmedUrl from '../assets/holybear-hd2d-white-briefs-soft-unarmed.webp?url'

import bareFeet from '../assets/holybear-feet-bare-patch.webp?url'
import iceFeet from '../assets/holybear-feet-bare-default-patch.webp?url'
import purpleFeet from '../assets/holybear-feet-bare-purple-patch.webp?url'

// Bottom padding at alphaTest .25 in FRONT / LEFT / BACK / RIGHT order.
const sheets = {
  beginner: { toned: beginnerUrl, soft: beginnerUrl, padding: [15, 15, 15, 15] },
  paladin: { toned: paladinUrl, soft: paladinUrl, padding: [15, 15, 15, 15] },
  ice: { toned: iceUrl, soft: iceSoftUrl, unarmed: { toned: iceUnarmedUrl, soft: iceUnarmedUrl }, padding: [10, 4, 4, 2] },
  purple: { toned: purpleUrl, soft: purpleSoftUrl, unarmed: { toned: purpleUnarmedUrl, soft: purpleUnarmedUrl }, padding: [15, 15, 15, 14] },
  boxers: { toned: boxersUrl, soft: boxersSoftUrl, unarmed: { toned: boxersUnarmedUrl, soft: boxersSoftUnarmedUrl }, padding: [9, 3, 3, 2] },
  whiteBriefs: { toned: whiteBriefsUrl, soft: whiteBriefsSoftUrl, unarmed: { toned: whiteBriefsUnarmedUrl, soft: whiteBriefsSoftUnarmedUrl }, padding: [9, 3, 3, 2] },
}

export type PlayerOutfitId = 'default' | 'beginner' | 'paladin' | 'boxers' | 'whiteBriefs'
export type BodyType = 'toned' | 'soft'
export type PlayerVariant = 'ice' | 'purple'
export type PlayerWeaponId = '' | 'beginnerSword' | 'mapleSword' | 'elvenBow' | 'workGlove'

type Pose = {
  x: number, feetY: number, z: number, yaw: number, speed: number, airborne: boolean, paused: boolean
}

// Both sheets use the same four views and put the hips at 38% of frame height.
export function createSpriteStride(geometry: T.PlaneGeometry) {
  const pos = geometry.getAttribute('position') as T.BufferAttribute
  pos.setUsage(T.DynamicDrawUsage)
  const base = new Float32Array(pos.array)
  const weights = new Float32Array(pos.count)
  const bottom = base[base.length - 2]
  for (let i = 0; i < pos.count; i++) {
    const ny = (base[i * 3 + 1] - bottom) / geometry.parameters.height
    weights[i] = 1 - T.MathUtils.smoothstep(ny, .05, .38)
  }
  let phase = 0, strength = 0, tuck = 0
  return {
    contact: 0,
    update(dt: number, frame: number, running: boolean, airborne = false) {
      this.contact = 0
      if (!running && !airborne && !strength && !tuck) return 0
      if (running) {
        const last = phase
        phase += dt * 10.5
        if (Math.floor(last / Math.PI) !== Math.floor(phase / Math.PI))
          this.contact = Math.sin(phase) < 0 ? -1 : 1
      }
      strength = running ? 1 : airborne ? 0 : Math.max(0, strength - dt / .12)
      tuck = airborne ? 1 : Math.max(0, tuck - dt / .12)
      const step = Math.sin(phase) * strength
      const side = frame === 1 || frame === 3
      for (let i = pos.count - 1; i >= 0 && weights[i] > 0; i--) {
        const j = i * 3, x = base[j], w = weights[i]
        // Keep each foot sole level across its width and narrow the wide A-stance while walking.
        const footSide = x < -.01 ? 1 : x > .01 ? -1 : 0
        const leg = footSide * step
        const narrowX = side ? x : x * (1 - .28 * w * strength)
        const reach = side ? (frame === 1 ? -1 : 1) * -leg * .11 : 0
        const lift = Math.max(0, leg) * (side ? .085 : .11)
        pos.setXYZ(i, narrowX + reach * w, base[j + 1] + (lift + tuck * .06) * w,
          base[j + 2] + (side ? 0 : leg * .16 * w))
      }
      pos.needsUpdate = true
      return Math.abs(step) * .036
    },
  }
}

export function createPlayerAvatar(onTextureLoad?: () => void) {
  const root = new T.Group()
  root.visible = false
  const loader = new T.TextureLoader()
  const textures = new Map<string, T.Texture>()
  const hd2dSpriteMesh = new T.Mesh(new T.PlaneGeometry(1.16, 1.45, 8, 12).translate(0, .725, 0),
    new T.MeshBasicMaterial({ side: T.DoubleSide, alphaTest: .25, forceSinglePass: true }))
  hd2dSpriteMesh.name = 'hd2dSpriteMesh'
  const slash = new T.Mesh(new T.RingGeometry(.79, .91, 40, 1, -.95, 1.9),
    new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false,
      side: T.DoubleSide, forceSinglePass: true }))
  slash.name = 'slash'
  slash.visible = false
  slash.position.y = .67
  root.add(hd2dSpriteMesh, slash)
  const stride = createSpriteStride(hd2dSpriteMesh.geometry)
  let dustMap: T.CanvasTexture | null = null
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 32
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
      gradient.addColorStop(0, '#fff')
      gradient.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, 32, 32)
      dustMap = new T.CanvasTexture(canvas)
    }
  }
  const dustPos = new T.BufferAttribute(new Float32Array(8 * 3), 3)
  const dustColor = new T.BufferAttribute(new Float32Array(8 * 4), 4)
  const dust = new T.Points(new T.BufferGeometry().setAttribute('position', dustPos)
    .setAttribute('color', dustColor), new T.PointsMaterial({
    map: dustMap, size: .24, sizeAttenuation: true, color: 0xf5f8ff, opacity: .78, vertexColors: true, transparent: true, depthWrite: false,
  }))
  // Vertex alpha tracks remaining lifetime, so each puff expands independently.
  dust.material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = size * (1.45 - .65 * color.a);')
  }
  dust.name = 'stepDust'
  dust.visible = false
  dust.frustumCulled = false
  root.add(dust)
  const life = new Float32Array(8)
  const origins = new Float32Array(24)
  let nextDust = 0

  let variant: PlayerVariant = 'ice'
  function setVariant(id: PlayerVariant) {
    variant = id
  }
  let bodyType: BodyType = 'toned'
  let outfitId: PlayerOutfitId = 'default'
  function setOutfit(id: PlayerOutfitId) {
    outfitId = id
    slash.visible = false
  }
  function setBodyType(next: BodyType) {
    bodyType = next
  }
  let showAnkleCharm = true
  const patches = new Map<string, HTMLImageElement>()
  function setAnkleCharm(show: boolean): void {
    showAnkleCharm = show
  }
  let showWeapon = true
  function setShowWeapon(show: boolean): void {
    showWeapon = show
  }
  function setWeapon(id: PlayerWeaponId) {
    // The scythe is painted into the sheet. Keep equipment state independent.
    root.userData.weapon = id
  }
  setWeapon('')
  // A seated avatar may receive no more updates until the wardrobe changes.
  function textureReady() {
    const previous = hd2dSpriteMesh.material.map
    if (!previous) return
    const map = selectTexture()
    map.offset.copy(previous.offset)
    hd2dSpriteMesh.material.map = map
    onTextureLoad?.()
  }
  function selectTexture(sheet = sheets[outfitId === 'default' ? variant : outfitId]): T.Texture {
    const url = !showWeapon && 'unarmed' in sheet ? sheet.unarmed[bodyType] : sheet[bodyType]
    let map = textures.get(url)
    if (!map) {
      map = loader.load(url, textureReady)
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 4
      map.repeat.x = .25
      textures.set(url, map)
    }
    if (showAnkleCharm || !('unarmed' in sheet) || typeof document === 'undefined') return map
    const key = url + ':bare'
    const cached = textures.get(key)
    if (cached) return cached
    const patchUrl = outfitId !== 'default' ? bareFeet : variant === 'ice' ? iceFeet : purpleFeet
    let patch = patches.get(patchUrl)
    if (!patch) {
      patch = document.createElement('img')
      patches.set(patchUrl, patch)
      patch.onload = textureReady
      patch.src = patchUrl
    }
    if (!map.image || !patch.complete || !patch.naturalWidth) return map

    const canvas = document.createElement('canvas')
    canvas.width = 2048
    canvas.height = 640
    const ctx = canvas.getContext('2d')
    if (!ctx) return map
    ctx.drawImage(map.image, 0, 0)
    const armed = outfitId === 'default' && showWeapon
    const original = armed ? ctx.getImageData(0, 500, 2048, 140).data : null
    ctx.clearRect(0, 500, 2048, 140)
    ctx.drawImage(patch, 0, 500)
    if (original) {
      // Shift the ice BACK frame left 18px before restoring the four scythe tips.
      if (variant === 'ice') {
        ctx.clearRect(1024, 500, 512, 140)
        ctx.drawImage(patch, 1042, 0, 512, 140, 1024, 500, 512, 140)
      }
      const feet = ctx.getImageData(0, 500, 2048, 140)
      for (let i = 0; i < original.length; i += 4) {
        if (!original[i + 3]) continue
        const x = (i / 4) % 2048
        const localX = x % 512
        // Restrict cold highlights and dark metal to the weapon side of each frame.
        if (x >= 1536 ? localX < 320 : localX > (x < 512 ? 156 : 205)) continue
        const r = original[i], g = original[i + 1], b = original[i + 2]
        if (b >= r - 6 || (r < 95 && g < 95 && b < 110 && r <= b + 12))
          feet.data.set(original.subarray(i, i + 4), i)
      }
      ctx.putImageData(feet, 0, 500)
    }
    const bare = new T.CanvasTexture(canvas)
    bare.colorSpace = T.SRGBColorSpace
    bare.anisotropy = map.anisotropy
    bare.repeat.set(.25, 1)
    textures.set(key, bare)
    return bare
  }
  let attack = 0
  function update(_t: number, dt: number, p: Pose, camera: T.Vector3) {
    if (!root.visible || p.paused) return
    root.position.set(p.x, p.feetY, p.z)
    root.rotation.y = p.yaw
    const run = !p.airborne && p.speed > .15
    attack = Math.max(0, attack - dt)
    const swing = Math.sin(Math.PI * attack / .28)
    slash.visible = attack > 0
    const sheet = sheets[outfitId === 'default' ? variant : outfitId]
    const map = selectTexture(sheet)
    hd2dSpriteMesh.material.map = map
    const yaw = Math.atan2(camera.x - p.x, camera.z - p.z)
    // The camera boom follows root yaw. The player's face points along local -Z.
    const frame = Math.round((yaw - (p.yaw + Math.PI)) * 2 / Math.PI) & 3
    map.offset.x = frame * .25
    hd2dSpriteMesh.scale.y = p.airborne ? 1.055 : 1
    const padding = sheet.padding[frame] * 1.45 / 640 * hd2dSpriteMesh.scale.y
    const bob = stride.update(dt, frame, run, p.airborne)
    hd2dSpriteMesh.position.set(0, bob - padding, -.14 * swing)
    hd2dSpriteMesh.rotation.set(-(.1 * swing + (run ? .018 : 0)) * Math.cos(yaw - p.yaw), yaw - p.yaw, 0, 'YXZ')

    if (p.airborne) {
      if (dust.visible) life.fill(0)
      dust.visible = false
    } else if (stride.contact || dust.visible) {
      // Keep old footprints in world space as the player moves and turns.
      dust.rotation.y = -p.yaw
      const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw)
      if (stride.contact) for (let k = 0; k < 2; k++) {
        const back = .15 + k * .12
        const lateral = stride.contact * (.135 + k * .065)
        const j = nextDust * 3
        origins[j] = p.x + back * sin + lateral * cos
        origins[j + 1] = p.feetY + .04
        origins[j + 2] = p.z + back * cos - lateral * sin
        life[nextDust] = .45 + dt
        nextDust = (nextDust + 1) % life.length
      }
      dust.visible = false
      for (let i = 0; i < life.length; i++) {
        const j = i * 3
        life[i] = Math.max(0, life[i] - dt)
        const fade = life[i] / .45
        dustColor.setXYZW(i, 1, 1, 1, fade)
        if (!fade) continue
        dust.visible = true
        dustPos.setXYZ(i, origins[j] - p.x, origins[j + 1] - p.feetY + .13 * (1 - fade), origins[j + 2] - p.z)
      }
      dustPos.needsUpdate = dustColor.needsUpdate = true
    }
    if (slash.visible) {
      slash.material.color.setHex(variant === 'ice' ? 0x55eeff : 0xb85cff)
      slash.material.opacity = attack / .28
      slash.rotation.set(-Math.PI / 2 + .24, Math.PI / 2 + (attack / .28 - .5) * 2.4, 0, 'YXZ')
    }
  }
  function triggerAttack() { attack = .28 }

  let following = false
  let cooldown = 0
  function resetFollow() {
    following = false
    cooldown = 0
  }

  function updateCompanion(params: {
    dt: number
    cameraPos: T.Vector3
    leader: { x: number, feetY: number, z: number, yaw: number }
    sampleGroundY?: (x: number, z: number) => number
    resolveFollowSpot?: HoyoungUpdateParams['resolveFollowSpot']
    targets: readonly HoyoungCombatTarget[]
    peaceful: boolean
    paused?: boolean
    damage?: number
    onAttack?: (event: HoyoungAttackEvent) => void
  }) {
    if (!root.visible || params.paused) return
    const { leader, dt, cameraPos } = params
    cooldown = Math.max(0, cooldown - dt)
    const sin = Math.sin(leader.yaw), cos = Math.cos(leader.yaw)
    let goalX = leader.x - 1.15 * cos - .25 * sin
    let goalZ = leader.z + 1.15 * sin - .25 * cos
    const pos = root.position
    const teleport = following && Math.hypot(pos.x - leader.x, pos.y - leader.feetY, pos.z - leader.z) > 12
    if (!following || teleport) {
      const start = params.resolveFollowSpot?.(goalX, goalZ)
      pos.x = start?.x ?? goalX
      pos.z = start?.z ?? goalZ
      following = true
      life.fill(0)
      dust.visible = false
      attack = 0
    }
    let target: HoyoungCombatTarget | undefined
    let nearest = Infinity
    if (showWeapon && !params.peaceful && !teleport) {
      for (const mob of params.targets) {
        if (mob.hp <= 0) continue
        const distance = Math.hypot(pos.x - mob.x, pos.z - mob.z)
        if (distance < nearest && (distance <= 10 || Math.hypot(leader.x - mob.x, leader.z - mob.z) <= 12)) {
          nearest = distance
          target = mob
        }
      }
    }
    if (target) {
      const angle = Math.atan2(leader.x - target.x, leader.z - target.z) + .52
      goalX = target.x + Math.sin(angle) * 2.1
      goalZ = target.z + Math.cos(angle) * 2.1
    }
    const goal = params.resolveFollowSpot?.(goalX, goalZ)
    const dx = (goal?.x ?? goalX) - pos.x, dz = (goal?.z ?? goalZ) - pos.z
    const factor = 1 - Math.exp(-dt * 4.8)
    const nextX = pos.x + dx * factor, nextZ = pos.z + dz * factor
    const step = params.resolveFollowSpot?.(nextX, nextZ)
    const x = step?.x ?? nextX, z = step?.z ?? nextZ
    const feetY = step?.y ?? params.sampleGroundY?.(x, z) ?? leader.feetY
    const distance = Math.hypot(dx, dz)
    const speed = dt > 0 ? distance * factor / dt : 0
    // Hoyoung faces +Z at zero yaw, while the player sprite faces -Z.
    const yaw = target ? Math.atan2(x - target.x, z - target.z)
      : distance > .025 ? Math.atan2(-dx, -dz) : leader.yaw + Math.PI
    const hit = target && cooldown <= 1e-8 && Math.hypot(x - target.x, z - target.z) <= 2.2 ? target : undefined
    if (hit) {
      cooldown = 1.25
      triggerAttack()
    }
    update(0, dt, { x, feetY, z, yaw, speed, airborne: false, paused: false }, cameraPos)
    if (hit) params.onAttack?.({ targetId: hit.id, damage: params.damage ?? 16, x: hit.x, y: hit.y, z: hit.z })
  }

  function dispose() {
    hd2dSpriteMesh.material.map = null
    for (const texture of textures.values()) texture.dispose()
    textures.clear()
    patches.clear()
    dustMap?.dispose()
    dust.geometry.dispose()
    dust.material.dispose()
    for (const mesh of [hd2dSpriteMesh, slash]) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    root.removeFromParent()
  }
  return { root, setVariant, setOutfit, setBodyType, setAnkleCharm, setShowWeapon, setWeapon, triggerAttack, update, dispose,
    getCurrentTexture: () => hd2dSpriteMesh.material.map,
    getWorldPosition: (out = new T.Vector3()) => root.getWorldPosition(out),
    resetFollow, updateCompanion }
}
