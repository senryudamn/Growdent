import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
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
import { getMajorClusterMeta, resolveMajorCluster } from '../../lib/algorithms/majorCluster'
import {
  CURATED_SCHOLARSHIPS_CATALOG,
  evaluateScholarshipForStudent,
  FUNDING_TYPE_LABELS,
  isScholarshipNotExpired,
  SCHOLARSHIP_CATEGORY_LABELS,
  type ScholarshipCategory,
  type ScholarshipFundingType,
  type ScholarshipItem,
} from '../../lib/algorithms/scholarships'
import {
  LiquidIcon,
  LiquidNumber,
  LiquidSkeleton,
} from '../../components/ui/LiquidPrimitives'
import type { MediaSourceItem } from '../../lib/algorithms/growth'
import type { MajorCluster } from '../../types/growdent'

interface SupabaseScholarshipRow {
  id: string
  title: string
  provider: string
  category: string
  funding_type: string | null
  min_semester: number | null
  max_semester: number | null
  min_ipk: number | null
  allowed_clusters: string[] | null
  target_audience_label: string | null
  benefits_summary: string | null
  requirements_summary: string | null
  registration_deadline: string | null
  deadline_label: string | null
  official_url: string | null
  media_sources: MediaSourceItem[] | null
  last_synced_at: string | null
}

const VALID_CATEGORIES = new Set<ScholarshipCategory>([
  'PRESTASI_AKADEMIK',
  'KEPEMIMPINAN_ORGANISASI',
  'BANTUAN_EKONOMI',
  'RISET_KARYA',
  'PERTUKARAN_GLOBAL',
])

const VALID_FUNDING = new Set<ScholarshipFundingType>(['PENUH', 'PARSIAL', 'TUNJANGAN'])
const VALID_CLUSTERS = new Set<MajorCluster>([
  'KOMPUTASI_IT',
  'TEKNIK',
  'EKONOMI_BISNIS',
  'HUMANIORA_PENDIDIKAN',
])

function normalizeKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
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

function mapRowToScholarship(row: SupabaseScholarshipRow): ScholarshipItem {
  const category = VALID_CATEGORIES.has(row.category as ScholarshipCategory)
    ? (row.category as ScholarshipCategory)
    : 'PRESTASI_AKADEMIK'
  const funding = VALID_FUNDING.has(row.funding_type as ScholarshipFundingType)
    ? (row.funding_type as ScholarshipFundingType)
    : 'PARSIAL'
  const allowedClusters = (row.allowed_clusters ?? []).filter((c): c is MajorCluster =>
    VALID_CLUSTERS.has(c as MajorCluster),
  )
  const rawSources = Array.isArray(row.media_sources) ? row.media_sources : []
  const fallbackUrl =
    row.official_url?.trim() || rawSources[0]?.url || 'https://beasiswaunggulan.kemdikbud.go.id'

  return {
    id: String(row.id),
    title: row.title,
    provider: row.provider || 'Penyelenggara Beasiswa',
    category,
    funding_type: funding,
    min_semester: Number(row.min_semester) || 1,
    max_semester: Number(row.max_semester) || 8,
    min_ipk: Number(row.min_ipk) || 0,
    allowed_clusters: allowedClusters,
    target_audience_label:
      row.target_audience_label?.trim() ||
      `Mahasiswa aktif Semester ${row.min_semester ?? 1}-${row.max_semester ?? 8}`,
    benefits_summary:
      row.benefits_summary?.trim() || 'Lihat rincian manfaat pada tautan sumber resmi.',
    requirements_summary:
      row.requirements_summary?.trim() || 'Cek persyaratan berkas lengkap di portal penyelenggara.',
    registration_deadline: row.registration_deadline,
    deadline_label: row.deadline_label?.trim() || undefined,
    official_url: fallbackUrl,
    media_sources:
      rawSources.length > 0
        ? rawSources
        : [{ platform: 'Web Resmi', label: 'Sumber Utama', url: fallbackUrl }],
    source_origin: 'supabase_live',
    last_synced_at: row.last_synced_at ?? undefined,
  }
}

function formatDeadline(item: ScholarshipItem): { text: string; hasExactDate: boolean } {
  if (item.registration_deadline) {
    const dt = new Date(item.registration_deadline)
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
    text: item.deadline_label || 'Cek jadwal pembukaan di sumber resmi',
    hasExactDate: false,
  }
}

