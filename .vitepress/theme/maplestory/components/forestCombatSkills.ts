import * as T from 'three'

type Position = { x: number, y: number, z: number }

export function createForestCombatSkills() {
  const root = new T.Group()
  const tempest = new T.Group()
  root.add(tempest)
  const vivid = { transparent: true, depthWrite: false }
  const pixels = new Uint8Array(32 * 32 * 4)
  for (let i = 0; i < 1024; i++) {
    const x = (i % 32 - 15.5) / 16
    const y = ((i >> 5) - 15.5) / 16
    pixels.fill(255, i * 4, i * 4 + 3)
    pixels[i * 4 + 3] = 255 * Math.max(0, 1 - x * x - y * y) ** 3
  }
  const map = new T.DataTexture(pixels, 32, 32)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true

  function particles(count: number, size: number, color: number) {
    const geometry = new T.BufferGeometry()
    const position = new T.BufferAttribute(new Float32Array(count * 3), 3)
    geometry.setAttribute('position', position.setUsage(T.DynamicDrawUsage))
    const points = new T.Points(geometry, new T.PointsMaterial({ ...vivid, size, color, map }))
    points.frustumCulled = false
    return { points, position }
  }

  const wave = new T.Mesh(new T.RingGeometry(.82, 1, 64).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ ...vivid, color: 0x10b8ff, side: T.DoubleSide }))
  const seal = new T.Mesh(new T.RingGeometry(2.05, 2.45, 6).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ ...vivid, color: 0x008cff, side: T.DoubleSide }))
  const burst = particles(24, .52, 0x38d6ff)
  const columns = new T.InstancedMesh(new T.CylinderGeometry(.42, .56, 1.55, 6),
    new T.MeshStandardMaterial({ color: 0x38dcff, emissive: 0x0c78b8, flatShading: true,
      transparent: true, opacity: .76, depthWrite: false }), 8)
  const bases = new T.InstancedMesh(new T.RingGeometry(.50, .72, 24).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ ...vivid, color: 0x16b6ff, side: T.DoubleSide }), 8)
  columns.frustumCulled = bases.frustumCulled = false
  columns.instanceMatrix.setUsage(T.DynamicDrawUsage)
  bases.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const frozen = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0, scale: 1 }))
  const matrix = new T.Matrix4()
  const ice = [wave, seal, burst.points, columns, bases]
  root.add(...ice)

  const funnel = new T.Mesh(new T.CylinderGeometry(1.55, .38, 3.4, 14, 1, true),
    new T.MeshBasicMaterial({ ...vivid, color: 0x0ea5a4, side: T.DoubleSide }))
  funnel.material.forceSinglePass = true
  funnel.position.y = 1.7
  const blades = [0x00d4c8, 0xf59e0b, 0x06b6d4].map((color, i) => {
    const blade = new T.Mesh(new T.TorusGeometry(.72 + i * .45, .095, 6, 48),
      new T.MeshBasicMaterial({ ...vivid, color }))
    blade.position.y = .58 + i * 1.05
    blade.rotation.order = 'YXZ'
    blade.rotation.x = Math.PI / 2 + .28
    return blade
  })
  const mist = particles(32, .68, 0x38e8ff)
  const winds = [funnel, ...blades, mist.points]
  tempest.add(...winds)
  const target = new T.Vector3()
  let tracking = false
  let dx = 0, dz = 0
  let iceTime = 0, iceDuration = 0, windTime = 0, windDuration = 0

  function hideIce() {
    root.visible = windDuration > 0
    iceTime = iceDuration = columns.count = bases.count = 0
    for (let i = 0; i < ice.length; i++) ice[i].visible = false
  }

  function hideTempest() {
    root.visible = iceDuration > 0
    windTime = windDuration = 0
    tracking = tempest.visible = false
    for (let i = 0; i < winds.length; i++) winds[i].visible = false
  }

  function clear() {
    hideIce()
    hideTempest()
    root.visible = false
  }
  clear()

  function drawIce() {
    const t = iceTime
    const fade = Math.min(1, (iceDuration - t) / .6)
    wave.visible = t < .65
    wave.scale.setScalar(.6 + 6.9 * Math.min(1, t / .65))
    wave.material.opacity = Math.max(0, 1 - t / .65)
    seal.rotation.y = t * .58
    seal.material.opacity = fade * (.72 + .14 * Math.sin(t * 6))
    const flash = fade < 1 ? .7 + .3 * Math.cos(t * 48) : 1
    columns.material.opacity = .76 * flash
    bases.material.opacity = .88 * flash * fade
    for (let i = 0; i < columns.count; i++) {
      const p = frozen[i]
      const s = p.scale * fade
      matrix.makeScale(s, s, s).setPosition(p.x, p.y, p.z)
      columns.setMatrixAt(i, matrix)
      matrix.setPosition(p.x, p.y - .75 * p.scale, p.z)
      bases.setMatrixAt(i, matrix)
    }
    columns.instanceMatrix.needsUpdate = bases.instanceMatrix.needsUpdate = true

    // Reuse the initial spray for three or more shards per frozen target.
    const shatter = fade < 1 && columns.count > 0 && t > .65
    burst.points.visible = t < .9 || shatter
    if (!burst.points.visible) return
    const u = shatter ? 1 - fade : t / .9
    const origin = burst.points.position
    for (let i = 0; i < 24; i++) {
      const p = shatter ? frozen[i % columns.count] : origin
      const angle = i * 2.4 + u * 2
      const r = u * (shatter ? 1.2 : 3 + i % 5)
      burst.position.setXYZ(i, p.x - origin.x + Math.cos(angle) * r,
        p.y - origin.y + u * (3 + i % 4 - 4 * u), p.z - origin.z + Math.sin(angle) * r)
    }
    burst.position.needsUpdate = true
    burst.points.material.opacity = 1 - u
  }

  function triggerIceFreeze(origin: Position, frozenTargets: readonly (Position & { radius?: number })[], durationSec = 4.5) {
    hideIce()
    if (durationSec <= 0) return
    iceDuration = durationSec
    root.visible = seal.visible = true
    wave.position.set(origin.x, origin.y + .14, origin.z)
    seal.position.copy(wave.position)
    burst.points.position.copy(origin)
    columns.count = bases.count = Math.min(8, frozenTargets.length)
    columns.visible = bases.visible = columns.count > 0
    for (let i = 0; i < columns.count; i++) {
      const src = frozenTargets[i], p = frozen[i]
      p.x = src.x
      p.y = src.y
      p.z = src.z
      p.scale = 1 + Math.max(0, (src.radius ?? .4) - .4) * .8
    }
    drawIce()
  }

  function drawTempest() {
    const fade = Math.min(1, (windDuration - windTime) / .45)
    tempest.scale.set(fade, Math.sqrt(fade), fade)
    funnel.material.opacity = .46 * fade
    funnel.rotation.y = windTime * 6
    for (let i = 0; i < blades.length; i++) {
      blades[i].rotation.y = i * 2 + windTime * (9 + i)
      blades[i].material.opacity = .92 * fade
    }
    for (let i = 0; i < 32; i++) {
      const h = (i / 32 + windTime * .72) % 1
      const angle = i * 2.4 + windTime * (8 + i % 4)
      const r = .36 + h * 1.16 + .06 * (i % 3)
      mist.position.setXYZ(i, Math.sin(angle) * r, h * 3.2, Math.cos(angle) * r)
    }
    mist.position.needsUpdate = true
    mist.points.material.opacity = fade
  }

  function triggerHoyoungTempest(origin: Position, forwardYaw: number, durationSec = 3) {
    hideTempest()
    if (durationSec <= 0) return
    windDuration = durationSec
    dx = Math.sin(forwardYaw)
    dz = Math.cos(forwardYaw)
    tempest.position.set(origin.x + dx * 2.6, origin.y, origin.z + dz * 2.6)
    root.visible = tempest.visible = true
    for (let i = 0; i < winds.length; i++) winds[i].visible = true
    drawTempest()
  }

  function setTempestTarget(pos?: Position) {
    tracking = !!pos
    if (pos) target.copy(pos)
  }

  function update(dt: number, paused = false) {
    if (paused || !root.visible) return
    if (iceDuration) {
      iceTime += dt
      if (iceTime >= iceDuration) hideIce()
      else drawIce()
    }
    if (windDuration) {
      windTime += dt
      if (windTime >= windDuration) hideTempest()
      else {
        const center = tempest.position
        if (tracking) center.lerp(target, 1 - Math.exp(-2 * dt))
        else {
          center.x += dx * 1.1 * dt
          center.z += dz * 1.1 * dt
        }
        drawTempest()
      }
    }
  }

  function dispose() {
    clear()
    columns.dispose()
    bases.dispose()
    for (const effect of [...ice, ...winds]) {
      effect.geometry.dispose()
      effect.material.dispose()
    }
    map.dispose()
    root.removeFromParent()
  }

  return { root, triggerIceFreeze, triggerHoyoungTempest, setTempestTarget,
    getTempestCenter: (): Position | null => windDuration ? tempest.position : null,
    isTempestActive: () => windDuration > 0, isIceFreezeActive: () => iceDuration > 0,
    update, clear, dispose }
}
