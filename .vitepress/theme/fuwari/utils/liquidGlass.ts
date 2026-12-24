import { onMounted, onUnmounted, type ObjectDirective } from 'vue'
import type { ReactElement } from 'react'
import type { Root } from 'react-dom/client'

// Vue owns the DOM. A single React root runs the library's hooks on existing elements.
const surfaces = new Map<HTMLElement, ReactElement>()
let root: Root | undefined
let key = 0

async function attach(el: HTMLElement, lens: boolean, interactive = false, press = true) {
  const [{ createElement }, { createRoot }, { useRefraction, usePress }] = await Promise.all([
    import('react'), import('react-dom/client'), import('@zakisheriff/liquid-glass'),
  ])
  if (!el.isConnected || (interactive && active !== el)) return
  const target = { current: el }
  function Surface() {
    useRefraction(target, lens
      ? { kind: 'lens', bezel: 10, thickness: 24, stretch: 0.65, dispersion: 0, zoom: 1.05 }
      : { kind: 'surface', bezel: 18, thickness: 30 })
    usePress(target, { disabled: !press || interactive || el.tagName !== 'BUTTON' })
    return null
  }
  root ??= createRoot(document.createDocumentFragment())
  surfaces.set(el, createElement(Surface, { key: key++ }))
  root.render([...surfaces.values()])
}

export function attachSurfaceGlass(el: HTMLElement) {
  if (surfaces.has(el)) return
  void attach(el, false, false, false)
}

export function detachSurfaceGlass(el: HTMLElement) {
  detach(el)
}

function detach(el: HTMLElement) {
  if (!surfaces.delete(el)) return
  if (surfaces.size) root?.render([...surfaces.values()])
  else {
    root?.unmount()
    root = undefined
  }
}

function reflect(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement
  const rect = el.getBoundingClientRect()
  el.style.setProperty('--shine', ((event.clientX - rect.left) / rect.width * 100) + '%')
}

export const vGlass: ObjectDirective<HTMLElement, 'lens' | undefined> = {
  mounted(el, { value }) {
    if (value === 'lens' && !el.classList.contains('fuwari-toolbar')) el.addEventListener('pointermove', reflect)
    // Astra animates scale on both anchors and buttons with the same CSS spring.
    void attach(el, value === 'lens', false, !el.closest('.astra'))
  },
  unmounted(el) {
    el.removeEventListener('pointermove', reflect)
    detach(el)
  },
}

// Native controls inside Vue, React and body portals share one live lens.
let active: HTMLElement | null = null
let glowTarget: HTMLElement | null = null
let glowRaf = 0
let lastPointer: PointerEvent | null = null

const BUTTON = 'button:not(.maple-avatar-button, [data-no-glass]), input:is([type="button"], [type="submit"], [type="reset"]), [role="button"], a:is(.VPButton, .hero-action, .about-button, .portfolio-button, .service-notice-back, .primary-action, .fuwari-post-card__cta, .new-post-btn, .celebration-entry, .btn-primary, .btn-secondary, .astra .portal, .astra .guide, .astra .actions a)'
const GLOW_SELECTOR = BUTTON + ', .giscus-actual-comments'
const MENU = '.VPMenu, .VPLocalNavOutlineDropdown .items, .VPNavScreen > .container'

function flushGlow() {
  glowRaf = 0
  if (!glowTarget || !lastPointer || !glowTarget.isConnected) return
  positionGlow(glowTarget, lastPointer)
}

function positionGlow(target: HTMLElement, event: PointerEvent) {
  const rect = target.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const x = Math.max(0, Math.min(100, (event.clientX - rect.left) / rect.width * 100))
  const y = Math.max(0, Math.min(100, (event.clientY - rect.top) / rect.height * 100))
  target.style.setProperty('--lg-mx', x.toFixed(1) + '%')
  target.style.setProperty('--lg-my', y.toFixed(1) + '%')
}

export function useButtonGlass() {
  function update(event?: Event) {
    const target = event?.target
    const el = target instanceof Element ? target : null
    const button = el?.closest<HTMLElement>(BUTTON)
    // On menus the lens follows the panel, not the entire navigation hit area.
    const surface = el?.closest<HTMLElement>(MENU) ?? (
      button && !button.matches('.lg-glass, :disabled, [aria-disabled="true"]') &&
      !button.closest('.astra, .VPNav, .VPLocalNav, .fuwari-sidebar, .fuwari-widget, .fuwari-post-meta, .maple-search-history-panel, .lg-track, .pure-liquid-seg, [data-liquid-glass]')
        ? button : null
    )
    if (surface === active) return
    if (active) detach(active)
    active = surface
    if (surface) void attach(surface, surface === button, true)
  }
  let touched: HTMLElement | null = null
  function endTouch(event?: PointerEvent) {
    if (!touched || (event && !event.isPrimary)) return
    touched.removeAttribute('data-hb-touch')
    touched.style.removeProperty('--lg-mx')
    touched.style.removeProperty('--lg-my')
    touched = null
  }
  const endTouchOnBlur = () => endTouch()
  function trackGlow(event: PointerEvent) {
    const touch = event.pointerType === 'touch'
    if (!event.isPrimary || (touch ? event.type !== 'pointerdown' : event.type !== 'pointermove')) return
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>(GLOW_SELECTOR) : null
    if (!target || target.matches(':disabled') || target.closest('.maple-search-history-panel, .fuwari-widget, .lg-track, .pure-liquid-seg')) {
      glowTarget = null
      return
    }
    if (touch) {
      endTouch()
      if (glowTarget === target) clearGlow()
      touched = target
      target.setAttribute('data-hb-touch', '')
      positionGlow(target, event)
      return
    }
    glowTarget = target
    lastPointer = event
    if (!glowRaf) glowRaf = requestAnimationFrame(flushGlow)
  }
  function clearGlow() {
    if (glowRaf) cancelAnimationFrame(glowRaf)
    glowRaf = 0
    glowTarget = null
    lastPointer = null
  }
  onMounted(() => {
    document.addEventListener('pointerover', update, true)
    document.addEventListener('focusin', update, true)
    document.addEventListener('pointerdown', update, true)
    document.addEventListener('pointerdown', trackGlow, { passive: true, capture: true })
    window.addEventListener('blur', endTouchOnBlur)
    document.addEventListener('pointerup', endTouch, true)
    document.addEventListener('pointercancel', endTouch, true)
    document.addEventListener('pointermove', trackGlow, { passive: true, capture: true })
    document.addEventListener('pointerleave', clearGlow, true)
  })
  onUnmounted(() => {
    document.removeEventListener('pointerover', update, true)
    document.removeEventListener('focusin', update, true)
    document.removeEventListener('pointerdown', update, true)
    document.removeEventListener('pointerdown', trackGlow, true)
    window.removeEventListener('blur', endTouchOnBlur)
    document.removeEventListener('pointerup', endTouch, true)
    document.removeEventListener('pointercancel', endTouch, true)
    endTouch()
    document.removeEventListener('pointermove', trackGlow, true)
    document.removeEventListener('pointerleave', clearGlow, true)
    clearGlow()
    update()
  })
}
