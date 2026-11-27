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
import { formatLearningStyle, formatReadinessLabel } from '../../lib/algorithms/profile'
import { getMajorClusterMeta, resolveMajorCluster } from '../../lib/algorithms/majorCluster'
import { pickBestSeniorRoadmap, type MicroMission } from '../../lib/algorithms/growth'
import {
  generateGoalDrivenRoadmap,
  readActiveKrsContext,
} from '../../lib/algorithms/roadmapGenerator'
import {
  verifyProofArtifact,
  type ProofArtifactType,
} from '../../lib/algorithms/proofValidator'
import { SENIOR_ROADMAPS_DATA } from '../growthData'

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
  const krsContext = useMemo(() => readActiveKrsContext(studyProgram), [studyProgram])

  const studentTags = useMemo(() => {
    if (krsContext && krsContext.tags.length > 0) return krsContext.tags
    return clusterMeta.defaultTags
  }, [krsContext, clusterMeta.defaultTags])

  useEffect(() => {
    setProofType(cluster === 'KOMPUTASI_IT' || cluster === 'TEKNIK' ? 'GITHUB' : 'GDRIVE')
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

  const activeMission = missions.find((m) => m.id === activeMissionId) ?? missions[0]
  const verifiedCount = missions.filter((m) => Boolean(proofs[m.id])).length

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
          'Proxy /api/youtube aktif saat dijalankan di Cloudflare Pages atau Wrangler. Gunakan tautan pencarian YouTube langsung di bawah.',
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
      setVideoNotice(err instanceof Error ? err.message : 'Gagal memuat kurasi YouTube API.')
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
        setFormError(result.reason || 'Tautan bukti gagal lolos verifikasi.')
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

      setFeedback(
        alreadyVerified
          ? `Bukti capaian diperbarui (${result.metadataTitle ?? 'Terverifikasi'}).`
          : `Proof-of-Growth terverifikasi (${result.metadataTitle ?? 'Aktif'})! Sumbu ${activeMission.axis_impact
              .toUpperCase()
              .replace('_', '-')} naik +${activeMission.points} poin.`,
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
        title: `Target Misi Hidden Curriculum: ${activeMission.title}`,
        details: `Celah Kompetensi: ${activeMission.skill_gap_label}\nTugas Praktik: ${activeMission.kinesthetic_task}`,
        startIso: '2026-12-05T19:00:00+07:00',
        endIso: '2026-12-05T21:00:00+07:00',
      })
    : '#'

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
            MODUL 3 · GOAL-DRIVEN HIDDEN CURRICULUM · {roadmap.roleLabel.toUpperCase()}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[var(--ink-primary)]">
            Peta Jalan Misi Berbasis KRS, Peran & Gap Vektor St
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Disintesis untuk <strong>{profile.study_program}</strong> dengan target{' '}
            <strong>{roadmap.roleLabel}</strong> ({formatLearningStyle(profile.learning_style)}).
          </p>
        </div>

        <div className="font-mono-data shrink-0 rounded-lg border border-[var(--forest-border)] bg-[var(--forest-100)] px-3.5 py-2 text-xs font-semibold text-[var(--forest-800)]">
          {formatReadinessLabel(profile.readiness_stage)} · {verifiedCount}/{missions.length} Misi
        </div>
      </div>

      {/* Ringkasan 3 Sinyal Pembentuk Roadmap (KRS + Target Peran + Vektor Terlemah) */}
      <section className="ledger-panel grid gap-4 p-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="flex items-center gap-1.5 font-mono-data text-xs font-semibold text-[var(--ochre-ink)]">
            <Target className="h-3.5 w-3.5" aria-hidden="true" />
            PRIORITAS VEKTOR TERLEMAH
          </div>
          <p className="mt-1.5 text-sm font-bold text-[var(--ink-primary)]">
            {roadmap.weakestAxis.code} ({roadmap.weakestAxis.score}/100) ·{' '}
            {roadmap.weakestAxis.label}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Misi yang mendongkrak sumbu {roadmap.weakestAxis.code} ditempatkan di urutan teratas
            agar pertumbuhan profil Anda seimbang.
          </p>
        </div>

        <div className="border-t border-[var(--border-ledger)] pt-3 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
          <p className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
            KONTEKS MATA KULIAH SMART KRS
          </p>
          {roadmap.krsContextUsed ? (
            <>
              <p className="mt-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                Tersinkronisasi: {roadmap.krsCourseHighlights.join(' · ')}
              </p>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                Misi #1 otomatis dibentuk dari mata kuliah aktif/BYOC di Smart KRS Anda.
              </p>
            </>
          ) : (
            <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
              Buka{' '}
              <Link to="/app/krs" className="font-semibold text-[var(--forest-700)] underline">
                Smart KRS (BYOC)
              </Link>{' '}
              untuk menyinkronkan mata kuliah prodi {profile.study_program} ke generator misi ini.
            </p>
          )}
        </div>

        <div className="border-t border-[var(--border-ledger)] pt-3 lg:col-span-3 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
          <p className="font-mono-data text-xs font-semibold text-[var(--ink-muted)]">
            ACUAN ALUMNI ({clusterMeta.shortLabel.toUpperCase()})
          </p>
          <p className="mt-1.5 text-xs font-bold text-[var(--ink-primary)]">
            {matchedSenior.senior.persona_label}
          </p>
          <p className="mt-1 font-mono-data text-[11px] text-[var(--forest-700)]">
            Cosine Similarity: {matchedSenior.score.toFixed(3)}
          </p>
        </div>
      </section>

      {/* Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          <h2 className="text-sm font-bold text-[var(--ink-primary)]">
            Daftar Misi Belajar Mikro (Semester {profile.active_semester})
          </h2>

          {missions.map((mission) => {
            const isSelected = activeMission?.id === mission.id
            const isDone = Boolean(proofs[mission.id])
            const isKrsGap = mission.origin === 'KRS_GAP'
            const isWeakestBoost = mission.axis_impact === roadmap.weakestAxis.axis

            return (
              <button
                key={mission.id}
                type="button"
                onClick={() => {
                  setActiveMissionId(mission.id)
                  setFeedback(null)
                  setFormError(null)
                }}
                className={`w-full rounded-lg border p-4 text-left transition-colors ${
                  isSelected
                    ? 'border-[var(--forest-700)] bg-white ring-1 ring-[var(--forest-700)]'
                    : 'border-[var(--border-ledger)] bg-white hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono-data text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isKrsGap && (
                      <span className="rounded bg-[var(--forest-100)] px-1.5 py-0.5 font-semibold text-[var(--forest-800)]">
                        KRS GAP
                      </span>
                    )}
                    {isWeakestBoost && (
                      <span className="rounded bg-[var(--ochre-100)] px-1.5 py-0.5 font-semibold text-[var(--ochre-ink)]">
                        PRIORITAS {roadmap.weakestAxis.code}
                      </span>
                    )}
                    {!isKrsGap && !isWeakestBoost && (
                      <span className="text-[var(--ink-muted)]">
                        Target Sem {mission.semester_target}
                      </span>
                    )}
                  </div>

                  {isDone ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--forest-700)]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Terverifikasi (+{mission.points})
                    </span>
                  ) : (
                    <span className="text-[var(--ink-muted)]">
                      +{mission.points} {mission.axis_impact.toUpperCase().replace('_', '-')}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-sm font-bold text-[var(--ink-primary)]">{mission.title}</p>
                <p className="mt-1 text-xs text-[var(--ink-secondary)]">{mission.skill_gap_label}</p>
              </button>
            )
          })}
        </div>

        {activeMission && (
          <div className="space-y-5 lg:col-span-7">
            <section className="ledger-panel p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-ledger)] pb-4">
                <div>
                  <span className="font-mono-data text-xs font-semibold text-[var(--ochre-ink)]">
                    SKILL-GAP: {activeMission.skill_gap_label.toUpperCase()}
                  </span>
                  <h2 className="mt-1 text-lg font-bold text-[var(--ink-primary)]">
                    {activeMission.title}
                  </h2>
                  {activeMission.priority_reason && (
                    <p className="mt-1 text-xs font-medium text-[var(--forest-700)]">
                      {activeMission.priority_reason}
                    </p>
                  )}
                </div>
                <a
                  href={reminderCalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  <Calendar className="h-3.5 w-3.5 text-[var(--forest-700)]" aria-hidden="true" />
                  Jadwalkan Misi
                </a>
              </div>

              <div className="mt-5 space-y-4">
                {/* Modalitas Visual & Auditori (YouTube Reranked + Ganti Video + ID/EN) */}
                <div
                  className={`rounded-lg border p-4 ${
                    profile.learning_style === 'VISUAL' || profile.learning_style === 'AUDITORI'
                      ? 'border-[var(--forest-border)] bg-[var(--forest-100)]/60'
                      : 'border-[var(--border-ledger)] bg-[var(--bg-canvas)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                      <PlayCircle className="h-4 w-4 text-[var(--forest-700)]" aria-hidden="true" />
                      <span>Kurasi Video Tutorial (YouTube API v3)</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div
                        className="inline-flex rounded-lg border border-[var(--border-strong)] bg-white p-0.5 font-mono-data text-xs"
                        role="group"
                        aria-label="Bahasa tutorial YouTube"
                      >
                        {(['id', 'en'] as const).map((langOpt) => (
                          <button
                            key={langOpt}
                            type="button"
                            onClick={() => {
                              setVideoLang(langOpt)
                              if (videosByMission[activeMission.id]) {
                                void handleFetchYouTube(activeMission, { langOverride: langOpt })
                              }
                            }}
                            className={`min-h-[34px] rounded px-2.5 font-semibold uppercase ${
                              videoLang === langOpt
                                ? 'bg-[var(--forest-700)] text-white'
                                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {langOpt}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleFetchYouTube(activeMission)}
                        disabled={loadingVideoId === activeMission.id}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--forest-700)] px-3 text-xs font-semibold text-white hover:bg-[var(--forest-800)] disabled:opacity-60"
                      >
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                        {loadingVideoId === activeMission.id ? 'Mengkurasi...' : 'Muat Video'}
                      </button>

                      {videosByMission[activeMission.id] &&
                        videosByMission[activeMission.id].length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleSwapVideos(activeMission)}
                            disabled={loadingVideoId === activeMission.id}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            Ganti Video
                          </button>
                        )}
                    </div>
                  </div>

                  {videoNotice && (
                    <p role="status" className="mt-2 text-xs text-[var(--ochre-ink)]">
                      {videoNotice}
                    </p>
                  )}

                  {videosByMission[activeMission.id] &&
                  videosByMission[activeMission.id].length > 0 ? (
                    <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                      {videosByMission[activeMission.id].map((vid) => (
                        <a
                          key={vid.videoId}
                          href={vid.watchUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded border border-[var(--border-ledger)] bg-white p-2 text-xs hover:border-[var(--forest-700)]"
                        >
                          {vid.thumbnailUrl && (
                            <img
                              src={vid.thumbnailUrl}
                              alt={vid.title}
                              width={320}
                              height={180}
                              className="aspect-video w-full rounded object-cover"
                            />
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
                    <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                      Kata kunci kurasi ({videoLang.toUpperCase()}):{' '}
                      <span className="font-mono-data">{activeQueryForLink}</span> ·{' '}
                      <a
                        href={`https://www.youtube.com/results?search_query=${encodeURIComponent(activeQueryForLink)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-[var(--forest-700)] underline"
                      >
                        Buka langsung di YouTube
                      </a>
                    </p>
                  )}
                </div>

                {/* Modalitas Reading */}
                <div
                  className={`rounded-lg border p-4 ${
                    profile.learning_style === 'READING'
                      ? 'border-[var(--forest-border)] bg-[var(--forest-100)]/60'
                      : 'border-[var(--border-ledger)] bg-[var(--bg-canvas)]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                    <FileText className="h-4 w-4 text-[var(--forest-700)]" aria-hidden="true" />
                    <span>Reading / Writing (Panduan & Referensi Resmi)</span>
                  </div>
                  <a
                    href={activeMission.reading_resource_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--forest-700)] underline"
                  >
                    {activeMission.reading_resource_title}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>

                {/* Modalitas Kinestetik / Praktik Mandiri */}
                <div
                  className={`rounded-lg border p-4 ${
                    profile.learning_style === 'KINESTETIK'
                      ? 'border-[var(--forest-border)] bg-[var(--forest-100)]/60'
                      : 'border-[var(--border-ledger)] bg-[var(--bg-canvas)]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                    <Wrench className="h-4 w-4 text-[var(--forest-700)]" aria-hidden="true" />
                    <span>Praktik Mandiri / Deliverable Proyek</span>
                  </div>
                  <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                    {activeMission.kinesthetic_task}
                  </p>
                </div>
              </div>
            </section>

            {/* Form Proof-of-Growth dengan Validasi HTTP/GitHub Backend & Refleksi */}
            <form onSubmit={handleSubmitProof} className="ledger-panel p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[var(--forest-700)]" aria-hidden="true" />
                  <h3 className="text-base font-bold text-[var(--ink-primary)]">
                    Verifikasi Bukti Capaian (Proof-of-Growth)
                  </h3>
                </div>
                <span className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                  +{activeMission.points} {activeMission.axis_impact.toUpperCase().replace('_', '-')}
                </span>
              </div>

              <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
                Sistem memeriksa keaslian URL (status HTTP aktif / eksistensi repositori publik
                GitHub) dan menolak tautan dummy sebelum menaikkan skor vektor St.
              </p>

              {proofs[activeMission.id] && (
                <div className="mt-3 rounded-lg border border-[var(--forest-border)] bg-[var(--forest-100)] p-3 text-xs text-[var(--forest-800)]">
                  <p className="font-semibold">
                    Bukti terverifikasi ({proofs[activeMission.id].metadataTitle || proofs[activeMission.id].proofType}):
                  </p>
                  <a
                    href={proofs[activeMission.id].proofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-0.5 block truncate font-mono-data underline"
                  >
                    {proofs[activeMission.id].proofUrl}
                  </a>
                  <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                    Refleksi: {proofs[activeMission.id].reflection}
                  </p>
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="mt-3 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-xs font-medium text-[var(--danger-ink)]"
                >
                  {formError}
                </div>
              )}
              {feedback && (
                <div
                  role="status"
                  className="mt-3 rounded-lg border border-[var(--forest-border)] bg-[var(--forest-100)] p-3 text-xs font-semibold text-[var(--forest-800)]"
                >
                  {feedback}
                </div>
              )}

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="proofType" className="block text-xs font-semibold text-[var(--ink-primary)]">
                    Jenis Bukti
                  </label>
                  <select
                    id="proofType"
                    value={proofType}
                    onChange={(e) => setProofType(e.target.value as ProofArtifactType)}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-xs text-[var(--ink-primary)]"
                  >
                    <option value="GDRIVE">Dokumen / Karya Google Drive</option>
                    <option value="GITHUB">Repositori GitHub Publik</option>
                    <option value="CERTIFICATE">Tautan Sertifikat / Karya Web</option>
                    <option value="TEAM_VALIDATION">Tautan Validasi Tim / Portofolio</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="proofUrl" className="block text-xs font-semibold text-[var(--ink-primary)]">
                    Tautan Bukti Publik (https://)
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
                        : 'https://docs.google.com/document/d/<ID_PUBLIK_MIN_22_KARAKTER>'
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm text-[var(--ink-primary)]"
                  />
                </div>
              </div>

              <div className="mt-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="proofReflection"
                    className="block text-xs font-semibold text-[var(--ink-primary)]"
                  >
                    Ringkasan Refleksi & Hasil Uji Karya (Wajib, min. 40 karakter)
                  </label>
                  <span className="font-mono-data text-[11px] text-[var(--ink-muted)]">
                    {reflection.trim().length}/40+ karakter
                  </span>
                </div>
                <textarea
                  id="proofReflection"
                  rows={3}
                  required
                  value={reflection}
                  onChange={(e) => setReflection(e.target.value)}
                  placeholder="Jelaskan singkat apa yang Anda bangun/analisis, kendala utama yang diselesaikan, dan angka/temuan dari hasil uji karya Anda."
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white p-3 text-xs text-[var(--ink-primary)]"
                />
              </div>

              <button
                type="submit"
                disabled={verifyingProof}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--forest-700)] px-5 text-sm font-semibold text-white hover:bg-[var(--forest-800)] disabled:opacity-60"
              >
                {verifyingProof ? (
                  <>
                    <BookOpen className="h-4 w-4 animate-pulse" aria-hidden="true" />
                    Memverifikasi URL & Metadata...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    Verifikasi Bukti & Naikkan Vektor St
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