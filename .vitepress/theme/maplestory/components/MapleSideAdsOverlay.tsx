import React from 'react'
import { createPortal } from 'react-dom'
import MapleAdPlacement from './MapleAdPlacement'
import { MAPLE_SIDE_AD_LAYOUT, MAPLESTORY_AD_SLOTS } from '../adsenseSlots'

function getSideWidth() {
  const viewportWidth = document.documentElement.clientWidth || window.innerWidth
  if (viewportWidth < MAPLE_SIDE_AD_LAYOUT.minViewportWidth) return 0

  const availableWidth = (viewportWidth - MAPLE_SIDE_AD_LAYOUT.contentMaxWidth) / 2 - MAPLE_SIDE_AD_LAYOUT.gap
  return Math.max(0, Math.min(MAPLE_SIDE_AD_LAYOUT.maxSideWidth, Math.floor(availableWidth)))
}

export default function MapleSideAdsOverlay() {
  const [sideWidth, setSideWidth] = React.useState(0)

  React.useEffect(() => {
    const media = window.matchMedia(`(min-width: ${MAPLE_SIDE_AD_LAYOUT.minViewportWidth}px)`)
    const updateSideWidth = () => setSideWidth(getSideWidth())
    const syncViewport = () => {
      if (media.matches) {
        window.addEventListener('resize', updateSideWidth, { passive: true })
        updateSideWidth()
      } else {
        window.removeEventListener('resize', updateSideWidth)
        setSideWidth(0)
      }
    }
    media.addEventListener('change', syncViewport)
    syncViewport()
    return () => {
      media.removeEventListener('change', syncViewport)
      window.removeEventListener('resize', updateSideWidth)
    }
  }, [])

  return sideWidth >= MAPLE_SIDE_AD_LAYOUT.fixedAdWidth ? <SideAds sideWidth={sideWidth} /> : null
}

function SideAds({ sideWidth }: { sideWidth: number }) {
  const [portalContainer, setPortalContainer] = React.useState<HTMLElement | null>(null)
  const [anchorTops, setAnchorTops] = React.useState<{ left: number | null; right: number | null }>({
    left: null,
    right: null,
  })

  React.useEffect(() => {
    const container = document.createElement('div')
    container.className = 'maple-side-ads-portal'
    const appRoot = document.getElementById('app') ?? document.body.firstElementChild
    document.body.insertBefore(container, appRoot)
    setPortalContainer(container)
    return () => container.remove()
  }, [])

  React.useLayoutEffect(() => {
    let animationFrame: number | null = null

    const updateAnchorTops = () => {
      animationFrame = null
      // A resize can cross the breakpoint before React unmounts the overlay.
      if (window.innerWidth < MAPLE_SIDE_AD_LAYOUT.minViewportWidth) return
      const navBottom = document.querySelector('.VPNav')?.getBoundingClientRect().bottom ?? 0
      const minimumTop = Math.ceil(navBottom + 16)
      const readTop = (name: 'profile' | 'equipment') => {
        const anchor = document.querySelector<HTMLElement>(`[data-maple-side-ad-anchor="${name}"]`)
        return anchor ? Math.max(minimumTop, Math.round(anchor.getBoundingClientRect().top)) : null
      }
      const next = { left: readTop('profile'), right: readTop('equipment') }
      setAnchorTops((current) =>
        current.left === next.left && current.right === next.right ? current : next
      )
    }

    const scheduleUpdate = () => {
      if (animationFrame === null) animationFrame = window.requestAnimationFrame(updateAnchorTops)
    }

    const mutationObserver = new MutationObserver(scheduleUpdate)
    const appRoot = document.getElementById('app')
    if (appRoot) mutationObserver.observe(appRoot, { childList: true, subtree: true })
    window.addEventListener('scroll', scheduleUpdate, { passive: true })
    window.addEventListener('resize', scheduleUpdate, { passive: true })
    scheduleUpdate()

    return () => {
      mutationObserver.disconnect()
      window.removeEventListener('scroll', scheduleUpdate)
      window.removeEventListener('resize', scheduleUpdate)
      if (animationFrame !== null) window.cancelAnimationFrame(animationFrame)
    }
  }, [])

  if (!portalContainer) return null

  const alignmentStyle = (top: number | null): React.CSSProperties => ({
    top: top === null ? '50%' : `${top}px`,
    transform: top === null ? 'translateY(-50%)' : 'none',
  })

  return createPortal(
    <div
      className="maple-side-ads-overlay"
      style={{
        '--maple-side-width': `${sideWidth}px`,
      } as React.CSSProperties}
    >
      <div className="maple-side-ads-frame">
        <aside
          className="maple-side-ad maple-side-ad--left"
          aria-label="左側廣告"
          style={alignmentStyle(anchorTops.left)}
        >
          <MapleAdPlacement slotId={MAPLESTORY_AD_SLOTS.left} format="fixed" fixedWidth={160} fixedHeight={600} />
        </aside>
        <aside
          className="maple-side-ad maple-side-ad--right"
          aria-label="右側廣告"
          style={alignmentStyle(anchorTops.right)}
        >
          <MapleAdPlacement slotId={MAPLESTORY_AD_SLOTS.right} format="fixed" fixedWidth={160} fixedHeight={600} />
        </aside>
      </div>
    </div>,
    portalContainer,
  )
}
