import { skyShader, type addForestSky } from './forestSky'
import {
  BufferAttribute, BufferGeometry, DataTexture, Group, IcosahedronGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh,
  MeshStandardMaterial, PlaneGeometry, RepeatWrapping, RGBAFormat, SRGBColorSpace, Scene, TextureLoader, Vector3
} from 'three'
import barkUrl from '../assets/trees-bark-green.webp?url'
import canopyUrl from '../assets/trees-canopy.webp?url'
import vinesUrl from '../assets/trees-vines.webp?url'

// x, z, 半徑, 藤根數, 根部圓周分段, 縱向分段；中央刻意留空給天光。
const TREES = [
  [7.6, -2.7, 1.5, 12, 14, 60], [-8, -4, 1.75, 12, 14, 60],
  [-4.75, -7.65, 1.06, 8, 10, 40], [3.85, -6.2, 1.04, 8, 10, 40],
  [-4.4,-18,1.28,6,8,30], [4.6,-24,1.6,6,8,30],
  [-15.2, -8, 1.9, 9, 10, 42], [15, -9, 1.9, 9, 10, 42],
  [-5.2, -11, 1.15, 9, 10, 42], [5.6, -12.5, 1.25, 9, 10, 42],
  [-11.5, -15.5, 1.8, 6, 8, 30], [11, -17, 1.9, 6, 8, 30],
  [21.5, -15, 2, 6, 8, 30], [-21.5, -16, 2.1, 6, 8, 30],
  [-5.4, -21, 1.3, 6, 8, 30], [6.8, -23, 1.5, 6, 8, 30],
  [-17, -24, 2.3, 6, 8, 30], [17.5, -25, 2.4, 6, 8, 30],
  [-27, -25, 2.4, 6, 8, 30], [27.5, -26, 2.5, 6, 8, 30]
]
const TAU = Math.PI * 2
const SIZE = 256
const clamp = (n: number) => Math.max(0, Math.min(1, n))

/** 可無縫拼貼的樹皮：surface = 高度、苔斑、細纖維、色相；relief = 法線。 */
function paintBark() {
  const lattice = Float32Array.from({ length: 65536 }, (_, i) => Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1)
  const noise = (u: number, v: number, nx: number, ny: number, seed: number) => {
    const x = u * nx, y = v * ny, ix = Math.floor(x), iy = Math.floor(y)
    const fx = x - ix, fy = y - iy
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
    const x0 = (ix % nx + nx) % nx, y0 = (iy % ny + ny) % ny
    const at = (a: number, b: number) => lattice[(a + b * 157 + seed * 7919) & 65535]
    const x1 = (x0 + 1) % nx, y1 = (y0 + 1) % ny
    const top = at(x0, y0) + (at(x1, y0) - at(x0, y0)) * sx
    const low = at(x0, y1) + (at(x1, y1) - at(x0, y1)) * sx
    return top + (low - top) * sy
  }
  const surface = new Uint8Array(SIZE * SIZE * 4)
  const relief = new Uint8Array(SIZE * SIZE * 4)
  const height = new Float32Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x, v = y / SIZE
    // 橫向扭曲座標，讓纖維裂紋蜿蜒交會。
    const u = x / SIZE + (noise(x / SIZE, v, 4, 5, 1) - .5) * .1 + (noise(x / SIZE, v, 11, 13, 2) - .5) * .045
    const ridge = 1 - Math.abs(noise(u, v, 13, 3, 3) * 2 - 1)
    const crack = 1 - Math.abs(noise(u, v, 29, 7, 4) * 2 - 1)
    const fiber = noise(u, v, 90, 12, 5)
    const grain = noise(u, v, 170, 110, 6)
    const moss = noise(u, v, 5, 4, 7) * .5 + noise(u, v, 14, 11, 8) * .3 + noise(u, v, 47, 39, 9) * .2
    const tuft = clamp((moss - .46) * 6)
    const bark = ridge * .5 + crack * .3 + fiber * .2
    height[i] = bark * (1 - tuft * .45) + tuft * (.2 + noise(u, v, 64, 58, 10) * .22) + grain * .07
    surface.set([clamp(height[i]) * 255, moss * 255, (fiber * .6 + grain * .4) * 255, noise(u, v, 7, 3, 11) * 255], i * 4)
  }
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const row = y * SIZE
    const dx = (height[row + (x + 1) % SIZE] - height[row + (x + SIZE - 1) % SIZE]) * 5
    const dy = (height[(y + 1) % SIZE * SIZE + x] - height[(y + SIZE - 1) % SIZE * SIZE + x]) * 5
    const n = 127 / Math.hypot(dx, dy, 1)
    relief.set([128 - dx * n, 128 - dy * n, 128 + n, 255], (row + x) * 4)
  }
  return [surface, relief].map(data => {
    const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat)
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.magFilter = LinearFilter
    texture.minFilter = LinearMipmapLinearFilter
    texture.generateMipmaps = true
    texture.anisotropy = 4
    texture.needsUpdate = true
    return texture
  })
}

