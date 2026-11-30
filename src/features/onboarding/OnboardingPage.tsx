import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  GraduationCap,
  LogOut,
  ShieldCheck,
} from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import {
  detectMajorCluster,
  formatOutputRoleLabel,
  getAxisLabelsForCluster,
  getMajorClusterMeta,
  MAJOR_CLUSTER_OPTIONS,
  TARGET_OUTPUT_ROLE_OPTIONS,
} from '../../lib/algorithms/majorCluster'
import {
  deriveBaselineLevel,
  deriveReadinessStage,
  evaluatePriorKnowledgeAlignment,
  formatLearningStyle,
} from '../../lib/algorithms/profile'
import {
  evaluatePlacementQuiz,
  getPlacementQuestionsForCluster,
} from '../../lib/algorithms/placementQuiz'
import {
  getFallbackSnpmbCatalog,
  loadSnpmbCatalog,
  type SnpmbCatalogData,
} from '../../data/snpmbCatalog'
import { SearchableCombobox } from '../../components/ui/SearchableCombobox'
import {
  LiquidAmbientBackdrop,
  LiquidIcon,
  LiquidNumber,
  LiquidSkeleton,
  ScrollProgressBar,
  ThemeTogglePill,
  type LiquidTone,
} from '../../components/ui/LiquidPrimitives'
import type {
  KrsPriority,
  MajorCluster,
  SchoolBackground,
  TargetOutputRole,
} from '../../types/growdent'

const AXIS_TONES: LiquidTone[] = ['violet', 'blue', 'mint', 'prism']

function GoogleGlyph() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.4v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.39 14.33a7.2 7.2 0 0 1 0-4.66V6.58H1.4a12 12 0 0 0 0 10.84l3.99-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.4 6.58l3.99 3.09A7.16 7.16 0 0 1 12 4.75Z"
      />
    </svg>
  )
}

function getFriendlyStageDisplay(stage: ReturnType<typeof deriveReadinessStage>): {
  label: string
  badgeClass: string
} {
  if (stage === 'RESEARCH_INDUSTRY_SPECIALIST') {
    return { label: 'Siap Karier & Riset', badgeClass: 'liquid-badge-mint' }
  }
  if (stage === 'COMPETITION_READY') {
    return { label: 'Siap Berkarya & Lomba', badgeClass: 'liquid-badge-blue' }
  }
  return { label: 'Tahap Bangun Fondasi', badgeClass: 'liquid-badge-violet' }
}

