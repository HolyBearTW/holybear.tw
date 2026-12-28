import {
  CanvasTexture, MeshBasicMaterial, Vector3, Group, Mesh, MeshStandardMaterial, PlaneGeometry, TextureLoader,
  Sprite, SpriteMaterial, SRGBColorSpace, type Object3D,
} from 'three'
import bearUrl from '../assets/holybear-sleep-hd2d.webp?url'
import pajamasUrl from '../assets/cosleep-pajamas-hd2d.webp?url'
import boxersUrl from '../assets/cosleep-boxers-hd2d.webp?url'
import openPajamasUrl from '../assets/cosleep-pajamas-uncovered-hd2d.webp?url'
import openBoxersUrl from '../assets/cosleep-boxers-uncovered-hd2d.webp?url'
import openWhiteUrl from '../assets/cosleep-white-briefs-uncovered-hd2d.webp?url'
import loftQuiltUrl from '../assets/loft-quilt.webp?url'
import type { PlayerOutfitId } from './forestPlayerAvatar'
import type { HoyoungOutfitId } from './forestHoyoungModel'
import { LOFT_BED } from './forestLoftLayout'

export type HolyBearSleepVariant = 'ice' | 'purple'
export type { PlayerOutfitId, HoyoungOutfitId }
export type CabinBedHandle = ReturnType<typeof addCabinBed>

export function getSleepCameraPose() {
  return { x: .52, y: 3.28, z: 6.12, lookX: -1.06, lookY: 2.16, lookZ: 6.96 }
}

export function getWakePose() {
  return { x: -.2, feetY: 1.45, z: 6.7, yaw: Math.PI / 2, pitch: -.18 }
}

