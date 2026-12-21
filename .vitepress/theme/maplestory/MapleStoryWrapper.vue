<template>
  <div id="maplestory-root"></div>
</template>

<script setup>
import { onMounted, onBeforeUnmount } from 'vue'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'

let root = null
let readyObserver = null
let navSearchObserver = null
const navSearchOriginals = new Map()

function focusCharacterSearch() {
  const input = document.querySelector('#maplestory-root .maple-character-search-input')
  if (!input) return

  input.focus({ preventScroll: true })
  input.select()
  input.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

function handleMapleNavSearchClick(event) {
  const target = event.target instanceof Element
    ? event.target.closest('.VPNavBarSearchButton')
    : null
  if (!target) return

  event.preventDefault()
  event.stopPropagation()
  event.stopImmediatePropagation()
  focusCharacterSearch()
}

function handleMapleNavSearchShortcut(event) {
  const target = event.target
  const isEditing = target instanceof HTMLElement && (
    target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)
  )
  const isCommandK = (event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k'
  const isSlash = event.key === '/' && !isEditing && !event.ctrlKey && !event.metaKey && !event.altKey
  if (!isCommandK && !isSlash) return

  event.preventDefault()
  event.stopPropagation()
  event.stopImmediatePropagation()
  focusCharacterSearch()
}

function syncMapleNavSearch() {
  const isDesktop = window.innerWidth >= 768

  document.querySelectorAll('.VPNavBarSearchButton').forEach((button) => {
    const placeholder = button.querySelector('.text')
    if (!placeholder) return

    if (!navSearchOriginals.has(button)) {
      navSearchOriginals.set(button, {
        placeholder,
        text: placeholder.textContent,
        ariaLabel: button.getAttribute('aria-label'),
        title: button.getAttribute('title')
      })
    }

    if (!isDesktop) {
      const original = navSearchOriginals.get(button)
      button.classList.remove('maple-character-nav-search')
      // This function also runs from a MutationObserver watching the nav.
      // Avoid replacing the same text node repeatedly, otherwise a docked
      // DevTools window can cross the mobile breakpoint and create an endless
      // observer -> textContent -> observer loop.
      if (placeholder.textContent !== original.text) placeholder.textContent = original.text
      button.setAttribute('aria-label', '搜尋新楓之谷角色')
      button.setAttribute('title', '搜尋新楓之谷角色')
      return
    }

    button.classList.add('maple-character-nav-search')
    button.setAttribute('aria-label', '搜尋新楓之谷角色')
    button.setAttribute('title', '搜尋新楓之谷角色')
    if (placeholder.textContent !== '搜尋角色') placeholder.textContent = '搜尋角色'
  })
}

function restoreMapleNavSearchButton(button) {
  const original = navSearchOriginals.get(button)
  button.classList.remove('maple-character-nav-search')
  if (!original) return

  original.placeholder.textContent = original.text
  if (original.ariaLabel === null) button.removeAttribute('aria-label')
  else button.setAttribute('aria-label', original.ariaLabel)
  if (original.title === null) button.removeAttribute('title')
  else button.setAttribute('title', original.title)
  navSearchOriginals.delete(button)
}

function syncMapleNavContrast() {
  document.body.classList.toggle('maple-nav-over-hero', window.scrollY < 96)
}

function announceReady(container) {
  if (!container.firstElementChild) return false

  window.dispatchEvent(new CustomEvent('holybear-route-loading-finish'))
  return true
}

onMounted(() => {
  const container = document.getElementById('maplestory-root')
  if (container) {
    root = ReactDOM.createRoot(container)
    root.render(React.createElement(App))

    readyObserver = new MutationObserver(() => {
      if (announceReady(container)) {
        readyObserver?.disconnect()
        readyObserver = null
      }
    })
    readyObserver.observe(container, { childList: true })

    requestAnimationFrame(() => {
      if (announceReady(container)) {
        readyObserver?.disconnect()
        readyObserver = null
      }
    })
  }

  syncMapleNavSearch()
  syncMapleNavContrast()
  navSearchObserver = new MutationObserver(syncMapleNavSearch)
  navSearchObserver.observe(document.querySelector('.VPNav') || document.body, {
    childList: true,
    subtree: true,
    characterData: true
  })
  document.addEventListener('click', handleMapleNavSearchClick, true)
  window.addEventListener('keydown', handleMapleNavSearchShortcut, true)
  window.addEventListener('scroll', syncMapleNavContrast, { passive: true })
  window.addEventListener('resize', syncMapleNavSearch, { passive: true })
})

onBeforeUnmount(() => {
  readyObserver?.disconnect()
  readyObserver = null
  if (root) {
    root.unmount()
  }


  navSearchObserver?.disconnect()
  navSearchObserver = null
  document.removeEventListener('click', handleMapleNavSearchClick, true)
  window.removeEventListener('keydown', handleMapleNavSearchShortcut, true)
  window.removeEventListener('scroll', syncMapleNavContrast)
  window.removeEventListener('resize', syncMapleNavSearch)
  document.body.classList.remove('maple-nav-over-hero')

  navSearchOriginals.forEach((original, button) => {
    restoreMapleNavSearchButton(button)
  })
  navSearchOriginals.clear()
})
</script>

<style scoped>
#maplestory-root {
  width: 100%;
  min-height: 500px;
}
</style>

<style>
/* Content slots stay responsive; their wrapper only caps the available width. */
#maplestory-root .maple-manual-ad-inline {
  width: min(672px, calc(100% - 48px));
  margin: 0 auto 16px;
}

#maplestory-root .maple-manual-ad-below-ticker {
  margin-bottom: 0;
}

#maplestory-root .maple-manual-ad-inline ins.adsbygoogle {
  display: block !important;
  width: 100% !important;
  height: 90px !important;
  margin-inline: auto !important;
  max-width: 100% !important;
}

#maplestory-root .maple-manual-ad-inline.maple-manual-ad-bottom {
  width: min(1200px, calc(100% - 48px));
  margin: 0 auto 16px;
}

/* Keep pending footer ads measurable for AdSense without reserving empty space.
   Both filled ads and Google's related-topic replacement occupy normal flow,
   so the footer follows all visible content, including unfill-optimized units. */
#maplestory-root .maple-manual-ad-bottom:not(:has(ins.adsbygoogle:is([data-ad-status="filled"], [data-ad-status="unfill-optimized"]))) {
  margin-bottom: 0;
}

#maplestory-root .maple-manual-ad-bottom .maple-manual-ad {
  position: relative;
}

#maplestory-root .maple-manual-ad-bottom .adsense-slot:not(:has(ins.adsbygoogle:is([data-ad-status="filled"], [data-ad-status="unfill-optimized"]))) {
  position: absolute;
  top: 0;
  inset-inline: 0;
  pointer-events: none;
}

#maplestory-root .maple-manual-ad-bottom .maple-container-responsive-ad {
  width: 100%;
}

#maplestory-root .maple-manual-ad-bottom .maple-container-responsive-ad > .maple-manual-ad {
  width: min(672px, 100%);
  margin-inline: auto;
}

#maplestory-root .maple-manual-ad-bottom .maple-container-responsive-ad > .maple-manual-ad-fixed {
  width: 1200px;
  max-width: none;
}

@media (min-width: 768px) {
  #maplestory-root .maple-manual-ad-below-ticker ins.adsbygoogle[data-ad-slot="3168472787"] {
    display: inline-block !important;
    width: 672px !important;
    height: 90px !important;
  }
}

.maple-side-ad ins.adsbygoogle[data-ad-slot="6772761597"],
.maple-side-ad ins.adsbygoogle[data-ad-slot="5459679922"] {
  display: inline-block !important;
  width: 160px !important;
  height: 600px !important;
  max-width: none !important;
}

.maple-side-ad--left .adsense-slot { text-align: right; }
.maple-side-ad--right .adsense-slot { text-align: left; }

#maplestory-root .maple-manual-ad-bottom ins.adsbygoogle[data-ad-slot="4058882622"] {
  display: inline-block !important;
  width: 1200px !important;
  height: 90px !important;
  max-width: none !important;
}

#maplestory-root .maple-manual-ad-inline .adsense-slot { margin: 0; }

@media (max-width: 767px) {
  #maplestory-root .maple-manual-ad-inline ins.adsbygoogle[data-ad-format="horizontal"] {
    height: 60px !important;
  }
}

@media (max-width: 480px) {
  #maplestory-root .maple-manual-ad-inline ins.adsbygoogle[data-ad-format="horizontal"] {
    height: 50px !important;
  }
}

@media (max-width: 767px) {
  #maplestory-root .maple-manual-ad-inline,
  #maplestory-root .maple-manual-ad-inline.maple-manual-ad-bottom {
    box-sizing: border-box;
    width: 100%;
    max-width: 100%;
    padding-inline: 24px;
  }

  #maplestory-root .maple-manual-ad-inline .maple-manual-ad,
  #maplestory-root .maple-manual-ad-inline .maple-container-responsive-ad,
  #maplestory-root .maple-manual-ad-inline .adsense-slot {
    box-sizing: border-box;
    width: 100%;
    max-width: 100%;
    min-width: 0;
  }

  #maplestory-root .maple-manual-ad-inline ins.adsbygoogle[data-ad-format="horizontal"] {
    box-sizing: border-box !important;
    display: block !important;
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    margin-inline: 0 !important;
  }
}

/* Collapse manual ad containers when Google reports an empty slot or the loader fails. */
#maplestory-root .maple-manual-ad ins.adsbygoogle[data-ad-status="unfilled"],
#maplestory-root .maple-manual-ad ins.adsbygoogle[data-adsense-load-status="failed"],
.maple-side-ads-overlay .maple-manual-ad ins.adsbygoogle[data-ad-status="unfilled"] {
  display: none !important;
}

#maplestory-root .maple-manual-ad:has(ins.adsbygoogle[data-ad-status="unfilled"], ins.adsbygoogle[data-adsense-load-status="failed"]),
.maple-side-ads-overlay .maple-manual-ad:has(ins.adsbygoogle[data-ad-status="unfilled"], ins.adsbygoogle[data-adsense-load-status="failed"]),
#maplestory-root .maple-manual-ad-inline:has(ins.adsbygoogle[data-ad-status="unfilled"], ins.adsbygoogle[data-adsense-load-status="failed"]),
.maple-side-ads-overlay .maple-side-ad:has(ins.adsbygoogle[data-ad-status="unfilled"], ins.adsbygoogle[data-adsense-load-status="failed"]) {
  display: none !important;
}

.maple-side-ads-overlay {
  position: fixed;
  inset: 0;
  z-index: 15;
  pointer-events: none;
}

.maple-side-ads-frame {
  position: absolute;
  inset: 0;
  width: 100%;
  max-width: 1600px;
  margin-inline: auto;
  pointer-events: none;
}

.maple-side-ad {
  position: absolute;
  top: 50%;
  width: var(--maple-side-width);
  max-width: 300px;
  transform: translateY(-50%);
  pointer-events: auto;
}

.maple-side-ad--left {
  right: calc(100% + 10px);
}

.maple-side-ad--right {
  left: calc(100% + 10px);
}

.maple-side-ad .maple-manual-ad,
.maple-side-ad .adsense-slot {
  width: 100%;
  min-width: 0;
  margin: 0;
}

.maple-side-ad ins.adsbygoogle {
  max-width: 100% !important;
}

/* MapleStory tool: transparent navigation at the top, glass surface after scrolling. */
#maplestory-root .maple-character-details {
  content-visibility: auto;
  contain-intrinsic-size: auto 3200px;
}

#maplestory-root .maple-growth-history {
  content-visibility: auto;
  contain-intrinsic-size: auto 1000px;
}

#maplestory-root .maple-growth-chart,
#maplestory-root .maple-growth-chart .recharts-wrapper,
#maplestory-root .maple-growth-chart .recharts-surface,
#maplestory-root .maple-growth-chart *:focus {
  outline: none !important;
}

body:has(#maplestory-root) .VPNav {
  --hb-nav-hover-color: #67e8f9;
  background: transparent !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

body:has(#maplestory-root) .VPNavBar.top,
body:has(#maplestory-root) .VPNavBar.top > .wrapper,
body:has(#maplestory-root) .VPNavBar.top > .container,
body:has(#maplestory-root) .VPNavBar.top .content,
body:has(#maplestory-root) .VPNavBar.top .content-body {
  background: transparent !important;
  background-image: none !important;
  border-color: transparent !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

/* In dark mode the top navigation always needs light text. */
html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBar .VPNavBarTitle .title,
html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBar .VPNavBarTitle .title *,
html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBar .VPNavBarMenuLink,
html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBar .VPNavBarMenuLink *,
html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBar .VPNavBarMenuGroup > .button,
html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBar .VPNavBarMenuGroup > .button *,
html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBar .VPNavBarTranslations > .button,
html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBar .VPNavBarTranslations > .button *,
html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBar .VPSocialLink {
  color: rgba(255, 255, 255, 0.9) !important;
  text-shadow: 0 1px 5px rgba(0, 0, 0, 0.42);
}

/* Visual fallback while VitePress is reconciling its desktop search button DOM. */
@media (min-width: 768px) {
  body:has(#maplestory-root) .VPNavBarSearchButton .text {
    font-size: 0 !important;
  }

  body:has(#maplestory-root) .VPNavBarSearchButton .text::after {
    content: '搜尋角色';
    font-size: 12px;
  }
}

@media (max-width: 767px) {
  html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBarSearchButton,
  html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBarSearchButton .vpi-search,
  html:not(.dark) body.maple-nav-over-hero:is(.theme-coretower, .theme-gravityfield):has(#maplestory-root) .VPNavBarSearchButton,
  html:not(.dark) body.maple-nav-over-hero:is(.theme-coretower, .theme-gravityfield):has(#maplestory-root) .VPNavBarSearchButton .vpi-search {
    color: rgba(255, 255, 255, 0.94) !important;
  }

  html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBarHamburger .top,
  html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBarHamburger .middle,
  html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBarHamburger .bottom,
  html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBarHamburger.active:hover .top,
  html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBarHamburger.active:hover .middle,
  html.dark body.maple-nav-over-hero:has(#maplestory-root) .VPNavBarHamburger.active:hover .bottom,
  html:not(.dark) body.maple-nav-over-hero:is(.theme-coretower, .theme-gravityfield):has(#maplestory-root) .VPNavBarHamburger .top,
  html:not(.dark) body.maple-nav-over-hero:is(.theme-coretower, .theme-gravityfield):has(#maplestory-root) .VPNavBarHamburger .middle,
  html:not(.dark) body.maple-nav-over-hero:is(.theme-coretower, .theme-gravityfield):has(#maplestory-root) .VPNavBarHamburger .bottom,
  html:not(.dark) body.maple-nav-over-hero:is(.theme-coretower, .theme-gravityfield):has(#maplestory-root) .VPNavBarHamburger.active:hover .top,
  html:not(.dark) body.maple-nav-over-hero:is(.theme-coretower, .theme-gravityfield):has(#maplestory-root) .VPNavBarHamburger.active:hover .middle,
  html:not(.dark) body.maple-nav-over-hero:is(.theme-coretower, .theme-gravityfield):has(#maplestory-root) .VPNavBarHamburger.active:hover .bottom {
    background-color: rgba(255, 255, 255, 0.94) !important;
  }
}

html:not(.dark) body:has(#maplestory-root) .VPNavBar:not(.top) {
  background: rgba(255, 255, 255, 0.68) !important;
  border-bottom-color: rgba(15, 23, 42, 0.1) !important;
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.12) !important;
  -webkit-backdrop-filter: blur(20px) saturate(150%) !important;
  backdrop-filter: blur(20px) saturate(150%) !important;
}

html.dark body:has(#maplestory-root) .VPNavBar:not(.top) {
  background: rgba(6, 13, 16, 0.76) !important;
  border-bottom-color: rgba(255, 255, 255, 0.1) !important;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.28) !important;
  -webkit-backdrop-filter: blur(20px) saturate(150%) !important;
  backdrop-filter: blur(20px) saturate(150%) !important;
}

body:has(#maplestory-root) .VPNavBar:not(.top) > .wrapper,
body:has(#maplestory-root) .VPNavBar:not(.top) > .container,
body:has(#maplestory-root) .VPNavBar:not(.top) .content,
body:has(#maplestory-root) .VPNavBar:not(.top) .content-body {
  background: transparent !important;
  background-image: none !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

/* MapleStory tool: dedicated light palette for its React/Tailwind interface. */

html:not(.dark) body:has(#maplestory-root) .VPFooter,
html:not(.dark) body:has(#maplestory-root) .VPFooter a {
  color: #526b78 !important;
  text-shadow: none;
}

html:not(.dark) #maplestory-root {
  --maple-light-surface: rgba(249, 253, 255, 0.9);
  --maple-light-surface-strong: rgba(255, 255, 255, 0.96);
  --maple-light-surface-soft: rgba(230, 244, 248, 0.78);
  --maple-light-border: rgba(36, 94, 112, 0.2);
  --maple-light-border-strong: rgba(36, 94, 112, 0.3);
  --maple-light-text: #173746;
  --maple-light-text-strong: #082936;
  --maple-light-text-muted: #526b78;
}

html:not(.dark) #maplestory-root > div {
  color: var(--maple-light-text);
  background: transparent;
}

html:not(.dark) #maplestory-root [class~="bg-[#0a0c10]"],
html:not(.dark) #maplestory-root [class~="bg-[#0d1117]"],
html:not(.dark) #maplestory-root [class~="bg-[#0e141e]"],
html:not(.dark) #maplestory-root [class~="bg-[#11151b]"],
html:not(.dark) #maplestory-root [class~="bg-[#15171c]"],
html:not(.dark) #maplestory-root [class~="bg-[#161b22]"],
html:not(.dark) #maplestory-root [class~="bg-[#1a1d24]"],
html:not(.dark) #maplestory-root [class~="bg-[#1a1d24]/90"],
html:not(.dark) #maplestory-root [class~="bg-[#1a1d24]/95"],
html:not(.dark) #maplestory-root [class~="bg-slate-950"],
html:not(.dark) #maplestory-root [class~="bg-slate-950/40"],
html:not(.dark) #maplestory-root [class~="bg-slate-950/50"],
html:not(.dark) #maplestory-root [class~="bg-slate-900"],
html:not(.dark) #maplestory-root [class~="bg-slate-900/30"],
html:not(.dark) #maplestory-root [class~="bg-slate-900/40"],
html:not(.dark) #maplestory-root [class~="bg-slate-900/50"],
html:not(.dark) #maplestory-root [class~="bg-slate-900/60"],
html:not(.dark) #maplestory-root [class~="bg-slate-900/80"] {
  background-color: var(--maple-light-surface) !important;
}

html:not(.dark) #maplestory-root [class~="bg-[#0d1117]/50"],
html:not(.dark) #maplestory-root [class~="bg-[#0d1117]/80"],
html:not(.dark) #maplestory-root [class~="bg-slate-800"],
html:not(.dark) #maplestory-root [class~="bg-slate-800/50"],
html:not(.dark) #maplestory-root [class~="bg-slate-700"],
html:not(.dark) #maplestory-root [class~="bg-slate-700/50"] {
  background-color: var(--maple-light-surface-soft) !important;
}

html:not(.dark) #maplestory-root [class~="text-white"],
html:not(.dark) #maplestory-root [class~="text-slate-100"],
html:not(.dark) #maplestory-root [class~="text-slate-200"] {
  color: var(--maple-light-text-strong) !important;
}

#maplestory-root .maple-maintenance-heading {
  display: block !important;
  visibility: visible !important;
  opacity: 1 !important;
  color: #f1f5f9 !important;
  line-height: 1.25;
}

html:not(.dark) #maplestory-root .maple-maintenance-heading {
  color: var(--maple-light-text-strong) !important;
}

html:not(.dark) #maplestory-root .maple-maintenance-card {
  color: var(--maple-light-text);
  background: rgba(249, 253, 255, 0.9) !important;
  border-color: rgba(36, 94, 112, 0.28) !important;
  box-shadow: 0 20px 50px rgba(35, 76, 94, 0.18) !important;
}

html:not(.dark) #maplestory-root .maple-maintenance-icon {
  color: #9a6400 !important;
  background: rgba(245, 158, 11, 0.13) !important;
  border-color: rgba(180, 111, 0, 0.32) !important;
  box-shadow: 0 8px 20px rgba(180, 111, 0, 0.12) !important;
}

html:not(.dark) #maplestory-root .maple-maintenance-copy {
  color: var(--maple-light-text-muted) !important;
}

html:not(.dark) #maplestory-root .maple-service-notice {
  color: var(--maple-light-text);
  background: rgba(244, 251, 253, 0.92) !important;
  border-color: rgba(28, 124, 147, 0.25) !important;
  box-shadow: 0 12px 32px rgba(35, 76, 94, 0.12) !important;
}

html:not(.dark) #maplestory-root .maple-service-notice h2 {
  color: #0e7490 !important;
}

html:not(.dark) #maplestory-root .maple-service-notice p {
  color: var(--maple-light-text-muted) !important;
}

html:not(.dark) #maplestory-root [class~="text-slate-300"] {
  color: var(--maple-light-text) !important;
}

html:not(.dark) #maplestory-root [class~="text-slate-400"],
html:not(.dark) #maplestory-root [class~="text-[#B8BFC5]"] {
  color: var(--maple-light-text-muted) !important;
}

html:not(.dark) #maplestory-root [class~="text-slate-500"],
html:not(.dark) #maplestory-root [class~="text-slate-600"] {
  color: #657d89 !important;
}

