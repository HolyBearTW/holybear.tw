/* import { defineConfig } from 'vitepress' */
import { defineConfig } from '@lando/vitepress-theme-default-plus/config'
import { createLogger, type Plugin } from 'vite'
import { fileURLToPath, URL } from 'node:url'
import { existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import locales from './locales/index.ts'
import gitMetaPlugin from './git-meta.ts'
import TelegramRoseBotDocsSidebar from './sidebars/Telegram-Rose-Bot-docs.sidebar.ts'
import VitepressBlogDocsSidebar from './sidebars/Vitepress-Blog-docs-sidebar.ts'
import SpoilerComponentDocsSidebar from './sidebars/spoiler-component-docs-sidebar.ts'
import { BACKGROUND_THEME_BOOTSTRAP, resolveBackgroundThemeSelection } from './theme/background/themes'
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
    if (theme && theme !== 'none' && (!root.classList.contains('holy-bear-constrained-device') || theme === 'sunsetskycity')) {
        document.body.classList.add('theme-' + theme);
        if (theme === 'sunsetskycity') document.body.classList.add('theme-uponthesky');
        if (theme === 'christmas' || theme === 'halloween') root.classList.add('dark');
    }
})()</script><div id="holy-bear-boot-frame" class="brand-loading-frame" aria-hidden="true">
    <div class="brand-loading-ball">
        <img class="brand-loading-orb" src="/animations/holy-bear-orb-navbar.webp" decoding="sync" fetchpriority="high" alt="">
    </div>
    <div class="brand-loading-marquee">
        <div class="brand-loading-marquee-track">
            <span>Loading...&nbsp;</span><span>Loading...&nbsp;</span><span>Loading...&nbsp;</span><span>Loading...&nbsp;</span><span>Loading...&nbsp;</span>
        </div>
    </div>
    <div class="brand-loading-timeout" role="alert">
        <strong>載入時間較長</strong>
        <span>頁面資源可能暫時無法完成載入。</span>
        <button type="button">重新整理</button>
    </div>
    <div class="brand-loading-curtain"></div>