export function addCabinBed(parent: Object3D) {
  const sleeperRoot = new Group()
  sleeperRoot.name = 'sleeperRoot'
  sleeperRoot.visible = false
  sleeperRoot.position.set(LOFT_BED.x, 0, LOFT_BED.z)
  sleeperRoot.rotation.y = LOFT_BED.yaw
  parent.add(sleeperRoot)

  function paint(size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    if (typeof document === 'undefined') return null
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    draw(ctx)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    return texture
  }

  const letter = paint(64, c => {
    c.shadowColor = '#b69aff'
    c.shadowBlur = 7
    c.lineCap = c.lineJoin = 'round'
    c.lineWidth = 7
    c.strokeStyle = '#f4faff'
    c.beginPath()
    c.moveTo(15, 19)
    c.quadraticCurveTo(29, 14, 47, 14)
    c.lineTo(17, 50)
    c.quadraticCurveTo(35, 44, 50, 46)
    c.stroke()
  })

  let variant: HolyBearSleepVariant = 'ice'
  let outfit: PlayerOutfitId = 'default'
  let tigerOutfit: HoyoungOutfitId = 'default'
  function texture(url: string, onLoad?: () => void) {
    if (typeof document === 'undefined') return null
    const map = new TextureLoader().load(url, onLoad)
    map.colorSpace = SRGBColorSpace
    return map
  }
  const fabric = texture(loftQuiltUrl)
  const quilt = new MeshStandardMaterial({ map: fabric, color: fabric ? 0xffffff : 0xb65743, roughness: 1 })
  const trim = new MeshStandardMaterial({ color: 0xfff1da })

  const body = new Group()
  body.name = 'sleepingBody'
  sleeperRoot.add(body)
  const pair = new Group()
  pair.name = 'coSleep'
  body.add(pair)

  const plane = new PlaneGeometry(1, 1)
  const pose = getSleepCameraPose()
  const direction = new Vector3(pose.x - pose.lookX, pose.y - pose.lookY, pose.z - pose.lookZ)
    .applyAxisAngle(new Vector3(0, 1, 0), -LOFT_BED.yaw)
  const head = new Mesh(plane, new MeshBasicMaterial({
    map: texture(bearUrl), transparent: true, depthWrite: false, toneMapped: false, fog: false,
  }))
  head.name = 'sleepingHead'
  head.lookAt(direction)
  head.position.set(-.4, 2.16, .15)
  head.rotateZ(.66)
  head.scale.set(-.64, .64, 1)
  head.visible = false
  body.add(head)

  const pajamas = texture(pajamasUrl)
  let boxers: typeof pajamas = null
  const hug = new Mesh(plane, head.material.clone())
  hug.name = 'hoyoungHead'
  hug.material.map = pajamas
  hug.lookAt(direction)
  hug.position.set(-.36, 2.16, .045)
  hug.rotateZ(.46)
  hug.scale.set(.78, .52, 1)
  // Keep the illustrated arms and tail above the raised 3D cuff.
  hug.material.depthTest = false
  hug.renderOrder = 1
  pair.add(hug)

  let blanketOpen = false
  let uncoveredLength = .94
  const uncoveredMaps = new Map<string, typeof pajamas>()
  // Subtle 2.4 cm soft loft keeps faces and bodies crisp and undistorted while preserving natural softness.
  const uncoveredGeo = new PlaneGeometry(1, 1, 24, 24)
  {
    const pos = uncoveredGeo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i)
      const edge = Math.max(0, 1 - (px * 2.02) ** 4) * Math.max(0, 1 - (py * 2.02) ** 4)
      const dome = Math.exp(-((px / .48) ** 2 + (py / .48) ** 2))
      pos.setZ(i, edge * dome * .024)
    }
    uncoveredGeo.computeVertexNormals()
  }
  const uncoveredMat = head.material.clone()
  uncoveredMat.depthTest = true
  uncoveredMat.polygonOffset = true
  uncoveredMat.polygonOffsetFactor = -2
  const uncoveredHug = new Mesh(uncoveredGeo, uncoveredMat)
  uncoveredHug.name = 'uncoveredHug'
  uncoveredHug.visible = false
  uncoveredHug.rotation.order = 'YXZ'
  uncoveredHug.rotation.set(-Math.PI / 2, Math.PI / 2, 0)
  uncoveredHug.position.set(-.14, 1.996, .01)
  uncoveredHug.renderOrder = hug.renderOrder
  pair.add(uncoveredHug)

  // Soft mattress contact shadow directly under the pillow and curled bodies for grounded 3D weight.
  const shadowMap = paint(128, c => {
    const g1 = c.createRadialGradient(64, 44, 10, 64, 44, 56)
    g1.addColorStop(0, 'rgba(68, 42, 24, .44)')
    g1.addColorStop(.68, 'rgba(68, 42, 24, .22)')
    g1.addColorStop(1, 'rgba(68, 42, 24, 0)')
    c.fillStyle = g1
    c.fillRect(0, 0, 128, 128)
    const g2 = c.createRadialGradient(64, 84, 8, 64, 84, 44)
    g2.addColorStop(0, 'rgba(68, 42, 24, .38)')
    g2.addColorStop(.7, 'rgba(68, 42, 24, .18)')
    g2.addColorStop(1, 'rgba(68, 42, 24, 0)')
    c.fillStyle = g2
    c.fillRect(0, 0, 128, 128)
  })
  const uncoveredShadow = new Mesh(plane, new MeshBasicMaterial({
    map: shadowMap, transparent: true, opacity: .78, depthWrite: false,
  }))
  uncoveredShadow.name = 'uncoveredShadow'
  uncoveredShadow.visible = false
  uncoveredShadow.rotation.order = 'YXZ'
  uncoveredShadow.rotation.set(-Math.PI / 2, Math.PI / 2, 0)
  uncoveredShadow.position.set(-.13, 1.993, .01)
  pair.add(uncoveredShadow)

  // Rolled 3D red patchwork quilt tucked neatly at the foot of the bed when the blanket is uncovered.
  const rolledQuilt = new Group()
  rolledQuilt.name = 'rolledQuilt'
  rolledQuilt.visible = false
  body.add(rolledQuilt)
  const rolledClothGeo = new PlaneGeometry(1, 1, 24, 24).rotateX(-Math.PI / 2)
  {
    const { position, uv } = rolledClothGeo.attributes
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i) + .5
      const v = position.getZ(i) * 2
      const z = v * .375
      const x = .37 + .21 * u - .012 * v * v
      const arch = Math.sin(u * Math.PI)
      const side = (1 - v ** 4) * (1 - .32 * v * v)
      const ripple = .007 * Math.cos(14 * v) * arch
      position.setXYZ(i, x, 1.988 + side * (.125 * arch + ripple), z)
      uv.setXY(i, .55 + u * .42, .5 - z / .89)
    }
    rolledClothGeo.computeVertexNormals()
  }
  const rolledTrimGeo = new PlaneGeometry(1, 1, 12, 24).rotateX(-Math.PI / 2)
  {
    const { position } = rolledTrimGeo.attributes
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i) + .5
      const v = position.getZ(i) * 2
      const z = v * .36
      const x = .355 + .055 * u - .01 * v * v
      const arch = Math.sin(u * Math.PI)
      const side = (1 - v ** 4) * (1 - .32 * v * v)
      position.setXYZ(i, x, 1.990 + side * (.068 * arch), z)
    }
    rolledTrimGeo.computeVertexNormals()
  }
  rolledQuilt.add(new Mesh(rolledClothGeo, quilt), new Mesh(rolledTrimGeo, trim))

  // The furnished cabin also has a fixed quilt, cuff, knit throws, and headboard pillows.
  // Hide them cleanly while the flat full-body uncovered artwork is displayed on the cream mattress.
  const coverCentres = [
    [.22, 1.935, 0], [-.32, 1.95, 0], [.57, 2.005, -.1], [.57, 1.83, -.47],
    [-.56, 1.995, -.18], [-.56, 1.995, .18], [-.38, 2.015, 0], [-.40, 2.025, .24],
  ]
  const fixedCovers = parent.children.filter(part => {
    if (!(part instanceof Mesh) || !part.visible || part.position.y < 1.82 || part.position.y > 2.06) return false
    const { x, y, z } = part.position.clone().sub(sleeperRoot.position)
      .applyAxisAngle(new Vector3(0, 1, 0), -LOFT_BED.yaw)
    return coverCentres.some(([cx, cy, cz]) => Math.hypot(x - cx, y - cy, z - cz) < .03)
  })

  const bedding = new Group()
  bedding.name = 'sharedQuilt'
  body.add(bedding)

  // Match the original bed's top UVs and tuck the edges below its surface.
  function drape(fold: boolean) {
    const cloth = new PlaneGeometry(1, 1, fold ? 16 : 40, 40).rotateX(-Math.PI / 2)
    const { position, uv } = cloth.attributes
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i) + .5
      const v = position.getZ(i) * 2
      const z = v * .37
      const x = (fold ? -.277 + .122 * u : -.25 + .71 * u) - .027 * v * v
      const side = (1 - v ** 4) * (1 - .52 * v * v)
      const loft = .152 - .067 * (x + .25) + .005 * Math.cos(18 * v)
      const roll = Math.sqrt(Math.max(0, 4 * u * (1 - u)))
      const height = fold
        ? (loft + .042 * roll) * (1 - (1 - u) ** 24)
        : loft * (1 - u ** 6)
      position.setXYZ(i, x, 1.989 + side * height, z)
      uv.setXY(i, (x + .325) / 1.09, .5 - z / .89)
    }
    cloth.computeVertexNormals()
    bedding.add(new Mesh(cloth, fold ? trim : quilt))
    return cloth
  }
  const cover = drape(false)
  const cuff = drape(true)

  function syncCoverVisibility() {
    // Keep the covered pose until the first download finishes.
    const map = uncoveredHug.material.map
    const open = blanketOpen && pair.visible && sleeperRoot.visible && (!map || !!map.image)
    if (uncoveredHug.visible === open) return
    uncoveredHug.visible = open
    uncoveredShadow.visible = open
    rolledQuilt.visible = open
    hug.visible = bedding.visible = !open
    for (const part of fixedCovers) part.visible = !open
  }

  function syncBedding() {
    const lowered = outfit === 'boxers' || outfit === 'whiteBriefs' || (pair.visible && (tigerOutfit === 'boxers' || tigerOutfit === 'whiteBriefs'))
    if (pair.visible) hug.material.map = lowered ? (boxers ??= texture(boxersUrl)) : pajamas
    bedding.position.x = lowered ? .04 : 0
    bedding.scale.x = 1 - bedding.position.x / .46
    if (blanketOpen && pair.visible && sleeperRoot.visible) {
      const url = outfit === 'whiteBriefs' || tigerOutfit === 'whiteBriefs'
        ? openWhiteUrl : lowered ? openBoxersUrl : openPajamasUrl
      if (!uncoveredMaps.has(url)) uncoveredMaps.set(url, texture(url, syncCoverVisibility))
      const map = uncoveredMaps.get(url)!
      uncoveredHug.material.map = map
      uncoveredHug.material.needsUpdate = true
      // Keep the outer rim anchored flat on the mattress (y = 1.996) while the sculpted dome gives real 3D loft.
      const isPajamas = url === openPajamasUrl
      uncoveredLength = isPajamas ? .88 : .96
      const uncoveredWidth = isPajamas ? .90 : .86
      uncoveredHug.scale.set(uncoveredWidth, uncoveredLength, 1)
      uncoveredHug.position.set(isPajamas ? -.17 : -.13, 1.996, .01)
      uncoveredShadow.scale.set(uncoveredWidth * 1.06, uncoveredLength * 1.04, 1)
      uncoveredShadow.position.set(isPajamas ? -.16 : -.12, 1.993, .01)
    }
    syncCoverVisibility()
  }

  const heartMap = paint(64, c => {
    c.shadowColor = '#ff974e'
    c.shadowBlur = 9
    c.fillStyle = '#ffaf9b'
    c.beginPath()
    c.moveTo(32, 54)
    c.bezierCurveTo(-16, 19, 22, 0, 32, 21)
    c.bezierCurveTo(42, 0, 80, 19, 32, 54)
    c.fill()
  })
  const heart = new Sprite(new SpriteMaterial({ map: heartMap, transparent: true, depthWrite: false }))
  heart.position.set(-.39, 2.47, .005)
  pair.add(heart)

  const bubbles = [0, 1, 2].map(i => {
    const sprite = new Sprite(new SpriteMaterial({ map: letter, color: 0x9beeff, depthWrite: false, transparent: true }))
    sprite.name = 'sleepZ' + i
    sleeperRoot.add(sprite)
    return sprite
  })

  const cubBubbles = [0, 1].map(i => {
    const sprite = new Sprite(new SpriteMaterial({ map: letter, color: 0xc4fbff, depthWrite: false, transparent: true }))
    sprite.name = 'hoyoungZ' + i
    pair.add(sprite)
    return sprite
  })

  function update(t: number, paused: boolean) {
    if (!sleeperRoot.visible || !parent.visible || paused) return
    const breath = Math.sin(t * Math.PI * 2 / 3.4)
    body.position.y = uncoveredHug.visible ? 0 : .009 * breath
    head.scale.y = Math.abs(head.scale.x) * (1 + .008 * breath)
    if (pair.visible) {
      hug.scale.y = .52 * (1 + .008 * breath)
      if (uncoveredHug.visible) uncoveredHug.scale.y = uncoveredLength * (1 + .004 * breath)
      heart.scale.setScalar(.079 + .009 * breath)
      heart.material.opacity = .78 + .16 * breath
      for (let i = 0; i < cubBubbles.length; i++) {
        const sprite = cubBubbles[i]
        const p = (t / 3.6 + .21 + i / 2) % 1
        sprite.position.set(-.43 - .13 * p, 2.46 + .44 * p, -.19 + .04 * Math.sin(p * 6))
        sprite.scale.setScalar(.055 + .082 * p)
        sprite.material.opacity = .85 * Math.sin(Math.PI * p)
      }
    }
    for (let i = 0; i < bubbles.length; i++) {
      const sprite = bubbles[i]
      const p = (t / 3.6 + i / 3) % 1
      sprite.position.set(-.405 - .23 * p, 2.46 + .52 * p, head.position.z + .061 + .052 * Math.sin(p * 6))
      sprite.scale.setScalar(.068 + .112 * p)
      sprite.material.opacity = Math.sin(Math.PI * p)
      sprite.material.rotation = .18 * Math.sin(p * 7)
    }
  }

  return {
    getSleepCameraPose,
    getWakePose,
    setBlanketOpen(open: boolean) {
      blanketOpen = open
      syncBedding()
    },
    isBlanketOpen: () => blanketOpen,
    getOutfit: (): PlayerOutfitId => outfit,
    setOutfit(next: PlayerOutfitId) {
      outfit = next
      syncBedding()
    },
    getHoyoungOutfit: (): HoyoungOutfitId => tigerOutfit,
    setHoyoungOutfit(next: HoyoungOutfitId) {
      tigerOutfit = next
      syncBedding()
    },
    setCoSleepEnabled(enabled: boolean) {
      head.visible = !enabled
      pair.visible = enabled
      head.position.z = enabled ? .15 : 0
      syncBedding()
    },
    getCompanionSleepPose() {
      // Pillow centre, facing along the mattress towards the footboard.
      const { x, y, z } = sleeperRoot.localToWorld(new Vector3(-.49, 2.265, .18))
      return { x, y, z, yaw: LOFT_BED.yaw + Math.PI / 2 }
    },
    getVariant: (): HolyBearSleepVariant => variant,
    setVariant(next: HolyBearSleepVariant) {
      if (variant === next) return
      variant = next
      const ice = next === 'ice'
      head.material.color.setHex(ice ? 0xffffff : 0xf4eaff)
      hug.material.color.copy(head.material.color)
      uncoveredHug.material.color.copy(head.material.color)
      for (let i = 0; i < bubbles.length; i++) bubbles[i].material.color.setHex(ice ? 0x9beeff : 0xdcc4ff)
    },
    isNearLoftBed(px: number, py: number, pz: number, radius = 2.05) {
      return parent.visible && py >= 1.05 && py <= 2.4 && Math.hypot(px, pz - 5.55) <= 3.05
        && Math.hypot(px - LOFT_BED.x, pz - LOFT_BED.z) <= radius
    },
    setSleeping(active: boolean) {
      sleeperRoot.visible = active
      syncBedding()
      if (active) update(0, false)
    },
    isSleeping: () => sleeperRoot.visible,
    update,
    dispose() {
      sleeperRoot.visible = false
      syncCoverVisibility()
      sleeperRoot.removeFromParent()
      plane.dispose()
      uncoveredGeo.dispose()
      rolledClothGeo.dispose()
      rolledTrimGeo.dispose()
      cover.dispose()
      cuff.dispose()
      pajamas?.dispose()
      boxers?.dispose()
      hug.material.dispose()
      for (const map of uncoveredMaps.values()) map?.dispose()
      uncoveredMaps.clear()
      uncoveredHug.material.dispose()
      uncoveredShadow.material.dispose()
      shadowMap?.dispose()
      for (const material of [head.material, quilt, trim]) {
        material.map?.dispose()
        material.dispose()
      }
      for (const sprite of [...bubbles, ...cubBubbles, heart]) sprite.material.dispose()
      heartMap?.dispose()
      letter?.dispose()
    },
  }
}
