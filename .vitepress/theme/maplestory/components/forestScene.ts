import woodUrl from '../assets/forest-wood.webp?url'
import { addBridges, canopyPoint, lowerPoint } from './forestBridges'
import { addAncientTrees } from './forestTrees'
import {
  BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight,
  DodecahedronGeometry, Float32BufferAttribute, Fog, HemisphereLight, InstancedMesh,
  MathUtils, Matrix4, Mesh, PlaneGeometry, MeshBasicMaterial, MeshLambertMaterial, Object3D, PerspectiveCamera, PointLight,
  Points, Scene, ShaderMaterial, SphereGeometry, TextureLoader, WebGLRenderer
} from 'three'
import { addFoliage } from './forestFoliage'
import { addVillage, villageClimbs } from './forestVillage'
import { addMonsters } from './forestMonsters'
import { addBossPortal } from './forestBoss'
import { addForestSky } from './forestSky'
import { addDeck, buildTrail, deckHeight } from './forestTrail'


type Walk = {
  x: number; z: number; vx: number; vz: number; bob: number
  path: number | 'bridge' | null; height: number; across: number; pan: number
}
const upper = canopyPoint(.8)[1] - .3, lower = lowerPoint(.76)[1] - .3
type Shape = 'plank' | 'box' | 'log' | 'cone' | 'rock' | 'ball' | 'glow' | 'lightBox'
export type Put = (shape: Shape, color: number, x: number, y: number, z: number,
  w: number, h: number, d: number, rz?: number, ry?: number, rx?: number) => void

