<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useData, withBase } from 'vitepress'
import './home/homeLiquidApple.css'
import './portraitLight.css'
import { data as allPosts } from '../theme/posts.data'
import { HOME_EVENTS, fetchHomePowerRanking, type HomePowerRankingSummary, fetchPopularPosts, getLocalizedPosts, type HomePostItem } from './home/homeData'
import HomeHeroVision from './home/HomeHeroVision.vue'
import HomeBentoGrid from './home/HomeBentoGrid.vue'
import HomeSpotlight from './home/HomeSpotlight.vue'
import HomeJournalRail from './home/HomeJournalRail.vue'
import { THEME_CHANGE_EVENT, selectBackgroundTheme } from '../theme/background/themes'
import siteLogo from '../theme/assets/animations/logo.webp?url'
import christmasLogo from '../theme/background/assets/christmas/christmas-logo.webp?url'

const { lang } = useData()
const en = computed(() => lang.value.startsWith('en'))
const allLocalizedPosts = computed(() => getLocalizedPosts(allPosts, en.value, Number.POSITIVE_INFINITY))
const basePosts = computed(() => allLocalizedPosts.value.slice(0, 9))
const popularPosts = ref<HomePostItem[]>(basePosts.value)
const railPosts = computed(() => popularPosts.value.length >= 4
  ? popularPosts.value.slice(1, 9) : popularPosts.value)
const scrolled = ref(false)
const root = ref<HTMLElement>()
const themeId = ref('')
const has3dScene = computed(() => themeId.value === 'mapleforest' || themeId.value === 'henesys')
const logo = computed(() => themeId.value === 'halloween' ? withBase('/halloween_logo.png')
  : themeId.value === 'christmas' ? christmasLogo : siteLogo)
const footerVisible = ref(false)
const powerRanking = ref<HomePowerRankingSummary | null>(null)
let startCounter: (() => void) | undefined
let counted = false
watch(powerRanking, () => {
  startCounter?.()
  scheduleRefresh()
}, { flush: 'post' })

const reduced = ref(false)
const userPaused = ref(false)
const paused = computed(() => reduced.value || userPaused.value)

let mounted = false
let ctx: gsap.Context | undefined
let mm: gsap.MatchMedia | undefined
let footerView: IntersectionObserver | undefined
let themeView: MutationObserver | undefined
let motion: MediaQueryList
let roamFrame = 0
let refreshFrame = 0
let requestSeq = 0
let refreshTriggers: (() => void) | undefined

function scheduleRefresh() {
  if (!mounted || !refreshTriggers) return
  cancelAnimationFrame(refreshFrame)
  refreshFrame = requestAnimationFrame(() => {
    if (mounted) refreshTriggers?.()
  })
}

async function loadPopularPosts() {
  const seq = ++requestSeq
  popularPosts.value = basePosts.value
  if (!mounted) return
  const ranked = await fetchPopularPosts(allLocalizedPosts.value, 9).catch(() => null)
  if (!mounted || seq !== requestSeq) return
  if (ranked) popularPosts.value = ranked
  scheduleRefresh()
}

watch(en, loadPopularPosts, { immediate: false })

function syncScroll() {
  scrolled.value = window.scrollY > 140
}

function syncMotion() {
  reduced.value = motion.matches
}

function syncTheme(event?: Event) {
  themeId.value = (event as CustomEvent | undefined)?.detail?.theme
    ?? document.documentElement.dataset.backgroundTheme ?? ''
}

function handleExplore() {
  root.value?.querySelector('.hb-vision-section')?.scrollIntoView({
    behavior: reduced.value ? 'auto' : 'smooth',
  })
}

function handleRoam() {
  if (has3dScene.value) {
    window.dispatchEvent(new CustomEvent(HOME_EVENTS.OPEN_ROAM))
    return
  }
  selectBackgroundTheme('mapleforest', true)
  cancelAnimationFrame(roamFrame)
  roamFrame = requestAnimationFrame(() => {
    if (themeId.value === 'mapleforest') {
      window.scrollTo({ top: 0, behavior: reduced.value ? 'auto' : 'smooth' })
    }
  })
}

function sendProgress(progress: number) {
  window.dispatchEvent(new CustomEvent(HOME_EVENTS.SCROLL, { detail: { progress } }))
}

