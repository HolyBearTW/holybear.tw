import { onScopeDispose } from 'vue'

const idle = { modalOpen: false, resultPage: false, scrolling: false, targetFps: 60, paused: false }
type Activity = Readonly<typeof idle>
const subscribers = new Set<(activity: Activity) => void>()
let activity: Activity = idle
let observer: MutationObserver | undefined
const modalSelector = ':is(dialog[open], .maple-ui-modal, .maple-tools-dialog, [role="dialog"][aria-modal="true"]):not(.fuwari-search-panel, .hb-picker, dialog:not([open]), [hidden], [aria-hidden="true"])'
const resultSelector = '[data-maple-result="true"]'
const markers = modalSelector + ', ' + resultSelector

// Only schedule scene draws here. Asset loading and GPU disposal keep using native rAF.
const pending = new Map<number, FrameRequestCallback>()
let sequence = 0
let frame = 0
let nextDraw = 0

function schedule() {
  if (!frame && pending.size && !activity.paused) frame = window.requestAnimationFrame(draw)
}

function draw(now: number) {
  frame = 0
  if (activity.resultPage) {
    if (now + 0.5 < nextDraw) return schedule()
    // Carry fractional frames forward on high-refresh displays, without catching up after a stall.
    const interval = 1000 / activity.targetFps
    if (!nextDraw || now - nextDraw >= interval) nextDraw = now
    nextDraw += interval
  }
  const current = sequence
  for (const [id, callback] of pending) {
    if (id > current) break
    pending.delete(id)
    callback(now)
  }
}

export function requestBackdropFrame(callback: FrameRequestCallback) {
  pending.set(++sequence, callback)
  schedule()
  return sequence
}

export function cancelBackdropFrame(id: number) {
  pending.delete(id)
  if (!pending.size && frame) {
    window.cancelAnimationFrame(frame)
    frame = 0
  }
}

function update(modalOpen: boolean, resultPage: boolean) {
  if (modalOpen === activity.modalOpen && resultPage === activity.resultPage) return
  // Keep result-page backdrops flowing smoothly at 30 fps while scrolling; only pause behind open modals.
  const paused = modalOpen
  activity = { modalOpen, resultPage, scrolling: false, paused, targetFps: resultPage ? 30 : 60 }
  document.documentElement.classList.toggle('hb-backdrop-paused', paused)
  nextDraw = 0
  if (paused && frame) {
    window.cancelAnimationFrame(frame)
    frame = 0
  } else schedule()
  for (const notify of subscribers) notify(activity)
}

function syncPage() {
  // The native tools dialog stays mounted while closed.
  const modalOpen = !!document.querySelector(modalSelector)
  const resultPage = !!document.querySelector(resultSelector)
  update(modalOpen, resultPage)
}

export function getBackdropActivity() {
  return activity
}

export function subscribeBackdropActivity(notify: (activity: Activity) => void) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    notify(idle)
    return () => {}
  }
  if (!observer) {
    syncPage()
    observer = new MutationObserver(records => {
      // Ignore unrelated class changes and text updates without rescanning the whole dashboard.
      for (const record of records) {
        if (record.type === 'childList') {
          for (const node of [...record.addedNodes, ...record.removedNodes]) {
            if (node instanceof Element && (node.matches(markers) || node.querySelector(markers))) return syncPage()
          }
        } else if (record.attributeName !== 'class' ||
          (record.target as Element).matches('.maple-ui-modal, .maple-tools-dialog') ||
          /\bmaple-(ui-modal|tools-dialog)\b/.test(record.oldValue ?? '')) return syncPage()
      }
    })
    observer.observe(document.body, {
      subtree: true, childList: true, attributeOldValue: true,
      attributeFilter: ['open', 'hidden', 'aria-hidden', 'aria-modal', 'class', 'data-maple-result'],
    })
  }
  subscribers.add(notify)
  notify(activity)
  return () => {
    subscribers.delete(notify)
    if (subscribers.size) return
    observer?.disconnect()
    observer = undefined
    if (frame) window.cancelAnimationFrame(frame)
    frame = nextDraw = 0
    pending.clear()
    document.documentElement.classList.remove('hb-backdrop-paused')
    activity = idle
  }
}

export function useBackdropActivity() {
  onScopeDispose(subscribeBackdropActivity(() => {}))
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    observer?.disconnect()
    observer = undefined
    if (frame) window.cancelAnimationFrame(frame)
    frame = nextDraw = 0
    pending.clear()
    subscribers.clear()
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('hb-backdrop-paused')
    }
    activity = idle
  })
}
