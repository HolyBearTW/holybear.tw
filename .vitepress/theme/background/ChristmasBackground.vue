<template>
  <div class="christmas-background" id="christmas-bg" :class="{ 'xmas-paused': paused }">
    <div class="xmas-stars"></div>
    <div class="xmas-aurora"><span></span><span></span></div>
    <div class="xmas-meteor"></div>
    <div class="xmas-moon"><div class="xmas-sleigh"></div></div>
    <!-- 雪夜小鎮：遠山、松林、小屋與聖誕樹 -->
    <div class="xmas-scene">
      <svg class="xmas-hills xmas-hills-far" viewBox="0 0 1440 260" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 260V150C120 110 220 90 330 120S520 70 660 80 860 140 980 120 1200 60 1320 90 1420 120 1440 115V260Z" />
      </svg>
      <svg class="xmas-hills xmas-hills-near" viewBox="0 0 1440 260" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 260V190C160 160 300 175 430 165S700 195 860 185 1150 150 1300 165 1420 180 1440 178V260Z" />
      </svg>
      <div class="xmas-forest"></div>

      <div class="xmas-house">
        <div class="xmas-smoke"><span></span><span></span><span></span></div>
        <svg viewBox="0 0 170 160" aria-hidden="true">
          <rect x="112" y="18" width="18" height="44" fill="#5c3326" />
          <rect x="108" y="14" width="26" height="8" rx="4" fill="#eef4ff" />
          <polygon points="0,72 85,10 170,72" fill="#6e3428" />
          <rect x="18" y="68" width="134" height="92" fill="#b98a5e" />
          <path d="M18 92H152M18 116H152M18 140H152" stroke="#9c7049" stroke-width="2" />
          <rect class="xmas-window" x="34" y="86" width="36" height="32" rx="2" />
          <path d="M52 86V118M34 102H70" stroke="#6b3d24" stroke-width="3" />
          <rect x="96" y="100" width="38" height="60" rx="3" fill="#5a2f1b" />
          <circle cx="115" cy="116" r="8" fill="none" stroke="#2f7d4a" stroke-width="4" />
          <circle cx="115" cy="123" r="2.5" fill="#d93025" />
          <polyline points="4,70 85,13 166,70" fill="none" stroke="#eef4ff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" />
          <g class="xmas-bulbs">
            <circle cx="22" cy="78" r="3.2" /><circle cx="38" cy="80" r="3.2" /><circle cx="54" cy="78" r="3.2" />
            <circle cx="70" cy="80" r="3.2" /><circle cx="86" cy="78" r="3.2" /><circle cx="102" cy="80" r="3.2" />
            <circle cx="118" cy="78" r="3.2" /><circle cx="134" cy="80" r="3.2" /><circle cx="150" cy="78" r="3.2" />
          </g>
        </svg>
        <button ref="door" class="xmas-door" type="button"
          :class="{ 'is-pointed': pointing, 'hint-dismissed': hintDismissed }"
          @blur="hintDismissed = false" @keydown.esc="hintDismissed = true"
          :aria-label="lang.startsWith('en') ? 'Knock on the cottage door' : '敲敲小屋的門'">
          <span aria-hidden="true">{{ lang.startsWith('en') ? 'Knock knock!' : '敲敲門' }}</span>
        </button>
        <ChristmasCat v-if="visit" :key="visit" class="is-homecoming" :class="{ 'is-knock': knocked }" />
      </div>

      <svg class="xmas-tree xmas-tree-1" viewBox="0 0 110 170" aria-hidden="true">
        <rect x="47" y="140" width="16" height="30" fill="#5a3420" />
        <polygon points="55,8 100,148 10,148" fill="#14512f" />
        <polygon points="55,8 88,98 22,98" fill="#1b6a3e" />
        <polygon points="55,8 76,58 34,58" fill="#21804a" />
        <path d="M14 146Q55 156 96 146M24 96Q55 106 86 96M36 57Q55 64 74 57" stroke="#eef4ff" stroke-width="4" fill="none" stroke-linecap="round" />
        <g class="xmas-bulbs">
          <circle cx="44" cy="74" r="3" /><circle cx="64" cy="82" r="3" /><circle cx="36" cy="116" r="3" />
          <circle cx="58" cy="122" r="3" /><circle cx="78" cy="130" r="3" /><circle cx="28" cy="138" r="3" />
          <circle cx="52" cy="40" r="3" />
        </g>
        <polygon class="xmas-tree-star" points="55,0 59,9 69,9 61,15 64,25 55,19 46,25 49,15 41,9 51,9" />
      </svg>
      <svg class="xmas-tree xmas-tree-2" viewBox="0 0 110 170" aria-hidden="true">
        <rect x="47" y="140" width="16" height="30" fill="#4a2c1b" />
        <polygon points="55,14 100,148 10,148" fill="#11452a" />
        <polygon points="55,14 86,98 24,98" fill="#175a36" />
        <path d="M14 146Q55 156 96 146M26 96Q55 105 84 96" stroke="#e3ecfb" stroke-width="4" fill="none" stroke-linecap="round" />
        <g class="xmas-bulbs">
          <circle cx="46" cy="70" r="2.8" /><circle cx="66" cy="108" r="2.8" /><circle cx="38" cy="128" r="2.8" />
          <circle cx="72" cy="136" r="2.8" />
        </g>
      </svg>

      <svg class="xmas-ground" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="xmas-snow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#cad8ee" />
            <stop offset="1" stop-color="#5d7298" />
          </linearGradient>
        </defs>
        <path d="M0 40C200 10 380 30 560 22S900 38 1100 26 1360 28 1440 20V120H0Z" fill="url(#xmas-snow)" />
      </svg>
    </div>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { useData } from 'vitepress'