html:not(.dark) #maplestory-root [class~="text-indigo-300"],
html:not(.dark) #maplestory-root [class~="text-indigo-400"],
html:not(.dark) #maplestory-root [class~="text-indigo-500"] {
  color: #5145cd !important;
}

html:not(.dark) #maplestory-root [class~="text-purple-300"],
html:not(.dark) #maplestory-root [class~="text-purple-400"] {
  color: #7a3db8 !important;
}

html:not(.dark) #maplestory-root [class~="text-cyan-400"],
html:not(.dark) #maplestory-root [class~="text-sky-300"],
html:not(.dark) #maplestory-root [class~="text-sky-400"] {
  color: #087f94 !important;
}

html:not(.dark) #maplestory-root [class~="text-green-300"],
html:not(.dark) #maplestory-root [class~="text-green-400"],
html:not(.dark) #maplestory-root [class~="text-emerald-300"],
html:not(.dark) #maplestory-root [class~="text-emerald-400"] {
  color: #087a4b !important;
}

html:not(.dark) #maplestory-root [class~="text-yellow-300"],
html:not(.dark) #maplestory-root [class~="text-yellow-400"],
html:not(.dark) #maplestory-root [class~="text-yellow-500"],
html:not(.dark) #maplestory-root [class~="text-yellow-500/80"],
html:not(.dark) #maplestory-root [class~="text-amber-200"],
html:not(.dark) #maplestory-root [class~="text-amber-400"],
html:not(.dark) #maplestory-root [class~="text-amber-400/80"],
html:not(.dark) #maplestory-root [class~="text-amber-500"] {
  color: #9a6400 !important;
}

html:not(.dark) #maplestory-root [class~="text-orange-300"],
html:not(.dark) #maplestory-root [class~="text-orange-400"],
html:not(.dark) #maplestory-root [class~="text-orange-500"] {
  color: #b34b0c !important;
}

html:not(.dark) #maplestory-root [class~="text-red-300"],
html:not(.dark) #maplestory-root [class~="text-red-400"],
html:not(.dark) #maplestory-root [class~="text-red-500"] {
  color: #c22f3f !important;
}

/* Keep the exported card colors stable while giving the modal shell a true
   light treatment. The preview canvas stays dark so its transparent edge is visible. */
html:not(.dark) #maplestory-root .maple-character-share-card [class~="text-white"] {
  color: #ffffff !important;
}

html:not(.dark) #maplestory-root .maple-character-share-card [class~="text-slate-200"] {
  color: #e2e8f0 !important;
}

html:not(.dark) #maplestory-root .maple-character-share-card [class~="text-slate-300"] {
  color: #cbd5e1 !important;
}

html:not(.dark) #maplestory-root .maple-character-share-card [class~="text-amber-200"] {
  color: #fde68a !important;
}

html:not(.dark) #maplestory-root .maple-character-card-modal {
  color: #0f172a !important;
  background: #f8fafc !important;
  border-color: #cbd5e1 !important;
}

html:not(.dark) #maplestory-root .maple-character-card-modal-header,
html:not(.dark) #maplestory-root .maple-character-card-modal-footer {
  border-color: #e2e8f0 !important;
}

html:not(.dark) #maplestory-root .maple-character-card-modal-body {
  background: #f1f5f9 !important;
}

html:not(.dark) #maplestory-root .maple-character-card-modal-footer {
  background: #ffffff !important;
}

html:not(.dark) #maplestory-root .maple-character-card-modal-title {
  color: #0f172a !important;
}

html:not(.dark) #maplestory-root .maple-character-card-button,
html:not(.dark) #maplestory-root .maple-character-card-download,
html:not(.dark) #maplestory-root .maple-character-card-qr-toggle {
  color: #ffffff !important;
  -webkit-text-fill-color: #ffffff !important;
}

html:not(.dark) #maplestory-root .maple-character-card-button svg,
html:not(.dark) #maplestory-root .maple-character-card-download svg,
html:not(.dark) #maplestory-root .maple-character-card-qr-toggle svg {
  color: #ffffff !important;
  stroke: #ffffff !important;
}

html:not(.dark) #maplestory-root .maple-character-card-modal-title svg {
  color: #0891b2 !important;
}

html:not(.dark) #maplestory-root .maple-character-card-modal-subtitle {
  color: #64748b !important;
}

html:not(.dark) #maplestory-root .maple-character-card-modal-close {
  color: #64748b !important;
}

html:not(.dark) #maplestory-root .maple-character-card-modal-close:hover {
  color: #0f172a !important;
  background: #e2e8f0 !important;
}

html:not(.dark) #maplestory-root .maple-character-card-qr-toggle {
  background: #334155 !important;
  border-color: #475569 !important;
}

html:not(.dark) #maplestory-root .maple-character-card-qr-toggle[aria-checked="true"] {
  background: #0891b2 !important;
  border-color: #22d3ee !important;
}

html:not(.dark) #maplestory-root [class~="border-[#1f242e]"],
html:not(.dark) #maplestory-root [class~="border-slate-600"],
html:not(.dark) #maplestory-root [class~="border-slate-700"],
html:not(.dark) #maplestory-root [class~="border-slate-700/50"],
html:not(.dark) #maplestory-root [class~="border-slate-700/80"],
html:not(.dark) #maplestory-root [class~="border-slate-800"],
html:not(.dark) #maplestory-root [class~="border-slate-800/30"],
html:not(.dark) #maplestory-root [class~="border-slate-800/50"],
html:not(.dark) #maplestory-root [class~="border-slate-800/70"],
html:not(.dark) #maplestory-root [class~="border-slate-900"] {
  border-color: var(--maple-light-border) !important;
}

html:not(.dark) #maplestory-root input,
html:not(.dark) #maplestory-root select,
html:not(.dark) #maplestory-root textarea {
  color: var(--maple-light-text-strong);
  background-color: var(--maple-light-surface-strong) !important;
  border-color: var(--maple-light-border-strong) !important;
  color-scheme: light;
}

html:not(.dark) #maplestory-root input::placeholder,
html:not(.dark) #maplestory-root textarea::placeholder {
  color: #7a909b !important;
}

html:not(.dark) #maplestory-root [class~="hover:bg-slate-700"]:hover,
html:not(.dark) #maplestory-root [class~="hover:bg-slate-700/80"]:hover,
html:not(.dark) #maplestory-root [class~="hover:bg-slate-800"]:hover,
html:not(.dark) #maplestory-root [class~="hover:bg-slate-800/70"]:hover,
html:not(.dark) #maplestory-root [class~="hover:bg-white/5"]:hover {
  background-color: rgba(0, 159, 187, 0.1) !important;
}

html:not(.dark) #maplestory-root [class~="hover:text-white"]:hover {
  color: #087f94 !important;
}

html:not(.dark) #maplestory-root [class~="shadow-lg"],
html:not(.dark) #maplestory-root [class~="shadow-xl"],
html:not(.dark) #maplestory-root [class~="shadow-2xl"] {
  --tw-shadow-color: rgba(35, 76, 94, 0.16);
}

#maplestory-root .maple-empty-state {
  width: min(100%, 30rem);
  color: #ffffff;
  background: transparent;
  border: 0;
  box-shadow: none;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}

#maplestory-root .maple-empty-state-icon {
  color: #7dd3fc;
  background: rgba(8, 47, 73, 0.74);
  border: 1px solid rgba(125, 211, 252, 0.28);
  box-shadow: inset 0 0 24px rgba(56, 189, 248, 0.08);
}

#maplestory-root .maple-empty-state h2 {
  color: #f8fafc !important;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.38);
}

#maplestory-root .maple-empty-state p {
  color: #d6e2e8 !important;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.34);
}

#maplestory-root .maple-ranking-panel {
  background: rgba(6, 18, 26, 0.58) !important;
  border-color: rgba(255, 255, 255, 0.14) !important;
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.2) !important;
  -webkit-backdrop-filter: blur(16px) saturate(140%) !important;
  backdrop-filter: blur(16px) saturate(140%) !important;
}

#maplestory-root .maple-ranking-panel [class~="text-slate-400"],
#maplestory-root .maple-ranking-panel [class~="text-slate-500"],
#maplestory-root .maple-ranking-panel [class~="text-slate-300"] {
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.3);
}

html:not(.dark) #maplestory-root .maple-ranking-query-card {
  color: #173746 !important;
  background: rgba(255, 255, 255, 0.42) !important;
  border-color: rgba(36, 94, 112, 0.38) !important;
}

html:not(.dark) #maplestory-root .maple-ranking-query-name {
  color: #173746 !important;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.7);
}

html:not(.dark) #maplestory-root .maple-ranking-query-meta {
  color: #486673 !important;
}

html:not(.dark) #maplestory-root .maple-ranking-podium-1 {
  border-color: rgba(180, 125, 0, 0.72) !important;
}

html:not(.dark) #maplestory-root .maple-ranking-podium-2 {
  border-color: rgba(78, 102, 116, 0.62) !important;
}

html:not(.dark) #maplestory-root .maple-ranking-podium-3 {
  border-color: rgba(184, 99, 22, 0.68) !important;
}

html:not(.dark) #maplestory-root .maple-ranking-panel [class~="text-slate-400"],
html:not(.dark) #maplestory-root .maple-ranking-panel [class~="text-slate-500"],
html:not(.dark) #maplestory-root .maple-ranking-panel [class~="text-slate-300"] {
  text-shadow: none !important;
}

#maplestory-root .maple-character-loading-text {
  color: #e2f3f8 !important;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.72);
}

#maplestory-root .maple-ranking-page-input,
#maplestory-root .maple-pagination-page-input {
  color: #e2e8f0 !important;
  background: transparent !important;
  border-color: rgba(203, 213, 225, 0.46) !important;
  box-shadow: none !important;
  color-scheme: dark;
}

#maplestory-root .maple-ranking-page-input:focus,
#maplestory-root .maple-pagination-page-input:focus {
  border-color: #818cf8 !important;
  box-shadow: 0 0 0 2px rgba(129, 140, 248, 0.18) !important;
}

#maplestory-root .maple-ranking-crown.is-gold {
  color: #facc15 !important;
  filter: drop-shadow(0 1px 4px rgba(250, 204, 21, 0.34));
}

#maplestory-root .maple-ranking-crown.is-silver {
  color: #cbd5e1 !important;
  filter: drop-shadow(0 1px 4px rgba(203, 213, 225, 0.28));
}

#maplestory-root .maple-ranking-crown.is-bronze {
  color: #d97706 !important;
  filter: drop-shadow(0 1px 4px rgba(217, 119, 6, 0.3));
}

#maplestory-root .maple-union-member-tooltip {
  color: #e2e8f0;
  background: rgba(8, 18, 28, 0.94);
  border-color: rgba(148, 163, 184, 0.34);
  -webkit-backdrop-filter: blur(14px) saturate(135%);
  backdrop-filter: blur(14px) saturate(135%);
}

#maplestory-root .maple-character-search-input,
#maplestory-root .maple-search-history-panel {
  background: rgba(6, 18, 26, 0.5) !important;
  border-color: rgba(255, 255, 255, 0.16) !important;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.18) !important;
  -webkit-backdrop-filter: blur(22px) saturate(150%) !important;
  backdrop-filter: blur(22px) saturate(150%) !important;
}

#maplestory-root .maple-search-leading-icon {
  z-index: 2;
  color: #7dd3fc !important;
  filter: drop-shadow(0 1px 4px rgba(0, 0, 0, 0.42));
  pointer-events: none;
}

#maplestory-root form:focus-within .maple-search-leading-icon {
  color: #bae6fd !important;
}

#maplestory-root .maple-date-control {
  padding: 6px 8px 6px 12px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 12px;
  background: rgba(6, 18, 26, 0.46);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16);
  -webkit-backdrop-filter: blur(22px) saturate(150%);
  backdrop-filter: blur(22px) saturate(150%);
}

#maplestory-root .maple-date-control input {
  background: rgba(10, 24, 34, 0.5) !important;
  border-color: rgba(255, 255, 255, 0.14) !important;
  box-shadow: none !important;
}

html:not(.dark) #maplestory-root .maple-empty-state {
  color: var(--maple-light-text);
}

html:not(.dark) #maplestory-root .maple-ranking-panel {
  background: rgba(249, 253, 255, 0.76) !important;
  border-color: rgba(36, 94, 112, 0.22) !important;
  box-shadow: 0 14px 36px rgba(35, 76, 94, 0.14) !important;
}

html:not(.dark) #maplestory-root .maple-character-loading-text {
  color: #082f3e !important;
  text-shadow: 0 1px 3px rgba(255, 255, 255, 0.78);
}

html:not(.dark) #maplestory-root .maple-ranking-page-input,
html:not(.dark) #maplestory-root .maple-pagination-page-input {
  color: #173746 !important;
  background: transparent !important;
  border-color: rgba(36, 94, 112, 0.38) !important;
  color-scheme: light;
}

html:not(.dark) #maplestory-root .maple-ranking-page-input:focus,
html:not(.dark) #maplestory-root .maple-pagination-page-input:focus {
  border-color: #087f94 !important;
  box-shadow: 0 0 0 2px rgba(8, 127, 148, 0.14) !important;
}

html:not(.dark) #maplestory-root .maple-ranking-crown.is-gold {
  color: #b77900 !important;
}

html:not(.dark) #maplestory-root .maple-ranking-crown.is-silver {
  color: #64748b !important;
}

