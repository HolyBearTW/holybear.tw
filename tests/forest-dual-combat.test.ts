import { Scene } from 'three'
import { computed, ref, shallowReactive, watch } from 'vue'
import { transformWithOxc } from 'vite'
import { expect, it, vi } from 'vitest'
import rawForest from '../.vitepress/theme/maplestory/MapleForest.vue?raw'
import { addMonsters } from '../.vitepress/theme/maplestory/components/forestMonsters'

const forest = rawForest.replaceAll('\r\n', '\n')

it('sweeps each frozen monster once and excludes defeated monsters from subsequent rewards', () => {
  const scene = new Scene()
  const mobs = addMonsters(scene, [], () => {})
  mobs.move(1, 1)
  const frozen = mobs.freezeInRadius(0, -12, 40, 4.5, 0)
  expect(frozen.length).toBeGreaterThan(1)
  const hits = mobs.damageInRadius(0, 0, -12, 40, 999)
  expect(hits).toHaveLength(frozen.length)
  expect(hits.every(hit => hit.killed && hit.mesos > 0)).toBe(true)
  expect(mobs.damageInRadius(0, 0, -12, 40, 999)).toEqual([])
  mobs.dispose()
})

// Exercise the SFC's combat functions without mounting WebGL or browser listeners.
async function party() {
  const section = (from: string, to: string) => {
    const start = forest.indexOf(from)
    const end = forest.indexOf(to, start)
    expect(start).toBeGreaterThanOrEqual(0)
    expect(end).toBeGreaterThan(start)
    return forest.slice(start, end)
  }
  const scene = {
    bossAt: () => ({ zh: '殘暴炎魔', en: 'Zakum', index: 2, dist: 6, interval: 4 }),
    getCompanionPosition: () => ({ x: 1, y: 0, z: 0 }),
    setHolyBearMode: vi.fn(), setHolyBearDown: vi.fn(), lethalAt: () => true,
    nearbyMonster: () => ({ zh: "綠水靈", en: "Slime", dist: .4, maxHp: 28 }),
    setPeacefulMode: vi.fn(), triggerHoyoungManualAttack: vi.fn(), setCloudRescue: vi.fn(), setActiveCharacter: vi.fn(), setHoyoungDown: vi.fn(), clearCombatSkills: vi.fn(),
    castHoyoungTempest: vi.fn(), getTempestCenter: () => ({ x: 2, y: 1, z: -2 }),
    damageMonstersInRadius: vi.fn(() => [{ killed: true, mesos: 5 }, { killed: false, mesos: 8 }]),
    castIceFreeze: vi.fn(() => ({ bossFrozen: true })),
  }
  const damageBoss = vi.fn()
  const { code } = await transformWithOxc(`
    const en = ref(false), paused = ref(false), locked = ref(false), sleeping = ref(false)
    const activeBoss = ref(null), exploring = ref(true), activeNpc = ref(null), telescopeOpen = ref(false)
    const hoyoungOutfit = ref('bandage'), redPotions = ref(1), maxHearts = ref(2), mesos = ref(0)
    const bossWindup = ref(1), bossWindupMax = ref(2), lightHurt = ref(false), walkState = ref('hurt')
    const walk = { x: 0, z: 0, feetY: 1 }, x = 0
    const passThroughMobs = ref(false), playerOutfit = ref('default')
    const gameOver = computed(() => walkState.value === 'defeated'), defeatedBy = ref(null), motion = { matches: true }
    function wakeUp() {}
    function setTimeout(callback) { callback() }
    ${section('const bearMode =', 'const nextTigerMode')}
    ${section('function toggleCompanionMode()', 'const wardrobeOpen =')}
    ${section('const gameOverMeta =', 'const skillWeaponReady =')}
    const tigerMode = ref({ id: "walk" }), available = ref(true), playerShowWeapon = ref(true), hoyoungShowWeapon = ref(true), equippedWeapon = ref("beginnerSword")
    let walkTimer, lastTouchDmgMs = -Infinity, lastAttackMs = -Infinity, drag
    function showToast() {}
    function saveRpg() {}
    function lootMultiplier() { return 1.4 }
    function stop() {}
    function finishWalk(reason) { walkState.value = reason }
    ${section('const injuries =', 'const lightHurt =')}
    ${section('const currentHearts =', 'function heartFillPct')}
    ${section('function drinkRedPotion()', 'const BOSS_RETREAT_DIST')}
    const bossIndex = ref(2), bossMaxHp = ref(100), bossHp = ref(100), bossCooldown = ref(0)
    const currentSkill = ref({ kind: 'jump', zh: '地裂', en: 'Quake', dmg: 4 })
    const equippedArmor = ref(null)
    ${section('const BOSS_RETREAT_DIST', 'function skillHintText(')}
    ${section('function updateBossEncounter(', 'function mobAttackRange(')}
    ${section('function sweepMonsters(', 'function damageBoss(')}
    ${section('function bossStrike(', 'function waterDrown(')}
    ${section('watch(peaceful,', 'watch([cameraMode, playerShowWeapon')}
    function fall() {
      ${section("if (!tigerActive.value && (tigerMode.value.id", "        return")}
    }
    function fly(dt) {
      ${section('cloudRescue.elapsed +=', "} else if (walkState.value === 'drowning')")}
    }
    function touch() {
      const targetMob = scene.nearbyMonster()
      ${section('const mob = targetMob &&', '    last = now')}
    }
    function domain() {
      walk.path = null
      ${section('if (!locked.value && relayProtection <= 0 && walk.path', '\n      }\n    }\n    const npc =')}
    }
    function run() {
      return { en, updateBossEncounter, bearMode, toggleCompanionMode, touch, domain, playerOutfit, hoyoungOutfit, defeatedBy, gameOverMeta, relay, passThroughMobs, hoyoungAssist, fall, fly, cloudRescue, lastSafePos, walk, tigerMode, strikeActiveBoss, activeCharacter, activeBoss, bossWindup, damagePlayer, bossStrike, hurtFollower, switchCharacter,
        currentHearts, hoyoungCurrentHearts, drinkRedPotion, castSkill, updateCombat, resetParty, mesos, walkState, playerShowWeapon, hoyoungShowWeapon }
    }
  `, 'dual.ts')
  const run = new Function('ref', 'computed', 'shallowReactive', 'watch', 'scene', 'damageBoss', code + '\nreturn run()')
  return { ...run(ref, computed, shallowReactive, watch, scene, damageBoss), scene, damageBoss }
}

