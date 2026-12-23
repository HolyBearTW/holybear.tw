import { defineAsyncComponent } from 'vue'

// Keep the backdrop visible while the selected shader loads or if WebGL is unavailable.
export const bitThemes = {
  aurora: {
    scene: defineAsyncComponent(() => import('./bits/Aurora.vue')),
    sky: 'linear-gradient(155deg, #19255a, #24cbb4 29%, #7961d5 44%, #111632 72%)'
  },
  galaxy: {
    scene: defineAsyncComponent(() => import('./bits/Galaxy.vue')),
    sky: 'radial-gradient(ellipse at 68% 38%, #b18dec, #464797 20%, #0c1130 70%)'
  },
  silk: {
    scene: defineAsyncComponent(() => import('./bits/Silk.vue')),
    sky: 'linear-gradient(125deg, #4f3c73, #c9a2d7 28%, #4a426b 48%, #aa93c9 82%, #56406b)'
  },
  darkveil: {
    scene: defineAsyncComponent(() => import('./bits/DarkVeil.vue')),
    sky: 'linear-gradient(45deg, #070a21, #382488 48%, #7661eb 55%, #100732 80%)'
  },
  lightrays: {
    scene: defineAsyncComponent(() => import('./bits/LightRays.vue')),
    sky: 'conic-gradient(from 135deg at 48% -12%, #13213f, #86b2c6, #294369, #bceff5, #13213f 90deg)'
  },
  pixelsnow: {
    scene: defineAsyncComponent(() => import('./bits/PixelSnow.vue')),
    sky: 'linear-gradient(160deg, #15285b, #4785bd 66%, #c6e9fa)'
  },
  hyperspeed: {
    scene: defineAsyncComponent(() => import('./bits/Hyperspeed.vue')),
    sky: 'linear-gradient(140deg, #120c2b, #cb467a, #273778)'
  },
  particles: {
    scene: defineAsyncComponent(() => import('./bits/Particles.vue')),
    sky: 'linear-gradient(140deg, #193966, #698eba)'
  },
  liquidether: {
    scene: defineAsyncComponent(() => import('./bits/LiquidEther.vue')),
    sky: 'linear-gradient(140deg, #4143a1, #b36ad4, #17446c)'
  },
  dotgrid: {
    scene: defineAsyncComponent(() => import('./bits/DotGrid.vue')),
    sky: 'linear-gradient(140deg, #145767, #61949c)'
  },
  iridescence: {
    scene: defineAsyncComponent(() => import('./bits/Iridescence.vue')),
    sky: 'linear-gradient(140deg, #56d8af, #9c83d4, #eba8b8)'
  },
  threads: {
    scene: defineAsyncComponent(() => import('./bits/Threads.vue')),
    sky: 'linear-gradient(140deg, #132e4b, #458488, #192445)'
  }
}
export type BitId = keyof typeof bitThemes
