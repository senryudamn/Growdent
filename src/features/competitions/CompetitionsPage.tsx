import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Calendar,
  Database,
  ExternalLink,
  Filter,
  Globe,
  RefreshCw,
  ShieldAlert,
  Trophy,
  Users,
} from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import { supabase } from '../../lib/supabase'
import { buildGoogleCalendarUrl } from '../../lib/calendar'
import {
  formatOutputRoleLabel,
  getDefaultRoleForMajor,
  getMajorClusterMeta,
  resolveMajorCluster,
} from '../../lib/algorithms/majorCluster'
import { readActiveKrsContext } from '../../lib/algorithms/roadmapGenerator'
import {
  computeCompetitionMScore,
  type CompetitionCategory,
  type CompetitionItem,
  type MediaSourceItem,
} from '../../lib/algorithms/growth'
import { COMPETITIONS_CATALOG } from '../growthData'
import type { LearningStyle, TeamRole } from '../../types/growdent'

const ROLE_LABELS: Record<TeamRole, string> = {
  HUSTLER: 'Strategis Bisnis / Pitcher (Manajemen & Komunikasi)',
  RESEARCHER: 'Peneliti / Penulis Ilmiah (Riset, Esai & KTI)',
  DESIGNER: 'Kreator Visual / UX (Desain, Video & Media)',
  HACKER: 'Eksekutor Teknis / Builder (Coding & Purwarupa)',
}

const CATEGORY_LABELS: Record<CompetitionCategory, string> = {
  BISNIS: 'Bisnis & Manajemen',
  RISET_ESAI: 'KTI, Esai & Riset',
  PENDIDIKAN_SOSIAL: 'Pendidikan & Sosial',
  KREATIF_DESAIN: 'Kreatif, Video & Desain',
  TEKNOLOGI: 'Teknologi & IoT',
}

const VALID_ROLES = new Set<TeamRole>(['HACKER', 'RESEARCHER', 'DESIGNER', 'HUSTLER'])
const VALID_STYLES = new Set<LearningStyle>(['VISUAL', 'AUDITORI', 'KINESTETIK', 'READING'])

interface SupabaseCompetitionRow {
  id: string
  title: string
  organizer: string | null
  tier: number | null
  tier_weight: number | null
  min_semester: number | null
  max_semester: number | null
  requires_cross_major: boolean | null
  locked_majors: string[] | null
  required_roles: string[] | null
  relevant_tags: string[] | null
  preferred_styles: string[] | null
  registration_deadline: string | null
  deadline_label: string | null
  guidebook_summary: Partial<CompetitionItem['guidebook_summary']> | null
  guidebook_url: string | null
  media_sources: MediaSourceItem[] | null
  last_synced_at: string | null
}

function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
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

function getPlatformBadgeStyle(platform: string): string {
  const key = platform.toLowerCase()
  if (key.includes('resmi')) {
    return 'border-[var(--forest-border)] bg-[var(--forest-100)] text-[var(--forest-800)] hover:bg-[var(--forest-700)] hover:text-white'
  }
  if (key.includes('instagram') || key.includes('tiktok')) {
    return 'border-[var(--ochre-border)] bg-[var(--ochre-100)] text-[var(--ochre-ink)] hover:border-[var(--ochre-600)]'
  }
  return 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:border-[var(--forest-700)]'
}