export function OnboardingPage() {
  const {
    profile,
    authUser,
    isProfileRegistered,
    loading,
    error,
    signInWithGoogle,
    activateDemoMode,
    saveProfile,
    signOut,
    clearError,
  } = useProfile()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  // Deteksi apakah pengguna baru saja kembali dari redirect Google OAuth
  const returningFromOAuthRef = useRef<boolean>(
    searchParams.get('auth') === 'callback' ||
      searchParams.has('code') ||
      (typeof window !== 'undefined' && window.location.hash.includes('access_token=')),
  )

  const [catalog, setCatalog] = useState<SnpmbCatalogData>(() => getFallbackSnpmbCatalog())
  useEffect(() => {
    let mounted = true
    void loadSnpmbCatalog().then((loaded) => {
      if (mounted) setCatalog(loaded)
    })
    return () => {
      mounted = false
    }
  }, [])

  // Izinkan mode lokal tanpa Google hanya jika user secara eksplisit memilihnya
  const [bypassGoogleGate, setBypassGoogleGate] = useState<boolean>(
    () => Boolean(profile && !profile.is_demo && profile.id.startsWith('local-')),
  )
  const [oauthRedirecting, setOauthRedirecting] = useState(false)

  // Langkah 1: Data Kuliah | Langkah 2: Tes Pemetaan Awal (5 Soal Prodi)
  const [step, setStep] = useState<1 | 2>(1)

  const initialMajor = profile && !profile.is_demo ? profile.study_program : ''
  const initialCluster =
    profile && !profile.is_demo
      ? (profile.major_cluster ?? (initialMajor ? detectMajorCluster(initialMajor) : 'TEKNIK'))
      : 'TEKNIK'

  const [fullName, setFullName] = useState(
    profile && !profile.is_demo ? profile.full_name : (authUser?.fullName ?? ''),
  )
  const [nim, setNim] = useState(profile && !profile.is_demo ? (profile.nim ?? '') : '')
  const [university, setUniversity] = useState(
    profile && !profile.is_demo ? (profile.university ?? '') : '',
  )
  const [studyProgram, setStudyProgram] = useState(initialMajor)
  const [majorCluster, setMajorCluster] = useState<MajorCluster>(initialCluster)
  const [clusterManualOverride, setClusterManualOverride] = useState<boolean>(false)
  const [activeSemester, setActiveSemester] = useState<number>(
    profile && !profile.is_demo ? profile.active_semester : 3,
  )
  const [schoolBackground, setSchoolBackground] = useState<SchoolBackground>(
    profile && !profile.is_demo ? profile.school_background : 'SMA_IPA',
  )

  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [overrideOutputRole, setOverrideOutputRole] = useState<TargetOutputRole | ''>('')
  const [overrideKrsPriority, setOverrideKrsPriority] = useState<KrsPriority | ''>('')

  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // 1. Jika baru kembali dari Google OAuth dan akun SUDAH terdaftar -> langsung masuk /app
  useEffect(() => {
    if (loading) return
    if (returningFromOAuthRef.current && authUser && isProfileRegistered) {
      navigate('/app', { replace: true })
    }
  }, [loading, authUser, isProfileRegistered, navigate])

  // 2. Isi otomatis nama dari Google atau data tersimpan saat profil selesai dimuat
  useEffect(() => {
    if (profile && !profile.is_demo) {
      setFullName((curr) => curr || profile.full_name)
      setNim((curr) => curr || profile.nim || '')
      setUniversity((curr) => curr || profile.university || '')
      setStudyProgram((curr) => curr || profile.study_program || '')
      if (profile.major_cluster) setMajorCluster(profile.major_cluster)
      setActiveSemester(profile.active_semester)
      setSchoolBackground(profile.school_background)
    } else if (authUser?.fullName) {
      setFullName((curr) => curr || authUser.fullName)
    }
  }, [profile, authUser])

  const effectiveMajor = studyProgram.trim() || 'Program Studi Umum'
  const clusterMeta = getMajorClusterMeta(effectiveMajor, majorCluster)
  const axisLabels = getAxisLabelsForCluster(majorCluster)
  const questions = useMemo(() => getPlacementQuestionsForCluster(majorCluster), [majorCluster])
  const answeredCount = questions.filter((q) => Boolean(answers[q.id])).length
  const allAnswered = answeredCount === questions.length

  const alignmentInfo = evaluatePriorKnowledgeAlignment(
    schoolBackground,
    effectiveMajor,
    majorCluster,
  )

  const quizResult = useMemo(
    () =>
      evaluatePlacementQuiz({
        cluster: majorCluster,
        studyProgram: effectiveMajor,
        activeSemester,
        schoolBackground,
        answers,
        overrideOutputRole: overrideOutputRole || undefined,
        overrideKrsPriority: overrideKrsPriority || undefined,
      }),
    [
      majorCluster,
      effectiveMajor,
      activeSemester,
      schoolBackground,
      answers,
      overrideOutputRole,
      overrideKrsPriority,
    ],
  )

  const previewReadiness = deriveReadinessStage(quizResult.stateVector)
  const previewStageInfo = getFriendlyStageDisplay(previewReadiness)

  // Tentukan apakah pengguna masih di Gerbang Login Google (sebelum pengisian identitas)
  const showGoogleGate = !authUser && !bypassGoogleGate

  async function handleGoogleLoginClick() {
    setFormError(null)
    clearError()
    setOauthRedirecting(true)
    try {
      await signInWithGoogle()
    } finally {
      setOauthRedirecting(false)
    }
  }

  async function handleSwitchGoogleAccount() {
    await signOut()
    setBypassGoogleGate(false)
    setStep(1)
    setFullName('')
    setNim('')
    setUniversity('')
    setStudyProgram('')
    setAnswers({})
  }

  function handleStudyProgramChange(nextMajor: string) {
    setStudyProgram(nextMajor)
    if (!clusterManualOverride && nextMajor.trim().length >= 3) {
      const detected = detectMajorCluster(nextMajor)
      if (detected !== majorCluster) {
        setMajorCluster(detected)
        setAnswers({})
        setOverrideOutputRole('')
      }
    }
  }

  function handleClusterChange(nextCluster: MajorCluster) {
    setMajorCluster(nextCluster)
    setClusterManualOverride(true)
    setAnswers({})
    setOverrideOutputRole('')
  }

  function handleResetClusterAuto() {
    setClusterManualOverride(false)
    if (studyProgram.trim().length >= 3) {
      const detected = detectMajorCluster(studyProgram)
      if (detected !== majorCluster) {
        setMajorCluster(detected)
        setAnswers({})
        setOverrideOutputRole('')
      }
    }
  }

  function handleGoToQuiz(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    clearError()

    if (!fullName.trim()) {
      setFormError('Isi nama lengkapmu lebih dulu untuk melanjutkan ke tes pemetaan awal.')
      return
    }
    if (!university.trim()) {
      setFormError('Pilih atau ketik Asal Kampusmu (contoh: Universitas Gadjah Mada).')
      return
    }
    if (!studyProgram.trim()) {
      setFormError(
        'Pilih atau ketik Program Studimu (contoh: S1 Manajemen, S1 Teknologi Informasi, atau S1 Psikologi).',
      )
      return
    }

    setStep(2)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function finalizeAndEnterWorkspace(requireFullQuiz: boolean) {
    setFormError(null)
    clearError()

    if (!fullName.trim() || !university.trim() || !studyProgram.trim()) {
      setStep(1)
      setFormError('Nama lengkap, Asal Kampus, dan Program Studi wajib diisi.')
      return
    }

    if (requireFullQuiz && !allAnswered) {
      setFormError(
        `Jawab seluruh 5 pertanyaan pemetaan awal (${answeredCount}/5 terjawab) agar peta jalanmu akurat.`,
      )
      return
    }

    setSubmitting(true)
    try {
      const resolvedId = authUser?.id || (profile && !profile.is_demo ? profile.id : `local-${Date.now()}`)
      const resolvedEmail =
        authUser?.email ||
        (profile && !profile.is_demo ? profile.email : 'mahasiswa@growdent.id')

      await saveProfile({
        id: resolvedId,
        full_name: fullName.trim(),
        email: resolvedEmail,
        nim: nim.trim() || undefined,
        university: university.trim(),
        study_program: studyProgram.trim(),
        major_cluster: majorCluster,
        target_output_role: quizResult.targetOutputRole,
        active_semester: activeSemester,
        school_background: schoolBackground,
        baseline_level: deriveBaselineLevel(schoolBackground),
        learning_style: quizResult.learningStyle,
        target_track: quizResult.targetTrack,
        krs_priority: quizResult.krsPriority,
        state_vector_st: quizResult.stateVector,
        readiness_stage: previewReadiness,
        diagnostic_summary: quizResult.summary,
        is_demo: false,
      })
      navigate('/app')
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan profil.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleQuickDemo() {
    activateDemoMode()
    navigate('/app')
  }

  const axisValues = [
    quizResult.stateVector.c_acad,
    quizResult.stateVector.c_prac,
    quizResult.stateVector.c_comp,
    quizResult.stateVector.c_collab,
  ]

  // Tampilan verifikasi sesi Google OAuth saat baru redirect kembali
  if (loading || (returningFromOAuthRef.current && authUser && isProfileRegistered)) {
    return (
      <div className="relative flex min-h-dvh items-center justify-center p-6 text-[var(--ink-primary)]">
        <LiquidAmbientBackdrop />
        <div className="liquid-glass w-full max-w-md space-y-4 rounded-[2rem] p-7 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[var(--prism-violet-border)] bg-[var(--prism-violet-soft)]">
            <GoogleGlyph />
          </div>
          <h1 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Memeriksa Akun Google Kamu...
          </h1>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            Jika profilmu sudah terdaftar, kamu akan langsung masuk ke Ruang Kerja. Jika belum,
            lanjut otomatis ke pengisian identitas kuliah.
          </p>
          <div className="space-y-2 pt-1">
            <LiquidSkeleton className="h-3.5 w-3/4 mx-auto" />
            <LiquidSkeleton className="h-3.5 w-1/2 mx-auto" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-dvh text-[var(--ink-primary)]">
      <ScrollProgressBar />
      <LiquidAmbientBackdrop />

      {/* Floating Curved Water-Lens Header */}
      <div className="sticky top-2.5 z-30 px-3 sm:px-6">
        <header
          data-liquid=""
          className="liquid-glass mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 rounded-full px-3.5 sm:h-16 sm:px-5"
        >
          <Link to="/" className="font-display text-lg font-extrabold tracking-tight">
            <span className="bg-gradient-to-r from-[var(--prism-violet-ink)] via-[var(--prism-blue-ink)] to-[var(--prism-mint-ink)] bg-clip-text text-transparent">
              GROWDENT
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            {isProfileRegistered && (
              <Link
                to="/app"
                className="hidden text-xs font-semibold text-[var(--prism-violet-ink)] underline sm:inline"
              >
                Kembali ke Ruang Kerja
              </Link>
            )}
            <Link
              to="/panduan"
              className="hidden text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--prism-violet-ink)] sm:inline"
            >
              Panduan
            </Link>
            <ThemeTogglePill />
            {!showGoogleGate && (
              <LiquidNumber size="sm" tone="violet" className="px-3 text-[11px]">
                Langkah {step} / 2
              </LiquidNumber>
            )}
          </div>
        </header>
      </div>

      <main className="mx-auto max-w-5xl px-4 pb-12 pt-8 sm:px-6">
        {(error || formError) && (
          <div
            role="alert"
            className="mx-auto mb-6 max-w-3xl rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3.5 text-sm font-medium text-[var(--danger-ink)] backdrop-blur-md"
          >
            {formError || error}
          </div>
        )}

        {/* =================================================================
            FASE 0: GERBANG MASUK GOOGLE (LANGKAH AWAL SEBELUM ISI IDENTITAS)
            ================================================================= */}
        {showGoogleGate ? (
          <div className="mx-auto max-w-2xl">
            <div
              data-liquid=""
              className="content-surface liquid-card-interactive overflow-hidden rounded-[2rem] p-6 sm:p-9"
            >
              <div className="relative z-[2] text-center">
                <span className="liquid-badge-blue inline-flex items-center gap-2 rounded-full pl-1.5 pr-3.5 py-1 text-[11px] font-semibold">
                  <LiquidIcon icon={GraduationCap} size="xs" tone="blue" />
                  <span>Masuk Akun · Multi-Kampus Indonesia</span>
                </span>

                <h1 className="mt-4 text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
                  Masuk dengan{' '}
                  <span className="font-editorial font-normal italic text-[var(--prism-violet-ink)]">
                    Akun Google
                  </span>{' '}
                  untuk Memulai
                </h1>

                <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Satu klik untuk sinkronisasi profil, rencana KRS, misi belajar, dan bukti karya
                  lintas perangkat.
                </p>

                {/* Tombol Utama: Login Google */}
                <div className="mt-7 flex flex-col items-center gap-3">
                  <button
                    type="button"
                    data-liquid=""
                    disabled={oauthRedirecting}
                    onClick={() => void handleGoogleLoginClick()}
                    className="liquid-glass-btn-primary group min-h-[54px] w-full max-w-md px-6 text-sm font-bold disabled:opacity-60"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/85 shadow-sm">
                      <GoogleGlyph />
                    </span>
                    <span>
                      {oauthRedirecting ? 'Mengarahkan ke Google...' : 'Lanjutkan dengan Google'}
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>

                  <div className="flex w-full max-w-md flex-col gap-2.5 pt-1 sm:flex-row">
                    <button
                      type="button"
                      data-liquid=""
                      onClick={handleQuickDemo}
                      className="liquid-glass-btn min-h-[44px] flex-1 px-4 text-xs font-semibold text-[var(--prism-mint-ink)]"
                    >
                      Coba Akun Contoh
                    </button>
                    <button
                      type="button"
                      data-liquid=""
                      onClick={() => {
                        setBypassGoogleGate(true)
                        setFormError(null)
                        clearError()
                      }}
                      className="liquid-glass-btn min-h-[44px] flex-1 px-4 text-xs font-semibold text-[var(--ink-secondary)]"
                    >
                      Isi Identitas (Mode Lokal)
                    </button>
                  </div>
                </div>

                {/* Penjelasan Alur Otomatis 2 Jalur */}
                <div className="mt-8 grid gap-3 border-t border-[var(--border-ledger)] pt-6 text-left sm:grid-cols-2">
                  <div className="rounded-2xl border border-[var(--prism-mint-border)] bg-[var(--prism-mint-soft)] p-4 backdrop-blur-md">
                    <div className="flex items-center gap-2">
                      <LiquidIcon icon={CheckCircle2} size="xs" tone="mint" />
                      <p className="text-xs font-bold text-[var(--prism-mint-ink)]">
                        Sudah Punya Profil?
                      </p>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      Begitu login Google berhasil, kamu langsung masuk ke Ruang Kerja (Ringkasan
                      Saya) dengan seluruh data tersimpan.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[var(--prism-violet-border)] bg-[var(--prism-violet-soft)] p-4 backdrop-blur-md">
                    <div className="flex items-center gap-2">
                      <LiquidIcon icon={ClipboardCheck} size="xs" tone="violet" />
                      <p className="text-xs font-bold text-[var(--prism-violet-ink)]">
                        Baru Pertama Kali?
                      </p>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      Jika akun Google belum terdaftar, sistem otomatis mengarahkanmu ke pengisian
                      identitas kuliah &amp; 5 soal pemetaan awal.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* =================================================================
             FASE 1 & 2: PENGISIAN IDENTITAS KULIAH -> TES PEMETAAN AWAL
             ================================================================= */
          <>
            {/* Banner Status Akun Google Terhubung */}
            {authUser && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--prism-mint-border)] bg-[var(--prism-mint-soft)] px-4 py-3 text-xs backdrop-blur-md">
                <div className="flex min-w-0 items-center gap-2.5">
                  <LiquidIcon icon={ShieldCheck} size="xs" tone="mint" />
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--prism-mint-ink)]">
                      {isProfileRegistered
                        ? `Terhubung dengan Google (${authUser.email}) · Mode Ubah Profil`
                        : `Akun Google ${authUser.email} belum terdaftar — lengkapi identitas kuliahmu di bawah`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSwitchGoogleAccount()}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3 text-[11px] font-semibold text-[var(--ink-primary)] hover:text-[var(--danger-ink)]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ganti Akun</span>
                </button>
              </div>
            )}

            {/* Stepper Kapsul Lensa Air 2 Tahap */}
            <ol
              data-liquid=""
              className="liquid-glass mb-8 grid grid-cols-2 gap-1.5 rounded-full p-1.5"
              aria-label="Tahapan lengkapi profil Growdent"
            >
              <li
                className={`flex min-h-[46px] items-center gap-2.5 rounded-full px-3 py-1.5 text-xs transition-all duration-200 sm:text-sm ${
                  step === 1
                    ? 'liquid-active-droplet font-semibold text-[var(--ink-primary)]'
                    : 'font-semibold text-[var(--prism-mint-ink)]'
                }`}
              >
                {step > 1 ? (
                  <LiquidIcon icon={Check} size="xs" tone="mint" />
                ) : (
                  <LiquidNumber size="sm" tone="violet">
                    01
                  </LiquidNumber>
                )}
                <span className="truncate">Identitas Kuliah</span>
              </li>

              <li
                className={`flex min-h-[46px] items-center gap-2.5 rounded-full px-3 py-1.5 text-xs transition-all duration-200 sm:text-sm ${
                  step === 2
                    ? 'liquid-active-droplet font-semibold text-[var(--ink-primary)]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                <LiquidNumber size="sm" tone={step === 2 ? 'blue' : 'neutral'}>
                  02
                </LiquidNumber>
                <span className="truncate">Tes Pemetaan Awal (5 Soal)</span>
              </li>
            </ol>

            {step === 1 ? (
              <div className="grid gap-7 lg:grid-cols-12">
                {/* Langkah 1 Kiri: Identitas Kuliah */}
                <div className="min-w-0 lg:col-span-7">
                  <div className="space-y-2">
                    <span className="liquid-badge-blue inline-flex items-center gap-2 rounded-full pl-1.5 pr-3 py-1 text-[11px] font-semibold">
                      <LiquidIcon icon={GraduationCap} size="xs" tone="blue" />
                      <span>Terbuka untuk Semua Kampus di Indonesia</span>
                    </span>
                    <h1 className="text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
                      Lengkapi{' '}
                      <span className="font-editorial font-normal italic text-[var(--prism-violet-ink)]">
                        Identitas Kuliahmu
                      </span>
                    </h1>
                    <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                      Pilih asal kampus dan program studimu dari daftar jurusan terpadu SNPMB (atau
                      ketik manual) untuk menyiapkan 5 pertanyaan pemetaan awal.
                    </p>
                  </div>

                  {!authUser && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-ledger)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs">
                      <span className="text-[var(--ink-secondary)]">
                        Ingin profil tersimpan otomatis di akun Google?
                      </span>
                      <button
                        type="button"
                        onClick={() => setBypassGoogleGate(false)}
                        className="font-semibold text-[var(--prism-violet-ink)] underline"
                      >
                        Kembali ke Login Google
                      </button>
                    </div>
                  )}

                  <form
                    onSubmit={handleGoToQuiz}
                    className="content-surface mt-5 space-y-5 p-5 sm:p-6"
                  >
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="fullName"
                          className="block text-sm font-semibold text-[var(--ink-primary)]"
                        >
                          Nama Lengkap
                        </label>
                        <input
                          id="fullName"
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Contoh: Nadia Putri"
                          className="mt-1.5 min-h-[46px] w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-4 text-sm text-[var(--ink-primary)]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="nim"
                          className="block text-sm font-semibold text-[var(--ink-primary)]"
                        >
                          NIM (Opsional)
                        </label>
                        <input
                          id="nim"
                          type="text"
                          value={nim}
                          onChange={(e) => setNim(e.target.value)}
                          placeholder="Contoh: 24050630024"
                          className="mt-1.5 min-h-[46px] w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-4 font-mono-data text-sm text-[var(--ink-primary)]"
                        />
                      </div>
                    </div>

                    <SearchableCombobox
                      id="universityInput"
                      label="Asal Kampus / Perguruan Tinggi"
                      value={university}
                      onChange={setUniversity}
                      options={catalog.universities}
                      required
                      placeholder="Cari kampus, mis. Universitas Negeri Yogyakarta (atau ketik nama PTS)"
                      helperText={`${catalog.universities.length} kampus ${catalog.isLiveSnpmb ? 'SNPMB' : 'referensi'}`}
                    />

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <SearchableCombobox
                          id="studyProgram"
                          label="Program Studi"
                          value={studyProgram}
                          onChange={handleStudyProgramChange}
                          options={catalog.majors}
                          required
                          placeholder="Cari jurusan, mis. S1 Psikologi / S1 Manajemen / S1 Informatika"
                          helperText={`${catalog.majors.length} jurusan unik`}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="semester"
                          className="block text-sm font-semibold text-[var(--ink-primary)]"
                        >
                          Semester Saat Ini
                        </label>
                        <div className="relative mt-1.5">
                          <select
                            id="semester"
                            value={activeSemester}
                            onChange={(e) => setActiveSemester(Number(e.target.value))}
                            className="min-h-[48px] w-full appearance-none rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] pl-4 pr-10 font-mono-data text-sm text-[var(--ink-primary)]"
                          >
                            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                              <option key={s} value={s}>
                                Semester {s}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            aria-hidden="true"
                            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="majorCluster"
                            className="block text-sm font-semibold text-[var(--ink-primary)]"
                          >
                            Bidang Ilmu
                          </label>
                          {clusterManualOverride ? (
                            <button
                              type="button"
                              onClick={handleResetClusterAuto}
                              className="font-mono-data text-[10px] font-semibold text-[var(--prism-blue-ink)] underline"
                            >
                              Manual (Reset otomatis)
                            </button>
                          ) : (
                            <span className="font-mono-data text-[10px] font-semibold text-[var(--prism-mint-ink)]">
                              Otomatis sesuai prodi
                            </span>
                          )}
                        </div>
                        <div className="relative mt-1.5">
                          <select
                            id="majorCluster"
                            value={majorCluster}
                            onChange={(e) => handleClusterChange(e.target.value as MajorCluster)}
                            className="min-h-[46px] w-full appearance-none rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] pl-4 pr-10 text-sm text-[var(--ink-primary)]"
                          >
                            {MAJOR_CLUSTER_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            aria-hidden="true"
                            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="schoolBg"
                          className="block text-sm font-semibold text-[var(--ink-primary)]"
                        >
                          Latar Belakang Sekolah
                        </label>
                        <div className="relative mt-1.5">
                          <select
                            id="schoolBg"
                            value={schoolBackground}
                            onChange={(e) => setSchoolBackground(e.target.value as SchoolBackground)}
                            className="min-h-[46px] w-full appearance-none rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] pl-4 pr-10 text-sm text-[var(--ink-primary)]"
                          >
                            <option value="SMA_NON_IPA">SMA Non-IPA (IPS / Bahasa / Keagamaan)</option>
                            <option value="SMA_IPA">SMA IPA / MA IPA</option>
                            <option value="SMK_TEKNIK">SMK / Vokasi (Teknik, Bisnis, DKV, dll.)</option>
                          </select>
                          <ChevronDown
                            aria-hidden="true"
                            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 pt-1">
                      <button
                        type="submit"
                        data-liquid=""
                        className="liquid-glass-btn-primary group min-h-[50px] w-full px-6 text-sm font-semibold"
                      >
                        <span>Lanjut ke Tes Pemetaan Awal (5 Soal)</span>
                        <LiquidIcon icon={ArrowRight} size="xs" tone="prism" />
                      </button>

                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void finalizeAndEnterWorkspace(false)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full text-xs font-medium text-[var(--ink-secondary)] underline transition-colors hover:text-[var(--prism-violet-ink)]"
                      >
                        Lewati tes dulu, langsung masuk dengan estimasi awal
                      </button>
                    </div>
                  </form>
                </div>

                {/* Langkah 1 Kanan: Penjelasan Singkat Tes Pemetaan */}
                <aside className="lg:col-span-5">
                  <div className="content-surface sticky top-24 p-5 sm:p-6">
                    <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--prism-violet-ink)]">
                      <LiquidIcon icon={ClipboardCheck} size="sm" tone="violet" />
                      <span>Kenapa ada tes pemetaan awal?</span>
                    </div>
                    <h2 className="mt-3 text-lg font-bold text-[var(--ink-primary)]">
                      Bukan sekadar isi data, tapi mengenali titik mulaimu
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                      Setiap mahasiswa di jurusan yang sama punya bekal praktik, gaya belajar, dan
                      target karier berbeda. Lima pertanyaan singkat pada langkah berikutnya
                      membantu Growdent menyusun:
                    </p>

                    <ul className="mt-4 space-y-3 text-sm text-[var(--ink-primary)]">
                      <li className="flex items-start gap-2.5">
                        <LiquidIcon icon={CheckCircle2} size="xs" tone="violet" className="mt-0.5" />
                        <span>
                          Peta kekuatan dan area fokus awal sesuai prodi{' '}
                          <strong className="font-semibold">
                            {studyProgram.trim() || 'pilihanmu'}
                          </strong>
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <LiquidIcon icon={CheckCircle2} size="xs" tone="blue" className="mt-0.5" />
                        <span>
                          Format belajar paling nyaman (video, praktik proyek, bacaan, atau diskusi)
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <LiquidIcon icon={CheckCircle2} size="xs" tone="mint" className="mt-0.5" />
                        <span>
                          Rekomendasi jalur karier, penajaman mata kuliah, dan misi mingguan
                        </span>
                      </li>
                    </ul>

                    <div className="mt-5 rounded-2xl border border-[var(--prism-violet-border)] bg-[var(--prism-violet-soft)] p-4 text-xs backdrop-blur-md">
                      <p className="font-semibold text-[var(--prism-violet-ink)]">
                        Paket soal yang disiapkan untukmu
                      </p>
                      <p className="mt-1 font-mono-data text-[var(--ink-secondary)]">
                        {clusterMeta.label} · 5 soal singkat (estimasi 1 menit)
                      </p>
                    </div>
                  </div>
                </aside>
              </div>
            ) : (
              /* LANGKAH 2: TES PEMETAAN AWAL 5 SOAL ADAPTIF PRODI */
              <div className="grid gap-7 lg:grid-cols-12">
                <div className="space-y-5 lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="liquid-badge-violet inline-block rounded-full px-3 py-0.5 font-mono-data text-[11px] font-semibold">
                        Tes Pemetaan Awal · {clusterMeta.shortLabel}
                      </span>
                      <h1 className="mt-2 text-2xl font-bold text-[var(--ink-primary)]">
                        5 Pertanyaan Singkat untuk {studyProgram.trim()}
                      </h1>
                    </div>
                    <button
                      type="button"
                      data-liquid=""
                      onClick={() => {
                        setStep(1)
                        setFormError(null)
                      }}
                      className="liquid-glass-btn min-h-[42px] pl-2 pr-4 text-xs font-semibold"
                    >
                      <LiquidIcon icon={ArrowLeft} size="xs" tone="neutral" />
                      <span>Ubah Data</span>
                    </button>
                  </div>

                  {/* Indikator Progres Cair */}
                  <div className="content-surface p-4">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-[var(--ink-secondary)]">Progres Tes Pemetaan</span>
                      <LiquidNumber
                        size="sm"
                        tone={allAnswered ? 'mint' : 'violet'}
                        className="px-2.5"
                      >
                        {answeredCount} / {questions.length}
                      </LiquidNumber>
                    </div>
                    <div className="liquid-progress-track mt-2.5">
                      <div
                        className="liquid-progress-fill"
                        style={{ width: `${(answeredCount / questions.length) * 100}%` }}
                      />
                    </div>
                  </div>

                  {/* Daftar 5 Pertanyaan dengan Radio Tetesan Kaca */}
                  <div className="space-y-4">
                    {questions.map((q, qIdx) => (
                      <fieldset key={q.id} className="content-surface p-5">
                        <legend className="sr-only">{q.prompt}</legend>
                        <div className="flex items-center gap-2">
                          <LiquidNumber size="sm" tone={AXIS_TONES[qIdx % AXIS_TONES.length]}>
                            0{qIdx + 1}
                          </LiquidNumber>
                          <span className="liquid-badge-blue rounded-full px-2.5 py-0.5 font-mono-data text-[10px] font-semibold">
                            {q.aspectLabel}
                          </span>
                        </div>
                        <p className="mt-2.5 text-sm font-bold leading-snug text-[var(--ink-primary)]">
                          {q.prompt}
                        </p>

                        <div className="mt-3.5 space-y-2.5">
                          {q.options.map((opt) => {
                            const checked = answers[q.id] === opt.id
                            return (
                              <label
                                key={opt.id}
                                data-liquid=""
                                className={`liquid-card-interactive group flex min-h-[50px] cursor-pointer items-center gap-3 overflow-hidden rounded-2xl border p-3 text-sm transition-all duration-150 focus-within:ring-2 focus-within:ring-[var(--prism-blue)] ${
                                  checked
                                    ? 'liquid-active-droplet font-semibold text-[var(--ink-primary)]'
                                    : 'border-[var(--border-ledger)] bg-[var(--surface-content-solid)] text-[var(--ink-primary)] hover:border-[var(--prism-violet-border)]'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={q.id}
                                  value={opt.id}
                                  checked={checked}
                                  onChange={() => {
                                    setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))
                                    setFormError(null)
                                  }}
                                  className="sr-only"
                                />
                                {checked ? (
                                  <LiquidIcon icon={Check} size="xs" tone="mint" />
                                ) : (
                                  <span
                                    aria-hidden="true"
                                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)]/60"
                                  />
                                )}
                                <span className="relative z-[2] leading-snug">{opt.label}</span>
                              </label>
                            )
                          })}
                        </div>
                      </fieldset>
                    ))}
                  </div>

                  {/* Opsi Penyesuaian Akhir (Opsional) */}
                  <div className="content-surface space-y-4 p-5">
                    <p className="text-xs font-bold text-[var(--ink-primary)]">
                      Penyesuaian Akhir (Opsional, sudah terisi otomatis dari hasil tes di atas)
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="overrideRole"
                          className="block text-xs font-semibold text-[var(--ink-secondary)]"
                        >
                          Arah Karier / Peran Utama
                        </label>
                        <div className="relative mt-1.5">
                          <select
                            id="overrideRole"
                            value={overrideOutputRole || quizResult.targetOutputRole}
                            onChange={(e) =>
                              setOverrideOutputRole(e.target.value as TargetOutputRole)
                            }
                            className="min-h-[44px] w-full appearance-none rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] pl-4 pr-10 text-xs text-[var(--ink-primary)]"
                          >
                            {TARGET_OUTPUT_ROLE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            aria-hidden="true"
                            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]"
                          />
                        </div>
                      </div>
                      <div>
                        <label
                          htmlFor="overridePriority"
                          className="block text-xs font-semibold text-[var(--ink-secondary)]"
                        >
                          Prioritas Rencana KRS
                        </label>
                        <div className="relative mt-1.5">
                          <select
                            id="overridePriority"
                            value={overrideKrsPriority || quizResult.krsPriority}
                            onChange={(e) => setOverrideKrsPriority(e.target.value as KrsPriority)}
                            className="min-h-[44px] w-full appearance-none rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] pl-4 pr-10 text-xs text-[var(--ink-primary)]"
                          >
                            <option value="SEIMBANG">Seimbang antara teori & praktik/proyek</option>
                            <option value="SKILL_LOMBA">
                              Fokus bangun portofolio, proyek & lomba
                            </option>
                            <option value="LULUS_CEPAT">Prioritas lulus tepat waktu</option>
                          </select>
                          <ChevronDown
                            aria-hidden="true"
                            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-liquid=""
                    disabled={submitting}
                    onClick={() => void finalizeAndEnterWorkspace(true)}
                    className="liquid-glass-btn-primary min-h-[50px] w-full px-6 text-sm font-semibold disabled:opacity-60"
                  >
                    {submitting
                      ? 'Menyimpan Hasil Pemetaan...'
                      : 'Simpan Hasil Pemetaan & Buka Ruang Kerja'}
                  </button>
                </div>

                {/* Langkah 2 Kanan: Hasil Pemetaan Langsung */}
                <aside className="lg:col-span-5">
                  <div className="content-surface sticky top-24 p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono-data text-xs font-semibold text-[var(--prism-violet-ink)]">
                        Hasil Pemetaan Awal
                      </p>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${previewStageInfo.badgeClass}`}
                      >
                        {previewStageInfo.label}
                      </span>
                    </div>

                    <h2 className="mt-2.5 text-lg font-bold text-[var(--ink-primary)]">
                      {fullName.trim()} · Semester {activeSemester}
                    </h2>
                    <p className="text-xs font-medium text-[var(--prism-blue-ink)]">
                      {university.trim()}
                    </p>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      {studyProgram.trim()} ({clusterMeta.shortLabel})
                    </p>

                    <dl className="mt-4 space-y-2.5 rounded-2xl border border-[var(--border-ledger)] bg-[var(--bg-subtle)] p-3.5 text-xs">
                      <div className="flex justify-between gap-2">
                        <dt className="text-[var(--ink-secondary)]">Arah Karier:</dt>
                        <dd className="text-right font-semibold text-[var(--ink-primary)]">
                          {formatOutputRoleLabel(quizResult.targetOutputRole)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[var(--ink-secondary)]">Gaya Belajar:</dt>
                        <dd className="text-right font-semibold text-[var(--ink-primary)]">
                          {formatLearningStyle(quizResult.learningStyle)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[var(--ink-secondary)]">Area Fokus Awal:</dt>
                        <dd className="text-right font-semibold text-[var(--prism-blue-ink)]">
                          {quizResult.summary.focusArea}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-5 border-t border-[var(--border-ledger)] pt-4">
                      <p className="text-xs font-bold text-[var(--ink-primary)]">
                        Peta Kesiapan Awal (4 Aspek)
                      </p>
                      <div className="mt-3 space-y-3">
                        {axisLabels.map((axis, idx) => {
                          const val = axisValues[idx]
                          return (
                            <div key={axis.code}>
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-[var(--ink-primary)]">
                                  {axis.fullLabel}
                                </span>
                                <LiquidNumber
                                  size="sm"
                                  tone={AXIS_TONES[idx % AXIS_TONES.length]}
                                  className="px-2 text-[10px]"
                                >
                                  {val}/100
                                </LiquidNumber>
                              </div>
                              <div className="liquid-progress-track mt-1.5">
                                <div
                                  className="liquid-progress-fill"
                                  style={{ width: `${val}%` }}
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    <div className="mt-5 border-t border-[var(--border-ledger)] pt-4 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      <p className="font-semibold text-[var(--ink-primary)]">
                        {alignmentInfo.focus}
                      </p>
                      <p className="mt-1">{alignmentInfo.bridgingNote}</p>
                    </div>
                  </div>
                </aside>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}