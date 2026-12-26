<template>
  <div class="halloween-background" id="halloween-bg"></div>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'
import halloweenBatUrl from './assets/halloween/halloween2.png?url'
import halloweenPumpkinUrl from './assets/halloween/halloween1.png?url'
import { useBackdropActivity } from './backdropThrottle'

useBackdropActivity()

// 萬聖節主題背景元件
// 注意：不要在模組載入時就寫入 root 變數，會導致其他主題被覆蓋

// 南瓜燈彩蛋的收尾計時器，切換主題時一併清除
let pumpkinTimers = [];
let mutationObserver = null;
let navObserver = null;
let navResizeObserver = null;
let navOffsetFrame = 0;

function updateBackgroundNavOffset() {
  navOffsetFrame = 0;
  const background = document.getElementById('halloween-bg');
  if (!background) return;
  const navbar = document.querySelector('.VPNavBar');
  const bottom = navbar?.getBoundingClientRect().bottom ?? 0;
  const offset = `${Math.round(Math.max(0, Math.min(window.innerHeight, bottom)))}px`;
  if (background.style.getPropertyValue('--halloween-nav-offset') !== offset) {
    background.style.setProperty('--halloween-nav-offset', offset);
  }
}

function scheduleBackgroundNavOffset() {
  if (!navOffsetFrame) navOffsetFrame = window.requestAnimationFrame(updateBackgroundNavOffset);
}

// Separate edge positions keep the flight paths out of the main reading area.
// The first four remain visible on phones; tablets show six and desktops eight.
const batPlacements = [
  { x: 6, y: 18, size: 22, mobileX: 4, mobileY: 19, mobileSize: 14 },
  { x: 91, y: 32, size: 32, mobileX: 89, mobileY: 40, mobileSize: 20 },
  { x: 4, y: 58, size: 18, mobileX: 5, mobileY: 64, mobileSize: 12 },
  { x: 93, y: 77, size: 26, mobileX: 91, mobileY: 85, mobileSize: 17 },
  { x: 93, y: 14, size: 16 },
  { x: 5, y: 83, size: 34 },
  { x: 3, y: 38, size: 28 },
  { x: 92, y: 58, size: 20 },
];

// 處理導覽列開關：開啟時隱藏蝙蝠，避免覆蓋
function handleNavToggle() {
  if (typeof document === 'undefined') return;
  const isNavOpen = document.documentElement.classList.contains('vp-mobile-nav-open');
  const bats = document.getElementById('halloween-bats');
  if (bats) {
    bats.style.display = isNavOpen ? 'none' : '';
  }
}

