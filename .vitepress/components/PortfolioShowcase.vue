<script setup lang="ts">
const { english } = defineProps<{ english?: boolean }>()
const projects = [
  {
    id: 'search',
    category: english ? 'System apps' : '系統應用',
    title: english ? 'HyperOS Global Search' : 'HyperOS 全域搜尋',
    description: english
      ? 'When I know an app’s name, typing it is quicker than looking through folders. I worked with other developers on this part of the HyperOS search experience.'
      : '想開某個 App 時，我通常記得名字，卻不一定記得放在哪一頁。這項作品是我和其他開發者一起做的 HyperOS 全域搜尋調整。',
  },
  {
    id: 'fbo',
    category: english ? 'Automation' : '自動化',
    title: english ? 'HyperOS FBO Auto Execution' : 'HyperOS FBO 自動執行',
    description: english
      ? 'This module automates the step of starting FBO on HyperOS, so I don’t have to remember to run it by hand.'
      : '每次都得想起來才去執行的系統維護，很容易一忙就忘了。這個模組把啟動 HyperOS FBO 的步驟自動化，省下手動執行的麻煩。',
  },
  {
    id: 'installerx',
    category: english ? 'Localization' : '在地化',
    title: english ? 'InstallerX in Traditional Chinese' : 'InstallerX 繁體中文化',
    description: english
      ? 'For the Traditional Chinese version of InstallerX, I focused on familiar Taiwanese wording so each choice in the installation flow is easy to understand.'
      : '安裝應用程式時，按下按鈕前要能看懂接下來會發生什麼事。我把 InstallerX 的介面翻成繁體中文，選用台灣使用者熟悉的說法。',
  },
  {
    id: 'boot',
    category: english ? 'Motion' : '開機視覺',
    title: english ? 'HyperOS Boot Animation' : 'HyperOS 開機動畫',
    description: english
      ? 'Before the lock screen appears, there’s a brief moment for a personal touch. This project changes the animation shown while HyperOS starts up.'
      : '手機亮起到鎖定畫面出現之間，還有一小段等待時間。這個作品替換 HyperOS 啟動時播放的動畫，讓開機也有自己的風格。',
  },
]
</script>

<template>
  <section class="studio" :aria-label="english ? 'Featured projects' : '精選作品'">
    <header class="lead">
      <small>HOLYBEAR　/　ANDROID MOD LAB</small>
      <h1 v-if="english">Android, tuned<br><span>for everyday use.</span></h1>
      <h1 v-else>把日常的不順手，<br><span>改成自己想要的樣子。</span></h1>
      <p>{{ english
        ? 'From system apps and Magisk modules to fonts and themes, these are the changes I’ve made to HyperOS and Android for everyday use.'
        : '從系統 App、Magisk 模組到字體與主題，這裡收錄我為 HyperOS 與 Android 做的調整。點開作品，看看我改了什麼。' }}</p>
      <div class="portfolio-actions">
        <a class="portfolio-button portfolio-button--primary" href="https://t.me/HolyBearTW" target="_blank" rel="noopener">{{ english ? 'Get projects on Telegram' : '前往 Telegram 取得作品' }} <span aria-hidden="true">↗</span></a>
        <a class="portfolio-button" href="https://github.com/HolyBearTW" target="_blank" rel="noopener">{{ english ? 'View GitHub' : '查看 GitHub' }} <span aria-hidden="true">↗</span></a>
      </div>
    </header>

    <details v-for="(project, i) in projects" :key="project.id" :class="project.id">
      <summary>
        <span class="art" aria-hidden="true">
          <span v-if="project.id === 'search'" class="phone">
            <svg viewBox="0 0 220 330" fill="none">
              <path d="M-20 240C120 245 63 29 250 71V350H-20Z" fill="#4389cc"/>
              <path d="M-20 270C125 280 60 45 250 92V350H-20Z" fill="#124376"/>
              <path d="M-20 310C170 230 54 110 250 110V350H-20Z" fill="#082545"/>
              <circle cx="110" cy="12" r="5" fill="#081624"/>
              <path d="M161 17l10-9v9zM175 11q7-6 14 0l-7 7zM193 10h13v7h-13z" fill="white"/>
              <g transform="translate(20 142)">
                <rect width="180" height="103" rx="19" fill="#071c39" fill-opacity=".64"/>
                <rect x="13" y="13" width="32" height="32" rx="10" fill="#6c93ff"/>
                <rect x="13" y="57" width="32" height="32" rx="10" fill="#f6996a"/>
                <g stroke="white" stroke-width="2">
                  <circle cx="29" cy="29" r="8"/><circle cx="29" cy="29" r="3"/>
                  <path d="M20 78l6-9 5 6 3-4 5 7z"/>
                </g>
                <g fill="white" font-size="13">
                  <text x="56" y="34">{{ english ? 'Camera' : '相機' }}</text>
                  <text x="56" y="78">{{ english ? 'Gallery' : '相簿' }}</text>
                </g>
                <path d="M56 51H164" stroke="#ffffff40"/>
              </g>
            </svg>
          </span>
          <span v-if="project.id === 'search'" class="query">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
              <circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/>
            </svg>
            {{ english ? 'Search apps' : '搜尋應用程式' }}
            <i/>
          </span>
          <svg v-else-if="project.id === 'fbo'" class="dial" viewBox="0 0 180 122" fill="none">
            <circle cx="90" cy="66" r="53" stroke="currentColor" stroke-dasharray="1 5" stroke-width="6"/>
            <circle cx="90" cy="66" r="42" stroke="#ffffff24" stroke-width="9"/>
            <path d="M61 96a42 42 0 1 1 58 0" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>
            <path d="M95 40L70 70H86L82 91L109 60H92Z" fill="white"/>
          </svg>
          <span v-else-if="project.id === 'installerx'" class="language"><i>A</i><i>繁</i></span>
          <span v-else class="halo"><i/><i/><i/><i/></span>
        </span>
        <span class="caption">
          <small>0{{ i + 1 }}　/　{{ project.category }}</small>
          <span class="name">{{ project.title }}</span>
          <span class="plus" aria-hidden="true">+</span>
        </span>
      </summary>
      <div class="info">
        {{ project.description }}
        <a target="_self" :href="'#project-' + project.id">{{ english ? 'View in project index' : '前往作品清單' }} ↘</a>
      </div>
    </details>
  </section>
