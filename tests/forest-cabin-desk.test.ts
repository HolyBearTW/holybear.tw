import { CircleGeometry, Group, Line3, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Texture, Vector3 } from 'three'
import { expect, it, vi } from 'vitest'
import { addCabinDesk, CABIN_DESK_CHAIR } from '../.vitepress/theme/maplestory/components/forestCabinDesk'

const up = new Vector3(0, 1, 0)
const deskTop = new Vector3(-2.60, -1.73 + .78, 4.74)
const monitor = new Vector3(-.251, .13, -.032).applyAxisAngle(up, -.31).add(deskTop)
const keyboard = new Vector3(.13, .016, .012).applyAxisAngle(up, -.31).add(deskTop)

function seatPoint(guest: Mesh, row: number, column = 2) {
  // PlaneGeometry stores its top row first. Return a point in chair coordinates.
  return new Vector3().fromBufferAttribute(guest.geometry.attributes.position, (12 - row) * 5 + column)
    .multiply(guest.scale).add(guest.position)
}

it('only offers the chair nearby on the visible ground floor, excluding the sofa centre', () => {
  const cabin = new Group()
  const desk = addCabinDesk(cabin)
  expect(desk.root.parent).toBe(cabin)
  expect(desk.root.position).toEqual(new Vector3(-2.02, -1.29, 4.92))
  expect(desk.root.rotation.y).toBe(-.18)
  expect(desk.isActive()).toBe(false)
  expect(desk.isNearDeskChair(-1.3, -1.73, 4.9)).toBe(true)
  expect(desk.isNearDeskChair(-1.3, -1.73, 4.9, .5)).toBe(false)
  expect(desk.isNearDeskChair(-1.3, 1.45, 4.9)).toBe(false)
  expect(desk.isNearDeskChair(-1.3, -2.11, 4.9)).toBe(false)
  expect(desk.isNearDeskChair(-3.35, -1.73, 4.92)).toBe(false)
  expect(desk.isNearDeskChair(-1.54, -1.73, 6.76)).toBe(false)
  cabin.visible = false
  expect(desk.isNearDeskChair(-1.3, -1.73, 4.9)).toBe(false)
  desk.dispose()
})

it('crops a private four-view sheet relative to the monitor and reuses it across scale changes', () => {
  const desk = addCabinDesk(new Group())
  const guest = desk.root.getObjectByName('deskGuest') as Mesh<PlaneGeometry, MeshBasicMaterial>
  const sheet = new Texture()
  const clone = vi.spyOn(sheet, 'clone')
  expect(guest.visible).toBe(false)
  desk.setActive(true)
  desk.setSeatTexture(sheet)
  const map = guest.material.map!
  expect(guest.visible).toBe(true)
  expect(map).not.toBe(sheet)
  expect(map.repeat.toArray()).toEqual([.25, 1])
  expect(map.colorSpace).toBe(SRGBColorSpace)
  const direction = monitor.clone().sub(desk.root.position)
  for (let frame = 0; frame < 4; frame++) {
    desk.update(frame, desk.root.position.clone().add(direction), false)
    expect(map.offset.x).toBe(frame / 4)
    direction.applyAxisAngle(up, Math.PI / 2)
  }
  desk.setSeatTexture(sheet, .84)
  expect(guest.scale.y).toBe(.84)
  expect(guest.material.map).toBe(map)
  expect(clone).toHaveBeenCalledOnce()
  expect(sheet.repeat.toArray()).toEqual([1, 1])
  expect(sheet.offset.toArray()).toEqual([0, 0])
  desk.dispose()
})

