export const FOREST_FPS = 60
export const FOREST_RESULT_FPS = 30
const REDUCE_BELOW_FPS = 54

// Zero resets both the governor and notice gate. Only measure draws that
// targeted full speed, including when a device misses the lower cap too.
export function forestSampleMs(elapsed: number, targetFps: number) {
  return targetFps === FOREST_FPS ? elapsed : 0
}

// Measure actual draw intervals, not every browser refresh. Keep the hot path
// allocation-free and ignore loading, tab resumes and isolated slow seconds.
export function createForestGovernor() {
  let elapsed = 0
  let frames = 0
  let slowSeconds = 0
  let settling = 1000
  let mode: boolean | undefined

  return function sample(dt: number, exploring: boolean, paused: boolean) {
    if (mode !== exploring || paused || !Number.isFinite(dt) || dt <= 0 || dt > 250) {
      mode = exploring
      elapsed = frames = slowSeconds = 0
      settling = 1000
      return 0
    }
    if (settling > 0) {
      settling -= dt
      return 0
    }
    elapsed += dt
    frames++
    if (elapsed < 999.9) return 0
    const fps = frames * 1000 / elapsed
    elapsed = frames = 0
    // Allow for sub-millisecond quantization of requestAnimationFrame stamps.
    slowSeconds = fps < REDUCE_BELOW_FPS - .01 ? slowSeconds + 1 : 0
    if (slowSeconds < 2) return 0
    slowSeconds = 0
    settling = 750
    return fps
  }
}

// One notification per slowdown. Re-arm only after sustained recovery and
// at least 90 seconds of active scene time since the previous notification.
export function createQualityNoticeGate() {
  let sinceNotice = Infinity
  let recovered = 0
  let frames = 0
  let elapsed = 0
  let armed = true
  return (dt: number, adjustment: boolean, paused: boolean) => {
    if (paused || !Number.isFinite(dt) || dt <= 0 || dt > 250) {
      recovered = frames = elapsed = 0
      armed = sinceNotice === Infinity
      return false
    }
    sinceNotice += dt
    if (adjustment) {
      recovered = frames = elapsed = 0
      const allowed = armed && sinceNotice >= 90_000
      armed = false
      if (!allowed) return false
      sinceNotice = 0
      return true
    }
    if (!armed) {
      frames++
      elapsed += dt
      if (elapsed >= 999.9) {
        recovered = frames * 1000 / elapsed >= REDUCE_BELOW_FPS - .01 ? recovered + 1 : 0
        if (recovered >= 15) armed = true
        frames = elapsed = 0
      }
    }
    return false
  }
}
