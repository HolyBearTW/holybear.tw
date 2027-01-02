/* import { defineConfig } from 'vitepress' */
import { defineConfig } from '@lando/vitepress-theme-default-plus/config'
import { createLogger, type Plugin } from 'vite'
import { fileURLToPath, URL } from 'node:url'
import { existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import locales from './locales/index.ts'
import gitMetaPlugin from './git-meta.ts'
import { createDevAndPreviewProxyConfig } from './mediaProxy.ts'
import TelegramRoseBotDocsSidebar from './sidebars/Telegram-Rose-Bot-docs.sidebar.ts'
import VitepressBlogDocsSidebar from './sidebars/Vitepress-Blog-docs-sidebar.ts'
import SpoilerComponentDocsSidebar from './sidebars/spoiler-component-docs-sidebar.ts'
import { BACKGROUND_THEME_BOOTSTRAP, resolveBackgroundThemeSelection } from './theme/background/themes.ts'
import { MANUAL_APPEARANCE_KEY, resolveVillageAppearance } from './theme/background/villageAppearance.ts'
import {
    FUNDING_CHOICES_SCRIPT_ID,
    FUNDING_CHOICES_SCRIPT_SRC,
    FUNDING_CHOICES_SIGNAL_SCRIPT_ID,
    FUNDING_CHOICES_SIGNAL_SCRIPT,
} from './adsense.ts'

const viteLogger = createLogger()
const viteWarn = viteLogger.warn.bind(viteLogger)
const imageManifestPath = fileURLToPath(new URL('./image-optimization-manifest.json', import.meta.url))
const gitCommitHash = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()
const gitCommitDate = new Intl.DateTimeFormat('sv-SE', {
    dateStyle: 'short',
    timeStyle: 'medium',
    hour12: false,
    timeZone: 'Asia/Taipei',
}).format(new Date(execFileSync('git', ['log', '-1', '--format=%cI'], { encoding: 'utf8' }).trim()))
const optimizedImageUrls: Record<string, string> = (() => {
    if (!existsSync(imageManifestPath)) return {}

    try {
        return JSON.parse(readFileSync(imageManifestPath, 'utf8'))
    } catch (error) {
        console.warn('無法讀取部署圖片對照表，將使用原圖：', error)
        return {}
    }
})()

const earlyLoadingMarkup = `<script id="holy-bear-theme-bootstrap">(() => {
    const root = document.documentElement;
    const theme = root.dataset.backgroundTheme;
    root.classList.add('holy-bear-theme-startup');
    root.classList.toggle('halloween-appearance-locked', theme === 'halloween');
    if (theme && theme !== 'none' && (!root.classList.contains('holy-bear-constrained-device') || theme === 'sunsetskycity' || theme === 'mapleforest' || theme === 'henesys')) {
        document.body.classList.add('theme-' + theme);
        if (theme === 'henesys') document.body.classList.add('theme-mapleforest');
        if (theme === 'sunsetskycity') document.body.classList.add('theme-uponthesky');
        if (theme === 'halloween') root.classList.add('dark');
    }
})()</script><div id="holy-bear-boot-frame" class="brand-loading-frame">
    <div class="brand-loading-stage" aria-hidden="true">
        <div class="brand-loading-emblem">
            <span class="brand-loading-orbit"></span>
            <img class="brand-loading-orb" src="/animations/holy-bear-orb-navbar.webp" width="112" height="112" decoding="sync" fetchpriority="high" alt="">
        </div>
        <div class="brand-loading-wordmark">HOLYBEAR<span>.TW</span></div>
    </div>
    <div class="brand-loading-timeout" role="alert">
        <strong>載入時間較長</strong>
        <span>頁面資源可能暫時無法完成載入。</span>
        <button type="button">重新整理</button>
    </div>
</div>`

// 8×8 精靈表共 58 格有效飛船影格（每格 256×243，索引 58..63 為空白格），對應 sunsetSceneData.ts 的 1.97s 週期。
const villageShipFramesKeyframes = [
    ...Array.from({ length: 58 }, (_, i) => {
        const pct = i === 0 ? "0%" : `${((i / 58) * 100).toFixed(4)}%`;
        const x = `${(((i % 8) / 7) * 100).toFixed(4)}%`;
        const y = `${((Math.floor(i / 8) / 7) * 100).toFixed(4)}%`;
        return `${pct} { background-position: ${x} ${y}; }`;
    }),
    "100% { background-position: 14.2857% 100.0000%; }"
].join("\n        ");

// 首屏 boot frame 與 HolyBearLoadingFrame.vue 共用這份樣式；兩邊的 .brand-loading-stage 結構需一致。
const earlyLoadingStyle = `
    html.holy-bear-booting {
        background: #f8fcfd;
    }
    html.dark.holy-bear-booting {
        background: #061018;
    }
    html.holy-bear-booting,
    html.holy-bear-loading-active {
        scroll-behavior: auto !important;
    }
    html.holy-bear-booting,
    html.holy-bear-booting body {
        overflow: hidden !important;
    }
    html.holy-bear-booting #app {
        visibility: hidden;
    }
    html.holy-bear-loading-active,
    body.holy-bear-loading-active {
        scrollbar-width: none !important;
    }
    html.holy-bear-loading-active::-webkit-scrollbar,
    body.holy-bear-loading-active::-webkit-scrollbar {
        display: none !important;
    }
    .brand-loading-frame {
        --loading-ink: #17414f;
        --loading-muted: #5b7884;
        --loading-cyan: #00a9c7;
        --loading-violet: #7c4dff;
        --loading-line: rgba(23, 65, 79, 0.12);
        --loading-halo: rgba(0, 169, 199, 0.16);
        position: fixed;
        z-index: 2147483000;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        color: var(--loading-ink);
        background: radial-gradient(circle at 50% 46%, #ffffff, #f8fcfd 38%, #eff6f9 100%);
        font-family: "Segoe UI", system-ui, sans-serif;
        transition: opacity 0.36s ease;
    }
    html.dark .brand-loading-frame {
        --loading-ink: #e2f3f6;
        --loading-muted: #8ca9b5;
        --loading-cyan: #00ffee;
        --loading-violet: #8f70ff;
        --loading-line: rgba(194, 226, 235, 0.13);
        --loading-halo: rgba(0, 255, 238, 0.13);
        background: radial-gradient(circle at 50% 46%, #0c1c27, #061018 62%);
    }
    #holy-bear-boot-frame {
        display: none;
    }
    html.holy-bear-booting #holy-bear-boot-frame {
        display: flex;
    }
    .brand-loading-frame.is-route-loading {
        animation: brand-loading-reveal 0.2s ease-out;
    }
    .brand-loading-frame.is-leaving {
        opacity: 0;
    }
    html.holy-bear-theme-intro #holy-bear-boot-frame,
    html.holy-bear-theme-intro .brand-loading-frame {
        display: none !important;
    }
    html.holy-bear-theme-intro {
        --sunset-boot-width: max(100vw, 177.777778vh);
        --sunset-boot-left: calc((100vw - var(--sunset-boot-width)) / 2);
        --sunset-intro-poster:
            url('/themes/sunset-sky-city/intro-cloud-band.webp') repeat-x var(--sunset-boot-left) 74vh / auto 46vh,
            url('/themes/sunset-sky-city/intro-clouds.webp') repeat-x var(--sunset-boot-left) 44vh / auto 64vh,
            url('/themes/sunset-sky-city/intro-cloud-band.webp') repeat-x var(--sunset-boot-left) 42vh / auto 22vh,
            linear-gradient(#565284, #7a6a99 16%, #b88594 32%, #e09a8b 46%, #f9bb80 60%, #fdd98e 80%) no-repeat 0 0 / 100vw 100vh;
        background: var(--sunset-intro-poster);
    }
    html.holy-bear-theme-intro .mobile-flash-guard {
        background: var(--sunset-intro-poster) !important;
    }
    @media (max-aspect-ratio: 1/1) {
        html.holy-bear-theme-intro { --sunset-boot-left: calc(50vw - var(--sunset-boot-width) * .36); }
    }
    .brand-loading-stage {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 34px;
        transition: transform 0.36s cubic-bezier(0.4, 0, 0.2, 1);
    }
    .brand-loading-frame.is-leaving .brand-loading-stage {
        transform: scale(1.04);
    }
    .brand-loading-emblem {
        position: relative;
        width: 112px;
        height: 112px;
    }
    .brand-loading-emblem::before {
        position: absolute;
        inset: -56px;
        border-radius: 50%;
        background: radial-gradient(circle, var(--loading-halo), transparent 68%);
        content: '';
        animation: brand-loading-breathe 3.2s ease-in-out infinite;
    }
    .brand-loading-orb {
        position: relative;
        display: block;
        width: 100%;
        max-width: none;
        height: 100%;
        margin: 0;
    }
    .brand-loading-orbit {
        position: absolute;
        inset: -13px;
        box-sizing: border-box;
        border: 1px solid var(--loading-line);
        border-radius: 50%;
        animation: brand-loading-orbit 2.4s linear infinite;
    }
    .brand-loading-orbit::before {
        position: absolute;
        inset: -2px;
        border-radius: 50%;
        background: conic-gradient(transparent 210deg, var(--loading-violet) 290deg, var(--loading-cyan) 360deg);
        content: '';
        -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px), #000 calc(100% - 1px), transparent);
        mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px), #000 calc(100% - 1px), transparent);
    }
    .brand-loading-orbit::after {
        position: absolute;
        top: -3.5px;
        left: calc(50% - 3px);
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--loading-cyan);
        box-shadow: 0 0 10px 2px var(--loading-cyan);
        content: '';
    }
    .brand-loading-wordmark {
        padding-left: 0.3em;
        font-size: 13px;
        font-weight: 600;
        letter-spacing: 0.3em;
        line-height: 1.4;
        white-space: nowrap;
    }
    .brand-loading-wordmark span {
        color: var(--loading-muted);
    }
    html:is([data-background-theme="mapleforest"], [data-background-theme="henesys"]) .brand-loading-frame:not(.is-route-loading) {
        --loading-ink: #082948;
        --loading-muted: #113b60;
        --islands: url('/themes/upon-the-sky/floating-islands-day.webp');
        background:
            url('/themes/upon-the-sky/sun/desert-sun-22.png') left calc(78vw - 27vmin) top calc(22vh - 27vmin) / 54vmin no-repeat,
            radial-gradient(circle 23vmin at 78% 22%, #fff1aecc, transparent),
            linear-gradient(#3366cc, #559edf 48%, #a0e1eb 75%, #d6f1fa);
        &::before, &::after {
            content: '';
            position: absolute;
            z-index: -1;
        }
        &::before {
            inset: 43% 0 0;
            background: url('/themes/upon-the-sky/back/grassySoil-1.png') center top / auto 100% repeat-x;
        }
        &::after {
            inset: 58% 3% auto;
            aspect-ratio: 1929 / 229;
            translate: 0 -50%;
            background: var(--islands) center / contain no-repeat;
            @media (orientation: portrait) {
                aspect-ratio: 1929 / calc(229 * 1.65);
                background-image: var(--islands), var(--islands);
                background-position: left, right;
                background-size: 165% auto;
            }
        }
        & .brand-loading-emblem {
            width: clamp(160px, 32vmin, 310px);
            height: auto;
            aspect-ratio: 256 / 243;
            background: var(--ship-still, url('/themes/upon-the-sky/ship-still-day.webp')) center / contain no-repeat;
            & > *, &::before { display: none; }
            @media (prefers-reduced-motion: no-preference) {
                animation: var(--village-flight);
            }
        }
    }
    html.dark:is([data-background-theme="mapleforest"], [data-background-theme="henesys"]) .brand-loading-frame:not(.is-route-loading) {
        --loading-ink: #f3ecff;
        --loading-muted: #d9c8e6;
        --ship-still: url('/themes/upon-the-sky/ship-still-night.webp');
        --ship-frames: url('/themes/upon-the-sky/ship-frames-night.webp');
        --islands: url('/themes/upon-the-sky/floating-islands-night.webp');
        background:
            url('/themes/upon-the-sky/night/moon.png') left calc(78vw - 13vmin) top calc(22vh - 13vmin) / 26vmin no-repeat,
            linear-gradient(transparent 45%, #49548d 67%, #15294e),
            url('/themes/upon-the-sky/night/stars-0.png') left top repeat,
            linear-gradient(#06091e, #232b5c 42%, #49548d 67%, #15294e);
        &::before {
            background-image: url('/themes/upon-the-sky/back/grassySoil-1-night.png');
            opacity: .36;
        }
    }
    @media (prefers-reduced-motion: no-preference) {
        html.hb-ship-frames-ready:is(.hb-ship-frames-day-ready:not(.dark), .dark.hb-ship-frames-night-ready):is([data-background-theme="mapleforest"], [data-background-theme="henesys"]) .brand-loading-frame:not(.is-route-loading) .brand-loading-emblem {
            background-image: var(--ship-frames, url('/themes/upon-the-sky/ship-frames-day.webp'));
            background-position: 0% 0%;
            background-size: 800% 800%;
            animation: var(--village-flight), village-ship-frames 1.97s step-end infinite;
        }
    }
    :root {
        --village-flight: village-flight 3.4s ease-in-out infinite alternate;
    }
    @keyframes village-flight {
        from { transform: translate(-4%, 3%) rotate(-2deg) }
        to { transform: translate(9%, -5%) rotate(1deg) }
    }
    @keyframes village-ship-frames {
        ${villageShipFramesKeyframes}
    }
    .brand-loading-timeout {
        display: none;
        box-sizing: border-box;
        width: min(360px, calc(100vw - 40px));
        margin-top: 28px;
        align-items: center;
        flex-direction: column;
        gap: 6px;
        color: var(--loading-muted);
        font-size: 13px;
        text-align: center;
    }
    .brand-loading-frame.is-timeout .brand-loading-timeout {
        display: flex;
    }
    .brand-loading-timeout strong {
        color: var(--loading-ink);
        font-size: 15px;
    }
    .brand-loading-timeout button {
        margin-top: 8px;
        padding: 8px 18px;
        border: 1px solid var(--loading-cyan);
        border-radius: 999px;
        color: var(--loading-ink);
        background: transparent;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
    }
    .brand-loading-timeout button:focus-visible {
        outline: 2px solid var(--loading-violet);
        outline-offset: 3px;
    }
    @keyframes brand-loading-orbit {
        to { transform: rotate(360deg); }
    }
    @keyframes brand-loading-breathe {
        0%, 100% { opacity: 0.6; }
        50% { opacity: 1; }
    }
    @keyframes brand-loading-reveal {
        from { opacity: 0; }
    }
    html.holy-bear-constrained-device body {
        font-family: "Segoe UI", system-ui, sans-serif !important;
    }
    @media (prefers-reduced-motion: reduce) {
        .brand-loading-orbit,
        .brand-loading-emblem::before {
            animation: none;
        }
        .brand-loading-frame.is-leaving .brand-loading-stage {
            transform: none;
        }
    }
`

const earlyLoadingScript = `(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const root = document.documentElement;
    const themeBoot = ${JSON.stringify(BACKGROUND_THEME_BOOTSTRAP)};
    const resolveTheme = (${resolveBackgroundThemeSelection.toString()});
    let themeStorage = null;
    try { themeStorage = localStorage; } catch {}
    let initialTheme = resolveTheme(themeBoot, themeStorage, Date.now()).theme;
    const requestedTheme = window.location.hash.match(/^#theme-([a-z0-9]+)$/)?.[1];
    if (themeBoot.ids.includes(requestedTheme)) {
        initialTheme = requestedTheme;
        try { themeStorage?.setItem(themeBoot.storageKey, requestedTheme); } catch {}
    }
    root.dataset.backgroundTheme = initialTheme;
    const village = initialTheme === 'mapleforest' || initialTheme === 'henesys';
    const dayNightTheme = village || initialTheme === 'uponthesky';

    // Resolve the theme (including #theme- links) before the first dark class change.
    const resolveAppearance = (${resolveVillageAppearance.toString()});
    const manualKey = ${JSON.stringify(MANUAL_APPEARANCE_KEY)};
    const appearanceKey = 'vitepress-theme-appearance';
    const restoreKey = 'holybear-halloween-appearance-restore';
    const migrationKey = 'holybear-appearance-default-migration';
    const version = 'village-appearance-v3';
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    let manual = false;
    let saved = null;
    let leavingVillage = false;
    let weather = null;
    if (village) {
        try { weather = sessionStorage.getItem('hb-forest-weather'); } catch {}
    }
    try {
        saved = localStorage.getItem(appearanceKey);
        manual = localStorage.getItem(manualKey) === '1';
        const restore = localStorage.getItem(restoreKey);
        const migration = localStorage.getItem(migrationKey);
        // Only pre-v3 dark values predate automatic village nights.
        if (migration !== version) {
            if (!manual && saved === 'dark' && restore === null) {
                manual = true;
                localStorage.setItem(manualKey, '1');
            }
            if (!dayNightTheme && !manual && migration !== 'light-default-v2' && restore === null) {
                saved = 'light';
                localStorage.setItem(appearanceKey, saved);
            }
            localStorage.setItem(migrationKey, version);
        }
        if (initialTheme === 'halloween') {
            if (restore === null) {
                localStorage.setItem(restoreKey, JSON.stringify({
                    hasValue: saved !== null,
                    value: saved,
                    wasDark: saved === 'dark' || (saved === 'auto' && prefersDark)
                }));
            }
            localStorage.setItem(appearanceKey, 'dark');
        } else if (restore !== null) {
            const preference = JSON.parse(restore);
            saved = preference.hasValue && typeof preference.value === 'string' ? preference.value : null;
            if (saved === null) localStorage.removeItem(appearanceKey);
            else localStorage.setItem(appearanceKey, saved);
            localStorage.removeItem(restoreKey);
        }
        leavingVillage = initialTheme !== 'halloween' && !manual && saved === 'dark';
    } catch {}
    const automatic = resolveAppearance(initialTheme, weather, new Date(), manual, leavingVillage);
    const shouldUseDark = automatic ?? (initialTheme === 'halloween' || saved === 'dark' || (saved === 'auto' && prefersDark));
    if (automatic !== null) {
        try { localStorage.setItem(appearanceKey, automatic ? 'dark' : 'light'); } catch {}
    }
    root.classList.toggle('halloween-appearance-locked', initialTheme === 'halloween');
    root.classList.toggle('dark', shouldUseDark);
    root.classList.toggle('holy-bear-theme-intro', initialTheme === 'sunsetskycity');
    if (village || initialTheme === 'sunsetskycity') {
        const images = village ? [
            shouldUseDark ? 'upon-the-sky/floating-islands-night.webp' : 'upon-the-sky/floating-islands-day.webp',
            shouldUseDark ? 'upon-the-sky/night/moon.png' : 'upon-the-sky/back/grassySoil-1.png',
            shouldUseDark ? 'upon-the-sky/ship-still-night.webp' : 'upon-the-sky/ship-still-day.webp',
        ] : ['sunset-sky-city/intro-clouds.webp', 'sunset-sky-city/intro-cloud-band.webp'];
        for (const file of images) {
            const preload = document.createElement('link');
            preload.rel = 'preload';
            preload.as = 'image';
            preload.href = '/themes/' + file;
            document.head.appendChild(preload);
        }
    }
    if (village && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        try {
            const shipFramesUrl = shouldUseDark ? '/themes/upon-the-sky/ship-frames-night.webp' : '/themes/upon-the-sky/ship-frames-day.webp';
            const preload = document.createElement('link');
            preload.rel = 'preload';
            preload.as = 'image';
            preload.href = shipFramesUrl;
            document.head.appendChild(preload);
            const shipImg = new Image();
            shipImg.onload = async () => {
                try { await shipImg.decode?.(); } catch { return; }
                root.classList.add('hb-ship-frames-ready', shouldUseDark ? 'hb-ship-frames-night-ready' : 'hb-ship-frames-day-ready');
            };
            shipImg.src = shipFramesUrl;
        } catch {}
    }
    const isHomeEntry = /^\\/(?:en\\/)?$/.test(window.location.pathname) && !window.location.hash;

    // Chrome can restore the previous homepage scroll position after the
    // loading shell has already painted. Keep the home entry at the top while
    // the shell is mounting, then return control to normal history behavior.
    if (isHomeEntry) {
        const resetHomeEntryScroll = () => window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        try {
            history.scrollRestoration = 'manual';
        } catch {}
        resetHomeEntryScroll();
        window.addEventListener('pageshow', resetHomeEntryScroll, { once: true });
        window.addEventListener('DOMContentLoaded', resetHomeEntryScroll, { once: true });
        window.addEventListener('load', resetHomeEntryScroll, { once: true });
        window.addEventListener('holybear-loading-complete', () => {
            resetHomeEntryScroll();
            try {
                history.scrollRestoration = 'auto';
            } catch {}
        }, { once: true });
    }

    root.classList.toggle('holy-bear-booting', initialTheme !== 'sunsetskycity');

    const deviceMemory = Number(navigator.deviceMemory || 0);
    const logicalProcessors = Number(navigator.hardwareConcurrency || 0);
    const hasLimitedMemory = deviceMemory > 0 && deviceMemory <= 4;
    const hasLimitedCpu = logicalProcessors > 0 && logicalProcessors <= 4;
    root.classList.toggle('holy-bear-constrained-device', hasLimitedMemory || hasLimitedCpu);

    // A mobile browser may discard a background tab before its CSS or module
    // scripts finish loading. Recover that incomplete document when it returns.
    const retryKey = 'holybear-incomplete-boot-retry';
    const bootStartedAt = Date.now();
    let wasBackgrounded = false;
    let mainStyleFailed = false;
    let recoveryTimer;
    const bootIsPending = () => root.classList.contains('holy-bear-booting')
        && !!document.getElementById('holy-bear-boot-frame');
    const mainStyleIsMissing = () => Array.from(document.querySelectorAll('link[rel~="stylesheet"]'))
        .some((link) => /\\/assets\\/style\\.[^/]+\\.css$/.test(new URL(link.href).pathname) && !link.sheet);
    const needsRecovery = () => (bootIsPending() && Date.now() - bootStartedAt >= 12000)
        || (mainStyleFailed && mainStyleIsMissing());
    const showBootTimeout = () => {
        const frame = document.getElementById('holy-bear-boot-frame');
        if (!frame || document.visibilityState !== 'visible') return;
        frame.classList.add('is-timeout');
        frame.querySelector('button')?.addEventListener('click', () => window.location.reload(), { once: true });
    };
    const retryIncompleteBoot = () => {
        if (!needsRecovery() || document.visibilityState !== 'visible') return;
        if (!navigator.onLine) { showBootTimeout(); return; }
        try {
            const lastRetry = Number(sessionStorage.getItem(retryKey) || 0);
            if (Date.now() - lastRetry < 30000) { showBootTimeout(); return; }
            sessionStorage.setItem(retryKey, String(Date.now()));
        } catch {}
        window.location.reload();
    };
    const scheduleRecovery = () => {
        if (recoveryTimer) window.clearTimeout(recoveryTimer);
        if (needsRecovery() && document.visibilityState === 'visible') {
            recoveryTimer = window.setTimeout(retryIncompleteBoot, 1500);
        }
    };
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') wasBackgrounded = true;
        else if (wasBackgrounded) scheduleRecovery();
    });
    window.addEventListener('pagehide', () => { wasBackgrounded = true; });
    window.addEventListener('pageshow', () => {
        if (wasBackgrounded) scheduleRecovery();
    });
    window.addEventListener('holybear-loading-complete', () => {
        if (recoveryTimer) window.clearTimeout(recoveryTimer);
        if (mainStyleFailed && mainStyleIsMissing()) scheduleRecovery();
        else try { sessionStorage.removeItem(retryKey); } catch {}
    }, { once: true });
    window.addEventListener('error', (event) => {
        if (event.target instanceof HTMLLinkElement
            && /\\/assets\\/style\\.[^/]+\\.css$/.test(new URL(event.target.href).pathname)) {
            mainStyleFailed = true;
            scheduleRecovery();
        }
    }, true);

    const runCpuProbe = (iterations) => {
        let checksum = 0;
        for (let index = 1; index <= iterations; index += 1) {
            checksum = (checksum + Math.sqrt(index) * 1.000001) % 1000003;
        }
        return checksum;
    };
    // Let the browser paint the static Logo and wordmark before benchmarking.
    window.requestAnimationFrame(() => window.setTimeout(() => {
        runCpuProbe(50000);
        const cpuProbeStartedAt = performance.now();
        const cpuProbeChecksum = runCpuProbe(400000);
        const cpuProbeDuration = performance.now() - cpuProbeStartedAt;
        if (Number.isFinite(cpuProbeChecksum) && cpuProbeDuration >= 12) {
            root.classList.add('holy-bear-constrained-device');
        }
    }, 0));
    window.setTimeout(() => {
        if (!bootIsPending()) return;

        if (document.visibilityState !== 'visible' || wasBackgrounded) {
            if (document.visibilityState === 'visible') scheduleRecovery();
            return;
        }

        showBootTimeout();
    }, 12000);
})()`

const devEarlyLoadingPlugin: Plugin = {
    name: 'holybear-dev-early-loading',
    apply: 'serve',
    transformIndexHtml(html) {
        return {
            html: html.replace(/<body([^>]*)>/, `<body$1>${earlyLoadingMarkup}`),
            tags: [
                {
                    tag: 'script',
                    attrs: { id: 'holy-bear-boot-script' },
                    children: earlyLoadingScript,
                    injectTo: 'head-prepend',
                },
                {
                    tag: 'style',
                    attrs: { id: 'holy-bear-boot-style' },
                    children: earlyLoadingStyle,
                    injectTo: 'head-prepend',
                },
            ],
        }
    },
}

const getOptimizedImageUrl = (sourceUrl: string | null) => {
    if (!sourceUrl || !sourceUrl.startsWith('/')) return null
    const suffixIndex = sourceUrl.search(/[?#]/)
    const path = suffixIndex === -1 ? sourceUrl : sourceUrl.slice(0, suffixIndex)
    const suffix = suffixIndex === -1 ? '' : sourceUrl.slice(suffixIndex)

    try {
        const optimizedPath = optimizedImageUrls[decodeURI(path)]
        return optimizedPath ? `${optimizedPath}${suffix}` : null
    } catch {
        return null
    }
}

const escapeHtmlAttribute = (value: string) => value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')

const wrapWithOptimizedSource = (imageHtml: string, sourceUrl: string | null) => {
    const optimizedUrl = getOptimizedImageUrl(sourceUrl)
    if (!optimizedUrl) return imageHtml
    // picture 以 display: contents 攤平時，<source> 會變成父層 grid/flex 的空白項目，擠歪圖片旁的排版；
    // 隱藏它不影響瀏覽器挑選 WebP 來源。
    return `<picture style="display: contents"><source type="image/webp" srcset="${escapeHtmlAttribute(optimizedUrl)}" style="display: none">${imageHtml}</picture>`
}

viteLogger.warn = (message, options) => {
    const normalizedMessage = message.replaceAll('\\', '/')
    const isBrokenTimeagoSourceMap =
        normalizedMessage.includes('Sourcemap for') &&
        normalizedMessage.includes('/node_modules/timeago.js/')

    if (normalizedMessage.includes('Something has shimmed') || isBrokenTimeagoSourceMap) return
    viteWarn(message, options)
}

const config = defineConfig({
    ignoreDeadLinks: true,
    title: '聖小熊的秘密基地',
    description: '聖小熊的秘密基地提供 HolyBearTW 的網頁工具、遊戲資料與戰力分析、AI 輔助內容功能，也分享 HyperOS 模組與技術筆記。',
    base: '/',
    lang: 'zh-TW',
    locales: locales.locales,
    srcExclude: [
        'README.md',
        'README_en.md',
        'test.md',
        '.vitepress/**/*.md',
        'zh_TW/**/*.md'
    ],
    rewrites: {
        'maplestory-service-notice.md': 'maplestory/service-notice.md',
        'maplestory-2026-09-12.md': 'maplestory/2026-09-12.md',
        'maplestory-license-update.md': 'maplestory/license-update.md'
    },
    sitemap: {
        hostname: 'https://holybear.tw'
    },
    robots: {
        allowAll: false,
        sitemap: 'https://holybear.tw/sitemap.xml',
        policies: [
            { userAgent: 'Amazonbot', disallow: '/' },
            { userAgent: 'Applebot-Extended', disallow: '/' },
            { userAgent: 'Bytespider', disallow: '/' },
            { userAgent: 'CCBot', disallow: '/' },
            { userAgent: 'ClaudeBot', disallow: '/' },
            { userAgent: 'Google-Extended', disallow: '/' },
            { userAgent: 'GPTBot', disallow: '/' },
            { userAgent: 'meta-externalagent', disallow: '/' },
            { userAgent: '*', disallow: '/video/maple.mp4' }
        ]
    },
    // 啟用 cleanUrls，移除路由中的 .html 後綴
    cleanUrls: true,
    // 根路徑媒體由 Pages 重導向或 Vite 代理處理，僅將相對路徑編譯成資產匯入。
    vue: {
        template: { transformAssetUrls: { includeAbsolute: false } },
    },
    markdown: {
        config(md) {
            const addDeferredImageAttributes = (html: string) => html.replace(/<img\b[^>]*>/gi, (tag) => {
                let optimizedTag = tag
                if (!/\bloading\s*=/i.test(optimizedTag)) {
                    optimizedTag = optimizedTag.replace(/^<img\b/i, '<img loading="lazy"')
                }
                if (!/\bdecoding\s*=/i.test(optimizedTag)) {
                    optimizedTag = optimizedTag.replace(/^<img\b/i, '<img decoding="async"')
                }
                return optimizedTag
            })

            const renderImage = md.renderer.rules.image
            md.renderer.rules.image = (tokens, index, options, env, self) => {
                tokens[index].attrSet('loading', 'lazy')
                tokens[index].attrSet('decoding', 'async')
                const imageHtml = renderImage
                    ? renderImage(tokens, index, options, env, self)
                    : self.renderToken(tokens, index, options)
                return wrapWithOptimizedSource(imageHtml, tokens[index].attrGet('src'))
            }

            for (const ruleName of ['html_block', 'html_inline'] as const) {
                const renderHtml = md.renderer.rules[ruleName]
                md.renderer.rules[ruleName] = (tokens, index, options, env, self) => {
                    const html = renderHtml
                        ? renderHtml(tokens, index, options, env, self)
                        : tokens[index].content
                    const deferredHtml = addDeferredImageAttributes(html)
                    if (/<picture\b/i.test(deferredHtml)) return deferredHtml
                    return deferredHtml.replace(/<img\b[^>]*>/gi, (imageTag) => {
                        const sourceMatch = imageTag.match(/\ssrc\s*=\s*(["'])(.*?)\1/i)
                        return wrapWithOptimizedSource(imageTag, sourceMatch?.[2] ?? null)
                    })
                }
            }
        }
    },
    appearance: true,
    head: [
        ['meta', { name: 'theme-color', content: '#00FFEE' }],
        ['link', { rel: 'alternate', type: 'application/rss+xml', title: '聖小熊的秘密基地', href: 'https://holybear.tw/rss.xml' }],
        ['script', { id: 'holy-bear-boot-script' }, earlyLoadingScript],
        ['style', { id: 'holy-bear-boot-style' }, earlyLoadingStyle],
        // Favicon 完整配置 - 使用透明 PNG/ICO，降低 Google 抓到不透明備案的機率
        ['link', { rel: 'icon', type: 'image/png', sizes: '512x512', href: '/favicon.png?v=20260816-face-cutout' }],
        ['link', { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/favicon-192.png?v=20260816-face-cutout' }],
        ['link', { rel: 'icon', type: 'image/png', sizes: '96x96', href: '/favicon-96.png?v=20260816-face-cutout' }],
        ['link', { rel: 'icon', type: 'image/png', sizes: '48x48', href: '/favicon-48.png?v=20260816-face-cutout' }],
        ['link', { rel: 'shortcut icon', href: '/favicon.ico?v=20260816-face-cutout' }],
        ['link', { rel: 'apple-touch-icon', sizes: '180x180', href: '/favicon.png?v=20260816-face-cutout' }],

        ['meta', { name: 'msapplication-TileColor', content: '#00FFEE' }],
        ['meta', { name: 'msapplication-TileImage', content: '/favicon.png?v=20260816-face-cutout' }],
        ['meta', { name: 'keywords', content: '聖小熊, HolyBear, HyperOS, 模組, Mod, MIUI, Android, GitHub, 技術部落格, Blog' }],
        
        // 靜態 OG 標籤 - 做為備用，動態邏輯會覆蓋它
        ['meta', { property: 'og:site_name', content: '聖小熊的秘密基地' }],
        
        // Twitter Card
        ['meta', { name: 'twitter:card', content: 'summary' }],
        ['meta', { name: 'twitter:image', content: '/logo.png' }],
        
        // Nexon Analytics
        ['script', { type: 'text/javascript', src: 'https://openapi.nexon.com/js/analytics.js?app_id=245469', async: '' }]
    ],
    vite: {
        define: {
            __GIT_COMMIT_HASH__: JSON.stringify(gitCommitHash),
            __GIT_COMMIT_DATE__: JSON.stringify(gitCommitDate),
        },
        // Vite 8 can transform React JSX/TSX through OXC directly. The embedded
        // MapleStory app intentionally remounts through its Vue wrapper, so a
        // site-wide React Refresh preamble is unnecessary and conflicts with
        // system-level content-script shims such as AdGuard's localhost filter.
        oxc: {
            jsx: {
                runtime: 'automatic',
                importSource: 'react',
                refresh: false,
            },
        },
        server: {
            host: true,
            // VitePress dev does not execute Cloudflare Pages Functions. Proxy
            // /api requests to production and fall back missing local media
            // assets to the Cloudflare R2 CDN.
            proxy: createDevAndPreviewProxyConfig(),
            hmr: {
                // 如果只針對 Vite 中的 React 禁用 HMR (這樣 @vitejs/plugin-react 就不會載入 refresh-runtime)
                // 這不會影響 Vue 的 HMR
                overlay: false
            },
            fs: {
                // 嚴格限制可訪問的目錄
                allow: ['.'],
                // 明確拒絕訪問敏感目錄
                deny: ['.env', '.env.*', '*.{pem,crt,key}', 'node_modules/**']
            },
            // 增加 CORS 限制
            cors: true,
        },
        preview: {
            host: true,
            proxy: createDevAndPreviewProxyConfig(),
            cors: true,
        },
        plugins: [
            devEarlyLoadingPlugin,
            gitMetaPlugin(),
        ],
        // 只過濾已知且無影響的第三方套件警告，其餘 Vite 警告仍正常顯示。
        customLogger: viteLogger,
        resolve: {
            alias: [
                {
                    // VitePress 2.0.0-alpha.20 removed the legacy heart icon path,
                    // which theme-default-plus 1.2.0 still imports at build time.
                    find: /^.*\/VPIconHeart\.vue$/,
                    replacement: fileURLToPath(new URL('./theme/compat/VPIconHeart.vue', import.meta.url))
                },
                {
                    // The same VitePress release also removed the edit icon used by
                    // the theme's document footer.
                    find: /^.*\/VPIconEdit\.vue$/,
                    replacement: fileURLToPath(new URL('./theme/compat/VPIconEdit.vue', import.meta.url))
                },
                {
                    // VitePress/theme-default-plus still resolves this internal module at compile time.
                    // Keeping the path alias does not enable the removed Algolia search provider.
                    find: /^.*\/VPAlgoliaSearchBox\.vue$/,
                    replacement: fileURLToPath(new URL('../node_modules/vitepress/dist/client/theme-default/components/VPAlgoliaSearchBox.vue', import.meta.url))
                },
                {
                    find: /^.*\/VPNavScreenTranslations\.vue$/,
                    replacement: fileURLToPath(new URL('./theme/MobileNavScreenTranslations.vue', import.meta.url))
                },
                {
                    find: '@maplecombat',
                    replacement: fileURLToPath(new URL('./theme/maplestory/maplecombat-full', import.meta.url))
                },
                { find: 'react', replacement: fileURLToPath(new URL('../node_modules/react', import.meta.url)) },
                { find: 'react-dom', replacement: fileURLToPath(new URL('../node_modules/react-dom', import.meta.url)) },
            ],
            dedupe: ['react', 'react-dom'],
        },
        optimizeDeps: {
            include: [
                'react', 
                'react-dom', 
                'react-dom/client',
                'react/jsx-runtime',
                'react/jsx-dev-runtime',
                'lucide-react',
                'lucide-vue-next',
                'markdown-it',
                'medium-zoom',
                'opencc-js',
                'recharts',
                'border-beam',
                'animejs',
                'firebase/app',
                'firebase/firestore',
                'swiper/modules',
                'swiper/vue',
                'three',
                'three/examples/jsm/misc/GPUComputationRenderer.js',
                'timeago.js'
            ],
        },
    },   
    // ✨ START: 整合所有 OG 標籤的最終邏輯 (SEO 修正版) ✨
    transformHead({ pageData, head, description }) {
            const { frontmatter, relativePath } = pageData;

            // 即使是首頁也要處理
            if (relativePath == null) return head;

            // --- 常數與路徑正規化 ---
            const siteUrl = 'https://holybear.tw'; // 修正：移除結尾斜槓，保持一致性
            const normalizedPath = ('/' + String(relativePath).replace(/\\/g, '/'))
                .replace(/\.md$/, '')
                .replace(/\/index$/, '/')
                .replace(/\.html$/, '');
            
            // 確保網址組合時不會出現雙斜槓 //
            const pageUrl = normalizedPath === '/' ? siteUrl + '/' : siteUrl + normalizedPath;

            // --- 1. 取得預設值 ---
            const defaultTitle = head.find(tag => tag[1]?.property === 'og:title')?.[1].content || '';
            // 修正：預設圖片使用網站 Logo (logo.png)
            const defaultImage = head.find(tag => tag[1]?.property === 'og:image')?.[1].content || 'https://holybear.tw/logo.png';

            const pageTitle = frontmatter.title || defaultTitle;
            const pageDescription = frontmatter.description || description;
            const imageWidth = Number(frontmatter.imageWidth);
            const imageHeight = Number(frontmatter.imageHeight);
            const twitterCard = frontmatter.twitterCard || 'summary';
            
            // 圖片路徑處理
            let pageImage = defaultImage;
            if (frontmatter.image) {
                if (frontmatter.image.startsWith('http')) {
                    pageImage = frontmatter.image;
                } else {
                    // 確保圖片路徑正確拼接
                    pageImage = `${siteUrl}${frontmatter.image.startsWith('/') ? '' : '/'}${frontmatter.image}`;
                }
            }

            // --- 2. 決定頁面類型 ---
            // 修正：將英文首頁也視為首頁，以防止 Google 誤判
            const isHomePage = normalizedPath === '/' || normalizedPath === '' || normalizedPath === '/en/';
            const isBlogIndex = normalizedPath === '/blog/' || normalizedPath === '/en/blog/';
            const isArticle = !isBlogIndex && (normalizedPath.startsWith('/blog/') || normalizedPath.startsWith('/en/blog/'));
            const pageType = isArticle ? 'article' : 'website';

            // --- 3. 移除 head 中舊的 OG / canonical / JSON-LD，確保乾淨 ---
            const cleanHead = head.filter(tag =>
                !(tag[0] === 'link' && tag[1]?.rel === 'canonical') &&
                !(tag[1]?.property?.startsWith('og:')) &&
                !(tag[1]?.type === 'application/ld+json') && // 移除所有舊的 JSON-LD
                !(tag[1]?.name === 'x-page-image') &&
                !(tag[1]?.name === 'twitter:image') &&
                !(tag[1]?.name === 'twitter:card') // 確保移除舊的 card 設定
            );

            // --- 4. 加入正確的 canonical 與 OG 標籤 ---
            cleanHead.push(['link', { rel: 'canonical', href: pageUrl }]);
            cleanHead.push(['meta', { property: 'og:title', content: pageTitle }]);
            cleanHead.push(['meta', { property: 'og:description', content: pageDescription }]);
            cleanHead.push(['meta', { property: 'og:image', content: pageImage }]);
            if (Number.isFinite(imageWidth) && imageWidth > 0) {
                cleanHead.push(['meta', { property: 'og:image:width', content: String(imageWidth) }]);
            }
            if (Number.isFinite(imageHeight) && imageHeight > 0) {
                cleanHead.push(['meta', { property: 'og:image:height', content: String(imageHeight) }]);
            }
            cleanHead.push(['meta', { property: 'og:type', content: pageType }]);
            cleanHead.push(['meta', { property: 'og:url', content: pageUrl }]);
            
            // 強制設定為 summary (小圖模式)，若是 summary_large_image 則會變大圖
            cleanHead.push(['meta', { name: 'twitter:card', content: twitterCard }]);

            // 【關鍵修正】強制統一 Site Name，不論語系
            const globalSiteName = '聖小熊的秘密基地';
            const siteLogo = `${siteUrl}/favicon.png`;
            cleanHead.push(['meta', { property: 'og:site_name', content: globalSiteName }]);
            
            cleanHead.push(['meta', { name: 'twitter:image', content: pageImage }]);
            cleanHead.push(['meta', { name: 'x-page-image', content: pageImage }]);

            // --- 5. 根據頁面類型添加正確的 JSON-LD 結構化資料 ---
            if (isArticle) {
                // 檢測當前語言
                const isEnglish = relativePath.startsWith('en/') || (frontmatter.lang && frontmatter.lang.startsWith('en'));

                // 載入作者資料
                let authorInfo = {
                     "@type": "Person",
                     "name": "聖小熊",
                     "url": siteUrl
                };
                
                try {
                    const authorsData = require('./authorsData.js').default;
                    const authorLogin = Object.keys(authorsData).find(login => {
                        const author = authorsData[login];
                        const authorIdentifier = frontmatter.author || '聖小熊';
                        return authorIdentifier === login ||
                            authorIdentifier === author.name ||
                            authorIdentifier === author.name_en ||
                            authorIdentifier === author.displayName;
                    });
                    if (authorLogin && authorsData[authorLogin]) {
                        const author = authorsData[authorLogin];
                         authorInfo = {
                            "@type": "Person",
                            "name": isEnglish && author.name_en ? author.name_en : author.name,
                            "url": author.url
                        };
                    }
                } catch (e) {
                    console.warn('Authors data not found, using default.');
                }

                // 文章頁面 Schema
                const articleSchema: any = {
                    "@context": "https://schema.org",
                    "@type": "Article",
                    "headline": pageTitle,
                    "description": pageDescription,
                    "image": pageImage,
                    "url": pageUrl,
                    "author": authorInfo,
                    "publisher": {
                        "@type": "Organization",
                        "name": globalSiteName, // 強制使用統一名稱
                        "url": siteUrl,
                        "logo": {
                            "@type": "ImageObject",
                            "url": siteLogo,
                            "width": 512,
                            "height": 512
                        }
                    }
                };

                if (frontmatter.date) {
                    articleSchema.datePublished = frontmatter.date;
                }

                cleanHead.push(['script', { type: 'application/ld+json' }, JSON.stringify(articleSchema)]);
            
            } else if (isBlogIndex) {
                const blogSchema = {
                    "@context": "https://schema.org",
                    "@type": "Blog",
                    "name": pageTitle,
                    "url": pageUrl,
                    "description": pageDescription,
                    "isPartOf": {
                        "@type": "WebSite",
                        "name": globalSiteName,
                        "url": siteUrl
                    }
                };

                cleanHead.push(['script', { type: 'application/ld+json' }, JSON.stringify(blogSchema)]);
            } else if (isHomePage) {
                // 【關鍵修正】首頁 Schema 極簡化，移除語系判斷與多餘作者資訊
                // 給 Google 最強烈的單一信號
                const websiteSchema = {
                    "@context": "https://schema.org",
                    "@type": "WebSite",
                    "name": globalSiteName, // 聖小熊的秘密基地
                    "url": siteUrl,
                    "logo": {
                        "@type": "ImageObject",
                        "url": siteLogo,
                        "width": 512,
                        "height": 512
                    },
                    "description": pageDescription,
                    "publisher": {
                         "@type": "Organization",
                         "name": "HolyBearTW",
                         "email": "holybear@holybear.tw",
                         "url": siteUrl,
                         "logo": siteLogo
                    }
                };

                cleanHead.push(['script', { type: 'application/ld+json' }, JSON.stringify(websiteSchema)]);
            } else {
                // 一般頁面 Schema
                const webpageSchema = {
                    "@context": "https://schema.org",
                    "@type": "WebPage",
                    "name": pageTitle,
                    "url": pageUrl,
                    "description": pageDescription,
                    "isPartOf": {
                        "@type": "WebSite",
                        "name": globalSiteName, // 強制統一
                        "url": siteUrl
                    }
                };

                cleanHead.push(['script', { type: 'application/ld+json' }, JSON.stringify(webpageSchema)]);
            }

            // Keep the ad-blocking recovery message scoped to the MapleStory tool.
            // AdSense itself starts from the first mounted manual slot after the
            // loading frame closes, through the shared loader in adsense.ts.
            if (normalizedPath === '/maplestory') {
                cleanHead.push(['script', {
                    id: FUNDING_CHOICES_SCRIPT_ID,
                    async: '',
                    src: FUNDING_CHOICES_SCRIPT_SRC,
                }]);
                cleanHead.push(['script', {
                    id: FUNDING_CHOICES_SIGNAL_SCRIPT_ID,
                }, FUNDING_CHOICES_SIGNAL_SCRIPT]);
            }

            return cleanHead;
    },
    // ✨ END: SEO 修正完成 ✨

        themeConfig: {
        logo: '/favicon-96.png?v=20260816-face-cutout',
        contributors: false,
        outline: {
            level: [2, 3], // 默認顯示 H2 和 H3 標題
        },
        sidebar: {
            '/docs/Telegram-Rose-Bot.md': TelegramRoseBotDocsSidebar,
            '/docs/Vitepress-Blog.md': VitepressBlogDocsSidebar,
            '/docs/spoiler-component.md': SpoilerComponentDocsSidebar
        },
        socialLinks: [
            { icon: 'github', link: 'https://github.com/HolyBearTW' },
            { icon: 'telegram', link: 'https://t.me/HolyBearTW' }
        ],
    },

    transformPageData(pageData) {
        // 1. 處理 docs/ 底下的文章排版
        if (pageData.relativePath?.startsWith('docs/')) {
            pageData.frontmatter = pageData.frontmatter || {};
            pageData.frontmatter.pageClass = 'custom-footer-layout';
        }

        // 2. Blog 首頁是 Fuwari PoC 的全寬 page layout；文章頁維持原本文件側欄。
        if (pageData.relativePath === 'blog/index.md' || pageData.relativePath === 'en/blog/index.md') {
            pageData.frontmatter = pageData.frontmatter || {};
            pageData.frontmatter.aside = false;
            pageData.frontmatter.sidebar = false;
        } else if (pageData.relativePath?.startsWith('blog/') || pageData.relativePath?.startsWith('en/blog/')) {
            pageData.frontmatter = pageData.frontmatter || {};
            pageData.frontmatter.layout = 'fuwari-post';
            pageData.frontmatter.aside = true;
            pageData.frontmatter.sidebar = false;
        }

        return pageData;
    },

    transformHtml: (code, id, { pageData }) => {
        // 1. 處理 canonicalUrl
        if (id.endsWith('.html')) {
            const canonicalUrl = pageData?.frontmatter?.canonicalUrl || '';
            if (canonicalUrl) {
                pageData.frontmatter.canonicalUrl = canonicalUrl.replace(/\.html$/, '');
            }
        }
        
        // 2. 清理 HTML body class
        // 避免構建環境或快取導致 theme-christmas 等主題 class 被寫入靜態檔案
        if (id.endsWith('.html')) {
            // Keep the published contact address readable without Cloudflare's email decoder.
            code = code.replace(
                /<a href="mailto:holybear@holybear\.tw"[^>]*>holybear@holybear\.tw<\/a>/g,
                '<!--email_off-->$&<!--/email_off-->'
            );
            const codeWithLoadingFrame = code.includes('id="holy-bear-boot-frame"')
                ? code
                : code.replace(/<body([^>]*)>/, `<body$1>${earlyLoadingMarkup}`);

            return codeWithLoadingFrame.replace(/(<body[^>]*class=")([^"]*)(")/, (match, prefix, classList, suffix) => {
                // 過濾掉所有 theme- 開頭的 class
                const newClassList = classList.split(' ')
                    .filter(c => !c.startsWith('theme-'))
                    .join(' ');
                return `${prefix}${newClassList}${suffix}`;
            });
        }
    },
})

export default config
