import { useEffect, useState } from 'react'

function isOAuthCallbackUrl(): boolean {
  if (typeof window === 'undefined') return false
  const { search, hash } = window.location
  return (
    search.includes('code=') ||
    search.includes('error=') ||
    hash.includes('access_token=') ||
    hash.includes('refresh_token=')
  )
}

/**
 * Splash Loading Pembuka Website bergaya Optical Water-Lens Liquid Glass v2.0.
 * - Hanya tampil sekali saat initial page load (tidak mengganggu perpindahan antar halaman SPA).
 * - Dilewati otomatis saat kembali dari redirect Google OAuth atau jika prefers-reduced-motion aktif.
 */
export function LiquidSplashLoader() {
  const [phase, setPhase] = useState<'visible' | 'exiting' | 'gone'>(() => {
    if (typeof window === 'undefined') return 'gone'
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced || isOAuthCallbackUrl()) return 'gone'
    return 'visible'
  })

  useEffect(() => {
    if (phase !== 'visible') return

    const exitTimer = window.setTimeout(() => setPhase('exiting'), 1150)
    const doneTimer = window.setTimeout(() => setPhase('gone'), 1580)

    return () => {
      window.clearTimeout(exitTimer)
      window.clearTimeout(doneTimer)
    }
  }, [phase])

  if (phase === 'gone') return null

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat Growdent"
      className={`fixed inset-0 z-[999] flex flex-col items-center justify-center overflow-hidden bg-[var(--bg-canvas)] px-6 transition-all duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        phase === 'exiting'
          ? 'pointer-events-none scale-[1.03] opacity-0'
          : 'scale-100 opacity-100'
      }`}
    >
      {/* Cahaya Bias Pastel-Neon di Belakang Lensa */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="liquid-splash-orb absolute left-1/2 top-1/2 h-80 w-80 -translate-x-[68%] -translate-y-[58%] rounded-full blur-3xl"
          style={{
            background: 'radial-gradient(circle, var(--prism-violet-glow) 0%, transparent 70%)',
          }}
        />
        <div
          className="liquid-splash-orb absolute left-1/2 top-1/2 h-72 w-72 -translate-x-[25%] -translate-y-[42%] rounded-full blur-3xl"
          style={{
            background: 'radial-gradient(circle, var(--prism-blue-glow) 0%, transparent 70%)',
            animationDelay: '-0.6s',
          }}
        />
        <div
          className="liquid-splash-orb absolute left-1/2 top-1/2 h-72 w-72 -translate-x-[48%] -translate-y-[18%] rounded-full blur-3xl"
          style={{
            background: 'radial-gradient(circle, var(--prism-mint-glow) 0%, transparent 72%)',
            animationDelay: '-1.2s',
          }}
        />
      </div>

      {/* Kapsul Lensa Air Utama */}
      <div className="liquid-glass relative flex flex-col items-center rounded-[2.25rem] px-8 py-7 text-center sm:px-11 sm:py-8">
        {/* Tetesan Kaca Berputar Lembut */}
        <div className="relative flex h-16 w-16 items-center justify-center">
          <span
            aria-hidden="true"
            className="liquid-splash-ring absolute inset-0 rounded-full border border-[var(--glass-border)]"
            style={{
              background:
                'conic-gradient(from 0deg, var(--prism-violet-tint-strong), var(--prism-blue-tint-strong), var(--prism-mint-tint-strong), var(--prism-violet-tint-strong))',
              maskImage: 'radial-gradient(circle, transparent 58%, black 60%)',
              WebkitMaskImage: 'radial-gradient(circle, transparent 58%, black 60%)',
            }}
          />
          <span className="liquid-icon liquid-tone-prism relative flex h-12 w-12 items-center justify-center font-display text-lg font-extrabold">
            G
          </span>
        </div>

        {/* Wordmark & Subjudul */}
        <p className="mt-4 font-display text-2xl font-extrabold tracking-tight">
          <span className="bg-gradient-to-r from-[var(--prism-violet-ink)] via-[var(--prism-blue-ink)] to-[var(--prism-mint-ink)] bg-clip-text text-transparent">
            GROWDENT
          </span>
        </p>
        <p className="mt-1 font-mono-data text-[11px] font-medium text-[var(--ink-secondary)]">
          Menyiapkan ruang kerja studimu...
        </p>

        {/* Bar Progres Cair Berbasis GPU scaleX */}
        <div className="liquid-progress-track mt-4 w-48 !h-1.5">
          <div className="liquid-splash-bar h-full w-full origin-left rounded-full" />
        </div>
      </div>
    </div>
  )
}