html:not(.dark) #maplestory-root .maple-ranking-crown.is-bronze {
  color: #a65313 !important;
}

html:not(.dark) #maplestory-root .maple-character-search-input,
html:not(.dark) #maplestory-root .maple-search-history-panel {
  color: #173746 !important;
  background: rgba(249, 253, 255, 0.68) !important;
  border-color: rgba(36, 94, 112, 0.24) !important;
  box-shadow: 0 10px 28px rgba(35, 76, 94, 0.13) !important;
}

html:not(.dark) #maplestory-root .maple-character-search-input::placeholder {
  color: #365967 !important;
  opacity: 1;
}

html:not(.dark) #maplestory-root .maple-character-search-input + div button[type="submit"] {
  color: #365967 !important;
}

html:not(.dark) #maplestory-root .maple-search-leading-icon {
  color: #087f94 !important;
  filter: none;
}

html:not(.dark) #maplestory-root form:focus-within .maple-search-leading-icon {
  color: #05677a !important;
}

html:not(.dark) #maplestory-root .maple-date-control {
  color: #294b59 !important;
  background: rgba(249, 253, 255, 0.64);
  border-color: rgba(36, 94, 112, 0.22);
  box-shadow: 0 8px 24px rgba(35, 76, 94, 0.12);
  text-shadow: none !important;
}

html:not(.dark) #maplestory-root .maple-date-control input {
  color: #173746 !important;
  background: rgba(255, 255, 255, 0.62) !important;
  border-color: rgba(36, 94, 112, 0.2) !important;
}

html:not(.dark) #maplestory-root .maple-date-control > span {
  color: #082936 !important;
  font-weight: 600;
  text-shadow: none !important;
}

html:not(.dark) #maplestory-root .maple-empty-state-icon {
  color: #087f94;
  background: rgba(214, 241, 246, 0.82);
  border-color: rgba(8, 127, 148, 0.24);
  box-shadow: inset 0 0 24px rgba(8, 127, 148, 0.08);
}

html:not(.dark) #maplestory-root .maple-empty-state h2 {
  color: #031f2b !important;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.5);
}

html:not(.dark) #maplestory-root .maple-empty-state p {
  color: #0b3444 !important;
  font-weight: 500;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.48);
}

html:not(.dark) body:has(#maplestory-root) #maplestory-root .custom-vp-tip {
  color: #294b59 !important;
  background: rgba(249, 253, 255, 0.74) !important;
  border-left-color: #087f94 !important;
  box-shadow: 0 14px 36px rgba(35, 76, 94, 0.14) !important;
  -webkit-backdrop-filter: blur(24px) saturate(145%) !important;
  backdrop-filter: blur(24px) saturate(145%) !important;
}

html:not(.dark) body:has(#maplestory-root) #maplestory-root .custom-vp-tip .font-bold {
  color: #087f94 !important;
}

html:not(.dark) body:has(#maplestory-root) #maplestory-root .custom-vp-tip li,
html:not(.dark) body:has(#maplestory-root) #maplestory-root .custom-vp-tip form,
html:not(.dark) body:has(#maplestory-root) #maplestory-root .maple-pagination-controls button {
  color: #294b59 !important;
}

html:not(.dark) body:has(#maplestory-root) #maplestory-root .custom-vp-tip .font-mono {
  color: #365967 !important;
  font-weight: 600;
}

html:not(.dark) body:has(#maplestory-root) #maplestory-root .maple-pagination-controls button[type="submit"] {
  color: #ffffff !important;
  background: #087f94 !important;
}

html:not(.dark) body:is(.theme-coretower, .theme-gravityfield) #maplestory-root .maple-hero-title,
html body.theme-uponthesky #maplestory-root .maple-hero-title {
  color: #ffffff !important;
  text-shadow: 0 2px 9px rgba(0, 0, 0, 0.5);
}

html:not(.dark) body:is(.theme-coretower, .theme-gravityfield) #maplestory-root .maple-hero-subtitle,
html:not(.dark) body:is(.theme-coretower, .theme-gravityfield) #maplestory-root .maple-settings-button,
html body.theme-uponthesky #maplestory-root .maple-hero-subtitle,
html body.theme-uponthesky #maplestory-root .maple-settings-button {
  color: rgba(255, 255, 255, 0.82) !important;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.48);
}

html:not(.dark) body:not(.theme-coretower):not(.theme-gravityfield):not(.theme-uponthesky):not(.theme-halloween) #maplestory-root .maple-hero-title {
  color: #173746 !important;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.62);
}

html:not(.dark) body:not(.theme-coretower):not(.theme-gravityfield):not(.theme-uponthesky):not(.theme-halloween) #maplestory-root .maple-hero-subtitle,
html:not(.dark) body:not(.theme-coretower):not(.theme-gravityfield):not(.theme-uponthesky):not(.theme-halloween) #maplestory-root .maple-settings-button {
  color: #526b78 !important;
  text-shadow: none;
}

html body.theme-halloween #maplestory-root .maple-hero-title {
  color: #ff5722 !important;
  text-shadow: 0 2px 7px rgba(0, 0, 0, 0.72);
}

html body.theme-halloween #maplestory-root .maple-hero-subtitle,
html body.theme-halloween #maplestory-root .maple-settings-button {
  color: #ffcc80 !important;
  text-shadow: 0 1px 5px rgba(0, 0, 0, 0.68);
}

/* The maintenance header sits above the light-mode maintenance card. Keep its
   title readable even though the React markup still carries the shared
   text-white utility used by the normal analysis hero. */
html:not(.dark) #maplestory-root .maple-maintenance-brand .maple-hero-title {
  color: #173746 !important;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.62) !important;
}

html:not(.dark) #maplestory-root .maple-hero-brand .maple-hero-title {
  color: #173746 !important;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.62) !important;
}

/* These headers sit directly on the dark Core Tower and Gravity Field artwork. */
html:not(.dark) body:is(.theme-coretower, .theme-gravityfield) #maplestory-root .maple-maintenance-brand .maple-hero-title,
html body.theme-uponthesky #maplestory-root .maple-maintenance-brand .maple-hero-title {
  color: #ffffff !important;
  text-shadow: 0 2px 9px rgba(0, 0, 0, 0.5) !important;
}

html:not(.dark) body:is(.theme-coretower, .theme-gravityfield) #maplestory-root .maple-hero-brand .maple-hero-title,
html body.theme-uponthesky #maplestory-root .maple-hero-brand .maple-hero-title {
  color: #ffffff !important;
  text-shadow: 0 2px 9px rgba(0, 0, 0, 0.5) !important;
}

html:not(.dark) #maplestory-root .maple-ranking-go-button {
  color: #ffffff !important;
  background: #087f94 !important;
  border-color: #087f94 !important;
}

html:not(.dark) #maplestory-root .maple-ranking-go-button:hover {
  color: #ffffff !important;
  background: #056f82 !important;
  border-color: #056f82 !important;
}



/* 裝備 Tooltip 使用遊戲內的深色視窗素材；淺色網站主題也沿用同一套
   深色模式文字色，避免全站淺色 token 把文字改成低對比的淺色面板配色。 */
html:not(.dark) #maplestory-root .maple-equipment-tooltip,
html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-white"] {
  color: #ffffff !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-slate-200"] {
  color: #e2e8f0 !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-slate-300"] {
  color: #cbd5e1 !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-slate-400"] {
  color: #94a3b8 !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-[#B8BFC5]"] {
  color: #b8bfc5 !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-slate-500"] {
  color: #64748b !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-slate-700"] {
  color: #334155 !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-[#b7b5ff]"] {
  color: #b7b5ff !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-[#F0D38A]"] {
  color: #f0d38a !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-[#2e353d]"] {
  color: #2e353d !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-indigo-300"] {
  color: #a5b4fc !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-blue-400"] {
  color: #60a5fa !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-purple-400"] {
  color: #c084fc !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-green-400"] {
  color: #4ade80 !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-yellow-400"] {
  color: #facc15 !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-orange-300"] {
  color: #fdba74 !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-orange-400"] {
  color: #fb923c !important;
}

html:not(.dark) #maplestory-root .maple-equipment-tooltip [class~="text-red-400"] {
  color: #f87171 !important;
}

/* 拼圖彈窗依網站實際主題切換，避免作業系統深色偏好覆蓋手動淺色模式。 */
html:not(.dark) #maplestory-root .maple-puzzle-board {
  color: #172033 !important;
  background: rgba(255, 255, 255, 0.98) !important;
  border-color: #cbd5e1 !important;
  box-shadow: 0 18px 45px rgba(15, 23, 42, 0.2) !important;
}

html:not(.dark) #maplestory-root .maple-puzzle-board-title {
  color: #172033 !important;
}

html:not(.dark) #maplestory-root .maple-puzzle-board-close,
html:not(.dark) #maplestory-root .maple-puzzle-board-hint {
  color: #526176 !important;
}

html:not(.dark) #maplestory-root .maple-puzzle-board-close:hover {
  color: #172033 !important;
  background: #f1f5f9 !important;
  border-color: #cbd5e1 !important;
}

html:not(.dark) #maplestory-root .maple-recent-login-tooltip {
  background: rgba(255, 255, 255, 0.96) !important;
  box-shadow: 0 8px 22px rgba(35, 76, 94, 0.16) !important;
}

html:not(.dark) #maplestory-root .maple-recent-login-tooltip[class~="text-emerald-300"] {
  color: #087a4b !important;
  border-color: rgba(8, 122, 75, 0.35) !important;
}

html:not(.dark) #maplestory-root .maple-recent-login-tooltip[class~="text-red-300"] {
  color: #c22f3f !important;
  border-color: rgba(194, 47, 63, 0.35) !important;
}

html:not(.dark) #maplestory-root .maple-best-combat-power-tooltip {
  color: var(--maple-light-text) !important;
  background: rgba(255, 255, 255, 0.97) !important;
  border-color: rgba(8, 122, 75, 0.28) !important;
  box-shadow: 0 10px 26px rgba(35, 76, 94, 0.18) !important;
}

html:not(.dark) #maplestory-root .maple-best-combat-power-tooltip [class~="text-emerald-300"] {
  color: #087a4b !important;
}

html:not(.dark) #maplestory-root .maple-best-combat-power-tooltip [class~="text-slate-400"] {
  color: var(--maple-light-text-muted) !important;
}

html:not(.dark) #maplestory-root .maple-champion-shade {
  background: linear-gradient(to top, rgba(232, 243, 247, 0.96), rgba(232, 243, 247, 0.48), transparent) !important;
}

html:not(.dark) #maplestory-root .maple-champion-card [class~="drop-shadow-md"],
html:not(.dark) #maplestory-root .maple-champion-card [class~="drop-shadow-sm"] {
  filter: none;
}

html:not(.dark) #maplestory-root .maple-profile-banner {
  background-color: rgba(220, 239, 245, 0.78) !important;
}

html:not(.dark) #maplestory-root .maple-profile-city {
  opacity: 0.86 !important;
  filter: none !important;
  mix-blend-mode: normal !important;
}

html:not(.dark) #maplestory-root .maple-profile-city:hover,
html:not(.dark) #maplestory-root .group:hover .maple-profile-city {
  opacity: 0.96 !important;
}

html:not(.dark) #maplestory-root .maple-profile-shade {
  background: linear-gradient(to bottom, rgba(249, 253, 255, 0.02), rgba(249, 253, 255, 0.96)) !important;
}

html.dark #maplestory-root .maple-profile-city {
  opacity: 0.9 !important;
  filter: saturate(1.08) contrast(1.04) !important;
  mix-blend-mode: normal !important;
}

html.dark #maplestory-root .maple-profile-city:hover,
html.dark #maplestory-root .group:hover .maple-profile-city {
  opacity: 1 !important;
}

html:not(.dark) #maplestory-root .maple-preset-switcher {
  background: rgba(235, 246, 249, 0.86) !important;
  border-color: rgba(36, 94, 112, 0.22) !important;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.58);
}

html:not(.dark) #maplestory-root .maple-preset-label {
  color: var(--maple-light-text-strong) !important;
}

html:not(.dark) #maplestory-root .maple-preset-active-badge {
  color: #087a4b !important;
  background: rgba(205, 245, 222, 0.92) !important;
  border-color: rgba(8, 122, 75, 0.34) !important;
}

html:not(.dark) #maplestory-root .maple-preset-button {
  color: #526b78 !important;
  background: rgba(237, 247, 250, 0.96) !important;
  border-color: rgba(36, 94, 112, 0.22) !important;
  box-shadow: none !important;
}

html:not(.dark) #maplestory-root .maple-preset-button:hover {
  color: #087f94 !important;
  background: rgba(213, 242, 247, 0.98) !important;
  border-color: rgba(8, 127, 148, 0.42) !important;
}

html:not(.dark) #maplestory-root .maple-preset-button.is-current {
  color: #ffffff !important;
  background: linear-gradient(135deg, #087f94, #00aeca) !important;
  border-color: rgba(0, 136, 160, 0.72) !important;
  box-shadow: 0 5px 14px rgba(0, 150, 180, 0.25) !important;
}

html:not(.dark) #maplestory-root .maple-preset-live-dot {
  background: #18b86b !important;
  border-color: #ffffff !important;
}

html:not(.dark) #maplestory-root .maple-preset-warning {
  color: #875b00 !important;
  background: rgba(255, 244, 204, 0.86) !important;
  border-color: rgba(184, 124, 0, 0.28) !important;
}

html:not(.dark) #maplestory-root .maple-ability {
  box-shadow: none !important;
}

html:not(.dark) #maplestory-root .maple-ability-legendary {
  color: #087a4b !important;
  background: rgba(205, 245, 222, 0.76) !important;
  border-color: rgba(8, 122, 75, 0.48) !important;
}

html:not(.dark) #maplestory-root .maple-ability-unique {
  color: #8a5a00 !important;
  background: rgba(255, 239, 184, 0.8) !important;
  border-color: rgba(184, 124, 0, 0.52) !important;
}

html:not(.dark) #maplestory-root .maple-ability-epic {
  color: #7038a8 !important;
  background: rgba(237, 219, 255, 0.82) !important;
  border-color: rgba(122, 61, 184, 0.46) !important;
}

html:not(.dark) #maplestory-root .maple-ability-rare {
  color: #1f5fae !important;
  background: rgba(216, 234, 255, 0.84) !important;
  border-color: rgba(37, 99, 179, 0.42) !important;
}

html:not(.dark) #maplestory-root .maple-ability-normal {
  color: var(--maple-light-text) !important;
  background: rgba(235, 244, 247, 0.9) !important;
  border-color: rgba(36, 94, 112, 0.24) !important;
}

html:not(.dark) #maplestory-root .maple-familiar-section,
html:not(.dark) #maplestory-root .maple-hexa-stats,
html:not(.dark) #maplestory-root .maple-core-skills,
html:not(.dark) #maplestory-root .maple-link-section,
html:not(.dark) #maplestory-root .maple-symbol-stats {
  background: rgba(249, 253, 255, 0.9) !important;
  border-color: rgba(36, 94, 112, 0.22) !important;
}

html:not(.dark) #maplestory-root .maple-familiar-slot {
  background: rgba(255, 239, 248, 0.8) !important;
  border-color: rgba(219, 73, 145, 0.3) !important;
}

html:not(.dark) #maplestory-root .maple-familiar-slot.is-active {
  background: rgba(231, 249, 240, 0.9) !important;
  border-color: rgba(8, 122, 75, 0.34) !important;
}

html:not(.dark) #maplestory-root .maple-familiar-slot-status {
  color: #526b78 !important;
  background: rgba(237, 247, 250, 0.96) !important;
  border: 1px solid rgba(36, 94, 112, 0.22) !important;
}

html:not(.dark) #maplestory-root .maple-familiar-slot-status.is-active {
  color: #087a4b !important;
  background: rgba(205, 245, 222, 0.92) !important;
  border-color: rgba(8, 122, 75, 0.34) !important;
}

html:not(.dark) #maplestory-root .maple-familiar-card {
  background: rgba(250, 254, 255, 0.94) !important;
  border-color: rgba(36, 94, 112, 0.22) !important;
  box-shadow: 0 5px 18px rgba(35, 76, 94, 0.07) !important;
}

html:not(.dark) #maplestory-root .maple-familiar-card.is-special {
  background: linear-gradient(135deg, rgba(255, 249, 224, 0.95), rgba(255, 253, 244, 0.95)) !important;
  border-color: rgba(184, 124, 0, 0.42) !important;
}

html:not(.dark) #maplestory-root .maple-familiar-option {
  background: rgba(239, 248, 250, 0.82) !important;
  border-color: rgba(36, 94, 112, 0.2) !important;
}

html:not(.dark) #maplestory-root .maple-familiar-summoned-badge {
  color: #087a4b !important;
  background: rgba(205, 245, 222, 0.94) !important;
  border-color: rgba(8, 122, 75, 0.34) !important;
}

html:not(.dark) #maplestory-root .maple-familiar-linked-badge {
  color: #a52b68 !important;
  background: rgba(255, 224, 240, 0.94) !important;
  border-color: rgba(193, 48, 119, 0.32) !important;
}

html:not(.dark) #maplestory-root .maple-familiar-special-badge {
  color: #875b00 !important;
  background: rgba(255, 241, 196, 0.94) !important;
  border-color: rgba(184, 124, 0, 0.34) !important;
  box-shadow: none !important;
}