it('grounds both guests on the cushion with legs under the desk and a full-width billboard', () => {
  const desk = addCabinDesk(new Group())
  const guest = desk.root.getObjectByName('deskGuest') as Mesh
  desk.setActive(true)
  for (const scale of [1, .84]) {
    desk.setSeatTexture(new Texture(), scale)
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4
      const camera = desk.root.localToWorld(new Vector3(Math.sin(angle), 0, Math.cos(angle)).add(guest.position))
      desk.update(i, camera, false)
      const hip = seatPoint(guest, 4)
      expect(hip.y + CABIN_DESK_CHAIR.y).toBeCloseTo(-1.235)
      expect(hip.x).toBeCloseTo(-.04)
      for (let col = 0; col < 5; col++) {
        expect(seatPoint(guest, 4, col).y).toBeGreaterThanOrEqual(.055)
        expect(seatPoint(guest, 3, col).y).toBeGreaterThanOrEqual(.055)
        expect(seatPoint(guest, 0, col).y).toBeCloseTo(-.44, 6)
        for (let row = 0; row <= 3; row++)
          expect(seatPoint(guest, row, col).x).toBeLessThan(-.365 / 2)
      }
      const right = new Vector3(Math.cos(angle), 0, -Math.sin(angle))
      for (let row = 5; row <= 12; row++) {
        for (let col = 1; col < 5; col++) {
          const strip = seatPoint(guest, row, col).sub(seatPoint(guest, row, col - 1))
          expect(strip.dot(right)).toBeCloseTo(.95 * scale / 4)
        }
        // The torso occupies the central quarter of the frame. The outer
        // columns include transparent padding and the raised weapon.
        for (const sign of [-1, 1]) {
          const point = seatPoint(guest, row).addScaledVector(right, sign * .95 * scale / 8)
          expect(point.x).toBeLessThan(.14 - .048 / 2)
          const local = desk.root.localToWorld(point).sub(deskTop).applyAxisAngle(up, .31)
          expect(local.x).toBeGreaterThan(.52 / 2)
        }
      }
    }
  }
  desk.dispose()
})

it('pulses just above the keyboard, pauses, retriggers and fades out while the hips stay still', () => {
  const desk = addCabinDesk(new Group())
  const glow = desk.root.getObjectByName('typeGlow') as Mesh<CircleGeometry, MeshBasicMaterial>
  const guest = desk.root.getObjectByName('deskGuest') as Mesh
  const side = desk.getCameraPose()
  const camera = new Vector3(side.x, side.y, side.z)
  desk.setSeatTexture(new Texture())
  desk.setActive(true)
  desk.update(3, camera, false)
  expect(desk.isActive()).toBe(true)
  expect(glow.visible).toBe(false)
  const offset = glow.getWorldPosition(new Vector3()).sub(keyboard)
  expect(offset.x).toBeCloseTo(0)
  expect(offset.z).toBeCloseTo(0)
  expect(offset.y).toBeGreaterThan(.027)
  expect(offset.y).toBeLessThan(.05)
  const hip = seatPoint(guest, 4)
  const head = seatPoint(guest, 10)
  desk.triggerTypePulse()
  expect(glow.visible).toBe(true)
  const peak = glow.material.opacity
  desk.update(3.03, camera, false)
  expect(seatPoint(guest, 10).distanceTo(head)).toBeGreaterThan(.003)
  expect(seatPoint(guest, 4)).toEqual(hip)
  const dim = glow.material.opacity
  expect(dim).toBeGreaterThan(0)
  expect(dim).toBeLessThan(peak)
  desk.update(3.4, camera, true)
  expect(glow.material.opacity).toBe(dim)
  desk.update(3.5, camera, false)
  desk.triggerTypePulse()
  desk.update(3.8, camera, false)
  expect(glow.visible).toBe(true)
  desk.update(4.15, camera, false)
  expect(glow.visible).toBe(false)
  expect(glow.material.opacity).toBe(0)
  desk.triggerTypePulse()
  desk.setActive(false)
  expect(glow.visible).toBe(false)
  desk.dispose()
})