function mapRowToCompetition(row: SupabaseCompetitionRow): CompetitionItem {
  const tierNum = row.tier === 1 || row.tier === 2 || row.tier === 3 ? row.tier : 3
  const tierWeight = Number(row.tier_weight) || (tierNum === 1 ? 1.3 : tierNum === 2 ? 1.2 : 1.0)
  const roles = (row.required_roles ?? []).filter((r): r is TeamRole =>
    VALID_ROLES.has(r as TeamRole),
  )
  const styles = (row.preferred_styles ?? []).filter((s): s is LearningStyle =>
    VALID_STYLES.has(s as LearningStyle),
  )
  const rawSources = Array.isArray(row.media_sources) ? row.media_sources : []
  const fallbackUrl = row.guidebook_url?.trim() || rawSources[0]?.url || 'https://akademik.uny.ac.id'

  return {
    id: String(row.id),
    title: row.title,
    organizer: row.organizer?.trim() || 'Penyelenggara Terlampir',
    tier: tierNum,
    tier_weight: tierWeight,
    min_semester: Number(row.min_semester) || 1,
    max_semester: Number(row.max_semester) || 8,
    requires_cross_major: Boolean(row.requires_cross_major),
    locked_majors: Array.isArray(row.locked_majors) ? row.locked_majors : [],
    required_roles: roles.length > 0 ? roles : ['HACKER', 'RESEARCHER', 'DESIGNER', 'HUSTLER'],
    relevant_tags: Array.isArray(row.relevant_tags) ? row.relevant_tags : ['lomba', 'mahasiswa'],
    preferred_styles: styles.length > 0 ? styles : ['KINESTETIK', 'VISUAL', 'READING'],
    registration_deadline: row.registration_deadline,
    deadline_label: row.deadline_label?.trim() || undefined,
    guidebook_summary: {
      tema:
        row.guidebook_summary?.tema ||
        'Kompetisi mahasiswa tingkat nasional atau internasional terverifikasi sumber media.',
      luaran_wajib:
        row.guidebook_summary?.luaran_wajib || 'Lihat panduan resmi pada tautan sumber media.',
      komposisi_tim:
        row.guidebook_summary?.komposisi_tim || 'Cek syarat anggota tim pada tautan sumber.',
      konversi_sks:
        row.guidebook_summary?.konversi_sks ||
        (tierNum === 1
          ? 'Prioritas rekognisi prestasi kampus (Klasemen 1).'
          : 'Mendukung portofolio prestasi dan SKPI.'),
    },
    guidebook_url: fallbackUrl,
    media_sources:
      rawSources.length > 0
        ? rawSources
        : [{ platform: 'Web', label: 'Sumber Utama', url: fallbackUrl }],
    source_origin: 'supabase_live',
    last_synced_at: row.last_synced_at ?? undefined,
  }
}

function resolveMediaSources(comp: CompetitionItem): MediaSourceItem[] {
  if (comp.media_sources && comp.media_sources.length > 0) {
    return comp.media_sources
  }
  return [
    {
      platform: comp.tier === 1 ? 'Web Resmi' : 'Portal Lomba',
      label: comp.organizer,
      url: comp.guidebook_url,
    },
  ]
}

function formatDeadlineDisplay(comp: CompetitionItem): { text: string; hasExactDate: boolean } {
  if (comp.registration_deadline) {
    const dt = new Date(comp.registration_deadline)
    if (!Number.isNaN(dt.getTime())) {
      return {
        text: dt.toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        hasExactDate: true,
      }
    }
  }
  return {
    text: comp.deadline_label || 'Cek tenggat pada poster sumber',
    hasExactDate: false,
  }
}

