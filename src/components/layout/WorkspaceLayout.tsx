import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Bot,
  Compass,
  GitBranch,
  GraduationCap,
  HelpCircle,
  LogOut,
  Menu,
  SlidersHorizontal,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import { getMajorClusterMeta } from '../../lib/algorithms/majorCluster'
import { isUnyCampus } from '../../lib/algorithms/growdentAssistant'
import {
  LiquidAmbientBackdrop,
  LiquidIcon,
  LiquidNumber,
  LiquidSkeleton,
  ScrollProgressBar,
  ThemeTogglePill,
  type LiquidTone,
} from '../ui/LiquidPrimitives'
import type { ReadinessStage } from '../../types/growdent'

const NAV_GROUPS: Array<{
  groupLabel: string
  tone: LiquidTone
  accentDot: string
  items: Array<{
    to: string
    label: string
    icon: typeof Compass
    end: boolean
  }>
}> = [
  {
    groupLabel: 'Studi & Karier',
    tone: 'violet',
    accentDot: 'bg-[var(--prism-violet)] shadow-[0_0_8px_var(--prism-violet-glow)]',
    items: [
      { to: '/app', label: 'Ringkasan Saya', icon: Compass, end: true },
      { to: '/app/krs', label: 'Rencana KRS', icon: GitBranch, end: false },
      { to: '/app/roadmap', label: 'Peta Jalan & Misi', icon: BookOpen, end: false },
    ],
  },
  {
    groupLabel: 'Peluang & Tim',
    tone: 'blue',
    accentDot: 'bg-[var(--prism-blue)] shadow-[0_0_8px_var(--prism-blue-glow)]',
    items: [
      { to: '/app/lomba', label: 'Info Lomba', icon: Trophy, end: false },
      { to: '/app/beasiswa', label: 'Info Beasiswa', icon: GraduationCap, end: false },
      { to: '/app/tim', label: 'Cari Rekan Tim', icon: Users, end: false },
    ],
  },
  {
    groupLabel: 'Bantuan & AI',
    tone: 'mint',
    accentDot: 'bg-[var(--prism-mint)] shadow-[0_0_8px_var(--prism-mint-glow)]',
    items: [
      { to: '/app/copilot', label: 'Asisten AI Growdent', icon: Bot, end: false },
      { to: '/panduan', label: 'Panduan Penggunaan', icon: HelpCircle, end: false },
    ],
  },
]

const MOBILE_DOCK_ITEMS = [
  { to: '/app', label: 'Ringkas', icon: Compass, end: true },
  { to: '/app/krs', label: 'KRS', icon: GitBranch, end: false },
  { to: '/app/roadmap', label: 'Misi', icon: BookOpen, end: false },
  { to: '/app/lomba', label: 'Lomba', icon: Trophy, end: false },
  { to: '/app/copilot', label: 'AI', icon: Bot, end: false },
] as const

function getStageDisplay(stage: ReadinessStage): {
  label: string
  badgeClass: string
  dotClass: string
} {
  if (stage === 'RESEARCH_INDUSTRY_SPECIALIST') {
    return {
      label: 'Siap Karier & Riset',
      badgeClass: 'liquid-badge-mint',
      dotClass: 'bg-[var(--prism-mint)] shadow-[0_0_8px_var(--prism-mint-glow)]',
    }
  }
  if (stage === 'COMPETITION_READY') {
    return {
      label: 'Siap Berkarya & Lomba',
      badgeClass: 'liquid-badge-blue',
      dotClass: 'bg-[var(--prism-blue)] shadow-[0_0_8px_var(--prism-blue-glow)]',
    }
  }
  return {
    label: 'Tahap Bangun Fondasi',
    badgeClass: 'liquid-badge-violet',
    dotClass: 'bg-[var(--prism-violet)] shadow-[0_0_8px_var(--prism-violet-glow)]',
  }
}

