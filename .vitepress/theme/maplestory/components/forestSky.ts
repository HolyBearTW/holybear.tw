import {
  BackSide, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, RedFormat,
  RepeatWrapping, Scene, ShaderMaterial, SphereGeometry
} from 'three'

const SIZE = 256

/** 可無縫拼貼的雲量圖：大塊雲團疊上逐層變細的絮邊，執行時只需取樣。 */
function paintClouds() {
  const noise = (x: number, y: number, cells: number, seed: number) => {
    const u = x / SIZE * cells, v = y / SIZE * cells
    const ix = Math.floor(u), iy = Math.floor(v), fx = u - ix, fy = v - iy
    const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10), sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    const at = (a: number, b: number) => Math.abs(Math.sin(a % cells * 127.1 + b % cells * 311.7 + seed * 74.7) * 43758.5453) % 1
    const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx
    const low = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx
    return top + (low - top) * sy
  }
  const data = new Uint8Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const puff = noise(x, y, 5, 1) * .52 + noise(x, y, 10, 2) * .26 + noise(x, y, 21, 3) * .14 + noise(x, y, 43, 4) * .08
    data[y * SIZE + x] = puff * 255
  }
  const texture = new DataTexture(data, SIZE, SIZE, RedFormat)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

export const skyShader = `
uniform float time, daylight;
uniform sampler2D clouds;
vec4 forestSky(vec3 ray) {
  vec3 dir = normalize(ray);
  // 地平線附近略壓扁，樹縫只有幾度寬，雲絮仍要能分開。
  vec2 plane = dir.xz/(dir.y+.4);
  vec2 drift = vec2(time*.006,time*.002);
  vec2 uv = plane*vec2(1.05,1.3)+drift;
  float puff = texture2D(clouds,uv).r;
  float grain = texture2D(clouds,uv*2.6+.2).r;
  float above = texture2D(clouds,uv+vec2(0.,.03)).r;
  float cloud = smoothstep(.43,.57,puff*.8+grain*.2);
  float light = clamp(.6+(puff-above)*4.5,0.,1.);
  vec3 sky = mix(vec3(.55,.78,.92),vec3(.38,.64,.9),smoothstep(0.,.45,dir.y));
  sky = mix(sky,mix(vec3(.76,.86,.92),vec3(.98,.99,.98),light),cloud);
  return vec4(sky,daylight*smoothstep(.04,.16,dir.y));
}`

/** 白天的雲空，只畫地平線以上；夜晚隱藏，保留原本的背景色。 */
export function addForestSky(scene: Scene) {
  const clouds = paintClouds()
  const dome = new SphereGeometry(10, 32, 8, 0, Math.PI * 2, 0, Math.PI / 2)
  const material = new ShaderMaterial({
    side: BackSide, transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, daylight: { value: 1 }, clouds: { value: clouds } },
    // 只取鏡頭旋轉並貼齊遠平面，因此走多遠天空都跟著，也永遠在景物後方。
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z = gl_Position.w*.99999;
      }`,
    fragmentShader: `
      ${skyShader}
      varying vec3 ray;
      void main() { gl_FragColor = forestSky(ray); }`
  })
  const sky = new Mesh(dome, material)
  sky.frustumCulled = false
  // 在不透明物之後、霧層之前繪製，被樹木遮住的像素不需計算。
  sky.renderOrder = -1
  scene.add(sky)
  return {
    uniforms: material.uniforms,
    draw(time: number, daylight: number) {
      sky.visible = daylight > 0
      material.uniforms.daylight.value = daylight
      material.uniforms.time.value = time
    },
    dispose() {
      dome.dispose()
      material.dispose()
      clouds.dispose()
    }
  }
}