import ChristmasCat from './ChristmasCat.vue'
import { christmasWishes } from './christmasWishes'

const { lang } = useData()
const door = ref(null)
const pointing = ref(false)
const hintDismissed = ref(false)
const knocked = ref(false)
const paused = ref(false)
const visit = ref(0)
let catTimer
let motion

function syncScene() {
  paused.value = document.hidden || motion.matches
  clearTimeout(catTimer)
  if (motion.matches && knocked.value) {
    catTimer = setTimeout(() => { knocked.value = false }, 4000)
  }
  if (paused.value) return
  const comeHome = () => {
    knocked.value = false
    visit.value++
    catTimer = setTimeout(comeHome, 240000)
  }
  catTimer = setTimeout(comeHome, visit.value ? 240000 : 22000)
}

// 透明頁尾會蓋住小屋，提示與敲門共用同一個感應範圍，避開連結及控制項。
function onDoorPointer(event) {
  let over = event.target === door.value
  if (event.target.matches('.Layout, .VPContent, .VPPage, .BlogVPFooter, .BlogVPFooter .container, .footer-line, .footer-hosts')) {
    const rect = door.value.getBoundingClientRect()
    over = event.clientX >= rect.left && event.clientX <= rect.right &&
      event.clientY >= rect.top && event.clientY <= rect.bottom
  }
  if (event.type === 'click') {
    if (!over) return
    hintDismissed.value = true
    knocked.value = true
    visit.value++
    syncScene()
  } else if (event.pointerType !== 'touch' && pointing.value !== over) {
    pointing.value = over
    hintDismissed.value = false
  }
}

// 聖誕節主題背景元件

let snowflakeIntervalIds = [];
let presentTimers = [];
let mutationObserver = null;
let htmlObserver = null;