it('relays after lethal overkill, clears stun and revives both heroes with one potion', async () => {
  const p = await party()
  p.hurtFollower(1.5)
  expect(p.damagePlayer(6)).toBe(true)
  p.bossStrike({ skillKind: 'mob' })
  expect(p.scene.setActiveCharacter).toHaveBeenCalledWith('hoyoung')
  expect(p.walkState.value).toBe('ready')
  p.damagePlayer(.5)
  p.drinkRedPotion()
  expect([p.activeCharacter.value, p.currentHearts.value, p.hoyoungCurrentHearts.value]).toEqual(['holybear', 2, 4])
  p.hurtFollower(4)
  expect(p.scene.setHoyoungDown).toHaveBeenCalledWith(true)
  p.switchCharacter()
  expect(p.activeCharacter.value).toBe('holybear')
  p.resetParty()
  expect(p.scene.setHoyoungDown).toHaveBeenLastCalledWith(false)
  expect(p.scene.clearCombatSkills).toHaveBeenCalledOnce()
})

it('delays windup once and sweeps six times with independent cooldowns and loot bonuses', async () => {
  const p = await party()
  p.playerShowWeapon.value = false
  p.castSkill()
  expect(p.scene.castIceFreeze).not.toHaveBeenCalled()
  p.playerShowWeapon.value = true
  p.activeBoss.value = { z: -5 }
  p.castSkill()
  p.castSkill()
  expect(p.bossWindup.value).toBe(3.5)
  expect(p.damageBoss.mock.calls[0][1]).toBe(33)
  p.switchCharacter()
  p.castSkill()
  p.castSkill()
  for (let i = 0; i < 80; i++) p.updateCombat(.05)
  expect(p.scene.castHoyoungTempest).toHaveBeenCalledOnce()
  expect(p.scene.damageMonstersInRadius.mock.calls.map(call => call.at(-1))).toEqual([57, 26, 26, 26, 26, 26, 26])
  expect(p.damageBoss.mock.calls.slice(1).map(call => call[1])).toEqual([24, 24, 24, 24, 24, 24])
  expect(p.mesos.value).toBe(49)
})

