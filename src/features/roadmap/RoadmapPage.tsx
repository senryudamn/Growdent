import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  PlayCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Target,
  Upload,
  Wrench,
} from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import { supabase } from '../../lib/supabase'
import { buildGoogleCalendarUrl } from '../../lib/calendar'
import { formatLearningStyle } from '../../lib/algorithms/profile'
import {
  getAxisLabelsForCluster,
  getMajorClusterMeta,
  resolveMajorCluster,
} from '../../lib/algorithms/majorCluster'
import { pickBestSeniorRoadmap, type MicroMission } from '../../lib/algorithms/growth'
import {
  generateGoalDrivenRoadmap,
  readActiveKrsContext,
} from '../../lib/algorithms/roadmapGenerator'
import {
  verifyProofArtifact,
  type ProofArtifactType,
} from '../../lib/algorithms/proofValidator'
import {
  GlassSegmentedControl,
  LiquidIcon,
  LiquidNumber,
  LiquidSkeleton,
  type LiquidTone,
} from '../../components/ui/LiquidPrimitives'
import { SENIOR_ROADMAPS_DATA } from '../growthData'
import type { ReadinessStage, StateVectorSt } from '../../types/growdent'

const PROOF_STORAGE_KEY = 'growdent_proofs_v2'

interface VerifiedProof {
  missionId: string
  proofUrl: string
  proofType: ProofArtifactType
  reflection: string
  metadataTitle?: string
  verificationMode?: string
  submittedAt: string
}

interface YouTubeVideoItem {
  videoId: string
  title: string
  channelTitle: string
  thumbnailUrl: string
  watchUrl: string
}

const VIDEO_LANG_OPTIONS: Array<{ value: 'id' | 'en'; label: string }> = [
  { value: 'id', label: 'ID' },
  { value: 'en', label: 'EN' },
]

const MISSION_TONES: LiquidTone[] = ['violet', 'blue', 'mint', 'prism']

function getStageBadge(stage: ReadinessStage): { label: string; badgeClass: string } {
  if (stage === 'RESEARCH_INDUSTRY_SPECIALIST') {
    return { label: 'Siap Karier & Riset', badgeClass: 'liquid-badge-mint' }
  }
  if (stage === 'COMPETITION_READY') {
    return { label: 'Siap Berkarya & Lomba', badgeClass: 'liquid-badge-blue' }
  }
  return { label: 'Tahap Bangun Fondasi', badgeClass: 'liquid-badge-violet' }
}