function startHalloween() {
  const background = document.getElementById('halloween-bg');
  scheduleBackgroundNavOffset();
  // 防呆：已經存在就不再建立
  if (!background || document.getElementById('halloween-bats') || document.getElementById('halloween-pumpkin')) return;

  // 設定 Halloween 專屬 CSS 變數（以 inline 覆蓋，切換時會移除）
  try {
    const root = document.documentElement;
    root.style.setProperty('--vp-c-brand', '#ff9800');
    root.style.setProperty('--vp-c-brand-light', '#ffb74d');
    root.style.setProperty('--vp-c-brand-lighter', '#ffe0b2');
    root.style.setProperty('--vp-c-brand-dark', '#e65100');
    root.style.setProperty('--vp-c-brand-darker', '#bf360c');
    root.style.setProperty('--vp-c-bg', '#1a1a1a');
    root.style.setProperty('--vp-c-bg-soft', '#222');
    root.style.setProperty('--vp-c-text-1', '#ff9800');
    root.style.setProperty('--vp-c-text-2', '#fff3e0');
  } catch (e) {
    // ignore
  }

  // 立即對導航列、標題與文字套用 inline style（解決某些樣式被 inline 覆蓋或未即時更新的問題）
  try {
    const navSelectors = ['.VPNav', '.VPNavBar'];
    navSelectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        // 儲存舊的 inline style，方便還原
        el.setAttribute('data-hb-old-style', el.getAttribute('style') || '');
        el.style.borderBottom = '2px solid #ff9800';
        el.style.color = '#ff9800';
      });
      document.querySelectorAll(sel + ' *').forEach(ch => {
        ch.setAttribute('data-hb-old-color', ch.style.color || '');
        ch.style.color = '#ff9800';
      });
    });

    document.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(h => {
      h.setAttribute('data-hb-old-style', h.getAttribute('style') || '');
      h.style.color = '#ff5722';
      h.style.textShadow = '2px 2px 4px #000';
    });
  } catch (e) {}

  // --- 1. 蝙蝠動畫（背景邊緣點綴） ---
  const batContainer = document.createElement('div');
  batContainer.id = 'halloween-bats';
  batContainer.setAttribute('aria-hidden', 'true');
  batContainer.style.position = 'absolute';
  batContainer.style.left = '0';
  batContainer.style.top = '0';
  batContainer.style.width = '100%';
  batContainer.style.height = '100%';
  batContainer.style.zIndex = '1';
  batContainer.style.pointerEvents = 'none';
  batContainer.style.transform = 'translate3d(0, 0, 0)';
  batContainer.style.backfaceVisibility = 'hidden';
  batContainer.style.contain = 'paint';

  for (const placement of batPlacements) {
    const bat = document.createElement('div');
    bat.className = 'halloween-bat';
    bat.style.setProperty('--bat-x', `${placement.x}%`);
    bat.style.setProperty('--bat-y', `${placement.y}%`);
    bat.style.setProperty('--bat-size', `${placement.size}px`);
    bat.style.setProperty('--bat-mobile-x', `${placement.mobileX ?? placement.x}%`);
    bat.style.setProperty('--bat-mobile-y', `${placement.mobileY ?? placement.y}%`);
    bat.style.setProperty('--bat-mobile-size', `${placement.mobileSize ?? placement.size}px`);
    bat.style.setProperty('--bat-opacity', (0.22 + (placement.size - 16) * 0.006).toFixed(2));
    const inwardDirection = placement.x < 50 ? 1 : -1;
    const flightDuration = 20 + Math.random() * 12;
    bat.style.setProperty('--bat-desktop-drift-x', `${inwardDirection * (4 + Math.random() * 4)}px`);
    bat.style.setProperty('--bat-mobile-drift-x', `${inwardDirection * 3}px`);
    bat.style.setProperty('--bat-drift-y', `${Math.random() * 8 - 4}px`);
    bat.style.setProperty('--bat-flight-duration', `${flightDuration}s`);
    bat.style.setProperty('--bat-flap-duration', `${0.9 + Math.random() * 0.35}s`);
    bat.style.setProperty('--bat-flight-delay', `${Math.random() * -flightDuration}s`);
    bat.style.setProperty('--bat-flap-delay', `${Math.random() * -2}s`);

    const leftWing = document.createElement('img');
    leftWing.src = halloweenBatUrl;
    leftWing.className = 'halloween-bat-wing halloween-bat-wing-left';
    leftWing.alt = '';
    leftWing.setAttribute('aria-hidden', 'true');

    const rightWing = document.createElement('img');
    rightWing.src = halloweenBatUrl;
    rightWing.className = 'halloween-bat-wing halloween-bat-wing-right';
    rightWing.alt = '';
    rightWing.setAttribute('aria-hidden', 'true');

    const body = document.createElement('img');
    body.src = halloweenBatUrl;
    body.className = 'halloween-bat-body';
    body.alt = '';
    body.setAttribute('aria-hidden', 'true');

    bat.append(leftWing, rightWing, body);
    batContainer.appendChild(bat);
  }
  // Keep the decoration behind cards and text rather than over the interface.
  background.appendChild(batContainer);

  // 新增：立即檢查導覽列狀態，避免主題切換時蝙蝠覆蓋已開啟的選單
  handleNavToggle();

  // --- 2. 南瓜燈彩蛋：藏在左下角，點了冒出蝙蝠與祝福，下次進站會再出現 ---
  const isEnglish = location.pathname.startsWith('/en/');
  const pumpkin = document.createElement('button');
  pumpkin.id = 'halloween-pumpkin';
  pumpkin.type = 'button';
  pumpkin.className = 'hw-pumpkin';
  pumpkin.setAttribute('data-no-glass', '');
  pumpkin.setAttribute('aria-label', isEnglish ? 'Poke the jack-o\'-lantern' : '戳一下南瓜燈');
  pumpkin.innerHTML = `<img src="${halloweenPumpkinUrl}" alt="" draggable="false">`;
  pumpkin.onclick = () => {
    if (pumpkin.classList.contains('is-open')) return;
    pumpkin.classList.add('is-open');

    const burst = document.createElement('span');
    burst.className = 'hw-burst';
    burst.innerHTML = '<span class="hw-smoke"></span>';
    for (let i = 0; i < 7; i++) {
      const bat = document.createElement('img');
      const angle = -Math.PI * (0.12 + (0.76 * i) / 6) + (Math.random() - 0.5) * 0.2;
      const distance = 110 + Math.random() * 90;
      bat.src = halloweenBatUrl;
      bat.alt = '';
      bat.className = 'hw-burst-bat';
      bat.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
      bat.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
      bat.style.setProperty('--delay', `${i * 0.05}s`);
      burst.appendChild(bat);
    }
    pumpkin.appendChild(burst);

    const rect = pumpkin.getBoundingClientRect();
    const toast = document.createElement('div');
    toast.className = 'hw-toast';
    toast.setAttribute('role', 'status');
    toast.textContent = isEnglish ? 'Happy Halloween! Little Bear wishes you a spooky night 🎃' : 'Happy Halloween！小熊祝你萬聖節快樂 🎃';
    toast.style.left = `${Math.max(12, rect.left)}px`;
    toast.style.bottom = `${window.innerHeight - rect.top + 12}px`;
    document.body.appendChild(toast);

    pumpkinTimers.push(
      setTimeout(() => pumpkin.classList.add('is-leaving'), 2400),
      setTimeout(() => { pumpkin.remove(); toast.remove(); }, 3000),
    );
  };
  document.body.appendChild(pumpkin);
}

