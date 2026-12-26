---
title: Portfolio
description: HolyBear's HyperOS modules, system optimizations, Traditional Chinese localizations, fonts, and themes.
sidebar: false
aside: false
class: portfolio-page
pageClass: custom-footer-layout
---

<script setup>
import PortfolioShowcase from '../.vitepress/components/PortfolioShowcase.vue'
</script>

<PortfolioShowcase english />

<div class="portfolio-stats" aria-label="Portfolio summary">
  <div><strong>22</strong><span>Public projects</span></div>
  <div><strong>4</strong><span>Collaborators</span></div>
  <div><strong>4</strong><span>Project areas</span></div>
  <div><strong>TW</strong><span>Traditional Chinese experience</span></div>
</div>

<section class="portfolio-intro">
  <div><p class="portfolio-section-label">PROJECT INDEX</p><h2>More than a list—this is how I use Android</h2></div>
  <p>I like to begin with one question: “Why can't this be better?” The portfolio is organized by the problems each project solves, instead of presenting a pile of filenames. Items marked <strong>★ Collaboration</strong> were built with other developers.</p>
</section>

<div class="portfolio-grid">
  <section class="project-group project-group--cyan">
    <div class="project-group__top"><span>01</span><small>9 PROJECTS</small></div>
    <h2>System apps and everyday experience</h2>
    <p>Making built-in features more complete and better suited to the everyday needs of users in Taiwan.</p>
    <ul class="project-list">
      <li><span>MIUI Camera</span></li><li><span>Xiaomi Gallery—Editor</span></li><li><span>Xiaomi Gallery</span></li>
      <li><span>HyperOS System Launcher</span></li><li><span>HyperOS Security Center</span></li><li><span>HyperOS System UI Module</span></li>
      <li id="project-search" tabindex="-1"><span>HyperOS Global Search</span><em>★ Collaboration</em></li><li><span>ASUS Recorder (Call Recording)</span><em>★ Collaboration</em></li><li><span>WhosCall</span></li>
    </ul>
  </section>

  <section class="project-group project-group--violet">
    <div class="project-group__top"><span>02</span><small>5 PROJECTS</small></div>
    <h2>Magisk and system optimization</h2>
    <p>Improving long-term details—from responsiveness and global-ROM usability to automation.</p>
    <ul class="project-list">
      <li><span>HyperOS Monet Project</span><em>★ Collaboration</em></li><li><span>HyperOS System Performance Optimization</span></li>
      <li><span>HyperOS Global Version Experience Optimization</span></li><li id="project-fbo" tabindex="-1"><span>HyperOS FBO Auto Execution</span></li><li><span>HyperOS NFC Access Card</span></li>
    </ul>
  </section>

  <section class="project-group project-group--amber">
    <div class="project-group__top"><span>03</span><small>4 PROJECTS</small></div>
    <h2>Traditional Chinese localization and fonts</h2>
    <p>Localization is more than replacing words; terminology, typography, and interfaces should all feel natural in a Traditional Chinese environment.</p>
    <ul class="project-list"><li id="project-installerx" tabindex="-1"><span>InstallerX Traditional Chinese Localization</span></li><li><span>ZhongEn Font</span></li><li><span>Hatsune Font</span></li><li><span>Genshin Font</span></li></ul>
  </section>

  <section class="project-group project-group--rose">
    <div class="project-group__top"><span>04</span><small>4 PROJECTS</small></div>
    <h2>Themes and boot visuals</h2>
    <p>Bringing favorite characters and worlds to the phone, from every unlock to the boot screen.</p>
    <ul class="project-list"><li><span>HyperOS Iron Man Theme</span></li><li><span>HyperOS Harry Potter Theme</span></li><li><span>HyperOS Hatsune Theme</span></li><li id="project-boot" tabindex="-1"><span>HyperOS Boot Animation</span></li></ul>
  </section>
</div>

<section class="collab-section">
  <div class="collab-heading">
    <p class="portfolio-section-label">BUILT TOGETHER</p>
    <h2>Thanks to the people who helped bring these ideas to life</h2>
    <p>Collaborative work belongs to more than one person. These developers contributed to features, compatibility work, testing, or maintenance.</p>
  </div>
  <div class="collab-grid">
    <article><img src="https://github.com/Tim0320.png" alt="Xuan's GitHub avatar"><div><h3>Xuan</h3><p><a href="https://github.com/Tim0320" target="_blank" rel="noopener">GitHub</a><a href="https://t.me/tims33" target="_blank" rel="noopener">Telegram</a></p></div></article>
    <article><img src="https://github.com/tavricccc.png" alt="Avocado's GitHub avatar"><div><h3>Avocado</h3><p><a href="https://github.com/tavricccc" target="_blank" rel="noopener">GitHub</a><a href="https://t.me/tavricccc" target="_blank" rel="noopener">Telegram</a></p></div></article>
    <article><img src="https://github.com/Jackboy001.png" alt="Jack's GitHub avatar"><div><h3>Jack</h3><p><a href="https://github.com/Jackboy001" target="_blank" rel="noopener">GitHub</a><a href="https://t.me/Jackboy001" target="_blank" rel="noopener">Telegram</a></p></div></article>
    <article><img src="https://github.com/leohsiehtw.png" alt="LeoHsiehTW's GitHub avatar"><div><h3>LeoHsiehTW</h3><p><a href="https://github.com/leohsiehtw" target="_blank" rel="noopener">GitHub</a><a href="https://t.me/LeoHsiehTW" target="_blank" rel="noopener">Telegram</a></p></div></article>
  </div>