html:not(.dark) #maplestory-root .maple-hexa-summary {
  background: linear-gradient(135deg, rgba(244, 235, 255, 0.94), rgba(239, 246, 255, 0.94)) !important;
  border-color: rgba(122, 61, 184, 0.3) !important;
}

html:not(.dark) #maplestory-root .maple-hexa-summary-item,
html:not(.dark) #maplestory-root .maple-hexa-stat-row {
  background: rgba(253, 254, 255, 0.92) !important;
  border-color: rgba(81, 69, 205, 0.18) !important;
}

html:not(.dark) #maplestory-root .maple-hexa-core {
  background: rgba(250, 252, 255, 0.94) !important;
  border-color: rgba(139, 74, 210, 0.34) !important;
  box-shadow: 0 5px 18px rgba(106, 65, 170, 0.07) !important;
}

html:not(.dark) #maplestory-root .maple-hexa-grade {
  color: #6730a2 !important;
  background: rgba(232, 211, 255, 0.96) !important;
  border-left: 1px solid rgba(122, 61, 184, 0.28);
  border-bottom: 1px solid rgba(122, 61, 184, 0.28);
}

html:not(.dark) #maplestory-root .maple-hyper-level {
  color: #076f82 !important;
  background: rgba(205, 241, 247, 0.96) !important;
  border-left: 1px solid rgba(8, 127, 148, 0.28);
  border-bottom: 1px solid rgba(8, 127, 148, 0.28);
}

html:not(.dark) #maplestory-root .maple-set-count-badge {
  color: #087a4b !important;
  background: rgba(205, 245, 222, 0.94) !important;
  border: 1px solid rgba(8, 122, 75, 0.28);
}

html:not(.dark) #maplestory-root .maple-pet-type-badge {
  color: #076f82 !important;
  background: rgba(205, 241, 247, 0.96) !important;
  border-color: rgba(8, 127, 148, 0.3) !important;
}

html:not(.dark) #maplestory-root .maple-core-toggle {
  color: #526b78 !important;
  background: rgba(237, 247, 250, 0.96) !important;
  border-color: rgba(36, 94, 112, 0.22) !important;
}

html:not(.dark) #maplestory-root .maple-core-toggle:hover {
  color: #087f94 !important;
  background: rgba(213, 242, 247, 0.98) !important;
  border-color: rgba(8, 127, 148, 0.42) !important;
}

html:not(.dark) #maplestory-root .maple-core-toggle.is-active {
  color: #087f94 !important;
  background: rgba(205, 241, 247, 0.94) !important;
  border-color: rgba(8, 127, 148, 0.4) !important;
}

/* Equipment preset's 套裝效果 toggle is rendered outside the HEXA toggle
   group, so give it the same explicit light-mode treatment instead of
   letting the dark Tailwind utility colours bleed through. */
html:not(.dark) #maplestory-root .maple-set-effect-toggle {
  color: #526b78 !important;
  background: rgba(237, 247, 250, 0.96) !important;
  border-color: rgba(36, 94, 112, 0.22) !important;
}

html:not(.dark) #maplestory-root .maple-set-effect-toggle:hover,
html:not(.dark) #maplestory-root .maple-set-effect-toggle:focus-visible {
  color: #6730a2 !important;
  background: rgba(237, 225, 255, 0.98) !important;
  border-color: rgba(122, 61, 184, 0.48) !important;
}

html:not(.dark) #maplestory-root .maple-set-effect-toggle.is-active {
  color: #6730a2 !important;
  background: rgba(232, 211, 255, 0.96) !important;
  border-color: rgba(122, 61, 184, 0.42) !important;
}

html:not(.dark) #maplestory-root .maple-set-effect-toggle.is-active:hover,
html:not(.dark) #maplestory-root .maple-set-effect-toggle.is-active:focus-visible {
  color: #542582 !important;
  background: rgba(220, 194, 255, 0.98) !important;
  border-color: rgba(106, 48, 162, 0.58) !important;
}

html:not(.dark) #maplestory-root .maple-set-effect-toggle svg {
  color: currentColor !important;
  stroke: currentColor !important;
}

html:not(.dark) #maplestory-root .maple-core-item {
  background: rgba(249, 253, 255, 0.94) !important;
  border-color: rgba(81, 69, 205, 0.2) !important;
}

html:not(.dark) #maplestory-root .maple-symbol-card {
  box-shadow: 0 5px 18px rgba(35, 76, 94, 0.07) !important;
}

html:not(.dark) #maplestory-root .maple-symbol-card.is-arc {
  background: linear-gradient(135deg, rgba(242, 232, 255, 0.92), rgba(248, 244, 255, 0.94)) !important;
  border-color: rgba(139, 74, 210, 0.36) !important;
}

html:not(.dark) #maplestory-root .maple-symbol-card.is-aut {
  background: linear-gradient(135deg, rgba(220, 247, 251, 0.94), rgba(241, 252, 254, 0.94)) !important;
  border-color: rgba(0, 159, 187, 0.36) !important;
}

html:not(.dark) #maplestory-root .maple-aut-heading {
  color: #075f70 !important;
}

html:not(.dark) #maplestory-root .maple-aut-dot {
  background: #087f94 !important;
  box-shadow: 0 0 6px rgba(8, 127, 148, 0.55) !important;
}

html:not(.dark) #maplestory-root .maple-ai-check-button {
  color: #ffffff !important;
  background: linear-gradient(135deg, #087f94, #00aeca) !important;
  box-shadow: 0 8px 20px rgba(0, 150, 180, 0.24) !important;
}

html:not(.dark) #maplestory-root .maple-ai-check-button:hover {
  background: linear-gradient(135deg, #076f82, #009bb6) !important;
}

/* The action stack uses different Tailwind colour utilities.  Pin each
   button to an explicit light-mode palette so the background and hover state
   remain visible instead of being washed out by the global light remapping. */
html:not(.dark) #maplestory-root .maple-character-card-button,
html:not(.dark) #maplestory-root .maple-ai-check-button,
html:not(.dark) #maplestory-root .maple-calculator-open-button,
html:not(.dark) #maplestory-root .maple-boss-calculator-open-button,
html:not(.dark) #maplestory-root .maple-growth-create-button {
  color: #ffffff !important;
  -webkit-text-fill-color: #ffffff !important;
  border: 1px solid rgba(255, 255, 255, 0.14) !important;
}

html:not(.dark) #maplestory-root .maple-character-card-button {
  background: linear-gradient(135deg, #6d28d9, #8b5cf6) !important;
  box-shadow: 0 8px 20px rgba(109, 40, 217, 0.24) !important;
}

html:not(.dark) #maplestory-root .maple-character-card-button:hover:not(:disabled),
html:not(.dark) #maplestory-root .maple-character-card-button:focus-visible {
  background: linear-gradient(135deg, #5b21b6, #7c3aed) !important;
  box-shadow: 0 10px 24px rgba(109, 40, 217, 0.34) !important;
}

html:not(.dark) #maplestory-root .maple-ai-check-button:hover:not(:disabled),
html:not(.dark) #maplestory-root .maple-ai-check-button:focus-visible {
  background: linear-gradient(135deg, #076f82, #009bb6) !important;
  box-shadow: 0 10px 24px rgba(0, 150, 180, 0.34) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-open-button {
  background: linear-gradient(135deg, #087a4b, #0ba978) !important;
  box-shadow: 0 8px 20px rgba(8, 122, 75, 0.2) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-open-button:hover:not(:disabled),
html:not(.dark) #maplestory-root .maple-calculator-open-button:focus-visible {
  background: linear-gradient(135deg, #06663e, #088e65) !important;
  box-shadow: 0 10px 24px rgba(8, 122, 75, 0.3) !important;
}

html:not(.dark) #maplestory-root .maple-boss-calculator-open-button {
  background: linear-gradient(135deg, #d90d47, #f20546) !important;
  box-shadow: 0 8px 20px rgba(217, 13, 71, 0.22) !important;
}

html:not(.dark) #maplestory-root .maple-boss-calculator-open-button:hover:not(:disabled),
html:not(.dark) #maplestory-root .maple-boss-calculator-open-button:focus-visible {
  background: linear-gradient(135deg, #bf0b3f, #dc043d) !important;
  box-shadow: 0 10px 24px rgba(217, 13, 71, 0.32) !important;
}

html:not(.dark) #maplestory-root .maple-growth-create-button {
  background: linear-gradient(135deg, #d97706, #f59e0b) !important;
  box-shadow: 0 8px 20px rgba(180, 83, 9, 0.22) !important;
}

html:not(.dark) #maplestory-root .maple-growth-create-button:hover:not(:disabled),
html:not(.dark) #maplestory-root .maple-growth-create-button:focus-visible {
  background: linear-gradient(135deg, #b45309, #d97706) !important;
  box-shadow: 0 10px 24px rgba(180, 83, 9, 0.32) !important;
}

html:not(.dark) #maplestory-root .maple-character-card-button svg,
html:not(.dark) #maplestory-root .maple-ai-check-button svg,
html:not(.dark) #maplestory-root .maple-calculator-open-button svg,
html:not(.dark) #maplestory-root .maple-boss-calculator-open-button svg,
html:not(.dark) #maplestory-root .maple-growth-create-button svg {
  color: #ffffff !important;
  stroke: #ffffff !important;
}

html:not(.dark) #maplestory-root .maple-ai-check-button:disabled {
  opacity: 0.58;
}

html:not(.dark) #maplestory-root .maple-growth-create-button {
  color: #ffffff !important;
}

html:not(.dark) #maplestory-root .maple-growth-note-button {
  color: #ffffff !important;
}

html:not(.dark) #maplestory-root .maple-growth-note-button-progress {
  color: #124c3a !important;
}

html:not(.dark) #maplestory-root .maple-growth-note-button:hover,
html:not(.dark) #maplestory-root .maple-growth-note-button:focus-visible,
html:not(.dark) #maplestory-root .maple-growth-note-button[aria-expanded="true"] {
  color: #ffffff !important;
  background: rgba(217, 119, 6, 0.22) !important;
}

html:not(.dark) #maplestory-root .maple-growth-note-button-progress:hover,
html:not(.dark) #maplestory-root .maple-growth-note-button-progress:focus-visible,
html:not(.dark) #maplestory-root .maple-growth-note-button-progress[aria-expanded="true"] {
  color: #124c3a !important;
  background: rgba(8, 122, 75, 0.12) !important;
}

html:not(.dark) #maplestory-root .maple-growth-create-tooltip {
  color: #284b57 !important;
  background: rgba(255, 255, 255, 0.98) !important;
  border-color: rgba(36, 94, 112, 0.24) !important;
  box-shadow: 0 10px 26px rgba(35, 76, 94, 0.16) !important;
}

html:not(.dark) #maplestory-root .maple-growth-create-tooltip-meta {
  color: #647b83 !important;
}

html:not(.dark) #maplestory-root .maple-growth-progress-card {
  color: #163d33 !important;
  background: rgba(248, 253, 250, 0.98) !important;
  border-color: rgba(8, 122, 75, 0.42) !important;
  box-shadow: 0 7px 18px rgba(35, 76, 94, 0.08) !important;
}

html:not(.dark) #maplestory-root .maple-growth-progress-header {
  color: #124c3a !important;
  font-weight: 600;
}

html:not(.dark) #maplestory-root .maple-growth-progress-percent {
  color: #05613c !important;
  font-weight: 700;
}

html:not(.dark) #maplestory-root .maple-growth-progress-track {
  background: rgba(36, 94, 112, 0.18) !important;
}

html:not(.dark) #maplestory-root .maple-growth-progress-fill {
  background: linear-gradient(90deg, #07885a, #18aa70) !important;
  box-shadow: 0 0 7px rgba(10, 155, 104, 0.28);
}

html:not(.dark) #maplestory-root .maple-growth-progress-date {
  color: #355d52 !important;
}

html:not(.dark) #maplestory-root .maple-growth-progress-meta,
html:not(.dark) #maplestory-root .maple-growth-progress-hint {
  color: #315e50 !important;
}

/* Growth tips follow the site appearance and each background theme.
   Dark amber is only the fallback; light mode and named themes replace it. */
#maplestory-root {
  --maple-tip-fg: #fde68a;
  --maple-tip-bg: rgba(251, 191, 36, 0.16);
  --maple-tip-border: rgba(252, 211, 77, 0.55);
  --maple-tip-hover: rgba(251, 191, 36, 0.28);
  --maple-notice-fg: #e2e8f0;
  --maple-notice-muted: #94a3b8;
  --maple-notice-bg: #161b22;
  --maple-notice-border: #3f4d63;
  --maple-notice-title: #f8fafc;
  --maple-notice-link: #fcd34d;
  --maple-notice-primary-fg: #1c1405;
  --maple-notice-primary-bg: #fbbf24;
  --maple-notice-primary-hover: #f59e0b;
  --maple-notice-secondary-fg: #cbd5e1;
  --maple-notice-secondary-border: #64748b;
}

html:not(.dark) #maplestory-root {
  --maple-tip-fg: #7a4b00;
  --maple-tip-bg: #fff6d8;
  --maple-tip-border: rgba(180, 120, 0, 0.45);
  --maple-tip-hover: #ffefbf;
  --maple-notice-fg: #1e3a46;
  --maple-notice-muted: #5b7480;
  --maple-notice-bg: #f9fdff;
  --maple-notice-border: rgba(36, 94, 112, 0.28);
  --maple-notice-title: #123044;
  --maple-notice-link: #9a6200;
  --maple-notice-primary-fg: #1c1405;
  --maple-notice-primary-bg: #f5b942;
  --maple-notice-primary-hover: #e8a317;
  --maple-notice-secondary-fg: #24556a;
  --maple-notice-secondary-border: rgba(36, 94, 112, 0.35);
}

html.dark body.theme-halloween #maplestory-root {
  --maple-tip-fg: #ffd7a1;
  --maple-tip-bg: rgba(134, 57, 17, 0.4);
  --maple-tip-border: rgba(255, 173, 66, 0.55);
  --maple-tip-hover: rgba(255, 109, 0, 0.3);
  --maple-notice-fg: #fff0df;
  --maple-notice-muted: #f3c99a;
  --maple-notice-bg: #2a1418;
  --maple-notice-border: rgba(255, 173, 66, 0.45);
  --maple-notice-title: #ffc266;
  --maple-notice-link: #ffd7a1;
  --maple-notice-primary-fg: #291105;
  --maple-notice-primary-bg: #ffad42;
  --maple-notice-primary-hover: #ffc266;
  --maple-notice-secondary-fg: #ffe3c4;
  --maple-notice-secondary-border: rgba(255, 173, 66, 0.5);
}

html:not(.dark) body.theme-halloween #maplestory-root {
  --maple-tip-fg: #9a3412;
  --maple-tip-bg: #fff1e4;
  --maple-tip-border: rgba(234, 88, 12, 0.4);
  --maple-tip-hover: #ffe4cc;
  --maple-notice-fg: #431407;
  --maple-notice-muted: #7c4a2d;
  --maple-notice-bg: #fffaf5;
  --maple-notice-border: rgba(234, 88, 12, 0.28);
  --maple-notice-title: #9a3412;
  --maple-notice-link: #c2410c;
  --maple-notice-primary-fg: #fff7ed;
  --maple-notice-primary-bg: #ea580c;
  --maple-notice-primary-hover: #c2410c;
  --maple-notice-secondary-fg: #9a3412;
  --maple-notice-secondary-border: rgba(234, 88, 12, 0.4);
}

html.dark body.theme-christmas #maplestory-root {
  --maple-tip-fg: #ffe7a3;
  --maple-tip-bg: rgba(120, 18, 24, 0.55);
  --maple-tip-border: rgba(240, 196, 76, 0.72);
  --maple-tip-hover: rgba(217, 48, 37, 0.48);
  --maple-notice-fg: #fff6e8;
  --maple-notice-muted: #f0d7a8;
  --maple-notice-bg: #2a1014;
  --maple-notice-border: rgba(240, 196, 76, 0.5);
  --maple-notice-title: #f0c44c;
  --maple-notice-link: #ffe08a;
  --maple-notice-primary-fg: #3b0d0d;
  --maple-notice-primary-bg: #f0c44c;
  --maple-notice-primary-hover: #ffe08a;
  --maple-notice-secondary-fg: #ffe7c2;
  --maple-notice-secondary-border: rgba(240, 196, 76, 0.55);
}

html.dark body:is(.theme-coretower) #maplestory-root,
html:not(.dark) body:is(.theme-coretower) #maplestory-root {
  --maple-tip-fg: #083344;
  --maple-tip-bg: rgba(236, 254, 255, 0.94);
  --maple-tip-border: rgba(8, 145, 178, 0.42);
  --maple-tip-hover: #cffafe;
  --maple-notice-fg: #164e63;
  --maple-notice-muted: #3f6f7c;
  --maple-notice-bg: #f4fdff;
  --maple-notice-border: rgba(8, 145, 178, 0.28);
  --maple-notice-title: #0e7490;
  --maple-notice-link: #0f766e;
  --maple-notice-primary-fg: #04242c;
  --maple-notice-primary-bg: #22d3ee;
  --maple-notice-primary-hover: #06b6d4;
  --maple-notice-secondary-fg: #0e7490;
  --maple-notice-secondary-border: rgba(8, 145, 178, 0.4);
}

