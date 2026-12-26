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
export type BossAttackKind = 'jump' | 'retreat' | 'left' | 'right'
export interface BossSkillSpec {
  readonly kind: BossAttackKind
  readonly zh: string
  readonly en: string
  readonly dmg: number
}

const bosses = [
  {
    zh: '守護天使綠水靈', en: 'Guardian Angel Slime', color: 0x52ffbb, url: slimeUrl, cols: 4, rows: 6, frames: 24, pace: .09, width: 5.46, height: 4.05, x: .34, y: 2.4,
    maxHp: 260, def: 3, reward: 500, interval: 4.8,
    skills: [
      { kind: 'jump', zh: '果凍泰山壓頂', en: 'Slime Ground Slam', dmg: 1 },
      { kind: 'retreat', zh: '高空史萊姆流星雨', en: 'Aerial Slime Rain', dmg: 1 },
    ] as readonly BossSkillSpec[],
  },
  {
    zh: '粉豆', en: 'Pink Bean', color: 0xff89ba, url: pinkBeanUrl, cols: 5, rows: 6, frames: 29, pace: .15, width: 6.3, height: 6.3, x: 0, y: 1.53,
    maxHp: 420, def: 8, reward: 900, interval: 4.4,
    skills: [
      { kind: 'jump', zh: '大腳踩踏衝擊波', en: 'Giant Stomp Wave', dmg: 1 },
      { kind: 'left', zh: '右側女神雕像落雷', en: 'Right Statue Bolt', dmg: 1 },
      { kind: 'right', zh: '左側音符轟炸', en: 'Left Note Barrage', dmg: 1 },
    ] as readonly BossSkillSpec[],
  },
  {
    zh: '殘暴炎魔', en: 'Zakum', color: 0xff813c, url: zakumUrl, cols: 4, rows: 2, frames: 8, pace: .12, width: 8, height: 5.75, x: 0, y: 2.75,
    maxHp: 640, def: 15, reward: 1600, interval: 4.0,
    skills: [
      { kind: 'left', zh: '右側炎魔火柱天降', en: 'Right Flame Pillars', dmg: 1.5 },
      { kind: 'right', zh: '左側炎魔火柱天降', en: 'Left Flame Pillars', dmg: 1.5 },
      { kind: 'retreat', zh: '天降熔岩隕石（勿跳！）', en: 'Sky Lava Meteors', dmg: 1.5 },
      { kind: 'jump', zh: '巨臂裂地重擊', en: 'Arm Quake Slam', dmg: 1 },
    ] as readonly BossSkillSpec[],
  },
  {
    zh: '暗黑龍王', en: 'Horntail', color: 0xff5a3c, url: horntailUrl, cols: 5, rows: 2, frames: 10, pace: .14, width: 7.9, height: 7, x: .63, y: 3.45,
    maxHp: 880, def: 22, reward: 2600, interval: 3.6,
    skills: [
      { kind: 'retreat', zh: '高空龍王滅世吐息', en: 'Aerial Dragon Breath', dmg: 2 },
      { kind: 'left', zh: '右龍頭紫電掃射', en: 'Right Head Lightning', dmg: 2 },
      { kind: 'right', zh: '左龍頭冰霜吐息', en: 'Left Head Ice Breath', dmg: 2 },
      { kind: 'jump', zh: '龍尾掃地地震', en: 'Tail Sweep Quake', dmg: 1.5 },
    ] as readonly BossSkillSpec[],
  },
  {
    zh: '露希妲', en: 'Lucid', color: 0xf099ff, url: lucidUrl, cols: 4, rows: 4, frames: 16, pace: .1, width: 5.56, height: 6, x: .7, y: 3.3,
    maxHp: 1200, def: 28, reward: 4000, interval: 3.3,
    skills: [
      { kind: 'left', zh: '右側夢魘鐮刃風暴', en: 'Right Nightmare Blades', dmg: 2 },
      { kind: 'right', zh: '左側夢魘鐮刃風暴', en: 'Left Nightmare Blades', dmg: 2 },
      { kind: 'retreat', zh: '天幕蝶群封空射擊', en: 'Anti-Air Butterfly Volley', dmg: 2 },
      { kind: 'jump', zh: '召喚石像巨魔踐踏', en: 'Golem Ground Crush', dmg: 1.5 },
    ] as readonly BossSkillSpec[],
  },
  {
    zh: '黑魔法師', en: 'Black Mage', color: 0xff2444, url: blackMageUrl, cols: 4, rows: 3, frames: 12, pace: .18, width: 6.1, height: 7, x: 0, y: 3.3,
    maxHp: 1750, def: 36, reward: 7500, interval: 3.0,
    skills: [
      { kind: 'retreat', zh: '創世破滅天降黑雷', en: 'Genesis Sky Chains', dmg: 2.5 },
      { kind: 'left', zh: '右側毀滅鎖鏈封鎖', en: 'Right Void Chains', dmg: 2 },
      { kind: 'right', zh: '左側毀滅鎖鏈封鎖', en: 'Left Void Chains', dmg: 2 },
      { kind: 'jump', zh: '虛空裂界震波', en: 'Void Rift Quake', dmg: 2 },
    ] as readonly BossSkillSpec[],
  },
]
export interface ActiveBossInfo {
  index: number
  zh: string
  en: string
  z: number
  dist: number
  maxHp: number
  def: number
  reward: number
  interval: number
  skills: readonly BossSkillSpec[]
  color: number
  isBlackMage: boolean
}