export function ScholarshipsPage() {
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

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ScholarshipCategory>('ALL')
  const [fundingFilter, setFundingFilter] = useState<'ALL' | ScholarshipFundingType>('ALL')
  const [eligibilityFilter, setEligibilityFilter] = useState<'ALL' | 'ELIGIBLE_ONLY'>('ALL')

  const [liveItems, setLiveItems] = useState<ScholarshipItem[]>([])
  const [loadingLive, setLoadingLive] = useState<boolean>(Boolean(supabase))
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    if (!supabase) {
      setLoadingLive(false)
      return
    }
    let mounted = true
    async function loadLiveScholarships() {
      setLoadingLive(true)
      setFetchError(null)
      try {
        const { data, error } = await supabase!
          .from('scholarships')
          .select(
            'id, title, provider, category, funding_type, min_semester, max_semester, min_ipk, allowed_clusters, target_audience_label, benefits_summary, requirements_summary, registration_deadline, deadline_label, official_url, media_sources, last_synced_at',
          )
          .eq('is_active', true)
          .order('last_synced_at', { ascending: false })
          .limit(40)

        if (!mounted) return
        if (error) {
          setLiveItems([])
          return
        }
        const mapped = ((data ?? []) as SupabaseScholarshipRow[])
          .map(mapRowToScholarship)
          .filter((item) => isScholarshipNotExpired(item.registration_deadline))
        setLiveItems(mapped)
      } catch (err) {
        if (!mounted) return
        setFetchError(
          err instanceof Error
            ? `${err.message}. Menampilkan katalog beasiswa referensi.`
            : 'Koneksi database terganggu. Menampilkan katalog beasiswa referensi.',
        )
      } finally {
        if (mounted) setLoadingLive(false)
      }
    }
    void loadLiveScholarships()
    return () => {
      mounted = false
    }
  }, [reloadTick])

  const combinedCatalog = useMemo(() => {
    const seen = new Set(liveItems.map((i) => normalizeKey(i.title)))
    const merged = [...liveItems]
    for (const item of CURATED_SCHOLARSHIPS_CATALOG) {
      if (!seen.has(normalizeKey(item.title))) {
        merged.push(item)
      }
    }
    return merged
  }, [liveItems])

  const evaluatedList = useMemo(() => {
    if (!profile) return []
    return combinedCatalog
      .map((scholarship) => evaluateScholarshipForStudent({ scholarship, profile }))
      .sort((a, b) => b.matchScore - a.matchScore)
  }, [combinedCatalog, profile])

  const eligibleNowCount = useMemo(
    () => evaluatedList.filter((e) => e.eligibilityBadge === 'COCOK_SEKARANG').length,
    [evaluatedList],
  )
  const soonOpenCount = useMemo(
    () => evaluatedList.filter((e) => e.eligibilityBadge === 'SEGERA_TERBUKA').length,
    [evaluatedList],
  )

  const filteredList = useMemo(() => {
    return evaluatedList
      .filter((item) =>
        categoryFilter === 'ALL' ? true : item.scholarship.category === categoryFilter,
      )
      .filter((item) =>
        fundingFilter === 'ALL' ? true : item.scholarship.funding_type === fundingFilter,
      )
      .filter((item) => (eligibilityFilter === 'ELIGIBLE_ONLY' ? item.eligible : true))
  }, [evaluatedList, categoryFilter, fundingFilter, eligibilityFilter])

  if (!profile) return null

  const totalCount = combinedCatalog.length || 1
  const eligiblePct = Math.round((eligibleNowCount / totalCount) * 100)
  const soonPct = Math.round((soonOpenCount / totalCount) * 100)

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
          className="group inline-flex min-h-[42px] items-center gap-2 rounded-full pl-1.5 pr-4 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--ink-primary)]"
        >
          <LiquidIcon icon={Trophy} size="xs" tone="neutral" />
          <span>Info Lomba</span>
        </Link>
        <Link
          to="/app/beasiswa"
          aria-current="page"
          className="liquid-active-droplet group inline-flex min-h-[42px] items-center gap-2 pl-1.5 pr-4 text-xs font-semibold text-[var(--ink-primary)]"
        >
          <LiquidIcon icon={GraduationCap} size="xs" tone="blue" />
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
            <span className="liquid-badge-blue rounded-full px-3 py-0.5 text-[11px] font-semibold">
              Ruang Peluang & Pendanaan
            </span>
            <LiquidNumber size="sm" tone="violet" className="px-2.5 text-[11px]">
              Sem {profile.active_semester} · {clusterMeta.shortLabel}
            </LiquidNumber>
          </div>
          <h1 className="text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
            Info Beasiswa &{' '}
            <span className="font-editorial font-normal italic text-[var(--prism-violet-ink)]">
              Klaster Kriteria
            </span>
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            Dikelompokkan otomatis sesuai posisimu di{' '}
            <strong className="font-semibold text-[var(--ink-primary)]">
              Semester {profile.active_semester}
            </strong>{' '}
            ({profile.study_program}), lengkap dengan kategori bantuan dan tautan ke sumber resmi
            atau media informasinya.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className="liquid-badge-mint inline-flex min-h-[44px] items-center gap-2 rounded-full pl-2 pr-3.5 font-mono-data text-xs font-semibold">
            <LiquidIcon icon={Database} size="xs" tone="mint" />
            <span>
              {loadingLive
                ? 'Menyinkronkan...'
                : `${combinedCatalog.length} Program (${liveItems.length} Live)`}
            </span>
          </span>
          <button
            type="button"
            data-liquid=""
            onClick={() => setReloadTick((n) => n + 1)}
            disabled={loadingLive}
            aria-label="Muat ulang daftar beasiswa"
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

      {/* Ringkasan Klaster Kriteria + Indikator Progres */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div
          data-liquid=""
          className="content-surface liquid-card-interactive overflow-hidden p-4"
        >
          <p className="relative z-[2] text-xs font-semibold text-[var(--ink-secondary)]">
            Bisa Daftar di Semester {profile.active_semester}
          </p>
          <div className="relative z-[2] mt-2 flex items-center gap-2.5">
            <LiquidNumber size="lg" tone="mint" className="px-3">
              {eligibleNowCount}
            </LiquidNumber>
            <span className="text-xs text-[var(--ink-secondary)]">program beasiswa</span>
          </div>
          <div className="liquid-progress-track relative z-[2] mt-3 !h-1.5">
            <div className="liquid-progress-fill" style={{ width: `${eligiblePct}%` }} />
          </div>
        </div>

        <div
          data-liquid=""
          className="content-surface liquid-card-interactive overflow-hidden p-4"
        >
          <p className="relative z-[2] text-xs font-semibold text-[var(--ink-secondary)]">
            Terbuka 1 Semester Lagi
          </p>
          <div className="relative z-[2] mt-2 flex items-center gap-2.5">
            <LiquidNumber size="lg" tone="blue" className="px-3">
              {soonOpenCount}
            </LiquidNumber>
            <span className="text-xs text-[var(--ink-secondary)]">program siap dipantau</span>
          </div>
          <div className="liquid-progress-track relative z-[2] mt-3 !h-1.5">
            <div className="liquid-progress-fill" style={{ width: `${soonPct}%` }} />
          </div>
        </div>

        <div
          data-liquid=""
          className="content-surface liquid-card-interactive overflow-hidden p-4"
        >
          <p className="relative z-[2] text-xs font-semibold text-[var(--ink-secondary)]">
            Total Program Terpantau
          </p>
          <div className="relative z-[2] mt-2 flex items-center gap-2.5">
            <LiquidNumber size="lg" tone="violet" className="px-3">
              {combinedCatalog.length}
            </LiquidNumber>
            <span className="text-xs text-[var(--ink-secondary)]">lintas kategori</span>
          </div>
          <p className="relative z-[2] mt-2.5 font-mono-data text-[11px] text-[var(--ink-muted)]">
            Diurutkan otomatis dari skor tertinggi
          </p>
        </div>
      </section>

      {fetchError && (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--prism-blue-border)] bg-[var(--prism-blue-soft)] px-4 py-3 text-xs font-medium text-[var(--prism-blue-ink)] backdrop-blur-md"
        >
          {fetchError}
        </div>
      )}

      {/* Panel Filter Klaster */}
      <section className="content-surface grid min-w-0 grid-cols-1 gap-4 p-4 sm:grid-cols-3 sm:p-5">
        <div className="min-w-0">
          <label
            htmlFor="schCatSelect"
            className="block text-xs font-semibold text-[var(--ink-primary)]"
          >
            Klaster Jenis Beasiswa
          </label>
          <select
            id="schCatSelect"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | ScholarshipCategory)}
            className="mt-1.5 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 text-sm text-[var(--ink-primary)]"
          >
            <option value="ALL">Semua Kategori</option>
            {(Object.keys(SCHOLARSHIP_CATEGORY_LABELS) as ScholarshipCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {SCHOLARSHIP_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label
            htmlFor="schFundSelect"
            className="block text-xs font-semibold text-[var(--ink-primary)]"
          >
            Cakupan Bantuan
          </label>
          <select
            id="schFundSelect"
            value={fundingFilter}
            onChange={(e) => setFundingFilter(e.target.value as 'ALL' | ScholarshipFundingType)}
            className="mt-1.5 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 text-sm text-[var(--ink-primary)]"
          >
            <option value="ALL">Semua Cakupan</option>
            {(Object.keys(FUNDING_TYPE_LABELS) as ScholarshipFundingType[]).map((f) => (
              <option key={f} value={f}>
                {FUNDING_TYPE_LABELS[f]}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label
            htmlFor="schEligSelect"
            className="block text-xs font-semibold text-[var(--ink-primary)]"
          >
            Kesesuaian dengan Akunmu
          </label>
          <select
            id="schEligSelect"
            value={eligibilityFilter}
            onChange={(e) => setEligibilityFilter(e.target.value as 'ALL' | 'ELIGIBLE_ONLY')}
            className="mt-1.5 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 text-sm text-[var(--ink-primary)]"
          >
            <option value="ALL">Tampilkan Semua (Diurutkan Paling Cocok)</option>
            <option value="ELIGIBLE_ONLY">
              Hanya yang Bisa Didaftar di Semester {profile.active_semester}
            </option>
          </select>
        </div>
      </section>

      {/* Daftar Kartu Beasiswa */}
      {loadingLive && filteredList.length === 0 ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="content-surface space-y-3 p-5">
              <div className="flex justify-between gap-2">
                <LiquidSkeleton className="h-5 w-36 rounded-full" />
                <LiquidSkeleton className="h-5 w-28 rounded-full" />
              </div>
              <LiquidSkeleton className="h-6 w-3/4" />
              <LiquidSkeleton className="h-14 w-full rounded-2xl" />
              <LiquidSkeleton className="h-20 w-full rounded-2xl" />
            </div>
          ))}
        </div>
      ) : filteredList.length === 0 ? (
        <div className="content-surface flex flex-col items-center p-8 text-center text-sm text-[var(--ink-secondary)]">
          <LiquidIcon icon={Filter} size="lg" tone="blue" />
          <p className="mt-3">Belum ada beasiswa yang cocok dengan kombinasi filter saat ini.</p>
          <button
            type="button"
            data-liquid=""
            onClick={() => {
              setCategoryFilter('ALL')
              setFundingFilter('ALL')
              setEligibilityFilter('ALL')
            }}
            className="liquid-glass-btn mt-4 px-5 text-xs font-semibold"
          >
            Reset Filter Beasiswa
          </button>
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-2">
          {filteredList.map(({ scholarship: item, eligible, eligibilityBadge, reasons }) => {
            const deadlineInfo = formatDeadline(item)
            const sources: MediaSourceItem[] =
              item.media_sources && item.media_sources.length > 0
                ? item.media_sources
                : [{ platform: 'Web Resmi', label: item.provider, url: item.official_url }]

            const calUrl =
              deadlineInfo.hasExactDate && item.registration_deadline
                ? buildGoogleCalendarUrl({
                    title: `Tenggat Beasiswa: ${item.title}`,
                    details: `Penyelenggara: ${item.provider}\nSyarat: ${item.requirements_summary}\nSumber: ${item.official_url}`,
                    location: 'Portal Beasiswa Daring',
                    startIso: item.registration_deadline,
                  })
                : null

            return (
              <article
                key={item.id}
                data-liquid=""
                className={`content-surface liquid-card-interactive group flex min-w-0 flex-col justify-between overflow-hidden p-5 transition-all duration-200 ${
                  eligibilityBadge === 'BELUM_MEMENUHI'
                    ? 'opacity-80'
                    : eligibilityBadge === 'COCOK_SEKARANG'
                      ? '!border-[var(--prism-mint-border)]'
                      : 'hover:border-[var(--prism-blue-border)]'
                }`}
              >
                <div className="relative z-[2] min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="liquid-badge-violet rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                        {SCHOLARSHIP_CATEGORY_LABELS[item.category]}
                      </span>
                      <span className="liquid-badge-blue rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                        {FUNDING_TYPE_LABELS[item.funding_type]}
                      </span>
                    </div>

                    {eligibilityBadge === 'COCOK_SEKARANG' ? (
                      <span className="liquid-badge-mint inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Bisa Daftar Sekarang
                      </span>
                    ) : eligibilityBadge === 'SEGERA_TERBUKA' ? (
                      <span className="liquid-badge-blue inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Terbuka 1 Semester Lagi
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--danger-border)] bg-[var(--danger-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--danger-ink)]">
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Belum Sesuai Semester
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="break-words text-lg font-bold text-[var(--ink-primary)]">
                        {item.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        {item.provider} · Jadwal:{' '}
                        <strong className="font-mono-data text-[var(--ink-primary)]">
                          {deadlineInfo.text}
                        </strong>
                      </p>
                    </div>
                    <LiquidIcon
                      icon={Award}
                      size="md"
                      tone={eligible ? 'mint' : 'blue'}
                    />
                  </div>

                  {/* Alasan Klaster Kelayakan */}
                  <div
                    className={`mt-3 rounded-2xl border p-3 text-xs leading-relaxed backdrop-blur-md ${
                      eligible
                        ? 'border-[var(--prism-mint-border)] bg-[var(--prism-mint-soft)] text-[var(--prism-mint-ink)]'
                        : 'border-[var(--prism-blue-border)] bg-[var(--prism-blue-soft)] text-[var(--prism-blue-ink)]'
                    }`}
                  >
                    {reasons.map((r) => (
                      <p key={r}>{r}</p>
                    ))}
                  </div>

                  <dl className="mt-4 space-y-1.5 border-t border-[var(--border-ledger)] pt-3 text-xs">
                    <div className="flex gap-2">
                      <dt className="w-24 shrink-0 font-semibold text-[var(--ink-primary)]">
                        Sasaran
                      </dt>
                      <dd className="min-w-0 text-[var(--ink-secondary)]">
                        {item.target_audience_label}
                      </dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-24 shrink-0 font-semibold text-[var(--ink-primary)]">
                        Manfaat
                      </dt>
                      <dd className="min-w-0 text-[var(--ink-secondary)]">
                        {item.benefits_summary}
                      </dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-24 shrink-0 font-semibold text-[var(--ink-primary)]">
                        Syarat Inti
                      </dt>
                      <dd className="min-w-0 text-[var(--ink-secondary)]">
                        {item.requirements_summary}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-secondary)]">
                    <LiquidNumber size="sm" tone="neutral" className="px-2.5 text-[10px]">
                      Sem {item.min_semester}-{item.max_semester}
                    </LiquidNumber>
                    {item.min_ipk > 0 && (
                      <LiquidNumber size="sm" tone="violet" className="px-2.5 text-[10px]">
                        IPK {item.min_ipk.toFixed(2)}+
                      </LiquidNumber>
                    )}
                    <span className="rounded-full border border-[var(--border-ledger)] bg-[var(--bg-subtle)] px-2.5 py-0.5">
                      {item.allowed_clusters.length === 0 ? 'Semua Jurusan' : 'Rumpun Terpilih'}
                    </span>
                  </div>

                  {/* Sumber Informasi Multi-Media */}
                  <div className="mt-4 border-t border-[var(--border-ledger)] pt-3">
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--ink-secondary)]">
                      <LiquidIcon icon={Globe} size="xs" tone="blue" />
                      <span>Sumber Informasi ({sources.length} media)</span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {sources.map((src, idx) => (
                        <a
                          key={`${item.id}-src-${idx}`}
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

                {calUrl && (
                  <div className="relative z-[2] mt-5 border-t border-[var(--border-ledger)] pt-4">
                    <a
                      href={calUrl}
                      target="_blank"
                      rel="noreferrer"
                      data-liquid=""
                      className="liquid-glass-btn group min-h-[44px] w-full pl-2 pr-4 text-xs font-semibold"
                    >
                      <LiquidIcon icon={Calendar} size="xs" tone="violet" />
                      <span>Simpan Tenggat di Google Calendar</span>
                    </a>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}