it('uses the fan range for boss attacks and adds the bandage bonus', async () => {
  const p = await party()
  p.switchCharacter()
  p.activeBoss.value = { z: -7.6, dist: 7.6 }
  p.strikeActiveBoss()
  expect(p.damageBoss).not.toHaveBeenCalled()
  p.activeBoss.value = { z: -7.5, dist: 7.5 }
  p.strikeActiveBoss()
  expect(p.scene.triggerHoyoungManualAttack).toHaveBeenCalledWith({ x: 0, y: 2, z: -7.5 })
  expect(p.damageBoss.mock.calls[0][1]).toBe(18)
})

it('rescues from a fall in walk mode, but cannot summon a resting or absent companion', async () => {
  const p = await party()
  Object.assign(p.lastSafePos, { x: 3, z: -7, feetY: 1 })
  p.walk.feetY = -10
  p.fall()
  expect(p.scene.setCloudRescue).toHaveBeenCalledWith(true)
  p.fly(800)
  expect(p.walk.feetY).toBeGreaterThan(1.35)
  p.fly(350)
  expect(p.scene.setCloudRescue).toHaveBeenLastCalledWith(false)
  expect(p.walk).toMatchObject({ x: 3, z: -7 })
  expect(p.walk.feetY).toBeCloseTo(1.35)
  expect(p.walk.fallStartY).toBe(p.walk.feetY)
  expect(p.currentHearts.value).toBe(2)
  p.tigerMode.value.id = 'lounge'
  p.fall()
  expect(p.walkState.value).toBe('lost')
  p.walkState.value = 'ready'
  p.tigerMode.value.id = 'walk'
  p.hurtFollower(4)
  p.fall()
  expect(p.walkState.value).toBe('lost')
})

it('respects assist, safe walk and the current companion weapon', async () => {
  const p = await party()
  p.hoyoungAssist.value = false
  expect(p.scene.setPeacefulMode).toHaveBeenLastCalledWith(true)
  p.passThroughMobs.value = true
  p.hoyoungAssist.value = true
  expect(p.scene.setPeacefulMode).toHaveBeenLastCalledWith(true)
  p.passThroughMobs.value = false
  expect(p.scene.setPeacefulMode).toHaveBeenLastCalledWith(false)
  p.playerShowWeapon.value = false
  p.switchCharacter()
  expect(p.scene.setPeacefulMode).toHaveBeenLastCalledWith(true)
  p.playerShowWeapon.value = true
  expect(p.scene.setPeacefulMode).toHaveBeenLastCalledWith(false)
  p.hoyoungShowWeapon.value = false
  p.switchCharacter()
  expect(p.scene.setPeacefulMode).toHaveBeenLastCalledWith(true)
})