function stopHalloween() {
  const oldBats = document.getElementById('halloween-bats');
  if (oldBats) oldBats.remove();
  const oldPumpkin = document.getElementById('halloween-pumpkin');
  if (oldPumpkin) oldPumpkin.remove();
  document.querySelectorAll('.hw-toast').forEach(toast => toast.remove());
  pumpkinTimers.forEach(id => clearTimeout(id));
  pumpkinTimers = [];

  // 移除我們設定的 inline CSS 變數，讓其他主題/預設樣式接手
  try {
    const root = document.documentElement;
    root.style.removeProperty('--vp-c-brand');
    root.style.removeProperty('--vp-c-brand-light');
    root.style.removeProperty('--vp-c-brand-lighter');
    root.style.removeProperty('--vp-c-brand-dark');
    root.style.removeProperty('--vp-c-brand-darker');
    root.style.removeProperty('--vp-c-bg');
    root.style.removeProperty('--vp-c-bg-soft');
    root.style.removeProperty('--vp-c-text-1');
    root.style.removeProperty('--vp-c-text-2');
  } catch (e) {}

  // 還原在 startHalloween 時以 inline 設定的樣式
  try {
    const navSelectors = ['.VPNav', '.VPNavBar'];
    navSelectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        const old = el.getAttribute('data-hb-old-style');
        if (old !== null) {
          if (old === '') el.removeAttribute('style'); else el.setAttribute('style', old);
          el.removeAttribute('data-hb-old-style');
        } else {
          // 若沒有儲存舊樣式，清除我們可能留下的特定 inline 屬性
          el.style.background = '';
          el.style.backgroundSize = '';
          el.style.borderBottom = '';
          el.style.color = '';
        }
      });
      document.querySelectorAll(sel + ' *').forEach(ch => {
        const oldColor = ch.getAttribute('data-hb-old-color');
        if (oldColor !== null) {
          ch.style.color = oldColor;
          ch.removeAttribute('data-hb-old-color');
        } else {
          // 若沒有原始 color，清空 inline color，交由 CSS 決定
          ch.style.color = '';
        }
      });
    });

    document.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(h => {
      const old = h.getAttribute('data-hb-old-style');
      if (old !== null) {
        if (old === '') h.removeAttribute('style'); else h.setAttribute('style', old);
        h.removeAttribute('data-hb-old-style');
      } else {
        h.style.color = '';
        h.style.textShadow = '';
      }
    });
  } catch (e) {}
}

