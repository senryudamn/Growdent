import { useEffect } from 'react'

const LIQUID_SELECTOR = [
  '[data-liquid]',
  '.liquid-glass',
  '.liquid-glass-pill',
  '.liquid-glass-btn',
  '.liquid-glass-btn-primary',
  '.liquid-icon',
  '.liquid-num',
  '.liquid-card-interactive',
].join(',')

const MAGNETIC_SELECTOR = '.liquid-icon, .liquid-num, .liquid-glass-pill, .liquid-glass-btn, .liquid-glass-btn-primary'

/**
 * Engine optik global untuk Liquid Glass v2.0:
 * - Melacak pointer secara pasif (1 listener + rAF, 0 re-render React)
 * - Menyetel --mx, --my (posisi sorot cahaya), --dx, --dy (vektor light-shadowing), dan --m-active
 * - Nonaktif otomatis pada perangkat sentuh (pointer: coarse) atau prefers-reduced-motion
 */
export function LiquidOpticalEngine() {
  useEffect(() => {
    if (typeof window === 'undefined') return

    const coarse = window.matchMedia('(pointer: coarse)').matches
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (coarse || reducedMotion) return

    let activeElements = new Set<HTMLElement>()
    let latestEvent: PointerEvent | null = null
    let rafId = 0

    const resetElement = (el: HTMLElement) => {
      el.style.setProperty('--m-active', '0')
      el.style.setProperty('--dx', '0')
      el.style.setProperty('--dy', '0')
      el.style.setProperty('--mag-x', '0px')
      el.style.setProperty('--mag-y', '0px')
    }

    const collectLiquidAncestors = (startNode: EventTarget | null): HTMLElement[] => {
      const found: HTMLElement[] = []
      let curr = startNode instanceof HTMLElement ? startNode : null
      let depth = 0

      while (curr && depth < 10) {
        if (curr.matches(LIQUID_SELECTOR)) {
          found.push(curr)
          if (found.length >= 3) break
        }
        curr = curr.parentElement
        depth += 1
      }
      return found
    }

    const flushFrame = () => {
      rafId = 0
      const ev = latestEvent
      if (!ev) return

      const nextList = collectLiquidAncestors(ev.target)
      const nextSet = new Set<HTMLElement>(nextList)

      // Padamkan cahaya pada elemen yang ditinggalkan pointer
      activeElements.forEach((prevEl) => {
        if (!nextSet.has(prevEl)) {
          resetElement(prevEl)
        }
      })

      // Hitung posisi cahaya spekular & arah bayangan tiap lapisan kaca yang tersentuh
      nextList.forEach((el) => {
        const rect = el.getBoundingClientRect()
        if (rect.width <= 0 || rect.height <= 0) return

        const relX = ev.clientX - rect.left
        const relY = ev.clientY - rect.top
        const pctX = Math.max(0, Math.min(100, (relX / rect.width) * 100))
        const pctY = Math.max(0, Math.min(100, (relY / rect.height) * 100))

        // Vektor terpusat -1..1 untuk menggeser bayangan berlawanan dengan arah cahaya pointer
        const normX = Math.max(-1, Math.min(1, (relX / rect.width) * 2 - 1))
        const normY = Math.max(-1, Math.min(1, (relY / rect.height) * 2 - 1))

        el.style.setProperty('--mx', `${pctX.toFixed(1)}%`)
        el.style.setProperty('--my', `${pctY.toFixed(1)}%`)
        el.style.setProperty('--dx', normX.toFixed(3))
        el.style.setProperty('--dy', normY.toFixed(3))
        el.style.setProperty('--m-active', '1')

        // Tarikan magnetis mikro khusus ikon, angka, dan tombol kaca (maksimal 2.5px)
        if (el.matches(MAGNETIC_SELECTOR) && rect.width <= 320) {
          const strength = el.matches('.liquid-icon, .liquid-num') ? 2.6 : 1.6
          el.style.setProperty('--mag-x', `${(normX * strength).toFixed(2)}px`)
          el.style.setProperty('--mag-y', `${(normY * strength).toFixed(2)}px`)
        }
      })

      activeElements = nextSet
    }

    const onPointerMove = (e: PointerEvent) => {
      latestEvent = e
      if (!rafId) {
        rafId = window.requestAnimationFrame(flushFrame)
      }
    }

    const onPointerLeaveWindow = () => {
      activeElements.forEach(resetElement)
      activeElements.clear()
      latestEvent = null
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('blur', onPointerLeaveWindow)
    document.addEventListener('mouseleave', onPointerLeaveWindow)

    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('blur', onPointerLeaveWindow)
      document.removeEventListener('mouseleave', onPointerLeaveWindow)
      if (rafId) window.cancelAnimationFrame(rafId)
      activeElements.forEach(resetElement)
      activeElements.clear()
    }
  }, [])

  return null
}