import { createIceCrown } from './iceCrown'
import {
  BufferGeometry, Color, DirectionalLight, DoubleSide, Float32BufferAttribute,
  Group, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial,
  Object3D, PerspectiveCamera, Points, Scene, ShaderMaterial,
  Shape, ShapeGeometry, TorusGeometry, WebGLRenderer
} from 'three'

export function createPortal(surface: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const renderer = new WebGLRenderer({ canvas: surface, context, alpha: true })
  const scene = new Scene()
  const camera = new PerspectiveCamera(40, 1, .1, 24)
  camera.position.z = 8.4
  const gate = new Group()
  const sun = new DirectionalLight(0xffedff, 3)
  sun.position.set(-4, 6, 4)
  const rim = new DirectionalLight(0x91eaff, 4)
  rim.position.set(2, 3, -4)
  scene.add(gate, new HemisphereLight(0xfffaff, 0x8968e8, 1.6), sun, rim)

  // Keep the character still. Only the crystal setting turns in perspective.
  const crown = createIceCrown()
  const piece = new Object3D()
  const color = new Color()
  const wire = new MeshBasicMaterial({ transparent: true, opacity: .85 })
  const hoop = new TorusGeometry(2.17, .012, 6, 144)
  const inner = new Mesh(hoop, wire)
  const outer = new Mesh(hoop, wire)
  outer.scale.setScalar(1.12)
  outer.rotation.x = .35
  gate.add(crown.object, inner, outer)

  // The wings pivot around their shared root, following the butterflies in the artwork.
  const outline = new Shape()
  outline.moveTo(0, 0)
  outline.bezierCurveTo(.04, .12, .23, .19, .19, .09)
  outline.quadraticCurveTo(.18, .01, .09, -.01)
  outline.bezierCurveTo(.2, -.08, .09, -.18, 0, 0)
  const wing = new ShapeGeometry(outline)
  const silk = new MeshBasicMaterial({ side: DoubleSide })
  const wings = new InstancedMesh(wing, silk, 10)
  scene.add(wings)

  // Project a spiral of lights in a single draw call. Each entrance attracts a flare.
  const motes = new BufferGeometry()
  const seeds = []
  for (let i = 0; i < 1500; i++) seeds.push(i*2.4, (i%113)/113, (i%31)/31)
  motes.setAttribute('position', new Float32BufferAttribute(seeds, 3))
  const glow = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      time: { value: 0 }, scale: { value: 1 }, focus: { value: 0 },
      hue: { value: new Color() }, edge: { value: new Color() }
    },
    vertexShader: `
      uniform float time, scale, focus;
      uniform vec3 hue, edge;
      varying vec3 tint;
      void main() {
        float a = position.x + time*(.08 + position.z*.12);
        float wave = sin(a*3. + time + position.z*2.);
        float r = 2.14 + wave*.12 + .72*pow(position.y,3.);
        float flare = pow(max(cos(a-focus),0.),18.);
        vec3 p = vec3(r*cos(a),r*sin(a),.5*wave + position.z-.5);
        tint = mix(hue,edge,position.z)*(.92+flare+.24*wave);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        gl_PointSize = scale*(2.+position.z*4.+flare*7.);
      }`,
    fragmentShader: `
      varying vec3 tint;
      void main() {
        float d = length(gl_PointCoord-.5)*2.;
        gl_FragColor = vec4(tint, pow(max(0.,1.-d),2.));
      }`
  })
  const lights = new Points(motes, glow)
  lights.frustumCulled = false
  gate.add(lights)

  return {
    resize(pixels: number) {
      renderer.setSize(pixels, pixels, false)
      glow.uniforms.scale.value = pixels / 500
    },
    palette(a: string, b: string, dark: boolean) {
      rim.color.set(a)
      wire.color.set(a).lerp(color.setHex(0xffeaff), .52)
      silk.color.set(b).lerp(color, dark ? .85 : .38)
      glow.uniforms.hue.value.set(a).lerp(color, .35)
      glow.uniforms.edge.value.set(b).lerp(color, .42)
    },
    draw(time: number, x: number, y: number, active: number) {
      gate.rotation.y += (x*.33 - gate.rotation.y)*.075
      gate.rotation.x += (y*.3 - gate.rotation.x)*.075
      crown.draw(time)
      outer.rotation.y = Math.sin(time*.62)*.42
      for (let i = 0; i < 5; i++) {
        const angle = time*(.19+i*.024) + i*2.4
        const radius = 2.1 + Math.sin(time*1.3+i)*.36
        piece.position.set(radius*Math.cos(angle), radius*Math.sin(angle), .72 + .44*Math.sin(2*angle))
        const flap = .7 + .62*Math.sin(time*10+i)
        for (let side = 0; side < 2; side++) {
          piece.rotation.set(.3, side ? Math.PI-flap : flap, angle, 'ZXY')
          piece.scale.setScalar(.58 + .09*i)
          piece.updateMatrix()
          wings.setMatrixAt(i*2+side, piece.matrix)
        }
      }
      wings.instanceMatrix.needsUpdate = true
      glow.uniforms.time.value = time
      glow.uniforms.focus.value = [2.18,.96,Math.PI,0,4.1,5.32][active]
      renderer.render(scene, camera)
    },
    dispose() {
      crown.dispose()
      for (const resource of [hoop, wire, wings, wing, silk, motes, glow, renderer]) resource.dispose()
    }
  }
}
