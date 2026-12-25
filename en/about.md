---
title: About Me
image: /holybear.png
description: Meet HolyBear through Android and HyperOS customization, web experiences, game tools, and technical writing.
head:
  - - meta
    - name: robots
      content: max-image-preview:none
sidebar: false
aside: false
toc: false
class: about-page
pageClass: custom-footer-layout
---

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import halloweenTechIslandAvatarUrl from '../.vitepress/theme/background/assets/halloween/halloween-tech-island-character.png?url'
import { THEME_CHANGE_EVENT, THEME_STORAGE_KEY } from '../.vitepress/theme/background/themes'

const isHalloweenSelected = () => {
  if (typeof document === 'undefined') return false
  if (
    document.body.classList.contains('theme-halloween') ||
    document.documentElement.dataset.backgroundTheme === 'halloween'
  ) {
    return true
  }
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'halloween'
  } catch {
    return false
  }
}

const isHalloweenTheme = ref(isHalloweenSelected())

const updateSeasonalAvatar = (event: Event) => {
  isHalloweenTheme.value = (event as CustomEvent<{ theme?: string }>).detail?.theme === 'halloween'
}

onMounted(() => {
  isHalloweenTheme.value = isHalloweenSelected()
  window.addEventListener(THEME_CHANGE_EVENT, updateSeasonalAvatar)
})

onBeforeUnmount(() => {
  window.removeEventListener(THEME_CHANGE_EVENT, updateSeasonalAvatar)
})
</script>

<figure class="about-visual" :class="{ 'is-halloween-visual': isHalloweenTheme }">
  <img class="about-visual__backdrop no-zoom" :src="isHalloweenTheme ? halloweenTechIslandAvatarUrl : '/holybear.png'" alt="" aria-hidden="true" />
  <img class="about-visual__image no-zoom" :src="isHalloweenTheme ? halloweenTechIslandAvatarUrl : '/holybear.png'" alt="HolyBear character artwork" width="2528" height="1684" />
  <figcaption class="about-visual__meta">
    <span>HOLYBEAR / CHARACTER VISUAL</span>
    <span>HolyBearTW · TAIWAN</span>
  </figcaption>
</figure>

<section class="about-lead">
  <div class="about-lead__title">
    <p class="about-kicker">HELLO, I’M HOLYBEAR</p>
    <h1>I like turning the things I love into <span>things that truly work.</span></h1>
  </div>
  <div class="about-lead__copy">
    <p>I’m HolyBear. Instead of defining myself with one fixed label, I usually begin with something that feels awkward in everyday use. I take the problem apart, test it from different angles, then turn the answer into a module, a tool, a website, or a note that someone else can follow.</p>
    <p>Technology is more than a list of specifications to me. It is how I bring the systems, games, and creative ideas I care about closer to the way I believe they should feel.</p>
    <p>I founded <a href="/en/company">HolyBearTW</a> in 2025. We build web tools and interactive experiences that help players explore game data and understand their characters through AI-assisted analysis.</p>
    <div class="about-actions">
      <a class="about-button about-button--primary" href="/en/mod">Explore my work <span aria-hidden="true">→</span></a>
      <a class="about-button" href="https://github.com/HolyBearTW" target="_blank" rel="noopener">GitHub <span aria-hidden="true">↗</span></a>
    </div>
  </div>
</section>

<div class="about-signals" aria-label="HolyBear's creative principles">
  <article>
    <span>01</span>
    <strong>Start with real use</strong>
    <p>I meet the problem before I decide what to build. My work is not made just for display; it is an answer I would keep using myself.</p>
  </article>
  <article>
    <span>02</span>
    <strong>Keep the personality</strong>
    <p>ACG, games, and character culture are part of who I am. Useful things do not have to feel generic; function can have a distinct voice too.</p>
  </article>
  <article>
    <span>03</span>
    <strong>Explain the process</strong>
    <p>I document the limits, the wrong turns, and the real outcome so that one solution can help people beyond my own computer.</p>
  </article>
</div>

