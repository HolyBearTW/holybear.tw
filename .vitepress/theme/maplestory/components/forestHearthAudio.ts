export interface HearthAudioController {
  unlock(): void
  update(nowSec: number, distance: number, active: boolean, stokeLevel?: number): void
  playStoke(): void
  setMuted(muted: boolean): void
  isActive(): boolean
  dispose(): void
}

export function createHearthAudio(options?: { createContext?: () => AudioContext | null }): HearthAudioController {
  let ctx: AudioContext | null = null
  let master: GainNode
  let lowpass: BiquadFilterNode
  let loop: AudioBufferSourceNode
  let rumble: AudioBuffer
  let crackle: AudioBuffer
  let disposed = false
  let muted = false
  let target = 0
  let silentSince: number | undefined
  let nextCrackleAt = 0

  function unlock() {
    if (disposed || muted) return
    if (!ctx) {
      ctx = options?.createContext ? options.createContext()
        : typeof AudioContext === 'undefined' ? null : new AudioContext()
      if (!ctx) return
      master = ctx.createGain()
      master.gain.value = 0
      master.connect(ctx.destination)
      rumble = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const samples = rumble.getChannelData(0)
      let brown = 0
      // 先跑過尾段，讓循環起點沿用相同的濾波狀態。
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      for (let i = samples.length - 1024; i < samples.length; i++) brown = brown * 0.985 + samples[i] * 0.055
      for (let i = 0; i < samples.length; i++) {
        brown = brown * 0.985 + samples[i] * 0.055
        samples[i] = brown
      }
      crackle = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.08), ctx.sampleRate)
      const noise = crackle.getChannelData(0)
      for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1
      lowpass = ctx.createBiquadFilter()
      lowpass.type = 'lowpass'
      lowpass.frequency.value = 260
      loop = ctx.createBufferSource()
      loop.buffer = rumble
      loop.loop = true
      loop.connect(lowpass)
      lowpass.connect(master)
      loop.start()
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
  }

  function pulse(context: AudioContext, start: number, whoosh = false) {
    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    const envelope = context.createGain()
    const duration = whoosh ? 0.42 : 0.014 + Math.random() * 0.016
    source.buffer = whoosh ? rumble : crackle
    filter.type = 'bandpass'
    if (whoosh) {
      filter.frequency.setValueAtTime(220, start)
      filter.frequency.linearRampToValueAtTime(460, start + duration)
      envelope.gain.setValueAtTime(0, start)
      envelope.gain.linearRampToValueAtTime(1.4, start + 0.09)
      envelope.gain.linearRampToValueAtTime(0, start + duration)
    } else {
      filter.frequency.value = 1500 + Math.random() * 2700
      filter.Q.value = 2.2
      envelope.gain.setValueAtTime(0.85, start)
      envelope.gain.exponentialRampToValueAtTime(0.001, start + duration)
    }
    source.connect(filter)
    filter.connect(envelope)
    envelope.connect(master)
    source.onended = () => {
      source.disconnect()
      filter.disconnect()
      envelope.disconnect()
    }
    source.start(start, 0, duration)
  }

  function setGain(value: number) {
    if (!ctx || target === value) return
    target = value
    master.gain.setTargetAtTime(value, ctx.currentTime, 0.12)
  }

  return {
    unlock,
    update(nowSec, distance, active, stokeLevel = 0) {
      if (!ctx) return
      if (!active || muted || distance >= 6.5) {
        setGain(0)
        silentSince ??= nowSec
        if (nowSec - silentSince > 0.55 && ctx.state === 'running') void ctx.suspend().catch(() => {})
        return
      }
      silentSince = undefined
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
      const norm = 1 - Math.max(0, distance - 1.3) / 5.2
      setGain(0.16 * norm * norm * (1 + 0.35 * stokeLevel))
      if (nowSec >= nextCrackleAt) {
        pulse(ctx, ctx.currentTime)
        nextCrackleAt = nowSec + (stokeLevel > 0.12 ? 0.12 + Math.random() * 0.23 : 0.28 + Math.random() * 0.67)
      }
    },
    playStoke() {
      unlock()
      if (!ctx || muted) return
      silentSince = undefined
      if (!target) setGain(0.16)
      const now = ctx.currentTime
      pulse(ctx, now, true)
      for (const delay of [0, 0.055, 0.13, 0.23]) pulse(ctx, now + delay)
    },
    setMuted(value) {
      muted = value
      if (muted) setGain(0)
    },
    isActive: () => target > 0,
    dispose() {
      disposed = true
      target = 0
      if (!ctx) return
      loop.stop()
      loop.disconnect()
      lowpass.disconnect()
      master.disconnect()
      void ctx.close().catch(() => {})
      ctx = null
    },
  }
}
