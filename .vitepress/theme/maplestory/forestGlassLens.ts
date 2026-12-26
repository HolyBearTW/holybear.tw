// R/G encode the horizontal and vertical sampling offsets for feDisplacementMap.
export function forestGlassLens(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(width, height)
  const radius = Math.min(width, height) / 2
  const zoom = 1 - 1 / 1.05
  const bezel = 6
  const bend = bezel * .65 * .85 / 2
  const scale = Math.max(width, height) * zoom + 2 * bend
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x + .5 - width / 2
      const py = y + .5 - height / 2
      // Distance from the capsule's central line segment, including both round ends.
      const dx = Math.sign(px) * Math.max(0, Math.abs(px) - width / 2 + radius)
      const dy = Math.sign(py) * Math.max(0, Math.abs(py) - height / 2 + radius)
      const distance = Math.hypot(dx, dy)
      const rim = Math.max(0, 1 - (radius - distance) / bezel)
      const shift = rim ? bend * rim ** 2 / distance : 0
      const offset = (y * width + x) * 4
      pixels.data[offset] = 255 * (.5 - (px * zoom + dx * shift) / scale)
      pixels.data[offset + 1] = 255 * (.5 - (py * zoom + dy * shift) / scale)
      pixels.data[offset + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return { href: canvas.toDataURL(), scale }
}
