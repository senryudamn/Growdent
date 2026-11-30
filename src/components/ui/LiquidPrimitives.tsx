import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../../lib/themeContext'

export type LiquidTone = 'violet' | 'blue' | 'mint' | 'prism' | 'neutral'

const TONE_CLASS: Record<LiquidTone, string> = {
  violet: 'liquid-tone-violet',
  blue: 'liquid-tone-blue',
  mint: 'liquid-tone-mint',
  prism: 'liquid-tone-prism',
  neutral: 'liquid-tone-neutral',
}

/**
 * Wadah Ikon Liquid Glass Transparan + Grainy + Pointer Light-Shadowing.
 * Menggantikan ikon polos atau ikon di dalam kotak warna padat.
 */
export function LiquidIcon({
  icon: Icon,
  tone = 'prism',
  size = 'md',
  className = '',
}: {
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>
  tone?: LiquidTone
  size?: 'xs' | 'sm' | 'md' | 'lg'
  className?: string
}) {
  const sizeBox =
    size === 'xs'
      ? 'h-7 w-7'
      : size === 'sm'
        ? 'h-8 w-8'
        : size === 'lg'
          ? 'h-11 w-11'
          : 'h-9 w-9'

  const iconSize =
    size === 'xs'
      ? 'h-3.5 w-3.5'
      : size === 'sm'
        ? 'h-4 w-4'
        : size === 'lg'
          ? 'h-5 w-5'
          : 'h-4 w-4'

  return (
    <span
      data-liquid=""
      aria-hidden="true"
      className={`liquid-icon ${sizeBox} ${TONE_CLASS[tone]} ${className}`}
    >
      <Icon className={iconSize} aria-hidden="true" />
    </span>
  )
}

/**
 * Tetesan Kaca Transparan untuk Numbering (Langkah 01..04, Urutan Semester, Skor/Counter).
 */
