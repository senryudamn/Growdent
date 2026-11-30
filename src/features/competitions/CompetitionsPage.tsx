import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Calendar,
  Database,
  ExternalLink,
  Filter,
  Globe,
  GraduationCap,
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
import {
  LiquidIcon,
  LiquidNumber,
  LiquidSkeleton,
} from '../../components/ui/LiquidPrimitives'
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

function isNotExpired(deadline: string | null | undefined): boolean {
  if (!deadline) return true
  const ms = new Date(deadline).getTime()
  return Number.isNaN(ms) || ms >= Date.now()
}

function getTierMeta(tier: 1 | 2 | 3) {
  if (tier === 1) {
    return {
      label: 'Prioritas Belmawa / Puspresnas',
      badgeClass: 'liquid-badge-violet',
    }
  }
  if (tier === 2) {
    return {
      label: 'Tingkat Internasional',
      badgeClass: 'liquid-badge-blue',
    }
  }
  return {
    label: 'Nasional / Komunitas',
    badgeClass: 'liquid-badge-mint',
  }
}

function getPlatformPillTone(platform: string): string {
  const key = platform.toLowerCase()
  if (key.includes('resmi')) {
    return 'text-[var(--prism-mint-ink)] hover:border-[var(--prism-mint-border)]'
  }
  if (key.includes('instagram') || key.includes('tiktok')) {
    return 'text-[var(--prism-violet-ink)] hover:border-[var(--prism-violet-border)]'
  }
  return 'text-[var(--prism-blue-ink)] hover:border-[var(--prism-blue-border)]'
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
  const fallbackUrl =
    row.guidebook_url?.trim() || rawSources[0]?.url || 'https://pusatprestasinasional.kemdikbud.go.id'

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
        'Kompetisi mahasiswa tingkat nasional atau internasional dari sumber media terverifikasi.',
      luaran_wajib:
        row.guidebook_summary?.luaran_wajib || 'Lihat panduan resmi pada tautan sumber media.',
      komposisi_tim:
        row.guidebook_summary?.komposisi_tim || 'Cek syarat anggota tim pada tautan sumber.',
      konversi_sks:
        row.guidebook_summary?.konversi_sks ||
        (tierNum === 1
          ? 'Berpeluang mendapat rekognisi prestasi kampus.'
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
            `Gagal memuat info lomba terbaru (${error.message}). Menampilkan daftar referensi.`,
          )
          setLiveItems([])
          return
        }
        const mapped = ((data ?? []) as SupabaseCompetitionRow[])
          .map(mapRowToCompetition)
          .filter((item) => isNotExpired(item.registration_deadline))
        setLiveItems(mapped)
      } catch (err) {
        if (!mounted) return
        setFetchError(
          err instanceof Error
            ? `${err.message}. Menampilkan daftar referensi.`
            : 'Koneksi database terganggu. Menampilkan daftar referensi.',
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
    const curatedTagged: CompetitionItem[] = COMPETITIONS_CATALOG.filter((c) =>
      isNotExpired(c.registration_deadline),
    ).map((c) => ({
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
    <div className="min-w-0 max-w-full space-y-6">
      {/* Floating Control Layer: Sub-Navigasi Kapsul Lensa Air */}
      <nav
        aria-label="Navigasi Ruang Peluang"
        data-liquid=""
        className="liquid-glass inline-flex flex-wrap items-center gap-1.5 rounded-full p-1.5"
      >
        <Link
          to="/app/lomba"
          aria-current="page"
          className="liquid-active-droplet group inline-flex min-h-[42px] items-center gap-2 pl-1.5 pr-4 text-xs font-semibold text-[var(--ink-primary)]"
        >
          <LiquidIcon icon={Trophy} size="xs" tone="violet" />
          <span>Info Lomba</span>
        </Link>
        <Link
          to="/app/beasiswa"
          className="group inline-flex min-h-[42px] items-center gap-2 rounded-full pl-1.5 pr-4 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--ink-primary)]"
        >
          <LiquidIcon icon={GraduationCap} size="xs" tone="neutral" />
          <span>Info Beasiswa</span>
        </Link>
        <Link
          to="/app/tim"
          className="group inline-flex min-h-[42px] items-center gap-2 rounded-full pl-1.5 pr-4 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--ink-primary)]"
        >
          <LiquidIcon icon={Users} size="xs" tone="neutral" />
          <span>Cari Rekan Tim</span>
        </Link>
      </nav>

      {/* Header */}
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="liquid-badge-violet rounded-full px-3 py-0.5 text-[11px] font-semibold">
              Ruang Peluang & Kolaborasi
            </span>
            <span className="liquid-badge-blue rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
              {clusterMeta.shortLabel}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
            Info Lomba yang{' '}
            <span className="font-editorial font-normal italic text-[var(--prism-violet-ink)]">
              Cocok untuk Kamu
            </span>
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            Disaring otomatis untuk{' '}
            <strong className="font-semibold text-[var(--ink-primary)]">
              {profile.study_program}
            </strong>{' '}
            (Target:{' '}
            <strong className="font-semibold text-[var(--ink-primary)]">
              {formatOutputRoleLabel(profile.target_output_role)}
            </strong>
            ) dari berbagai media tanpa duplikat, lengkap dengan pengecekan syarat semester dan
            prodi.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className="liquid-badge-mint inline-flex min-h-[44px] items-center gap-2 rounded-full pl-2 pr-3.5 font-mono-data text-xs font-semibold">
            <LiquidIcon icon={Database} size="xs" tone="mint" />
            <span>{loadingLive ? 'Menyinkronkan...' : `${liveItems.length} Info Terbaru`}</span>
          </span>
          <button
            type="button"
            data-liquid=""
            onClick={() => setReloadTick((n) => n + 1)}
            disabled={loadingLive}
            aria-label="Muat ulang daftar lomba"
            className="liquid-glass-btn min-h-[44px] px-4 text-xs font-semibold disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 shrink-0 ${loadingLive ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {fetchError && (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--prism-blue-border)] bg-[var(--prism-blue-soft)] px-4 py-3 text-xs font-medium text-[var(--prism-blue-ink)] backdrop-blur-md"
        >
          {fetchError}
        </div>
      )}

      {/* Panel Filter */}
      <section className="content-surface grid min-w-0 grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-12 lg:items-end">
        <div className="min-w-0 sm:col-span-2 lg:col-span-4">
          <label
            htmlFor="roleSelect"
            className="block text-xs font-semibold text-[var(--ink-primary)]"
          >
            Peran yang Ingin Kamu Ambil di Tim
          </label>
          <select
            id="roleSelect"
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value as TeamRole)}
            className="mt-1.5 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 text-sm text-[var(--ink-primary)]"
          >
            {(Object.keys(ROLE_LABELS) as TeamRole[]).map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0 lg:col-span-3">
          <label
            htmlFor="categorySelect"
            className="block text-xs font-semibold text-[var(--ink-primary)]"
          >
            Bidang Lomba
          </label>
          <select
            id="categorySelect"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | CompetitionCategory)}
            className="mt-1.5 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 text-sm text-[var(--ink-primary)]"
          >
            <option value="ALL">Semua Bidang</option>
            {(Object.keys(CATEGORY_LABELS) as CompetitionCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0 lg:col-span-2">
          <label
            htmlFor="tierSelect"
            className="block text-xs font-semibold text-[var(--ink-primary)]"
          >
            Tingkat Lomba
          </label>
          <select
            id="tierSelect"
            value={String(tierFilter)}
            onChange={(e) =>
              setTierFilter(e.target.value === 'ALL' ? 'ALL' : (Number(e.target.value) as 1 | 2 | 3))
            }
            className="mt-1.5 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 text-sm text-[var(--ink-primary)]"
          >
            <option value="ALL">Semua</option>
            <option value="1">Belmawa / Puspresnas</option>
            <option value="2">Internasional</option>
            <option value="3">Nasional / Komunitas</option>
          </select>
        </div>

        <div className="min-w-0 lg:col-span-3">
          <label
            htmlFor="originSelect"
            className="block text-xs font-semibold text-[var(--ink-primary)]"
          >
            Sumber Info
          </label>
          <select
            id="originSelect"
            value={originFilter}
            onChange={(e) => setOriginFilter(e.target.value as 'ALL' | 'LIVE' | 'CURATED')}
            className="mt-1.5 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 text-sm text-[var(--ink-primary)]"
          >
            <option value="ALL">Semua (Otomatis + Pilihan)</option>
            <option value="LIVE">Update Otomatis Terbaru</option>
            <option value="CURATED">Pilihan Referensi</option>
          </select>
        </div>

        <div className="flex flex-col gap-2 border-t border-[var(--border-ledger)] pt-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between lg:col-span-12">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs font-medium text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={showFilteredOut}
              onChange={(e) => setShowFilteredOut(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            <span>Tampilkan juga lomba yang belum memenuhi syarat semester atau prodi</span>
          </label>

          <p className="font-mono-data text-[11px] text-[var(--ink-muted)]">
            {krsSyncedTagsCount > 0
              ? `Diselaraskan dengan ${krsSyncedTagsCount} topik mata kuliah di Rencana KRS`
              : `Diselaraskan dengan bidang ${clusterMeta.shortLabel}`}
          </p>
        </div>
      </section>

      {loadingLive && scoredCompetitions.length === 0 ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="content-surface space-y-3 p-5">
              <div className="flex justify-between gap-2">
                <LiquidSkeleton className="h-5 w-36 rounded-full" />
                <LiquidSkeleton className="h-5 w-24 rounded-full" />
              </div>
              <LiquidSkeleton className="h-6 w-3/4" />
              <LiquidSkeleton className="h-4 w-1/2" />
              <LiquidSkeleton className="h-20 w-full rounded-2xl" />
              <div className="flex gap-2 pt-2">
                <LiquidSkeleton className="h-11 flex-1 rounded-full" />
                <LiquidSkeleton className="h-11 w-32 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : scoredCompetitions.length === 0 ? (
        <div className="content-surface flex flex-col items-center p-8 text-center text-sm text-[var(--ink-secondary)]">
          <LiquidIcon icon={Filter} size="lg" tone="blue" />
          <p className="mt-3">Belum ada lomba yang cocok dengan kombinasi filter saat ini.</p>
          <button
            type="button"
            data-liquid=""
            onClick={() => {
              setCategoryFilter('ALL')
              setTierFilter('ALL')
              setOriginFilter('ALL')
              setShowFilteredOut(true)
            }}
            className="liquid-glass-btn mt-4 px-5 text-xs font-semibold"
          >
            Reset Semua Filter
          </button>
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-2">
          {scoredCompetitions.map((item) => {
            const {
              competition: comp,
              category,
              eligible,
              rejectReasons,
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
                data-liquid=""
                className={`content-surface liquid-card-interactive group flex min-w-0 flex-col justify-between overflow-hidden p-5 transition-all duration-200 ${
                  !eligible
                    ? '!border-[var(--danger-border)] opacity-85'
                    : 'hover:border-[var(--prism-violet-border)]'
                }`}
              >
                <div className="relative z-[2] min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${tierMeta.badgeClass}`}
                      >
                        {tierMeta.label}
                      </span>
                      <span className="rounded-full border border-[var(--border-ledger)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                        {CATEGORY_LABELS[category]}
                      </span>
                      {comp.source_origin === 'supabase_live' && (
                        <span className="liquid-badge-mint rounded-full px-2 py-0.5 font-mono-data text-[10px] font-semibold">
                          Live
                        </span>
                      )}
                    </div>

                    {eligible ? (
                      <LiquidNumber size="sm" tone="violet" className="px-2.5 text-[11px]">
                        Cocok {matchPercentage}%
                      </LiquidNumber>
                    ) : (
                      <span className="rounded-full border border-[var(--danger-border)] bg-[var(--danger-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--danger-ink)]">
                        Belum Memenuhi Syarat
                      </span>
                    )}
                  </div>

                  {eligible && (
                    <div className="liquid-progress-track mt-2.5 !h-1.5">
                      <div
                        className="liquid-progress-fill"
                        style={{ width: `${Math.min(100, Math.max(8, matchPercentage))}%` }}
                      />
                    </div>
                  )}

                  <div className="mt-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="break-words text-lg font-bold text-[var(--ink-primary)]">
                        {comp.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        {comp.organizer} · Tenggat:{' '}
                        <strong className="font-mono-data text-[var(--ink-primary)]">
                          {deadlineInfo.text}
                        </strong>
                      </p>
                    </div>
                    <LiquidIcon icon={Trophy} size="md" tone={eligible ? 'violet' : 'neutral'} />
                  </div>

                  {!eligible && (
                    <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-xs text-[var(--danger-ink)] backdrop-blur-md">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="font-semibold">Belum memenuhi syarat peserta:</p>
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
                      <dt className="w-28 shrink-0 font-semibold text-[var(--ink-primary)]">
                        Tema
                      </dt>
                      <dd className="min-w-0 text-[var(--ink-secondary)]">
                        {comp.guidebook_summary.tema}
                      </dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-28 shrink-0 font-semibold text-[var(--ink-primary)]">
                        Komposisi Tim
                      </dt>
                      <dd className="min-w-0 text-[var(--ink-secondary)]">
                        {comp.guidebook_summary.komposisi_tim}
                      </dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-28 shrink-0 font-semibold text-[var(--ink-primary)]">
                        Luaran Wajib
                      </dt>
                      <dd className="min-w-0 text-[var(--ink-secondary)]">
                        {comp.guidebook_summary.luaran_wajib}
                      </dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-28 shrink-0 font-semibold text-[var(--ink-primary)]">
                        Manfaat Studi
                      </dt>
                      <dd className="min-w-0 text-[var(--ink-secondary)]">
                        {comp.guidebook_summary.konversi_sks}
                      </dd>
                    </div>
                  </dl>

                  {/* Ringkasan Kesesuaian */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-secondary)]">
                    <LiquidNumber size="sm" tone="neutral" className="px-2.5 text-[10px]">
                      Sem {comp.min_semester}-{comp.max_semester}
                    </LiquidNumber>
                    <span className="rounded-full border border-[var(--border-ledger)] bg-[var(--bg-subtle)] px-2.5 py-0.5">
                      {comp.requires_cross_major
                        ? 'Dianjurkan Tim Lintas Jurusan'
                        : 'Bisa Satu atau Lintas Jurusan'}
                    </span>
                    {eligible && breakdown.simKrsRole >= 0.65 && (
                      <span className="liquid-badge-mint rounded-full px-2.5 py-0.5 font-semibold">
                        Selaras dengan Peran & Kuliahmu
                      </span>
                    )}
                  </div>

                  {/* Sumber Multi-Media */}
                  <div className="mt-4 border-t border-[var(--border-ledger)] pt-3">
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--ink-secondary)]">
                      <LiquidIcon icon={Globe} size="xs" tone="blue" />
                      <span>Sumber Informasi ({mediaSources.length} media)</span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {mediaSources.map((src, idx) => (
                        <a
                          key={`${comp.id}-src-${idx}`}
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          data-liquid=""
                          className={`liquid-glass-pill inline-flex min-h-[40px] items-center gap-1.5 px-3.5 text-xs font-semibold ${getPlatformPillTone(src.platform)}`}
                        >
                          <span>{src.label || src.platform}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="relative z-[2] mt-5 flex flex-wrap gap-2 border-t border-[var(--border-ledger)] pt-4">
                  {eligible && (
                    <Link
                      to={`/app/tim?lomba=${encodeURIComponent(comp.id)}`}
                      data-liquid=""
                      className="liquid-glass-btn-primary group min-h-[44px] flex-1 pl-2 pr-4 text-xs font-semibold"
                    >
                      <LiquidIcon icon={Users} size="xs" tone="mint" />
                      <span>Cari Rekan Tim untuk Lomba Ini</span>
                    </Link>
                  )}
                  {calUrl && (
                    <a
                      href={calUrl}
                      target="_blank"
                      rel="noreferrer"
                      data-liquid=""
                      className="liquid-glass-btn group min-h-[44px] pl-2 pr-4 text-xs font-semibold"
                    >
                      <LiquidIcon icon={Calendar} size="xs" tone="violet" />
                      <span>Simpan Tenggat</span>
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