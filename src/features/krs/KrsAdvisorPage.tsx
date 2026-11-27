import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  GitBranch,
  Layers,
  Lock,
  RotateCcw,
  SlidersHorizontal,
  Unlock,
} from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import { supabase } from '../../lib/supabase'
import { buildGoogleCalendarUrl } from '../../lib/calendar'
import { detectMajorCluster, getMajorClusterMeta, type MajorCluster } from '../../lib/algorithms/majorCluster'
import {
  evaluateCurriculumDag,
  recommendNextSemesterKrs,
  type EvaluatedCourseNode,
} from '../../lib/algorithms/dag'
import {
  getCurriculumDatasetForCluster,
  getDefaultPassedCoursesForSemester,
} from './curriculumData'
import type { CourseItem, CoursePrerequisite } from '../../types/growdent'

interface StoredKrsState {
  passedCodes: string[]
  plannedCodes: string[]
  lastIps: number
}

function getStorageKeyForCluster(cluster: MajorCluster): string {
  return cluster === 'TEKNIK' ? 'growdent_krs_state_v1' : `growdent_krs_state_v1_${cluster}`
}

function loadStoredKrs(
  cluster: MajorCluster,
  activeSemester: number,
  courses: CourseItem[],
): StoredKrsState {
  const validCodes = new Set(courses.map((c) => c.course_code))
  try {
    const raw = localStorage.getItem(getStorageKeyForCluster(cluster))
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredKrsState>
      const cleanPassed = (parsed.passedCodes ?? []).filter((c) => validCodes.has(c))
      const cleanPlanned = (parsed.plannedCodes ?? []).filter((c) => validCodes.has(c))
      return {
        passedCodes:
          cleanPassed.length > 0
            ? cleanPassed
            : getDefaultPassedCoursesForSemester(activeSemester, courses),
        plannedCodes: cleanPlanned,
        lastIps: typeof parsed.lastIps === 'number' ? parsed.lastIps : 3.35,
      }
    }
  } catch {
    // gunakan default semester
  }
  return {
    passedCodes: getDefaultPassedCoursesForSemester(activeSemester, courses),
    plannedCodes: [],
    lastIps: 3.35,
  }
}