// 每兩段林道一座。從世界座標反推編號，折返仍會遇到同一隻。
const ahead = (cameraZ: number) => Math.max(0, Math.ceil((-50-cameraZ)/48))

export function addBossPortal(scene: Scene, onLoad: () => void) {
  const sheets = new Map<string, Texture>()
  const defeated = new Set<number>()
  let flashUntil = 0
  let lastClock = 0
  const uniforms = {
    sheet: { value: null as Texture | null }, grid: { value: new Vector2() }, frame: { value: 0 }, fade: { value: 0 }, flash: { value: 0 }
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
      uniform float frame, fade, flash;
      void main() {
        vec2 cell = vec2(mod(frame,grid.x),grid.y-1.-floor(frame/grid.x));
        vec4 body = texture2D(sheet,(cell+p)/grid);
        float lum = dot(body.rgb, vec3(0.2126, 0.7152, 0.0722));
        body.rgb *= 1.0 + 0.25 * smoothstep(0.80, 1.0, lum);
        body.rgb = mix(body.rgb, vec3(1.0, 0.92, 0.72), flash * 0.72);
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
      if (defeated.has(index)) return false
      return bosses[index % bosses.length].url === blackMageUrl && cameraZ + 50 + index * 48 <= 3.8
    },
    bossAt(cameraZ: number): ActiveBossInfo | null {
      const index = ahead(cameraZ)
      if (defeated.has(index)) return null
      const z = -50 - index * 48
      const dist = cameraZ - z
      if (dist > 20 || dist < 2.2) return null
      const b = bosses[index % bosses.length]
      return {
        index, zh: b.zh, en: b.en, z, dist,
        maxHp: b.maxHp, def: b.def, reward: b.reward, interval: b.interval,
        skills: b.skills,
        color: b.color, isBlackMage: b.url === blackMageUrl,
      }
    },
    hitBoss(_index: number) {
      flashUntil = lastClock + 0.16
    },
    defeatBoss(index: number) {
      defeated.add(index)
      flashUntil = 0
    },
    resetBosses() {
      defeated.clear()
      flashUntil = 0
    },
    /** 壓迫感 0..1：看見 BOSS 前就開始聚攏，走過之後才慢慢散去；已討伐之王不再散發黑霧壓迫。 */
    dread(cameraZ: number) {
      const index = ahead(cameraZ)
      const distance = cameraZ+50+index*48
      const coming = defeated.has(index) ? 0 : 1-MathUtils.smoothstep(distance,16,34)
      const leaving = index && !defeated.has(index - 1) ? 1-MathUtils.smoothstep(48-distance,1,13) : 0
      const nearest = leaving > coming ? index-1 : index
      return { level: Math.max(coming,leaving), z: -50-nearest*48, color: bosses[nearest % bosses.length].color }
    },
    move(t: number, cameraZ: number) {
      lastClock = t
      const index = ahead(cameraZ)
      const z = -50-index*48
      const distance = cameraZ-z
      portal.visible = false
      surround.visible = false
      if (defeated.has(index) || distance > 36 || distance < 3) return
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
      const hitShake = t < flashUntil ? Math.sin(t * 95) * 0.16 : 0
      portal.scale.set(boss.width,boss.height,1)
      portal.position.set(boss.x + hitShake,boss.y,z)
      uniforms.sheet.value = texture
      uniforms.grid.value.set(boss.cols,boss.rows)
      uniforms.frame.value = Math.floor(t/boss.pace)%boss.frames
      uniforms.fade.value = MathUtils.smoothstep(distance,3,7)*(1-MathUtils.smoothstep(distance,15,24))
      uniforms.flash.value = t < flashUntil ? (flashUntil - t) / 0.16 : 0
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