</template>

<style scoped>
.studio {
  container-type: inline-size;
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 14px;
}
.lead, details {
  border: 1px solid #ffffff26;
  border-radius: 26px;
  overflow: hidden;
  box-shadow: inset 0 1px #ffffff21, 0 10px 28px #06163315;
}
.lead {
  grid-column: span 7;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: clamp(22px, 3.5cqw, 50px);
  color: #14384a;
  border-color: #16708730;
  background: radial-gradient(ellipse at top right, #90f4ea55, transparent 60%), #f3fbffdc;
  backdrop-filter: blur(18px);
  --ink: #006778;
}
:global(.dark .studio .lead) {
  color: #effaff;
  background: radial-gradient(ellipse at top right, #19878e44, transparent 65%), #071c2dec;
  --ink: #75f4ee;
}
.studio small { color: var(--ink); font: 700 11px/1.5 system-ui; letter-spacing: .12em; }
.studio .lead h1 {
  margin: 22px 0 16px;
  color: inherit !important;
  font-size: clamp(26px, 4.5cqw, 62px);
  line-height: 1.2;
  letter-spacing: -.045em;
  text-wrap: balance;
}
.lead h1 span { color: var(--ink); }
.studio .lead p { color: inherit; opacity: .85; line-height: 1.8; margin: 0 0 24px; }
details {
  grid-column: span 4;
  --ink: #cbbcff;
  background: #17152f;
  color: #fff;
}
.search { grid-column: span 5; --ink: #7bf5ee; background: #071e31; }
.installerx { --ink: #ffd49a; background: #301d25; }
.boot { --ink: #ffaeca; background: #200f2c; }
.studio summary {
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  cursor: pointer;
  list-style: none;
  height: 100%;
}
summary::-webkit-details-marker { display: none; }
.studio details[open] summary { height: auto; }
summary:focus-visible { outline: 3px solid var(--ink); outline-offset: -5px; border-radius: 24px; }
.art {
  position: relative;
  display: grid;
  place-items: center;
  overflow: hidden;
  flex: 1 0 138px;
  min-height: 138px;
  color: var(--ink);
  background: radial-gradient(ellipse at bottom, color-mix(in srgb, currentColor 35%, transparent), transparent 75%);
}
.search .art {
  min-height: clamp(265px, 26cqw, 390px);
  background: radial-gradient(ellipse at 45% 90%, #63f9e6, #127c91 44%, transparent 78%),
    repeating-radial-gradient(ellipse at 45% 90%, transparent 0 23px, #67fff827 24px 25px);
}
.phone {
  position: absolute;
  top: 10%;
  width: clamp(194px, 21cqw, 320px);
  border-radius: 17% / 11%;
  background: linear-gradient(135deg, #15518d, #54ebd8 46%, #294cb4);
  border: 7px solid #071223;
  box-shadow: 0 0 0 2px #bcfaff, 4px 3px 0 3px #6d91a8, 12px 18px 38px #00132da6;
  transform: rotate(10deg);
  overflow: hidden;
}
.phone svg { display: block; width: 100%; }
.query {
  position: absolute;
  top: 30%;
  left: 10%;
  width: 77%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 18px;
  border-radius: 40px;
  background: #edffffe8;
  color: #104560;
  box-shadow: inset 0 1px white, 0 12px 36px #04285155;
  backdrop-filter: blur(14px);
  font-weight: 650;
  transform: rotate(-5deg);
}
.query i { margin-left: auto; width: 4px; height: 18px; background: #00748a; box-shadow: 7px 0 #00748a, -7px 0 #00748a; border-radius: 6px; }
.dial { width: 172px; filter: drop-shadow(0 0 14px #ad81ff99); }
.language, .halo { position: relative; width: 134px; height: 112px; }
.language i {
  position: absolute;
  top: 12px;
  display: grid;
  place-items: center;
  width: 76px;
  height: 78px;
  border-radius: 19px;
  border: 1px solid #fff7;
  background: linear-gradient(140deg, #ffca81, #d96c51);
  box-shadow: 0 10px 22px #33082766;
  color: white;
  font: 600 42px/1 serif;
  transform: rotate(-14deg);
}
.language i + i { right: 0; top: 25px; transform: rotate(10deg); background: #fff0d9ee; color: #753727; backdrop-filter: blur(9px); }
.halo i {
  position: absolute;
  inset: 10px 21px;
  border-radius: 50%;
  border: 3px solid #ffcee9;
  box-shadow: 0 0 12px #ff408e, inset 0 0 12px #ff408e;
  transform: skew(-25deg);
}
.halo i:nth-child(2) { transform: skew(25deg); border-color: #a89cff; }
.halo i:nth-child(3) { transform: scale(.86); }
.halo i:last-child { transform: scale(.24); background: white; }
.caption {
  position: relative;
  display: grid;
  gap: 5px;
  padding: 18px 62px 20px 20px;
  background: #ffffff07;
  border-top: 1px solid #ffffff1a;
}
.name { font-size: clamp(17px, 1.85cqw, 25px); line-height: 1.3; font-weight: 750; }
.plus {
  position: absolute;
  right: 16px;
  top: calc(50% - 17px);
  width: 34px;
  line-height: 32px;
  font-size: 23px;
  text-align: center;
  border: 1px solid #ffffff45;
  background: #ffffff12;
  border-radius: 50%;
}
details[open] .plus { transform: rotate(45deg); }
summary:is(:hover, :focus-visible) .plus { background: var(--ink); color: #071223; }
.info { padding: 4px 20px 20px; line-height: 1.75; font-size: 15px; background: #ffffff07; }
.studio .info a { display: block; width: fit-content; margin-top: 12px; color: var(--ink) !important; font-weight: 700; }
@media (prefers-reduced-motion: no-preference) {
  details[open] .info { animation: hb-reveal var(--hb-motion-base) var(--hb-ease-out) }
  .art > *, .plus { transition: scale .35s ease, transform .25s ease; }
  summary:is(:hover, :focus-visible) .art > * { scale: 1.06; }
}
@layer hb-cards {
  .studio :is(.query, .plus, .language i) { text-shadow: none !important }
}
@container (max-width: 780px) {
  .lead { grid-column: span 12; }
  .studio .lead h1 { font-size: clamp(22px, 7.7cqw, 44px); }
  .studio details { grid-column: span 6; }
  .search .art { min-height: 254px; }
}
@container (max-width: 530px) {
  .studio details { grid-column: span 12; }
  .art { min-height: 115px; flex-basis: 115px; }
  .studio .lead p { font-size: 14px; margin-bottom: 16px; }
  .lead, details { border-radius: 20px; }
}
</style>
