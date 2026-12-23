import { defineAsyncComponent } from 'vue'

// Keep the backdrop visible while the selected shader loads or if WebGL is unavailable.
export const bitThemes = {
  letterglitch: {
    scene: defineAsyncComponent(() => import('./bits/LetterGlitch.vue')),
    sky: 'linear-gradient(145deg, #116151, #152442, #285483)'
  },
  orb: {
    scene: defineAsyncComponent(() => import('./bits/Orb.vue')),
    sky: 'linear-gradient(145deg, #4b4895, #152442, #7e3980)'
  },
  griddistortion: {
    scene: defineAsyncComponent(() => import('./bits/GridDistortion.vue')),
    sky: 'linear-gradient(145deg, #224f85, #152442, #573b91)'
  },
  dotfield: {
    scene: defineAsyncComponent(() => import('./bits/DotField.vue')),
    sky: 'linear-gradient(145deg, #6d3787, #152442, #3b4a93)'
  },
  liquidchrome: {
    scene: defineAsyncComponent(() => import('./bits/LiquidChrome.vue')),
    sky: 'linear-gradient(145deg, #245675, #152442, #494b85)'
  },
  grainient: {
    scene: defineAsyncComponent(() => import('./bits/Grainient.vue')),
    sky: 'linear-gradient(145deg, #85445d, #152442, #553b88)'
  },
  floatinglines: {
    scene: defineAsyncComponent(() => import('./bits/FloatingLines.vue')),
    sky: 'linear-gradient(145deg, #265399, #152442, #6a4092)'
  },
  topography: {
    scene: defineAsyncComponent(() => import('./bits/Topography.vue')),
    sky: 'linear-gradient(145deg, #146960, #152442, #23558a)'
  },
  lightpillar: {
    scene: defineAsyncComponent(() => import('./bits/LightPillar.vue')),
    sky: 'linear-gradient(145deg, #59398b, #152442, #8b4260)'
  },
  magicrings: {
    scene: defineAsyncComponent(() => import('./bits/MagicRings.vue')),
    sky: 'linear-gradient(145deg, #6f3a94, #152442, #32528a)'
  },
  beams: {
    scene: defineAsyncComponent(() => import('./bits/Beams.vue')),
    sky: 'linear-gradient(145deg, #284e85, #152442, #6b417a)'
  },
  softaurora: {
    scene: defineAsyncComponent(() => import('./bits/SoftAurora.vue')),
    sky: 'linear-gradient(145deg, #006368, #152442, #5c4587)'
  },
  colorbends: {
    scene: defineAsyncComponent(() => import('./bits/ColorBends.vue')),
    sky: 'linear-gradient(145deg, #6a4387, #152442, #96405f)'
  },
  ripplegrid: {
    scene: defineAsyncComponent(() => import('./bits/RippleGrid.vue')),
    sky: 'linear-gradient(145deg, #135f81, #152442, #38518a)'
  },
  prism: {
    scene: defineAsyncComponent(() => import('./bits/Prism.vue')),
    sky: 'linear-gradient(145deg, #4a459e, #152442, #86396a)'
  },
  gradientblinds: {
    scene: defineAsyncComponent(() => import('./bits/GradientBlinds.vue')),
    sky: 'linear-gradient(145deg, #903a58, #152442, #604585)'
  },
  waves: {
    scene: defineAsyncComponent(() => import('./bits/Waves.vue')),
    sky: 'linear-gradient(145deg, #155e78, #152442, #2b548e)'
  },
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
