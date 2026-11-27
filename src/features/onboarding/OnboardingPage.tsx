import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useProfile } from '../../lib/profileContext'
import {
  detectMajorCluster,
  getAxisLabelsForCluster,
  getDefaultOutputRoleForMajor,
  getMajorClusterMeta,
  MAJOR_CLUSTER_OPTIONS,
  TARGET_OUTPUT_ROLE_OPTIONS,
} from '../../lib/algorithms/majorCluster'
import {
  calibrateInitialStateVector,
  deriveBaselineLevel,
  deriveReadinessStage,
  evaluatePriorKnowledgeAlignment,
  formatReadinessLabel,
} from '../../lib/algorithms/profile'
import type {
  KrsPriority,
  LearningStyle,
  MajorCluster,
  SchoolBackground,
  TargetOutputRole,
  TargetTrack,
} from '../../types/growdent'

const UNY_MAJOR_SUGGESTIONS = [
  'S1 Pendidikan Teknik Mekatronika',
  'S1 Teknologi Informasi',
  'S1 Pendidikan Teknik Informatika',
  'S1 Manajemen',
  'S1 Akuntansi',
  'S1 Sastra Indonesia',
  'S1 Pendidikan Bahasa Inggris',
  'S1 Desain Komunikasi Visual',
  'S1 Psikologi',
  'S1 Ilmu Komunikasi',
  'S1 Teknik Sipil',
  'S1 Biologi',
]

