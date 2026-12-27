<script setup lang="ts">
import { vGlass } from '../../theme/fuwari/utils/liquidGlass'
import { withBase } from 'vitepress'
import { computed, ref } from 'vue'
import { formatCombatPowerShort, type HomePowerRankingSummary, hasRealCoverImage, formatHomeDate, type HomePostItem } from './homeData'

const props = defineProps<{ ranking: HomePowerRankingSummary | null; en: boolean; latestPost: HomePostItem | null; has3dScene: boolean }>()
const topEntry = computed(() => props.ranking?.items[0])
const failedCover = ref<string>()
const emit = defineEmits<{ (e: 'roam'): void }>()
</script>

<template>
  <section class="hb-bento-section" :aria-label="en ? 'Highlights' : '精選功能'">
    <header class="hb-bento-head">
      <small>{{ en ? 'CRAFT & ECOSYSTEM' : 'CRAFT · 精選工坊' }}</small>
      <h2><span>{{ en ? 'Built for clarity.' : '每一件工具，' }}</span><span>{{ en ? ' Crafted for play.' : '為細節而生。' }}</span></h2>
    </header>

    <article class="hb-bento-card hb-glass-surface analysis">
      <h2>{{ en ? 'MapleStory Combat Power' : '新楓之谷戰力分析' }}</h2>
      <p>{{ en ? 'Compare gear and see how each stat shapes your build.' : '對照裝備與能力值，看清每次換裝的差異。' }}</p>
      <div class="dashboard">
        <small v-if="ranking && topEntry">
          {{ en ? `Power Ranking #1 · ${ranking.total.toLocaleString()} characters` : `近期戰力榜 #1 · 已收錄 ${ranking.total.toLocaleString()} 名角色` }}
        </small>
        <small v-else>{{ en ? 'Power Ranking · Loading…' : '近期戰力榜 · 載入中…' }}</small>
        <strong class="hb-bento-counter" :data-target="topEntry?.combatPower || 0">{{ topEntry?.combatPower.toLocaleString() ?? '—' }}</strong>
        <div v-if="topEntry" class="leader-meta">
          👑 {{ topEntry.characterName }} · {{ topEntry.worldName }} · Lv.{{ topEntry.level }} {{ topEntry.jobName }}
        </div>
        <div class="metrics">
          <svg viewBox="-108 -102 216 204" aria-hidden="true" fill="none">
            <g stroke="currentColor" stroke-opacity=".21">
              <polygon v-for="n in 4" :key="n" :transform="'scale(' + n / 4 + ')'"
                points="0,-84 73,-42 73,42 0,84 -73,42 -73,-42" />
              <path d="M0 -84V84M-73 -42L73 42M-73 42L73 -42"/>
            </g>
            <g class="hb-radar-shape">
              <polygon points="0,-74 50,-29 64,37 0,48 -59,34 -43,-25"
                stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity=".16"/>
              <g fill="currentColor">
                <circle v-for="point in [[0,-74],[50,-29],[64,37],[0,48],[-59,34],[-43,-25]]"
                  :key="point[0] + ',' + point[1]" :cx="point[0]" :cy="point[1]" r="3"/>
              </g>
            </g>
          </svg>
          <dl v-if="ranking && topEntry" class="ranking-list">
            <div v-for="entry in ranking.items" :key="entry.rank">
              <dt>
                <span class="rank-badge" :data-rank="entry.rank">#{{ entry.rank }}</span>
                <span class="rank-name">{{ entry.characterName }}</span>
                <em class="rank-job">{{ entry.jobName }}</em>
              </dt>
              <dd>{{ formatCombatPowerShort(entry.combatPower, en) }}</dd>
            </div>
          </dl>
          <p v-else>{{ en ? 'Open the tool for the latest rankings' : '進入戰力工具查看最新排行' }}</p>
        </div>
      </div>
      <a v-glass="'lens'" class="hb-glass-cta lg-glass" :href="withBase('/maplestory')">
        {{ en ? 'Analyze character' : '分析角色' }} <span aria-hidden="true">↗</span>
      </a>
    </article>

    <article class="hb-bento-card hb-glass-surface walk">
      <h2>{{ en ? '3D Open World' : '3D 開放世界漫遊' }}</h2>
      <p>{{ en ? 'Daylight follows local time.' : '日夜光影，與當地時間同步。' }}</p>
      <div class="walk-viewfinder">
        <small :class="{ live: has3dScene }">REALTIME 3D · THREE.JS</small>
        <div class="places">
          <span v-for="place in en ? ['Ellinia', 'Henesys', 'Magic Library Telescope'] : ['魔法森林', '弓箭手村', '魔法圖書館望遠鏡']" :key="place">{{ place }}</span>
        </div>
      </div>
      <button v-glass="'lens'" class="hb-glass-cta lg-glass" type="button" @click="emit('roam')">
        {{ has3dScene ? (en ? 'Enter 3D Walk' : '進入漫遊') : (en ? 'Launch 3D Forest' : '切換至魔法森林') }}
        <span aria-hidden="true">→</span>
      </button>
    </article>

    <a class="hb-bento-card hb-glass-surface journal" :href="withBase(latestPost?.url || (en ? '/en/blog/' : '/blog/'))">
      <small>
        <span>{{ en ? 'Most Popular' : '最熱門日誌' }} ↗</span>
        <span v-if="latestPost?.views && latestPost.views > 0">
          {{ latestPost.views.toLocaleString(en ? 'en-US' : 'zh-TW') }} {{ en ? 'views' : '次瀏覽' }}
        </span>
        <span v-else-if="latestPost">
          {{ latestPost.category[0] ? latestPost.category[0] + ' · ' : '' }}{{ latestPost.minutes }} {{ en ? 'min read' : '分鐘閱讀' }}
        </span>
      </small>
      <template v-if="latestPost">
        <div class="journal-cover">
          <img v-if="hasRealCoverImage(latestPost.image) && failedCover !== latestPost.image"
            :key="latestPost.image" :src="withBase(latestPost.image)" alt="" loading="lazy" decoding="async"
            @error="failedCover = latestPost.image" />
          <time v-else :datetime="latestPost.date">{{ formatHomeDate(latestPost.date, en) }}</time>
        </div>
        <h2>{{ latestPost.title }}</h2>
      </template>
      <h2 v-else>{{ en ? 'Browse journal' : '瀏覽所有文章' }}</h2>
    </a>

    <a class="hb-bento-card hb-glass-surface" :href="withBase('/editmd')">
      <h2>{{ en ? 'Markdown Editor' : '文章編輯器' }}</h2>
      <p>Markdown ⇄ {{ en ? 'Live preview' : '即時預覽' }}</p>
      <div class="demo editor" aria-hidden="true">
        <span># {{ en ? 'Notes' : '筆記' }}</span><b>{{ en ? 'Notes' : '筆記' }}</b>
      </div>
    </a>
    <a class="hb-bento-card hb-glass-surface" :href="withBase('/converter')">
      <h2>{{ en ? 'Chinese Converter' : '線上簡繁轉換' }}</h2>
      <p>{{ en ? 'Traditional and Simplified Chinese' : '繁簡中文，雙向轉換。' }}</p>
      <div class="demo glyphs" aria-hidden="true">繁體 <span>⇄</span> <span lang="zh-Hans">简体</span></div>
    </a>
    <a class="hb-bento-card hb-glass-surface" :href="withBase(en ? '/en/mod' : '/mod')">
      <h2>{{ en ? 'Projects' : '作品集' }}</h2>
      <p>{{ en ? 'HyperOS modules, fonts and open-source utilities.' : 'HyperOS 模組、字體與開源系統工具。' }}</p>
      <div class="demo projects" aria-hidden="true"><b>HyperOS</b><span>Aa</span><code>&lt;/&gt;</code></div>
    </a>
  </section>