html.dark body.theme-coretower #maplestory-root {
  --maple-tip-fg: #d7fbff;
  --maple-tip-bg: rgba(8, 70, 92, 0.62);
  --maple-tip-border: rgba(66, 223, 242, 0.5);
  --maple-tip-hover: rgba(66, 223, 242, 0.22);
  --maple-notice-fg: #e7fbff;
  --maple-notice-muted: #9ed7e4;
  --maple-notice-bg: #07141c;
  --maple-notice-border: rgba(66, 223, 242, 0.4);
  --maple-notice-title: #7eecf8;
  --maple-notice-link: #9af0ff;
  --maple-notice-primary-fg: #04242c;
  --maple-notice-primary-bg: #42dff2;
  --maple-notice-primary-hover: #7eecf8;
  --maple-notice-secondary-fg: #d7fbff;
  --maple-notice-secondary-border: rgba(66, 223, 242, 0.45);
}

html:not(.dark) body.theme-gravityfield #maplestory-root,
html.dark body.theme-gravityfield #maplestory-root {
  --maple-tip-fg: #6b21a8;
  --maple-tip-bg: #faf5ff;
  --maple-tip-border: rgba(126, 34, 206, 0.35);
  --maple-tip-hover: #f3e8ff;
  --maple-notice-fg: #3b0764;
  --maple-notice-muted: #6b4c7a;
  --maple-notice-bg: #fdfaff;
  --maple-notice-border: rgba(126, 34, 206, 0.24);
  --maple-notice-title: #6b21a8;
  --maple-notice-link: #7e22ce;
  --maple-notice-primary-fg: #faf5ff;
  --maple-notice-primary-bg: #7e22ce;
  --maple-notice-primary-hover: #6b21a8;
  --maple-notice-secondary-fg: #6b21a8;
  --maple-notice-secondary-border: rgba(126, 34, 206, 0.35);
}

html.dark body.theme-gravityfield #maplestory-root {
  --maple-tip-fg: #f3e8ff;
  --maple-tip-bg: rgba(88, 28, 135, 0.45);
  --maple-tip-border: rgba(192, 132, 252, 0.5);
  --maple-tip-hover: rgba(168, 85, 247, 0.3);
  --maple-notice-fg: #f5f3ff;
  --maple-notice-muted: #d8b4fe;
  --maple-notice-bg: #16081f;
  --maple-notice-border: rgba(192, 132, 252, 0.4);
  --maple-notice-title: #e9d5ff;
  --maple-notice-link: #e9d5ff;
  --maple-notice-primary-fg: #2e1065;
  --maple-notice-primary-bg: #d8b4fe;
  --maple-notice-primary-hover: #e9d5ff;
  --maple-notice-secondary-fg: #f3e8ff;
  --maple-notice-secondary-border: rgba(192, 132, 252, 0.45);
}

html:not(.dark) body.theme-tech #maplestory-root,
html.dark body.theme-tech #maplestory-root {
  --maple-tip-fg: #0f766e;
  --maple-tip-bg: #f0fdfa;
  --maple-tip-border: rgba(13, 148, 136, 0.35);
  --maple-tip-hover: #ccfbf1;
  --maple-notice-fg: #134e4a;
  --maple-notice-muted: #3f6f6a;
  --maple-notice-bg: #f7fffd;
  --maple-notice-border: rgba(13, 148, 136, 0.24);
  --maple-notice-title: #0f766e;
  --maple-notice-link: #0f766e;
  --maple-notice-primary-fg: #042f2e;
  --maple-notice-primary-bg: #2dd4bf;
  --maple-notice-primary-hover: #14b8a6;
  --maple-notice-secondary-fg: #0f766e;
  --maple-notice-secondary-border: rgba(13, 148, 136, 0.35);
}

html.dark body.theme-tech #maplestory-root {
  --maple-tip-fg: #ccfbf1;
  --maple-tip-bg: rgba(13, 148, 136, 0.32);
  --maple-tip-border: rgba(45, 212, 191, 0.5);
  --maple-tip-hover: rgba(45, 212, 191, 0.22);
  --maple-notice-fg: #ecfeff;
  --maple-notice-muted: #99f6e4;
  --maple-notice-bg: #041614;
  --maple-notice-border: rgba(45, 212, 191, 0.4);
  --maple-notice-title: #5eead4;
  --maple-notice-link: #99f6e4;
  --maple-notice-primary-fg: #042f2e;
  --maple-notice-primary-bg: #2dd4bf;
  --maple-notice-primary-hover: #5eead4;
  --maple-notice-secondary-fg: #ccfbf1;
  --maple-notice-secondary-border: rgba(45, 212, 191, 0.45);
}

html:not(.dark) body.theme-gaming #maplestory-root,
html.dark body.theme-gaming #maplestory-root {
  --maple-tip-fg: #9d174d;
  --maple-tip-bg: #fdf2f8;
  --maple-tip-border: rgba(219, 39, 119, 0.35);
  --maple-tip-hover: #fce7f3;
  --maple-notice-fg: #500724;
  --maple-notice-muted: #7a3b55;
  --maple-notice-bg: #fffafc;
  --maple-notice-border: rgba(219, 39, 119, 0.24);
  --maple-notice-title: #9d174d;
  --maple-notice-link: #be185d;
  --maple-notice-primary-fg: #fff1f6;
  --maple-notice-primary-bg: #db2777;
  --maple-notice-primary-hover: #be185d;
  --maple-notice-secondary-fg: #9d174d;
  --maple-notice-secondary-border: rgba(219, 39, 119, 0.35);
}

html.dark body.theme-gaming #maplestory-root {
  --maple-tip-fg: #fce7f3;
  --maple-tip-bg: rgba(157, 23, 77, 0.42);
  --maple-tip-border: rgba(244, 114, 182, 0.55);
  --maple-tip-hover: rgba(236, 72, 153, 0.28);
  --maple-notice-fg: #fdf2f8;
  --maple-notice-muted: #f9a8d4;
  --maple-notice-bg: #1a0a14;
  --maple-notice-border: rgba(244, 114, 182, 0.45);
  --maple-notice-title: #f9a8d4;
  --maple-notice-link: #fbcfe8;
  --maple-notice-primary-fg: #500724;
  --maple-notice-primary-bg: #f9a8d4;
  --maple-notice-primary-hover: #fbcfe8;
  --maple-notice-secondary-fg: #fce7f3;
  --maple-notice-secondary-border: rgba(244, 114, 182, 0.5);
}

html:not(.dark) body.theme-uponthesky #maplestory-root,
html.dark body.theme-uponthesky #maplestory-root {
  --maple-tip-fg: #0c4a6e;
  --maple-tip-bg: rgba(255, 255, 255, 0.92);
  --maple-tip-border: rgba(14, 116, 144, 0.4);
  --maple-tip-hover: #e0f2fe;
  --maple-notice-fg: #173747;
  --maple-notice-muted: #365967;
  --maple-notice-bg: rgba(248, 252, 255, 0.98);
  --maple-notice-border: rgba(36, 94, 112, 0.28);
  --maple-notice-title: #0d3042;
  --maple-notice-link: #087f94;
  --maple-notice-primary-fg: #f8fcff;
  --maple-notice-primary-bg: #087f94;
  --maple-notice-primary-hover: #0e7490;
  --maple-notice-secondary-fg: #0d3042;
  --maple-notice-secondary-border: rgba(36, 94, 112, 0.35);
}

html.dark body.theme-uponthesky #maplestory-root {
  --maple-tip-fg: #e0f2fe;
  --maple-tip-bg: rgba(12, 74, 110, 0.55);
  --maple-tip-border: rgba(125, 211, 252, 0.5);
  --maple-tip-hover: rgba(56, 189, 248, 0.24);
  --maple-notice-fg: #f0f9ff;
  --maple-notice-muted: #bae6fd;
  --maple-notice-bg: #082033;
  --maple-notice-border: rgba(125, 211, 252, 0.4);
  --maple-notice-title: #7dd3fc;
  --maple-notice-link: #bae6fd;
  --maple-notice-primary-fg: #082f49;
  --maple-notice-primary-bg: #7dd3fc;
  --maple-notice-primary-hover: #bae6fd;
  --maple-notice-secondary-fg: #e0f2fe;
  --maple-notice-secondary-border: rgba(125, 211, 252, 0.45);
}

#maplestory-root .maple-growth-permanent-note,
#maplestory-root .maple-growth-permanent-hint {
  color: var(--maple-tip-fg);
  background: var(--maple-tip-bg);
  border: 1px solid var(--maple-tip-border);
}

#maplestory-root .maple-growth-permanent-hint:hover,
#maplestory-root .maple-growth-permanent-hint:focus-visible {
  background: var(--maple-tip-hover);
}

#maplestory-root .maple-growth-resume-hint,
#maplestory-root .maple-growth-notice-muted {
  color: var(--maple-notice-muted);
}

#maplestory-root .maple-growth-notice {
  color: var(--maple-notice-fg);
  background: var(--maple-notice-bg);
  border-color: var(--maple-notice-border);
}

#maplestory-root .maple-growth-notice-title {
  color: var(--maple-notice-title) !important;
  text-shadow: none !important;
}

#maplestory-root .maple-growth-notice-body {
  color: var(--maple-notice-fg);
}

#maplestory-root .maple-growth-notice-link {
  color: var(--maple-notice-link);
  text-decoration-color: color-mix(in srgb, var(--maple-notice-link) 45%, transparent);
}

#maplestory-root .maple-growth-notice-link:hover {
  color: var(--maple-notice-title);
}

#maplestory-root .maple-growth-notice-primary {
  color: var(--maple-notice-primary-fg);
  background: var(--maple-notice-primary-bg);
}

#maplestory-root .maple-growth-notice-primary:hover {
  background: var(--maple-notice-primary-hover);
}

#maplestory-root .maple-growth-notice-secondary {
  color: var(--maple-notice-secondary-fg);
  border-color: var(--maple-notice-secondary-border);
  background: transparent;
}

#maplestory-root .maple-growth-notice-secondary:hover {
  background: var(--maple-tip-hover);
}

#maplestory-root .maple-growth-permanent-hint:focus-visible,
#maplestory-root .maple-growth-notice-primary:focus-visible,
#maplestory-root .maple-growth-notice-secondary:focus-visible {
  outline: 2px solid var(--maple-tip-border);
  outline-offset: 2px;
}

html:not(.dark) #maplestory-root .maple-link-summary {
  background: linear-gradient(135deg, rgba(255, 247, 220, 0.94), rgba(250, 252, 245, 0.94)) !important;
  border-color: rgba(184, 124, 0, 0.32) !important;
}

html:not(.dark) #maplestory-root .maple-link-summary-item {
  background: rgba(255, 255, 255, 0.88) !important;
  border-color: rgba(184, 124, 0, 0.2) !important;
}

html:not(.dark) #maplestory-root .maple-link-card {
  background: rgba(249, 253, 255, 0.94) !important;
  border-color: rgba(36, 94, 112, 0.22) !important;
}

html:not(.dark) #maplestory-root .maple-link-card.is-owned {
  background: rgba(255, 251, 232, 0.94) !important;
  border-color: rgba(211, 145, 8, 0.48) !important;
}

html:not(.dark) #maplestory-root .maple-link-level {
  color: #704900 !important;
  background: rgba(245, 201, 94, 0.9) !important;
}

html:not(.dark) #maplestory-root .maple-link-owned-name {
  color: #8a5a00 !important;
}

html:not(.dark) #maplestory-root .maple-link-own-badge {
  color: #704900 !important;
  background: rgba(255, 232, 170, 0.96) !important;
  border-color: rgba(184, 124, 0, 0.34) !important;
}

html:not(.dark) #maplestory-root .maple-artifact-summary {
  background: linear-gradient(135deg, rgba(235, 247, 252, 0.96), rgba(244, 239, 255, 0.94)) !important;
  border-color: rgba(106, 65, 170, 0.3) !important;
}

/* Growth history and Union Raider use the same airy card language as the rest of the tool. */
html:not(.dark) #maplestory-root .maple-growth-history,
html:not(.dark) #maplestory-root .maple-growth-state,
html:not(.dark) #maplestory-root .maple-union-raider {
  background: rgba(249, 253, 255, 0.92) !important;
  border-color: rgba(36, 94, 112, 0.22) !important;
  box-shadow: 0 10px 28px rgba(35, 76, 94, 0.1) !important;
}

html:not(.dark) #maplestory-root .maple-growth-state.is-error {
  color: #b4233d !important;
  background: rgba(255, 239, 242, 0.94) !important;
  border-color: rgba(194, 47, 63, 0.28) !important;
}

html:not(.dark) #maplestory-root .maple-growth-panel,
html:not(.dark) #maplestory-root .maple-union-panel {
  background: rgba(240, 248, 251, 0.82) !important;
  border-color: rgba(36, 94, 112, 0.18) !important;
}

html:not(.dark) #maplestory-root .maple-growth-eta,
html:not(.dark) #maplestory-root .maple-growth-summary-card,
html:not(.dark) #maplestory-root .maple-growth-event-card,
html:not(.dark) #maplestory-root .maple-union-summary,
html:not(.dark) #maplestory-root .maple-union-stat {
  background: rgba(255, 255, 255, 0.9) !important;
  border-color: rgba(36, 94, 112, 0.18) !important;
}

html:not(.dark) #maplestory-root .maple-growth-tooltip {
  color: var(--maple-light-text) !important;
  background: rgba(255, 255, 255, 0.98) !important;
  border-color: rgba(36, 94, 112, 0.28) !important;
  box-shadow: 0 8px 22px rgba(35, 76, 94, 0.16) !important;
}

html:not(.dark) #maplestory-root .maple-growth-range-button.is-current {
  color: #ffffff !important;
  background: #0a9b68 !important;
}

html:not(.dark) #maplestory-root .maple-growth-calendar-cell {
  --tw-ring-color: rgba(36, 94, 112, 0.22) !important;
}

html:not(.dark) #maplestory-root .maple-growth-calendar-cell.is-unavailable {
  background: rgba(207, 223, 229, 0.62) !important;
}

html:not(.dark) #maplestory-root .maple-growth-calendar-cell.is-heat-0 {
  background: rgba(205, 220, 226, 0.78) !important;
}

html:not(.dark) #maplestory-root .maple-growth-calendar-cell.is-heat-1 {
  background: #c7ead8 !important;
}

html:not(.dark) #maplestory-root .maple-growth-calendar-cell.is-heat-2 {
  background: #7fd2a8 !important;
}

html:not(.dark) #maplestory-root .maple-growth-calendar-cell.is-heat-3 {
  background: #32b879 !important;
}

html:not(.dark) #maplestory-root .maple-growth-calendar-cell.is-heat-4 {
  background: #079455 !important;
}

html:not(.dark) #maplestory-root .maple-growth-timeline-node {
  background: #f9fdff !important;
  box-shadow: 0 0 0 4px rgba(249, 253, 255, 1) !important;
}

html:not(.dark) #maplestory-root .maple-growth-timeline-node.is-latest {
  box-shadow: 0 0 0 4px rgba(249, 253, 255, 1), 0 0 12px rgba(16, 150, 105, 0.42) !important;
}

html:not(.dark) #maplestory-root .maple-growth-timeline-line {
  background: linear-gradient(to bottom, #34d399, #10b981 58%, rgba(36, 94, 112, 0.32)) !important;
}

html:not(.dark) #maplestory-root .maple-growth-timeline-connector {
  background: rgba(16, 185, 129, 0.58) !important;
}

html:not(.dark) #maplestory-root .maple-growth-latest-badge {
  color: #087a4b !important;
  background: rgba(205, 245, 222, 0.94) !important;
}

html:not(.dark) #maplestory-root .maple-growth-event-date {
  color: #526b78 !important;
  background: rgba(228, 239, 243, 0.94) !important;
}

html:not(.dark) #maplestory-root .maple-growth-event-before {
  color: #526b78 !important;
  background: rgba(238, 246, 248, 0.96) !important;
  border-color: rgba(36, 94, 112, 0.22) !important;
}

html:not(.dark) #maplestory-root .maple-related-count {
  color: #087f94 !important;
}

html:not(.dark) #maplestory-root .maple-related-guild {
  color: #287487 !important;
}

html:not(.dark) #maplestory-root .maple-related-rank {
  color: #8a5a00 !important;
}

html:not(.dark) #maplestory-root .maple-focus-power-rank {
  color: #8a5a00 !important;
}

html:not(.dark) #maplestory-root .maple-ranking-rank-label {
  color: #ffffff !important;
}

html:not(.dark) #maplestory-root .maple-growth-event-after {
  color: #087a4b !important;
  background: rgba(218, 246, 231, 0.96) !important;
  border-color: rgba(8, 122, 75, 0.3) !important;
}

html:not(.dark) #maplestory-root .maple-union-preset {
  color: #526b78 !important;
  background: rgba(237, 247, 250, 0.96) !important;
  border-color: rgba(36, 94, 112, 0.22) !important;
  box-shadow: none !important;
}

html:not(.dark) #maplestory-root .maple-union-preset:not(:disabled):hover {
  color: #087f94 !important;
  background: rgba(213, 242, 247, 0.98) !important;
  border-color: rgba(8, 127, 148, 0.42) !important;
}

html:not(.dark) #maplestory-root .maple-union-preset.is-current {
  color: #ffffff !important;
  background: linear-gradient(135deg, #087f94, #00aeca) !important;
  border-color: rgba(0, 136, 160, 0.72) !important;
  box-shadow: 0 5px 14px rgba(0, 150, 180, 0.25) !important;
}

html:not(.dark) #maplestory-root .maple-union-preset:disabled {
  color: #8aa0aa !important;
  background: rgba(237, 247, 250, 0.58) !important;
  border-color: rgba(36, 94, 112, 0.12) !important;
}

