import * as T from 'three'

export const CABIN_DESK_CHAIR = { x: -2.02, y: -1.73 + .44, z: 4.92, yaw: -.18 } as const

export interface CabinDeskHandle {
  root: T.Group
  setActive(active: boolean): void
  isActive(): boolean
  setSeatTexture(texture?: T.Texture | null, scale?: number): void
  isNearDeskChair(x: number, y: number, z: number, radius?: number): boolean
  triggerTypePulse(): void
  getCameraPose(firstPerson?: boolean): {
    x: number; y: number; z: number; lookX: number; lookY: number; lookZ: number; fov: number
  }
  update(t: number, cameraPos: T.Vector3, paused: boolean): void
  dispose(): void
}

export function addCabinDesk(parent: T.Object3D): CabinDeskHandle {
  const root = new T.Group()
  const chair = CABIN_DESK_CHAIR
  root.position.set(chair.x, chair.y, chair.z)
  root.rotation.y = chair.yaw
  root.visible = false
  parent.add(root)

  // Keep both targets in the computer's coordinate system from forestCabinAppliances.
  const deskYaw = -.31
  const desk = new T.Matrix4().makeRotationY(deskYaw).setPosition(-2.60, -1.73 + .78, 4.74)
  const monitor = new T.Vector3(-.251, .13, -.032).applyMatrix4(desk)
  const facing = Math.atan2(monitor.x - chair.x, monitor.z - chair.z) - chair.yaw
  const camera = new T.Vector3()
  // Aim just below the monitor so the keyboard clears the action bar.
  const eye = { x: -2.06, y: -.60, z: 4.91, lookX: monitor.x, lookY: -.975, lookZ: monitor.z, fov: 56 }
  // Just past the fan, far enough around the desk to clear the lampshade.
  const side = { x: -1.63, y: -.46, z: 4.27, lookX: -2.29, lookY: -.88, lookZ: 4.90, fov: 88 }

  const guest = new T.Mesh(new T.PlaneGeometry(.95, 1.6, 4, 12),
    new T.MeshBasicMaterial({ transparent: true, alphaTest: .2, side: T.DoubleSide }))
  guest.name = 'deskGuest'
  guest.visible = false
  root.add(guest)
  const position = guest.geometry.getAttribute('position') as T.BufferAttribute
  position.setUsage(T.DynamicDrawUsage)
  const uv = guest.geometry.getAttribute('uv')
  const { width, widthSegments, heightSegments } = guest.geometry.parameters
  let source: T.Texture | null = null

  // Scale around the hips (row 4) on top of the cushion. The lower rows span
  // the trousers only, so the scythe shaft doesn't bend around the knee.
  guest.position.set(-.04, .035 + .04 / 2, 0)
  const height = [-.495, -.32, -.13, 0, 0, .18, .31, .465, .633, .765, .875, .986, 1.1]
  const reach = [.38, .35, .34, .28, 0, -.025, -.018, .008, .024, .03, .03, .03, .03]
  for (let i = 0; i < uv.count; i++) {
    const row = heightSegments - Math.floor(i / (widthSegments + 1))
    if (row <= 4) uv.setX(i, .5 + (uv.getX(i) - .5) * .24)
    if (row === 4) uv.setY(i, .28)
    if (row === 0) uv.setY(i, 15 / 640) // Transparent margin below the soles.
  }

  // Additive colour fades from the centre to black at the rim, just above the keycaps.
  const halo = new T.CircleGeometry(.17, 24).scale(.4, 1, 1).rotateX(-Math.PI / 2)
  const colors = new T.BufferAttribute(new Float32Array(halo.attributes.position.count * 3), 3)
  colors.setXYZ(0, 1, 1, 1)
  halo.setAttribute('color', colors)
  const typeGlow = new T.Mesh(halo, new T.MeshBasicMaterial({
    color: 0xbdefff, vertexColors: true, transparent: true, blending: T.AdditiveBlending,
    depthWrite: false, toneMapped: false, opacity: 0,
  }))
  typeGlow.name = 'typeGlow'
  typeGlow.position.set(.13, .016 + .035, .012).applyMatrix4(desk)
    .sub(root.position).applyQuaternion(root.quaternion.clone().invert())
  typeGlow.rotation.y = deskYaw - chair.yaw
  typeGlow.visible = false
  root.add(typeGlow)
  let time: number | undefined
  let pulseStart: number | undefined

  return {
    root,
    setActive(active) {
      root.visible = active
      if (!active) typeGlow.visible = false
    },
    isActive() { return root.visible },
    setSeatTexture(texture = null, scale = 1) {
      guest.scale.setScalar(scale)
      if (source === texture) return
      source = texture
      const map = texture?.clone() ?? null
      if (map) {
        map.colorSpace = T.SRGBColorSpace
        map.repeat.set(.25, 1)
        map.offset.set(guest.material.map?.offset.x ?? 0, 0)
      }
      guest.material.map?.dispose()
      guest.material.map = map
      guest.visible = !!map
    },
    isNearDeskChair(x, y, z, radius = 1.65) {
      return parent.visible && y >= -2.1 && y <= -.5 && Math.hypot(x, z - 5.55) <= 3.35
        && Math.hypot(x - chair.x, z - chair.z) <= radius
    },
    triggerTypePulse() {
      if (!root.visible) return
      pulseStart = time
      typeGlow.visible = true
      typeGlow.material.opacity = .85
    },
    getCameraPose(firstPerson = false) { return firstPerson ? eye : side },
    update(t, cameraPos, paused) {
      if (!root.visible || !parent.visible) return
      if (!paused || time === undefined) time = t
      let typing = 0
      if (typeGlow.visible) {
        pulseStart ??= time
        const elapsed = time - pulseStart
        const fade = Math.max(0, (pulseStart + .65 - time) / .65)
        typing = fade * Math.sin(elapsed * 48)
        typeGlow.material.opacity = fade * (.6 + .25 * Math.cos(elapsed * 48))
        typeGlow.visible = fade > 0
      }
      if (!guest.material.map) return
      root.worldToLocal(camera.copy(cameraPos)).sub(guest.position)
      const view = Math.atan2(camera.x, camera.z)
      guest.material.map.offset.x = (Math.round((view - facing) * 2 / Math.PI) & 3) * .25
      const sin = Math.sin(view), cos = Math.cos(view)
      const nod = .008 * Math.sin(time * 1.7) + .018 * typing
      const sway = .006 * Math.sin(time * 1.3) + .012 * typing
      for (let i = 0; i < position.count; i++) {
        const row = heightSegments - Math.floor(i / (widthSegments + 1))
        const upper = Math.max(0, height[row] - height[5])
        const across = (uv.getX(i) - .5) * width + upper * sway
        const depth = across * cos
        let x = depth - reach[row] - upper * nod
        let y = height[row] - upper * nod * .5
        if (row === 3 || row === 4) {
          // Roll the thigh over the front lip while its underside stays on the cushion.
          if (row === 3) x = .4 * depth - reach[row]
          else if (depth < 0) x = .7 * depth
          y = depth < 0 ? -1.35 * depth : .18 * depth
        } else if (row < 3) y /= guest.scale.y // Both guests reach the same floor.
        position.setXYZ(i, x, y, -across * sin - reach[row] * .34)
      }
      position.needsUpdate = true
    },
    dispose() {
      root.removeFromParent()
      guest.material.map?.dispose()
      guest.geometry.dispose()
      guest.material.dispose()
      typeGlow.geometry.dispose()
      typeGlow.material.dispose()
    },
  }
}
