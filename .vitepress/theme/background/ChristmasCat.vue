<script setup>
import christmasLogo from './assets/christmas/christmas-logo.webp'
</script>

<template>
  <!-- 小貓回家彩蛋：座標沿用小屋 SVG 的 viewBox，父層套上 .is-homecoming 才播放 -->
  <div class="xmas-cat">
    <svg viewBox="0 0 170 160" aria-hidden="true">
      <defs>
        <clipPath id="xmas-cat-window-clip">
          <rect x="34" y="86" width="36" height="32" rx="2" />
        </clipPath>
        <!-- 沿用聖誕 Logo 原圖，以 800 × 800 原始座標沿帽緣、耳朵與圍巾裁出小貓。 -->
        <clipPath id="xmas-cat-outline">
          <path d="M151 405 Q132 244 167 195 Q180 177 260 235 Q284 185 334 185 Q500 28 619 167 L680 266 Q732 241 748 300 Q754 367 655 349 L630 459 L660 523 L640 531 Q683 625 631 624 L608 631 Q638 703 594 723 L644 800 H101 L169 706 Q125 690 166 620 L92 583 L120 512 L96 495Z"/>
        </clipPath>
        <g id="xmas-cat-print">
          <ellipse cx="0" cy="0" rx="2.6" ry="2.1" />
          <circle cx="3.3" cy="-2" r="0.95" />
          <circle cx="3.9" cy="0" r="0.95" />
          <circle cx="3.3" cy="2" r="0.95" />
        </g>
      </defs>

      <!-- 雪地腳印：從左邊一路走到門口 -->
      <g class="xmas-cat-prints">
        <use href="#xmas-cat-print" style="--i: 0" transform="translate(-4 163) rotate(-8)" />
        <use href="#xmas-cat-print" style="--i: 1" transform="translate(10 157) rotate(-6)" />
        <use href="#xmas-cat-print" style="--i: 2" transform="translate(24 162) rotate(-6)" />
        <use href="#xmas-cat-print" style="--i: 3" transform="translate(38 155) rotate(-4)" />
        <use href="#xmas-cat-print" style="--i: 4" transform="translate(52 159) rotate(-4)" />
        <use href="#xmas-cat-print" style="--i: 5" transform="translate(66 152) rotate(-4)" />
        <use href="#xmas-cat-print" style="--i: 6" transform="translate(79 156) rotate(-6)" />
        <use href="#xmas-cat-print" style="--i: 7" transform="translate(92 149) rotate(-8)" />
        <use href="#xmas-cat-print" style="--i: 8" transform="translate(104 152) rotate(-10)" />
      </g>

      <!-- 窗戶亮起，小貓探頭揮手 -->
      <rect class="xmas-cat-glow" x="34" y="86" width="36" height="32" rx="2" />
      <g clip-path="url(#xmas-cat-window-clip)">
        <g class="xmas-cat-peek">
          <g class="xmas-cat-paw">
            <path d="M55 116Q59 111 60 108C58 105 60 102 62 102Q64 100 66 102C69 102 70 107 66 109Q65 116 59 119Z"
              fill="#ffceaa" stroke="#71392e" stroke-width=".55"/>
            <ellipse cx="64" cy="106.6" rx="2" ry="1.55" fill="#e98780"/>
            <path d="M61.5 104.5h.1m2-1h.1m2.1.6h.1" stroke="#e98780" stroke-width="1.4" stroke-linecap="round"/>
          </g>
          <g transform="translate(32 82) scale(.043)" clip-path="url(#xmas-cat-outline)">
            <image :href="christmasLogo" width="800" height="800" />
          </g>
        </g>
      </g>
    </svg>
  </div>
</template>

<style scoped>
/* 疊在小屋與前景雪地之上，雪地腳印才不會被地面蓋住 */
.xmas-cat {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}
.xmas-cat-prints use {
  fill: rgba(84, 104, 146, 0.55);
  opacity: 0;
}
.xmas-cat-glow {
  fill: #fff0c2;
  filter: drop-shadow(0 0 14px rgba(255, 214, 120, 0.95));
  opacity: 0;
}
.xmas-cat-peek {
  transform: translateY(34px);
}
.xmas-cat-paw {
  transform-origin: 58px 115px;
}

/* 12 秒：腳印陸續出現 → 窗戶變亮 → 小貓探頭揮手後退下 → 腳印淡去 */
.is-homecoming .xmas-cat-prints {
  animation: xmas-cat-prints-out 12s linear both;
}
.is-homecoming .xmas-cat-prints use {
  animation: xmas-cat-print-in 0.4s ease-out calc(var(--i) * 0.45s) both;
}
.is-homecoming .xmas-cat-glow {
  animation: xmas-cat-glow 12s ease-in-out both;
}
.is-homecoming .xmas-cat-peek {
  animation: xmas-cat-peek 12s ease-in-out both;
}
.is-homecoming .xmas-cat-paw {
  animation: xmas-cat-wave 12s ease-in-out both;
}
.is-knock .xmas-cat-prints { display: none; }
.is-knock .xmas-cat-glow,
.is-knock .xmas-cat-peek,
.is-knock .xmas-cat-paw {
  animation-delay: -5.9s;
}

@media (prefers-reduced-motion: reduce) {
  .is-knock .xmas-cat-glow,
  .is-knock .xmas-cat-peek,
  .is-knock .xmas-cat-paw {
    animation: none;
    opacity: 1;
    transform: none;
  }
}

@keyframes xmas-cat-print-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes xmas-cat-prints-out {
  0%, 78% { opacity: 1; }
  92%, 100% { opacity: 0; }
}
@keyframes xmas-cat-glow {
  0%, 36% { opacity: 0; }
  44%, 84% { opacity: 1; }
  94%, 100% { opacity: 0; }
}
@keyframes xmas-cat-peek {
  0%, 46% { transform: translateY(34px); }
  54%, 72% { transform: translateY(0); }
  80%, 100% { transform: translateY(34px); }
}
@keyframes xmas-cat-wave {
  0%, 55% { transform: translate(-2px, 6px); }
  59% { transform: rotate(-13deg); }
  62% { transform: rotate(3deg); }
  65% { transform: rotate(-8deg); }
  68% { transform: rotate(1deg); }
  72%, 100% { transform: translate(-2px, 6px); }
}
</style>
