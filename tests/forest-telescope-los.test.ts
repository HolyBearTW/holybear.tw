import { JSDOM } from 'jsdom'
import { Box3, Fog, InstancedMesh, MathUtils, Matrix4, Mesh, PerspectiveCamera, Raycaster, Scene, Texture, TextureLoader, Vector3 } from 'three'
import { transformWithOxc } from 'vite'
import { expect, it, vi } from 'vitest'
import forestVue from '../.vitepress/theme/maplestory/MapleForest.vue?raw'
import { addBossPortal } from '../.vitepress/theme/maplestory/components/forestBoss'
import { addFoliageUpgrade } from '../.vitepress/theme/maplestory/components/forestFoliageUpgrade'
import { HENESYS_BUILDINGS as buildings } from '../.vitepress/theme/maplestory/components/forestHenesysWorld'
import { addForestMagicLibrary, MAGIC_LIBRARY_TELESCOPE_VIEW as view } from '../.vitepress/theme/maplestory/components/forestMagicLibrary'
import { telescopeVerticalFov } from '../.vitepress/theme/maplestory/components/forestScene'
import forestScene from '../.vitepress/theme/maplestory/components/forestScene.ts?raw'
import { addForestSky } from '../.vitepress/theme/maplestory/components/forestSky'
import { addAncientTrees } from '../.vitepress/theme/maplestory/components/forestTrees'

const eye = new Vector3(view.x, view.y, view.z)
const village = new Vector3(4, 2.5, 25)
const cabin = new Vector3(0, 5.5, 5.55)
const landmarks = ['windmill', 'yellow', 'orange', 'halfTimber', 'blue', 'freeMarket', 'bowmanSchool'] as const
const centres = landmarks.map(key => {
  const { x, y, z } = buildings[key]
  return new Vector3(x, y + 2.5, z)
})

it('keeps the cabin and Henesys clear of the library, ancient trees and windblown crowns', ({ onTestFinished }) => {
  const scene = new Scene()
  const sky = addForestSky(new Scene(), { tier: 'low' })
  const trees = addAncientTrees(scene, sky.uniforms)
  const library = addForestMagicLibrary(scene)
  const solids: Mesh[] = []
  scene.traverse(obj => { if (obj instanceof Mesh) solids.push(obj) })
  const leaves = addFoliageUpgrade(scene, { tier: 'high', ancientCrowns: trees.crownSpecs })
  onTestFinished(() => {
    leaves.dispose()
    library.dispose()
    trees.dispose()
    sky.dispose()
  })
  scene.updateMatrixWorld(true)

  // Raycaster does not run vertex shaders. Bound each real leaf card over the full
  // shader displacement at wind strength 2.8, including flutter and vertical sway.
  const bounds: Box3[] = []
  const matrix = new Matrix4()
  for (const name of ['forestCanopyA', 'forestCanopyB', 'forestCrownA', 'forestCrownB']) {
    const mesh = scene.getObjectByName(name) as InstancedMesh
    expect(mesh.count).toBeGreaterThan(0)
    mesh.geometry.computeBoundingBox()
    const foliage = mesh.geometry.getAttribute('aFoliage')
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      matrix.premultiply(mesh.matrixWorld)
      const sway = foliage.getY(i) * 2.8
      bounds.push(mesh.geometry.boundingBox!.clone().applyMatrix4(matrix)
        .expandByVector(new Vector3(1.3, 0.35, 1.3).multiplyScalar(sway)))
    }
  }

  const ray = new Raycaster()
  const targets = [cabin, new Vector3(0, 4.68, 5.55), village, ...centres]
  for (const target of targets) {
    for (const dx of [-0.5, -0.25, 0, 0.25, 0.5]) {
      for (const dz of [-0.25, 0, 0.25]) {
        const point = target.clone().add(new Vector3(dx, 0, dz))
        ray.set(eye, point.clone().sub(eye).normalize())
        ray.far = eye.distanceTo(point)
        const label = point.toArray().join(', ')
        expect(ray.intersectObjects(solids, false), label).toHaveLength(0)
        const hit = new Vector3()
        expect(bounds.some(box => ray.ray.intersectBox(box, hit) && eye.distanceTo(hit) <= ray.far), label).toBe(false)
      }
    }
  }
})

function section(source: string, start: string, end: string) {
  const from = source.indexOf(start)
  const to = source.indexOf(end, from)
  expect(from, start).toBeGreaterThanOrEqual(0)
  expect(to, end).toBeGreaterThan(from)
  return source.slice(from, to)
}