function growTree([x, z, girth, roots, around, rows]: number[], index: number) {
  const random = (n: number) => Math.abs(Math.sin((index + 1) * 91.7 + n * 37.3) * 15731.743) % 1
  const reach = (14 - z) * .57 + 3.6
  const hand = index % 2 ? 1 : -1
  const pitch = 1 + girth * .55 // 彎曲波長隨樹圍放大
  const ropes = Array.from({ length: roots + 1 }, (_, k) => {
    const core = k === 0
    const limb = k % 4 === 1 // 每四條有一條粗根大幅拱離樹身
    const r = (n: number) => random(k * 13 + n)
    const thick = girth * (core ? .5 : limb ? .36 + r(1) * .1 : .17 + r(1) * .17)
    const at = (y: number, out: Vector3) => {
      const sway = Math.sin(y * .2 / pitch + index * 2) * girth * .32
      if (core) return out.set(sway, y, -girth * .2)
      const angle = k / roots * TAU + hand * y * .2 / pitch
        + Math.sin(y * (.75 + r(13) * .3) / pitch + r(2) * TAU) * (.5 + r(3) * .5)
        + Math.sin(y * 1.9 / pitch + r(4) * TAU) * .13
      const orbit = girth * ((limb ? 1.05 : .8) + (limb ? .45 : .2) * Math.sin(y * (.85 + r(5) * .5) / pitch + r(6) * TAU)
        + .16 * Math.exp(-(y + reach) * .3))
      const depth = Math.sin(angle)
      // 正面壓扁，保留樹屋前景的空間；y 起伏使根鬚形成膝狀彎曲。
      return out.set(sway + Math.cos(angle) * orbit * 1.08, y + Math.sin(y * 1.3 / pitch + r(7) * TAU) * girth * .2,
        depth * orbit * (depth > 0 ? .68 : .85))
    }
    const radius = (y: number) => thick * (1 + .2 * Math.sin(y * 1.7 / pitch + r(8) * TAU) + .12 * Math.sin(y * 3.9 / pitch + r(9) * TAU))
    const moss = random(k * 5 + 70) * .22 + (core ? -.1 : 0)
    return { at, radius, core, moss, tone: r(10), phase: r(11) * TAU, spin: (r(12) - .5) * .9 }
  })

  const positions: number[] = [], uvs: number[] = [], indices: number[] = [], seams: number[][] = [], lines: number[] = []
  const spines: { x: number; z: number; radius: number }[][] = ropes.map(() => [])
  const center = new Vector3(), tangent = new Vector3(), side = new Vector3(), outward = new Vector3(), next = new Vector3()
  ropes.forEach((rope, k) => {
    const segments = rope.core ? Math.round(around * 1.8) : around
    const tile = rope.core ? 3 : Math.max(1, Math.round(rope.radius(0) * 3.4))
    const start = positions.length / 3
    for (let row = 0; row <= rows; row++) {
      const y = (row / rows * 2 - 1) * reach
      rope.at(y, center)
      spines[k].push({ x: center.x, z: center.z, radius: rope.radius(center.y) })
      rope.at(y + .06, tangent).sub(rope.at(y - .06, next)).normalize()
      outward.set(center.x, 0, center.z + girth * .3)
      if (rope.core) outward.set(0, 0, 1)
      side.crossVectors(tangent, outward).normalize()
      outward.crossVectors(side, tangent)
      const radius = rope.radius(y)
      for (let s = 0; s <= segments; s++) {
        const a = s / segments * TAU
        const twist = a + y * rope.spin + rope.phase
        const flute = 1 + .08 * Math.sin(twist * 3 + Math.sin(y * .9)) + .05 * Math.sin(twist * 5 - y * .7)
          + (rope.core ? .07 * Math.sin(twist * 9 + Math.sin(y * .6) * 2) : 0)
        const wide = Math.cos(a) * radius * flute * 1.1, deep = Math.sin(a) * radius * flute * .95
        positions.push(center.x + side.x * wide + outward.x * deep, center.y + side.y * wide + outward.y * deep,
          center.z + side.z * wide + outward.z * deep)
        uvs.push(s / segments * tile + y * rope.spin * .12 + rope.phase, y * .3 + rope.tone * 5)
        lines.push(k, row)
        if (row < rows && s < segments) {
          const p = start + row * (segments + 1) + s, q = p + segments + 1
          indices.push(p, q, p + 1, p + 1, q, q + 1)
        }
      }
      const first = start + row * (segments + 1)
      seams.push([first, first + segments])
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const normal = geometry.getAttribute('normal')
  for (const [a, b] of seams) {
    next.fromBufferAttribute(normal, a).add(side.fromBufferAttribute(normal, b)).normalize()
    normal.setXYZ(a, next.x, next.y, next.z)
    normal.setXYZ(b, next.x, next.y, next.z)
  }

  // 同列頂點共用鄰根的中心與半徑；逐頂點計算鄰根遮蔽，讓交纏處自然沉入陰影。color = 遮蔽、苔量、色調。
  const colors = new Float32Array(positions.length)
  for (let i = 0; i < normal.count; i++) {
    center.fromArray(positions, i * 3)
    outward.fromBufferAttribute(normal, i)
    const owner = lines[i * 2], row = lines[i * 2 + 1]
    let light = 1
    for (let k = 0; k < spines.length; k++) {
      if (k === owner) continue
      const { x, z, radius } = spines[k][row]
      const dx = x - center.x, dz = z - center.z
      const distance = Math.sqrt(dx * dx + dz * dz)
      if (distance >= radius + girth * .5) continue
      const gap = clamp(1 - (distance - radius) / (girth * .5))
      const facing = clamp((dx * outward.x + dz * outward.z) / (distance + .01) * .75 + .3)
      light *= 1 - gap * facing * .85
    }
    colors[i * 3] = Math.max(.07, light)
    colors[i * 3 + 1] = ropes[owner].moss
    colors[i * 3 + 2] = ropes[owner].tone
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  return geometry
}

export function addAncientTrees(scene: Scene, sky: ReturnType<typeof addForestSky>['uniforms']) {
  const [map, normalMap] = paintBark()
  const material = new MeshStandardMaterial({
    map, normalMap, vertexColors: true, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.55
  })
  material.normalScale.set(1.15, 1.15)
  material.onBeforeCompile = (shader: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }) => {
    Object.assign(shader.uniforms, sky)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vForest;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvForest = (modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vForest;\n' + skyShader)
      .replace('#include <map_fragment>', 'vec4 bark = texture2D(map, vMapUv);')
      .replace('#include <color_fragment>', '')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 up = inverseTransformDirection(normal, viewMatrix);
        float moss = smoothstep(.4, .63, bark.g + vColor.g + up.y*.24 + (vColor.r-.6)*.16);
        vec3 wood = mix(vec3(.026,.018,.014), mix(vec3(.25,.16,.085), vec3(.19,.19,.12), vColor.b), smoothstep(.2,.9,bark.r));
        vec3 green = mix(vec3(.018,.065,.016), mix(vec3(.075,.25,.04), vec3(.27,.39,.06), bark.a*.6+vColor.b*.4), smoothstep(.22,.74,bark.r*.55+bark.b*.5));
        float cave = pow(max(vColor.r, 0.0), 1.6)*mix(.35,1.2,smoothstep(.12,.8,bark.r));
        // 楓之谷魔法森林巨木是綠色樹幹：生圖綠苔樹皮為主，苔蘚再疊亮綠。
        diffuseColor.rgb = mix(bark.rgb*1.25, green*1.6, moss*.55)*cave;
        roughnessFactor = mix(0.86, 0.96, moss);`)
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          // 谷心天光由上方滲入，沿樹緣與苔蘚形成暖色透光（PBR 下收斂強度避免過曝觸發 Bloom）。
          vec3 gap = normalize(vec3(-vForest.x, 5., -3.));
          float shaft = exp(-abs(vForest.x)*.085)*smoothstep(-9., 9., vForest.y);
          float rim = pow(clamp(1.0 - abs(dot(normal, normalize(vViewPosition + vec3(0.0, 0.0, 1e-6)))), 0.0, 1.0), 2.4);
          float sunlit = clamp(dot(up,gap)*.65+.35, 0., 1.);
          outgoingLight += directionalLights[0].color*diffuseColor.rgb*sunlit*vColor.r*(.10+shaft*.45+rim*(.30+moss*.50));
        #endif
        outgoingLight *= mix(.5, 1.15, smoothstep(-7., 8., vForest.y));
        float peak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        if (peak > 0.98) outgoingLight *= (0.98 + 0.04 * (1.0 - exp(-(peak - 0.98)))) / peak;
        #include <opaque_fragment>`)
      // 遠景保留淡淡樹影，不讓濃霧完全抹平景深。
      .replace('#include <fog_fragment>', `
        #ifdef USE_FOG
          vec3 unfogged = gl_FragColor.rgb;
          #include <fog_fragment>
          gl_FragColor.rgb = mix(unfogged, gl_FragColor.rgb, mix(.87, 1., smoothstep(38., 44., vFogDepth)));
          // 段切換時樹已在濃霧外。先換成畫面上的雲空色，走近才顯出樹冠。
          float cover = smoothstep(fogFar*.7,fogFar,vFogDepth);
          if (cover > 0.) {
            vec4 sky = forestSky(vForest-cameraPosition);
            // 與天空球相同順序套用 toneMapping 與輸出色彩轉換：RT 下維持 linear，直出下轉為輸出色域以對齊 fogColor。
            #if defined( TONE_MAPPING )
              sky.rgb = toneMapping(sky.rgb);
            #endif
            sky = linearToOutputTexel(sky);
            vec3 shown = mix(fogColor,sky.rgb,sky.a);
            gl_FragColor.rgb = mix(gl_FragColor.rgb,shown,cover);
          }
        #endif`)
  }
  // 生圖樹皮取代程序色票（法線仍用程序 relief 保留凹凸）。
  const barkTex = new TextureLoader().load(barkUrl)
  barkTex.colorSpace = SRGBColorSpace
  barkTex.wrapS = barkTex.wrapT = RepeatWrapping
  material.map = barkTex
  const canopyTex = new TextureLoader().load(canopyUrl)
  canopyTex.colorSpace = SRGBColorSpace
  canopyTex.wrapS = canopyTex.wrapT = RepeatWrapping
  canopyTex.repeat.set(3, 2)
  const canopyMat = new MeshStandardMaterial({ map: canopyTex, roughness: .95 })
  const vinesTex = new TextureLoader().load(vinesUrl)
  vinesTex.colorSpace = SRGBColorSpace
  const vineMat = new MeshStandardMaterial({ map: vinesTex, transparent: true, alphaTest: .18, side: 2, roughness: .95 })
  const crown = new Group()
  const blobGeo = new IcosahedronGeometry(1, 2)
  const pos = blobGeo.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const v = new Vector3().fromBufferAttribute(pos, i)
    const n = 1 + Math.sin(v.x * 5.1 + v.y * 3.7) * .12 + Math.cos(v.z * 4.3 - v.y * 2.9) * .1
    pos.setXYZ(i, v.x * n, v.y * n * .62, v.z * n)
  }
  blobGeo.computeVertexNormals()
  const vineGeo = new PlaneGeometry(1.6, 3.2)
  const bridgeCrown = new Group()
  scene.add(bridgeCrown)
  const bridgeBlobs: Mesh[] = []
  TREES.forEach((tree, index) => {
    const canopy = index < 2 ? bridgeCrown : crown
    const [x, z, girth] = tree
    const reach = (14 - z) * .57 + 3.6
    const topY = 2 + reach * .82
    const blobs = 4
    for (let b = 0; b < blobs; b++) {
      const a = index * 1.7 + b * (Math.PI * 2 / blobs)
      const r = girth * (1.5 + (b % 2) * .55)
      const blob = new Mesh(blobGeo, canopyMat)
      blob.position.set(x + Math.cos(a) * girth * 1.15, topY + (b % 2) * girth * .5, z + Math.sin(a) * girth * .9)
      blob.scale.set(r, r * .72, r)
      blob.rotation.y = a
      blob.userData.baseScaleY = blob.scale.y
      blob.userData.basePosY = blob.position.y
      canopy.add(blob)
      if (index < 2) bridgeBlobs.push(blob)
    }
    // 垂藤：掛在林冠邊緣與樹幹上半部，底端離地與步道淨空。
    for (let vI = 0; vI < 3; vI++) {
      const a = index * 2.3 + vI * 2.1
      const vine = new Mesh(vineGeo, vineMat)
      vine.position.set(x + Math.cos(a) * girth * 1.7, topY - 1.7, z + Math.sin(a) * girth * 1.4)
      vine.rotation.y = -a + Math.PI / 2
      canopy.add(vine)
    }
  })
  scene.add(crown)
  const trees = TREES.map((tree, index) => {
    const mesh = new Mesh(growTree(tree, index), material)
    mesh.position.set(tree[0], 2, tree[1])
    scene.add(mesh)
    return mesh
  })
  let village = false
  const setVillageView = (active: boolean) => {
    if (active === village) return
    village = active
    crown.visible = !active
    // 村裡把樹幹壓矮。樹冠若跟著壓 Y，會變成一塊扁蓋；改把樹冠墊高成圓頂，底緣仍留在原來的位置。
    const height = active ? .41 : 1
    const plump = active ? 2.6 : 1
    bridgeCrown.scale.y = height
    bridgeCrown.position.y = 2 * (1 - height)
    for (const blob of bridgeBlobs) {
      const baseY = blob.userData.baseScaleY as number
      const basePosY = blob.userData.basePosY as number
      blob.scale.y = baseY * plump
      blob.position.y = basePosY + 0.62 * (blob.scale.y - baseY)
    }
    trees.forEach((tree, index) => {
      tree.visible = !active || index < 2
      if (index < 2) tree.scale.y = height
    })
  }
  return { trees, setVillageView, dispose() {
    scene.remove(bridgeCrown)
    for (const tree of trees) { scene.remove(tree); tree.geometry.dispose() }
    scene.remove(crown)
    blobGeo.dispose(); vineGeo.dispose()
    for (const item of [material, map, normalMap, barkTex, canopyTex, vinesTex, canopyMat, vineMat]) item.dispose()
  } }
}
