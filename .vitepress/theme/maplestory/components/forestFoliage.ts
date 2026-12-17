import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  InstancedMesh, MeshLambertMaterial, Object3D, type Scene, Vector3
} from 'three'

export function addFoliage(scene: Scene): () => void {
  let seed = 4815
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296

  // A raised midrib catches light separately on each half of the blade.
  const blade = new BufferGeometry()
  blade.setAttribute('position', new Float32BufferAttribute([
    0,0,0, -.5,.39,0, 0,.43,.105, .5,.39,0, .06,1,-.14
  ], 3))
  blade.setAttribute('color', new Float32BufferAttribute([
    .36,.49,.42, .72,.82,.67, 1,1,1, .62,.74,.58, 1.35,1.22,.82
  ], 3))
  blade.setIndex([0,2,1, 0,3,2, 1,2,4, 2,3,4])
  blade.computeVertexNormals()
  const leafMat = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true, flatShading: true })
  const stemMat = new MeshLambertMaterial()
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
  }
}
