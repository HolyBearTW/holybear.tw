// @vitest-environment jsdom

import { createApp, nextTick } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import FloatingBgmPlayer from '../.vitepress/theme/FloatingBgmPlayer.vue'
import { getInitialBackgroundTheme, selectBackgroundTheme } from '../.vitepress/theme/background/themes'

const defaultSong = '/music/MapleStory_EternalSlumber.mp3'
const themePreference = 'holybear-theme-music-enabled'
const playingKey = 'holybear-bgm-playing'
const blocked = new DOMException('User activation required', 'NotAllowedError')
const host = document.createElement('div')
let app: ReturnType<typeof createApp>

beforeEach(() => {
  vi.setSystemTime(new Date('2027-01-01T12:00:00+08:00'))
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('prefers-reduced-motion') }))
  vi.stubGlobal('navigator', { userActivation: { hasBeenActive: false } })
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  document.body.append(host)
  app = createApp(FloatingBgmPlayer)
})

afterEach(() => {
  app.unmount()
  host.remove()
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

async function mountPlayer(theme?: string) {
  const initial = getInitialBackgroundTheme()
  if (theme && theme !== initial) selectBackgroundTheme(theme)
  app.mount(host)
  await nextTick()
  window.dispatchEvent(new Event('holybear-loading-complete'))
  await nextTick()
  await nextTick()
  return host.querySelector('audio')!
}

async function click(selector: string) {
  const element = host.querySelector<HTMLElement>(selector)!
  element.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  element.click()
  await nextTick()
  await nextTick()
}

it('uses playlist entry 1 on a new visit to the scheduled forest, without a music prompt', async ({ onTestFinished }) => {
  HTMLElement.prototype.scrollTo = vi.fn()
  onTestFinished(() => { Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo') })
  expect(getInitialBackgroundTheme()).toBe('mapleforest')
  const audio = await mountPlayer()
  expect(audio.getAttribute('src')).toBe(defaultSong)
  expect(audio.play).toHaveBeenCalledTimes(1)
  document.body.click()
  await nextTick()
  expect(host.querySelector('.theme-music-prompt')).toBeNull()
  expect(localStorage.getItem(themePreference)).toBeNull()
  await click('[title="播放清單"]')
  const first = host.querySelector('.playlist-item')!
  expect(first.classList.contains('active')).toBe(true)
  expect(first.querySelector('.song-number')!.textContent).toBe('1')
  expect(first.querySelector('.song-title')!.textContent).toContain('永恆沉睡 (Eternal Slumber)')
  expect(localStorage.getItem('holybear-bgm-index')).toBe('0')
})

it.each(['pointerdown', 'click', 'keydown', 'touchstart', 'touchend'])('unlocks on %s despite saved refusals and removes all listeners', async event => {
  localStorage.setItem(playingKey, 'false')
  localStorage.setItem(themePreference, 'false')
  localStorage.setItem('holybear-bgm-player-open', 'false')
  localStorage.setItem('holybear-bgm-index', '8')
  localStorage.setItem('holybear-bgm-playlist-reset-version', 'upon-the-sky-first-v2')
  vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(blocked)
  const audio = await mountPlayer('none')
  expect(audio.play).toHaveBeenCalledTimes(1)
  expect(audio.getAttribute('src')).toBe(defaultSong)
  document.body.dispatchEvent(new Event(event, { bubbles: true }))
  expect(audio.play).toHaveBeenCalledTimes(2)
  await nextTick()
  expect(localStorage.getItem(playingKey)).toBe('true')
  expect(localStorage.getItem(themePreference)).toBe('false')
  expect(host.querySelector('.theme-music-prompt')).toBeNull()
  document.body.click()
  document.body.dispatchEvent(new KeyboardEvent('keydown'))
  expect(audio.play).toHaveBeenCalledTimes(2)
})

it('preserves a manual pause through clicks, keyboard input and further page loads in the same app', async () => {
  localStorage.setItem(themePreference, 'false')
  vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(blocked)
  const audio = await mountPlayer('mapleforest')
  document.body.dispatchEvent(new KeyboardEvent('keydown'))
  await nextTick()
  await nextTick()
  expect(audio.getAttribute('src')).toBe(defaultSong)
  await click('[title="暫停"]')
  expect(audio.pause).toHaveBeenCalledOnce()
  document.body.click()
  document.body.dispatchEvent(new KeyboardEvent('keydown'))
  window.dispatchEvent(new Event('holybear-loading-complete'))
  expect(audio.play).toHaveBeenCalledTimes(2)
  expect(localStorage.getItem(playingKey)).toBe('false')
  expect(host.querySelector('.theme-music-prompt')).toBeNull()
})

it.each([true, false])('leaves mute in control even if autoplay was blocked (%s)', async blockedInitially => {
  if (blockedInitially) vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(blocked)
  const audio = await mountPlayer('none')
  await click('[title="音量"]')
  await click('[title="靜音"]')
  document.body.click()
  document.body.dispatchEvent(new KeyboardEvent('keydown'))
  expect(audio.volume).toBe(0)
  expect(audio.play).toHaveBeenCalledOnce()
})

it('handles the first click on play only once and retries a blocked gesture', async () => {
  vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(blocked).mockRejectedValueOnce(blocked)
  const audio = await mountPlayer('none')
  await click('[title="播放"]')
  expect(audio.play).toHaveBeenCalledTimes(2)
  document.body.click()
  await nextTick()
  expect(audio.play).toHaveBeenCalledTimes(3)
  expect(localStorage.getItem(playingKey)).toBe('true')
})

it.each([
  ['mapleforest', 'WhenTheMorningComes'],
  ['henesys', 'FloralLife'],
  ['uponthesky', 'UponTheSky'],
  ['sunsetskycity', 'UponTheSky'],
  ['coretower', 'SilentProtocol'],
  ['halloween', 'halloweenMainHall'],
  ['christmas', 'WhiteChristmas'],
])('prioritizes the enabled %s theme song, then returns to entry 1 outside that theme', async (theme, track) => {
  localStorage.setItem(themePreference, 'true')
  const audio = await mountPlayer(theme)
  expect(audio.play).not.toHaveBeenCalled()
  document.body.click()
  await nextTick()
  expect(audio.getAttribute('src')).toBe(`/music/MapleStory_${track}.mp3`)
  expect(audio.loop).toBe(true)
  expect(host.querySelector('.theme-music-prompt')).toBeNull()
  selectBackgroundTheme('none')
  await nextTick()
  expect(audio.getAttribute('src')).toBe(defaultSong)
  expect(audio.loop).toBe(false)
  expect(audio.play).toHaveBeenCalledTimes(2)
})

it('keeps the previous pause for an enabled theme, but starts the default on leaving it', async () => {
  localStorage.setItem(themePreference, 'true')
  localStorage.setItem(playingKey, 'false')
  const audio = await mountPlayer('coretower')
  document.body.click()
  expect(audio.play).not.toHaveBeenCalled()
  selectBackgroundTheme('aurora')
  expect(audio.getAttribute('src')).toBe(defaultSong)
  expect(audio.play).toHaveBeenCalledOnce()
})

it('follows forest areas and restores the correct track after a boss battle', async () => {
  localStorage.setItem(themePreference, 'true')
  const audio = await mountPlayer('mapleforest')
  document.body.click()
  await nextTick()
  for (const [event, detail, track] of [
    ['forest-walk', true, 'MoonlightShadow'],
    ['treehouse', true, 'MissingYou'],
    ['treehouse', false, 'MoonlightShadow'],
    ['henesys', true, 'FloralLife'],
    ['boss-battle', true, 'FinalFight'],
    ['boss-battle', false, 'FloralLife'],
  ] as const) {
    window.dispatchEvent(new CustomEvent(`holybear-${event}`, { detail }))
    await nextTick()
    await nextTick()
    expect(audio.getAttribute('src')).toBe(`/music/MapleStory_${track}.mp3`)
  }
})

it.each(['accept', 'decline'])('asks only on an explicit theme switch and honors %s', async choice => {
  const audio = await mountPlayer('none')
  selectBackgroundTheme('christmas')
  await nextTick()
  expect(host.querySelector('.theme-music-prompt')).not.toBeNull()
  await click(`.theme-music-${choice}`)
  const accepted = choice === 'accept'
  expect(audio.getAttribute('src')).toBe(accepted ? '/music/MapleStory_WhiteChristmas.mp3' : defaultSong)
  expect(localStorage.getItem(themePreference)).toBe(String(accepted))
  expect(audio.play).toHaveBeenCalledTimes(accepted ? 2 : 1)
  expect(localStorage.getItem(playingKey)).toBe('true')
})

function videoPlayback(active: boolean) {
  window.dispatchEvent(new CustomEvent('holybear-home-video', { detail: active }))
}

it('suspends the current track temporarily and resumes it only once at its previous position', async () => {
  const audio = await mountPlayer('none')
  audio.currentTime = 17
  videoPlayback(true)
  audio.dispatchEvent(new Event('pause'))
  videoPlayback(true)
  expect(audio.pause).toHaveBeenCalledOnce()
  expect(localStorage.getItem(playingKey)).toBe('true')
  document.body.click()
  expect(audio.play).toHaveBeenCalledOnce()
  videoPlayback(false)
  videoPlayback(false)
  expect(audio.play).toHaveBeenCalledTimes(2)
  expect(audio.currentTime).toBe(17)
  expect(audio.getAttribute('src')).toBe(defaultSong)
})

it.each(['before', 'during'])('does not resume if manually paused %s the film', async when => {
  const audio = await mountPlayer('none')
  if (when === 'before') await click('[title="暫停"]')
  videoPlayback(true)
  await nextTick()
  if (when === 'during') await click('[title="取消自動續播"]')
  videoPlayback(false)
  document.body.click()
  expect(audio.play).toHaveBeenCalledOnce()
  expect(localStorage.getItem(playingKey)).toBe('false')
})

it('defers a first interaction on the video until it pauses', async () => {
  vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(blocked)
  const audio = await mountPlayer('none')
  const button = document.createElement('button')
  button.setAttribute('data-bgm-interrupt', '')
  button.onclick = () => videoPlayback(true)
  document.body.append(button)
  button.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  button.click()
  button.remove()
  document.body.click()
  expect(audio.play).toHaveBeenCalledOnce()
  videoPlayback(false)
  await nextTick()
  expect(audio.play).toHaveBeenCalledTimes(2)
  expect(localStorage.getItem(playingKey)).toBe('true')
})
