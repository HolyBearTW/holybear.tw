import * as T from 'three'
import { createHoyoungHD2D } from './forestHoyoungModel'

export type HoyoungTravelMode = 'cloud' | 'walk'

export interface HoyoungCombatTarget {
  id: string
  x: number
  y: number
  z: number
  hp: number
  radius?: number
}

export interface HoyoungAttackEvent {
  targetId: string
  damage: number
  x: number
  y: number
  z: number
}

export interface HoyoungUpdateParams {
  dt: number
  cameraPos: T.Vector3
  /** Forward is (sin(yaw), 0, cos(yaw)), as in the HD2D model. */
  player: { x: number, feetY: number, z: number, yaw: number }
  sampleGroundY?: (x: number, z: number) => number
  resolveFollowSpot?: (desiredX: number, desiredZ: number) => { x: number, z: number, y: number }
  targets: readonly HoyoungCombatTarget[]
  peaceful: boolean
  paused?: boolean
  damageBonus?: number
  onAttack?: (event: HoyoungAttackEvent) => void
}

export function createHoyoungCompanion() {
  const model = createHoyoungHD2D()
  const { root, cloudRoot, spriteMesh, effectAnchor } = model
  root.scale.setScalar(.76)
  const pos = root.position
  // Keep emitted particles and blades in scene coordinates as their owner moves.
  const effects = new T.Group()
  root.add(effects)
  const pixels = new Uint8Array(64 * 64 * 4)
  const letters = new Uint8Array(pixels.length)
  for (let i = 0; i < pixels.length; i += 4) {
    const x = (i / 4 % 64 - 31.5) / 32
    const y = (Math.floor(i / 256) - 31.5) / 32
    const glow = Math.max(0, 1 - x * x - y * y) ** 2
    pixels.fill(255, i, i + 3)
    pixels[i + 3] = 255 * glow
    letters.fill(255, i, i + 3)
    letters[i + 3] = Math.abs(x) < .48 && Math.abs(y) < .59 &&
      (Math.abs(y) > .43 || Math.abs(x - .8 * y) < .11) ? 255 : 90 * glow
  }
  const mist = new T.DataTexture(pixels, 64, 64)
  const letter = new T.DataTexture(letters, 64, 64)
  for (const map of [mist, letter]) {
    map.magFilter = map.minFilter = T.LinearFilter
    map.needsUpdate = true
  }
  const bubbles = [0.24, 0.17].map(size => {
    const sprite = new T.Sprite(new T.SpriteMaterial({
      map: letter, color: 0xcaffff, transparent: true, depthWrite: false,
    }))
    sprite.scale.setScalar(size)
    sprite.visible = false
    root.add(sprite)
    return sprite
  })

  function particles(name: string, count: number, size: number) {
    const geometry = new T.BufferGeometry()
    const xyz = new T.BufferAttribute(new Float32Array(count * 3), 3)
    const rgba = new T.BufferAttribute(new Float32Array(count * 4), 4)
    geometry.setAttribute('position', xyz)
    geometry.setAttribute('color', rgba)
    const points = new T.Points(geometry, new T.PointsMaterial({
      map: mist, size, vertexColors: true, transparent: true, depthWrite: false,
      blending: T.AdditiveBlending,
    }))
    points.name = name
    points.frustumCulled = points.visible = false
    effects.add(points)
    return { points, xyz, rgba, life: new Float32Array(count), velocity: new Float32Array(count * 3) }
  }
  const trail = particles('nimbusTrail', 12, .34)
  const burst = particles('cloudBurst', 14, .48)
  const pools = [trail, burst]
  let cursor = 0
  let emission = 0

  function puff(origin: T.Vector3) {
    burst.points.visible = true
    for (let i = 0; i < 14; i++) {
      const angle = i * 2.4
      const speed = 1.2 + Math.random() * 1.6
      burst.xyz.setXYZ(i, origin.x, origin.y, origin.z)
      burst.velocity[i * 3] = Math.cos(angle) * speed
      burst.velocity[i * 3 + 1] = (Math.random() - .4) * 4
      burst.velocity[i * 3 + 2] = Math.sin(angle) * speed
      burst.life[i] = 1
      burst.rgba.setXYZW(i, .55 + .4 * (i % 2), .96, 1, .95)
    }
    burst.xyz.needsUpdate = burst.rgba.needsUpdate = true
  }

  const blades = [0, 1].map(() => {
    const group = new T.Group()
    group.name = 'windBlade'
    group.visible = false
    effects.add(group)
    const layers = [0x38f6ff, 0xfff4c2].map((color, i) => {
      const radius = .84 - i * .095
      const geometry = new T.RingGeometry(radius - .09, radius, 40, 1, -1.13, 2.26)
      geometry.translate(-.62, 0, 0)
      geometry.rotateY(-Math.PI / 2)
      const material = new T.MeshBasicMaterial({
        color, transparent: true, blending: T.AdditiveBlending, depthWrite: false,
        side: T.DoubleSide, forceSinglePass: true,
      })
      const mesh = new T.Mesh(geometry, material)
      group.add(mesh)
      return mesh
    })
    return { group, layers, start: new T.Vector3(), end: new T.Vector3(), age: 0 }
  })
  let nextBlade = 0
  let time = 0
  let cooldown = 0
  let swing = 0
  let swingDuration = .28
  let controlled = false
  let facing = 0
  let attackYaw: number | undefined
  let sleeping = false
  let initialized = false
  const [cloud, shadow] = cloudRoot.children
  let travelMode: HoyoungTravelMode = 'cloud'

  function setTravelMode(mode: HoyoungTravelMode): void {
    travelMode = mode
    const riding = mode === 'cloud' && !sleeping
    cloud.visible = riding
    shadow.visible = !sleeping
    shadow.position.y = riding ? .135 : .005
    cloudRoot.position.y = riding ? .40 / root.scale.y : 0
    spriteMesh.position.y = riding ? .105 : 0
    if (!riding) {
      trail.life.fill(0)
      trail.points.visible = false
    }
  }

  function clearEffects() {
    for (const pool of pools) {
      pool.life.fill(0)
      pool.points.visible = false
    }
    for (const blade of blades) blade.group.visible = false
    swing = emission = 0
  }

  function setSleeping(active: boolean, pose?: { x: number, y: number, z: number, yaw: number }) {
    if (controlled && active) return
    sleeping = active
    clearEffects()
    setTravelMode(travelMode)
    for (const bubble of bubbles) bubble.visible = active
    if (active && pose) {
      pos.set(pose.x, pose.y, pose.z)
      model.setFacingAngle(pose.yaw)
    }
    cloudRoot.rotation.set(0, 0, 0)
    spriteMesh.rotation.z = active ? -.38 : 0
    initialized = false
  }

  function setControlled(active: boolean): void {
    if (active) {
      root.visible = true
      if (sleeping) setSleeping(false)
      else if (!controlled) setTravelMode(travelMode)
    }
    if (controlled === active) return
    controlled = active
    attackYaw = undefined
    initialized = false
  }

  function syncEffects() {
    // Cancel the scaled parent translation so projectiles stay fixed in world space.
    effects.position.copy(pos).multiplyScalar(controlled ? -1 / root.scale.x : -1)
  }

  type Aim = { x: number, y: number, z: number }

  function launchBlade(target: Aim | undefined, manual: boolean) {
    const blade = blades[nextBlade]
    nextBlade = 1 - nextBlade
    blade.age = 0
    blade.group.visible = true
    effectAnchor.getWorldPosition(blade.start)
    effects.worldToLocal(blade.start)
    if (target) {
      blade.end.set(target.x, target.y, target.z)
    } else {
      effectAnchor.getWorldPosition(blade.end)
      blade.end.x += Math.sin(facing) * 6.2
      blade.end.z += Math.cos(facing) * 6.2
    }
    // Manual destinations are in world units, while effects inherit the model scale.
    if (manual) effects.worldToLocal(blade.end)
    blade.group.position.copy(blade.start)
    blade.group.quaternion.setFromUnitVectors(forward, direction.subVectors(blade.end, blade.start).normalize())
    blade.group.rotateZ(-.48)
    blade.group.scale.set(1, .7, 1)
    for (const layer of blade.layers) layer.material.opacity = 1
    return blade
  }

  function triggerManualAttack(targetPos?: Aim): void {
    swing = swingDuration = .30
    if (targetPos) {
      facing = Math.atan2(targetPos.x - pos.x, targetPos.z - pos.z)
      model.setFacingAngle(facing)
    }
    attackYaw = facing
    syncEffects()
    launchBlade(targetPos, true)
  }

  function triggerTempestPose(): void {
    swing = swingDuration = .48
    attackYaw = undefined
    syncEffects()
    puff(effects.worldToLocal(effectAnchor.getWorldPosition(direction)))
  }

  function getWorldPosition(out = new T.Vector3()): T.Vector3 {
    return root.getWorldPosition(out)
  }

  function update(params: HoyoungUpdateParams) {
    if (params.paused || !root.visible) return
    const { dt, cameraPos, player, targets } = params
    time += dt
    cooldown = Math.max(0, cooldown - dt)
    if (sleeping) {
      model.update(time, cameraPos, dt)
      cloudRoot.position.y = 0
      spriteMesh.rotateZ(-.38)
      for (let i = 0; i < 2; i++) {
        const phase = (time * .52 + i * .5) % 1
        bubbles[i].position.set(.46 + .08 * Math.sin(phase * 6), 1.48 + phase * .6, 0)
        bubbles[i].material.opacity = Math.sin(phase * Math.PI)
      }
      return
    }

    const walking = travelMode === 'walk'
    let target: HoyoungCombatTarget | undefined
    let dx: number, dz: number, speed: number, moving: boolean, yaw: number
    if (controlled) {
      dx = initialized ? player.x - pos.x : 0
      dz = initialized ? player.z - pos.z : 0
      pos.set(player.x, player.feetY, player.z)
      initialized = true
      speed = dt > 0 ? Math.hypot(dx, dz) / dt : 0
      moving = speed > .025
      yaw = swing > dt && attackYaw !== undefined ? attackYaw : player.yaw
    } else {
      const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw)
      let x = player.x - 1.15 * cos - .25 * sin
      let z = player.z + 1.15 * sin - .25 * cos
      let nearest = Infinity
      const teleport = initialized && Math.hypot(pos.x - player.x, pos.y - player.feetY, pos.z - player.z) > 12
      if (!initialized || teleport) {
        const start = params.resolveFollowSpot?.(x, z)
        pos.set(start?.x ?? x, start?.y ?? params.sampleGroundY?.(x, z) ?? player.feetY, start?.z ?? z)
        initialized = true
        clearEffects()
      }
      if (!teleport && !params.peaceful) {
        for (let i = 0; i < targets.length; i++) {
          const mob = targets[i]
          if (mob.hp <= 0) continue
          const distance = Math.hypot(pos.x - mob.x, pos.z - mob.z)
          if (distance < nearest && (distance <= 10 || Math.hypot(player.x - mob.x, player.z - mob.z) <= 12)) {
            nearest = distance
            target = mob
          }
        }
      }
      if (target) {
        const angle = Math.atan2(player.x - target.x, player.z - target.z) + .52
        const range = Math.min(2.8, 2.2 + (target.radius ?? .3))
        x = target.x + Math.sin(angle) * range
        z = target.z + Math.cos(angle) * range
      }
      const goal = params.resolveFollowSpot?.(x, z)
      dx = (goal?.x ?? x) - pos.x
      dz = (goal?.z ?? z) - pos.z
      const factor = 1 - Math.exp(-dt * 4.8)
      pos.x += dx * factor
      pos.z += dz * factor
      // Two supported endpoints can still straddle a stairwell.
      const step = params.resolveFollowSpot?.(pos.x, pos.z)
      if (step) pos.set(step.x, step.y, step.z)
      else {
        const groundY = params.sampleGroundY?.(pos.x, pos.z) ?? player.feetY
        pos.y = walking ? groundY : pos.y + (groundY - pos.y) * factor
      }
      const remaining = Math.hypot(dx, dz)
      speed = dt > 0 ? remaining * factor / dt : 0
      moving = remaining > .025
      yaw = moving ? Math.atan2(dx, dz) : player.yaw
    }
    syncEffects()
    const distance = Math.hypot(dx, dz)
    const tilt = controlled ? speed * .025 : distance * .12
    cloudRoot.rotation.set(walking ? 0 : Math.min(.14, tilt), yaw, 0, 'YXZ')
    facing = target ? Math.atan2(target.x - pos.x, target.z - pos.z) : yaw
    model.setFacingAngle(facing)
    const bob = model.update(time, cameraPos, dt, moving ? 'moving' : 'idle', walking ? speed : 0)
    if (walking) {
      cloudRoot.position.y = 0
      spriteMesh.position.y = bob
    } else {
      cloudRoot.position.y += .40 / root.scale.y - .15
    }

    let exploded = false
    for (let i = 0; i < blades.length; i++) {
      const blade = blades[i]
      if (!blade.group.visible) continue
      blade.age += dt
      const t = Math.min(1, blade.age / .36)
      blade.group.position.lerpVectors(blade.start, blade.end, t)
      blade.group.rotateZ(dt * 2)
      blade.group.scale.set(1, .7 + t, 1)
      for (let j = 0; j < 2; j++) blade.layers[j].material.opacity = 1 - t * t
      if (t === 1) {
        blade.group.visible = false
        puff(blade.end)
        exploded = true
      }
    }
    swing = Math.max(0, swing - dt)
    if (target && cooldown <= 1e-8 && Math.hypot(target.x - pos.x, target.z - pos.z) <= 3.1) {
      cooldown = 1.35
      swing = .28
      swingDuration = .28
      const blade = launchBlade(target, false)
      puff(blade.start)
      exploded = true
      params.onAttack?.({ targetId: target.id, damage: 14 + (params.damageBonus ?? 0), x: target.x, y: target.y, z: target.z })
    }
    const impulse = Math.sin(Math.PI * swing / swingDuration)
    if (!walking) spriteMesh.position.y = .105 + .14 * impulse
    if (swing) spriteMesh.rotateZ(-.22 * impulse)

    if (moving && !walking) {
      emission -= dt
      if (emission <= 0) {
        emission = .05
        const i = cursor
        cursor = (cursor + 1) % 12
        trail.points.visible = true
        trail.life[i] = 1
        const offset = effects.position
        trail.xyz.setXYZ(i, -offset.x - .48 * dx / distance, -offset.y + .15, -offset.z - .48 * dz / distance)
        trail.velocity[i * 3] = -.35 * dx / distance
        trail.velocity[i * 3 + 1] = .08 + Math.random() * .22
        trail.velocity[i * 3 + 2] = -.35 * dz / distance
      }
    }
    for (let p = 0; p < pools.length; p++) {
      const pool = pools[p]
      if (!pool.points.visible) continue
      const step = p && exploded ? 0 : dt
      let alive = false
      for (let i = 0; i < pool.life.length; i++) {
        const life = pool.life[i] = Math.max(0, pool.life[i] - step / (p ? .32 : .58))
        pool.rgba.setXYZW(i, .55 + .4 * (i % 2), .96, 1, life * (p ? .95 : .55))
        if (!life) continue
        alive = true
        for (let j = 3 * i; j < 3 * i + 3; j++) pool.xyz.array[j] += step * pool.velocity[j]
      }
      pool.points.visible = alive
      pool.xyz.needsUpdate = pool.rgba.needsUpdate = true
    }
  }
  const forward = new T.Vector3(0, 0, 1)
  const direction = new T.Vector3()

  function dispose() {
    for (const pool of pools) {
      pool.points.geometry.dispose()
      pool.points.material.dispose()
    }
    for (const blade of blades) {
      for (const mesh of blade.layers) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    }
    for (const bubble of bubbles) bubble.material.dispose()
    letter.dispose()
    mist.dispose()
    model.dispose()
  }

  return { root, cloudRoot, spriteMesh, effectAnchor, update, setSleeping, setTravelMode,
    setControlled, isControlled: () => controlled, triggerManualAttack, triggerTempestPose, getWorldPosition,
    getTravelMode: (): HoyoungTravelMode => travelMode,
    setOutfitTexture: model.setOutfitTexture, dispose }
}
