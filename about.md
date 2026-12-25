---
title: 關於我
image: /holybear.png
description: 認識聖小熊：從 HyperOS 與 Android 客製化，到網頁、遊戲工具與技術紀錄。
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
import halloweenTechIslandAvatarUrl from './.vitepress/theme/background/assets/halloween/halloween-tech-island-character.png?url'
import { THEME_CHANGE_EVENT, THEME_STORAGE_KEY } from './.vitepress/theme/background/themes'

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
  <img class="about-visual__image no-zoom" :src="isHalloweenTheme ? halloweenTechIslandAvatarUrl : '/holybear.png'" alt="聖小熊人物形象圖" width="2528" height="1684" />
  <figcaption class="about-visual__meta">
    <span>HOLYBEAR / CHARACTER VISUAL</span>
    <span>HolyBearTW · TAIWAN</span>
  </figcaption>
</figure>

<section class="about-lead">
  <div class="about-lead__title">
    <p class="about-kicker">HELLO, I’M HOLYBEAR</p>
    <h1>我喜歡把喜歡的東西，<span>做到真的能用。</span></h1>
  </div>
  <div class="about-lead__copy">
    <p>我是聖小熊。比起替自己貼上一個固定標籤，我更習慣從日常裡不順手的地方開始：拆開問題、反覆測試，再把答案做成模組、工具、網站，或一篇別人也看得懂的紀錄。</p>
    <p>技術對我來說不是冷冰冰的規格，而是讓喜歡的系統、遊戲與創作更接近理想樣子的方式。</p>
    <p>我在 2025 年創立了 <a href="/company">HolyBearTW</a>，開發網頁工具與互動體驗，讓玩家能查詢遊戲資料、比較戰力，並透過 AI 輔助分析了解角色的成長方向。</p>
    <div class="about-actions">
      <a class="about-button about-button--primary" href="/mod">瀏覽我的作品 <span aria-hidden="true">→</span></a>
      <a class="about-button" href="https://github.com/HolyBearTW" target="_blank" rel="noopener">GitHub <span aria-hidden="true">↗</span></a>
    </div>
  </div>
</section>

<div class="about-signals" aria-label="聖小熊的創作關鍵字">
  <article>
    <span>01</span>
    <strong>從實際使用出發</strong>
    <p>先遇見問題，再決定要寫什麼；作品不是展示品，而是自己也會長期使用的答案。</p>
  </article>
  <article>
    <span>02</span>
    <strong>保留喜歡的個性</strong>
    <p>ACG、遊戲與角色文化是我的一部分。實用不代表只能長得制式，功能也可以有自己的氣質。</p>
  </article>
  <article>
    <span>03</span>
    <strong>把過程說清楚</strong>
    <p>我會記下限制、踩過的坑與真正的結果，讓一次解題不只停在自己的電腦裡。</p>
  </article>
</div>

<section class="about-section about-section--work">
  <header class="about-section__heading">
    <div>
      <p class="about-kicker">WHAT I BUILD</p>
      <h2>我的作品，通常從一句<br>「這裡能不能更好？」開始。</h2>
    </div>
    <p>題目看起來不一樣，做法其實很一致：先理解真實需求，再用剛剛好的技術把它完成。</p>
  </header>

  <div class="about-work-grid">
    <article class="about-work-card about-work-card--violet">
      <div class="about-work-card__top"><span>01</span><small>ANDROID / HYPEROS</small></div>
      <h3>把手機調成更順手的樣子</h3>
      <p>從系統 App、Magisk 模組、效能調整到繁體中文化，我在意的是每天都會碰到的細節，而不只是功能有沒有成功啟動。</p>
      <ul><li>系統體驗與介面調整</li><li>模組、主題與字體</li><li>繁體中文環境適配</li></ul>
    </article>
    <article class="about-work-card about-work-card--cyan">
      <div class="about-work-card__top"><span>02</span><small>WEB / INTERFACE</small></div>
      <h3>讓內容與工具有好用的入口</h3>
      <p>我用 VitePress、Vue 與 React 維護這個網站，也把複雜資訊整理成清楚、能操作、願意讓人繼續看下去的介面。</p>
      <ul><li>個人網站與內容系統</li><li>互動工具與資料呈現</li><li>桌機、手機與深淺色體驗</li></ul>
    </article>
    <article class="about-work-card about-work-card--rose">
      <div class="about-work-card__top"><span>03</span><small>GAME / DATA</small></div>
      <h3>把遊戲資料變成玩家看得懂的答案</h3>
      <p>以新楓之谷角色資料與戰力分析工具為例，我想做的不只是數字查詢，而是把計算、裝備與成長方向翻成玩家真正用得上的資訊。</p>
      <ul><li>角色與裝備資料整理</li><li>戰力分析與情境估算</li><li>玩家語言優先的設計</li></ul>
    </article>
    <article class="about-work-card about-work-card--amber">
      <div class="about-work-card__top"><span>04</span><small>NOTES / OPEN SOURCE</small></div>
      <h3>把解題過程留給下一個需要的人</h3>
      <p>技術筆記、更新說明與開源內容，是作品的另一半。我希望讀者知道它做了什麼、為什麼這樣做，也知道哪些地方仍有限制。</p>
      <ul><li>實作與疑難排解紀錄</li><li>版本更新與使用說明</li><li>可以被接續的開源成果</li></ul>
    </article>
  </div>