html:not(.dark) #maplestory-root .maple-union-live-dot {
  border-color: #ffffff !important;
}

html:not(.dark) #maplestory-root .maple-calculator-open-button {
  color: #ffffff !important;
  background: linear-gradient(135deg, #087a4b, #0ba978) !important;
  box-shadow: 0 8px 20px rgba(8, 122, 75, 0.2) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-open-button:hover {
  background: linear-gradient(135deg, #06663e, #088e65) !important;
}

#maplestory-root .maple-boss-calculator-open-button {
  color: #ffffff !important;
}

html:not(.dark) #maplestory-root .maple-boss-calculator-open-button {
  color: #ffffff !important;
  background: linear-gradient(135deg, #d90d47, #f20546) !important;
  box-shadow: 0 8px 20px rgba(217, 13, 71, 0.22) !important;
}

html:not(.dark) #maplestory-root .maple-boss-calculator-open-button:hover {
  background: linear-gradient(135deg, #bf0b3f, #dc043d) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-backdrop {
  background: rgba(23, 55, 70, 0.38) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-panel,
html:not(.dark) #maplestory-root .maple-calculator-sticky-head,
html:not(.dark) #maplestory-root .maple-calculator-titlebar {
  color: var(--maple-light-text) !important;
  background: rgba(249, 253, 255, 0.98) !important;
  border-color: var(--maple-light-border-strong) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-panel .bg-\[\#0d1117\],
html:not(.dark) #maplestory-root .maple-calculator-panel .bg-\[\#0d1117\]\/65,
html:not(.dark) #maplestory-root .maple-calculator-panel .bg-\[\#0d1117\]\/70,
html:not(.dark) #maplestory-root .maple-calculator-panel .bg-\[\#0d1117\]\/75 {
  background: rgba(229, 242, 247, 0.78) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-panel .text-white,
html:not(.dark) #maplestory-root .maple-calculator-panel .text-slate-200,
html:not(.dark) #maplestory-root .maple-calculator-panel .text-slate-300 {
  color: var(--maple-light-text-strong) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-panel .text-slate-400,
html:not(.dark) #maplestory-root .maple-calculator-panel .text-slate-500,
html:not(.dark) #maplestory-root .maple-calculator-panel .text-slate-600 {
  color: var(--maple-light-text-muted) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-input,
html:not(.dark) #maplestory-root .maple-calculator-result,
html:not(.dark) #maplestory-root .maple-calculator-autofill,
html:not(.dark) #maplestory-root .maple-calculator-guide-hero,
html:not(.dark) #maplestory-root .maple-calculator-guide-card,
html:not(.dark) #maplestory-root .maple-calculator-guide-details,
html:not(.dark) #maplestory-root .maple-calculator-guide-examples,
html:not(.dark) #maplestory-root .maple-calculator-note {
  border-color: rgba(36, 94, 112, 0.22) !important;
  background: rgba(237, 247, 250, 0.9) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-input input,
html:not(.dark) #maplestory-root .maple-calculator-select {
  color: var(--maple-light-text-strong) !important;
  color-scheme: light;
}

html:not(.dark) #maplestory-root .maple-calculator-select-menu {
  color: var(--maple-light-text) !important;
  background: rgba(249, 253, 255, 0.99) !important;
  border-color: var(--maple-light-border-strong) !important;
  box-shadow: 0 18px 44px rgba(35, 76, 94, 0.22) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-select-option {
  color: var(--maple-light-text) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-select-option:hover {
  color: #075f70 !important;
  background: rgba(213, 242, 247, 0.98) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-select-option.is-active {
  color: #087047 !important;
  background: rgba(8, 122, 75, 0.12) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-tab.is-active {
  color: #ffffff !important;
  background: linear-gradient(135deg, #087a4b, #0ba978) !important;
}

html:not(.dark) #maplestory-root .maple-calculator-version {
  color: #087047 !important;
  background: rgba(8, 122, 75, 0.1) !important;
  border-color: rgba(8, 122, 75, 0.24) !important;
}

#maplestory-root .maple-calculator-scroll {
  scrollbar-width: thin;
  scrollbar-color: #466773 #111a20;
}

#maplestory-root .maple-calculator-scroll::-webkit-scrollbar {
  width: 12px;
  height: 12px;
}

#maplestory-root .maple-calculator-scroll::-webkit-scrollbar-track {
  background: #111a20;
}

#maplestory-root .maple-calculator-scroll::-webkit-scrollbar-thumb {
  background: #466773;
  border: 3px solid #111a20;
  border-radius: 999px;
}

#maplestory-root .maple-calculator-scroll::-webkit-scrollbar-thumb:hover {
  background: #5d8997;
}

#maplestory-root .maple-calculator-scroll::-webkit-scrollbar-button {
  display: none;
  width: 0;
  height: 0;
}

html:not(.dark) #maplestory-root .maple-calculator-scroll {
  scrollbar-color: #7899a5 #edf4f6;
}

html:not(.dark) #maplestory-root .maple-calculator-scroll::-webkit-scrollbar-track {
  background: #edf4f6;
}

html:not(.dark) #maplestory-root .maple-calculator-scroll::-webkit-scrollbar-thumb {
  background: #7899a5;
  border-color: #edf4f6;
}

html:not(.dark) #maplestory-root .maple-calculator-scroll::-webkit-scrollbar-thumb:hover {
  background: #527986;
}

/* 計算機使用 portal 掛到 body，不能再依賴 #maplestory-root 才能命中淺色模式。 */
html:not(.dark) .maple-calculator-backdrop {
  background: rgba(23, 55, 70, 0.38) !important;
}

html:not(.dark) .maple-calculator-panel,
html:not(.dark) .maple-calculator-sticky-head,
html:not(.dark) .maple-calculator-titlebar {
  color: var(--maple-light-text) !important;
  background: rgba(249, 253, 255, 0.98) !important;
  border-color: var(--maple-light-border-strong) !important;
}

html:not(.dark) .maple-calculator-panel .bg-\[\#0d1117\],
html:not(.dark) .maple-calculator-panel .bg-\[\#0d1117\]\/55,
html:not(.dark) .maple-calculator-panel .bg-\[\#0d1117\]\/65,
html:not(.dark) .maple-calculator-panel .bg-\[\#0d1117\]\/70,
html:not(.dark) .maple-calculator-panel .bg-\[\#0d1117\]\/75 {
  background: rgba(229, 242, 247, 0.78) !important;
}

/* BOSS 計算機使用的額外深色層級；難度選單保留自身漸層。 */
.maple-boss-calculator-panel .text-\[10px\] {
  font-size: 0.75rem !important;
  line-height: 1rem !important;
}

.maple-boss-calculator-panel .text-\[11px\] {
  font-size: 0.8125rem !important;
  line-height: 1.125rem !important;
}

.maple-boss-calculator-panel .text-xs {
  font-size: 0.875rem !important;
  line-height: 1.25rem !important;
}

.maple-boss-calculator-panel .text-sm {
  font-size: 0.9375rem !important;
  line-height: 1.375rem !important;
}

html:not(.dark) .maple-boss-calculator-panel .bg-\[\#0a0e17\]:not(.maple-boss-difficulty-select),
html:not(.dark) .maple-boss-calculator-panel .bg-\[\#0d1117\]\/80,
html:not(.dark) .maple-boss-calculator-panel .bg-\[\#161d29\] {
  background: rgba(242, 249, 251, 0.98) !important;
}

html:not(.dark) .maple-boss-calculator-panel .maple-boss-calculator-field:not(.maple-boss-difficulty-select) {
  color: var(--maple-light-text-strong) !important;
  background: #ffffff !important;
  border-color: rgba(36, 94, 112, 0.3) !important;
  color-scheme: light;
}

html:not(.dark) .maple-boss-picker-list {
  background: #ffffff;
  border-color: rgba(36, 94, 112, 0.3);
}

html:not(.dark) .maple-boss-picker-option {
  color: var(--maple-light-text-strong);
}

html:not(.dark) .maple-boss-picker-option:hover,
html:not(.dark) .maple-boss-picker-option.is-highlighted {
  color: #075f70;
  background: #d9f2f6;
}

html:not(.dark) .maple-boss-calculator-panel .maple-boss-calculator-field::placeholder {
  color: #71818a !important;
  opacity: 1;
}

html:not(.dark) .maple-boss-calculator-panel select {
  color-scheme: light;
}

html:not(.dark) .maple-boss-calculator-panel select option {
  color: #25343c !important;
  background: #ffffff !important;
}

html:not(.dark) .maple-boss-calculator-panel select option:checked {
  color: #075f70 !important;
  background: #d9f2f6 !important;
}

html:not(.dark) .maple-calculator-panel.maple-boss-calculator-panel .maple-boss-difficulty-text-light {
  color: #ffffff !important;
}

html:not(.dark) .maple-calculator-panel.maple-boss-calculator-panel .maple-boss-difficulty-text-chaos {
  color: #ffe7bf !important;
}

html:not(.dark) .maple-calculator-panel.maple-boss-calculator-panel .maple-boss-difficulty-text-extreme {
  color: #ff405c !important;
}

html:not(.dark) .maple-boss-calculator-panel .border-slate-700,
html:not(.dark) .maple-boss-calculator-panel .border-slate-800,
html:not(.dark) .maple-boss-calculator-panel .border-slate-800\/80 {
  border-color: rgba(36, 94, 112, 0.24) !important;
}

html:not(.dark) .maple-boss-calculator-panel [class~="hover:bg-slate-800/35"]:hover {
  background-color: rgba(9, 139, 165, 0.09) !important;
}

html:not(.dark) .maple-boss-calculator-panel .maple-boss-teammate-row {
  border-color: rgba(180, 117, 15, 0.24) !important;
  background: rgba(255, 250, 235, 0.72) !important;
}

html:not(.dark) .maple-calculator-panel .text-white,
html:not(.dark) .maple-calculator-panel .text-slate-200,
html:not(.dark) .maple-calculator-panel .text-slate-300 {
  color: var(--maple-light-text-strong) !important;
}

html:not(.dark) .maple-calculator-panel .text-slate-400,
html:not(.dark) .maple-calculator-panel .text-slate-500,
html:not(.dark) .maple-calculator-panel .text-slate-600 {
  color: var(--maple-light-text-muted) !important;
}

/* 深色介面的螢光提示色在淺色底上會過亮，改用較深但仍可辨識的語意色。 */
html:not(.dark) .maple-calculator-panel .text-emerald-200,
html:not(.dark) .maple-calculator-panel .text-emerald-300,
html:not(.dark) .maple-calculator-panel .text-emerald-400 {
  color: #08745a !important;
}

html:not(.dark) .maple-calculator-panel .text-cyan-200,
html:not(.dark) .maple-calculator-panel .text-cyan-300,
html:not(.dark) .maple-calculator-panel .text-cyan-400 {
  color: #096f84 !important;
}

html:not(.dark) .maple-calculator-panel .text-indigo-200,
html:not(.dark) .maple-calculator-panel .text-indigo-300 {
  color: #4a55a2 !important;
}

html:not(.dark) .maple-calculator-panel .text-amber-200,
html:not(.dark) .maple-calculator-panel .text-amber-300 {
  color: #965b08 !important;
}

html:not(.dark) .maple-calculator-panel .text-rose-200,
html:not(.dark) .maple-calculator-panel .text-rose-300 {
  color: #a13c55 !important;
}

html:not(.dark) .maple-appearance-preview-panel .maple-appearance-preview-field {
  color: var(--maple-light-text-strong) !important;
  background: #ffffff !important;
  border-color: rgba(36, 94, 112, 0.3) !important;
  color-scheme: light;
}

html:not(.dark) .maple-appearance-preview-panel .maple-appearance-preview-field option {
  color: #25343c;
  background: #ffffff;
}

html:not(.dark) .maple-appearance-preview-panel .maple-appearance-preview-close {
  color: var(--maple-light-text-muted) !important;
  background: rgba(229, 242, 247, 0.82) !important;
  border-color: rgba(36, 94, 112, 0.24) !important;
}

html:not(.dark) .maple-appearance-preview-panel .maple-appearance-preview-reset {
  color: var(--maple-light-text-muted) !important;
  background: rgba(229, 242, 247, 0.9) !important;
  border-color: rgba(36, 94, 112, 0.3) !important;
}

html:not(.dark) .maple-appearance-preview-panel .maple-appearance-preview-reset:hover,
html:not(.dark) .maple-appearance-preview-panel .maple-appearance-preview-reset:focus-visible {
  color: #087f94 !important;
  background: rgba(213, 242, 247, 0.98) !important;
  border-color: rgba(8, 127, 148, 0.42) !important;
}

html:not(.dark) .maple-appearance-preview-panel .maple-appearance-preview-info {
  color: var(--maple-light-text-muted) !important;
  background: rgba(229, 242, 247, 0.84) !important;
  border-color: rgba(36, 94, 112, 0.22) !important;
}

html:not(.dark) .maple-calculator-input,
html:not(.dark) .maple-calculator-result,
html:not(.dark) .maple-calculator-autofill,
html:not(.dark) .maple-calculator-guide-hero,
html:not(.dark) .maple-calculator-guide-card,
html:not(.dark) .maple-calculator-guide-api,
html:not(.dark) .maple-calculator-guide-details,
html:not(.dark) .maple-calculator-guide-examples,
html:not(.dark) .maple-calculator-action-notice,
html:not(.dark) .maple-calculator-note {
  border-color: rgba(36, 94, 112, 0.22) !important;
  background: rgba(237, 247, 250, 0.9) !important;
}

html:not(.dark) .maple-calculator-input input,
html:not(.dark) .maple-calculator-select {
  color: var(--maple-light-text-strong) !important;
  color-scheme: light;
}

html:not(.dark) .maple-calculator-select-menu {
  color: var(--maple-light-text) !important;
  background: rgba(249, 253, 255, 0.99) !important;
  border-color: var(--maple-light-border-strong) !important;
  box-shadow: 0 18px 44px rgba(35, 76, 94, 0.22) !important;
}

html:not(.dark) .maple-calculator-select-option {
  color: var(--maple-light-text) !important;
}

html:not(.dark) .maple-calculator-select-option:hover {
  color: #075f70 !important;
  background: rgba(213, 242, 247, 0.98) !important;
}

html:not(.dark) .maple-calculator-select-option.is-active {
  color: #087047 !important;
  background: rgba(8, 122, 75, 0.12) !important;
}

html:not(.dark) .maple-calculator-tab.is-active {
  color: #ffffff !important;
  background: linear-gradient(135deg, #087a4b, #0ba978) !important;
}

html:not(.dark) .maple-calculator-tab:not(.is-active):hover,
html:not(.dark) .maple-calculator-tab:not(.is-active):focus-visible {
  color: #075f46 !important;
  background: rgba(8, 145, 91, 0.13) !important;
}

html:not(.dark) .maple-calculator-version {
  color: #087047 !important;
  background: rgba(8, 122, 75, 0.1) !important;
  border-color: rgba(8, 122, 75, 0.24) !important;
}

.maple-calculator-version {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  max-width: 100%;
  line-height: 1.25;
  white-space: nowrap;
}

@media (max-width: 639px) {
  .maple-boss-calculator-panel .maple-boss-teammate-row {
    padding: 10px !important;
  }

  .maple-calculator-backdrop {
    align-items: flex-start !important;
    justify-content: center !important;
    overflow-x: hidden !important;
    overflow-y: auto !important;
    padding: max(8px, env(safe-area-inset-top)) 8px max(8px, env(safe-area-inset-bottom)) !important;
  }

  .maple-calculator-panel {
    min-height: calc(100dvh - 16px) !important;
    max-height: none !important;
    overflow: hidden !important;
  }

  .maple-calculator-sticky-head {
    flex: none !important;
  }

  .maple-calculator-scroll {
    flex: none !important;
    overflow: visible !important;
    padding-right: 12px !important;
    padding-left: 12px !important;
  }

  .maple-calculator-titlebar {
    position: relative !important;
    flex-direction: column !important;
    align-items: stretch !important;
    gap: 8px !important;
    padding-right: 10px !important;
    padding-left: 10px !important;
  }

  .maple-calculator-titlebar > div:first-child {
    width: 100% !important;
    gap: 9px !important;
    padding-right: 42px !important;
  }

  .maple-calculator-titlebar > div:first-child > div {
    flex: 1 1 auto !important;
  }

  .maple-calculator-titlebar h2 {
    overflow: visible !important;
    white-space: normal !important;
    text-overflow: clip !important;
  }

  .maple-calculator-titlebar > div:last-child {
    width: 100% !important;
    justify-content: flex-end !important;
  }

  .maple-calculator-titlebar > div:last-child > button:last-child {
    position: absolute !important;
    top: 10px !important;
    right: 8px !important;
  }

  .maple-boss-calculator-panel .maple-boss-calculator-close {
    position: absolute !important;
    top: 10px !important;
    right: 8px !important;
    width: auto !important;
  }

  .maple-calculator-titlebar > div:first-child > span:first-child {
    padding: 8px !important;
  }

  .maple-calculator-version {
    padding: 3px 7px !important;
    font-size: 10px !important;
  }
}

html:not(.dark) .maple-calculator-reset-autofill {
  border-color: rgba(8, 117, 134, 0.4) !important;
  background: rgba(8, 145, 164, 0.1) !important;
  color: #075f70 !important;
}

html:not(.dark) .maple-calculator-reset-autofill:hover:not(:disabled) {
  border-color: rgba(8, 117, 134, 0.62) !important;
  background: rgba(8, 145, 164, 0.17) !important;
  color: #044f5e !important;
}

html:not(.dark) .maple-calculator-data-menu-trigger {
  border-color: rgba(86, 112, 123, 0.38) !important;
  background: rgba(226, 238, 243, 0.82) !important;
  color: #294754 !important;
}

html:not(.dark) .maple-calculator-data-menu-trigger:hover:not(:disabled),
html:not(.dark) .maple-calculator-data-menu-trigger[aria-expanded="true"] {
  border-color: rgba(8, 122, 75, 0.5) !important;
  background: rgba(8, 145, 91, 0.12) !important;
  color: #075f46 !important;
}

html:not(.dark) .maple-calculator-data-menu {
  border-color: var(--maple-light-border-strong) !important;
  background: rgba(249, 253, 255, 0.99) !important;
  box-shadow: 0 14px 36px rgba(35, 70, 83, 0.2) !important;
}

html:not(.dark) .maple-calculator-data-menu button {
  color: #294754 !important;
}

html:not(.dark) .maple-calculator-data-menu button:hover {
  background: rgba(8, 145, 91, 0.12) !important;
  color: #075f46 !important;
}

.maple-calculator-input:hover {
  border-color: rgba(16, 185, 129, 0.42) !important;
}

.maple-calculator-input-control:focus-within {
  border-color: rgba(52, 211, 153, 0.78) !important;
  background: rgba(6, 20, 24, 0.96) !important;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.13);
}

html:not(.dark) .maple-calculator-input-control {
  border-color: rgba(36, 94, 112, 0.34) !important;
  background: #ffffff !important;
}

html:not(.dark) .maple-calculator-input-control:focus-within {
  border-color: rgba(8, 122, 75, 0.66) !important;
  background: #ffffff !important;
  box-shadow: 0 0 0 3px rgba(8, 122, 75, 0.12);
}

.maple-calculator-scroll {
  scrollbar-width: thin;
  scrollbar-color: #466773 #111a20;
}

.maple-calculator-scroll::-webkit-scrollbar {
  width: 12px;
  height: 12px;
}

.maple-calculator-scroll::-webkit-scrollbar-track {
  background: #111a20;
}

.maple-calculator-scroll::-webkit-scrollbar-thumb {
  background: #466773;
  border: 3px solid #111a20;
  border-radius: 999px;
}

.maple-calculator-scroll::-webkit-scrollbar-button {
  display: none;
  width: 0;
  height: 0;
}

html:not(.dark) .maple-calculator-scroll {
  scrollbar-color: #7899a5 #edf4f6;
}

html:not(.dark) .maple-calculator-scroll::-webkit-scrollbar-track {
  background: #edf4f6;
}

html:not(.dark) .maple-calculator-scroll::-webkit-scrollbar-thumb {
  background: #7899a5;
  border-color: #edf4f6;
}

html:not(.dark) .maple-calculator-scroll::-webkit-scrollbar-thumb:hover {
  background: #527986;
}

#maplestory-root .maple-survey-card {
  position: relative;
  isolation: isolate;
  width: 100%;
  container-type: inline-size;
  box-sizing: border-box;
  margin: var(--maple-card-gap, 24px) auto 0;
  border: 1px solid rgba(129, 140, 248, 0.32);
  border-radius: 18px;
  background: none;
  box-shadow: 0 12px 32px rgba(3, 7, 18, 0.18);
  color: #dbeafe;
  overflow: visible;
}

#maplestory-root .maple-survey-card::before {
  content: "";
  position: absolute;
  z-index: -1;
  inset: -48px;
  clip-path: inset(47px round 18px);
  background: linear-gradient(135deg, rgba(20, 27, 53, 0.96), rgba(18, 25, 43, 0.94));
  -webkit-backdrop-filter: blur(22px) saturate(150%);
  backdrop-filter: blur(22px) saturate(150%);
  pointer-events: none;
}

#maplestory-root .maple-search-secondary {
  width: min(100%, 672px);
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: -14px;
}

#maplestory-root .maple-search-secondary .maple-sync-notice,
#maplestory-root .maple-search-secondary .maple-survey-card {
  width: 100%;
  max-width: none;
  margin: 0;
}

#maplestory-root .maple-sync-notice {
  width: min(100%, 672px);
  box-sizing: border-box;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 auto;
  padding: 7px 12px;
  border: 1px solid rgba(56, 189, 248, 0.24);
  border-radius: 10px;
  background: rgba(14, 116, 144, 0.14);
  color: #b9dce8;
  font-size: 0.74rem;
  line-height: 1.55;
}

#maplestory-root .maple-sync-notice p {
  margin: 0;
}