export function buildForest(canvas: HTMLCanvasElement, context: WebGL2RenderingContext, onTextureLoad: () => void) {
  const renderer = new WebGLRenderer({ canvas, context })
  const scene = new Scene()
  const camera = new PerspectiveCamera(52, 1, .1, 70)
  const mist = new Color()
  const entrance = new Color(), twilight = new Color(), sunlight = new Color()
  const moonlight = new Color(0x9d9aff), abyss = new Color(0x0b0716), bossGlow = new Color()
  let night = false
  scene.background = mist
  scene.fog = new Fog(mist, 13, 43)
  const daylight = new HemisphereLight(0xfff7df, 0x728ace)
  const sun = new DirectionalLight(0xffdfa3)
  sun.position.set(5, 12, 5)
  // The canopy and village are static, so cache the sun shadow after the first frame.
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  sun.castShadow = true
  const resolution = innerWidth < 768 ? 1024 : 2048
  sun.shadow.mapSize.set(resolution, resolution)
  Object.assign(sun.shadow.camera, { left:-13, right:13, top:11, bottom:-11, near:.5, far:34 })
  sun.shadow.normalBias = .025
  sun.shadow.bias = -.00035
  const lamp = new PointLight(0xff9934, 9, 6)
  lamp.position.set(6, .7, 2)
  scene.add(daylight, sun, lamp)

  const geometries = {
    plank: new BoxGeometry(), box: new BoxGeometry(), lightBox: new BoxGeometry(), log: new CylinderGeometry(.46,.5,1,12),
    rock: new DodecahedronGeometry(.5), cone: new ConeGeometry(.5,1,8),
    ball: new SphereGeometry(.5,12,8), glow: new SphereGeometry(.5,10,8)
  }
  const matte = new MeshLambertMaterial({ flatShading: true })
  const lit = new MeshBasicMaterial()
  // https://polyhaven.com/a/moss_wood (CC0), 512px diffuse for weathered timbers.
  const planks = new MeshLambertMaterial({ color: 0xffefbf })
  // 載入後才套用，否則木板會先以黑色出現。
  const grain = new TextureLoader().load(woodUrl, () => { planks.map = grain; planks.needsUpdate = true; onTextureLoad() })
  const pieces = new Map<Shape, { matrix: Matrix4; tint: Color }[]>()
  const part = new Object3D()
  const put: Put = (shape, color, x,y,z, w,h,d, rz=0, ry=0, rx=0) => {
    part.position.set(x,y,z)
    part.scale.set(w,h,d)
    part.rotation.set(rx,ry,rz)
    part.updateMatrix()
    if (!pieces.has(shape)) pieces.set(shape, [])
    pieces.get(shape)!.push({ matrix: part.matrix.clone(), tint: new Color(color) })
  }

  addVillage(put)

  const sky = addForestSky(scene)
  const ancient = addAncientTrees(scene,sky.uniforms)
  // A high log path running across the near trees, with hanging vines below.
  for (let i = -34; i <= 34; i++) {
    const x = i*.225
    const y = 5.74 + .58*Math.sin(x*.45) + .06*Math.cos(i*6.5)
    put('log',0x75462c,x,y,-1.15,.23,1.25,.23,0,0,Math.PI/2)
    put('plank',0xcdca91,x,y+.116,-1.15,.22,.04,1.26)
    if (i%9===0) put('log',0x764a33,x,y-.13,-1.15,.16,1.9,.16,0,0,Math.PI/2)
  }
  const disposeFoliage = addFoliage(scene)
  addBridges((shape, color, ...args) => put(shape === 'box' ? 'plank' : shape,
    shape === 'box' ? 0xeac98e : color, ...args))
  // More distant dwellings frame the upper walkway and recede into the mist.
  for (const [x,y,z,r,roof] of [
    [-4.95,3.35,-10.75,.86,0x963e35], [5.5,2.95,-12.2,.88,0x217372],
    [-7.5,5.2,-3.2,.64,0x2962a1], [3.5,6.4,-10,.95,0xb5672e],
    [-4.5,-2.3,-9,.78,0x1b626f], [5,-1.3,-10,1,0x862c3a]
  ]) {
    put('log',0x714530,x,y-.13,z,3.15*r,.26,3.15*r)
    put('log',0xe2c58f,x,y+.85*r,z,1.9*r,1.7*r,1.9*r)
    put('log',0x563429,x,y+1.61*r,z,2.55*r,.18*r,2.55*r)
    for (let k=0;k<6;k++) {
      const w = 2.78*r*Math.pow(1-k/6,1.5)
      put('log',roof,x,y+(1.76+.195*k)*r,z,w,.27*r,w)
    }
    put('ball',0xe6b246,x,y+2.96*r,z,.22*r,.34*r,.22*r)
    for (const a of [-1,0,1]) {
      put('box',0x563429,x+.91*r*Math.sin(a),y+.82*r,z+.91*r*Math.cos(a),.56*r,.92*r,.19*r,0,a)
      put('lightBox',0xffcf78,x+1.02*r*Math.sin(a),y+.82*r,z+1.02*r*Math.cos(a),.39*r,.72*r,.02*r,0,a)
    }
    for (const side of [-1,1]) put('log',0x523927,x+side*.48*r,y-.64*r,z-.4*r,.17*r,1.75*r,.17*r,-side*.83)
  }
  addDeck(put,-.3,-30,deckHeight)
  const meshes: InstancedMesh[] = []
  const assemble = (parent: Object3D) => {
    for (const [shape, items] of pieces) {
      const mesh = new InstancedMesh(geometries[shape], shape==='glow'||shape==='lightBox' ? lit : shape==='plank' ? planks : matte, items.length)
      items.forEach(({matrix,tint},i) => { mesh.setMatrixAt(i,matrix); mesh.setColorAt(i,tint) })
      parent.add(mesh)
      meshes.push(mesh)
    }
    pieces.clear()
  }
  assemble(scene)
  scene.traverse(object => {
    if (object instanceof Mesh && object.material !== lit && !object.material.transparent) {
      object.receiveShadow = true
      object.castShadow = true
    }
  })

  // Shafts and low drifting wisps occupy separate depth planes between the trunks.
  const veil = new PlaneGeometry(1, 1)
  const haze = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, night: { value: 0 } },
    vertexShader: `
      varying vec3 p;
      varying vec2 edge;
      void main() {
        edge = uv;
        vec4 world = modelMatrix * vec4(position,1.);
        p = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float time, night;
      varying vec3 p;
      varying vec2 edge;
      float hash(vec2 v) {
        vec3 q = fract(v.xyx*vec3(.1031,.1030,.0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y)*q.z);
      }
      float noise(vec2 v) {
        vec2 i = floor(v), f = fract(v);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
          mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
      }
      void main() {
        vec2 uv = p.xy*vec2(.33,.72) + vec2(time*.048,p.z);
        float cloud = noise(uv)*.62 + noise(uv*2.2)*.26 + noise(uv*5.)*.12;
        float fog = smoothstep(.39,.74,cloud)*exp(-abs(p.y+1.+max(p.z,-20.)*.2)*.57);
        float x = p.x-.48*p.y+p.z*.6;
        float ray = noise(vec2(x*.8,p.z))*.65 + noise(vec2(x*3.,0.))*.35;
        float sun = smoothstep(.43,.79,ray)*smoothstep(-5.,8.,p.y);
        float alpha = (.83*fog+.29*sun)*(p.z > 0. ? .36 : 1.);
        vec2 fade = 1. - smoothstep(vec2(.36),vec2(.49),abs(edge-.5));
        alpha *= fade.x*fade.y;
        alpha *= smoothstep(.4,4.,distance(cameraPosition,p));
        alpha *= 1.-smoothstep(32.,43.,cameraPosition.z-p.z);
        gl_FragColor = vec4(mix(vec3(1.,1.,.83),vec3(.35,.8,1.),night),alpha*(1.-.46*night));
      }`
  })
  // 這些深度避開樹幹正面，霧不會在可見樹皮上留下交切線；移動樹木或樹屋時需重新確認。
  const layers = [-19.2,-4.9,3.6].map(z => {
    const layer = new Mesh(veil,haze)
    layer.position.set(0,2,z)
    scene.add(layer)
    return layer
  })
  addDeck(put,0,-24,() => .3)
  const section = new Object3D()
  assemble(section)
  const trail = buildTrail(scene,section,ancient.trees,() => new Mesh(veil,haze))
  const monsters = addMonsters(scene,trail.sections,onTextureLoad)
  const portal = addBossPortal(scene,onTextureLoad)

  const dust = new BufferGeometry()
  const seeds = Array.from({length: 720}, (_,i) => [Math.sin(i*78)*10, Math.sin(i*11)*5+2, Math.cos(i*15)*5]).flat()
  dust.setAttribute('position', new Float32BufferAttribute(seeds,3))
  const spark = new ShaderMaterial({
    transparent:true, depthWrite:false, uniforms:{ time:{value:0}, scale:{value:1}, dusk:{value:0}, dread:{value:0} },
    vertexShader:`
      uniform float time, scale, dusk, dread;
      varying float light;
      void main() {
        vec3 p = position;
        float z = mod(cameraPosition.z-p.z*2.,20.);
        p.z = cameraPosition.z-z-2.;
        if (gl_VertexID >= 240) {
          p.x *= .58;
          p.y = 2.+(p.y-2.)*.55;
        }
        p.y += .45*sin(time*.7+p.x);
        p.x += .32*sin(time*.45+p.z);
        light = .55+.45*sin(time*1.6+position.y*5.);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize = scale*(90.+160.*light)/max(4.,gl_Position.w);
        light *= smoothstep(0.,3.,z)*(1.-smoothstep(16.,20.,z));
        float onset = (float(gl_VertexID)-240.)/480.*.85;
        if (gl_VertexID >= 240) light *= smoothstep(onset,onset+.15,dusk);
        light *= 1.-.92*dread;
      }`,
    fragmentShader:`
      uniform float dusk;
      varying float light;
      void main() {
        float r = length(gl_PointCoord-.5);
        gl_FragColor = vec4(mix(vec3(1.,.92,.48),vec3(.65,1.,.48),dusk), light*(.32*exp(-8.*r)+1.-smoothstep(.02,.1,r)));
      }`
  })
  const motes = new Points(dust,spark)
  motes.frustumCulled = false
  scene.add(motes)
  return {
    villageClimbs,
    moveOnLadder(walk: Walk, horizontal: number, forward: number, distance: number): 'upper' | 'lower' | '' {
      if (typeof walk.path === 'number') {
        const ladder = villageClimbs[walk.path]
        walk.height = MathUtils.clamp(walk.height+forward*distance*.45/ladder.length,0,1)
        walk.pan = MathUtils.clamp(walk.pan+horizontal*distance*.35,-1.45,1.45)
        return ''
      }
      // 橫橋與下層棧道都從右側梯口進出。離開梯口時，先沿橋回到梯邊才能上下。
      if (forward && walk.across < 0) {
        walk.across = Math.min(0,walk.across+distance*.7)
      } else if (forward) {
        walk.height = MathUtils.clamp(walk.height+forward*distance*.45,lower,upper)
      } else if (walk.height === upper || walk.height === lower) {
        walk.across = MathUtils.clamp(walk.across+horizontal*distance*.7,-6,0)
      }
      return walk.height === upper ? 'upper' : walk.height === lower ? 'lower' : ''
    },
    resize(w:number,h:number) {
      camera.aspect = w/h
      camera.updateProjectionMatrix()
      // Overscan the frustum at each depth, including the two side viewpoints.
      for (const layer of layers) {
        const height = (15 - layer.position.z) * 1.55 + 6
        layer.scale.set(height * camera.aspect + 24, height, 1)
      }
      for (const layer of trail.veils) layer.scale.set(76*camera.aspect+24,76,1)
      const scale = Math.min(devicePixelRatio, 1600/w, 1080/h)
      renderer.setSize(Math.round(w*scale),Math.round(h*scale),false)
      spark.uniforms.scale.value = h*scale/900
    },
    palette(dark:boolean) {
      night = dark
      entrance.setHex(dark ? 0x244367 : 0x68adad)
      twilight.setHex(dark ? 0x171837 : 0x31365f)
      sunlight.setHex(dark ? 0x91c1ff : 0xffe1aa)
      monsters.light(dark)
    },
    draw(t:number,x:number,y:number,view:number,exploring:boolean,walk:Walk) {
      const narrow = Math.max(0, Math.min(1,(1.5-camera.aspect)*1.8))
      const center = view*6.85 + (exploring ? 0 : narrow)*(1-Math.abs(view))*6.6
      const ground = 14.75-Math.abs(view)*3.4
      const z = ground-walk.z
      const onPath = exploring ? 1-MathUtils.smoothstep(z,0,9) : 0
      const eye = 2.2+(deckHeight(z)-.3)*onPath
      // 漫遊時滑鼠只旋轉視線，不再把相機推過繩欄。
      camera.position.set(center+walk.x+(exploring ? 0 : x*1.45), eye+y*(exploring ? .16 : .68)+Math.sin(t*.35)*.08+walk.bob,z)
      // Turn with the mouse while walking, and lean into sideways steps.
      const turn = MathUtils.clamp(walk.z/6,0,1)
      camera.lookAt(center+walk.x+x*(.36+turn*6)+walk.vx*.55, 2.45-y*(.48+turn*2.1), -walk.z)
      camera.rotateZ(-walk.vx*.011)
      if (walk.path === 'bridge') {
        const top = walk.height >= 0
        const point = top ? canopyPoint : lowerPoint
        const [cx,cy,cz] = point((top ? .8 : .76)+walk.across/10.4)
        const landing = top ? MathUtils.smoothstep(walk.height,upper-.85,upper)
          : 1-MathUtils.smoothstep(walk.height,lower,lower+.8)
        const floor = walk.across === 0 ? .3+walk.height : cy
        camera.position.set(MathUtils.lerp(3.36,cx,landing),floor+1.15,MathUtils.lerp(-10.92,cz+(top ? 0 : .12),landing))
        const lookout = MathUtils.smoothstep(-walk.across,3.6,6)
        camera.rotation.set(.38-.62*landing-y*.55,(1.7-1.95*lookout)*landing-x*.9,0,'YXZ')
      } else if (typeof walk.path === 'number') {
        const [cx,cy,cz,yaw,pitch] = villageClimbs[walk.path].pose(walk.height)
        camera.position.set(cx,cy,cz)
        camera.rotation.set(pitch-y*.55,-yaw-walk.pan-x*.9,0,'YXZ')
      }
      // 以世界座標控制光線，沿原路折返時也會逐漸走出暮色。
      const dusk = MathUtils.smoothstep(-camera.position.z, 4, 62)
      // BOSS 附近天光熄滅、濃霧收攏，只剩牠的光隨心跳照在棧道上。
      const boss = portal.dread(camera.position.z)
      const dread = exploring ? boss.level : 0
      const beat = Math.max(0,Math.sin(t*3.1))**8+.6*Math.max(0,Math.sin(t*3.1-.85))**8
      bossGlow.setHex(boss.color)
      mist.copy(entrance).lerp(twilight, dusk).lerp(abyss, dread*.93).lerp(bossGlow, dread*(.035+.03*beat))
      const fog = scene.fog as Fog
      fog.color.copy(mist)
      fog.near = 13-8*dread
      fog.far = 43-15*dread
      daylight.intensity = (night ? .68-.24*dusk : 1.18-.58*dusk)*(1-.72*dread)
      sun.intensity = (night ? .75-.3*dusk : 2.65-1.9*dusk)*(1-.9*dread)
      sun.color.copy(sunlight).lerp(moonlight,dusk)
      haze.uniforms.night.value = night ? 1 : Math.max(dusk,dread)
      sky.draw(t,night ? 0 : (1-dusk)*(1-dread))
      dust.setDrawRange(0,240+Math.min(480,Math.ceil(480*dusk/.85)))
      spark.uniforms.dusk.value = dusk
      spark.uniforms.dread.value = dread
      monsters.light(night,dread)
      // 燈火像被風壓住般忽明忽暗。
      lit.color.setScalar(1-dread*(.42+.3*Math.sin(t*11)*Math.sin(t*4.7)))
      const fov = 52+Math.hypot(walk.vx,walk.vz)*1.5-dread*(4+1.1*beat)
      if (Math.abs(camera.fov-fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix() }
      haze.uniforms.time.value=t
      spark.uniforms.time.value=t
      trail.follow(camera.position.z)
      monsters.move(t)
      const encounter = portal.move(t,camera.position.z)
      if (dread > 0) {
        lamp.position.set(0,2.2,boss.z+1.6)
        lamp.color.copy(bossGlow)
        lamp.distance = 15
        lamp.intensity = dread*(34+42*beat)
      } else {
        lamp.position.set(6,.7,2)
        lamp.color.setHex(0xff9934)
        lamp.distance = 6
        lamp.intensity = 9+Math.sin(t*2)*.65
      }
      renderer.render(scene,camera)
      return encounter
    },
    dispose() {
      ancient.dispose()
      trail.dispose()
      monsters.dispose()
      portal.dispose()
      sky.dispose()
      disposeFoliage()
      sun.shadow.dispose()
      for (const mesh of meshes) { mesh.geometry.dispose(); mesh.dispose() }
      for (const item of [matte,lit,grain,planks,spark,dust,haze,veil,renderer]) item.dispose()
    }
  }
}