it('frames the monitor, keyboard and mouse above the controls in both views', () => {
  const desk = addCabinDesk(new Group())
  const side = desk.getCameraPose(false)
  const eye = desk.getCameraPose(true)
  expect(desk.getCameraPose()).toEqual(side)
  const mouse = new Vector3(.156, .019, -.257).applyAxisAngle(up, -.31).add(deskTop)
  for (const pose of [side, eye]) {
    expect(Math.hypot(pose.x, pose.z - 5.55)).toBeLessThan(2.85)
    expect(pose.lookX).toBeLessThan(CABIN_DESK_CHAIR.x)
    expect(pose.lookY).toBeLessThan(pose.y)
    const camera = new PerspectiveCamera(pose.fov, 1440 / 900)
    camera.position.set(pose.x, pose.y, pose.z)
    camera.lookAt(pose.lookX, pose.lookY, pose.lookZ)
    camera.updateMatrixWorld()
    for (const target of [monitor, keyboard, mouse]) {
      const p = target.clone().project(camera)
      expect(Math.abs(p.x)).toBeLessThan(.9)
      expect(Math.abs(p.y)).toBeLessThan(.65)
      expect(p.z).toBeLessThan(1)
    }
  }
  expect([eye.lookX, eye.lookZ]).toEqual([monitor.x, monitor.z])
  expect(eye.y - CABIN_DESK_CHAIR.y).toBeCloseTo(.69)
  desk.dispose()
})

it('keeps the profile visible past the fan, coat stand and nearest chair post', () => {
  const desk = addCabinDesk(new Group())
  const side = desk.getCameraPose()
  const camera = new Vector3(side.x, side.y, side.z)
  const fan = new Vector3(-1.35, -1.73 + 1.18, 4.05)
  expect(Math.hypot(camera.x + 2.02, camera.z - 3.46)).toBeGreaterThan(.3)
  for (const target of [monitor, keyboard, desk.root.position]) {
    const closest = new Line3(camera, target).closestPointToPoint(fan, true, new Vector3())
    expect(closest.distanceTo(fan)).toBeGreaterThan(.25)
  }
  desk.setActive(true)
  const guest = desk.root.getObjectByName('deskGuest') as Mesh<PlaneGeometry, MeshBasicMaterial>
  const post = desk.root.localToWorld(new Vector3(.14, .42, -.14))
  for (const scale of [1, .84]) {
    desk.setSeatTexture(new Texture(), scale)
    desk.update(0, camera, false)
    expect(guest.material.map!.offset.x).toBe(.75)
    const eyes = desk.root.localToWorld(seatPoint(guest, 8))
    expect(eyes.y).toBeGreaterThan(deskTop.y + .2)
    if (scale === 1) expect(eyes.y).toBeCloseTo(-.60, 1)
    for (let row = 4; row <= 9; row++) {
      const centre = desk.root.localToWorld(seatPoint(guest, row))
      const sight = new Line3(camera, centre)
      expect(sight.closestPointToPoint(post, true, new Vector3()).distanceTo(post)).toBeGreaterThan(.09)
    }
  }
  desk.dispose()
})

it('releases replaced and cleared maps and detaches all owned resources on disposal', () => {
  const cabin = new Group()
  const desk = addCabinDesk(cabin)
  const guest = desk.root.getObjectByName('deskGuest') as Mesh<PlaneGeometry, MeshBasicMaterial>
  const glow = desk.root.getObjectByName('typeGlow') as Mesh<CircleGeometry, MeshBasicMaterial>
  const sheet = new Texture()
  const sourceRelease = vi.spyOn(sheet, 'dispose')
  desk.setSeatTexture(sheet)
  const replace = vi.spyOn(guest.material.map!, 'dispose')
  desk.setSeatTexture(new Texture())
  expect(replace).toHaveBeenCalledOnce()
  const clear = vi.spyOn(guest.material.map!, 'dispose')
  desk.setSeatTexture(null)
  expect(clear).toHaveBeenCalledOnce()
  expect(guest.visible).toBe(false)
  desk.setSeatTexture(sheet)
  const releases = [guest.geometry, guest.material, guest.material.map!, glow.geometry, glow.material]
    .map(resource => vi.spyOn(resource, 'dispose'))
  desk.dispose()
  expect(cabin.children).toHaveLength(0)
  for (const release of releases) expect(release).toHaveBeenCalledOnce()
  expect(sourceRelease).not.toHaveBeenCalled()
})