</div>`

const earlyLoadingStyle = `
    @font-face {
        font-family: 'LINESeed';
        src: url('/fonts/LINESeedTW_OTF_Bd.woff2') format('woff2');
        font-weight: 700;
        font-style: normal;
        font-display: swap;
    }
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
    #holy-bear-boot-frame {
        display: none;
        position: fixed;
        z-index: 2147483000;
        inset: 0;
        overflow: hidden;
        background:
            radial-gradient(circle at 50% 50%, rgba(0, 184, 212, 0.16), transparent 31%),
            radial-gradient(circle at 18% 16%, rgba(143, 112, 255, 0.12), transparent 34%),
            radial-gradient(circle at 88% 82%, rgba(0, 255, 238, 0.1), transparent 30%),
            linear-gradient(135deg, #f8fcfd 0%, #eef9fb 52%, #f7f3ff 100%);
        color: rgba(16, 91, 108, 0.42);
        font-family: 'LINESeed', sans-serif;
    }
    html.holy-bear-booting #holy-bear-boot-frame {
        display: block;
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
    html.dark #holy-bear-boot-frame {
        background:
            radial-gradient(circle at 50% 50%, rgba(0, 255, 238, 0.1), transparent 30%),
            radial-gradient(circle at 18% 16%, rgba(143, 112, 255, 0.12), transparent 34%),
            #061018;
        color: #c2ccd2;
    }
    #holy-bear-boot-frame .brand-loading-ball {
        position: absolute;
        z-index: 5;
        top: 50%;
        left: 50%;
        width: clamp(180px, 28vw, 320px);
        height: clamp(180px, 28vw, 320px);
        opacity: 1;
        transform: translate(-50%, -50%) scale(0.45);
        isolation: isolate;
    }
    #holy-bear-boot-frame .brand-loading-orb {
        position: relative;
        z-index: 1;
        display: block;
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: cover;
        animation: holy-bear-boot-orb-float 4s ease-in-out infinite;
        transform: scale(1.12);
    }
    html:not(.dark) #holy-bear-boot-frame .brand-loading-orb {
        filter:
            drop-shadow(0 18px 30px rgba(7, 108, 133, 0.2))
            drop-shadow(0 0 26px rgba(143, 112, 255, 0.2));
    }
    html:not(.dark) #holy-bear-boot-frame .brand-loading-ball::after {
        position: absolute;
        z-index: 0;
        inset: 5%;
        border: 1px solid rgba(7, 108, 133, 0.2);
        border-radius: 50%;
        background: radial-gradient(circle at 34% 28%, rgba(247, 253, 255, 0.94), rgba(201, 241, 247, 0.84) 48%, rgba(224, 215, 255, 0.76));
        box-shadow: 0 18px 46px rgba(7, 108, 133, 0.18), 0 0 36px rgba(143, 112, 255, 0.18);
        content: '';
        pointer-events: none;
    }
    #holy-bear-boot-frame .brand-loading-ball::before {
        position: absolute;
        z-index: 2;
        inset: -6%;
        border-radius: 50%;
        background: conic-gradient(from 0deg, transparent 0deg 35deg, #00ffee 62deg 92deg, transparent 120deg 205deg, #8f70ff 235deg 280deg, transparent 310deg 360deg);
        content: '';
        pointer-events: none;
        -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px));
        mask: radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px));
        animation: holy-bear-boot-orbit-spin 2.8s linear infinite;
        filter: drop-shadow(0 0 7px rgba(0, 255, 238, 0.75));
    }
    html:not(.dark) #holy-bear-boot-frame .brand-loading-ball::before {
        background: conic-gradient(from 0deg, transparent 0deg 35deg, #00b8d4 62deg 92deg, transparent 120deg 205deg, #7c4dff 235deg 280deg, transparent 310deg 360deg);
        filter: drop-shadow(0 0 8px rgba(0, 184, 212, 0.82)) drop-shadow(0 0 10px rgba(124, 77, 255, 0.66));
    }
    #holy-bear-boot-frame .brand-loading-marquee {
        position: absolute;
        right: 0;
        bottom: clamp(16px, 8.14vw, 48px);
        left: 0;
        overflow: hidden;
        padding-bottom: 0.12em;
        color: inherit;
        font-size: 22.39vw;
        letter-spacing: -5.28px;
        font-weight: 700;
        line-height: 1;
        white-space: nowrap;
    }
    #holy-bear-boot-frame .brand-loading-marquee-track {
        display: flex;
        width: max-content;
        animation: holy-bear-boot-marquee 8s linear infinite;
    }
    #holy-bear-boot-frame .brand-loading-timeout {
        position: absolute;
        z-index: 6;
        top: calc(50% + clamp(72px, 13vw, 132px));
        left: 50%;
        display: none;
        width: min(360px, calc(100vw - 40px));
        align-items: center;
        flex-direction: column;
        gap: 6px;
        color: #557481;
        font-size: 13px;
        text-align: center;
        transform: translateX(-50%);
    }
    #holy-bear-boot-frame.is-timeout .brand-loading-timeout {
        display: flex;
    }
    #holy-bear-boot-frame .brand-loading-timeout strong {
        color: #163b49;
        font-size: 16px;
    }
    #holy-bear-boot-frame .brand-loading-timeout button {
        margin-top: 6px;
        padding: 7px 16px;
        border: 1px solid rgba(0, 184, 212, 0.42);
        border-radius: 999px;
        color: #075f70;
        background: rgba(255, 255, 255, 0.62);
        font: inherit;
        font-weight: 700;
        cursor: pointer;
    }
    html.dark #holy-bear-boot-frame .brand-loading-timeout {
        color: #8ca9b5;
    }
    html.dark #holy-bear-boot-frame .brand-loading-timeout strong {
        color: #e2f7f8;
    }
    html.dark #holy-bear-boot-frame .brand-loading-timeout button {
        border-color: rgba(0, 255, 238, 0.34);
        color: #c9ffff;
        background: rgba(13, 34, 44, 0.82);
    }
    #holy-bear-boot-frame .brand-loading-curtain {
        position: absolute;
        inset: 0;
        background: linear-gradient(135deg, #00ffee 0%, #8f70ff 100%);
        transform: translateY(100%);
    }
    @keyframes holy-bear-boot-marquee {
        from { transform: translateX(0); }
        to { transform: translateX(-20%); }
    }
    @keyframes holy-bear-boot-orb-float {
        0%, 100% { transform: translateY(0) scale(1.12); }
        50% { transform: translateY(-7px) scale(1.14); }
    }
    @keyframes holy-bear-boot-orbit-spin {
        to { transform: rotate(360deg); }
    }
    @media (min-width: 640px) {
        #holy-bear-boot-frame .brand-loading-marquee { font-size: 16.15vw; letter-spacing: -7.44px; }
    }
    @media (min-width: 1024px) {
        #holy-bear-boot-frame .brand-loading-marquee { font-size: 11.24vw; letter-spacing: -0.67vw; line-height: 1.2; }
    }
    @media (max-width: 392px) {
        #holy-bear-boot-frame .brand-loading-ball { width: 190px; height: 190px; }
        #holy-bear-boot-frame .brand-loading-marquee { bottom: 24px; font-size: 23vw; letter-spacing: -3px; }
    }
    html.holy-bear-constrained-device body,
    html.holy-bear-constrained-device #holy-bear-boot-frame {
        font-family: "Segoe UI", system-ui, sans-serif !important;
    }
    html.holy-bear-constrained-device #holy-bear-boot-frame {
        background: linear-gradient(135deg, #f8fcfd, #eef9fb 58%, #f7f3ff);
    }
    html.dark.holy-bear-constrained-device #holy-bear-boot-frame {
        background: #061018;
    }
    html.holy-bear-constrained-device #holy-bear-boot-frame .brand-loading-orb {
        filter: none !important;
    }
    html.holy-bear-constrained-device #holy-bear-boot-frame .brand-loading-ball::after {
        box-shadow: none;
    }
    html.holy-bear-constrained-device #holy-bear-boot-frame .brand-loading-ball::before {
        inset: -4%;
        border: 4px solid rgba(0, 184, 212, 0.34);
        border-top-color: #00b8d4;
        border-right-color: #7c4dff;
        background: none !important;
        -webkit-mask: none;
        mask: none;
        filter: none !important;
    }
    html.dark.holy-bear-constrained-device #holy-bear-boot-frame .brand-loading-ball::before {
        border-color: rgba(0, 255, 238, 0.26);
        border-top-color: #00ffee;
        border-right-color: #8f70ff;
    }
    @media (prefers-reduced-motion: reduce) {
        #holy-bear-boot-frame .brand-loading-marquee-track,
        #holy-bear-boot-frame .brand-loading-orb,
        #holy-bear-boot-frame .brand-loading-ball::before {
            animation-duration: 0.01ms !important;
        }
    }