function startChristmas() {
  document.documentElement.classList.add('dark');
  if (document.getElementById('christmas-snowflakes') || document.getElementById('christmas-present')) return;

  try {
    const root = document.documentElement;
    // ... 顏色變數 ...
    root.style.setProperty('--vp-c-brand', '#d93025');
    root.style.setProperty('--vp-c-brand-light', '#e57373');
    root.style.setProperty('--vp-c-brand-dark', '#c62828');
    root.style.setProperty('--vp-c-bg', '#0a192f');
    root.style.setProperty('--vp-c-bg-soft', '#172a45');
    root.style.setProperty('--vp-c-text-1', '#e6f1ff');
    root.style.setProperty('--vp-c-text-2', '#a8b2d1');
  } catch (e) {}

  // --- Snowflakes Container ---
  const snowflakeContainer = document.createElement('div');
  snowflakeContainer.id = 'christmas-snowflakes';
  snowflakeContainer.style.cssText = 'position:fixed; inset:0; width:100%; height:100dvh; min-height:100dvh; z-index:9998; pointer-events:none; overflow:hidden; transform:translate3d(0,0,0); backface-visibility:hidden; contain:paint;';

  // --- 核心動畫邏輯 ---
  const animateSnow = (snowflake, index) => {
    // 50% 是前景大光斑(會消失)，50% 是背景細雪
    const isVanishing = Math.random() > 0.5;

    let size, startOpacity, duration;

    // 重置樣式
    snowflake.style.filter = ''; 
    snowflake.style.boxShadow = '';
    snowflake.style.background = '';
    snowflake.style.borderRadius = '50%'; 

    if (isVanishing) {
      // --- 【修改重點：清晰度平衡】 ---
      // 1. 尺寸：維持大尺寸
      size = 30 + Math.random() * 40; // 30px ~ 70px

      // 2. 顏色：關鍵在於「淡」。
      // 改回 radial-gradient 但讓它更透，中心也不要全白
      // 中心透明度 0.6 -> 邊緣 0。這樣既有實體感，又不會像實心湯圓。
      snowflake.style.background = 'radial-gradient(circle, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.1) 60%, transparent 100%)';
      
      // 3. 模糊度：大幅降低！
      // 從原本的 10-20px 降到 3-6px。
      // 這樣看起來就是「失焦的鏡頭光點」，而不是「霧」。
      const blurAmount = 3 + (size / 70) * 3; 
      snowflake.style.filter = `blur(${blurAmount}px)`;
      
      // 4. 起始透明度：因為本體已經很淡了，這裡設高一點確保看得到
      startOpacity = 0.8 + Math.random() * 0.2; 
      
      duration = 10 + Math.random() * 8; 
    } else {
      // --- 【背景細雪】 ---
      size = 3 + Math.random() * 5;
      snowflake.style.background = 'rgba(255, 255, 255, 0.9)'; // 比較實心
      snowflake.style.filter = 'blur(1px)'; // 輕微柔化
      snowflake.style.boxShadow = '0 0 3px rgba(255,255,255,0.5)'; // 微微發光
      startOpacity = 0.6 + Math.random() * 0.4;
      
      duration = 6 + Math.random() * 6;
    }

    // 設定共同樣式
    snowflake.style.width = `${size}px`;
    snowflake.style.height = `${size}px`;
    snowflake.style.opacity = startOpacity;

    // 設定路徑
    const startLeft = Math.random() * 100;
    const drift = (Math.random() - 0.5) * 50;
    const endLeft = startLeft + drift;

    // 設定終點
    // 消失雪只下到畫面 40%~85%
    const endTop = isVanishing ? (40 + Math.random() * 45) : 110;

    // 1. 初始化位置
    snowflake.style.transition = 'none';
    snowflake.style.top = '0';
    snowflake.style.left = `${startLeft}vw`;
    snowflake.style.transform = `translate3d(0, ${-size - 30}px, 0)`;
    snowflake.style.opacity = startOpacity;

    // 2. 開始動畫
    setTimeout(() => {
      // opacity transition: 配合 duration，如果是消失雪，會變為 0
      snowflake.style.transition = `transform ${duration}s linear, opacity ${duration}s ease-in`;
      snowflake.style.transform = `translate3d(${endLeft - startLeft}vw, ${endTop}vh, 0)`;
      
      if (isVanishing) {
        snowflake.style.opacity = 0; 
      }
    }, 80); 

    // 3. 循環
    const timeoutId = setTimeout(() => {
      animateSnow(snowflake, index);
    }, duration * 1000 + 100);
    
    if (snowflakeIntervalIds) {
      snowflakeIntervalIds[index] = timeoutId;
    }
  };

  // 依畫面面積維持相近雪花密度，避免手機也建立桌面用的 130 個合成圖層。
  const snowflakeCount = window.innerWidth < 640 ? 48 : window.innerWidth < 1024 ? 80 : 130;
  snowflakeIntervalIds = new Array(snowflakeCount);

  for (let i = 0; i < snowflakeCount; i++) {
    const snowflake = document.createElement('div');
    snowflake.style.cssText = `position:absolute; pointer-events:none; will-change: transform, opacity;`;
    snowflakeContainer.appendChild(snowflake);
    
    const initialDelay = Math.random() * 8000; 
    const initialTimeout = setTimeout(() => animateSnow(snowflake, i), initialDelay);
    snowflakeIntervalIds[i] = initialTimeout;
  }
  document.body.appendChild(snowflakeContainer);

  // --- 禮物盒彩蛋：放在小屋左側的雪地上，點開後播放祝福，下次進站會再出現 ---
  const isEnglish = location.pathname.startsWith('/en/');
  const present = document.createElement('button');
  present.id = 'christmas-present';
  present.type = 'button';
  present.className = 'xmas-gift';
  present.setAttribute('aria-label', isEnglish ? 'Open the Christmas present' : '打開聖誕禮物');
  present.innerHTML = '<span class="xmas-gift-lid"></span><span class="xmas-gift-box"></span>';
  present.onclick = () => {
    if (present.classList.contains('is-open')) return;
    present.classList.add('is-open');

    const burst = document.createElement('span');
    burst.className = 'xmas-burst';
    for (let i = 0; i < 18; i++) {
      const spark = document.createElement('span');
      const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.3;
      const distance = 60 + Math.random() * 70;
      spark.textContent = i % 3 === 0 ? '❄' : '✦';
      spark.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
      spark.style.setProperty('--dy', `${Math.sin(angle) * distance - 40}px`);
      spark.style.setProperty('--delay', `${Math.random() * 0.15}s`);
      burst.appendChild(spark);
    }
    present.appendChild(burst);

    const rect = present.getBoundingClientRect();
    const toast = document.createElement('div');
    toast.className = 'xmas-toast';
    toast.setAttribute('role', 'status');
    const wish = christmasWishes[Math.floor(Math.random() * christmasWishes.length)];
    toast.textContent = wish[location.pathname.startsWith('/en/') ? 1 : 0];
    toast.style.left = `${Math.max(12, Math.min(rect.left - 12, window.innerWidth - 412))}px`;
    toast.style.bottom = `${window.innerHeight - rect.top + 16}px`;
    document.body.appendChild(toast);

    presentTimers.push(
      setTimeout(() => present.classList.add('is-leaving'), 2400),
      setTimeout(() => { present.remove(); toast.remove(); }, 3000),
    );
  };
  document.body.appendChild(present);
}

