import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Compass,
  FileText,
  GitBranch,
  LogOut,
  Menu,
  SlidersHorizontal,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import { getMajorClusterMeta } from '../../lib/algorithms/majorCluster'
import { formatReadinessLabel } from '../../lib/algorithms/profile'

const NAV_ITEMS = [
  { to: '/app', label: 'Ikhtisar Vektor St', icon: Compass, end: true },
  { to: '/app/krs', label: 'Smart KRS & DAG', icon: GitBranch, end: false },
  { to: '/app/roadmap', label: 'Hidden Curriculum', icon: BookOpen, end: false },
  { to: '/app/lomba', label: 'Radar Lomba', icon: Trophy, end: false },
  { to: '/app/tim', label: 'Team Board Linjur', icon: Users, end: false },
  { to: '/app/copilot', label: 'AI Campus Copilot', icon: FileText, end: false },
] as const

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
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-6">
        <div className="ledger-panel max-w-md p-6 text-center">
          <p className="font-mono-data text-sm text-[var(--forest-700)]">MEMUAT RUANG KERJA...</p>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]">
            Menyelaraskan profil mahasiswa dan status kurikulum aktif.
          </p>
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-6">
        <div className="ledger-panel max-w-lg p-8">
          <h1 className="text-2xl font-bold text-[var(--ink-primary)]">
            Profil Mahasiswa Belum Dikalibrasi
          </h1>
          <p className="mt-3 text-[var(--ink-secondary)]">
            Mulai dengan kalibrasi bekal sekolah, rumpun jurusan, dan target peran pada Modul 1,
            atau masuk langsung menggunakan data contoh Pendidikan Teknik Mekatronika UNY.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/onboarding"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[var(--forest-700)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--forest-800)]"
            >
              Kalibrasi Profil Sekarang
            </Link>
            <button
              type="button"
              onClick={activateDemoMode}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--border-strong)] bg-white px-5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              Aktifkan Mode Demo Juri
            </button>
          </div>
        </div>
      </div>
    )
  }

  const clusterMeta = getMajorClusterMeta(profile.study_program, profile.major_cluster)

  async function handleLogout() {
    await signOut()
    navigate('/')
  }

  return (
    <div className="flex min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Sidebar Desktop */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--border-ledger)] bg-white lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-ledger)] px-5">
          <Link to="/" className="font-display text-lg font-extrabold tracking-tight text-[var(--forest-700)]">
            GROWDENT
          </Link>
          <span className="font-mono-data rounded border border-[var(--border-ledger)] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs text-[var(--ink-secondary)]">
            UNY Pilot
          </span>
        </div>

        <nav aria-label="Navigasi Ruang Kerja" className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--forest-100)] font-semibold text-[var(--forest-800)]'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-[var(--border-ledger)] p-4">
          <div className="rounded-lg border border-[var(--border-ledger)] bg-[var(--bg-canvas)] p-3">
            <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
              {profile.full_name}
            </p>
            <p className="mt-0.5 truncate text-xs text-[var(--ink-secondary)]">
              {profile.study_program}
            </p>
            <div className="mt-2 flex items-center justify-between font-mono-data text-[11px] text-[var(--forest-700)]">
              <span>Sem {profile.active_semester}</span>
              <span className="truncate">{clusterMeta.shortLabel}</span>
            </div>
          </div>

          <div className="mt-3 flex gap-2">
            <Link
              to="/onboarding"
              className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-ledger)] bg-white px-3 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Kalibrasi
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar dari sesi"
              className="flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--border-ledger)] bg-white px-3 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger-ink)]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Drawer Mobile */}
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
            className="fixed inset-0 bg-black/40"
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[var(--border-strong)] bg-white">
            <div className="flex h-16 items-center justify-between border-b border-[var(--border-ledger)] px-4">
              <Link
                to="/"
                onClick={() => setDrawerOpen(false)}
                className="font-display text-lg font-extrabold text-[var(--forest-700)]"
              >
                GROWDENT
              </Link>
              <button
                type="button"
                aria-label="Tutup navigasi"
                onClick={() => setDrawerOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="border-b border-[var(--border-ledger)] bg-[var(--bg-canvas)] px-4 py-3">
              <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                {profile.full_name}
              </p>
              <p className="truncate text-xs text-[var(--ink-secondary)]">
                {profile.study_program} · Sem {profile.active_semester}
              </p>
              <span className="mt-2 inline-block font-mono-data rounded border border-[var(--forest-border)] bg-[var(--forest-100)] px-2 py-0.5 text-[11px] font-medium text-[var(--forest-800)]">
                {formatReadinessLabel(profile.readiness_stage)}
              </span>
            </div>

            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setDrawerOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-[44px] items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                      isActive
                        ? 'bg-[var(--forest-100)] font-semibold text-[var(--forest-800)]'
                        : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>

            <div className="space-y-2 border-t border-[var(--border-ledger)] p-4">
              <Link
                to="/onboarding"
                onClick={() => setDrawerOpen(false)}
                className="flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[var(--border-strong)] text-sm font-medium text-[var(--ink-primary)]"
              >
                Ubah Kalibrasi Profil
              </Link>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false)
                  void handleLogout()
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-ledger)] text-xs font-medium text-[var(--danger-ink)] hover:bg-[var(--danger-bg)]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Keluar Sesi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Area Konten Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-[var(--border-ledger)] bg-white/95 px-3 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              aria-label="Buka menu navigasi"
              onClick={() => setDrawerOpen(true)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--border-ledger)] text-[var(--ink-primary)] lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <Link
              to="/app"
              className="font-display text-base font-extrabold tracking-tight text-[var(--forest-700)] lg:hidden"
            >
              GROWDENT
            </Link>

            {/* Badge tahap kesiapan tampil pada >= 640px agar header mobile 390px lega */}
            <div className="hidden items-center gap-2 text-xs sm:flex sm:text-sm">
              <span className="font-mono-data whitespace-nowrap rounded border border-[var(--forest-border)] bg-[var(--forest-100)] px-2.5 py-1 font-medium text-[var(--forest-800)]">
                {formatReadinessLabel(profile.readiness_stage)}
              </span>
              {profile.is_demo && (
                <span className="font-mono-data whitespace-nowrap rounded border border-[var(--ochre-border)] bg-[var(--ochre-100)] px-2.5 py-1 font-medium text-[var(--ochre-ink)]">
                  Mode Demo Juri
                </span>
              )}
            </div>
          </div>

          <Link
            to="/metodologi"
            className="shrink-0 whitespace-nowrap text-xs font-medium text-[var(--ink-secondary)] underline decoration-[var(--border-strong)] hover:text-[var(--forest-700)] sm:text-sm"
          >
            <span className="sm:hidden">Metodologi</span>
            <span className="hidden sm:inline">Metodologi & Sumber UNY</span>
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>

        <footer className="border-t border-[var(--border-ledger)] bg-white px-4 py-4 text-xs text-[var(--ink-secondary)] sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <p>
              <strong className="text-[var(--ink-primary)]">Academic Governance Guardrail:</strong>{' '}
              Rekomendasi Perencanaan Awal. Wajib dikonsultasikan dan disetujui oleh Dosen Pembimbing
              Akademik (DPA).
            </p>
            <a
              href="https://akademik.uny.ac.id/id/pembelajaran-dan-kurikulum"
              target="_blank"
              rel="noreferrer"
              className="shrink-0 font-medium text-[var(--forest-700)] underline"
            >
              Sumber: akademik.uny.ac.id
            </a>
          </div>
        </footer>
      </div>
    </div>
  )
}