#maplestory-root .maple-sync-notice strong {
  color: #8de9f4;
  font-weight: 800;
}

#maplestory-root .maple-sync-notice-icon {
  display: inline-flex;
  flex: none;
  width: 17px;
  height: 17px;
  align-items: center;
  justify-content: center;
  margin-top: 1px;
  border: 1px solid rgba(141, 243, 255, 0.42);
  border-radius: 50%;
  color: #b9f5fc;
  font-size: 0.7rem;
  font-weight: 800;
  line-height: 1;
}

#maplestory-root .maple-sync-ticker {
  align-items: center;
  cursor: pointer;
  overflow: hidden;
  transition: border-color 160ms ease, background-color 160ms ease;
}

#maplestory-root .maple-sync-ticker .maple-sync-notice-icon {
  margin-top: 0;
}

#maplestory-root .maple-sync-ticker:hover {
  border-color: rgba(56, 189, 248, 0.48);
}

#maplestory-root .maple-sync-ticker:focus-visible {
  outline: 2px solid #67e8f9;
  outline-offset: 2px;
}

#maplestory-root .maple-sync-ticker-track {
  display: grid;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

#maplestory-root .maple-sync-ticker-item {
  grid-area: 1 / 1;
  display: flex;
  align-items: center;
  min-width: 0;
  visibility: hidden;
  pointer-events: none;
}

#maplestory-root .maple-sync-ticker-item.is-active {
  visibility: visible;
  pointer-events: auto;
  animation: mapleSyncTickerRise 520ms ease-out both;
}

@keyframes mapleSyncTickerRise {
  0% {
    opacity: 0;
    transform: translateY(100%);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  #maplestory-root .maple-sync-ticker-item.is-active {
    animation: none;
    opacity: 1;
    transform: none;
  }
}

#maplestory-root .maple-survey-card-link {
  display: block;
  color: inherit;
  text-decoration: none;
}

#maplestory-root .maple-survey-card-link:focus-visible {
  outline: 2px solid #a5b4fc;
  outline-offset: -3px;
}

#maplestory-root .maple-survey-card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px;
}

#maplestory-root .maple-survey-card-header > div {
  min-width: 0;
}

#maplestory-root .maple-survey-eyebrow {
  margin: 0 0 4px;
  color: #a5b4fc;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
}

#maplestory-root .maple-survey-card h2 {
  margin: 0;
  color: #f8fafc;
  font-size: 1.06rem;
  line-height: 1.55;
}

#maplestory-root .maple-survey-description {
  max-width: 680px;
  margin: 5px 0 0;
  color: #a5b4cc;
  font-size: 0.84rem;
  line-height: 1.58;
}

#maplestory-root .maple-survey-toggle,
#maplestory-root .maple-survey-submit {
  flex: none;
  border: 1px solid rgba(129, 140, 248, 0.65);
  border-radius: 999px;
  background: rgba(99, 102, 241, 0.2);
  color: #e0e7ff;
  cursor: pointer;
  font-size: 0.78rem;
  font-weight: 700;
  padding: 7px 13px;
  transition: background 160ms ease, border-color 160ms ease, transform 160ms ease;
}

#maplestory-root .maple-survey-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

#maplestory-root .maple-survey-toggle:hover,
#maplestory-root .maple-survey-submit:hover:not(:disabled) {
  border-color: #a5b4fc;
  background: rgba(99, 102, 241, 0.38);
  transform: translateY(-1px);
}

#maplestory-root .maple-survey-card-link:hover .maple-survey-toggle {
  border-color: #a5b4fc;
  background: rgba(99, 102, 241, 0.38);
  transform: translateY(-1px);
}

#maplestory-root .maple-survey-submit:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

#maplestory-root .maple-survey-card-header {
  position: relative;
  align-items: center;
  padding-right: 42px;
}
#maplestory-root .maple-survey-close,
#maplestory-root .maple-survey-stars button {
  display: inline-grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  background: transparent;
  color: inherit;
  border: 0;
  cursor: pointer;
}
#maplestory-root .maple-survey-card-header .maple-survey-close {
  position: absolute;
  top: 0;
  right: 0;
}
#maplestory-root .maple-survey-stars { display: flex; flex: none; color: #fbbf24; }
#maplestory-root .maple-survey-dialog {
  width: min(640px, calc(100% - 20px));
  max-width: none;
  max-height: 90dvh;
  margin: auto;
  padding: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  border-radius: 18px;
  border: 1px solid #42517c;
  background: #111b33;
  color: #e2e8f0;
  box-shadow: 0 22px 80px #0006;
}
#maplestory-root .maple-survey-dialog::backdrop { background: #020617ac; }
#maplestory-root .maple-survey-dialog header {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px 6px 20px;
  background: inherit;
}
#maplestory-root .maple-survey-dialog fieldset { min-width: 0; }
#maplestory-root .maple-survey-dialog .maple-survey-submit,
#maplestory-root .maple-survey-card .maple-survey-toggle {
  background: #4f46e5;
  color: white;
  min-height: 40px;
}
html:not(.dark) #maplestory-root .maple-survey-dialog { background: #f8faff; color: #1e2b4a; }
html:not(.dark) #maplestory-root .maple-survey-stars { color: #b45309; }
html:not(.dark) #maplestory-root .maple-survey-success { color: #047857; }
html:not(.dark) #maplestory-root .maple-survey-error { color: #be123c; }
html:not(.dark) #maplestory-root .maple-survey-privacy { color: #526784; }

#maplestory-root .maple-survey-form {
  display: grid;
  gap: 18px;
  border-top: 1px solid rgba(129, 140, 248, 0.2);
  padding: 20px 24px 24px;
}

#maplestory-root .maple-survey-form fieldset {
  display: grid;
  gap: 9px;
  border: 0;
  margin: 0;
  padding: 0;
}

#maplestory-root .maple-survey-form legend,
#maplestory-root .maple-survey-textarea-label {
  color: #e2e8f0;
  font-size: 0.86rem;
  font-weight: 700;
  line-height: 1.55;
}

#maplestory-root .maple-survey-form legend span {
  color: #fda4af;
}

#maplestory-root .maple-survey-form fieldset label {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #b8c7dc;
  font-size: 0.84rem;
  line-height: 1.45;
}

#maplestory-root .maple-survey-form input[type='radio'] {
  accent-color: #818cf8;
}

#maplestory-root .maple-survey-score-options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

#maplestory-root .maple-survey-score-options label {
  position: relative;
  display: block;
}

#maplestory-root .maple-survey-score-options input {
  position: absolute;
  opacity: 0;
}

#maplestory-root .maple-survey-score-options span {
  display: grid;
  width: 42px;
  height: 36px;
  place-items: center;
  border: 1px solid rgba(148, 163, 184, 0.34);
  border-radius: 9px;
  color: #cbd5e1;
  cursor: pointer;
  font-weight: 700;
}

#maplestory-root .maple-survey-score-options input:checked + span {
  border-color: #a5b4fc;
  background: rgba(99, 102, 241, 0.35);
  color: #fff;
}

#maplestory-root .maple-survey-score-hint {
  display: flex;
  justify-content: space-between;
  max-width: 250px;
  color: #8292aa;
  font-size: 0.72rem;
}

#maplestory-root .maple-survey-textarea-label {
  display: grid;
  gap: 7px;
}

#maplestory-root .maple-survey-textarea-label :is(textarea, input[type='email']) {
  width: 100%;
  resize: vertical;
  border: 1px solid rgba(129, 140, 248, 0.28);
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.72);
  color: #e2e8f0;
  font: inherit;
  font-size: 0.84rem;
  line-height: 1.6;
  padding: 10px 12px;
}

#maplestory-root .maple-survey-textarea-label :is(textarea, input[type='email']):focus {
  outline: 2px solid rgba(129, 140, 248, 0.55);
  outline-offset: 1px;
}

#maplestory-root .maple-survey-captcha {
  min-height: 65px;
}

#maplestory-root .maple-survey-help,
#maplestory-root .maple-survey-privacy {
  margin: -8px 0 0;
  color: #8292aa;
  font-size: 0.72rem;
  line-height: 1.55;
}

#maplestory-root .maple-survey-error,
#maplestory-root .maple-survey-success {
  margin: -6px 0 0;
  font-size: 0.82rem;
  line-height: 1.55;
}

#maplestory-root .maple-survey-error { color: #fda4af; }
#maplestory-root .maple-survey-success { color: #86efac; }

html:not(.dark) #maplestory-root .maple-survey-card {
  border-color: rgba(67, 56, 202, 0.24);
  background: none;
  box-shadow: 0 12px 30px rgba(45, 55, 90, 0.1);
  color: #25385a;
}

html:not(.dark) #maplestory-root .maple-survey-card::before {
  background: linear-gradient(135deg, rgba(248, 250, 255, 0.94), rgba(239, 246, 255, 0.92));
}

html:not(.dark) #maplestory-root .maple-sync-notice {
  border-color: rgba(8, 127, 148, 0.24);
  background: rgba(225, 246, 250, 0.78);
  color: #365967;
}

html:not(.dark) #maplestory-root .maple-sync-notice strong {
  color: #087f94;
}

html:not(.dark) #maplestory-root .maple-sync-notice-icon {
  border-color: rgba(8, 127, 148, 0.42);
  color: #087f94;
}

html:not(.dark) #maplestory-root .maple-survey-card h2,
html:not(.dark) #maplestory-root .maple-survey-form legend,
html:not(.dark) #maplestory-root .maple-survey-textarea-label { color: #1e2b4a; }

html:not(.dark) #maplestory-root .maple-survey-description,
html:not(.dark) #maplestory-root .maple-survey-form fieldset label { color: #526784; }

html:not(.dark) #maplestory-root .maple-survey-eyebrow { color: #4f46e5; }

html:not(.dark) #maplestory-root .maple-survey-card .maple-survey-toggle,
html:not(.dark) #maplestory-root .maple-survey-toggle {
  color: #4338ca;
  background: #eef2ff;
  border-color: rgba(99, 102, 241, 0.28);
}

html:not(.dark) #maplestory-root .maple-survey-card .maple-survey-toggle:hover,
html:not(.dark) #maplestory-root .maple-survey-toggle:hover,
html:not(.dark) #maplestory-root .maple-survey-card-link:hover .maple-survey-toggle {
  color: #3730a3;
  background: #e0e7ff;
  border-color: rgba(79, 70, 229, 0.4);
}

html:not(.dark) #maplestory-root .maple-survey-textarea-label :is(textarea, input[type='email']) {
  border-color: rgba(67, 56, 202, 0.22);
  background: rgba(255, 255, 255, 0.85);
  color: #243654;
}

@container (max-width: 600px) {
  #maplestory-root .maple-survey-card-header {
    display: block;
    padding: 14px 36px 14px 14px;
  }

  #maplestory-root .maple-survey-card h2 { font-size: 0.96rem; }
  #maplestory-root .maple-survey-toggle { margin-top: 10px; }
}
@media (max-width: 640px) {
  #maplestory-root .maple-survey-form { padding: 18px 16px 20px; }
  #maplestory-root .maple-survey-score-options span { width: 40px; }
}

/* Upon the Sky light-mode ranking surface. The ranking widget is authored
   with dark Tailwind tokens, so normalize the complete hierarchy here rather
   than recoloring isolated labels one at a time. */