it('sends HolyBear home for TV, recalls him and tracks his health as a partner', async () => {
  const p = await party()
  p.switchCharacter()
  p.toggleCompanionMode()
  expect(p.scene.setHolyBearMode).toHaveBeenLastCalledWith('lounge')
  expect(p.scene.setPeacefulMode).toHaveBeenLastCalledWith(true)
  p.toggleCompanionMode()
  expect(p.scene.setHolyBearMode).toHaveBeenLastCalledWith('follow')
  expect(p.scene.setPeacefulMode).toHaveBeenLastCalledWith(false)
  p.hurtFollower(2)
  expect(p.scene.setHolyBearDown).toHaveBeenLastCalledWith(true)
  p.drinkRedPotion()
  expect(p.scene.setHolyBearDown).toHaveBeenLastCalledWith(false)
})

it('keeps the slime taunt and HolyBear retort when Hoyoung falls last', async () => {
  const p = await party()
  p.switchCharacter()
  p.hoyoungOutfit.value = 'boxers'
  p.hurtFollower(2)
  p.damagePlayer(3)
  p.touch()
  expect(p.defeatedBy.value).toMatchObject({ victim: 'hoyoung', skillKind: 'boxersMushroom' })
  expect(p.walkState.value).toBe('defeated')
  expect(p.gameOverMeta.value.why).toContain('綠水靈咕嚕咕嚕大笑')
  expect(p.gameOverMeta.value.why).toContain('虎紋四角褲')
  expect(p.gameOverMeta.value.tip).toContain('聖小熊雙手叉腰')
})

it.each([false, true])('shows the Black Mage taunt and lets HolyBear take revenge, both in boxers: %s', async both => {
  const p = await party()
  p.switchCharacter()
  p.hoyoungOutfit.value = 'boxers'
  if (both) p.playerOutfit.value = 'boxers'
  p.domain()
  expect(p.hoyoungCurrentHearts.value).toBe(0)
  expect(p.defeatedBy.value.skillKind).toBe('boxersBoss')
  expect(p.walkState.value).toBe('defeated')
  expect(p.gameOverMeta.value.why).toContain(both ? '黑魔法師扶額冷笑' : '黑魔法師沉默了三秒')
  p.relay()
  expect(p.activeCharacter.value).toBe('holybear')
  expect(p.walkState.value).toBe('ready')
})

it('preserves the boss skill and taunt while applying splash damage to HolyBear', async () => {
  const p = await party()
  p.switchCharacter()
  p.walk.path = null
  p.playerOutfit.value = p.hoyoungOutfit.value = 'boxers'
  p.updateBossEncounter(1)
  expect(p.currentHearts.value).toBe(.5)
  expect(p.defeatedBy.value).toMatchObject({ skillKind: 'boxersBoss', skillZh: '地裂', victim: 'hoyoung' })
  expect(p.gameOverMeta.value.why).toContain('殘暴炎魔八隻手臂')
})

it.each([false, true])('names white briefs in the crimson Black Mage quote, tiger leader: %s', async tiger => {
  const p = await party()
  if (tiger) p.switchCharacter()
  p.playerOutfit.value = p.hoyoungOutfit.value = 'whiteBriefs'
  p.domain()
  expect(p.gameOverMeta.value.theme).toBe('crimson')
  expect(p.gameOverMeta.value.quote).toBe('「……本座等候千年的宿命對決，對手竟只穿一條純白三角褲？這場創世之戰簡直荒唐至極。」')
  p.en.value = true
  expect(p.gameOverMeta.value.quote).toContain('white briefs')
})

it.each([false, true])('lets an Orange Mushroom one-shot either hero in white briefs, tiger: %s', async tiger => {
  const p = await party()
  if (tiger) p.switchCharacter()
  p.playerOutfit.value = p.hoyoungOutfit.value = 'whiteBriefs'
  p.scene.nearbyMonster = () => ({ zh: '菇菇寶貝', en: 'Orange Mushroom', dist: .4, maxHp: 28 })
  p.touch()
  expect(p.walkState.value).toBe('defeated')
  expect(p.gameOverMeta.value.quote).toContain('純白三角褲')
})
