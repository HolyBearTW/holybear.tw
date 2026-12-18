import {
  BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  InstancedMesh, MeshStandardMaterial, Object3D, RepeatWrapping, SRGBColorSpace, type Scene, Vector3
} from 'three'

// 程序生成的葉脈／莖紋貼圖（中性淺色，乘上 instanceColor 與 vertexColors 不壓暗原色）。
function generatedLeafTexture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createLinearGradient(0, size, 0, 0)
  grad.addColorStop(0, '#cfd8bd'); grad.addColorStop(.55, '#eef2dc'); grad.addColorStop(1, '#f7f3cf')
  ctx.fillStyle = grad; ctx.fillRect(0, 0, size, size)
  let seed = 9137
  const rnd = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296
  for (let i = 0; i < 2600; i++) { // 葉肉細斑
    ctx.fillStyle = rnd() > .5 ? 'rgba(90,120,60,.10)' : 'rgba(255,255,240,.12)'
    ctx.fillRect(rnd() * size, rnd() * size, 2 + rnd() * 3, 1 + rnd() * 2)
  }
  ctx.strokeStyle = 'rgba(70,95,45,.55)'; ctx.lineWidth = 5 // 中肋
  ctx.beginPath(); ctx.moveTo(size / 2, size); ctx.quadraticCurveTo(size / 2 + 4, size / 2, size / 2, 6); ctx.stroke()
  ctx.lineWidth = 2
  for (let i = 0; i < 13; i++) { // 側脈
    const y = size - 14 - i * 18, spread = 34 + i * 7
    for (const s of [-1, 1]) {
      ctx.strokeStyle = `rgba(80,110,55,${.42 - i * .018})`
      ctx.beginPath(); ctx.moveTo(size / 2, y)
      ctx.quadraticCurveTo(size / 2 + s * spread * .6, y - 16, size / 2 + s * spread, y - 34); ctx.stroke()
    }
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4
  return tex
}
function generatedStemTexture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#d8dcbd'; ctx.fillRect(0, 0, size, size)
  let seed = 4711
  const rnd = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296
  for (let x = 0; x < size; x += 3) { // 直向纖維條紋
    ctx.fillStyle = rnd() > .5 ? 'rgba(80,100,50,.28)' : 'rgba(250,250,230,.22)'
    ctx.fillRect(x, 0, 1 + rnd() * 2, size)
  }
  for (let i = 0; i < 26; i++) { ctx.fillStyle = 'rgba(70,85,45,.35)'; ctx.fillRect(rnd() * size, rnd() * size, 5, 2) }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace; tex.wrapS = tex.wrapT = RepeatWrapping; tex.repeat.set(2, 3); tex.anisotropy = 4
  return tex
}