export function KrsAdvisorPage() {
  const { profile, updateStateVector } = useProfile()

  const studyProgram = profile?.study_program ?? 'S1 Pendidikan Teknik Mekatronika'
  const activeSemester = profile?.active_semester ?? 5
  const cluster = useMemo(() => detectMajorCluster(studyProgram), [studyProgram])
  const clusterMeta = useMemo(() => getMajorClusterMeta(studyProgram), [studyProgram])
  const localDataset = useMemo(() => getCurriculumDatasetForCluster(cluster), [cluster])

  const [courses, setCourses] = useState<CourseItem[]>(localDataset.courses)
  const [prerequisites, setPrerequisites] = useState<CoursePrerequisite[]>(
    localDataset.prerequisites,
  )
  const [dataSource, setDataSource] = useState<'SUPABASE' | 'ADAPTIF'>('ADAPTIF')
  const [loadingData, setLoadingData] = useState<boolean>(
    cluster === 'TEKNIK' && Boolean(supabase),
  )
  const [loadError, setLoadError] = useState<string | null>(null)

  const initialState = loadStoredKrs(cluster, activeSemester, localDataset.courses)
  const [passedCodes, setPassedCodes] = useState<string[]>(initialState.passedCodes)
  const [plannedCodes, setPlannedCodes] = useState<string[]>(initialState.plannedCodes)
  const [lastIps, setLastIps] = useState<number>(initialState.lastIps)

  const [interactionMode, setInteractionMode] = useState<'PLAN' | 'HISTORY'>('PLAN')
  const [selectedCode, setSelectedCode] = useState<string>(localDataset.defaultSelectedCode)
  const [syncNotice, setSyncNotice] = useState<string | null>(null)

  // Sinkronkan graf kurikulum tiap kali rumpun jurusan atau semester berubah
  useEffect(() => {
    const dataset = getCurriculumDatasetForCluster(cluster)
    const restored = loadStoredKrs(cluster, activeSemester, dataset.courses)

    setCourses(dataset.courses)
    setPrerequisites(dataset.prerequisites)
    setPassedCodes(restored.passedCodes)
    setPlannedCodes(restored.plannedCodes)
    setLastIps(restored.lastIps)
    setSelectedCode(dataset.defaultSelectedCode)
    setLoadError(null)
    setSyncNotice(null)

    if (cluster !== 'TEKNIK' || !supabase) {
      setDataSource('ADAPTIF')
      setLoadingData(false)
      return
    }

    let mounted = true
    setLoadingData(true)

    async function fetchTeknikCurriculum() {
      try {
        const [{ data: courseRows, error: cErr }, { data: prereqRows, error: pErr }] =
          await Promise.all([
            supabase!
              .from('courses')
              .select(
                'course_code, course_name, sks, ideal_semester, theory_sks, practicum_sks, lab_intensity, is_mandatory, is_critical_path, competency_tags',
              )
              .order('ideal_semester', { ascending: true }),
            supabase!
              .from('course_prerequisites')
              .select('course_code, prereq_code, rule_type, min_grade'),
          ])

        if (cErr) throw cErr
        if (pErr) throw pErr

        if (mounted && courseRows && courseRows.length > 0) {
          setCourses(courseRows as CourseItem[])
          setPrerequisites((prereqRows ?? []) as CoursePrerequisite[])
          setDataSource('SUPABASE')
        } else if (mounted) {
          setDataSource('ADAPTIF')
        }
      } catch (err) {
        if (mounted) {
          setDataSource('ADAPTIF')
          setLoadError(
            err instanceof Error
              ? `Gagal memuat tabel courses dari Supabase (${err.message}). Menggunakan dataset referensi lokal.`
              : 'Menggunakan dataset referensi lokal.',
          )
        }
      } finally {
        if (mounted) setLoadingData(false)
      }
    }

    void fetchTeknikCurriculum()
    return () => {
      mounted = false
    }
  }, [cluster, activeSemester])

  // Simpan state KRS per rumpun jurusan
  useEffect(() => {
    const payload: StoredKrsState = { passedCodes, plannedCodes, lastIps }
    localStorage.setItem(getStorageKeyForCluster(cluster), JSON.stringify(payload))
  }, [cluster, passedCodes, plannedCodes, lastIps])

  const evaluation = useMemo(
    () =>
      evaluateCurriculumDag({
        courses,
        prerequisites,
        passedCodes,
        plannedCodes,
        lastIps,
        activeSemester,
      }),
    [courses, prerequisites, passedCodes, plannedCodes, lastIps, activeSemester],
  )

  const selectedNode: EvaluatedCourseNode | undefined =
    evaluation.nodeMap[selectedCode] ?? evaluation.nodes[0]

  const upstreamSet = useMemo(() => {
    if (!selectedNode) return new Set<string>()
    return new Set([...selectedNode.hardPrereqs, ...selectedNode.softPrereqs])
  }, [selectedNode])

  const downstreamSet = useMemo(() => {
    if (!selectedNode) return new Set<string>()
    return new Set(selectedNode.unlocksCourses)
  }, [selectedNode])

  const semesters = useMemo(() => {
    const grouped = new Map<number, EvaluatedCourseNode[]>()
    for (let s = 1; s <= 8; s++) grouped.set(s, [])
    for (const node of evaluation.nodes) {
      const sem = Math.min(8, Math.max(1, node.course.ideal_semester))
      grouped.get(sem)!.push(node)
    }
    return [...grouped.entries()]
  }, [evaluation.nodes])

  function handleNodeClick(node: EvaluatedCourseNode) {
    const code = node.course.course_code
    setSelectedCode(code)
    setSyncNotice(null)

    if (interactionMode === 'HISTORY') {
      setPassedCodes((prev) => {
        const exists = prev.includes(code)
        const nextPassed = exists ? prev.filter((c) => c !== code) : [...prev, code]
        if (!exists) {
          setPlannedCodes((p) => p.filter((c) => c !== code))
        }
        return nextPassed
      })
      return
    }

    if (node.status === 'PLANNED') {
      setPlannedCodes((prev) => prev.filter((c) => c !== code))
    } else if (node.status === 'AVAILABLE' && node.canPlan) {
      setPlannedCodes((prev) => [...prev, code])
    }
  }

  function handleAutoRecommend() {
    const nextPlan = recommendNextSemesterKrs({
      courses,
      prerequisites,
      passedCodes,
      lastIps,
      activeSemester,
      priority: profile?.krs_priority ?? 'SEIMBANG',
    })
    setPlannedCodes(nextPlan)
    setSyncNotice(
      `Draf rekomendasi aman disusun otomatis (${nextPlan.length} mata kuliah) sesuai prioritas ${profile?.krs_priority ?? 'SEIMBANG'} dengan 0 pelanggaran prasyarat keras.`,
    )
  }

  function handleResetBySemester() {
    const defaults = getDefaultPassedCoursesForSemester(activeSemester, courses)
    setPassedCodes(defaults)
    setPlannedCodes([])
    setSyncNotice('Riwayat kelulusan dikembalikan sesuai semester aktif profil Anda.')
  }

  async function handleSaveToProfileAndDb() {
    await updateStateVector({ c_acad: evaluation.calculatedAcadScore })

    // Sinkronkan riwayat baris ke tabel user_krs_history jika memakai kode courses Supabase (Mekatronika)
    if (supabase && profile && !profile.is_demo && cluster === 'TEKNIK') {
      const { data: authData } = await supabase.auth.getUser()
      if (authData.user) {
        const rows = [
          ...passedCodes.map((code) => ({
            user_id: authData.user!.id,
            course_code: code,
            semester_taken: evaluation.nodeMap[code]?.course.ideal_semester ?? 1,
            status: 'PASSED',
            grade: 'B+',
          })),
          ...plannedCodes.map((code) => ({
            user_id: authData.user!.id,
            course_code: code,
            semester_taken: activeSemester,
            status: 'PLANNED',
            grade: null,
          })),
        ]
        if (rows.length > 0) {
          await supabase
            .from('user_krs_history')
            .upsert(rows, { onConflict: 'user_id,course_code' })
        }
      }
    }

    setSyncNotice(
      `Simulasi KRS (${studyProgram}) disimpan. Sumbu C-acad pada Vektor St diperbarui menjadi ${evaluation.calculatedAcadScore}/100.`,
    )
  }

  const plannedListText =
    plannedCodes.length > 0
      ? plannedCodes
          .map((code) => {
            const c = evaluation.nodeMap[code]?.course
            return c ? `- ${c.course_code} ${c.course_name} (${c.sks} SKS)` : code
          })
          .join('\n')
      : 'Belum ada mata kuliah dipilih.'

  const dpaCalendarUrl = buildGoogleCalendarUrl({
    title: `Konsultasi Perwalian & Persetujuan KRS (${studyProgram})`,
    details: `Rekomendasi Perencanaan Awal KRS (Total ${evaluation.plannedSks}/${evaluation.maxSks} SKS):\n${plannedListText}\n\nCatatan: Wajib dikonsultasikan dan disetujui oleh Dosen Pembimbing Akademik (DPA).`,
    location: 'Kampus UNY / Ruang DPA',
    startIso: '2026-12-03T09:00:00+07:00',
    endIso: '2026-12-03T10:00:00+07:00',
  })

  const workloadMessage =
    cluster === 'TEKNIK'
      ? evaluation.labWarningMessage
      : evaluation.labLoadLevel === 'OVERLOAD'
        ? 'Beban proyek/praktik berat terlalu menumpuk di satu semester. Pertimbangkan menggeser 1 mata kuliah praktik.'
        : evaluation.labLoadLevel === 'WASPADA'
          ? 'Kombinasi tugas proyek cukup padat. Pastikan manajemen waktu riset dan studi kasus seimbang.'
          : 'Komposisi beban teori dan praktik/proyek berada pada rentang aman.'

  return (
    <div className="space-y-6">
      {/* Header Modul */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
              MODUL 2 · DAG CURRICULUM ENGINE O(V+E)
            </span>
            <span className="font-mono-data rounded border border-[var(--border-ledger)] bg-white px-2 py-0.5 text-xs text-[var(--ink-secondary)]">
              {dataSource === 'SUPABASE' ? 'Supabase DB · Mekatronika UNY' : localDataset.datasetLabel}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[var(--ink-primary)]">
            Smart KRS Advisor & Visualizer Prasyarat
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Disesuaikan untuk <strong>{studyProgram}</strong> ({clusterMeta.label}): validasi
            prasyarat keras dan lunak, jalur kritis, serta keseimbangan beban studi sebelum perwalian.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleAutoRecommend}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--forest-700)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--forest-800)]"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Susun Rekomendasi Aman
          </button>
          <a
            href={dpaCalendarUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-white px-4 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <Calendar className="h-4 w-4 text-[var(--forest-700)]" aria-hidden="true" />
            Ekspor Jadwal DPA
          </a>
        </div>
      </div>

      {/* Guardrail Tata Kelola & Info Konteks Kurikulum */}
      <div className="space-y-2.5">
        <div className="rounded-lg border border-[var(--ochre-border)] bg-[var(--ochre-100)] px-4 py-3 text-sm text-[var(--ink-primary)]">
          <strong className="text-[var(--ochre-ink)]">Rekomendasi Perencanaan Awal:</strong> Wajib
          dikonsultasikan dan disetujui oleh Dosen Pembimbing Akademik (DPA).
        </div>

        {cluster !== 'TEKNIK' && (
          <div className="rounded-lg border border-[var(--forest-border)] bg-[var(--forest-100)]/70 px-4 py-2.5 text-xs text-[var(--forest-800)]">
            Menampilkan struktur graf DAG adaptif untuk <strong>{clusterMeta.label}</strong> sesuai
            profil <strong>{studyProgram}</strong>. Fitur unggah silabus PDF prodi mandiri (Auto-DAG
            Builder) dijadwalkan pada tahap Live Build Final Day.
          </div>
        )}
      </div>

      {loadError && (
        <div
          role="status"
          className="rounded-lg border border-[var(--border-strong)] bg-white px-4 py-3 text-xs text-[var(--ink-secondary)]"
        >
          {loadError}
        </div>
      )}

      {syncNotice && (
        <div
          role="status"
          className="rounded-lg border border-[var(--forest-border)] bg-[var(--forest-100)] px-4 py-3 text-sm font-medium text-[var(--forest-800)]"
        >
          {syncNotice}
        </div>
      )}

      {/* Panel Metrik & Kontrol Atas */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="ledger-panel p-4">
          <label htmlFor="ipsInput" className="block font-mono-data text-xs text-[var(--ink-muted)]">
            IPS SEMESTER TERAKHIR
          </label>
          <div className="mt-2 flex items-center gap-3">
            <input
              id="ipsInput"
              type="number"
              step="0.05"
              min="1.0"
              max="4.0"
              value={lastIps}
              onChange={(e) => setLastIps(Math.min(4, Math.max(0, Number(e.target.value) || 0)))}
              className="min-h-[44px] w-24 rounded border border-[var(--border-strong)] bg-white px-2.5 font-mono-data text-base font-bold text-[var(--ink-primary)]"
            />
            <span className="text-xs text-[var(--ink-secondary)]">
              Batas Maks:{' '}
              <strong className="font-mono-data text-[var(--forest-700)]">
                {evaluation.maxSks} SKS
              </strong>
            </span>
          </div>
        </div>

        <div className="ledger-panel p-4">
          <p className="font-mono-data text-xs text-[var(--ink-muted)]">KUOTA RENCANA KRS</p>
          <p className="mt-1.5 font-mono-data text-2xl font-bold text-[var(--forest-700)]">
            {evaluation.plannedSks}{' '}
            <span className="text-sm font-medium text-[var(--ink-secondary)]">
              / {evaluation.maxSks} SKS
            </span>
          </p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Sisa kuota:{' '}
            <span className="font-mono-data font-semibold">{evaluation.remainingSks} SKS</span> ·
            Lulus: {evaluation.passedSks} SKS
          </p>
        </div>

        <div
          className={`ledger-panel p-4 ${
            evaluation.labLoadLevel === 'OVERLOAD'
              ? 'border-[var(--danger-border)] bg-[var(--danger-bg)]'
              : evaluation.labLoadLevel === 'WASPADA'
                ? 'border-[var(--ochre-border)] bg-[var(--ochre-100)]'
                : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="font-mono-data text-xs text-[var(--ink-muted)]">
              {localDataset.workloadLabel}
            </p>
            <span
              className={`font-mono-data rounded px-2 py-0.5 text-xs font-semibold ${
                evaluation.labLoadLevel === 'OVERLOAD'
                  ? 'bg-[var(--danger-ink)] text-white'
                  : evaluation.labLoadLevel === 'WASPADA'
                    ? 'bg-[var(--ochre-600)] text-white'
                    : 'bg-[var(--forest-100)] text-[var(--forest-800)]'
              }`}
            >
              {evaluation.labLoadLevel}
            </span>
          </div>
          <p className="mt-1.5 font-mono-data text-lg font-bold text-[var(--ink-primary)]">
            Skor {evaluation.labIntensityTotal} · {evaluation.intensiveLabCount}{' '}
            {cluster === 'TEKNIK' ? 'Lab Intensif' : 'Proyek Intensif'}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">{workloadMessage}</p>
        </div>

        <div className="ledger-panel p-4">
          <p className="font-mono-data text-xs text-[var(--ink-muted)]">INTEGRITAS GRAF DAG</p>
          <p className="mt-1.5 font-mono-data text-lg font-bold text-[var(--forest-700)]">
            {evaluation.cycleCheck.hasCycle ? 'SIKLUS TERDETEKSI' : 'VALID (0 SIKLUS)'}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Pelanggaran prasyarat keras:{' '}
            <strong className="font-mono-data text-[var(--ink-primary)]">
              {evaluation.hardViolations.length}
            </strong>{' '}
            · Peringatan lunak: {evaluation.softWarnings.length}
          </p>
        </div>
      </div>

      {/* Bar Kontrol Mode Klik & Legenda */}
      <div className="ledger-panel flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Pilih mode interaksi graf"
        >
          <button
            type="button"
            onClick={() => setInteractionMode('PLAN')}
            className={`min-h-[44px] rounded-lg px-4 text-sm font-semibold transition-colors ${
              interactionMode === 'PLAN'
                ? 'bg-[var(--forest-700)] text-white'
                : 'border border-[var(--border-strong)] bg-white text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            Mode 1: Pilih Rencana KRS
          </button>
          <button
            type="button"
            onClick={() => setInteractionMode('HISTORY')}
            className={`min-h-[44px] rounded-lg px-4 text-sm font-semibold transition-colors ${
              interactionMode === 'HISTORY'
                ? 'bg-[var(--ochre-600)] text-white'
                : 'border border-[var(--border-strong)] bg-white text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            Mode 2: Ubah Status Lulus
          </button>
          <button
            type="button"
            onClick={handleResetBySemester}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-ledger)] bg-[var(--bg-canvas)] px-3.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm border border-[var(--forest-700)] bg-[var(--forest-100)]" />
            Lulus
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-[var(--forest-700)]" />
            Rencana KRS
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm border border-[var(--border-strong)] bg-white" />
            Tersedia
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm border border-[var(--border-ledger)] bg-[var(--bg-subtle)]" />
            Terkunci
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ochre-ink)]">
            <span className="h-3 w-3 rounded-sm border border-[var(--ochre-600)] bg-[var(--ochre-100)]" />
            Jalur Kritis
          </span>
        </div>
      </div>

      {/* Area Utama: Visualizer Graf Semester 1-8 + Panel Inspektor Prasyarat */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          {loadingData ? (
            <div className="ledger-panel p-8 text-center text-sm text-[var(--ink-secondary)]">
              Memuat struktur graf mata kuliah...
            </div>
          ) : (
            <div className="overflow-x-auto pb-2">
              <div className="grid min-w-[780px] grid-cols-4 gap-3">
                {semesters.map(([semNum, semNodes]) => (
                  <section
                    key={semNum}
                    aria-label={`Semester ${semNum}`}
                    className="rounded-lg border border-[var(--border-ledger)] bg-white p-3"
                  >
                    <header className="mb-2.5 flex items-center justify-between border-b border-[var(--border-ledger)] pb-2">
                      <h2 className="font-mono-data text-xs font-bold text-[var(--ink-primary)]">
                        SEMESTER {semNum}
                      </h2>
                      <span className="font-mono-data text-[11px] text-[var(--ink-muted)]">
                        {semNodes.reduce((acc, n) => acc + n.course.sks, 0)} SKS
                      </span>
                    </header>

                    <div className="space-y-2.5">
                      {semNodes.map((node) => {
                        const code = node.course.course_code
                        const isSelected = selectedNode?.course.course_code === code
                        const isUpstream = upstreamSet.has(code)
                        const isDownstream = downstreamSet.has(code)

                        let cardTone =
                          'border-[var(--border-strong)] bg-white text-[var(--ink-primary)] hover:border-[var(--forest-700)]'
                        if (node.status === 'PASSED') {
                          cardTone =
                            'border-[var(--forest-border)] bg-[var(--forest-100)] text-[var(--forest-800)]'
                        } else if (node.status === 'PLANNED') {
                          cardTone = 'border-[var(--forest-800)] bg-[var(--forest-700)] text-white'
                        } else if (node.status === 'LOCKED') {
                          cardTone =
                            'border-[var(--border-ledger)] bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                        }

                        const ringClass = isSelected
                          ? 'ring-2 ring-[var(--ink-primary)] ring-offset-1'
                          : isUpstream
                            ? 'ring-2 ring-[var(--ochre-600)]'
                            : isDownstream
                              ? 'ring-2 ring-[var(--forest-700)]'
                              : ''

                        return (
                          <button
                            key={code}
                            type="button"
                            onClick={() => handleNodeClick(node)}
                            className={`w-full rounded-lg border p-2.5 text-left transition-all ${cardTone} ${ringClass}`}
                          >
                            <div className="flex items-center justify-between gap-1 font-mono-data text-[11px]">
                              <span className="font-semibold">{code}</span>
                              <span>{node.course.sks} SKS</span>
                            </div>
                            <p className="mt-1 text-xs font-semibold leading-snug">
                              {node.course.course_name}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-1">
                              {node.status === 'PASSED' && (
                                <span className="inline-flex items-center gap-0.5 font-mono-data text-[10px]">
                                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                  Lulus
                                </span>
                              )}
                              {node.status === 'PLANNED' && (
                                <span className="inline-flex items-center gap-0.5 font-mono-data text-[10px] text-white">
                                  <Layers className="h-3 w-3" aria-hidden="true" />
                                  Dipilih
                                </span>
                              )}
                              {node.status === 'AVAILABLE' && (
                                <span className="inline-flex items-center gap-0.5 font-mono-data text-[10px] text-[var(--forest-700)]">
                                  <Unlock className="h-3 w-3" aria-hidden="true" />
                                  Tersedia
                                </span>
                              )}
                              {node.status === 'LOCKED' && (
                                <span className="inline-flex items-center gap-0.5 font-mono-data text-[10px]">
                                  <Lock className="h-3 w-3" aria-hidden="true" />
                                  Terkunci
                                </span>
                              )}

                              {node.course.is_critical_path && (
                                <span
                                  className={`rounded px-1.5 py-0.5 font-mono-data text-[10px] font-semibold ${
                                    node.status === 'PLANNED'
                                      ? 'bg-white/20 text-white'
                                      : 'bg-[var(--ochre-100)] text-[var(--ochre-ink)]'
                                  }`}
                                >
                                  Kritis
                                </span>
                              )}
                              {node.course.lab_intensity >= 3 && (
                                <span
                                  className={`rounded px-1.5 py-0.5 font-mono-data text-[10px] ${
                                    node.status === 'PLANNED'
                                      ? 'bg-white/20 text-white'
                                      : 'border border-[var(--border-strong)] bg-white text-[var(--ink-secondary)]'
                                  }`}
                                >
                                  {localDataset.heavyBadgeLabel}
                                </span>
                              )}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Panel Kanan: Inspektor Relasi DAG & Ringkasan Draf KRS */}
        <aside className="space-y-4 xl:col-span-4">
          {selectedNode && (
            <div className="ledger-panel p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                  INSPEKTOR SIMPUL · {selectedNode.course.course_code}
                </span>
                <GitBranch className="h-4 w-4 text-[var(--ink-secondary)]" aria-hidden="true" />
              </div>
              <h2 className="mt-1.5 text-base font-bold text-[var(--ink-primary)]">
                {selectedNode.course.course_name}
              </h2>
              <p className="mt-1 font-mono-data text-xs text-[var(--ink-secondary)]">
                Semester Ideal {selectedNode.course.ideal_semester} · {selectedNode.course.sks} SKS
                (Teori {selectedNode.course.theory_sks} / Praktik {selectedNode.course.practicum_sks}) ·
                Intensitas {cluster === 'TEKNIK' ? 'Lab' : 'Praktik'} {selectedNode.course.lab_intensity}/3
              </p>

              {selectedNode.blockReason && (
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-[var(--ochre-border)] bg-[var(--ochre-100)] p-3 text-xs text-[var(--ochre-ink)]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{selectedNode.blockReason}</span>
                </div>
              )}

              <div className="mt-4 space-y-3 border-t border-[var(--border-ledger)] pt-3 text-xs">
                <div>
                  <p className="font-semibold text-[var(--ink-primary)]">
                    Prasyarat Hulu (Ring Oranye di Graf):
                  </p>
                  {selectedNode.hardPrereqs.length === 0 && selectedNode.softPrereqs.length === 0 ? (
                    <p className="mt-1 text-[var(--ink-muted)]">
                      Tidak ada prasyarat (mata kuliah dasar).
                    </p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {selectedNode.hardPrereqs.map((code) => (
                        <li key={code} className="font-mono-data text-[var(--ink-secondary)]">
                          [KERAS] {code}: {evaluation.nodeMap[code]?.course.course_name}
                        </li>
                      ))}
                      {selectedNode.softPrereqs.map((code) => (
                        <li key={code} className="font-mono-data text-[var(--ink-muted)]">
                          [LUNAK] {code}: {evaluation.nodeMap[code]?.course.course_name}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <p className="font-semibold text-[var(--ink-primary)]">
                    Membuka Mata Kuliah Hilir (Ring Hijau di Graf):
                  </p>
                  {selectedNode.unlocksCourses.length === 0 ? (
                    <p className="mt-1 text-[var(--ink-muted)]">
                      Simpul akhir (tidak mengunci mata kuliah lanjutan).
                    </p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {selectedNode.unlocksCourses.map((code) => (
                        <li key={code} className="font-mono-data text-[var(--forest-700)]">
                          {code}: {evaluation.nodeMap[code]?.course.course_name}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Ringkasan Draf KRS Semester Depan */}
          <div className="ledger-panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Draf Rencana KRS</h2>
              <span className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                {plannedCodes.length} Matkul · {evaluation.plannedSks} SKS
              </span>
            </div>

            {plannedCodes.length === 0 ? (
              <p className="mt-3 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 text-xs text-[var(--ink-secondary)]">
                Belum ada mata kuliah dipilih. Klik mata kuliah berstatus <strong>Tersedia</strong>{' '}
                pada graf di sebelah kiri, atau tekan tombol <strong>Susun Rekomendasi Aman</strong>.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border-ledger)] text-xs">
                {plannedCodes.map((code) => {
                  const item = evaluation.nodeMap[code]?.course
                  if (!item) return null
                  return (
                    <li key={code} className="flex items-center justify-between gap-2 py-2">
                      <div className="min-w-0">
                        <span className="font-mono-data font-semibold text-[var(--forest-700)]">
                          {item.course_code}
                        </span>
                        <p className="truncate text-[var(--ink-primary)]">{item.course_name}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-mono-data text-[var(--ink-secondary)]">
                          {item.sks} SKS
                        </span>
                        <button
                          type="button"
                          onClick={() => setPlannedCodes((prev) => prev.filter((c) => c !== code))}
                          aria-label={`Hapus ${item.course_name} dari draf KRS`}
                          className="min-h-[36px] rounded border border-[var(--border-ledger)] px-2.5 text-[11px] text-[var(--danger-ink)] hover:bg-[var(--danger-bg)]"
                        >
                          Hapus
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}

            {evaluation.softWarnings.length > 0 && (
              <div className="mt-3 rounded-lg border border-[var(--ochre-border)] bg-[var(--ochre-100)] p-3 text-xs text-[var(--ochre-ink)]">
                <p className="font-semibold">Catatan Prasyarat Lunak:</p>
                <ul className="mt-1 list-disc pl-4">
                  {evaluation.softWarnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleSaveToProfileAndDb()}
              className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[var(--forest-700)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--forest-800)]"
            >
              Simpan Simulasi & Perbarui Vektor C-acad
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}