onMounted(async () => {
  mounted = true
  void fetchHomePowerRanking(withBase('/maplestory/rankings/current.json'), 4).then(result => {
    if (mounted) powerRanking.value = result
  })
  syncScroll()
  window.addEventListener('scroll', syncScroll, { passive: true })
  void loadPopularPosts()
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  syncMotion()
  motion.addEventListener('change', syncMotion)
  syncTheme()
  window.addEventListener(THEME_CHANGE_EVENT, syncTheme)
  themeView = new MutationObserver(() => syncTheme())
  themeView.observe(document.documentElement, { attributeFilter: ['data-background-theme'] })

  const footer = document.querySelector('.BlogVPFooter')
  if (footer) {
    footerView = new IntersectionObserver(([entry]) => {
      footerVisible.value = entry.intersectionRatio >= 0.99
    }, { threshold: 0.99 })
    footerView.observe(footer)
  }

  const [{ gsap }, { ScrollTrigger }] = await Promise.all([
    import('gsap'), import('gsap/ScrollTrigger'),
  ])
  if (!mounted || !root.value) return
  gsap.registerPlugin(ScrollTrigger)
  refreshTriggers = () => ScrollTrigger.refresh()
  const page = root.value
  ctx = gsap.context(() => {
    mm = gsap.matchMedia()
    mm.add({
      desktop: '(min-width: 960px) and (prefers-reduced-motion: no-preference)',
      mobile: '(max-width: 959px) and (prefers-reduced-motion: no-preference)',
      reduce: '(prefers-reduced-motion: reduce)',
    }, (media) => {
      const { desktop, reduce } = media.conditions!
      // Reverting the previous media context restores the fully visible SSR styles.
      if (reduce) return

      // The description contains bare text. Compose both phases through one
      // pair of paused tweens per container so scrolling during entry never races it.
      const details = Array.from(page.querySelectorAll('.hb-hero-description, .hb-hero-actions'))
      const playIntro = window.scrollY <= 120
      const entries = details.map(() => ({ progress: playIntro ? 0 : 1 }))
      const exit = { progress: 0 }
      const controls = details.map(element => ({
        fade: gsap.fromTo(element, { opacity: 0 }, { opacity: 1, paused: true, ease: 'none' }),
        lift: gsap.fromTo(element, { y: 18 }, { y: -18, paused: true, ease: 'none' }),
      }))
      function renderDetails() {
        controls.forEach(({ fade, lift }, index) => {
          const entry = entries[index].progress
          fade.progress(entry * (1 - exit.progress))
          lift.progress((entry + exit.progress) / 2)
        })
      }

      if (playIntro) {
        const lines = Array.from(page.querySelectorAll('.hb-hero-title-line'))
        const spacing = lines.map(line => getComputedStyle(line).letterSpacing)
        const intro = gsap.timeline({ defaults: { ease: 'power4.out' } })
        intro.from('.hb-hero-brand', {
          opacity: 0, y: 12, duration: 0.55, clearProps: 'opacity,transform',
        })
          .fromTo(lines, {
            yPercent: 108, clipPath: 'inset(0% 0% 100% 0%)', letterSpacing: '0.012em', opacity: 0.01,
          }, {
            yPercent: 0, clipPath: 'inset(0% 0% 0% 0%)', opacity: 1,
            letterSpacing: (index: number) => spacing[index],
            duration: 0.9, stagger: 0.12, clearProps: 'clipPath,letterSpacing,transform,opacity',
          })
          .from('.hb-hero-sparkle', {
            scale: 0.5, rotation: -25, opacity: 0, duration: 0.65, clearProps: 'opacity,transform',
          }, '-=0.45')
          .to(entries, {
            progress: 1, stagger: 0.08, duration: 0.7, onUpdate: renderDetails,
          }, '-=0.55')
      }

      const depth = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: '.hb-hero-stage', start: 'top top', end: 'bottom top', scrub: 0.45 },
      })
      depth.fromTo('.hb-hero-title-wrap', { scale: 1, y: 0, opacity: 1 }, {
        scale: desktop ? 1.09 : 1.05, y: desktop ? -28 : -20, opacity: 0, duration: 1,
      }, 0)
      depth.to(exit, { progress: 1, duration: 0.65, onUpdate: renderDetails }, 0)
      renderDetails()

      const vision = gsap.timeline({
        scrollTrigger: {
          trigger: '.hb-vision-section',
          ...(desktop
            ? { pin: true, scrub: 0.55, start: 'top top', end: '+=145%' }
            : { scrub: 0.3, start: 'top top+=64', end: 'bottom bottom' }),
        },
      })
      vision.fromTo('.hb-vision-line', {
        opacity: (index: number) => index === 0 ? 0.92 : desktop ? 0.36 : 0.16,
        y: (index: number) => index === 0 ? 0 : desktop ? 16 : 22,
      }, {
        opacity: 1, y: 0, duration: 1, stagger: 1, ease: 'power2.out',
      })
      if (!desktop) vision.to({}, { duration: 0.35 })
      vision.fromTo('.hb-vision-progress-bar', { scaleX: 0, transformOrigin: 'left center' },
        { scaleX: 1, duration: vision.duration(), ease: 'none' }, 0)

      function reveal(selector: string, scale = 1) {
        const items = page.querySelectorAll<HTMLElement>(selector)
        if (!items.length) return
        gsap.set(items, { opacity: 0, y: desktop ? 24 : 12, ...(scale !== 1 && { scale }) })
        ScrollTrigger.batch(Array.from(items), {
          start: 'clamp(top 92%)',
          once: true,
          onEnter(batch) {
            // Batch callbacks run later, so explicitly register their tweens for cleanup.
            if (!mounted || media.isReverted) return
            media.add(() => {
              gsap.to(batch, {
                opacity: 1, y: 0, ...(scale !== 1 && { scale: 1 }),
                duration: desktop ? 0.72 : 0.45, stagger: desktop ? 0.085 : 0.045,
                ease: 'power3.out', clearProps: 'opacity,transform',
              })
            })
          },
        })
      }

      reveal('.hb-bento-head, .hb-bento-card')
      const counter = page.querySelector<HTMLElement>('.hb-bento-counter')
      let tween: gsap.core.Tween | undefined
      if (counter) {
        const animate = () => {
          const target = Number(counter.dataset.target)
          if (!(target > 0) || counted || reduced.value) return
          counted = true
          const count = { value: Math.round(target * 0.65) }
          tween = gsap.to(count, {
            value: target, duration: 0.9, ease: 'power2.out',
            onUpdate() {
              counter.textContent = Math.round(count.value).toLocaleString()
            },
          })
        }
        startCounter = () => {
          if (counter.getBoundingClientRect().top < window.innerHeight) animate()
        }
        ScrollTrigger.create({ trigger: counter, start: 'top 100%', once: true, onEnter: animate })
        startCounter()
      }
      gsap.fromTo('.hb-radar-shape', {
        scale: 0.72, opacity: 0.25, svgOrigin: '0 0',
      }, {
        scale: 1, opacity: 1, duration: 0.9, ease: 'power3.out',
        clearProps: 'opacity,transform',
        scrollTrigger: { trigger: '.hb-radar-shape', start: 'top 84%', once: true },
      })

      if (desktop) {
        gsap.from('.hb-spotlight-stage', {
          opacity: 0, duration: 0.72, ease: 'power3.out', clearProps: 'opacity',
          scrollTrigger: { trigger: '.hb-spotlight-stage', start: 'top 92%', once: true },
        })
        gsap.fromTo('.hb-spotlight-stage', { y: 24 }, {
          y: -22, ease: 'none',
          scrollTrigger: {
            trigger: '.hb-spotlight-section', start: 'top bottom', end: 'bottom top', scrub: 0.55,
          },
        })
      } else {
        reveal('.hb-spotlight-stage')
      }
      reveal('.hb-spotlight-card')
      reveal('.hb-journal-section > :first-child:not(.hb-journal-rail), .hb-journal-card')
      return () => {
        startCounter = undefined
        tween?.kill()
        const target = powerRanking.value?.items[0]?.combatPower
        if (counter && target) counter.textContent = target.toLocaleString()
      }
    }, page)

    let lastProgress = -1
    ScrollTrigger.create({
      trigger: page, start: 'top top', end: 'bottom bottom', scrub: true,
      refreshPriority: -1,
      onUpdate({ progress }) {
        if (Math.abs(progress - lastProgress) <= 0.001) return
        lastProgress = progress
        sendProgress(progress)
      },
    })
  }, page)

  // ScrollTrigger already debounces viewport resize. Refresh again after font layout.
  document.fonts.ready.then(scheduleRefresh)
})