html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel {
  color: #173747 !important;
  background: linear-gradient(145deg, rgba(249, 254, 255, 0.98), rgba(225, 243, 248, 0.96)) !important;
  border-color: rgba(36, 94, 112, 0.3) !important;
  box-shadow: 0 18px 42px rgba(18, 64, 91, 0.2), inset 0 1px rgba(255, 255, 255, 0.7) !important;
  -webkit-backdrop-filter: blur(18px) saturate(115%) !important;
  backdrop-filter: blur(18px) saturate(115%) !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel > h3 {
  color: #0d3042 !important;
  text-shadow: none !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel > details,
html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel > details summary {
  color: #365967 !important;
  text-shadow: none !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel > details summary {
  font-weight: 700;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel > details p {
  color: #4c6b77 !important;
  text-shadow: none !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel .maple-ranking-query-card {
  color: #173747 !important;
  background: rgba(237, 248, 251, 0.96) !important;
  border-color: rgba(36, 94, 112, 0.34) !important;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.58) !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel .maple-ranking-query-name {
  color: #0d3042 !important;
  text-shadow: none !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel .maple-ranking-query-meta {
  color: #486673 !important;
  text-shadow: none !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel .maple-ranking-podium-card {
  color: #173747 !important;
  box-shadow: 0 8px 18px rgba(18, 64, 91, 0.1), inset 0 1px rgba(255, 255, 255, 0.66) !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel .maple-ranking-podium-1 {
  background: linear-gradient(145deg, rgba(255, 249, 224, 0.98), rgba(255, 239, 187, 0.92)) !important;
  border-color: rgba(180, 125, 0, 0.74) !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel .maple-ranking-podium-2 {
  background: linear-gradient(145deg, rgba(246, 251, 253, 0.98), rgba(222, 236, 241, 0.94)) !important;
  border-color: rgba(78, 102, 116, 0.62) !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel .maple-ranking-podium-3 {
  background: linear-gradient(145deg, rgba(255, 246, 237, 0.98), rgba(255, 226, 202, 0.94)) !important;
  border-color: rgba(184, 99, 22, 0.7) !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel .maple-ranking-podium-card p {
  color: #173747 !important;
  text-shadow: none !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel .maple-ranking-podium-card > div[class*="bg-slate-800"] {
  background: #dcecf1 !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel .maple-ranking-podium-card span[class*="bg-slate-950"] {
  color: #f3fbfd !important;
  background: rgba(9, 39, 49, 0.8) !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel button.group > span:last-child {
  color: #365967 !important;
  text-shadow: none !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel button.group:hover > span:last-child {
  color: #075a70 !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-ranking-panel > div[class*="border-t"],
html:not(.dark) body.theme-uponthesky #maplestory-root .maple-related-pagination {
  color: #365967 !important;
  border-color: rgba(36, 94, 112, 0.24) !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-related-pagination button:not(.maple-ranking-go-button) {
  color: #365967 !important;
  background: rgba(255, 255, 255, 0.7) !important;
  border-color: rgba(36, 94, 112, 0.32) !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-related-pagination button:not(.maple-ranking-go-button):hover:not(:disabled) {
  color: #075a70 !important;
  background: rgba(214, 241, 246, 0.9) !important;
  border-color: #087f94 !important;
}

html:not(.dark) body.theme-uponthesky #maplestory-root .maple-related-pagination button:disabled {
  color: #78919b !important;
  background: rgba(225, 237, 241, 0.78) !important;
  border-color: rgba(91, 116, 128, 0.22) !important;
  opacity: 0.9 !important;
}

/* The inline React theme has an older !important cyan background for
   .custom-vp-tip. Keep the log readable over the artwork while preserving a
   visible dark glass layer instead of replacing the background completely. */
html.dark body:has(#maplestory-root) #maplestory-root .custom-vp-tip {
  color: #e8f8fc !important;
  background:
    linear-gradient(135deg, rgba(224, 250, 255, 0.16) 0%, rgba(224, 250, 255, 0) 42%),
    linear-gradient(145deg, rgba(12, 35, 55, 0.54) 0%, rgba(16, 69, 86, 0.46) 100%) !important;
  border: 1px solid rgba(141, 243, 255, 0.24) !important;
  border-left: 4px solid #55ddec !important;
  box-shadow:
    0 16px 38px rgba(1, 10, 20, 0.34),
    inset 0 1px rgba(235, 253, 255, 0.2),
    inset 0 -1px rgba(0, 13, 26, 0.24) !important;
  -webkit-backdrop-filter: blur(26px) saturate(145%) brightness(0.82) !important;
  backdrop-filter: blur(26px) saturate(145%) brightness(0.82) !important;
}

html.dark body:has(#maplestory-root) #maplestory-root .custom-vp-tip > .font-bold,
html.dark body:has(#maplestory-root) #maplestory-root .custom-vp-tip > div.font-bold,
html.dark body:has(#maplestory-root) #maplestory-root .custom-vp-tip > div.font-bold span {
  color: #8df3ff !important;
  text-shadow: 0 1px 4px rgba(0, 16, 28, 0.72) !important;
}

html.dark body:has(#maplestory-root) #maplestory-root .custom-vp-tip > ul,
html.dark body:has(#maplestory-root) #maplestory-root .custom-vp-tip > ul li {
  color: #e7f8fc !important;
  text-shadow: 0 1px 4px rgba(0, 16, 28, 0.68) !important;
}

html.dark body:has(#maplestory-root) #maplestory-root .custom-vp-tip > ul li > span {
  color: #8be9f4 !important;
  text-shadow: 0 1px 4px rgba(0, 16, 28, 0.72) !important;
}

html.dark body:has(#maplestory-root) #maplestory-root .custom-vp-tip > div[class*="border-t"] {
  color: #c8e6ed !important;
  border-color: rgba(141, 243, 255, 0.24) !important;
}

html.dark body:has(#maplestory-root) #maplestory-root .maple-pagination-controls button,
html.dark body:has(#maplestory-root) #maplestory-root .maple-pagination-controls input {
  color: #e8f8fc !important;
  background: rgba(8, 25, 38, 0.62) !important;
  border-color: rgba(141, 243, 255, 0.34) !important;
}

html.dark body:has(#maplestory-root) #maplestory-root .maple-pagination-controls button:hover:not(:disabled),
html.dark body:has(#maplestory-root) #maplestory-root .maple-pagination-controls input:focus {
  border-color: #8df3ff !important;
  background: rgba(16, 57, 73, 0.82) !important;
}

html.dark body:has(#maplestory-root) #maplestory-root .maple-pagination-controls button[type="submit"] {
  color: #072532 !important;
  background: #55ddec !important;
  border-color: #8df3ff !important;
  text-shadow: none !important;
}

/* Keep the ranking and survey surfaces in the same glass family as the
   update log, while leaving their existing content and interaction styles
   unchanged. */
#maplestory-root .maple-ranking-panel,
#maplestory-root .maple-survey-card {
  border-color: rgba(141, 243, 255, 0.24) !important;
  background:
    linear-gradient(135deg, rgba(224, 250, 255, 0.14), rgba(224, 250, 255, 0) 46%),
    linear-gradient(145deg, rgba(12, 35, 55, 0.62), rgba(16, 69, 86, 0.48)) !important;
  box-shadow:
    0 16px 38px rgba(1, 10, 20, 0.28),
    inset 0 1px rgba(235, 253, 255, 0.18),
    inset 0 -1px rgba(0, 13, 26, 0.2) !important;
  -webkit-backdrop-filter: blur(24px) saturate(140%) brightness(0.9) !important;
  backdrop-filter: blur(24px) saturate(140%) brightness(0.9) !important;
}

#maplestory-root .maple-survey-card {
  background: none !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
}

#maplestory-root .maple-survey-card::before {
  background:
    linear-gradient(135deg, rgba(224, 250, 255, 0.14), rgba(224, 250, 255, 0) 46%),
    linear-gradient(145deg, rgba(12, 35, 55, 0.62), rgba(16, 69, 86, 0.48)) !important;
  -webkit-backdrop-filter: blur(22px) saturate(150%) !important;
  backdrop-filter: blur(22px) saturate(150%) !important;
}

html:not(.dark) body:has(#maplestory-root) #maplestory-root .maple-ranking-panel,
html:not(.dark) body:has(#maplestory-root) #maplestory-root .maple-survey-card {
  border-color: rgba(36, 94, 112, 0.28) !important;
  background:
    linear-gradient(135deg, rgba(255, 255, 255, 0.58), rgba(255, 255, 255, 0) 52%),
    linear-gradient(145deg, rgba(236, 249, 252, 0.74), rgba(201, 232, 239, 0.58)) !important;
  box-shadow:
    0 16px 38px rgba(18, 64, 91, 0.15),
    inset 0 1px rgba(255, 255, 255, 0.72),
    inset 0 -1px rgba(36, 94, 112, 0.1) !important;
  -webkit-backdrop-filter: blur(24px) saturate(135%) !important;
  backdrop-filter: blur(24px) saturate(135%) !important;
}

html:not(.dark) body:has(#maplestory-root) #maplestory-root .maple-survey-card {
  background: none !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
}

html:not(.dark) body:has(#maplestory-root) #maplestory-root .maple-survey-card::before {
  background:
    linear-gradient(135deg, rgba(255, 255, 255, 0.58), rgba(255, 255, 255, 0) 52%),
    linear-gradient(145deg, rgba(236, 249, 252, 0.74), rgba(201, 232, 239, 0.58)) !important;
  -webkit-backdrop-filter: blur(22px) saturate(150%) !important;
  backdrop-filter: blur(22px) saturate(150%) !important;
}

#maplestory-root .maple-character-loading-state {
  width: min(100%, 30rem);
}

html:not(.dark) #maplestory-root .maple-character-result-loading {
  color: var(--maple-light-text-muted) !important;
  background: rgba(236, 249, 252, 0.78) !important;
  border-color: rgba(36, 94, 112, 0.24) !important;
  box-shadow: 0 10px 28px rgba(18, 64, 91, 0.12) !important;
}

#maplestory-root .maple-character-loading-icon {
  color: #7dd3fc !important;
  box-shadow:
    inset 0 0 24px rgba(56, 189, 248, 0.1),
    0 8px 22px rgba(1, 10, 20, 0.16) !important;
}

html:not(.dark) #maplestory-root .maple-character-loading-icon {
  color: #087f94 !important;
  background: rgba(225, 246, 250, 0.78);
  border-color: rgba(8, 127, 148, 0.3);
  box-shadow:
    inset 0 0 24px rgba(8, 127, 148, 0.08),
    0 8px 22px rgba(18, 64, 91, 0.12) !important;
}

/* Light glass surfaces should not inherit the dark-art text treatment.
   Keep the surface shadow, but remove text shadows from the survey label and
   update-log copy where they otherwise appear as black halos. */
html:not(.dark) body:has(#maplestory-root) #maplestory-root .maple-survey-eyebrow,
html:not(.dark) body:has(#maplestory-root) #maplestory-root .custom-vp-tip,
html:not(.dark) body:has(#maplestory-root) #maplestory-root .custom-vp-tip * {
  text-shadow: none !important;
}

/* Exported character-card colors are theme-independent. Keep these rules last
   so light-mode utility remapping cannot alter the preview or generated PNG. */
#maplestory-root .maple-character-share-card .maple-share-card-name,
#maplestory-root .maple-character-share-card .maple-share-card-stat-label,
#maplestory-root .maple-character-share-card .maple-share-card-stat-value,
#maplestory-root .maple-character-share-card .maple-share-card-brand {
  color: #ffffff !important;
  -webkit-text-fill-color: #ffffff !important;
}

#maplestory-root .maple-character-share-card .maple-share-card-identity,
#maplestory-root .maple-character-share-card .maple-share-card-power-title,
#maplestory-root .maple-character-share-card .maple-share-card-bright-text,
#maplestory-root .maple-character-share-card .maple-share-card-url,
#maplestory-root .maple-character-share-card .maple-share-card-date,
#maplestory-root .maple-character-share-card .maple-share-card-hexa-title {
  color: #ecfeff !important;
  -webkit-text-fill-color: #ecfeff !important;
}

#maplestory-root .maple-character-share-card .maple-share-card-level,
#maplestory-root .maple-character-share-card .maple-share-card-power,
#maplestory-root .maple-character-share-card .maple-share-card-rank {
  color: #fde68a !important;
  -webkit-text-fill-color: #fde68a !important;
}

#maplestory-root .maple-character-share-card .maple-share-card-hexa-value {
  color: #e9d5ff !important;
  -webkit-text-fill-color: #e9d5ff !important;
}

#maplestory-root .maple-character-share-card .maple-share-card-hexa-track {
  background: rgba(7, 21, 38, 0.68) !important;
  border-color: rgba(207, 250, 254, 0.28) !important;
}

#maplestory-root .maple-character-share-card .maple-share-card-hexa-fill {
  background: linear-gradient(90deg, #38bdf8 0%, #818cf8 55%, #e879f9 100%) !important;
  box-shadow: 0 0 8px rgba(129, 140, 248, 0.72) !important;
}

html:not(.dark) #maplestory-root .maple-character-card-loading {
  color: #67e8f9 !important;
}

/* AI 健檢 has its own light surface; do not let the dark analysis palette
   make the result, warning, or action controls unreadable in light mode. */
html:not(.dark) #maplestory-root .maple-ai-result-panel {
  color: #1e293b !important;
  background: #f8fafc !important;
  border-color: #c7d2fe !important;
  box-shadow: 0 12px 30px rgba(51, 65, 85, 0.14) !important;
}

html:not(.dark) #maplestory-root .maple-ai-result-heading {
  color: #4338ca !important;
  border-color: #c7d2fe !important;
}

html:not(.dark) #maplestory-root .maple-ai-result-heading.text-amber-400 {
  color: #b45309 !important;
  border-color: #fcd34d !important;
}

html:not(.dark) #maplestory-root .maple-ai-analyzing .text-slate-500,
html:not(.dark) #maplestory-root .maple-ai-analyzing .text-slate-600 {
  color: #475569 !important;
}

html:not(.dark) #maplestory-root .maple-ai-analyzing .text-indigo-300,
html:not(.dark) #maplestory-root .maple-ai-analyzing .text-indigo-400,
html:not(.dark) #maplestory-root .maple-ai-analyzing .text-indigo-500 {
  color: #4f46e5 !important;
}

html:not(.dark) #maplestory-root .maple-ai-analyzing .text-amber-400 {
  color: #b45309 !important;
}

html:not(.dark) #maplestory-root .maple-ai-warning {
  color: #92400e !important;
  background: #fffbeb !important;
  border-color: #fcd34d !important;
}

html:not(.dark) #maplestory-root .maple-ai-warning p,
html:not(.dark) #maplestory-root .maple-ai-warning .text-slate-300,
html:not(.dark) #maplestory-root .maple-ai-warning .text-slate-400 {
  color: #475569 !important;
}

html:not(.dark) #maplestory-root .maple-ai-warning .text-yellow-400,
html:not(.dark) #maplestory-root .maple-ai-warning .text-yellow-500 {
  color: #a16207 !important;
}

html:not(.dark) #maplestory-root .maple-ai-warning-cancel {
  color: #334155 !important;
  background: #e2e8f0 !important;
}

html:not(.dark) #maplestory-root .maple-ai-warning-cancel:hover,
html:not(.dark) #maplestory-root .maple-ai-warning-cancel:focus-visible {
  color: #0f172a !important;
  background: #cbd5e1 !important;
}

html:not(.dark) #maplestory-root .maple-ai-warning-continue {
  color: #92400e !important;
  background: #fef3c7 !important;
  border-color: #f59e0b !important;
}

html:not(.dark) #maplestory-root .maple-ai-warning-continue:hover,
html:not(.dark) #maplestory-root .maple-ai-warning-continue:focus-visible {
  color: #78350f !important;
  background: #fde68a !important;
  border-color: #d97706 !important;
}

html:not(.dark) #maplestory-root .maple-ai-error {
  color: #9f1239 !important;
  background: #fff1f2 !important;
  border-color: #fda4af !important;
}

html:not(.dark) #maplestory-root .maple-ai-markdown {
  color: #334155 !important;
}

html:not(.dark) #maplestory-root .maple-ai-markdown h1,
html:not(.dark) #maplestory-root .maple-ai-markdown h2,
html:not(.dark) #maplestory-root .maple-ai-markdown h3 {
  color: #4338ca !important;
}

html:not(.dark) #maplestory-root .maple-ai-markdown strong {
  color: #3730a3 !important;
}

html:not(.dark) #maplestory-root .maple-ai-markdown th {
  color: #3730a3 !important;
  background-color: #e0e7ff !important;
}

html:not(.dark) #maplestory-root .maple-ai-markdown tr:nth-child(even) {
  background-color: #eef2ff !important;
}

html:not(.dark) #maplestory-root .maple-ai-actions {
  border-color: #c7d2fe !important;
}

html:not(.dark) #maplestory-root .maple-ai-retry-button {
  color: #047857 !important;
  background: #ecfdf5 !important;
}

html:not(.dark) #maplestory-root .maple-ai-retry-button:hover,
html:not(.dark) #maplestory-root .maple-ai-retry-button:focus-visible {
  color: #065f46 !important;
  background: #d1fae5 !important;
}

html:not(.dark) #maplestory-root .maple-ai-settings-button {
  color: #4338ca !important;
  background: #eef2ff !important;
}

html:not(.dark) #maplestory-root .maple-ai-settings-button:hover,
html:not(.dark) #maplestory-root .maple-ai-settings-button:focus-visible {
  color: #3730a3 !important;
  background: #e0e7ff !important;
}

html:not(.dark) #maplestory-root .maple-ai-retry-button svg,
html:not(.dark) #maplestory-root .maple-ai-settings-button svg {
  color: currentColor !important;
}

/* AI key settings is opened from the same action stack.  Keep its close and
   confirmation controls readable in light mode as well. */
html:not(.dark) #maplestory-root .maple-key-settings-modal {
  color: #1e293b !important;
  background: #f8fafc !important;
  border-color: #cbd5e1 !important;
}

html:not(.dark) #maplestory-root .maple-key-settings-close {
  color: #64748b !important;
}

html:not(.dark) #maplestory-root .maple-key-settings-close:hover,
html:not(.dark) #maplestory-root .maple-key-settings-close:focus-visible {
  color: #0f172a !important;
}

html:not(.dark) #maplestory-root .maple-key-settings-done {
  color: #ffffff !important;
  -webkit-text-fill-color: #ffffff !important;
  background: linear-gradient(135deg, #4f46e5, #6366f1) !important;
  box-shadow: 0 6px 16px rgba(79, 70, 229, 0.24) !important;
}

html:not(.dark) #maplestory-root .maple-key-settings-done:hover,
html:not(.dark) #maplestory-root .maple-key-settings-done:focus-visible {
  background: linear-gradient(135deg, #4338ca, #4f46e5) !important;
  box-shadow: 0 8px 20px rgba(79, 70, 229, 0.34) !important;
}
</style>
