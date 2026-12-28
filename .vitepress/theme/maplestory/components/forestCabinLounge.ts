import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export interface CabinLoungeHandle {
  root: T.Group
  setActive(active: boolean): void
  isActive(): boolean
  setOutfitTexture(texture?: T.Texture): void
  setSpriteTexture(texture?: T.Texture | null): void
  setSeatTextures(primary?: T.Texture | null, secondary?: T.Texture | null, primaryScale?: number, secondaryScale?: number): void
  isNearSofa(x: number, y: number, z: number): boolean
  update(t: number, cameraPos: T.Vector3, paused: boolean): void
  dispose(): void
}

export function addCabinLounge(parent: T.Object3D): CabinLoungeHandle {
  const root = new T.Group()
  root.visible = false
  parent.add(root)
  const yaw = -1.76
  root.position.set(-1.54, -1.73 + .54, 6.76)
  root.rotation.y = yaw

  // The caller supplies a four-view sheet. Keep its UV transform private.
  const body = new T.PlaneGeometry(.72, .89, 4, 12)
  const guest = new T.Mesh(body,
    new T.MeshBasicMaterial({ transparent: true, alphaTest: .2, side: T.DoubleSide }))
  guest.name = 'loungeGuest'
  guest.position.set(0, -.26, -.21)
  guest.visible = false
  const guest2 = new T.Mesh(body.clone(), guest.material.clone())
  guest2.name = 'loungeGuest2'
  guest2.position.copy(guest.position)
  guest2.visible = false
  root.add(guest, guest2)
  const seats = [guest, guest2]
  const sources: (T.Texture | null)[] = [null, null]
  const seat = guest.position.clone().applyQuaternion(root.quaternion).add(root.position)
  const facing = Math.atan2(1.753 - seat.x, 6.935 - seat.z) - yaw
  // Grounded seated arc: hips rest directly on the cushion top (y_local = +0.01),
  // knees and shins drape smoothly just past the front lip (-0.325) without floating or sliding.
  const height = [-.20, -.09, .03, .15, .27, .37, .47, .57, .66, .75, .84, .92, 1.00]
  const reach = [.21, .21, .19, .14, .03, 0, -.01, -.02, -.02, -.03, -.03, -.04, -.04]
  const camera = new T.Vector3()

  const tray = new T.Mesh(new T.CylinderGeometry(.115, .11, .014, 32),
    new T.MeshStandardMaterial({ color: 0x835036 }))
  // Table top is .5875 above the floor. Fit between the teapot and blue cup.
  tray.scale.setScalar(.78)
  tray.position.set(-.41, -1.73 + .5875 + .007 * tray.scale.y, 6.508)
    .sub(root.position).applyQuaternion(root.quaternion.clone().invert())
  root.add(tray)
  const porcelain = [
    new T.CylinderGeometry(.088, .064, .012, 32).translate(0, .013, 0),
    new T.CylinderGeometry(.055, .043, .103, 32, 1, true).translate(0, .0705, 0),
    new T.TorusGeometry(.052, .0035, 8, 32).rotateX(Math.PI / 2).translate(0, .122, 0),
    new T.TorusGeometry(.031, .006, 8, 24).translate(-.055, .073, 0),
  ]
  const mug = new T.Mesh(mergeGeometries(porcelain),
    new T.MeshStandardMaterial({ color: 0xfffcf3, roughness: .23 }))
  mug.name = 'coffeeMug'
  for (const part of porcelain) part.dispose()
  const coffee = new T.Mesh(new T.CircleGeometry(.054, 32).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ color: 0x371809, roughness: .17 }))
  coffee.position.y = .117
  tray.add(mug, coffee)

  let mist: T.CanvasTexture | null = null
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 32
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
      gradient.addColorStop(0, '#fff')
      gradient.addColorStop(1, '#fff0')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, 32, 32)
      mist = new T.CanvasTexture(canvas)
    }
  }
  const steam = Array.from({ length: 5 }, () => {
    const puff = new T.Sprite(new T.SpriteMaterial({ map: mist, depthWrite: false, opacity: 0 }))
    tray.add(puff)
    return puff
  })

  function setSeatTextures(primary?: T.Texture | null, secondary?: T.Texture | null, primaryScale = 1, secondaryScale = 1) {
    guest.scale.setScalar(primaryScale)
    guest2.scale.setScalar(secondaryScale)
    guest.position.set(primary && secondary ? -.32 : 0, -.26 + .27 * (1 - primaryScale), -.21 - .14 * (1 - primaryScale))
    guest2.position.set(.32, -.26 + .27 * (1 - secondaryScale), -.21 - .14 * (1 - secondaryScale))
    for (let i = 0; i < seats.length; i++) {
      const source = (i === 0 ? primary : primary && secondary) ?? null
      if (sources[i] === source) continue
      sources[i] = source
      const seat = seats[i]
      const map = source?.clone() ?? null
      if (map) {
        map.colorSpace = T.SRGBColorSpace
        map.repeat.set(.25, 1)
        map.offset.set(seat.material.map?.offset.x ?? 0, 0)
      }
      seat.material.map?.dispose()
      seat.material.map = map
      seat.visible = !!map
    }
  }

  function setSpriteTexture(texture?: T.Texture | null) {
    setSeatTextures(texture)
  }

  return {
    root,
    setActive(active) { root.visible = active },
    isActive() { return root.visible },
    isNearSofa(x, y, z) {
      return y >= -2.1 && y <= -.5 && Math.hypot(x, z - 5.55) <= 3.7
        && Math.hypot(x - root.position.x, z - root.position.z) <= 2.05
    },
    setSeatTextures,
    setSpriteTexture,
    setOutfitTexture: setSpriteTexture,
    update(t, cameraPos, paused) {
      if (!root.visible || !parent.visible) return
      for (let index = 0; index < seats.length; index++) {
        const guest = seats[index]
        if (!guest.visible || !guest.material.map) continue
        const { position, uv } = guest.geometry.attributes
        root.worldToLocal(camera.copy(cameraPos)).sub(guest.position)
        const view = Math.atan2(camera.x, camera.z)
        guest.material.map.offset.x = (Math.round((view - facing) * 2 / Math.PI) & 3) * .25
        // True billboard facing camera (no paper-thin squash or floating offset) with hips grounded on the cushion.
        const sway = .012 * Math.sin(t * 1.4 + index * 1.1)
        const sin = Math.sin(view), cos = Math.cos(view)
        const width = guest2.visible ? .60 : .68
        for (let i = 0; i < position.count; i++) {
          const row = Math.round(uv.getY(i) * 12)
          const rowWidth = row <= 2 ? width * .76 : width
          const x = (uv.getX(i) - .5) * rowWidth + Math.max(0, height[row] - .27) * sway
          position.setXYZ(i, x * cos, height[row], -x * sin - reach[row])
        }
        position.needsUpdate = true
      }
      if (paused) return
      for (let i = 0; i < steam.length; i++) {
        const p = (t * .36 + i / steam.length) % 1
        const angle = p * 7 + t
        const puff = steam[i]
        puff.position.set(.021 * Math.sin(angle), .127 + .24 * p, .015 * Math.cos(angle))
        puff.scale.setScalar(.035 + .085 * p)
        puff.material.opacity = .36 * Math.sin(Math.PI * p)
      }
    },
    dispose() {
      root.removeFromParent()
      for (const seat of seats) seat.material.map?.dispose()
      for (const mesh of [...seats, tray, mug, coffee]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      for (const puff of steam) puff.material.dispose()
      mist?.dispose()
    },
  }
}