<section class="about-section about-section--work">
  <header class="about-section__heading">
    <div>
      <p class="about-kicker">WHAT I BUILD</p>
      <h2>Most of my work starts with one question:<br>“Could this be better?”</h2>
    </div>
    <p>The subjects may look different, but the method stays the same: understand the real need, then use just enough technology to finish the job well.</p>
  </header>

  <div class="about-work-grid">
    <article class="about-work-card about-work-card--violet">
      <div class="about-work-card__top"><span>01</span><small>ANDROID / HYPEROS</small></div>
      <h3>Make the phone feel better every day</h3>
      <p>From system apps and Magisk modules to performance tuning and Traditional Chinese localization, I care about the details people touch every day—not merely whether a feature launches.</p>
      <ul><li>System experience and interface tuning</li><li>Modules, themes, and fonts</li><li>Traditional Chinese adaptation</li></ul>
    </article>
    <article class="about-work-card about-work-card--cyan">
      <div class="about-work-card__top"><span>02</span><small>WEB / INTERFACE</small></div>
      <h3>Give content and tools a useful home</h3>
      <p>I maintain this site with VitePress, Vue, and React, shaping complex information into interfaces that are clear, usable, and worth exploring.</p>
      <ul><li>Personal sites and content systems</li><li>Interactive tools and data presentation</li><li>Desktop, mobile, light, and dark experiences</li></ul>
    </article>
    <article class="about-work-card about-work-card--rose">
      <div class="about-work-card__top"><span>03</span><small>GAME / DATA</small></div>
      <h3>Turn game data into answers players can use</h3>
      <p>My MapleStory character and combat analysis tools go beyond looking up numbers. They translate calculations, equipment, and growth options into information that helps players decide what to do next.</p>
      <ul><li>Character and equipment data</li><li>Combat analysis and scenario estimates</li><li>Player-first language and design</li></ul>
    </article>
    <article class="about-work-card about-work-card--amber">
      <div class="about-work-card__top"><span>04</span><small>NOTES / OPEN SOURCE</small></div>
      <h3>Leave the path for the next person</h3>
      <p>Technical notes, release details, and open-source work are the other half of a project. Readers should know what it does, why it works this way, and where its limits remain.</p>
      <ul><li>Implementation and troubleshooting notes</li><li>Release and usage documentation</li><li>Open work that others can continue</li></ul>
    </article>
  </div>
</section>

<section class="about-section about-process">
  <div class="about-process__statement">
    <p class="about-kicker">HOW I WORK</p>
    <h2>I’m less interested in looking impressive.<br><span>I care whether the result holds up.</span></h2>
    <p>I like keeping the playful, slightly dramatic side of a project alive. But when it comes to features, data, and explanations, the work needs to be honest and specific. Those two sides are not opposites—they are what make the work feel like mine.</p>
  </div>
  <ol class="about-process__list">
    <li><span>01</span><div><strong>Find the real problem first</strong><p>Before adding features, I work out where people are actually stuck and whether the problem is worth solving.</p></div></li>
    <li><span>02</span><div><strong>Build something I would use every day</strong><p>I keep refining the interaction, speed, and visual details instead of treating “it runs” as the finish line.</p></div></li>
    <li><span>03</span><div><strong>Record the outcome honestly</strong><p>I separate what worked, what failed, and what remains unverified so the work still makes sense when I revisit it later.</p></div></li>
  </ol>
</section>

<section class="about-contact">
  <div class="about-contact__copy">
    <p class="about-kicker">KEEP IN TOUCH</p>
    <h2>My work is the quickest way to know me.</h2>
    <p>Start with the portfolio or the writing on this site. If you would like to talk about Android, open source, web work, game tools, or creative ideas, you are also welcome to reach me on Telegram.</p>
    <div class="about-actions">
      <a class="about-button about-button--primary" href="https://t.me/HolyBearTW" target="_blank" rel="noopener">Open Telegram <span aria-hidden="true">↗</span></a>
      <a class="about-button" href="/blog/">Read the blog <span aria-hidden="true">→</span></a>
    </div>
  </div>
  <div class="about-contact__qr">
    <img src="/image/about/holybear_tg.png" alt="HolyBear Telegram QR code" />
    <p><strong>HolyBearTW</strong><span>Scan the QR code to add me, and please tell me where you found my work.</span></p>
  </div>
</section>