function stopChristmas() {
  const oldSnowflakes = document.getElementById('christmas-snowflakes');
  if (oldSnowflakes) oldSnowflakes.remove();
  const oldPresent = document.getElementById('christmas-present');
  if (oldPresent) oldPresent.remove();
  document.querySelectorAll('.xmas-toast').forEach(toast => toast.remove());
  presentTimers.forEach(id => clearTimeout(id));
  presentTimers = [];
  snowflakeIntervalIds.forEach(id => clearTimeout(id));
  snowflakeIntervalIds = [];

  try {
    const root = document.documentElement;
    const props = ['--vp-c-brand', '--vp-c-brand-light', '--vp-c-brand-dark', '--vp-c-bg', '--vp-c-bg-soft', '--vp-c-text-1', '--vp-c-text-2'];
    props.forEach(prop => root.style.removeProperty(prop));
  } catch (e) {}
}

onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  motion.addEventListener('change', syncScene)
  document.addEventListener('visibilitychange', syncScene)
  document.addEventListener('click', onDoorPointer)
  document.addEventListener('pointermove', onDoorPointer)
  syncScene()
  if (document.body.classList.contains('theme-christmas')) {
    startChristmas();
  }

  mutationObserver = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.attributeName === 'class') {
        if (m.target.classList.contains('theme-christmas')) {
          startChristmas();
        } else {
          stopChristmas();
        }
      }
    }
  });
  mutationObserver.observe(document.body, { attributes: true });

  htmlObserver = new MutationObserver(() => {
    if (document.body.classList.contains('theme-christmas') && !document.documentElement.classList.contains('dark')) {
      document.documentElement.classList.add('dark');
    }
  });
  htmlObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
});

onUnmounted(() => {
  clearTimeout(catTimer)
  motion.removeEventListener('change', syncScene)
  document.removeEventListener('visibilitychange', syncScene)
  document.removeEventListener('click', onDoorPointer)
  document.removeEventListener('pointermove', onDoorPointer)
  if (mutationObserver) mutationObserver.disconnect();
  if (htmlObserver) htmlObserver.disconnect();
  stopChristmas();
});
</script>

