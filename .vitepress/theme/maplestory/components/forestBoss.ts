import { BoxGeometry, CircleGeometry, Color, CylinderGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, NearestFilter, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, SRGBColorSpace, Texture, TextureLoader, TorusGeometry, Vector2 } from 'three'
import slimeUrl from '../assets/guardian-angel-slime.webp?url'
import pinkBeanUrl from '../assets/pink-bean.webp?url'
import zakumUrl from '../assets/zakum.webp?url'
import horntailUrl from '../assets/horntail.webp?url'
import lucidUrl from '../assets/lucid.webp?url'
import blackMageUrl from '../assets/black-mage.webp?url'
import runeStoneUrl from '../assets/boss-rune-stone.webp?url'
import mossStoneUrl from '../assets/boss-moss-stone.webp?url'

// 遊戲角色動畫（© NEXON Korea Corporation）：圖表依欄列排格，pace 為每格秒數，y 為畫面中心高度，
// x 把身體移回橋面中央（尾巴、翅膀會讓圖的中心偏掉）。
const bosses = [
  { zh: '守護天使綠水靈', en: 'Guardian Angel Slime', color: 0x52ffbb, url: slimeUrl, cols: 4, rows: 6, frames: 24, pace: .09, width: 5.46, height: 4.05, x: .34, y: 2.4 },
  { zh: '粉豆', en: 'Pink Bean', color: 0xff89ba, url: pinkBeanUrl, cols: 5, rows: 6, frames: 29, pace: .15, width: 6.3, height: 6.3, x: 0, y: 1.53 },
  { zh: '殘暴炎魔', en: 'Zakum', color: 0xff813c, url: zakumUrl, cols: 4, rows: 2, frames: 8, pace: .12, width: 8, height: 5.75, x: 0, y: 2.75 },
  { zh: '暗黑龍王', en: 'Horntail', color: 0xff5a3c, url: horntailUrl, cols: 5, rows: 2, frames: 10, pace: .14, width: 7.9, height: 7, x: .63, y: 3.45 },
  { zh: '露希妲', en: 'Lucid', color: 0xf099ff, url: lucidUrl, cols: 4, rows: 4, frames: 16, pace: .1, width: 5.56, height: 6, x: .7, y: 3.3 },
  { zh: '黑魔法師', en: 'Black Mage', color: 0xff2444, url: blackMageUrl, cols: 4, rows: 3, frames: 12, pace: .18, width: 6.1, height: 7, x: 0, y: 3.3 }
]

// 每兩段林道一座。從世界座標反推編號，折返仍會遇到同一隻。
const ahead = (cameraZ: number) => Math.max(0, Math.ceil((-50-cameraZ)/48))