export function RoadmapPage() {
  const { profile, updateStateVector } = useProfile()

  const [proofs, setProofs] = useState<Record<string, VerifiedProof>>(() => {
    try {
      const raw = localStorage.getItem(PROOF_STORAGE_KEY)
      return raw ? (JSON.parse(raw) as Record<string, VerifiedProof>) : {}
    } catch {
      return {}
    }
  })

  const [activeMissionId, setActiveMissionId] = useState<string>('')
  const [proofUrl, setProofUrl] = useState('')
  const [reflection, setReflection] = useState('')
  const [proofType, setProofType] = useState<ProofArtifactType>('GDRIVE')
  const [verifyingProof, setVerifyingProof] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const [videosByMission, setVideosByMission] = useState<Record<string, YouTubeVideoItem[]>>({})
  const [excludedByMission, setExcludedByMission] = useState<Record<string, string[]>>({})
  const [videoLang, setVideoLang] = useState<'id' | 'en'>('id')
  const [loadingVideoId, setLoadingVideoId] = useState<string | null>(null)
  const [videoNotice, setVideoNotice] = useState<string | null>(null)

  const studyProgram = profile?.study_program ?? ''
  const cluster = useMemo(
    () => resolveMajorCluster(studyProgram, profile?.major_cluster),
    [studyProgram, profile?.major_cluster],
  )
  const clusterMeta = useMemo(
    () => getMajorClusterMeta(studyProgram, cluster),
    [studyProgram, cluster],
  )
  const axisLabels = useMemo(() => getAxisLabelsForCluster(cluster), [cluster])
  const krsContext = useMemo(() => readActiveKrsContext(studyProgram), [studyProgram])

  const studentTags = useMemo(() => {
    if (krsContext && krsContext.tags.length > 0) return krsContext.tags
    return clusterMeta.defaultTags
  }, [krsContext, clusterMeta.defaultTags])

  useEffect(() => {
    setProofType(cluster === 'KOMPUTASI_IT' ? 'GITHUB' : 'GDRIVE')
  }, [cluster])

  const roadmap = useMemo(() => {
    if (!profile) return null
    return generateGoalDrivenRoadmap({ profile, krsContext })
  }, [profile, krsContext])

  const matchedSenior = useMemo(() => {
    if (!profile) return null
    return pickBestSeniorRoadmap({
      profile,
      studentTags,
      seniors: SENIOR_ROADMAPS_DATA,
    })
  }, [profile, studentTags])

  const missions: MicroMission[] = useMemo(() => roadmap?.missions ?? [], [roadmap])

  useEffect(() => {
    if (missions.length > 0 && !missions.some((m) => m.id === activeMissionId)) {
      setActiveMissionId(missions[0].id)
    }
  }, [missions, activeMissionId])

  useEffect(() => {
    localStorage.setItem(PROOF_STORAGE_KEY, JSON.stringify(proofs))
  }, [proofs])

  if (!profile || !roadmap || !matchedSenior) return null

  const axisNameMap: Record<keyof StateVectorSt, string> = {
    c_acad: axisLabels[0].shortLabel,
    c_prac: axisLabels[1].shortLabel,
    c_comp: axisLabels[2].shortLabel,
    c_collab: axisLabels[3].shortLabel,
  }

  const activeMission = missions.find((m) => m.id === activeMissionId) ?? missions[0]
  const verifiedCount = missions.filter((m) => Boolean(proofs[m.id])).length
  const completionPct =
    missions.length > 0 ? Math.round((verifiedCount / missions.length) * 100) : 0
  const stageBadge = getStageBadge(profile.readiness_stage)
  const reflectionLen = reflection.trim().length
  const reflectionReady = reflectionLen >= 40

  async function handleFetchYouTube(
    mission: MicroMission,
    options?: { langOverride?: 'id' | 'en'; excludeIds?: string[] },
  ) {
    const lang = options?.langOverride ?? videoLang
    const query =
      lang === 'en' && mission.youtube_query_en ? mission.youtube_query_en : mission.youtube_query
    const excludeList = options?.excludeIds ?? excludedByMission[mission.id] ?? []

    setLoadingVideoId(mission.id)
    setVideoNotice(null)
    try {
      const qs = new URLSearchParams({
        q: query,
        lang,
      })
      if (excludeList.length > 0) {
        qs.set('exclude', excludeList.join(','))
      }

      const resp = await fetch(`/api/youtube?${qs.toString()}`)
      const ct = resp.headers.get('content-type') ?? ''
      if (!ct.includes('application/json')) {
        throw new Error(
          'Kurasi video otomatis aktif di server produksi. Kamu tetap bisa klik "Buka langsung di YouTube" di bawah.',
        )
      }
      const data = (await resp.json()) as {
        items?: YouTubeVideoItem[]
        message?: string
      }
      if (!data.items || data.items.length === 0) {
        setVideoNotice(
          data.message ||
            'Tidak ada kandidat video lain pada bahasa ini. Coba ganti bahasa tutorial (ID/EN) atau buka YouTube langsung.',
        )
        return
      }
      setVideosByMission((prev) => ({ ...prev, [mission.id]: data.items! }))
    } catch (err) {
      setVideoNotice(err instanceof Error ? err.message : 'Gagal memuat video tutorial.')
    } finally {
      setLoadingVideoId(null)
    }
  }

  function handleSwapVideos(mission: MicroMission) {
    const currentVideos = videosByMission[mission.id] ?? []
    const nextExcluded = [
      ...(excludedByMission[mission.id] ?? []),
      ...currentVideos.map((v) => v.videoId),
    ]
    setExcludedByMission((prev) => ({ ...prev, [mission.id]: nextExcluded }))
    void handleFetchYouTube(mission, { excludeIds: nextExcluded })
  }

  async function handleSubmitProof(e: FormEvent) {
    e.preventDefault()
    if (!activeMission || !profile) return
    setFormError(null)
    setFeedback(null)
    setVerifyingProof(true)

    try {
      const result = await verifyProofArtifact({
        proofUrl: proofUrl.trim(),
        proofType,
        reflection: reflection.trim(),
        missionTitle: activeMission.title,
      })

      if (!result.verified) {
        setFormError(result.reason || 'Tautan bukti belum lolos pemeriksaan.')
        return
      }

      const alreadyVerified = Boolean(proofs[activeMission.id])
      const record: VerifiedProof = {
        missionId: activeMission.id,
        proofUrl: proofUrl.trim(),
        proofType,
        reflection: reflection.trim(),
        metadataTitle: result.metadataTitle,
        verificationMode: result.mode,
        submittedAt: new Date().toISOString(),
      }

      setProofs((prev) => ({ ...prev, [activeMission.id]: record }))
      setProofUrl('')
      setReflection('')

      if (!alreadyVerified) {
        const currentVal = profile.state_vector_st[activeMission.axis_impact]
        await updateStateVector({
          [activeMission.axis_impact]: Math.min(100, currentVal + activeMission.points),
        })
      }

      if (supabase && !profile.is_demo && !profile.id.startsWith('local-')) {
        const { data: authData } = await supabase.auth.getUser()
        if (authData.user) {
          await supabase.from('pilot_telemetry').upsert(
            {
              user_id: authData.user.id,
              mission_id: activeMission.id,
              mission_title: activeMission.title,
              modality: profile.learning_style,
              status: 'VERIFIED',
              proof_url: record.proofUrl,
              proof_type: proofType,
              axis_impact: activeMission.axis_impact,
              points_awarded: activeMission.points,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id,mission_id' },
          )
        }
      }

      const impactedLabel = axisNameMap[activeMission.axis_impact]
      setFeedback(
        alreadyVerified
          ? `Bukti karya diperbarui (${result.metadataTitle ?? 'Tautan aktif'}).`
          : `Bukti karya tercatat (${result.metadataTitle ?? 'Tautan aktif'})! Skor ${impactedLabel} di Ringkasan Saya naik +${activeMission.points} poin.`,
      )
    } finally {
      setVerifyingProof(false)
    }
  }

  const activeQueryForLink =
    activeMission && videoLang === 'en' && activeMission.youtube_query_en
      ? activeMission.youtube_query_en
      : activeMission?.youtube_query ?? ''

  const reminderCalUrl = activeMission
    ? buildGoogleCalendarUrl({
        title: `Target Belajar Growdent: ${activeMission.title}`,
        details: `Fokus Keterampilan: ${activeMission.skill_gap_label}\nTugas Praktik: ${activeMission.kinesthetic_task}`,
        startIso: '2026-12-05T19:00:00+07:00',
        endIso: '2026-12-05T21:00:00+07:00',
      })
    : '#'

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Header & Indikator Progres Roadmap */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="liquid-badge-violet rounded-full px-3 py-0.5 text-[11px] font-semibold">
              Target Karier: {roadmap.roleLabel}
            </span>
            <LiquidNumber size="sm" tone="blue" className="px-2.5 text-[11px]">
              Semester {profile.active_semester}
            </LiquidNumber>
          </div>
          <h1 className="text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
            Misi Belajar &{' '}
            <span className="font-editorial font-normal italic text-[var(--prism-violet-ink)]">
              Pengembangan Portofolio
            </span>
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            Disusun untuk{' '}
            <strong className="font-semibold text-[var(--ink-primary)]">
              {profile.study_program}
            </strong>{' '}
            dengan gaya belajar{' '}
            <strong className="font-semibold text-[var(--ink-primary)]">
              {formatLearningStyle(profile.learning_style)}
            </strong>
            . Selesaikan misi dan simpan bukti karyamu untuk menaikkan kesiapan karier.
          </p>
        </div>

        {/* Kartu Mini Progres Selesai */}
        <div className="content-surface w-full shrink-0 p-3.5 sm:w-64">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${stageBadge.badgeClass}`}
            >
              {stageBadge.label}
            </span>
            <LiquidNumber size="sm" tone={verifiedCount > 0 ? 'mint' : 'violet'} className="px-2.5">
              {verifiedCount}/{missions.length}
            </LiquidNumber>
          </div>
          <div className="liquid-progress-track mt-2.5">
            <div className="liquid-progress-fill" style={{ width: `${completionPct}%` }} />
          </div>
        </div>
      </div>

      {/* Ringkasan 3 Dasar Penyusunan Misi */}
      <section className="content-surface grid gap-4 p-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--prism-blue-ink)]">
            <LiquidIcon icon={Target} size="xs" tone="blue" />
            <span>Fokus Peningkatan Utama</span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-[var(--ink-primary)]">
              {roadmap.weakestAxis.label}
            </p>
            <LiquidNumber size="sm" tone="violet" className="px-2.5 text-[11px]">
              {roadmap.weakestAxis.score}/100
            </LiquidNumber>
          </div>
          <div className="liquid-progress-track mt-2 !h-1.5">
            <div
              className="liquid-progress-fill"
              style={{ width: `${roadmap.weakestAxis.score}%` }}
            />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            Aspek ini saat ini paling rendah di profilmu, sehingga misi yang memperkuatnya ditaruh
            di urutan teratas.
          </p>
        </div>

        <div className="border-t border-[var(--border-ledger)] pt-3.5 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
          <p className="text-xs font-semibold text-[var(--prism-violet-ink)]">
            Tersambung ke Rencana KRS
          </p>
          {roadmap.krsContextUsed ? (
            <>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {roadmap.krsCourseHighlights.map((course) => (
                  <span
                    key={course}
                    className="liquid-badge-blue rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  >
                    {course}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                Misi belajarmu otomatis menyesuaikan mata kuliah yang sedang kamu rencanakan.
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
              Buka{' '}
              <Link
                to="/app/krs"
                className="font-semibold text-[var(--prism-violet-ink)] underline"
              >
                Rencana KRS
              </Link>{' '}
              untuk menyambungkan mata kuliah prodi {profile.study_program} ke daftar misi ini.
            </p>
          )}
        </div>

        <div className="border-t border-[var(--border-ledger)] pt-3.5 lg:col-span-3 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
          <p className="text-xs font-semibold text-[var(--ink-muted)]">
            Acuan Alumni ({clusterMeta.shortLabel})
          </p>
          <p className="mt-1.5 text-xs font-bold text-[var(--ink-primary)]">
            {matchedSenior.senior.persona_label}
          </p>
          <p className="mt-1 text-[11px] font-medium text-[var(--prism-mint-ink)]">
            {matchedSenior.senior.achievement_highlight}
          </p>
        </div>
      </section>

      {/* Daftar Misi Kiri + Detail & Bukti Karya Kanan */}
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-3 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--ink-primary)]">
              Daftar Misi Belajar (Semester {profile.active_semester})
            </h2>
            <LiquidNumber size="sm" tone="neutral" className="px-2.5 text-[10px]">
              {missions.length} Misi
            </LiquidNumber>
          </div>

          {missions.map((mission, idx) => {
            const isSelected = activeMission?.id === mission.id
            const isDone = Boolean(proofs[mission.id])
            const isKrsGap = mission.origin === 'KRS_GAP'
            const isWeakestBoost = mission.axis_impact === roadmap.weakestAxis.axis
            const axisLabel = axisNameMap[mission.axis_impact]
            const tone = MISSION_TONES[idx % MISSION_TONES.length]

            return (
              <button
                key={mission.id}
                type="button"
                data-liquid=""
                aria-pressed={isSelected}
                onClick={() => {
                  setActiveMissionId(mission.id)
                  setFeedback(null)
                  setFormError(null)
                }}
                className={`liquid-card-interactive group w-full overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 ${
                  isSelected
                    ? 'liquid-active-droplet !rounded-2xl !border-[var(--prism-violet-border)] text-[var(--ink-primary)]'
                    : 'border-[var(--border-ledger)] bg-[var(--surface-content)] hover:border-[var(--prism-violet-border)] hover:bg-[var(--surface-content-solid)]'
                }`}
              >
                <div className="relative z-[2] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <LiquidNumber size="sm" tone={isDone ? 'mint' : tone}>
                      0{idx + 1}
                    </LiquidNumber>
                    {isKrsGap && (
                      <span className="liquid-badge-blue rounded-full px-2 py-0.5 font-semibold">
                        Sesuai KRS
                      </span>
                    )}
                    {isWeakestBoost && (
                      <span className="liquid-badge-violet rounded-full px-2 py-0.5 font-semibold">
                        Prioritas Utama
                      </span>
                    )}
                    {!isKrsGap && !isWeakestBoost && (
                      <span className="font-mono-data text-[var(--ink-muted)]">
                        Semester {mission.semester_target}
                      </span>
                    )}
                  </div>

                  {isDone ? (
                    <span className="liquid-badge-mint inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-data font-semibold">
                      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                      Selesai (+{mission.points})
                    </span>
                  ) : (
                    <span className="font-mono-data font-medium text-[var(--ink-muted)]">
                      +{mission.points} {axisLabel}
                    </span>
                  )}
                </div>
                <p className="relative z-[2] mt-2 text-sm font-bold text-[var(--ink-primary)]">
                  {mission.title}
                </p>
                <p className="relative z-[2] mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {mission.skill_gap_label}
                </p>
              </button>
            )
          })}
        </div>

        {activeMission && (
          <div className="min-w-0 space-y-5 lg:col-span-7">
            <section className="content-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-ledger)] pb-4">
                <div className="min-w-0">
                  <span className="liquid-badge-blue inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                    Keterampilan: {activeMission.skill_gap_label}
                  </span>
                  <h2 className="mt-2 text-lg font-bold text-[var(--ink-primary)] sm:text-xl">
                    {activeMission.title}
                  </h2>
                  {activeMission.priority_reason && (
                    <p className="mt-1 text-xs font-medium text-[var(--prism-violet-ink)]">
                      {activeMission.priority_reason}
                    </p>
                  )}
                </div>

                <a
                  href={reminderCalUrl}
                  target="_blank"
                  rel="noreferrer"
                  data-liquid=""
                  className="liquid-glass-btn group min-h-[44px] shrink-0 pl-2 pr-4 text-xs font-semibold"
                >
                  <LiquidIcon icon={Calendar} size="xs" tone="violet" />
                  <span>Ingatkan di Kalender</span>
                </a>
              </div>

              <div className="mt-5 space-y-4">
                {/* Kurasi Video Tutorial */}
                <div
                  className={`rounded-2xl border p-4 backdrop-blur-md transition-colors ${
                    profile.learning_style === 'VISUAL' || profile.learning_style === 'AUDITORI'
                      ? 'border-[var(--prism-violet-border)] bg-[var(--prism-violet-soft)]'
                      : 'border-[var(--border-ledger)] bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--ink-primary)]">
                      <LiquidIcon icon={PlayCircle} size="sm" tone="violet" />
                      <span>Video Tutorial Pilihan</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <GlassSegmentedControl
                        options={VIDEO_LANG_OPTIONS}
                        value={videoLang}
                        onChange={(langOpt) => {
                          setVideoLang(langOpt)
                          if (videosByMission[activeMission.id]) {
                            void handleFetchYouTube(activeMission, { langOverride: langOpt })
                          }
                        }}
                        ariaLabel="Bahasa tutorial YouTube"
                      />

                      <button
                        type="button"
                        data-liquid=""
                        onClick={() => void handleFetchYouTube(activeMission)}
                        disabled={loadingVideoId === activeMission.id}
                        className="liquid-glass-btn-primary group min-h-[42px] pl-2 pr-3.5 text-xs font-semibold disabled:opacity-60"
                      >
                        <LiquidIcon icon={Search} size="xs" tone="prism" />
                        <span>
                          {loadingVideoId === activeMission.id ? 'Mencari...' : 'Muat Video'}
                        </span>
                      </button>

                      {videosByMission[activeMission.id] &&
                        videosByMission[activeMission.id].length > 0 && (
                          <button
                            type="button"
                            data-liquid=""
                            onClick={() => handleSwapVideos(activeMission)}
                            disabled={loadingVideoId === activeMission.id}
                            className="liquid-glass-btn min-h-[42px] px-3.5 text-xs font-semibold disabled:opacity-60"
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Ganti Video</span>
                          </button>
                        )}
                    </div>
                  </div>

                  {videoNotice && (
                    <p
                      role="status"
                      className="mt-2.5 rounded-2xl border border-[var(--prism-blue-border)] bg-[var(--prism-blue-soft)] px-3 py-2 text-xs text-[var(--prism-blue-ink)]"
                    >
                      {videoNotice}
                    </p>
                  )}

                  {loadingVideoId === activeMission.id ? (
                    <div className="mt-3.5 grid gap-3 sm:grid-cols-3">
                      {[0, 1, 2].map((idx) => (
                        <div
                          key={idx}
                          className="space-y-2 rounded-2xl border border-[var(--border-ledger)] bg-[var(--surface-content-solid)] p-2.5"
                        >
                          <LiquidSkeleton className="aspect-video w-full rounded-xl" />
                          <LiquidSkeleton className="h-3.5 w-5/6" />
                          <LiquidSkeleton className="h-3 w-1/2" />
                        </div>
                      ))}
                    </div>
                  ) : videosByMission[activeMission.id] &&
                    videosByMission[activeMission.id].length > 0 ? (
                    <div className="mt-3.5 grid gap-3 sm:grid-cols-3">
                      {videosByMission[activeMission.id].map((vid) => (
                        <a
                          key={vid.videoId}
                          href={vid.watchUrl}
                          target="_blank"
                          rel="noreferrer"
                          data-liquid=""
                          className="liquid-card-interactive group overflow-hidden rounded-2xl border border-[var(--border-ledger)] bg-[var(--surface-content-solid)] p-2 text-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--prism-violet-border)]"
                        >
                          {vid.thumbnailUrl && (
                            <div className="overflow-hidden rounded-xl">
                              <img
                                src={vid.thumbnailUrl}
                                alt={vid.title}
                                width={320}
                                height={180}
                                loading="lazy"
                                className="aspect-video w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            </div>
                          )}
                          <p className="mt-2 line-clamp-2 font-semibold text-[var(--ink-primary)]">
                            {vid.title}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-[var(--ink-muted)]">
                            {vid.channelTitle}
                          </p>
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      Topik pencarian ({videoLang.toUpperCase()}):{' '}
                      <span className="font-mono-data text-[var(--ink-primary)]">
                        {activeQueryForLink}
                      </span>{' '}
                      ·{' '}
                      <a
                        href={`https://www.youtube.com/results?search_query=${encodeURIComponent(activeQueryForLink)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-[var(--prism-violet-ink)] underline"
                      >
                        Buka langsung di YouTube
                      </a>
                    </p>
                  )}
                </div>

                {/* Bahan Bacaan */}
                <div
                  className={`rounded-2xl border p-4 backdrop-blur-md transition-colors ${
                    profile.learning_style === 'READING'
                      ? 'border-[var(--prism-blue-border)] bg-[var(--prism-blue-soft)]'
                      : 'border-[var(--border-ledger)] bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--ink-primary)]">
                    <LiquidIcon icon={FileText} size="sm" tone="blue" />
                    <span>Bahan Bacaan & Panduan Resmi</span>
                  </div>
                  <a
                    href={activeMission.reading_resource_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2.5 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--prism-blue-ink)] underline"
                  >
                    <span>{activeMission.reading_resource_title}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </div>

                {/* Latihan Praktik */}
                <div
                  className={`rounded-2xl border p-4 backdrop-blur-md transition-colors ${
                    profile.learning_style === 'KINESTETIK'
                      ? 'border-[var(--prism-mint-border)] bg-[var(--prism-mint-soft)]'
                      : 'border-[var(--border-ledger)] bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--ink-primary)]">
                    <LiquidIcon icon={Wrench} size="sm" tone="mint" />
                    <span>Latihan Praktik & Karya yang Dihasilkan</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                    {activeMission.kinesthetic_task}
                  </p>
                </div>
              </div>
            </section>

            {/* Form Simpan Bukti Karya */}
            <form onSubmit={handleSubmitProof} className="content-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <LiquidIcon icon={ShieldCheck} size="sm" tone="mint" />
                  <h3 className="text-base font-bold text-[var(--ink-primary)]">
                    Simpan Bukti Karya & Catat Progres
                  </h3>
                </div>
                <LiquidNumber size="sm" tone="mint" className="px-3 text-[11px]">
                  +{activeMission.points} {axisNameMap[activeMission.axis_impact]}
                </LiquidNumber>
              </div>

              <div className="mt-3 rounded-2xl border border-[var(--border-ledger)] bg-[var(--bg-subtle)] p-3.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                <strong className="font-semibold text-[var(--ink-primary)]">
                  Apa manfaatnya setelah dikirim?
                </strong>{' '}
                Tautan karyamu (boleh dari Google Drive, dokumen/spreadsheet, Figma/Canva,
                sertifikat, web portofolio, atau GitHub) akan dicek keaktifannya secara otomatis.
                Jika valid, karyamu tercatat di arsip portofolio, menaikkan skor{' '}
                <strong className="font-semibold text-[var(--ink-primary)]">
                  {axisNameMap[activeMission.axis_impact]}
                </strong>{' '}
                di Ringkasan Saya, dan menambah lencana bukti karya saat kamu melamar di papan Cari
                Rekan Tim.
              </div>

              {proofs[activeMission.id] && (
                <div className="mt-3 rounded-2xl border border-[var(--prism-mint-border)] bg-[var(--prism-mint-soft)] p-3.5 text-xs backdrop-blur-md">
                  <p className="font-semibold text-[var(--prism-mint-ink)]">
                    Karya tersimpan (
                    {proofs[activeMission.id].metadataTitle || proofs[activeMission.id].proofType}):
                  </p>
                  <a
                    href={proofs[activeMission.id].proofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-0.5 block truncate font-mono-data text-[var(--prism-blue-ink)] underline"
                  >
                    {proofs[activeMission.id].proofUrl}
                  </a>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                    Catatan refleksi: {proofs[activeMission.id].reflection}
                  </p>
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="mt-3 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-xs font-medium text-[var(--danger-ink)] backdrop-blur-md"
                >
                  {formError}
                </div>
              )}
              {feedback && (
                <div
                  role="status"
                  className="mt-3 rounded-2xl border border-[var(--prism-mint-border)] bg-[var(--prism-mint-soft)] p-3 text-xs font-semibold text-[var(--prism-mint-ink)] backdrop-blur-md"
                >
                  {feedback}
                </div>
              )}

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="proofType"
                    className="block text-xs font-semibold text-[var(--ink-primary)]"
                  >
                    Media Penyimpanan Karya
                  </label>
                  <select
                    id="proofType"
                    value={proofType}
                    onChange={(e) => setProofType(e.target.value as ProofArtifactType)}
                    className="mt-1.5 min-h-[46px] w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 text-xs text-[var(--ink-primary)]"
                  >
                    <option value="GDRIVE">Google Drive / Docs / Sheets</option>
                    <option value="CERTIFICATE">Portofolio Web / Figma / Sertifikat</option>
                    <option value="TEAM_VALIDATION">Dokumen Proyek / Validasi Tim</option>
                    <option value="GITHUB">Repositori GitHub (Opsional IT/Teknik)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="proofUrl"
                    className="block text-xs font-semibold text-[var(--ink-primary)]"
                  >
                    Tautan Karya Publik (https://)
                  </label>
                  <input
                    id="proofUrl"
                    type="url"
                    required
                    value={proofUrl}
                    onChange={(e) => setProofUrl(e.target.value)}
                    placeholder={
                      proofType === 'GITHUB'
                        ? 'https://github.com/username/nama-repositori-publik'
                        : 'https://docs.google.com/document/d/... atau tautan portofolio publik'
                    }
                    className="mt-1.5 min-h-[46px] w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-4 text-sm text-[var(--ink-primary)]"
                  />
                </div>
              </div>

              <div className="mt-3.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="proofReflection"
                    className="block text-xs font-semibold text-[var(--ink-primary)]"
                  >
                    Ringkasan Singkat Hasil Karyamu (min. 40 karakter)
                  </label>
                  <LiquidNumber
                    size="sm"
                    tone={reflectionReady ? 'mint' : 'neutral'}
                    className="px-2.5 text-[10px]"
                  >
                    {reflectionLen}/40+ kar
                  </LiquidNumber>
                </div>
                <textarea
                  id="proofReflection"
                  rows={3}
                  required
                  value={reflection}
                  onChange={(e) => setReflection(e.target.value)}
                  placeholder="Ceritakan singkat apa yang kamu buat atau analisis, kendala yang dihadapi, dan hasil utamanya."
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-content-solid)] p-3.5 text-xs text-[var(--ink-primary)]"
                />
              </div>

              <button
                type="submit"
                data-liquid=""
                disabled={verifyingProof}
                className="liquid-glass-btn-primary group mt-4 min-h-[48px] pl-2 pr-6 text-sm font-semibold disabled:opacity-60"
              >
                {verifyingProof ? (
                  <>
                    <LiquidIcon icon={BookOpen} size="xs" tone="blue" className="animate-pulse" />
                    <span>Memeriksa Tautan Karya...</span>
                  </>
                ) : (
                  <>
                    <LiquidIcon icon={Upload} size="xs" tone="mint" />
                    <span>Simpan Bukti & Catat Progres</span>
                  </>
                )}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}