onMounted(() => {
  if (typeof document === 'undefined') return;

  updateBackgroundNavOffset();
  window.addEventListener('scroll', scheduleBackgroundNavOffset, { passive: true });
  window.addEventListener('resize', scheduleBackgroundNavOffset);
  const navbar = document.querySelector('.VPNavBar');
  if (navbar) {
    navResizeObserver = new ResizeObserver(scheduleBackgroundNavOffset);
    navResizeObserver.observe(navbar);
  }

  // 啟動或停止，視當前 body class
  if (document.body.classList.contains('theme-halloween')) startHalloween();

  // 監聽 body class 變化（切換佈景主題時不需 F5）
  mutationObserver = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.attributeName === 'class') {
        const has = document.body.classList.contains('theme-halloween');
        if (has) startHalloween(); else stopHalloween();
      }
    }
  });
  mutationObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });

  // 監聽根元素 class 變化（vp-mobile-nav-open）
  navObserver = new MutationObserver(handleNavToggle);
  navObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
});

onUnmounted(() => {
  window.removeEventListener('scroll', scheduleBackgroundNavOffset);
  window.removeEventListener('resize', scheduleBackgroundNavOffset);
  if (navOffsetFrame) window.cancelAnimationFrame(navOffsetFrame);
  if (navResizeObserver) {
    navResizeObserver.disconnect();
    navResizeObserver = null;
  }
  if (mutationObserver) {
    mutationObserver.disconnect();
    mutationObserver = null;
  }
  if (navObserver) {
    navObserver.disconnect();
    navObserver = null;
  }
  stopHalloween();
});
</script>

<style>
/* 背景 */
.halloween-background {
  position: fixed;
  inset: 0;
  z-index: -1;
  background-color: #1a1a1a;
  background-image: url('./assets/halloween/halloween-theme-wide-background.webp');
  background-position: center top;
  background-repeat: no-repeat;
  background-size: cover;
}

/* Size the artwork to the space below the persistent navigation bar. */
body.theme-halloween:has(.VPNavBar) .halloween-background {
  top: var(--halloween-nav-offset, var(--vp-nav-height, 64px)) !important;
  height: calc(100vh - var(--halloween-nav-offset, var(--vp-nav-height, 64px))) !important;
  height: calc(100dvh - var(--halloween-nav-offset, var(--vp-nav-height, 64px))) !important;
  min-height: 0 !important;
}

.halloween-bat {
  --bat-drift-x: var(--bat-desktop-drift-x, 6px);
  position: absolute;
  display: block;
  left: var(--bat-x);
  top: var(--bat-y);
  width: var(--bat-size, 24px);
  aspect-ratio: 1;
  opacity: var(--bat-opacity, 0.26);
  transform: translate3d(0, 0, 0);
  animation: halloween-bat-flight var(--bat-flight-duration, 9s) ease-in-out var(--bat-flight-delay, 0s) infinite alternate;
  will-change: transform;
}