<style>
.about-page .vp-doc > h1 { display: none; }
.about-page .vp-doc :is(h1, h2, h3, p) { margin-top: 0; }
.about-page .vp-doc :is(.about-section, .about-lead, .about-contact) h2 { padding-top: 0 !important; border-top: 0 !important; }
.about-page .vp-doc a { text-decoration: none; }
.about-visual { position: relative; isolation: isolate; overflow: hidden; margin: 0 0 1rem !important; border: 1px solid rgba(180, 103, 255, .3); border-radius: 28px; clip-path: inset(0 round 28px); background: var(--hb-card-light), rgba(10, 8, 22, .34); box-shadow: var(--hb-card-shadow); }
.about-visual__backdrop { position: absolute; inset: 0; z-index: 0; width: 100%; height: 100%; max-width: none !important; margin: 0 !important; object-fit: cover; object-position: center; filter: blur(36px) saturate(130%) brightness(.45); transform: scale(1.24); opacity: .95; pointer-events: none; user-select: none; }
.about-visual__image { position: relative; z-index: 1; display: block; width: auto; max-width: 100%; height: auto; margin: 0 auto !important; object-fit: contain; -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 11%, #000 89%, transparent 100%); mask-image: linear-gradient(90deg, transparent 0%, #000 11%, #000 89%, transparent 100%); }
.about-visual.is-halloween-visual { background: radial-gradient(circle at 50% 54%, rgba(44, 12, 62, .42), rgba(10, 8, 22, .36) 74%); }
.about-visual.is-halloween-visual .about-visual__image { aspect-ratio: 2528 / 1684; object-fit: contain; object-position: center bottom; }
.about-visual__meta { position: relative; z-index: 2; display: flex; justify-content: space-between; gap: 1rem; padding: .72rem 1rem; border-top: 1px solid rgba(194, 129, 255, .24); color: rgba(244, 234, 255, .86); background: rgba(12, 8, 26, .44); -webkit-backdrop-filter: blur(8px) saturate(140%); backdrop-filter: blur(8px) saturate(140%); text-shadow: 0 1px 2px rgba(0, 6, 16, .8); font-size: .7rem; font-weight: 750; letter-spacing: .13em; }
.about-lead { display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(300px, .92fr); gap: clamp(2rem, 5vw, 4.5rem); padding: clamp(2rem, 6vw, 4.5rem) clamp(.2rem, 2vw, 1.25rem); align-items: start; }
.about-kicker { margin-bottom: .7rem !important; color: #a76bec; font-size: .76rem; font-weight: 850; letter-spacing: .16em; }
.about-lead h1 { margin: 0; border: 0; color: var(--vp-c-text-1); font-size: clamp(2.35rem, 5.8vw, 4.5rem); line-height: 1.08; letter-spacing: -.04em; text-wrap: balance; }
.about-lead h1 span, .about-process__statement h2 span { color: #b57aff; }
.about-lead__copy > p { color: var(--vp-c-text-2); font-size: 1rem; line-height: 1.9; }
.about-actions { display: flex; flex-wrap: wrap; gap: .7rem; margin-top: 1.5rem; }
.about-page .vp-doc a.about-button { display: inline-flex; align-items: center; justify-content: center; gap: .5rem; padding: .72rem 1rem; border: 1px solid color-mix(in srgb, #a873ed 30%, var(--vp-c-divider)); border-radius: 12px; color: var(--vp-c-text-1); background: var(--hb-card-light), color-mix(in srgb, var(--vp-c-bg-soft) 30%, transparent); box-shadow: var(--hb-button-edge); font-size: .9rem; font-weight: 750; transition: transform .18s ease, border-color .18s ease, background .18s ease; }
.about-page .vp-doc a.about-button:hover { transform: translateY(-2px); border-color: #aa70ef; background: color-mix(in srgb, #a66cea 11%, var(--vp-c-bg-soft)); }
.about-page .vp-doc a.about-button--primary { border-color: #a970ed; color: #fff !important; background: #7d3fc0; }
.about-page .vp-doc a.about-button--primary:hover { background: #9254d6; }
.about-signals { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .8rem; margin: 0 0 4.5rem; }
.about-signals article { padding: 1.2rem; border: 1px solid var(--vp-c-divider); border-radius: 18px; background: var(--hb-card-light), color-mix(in srgb, var(--vp-c-bg-soft) 28%, transparent); box-shadow: var(--hb-button-edge); }
.about-signals article > span { display: block; margin-bottom: 1.3rem; color: #aa70ef; font-size: .75rem; font-weight: 850; }
.about-signals strong { display: block; margin-bottom: .45rem; font-size: 1rem; }
.about-signals p { margin: 0; color: var(--vp-c-text-2); font-size: .86rem; line-height: 1.75; }
.about-section { margin-top: 4rem; }
.about-section__heading { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(280px, .75fr); gap: 2rem; align-items: end; margin-bottom: 1.4rem; }
.about-section__heading h2, .about-process__statement h2, .about-contact h2 { margin: 0; border: 0; font-size: clamp(1.75rem, 4vw, 2.65rem); line-height: 1.28; letter-spacing: -.025em; }
.about-section__heading > p { margin-bottom: 0; color: var(--vp-c-text-2); line-height: 1.85; }
.about-work-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
.about-work-card { --about-accent: #b47aff; position: relative; overflow: hidden; padding: clamp(1.3rem, 3vw, 1.8rem); border: 1px solid color-mix(in srgb, var(--about-accent) 28%, var(--vp-c-divider)); border-radius: 22px; background: var(--hb-card-light), linear-gradient(145deg, color-mix(in srgb, var(--about-accent) 12%, transparent), color-mix(in srgb, var(--vp-c-bg) 28%, transparent)); box-shadow: var(--hb-button-edge); }
.about-work-card::after { position: absolute; top: -58px; right: -58px; width: 160px; height: 160px; border: 1px solid color-mix(in srgb, var(--about-accent) 26%, transparent); border-radius: 50%; content: ''; pointer-events: none; }
.about-work-card--cyan { --about-accent: #43ced9; }
.about-work-card--rose { --about-accent: #eb719f; }
.about-work-card--amber { --about-accent: #e9a84b; }
.about-work-card__top { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1.3rem; color: var(--about-accent); }
.about-work-card__top span { font-size: 1.65rem; font-weight: 850; }
.about-work-card__top small { font-size: .68rem; font-weight: 850; letter-spacing: .12em; }
.about-work-card h3 { margin: 0 0 .55rem; font-size: 1.23rem; }
.about-work-card > p { color: var(--vp-c-text-2); font-size: .9rem; line-height: 1.75; }
.about-work-card ul { margin: 1rem 0 0 !important; padding: 0 !important; list-style: none !important; }
.about-work-card li { margin: 0; padding: .58rem 0; border-top: 1px solid color-mix(in srgb, var(--about-accent) 18%, var(--vp-c-divider)); color: var(--vp-c-text-1); font-size: .84rem; }
.about-work-card li::before { display: inline-block; width: .42rem; height: .42rem; margin: 0 .65rem .08rem 0; border-radius: 50%; background: var(--about-accent); content: ''; }
.about-process { display: grid; grid-template-columns: minmax(0, .9fr) minmax(320px, 1.1fr); gap: clamp(2rem, 6vw, 5rem); padding: clamp(1.6rem, 4vw, 2.5rem); border: 1px solid color-mix(in srgb, #a970ed 24%, var(--vp-c-divider)); border-radius: 24px; background: var(--hb-card-light), linear-gradient(135deg, rgba(143, 80, 210, .14), rgba(10, 20, 34, .34)); box-shadow: var(--hb-card-shadow); }
.about-process__statement > p:last-child { margin: 1rem 0 0; color: var(--vp-c-text-2); line-height: 1.85; }
.about-process__list { margin: 0 !important; padding: 0 !important; list-style: none !important; }
.about-process__list li { display: grid; grid-template-columns: 2.2rem 1fr; gap: .8rem; margin: 0; padding: 1rem 0; border-top: 1px solid var(--vp-c-divider); }
.about-process__list li:first-child { padding-top: 0; border-top: 0; }
.about-process__list li > span { color: #a970ed; font-size: .75rem; font-weight: 850; }
.about-process__list strong { display: block; margin-bottom: .25rem; }
.about-process__list p { margin: 0; color: var(--vp-c-text-2); font-size: .86rem; line-height: 1.7; }
.about-contact { display: grid; grid-template-columns: minmax(0, 1fr) minmax(280px, .75fr); gap: clamp(1.5rem, 5vw, 4rem); margin-top: 4rem; padding: clamp(1.5rem, 5vw, 3.4rem); border-radius: 26px; color: #f8f3ff; background: var(--hb-card-light), radial-gradient(circle at 85% 10%, rgba(184, 99, 255, .22), transparent 40%), linear-gradient(135deg, rgba(14, 10, 26, .42), rgba(24, 12, 42, .46)); box-shadow: var(--hb-card-shadow); }
.about-contact .about-kicker { color: #cf9bff; }
.about-page .vp-doc .about-contact h2 { color: #fff !important; }
.about-contact__copy > p:not(.about-kicker) { max-width: 620px; color: #cabdd7; line-height: 1.85; }
.about-contact .about-button:not(.about-button--primary) { border-color: rgba(223, 192, 255, .28) !important; color: #f8efff !important; background: rgba(255,255,255,.06) !important; }
.about-contact__qr { display: grid; grid-template-columns: 128px 1fr; gap: 1rem; align-items: center; padding: 1rem; border: 1px solid rgba(221, 181, 255, .2); border-radius: 18px; background: rgba(255,255,255,.06); }
.about-contact__qr img { width: 128px; height: 128px; margin: 0; border-radius: 12px; background: #fff; object-fit: contain; }
.about-contact__qr p { margin: 0; }
.about-contact__qr strong, .about-contact__qr span { display: block; }
.about-contact__qr strong { margin-bottom: .35rem; color: #fff; }
.about-contact__qr span { color: #c5b8d0; font-size: .8rem; line-height: 1.6; }
/* 只有 QR Code 開燈箱：放大的是複製到 body 的圖片，補回白底，並暗化背後頁面方便掃描 */
.medium-zoom-image--opened[src$="/holybear_tg.png"] { border-radius: 16px; background: #fff !important; }
body:has(.medium-zoom-image--opened[src$="/holybear_tg.png"]) .medium-zoom-overlay { background: rgba(8, 4, 16, .72) !important; }
html:not(.dark) .about-page .about-signals article { border-color: rgba(83, 56, 113, .16); background: var(--hb-card-light), rgba(253, 251, 255, .44); box-shadow: var(--hb-button-edge); }
html:not(.dark) .about-page .about-work-card { background: var(--hb-card-light), linear-gradient(145deg, color-mix(in srgb, var(--about-accent) 10%, rgba(255,255,255,.5)), rgba(253, 251, 255, .38)); }
html:not(.dark) .about-page .about-process { background: var(--hb-card-light), linear-gradient(135deg, rgba(251,247,255,.52), rgba(255,255,255,.36)); box-shadow: var(--hb-card-shadow); }
html:not(.dark) .about-page .about-contact { border: 1px solid rgba(117, 69, 151, .22); color: #2f2139; background: var(--hb-card-light), radial-gradient(circle at 88% 8%, rgba(175, 111, 226, .16), transparent 38%), linear-gradient(135deg, rgba(253, 249, 255, .52), rgba(244, 235, 250, .42)); box-shadow: var(--hb-card-shadow); }
html:not(.dark) .about-page .about-contact .about-kicker { color: #7a35b1; }
html:not(.dark) .about-page .vp-doc .about-contact h2 { color: #35213f !important; }
html:not(.dark) .about-page .about-contact__copy > p:not(.about-kicker) { color: #594663; }
html:not(.dark) .about-page .about-contact .about-button:not(.about-button--primary) { border-color: rgba(102, 57, 134, .28) !important; color: #543067 !important; background: rgba(255, 255, 255, .44) !important; }
html:not(.dark) .about-page .about-contact__qr { border-color: rgba(112, 66, 144, .2); background: rgba(255, 255, 255, .66); }
html:not(.dark) .about-page .about-contact__qr strong { color: #35213f; }
html:not(.dark) .about-page .about-contact__qr span { color: #66536f; }
@media (max-width: 820px) {
  .about-lead, .about-section__heading, .about-process, .about-contact { grid-template-columns: 1fr; }
  .about-lead { gap: 1.5rem; }
  .about-section__heading { align-items: start; gap: 1rem; }
}
@media (max-width: 680px) {
  .about-visual { border-radius: 20px; clip-path: inset(0 round 20px); }
  .about-visual__meta { align-items: flex-start; flex-direction: column; gap: .25rem; font-size: .62rem; }
  .about-lead { padding: 1.8rem .1rem 2.7rem; }
  .about-lead h1 { font-size: clamp(2.15rem, 11vw, 3.15rem); }
  .about-actions { align-items: stretch; flex-direction: column; }
  .about-signals, .about-work-grid { grid-template-columns: 1fr; }
  .about-signals { margin-bottom: 3.2rem; }
  .about-section { margin-top: 3.2rem; }
  .about-process { padding: 1.35rem; border-radius: 20px; }
  .about-contact { padding: 1.35rem; border-radius: 20px; }
  .about-contact__qr { grid-template-columns: 92px 1fr; }
  .about-contact__qr img { width: 92px; height: 92px; }
}
</style>