`

const earlyLoadingScript = `(() => {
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
    root.classList.toggle('holy-bear-theme-intro', initialTheme === 'sunsetskycity');
    if (initialTheme === 'sunsetskycity') {
        for (const file of ['intro-clouds.webp', 'intro-cloud-band.webp']) {
            const preload = document.createElement('link');
            preload.rel = 'preload';
            preload.as = 'image';
            preload.href = '/themes/sunset-sky-city/' + file;
            document.head.appendChild(preload);
        }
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

    // Migrate the previous site-wide dark default once. Later manual dark or
    // light selections are kept exactly like normal VitePress behavior.
    const appearanceMigrationKey = 'holybear-appearance-default-migration';
    const appearanceMigrationVersion = 'light-default-v2';
    try {
        if (localStorage.getItem(appearanceMigrationKey) !== appearanceMigrationVersion) {
            if (localStorage.getItem('vitepress-theme-appearance') !== 'light') {
                localStorage.setItem('vitepress-theme-appearance', 'light');
            }
            localStorage.setItem(appearanceMigrationKey, appearanceMigrationVersion);
        }
    } catch {}

    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const appearanceStorageKey = 'vitepress-theme-appearance';
    const halloweenAppearanceRestoreKey = 'holybear-halloween-appearance-restore';
    let savedAppearance = null;
    try {
        savedAppearance = localStorage.getItem(appearanceStorageKey);
        if (initialTheme === 'halloween') {
            if (localStorage.getItem(halloweenAppearanceRestoreKey) === null) {
                const wasDark = savedAppearance === 'dark' || (savedAppearance === 'auto' && prefersDark);
                localStorage.setItem(halloweenAppearanceRestoreKey, JSON.stringify({
                    hasValue: savedAppearance !== null,
                    value: savedAppearance,
                    wasDark
                }));
            }
            localStorage.setItem(appearanceStorageKey, 'dark');
            savedAppearance = 'dark';
        } else {
            const previousAppearance = localStorage.getItem(halloweenAppearanceRestoreKey);
            if (previousAppearance !== null) {
                const preference = JSON.parse(previousAppearance);
                if (preference.hasValue && typeof preference.value === 'string') {
                    localStorage.setItem(appearanceStorageKey, preference.value);
                } else {
                    localStorage.removeItem(appearanceStorageKey);
                }
                localStorage.removeItem(halloweenAppearanceRestoreKey);
                savedAppearance = localStorage.getItem(appearanceStorageKey);
            }
        }
    } catch {}
    const shouldUseDark = savedAppearance === 'dark'
        ? true
        : savedAppearance === 'auto'
            ? prefersDark
            : false;
    root.classList.toggle('dark', shouldUseDark);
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
    // Let the browser paint the static Logo and Loading text before benchmarking.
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
                    tag: 'style',
                    attrs: { id: 'holy-bear-boot-style' },
                    children: earlyLoadingStyle,
                    injectTo: 'head-prepend',
                },
                {
                    tag: 'script',
                    attrs: { id: 'holy-bear-boot-script' },
                    children: earlyLoadingScript,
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
        ['script', {}, `(() => {
            const root = document.documentElement;
            const appearanceMigrationKey = 'holybear-appearance-default-migration';
            const appearanceMigrationVersion = 'light-default-v2';
            try {
                if (localStorage.getItem(appearanceMigrationKey) !== appearanceMigrationVersion) {
                    if (localStorage.getItem('vitepress-theme-appearance') !== 'light') {
                        localStorage.setItem('vitepress-theme-appearance', 'light');
                    }
                    localStorage.setItem(appearanceMigrationKey, appearanceMigrationVersion);
                }
            } catch {}
            const appearanceStorageKey = 'vitepress-theme-appearance';
            const halloweenAppearanceRestoreKey = 'holybear-halloween-appearance-restore';
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            const initialTheme = root.dataset.backgroundTheme;
            let savedAppearance = localStorage.getItem(appearanceStorageKey);
            if (initialTheme === 'halloween') {
                if (localStorage.getItem(halloweenAppearanceRestoreKey) === null) {
                    const wasDark = savedAppearance === 'dark' || (savedAppearance === 'auto' && prefersDark);
                    localStorage.setItem(halloweenAppearanceRestoreKey, JSON.stringify({
                        hasValue: savedAppearance !== null,
                        value: savedAppearance,
                        wasDark
                    }));
                }
                localStorage.setItem(appearanceStorageKey, 'dark');
                savedAppearance = 'dark';
            } else {
                const previousAppearance = localStorage.getItem(halloweenAppearanceRestoreKey);
                if (previousAppearance !== null) {
                    const preference = JSON.parse(previousAppearance);
                    if (preference.hasValue && typeof preference.value === 'string') {
                        localStorage.setItem(appearanceStorageKey, preference.value);
                    } else {
                        localStorage.removeItem(appearanceStorageKey);
                    }
                    localStorage.removeItem(halloweenAppearanceRestoreKey);
                    savedAppearance = localStorage.getItem(appearanceStorageKey);
                }
            }
            const shouldUseDark = initialTheme === 'halloween' || savedAppearance === 'dark'
                ? true
                : savedAppearance === 'auto'
                    ? prefersDark
                    : false;
            root.classList.toggle('halloween-appearance-locked', initialTheme === 'halloween');
            root.classList.toggle('dark', shouldUseDark);
        })()`],
        ['style', { id: 'holy-bear-boot-style' }, earlyLoadingStyle],
        ['script', { id: 'holy-bear-boot-script' }, earlyLoadingScript],
        // Favicon 完整配置 - 使用透明 PNG/ICO，降低 Google 抓到不透明備案的機率
        ['link', { rel: 'icon', type: 'image/png', sizes: '512x512', href: '/favicon.png?v=20260816-face-cutout' }],
        ['link', { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/favicon-192.png?v=20260816-face-cutout' }],
        ['link', { rel: 'icon', type: 'image/png', sizes: '96x96', href: '/favicon-96.png?v=20260816-face-cutout' }],
        ['link', { rel: 'icon', type: 'image/png', sizes: '48x48', href: '/favicon-48.png?v=20260816-face-cutout' }],
        ['link', { rel: 'shortcut icon', href: '/favicon.ico?v=20260816-face-cutout' }],
        ['link', { rel: 'apple-touch-icon', sizes: '180x180', href: '/favicon.png?v=20260816-face-cutout' }],

        ['meta', { name: 'msapplication-TileColor', content: '#00FFEE' }],
        ['meta', { name: 'msapplication-TileImage', content: '/favicon.png?v=20260816-face-cutout' }],
        ['meta', { name: 'description', content: '聖小熊的個人網站，展示 HyperOS 模組作品與楓之谷戰力分析工具，分享技術筆記、開發心得與開源創作。' }],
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
            // only local /api requests to production so maintenance auth and
            // MapleStory queries use the same encrypted server-side secrets.
            proxy: {
                '/api': {
                    target: 'https://holybear.tw',
                    changeOrigin: true,
                    secure: true,
                    headers: {
                        origin: 'https://holybear.tw',
                    },
                },
            },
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
    transformHead({ pageData, head }) {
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
            const defaultDesc = head.find(tag => tag[1]?.name === 'description')?.[1].content || '';
            // 修正：預設圖片使用網站 Logo (logo.png)
            const defaultImage = head.find(tag => tag[1]?.property === 'og:image')?.[1].content || 'https://holybear.tw/logo.png';

            const pageTitle = frontmatter.title || defaultTitle;
            const pageDescription = frontmatter.description || defaultDesc;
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
                    "description": "聖小熊的個人網站，展示 HyperOS 模組作品與楓之谷戰力分析工具，分享技術筆記、開發心得與開源創作。",
                    "publisher": {
                         "@type": "Person",
                         "name": "聖小熊",
                         "url": siteUrl,
                         "image": siteLogo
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

            cleanHead.push(['link', {
                rel: 'preload',
                href: '/holybear.png',
                as: 'image',
                type: 'image/png'
            }]);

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
        logo: '/favicon.png?v=20260816-face-cutout',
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