/**
 * Floating Water-Lens Mobile Dock:
 * Meniru kapsul lensa air melengkung dengan tetesan kaca transparan (liquid-active-droplet)
 * yang meluncur mulus ke tab aktif tanpa warna padat.
 */
function FloatingMobileDock() {
  const { pathname } = useLocation()
  const trackRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({})
  const [droplet, setDroplet] = useState<{
    x: number
    y: number
    w: number
    h: number
    visible: boolean
  }>({ x: 0, y: 0, w: 0, h: 0, visible: false })

  const activeRoute = MOBILE_DOCK_ITEMS.find((item) =>
    item.end
      ? pathname === item.to || pathname === `${item.to}/`
      : pathname === item.to || pathname.startsWith(`${item.to}/`),
  )?.to

  useLayoutEffect(() => {
    const syncDroplet = () => {
      if (!activeRoute) {
        setDroplet((prev) => (prev.visible ? { ...prev, visible: false } : prev))
        return
      }
      const el = itemRefs.current[activeRoute]
      if (!el) return
      setDroplet({
        x: el.offsetLeft,
        y: el.offsetTop,
        w: el.offsetWidth,
        h: el.offsetHeight,
        visible: true,
      })
    }

    syncDroplet()
    const track = trackRef.current
    if (!track || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(syncDroplet)
    ro.observe(track)
    return () => ro.disconnect()
  }, [activeRoute])

  return (
    <nav
      aria-label="Navigasi Cepat Mobile"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <div
        ref={trackRef}
        data-liquid=""
        className="liquid-glass-pill pointer-events-auto relative flex w-full max-w-[390px] items-center justify-between gap-1 p-1.5"
      >
        {/* Tetesan Kaca Transparan Aktif yang Meluncur */}
        {droplet.visible && (
          <span
            aria-hidden="true"
            className="liquid-active-droplet pointer-events-none absolute left-0 top-0 z-[1] transition-all duration-300"
            style={{
              width: `${droplet.w}px`,
              height: `${droplet.h}px`,
              transform: `translate3d(${droplet.x}px, ${droplet.y}px, 0)`,
              transitionTimingFunction: 'cubic-bezier(0.32, 1.28, 0.64, 1)',
            }}
          />
        )}

        {MOBILE_DOCK_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            ref={(el) => {
              itemRefs.current[to] = el
            }}
            className={({ isActive }) =>
              `group relative z-[2] flex min-h-[50px] flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1.5 py-1.5 text-[10px] font-semibold transition-all duration-200 ${
                isActive
                  ? 'text-[var(--ink-primary)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`h-[19px] w-[19px] shrink-0 transition-transform duration-200 ${
                    isActive
                      ? 'scale-110 text-[var(--prism-violet-ink)] opacity-100'
                      : 'opacity-75 group-hover:scale-105 group-hover:opacity-100'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate leading-tight">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

export function WorkspaceLayout() {
  const { profile, loading, activateDemoMode, signOut } = useProfile()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  if (loading) {
    return (
      <div className="relative flex min-h-dvh items-center justify-center p-6">
        <LiquidAmbientBackdrop />
        <div className="content-surface w-full max-w-md space-y-4 p-6">
          <div className="flex items-center justify-between">
            <LiquidSkeleton className="h-5 w-28 rounded-full" />
            <LiquidSkeleton className="h-5 w-16 rounded-full" />
          </div>
          <LiquidSkeleton className="h-7 w-3/4" />
          <LiquidSkeleton className="h-4 w-full" />
          <LiquidSkeleton className="h-4 w-5/6" />
          <div className="grid grid-cols-2 gap-3 pt-2">
            <LiquidSkeleton className="h-11 w-full rounded-full" />
            <LiquidSkeleton className="h-11 w-full rounded-full" />
          </div>
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="relative flex min-h-dvh items-center justify-center p-4 sm:p-6">
        <LiquidAmbientBackdrop />
        <div className="fixed right-4 top-4 z-30">
          <ThemeTogglePill />
        </div>
        <div className="content-surface liquid-card-interactive max-w-lg p-7 sm:p-9" data-liquid="">
          <span className="liquid-badge-violet inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono-data text-[11px] font-semibold">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[var(--prism-violet)] shadow-[0_0_8px_var(--prism-violet-glow)]"
              aria-hidden="true"
            />
            Ruang Kerja Multi-Kampus
          </span>
          <h1 className="mt-4 text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
            Masuk untuk Membuka{' '}
            <span className="font-editorial font-normal italic text-[var(--prism-violet-ink)]">
              Ruang Kerjamu
            </span>
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
            Lengkapi profil kampus, prodi, dan pemetaan awal singkat supaya rekomendasi KRS, misi
            belajar, dan peluang lomba langsung sesuai dengan kebutuhanmu.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/onboarding"
              data-liquid=""
              className="liquid-glass-btn-primary px-6 text-sm font-semibold"
            >
              Masuk & Mulai Pemetaan
            </Link>
            <button
              type="button"
              data-liquid=""
              onClick={activateDemoMode}
              className="liquid-glass-btn px-5 text-sm font-semibold"
            >
              Coba Akun Contoh
            </button>
          </div>
        </div>
      </div>
    )
  }

  const clusterMeta = getMajorClusterMeta(profile.study_program, profile.major_cluster)
  const stageInfo = getStageDisplay(profile.readiness_stage)
  const unyAccount = isUnyCampus(profile.university)

  async function handleLogout() {
    await signOut()
    navigate('/')
  }

  function renderNavGroups(onNavigate?: () => void) {
    return (
      <div className="space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.groupLabel}>
            <div className="flex items-center gap-2 px-3">
              <span className={`h-1.5 w-1.5 rounded-full ${group.accentDot}`} aria-hidden="true" />
              <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
                {group.groupLabel}
              </p>
            </div>
            <div className="mt-2 space-y-1.5">
              {group.items.map(({ to, label, icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  data-liquid=""
                  className={({ isActive }) =>
                    `liquid-card-interactive group relative flex min-h-[46px] items-center justify-between gap-2.5 rounded-full px-2.5 py-1.5 text-sm font-medium transition-all duration-200 ${
                      isActive
                        ? 'liquid-active-droplet font-semibold text-[var(--ink-primary)]'
                        : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]/55 hover:text-[var(--ink-primary)]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="relative z-[2] flex min-w-0 items-center gap-2.5">
                        <LiquidIcon
                          icon={icon}
                          size="xs"
                          tone={isActive ? group.tone : 'neutral'}
                        />
                        <span className="truncate">{label}</span>
                      </span>
                      {isActive && (
                        <span
                          className={`relative z-[2] mr-1.5 h-2 w-2 shrink-0 rounded-full ${group.accentDot}`}
                          aria-hidden="true"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="relative flex min-h-dvh text-[var(--ink-primary)]">
      <ScrollProgressBar />
      <LiquidAmbientBackdrop />

      {/* Sidebar Desktop Mengambang (Optical Water-Lens Control Layer) */}
      <div className="hidden w-[284px] shrink-0 p-3 pr-0 lg:block">
        <aside
          data-liquid=""
          className="liquid-glass sticky top-3 flex h-[calc(100dvh-1.5rem)] flex-col overflow-hidden rounded-[2rem]"
        >
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--border-ledger)] px-5">
            <Link
              to="/"
              className="font-display text-lg font-extrabold tracking-tight text-[var(--ink-primary)]"
            >
              <span className="bg-gradient-to-r from-[var(--prism-violet-ink)] via-[var(--prism-blue-ink)] to-[var(--prism-mint-ink)] bg-clip-text text-transparent">
                GROWDENT
              </span>
            </Link>
            <span className="liquid-badge-blue rounded-full px-2.5 py-0.5 font-mono-data text-[10px] font-semibold">
              {unyAccount ? 'UNY Pilot' : 'Multi-Kampus'}
            </span>
          </div>

          <nav aria-label="Navigasi Ruang Kerja" className="flex-1 overflow-y-auto px-3 py-4">
            {renderNavGroups()}
          </nav>

          {/* Kartu Ringkas Profil */}
          <div className="shrink-0 border-t border-[var(--border-ledger)] p-3.5">
            <div
              data-liquid=""
              className="content-surface liquid-card-interactive rounded-2xl p-3"
            >
              <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                {profile.full_name}
              </p>
              {profile.university && (
                <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--prism-blue-ink)]">
                  {profile.university}
                </p>
              )}
              <p className="mt-0.5 truncate text-xs text-[var(--ink-secondary)]">
                {profile.study_program}
              </p>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <LiquidNumber size="sm" tone="violet" className="px-2.5 text-[10px]">
                  Sem {profile.active_semester}
                </LiquidNumber>
                <span className="truncate font-mono-data text-[11px] text-[var(--ink-muted)]">
                  {clusterMeta.shortLabel}
                </span>
              </div>
            </div>

            <div className="mt-2.5 flex gap-2">
              <Link
                to="/onboarding"
                data-liquid=""
                className="liquid-glass-btn min-h-[42px] flex-1 px-3 text-xs font-semibold"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
                <span>Ubah Profil</span>
              </Link>
              <button
                type="button"
                data-liquid=""
                onClick={handleLogout}
                aria-label="Keluar dari sesi"
                className="liquid-glass-btn min-h-[42px] w-11 px-0 text-[var(--ink-secondary)] hover:text-[var(--danger-ink)]"
              >
                <LogOut className="h-4 w-4 opacity-85" aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Drawer Mobile (Liquid Glass Overlay) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi"
        >
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-[#090d16]/45 backdrop-blur-md transition-opacity"
          />
          <div
            data-liquid=""
            className="liquid-glass-popover relative z-10 m-2.5 flex w-[300px] max-w-[86vw] flex-col overflow-hidden rounded-[2rem]"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--border-ledger)] px-4">
              <Link
                to="/"
                onClick={() => setDrawerOpen(false)}
                className="font-display text-lg font-extrabold"
              >
                <span className="bg-gradient-to-r from-[var(--prism-violet-ink)] via-[var(--prism-blue-ink)] to-[var(--prism-mint-ink)] bg-clip-text text-transparent">
                  GROWDENT
                </span>
              </Link>
              <div className="flex items-center gap-1.5">
                <ThemeTogglePill compact />
                <button
                  type="button"
                  data-liquid=""
                  aria-label="Tutup navigasi"
                  onClick={() => setDrawerOpen(false)}
                  className="liquid-glass-pill flex h-11 w-11 items-center justify-center text-[var(--ink-primary)]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="border-b border-[var(--border-ledger)] px-4 py-3.5">
              <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                {profile.full_name}
              </p>
              {profile.university && (
                <p className="truncate text-[11px] font-medium text-[var(--prism-blue-ink)]">
                  {profile.university}
                </p>
              )}
              <div className="mt-1 flex items-center gap-2">
                <p className="min-w-0 truncate text-xs text-[var(--ink-secondary)]">
                  {profile.study_program}
                </p>
                <LiquidNumber size="sm" tone="violet" className="shrink-0 px-2 text-[10px]">
                  S{profile.active_semester}
                </LiquidNumber>
              </div>
              <span
                className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${stageInfo.badgeClass}`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${stageInfo.dotClass}`}
                  aria-hidden="true"
                />
                {stageInfo.label}
              </span>
            </div>

            <nav className="flex-1 overflow-y-auto p-3">
              {renderNavGroups(() => setDrawerOpen(false))}
            </nav>

            <div className="space-y-2 border-t border-[var(--border-ledger)] p-3.5">
              <Link
                to="/onboarding"
                data-liquid=""
                onClick={() => setDrawerOpen(false)}
                className="liquid-glass-btn w-full text-xs font-semibold"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ubah Profil & Pemetaan</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false)
                  void handleLogout()
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-[var(--danger-border)] bg-[var(--danger-bg)] text-xs font-semibold text-[var(--danger-ink)] backdrop-blur-md transition-transform active:scale-[0.97]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Keluar Sesi</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Area Konten Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header Mengambang (Curved Water-Lens Control Bar) */}
        <div className="sticky top-2.5 z-30 px-3 sm:px-6 lg:px-8">
          <header
            data-liquid=""
            className="liquid-glass mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 rounded-full px-2.5 sm:h-16 sm:px-4"
          >
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                data-liquid=""
                aria-label="Buka menu navigasi"
                onClick={() => setDrawerOpen(true)}
                className="liquid-glass-pill flex h-11 w-11 shrink-0 items-center justify-center text-[var(--ink-primary)] lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>

              <Link
                to="/app"
                className="font-display text-base font-extrabold tracking-tight lg:hidden"
              >
                <span className="bg-gradient-to-r from-[var(--prism-violet-ink)] via-[var(--prism-blue-ink)] to-[var(--prism-mint-ink)] bg-clip-text text-transparent">
                  GROWDENT
                </span>
              </Link>

              <div className="hidden items-center gap-2 sm:flex">
                <span
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${stageInfo.badgeClass}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${stageInfo.dotClass}`}
                    aria-hidden="true"
                  />
                  {stageInfo.label}
                </span>
                {profile.is_demo && (
                  <span className="liquid-badge-mint whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold">
                    Akun Contoh
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <ThemeTogglePill />
              <Link
                to="/app/copilot"
                data-liquid=""
                className="liquid-glass-btn-primary group min-h-[42px] whitespace-nowrap pl-1.5 pr-4 text-xs font-semibold"
              >
                <LiquidIcon icon={Bot} size="xs" tone="mint" />
                <span>Tanya AI</span>
              </Link>
              <Link
                to="/metodologi"
                className="hidden whitespace-nowrap px-2 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--prism-violet-ink)] md:inline"
              >
                Metodologi
              </Link>
            </div>
          </header>
        </div>

        {/* Underlying Calm Content Area */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-8 pt-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>

        {/* Footer dengan ruang aman di atas Floating Bottom Dock mobile */}
        <footer className="mt-auto border-t border-[var(--border-ledger)] bg-[var(--surface-content)] px-4 pb-28 pt-5 text-xs text-[var(--ink-secondary)] backdrop-blur-md sm:px-6 lg:pb-5">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="leading-relaxed">
              <strong className="font-semibold text-[var(--ink-primary)]">
                Catatan Perwalian:
              </strong>{' '}
              Rencana KRS di Growdent bersifat persiapan awal dan tetap perlu persetujuan Dosen
              Pembimbing Akademik (DPA).
            </p>
            <div className="flex shrink-0 items-center gap-4">
              <Link
                to="/metodologi"
                className="font-medium text-[var(--ink-secondary)] underline hover:text-[var(--prism-violet-ink)]"
              >
                Metodologi Teknis
              </Link>
              {unyAccount ? (
                <a
                  href="https://akademik.uny.ac.id/id/pembelajaran-dan-kurikulum"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[var(--prism-violet-ink)] underline"
                >
                  akademik.uny.ac.id
                </a>
              ) : (
                <Link to="/panduan" className="font-medium text-[var(--prism-violet-ink)] underline">
                  Panduan Penggunaan
                </Link>
              )}
            </div>
          </div>
        </footer>
      </div>

      {/* Floating Water-Lens Mobile Dock */}
      <FloatingMobileDock />
    </div>
  )
}