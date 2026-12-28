import { createSpriteStride } from './forestPlayerAvatar'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import sheetUrl from '../assets/hoyoung-hd2d-sheet.webp'

export type HoyoungOutfitId = 'default' | 'bandage' | 'boxers' | 'whiteBriefs'

// World yaw is measured clockwise from +Z towards +X, in radians.
export function createHoyoungHD2D() {
  const root = new T.Group()
  const cloudRoot = new T.Group()
  root.add(cloudRoot)

  const parts: T.BufferGeometry[] = []
  for (const [x, y, z, rx, ry, rz] of [
    [0, 0.005, 0, .33, .118, .25],
    [0, .058, 0, .275, .072, .205],
    [-.22, .018, .02, .165, .095, .155],
    [.22, .018, -.02, .165, .095, .155],
    [-.32, -.005, -.01, .115, .075, .11],
    [.32, -.005, .01, .115, .075, .11],
    [-.12, -.018, .17, .145, .085, .12],
    [.13, -.016, .165, .14, .084, .12],
    [-.13, -.016, -.165, .14, .084, .12],
    [.12, -.018, -.17, .145, .085, .12],
    [0, -.022, .21, .12, .076, .10],
    [0, -.022, -.21, .12, .076, .10],
    // 往身後 (-Z) 優雅漸細飄曳的筋斗雲雲尾（對齊官方立繪仙氣流線）
    [-.06, -.018, -.32, .11, .062, .13],
    [-.12, -.005, -.46, .082, .046, .125],
    [-.16, .016, -.60, .054, .030, .105],
    [-.18, .042, -.71, .030, .018, .075],
    [.24, -.028, -.28, .075, .042, .075],
  ]) {
    parts.push(new T.SphereGeometry(1, 20, 14).scale(rx, ry, rz).translate(x, y, z))
  }
  const geometry = mergeGeometries(parts)
  for (const p of parts) p.dispose()
  const colors: number[] = []
  const ice = new T.Color(0xc2dcf4)
  const snow = new T.Color(0xffffff)
  for (let i = 0; i < geometry.attributes.position.count; i++) {
    const shade = ice.clone().lerp(snow, T.MathUtils.smoothstep(geometry.attributes.position.getY(i), -.11, .08))
    colors.push(shade.r, shade.g, shade.b)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const cloud = new T.Mesh(geometry, new T.MeshStandardMaterial({
    vertexColors: true, roughness: 0.96, emissive: 0xdff2ff, emissiveIntensity: 0.14,
  }))
  cloudRoot.add(cloud)

  let shadowMap: T.CanvasTexture | null = null
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
      gradient.addColorStop(0, 'rgba(21,35,54,.46)')
      gradient.addColorStop(1, 'rgba(21,35,54,0)')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, 128, 128)
      shadowMap = new T.CanvasTexture(canvas)
    }
  }
  const shadow = new T.Mesh(new T.PlaneGeometry(.60, .26), new T.MeshBasicMaterial({
    map: shadowMap, transparent: true, opacity: shadowMap ? 1 : 0, depthWrite: false,
  }))
  const flat = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2)
  shadow.position.y = .135
  cloudRoot.add(shadow)

  const sheet = new T.TextureLoader().load(sheetUrl)
  const spriteMesh = new T.Mesh(new T.PlaneGeometry(1.28, 1.6, 8, 12).translate(0, .76, 0),
    new T.MeshStandardMaterial({
      map: sheet, transparent: true, alphaTest: .25, roughness: .85,
      metalness: 0, side: T.DoubleSide, forceSinglePass: true,
    }))
  const stride = createSpriteStride(spriteMesh.geometry)
  const anchorX = [-.27, 0, .25, 0]
  spriteMesh.position.y = .105
  spriteMesh.renderOrder = 1
  cloudRoot.add(spriteMesh)
  const effectAnchor = new T.Group()
  spriteMesh.add(effectAnchor)

  let facingYaw = 0
  const worldPosition = new T.Vector3()
  const orientation = new T.Quaternion()
  const up = new T.Vector3(0, 1, 0)
  // Clone the UV transform only. The caller owns the replacement texture.
  function setOutfitTexture(texture: T.Texture = sheet) {
    const previous = spriteMesh.material.map!
    if (previous !== sheet) previous.dispose()
    const map = texture === sheet ? sheet : texture.clone()
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    map.repeat.x = .25
    map.offset.x = previous.offset.x
    spriteMesh.material.map = map
  }
  setOutfitTexture()

  return {
    root, cloudRoot, spriteMesh, effectAnchor,
    get outfitTexture() { return spriteMesh.material.map! },
    setOutfitTexture,
    setFacingAngle(worldYaw: number) { facingYaw = worldYaw },
    update(t: number, cameraPos: T.Vector3, dt: number, state: 'idle' | 'moving' = 'idle', walkSpeed = 0) {
      cloudRoot.position.y = .15 + .025 * Math.sin(t * 1.8)
      cloudRoot.getWorldPosition(worldPosition)
      const yaw = Math.atan2(cameraPos.x - worldPosition.x, cameraPos.z - worldPosition.z)
      cloudRoot.getWorldQuaternion(orientation).invert()
      spriteMesh.quaternion.setFromAxisAngle(up, yaw).premultiply(orientation)
      shadow.quaternion.copy(spriteMesh.quaternion).multiply(flat)
      const frame = Math.round((yaw - facingYaw) * 2 / Math.PI) & 3
      spriteMesh.material.map!.offset.x = frame * .25
      effectAnchor.position.set(anchorX[frame], .46, .02)
      const bob = stride.update(dt, frame, walkSpeed > .15)
      if (walkSpeed > .15) spriteMesh.rotateX(frame === 0 ? .018 : frame === 2 ? -.018 : 0)
      spriteMesh.scale.y = state === 'idle' ? 1 + .004 * Math.sin(t * 2.6) : 1
      return bob
    },
    dispose() {
      for (const mesh of [cloud, shadow, spriteMesh]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      shadowMap?.dispose()
      if (spriteMesh.material.map !== sheet) spriteMesh.material.map!.dispose()
      sheet.dispose()
      root.removeFromParent()
    },
  }
}