export function LiquidNumber({
  children,
  tone = 'prism',
  size = 'md',
  className = '',
}: {
  children: ReactNode
  tone?: LiquidTone
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const sizeClass =
    size === 'sm'
      ? 'min-h-6 min-w-6 px-1.5 text-[11px]'
      : size === 'lg'
        ? 'min-h-9 min-w-9 px-2.5 text-sm'
        : 'min-h-7 min-w-7 px-2 text-xs'

  return (
    <span
      data-liquid=""
      className={`liquid-num ${sizeClass} ${TONE_CLASS[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

/**
 * Tombol Pill Liquid Glass untuk ganti mode Terang <-> Gelap.
 */
export function ThemeTogglePill({ compact = false }: { compact?: boolean }) {
  const { isDark, toggleTheme } = useTheme()

  return (
    <button
      type="button"
      data-liquid=""
      onClick={toggleTheme}
      aria-label={isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
      aria-pressed={isDark}
      className={`liquid-glass-pill inline-flex min-h-[44px] items-center justify-center gap-2 text-xs font-semibold text-[var(--ink-primary)] ${
        compact ? 'w-11 px-0' : 'px-3.5'
      }`}
    >
      <span className="relative flex h-4 w-4 items-center justify-center">
        <Sun
          aria-hidden="true"
          className={`absolute h-4 w-4 text-[var(--prism-blue-ink)] transition-all duration-300 ${
            isDark ? 'scale-0 -rotate-90 opacity-0' : 'scale-100 rotate-0 opacity-100'
          }`}
        />
        <Moon
          aria-hidden="true"
          className={`absolute h-4 w-4 text-[var(--prism-violet-ink)] transition-all duration-300 ${
            isDark ? 'scale-100 rotate-0 opacity-100' : 'scale-0 rotate-90 opacity-0'
          }`}
        />
      </span>
      {!compact && <span className="hidden sm:inline">{isDark ? 'Gelap' : 'Terang'}</span>}
    </button>
  )
}

/**
 * Indikator progres scroll tipis berlapis kaca pastel-neon (0 layout reflow).
 */
export function ScrollProgressBar() {
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let rafId = 0

    const updateProgress = () => {
      rafId = 0
      const el = barRef.current
      if (!el) return
      const doc = document.documentElement
      const scrollable = doc.scrollHeight - window.innerHeight
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0
      el.style.transform = `scaleX(${ratio})`
      el.style.opacity = ratio > 0.01 ? '1' : '0'
    }

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress)
      }
    }

    updateProgress()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [])

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden"
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left opacity-0 transition-opacity duration-200"
        style={{
          transform: 'scaleX(0)',
          background:
            'linear-gradient(90deg, rgba(167,139,250,0.82), rgba(56,189,248,0.85), rgba(52,211,153,0.82))',
          boxShadow: '0 0 12px var(--prism-blue-glow)',
        }}
      />
    </div>
  )
}

/**
 * Latar bias pastel-neon (Ungu, Biru, Hijau) yang cukup kaya agar pembiasan
 * lensa Liquid Glass di atasnya terlihat nyata tanpa mengganggu keterbacaan teks.
 */
export function LiquidAmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div
        className="liquid-prism-orb absolute -left-24 -top-28 h-[420px] w-[420px] rounded-full blur-3xl sm:h-[540px] sm:w-[540px]"
        style={{
          background:
            'radial-gradient(circle, var(--prism-violet-glow) 0%, rgba(167,139,250,0.08) 46%, transparent 72%)',
          opacity: 0.78,
        }}
      />
      <div
        className="liquid-prism-orb absolute -right-20 top-8 h-[400px] w-[420px] rounded-full blur-3xl sm:h-[520px] sm:w-[520px]"
        style={{
          background:
            'radial-gradient(circle, var(--prism-blue-glow) 0%, rgba(56,189,248,0.08) 48%, transparent 72%)',
          animationDelay: '-6s',
          opacity: 0.74,
        }}
      />
      <div
        className="liquid-prism-orb absolute -bottom-28 left-1/4 h-[380px] w-[480px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, var(--prism-mint-glow) 0%, rgba(52,211,153,0.07) 50%, transparent 74%)',
          animationDelay: '-12s',
          opacity: 0.68,
        }}
      />
      {/* Lapisan butiran atmosfer halus */}
      <div
        className="absolute inset-0 opacity-[0.025] dark:opacity-[0.04]"
        style={{
          backgroundImage: 'var(--liquid-grain-url)',
          backgroundSize: '180px 180px',
        }}
      />
    </div>
  )
}

/**
 * Segmented Control dalam kapsul Liquid Glass dengan tetesan kaca aktif meluncur 2D.
 */
export function GlassSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Array<{ value: T; label: string }>
  value: T
  onChange: (next: T) => void
  ariaLabel: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const [dropletStyle, setDropletStyle] = useState<{
    x: number
    y: number
    w: number
    h: number
    ready: boolean
  }>({ x: 0, y: 0, w: 0, h: 0, ready: false })

  useLayoutEffect(() => {
    const syncDroplet = () => {
      const container = containerRef.current
      const activeBtn = itemRefs.current[value]
      if (!container || !activeBtn) return
      setDropletStyle({
        x: activeBtn.offsetLeft,
        y: activeBtn.offsetTop,
        w: activeBtn.offsetWidth,
        h: activeBtn.offsetHeight,
        ready: true,
      })
    }

    syncDroplet()
    const container = containerRef.current
    if (!container || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(syncDroplet)
    ro.observe(container)
    return () => ro.disconnect()
  }, [value, options])

  return (
    <div
      ref={containerRef}
      data-liquid=""
      role="group"
      aria-label={ariaLabel}
      className="liquid-glass relative inline-flex flex-wrap items-center gap-1 rounded-full p-1"
    >
      {/* Tetesan Kaca Transparan Aktif yang Meluncur Cair */}
      {dropletStyle.ready && (
        <span
          aria-hidden="true"
          className="liquid-active-droplet pointer-events-none absolute left-0 top-0 z-[1] transition-all duration-300"
          style={{
            width: `${dropletStyle.w}px`,
            height: `${dropletStyle.h}px`,
            transform: `translate3d(${dropletStyle.x}px, ${dropletStyle.y}px, 0)`,
            transitionTimingFunction: 'cubic-bezier(0.32, 1.28, 0.64, 1)',
          }}
        />
      )}

      {options.map((opt) => {
        const active = value === opt.value
        return (
          <button
            key={opt.value}
            ref={(el) => {
              itemRefs.current[opt.value] = el
            }}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`relative z-[2] min-h-[38px] rounded-full px-3.5 text-xs font-semibold transition-colors duration-200 ${
              active
                ? 'text-[var(--ink-primary)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Placeholder loading shimmer bergaya kaca buram.
 */
export function LiquidSkeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div aria-hidden="true" className={`liquid-skeleton ${className}`} />
}