</section>

<section class="portfolio-note">
  <div><span aria-hidden="true">ℹ</span></div>
  <div><h2>Get projects and report issues</h2><p>This page is an overview of my work. For module files, release notes, and update announcements, please refer to the <a href="https://t.me/HolyBearTW" target="_blank" rel="noopener">Telegram channel</a>. Its discussion group is available for modding conversations and bug reports, but not every question can be guaranteed an immediate solution.</p></div>
</section>

<style>
.portfolio-page .vp-doc > h1 { display: none; }
.portfolio-page .vp-doc h2, .portfolio-page .vp-doc h3, .portfolio-page .vp-doc p { margin-top: 0; }
.portfolio-page .vp-doc :is(.portfolio-intro, .project-group, .collab-section, .portfolio-note) h2 { padding-top: 0 !important; border-top: 0 !important; }
.portfolio-section-label { margin-bottom: .65rem !important; color: #35e8ee; font-size: .76rem; font-weight: 800; letter-spacing: .15em; }
.portfolio-actions { display: flex; flex-wrap: wrap; gap: .7rem; }
.portfolio-page .vp-doc a.portfolio-button { display: inline-flex; align-items: center; gap: .45rem; padding: .68rem 1rem; border: 1px solid rgba(169, 226, 233, .3); border-radius: 12px; color: #dcf8fb !important; background: rgba(6, 18, 29, .38); font-size: .9rem; font-weight: 750; text-decoration: none !important; transition: transform .18s ease, border-color .18s ease, background .18s ease; }
.portfolio-button:hover { transform: translateY(-2px); border-color: #53e8ed; background: rgba(38, 139, 153, .2); }
.portfolio-page .vp-doc a.portfolio-button--primary { border-color: #32dfe5; color: #03242c !important; background: #55e8eb; }
.portfolio-button--primary:hover { background: #7ef1f2; }
.portfolio-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: .8rem; margin: 1rem 0 3.5rem; }
.portfolio-stats > div { padding: 1rem 1.15rem; border: 1px solid var(--vp-c-divider); border-radius: 16px; background: color-mix(in srgb, var(--vp-c-bg-soft) 88%, transparent); }
.portfolio-stats strong, .portfolio-stats span { display: block; }
.portfolio-stats strong { margin-bottom: .1rem; color: var(--vp-c-brand-1); font-size: 1.55rem; }
.portfolio-stats span { color: var(--vp-c-text-2); font-size: .8rem; }
.portfolio-intro { display: grid; grid-template-columns: minmax(0, .9fr) minmax(300px, 1.1fr); gap: 2rem; align-items: end; margin-bottom: 1.4rem; }
.portfolio-intro h2, .collab-heading h2 { margin-bottom: 0; border: 0; font-size: clamp(1.6rem, 3.2vw, 2.35rem); line-height: 1.3; }
.portfolio-intro > p, .collab-heading > p:last-child { color: var(--vp-c-text-2); line-height: 1.85; }
.portfolio-intro strong { color: var(--vp-c-brand-1); }
.portfolio-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
.project-group { --project-accent: #38dfe5; position: relative; overflow: hidden; padding: clamp(1.25rem, 3vw, 1.8rem); border: 1px solid color-mix(in srgb, var(--project-accent) 26%, var(--vp-c-divider)); border-radius: 22px; background: linear-gradient(150deg, color-mix(in srgb, var(--project-accent) 7%, var(--vp-c-bg-soft)), color-mix(in srgb, var(--vp-c-bg) 90%, transparent)); }
.project-group::after { position: absolute; top: -45px; right: -45px; width: 145px; height: 145px; border: 1px solid color-mix(in srgb, var(--project-accent) 28%, transparent); border-radius: 50%; content: ''; pointer-events: none; }
.project-group--violet { --project-accent: #a98aef; }.project-group--amber { --project-accent: #eca84d; }.project-group--rose { --project-accent: #ed7698; }
.project-group__top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1.2rem; color: var(--project-accent); }
.project-group__top span { font-size: 1.7rem; font-weight: 850; }.project-group__top small { font-size: .68rem; font-weight: 800; letter-spacing: .12em; }
.project-group h2 { margin-bottom: .55rem; border: 0; font-size: 1.28rem; }
.project-group > p { min-height: 3.4rem; color: var(--vp-c-text-2); font-size: .88rem; line-height: 1.7; }
.project-list { margin: 1.15rem 0 0 !important; padding: 0 !important; list-style: none !important; }
.project-list li { display: flex; align-items: center; justify-content: space-between; gap: .7rem; margin: 0; padding: .63rem 0; border-top: 1px solid color-mix(in srgb, var(--project-accent) 15%, var(--vp-c-divider)); color: var(--vp-c-text-1); font-size: .88rem; line-height: 1.45; }
.project-list li::before { display: none; }.project-list em { flex: none; padding: .16rem .42rem; border-radius: 999px; color: var(--project-accent); background: color-mix(in srgb, var(--project-accent) 12%, transparent); font-size: .66rem; font-style: normal; font-weight: 800; }
.collab-section { display: grid; grid-template-columns: minmax(250px, .8fr) minmax(0, 1.2fr); gap: 2rem; margin-top: 4rem; padding-top: 2rem; border-top: 1px solid var(--vp-c-divider); }
.collab-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .8rem; }
.collab-grid article { display: flex; gap: .8rem; align-items: center; padding: 1rem; border: 1px solid var(--vp-c-divider); border-radius: 16px; background: color-mix(in srgb, var(--vp-c-bg-soft) 88%, transparent); }
.collab-grid article > img { flex: none; width: 2.8rem; height: 2.8rem; margin: 0; border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 32%, var(--vp-c-divider)); border-radius: 12px; object-fit: cover; background: linear-gradient(135deg, #66edf0, #9a9bf3); }
.collab-grid h3 { margin: 0 0 .25rem; font-size: .96rem; }.collab-grid p { display: flex; gap: .65rem; margin: 0; }.collab-grid a { font-size: .74rem; font-weight: 700; }
.portfolio-note { display: grid; grid-template-columns: auto 1fr; gap: 1rem; margin-top: 2rem; padding: 1.25rem; border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 23%, var(--vp-c-divider)); border-radius: 18px; background: color-mix(in srgb, var(--vp-c-brand-soft) 45%, var(--vp-c-bg)); }
.portfolio-note > div:first-child { display: grid; width: 2.5rem; height: 2.5rem; place-items: center; border-radius: 12px; color: var(--vp-c-brand-1); background: color-mix(in srgb, var(--vp-c-brand-1) 12%, transparent); font-weight: 850; }
.portfolio-page .vp-doc .portfolio-note h2 { margin: 0 0 .35rem; font-size: 1.05rem; }.portfolio-note p { margin: 0; color: var(--vp-c-text-2); font-size: .86rem; line-height: 1.75; }
html:not(.dark) .portfolio-page .portfolio-stats > div, html:not(.dark) .portfolio-page .collab-grid article { border-color: rgba(45, 104, 120, .18); background: rgba(250, 253, 254, .9); box-shadow: 0 8px 22px rgba(42, 91, 107, .06); }
html:not(.dark) .portfolio-page .project-group { background: linear-gradient(150deg, color-mix(in srgb, var(--project-accent) 10%, #fff), rgba(249, 252, 253, .96)); }
html:not(.dark) .portfolio-page .vp-doc a:not(.portfolio-button) { color: #006b7c; }
html:not(.dark) .portfolio-page .portfolio-section-label { color: #007f91; }
html:not(.dark) .portfolio-page .vp-doc a.portfolio-button { border-color: rgba(30, 101, 117, .28); color: #195466 !important; background: rgba(255, 255, 255, .74); }
html:not(.dark) .portfolio-page .portfolio-button:hover { border-color: #007f91; background: #fff; }
html:not(.dark) .portfolio-page .vp-doc a.portfolio-button--primary { border-color: #006e7e; color: #fff !important; background: #007f91; }
html:not(.dark) .portfolio-page .portfolio-button--primary:hover { background: #006775; }
html:not(.dark) .portfolio-page .portfolio-stats strong { color: #007f91; }
html:not(.dark) .portfolio-page .portfolio-note { border-color: rgba(43, 104, 120, .2); background: rgba(246, 251, 252, .92); box-shadow: 0 10px 26px rgba(42, 91, 107, .07); }
html:not(.dark) .portfolio-page .portfolio-note > div:first-child { color: #006b7c; background: rgba(0, 127, 145, .1); }
html:not(.dark) .portfolio-page .portfolio-note h2 { color: #173747; }
html:not(.dark) .portfolio-page .portfolio-note p { color: #425e6b; }
@media (max-width: 820px) { .portfolio-intro, .collab-section { grid-template-columns: 1fr; gap: 1rem; } }
@media (max-width: 680px) { .portfolio-actions { align-items: stretch; flex-direction: column; } .portfolio-button { justify-content: center; } .portfolio-stats { grid-template-columns: repeat(2, 1fr); margin-bottom: 2.6rem; } .portfolio-grid, .collab-grid { grid-template-columns: 1fr; } .project-group > p { min-height: 0; } .project-list li { align-items: flex-start; } }
</style>