.halloween-bat-wing,
.halloween-bat-body {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
}

.halloween-bat-wing {
  z-index: 1;
  transform-box: border-box;
  will-change: transform;
}

.halloween-bat-wing-left {
  clip-path: inset(0 50% 0 0);
  /* The source sprite is a single bat: hinge the left wing at its shoulder. */
  transform-origin: 40% 44%;
  animation: halloween-bat-left-flap var(--bat-flap-duration, 0.54s) ease-in-out var(--bat-flap-delay, 0s) infinite alternate;
}

.halloween-bat-wing-right {
  clip-path: inset(0 0 0 50%);
  transform-origin: 60% 44%;
  animation: halloween-bat-right-flap var(--bat-flap-duration, 0.54s) ease-in-out var(--bat-flap-delay, 0s) infinite alternate;
}

.halloween-bat-body {
  z-index: 2;
  /* Keep the head, shoulders, and wing roots stationary over the moving halves. */
  clip-path: inset(33% 34% 10% 34%);
}

@keyframes halloween-bat-left-flap {
  from { transform: rotate(6deg); }
  to { transform: rotate(-10deg); }
}

@keyframes halloween-bat-right-flap {
  from { transform: rotate(-6deg); }
  to { transform: rotate(10deg); }
}

@keyframes halloween-bat-flight {
  0%, 100% { transform: translate3d(0, 0, 0) rotate(-1deg); }
  50% { transform: translate3d(var(--bat-drift-x), var(--bat-drift-y), 0) rotate(1.5deg); }
}

@media (max-width: 1024px) {
  .halloween-bat:nth-child(n + 7) {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .halloween-bat,
  .halloween-bat-wing-left,
  .halloween-bat-wing-right {
    animation: none;
  }
}

/* --- 南瓜燈彩蛋：縮在左下角，眼睛慢慢明滅、偶爾眨眼 --- */
.hw-pumpkin {
  position: fixed;
  left: calc(var(--hw-sidebar-edge, 0px) + 14px);
  bottom: 10px;
  z-index: 9990;
  width: 112px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  transform-origin: 50% 100%;
  transition: opacity 0.6s ease, transform 0.6s ease;
}
.hw-pumpkin img {
  display: block;
  width: 100%;
  height: auto;
  user-select: none;
  animation: hw-pumpkin-glow 7s ease-in-out infinite;
  transition: filter 0.25s ease, transform 0.25s ease;
}
.hw-pumpkin:focus-visible {
  outline: 2px solid #ffb74d;
  outline-offset: 4px;
  border-radius: 12px;
}
/* 滑鼠靠近時眼睛突然亮起 */
.hw-pumpkin:hover img,
.hw-pumpkin:focus-visible img {
  animation: none;
  filter: drop-shadow(0 0 22px #ffb300) brightness(1.35) saturate(1.2);
  transform: translateY(-3px) scale(1.04);
}
.hw-pumpkin.is-open img {
  animation: hw-pumpkin-pop 0.5s ease-out both;
}
.hw-pumpkin.is-leaving {
  opacity: 0;
  transform: translateY(10px) scale(0.85);
}
.hw-burst {
  position: absolute;
  left: 50%;
  top: 30%;
  pointer-events: none;
}
.hw-smoke {
  position: absolute;
  left: -60px;
  top: -60px;
  width: 120px;
  height: 120px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(170, 90, 255, 0.55), rgba(90, 30, 150, 0.25) 55%, transparent 72%);
  filter: blur(6px);
  animation: hw-smoke 1.8s ease-out both;
}
.hw-burst-bat {
  position: absolute;
  left: -14px;
  top: -14px;
  width: 28px;
  height: 28px;
  object-fit: contain;
  animation: hw-bat-burst 1.6s cubic-bezier(0.2, 0.7, 0.3, 1) var(--delay, 0s) both;
}
.hw-toast {
  position: fixed;
  z-index: 9991;
  width: max-content;
  max-width: min(400px, calc(100vw - 24px));
  padding: 10px 16px;
  border: 1px solid rgba(255, 152, 0, 0.6);
  border-radius: 14px;
  color: #fff3e0;
  background: rgba(28, 14, 36, 0.9);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4), 0 0 18px rgba(170, 90, 255, 0.25);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.5;
  pointer-events: none;
  animation: hw-toast 2.9s ease both;
}

