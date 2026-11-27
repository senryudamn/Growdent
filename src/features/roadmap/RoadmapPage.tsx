import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  PlayCircle,
  Search,
  Upload,
  Wrench,
} from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import { supabase } from '../../lib/supabase'
import { buildGoogleCalendarUrl } from '../../lib/calendar'
import { formatLearningStyle, formatReadinessLabel } from '../../lib/algorithms/profile'
import { detectMajorCluster, getMajorClusterMeta } from '../../lib/algorithms/majorCluster'
import { pickBestSeniorRoadmap, type MicroMission } from '../../lib/algorithms/growth'
import { MEKATRONIKA_COURSES } from '../krs/curriculumData'
import { SENIOR_ROADMAPS_DATA } from '../growthData'

const PROOF_STORAGE_KEY = 'growdent_proofs_v1'

interface VerifiedProof {
  missionId: string
  proofUrl: string
  proofType: 'GITHUB' | 'GDRIVE' | 'CERTIFICATE' | 'TEAM_VALIDATION'
  submittedAt: string
}

interface YouTubeVideoItem {
  videoId: string
  title: string
  channelTitle: string
  thumbnailUrl: string
  watchUrl: string
}

function readStudentCourseTags(studyProgram: string): string[] {
  const clusterMeta = getMajorClusterMeta(studyProgram)
  if (clusterMeta.cluster !== 'TEKNIK') {
    return clusterMeta.defaultTags
  }

  try {
    const raw = localStorage.getItem('growdent_krs_state_v1')
    if (!raw) return clusterMeta.defaultTags
    const parsed = JSON.parse(raw) as { passedCodes?: string[]; plannedCodes?: string[] }
    const codes = new Set([...(parsed.passedCodes ?? []), ...(parsed.plannedCodes ?? [])])
    const tags = MEKATRONIKA_COURSES.filter((c) => codes.has(c.course_code)).flatMap(
      (c) => c.competency_tags,
    )
    return tags.length > 0 ? tags : clusterMeta.defaultTags
  } catch {
    return clusterMeta.defaultTags
  }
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
  const [proofType, setProofType] = useState<VerifiedProof['proofType']>('GDRIVE')
  const [feedback, setFeedback] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const [videosByMission, setVideosByMission] = useState<Record<string, YouTubeVideoItem[]>>({})
  const [loadingVideoId, setLoadingVideoId] = useState<string | null>(null)
  const [videoNotice, setVideoNotice] = useState<string | null>(null)

  const studyProgram = profile?.study_program ?? ''
  const clusterMeta = useMemo(() => getMajorClusterMeta(studyProgram), [studyProgram])
  const studentTags = useMemo(() => readStudentCourseTags(studyProgram), [studyProgram])

  useEffect(() => {
    const cluster = detectMajorCluster(studyProgram)
    setProofType(cluster === 'TEKNIK' ? 'GITHUB' : 'GDRIVE')
  }, [studyProgram])

  const matched = useMemo(() => {
    if (!profile) return null
    return pickBestSeniorRoadmap({
      profile,
      studentTags,
      seniors: SENIOR_ROADMAPS_DATA,
    })
  }, [profile, studentTags])

  const missions: MicroMission[] = useMemo(() => {
    if (!matched || !profile) return []
    return matched.senior.milestones.filter(
      (m) => !m.required_for_levels || m.required_for_levels.includes(profile.baseline_level),
    )
  }, [matched, profile])

  useEffect(() => {
    if (missions.length > 0 && !missions.some((m) => m.id === activeMissionId)) {
      setActiveMissionId(missions[0].id)
    }
  }, [missions, activeMissionId])

  useEffect(() => {
    localStorage.setItem(PROOF_STORAGE_KEY, JSON.stringify(proofs))
  }, [proofs])

  if (!profile || !matched) return null

  const activeMission = missions.find((m) => m.id === activeMissionId) ?? missions[0]
  const verifiedCount = missions.filter((m) => Boolean(proofs[m.id])).length

  async function handleFetchYouTube(mission: MicroMission) {
    setLoadingVideoId(mission.id)
    setVideoNotice(null)
    try {
      const resp = await fetch(`/api/youtube?q=${encodeURIComponent(mission.youtube_query)}`)
      const ct = resp.headers.get('content-type') ?? ''
      if (!ct.includes('application/json')) {
        throw new Error(
          'Proxy /api/youtube aktif saat dijalankan lewat Wrangler atau Cloudflare Pages. Gunakan tautan pencarian YouTube langsung di bawah.',
        )
      }
      const data = (await resp.json()) as {
        source?: string
        items?: YouTubeVideoItem[]
        message?: string
      }
      if (!data.items || data.items.length === 0) {
        setVideoNotice(
          data.message || 'Belum ada video terambil dari YouTube API. Gunakan tautan pencarian langsung.',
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

  async function handleSubmitProof(e: FormEvent) {
    e.preventDefault()
    if (!activeMission || !profile) return
    setFormError(null)
    setFeedback(null)

    const trimmed = proofUrl.trim()
    if (!/^https?:\/\/.+/i.test(trimmed)) {
      setFormError(
        'Masukkan tautan bukti valid berawalan https:// (Google Drive, GitHub, atau sertifikat).',
      )
      return
    }

    const alreadyVerified = Boolean(proofs[activeMission.id])
    const record: VerifiedProof = {
      missionId: activeMission.id,
      proofUrl: trimmed,
      proofType,
      submittedAt: new Date().toISOString(),
    }

    setProofs((prev) => ({ ...prev, [activeMission.id]: record }))
    setProofUrl('')

    if (!alreadyVerified) {
      const currentVal = profile.state_vector_st[activeMission.axis_impact]
      await updateStateVector({
        [activeMission.axis_impact]: Math.min(100, currentVal + activeMission.points),
      })
    }

    if (supabase && !profile.is_demo) {
      const { data: authData } = await supabase.auth.getUser()
      if (authData.user) {
        await supabase.from('pilot_telemetry').upsert(
          {
            user_id: authData.user.id,
            mission_id: activeMission.id,
            mission_title: activeMission.title,
            modality: profile.learning_style,
            status: 'VERIFIED',
            proof_url: trimmed,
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
        ? `Bukti capaian untuk "${activeMission.title}" diperbarui.`
        : `Proof-of-Growth terverifikasi! Sumbu ${activeMission.axis_impact.toUpperCase().replace('_', '-')} naik +${activeMission.points} poin.`,
    )
  }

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
            MODUL 3 · REVERSE-GROWTH PATHFINDING · {clusterMeta.label.toUpperCase()}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[var(--ink-primary)]">
            Hidden Curriculum & Peta Jalan Dinamis
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Disesuaikan untuk <strong>{profile.study_program}</strong> agar menutup celah materi
            kelas terhadap standar lomba dan industri ({formatLearningStyle(profile.learning_style)}).
          </p>
        </div>

        <div className="font-mono-data shrink-0 rounded-lg border border-[var(--forest-border)] bg-[var(--forest-100)] px-3.5 py-2 text-xs font-semibold text-[var(--forest-800)]">
          Kesiapan: {formatReadinessLabel(profile.readiness_stage)} · {verifiedCount}/{missions.length}{' '}
          Misi
        </div>
      </div>

      {/* Kartu Kecocokan Profil Senior */}
      <section className="ledger-panel p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                ACUAN SENIOR TERDEKAT
              </span>
              <span className="font-mono-data rounded border border-[var(--border-ledger)] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs text-[var(--ink-primary)]">
                Weighted Cosine Score: {matched.score.toFixed(3)}
              </span>
              {matched.usedRuleFallback && (
                <span className="font-mono-data rounded border border-[var(--ochre-border)] bg-[var(--ochre-100)] px-2 py-0.5 text-xs text-[var(--ochre-ink)]">
                  Rule-Based Fallback Aktif
                </span>
              )}
            </div>
            <h2 className="mt-1.5 text-base font-bold text-[var(--ink-primary)]">
              {matched.senior.persona_label}
            </h2>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              Rekam jejak acuan: {matched.senior.achievement_highlight}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 font-mono-data text-xs">
            <div className="rounded border border-[var(--border-ledger)] bg-[var(--bg-canvas)] px-3 py-2 text-center">
              <p className="text-[10px] text-[var(--ink-muted)]">Kompetensi (0.5)</p>
              <p className="mt-0.5 font-bold text-[var(--forest-700)]">
                {matched.courseSim.toFixed(2)}
              </p>
            </div>
            <div className="rounded border border-[var(--border-ledger)] bg-[var(--bg-canvas)] px-3 py-2 text-center">
              <p className="text-[10px] text-[var(--ink-muted)]">Bekal (0.25)</p>
              <p className="mt-0.5 font-bold text-[var(--forest-700)]">
                {matched.backgroundSim.toFixed(2)}
              </p>
            </div>
            <div className="rounded border border-[var(--border-ledger)] bg-[var(--bg-canvas)] px-3 py-2 text-center">
              <p className="text-[10px] text-[var(--ink-muted)]">Sem (0.25)</p>
              <p className="mt-0.5 font-bold text-[var(--forest-700)]">
                {matched.semesterSim.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          <h2 className="text-sm font-bold text-[var(--ink-primary)]">
            Daftar Misi Belajar Mikro (Semester {profile.active_semester} menuju Lulus)
          </h2>

          {missions.map((mission) => {
            const isSelected = activeMission?.id === mission.id
            const isDone = Boolean(proofs[mission.id])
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
                <div className="flex items-center justify-between gap-2 font-mono-data text-xs">
                  <span className="text-[var(--ochre-ink)]">Target Sem {mission.semester_target}</span>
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
                      <span>Visual & Auditori (YouTube Data API v3)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleFetchYouTube(activeMission)}
                      disabled={loadingVideoId === activeMission.id}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--forest-700)] px-3 text-xs font-semibold text-white hover:bg-[var(--forest-800)] disabled:opacity-60"
                    >
                      <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      {loadingVideoId === activeMission.id ? 'Mengkurasi...' : 'Muat Video Terkurasi'}
                    </button>
                  </div>

                  {videoNotice && (
                    <p className="mt-2 text-xs text-[var(--ochre-ink)]">{videoNotice}</p>
                  )}

                  {videosByMission[activeMission.id] && videosByMission[activeMission.id].length > 0 ? (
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
                      Kata kunci kurasi:{' '}
                      <span className="font-mono-data">{activeMission.youtube_query}</span> ·{' '}
                      <a
                        href={`https://www.youtube.com/results?search_query=${encodeURIComponent(activeMission.youtube_query)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-[var(--forest-700)] underline"
                      >
                        Buka langsung di YouTube
                      </a>
                    </p>
                  )}
                </div>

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

                <div
                  className={`rounded-lg border p-4 ${
                    profile.learning_style === 'KINESTETIK'
                      ? 'border-[var(--forest-border)] bg-[var(--forest-100)]/60'
                      : 'border-[var(--border-ledger)] bg-[var(--bg-canvas)]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                    <Wrench className="h-4 w-4 text-[var(--forest-700)]" aria-hidden="true" />
                    <span>Praktik Mandiri / Mini-Project</span>
                  </div>
                  <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                    {activeMission.kinesthetic_task}
                  </p>
                </div>
              </div>
            </section>

            <form onSubmit={handleSubmitProof} className="ledger-panel p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[var(--forest-700)]" aria-hidden="true" />
                  <h3 className="text-base font-bold text-[var(--ink-primary)]">
                    Unggah Bukti Capaian (Proof-of-Growth)
                  </h3>
                </div>
                <span className="font-mono-data text-xs text-[var(--forest-700)]">
                  +{activeMission.points} {activeMission.axis_impact.toUpperCase().replace('_', '-')}
                </span>
              </div>

              {proofs[activeMission.id] && (
                <div className="mt-3 rounded-lg border border-[var(--forest-border)] bg-[var(--forest-100)] p-3 text-xs text-[var(--forest-800)]">
                  Bukti terverifikasi ({proofs[activeMission.id].proofType}):{' '}
                  <a
                    href={proofs[activeMission.id].proofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono-data underline"
                  >
                    {proofs[activeMission.id].proofUrl}
                  </a>
                </div>
              )}

              {formError && (
                <p role="alert" className="mt-3 text-xs font-medium text-[var(--danger-ink)]">
                  {formError}
                </p>
              )}
              {feedback && (
                <p role="status" className="mt-3 text-xs font-semibold text-[var(--forest-800)]">
                  {feedback}
                </p>
              )}

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="proofType" className="block text-xs font-semibold text-[var(--ink-primary)]">
                    Jenis Bukti
                  </label>
                  <select
                    id="proofType"
                    value={proofType}
                    onChange={(e) => setProofType(e.target.value as VerifiedProof['proofType'])}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-xs text-[var(--ink-primary)]"
                  >
                    <option value="GDRIVE">Dokumen / Karya Google Drive</option>
                    <option value="GITHUB">Repositori GitHub</option>
                    <option value="CERTIFICATE">Tautan Sertifikat</option>
                    <option value="TEAM_VALIDATION">Validasi Ketua Tim</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="proofUrl" className="block text-xs font-semibold text-[var(--ink-primary)]">
                    Tautan Bukti (URL)
                  </label>
                  <input
                    id="proofUrl"
                    type="url"
                    required
                    value={proofUrl}
                    onChange={(e) => setProofUrl(e.target.value)}
                    placeholder={
                      clusterMeta.cluster === 'TEKNIK'
                        ? 'https://github.com/username/proyek-sensor'
                        : 'https://docs.google.com/document/d/...'
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm text-[var(--ink-primary)]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--forest-700)] px-5 text-sm font-semibold text-white hover:bg-[var(--forest-800)]"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Verifikasi Bukti & Naikkan Vektor St
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}