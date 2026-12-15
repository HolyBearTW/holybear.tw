import {
  AdditiveBlending, Color, Group, InstancedMesh, LatheGeometry,
  MeshPhysicalMaterial, Object3D, ShaderMaterial, Vector2
} from 'three'

// [dAngle, radius, length, width, tilt, z, tintIndex]
const SPEC: ReadonlyArray<readonly [number, number, number, number, number, number, number]> = [
  [0, 2.38, .50, 1.04, .04, .05, 0], [-.085, 2.35, .36, .82, -.34, -.03, 1],
  [.092, 2.34, .34, .78, .38, .01, 1], [-.17, 2.28, .28, .64, -.78, .04, 2],
  [.175, 2.27, .26, .60, .82, -.04, 2], [-.035, 2.26, .26, .44, -.22, .08, 3],
  [.27, 2.23, .22, .42, 1.28, .02, 3], [-.29, 2.22, .20, .38, -1.36, -.02, 1]
]
const TINTS = [0xe8fbff, 0xaaeaff, 0xb6c4ff, 0xcab8ff]

export function createIceCrown(): { object: Group; draw(time: number): void; dispose(): void } {
  const object = new Group()
  const geom = new LatheGeometry(
    [new Vector2(0, -.5), new Vector2(.072, -.22), new Vector2(.092, .19), new Vector2(0, .5)], 6
  )
  const bodyMat = new MeshPhysicalMaterial({
    flatShading: true, roughness: .16, metalness: .14, clearcoat: 1, clearcoatRoughness: .08,
    ior: 1.31, transparent: true, opacity: .82, emissive: 0x3a4f8c, emissiveIntensity: .28
  })
  const glintMat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec3 vPos,vTint;varying float vPhase;
      void main(){
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(position*1.012,1.);
        vPos=mv.xyz; vTint=instanceColor;
        vPhase=instanceMatrix[3].x*1.9+instanceMatrix[3].y*1.4;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `uniform float uTime;varying vec3 vPos,vTint;varying float vPhase;
      void main(){
        vec3 cr=cross(dFdx(vPos),dFdy(vPos));
        vec3 n=length(cr)>1e-6?normalize(cr):vec3(0.,0.,1.);
        float rim=pow(1.-abs(dot(n,normalize(-vPos))),2.2);
        float glint=.55+.45*sin(uTime*1.6+vPhase);
        vec3 col=mix(vec3(.64,.95,1.),vec3(.72,.66,1.),.45+.4*sin(vPhase));
        gl_FragColor=vec4(mix(vTint,col,.55)*rim*glint,rim*.62);
      }`
  })

  const count = 6 * SPEC.length
  const body = new InstancedMesh(geom, bodyMat, count)
  const glint = new InstancedMesh(geom, glintMat, count)
  glint.renderOrder = 1
  const dummy = new Object3D()
  const color = new Color()

  for (let c = 0, i = 0; c < 6; c++) {
    const base = c * Math.PI / 3 + Math.PI / 2, minor = c % 2 === 1
    for (let s = 0; s < SPEC.length; s++, i++) {
      const [da, r0, len0, w0, tilt, z, ti] = SPEC[s]
      const a = base + da, r = minor && s < 3 ? r0 - .04 : r0
      const len = minor && s < 5 ? len0 * .85 : len0
      const w = minor && s === 0 ? w0 * .9 : w0
      dummy.position.set(r * Math.cos(a), r * Math.sin(a), z)
      dummy.rotation.set((s % 3 - 1) * .09, c * .7 + s * .95, a - Math.PI / 2 + tilt, 'ZXY')
      dummy.scale.set(w, len, w * .88)
      dummy.updateMatrix()
      body.setMatrixAt(i, dummy.matrix); glint.setMatrixAt(i, dummy.matrix)
      color.setHex(TINTS[ti])
      body.setColorAt(i, color); glint.setColorAt(i, color)
    }
  }
  object.add(body, glint)

  return {
    object,
    draw(time: number) {
      object.rotation.z = time * .055
      object.position.z = Math.sin(time * .7) * .035
      bodyMat.emissiveIntensity = .26 + .07 * Math.sin(time * 1.1)
      glintMat.uniforms.uTime.value = time
    },
    dispose() { for (const res of [body, glint, geom, bodyMat, glintMat]) res.dispose() }
  }
}