onUnmounted(() => {
  mounted = false
  window.removeEventListener('scroll', syncScroll)
  cancelAnimationFrame(roamFrame)
  cancelAnimationFrame(refreshFrame)
  motion.removeEventListener('change', syncMotion)
  window.removeEventListener(THEME_CHANGE_EVENT, syncTheme)
  footerView?.disconnect()
  themeView?.disconnect()
  mm?.revert()
  ctx?.revert()
  sendProgress(0)
})
</script>

<template>
  <div ref="root" class="astra hb-apple-home"
    :class="{ english: en, paused, 'footer-visible': footerVisible, 'hb-home-scrolled': scrolled }">
    <HomeHeroVision
      :en="en" :logo="logo" :theme-id="themeId" :has3d-scene="has3dScene"
      @explore="handleExplore" @roam="handleRoam"
    />
    <HomeBentoGrid :ranking="powerRanking" :en="en" :latest-post="popularPosts[0] ?? null" :has3d-scene="has3dScene" @roam="handleRoam" />
    <HomeSpotlight :en="en" :paused="paused" :theme-id="themeId" @toggle-pause="userPaused = !userPaused" />
    <HomeJournalRail :en="en" :posts="railPosts" />
  </div>
</template>

<style scoped>
:global(body:has(.astra.footer-visible) .global-scroll-cue) { display: none !important }
</style>
