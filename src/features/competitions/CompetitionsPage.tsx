import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Calendar, ExternalLink, Filter, ShieldAlert, Trophy, Users } from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import { buildGoogleCalendarUrl } from '../../lib/calendar'
import { computeCompetitionMScore } from '../../lib/algorithms/growth'
import { MEKATRONIKA_COURSES } from '../krs/curriculumData'
import { COMPETITIONS_CATALOG } from '../growthData'
import type { TeamRole } from '../../types/growdent'

const ROLE_LABELS: Record<TeamRole, string> = {
  HACKER: 'Builder / Hacker (Teknis & Purwarupa)',
  RESEARCHER: 'Researcher / Data Analyst (Ilmiah)',
  DESIGNER: 'Designer / UX (Antarmuka & Visual)',
  HUSTLER: 'Hustler / Pitcher (Bisnis & Manajemen)',
}

function getTierMeta(tier: 1 | 2 | 3) {
  if (tier === 1) {
    return {
      label: 'Klasemen 1 · Belmawa/Puspresnas (1.3x)',
      badgeClass: 'border-[var(--ochre-border)] bg-[var(--ochre-100)] text-[var(--ochre-ink)]',
    }
  }
  if (tier === 2) {
    return {
      label: 'Klasemen 2 · Internasional (1.2x)',
      badgeClass: 'border-[var(--forest-border)] bg-[var(--forest-100)] text-[var(--forest-800)]',
    }
  }
  return {
    label: 'Klasemen 3 · Nasional/Komunitas (1.0x)',
    badgeClass: 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]',
  }
}