export function CompetitionsPage() {
  const { profile } = useProfile()
  const studyProgram = profile?.study_program ?? ''
  const cluster = useMemo(
    () => resolveMajorCluster(studyProgram, profile?.major_cluster),
    [studyProgram, profile?.major_cluster],
  )
  const clusterMeta = useMemo(
    () => getMajorClusterMeta(studyProgram, cluster),
    [studyProgram, cluster],
  )
  const activeKrsContext = useMemo(() => readActiveKrsContext(studyProgram), [studyProgram])

  const [selectedRole, setSelectedRole] = useState<TeamRole>(() =>
    getDefaultRoleForMajor(studyProgram, cluster, profile?.target_output_role),
  )
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | CompetitionCategory>('ALL')
  const [tierFilter, setTierFilter] = useState<'ALL' | 1 | 2 | 3>('ALL')
  const [originFilter, setOriginFilter] = useState<'ALL' | 'LIVE' | 'CURATED'>('ALL')
  const [showFilteredOut, setShowFilteredOut] = useState(true)

  const [liveItems, setLiveItems] = useState<CompetitionItem[]>([])
  const [loadingLive, setLoadingLive] = useState<boolean>(Boolean(supabase))
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  // Sinkronkan peran default tiap kali prodi, rumpun, atau target peran berubah di profil
  useEffect(() => {
    setSelectedRole(getDefaultRoleForMajor(studyProgram, cluster, profile?.target_output_role))
  }, [studyProgram, cluster, profile?.target_output_role])

  useEffect(() => {
    if (!supabase) {
      setLoadingLive(false)
      return
    }
    let mounted = true
    async function loadLiveCompetitions() {
      setLoadingLive(true)
      setFetchError(null)
      try {
        const { data, error } = await supabase!
          .from('competitions')
          .select(
            'id, title, organizer, tier, tier_weight, min_semester, max_semester, requires_cross_major, locked_majors, required_roles, relevant_tags, preferred_styles, registration_deadline, deadline_label, guidebook_summary, guidebook_url, media_sources, last_synced_at',
          )
          .eq('is_active', true)
          .order('tier', { ascending: true })
          .order('last_synced_at', { ascending: false })
          .limit(40)

        if (!mounted) return
        if (error) {
          setFetchError(
            `Gagal memuat katalog live Supabase (${error.message}). Menampilkan katalog referensi.`,
          )
          setLiveItems([])
          return
        }
        const mapped = ((data ?? []) as SupabaseCompetitionRow[]).map(mapRowToCompetition)
        setLiveItems(mapped)
      } catch (err) {
        if (!mounted) return
        setFetchError(
          err instanceof Error
            ? `${err.message}. Menampilkan katalog referensi.`
            : 'Koneksi Supabase terganggu. Menampilkan katalog referensi.',
        )
      } finally {
        if (mounted) setLoadingLive(false)
      }
    }
    void loadLiveCompetitions()
    return () => {
      mounted = false
    }
  }, [reloadTick])

  const studentTags = useMemo(() => {
    if (activeKrsContext && activeKrsContext.tags.length > 0) {
      return [...new Set([...activeKrsContext.tags, ...clusterMeta.defaultTags])]
    }
    return clusterMeta.defaultTags
  }, [activeKrsContext, clusterMeta.defaultTags])

  const combinedCatalog = useMemo(() => {
    const curatedTagged: CompetitionItem[] = COMPETITIONS_CATALOG.map((c) => ({
      ...c,
      source_origin: 'curated',
    }))

    if (originFilter === 'LIVE') return liveItems
    if (originFilter === 'CURATED') return curatedTagged

    const seenTitle = new Set(liveItems.map((i) => normalizeTitleKey(i.title)))
    const merged = [...liveItems]
    for (const item of curatedTagged) {
      if (!seenTitle.has(normalizeTitleKey(item.title))) {
        merged.push(item)
      }
    }
    return merged
  }, [liveItems, originFilter])

  const scoredCompetitions = useMemo(() => {
    if (!profile) return []
    const evaluated = combinedCatalog.map((competition) =>
      computeCompetitionMScore({
        competition,
        profile,
        studentRole: selectedRole,
        studentTags,
      }),
    )

    return evaluated
      .filter((item) => (categoryFilter === 'ALL' ? true : item.category === categoryFilter))
      .filter((item) => (tierFilter === 'ALL' ? true : item.competition.tier === tierFilter))
      .filter((item) => (showFilteredOut ? true : item.eligible))
      .sort((a, b) => {
        if (b.mScore !== a.mScore) return b.mScore - a.mScore
        const aSources = a.competition.media_sources?.length ?? 1
        const bSources = b.competition.media_sources?.length ?? 1
        return bSources - aSources
      })
  }, [
    combinedCatalog,
    profile,
    selectedRole,
    studentTags,
    categoryFilter,
    tierFilter,
    showFilteredOut,
  ])

  if (!profile) return null

  const krsSyncedTagsCount = activeKrsContext?.tags.length ?? 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
            MODUL 4 · RADAR LOMBA LINTAS JURUSAN · {clusterMeta.label.toUpperCase()}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[var(--ink-primary)]">
            Rekomendasi Kompetisi Berbasis M_score
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Dikalibrasi untuk <strong>{profile.study_program}</strong> (Target:{' '}
            <strong>{formatOutputRoleLabel(profile.target_output_role)}</strong>) dengan agregasi
            lomba lintas media tanpa duplikat dan Hard Constraint Filter.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--forest-border)] bg-[var(--forest-100)] px-3 font-mono-data text-xs font-semibold text-[var(--forest-800)]">
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            {loadingLive ? 'Menyinkronkan...' : `${liveItems.length} Live DB`}
          </span>
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            disabled={loadingLive}
            aria-label="Muat ulang daftar lomba dari Supabase"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingLive ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Segarkan
          </button>
        </div>
      </div>

      {fetchError && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--ochre-border)] bg-[var(--ochre-100)] px-4 py-3 text-xs font-medium text-[var(--ochre-ink)]"
        >
          {fetchError}
        </div>
      )}

      {/* Panel Filter Lintas Jurusan */}
      <section className="ledger-panel grid gap-4 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-12 lg:items-end">
        <div className="sm:col-span-2 lg:col-span-4">
          <label htmlFor="roleSelect" className="block text-xs font-semibold text-[var(--ink-primary)]">
            Peran Anda di Tim Lomba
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

        <div className="lg:col-span-3">
          <label htmlFor="categorySelect" className="block text-xs font-semibold text-[var(--ink-primary)]">
            Bidang Kompetisi
          </label>
          <select
            id="categorySelect"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | CompetitionCategory)}
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm text-[var(--ink-primary)]"
          >
            <option value="ALL">Semua Bidang</option>
            {(Object.keys(CATEGORY_LABELS) as CompetitionCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="tierSelect" className="block text-xs font-semibold text-[var(--ink-primary)]">
            Klasemen
          </label>
          <select
            id="tierSelect"
            value={String(tierFilter)}
            onChange={(e) =>
              setTierFilter(e.target.value === 'ALL' ? 'ALL' : (Number(e.target.value) as 1 | 2 | 3))
            }
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm text-[var(--ink-primary)]"
          >
            <option value="ALL">Semua</option>
            <option value="1">Klasemen 1 (1.3x)</option>
            <option value="2">Klasemen 2 (1.2x)</option>
            <option value="3">Klasemen 3 (1.0x)</option>
          </select>
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="originSelect" className="block text-xs font-semibold text-[var(--ink-primary)]">
            Sumber Katalog
          </label>
          <select
            id="originSelect"
            value={originFilter}
            onChange={(e) => setOriginFilter(e.target.value as 'ALL' | 'LIVE' | 'CURATED')}
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm text-[var(--ink-primary)]"
          >
            <option value="ALL">Semua (Live + Kurasi)</option>
            <option value="LIVE">Otomatis Live DB</option>
            <option value="CURATED">Kurasi Referensi</option>
          </select>
        </div>

        <div className="flex flex-col gap-2 border-t border-[var(--border-ledger)] pt-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between lg:col-span-12">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={showFilteredOut}
              onChange={(e) => setShowFilteredOut(e.target.checked)}
              className="h-4 w-4 accent-[var(--forest-700)]"
            />
            <span>
              Tampilkan kompetisi yang gugur oleh Hard Constraint Filter (batas semester/prodi)
            </span>
          </label>

          <p className="font-mono-data text-[11px] text-[var(--ink-muted)]">
            {krsSyncedTagsCount > 0
              ? `Sinkron KRS aktif (${krsSyncedTagsCount} tag matkul + rumpun ${clusterMeta.shortLabel})`
              : `Tag bawaan rumpun ${clusterMeta.shortLabel} (${studentTags.length} tag)`}
          </p>
        </div>
      </section>

      {loadingLive && scoredCompetitions.length === 0 ? (
        <div className="ledger-panel p-8 text-center font-mono-data text-xs text-[var(--forest-700)]">
          MEMUAT KATALOG LOMBA MULTI-MEDIA DARI SUPABASE...
        </div>
      ) : scoredCompetitions.length === 0 ? (
        <div className="ledger-panel p-8 text-center text-sm text-[var(--ink-secondary)]">
          <Filter className="mx-auto h-6 w-6 text-[var(--ink-muted)]" aria-hidden="true" />
          <p className="mt-2">Tidak ada kompetisi yang cocok dengan kombinasi filter saat ini.</p>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('ALL')
              setTierFilter('ALL')
              setOriginFilter('ALL')
              setShowFilteredOut(true)
            }}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-lg border border-[var(--border-strong)] bg-white px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          >
            Reset Semua Filter
          </button>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {scoredCompetitions.map((item) => {
            const {
              competition: comp,
              category,
              eligible,
              rejectReasons,
              mScore,
              matchPercentage,
              breakdown,
            } = item
            const tierMeta = getTierMeta(comp.tier)
            const deadlineInfo = formatDeadlineDisplay(comp)
            const mediaSources = resolveMediaSources(comp)

            const calUrl =
              deadlineInfo.hasExactDate && comp.registration_deadline
                ? buildGoogleCalendarUrl({
                    title: `Tenggat Pendaftaran: ${comp.title}`,
                    details: `Penyelenggara: ${comp.organizer}\nLuaran Wajib: ${comp.guidebook_summary.luaran_wajib}\nSumber: ${comp.guidebook_url}`,
                    location: 'Daring / Portal Kompetisi',
                    startIso: comp.registration_deadline,
                  })
                : null

            return (
              <article
                key={comp.id}
                className={`ledger-panel flex flex-col justify-between p-5 ${
                  !eligible ? 'border-[var(--danger-border)] bg-[var(--danger-bg)]/40 opacity-85' : ''
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-mono-data rounded border px-2 py-0.5 text-[11px] font-semibold ${tierMeta.badgeClass}`}
                      >
                        {tierMeta.label}
                      </span>
                      <span className="font-mono-data rounded border border-[var(--border-ledger)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                        {CATEGORY_LABELS[category]}
                      </span>
                      {comp.source_origin === 'supabase_live' && (
                        <span className="font-mono-data rounded border border-[var(--forest-border)] bg-white px-2 py-0.5 text-[10px] font-semibold text-[var(--forest-700)]">
                          AUTO-SYNC
                        </span>
                      )}
                    </div>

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
                        {comp.organizer} · Tenggat:{' '}
                        <strong className="font-mono-data">{deadlineInfo.text}</strong>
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

                  <dl className="mt-4 space-y-1.5 border-t border-[var(--border-ledger)] pt-3 text-xs">
                    <div className="flex gap-2">
                      <dt className="w-28 shrink-0 font-semibold text-[var(--ink-primary)]">Tema</dt>
                      <dd className="text-[var(--ink-secondary)]">{comp.guidebook_summary.tema}</dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-28 shrink-0 font-semibold text-[var(--ink-primary)]">
                        Komposisi Tim
                      </dt>
                      <dd className="text-[var(--ink-secondary)]">
                        {comp.guidebook_summary.komposisi_tim}
                      </dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-28 shrink-0 font-semibold text-[var(--ink-primary)]">
                        Luaran Wajib
                      </dt>
                      <dd className="text-[var(--ink-secondary)]">
                        {comp.guidebook_summary.luaran_wajib}
                      </dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-28 shrink-0 font-semibold text-[var(--ink-primary)]">
                        Rekognisi
                      </dt>
                      <dd className="text-[var(--ink-secondary)]">
                        {comp.guidebook_summary.konversi_sks}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex flex-wrap gap-2 font-mono-data text-[11px] text-[var(--ink-muted)]">
                    <span className="rounded border border-[var(--border-ledger)] bg-[var(--bg-canvas)] px-2 py-0.5">
                      B_klasemen: {breakdown.bKlasemen}x
                    </span>
                    <span className="rounded border border-[var(--border-ledger)] bg-[var(--bg-canvas)] px-2 py-0.5">
                      Sim_KRS_Role: {breakdown.simKrsRole}
                    </span>
                    <span className="rounded border border-[var(--border-ledger)] bg-[var(--bg-canvas)] px-2 py-0.5">
                      {comp.requires_cross_major
                        ? 'Bonus Linjur Aktif (1.0)'
                        : 'Linjur Opsional (0.5)'}
                    </span>
                  </div>

                  <div className="mt-4 border-t border-[var(--border-ledger)] pt-3">
                    <p className="flex items-center gap-1.5 font-mono-data text-[11px] font-semibold text-[var(--ink-secondary)]">
                      <Globe className="h-3.5 w-3.5 text-[var(--forest-700)]" aria-hidden="true" />
                      SUMBER & MEDIA TERDETEKSI ({mediaSources.length})
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {mediaSources.map((src, idx) => (
                        <a
                          key={`${comp.id}-src-${idx}`}
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${getPlatformBadgeStyle(src.platform)}`}
                        >
                          <span>{src.label || src.platform}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </div>
                </div>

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
                  {calUrl && (
                    <a
                      href={calUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      <Calendar className="h-4 w-4 text-[var(--forest-700)]" aria-hidden="true" />
                      Sync Kalender
                    </a>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}