export function addBossPortal(scene: Scene, onLoad: () => void) {
  const sheets = new Map<string, Texture>()
  const uniforms = {
    sheet: { value: null as Texture | null }, grid: { value: new Vector2() }, frame: { value: 0 }, fade: { value: 0 }
  }
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `
      varying vec2 p;
      void main() {
        p = uv;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform sampler2D sheet;
      uniform vec2 grid;
      uniform float frame, fade;
      void main() {
        vec2 cell = vec2(mod(frame,grid.x),grid.y-1.-floor(frame/grid.x));
        vec4 body = texture2D(sheet,(cell+p)/grid);
        float lum = dot(body.rgb, vec3(0.2126, 0.7152, 0.0722));
        body.rgb *= 1.0 + 0.25 * smoothstep(0.80, 1.0, lum);
        gl_FragColor = vec4(body.rgb,body.a*fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const portal = new Mesh(new PlaneGeometry(),material)
  portal.userData.noAo = true
  scene.add(portal)
  // 傳送門周邊（概念圖）：符文石環＋雙楓葉石柱＋苔石平台，Boss 站在環內不再懸空。
  const runeTex = new TextureLoader().load(runeStoneUrl, onLoad)
  runeTex.colorSpace = SRGBColorSpace; runeTex.wrapS = runeTex.wrapT = RepeatWrapping
  const mossTex = new TextureLoader().load(mossStoneUrl, onLoad)
  mossTex.colorSpace = SRGBColorSpace; mossTex.wrapS = mossTex.wrapT = RepeatWrapping; mossTex.repeat.set(3, 3)
  const runeMat = new MeshStandardMaterial({ map: runeTex, roughness: .9, transparent: true })
  const mossMat = new MeshStandardMaterial({ map: mossTex, roughness: .95, transparent: true })
  const glowMat = new MeshBasicMaterial({ color: 0x2fe8c8, transparent: true, opacity: 0, depthWrite: false })
  const surround = new Group()
  const ring = new Mesh(new TorusGeometry(3.35, .34, 12, 48), runeMat)
  ring.position.y = 3.55
  const disc = new Mesh(new CircleGeometry(3.3, 48), glowMat)
  disc.position.set(0, 3.55, -.35)
  const platform = new Mesh(new CylinderGeometry(5.3, 5.7, .34, 40), mossMat)
  platform.position.y = -.05
  const step = new Mesh(new BoxGeometry(3.4, .18, 1.1), mossMat)
  step.position.set(0, -.02, 5.2)
  surround.add(ring, disc, platform, step)
  for (const sideSign of [-1, 1]) {
    const pillar = new Mesh(new BoxGeometry(1.05, 4.6, 1.05), runeMat)
    pillar.position.set(sideSign * 4.35, 2.3, 0)
    const cap = new Mesh(new BoxGeometry(1.35, .42, 1.35), mossMat)
    cap.position.set(sideSign * 4.35, 4.8, 0)
    const foot = new Mesh(new BoxGeometry(1.4, .5, 1.4), mossMat)
    foot.position.set(sideSign * 4.35, .25, 0)
    surround.add(pillar, cap, foot)
  }
  surround.visible = false
  scene.add(surround)
  return {
    // Gameplay uses the portal position even if its sprite is still loading.
    lethalAt(cameraZ: number) {
      const index = ahead(cameraZ)
      return bosses[index % bosses.length].url === blackMageUrl && cameraZ + 50 + index * 48 <= 7
    },
    /** 壓迫感 0..1：看見 BOSS 前就開始聚攏，走過之後才慢慢散去。 */
    dread(cameraZ: number) {
      const index = ahead(cameraZ)
      const distance = cameraZ+50+index*48
      const coming = 1-MathUtils.smoothstep(distance,16,34)
      const leaving = index ? 1-MathUtils.smoothstep(48-distance,1,13) : 0
      const nearest = leaving > coming ? index-1 : index
      return { level: Math.max(coming,leaving), z: -50-nearest*48, color: bosses[nearest % bosses.length].color }
    },
    move(t: number, cameraZ: number) {
      const index = ahead(cameraZ)
      const z = -50-index*48
      const distance = cameraZ-z
      portal.visible = false
      surround.visible = false
      if (distance > 36 || distance < 3) return
      const boss = bosses[index % bosses.length]
      let texture = sheets.get(boss.url)
      if (!texture) {
        texture = new TextureLoader().load(boss.url,onLoad)
        texture.colorSpace = SRGBColorSpace
        if (boss.url === pinkBeanUrl) texture.magFilter = NearestFilter
        sheets.set(boss.url,texture)
      }
      if (!texture.image || distance > 24) return
      portal.visible = true
      surround.visible = true
      surround.position.set(0, 0, z - .6)
      portal.scale.set(boss.width,boss.height,1)
      portal.position.set(boss.x,boss.y,z)
      uniforms.sheet.value = texture
      uniforms.grid.value.set(boss.cols,boss.rows)
      uniforms.frame.value = Math.floor(t/boss.pace)%boss.frames
      uniforms.fade.value = MathUtils.smoothstep(distance,3,7)*(1-MathUtils.smoothstep(distance,15,24))
      runeMat.opacity = mossMat.opacity = Math.min(1, uniforms.fade.value * 1.6)
      glowMat.opacity = uniforms.fade.value * .28
      glowMat.color.set(boss.color)
      if (uniforms.fade.value > .3) return boss
    },
    dispose() {
      for (const texture of sheets.values()) texture.dispose()
      portal.geometry.dispose()
      material.dispose()
      scene.remove(surround)
      surround.traverse(o => { if (o instanceof Mesh) o.geometry.dispose() })
      for (const item of [runeTex, mossTex, runeMat, mossMat, glowMat]) item.dispose()
    }
  }
}