@keyframes hw-pumpkin-glow {
  0%, 100% { filter: drop-shadow(0 0 10px rgba(255, 152, 0, 0.45)) brightness(0.95); }
  45% { filter: drop-shadow(0 0 18px rgba(255, 183, 77, 0.75)) brightness(1.12); }
  /* 偶爾眨眼 */
  80% { filter: drop-shadow(0 0 14px rgba(255, 152, 0, 0.6)) brightness(1.05); }
  82% { filter: drop-shadow(0 0 2px rgba(255, 152, 0, 0.2)) brightness(0.7); }
  84% { filter: drop-shadow(0 0 14px rgba(255, 152, 0, 0.6)) brightness(1.05); }
}
@keyframes hw-pumpkin-pop {
  0% { transform: scale(1); filter: brightness(1.6) drop-shadow(0 0 26px #ffb300); }
  40% { transform: scale(1.12, 0.9); }
  100% { transform: scale(1); filter: brightness(1.1) drop-shadow(0 0 12px #ff9800); }
}
@keyframes hw-smoke {
  from { opacity: 0.9; transform: scale(0.3); }
  to { opacity: 0; transform: scale(2.2) translateY(-30px); }
}
@keyframes hw-bat-burst {
  0% { opacity: 0; transform: translate(0, 0) scale(0.3); }
  15% { opacity: 1; }
  100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(1.1) rotate(-12deg); }
}
@keyframes hw-toast {
  0% { opacity: 0; transform: translateY(10px) scale(0.96); }
  12%, 82% { opacity: 1; transform: none; }
  100% { opacity: 0; transform: translateY(-6px); }
}

/* 文件頁的側欄固定在左側，讓南瓜燈從側欄右緣之後開始排 */
@media (min-width: 960px) {
  body:has(.VPContent.has-sidebar) {
    --hw-sidebar-edge: var(--vp-sidebar-width, 272px);
  }
}
@media (min-width: 1440px) {
  body:has(.VPContent.has-sidebar) {
    --hw-sidebar-edge: calc((100vw - var(--vp-layout-max-width, 1440px)) / 2 + var(--vp-sidebar-width, 272px));
  }
}
@media (max-width: 480px) {
  body:has(.music-container:not(.info-hidden)) .hw-pumpkin {
    bottom: calc(232px + env(safe-area-inset-bottom));
  }
}
@media (prefers-reduced-motion: reduce) {
  .hw-pumpkin img,
  .hw-pumpkin.is-open img {
    animation: none;
  }
  .hw-burst {
    display: none;
  }
}

@media (max-width: 600px) {
  /* 手機縮小放在左下角；播放器展開、橫跨底部時才移到播放器上方 */
  .hw-pumpkin {
    left: 6px;
    bottom: calc(6px + env(safe-area-inset-bottom));
    width: 60px;
  }

  .halloween-bat {
    left: var(--bat-mobile-x);
    top: var(--bat-mobile-y);
    width: var(--bat-mobile-size, 16px);
    opacity: calc(var(--bat-opacity, 0.26) * 0.8);
    --bat-drift-x: var(--bat-mobile-drift-x);
  }

  .halloween-bat:nth-child(n + 5) {
    display: none;
  }

  .halloween-background {
    background-image: url('./assets/halloween/halloween-theme-mobile-background.webp');
    background-position: center top;
  }
}
</style>
