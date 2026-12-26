// Use individual transforms so positioning (notably the mobile player) stays intact.
export function revealPanel(panel: HTMLElement, source?: DOMRect) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const box = panel.getBoundingClientRect()
  const x = source ? source.left + source.width / 2 - box.left - box.width / 2 : 0
  const y = source ? source.top + source.height / 2 - box.top - box.height / 2 : 12
  const style = getComputedStyle(panel)
  panel.animate([
    { opacity: 0, translate: `${x}px ${y}px`, scale: source ? '.25' : '.96' },
    { opacity: 1, translate: '0 0', scale: '1' }
  ], {
    duration: parseFloat(style.getPropertyValue('--hb-motion-base')),
    easing: style.getPropertyValue('--hb-ease-out')
  })
}
