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
import {
  addTrailHouse, addVillage, leftBalcony, leftHouseWalk, LEFT_LADDER_MAX, LEFT_LADDER_MIN, LEFT_LADDER_STOP,
  upperBalcony, villageClimbs
} from './forestVillage'
import { addMonsters } from './forestMonsters'
import { addBossPortal } from './forestBoss'
import { addForestSky } from './forestSky'
import { addDeck, buildTrail, deckHeight } from './forestTrail'
import { addHomeCabin } from './forestCabin'


type Walk = {
  x: number; z: number; vx: number; vz: number; sway: number; bob: number
  path: number | 'bridge' | null; height: number; across: number; pan: number; returning: boolean
}
const upper = canopyPoint(.8)[1] - .3, lower = lowerPoint(.76)[1] - .3
const LEFT_TOP_T = 5.4 / 26, LEFT_LOW_T = .33
const LEFT_TOP_YAW = 2.4, LEFT_LOW_YAW = 1.62
type Route = { pose: (u: number) => readonly number[] }
function unitXZ(a: readonly number[], b: readonly number[]): [number, number] {
  const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz) || 1
  return [dx / len, dz / len]
}
const canopyDir = unitXZ(canopyPoint(LEFT_TOP_T), canopyPoint(.8))
const lowerDir = unitXZ(lowerPoint(LEFT_LOW_T), lowerPoint(.76))
function routeTangent(r: Route, u: number): [number, number] {
  return unitXZ(r.pose(Math.max(0, u - .01)), r.pose(Math.min(1, u + .01)))
}
function routeDot(horizontal: number, forward: number, camYaw: number, tx: number, tz: number) {
  const mag = Math.hypot(horizontal, forward)
  if (!mag) return 0
  const f = forward / mag, r = horizontal / mag
  const sin = Math.sin(camYaw), cos = Math.cos(camYaw)
  return (-f * sin + r * cos) * tx + (-f * cos - r * sin) * tz
}
function routeStep(horizontal: number, forward: number, camYaw: number, tx: number, tz: number) {
  const dot = routeDot(horizontal, forward, camYaw, tx, tz)
  if (Math.abs(dot) < .2) return 0
  return Math.sign(dot) * Math.min(1, Math.abs(dot) * 1.25)
}
type Shape = 'plank' | 'box' | 'log' | 'cone' | 'rock' | 'ball' | 'glow' | 'lightBox'
export type Weather = 'auto' | 'clear' | 'rain' | 'snow' | 'blizzard'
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
  const cabinLamp = new PointLight(0xffb562, 0, 8, 1.4)
  cabinLamp.position.set(0, .78, 5.15)
  scene.add(daylight, sun, lamp, cabinLamp)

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
    // 左端離樹幹較遠，以兩根細橫木插入樹身承重。
    if (i===-34 || i===-30) put('log',0x764a33,x,y-.13,-2,.16,2.2,.16,0,0,Math.PI/2)
  }
  const disposeFoliage = addFoliage(scene)
  addBridges((shape, color, ...args) => put(shape === 'box' ? 'plank' : shape,
    shape === 'box' ? 0xeac98e : color, ...args))
  // More distant dwellings frame the upper walkway and recede into the mist.
  // 最後一欄是斜撐朝向樹幹的前後方向。
  for (const [x,y,z,r,roof,toward] of [
    [-4.95,3.02,-10.75,.86,0x963e35,-1], [5.5,2.95,-12.2,.88,0x217372,-1],
    [-7.5,5.2,-3.2,.64,0x2962a1,-1], [3.55,6.4,-7.4,.95,0xb5672e,1],
    [-4.4,-2.3,-8.5,.78,0x1b626f,1], [6.65,-1.36,-12,.9,0x862c3a,-1]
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
    for (const side of [-1,1]) put('log',0x523927,x+side*.48*r,y-.64*r,z+toward*.4*r,.17*r,1.75*r,.17*r,-side*.83)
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

  // 從陽台回望的林谷。整組轉向村落，沿用林道巨木和樹屋，不遮住網頁背景的取景位置。
  // 區域 z<0 轉正後在世界 +z，朝前看不見，另組以便整組跳過。
  const valley = new Object3D()
  const back = new Object3D()
  valley.rotation.y = back.rotation.y = Math.PI
  scene.add(valley, back)
  for (const [x,z,index,turn] of [
    [-16,-5,8,.7], [14,-6,9,2], [-11,-13,7,.3], [8,-12,6,3.8],
    [-2,-18,10,1.4], [18,-17,11,1], [-22,-18,12,.9],
    [-15,-24,16,2], [4,-25,17,3], [13,-27,14,.4], [-8,-29,18,1.8],
    [-26,-9,19,1], [25,-8,18,2], [26,-23,17,1],
    [-21,1,10,1.8], [-29,5,18,2], [-34,-3,15,1],
    [19,2,12,.8], [27,6,10,2.4], [33,-2,13,1]
  ]) {
    const tree = ancient.trees[index].clone()
    tree.position.set(x,2,z)
    tree.rotation.y = turn
    tree.scale.y = 1.6
    tree.castShadow = tree.receiveShadow = false
    if (z < 0) back.add(tree)
    else valley.add(tree)
  }
  addTrailHouse(put,-11,-13,-.6,.86,true)
  addTrailHouse(put,8,-12,1.35,.83,false)
  addTrailHouse(put,-2,-18,3.4,.76,false)
  // 近景蕨叢下的岩壁，往谷底收成一片起伏的林冠。
  for (const side of [-1,1]) {
    for (let i=0; i<9; i++) {
      const x = side*(3.8+i*.9), y = -3.15+.18*Math.sin(i*.9)
      put('rock',0x394438,x,y-3.6,-4.15,2.65,8.2,3.1,i*.04,i)
      put('rock',i%2 ? 0x537837 : 0x385933,x,y,-4,2.35,1.6,2.45,0,i)
    }
  }
  const greens = [0x164739,0x235943,0x397344,0x346451]
  // 後方林冠沿區域 -z 鋪開，轉正後才是身後那一側。
  for (let i=0; i<180; i++) {
    const x = (i%18-8.5)*3.6+Math.sin(i*23), z = -2-Math.floor(i/18)*3.3+Math.cos(i*11)
    const y = -10+Math.sin(x*.45)*1.3+Math.cos(z*.67)+Math.sin(i*13)-z*.23
    put('rock',greens[i%4],x,y-3,z,7,10,7,i*.05,i*.8)
    for (let k=0; k<6; k++) {
      const a=i+k*2.4
      put('rock',greens[(i+k)%4],x+1.8*Math.sin(a),y+Math.cos(a*3),z+1.8*Math.cos(a),3.6,2.9,3.4,a,i)
    }
    if (i%3 === 0) put('glow',i%2 ? 0xe1ff90 : 0x8bffed,x,y+3.2+Math.sin(i)*2,z,.065,.065,.065)
  }
  assemble(back)
  addTrailHouse(put,-21,1,1.2,.85,true)
  // 谷底邊界延伸至霧外，側看時也有連續的林冠。
  put('box',0x123d39,0,-14,0,128,6,112)
  // 側邊林冠再往前鋪兩列，主路左後看才不會在霧前被切成直崖。
  for (let row=0; row<10; row++) {
    for (let col=-8; col<=8; col++) {
      const x = col*5+Math.sin(row*5+col), z = row*5+Math.cos(col*7)
      const y = -10+Math.min(12,Math.max(0,Math.abs(x)-12)*.55)+Math.sin(x+z)*1.4
      put('rock',greens[(row+col+8)%4],x,y-3,z,11,10,11,row,col)
      put('rock',greens[(row-col+9)%4],x+2,y,z+1,6,4,6,col,row)
    }
  }
  assemble(valley)

  // 聖小熊專屬起點小屋與門廊短橋，直接使用世界座標掛載於 scene（不放進旋轉 180° 的 back）。
  const homeCabin = new Object3D()
  homeCabin.visible = false
  scene.add(homeCabin)
  addHomeCabin(put)
  assemble(homeCabin)

  // Shafts and low drifting wisps occupy separate depth planes between the trunks.
  const veil = new PlaneGeometry(1, 1)
  const haze = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, night: { value: 0 }, snow: { value: 0 }, far: { value: 43 } },
    vertexShader: `
      varying vec3 p;
      varying vec2 edge;
      varying float depth;
      void main() {
        edge = uv;
        vec4 world = modelMatrix * vec4(position,1.);
        p = world.xyz;
        vec4 view = viewMatrix * world;
        depth = -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float time, night, snow, far;
      varying vec3 p;
      varying vec2 edge;
      varying float depth;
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
        float sun = smoothstep(.43,.79,ray)*smoothstep(-5.,8.,p.y)*(1.-.8*snow);
        float alpha = (.83*fog+.29*sun)*(p.z > 0. ? .36 : 1.);
        if (p.z > 5.) alpha += (.06+.2*cloud)*(1.-smoothstep(-7.,2.,p.y));
        vec2 fade = 1. - smoothstep(vec2(.36),vec2(.49),abs(edge-.5));
        alpha *= fade.x*fade.y;
        alpha *= smoothstep(.4,4.,distance(cameraPosition,p));
        // 與場景濃霧同樣依鏡頭深度淡出，霧片不會浮在濃霧外被樹幹切出剪影。
        alpha *= 1.-smoothstep(far*.75,far,depth);
        // 白天的雪霧是灰白色，光束也隨雲層變淡；夜色與 BOSS 區仍用原本的藍綠。
        vec3 day = mix(vec3(1.,1.,.83),vec3(.87,.91,.93),snow);
        gl_FragColor = vec4(mix(day,vec3(.35,.8,1.),night),alpha*(1.-.46*max(night,snow)));
      }`
  })
  for (const z of [11,22]) {
    const wisps = new Mesh(veil,haze)
    wisps.position.set(0,0,-z)
    wisps.scale.set(64,40,1)
    back.add(wisps)
  }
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

  // 雨雪共用同一批世界座標，只有移出鏡頭附近的粒子才繞回另一端。
  const drops = new BufferGeometry()
  const origins = new Float32Array(4800*3)
  for (let i=0; i<origins.length; i++) origins[i] = Math.random()*14
  drops.setAttribute('position', new Float32BufferAttribute(origins,3))
  const precipitation = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, scale: spark.uniforms.scale, rain: { value: 0 }, snow: { value: 0 }, storm: { value: 0 }, wind: { value: 0 }, gust: { value: 0 }, box: { value: 14 }, count: { value: 0 }, shelter: { value: 0 } },
    vertexShader: `
      uniform float time, scale, rain, snow, storm, wind, gust, box, count, shelter;
      varying float alpha, blur;
      varying vec3 streak;
      void main() {
        float seed = position.z;
        float fall = .85+.3*fract(seed);
        vec3 velocity = rain>0. ? vec3(2.4,-11.*fall,0.) : vec3(.6,-1.35*fall,0.);
        vec3 p = position+time*velocity;
        if (rain<=0.) {
          p.x += .6*sin(time+seed);
          p.z += .26*sin(time*1.6+seed*.2);
          vec3 gale = (.75+.5*fract(seed*4.37))*vec3(1.,-.16,.16);
          p += wind*gale;
          velocity += gust*gale;
        }
        // 雪集中在鏡頭前才夠密。盒子前移只會換掉邊緣已淡出的粒子，轉頭時看得見的都留在原地。
        float reach = box*.5;
        vec3 ahead = rain>0. ? vec3(0.) : -.62*reach*vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
        vec3 offset = mod(p-cameraPosition-ahead+reach,box)-reach;
        float rim = length(offset)/reach;
        offset += ahead;
        float d = length(offset);
        // 粒子數隨天氣增減，讓排在最後的一批淡入淡出，不會憑空出現。
        alpha = (rain*.68+snow*.94)*smoothstep(.5,1.6,d)*(1.-smoothstep(5./7.,1.,rim))*clamp((count-float(gl_VertexID))/300.,0.,1.);
        vec3 wp = cameraPosition+offset;
        if (shelter > .5 && abs(wp.x) < 2.38 && wp.z > 2.95 && wp.z < 7.28 && wp.y < 2.1) alpha = 0.;
        vec4 view = viewMatrix*vec4(wp,1.);
        gl_Position = projectionMatrix*view;
        // 雨絲與風雪沿速度在畫面上的投影拉長，迎著視線時縮成圓點。gl_PointCoord 的 y 朝下，所以反號。
        vec3 motion = (viewMatrix*vec4(normalize(velocity),0.)).xyz;
        vec2 path = motion.xy-view.xy*motion.z/view.z;
        float stretch = max(length(path),.001);
        streak = vec3(path.x/stretch,-path.y/stretch,rain>0. ? clamp(12.*stretch,1.,12.) : 1.+.4*gust*min(stretch,1.15));
        float size = rain>0. ? 110.*streak.z/12. : mix(29.,19.,storm)*(.15+.85*streak.z);
        // 少數貼近鏡頭的雪絮失焦放大，壓低透明度才不會擋住小怪。
        blur = (rain>0. ? 0. : storm)*step(.92,fract(position.x*3.17+position.y*1.73))*(1.-smoothstep(1.2,3.6,d));
        alpha *= 1.-.6*blur;
        gl_PointSize = clamp(scale*size*(1.+1.45*blur)/max(d,1.8),2.,96.*scale);
      }`,
    fragmentShader: `
      uniform float rain;
      varying float alpha, blur;
      varying vec3 streak;
      void main() {
        vec2 p = gl_PointCoord-.5;
        p = vec2(dot(p,vec2(streak.y,-streak.x))*streak.z,dot(p,streak.xy));
        float edge = 1.-smoothstep(.12*(1.-blur),.5,length(p));
        gl_FragColor = vec4(rain>0. ? vec3(.68,.86,1.) : vec3(.96,.99,1.),alpha*edge);
      }`
  })
  const weatherField = new Points(drops,precipitation)
  weatherField.frustumCulled = false
  weatherField.renderOrder = 2
  scene.add(weatherField)
  const rainMist = new Color(0x698297), snowMist = new Color(0xc4dfef), nightMist = new Color(0x2e3c60), weatherMist = new Color()
  let windOffset = 0, lastTime = 0, rain = 0, snow = 0, storm = 0, clouds = 0
  return {
    villageClimbs,
    moveOnLadder(walk: Walk, horizontal: number, forward: number, distance: number, vertical: number, lookX = 0): 'upper' | 'lower' | 'balcony' | 'exit' | '' {
      // 張望後再前進時逐步轉回正面，不在一幀內甩頭。
      const settled = Math.sign(walk.pan)*Math.max(0,Math.abs(walk.pan)-distance*.6)
      if (typeof walk.path === 'number') {
        const ladder = villageClimbs[walk.path]
        let footDir = 0
        // 1. 左橋頭步行至石榴紅樹屋陽台；經過左繩梯旁按前進不開爬，僅按爬上才對齊梯口攀爬。
        if (walk.path === 0 && walk.height < 0) {
          const nearLeft = walk.across >= LEFT_LADDER_MIN && walk.across <= LEFT_LADDER_MAX
          if (vertical > 0 && nearLeft) {
            walk.pan = settled
            const diff = LEFT_LADDER_STOP - walk.across
            const step = distance * .68 / leftHouseWalk.length
            if (Math.abs(diff) > step) {
              walk.across += Math.sign(diff) * step
              return ''
            }
            walk.across = 0
            walk.height = Math.min(1, distance * .45 / ladder.length)
            return ''
          }
          const [tx, tz] = routeTangent(leftHouseWalk, walk.across)
          const camYaw = -leftHouseWalk.pose(walk.across)[3] - walk.pan - lookX
          let along = routeStep(horizontal, forward, camYaw, tx, tz)
          if (walk.across < .08 && Math.cos(lookX) > .98 && forward > 0 && !horizontal
            && routeDot(horizontal, forward, camYaw, tx, tz) > .05) {
            along = Math.max(along, .55)
          }
          if (!walk.across && along < 0) return 'exit'
          walk.across = MathUtils.clamp(walk.across + along * distance * .68 / leftHouseWalk.length, 0, 1)
          walk.pan = settled
          return ''
        }
        // 2. 左樹屋上層陽台 <-> 高空圓木梯腳（依相機朝向投影；左陽台端不自動開爬）。
        if ((walk.path === 0 && walk.height === 1) || (walk.path === 4 && !walk.height)) {
          const u = walk.path === 4 ? 1 : walk.across
          const [tx, tz] = routeTangent(leftBalcony, u)
          const dir = routeStep(horizontal, forward, -leftBalcony.pose(u)[3] - walk.pan - lookX, tx, tz)
          if (walk.path === 4) footDir = dir
          if (!vertical) {
            if (walk.path === 4 && dir < -.25) {
              walk.path = 0
              walk.height = 1
              walk.across = 1
            }
            if (walk.path === 0 && (walk.across > 0 || dir > 0)) {
              walk.pan = settled
              walk.across = MathUtils.clamp(walk.across + dir * distance * .55 / leftBalcony.length, 0, 1)
              if (walk.across === 1) {
                walk.path = 4
                walk.height = 0
                walk.across = 0
                return 'balcony'
              }
              if (!walk.across && dir < 0) return 'balcony'
              return ''
            }
          }
        }
        // 3. 高空圓木道全長自由漫步（支援拖曳「看哪走哪」投影），回到梯口按爬下先平滑對齊再下梯。
        if (walk.path === 4 && walk.height === 1) {
          if (vertical < 0 && Math.abs(walk.across) <= .6) {
            walk.pan = settled
            const step = distance * .75
            if (Math.abs(walk.across) > step) {
              walk.across -= Math.sign(walk.across) * step
              return ''
            }
            walk.across = 0
            walk.height = Math.max(0, 1 + vertical * distance * .45 / ladder.length)
            return ''
          }
          const stepX = routeStep(horizontal, forward, -walk.pan - lookX, 1, 0)
          walk.across = MathUtils.clamp(walk.across + stepX * distance * .75, -5.175, 7.8)
          walk.pan = settled
          return ''
        }
        // 4. 右上紅屋陽台（空中木梯頂 <-> 長繩梯頂），兩端按方向鍵不自動下梯。
        if (walk.height === 1 && !vertical && (walk.path === 2 || walk.path === 3)) {
          const u = walk.path === 3 ? 1 : walk.across
          const [tx, tz] = routeTangent(upperBalcony, u)
          const dir = routeStep(horizontal, forward, -upperBalcony.pose(u)[3] - walk.pan - lookX, tx, tz)
          if (walk.path === 3 && dir < 0) {
            walk.path = 2
            walk.across = 1
          }
          if (walk.path === 2 && (walk.across > 0 || dir > 0)) {
            walk.pan = settled
            walk.across = MathUtils.clamp(walk.across + dir * distance * .55 / upperBalcony.length, 0, 1)
            if (walk.across === 1) {
              walk.path = 3
              walk.across = 0
              return 'balcony'
            }
            if (!walk.across && dir < 0) return 'balcony'
            return ''
          }
        }
        // 5. 右樹屋引道（主吊橋 <-> skyFoot），走到梯腳自動停住不開爬；梯腳按爬下直下右短梯。
        if (walk.path === 2 && (walk.height < 0 || !walk.height)) {
          const approach = ladder.approach!
          const u = 1 + walk.height
          const [tx, tz] = routeTangent(approach, u)
          const camYaw = -approach.pose(u)[3] - walk.pan - lookX
          let along = routeStep(horizontal, forward, camYaw, tx, tz)
          if (walk.height < -.92 && Math.cos(lookX) > .98 && forward > 0 && !horizontal
            && routeDot(horizontal, forward, camYaw, tx, tz) > .05) {
            along = Math.max(along, .55)
          }
          footDir = along
          if (walk.height < 0 || (!vertical && along < -.25)) {
            if (walk.height === -1 && along < 0) return 'exit'
            const next = MathUtils.clamp(walk.height + along * distance * .68 / approach.length, -1, 0)
            const arrived = walk.height < 0 && next === 0
            walk.height = next
            walk.pan = settled
            return arrived ? 'balcony' : ''
          }
        }
        if (walk.path === 2 && !walk.height && vertical < 0) {
          walk.path = 1
          walk.height = Math.max(0, 1 + vertical * distance * .45 / villageClimbs[1].length)
          walk.pan = settled
          return ''
        }
        // 6. 一般梯身攀爬：中段支援方向鍵上下折返；正對梯底煞停後也允許前進上梯，其餘端點僅吃 vertical。
        const inMid = walk.height > 0 && walk.height < 1
        const canClimbForward = !walk.height && (
          ((walk.path === 1 || walk.path === 3) && Math.cos(lookX + walk.pan) > .5)
          || ((walk.path === 2 || walk.path === 4) && footDir > .5)
        )
        const along = vertical || (inMid ? forward : canClimbForward && forward > 0 ? forward : 0)
        if (!along) {
          walk.pan = walk.height > 0 ? MathUtils.clamp(walk.pan + horizontal * distance * .35, -1.45, 1.45) : settled
          return ''
        }
        const next = MathUtils.clamp(walk.height + along * distance * .45 / ladder.length, 0, 1)
        walk.height = next
        walk.pan = settled
        if (!next && along < 0) {
          if (walk.path === 0) {
            walk.height = -1
            walk.across = LEFT_LADDER_STOP
          }
          return 'balcony'
        }
        if (next === 1 && along > 0) {
          if (walk.path === 1) {
            walk.path = 2
            walk.height = 0
            walk.pan = 0
          }
          return 'balcony'
        }
        return ''
      }
      // 雙層林間步道：右梯 (across=0) 連主路，左梯 (across=-5) 連通上下層成環；端點僅按爬上／爬下才離橋或上梯。
      const landing = walk.height === upper || walk.height === lower
      if (landing) {
        const top = walk.height === upper
        const level = top ? 'upper' : 'lower'
        const nearRight = walk.across >= -.8
        const nearLeft = walk.across <= -4.2
        if ((nearRight || nearLeft) && ((top && vertical < 0) || (!top && vertical > 0))) {
          const targetAcross = nearRight ? 0 : -5
          const diff = targetAcross - walk.across
          const step = distance * .85
          if (Math.abs(diff) > step) {
            walk.across += Math.sign(diff) * step
            return level
          }
          walk.across = targetAcross
        } else {
          const [tx, tz] = top ? canopyDir : lowerDir
          const lookout = MathUtils.smoothstep(-walk.across, 2.5, 5)
          const camYaw = (1.7 + ((top ? LEFT_TOP_YAW : LEFT_LOW_YAW) - 1.7) * lookout) - walk.sway * .04 - lookX
          const along = routeStep(horizontal, forward, camYaw, tx, tz)
          walk.across = MathUtils.clamp(walk.across + along * distance * .75, -5, 0)
          return level
        }
      }
      const camYaw = -walk.sway * .04 - lookX
      if (!walk.across && !walk.height) {
        if (routeDot(horizontal, forward, camYaw, -1, 0) > .55) return 'exit'
        if (!vertical && !forward) return ''
      }
      const inMid = !landing && (walk.height !== 0 || walk.across !== 0)
      const atMouth = !walk.across && !walk.height && routeDot(0, 1, camYaw, 0, -1) > .71
      const climb = vertical || (inMid || atMouth ? forward : 0)
      const next = walk.height + climb * distance * .45
      if (!walk.across && walk.height && next * walk.height <= 0) return 'exit'
      walk.height = MathUtils.clamp(next, lower, upper)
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
    draw(t:number,x:number,y:number,exploring:boolean,walk:Walk,weather:Weather,paused:boolean) {
      valley.visible = exploring && walk.z > -99
      homeCabin.visible = exploring && walk.z > -99
      layers[2].visible = !exploring
      if (!exploring) {
        const center = MathUtils.clamp((1.5-camera.aspect)*1.8,0,1)*6.6
        camera.position.set(center+x*1.45,2.2+y*.68+Math.sin(t*.35)*.08,14.75)
        camera.lookAt(center+x*.36,2.45-y*.48,0)
      } else if (walk.path === null) {
        // 以腳下棧道為基準，保留近處木板與兩側護繩。
        camera.position.set(walk.x,deckHeight(walk.z)+1.4+walk.bob,walk.z)
        const slope = MathUtils.smoothstep(walk.z,-10,-7)
        camera.rotation.set(-.28+slope*.14,-walk.sway*.04,-walk.sway*.011,'YXZ')
      } else if (walk.path === 'bridge') {
        const top = walk.height >= 0
        const endYaw = top ? LEFT_TOP_YAW : LEFT_LOW_YAW
        const point = top ? canopyPoint : lowerPoint
        const [cx,cy,cz] = point(top ? .8+(walk.across/5)*(.8-LEFT_TOP_T) : .76+(walk.across/5)*(.76-LEFT_LOW_T))
        if (walk.across === -5) {
          // 左端繩梯直連上下層；上下各留滑入區間避免擦柱與橫檔，轉向拆為上下兩段以免跨過 height = 0 跳動。
          const topLand = MathUtils.smoothstep(walk.height,upper-.45,upper)
          const botLand = 1-MathUtils.smoothstep(walk.height,lower,lower+.6)
          const frac = MathUtils.clamp((walk.height-lower)/(upper-lower),0,1)
          const [tx,ty,tz] = canopyPoint(LEFT_TOP_T), [bx,by,bz] = lowerPoint(LEFT_LOW_T)
          const floor = MathUtils.lerp(by,ty,frac)
          const px = MathUtils.lerp(MathUtils.lerp(-1.8105,bx,botLand),tx,topLand)
          const pz = MathUtils.lerp(MathUtils.lerp(-10.0879,bz+.34,botLand),tz,topLand)
          const topTurn = MathUtils.smoothstep(walk.height,upper-2.4,upper)
          const botTurn = 1-MathUtils.smoothstep(walk.height,lower,lower+2.4)
          const pitch = MathUtils.lerp(MathUtils.lerp(.28,-.22,botTurn),-.35,topTurn)
          const yaw = MathUtils.lerp(MathUtils.lerp(.1655,LEFT_LOW_YAW,botTurn),LEFT_TOP_YAW,topTurn)
          camera.position.set(px,floor+1.15,pz)
          camera.rotation.set(pitch,yaw-walk.sway*.04,-walk.sway*.011,'YXZ')
        } else {
          // 上梯高過梯口立柱頂端再滑入橋面，避免轉身擦柱。
          const landing = top ? MathUtils.smoothstep(walk.height,upper-.45,upper)
            : 1-MathUtils.smoothstep(walk.height,lower,lower+.8)
          const floor = walk.across === 0 ? .3+walk.height : cy
          // 由平台鏡頭逐步靠上梯子。轉身比移位早開始，移位太早會穿過橋板。
          const mount = MathUtils.smoothstep(Math.abs(walk.height),0,.7)
          const turn = top ? MathUtils.smoothstep(walk.height,upper-1.8,upper)
            : 1-MathUtils.smoothstep(walk.height,lower,lower+1.8)
          camera.position.set(MathUtils.lerp(MathUtils.lerp(3.32,3.36,mount),cx,landing),floor+MathUtils.lerp(1.4,1.15,mount),
            MathUtils.lerp(MathUtils.lerp(-10.15,-10.96,mount),cz+(top ? 0 : .34),landing))
          const lookout = MathUtils.smoothstep(-walk.across,2.5,5)
          const endPitch = top ? -.24-.11*lookout : -.24+.02*lookout
          camera.rotation.set(MathUtils.lerp(-.28,MathUtils.lerp(.38,endPitch,turn),mount),(1.7+(endYaw-1.7)*lookout)*turn-walk.sway*.04,-walk.sway*.011,'YXZ')
        }
      } else if (walk.path === 4 && walk.height === 1) {
        // 高空圓木道漫步：沿波浪平滑曲線移動，拖曳環視可 360 度俯瞰森林與專屬小屋。
        const wx = -2.025 + walk.across
        camera.position.set(wx, 5.74 + .58 * Math.sin(wx * .45) + 1.26, -1.15)
        camera.rotation.set(-.2, -walk.pan, 0, 'YXZ')
      } else if (walk.path === 0 && walk.height < 0) {
        const [cx,cy,cz,yaw,pitch] = leftHouseWalk.pose(walk.across)
        camera.position.set(cx,cy,cz)
        camera.rotation.set(pitch,-yaw-walk.pan,0,'YXZ')
      } else {
        const ladder = villageClimbs[walk.path]
        const [cx,cy,cz,yaw,pitch] = walk.across > 0
          ? (walk.path === 0 ? leftBalcony : upperBalcony).pose(walk.across)
          : walk.height < 0 && ladder.approach ? ladder.approach.pose(1+walk.height) : ladder.pose(walk.height)
        camera.position.set(cx,cy,cz)
        camera.rotation.set(pitch-.14*MathUtils.smoothstep(-walk.height,0,.1),-yaw-walk.pan,0,'YXZ')
      }
      // 以世界座標控制光線，沿原路折返時也會逐漸走出暮色。
      const dusk = MathUtils.smoothstep(-camera.position.z, 4, 62)
      // BOSS 附近天光熄滅、濃霧收攏，只剩牠的光隨心跳照在棧道上。
      const boss = portal.dread(camera.position.z)
      const dread = exploring ? boss.level : 0
      // 網頁背景與漫遊共用六分鐘的天氣循環，先變天再降水；非漫遊自動模式壓低風雪強度以免干擾閱讀。
      const cycle = t%360
      const auto = weather === 'auto'
      const calm = auto && !exploring
      const rainTarget = auto ? MathUtils.smoothstep(cycle,65,76)*(1-MathUtils.smoothstep(cycle,102,114)) : Number(weather === 'rain')
      const snowTarget = auto ? MathUtils.smoothstep(cycle,210,224)*(1-MathUtils.smoothstep(cycle,286,304)) : Number(weather === 'snow' || weather === 'blizzard')
      const stormTarget = auto ? MathUtils.smoothstep(cycle,248,254)*(1-MathUtils.smoothstep(cycle,269,275))*(calm ? .35 : 1) : Number(weather === 'blizzard')
      const cloudsTarget = auto ? MathUtils.smoothstep(cycle,55,68)*(1-MathUtils.smoothstep(cycle,112,128)) : Number(weather === 'rain')
      // 線性漸變才會真正歸零。雨雪共用粒子，要等一方停了另一方才開始，所以各用一半時間。
      // 暫停時時間不前進，直接套用選定的天氣。
      const change = paused ? Infinity : (t-lastTime)/1.5
      const approach = (value:number,target:number,limit:number) => value+MathUtils.clamp(target-value,-limit,limit)
      rain = approach(rain,!paused && snow > 0 ? 0 : rainTarget,change*2)
      snow = approach(snow,!paused && rain > 0 ? 0 : snowTarget,change*2)
      storm = approach(storm,stormTarget,change)
      clouds = approach(clouds,cloudsTarget,change)
      // 白天下雪要有滿天雲；越入夜色越回到原本的淡雲，夜景不變。
      const gloom = night ? 1 : dusk
      const cover = MathUtils.lerp(.8,.42,gloom)
      const overcast = Math.max(clouds,cover*snow+(1-cover)*storm)
      const gust = storm*(9.25+2.6*Math.sin(t*1.15)+1.15*Math.sin(t*2.7+1.1))
      windOffset += (t-lastTime)*gust
      lastTime = t
      const uniforms = precipitation.uniforms
      uniforms.time.value = t
      const intensity = calm ? .45 : 1-.75*dread
      uniforms.rain.value = rain*intensity
      uniforms.snow.value = snow*intensity
      uniforms.storm.value = storm
      uniforms.wind.value = windOffset
      uniforms.gust.value = gust
      uniforms.shelter.value = homeCabin.visible ? 1 : 0
      weatherField.visible = rain+snow > 0
      const narrow = innerWidth < 768
      uniforms.box.value = rain > 0 ? 14 : narrow ? 5.2 : 7.2
      const count = (narrow ? 3600 : 4800)*(.5+.5*Math.max(storm,rain))
      uniforms.count.value = count
      drops.setDrawRange(0,Math.ceil(count))
      sky.uniforms.overcast.value = overcast
      sky.uniforms.snow.value = snow
      if (dread > 0) camera.rotateX(dread*.22)
      if (exploring) {
        camera.rotation.y -= x
        camera.rotation.x = MathUtils.clamp(camera.rotation.x-y,-1.5,1.5)
      }
      const beat = Math.max(0,Math.sin(t*3.1))**8+.6*Math.max(0,Math.sin(t*3.1-.85))**8
      bossGlow.setHex(boss.color)
      weatherMist.lerpColors(rainMist,snowMist,snow).lerp(nightMist,night ? 1 : dusk)
      mist.copy(entrance).lerp(twilight, dusk)
        .lerp(weatherMist,overcast*.78)
        .lerp(abyss, dread*.93).lerp(bossGlow, dread*(.035+.03*beat))
      const fog = scene.fog as Fog
      fog.color.copy(mist)
      fog.near = 13-8*dread-7*overcast*(1-dread)
      fog.far = 43-15*dread-(10*overcast+12*storm)*(1-dread)
      daylight.intensity = (night ? .68-.24*dusk : 1.18-.58*dusk+.4*snow*(1-dusk))*(1-.72*dread)
      sun.intensity = (night ? .75-.3*dusk : 2.65-1.9*dusk)*(1-.9*dread)*(1-.65*overcast-.15*snow*(1-gloom))
      sun.color.copy(sunlight).lerp(moonlight,dusk)
      haze.uniforms.night.value = Math.max(gloom,dread,overcast*(1-snow))
      haze.uniforms.snow.value = snow*(1-Math.max(gloom,dread))
      haze.uniforms.far.value = fog.far
      sky.draw(t,night ? 0 : (1-dusk)*(1-dread))
      dust.setDrawRange(0,240+Math.min(480,Math.ceil(480*dusk/.85)))
      spark.uniforms.dusk.value = dusk
      spark.uniforms.dread.value = dread
      // 燈火像被風壓住般忽明忽暗。
      lit.color.setScalar(1-dread*(.42+.3*Math.sin(t*11)*Math.sin(t*4.7)))
      const fov = (exploring ? 65 : 52)+Math.hypot(walk.vx,walk.vz)*.6-dread*(4+1.1*beat)
      if (Math.abs(camera.fov-fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix() }
      haze.uniforms.time.value=t
      spark.uniforms.time.value=t
      trail.follow(camera.position.z)
      // BOSS 在距離 24 開始顯形，此時 dread 已超過 .5。折返時沿同一曲線恢復。
      monsters.move(t, 1-MathUtils.smoothstep(dread,.1,.5), exploring ? camera.position : undefined)
      const encounter = portal.move(t,camera.position.z)
      if (dread > 0) {
        lamp.position.set(0,2.2,boss.z+1.6)
        lamp.color.copy(bossGlow)
        lamp.distance = 15
        lamp.intensity = dread*(34+42*beat)
      } else if (exploring && walk.z < -2) {
        // 走進林道中段時，移用閒置點光源照亮右側支平台與繩梯入口。
        lamp.position.set(3.1,1.5,-10.5)
        lamp.color.setHex(0xffb454)
        lamp.distance = 7
        lamp.intensity = 7+Math.sin(t*2)*.5
      } else {
        lamp.position.set(6,.7,2)
        lamp.color.setHex(0xff9934)
        lamp.distance = 6
        lamp.intensity = 9+Math.sin(t*2)*.65
      }
      cabinLamp.intensity = homeCabin.visible && camera.position.z > -6
        ? (night ? 5.2 : 3) + Math.sin(t * 3.1) * .25
        : 0
      // 朝前不畫身後林谷。樹的世界 z 仍大於鏡頭時，看得到它的射線 z 分量必為正，鏡頭離開原點也不會先藏。
      const lookZ = -Math.cos(camera.rotation.y)*Math.cos(camera.rotation.x)
      const span = Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.hypot(1,camera.aspect))
      back.visible = valley.visible && (walk.path !== null || lookZ > -Math.sin(span))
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
      for (const item of [matte,lit,grain,planks,spark,dust,precipitation,drops,haze,veil,renderer]) item.dispose()
    }
  }
}