export function addFoliage(scene: Scene): () => void {
  let seed = 4815
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296

  // A raised midrib catches light separately on each half of the blade.
  const blade = new BufferGeometry()
  blade.setAttribute('position', new Float32BufferAttribute([
    0,0,0, -.5,.39,0, 0,.43,.105, .5,.39,0, .06,1,-.14
  ], 3))
  blade.setAttribute('color', new Float32BufferAttribute([
    .36,.49,.42, .72,.82,.67, 1,1,1, .62,.74,.58, 1.18,1.12,.78
  ], 3))
  blade.setAttribute('uv', new Float32BufferAttribute([.5,0, 0,.4, .5,.44, 1,.4, .56,1], 2))
  blade.setIndex([0,2,1, 0,3,2, 1,2,4, 2,3,4])
  blade.computeVertexNormals()
  const leafTex = generatedLeafTexture()
  const stemTex = generatedStemTexture()
  const leafMat = new MeshStandardMaterial({
    map: leafTex ?? undefined,
    bumpMap: leafTex ?? undefined,
    bumpScale: .08,
    side: DoubleSide,
    vertexColors: true,
    flatShading: true,
    roughness: 0.76,
    metalness: 0.0,
    envMapIntensity: 0.55,
  })
  leafMat.customProgramCacheKey = () => 'forest-foliage-sss-v1'
  leafMat.onBeforeCompile = (shader: { fragmentShader: string }) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  reflectedLight.directDiffuse += pow(clamp(dot(-geometryViewDir, directionalLights[0].direction), 0.0, 1.0), 3.0) * 0.28 * directionalLights[0].color * diffuseColor.rgb;
#endif`,
    )
  }
  const stemMat = new MeshStandardMaterial({
    map: stemTex ?? undefined,
    bumpMap: stemTex ?? undefined,
    bumpScale: .05,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.45,
  })
  const leaves = new InstancedMesh(blade, leafMat, 9000)
  const stems = new InstancedMesh(new CylinderGeometry(.82,1,1,3,1,true), stemMat, 2700)
  leaves.count = stems.count = 0
  const part = new Object3D()
  const tint = new Color()
  const up = new Vector3(0,1,0)
  const direction = new Vector3()
  function leaf(p: Vector3, angle: number, size: number, width: number, color: number) {
    part.position.copy(p)
    part.rotation.set(random() * 1.6 - .8, random() * 1.9 - .95, angle, 'ZXY')
    part.scale.set(size * width, size, size)
    part.updateMatrix()
    leaves.setMatrixAt(leaves.count, part.matrix)
    leaves.setColorAt(leaves.count++, tint.setHex(color).multiplyScalar(.74 + random() * .5))
  }
  function stem(a: Vector3, b: Vector3, radius: number, color: number) {
    direction.subVectors(b,a)
    part.position.lerpVectors(a,b,.5)
    part.scale.set(radius,direction.length() + radius,radius)
    part.quaternion.setFromUnitVectors(up,direction.normalize())
    part.updateMatrix()
    stems.setMatrixAt(stems.count, part.matrix)
    stems.setColorAt(stems.count++, tint.setHex(color))
  }

  function vine(root: Vector3, length: number, phase: number) {
    let p = root
    const steps = Math.ceil(length / .115)
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const q = root.clone().add(new Vector3(
        .095 * (Math.sin(phase + t*8) - Math.sin(phase)) + .14*t*Math.cos(phase),
        -length*t, .085*Math.sin(t*11)
      ))
      stem(p,q,.019-.011*t,0x46562a)
      const sign = i%2 ? 1 : -1
      leaf(q, sign*(1.75+random()*.8), (.24+random()*.14)*(1-.6*t), .67,
        t > .78 ? 0xadc94c : i%3 ? 0x568932 : 0x286034)
      p = q
    }
  }

  for (const side of [-1,1]) {
    for (let i = 0; i < 18; i++) {
      const x = side*(3.45+i*.43)
      for (const high of [true,false]) {
        const y = high ? 5.58+.58*Math.sin(x*.45) : -3.35+.68*Math.sin(i*.45)
        const z = high ? -.48 : 3.6
        const root = new Vector3(x,y,z)
        // Overlapping sprays, with broad shaded leaves behind the finer outer growth.
        for (let j = 0; j < (high ? 3 : 5); j++) {
          const angle = j*2.4 + random()*.55
          const dx = Math.cos(angle)*(.45+random()*.53)
          const dy = high ? -Math.abs(Math.sin(angle))*.34-.06 : Math.sin(angle)*(.38+random()*.39)
          const dz = high ? random()*.68 : random()*1.2-.55
          const end = new Vector3(x+dx,y+dy,z+dz)
          stem(root,end,.044,0x31452a)
          const lit = dy + dz*.45 + random()*.35
          for (let k = 0; k < 10; k++) {
            const t = .12+k*.095
            const p = new Vector3().lerpVectors(root,end,t)
            const color = k < 4 ? 0x104433 : lit < -.24 ? 0x196044 :
              lit < .31 ? 0x388039 : k < 8 ? 0x689834 : 0xaac747
            leaf(p,angle-Math.PI/2+(k%2 ? 1 : -1)*(.35+random()),
              (high ? .45 : 1)*(.72-.39*t)*(.73+random()*.56), .48+random()*.26, color)
          }
        }
        if (high) {
          const length = Math.abs(x) < 5 || Math.abs(x) > 8.6 ? 1.3+random()*1.55 : .75+random()*.58
          vine(new Vector3(x,y-.25,z+.24),length,i*side)
        }
      }
    }

    // Arching fern fronds with paired, progressively shorter pinnae.
    for (let i = 0; i < 10; i++) {
      const base = new Vector3(side*(5.1+i*.58),-3.25+Math.sin(i*2)*.24,3.98+random()*.42)
      for (let j = 0; j < 6; j++) {
        const reach = (j-2.5)*.39
        const height = .72+random()*.55
        const depth = random()*.85-.38
        let p = base
        for (let k = 1; k <= 8; k++) {
          const t = k/8
          const q = base.clone().add(new Vector3(reach*t,height*t*(1.72-t),depth*t))
          stem(p,q,.014,0x799337)
          const angle = Math.atan2(-reach,height*(1.72-2*t))
          for (const sign of [-1,1]) {
            leaf(q,angle+sign*(1.2-.46*t),(.36-.26*t)*height,.29,
              k > 6 ? 0xb7d655 : j%2 ? 0x77aa35 : 0x43893d)
          }
          p = q
        }
      }
    }

    for (const x of [side*3.12,side*4.68]) {
      const y = Math.cosh(x*.25)-2.78
      let p = new Vector3(x,y-.08,1.02)
      for (let i = 1; i <= 20; i++) {
        const q = new Vector3(x+.088*Math.sin(i*.62),y-.08+i*.038,.93+.09*Math.cos(i*.62))
        stem(p,q,.016,0x546525)
        leaf(q,(i%2 ? 1 : -1)*(1+random()),.12+random()*.11,.61,i%3 ? 0x558932 : 0x98bb41)
        p = q
      }
      for (let i = 0; i < 4; i++) {
        const bx = x-side*i*.19
        vine(new Vector3(bx,Math.cosh(bx*.25)-2.73,1.02),.33+random()*.8,i)
      }
    }
  }
  scene.add(stems,leaves)
  return () => {
    scene.remove(stems,leaves)
    for (const mesh of [stems,leaves]) {
      mesh.geometry.dispose()
      mesh.dispose()
    }
    stemMat.dispose()
    leafMat.dispose()
    leafTex?.dispose()
    stemTex?.dispose()
  }
}