export function OnboardingPage() {
  const { profile, error, signInWithGoogle, activateDemoMode, saveProfile, clearError } =
    useProfile()
  const navigate = useNavigate()

  const initialMajor = profile?.study_program ?? 'S1 Pendidikan Teknik Mekatronika'
  const initialCluster = profile?.major_cluster ?? detectMajorCluster(initialMajor)

  const [fullName, setFullName] = useState(
    profile?.is_demo ? '' : (profile?.full_name ?? ''),
  )
  const [nim, setNim] = useState(profile?.nim ?? '')
  const [studyProgram, setStudyProgram] = useState(initialMajor)
  const [majorCluster, setMajorCluster] = useState<MajorCluster>(initialCluster)
  const [clusterManualOverride, setClusterManualOverride] = useState<boolean>(false)
  const [targetOutputRole, setTargetOutputRole] = useState<TargetOutputRole>(
    profile?.target_output_role ?? getDefaultOutputRoleForMajor(initialMajor, initialCluster),
  )
  const [roleManualOverride, setRoleManualOverride] = useState<boolean>(false)

  const [activeSemester, setActiveSemester] = useState<number>(profile?.active_semester ?? 3)
  const [schoolBackground, setSchoolBackground] = useState<SchoolBackground>(
    profile?.school_background ?? 'SMA_IPA',
  )
  const [learningStyle, setLearningStyle] = useState<LearningStyle>(
    profile?.learning_style ?? 'KINESTETIK',
  )
  const [targetTrack, setTargetTrack] = useState<TargetTrack>(profile?.target_track ?? 'KOMPETISI')
  const [krsPriority, setKrsPriority] = useState<KrsPriority>(profile?.krs_priority ?? 'SEIMBANG')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  function handleStudyProgramChange(nextMajor: string) {
    setStudyProgram(nextMajor)
    const detected = detectMajorCluster(nextMajor)
    if (!clusterManualOverride) {
      setMajorCluster(detected)
      if (!roleManualOverride) {
        setTargetOutputRole(getDefaultOutputRoleForMajor(nextMajor, detected))
      }
    }
  }

  function handleClusterChange(nextCluster: MajorCluster) {
    setMajorCluster(nextCluster)
    setClusterManualOverride(true)
    if (!roleManualOverride) {
      setTargetOutputRole(getDefaultOutputRoleForMajor(studyProgram, nextCluster))
    }
  }

  const clusterMeta = getMajorClusterMeta(studyProgram, majorCluster)
  const axisLabels = getAxisLabelsForCluster(majorCluster)
  const baselineLevel = deriveBaselineLevel(schoolBackground)
  const alignmentInfo = evaluatePriorKnowledgeAlignment(
    schoolBackground,
    studyProgram,
    majorCluster,
  )
  const previewVector = calibrateInitialStateVector({
    active_semester: activeSemester,
    school_background: schoolBackground,
    target_track: targetTrack,
    krs_priority: krsPriority,
    study_program: studyProgram,
    major_cluster: majorCluster,
  })
  const previewReadiness = deriveReadinessStage(previewVector)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    clearError()

    if (!fullName.trim()) {
      setFormError('Nama lengkap mahasiswa wajib diisi sebelum menyimpan kalibrasi.')
      return
    }

    setSubmitting(true)
    try {
      await saveProfile({
        id: profile && !profile.is_demo ? profile.id : `local-${Date.now()}`,
        full_name: fullName.trim(),
        email: profile && !profile.is_demo ? profile.email : 'mahasiswa@student.uny.ac.id',
        nim: nim.trim() || undefined,
        study_program: studyProgram.trim() || 'S1 Pendidikan Teknik Mekatronika',
        major_cluster: majorCluster,
        target_output_role: targetOutputRole,
        active_semester: activeSemester,
        school_background: schoolBackground,
        baseline_level: baselineLevel,
        learning_style: learningStyle,
        target_track: targetTrack,
        krs_priority: krsPriority,
        state_vector_st: previewVector,
        readiness_stage: previewReadiness,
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
    previewVector.c_acad,
    previewVector.c_prac,
    previewVector.c_comp,
    previewVector.c_collab,
  ]

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="border-b border-[var(--border-ledger)] bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="font-display text-lg font-extrabold text-[var(--forest-700)]">
            GROWDENT
          </Link>
          <span className="font-mono-data truncate text-[11px] text-[var(--ink-secondary)] sm:text-xs">
            MODUL 1 · KALIBRASI PROFIL & VEKTOR St
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Kolom Kiri: Autentikasi + Formulir Kalibrasi */}
          <div className="lg:col-span-7">
            <h1 className="text-2xl font-bold sm:text-3xl">Kalibrasi Kondisi Awal Mahasiswa</h1>
            <p className="mt-2 text-sm text-[var(--ink-secondary)]">
              Growdent menyelaraskan latar belakang sekolah dengan rumpun program studi dan target
              peran Anda agar peta KRS, misi belajar, dan radar lomba relevan sejak hari pertama.
            </p>

            {/* Opsi Masuk Google OAuth & Demo Juri */}
            <div className="ledger-panel mt-5 p-4">
              <p className="text-xs font-semibold text-[var(--ink-secondary)]">
                AKSES AKUN KAMPUS ATAU PENGUJIAN CEPAT
              </p>
              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-white px-4 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  Masuk dengan Google OAuth 2.0
                </button>
                <button
                  type="button"
                  onClick={handleQuickDemo}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-[var(--ochre-border)] bg-[var(--ochre-100)] px-4 text-sm font-semibold text-[var(--ochre-ink)] hover:opacity-90"
                >
                  Muat Preset Demo Mekatronika UNY
                </button>
              </div>
            </div>

            {(error || formError) && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5 text-sm text-[var(--danger-ink)]"
              >
                {formError || error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="ledger-panel mt-5 space-y-5 p-5 sm:p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="fullName" className="block text-sm font-semibold text-[var(--ink-primary)]">
                    Nama Lengkap
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Imam Akbari Majid"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 text-sm text-[var(--ink-primary)]"
                  />
                </div>
                <div>
                  <label htmlFor="nim" className="block text-sm font-semibold text-[var(--ink-primary)]">
                    NIM (Opsional)
                  </label>
                  <input
                    id="nim"
                    type="text"
                    value={nim}
                    onChange={(e) => setNim(e.target.value)}
                    placeholder="Contoh: 24050630024"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 font-mono-data text-sm text-[var(--ink-primary)]"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="studyProgram" className="block text-sm font-semibold text-[var(--ink-primary)]">
                    Program Studi (Semua Fakultas)
                  </label>
                  <input
                    id="studyProgram"
                    type="text"
                    list="uny-majors-list"
                    value={studyProgram}
                    onChange={(e) => handleStudyProgramChange(e.target.value)}
                    placeholder="Ketik prodi, mis. S1 Teknologi Informasi / S1 Manajemen"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 text-sm text-[var(--ink-primary)]"
                  />
                  <datalist id="uny-majors-list">
                    {UNY_MAJOR_SUGGESTIONS.map((major) => (
                      <option key={major} value={major} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label htmlFor="semester" className="block text-sm font-semibold text-[var(--ink-primary)]">
                    Semester Aktif
                  </label>
                  <select
                    id="semester"
                    value={activeSemester}
                    onChange={(e) => setActiveSemester(Number(e.target.value))}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 font-mono-data text-sm text-[var(--ink-primary)]"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="majorCluster" className="block text-sm font-semibold text-[var(--ink-primary)]">
                      Konfirmasi Rumpun Ilmu
                    </label>
                    <span className="font-mono-data text-[10px] text-[var(--forest-700)]">
                      {clusterManualOverride ? 'Dipilih manual' : 'Otomatis'}
                    </span>
                  </div>
                  <select
                    id="majorCluster"
                    value={majorCluster}
                    onChange={(e) => handleClusterChange(e.target.value as MajorCluster)}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm text-[var(--ink-primary)]"
                  >
                    {MAJOR_CLUSTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="schoolBg" className="block text-sm font-semibold text-[var(--ink-primary)]">
                    Asal Sekolah (Prior-Knowledge Alignment)
                  </label>
                  <select
                    id="schoolBg"
                    value={schoolBackground}
                    onChange={(e) => setSchoolBackground(e.target.value as SchoolBackground)}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm text-[var(--ink-primary)]"
                  >
                    <option value="SMA_NON_IPA">SMA Non-IPA (IPS / Bahasa / Keagamaan)</option>
                    <option value="SMA_IPA">SMA IPA / MA IPA</option>
                    <option value="SMK_TEKNIK">SMK / Vokasi (Teknik, Bisnis, DKV, dll.)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="outputRole" className="block text-sm font-semibold text-[var(--ink-primary)]">
                  Target Peran / Output Utama (Arah Hidden Curriculum)
                </label>
                <select
                  id="outputRole"
                  value={targetOutputRole}
                  onChange={(e) => {
                    setTargetOutputRole(e.target.value as TargetOutputRole)
                    setRoleManualOverride(true)
                  }}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm text-[var(--ink-primary)]"
                >
                  {TARGET_OUTPUT_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="learningStyle" className="block text-sm font-semibold text-[var(--ink-primary)]">
                    Gaya Belajar Dominan
                  </label>
                  <select
                    id="learningStyle"
                    value={learningStyle}
                    onChange={(e) => setLearningStyle(e.target.value as LearningStyle)}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm text-[var(--ink-primary)]"
                  >
                    <option value="VISUAL">Visual (Video & Diagram)</option>
                    <option value="AUDITORI">Auditori (Diskusi & Audio)</option>
                    <option value="KINESTETIK">Kinestetik (Praktik & Proyek)</option>
                    <option value="READING">Reading (PDF & Catatan)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="targetTrack" className="block text-sm font-semibold text-[var(--ink-primary)]">
                    Jalur Target Utama
                  </label>
                  <select
                    id="targetTrack"
                    value={targetTrack}
                    onChange={(e) => setTargetTrack(e.target.value as TargetTrack)}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm text-[var(--ink-primary)]"
                  >
                    <option value="KOMPETISI">Kompetisi Nasional, Inovasi & Karya Tulis</option>
                    <option value="PKM">Program Kreativitas Mahasiswa (PKM / P2MW)</option>
                    <option value="RISET">Riset & Publikasi Ilmiah</option>
                    <option value="KARIER_INDUSTRI">Kesiapan Karier & Dunia Kerja</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="krsPriority" className="block text-sm font-semibold text-[var(--ink-primary)]">
                  Bobot Prioritas Penyusunan KRS
                </label>
                <select
                  id="krsPriority"
                  value={krsPriority}
                  onChange={(e) => setKrsPriority(e.target.value as KrsPriority)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm text-[var(--ink-primary)]"
                >
                  <option value="SEIMBANG">Keseimbangan Beban Teori & Praktik / Proyek</option>
                  <option value="SKILL_LOMBA">Eksplorasi Skill Lomba & Proyek Lintas Jurusan</option>
                  <option value="LULUS_CEPAT">Prioritas Kelulusan Tepat Waktu</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-lg bg-[var(--forest-700)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--forest-800)] disabled:opacity-60"
              >
                {submitting ? 'Menyimpan Kalibrasi...' : 'Simpan Profil & Masuk Ruang Kerja'}
              </button>
            </form>
          </div>

          {/* Kolom Kanan: Pratinjau Real-Time Prior-Knowledge Alignment & Vektor St */}
          <div className="lg:col-span-5">
            <div className="ledger-panel sticky top-20 p-5 sm:p-6">
              <p className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                MATRIKS PRIOR-KNOWLEDGE ALIGNMENT
              </p>
              <p className="mt-1 font-mono-data text-[11px] text-[var(--ink-secondary)]">
                {clusterMeta.label} · Semester {activeSemester}
              </p>
              <h2 className="mt-2 text-lg font-bold text-[var(--ink-primary)]">
                {alignmentInfo.label}
              </h2>
              <p className="mt-1 text-xs font-semibold text-[var(--ochre-ink)]">
                Fokus Penguatan: {alignmentInfo.focus}
              </p>
              <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                {alignmentInfo.bridgingNote}
              </p>

              <div className="mt-5 border-t border-[var(--border-ledger)] pt-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                    STUDENT STATE VECTOR (St)
                  </span>
                  <span className="font-mono-data rounded bg-[var(--forest-100)] px-2 py-0.5 text-xs font-semibold text-[var(--forest-800)]">
                    {formatReadinessLabel(previewReadiness)}
                  </span>
                </div>

                <div className="mt-4 space-y-3.5">
                  {axisLabels.map((axis, idx) => {
                    const val = axisValues[idx]
                    return (
                      <div key={axis.code}>
                        <div className="flex items-center justify-between text-xs">
                          <span>
                            <strong className="font-mono-data text-[var(--forest-700)]">
                              {axis.code}
                            </strong>{' '}
                            <span className="text-[var(--ink-secondary)]">{axis.fullLabel}</span>
                          </span>
                          <span className="font-mono-data font-semibold text-[var(--ink-primary)]">
                            {val}/100
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                          <div
                            className="h-full rounded-full bg-[var(--forest-700)] transition-all"
                            style={{ width: `${val}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}