<style>
/* --- 雪夜場景 --- */
.christmas-background {
  position: fixed;
  inset: 0;
  z-index: -1;
  background:
    radial-gradient(ellipse 70% 45% at 82% 8%, rgba(120, 150, 255, 0.16), transparent 70%),
    linear-gradient(to bottom, #070d2e 0%, #0d1a46 45%, #1b2f5e 78%, #2b4371 100%);
  overflow: hidden;
}

/* 星空：兩層點陣，後一層慢慢閃爍，往地平線漸淡 */
.xmas-stars,
.xmas-stars::after {
  position: absolute;
  inset: 0 0 35% 0;
  background-image:
    radial-gradient(1.3px 1.3px at 24px 38px, #fff, transparent),
    radial-gradient(1px 1px at 92px 120px, #dfe8ff, transparent),
    radial-gradient(1.6px 1.6px at 170px 64px, #fff, transparent),
    radial-gradient(1px 1px at 210px 160px, #cfdcff, transparent),
    radial-gradient(1.2px 1.2px at 130px 10px, #fff, transparent);
  background-size: 240px 190px;
  -webkit-mask-image: linear-gradient(to bottom, #000 40%, transparent);
  mask-image: linear-gradient(to bottom, #000 40%, transparent);
  opacity: 0.75;
}
.xmas-stars::after {
  content: '';
  inset: 0;
  background-size: 330px 260px;
  background-position: 80px 40px;
  animation: xmas-twinkle 5s ease-in-out infinite alternate;
}

/* 極光：兩道模糊光帶在天空上緣緩慢飄移 */
.xmas-aurora {
  position: absolute;
  inset: 0 -10% auto;
  height: 46%;
  pointer-events: none;
  opacity: 0.85;
}
.xmas-aurora span {
  position: absolute;
  inset: 0;
  filter: blur(16px);
  animation: xmas-aurora 22s ease-in-out infinite alternate;
}
.xmas-aurora span:first-child {
  background: radial-gradient(ellipse 50% 11% at 36% 26%, rgba(72, 255, 190, 0.55), transparent 72%),
    radial-gradient(ellipse 34% 9% at 64% 16%, rgba(60, 210, 255, 0.45), transparent 72%);
  transform: skewY(-6deg);
}
.xmas-aurora span:last-child {
  background: radial-gradient(ellipse 40% 10% at 58% 34%, rgba(170, 110, 255, 0.42), transparent 72%);
  transform: skewY(5deg);
  animation-duration: 28s;
  animation-direction: alternate-reverse;
}

.xmas-moon {
  position: absolute;
  top: max(80px, 10%);
  left: 91%;
  translate: -50% 0;
  width: clamp(54px, 6vw, 86px);
  aspect-ratio: 1;
  border-radius: 50%;
  background:
    radial-gradient(circle at 70% 68%, #c7915421 0 8%, transparent 10%),
    radial-gradient(circle at 57% 78%, #c791541c 0 4%, transparent 6%),
    radial-gradient(circle at 35% 32%, #fffbe0, #ffe9aa 70%, #f5ce91);
  box-shadow: 0 0 22px #ffe69b55, 0 0 64px #ffe69b33;
}

/* 雪橇以月亮為定位基準，窄螢幕也能對準月面。 */
.xmas-sleigh {
  position: absolute;
  inset: -12%;
  background: url('./assets/christmas/christmas1.png') center / contain no-repeat;
  filter: brightness(.48);
  opacity: 0;
  animation: xmas-cross-moon 120s 6s linear infinite;
}
@keyframes xmas-cross-moon {
  0% { transform: translate(-135%, 32%); opacity: 0; }
  1.6%, 4.4% { opacity: .95; }
  6%, 100% { transform: translate(135%, -32%); opacity: 0; }
}

.xmas-meteor {
  position: absolute;
  top: max(82px, 12%);
  left: 31%;
  width: clamp(55px, 8vw, 110px);
  height: 2px;
  background: linear-gradient(90deg, #fff3ba, #ffda8555 28%, transparent);
  border-radius: 50%;
  box-shadow: -2px 0 6px #ffdb8233;
  opacity: 0;
  animation: xmas-shoot 120s 44s linear infinite;
}
@keyframes xmas-shoot {
  0% { transform: rotate(-26deg) translateX(0); opacity: 0; }
  .28% { opacity: .85; }
  1.15%, 100% { transform: rotate(-26deg) translateX(-24vw); opacity: 0; }
}

.christmas-background.xmas-paused *,
.christmas-background.xmas-paused *::after {
  animation-play-state: paused !important;
}

.xmas-scene {
  position: absolute;
  bottom: 0;
  width: 100%;
  height: 320px;
  z-index: 1;
}
.xmas-scene > * {
  position: absolute;
  bottom: 0;
}
.xmas-hills {
  left: 0;
  width: 100%;
}
.xmas-hills-far {
  height: 250px;
  fill: #1a2c58;
}
.xmas-hills-near {
  height: 200px;
  fill: #253d6e;
}
/* 遠處松林剪影 */
.xmas-forest {
  left: 0;
  width: 100%;
  height: 90px;
  bottom: 88px;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 90'%3E%3Cg fill='%23142a4d'%3E%3Cpath d='M20 90L34 30 48 90Z'/%3E%3Cpath d='M50 90L60 48 70 90Z'/%3E%3Cpath d='M78 90L96 14 114 90Z'/%3E%3Cpath d='M120 90L131 52 142 90Z'/%3E%3Cpath d='M150 90L166 26 182 90Z'/%3E%3Cpath d='M190 90L201 56 212 90Z'/%3E%3Cpath d='M214 90L228 36 242 90Z'/%3E%3C/g%3E%3C/svg%3E") repeat-x left bottom / 240px 90px;
  opacity: 0.9;
}

.xmas-house {
  left: 20%;
  bottom: 70px;
  width: 170px;
  height: 160px;
}
.xmas-door {
  position: absolute;
  left: 67.65%;
  top: 77%;
  translate: -50% -50%;
  width: max(32px, 23%);
  height: max(32px, 30%);
  pointer-events: auto;
  cursor: pointer;
  background: transparent;
  border-radius: 4px;
}
.xmas-door:focus-visible { outline: 2px solid #ffe49b; }
body.theme-christmas:has(.xmas-door.is-pointed) :is(.Layout, .VPContent, .VPPage, .BlogVPFooter, .BlogVPFooter .container, .footer-line, .footer-hosts):hover {
  cursor: pointer;
}
.xmas-door:is(.is-pointed, :focus-visible) {
  box-shadow: inset 0 0 0 1px #ffe2a1, 0 0 12px #ffc76499;
}
.xmas-door span {
  position: absolute;
  bottom: calc(100% + 7px);
  left: 50%;
  translate: -50% 0;
  padding: 4px 10px;
  border-radius: 12px;
  border: 1px solid #ffda8899;
  background: #172443;
  color: #fff2cf;
  font: 600 13px/1.4 system-ui, sans-serif;
  white-space: nowrap;
  pointer-events: none;
  visibility: hidden;
}
.xmas-door:is(.is-pointed, :focus-visible):not(.hint-dismissed) span {
  visibility: visible;
}
.xmas-house svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
/* 窗戶透出暖光並輕微搖曳，像屋裡的壁爐 */
.xmas-window {
  fill: #ffd57a;
  filter: drop-shadow(0 0 10px rgba(255, 196, 92, 0.9));
  animation: xmas-hearth 3.2s ease-in-out infinite alternate;
}
/* 煙囪冒煙 */
.xmas-smoke {
  position: absolute;
  left: 112px;
  top: -6px;
  width: 18px;
}
.xmas-smoke span {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: rgba(214, 224, 244, 0.5);
  filter: blur(4px);
  opacity: 0;
  animation: xmas-smoke 6s ease-out infinite;
}
.xmas-smoke span:nth-child(2) { animation-delay: 2s; }
.xmas-smoke span:nth-child(3) { animation-delay: 4s; }

.xmas-tree {
  bottom: 64px;
  width: 110px;
  height: 170px;
  overflow: visible;
}
.xmas-tree-1 { right: 15%; }
.xmas-tree-2 { right: calc(15% + 120px); bottom: 70px; width: 84px; height: 130px; }
.xmas-tree-star {
  fill: #ffe27a;
  filter: drop-shadow(0 0 8px rgba(255, 226, 122, 0.95));
  transform-box: fill-box;
  transform-origin: center;
  animation: xmas-star 2.8s ease-in-out infinite alternate;
}

/* 燈串：四色輪流明滅 */
.xmas-bulbs circle {
  animation: xmas-bulb 2.4s ease-in-out infinite alternate;
}
.xmas-bulbs circle:nth-child(4n + 1) { fill: #ff5a4f; filter: drop-shadow(0 0 4px #ff5a4f); }
.xmas-bulbs circle:nth-child(4n + 2) { fill: #ffd24f; filter: drop-shadow(0 0 4px #ffd24f); animation-delay: -0.6s; }
.xmas-bulbs circle:nth-child(4n + 3) { fill: #5fe3ff; filter: drop-shadow(0 0 4px #5fe3ff); animation-delay: -1.2s; }
.xmas-bulbs circle:nth-child(4n + 4) { fill: #7dff9a; filter: drop-shadow(0 0 4px #7dff9a); animation-delay: -1.8s; }

/* 雪地蓋在小屋與樹根前方，像積雪埋住地基 */
.xmas-ground {
  left: 0;
  width: 100%;
  height: 110px;
}

@keyframes xmas-twinkle {
  from { opacity: 0.15; }
  to { opacity: 0.9; }
}
@keyframes xmas-aurora {
  from { translate: -4% 0; opacity: 0.65; }
  to { translate: 4% 2%; opacity: 1; }
}
@keyframes xmas-hearth {
  0% { fill: #ffd57a; }
  50% { fill: #ffc45c; }
  100% { fill: #ffe39a; }
}
@keyframes xmas-smoke {
  0% { opacity: 0; transform: translate(0, 0) scale(0.6); }
  15% { opacity: 0.7; }
  100% { opacity: 0; transform: translate(26px, -90px) scale(2.4); }
}
@keyframes xmas-star {
  from { scale: 0.92; opacity: 0.85; }
  to { scale: 1.08; opacity: 1; }
}
@keyframes xmas-bulb {
  from { opacity: 0.35; }
  to { opacity: 1; }
}

@media (max-width: 640px) {
  .xmas-moon { left: 85%; }
  .xmas-scene { height: 240px; }
  .xmas-hills-far { height: 190px; }
  .xmas-hills-near { height: 150px; }
  .xmas-forest { bottom: 70px; height: 64px; background-size: 170px 64px; }
  .xmas-house { bottom: 56px; width: 120px; height: 113px; }
  .xmas-smoke { left: 79px; scale: 0.75; }
  .xmas-tree { bottom: 52px; width: 76px; height: 118px; }
  .xmas-tree-2 { right: calc(15% + 82px); bottom: 56px; width: 58px; height: 90px; }
  .xmas-ground { height: 86px; }
  .xmas-aurora { height: 36%; }
}

@media (max-width: 900px) {
  .xmas-house { left: 0; }
  .xmas-tree-1 { right: 0; }
  .xmas-tree-2 { display: none; }
}

@media (max-width: 480px) {
  .xmas-house { left: -6px; width: 88px; height: 83px; }
  .xmas-smoke { left: 56px; scale: .55; }
  .xmas-tree-1 { right: -6px; scale: .8; transform-origin: bottom right; }
}

@media (prefers-reduced-motion: reduce) {
  .xmas-cat:not(.is-knock) { display: none; }
  .xmas-meteor,
  .xmas-sleigh,
  .xmas-stars::after,
  .xmas-aurora span,
  .xmas-window,
  .xmas-smoke span,
  .xmas-tree-star,
  .xmas-bulbs circle {
    animation: none;
  }
}

/* --- 禮物盒彩蛋：靜靜放在小屋旁，偶爾晃一下讓人想點 --- */
.xmas-gift {
  position: fixed;
  /* 小屋左側的雪地上，避開置中的頁尾；文件頁側欄較寬時往右讓開 */
  left: max(calc(20% - 60px), calc(var(--xmas-sidebar-edge, 0px) + 16px));
  bottom: 58px;
  z-index: 9990;
  width: 46px;
  height: 46px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  filter: drop-shadow(0 4px 10px rgba(255, 215, 90, 0.35));
  transform-origin: 50% 100%;
  animation: xmas-gift-wiggle 10s ease-in-out 3s infinite;
  transition: opacity 0.6s ease, transform 0.6s ease;
}
.xmas-gift:focus-visible {
  outline: 2px solid #ffd76a;
  outline-offset: 4px;
  border-radius: 6px;
}
.xmas-gift-box,
.xmas-gift-lid {
  position: absolute;
  left: 50%;
  translate: -50% 0;
  background:
    linear-gradient(90deg, transparent 42%, #ffd76a 42% 58%, transparent 58%),
    linear-gradient(160deg, #e5463a, #a91d1d);
  border-radius: 4px;
}
.xmas-gift-box {
  bottom: 0;
  width: 38px;
  height: 28px;
}
.xmas-gift-lid {
  bottom: 26px;
  width: 44px;
  height: 11px;
  border-radius: 3px;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.18);
  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}
/* 蝴蝶結 */
.xmas-gift-lid::before,
.xmas-gift-lid::after {
  content: '';
  position: absolute;
  bottom: 9px;
  width: 12px;
  height: 9px;
  border: 3px solid #ffd76a;
  border-radius: 50% 50% 10% 50%;
}
.xmas-gift-lid::before { right: 50%; }
.xmas-gift-lid::after { left: 50%; transform: scaleX(-1); }
/* 偶爾冒出的金色星光 */
.xmas-gift::after {
  content: '✦';
  position: absolute;
  top: -4px;
  right: -6px;
  color: #ffe58a;
  font-size: 13px;
  opacity: 0;
  pointer-events: none;
  animation: xmas-gift-twinkle 10s ease-in-out 3s infinite;
}
.xmas-gift:hover .xmas-gift-lid,
.xmas-gift:focus-visible .xmas-gift-lid {
  transform: translateY(-5px) rotate(-4deg);
}
.xmas-gift.is-open {
  animation: none;
}
.xmas-gift.is-open .xmas-gift-lid {
  transform: translate(-14px, -30px) rotate(-38deg);
  transition-duration: 0.5s;
}
.xmas-gift.is-leaving {
  opacity: 0;
  transform: translateY(8px) scale(0.85);
}
.xmas-burst {
  position: absolute;
  left: 50%;
  bottom: 30px;
  pointer-events: none;
}
.xmas-burst span {
  position: absolute;
  color: #ffe58a;
  font-size: 14px;
  text-shadow: 0 0 8px rgba(255, 230, 140, 0.9);
  animation: xmas-burst 1.5s ease-out var(--delay, 0s) both;
}
.xmas-burst span:nth-child(3n + 1) {
  color: #f2f8ff;
}
.xmas-toast {
  position: fixed;
  z-index: 9991;
  width: max-content;
  max-width: min(400px, calc(100vw - 24px));
  padding: 10px 16px;
  border: 1px solid rgba(255, 215, 106, 0.55);
  border-radius: 14px;
  color: #fff6dc;
  background: rgba(14, 26, 58, 0.88);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.5;
  pointer-events: none;
  animation: xmas-toast 2.9s ease both;
}

@keyframes xmas-gift-wiggle {
  0%, 88%, 100% { transform: rotate(0); }
  90% { transform: rotate(-7deg); }
  92% { transform: rotate(6deg); }
  94% { transform: rotate(-4deg); }
  96% { transform: rotate(2deg); }
}
@keyframes xmas-gift-twinkle {
  0%, 89%, 100% { opacity: 0; transform: scale(0.4); }
  93% { opacity: 1; transform: scale(1.1) rotate(20deg); }
}
@keyframes xmas-burst {
  from { opacity: 1; transform: translate(-50%, 0) scale(0.6); }
  to { opacity: 0; transform: translate(calc(-50% + var(--dx)), var(--dy)) scale(1.2) rotate(120deg); }
}
@keyframes xmas-toast {
  0% { opacity: 0; transform: translateY(10px) scale(0.96); }
  12%, 82% { opacity: 1; transform: none; }
  100% { opacity: 0; transform: translateY(-6px); }
}

/* 文件頁的側欄固定在左側，讓禮物盒從側欄右緣之後開始排 */
@media (min-width: 960px) {
  body:has(.VPContent.has-sidebar) {
    --xmas-sidebar-edge: var(--vp-sidebar-width, 272px);
  }
}
@media (min-width: 1440px) {
  body:has(.VPContent.has-sidebar) {
    --xmas-sidebar-edge: calc((100vw - var(--vp-layout-max-width, 1440px)) / 2 + var(--vp-sidebar-width, 272px));
  }
}
/* 手機縮小放在左下角；播放器展開、橫跨底部時才移到播放器上方 */
@media (max-width: 640px) {
  .xmas-gift {
    left: 10px;
    bottom: calc(10px + env(safe-area-inset-bottom));
    scale: 0.8;
  }
}
@media (max-width: 480px) {
  body:has(.music-container:not(.info-hidden)) .xmas-gift {
    bottom: calc(232px + env(safe-area-inset-bottom));
  }
}
@media (prefers-reduced-motion: reduce) {
  .xmas-toast,
  .xmas-gift,
  .xmas-gift::after {
    animation: none;
  }
  .xmas-burst {
    display: none;
  }
}
</style>
