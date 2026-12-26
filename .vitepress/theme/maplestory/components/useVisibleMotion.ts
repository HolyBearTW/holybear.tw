import { useLayoutEffect, useState, type RefObject } from 'react'

// Animate only the first time a mounted result is seen.
export function useVisibleMotion(ref: RefObject<HTMLElement | SVGElement | null>) {
  const [visible, setVisible] = useState(false)
  useLayoutEffect(() => {
    if (visible || document.documentElement.classList.contains('holy-bear-constrained-device') ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Keep the final value out of the first paint until the entrance animation starts.
    const element = ref.current!
    element.style.visibility = 'hidden'
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setVisible(true)
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
      element.style.visibility = ''
    }
  }, [ref, visible])
  return visible
}