export function CompetitionsPage() {
  const { profile } = useProfile()
  const [selectedRole, setSelectedRole] = useState<TeamRole>('HACKER')
  const [tierFilter, setTierFilter] = useState<'ALL' | 1 | 2 | 3>('ALL')
  const [showFilteredOut, setShowFilteredOut] = useState(true)

  const studentTags = useMemo(() => {
    try {
      const raw = localStorage.getItem('growdent_krs_state_v1')
      if (!raw) return ['iot', 'mikrokontroler', 'riset', 'ai-ml', 'cloud']
      const parsed = JSON.parse(raw) as { passedCodes?: string[]; plannedCodes?: string[] }
      const set = new Set([...(parsed.passedCodes ?? []), ...(parsed.plannedCodes ?? [])])
      const tags = MEKATRONIKA_COURSES.filter((c) => set.has(c.course_code)).flatMap(
        (c) => c.competency_tags,
      )
      return tags.length > 0 ? tags : ['iot', 'mikrokontroler', 'riset', 'ai-ml']
    } catch {
      return ['iot', 'mikrokontroler', 'riset', 'ai-ml']
    }
  }, [])

  const scoredCompetitions = useMemo(() => {
    if (!profile) return []
    const evaluated = COMPETITIONS_CATALOG.map((competition) =>
      computeCompetitionMScore({
        competition,
        profile,
        studentRole: selectedRole,
        studentTags,
      }),
    )

    return evaluated
      .filter((item) => (tierFilter === 'ALL' ? true : item.competition.tier === tierFilter))
      .filter((item) => (showFilteredOut ? true : item.eligible))
      .sort((a, b) => b.mScore - a.mScore)
  }, [profile, selectedRole, studentTags, tierFilter, showFilteredOut])

  if (!profile) return null

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
          MODUL 4 · RADAR LOMBA 3 KLASEMEN & LINJUR MATCHMAKER
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[var(--ink-primary)]">
          Rekomendasi Kompetisi Berbasis M_score
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          Menyaring kompetisi berdasarkan peran fungsional (lintas jurusan), bobot klasemen
          rekognisi kampus, dan Hard Constraint Filter.
        </p>
      </div>

      {/* Panel Filter Peran & Klasemen */}
      <section className="ledger-panel grid gap-4 p-4 sm:p-5 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-5">
          <label htmlFor="roleSelect" className="block text-xs font-semibold text-[var(--ink-primary)]">
            Peran Fungsional Anda di Tim Lomba
          </label>
          <select
            id="roleSelect"
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value as TeamRole)}
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm text-[var(--ink-primary)]"
          >
            {(Object.keys(ROLE_LABELS) as TeamRole[]).map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-4">
          <label htmlFor="tierSelect" className="block text-xs font-semibold text-[var(--ink-primary)]">
            Filter Klasemen Prioritas
          </label>
          <select
            id="tierSelect"
            value={String(tierFilter)}
            onChange={(e) =>
              setTierFilter(e.target.value === 'ALL' ? 'ALL' : (Number(e.target.value) as 1 | 2 | 3))
            }
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm text-[var(--ink-primary)]"
          >
            <option value="ALL">Semua Klasemen (Diurutkan M_score)</option>
            <option value="1">Klasemen 1: Belmawa & Puspresnas (1.3x)</option>
            <option value="2">Klasemen 2: Internasional (1.2x)</option>
            <option value="3">Klasemen 3: Nasional & Komunitas (1.0x)</option>
          </select>
        </div>

        <div className="flex items-center lg:col-span-3">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={showFilteredOut}
              onChange={(e) => setShowFilteredOut(e.target.checked)}
              className="h-4 w-4 accent-[var(--forest-700)]"
            />
            <span>Tampilkan yang tersaring Hard Filter</span>
          </label>
        </div>
      </section>

      {/* Daftar Kartu Lomba */}
      {scoredCompetitions.length === 0 ? (
        <div className="ledger-panel p-8 text-center text-sm text-[var(--ink-secondary)]">
          <Filter className="mx-auto h-6 w-6 text-[var(--ink-muted)]" aria-hidden="true" />
          <p className="mt-2">Tidak ada kompetisi yang cocok dengan kombinasi filter saat ini.</p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {scoredCompetitions.map((item) => {
            const { competition: comp, eligible, rejectReasons, mScore, matchPercentage, breakdown } = item
            const tierMeta = getTierMeta(comp.tier)
            const deadlineDate = new Date(comp.registration_deadline).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })

            const calUrl = buildGoogleCalendarUrl({
              title: `Tenggat Pendaftaran: ${comp.title}`,
              details: `Penyelenggara: ${comp.organizer}\nLuaran Wajib: ${comp.guidebook_summary.luaran_wajib}\nPanduan: ${comp.guidebook_url}`,
              location: 'Daring / Portal Kompetisi',
              startIso: comp.registration_deadline,
            })

            return (
              <article
                key={comp.id}
                className={`ledger-panel flex flex-col justify-between p-5 ${
                  !eligible ? 'border-[var(--danger-border)] bg-[var(--danger-bg)]/40 opacity-85' : ''
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`font-mono-data rounded border px-2 py-0.5 text-[11px] font-semibold ${tierMeta.badgeClass}`}>
                      {tierMeta.label}
                    </span>
                    {eligible ? (
                      <span className="font-mono-data text-xs font-bold text-[var(--forest-700)]">
                        M_score {mScore.toFixed(3)} ({matchPercentage}%)
                      </span>
                    ) : (
                      <span className="font-mono-data rounded bg-[var(--danger-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--danger-ink)]">
                        GUGUR HARD FILTER (0.000)
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-[var(--ink-primary)]">{comp.title}</h2>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        {comp.organizer} · Tenggat: <strong className="font-mono-data">{deadlineDate}</strong>
                      </p>
                    </div>
                    <Trophy className="h-5 w-5 shrink-0 text-[var(--ochre-600)]" aria-hidden="true" />
                  </div>

                  {!eligible && (
                    <div className="mt-3 flex items-start gap-2 rounded-lg border border-[var(--danger-border)] bg-white p-3 text-xs text-[var(--danger-ink)]">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">Ditolak Hard Constraint Filter:</p>
                        <ul className="mt-0.5 list-disc pl-4">
                          {rejectReasons.map((r) => (
                            <li key={r}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {/* Ringkasan Panduan Bersih */}
                  <dl className="mt-4 space-y-1.5 border-t border-[var(--border-ledger)] pt-3 text-xs">
                    <div className="flex gap-2">
                      <dt className="w-28 shrink-0 font-semibold text-[var(--ink-primary)]">Komposisi Tim</dt>
                      <dd className="text-[var(--ink-secondary)]">{comp.guidebook_summary.komposisi_tim}</dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-28 shrink-0 font-semibold text-[var(--ink-primary)]">Luaran Wajib</dt>
                      <dd className="text-[var(--ink-secondary)]">{comp.guidebook_summary.luaran_wajib}</dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-28 shrink-0 font-semibold text-[var(--ink-primary)]">Rekognisi</dt>
                      <dd className="text-[var(--ink-secondary)]">{comp.guidebook_summary.konversi_sks}</dd>
                    </div>
                  </dl>

                  {/* Transparansi Skor M_score */}
                  <div className="mt-3 flex flex-wrap gap-2 font-mono-data text-[11px] text-[var(--ink-muted)]">
                    <span className="rounded bg-[var(--bg-canvas)] px-2 py-0.5 border border-[var(--border-ledger)]">
                      B_klasemen: {breakdown.bKlasemen}x
                    </span>
                    <span className="rounded bg-[var(--bg-canvas)] px-2 py-0.5 border border-[var(--border-ledger)]">
                      Sim_KRS_Role: {breakdown.simKrsRole}
                    </span>
                    <span className="rounded bg-[var(--bg-canvas)] px-2 py-0.5 border border-[var(--border-ledger)]">
                      {comp.requires_cross_major ? 'Bonus Linjur Aktif (1.0)' : 'Linjur Opsional (0.5)'}
                    </span>
                  </div>
                </div>

                {/* Tombol Aksi */}
                <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--border-ledger)] pt-4">
                  {eligible && (
                    <Link
                      to={`/app/tim?lomba=${encodeURIComponent(comp.id)}`}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--forest-700)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--forest-800)]"
                    >
                      <Users className="h-4 w-4" aria-hidden="true" />
                      Cari Rekan Tim Linjur
                    </Link>
                  )}
                  <a
                    href={calUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    <Calendar className="h-4 w-4 text-[var(--forest-700)]" aria-hidden="true" />
                    Sync Kalender
                  </a>
                  <a
                    href={comp.guidebook_url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Buka panduan resmi ${comp.title}`}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg border border-[var(--border-ledger)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--forest-700)]"
                  >
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    Portal
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}