</template>

<style scoped>
.hb-bento-section {
  --ink: var(--hb-home-text, #0b1f30);
  --accent: var(--hb-home-accent, #076579);
  --line: color-mix(in srgb, var(--ink) 14%, transparent);
  --wash: color-mix(in srgb, var(--accent) 6%, transparent);
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 20px;
  width: min(1180px, 92%);
  margin: 0 auto;
  font-variant-numeric: tabular-nums;
}
html.dark .hb-bento-section {
  --ink: var(--hb-home-text, white);
  --bento-fill: rgb(12 25 36 / 75%);
  --accent: var(--hb-home-accent, #b8edf6);
}
.hb-bento-head {
  grid-column: 1 / -1;
  color: var(--hb-home-title, var(--ink));
  text-shadow: var(--hb-home-shadow);
  margin-bottom: 12px;
}
.hb-bento-head small { color: var(--hb-home-muted); font-size: 12px; font-weight: 650; line-height: 1.5; letter-spacing: .14em; }
.hb-bento-head h2 {
  margin: 10px 0 0;
  padding: 0;
  border: 0;
  font-size: clamp(2rem, 4.4vw, 3.5rem);
  font-weight: 700;
  line-height: 1.16;
  letter-spacing: -.03em;
  text-wrap: balance;
}
.hb-bento-head span { display: inline-block; white-space: pre; }
.hb-bento-card {
  --pad: clamp(22px, 2.35vw, 34px);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  grid-column: span 4;
  gap: 10px;
  padding: var(--pad);
  border-radius: 28px;
  color: var(--hb-surface-ink, var(--ink));
  text-decoration: none;
  overflow-wrap: anywhere;
}
:where(.hb-glass-surface) {
  border: 1px solid var(--line);
  background: var(--bento-fill, rgb(255 255 255 / 72%));
  backdrop-filter: blur(14px);
}

.analysis { grid-column: span 7; grid-row: span 2; }
.walk, .journal { grid-column: span 5; }
.hb-bento-card h2 {
  margin: 0;
  padding: 0;
  border: none;
  font-size: clamp(21px, 1.8vw, 27px);
  line-height: 1.25;
  letter-spacing: -.025em;
  font-weight: 650;
}
.analysis h2 { font-size: clamp(26px, 2.5vw, 36px); }
.hb-bento-card p, .hb-bento-card small, dl { margin: 0; line-height: 1.55; font-size: 15px; }
.hb-bento-card :is(h2, strong, dd, .demo, .demo span, .demo code) {
  color: var(--hb-surface-ink, var(--ink));
}
.hb-bento-card :is(p, dt, small, .places) {
  color: var(--hb-surface-muted, #2f4558);
  opacity: 1;
}
html.dark .hb-bento-card :is(p, dt, small, .places) {
  color: var(--hb-surface-muted, #b8cddb);
}
.hb-bento-card small { font-size: 13px; font-weight: 600; }
.dashboard {
  grid-template-columns: minmax(0, 1fr);
  flex: 1;
  display: grid;
  align-content: center;
  margin-block: 12px;
  padding-block: 24px;
  border-block: 1px solid var(--line);
  background: radial-gradient(ellipse at 25% 60%, var(--wash), transparent 65%);
}
.hb-radar-shape { transform-origin: center; }
.dashboard strong { white-space: nowrap; font-size: clamp(26px, 2.7vw, 44px); line-height: 1.2; letter-spacing: -.04em; }
.metrics { display: grid; grid-template-columns: minmax(0, 1fr) minmax(270px, 1.45fr); align-items: center; gap: 12px; }
.metrics svg { width: 100%; color: var(--accent); }
.journal small { display: flex; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
.leader-meta, .rank-name, .rank-job { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.leader-meta { margin: 5px 0 12px; color: var(--hb-surface-muted, var(--ink)); font-size: 13px; }
.ranking-list, .ranking-list dt { min-width: 0; }
.ranking-list dt { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; column-gap: 9px; }
.rank-badge {
  grid-row: span 2;
  padding: 2px 6px;
  border-radius: 8px;
  background: var(--line);
  font-size: 12px;
  font-weight: 700;
}
.rank-badge[data-rank="1"] { background: #ffe3a1; color: #754300; }
.rank-badge[data-rank="2"] { background: #e2eaf4; color: #394a60; }
.rank-badge[data-rank="3"] { background: #f4c9ab; color: #733819; }
.rank-name { font-weight: 650; color: var(--hb-surface-ink, var(--ink)); }
.rank-job { font-style: normal; font-size: 12px; }
dl div { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 0; font-size: 13px; }
dl div + div { border-top: 1px solid var(--line); }
dd { white-space: nowrap; font-variant-numeric: tabular-nums; margin: 0; font-weight: 650; }
.walk-viewfinder {
  position: relative;
  min-height: 104px;
  gap: 30px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 15px;
  margin-block: auto;
  --cross: linear-gradient(var(--accent) 0 0);
  background:
    var(--cross) center / 13px 1px no-repeat,
    var(--cross) center / 1px 13px no-repeat,
    linear-gradient(145deg, var(--wash), transparent 58%, var(--wash));
}
.walk-viewfinder::before, .walk-viewfinder::after {
  content: "";
  position: absolute;
  inset: 0;
  --mark: linear-gradient(currentColor 0 0);
  background: var(--mark) left top, var(--mark) right top, var(--mark) left bottom, var(--mark) right bottom;
  background-repeat: no-repeat;
  background-size: 14px 1px;
  color: var(--hb-surface-ink, var(--ink));
  opacity: .8;
}
.walk-viewfinder::after { background-size: 1px 14px; }
.walk-viewfinder small { font-size: 10px; letter-spacing: .14em; }
.walk-viewfinder small::before {
  content: "";
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 8px;
  border-radius: 50%;
  background: currentColor;
}
.walk-viewfinder .live::before { background: #26bd78; box-shadow: 0 0 8px #26bd7899; }
.places { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12px; font-weight: 550; }
.places span::before { content: "⌖ "; color: var(--accent); }
.hb-glass-cta {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 12px;
  margin-top: auto;
  min-height: 44px;
  padding: 10px 18px;
  border-radius: 99px;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}
:where(.hb-glass-cta) { color: var(--accent); background: var(--wash); border: 1px solid var(--line); }
.walk button { align-self: flex-end; }
.journal h2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.journal-cover {
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  aspect-ratio: 16 / 9;
  width: 100%;
  overflow: hidden;
  border-radius: 16px;
  background: linear-gradient(120deg, var(--wash), var(--line));
}
.journal-cover img { width: 100%; height: 100%; min-height: 0; object-fit: cover; }
.journal-cover time { font-size: clamp(24px, 3vw, 40px); font-weight: 700; letter-spacing: -.05em; }
.demo {
  display: flex;
  align-items: center;
  justify-content: space-evenly;
  margin: auto calc(-1 * var(--pad)) calc(-1 * var(--pad));
  min-height: 128px;
  padding-top: 16px;
  font-size: clamp(32px, 3.4vw, 48px);
  font-weight: 650;
  letter-spacing: -.055em;
  background: linear-gradient(transparent, var(--wash));
}
.editor { margin-left: 0; transform: translate(6px, 12px) rotate(-4deg); background: var(--wash); border-radius: 16px 0 0; padding: 0; }
.editor span { font: 16px monospace; }
.editor b { border-left: 1px solid var(--line); padding-left: 8%; }
.glyphs span:first-child, .projects code { font-size: .65em; }
.projects b { font-size: .6em; }
.projects span { font: 1.4em Georgia, serif; }
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .journal-cover img { transition: transform .45s ease; }
  .journal:hover img { transform: scale(1.04); }
  a.hb-bento-card, .hb-glass-cta { transition: transform .22s ease, border-color .22s ease; }
  a.hb-bento-card:hover, .hb-glass-cta:hover { transform: translateY(-2px); border-color: var(--accent); }
}
@media (min-width: 1001px) {
  .hb-bento-section { padding-inline-end: 16px; padding-bottom: 24px; }
}
@media (max-width: 1000px) {
  .hb-bento-section { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 18px; }
  .hb-bento-card { grid-column: span 3; }
  .analysis { grid-column: span 6; grid-row: auto; }
  .metrics svg { max-height: 220px; }
  .hb-bento-card:last-child { grid-column: span 6; }
}
@media (max-width: 680px) {
  .hb-bento-section {
    width: calc(100% - 28px);
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
  .hb-bento-head h2 { font-size: clamp(1.85rem, 7.6vw, 2.35rem); }
  .hb-bento-card { --pad: 22px; border-radius: 24px; }
  .hb-bento-section .hb-bento-card { grid-column: 1; }
  .metrics { grid-template-columns: minmax(0, 1fr); }
  .metrics svg { max-height: 130px; }
  .places { font-size: 13px; }
}
</style>