// Run the real Vue controls and the camera parts of draw() without a WebGL renderer.
it('centres all six presets through the boss heartbeat and restores the walking camera on exit', async ({ onTestFinished }) => {
  const load = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture())
  const portal = addBossPortal(new Scene(), () => {})
  load.mockRestore()
  onTestFinished(() => portal.dispose())
  const dread = portal.dread(view.z).level
  expect(dread).toBeGreaterThan(0)
  const camera = new PerspectiveCamera()
  const fog = new Fog(0)
  const { code } = await transformWithOxc(`
    const available = { value: true }, exploring = available, locked = {}, activeNpc = {}, paused = {}
    const telescopeOpen = {}, scopeZoomIdx = {}, en = {}
    const walk = { path: null, x: 9.55, z: MAGIC_LIBRARY_TELESCOPE_VIEW.z, feetY: 4.25, bob: 0, sway: 0, vx: 0, vz: 0 }
    let x, y, targetX = 0, targetY = 0
    function stop() {}
    ${section(forestVue, 'const SCOPE_PITCH_LIMIT', 'const nearbyMonster')}
    ${section(forestVue, 'function aimTelescopeAt(', 'function toggleTelescope(')}
    function draw(beat = 0) {
      const exploring = true, southView = false, night = false, inHenesys = false, inCabin = false
      const overcast = 0, storm = 0, snow = 0, sky = { uniforms: { snow: {} } }
      x = targetX
      y = targetY
      ${section(forestScene, 'const usingScope =', 'valley.visible =')}
      ${section(forestScene, 'if (usingScope) {', "else if (walk.path === 'eastLink'")}
      ${section(forestScene, 'const boss = portal.dread', 'const cycle =')}
      ${section(forestScene, 'sky.uniforms.snow.value =', 'const onShaft =')}
      ${section(forestScene, 'camera.rotation.y -= x', '\n      }')}
      ${section(forestScene, 'fog.near = (night', 'atmosphere.applyMood(')}
      ${section(forestScene, 'const loftWide =', 'haze.uniforms.time.value')}
      camera.updateMatrixWorld()
    }
  `, 'scope.ts')
  const scope = new Function('scene', 'portal', 'camera', 'fog', 'MathUtils', 'telescopeVerticalFov', `
    const { MAGIC_LIBRARY_TELESCOPE_VIEW } = scene
    ${code}
    return { targets: SCOPE_TARGETS, openTelescope, closeTelescope, aimTelescopeAt, setScopeZoom, draw }
  `)({ MAGIC_LIBRARY_TELESCOPE_VIEW: view }, portal, camera, fog, MathUtils, telescopeVerticalFov)

  scope.draw()
  const walking = [camera.fov, camera.far, fog.near, fog.far, camera.rotation.x]
  expect(camera.rotation.x).toBeCloseTo(-0.28 + dread * 0.22, 8)
  scope.openTelescope()
  for (const aspect of [16 / 9, 1, 390 / 844, 360 / 800]) {
    camera.aspect = aspect
    scope.draw()
    expect(camera.position).toEqual(eye)
    expect(camera.getWorldDirection(new Vector3()).angleTo(village.clone().sub(eye))).toBeLessThan(1e-6)
    const radii = centres.map(point => {
      const { x, y, z } = point.clone().project(camera)
      expect(Math.abs(z)).toBeLessThan(1)
      return 50 * Math.hypot(x * aspect, y) / Math.min(1, aspect)
    })
    const shortSideFov = 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.min(1, aspect))
    expect(shortSideFov * 180 / Math.PI).toBeCloseTo(54)
    expect(Math.max(...radii)).toBeLessThan(39)
  }
  const presets = [
    ['🏘️ Henesys', village, 54],
    ['🏠 HolyBear Cabin', cabin, 18],
    ['🎪 Free Market', new Vector3(-12.5, 2.2, 34.8), 18],
    ['🌳 Treehouses', new Vector3(0.6, 2.3, 0.6), 34],
    ['🔥 Deep Forest', new Vector3(0, 2.5, -50), 18],
    ['✨ Starry Sky', new Vector3(-2, view.y + 24, -55), 34],
  ] as const
  expect(scope.targets).toHaveLength(presets.length)
  camera.aspect = 16 / 9
  for (const [name, point, fov] of presets) {
    const target = scope.targets.find((t: { en: string }) => t.en === name)
    expect(target?.pos, name).toEqual(point.toArray())
    if (point === cabin) expect(target.zh).toBe('🏠 聖小熊小屋')
    scope.aimTelescopeAt(target.pos, target.zoom)
    const delta = point.clone().sub(eye)
    for (const expectedFov of [fov, 9.5]) {
      if (expectedFov === 9.5) scope.setScopeZoom(3)
      for (const beat of [0, 1]) {
        scope.draw(beat)
        expect(camera.fov, name).toBeCloseTo(expectedFov)
        expect([camera.far, fog.near, fog.far]).toEqual([260, 110, 260])
        expect(camera.rotation.x, name).toBeCloseTo(Math.asin(delta.y / delta.length()), 8)
        const projected = point.clone().project(camera)
        expect(Math.abs(projected.z), name).toBeLessThan(1)
        expect(Math.hypot(projected.x, projected.y), name).toBeLessThan(1e-8)
      }
    }
  }
  scope.closeTelescope()
  scope.draw()
  expect([camera.fov, camera.far, fog.near, fog.far, camera.rotation.x]).toEqual(walking)
})

it('resumes the forest when a persistent modal is hidden or loses aria-modal', async ({ onTestFinished }) => {
  const { window } = new JSDOM('<section role="dialog" aria-modal="true" hidden></section>')
  const dialog = window.document.querySelector('section')!
  const { code } = await transformWithOxc(
    section(forestVue, 'let pageObserver:', 'let nextDraw =') +
    section(forestVue, 'pageObserver = new MutationObserver', 'scene = buildForest('), 'observer.ts')
  const { pageObserver, backgroundSuspended } = new Function('document', 'MutationObserver', `
    const exploring = { value: false }, viewer = {}
    function refresh() {}
    ${code}
    return { pageObserver, backgroundSuspended }
  `)(window.document, window.MutationObserver)
  onTestFinished(() => { pageObserver.disconnect(); window.close() })
  for (const [attribute, value, suspended] of [
    ['hidden', null, true], ['hidden', '', false], ['hidden', null, true],
    ['aria-hidden', 'true', false], ['aria-hidden', 'false', true],
    ['aria-modal', 'false', false], ['aria-modal', 'true', true],
  ] as const) {
    if (value === null) dialog.removeAttribute(attribute)
    else dialog.setAttribute(attribute, value)
    await Promise.resolve()
    expect(backgroundSuspended(), attribute).toBe(suspended)
  }
})