</section>

<section class="about-section about-process">
  <div class="about-process__statement">
    <p class="about-kicker">HOW I WORK</p>
    <h2>不追求看起來很厲害，<br><span>更在意它是不是真的成立。</span></h2>
    <p>我喜歡保留作品裡有趣、帶點中二的那一面；但到了功能、資料與說明，就必須誠實而具體。這兩件事不衝突，反而組成了我的風格。</p>
  </div>
  <ol class="about-process__list">
    <li><span>01</span><div><strong>先找到真正的問題</strong><p>不急著堆功能，先確認使用者卡在哪裡，以及這件事值不值得做。</p></div></li>
    <li><span>02</span><div><strong>做到自己願意每天使用</strong><p>從操作、速度到畫面細節反覆修整，不用「能跑就好」當作終點。</p></div></li>
    <li><span>03</span><div><strong>把結果如實留下</strong><p>有效的、失敗的、還沒驗證的都分清楚，讓作品與文字都經得起回頭看。</p></div></li>
  </ol>
</section>

<section class="about-contact">
  <div class="about-contact__copy">
    <p class="about-kicker">KEEP IN TOUCH</p>
    <h2>作品是認識我的最快方式。</h2>
    <p>你可以先逛逛作品集與文章。如果想聊 Android、開源、網頁、遊戲工具，或只是想交換創作想法，也歡迎從 Telegram 找到我。</p>
    <div class="about-actions">
      <a class="about-button about-button--primary" href="https://t.me/HolyBearTW" target="_blank" rel="noopener">前往 Telegram <span aria-hidden="true">↗</span></a>
      <a class="about-button" href="/blog/">閱讀文章 <span aria-hidden="true">→</span></a>
    </div>
  </div>
  <div class="about-contact__qr">
    <img src="/image/about/holybear_tg.png" alt="聖小熊 Telegram QR Code" />
    <p><strong>HolyBearTW</strong><span>掃描 QR Code 加入聯絡人，記得告訴我你從哪裡認識我。</span></p>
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
html:not(.dark) .about-page .about-signals article { border-color: rgba(83, 56, 113, .16); background: rgba(253, 251, 255, .52); box-shadow: inset 0 1px 0 rgba(255,255,255,.55), 0 8px 24px rgba(56, 26, 86, .06); }
html:not(.dark) .about-page .about-work-card { background: linear-gradient(145deg, color-mix(in srgb, var(--about-accent) 10%, rgba(255,255,255,.56)), rgba(253, 251, 255, .44)); }
html:not(.dark) .about-page .about-process { background: linear-gradient(135deg, rgba(251,247,255,.56), rgba(255,255,255,.44)); box-shadow: inset 0 1px 0 rgba(255,255,255,.55), 0 12px 34px rgba(75, 37, 108, .08); }
html:not(.dark) .about-page .about-contact { border: 1px solid rgba(117, 69, 151, .22); color: #2f2139; background: radial-gradient(circle at 88% 8%, rgba(175, 111, 226, .16), transparent 38%), linear-gradient(135deg, rgba(253, 249, 255, .58), rgba(244, 235, 250, .48)); box-shadow: inset 0 1px 0 rgba(255,255,255,.58), 0 18px 48px rgba(76, 42, 102, .12); }
html:not(.dark) .about-page .about-contact .about-kicker { color: #7a35b1; }
html:not(.dark) .about-page .vp-doc .about-contact h2 { color: #35213f !important; }
html:not(.dark) .about-page .about-contact__copy > p:not(.about-kicker) { color: #594663; }
html:not(.dark) .about-page .about-contact .about-button:not(.about-button--primary) { border-color: rgba(102, 57, 134, .28) !important; color: #543067 !important; background: rgba(255, 255, 255, .48) !important; }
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
