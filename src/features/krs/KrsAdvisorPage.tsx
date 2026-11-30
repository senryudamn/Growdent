import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  FileUp,
  GitBranch,
  Layers,
  Lock,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Unlock,
  Wrench,
} from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import { supabase } from '../../lib/supabase'
import { buildGoogleCalendarUrl } from '../../lib/calendar'
import {
  formatOutputRoleLabel,
  getMajorClusterMeta,
  resolveMajorCluster,
  type MajorCluster,
} from '../../lib/algorithms/majorCluster'
import {
  evaluateCurriculumDag,
  recommendNextSemesterKrs,
  type EvaluatedCourseNode,
} from '../../lib/algorithms/dag'
import {
  deleteCustomCurriculum,
  loadCustomCurriculum,
  parseCurriculumTextLocally,
  SAMPLE_BYOC_TEXT,
  sanitizeByocCurriculum,
  saveCustomCurriculum,
  type CustomCurriculumRecord,
} from '../../lib/algorithms/byocParser'
import {
  GlassSegmentedControl,
  LiquidIcon,
  LiquidNumber,
  LiquidSkeleton,
} from '../../components/ui/LiquidPrimitives'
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

const ACTIVE_KRS_CONTEXT_KEY = 'growdent_active_krs_context_v1'

const INTERACTION_MODE_OPTIONS: Array<{ value: 'PLAN' | 'HISTORY'; label: string }> = [
  { value: 'PLAN', label: 'Mode 1: Pilih Rencana KRS' },
  { value: 'HISTORY', label: 'Mode 2: Tandai Sudah Lulus' },
]

function slugifyProgram(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'prodi'
  )
}

function getStorageKeyForProgram(cluster: MajorCluster, studyProgram: string): string {
  if (cluster === 'TEKNIK' && studyProgram.toLowerCase().includes('mekatronika')) {
    return 'growdent_krs_state_v1'
  }
  return `growdent_krs_state_v2_${slugifyProgram(studyProgram)}`
}

function loadStoredKrs(
  storageKey: string,
  activeSemester: number,
  courses: CourseItem[],
): StoredKrsState {
  const validCodes = new Set(courses.map((c) => c.course_code))
  try {
    const raw = localStorage.getItem(storageKey)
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
  const universityName = profile?.university?.trim() || 'Kampusmu'
  const cluster = useMemo(
    () => resolveMajorCluster(studyProgram, profile?.major_cluster),
    [studyProgram, profile?.major_cluster],
  )
  const clusterMeta = useMemo(
    () => getMajorClusterMeta(studyProgram, cluster),
    [studyProgram, cluster],
  )
  const localDataset = useMemo(() => getCurriculumDatasetForCluster(cluster), [cluster])
  const isVerifiedMekatronika =
    cluster === 'TEKNIK' && studyProgram.toLowerCase().includes('mekatronika')
  const storageKey = useMemo(
    () => getStorageKeyForProgram(cluster, studyProgram),
    [cluster, studyProgram],
  )

  const [courses, setCourses] = useState<CourseItem[]>(localDataset.courses)
  const [prerequisites, setPrerequisites] = useState<CoursePrerequisite[]>(
    localDataset.prerequisites,
  )
  const [dataSource, setDataSource] = useState<
    'SUPABASE' | 'PRESET' | 'BYOC_AI' | 'BYOC_LOCAL' | 'BYOC_MANUAL'
  >('PRESET')
  const [loadingData, setLoadingData] = useState<boolean>(
    isVerifiedMekatronika && Boolean(supabase),
  )
  const [loadError, setLoadError] = useState<string | null>(null)

  const [passedCodes, setPassedCodes] = useState<string[]>([])
  const [plannedCodes, setPlannedCodes] = useState<string[]>([])
  const [lastIps, setLastIps] = useState<number>(3.35)

  const [interactionMode, setInteractionMode] = useState<'PLAN' | 'HISTORY'>('PLAN')
  const [selectedCode, setSelectedCode] = useState<string>(localDataset.defaultSelectedCode)
  const [syncNotice, setSyncNotice] = useState<string | null>(null)

  const [activeToolPanel, setActiveToolPanel] = useState<'NONE' | 'BYOC' | 'EDITOR'>('NONE')
  const [byocRawText, setByocRawText] = useState('')
  const [byocProcessing, setByocProcessing] = useState(false)
  const [byocError, setByocError] = useState<string | null>(null)

  const [newCourseCode, setNewCourseCode] = useState('')
  const [newCourseName, setNewCourseName] = useState('')
  const [newCourseSks, setNewCourseSks] = useState(3)
  const [newCourseSemester, setNewCourseSemester] = useState(
    Math.min(8, Math.max(1, activeSemester)),
  )
  const [newCourseLab, setNewCourseLab] = useState<0 | 1 | 2 | 3>(1)
  const [newCoursePrereq, setNewCoursePrereq] = useState('')
  const [newCourseRule, setNewCourseRule] = useState<'HARD' | 'SOFT'>('HARD')
  const [editorError, setEditorError] = useState<string | null>(null)

  const [inspectorPrereqCode, setInspectorPrereqCode] = useState('')
  const [inspectorPrereqRule, setInspectorPrereqRule] = useState<'HARD' | 'SOFT'>('HARD')

  useEffect(() => {
    const custom = loadCustomCurriculum(studyProgram)
    if (custom) {
      const restored = loadStoredKrs(storageKey, activeSemester, custom.courses)
      setCourses(custom.courses)
      setPrerequisites(custom.prerequisites)
      setPassedCodes(restored.passedCodes)
      setPlannedCodes(restored.plannedCodes)
      setLastIps(restored.lastIps)
      setSelectedCode(custom.courses[0]?.course_code ?? '')
      setDataSource(custom.sourceType)
      setLoadingData(false)
      setLoadError(null)
      return
    }

    const dataset = getCurriculumDatasetForCluster(cluster)
    const restored = loadStoredKrs(storageKey, activeSemester, dataset.courses)
    setCourses(dataset.courses)
    setPrerequisites(dataset.prerequisites)
    setPassedCodes(restored.passedCodes)
    setPlannedCodes(restored.plannedCodes)
    setLastIps(restored.lastIps)
    setSelectedCode(dataset.defaultSelectedCode)
    setLoadError(null)
    setSyncNotice(null)

    if (!isVerifiedMekatronika || !supabase) {
      setDataSource('PRESET')
      setLoadingData(false)
      return
    }

    let mounted = true
    setLoadingData(true)

    async function fetchVerifiedCurriculum() {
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
          const typedCourses = courseRows as CourseItem[]
          const nextRestored = loadStoredKrs(storageKey, activeSemester, typedCourses)
          setCourses(typedCourses)
          setPrerequisites((prereqRows ?? []) as CoursePrerequisite[])
          setPassedCodes(nextRestored.passedCodes)
          setPlannedCodes(nextRestored.plannedCodes)
          setLastIps(nextRestored.lastIps)
          setDataSource('SUPABASE')
        } else if (mounted) {
          setDataSource('PRESET')
        }
      } catch (err) {
        if (mounted) {
          setDataSource('PRESET')
          setLoadError(
            err instanceof Error
              ? `Gagal memuat kurikulum dari database (${err.message}). Menggunakan daftar mata kuliah referensi lokal.`
              : 'Menggunakan daftar mata kuliah referensi lokal.',
          )
        }
      } finally {
        if (mounted) setLoadingData(false)
      }
    }

    void fetchVerifiedCurriculum()
    return () => {
      mounted = false
    }
  }, [cluster, studyProgram, activeSemester, isVerifiedMekatronika, storageKey])

  useEffect(() => {
    if (courses.length === 0) return
    const payload: StoredKrsState = { passedCodes, plannedCodes, lastIps }
    localStorage.setItem(storageKey, JSON.stringify(payload))

    const passedSet = new Set(passedCodes)
    const plannedSet = new Set(plannedCodes)
    const relevantCourses = courses.filter(
      (c) => passedSet.has(c.course_code) || plannedSet.has(c.course_code),
    )
    const upcomingCourses = courses.filter(
      (c) => !passedSet.has(c.course_code) && c.ideal_semester <= Math.min(8, activeSemester + 1),
    )
    const tags = [...new Set(relevantCourses.flatMap((c) => c.competency_tags))]

    localStorage.setItem(
      ACTIVE_KRS_CONTEXT_KEY,
      JSON.stringify({
        programName: studyProgram,
        cluster,
        dataSource,
        passedNames: courses
          .filter((c) => passedSet.has(c.course_code))
          .map((c) => c.course_name),
        plannedNames: courses
          .filter((c) => plannedSet.has(c.course_code))
          .map((c) => c.course_name),
        upcomingCourses: upcomingCourses.slice(0, 6).map((c) => ({
          code: c.course_code,
          name: c.course_name,
          semester: c.ideal_semester,
          tags: c.competency_tags,
        })),
        tags,
      }),
    )
  }, [
    courses,
    passedCodes,
    plannedCodes,
    lastIps,
    storageKey,
    studyProgram,
    cluster,
    dataSource,
    activeSemester,
  ])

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

  const requiredBeforeSet = useMemo(() => {
    if (!selectedNode) return new Set<string>()
    return new Set([...selectedNode.hardPrereqs, ...selectedNode.softPrereqs])
  }, [selectedNode])

  const unlockedNextSet = useMemo(() => {
    if (!selectedNode) return new Set<string>()
    return new Set(selectedNode.unlocksCourses)
  }, [selectedNode])

  const semesters = useMemo(() => {
    const grouped = new Map<number, EvaluatedCourseNode[]>()
    const maxSem = Math.max(4, ...evaluation.nodes.map((n) => n.course.ideal_semester))
    for (let s = 1; s <= Math.min(8, maxSem); s++) grouped.set(s, [])
    for (const node of evaluation.nodes) {
      const sem = Math.min(8, Math.max(1, node.course.ideal_semester))
      if (!grouped.has(sem)) grouped.set(sem, [])
      grouped.get(sem)!.push(node)
    }
    return [...grouped.entries()].sort((a, b) => a[0] - b[0])
  }, [evaluation.nodes])

  const currentAcad = profile?.state_vector_st.c_acad ?? 50
  const predictedAcad = evaluation.calculatedAcadScore
  const acadDelta = predictedAcad - currentAcad
  const sksFillPct =
    evaluation.maxSks > 0
      ? Math.min(100, Math.round((evaluation.plannedSks / evaluation.maxSks) * 100))
      : 0

  function persistByocMutation(
    nextCourses: CourseItem[],
    nextPrereqs: CoursePrerequisite[],
    sourceType: CustomCurriculumRecord['sourceType'],
  ) {
    const sanitized = sanitizeByocCurriculum(nextCourses, nextPrereqs)
    saveCustomCurriculum({
      programName: studyProgram,
      sourceType,
      updatedAt: new Date().toISOString(),
      courses: sanitized.courses,
      prerequisites: sanitized.prerequisites,
    })
    const valid = new Set(sanitized.courses.map((c) => c.course_code))
    setCourses(sanitized.courses)
    setPrerequisites(sanitized.prerequisites)
    setPassedCodes((prev) => prev.filter((c) => valid.has(c)))
    setPlannedCodes((prev) => prev.filter((c) => valid.has(c)))
    setDataSource(sourceType)
    return sanitized
  }

  async function handleByocImport(e: FormEvent) {
    e.preventDefault()
    setByocError(null)
    setSyncNotice(null)

    const trimmed = byocRawText.trim()
    if (trimmed.length < 20) {
      setByocError('Tempel minimal 2 baris mata kuliah atau klik "Muat Contoh Teknik Sipil".')
      return
    }

    setByocProcessing(true)
    try {
      let parsedResult: {
        courses: CourseItem[]
        prerequisites: CoursePrerequisite[]
        removedCycleEdges: number
      } | null = null
      let usedSource: CustomCurriculumRecord['sourceType'] = 'BYOC_LOCAL'

      try {
        const resp = await fetch('/api/parse-curriculum', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rawText: trimmed,
            studyProgram,
            cluster,
          }),
        })
        const ct = resp.headers.get('content-type') ?? ''
        if (resp.ok && ct.includes('application/json')) {
          const data = (await resp.json()) as {
            courses?: Array<Partial<CourseItem>>
            prerequisites?: Array<Partial<CoursePrerequisite>>
          }
          if (Array.isArray(data.courses) && data.courses.length > 0) {
            parsedResult = sanitizeByocCurriculum(data.courses, data.prerequisites ?? [])
            usedSource = 'BYOC_AI'
          }
        }
      } catch {
        // Fallback otomatis ke pembacaan teks lokal
      }

      if (!parsedResult || parsedResult.courses.length === 0) {
        parsedResult = parseCurriculumTextLocally(trimmed)
        usedSource = 'BYOC_LOCAL'
      }

      if (parsedResult.courses.length === 0) {
        setByocError(
          'Format daftar mata kuliah belum terbaca. Gunakan format ringkas seperti: KODE | Nama Matkul | 3 SKS | Prasyarat: KODE_LAMA.',
        )
        return
      }

      const saved = persistByocMutation(parsedResult.courses, parsedResult.prerequisites, usedSource)
      const defaultPassed = getDefaultPassedCoursesForSemester(activeSemester, saved.courses)
      setPassedCodes(defaultPassed)
      setPlannedCodes([])
      setSelectedCode(saved.courses[0]?.course_code ?? '')
      setActiveToolPanel('NONE')
      setSyncNotice(
        `Daftar mata kuliah untuk ${studyProgram} berhasil dimuat (${saved.courses.length} mata kuliah dan ${saved.prerequisites.length} hubungan syarat).`,
      )
    } finally {
      setByocProcessing(false)
    }
  }

  function handleByocFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setByocRawText(String(reader.result ?? ''))
      setByocError(null)
    }
    reader.readAsText(file)
  }

  function handleResetToPreset() {
    deleteCustomCurriculum(studyProgram)
    const dataset = getCurriculumDatasetForCluster(cluster)
    setCourses(dataset.courses)
    setPrerequisites(dataset.prerequisites)
    setPassedCodes(getDefaultPassedCoursesForSemester(activeSemester, dataset.courses))
    setPlannedCodes([])
    setSelectedCode(dataset.defaultSelectedCode)
    setDataSource('PRESET')
    setActiveToolPanel('NONE')
    setSyncNotice(`Daftar mata kuliah dikembalikan ke kurikulum referensi ${clusterMeta.shortLabel}.`)
  }

  function handleAddCourseManual(e: FormEvent) {
    e.preventDefault()
    setEditorError(null)
    const cleanCode = newCourseCode
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .trim()
    const cleanName = newCourseName.trim()
    if (!cleanCode || cleanName.length < 3) {
      setEditorError('Isi kode mata kuliah (mis. SIP1501) dan nama mata kuliah minimal 3 huruf.')
      return
    }
    if (courses.some((c) => c.course_code === cleanCode)) {
      setEditorError(`Kode mata kuliah ${cleanCode} sudah ada pada peta saat ini.`)
      return
    }

    const practicumSks = newCourseLab >= 2 ? Math.min(newCourseSks, 2) : newCourseLab === 1 ? 1 : 0
    const nextCourse: CourseItem = {
      course_code: cleanCode,
      course_name: cleanName,
      sks: newCourseSks,
      ideal_semester: newCourseSemester,
      theory_sks: Math.max(0, newCourseSks - practicumSks),
      practicum_sks: practicumSks,
      lab_intensity: newCourseLab,
      is_mandatory: true,
      is_critical_path: false,
      competency_tags: cleanName
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3)
        .slice(0, 4),
    }

    const nextPrereqs = [...prerequisites]
    if (newCoursePrereq) {
      nextPrereqs.push({
        course_code: cleanCode,
        prereq_code: newCoursePrereq,
        rule_type: newCourseRule,
        min_grade: 'C',
      })
    }

    persistByocMutation([...courses, nextCourse], nextPrereqs, 'BYOC_MANUAL')
    setSelectedCode(cleanCode)
    setNewCourseCode('')
    setNewCourseName('')
    setNewCoursePrereq('')
    setSyncNotice(`Mata kuliah ${cleanCode} (${cleanName}) berhasil ditambahkan.`)
  }

  function handleAddPrereqToSelected() {
    if (!selectedNode || !inspectorPrereqCode) return
    const targetCode = selectedNode.course.course_code
    if (targetCode === inspectorPrereqCode) return

    const saved = persistByocMutation(
      courses,
      [
        ...prerequisites,
        {
          course_code: targetCode,
          prereq_code: inspectorPrereqCode,
          rule_type: inspectorPrereqRule,
          min_grade: 'C',
        },
      ],
      'BYOC_MANUAL',
    )

    if (saved.removedCycleEdges > 0) {
      setSyncNotice(
        `Syarat ${inspectorPrereqCode} -> ${targetCode} ditolak karena membuat urutan syarat saling mengunci.`,
      )
    } else {
      setSyncNotice(
        `Syarat ${inspectorPrereqRule === 'HARD' ? 'wajib' : 'anjuran'} ${inspectorPrereqCode} ditambahkan ke ${targetCode}.`,
      )
    }
    setInspectorPrereqCode('')
  }

  function handleRemovePrereqFromSelected(prereqCode: string) {
    if (!selectedNode) return
    const targetCode = selectedNode.course.course_code
    const filtered = prerequisites.filter(
      (p) => !(p.course_code === targetCode && p.prereq_code === prereqCode),
    )
    persistByocMutation(courses, filtered, 'BYOC_MANUAL')
    setSyncNotice(`Syarat ${prereqCode} dilepas dari ${targetCode}.`)
  }

  function handleDeleteSelectedCourse() {
    if (!selectedNode || courses.length <= 1) return
    const code = selectedNode.course.course_code
    const remainingCourses = courses.filter((c) => c.course_code !== code)
    const remainingPrereqs = prerequisites.filter(
      (p) => p.course_code !== code && p.prereq_code !== code,
    )
    persistByocMutation(remainingCourses, remainingPrereqs, 'BYOC_MANUAL')
    setSelectedCode(remainingCourses[0]?.course_code ?? '')
    setSyncNotice(`Mata kuliah ${code} dihapus dari daftar kustom.`)
  }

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
      `Rekomendasi draf KRS aman sudah disusun (${nextPlan.length} mata kuliah) tanpa menabrak mata kuliah syarat dan tetap sejalan dengan target kariermu.`,
    )
  }

  function handleResetBySemester() {
    const defaults = getDefaultPassedCoursesForSemester(activeSemester, courses)
    setPassedCodes(defaults)
    setPlannedCodes([])
    setSyncNotice('Status kelulusan dikembalikan sesuai semester profilmu saat ini.')
  }

  async function handleSaveToProfileAndDb() {
    const prevScore = profile?.state_vector_st.c_acad ?? 0
    await updateStateVector({ c_acad: evaluation.calculatedAcadScore })

    if (supabase && profile && !profile.is_demo && dataSource === 'SUPABASE') {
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

    const diff = evaluation.calculatedAcadScore - prevScore
    const diffLabel = diff > 0 ? `+${diff}` : String(diff)
    setSyncNotice(
      `Draf KRS disimpan. Skor Kesiapan Akademik diperbarui ${prevScore} -> ${evaluation.calculatedAcadScore}/100 (${diffLabel}). Rincian: ${evaluation.acadScoreBreakdown.explanation}.`,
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
    details: `Persiapan Awal Rencana KRS (Total ${evaluation.plannedSks}/${evaluation.maxSks} SKS):\n${plannedListText}\n\nCatatan: Tetap perlu persetujuan Dosen Pembimbing Akademik (DPA) di ${universityName}.`,
    location: `${universityName} / Ruang DPA`,
    startIso: '2026-12-03T09:00:00+07:00',
    endIso: '2026-12-03T10:00:00+07:00',
  })

  const sourceBadgeText =
    dataSource === 'SUPABASE'
      ? `Kurikulum Terverifikasi · ${studyProgram}`
      : dataSource === 'BYOC_AI' || dataSource === 'BYOC_LOCAL'
        ? `Kurikulum Pribadi · ${studyProgram}`
        : dataSource === 'BYOC_MANUAL'
          ? `Kurikulum Diedit · ${studyProgram}`
          : isVerifiedMekatronika
            ? `Kurikulum Prodi · ${studyProgram}`
            : `Referensi ${clusterMeta.shortLabel} (Bisa Impor Matkul Prodimu)`

  const workloadMessage =
    cluster === 'TEKNIK'
      ? evaluation.labWarningMessage
      : evaluation.labLoadLevel === 'OVERLOAD'
        ? 'Tugas proyek atau praktik berat terlalu menumpuk di satu semester. Sebaiknya geser 1 mata kuliah praktik.'
        : evaluation.labLoadLevel === 'WASPADA'
          ? 'Kombinasi tugas proyek cukup padat. Pastikan manajemen waktu riset dan studi kasus seimbang.'
          : 'Komposisi beban teori dan praktik berada pada rentang nyaman.'

  const isCustomByoc = dataSource.startsWith('BYOC_')

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Header Halaman */}
      <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="liquid-badge-violet rounded-full px-3 py-0.5 text-[11px] font-semibold">
              Rencana Studi & Penajaman Arah
            </span>
            <span
              className={`rounded-full px-3 py-0.5 text-[11px] font-semibold ${
                isCustomByoc || isVerifiedMekatronika ? 'liquid-badge-mint' : 'liquid-badge-blue'
              }`}
            >
              {sourceBadgeText}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
            Rencana KRS &{' '}
            <span className="font-editorial font-normal italic text-[var(--prism-violet-ink)]">
              Urutan Mata Kuliah
            </span>
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            Mata kuliah wajib prodi{' '}
            <strong className="font-semibold text-[var(--ink-primary)]">{studyProgram}</strong>{' '}
            tetap kamu ikuti sesuai kurikulum. Halaman ini membantumu mengecek mata kuliah syarat
            agar tidak salah ambil, sekaligus menajamkan pilihan studi sesuai target{' '}
            <strong className="font-semibold text-[var(--ink-primary)]">
              {formatOutputRoleLabel(profile?.target_output_role)}
            </strong>
            .
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            data-liquid=""
            onClick={handleAutoRecommend}
            className="liquid-glass-btn-primary group min-h-[46px] pl-2 pr-4 text-xs font-semibold sm:text-sm"
          >
            <LiquidIcon icon={SlidersHorizontal} size="xs" tone="violet" />
            <span>Sarankan Draf KRS Aman</span>
          </button>
          <a
            href={dpaCalendarUrl}
            target="_blank"
            rel="noreferrer"
            data-liquid=""
            className="liquid-glass-btn group min-h-[46px] pl-2 pr-4 text-xs font-semibold sm:text-sm"
          >
            <LiquidIcon icon={Calendar} size="xs" tone="blue" />
            <span>Jadwalkan DPA</span>
          </a>
        </div>
      </div>

      {/* Bar Impor Kurikulum Prodi Sendiri & Edit Daftar */}
      <section className="content-surface min-w-0 overflow-hidden p-4 sm:p-5">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold text-[var(--prism-violet-ink)]">
                Sesuaikan dengan Daftar Mata Kuliah Prodimu
              </p>
              <LiquidNumber size="sm" tone="violet" className="px-2.5 text-[10px]">
                {courses.length} Matkul
              </LiquidNumber>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
              {isCustomByoc
                ? `Daftar mata kuliah pribadi untuk ${studyProgram} sedang aktif dan tersimpan di perangkatmu.`
                : isVerifiedMekatronika
                  ? 'Menggunakan daftar mata kuliah prodi Mekatronika. Kamu tetap bisa mengimpor atau menambahkan mata kuliah pilihan.'
                  : `Saat ini memakai daftar referensi ${clusterMeta.shortLabel}. Salin daftar matkul dari SIAKAD atau buku pedoman ${studyProgram} supaya 100% sesuai.`}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              data-liquid=""
              onClick={() => setActiveToolPanel((p) => (p === 'BYOC' ? 'NONE' : 'BYOC'))}
              className={
                activeToolPanel === 'BYOC'
                  ? 'liquid-glass-btn-primary group min-h-[44px] pl-2 pr-4 text-xs font-semibold'
                  : 'liquid-glass-btn group min-h-[44px] pl-2 pr-4 text-xs font-semibold text-[var(--prism-violet-ink)]'
              }
            >
              <LiquidIcon icon={FileUp} size="xs" tone="violet" />
              <span>Impor Daftar Matkul Prodi</span>
            </button>
            <button
              type="button"
              data-liquid=""
              onClick={() => setActiveToolPanel((p) => (p === 'EDITOR' ? 'NONE' : 'EDITOR'))}
              className={
                activeToolPanel === 'EDITOR'
                  ? 'liquid-glass-btn-primary group min-h-[44px] pl-2 pr-4 text-xs font-semibold'
                  : 'liquid-glass-btn group min-h-[44px] pl-2 pr-4 text-xs font-semibold'
              }
            >
              <LiquidIcon icon={Wrench} size="xs" tone="blue" />
              <span>Tambah Matkul Manual</span>
            </button>
            {isCustomByoc && (
              <button
                type="button"
                onClick={handleResetToPreset}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 text-xs font-semibold text-[var(--danger-ink)] backdrop-blur-md transition-transform active:scale-[0.97]"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Daftar Awal</span>
              </button>
            )}
          </div>
        </div>

        {/* Panel Ekspansi 1: Impor Teks / File Kurikulum */}
        {activeToolPanel === 'BYOC' && (
          <form
            onSubmit={handleByocImport}
            className="mt-4 min-w-0 space-y-3 border-t border-[var(--border-ledger)] pt-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="byocTextarea" className="text-xs font-bold text-[var(--ink-primary)]">
                Tempel daftar mata kuliah dari SIAKAD / buku pedoman prodi (atau unggah .txt / .csv)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-liquid=""
                  onClick={() => {
                    setByocRawText(SAMPLE_BYOC_TEXT)
                    setByocError(null)
                  }}
                  className="liquid-glass-pill inline-flex min-h-[38px] items-center px-3.5 text-xs font-semibold text-[var(--prism-blue-ink)]"
                >
                  Muat Contoh Teknik Sipil
                </button>
                <label
                  data-liquid=""
                  className="liquid-glass-pill inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 px-3.5 text-xs font-semibold text-[var(--ink-primary)]"
                >
                  <FileUp className="h-3.5 w-3.5 shrink-0 text-[var(--prism-violet-ink)]" aria-hidden="true" />
                  <span>Pilih Berkas .txt/.csv</span>
                  <input
                    type="file"
                    accept=".txt,.csv,.tsv,.md"
                    onChange={handleByocFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <textarea
              id="byocTextarea"
              rows={7}
              value={byocRawText}
              onChange={(e) => setByocRawText(e.target.value)}
              placeholder={`Contoh:\nSemester 1\nAKN101 | Pengantar Akuntansi | 3 SKS\nSemester 2\nAKN201 | Akuntansi Keuangan Menengah | 3 SKS | Prasyarat: AKN101`}
              className="w-full max-w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-content-solid)] p-3.5 font-mono-data text-xs text-[var(--ink-primary)]"
            />

            {byocError && (
              <p
                role="alert"
                className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2 text-xs font-medium text-[var(--danger-ink)] backdrop-blur-md"
              >
                {byocError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--ink-muted)]">
                Growdent menyusun daftar mata kuliah dan syarat kelulusannya secara otomatis.
              </p>
              <button
                type="submit"
                data-liquid=""
                disabled={byocProcessing}
                className="liquid-glass-btn-primary min-h-[44px] px-5 text-xs font-semibold disabled:opacity-60"
              >
                {byocProcessing ? 'Menyusun Peta Mata Kuliah...' : 'Susun Peta Mata Kuliah Saya'}
              </button>
            </div>
          </form>
        )}

        {/* Panel Ekspansi 2: Tambah Mata Kuliah Manual */}
        {activeToolPanel === 'EDITOR' && (
          <form
            onSubmit={handleAddCourseManual}
            className="mt-4 min-w-0 space-y-3.5 border-t border-[var(--border-ledger)] pt-4"
          >
            <p className="text-xs font-bold text-[var(--ink-primary)]">
              Tambah Mata Kuliah Baru (Untuk ubah syarat atau menghapus matkul, klik kartu matkul
              lalu gunakan kotak Detail Mata Kuliah di bawah/kanan)
            </p>
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <div className="min-w-0">
                <label
                  htmlFor="newCode"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Kode Matkul
                </label>
                <input
                  id="newCode"
                  type="text"
                  required
                  value={newCourseCode}
                  onChange={(e) => setNewCourseCode(e.target.value)}
                  placeholder="SIP1501"
                  className="mt-1 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 font-mono-data text-xs"
                />
              </div>
              <div className="min-w-0 lg:col-span-2">
                <label
                  htmlFor="newName"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Nama Mata Kuliah
                </label>
                <input
                  id="newName"
                  type="text"
                  required
                  value={newCourseName}
                  onChange={(e) => setNewCourseName(e.target.value)}
                  placeholder="Contoh: Desain Jembatan & Infrastruktur"
                  className="mt-1 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 text-xs"
                />
              </div>
              <div className="min-w-0">
                <label
                  htmlFor="newSem"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Semester
                </label>
                <select
                  id="newSem"
                  value={newCourseSemester}
                  onChange={(e) => setNewCourseSemester(Number(e.target.value))}
                  className="mt-1 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3 text-xs"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Sem {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label
                  htmlFor="newSks"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  SKS
                </label>
                <select
                  id="newSks"
                  value={newCourseSks}
                  onChange={(e) => setNewCourseSks(Number(e.target.value))}
                  className="mt-1 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3 text-xs"
                >
                  {[1, 2, 3, 4, 6].map((n) => (
                    <option key={n} value={n}>
                      {n} SKS
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label
                  htmlFor="newLab"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Beban Praktik
                </label>
                <select
                  id="newLab"
                  value={newCourseLab}
                  onChange={(e) => setNewCourseLab(Number(e.target.value) as 0 | 1 | 2 | 3)}
                  className="mt-1 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3 text-xs"
                >
                  <option value={0}>0 · Teori Penuh</option>
                  <option value={1}>1 · Praktik Ringan</option>
                  <option value={2}>2 · Studio / Coding</option>
                  <option value={3}>3 · Lab / Proyek Berat</option>
                </select>
              </div>
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3 lg:items-end">
              <div className="min-w-0">
                <label
                  htmlFor="newPrereq"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Syarat Lulus Sebelumnya (Opsional)
                </label>
                <select
                  id="newPrereq"
                  value={newCoursePrereq}
                  onChange={(e) => setNewCoursePrereq(e.target.value)}
                  className="mt-1 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3 text-xs"
                >
                  <option value="">Tanpa syarat sebelumnya</option>
                  {courses.map((c) => (
                    <option key={c.course_code} value={c.course_code}>
                      {c.course_code} · {c.course_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label
                  htmlFor="newRule"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Sifat Syarat
                </label>
                <select
                  id="newRule"
                  value={newCourseRule}
                  onChange={(e) => setNewCourseRule(e.target.value as 'HARD' | 'SOFT')}
                  className="mt-1 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3 text-xs"
                >
                  <option value="HARD">Syarat Wajib (Harus Lulus Dulu)</option>
                  <option value="SOFT">Anjuran (Disarankan Lulus Dulu)</option>
                </select>
              </div>
              <button
                type="submit"
                data-liquid=""
                className="liquid-glass-btn-primary group min-h-[44px] w-full pl-2 pr-4 text-xs font-semibold"
              >
                <LiquidIcon icon={Plus} size="xs" tone="mint" />
                <span>Tambahkan Mata Kuliah</span>
              </button>
            </div>

            {editorError && (
              <p
                role="alert"
                className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2 text-xs font-medium text-[var(--danger-ink)] backdrop-blur-md"
              >
                {editorError}
              </p>
            )}
          </form>
        )}
      </section>

      {/* Catatan Perwalian */}
      <div className="rounded-2xl border border-[var(--prism-blue-border)] bg-[var(--prism-blue-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--ink-primary)] backdrop-blur-md sm:text-sm">
        <strong className="font-semibold text-[var(--prism-blue-ink)]">Catatan Perwalian:</strong>{' '}
        Rencana KRS di sini berfungsi sebagai persiapan awal. Keputusan akhir tetap dikonsultasikan
        dan disetujui oleh Dosen Pembimbing Akademik (DPA).
      </div>

      {loadError && (
        <div
          role="status"
          className="content-surface px-4 py-3 text-xs text-[var(--ink-secondary)]"
        >
          {loadError}
        </div>
      )}

      {syncNotice && (
        <div
          role="status"
          className="rounded-2xl border border-[var(--prism-mint-border)] bg-[var(--prism-mint-soft)] px-4 py-3 text-sm font-medium text-[var(--prism-mint-ink)] backdrop-blur-md"
        >
          {syncNotice}
        </div>
      )}

      {/* Panel Metrik & Indikator Atas */}
      <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {/* IPS */}
        <div className="content-surface min-w-0 p-4">
          <label htmlFor="ipsInput" className="block text-xs font-semibold text-[var(--ink-muted)]">
            IPS Semester Terakhir
          </label>
          <div className="mt-2.5 flex items-center gap-3">
            <input
              id="ipsInput"
              type="number"
              step="0.05"
              min="1.0"
              max="4.0"
              value={lastIps}
              onChange={(e) => setLastIps(Math.min(4, Math.max(0, Number(e.target.value) || 0)))}
              className="min-h-[44px] w-24 rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 font-mono-data text-base font-bold text-[var(--ink-primary)]"
            />
            <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
              <span>Maks:</span>
              <LiquidNumber size="sm" tone="violet" className="px-2.5">
                {evaluation.maxSks} SKS
              </LiquidNumber>
            </div>
          </div>
        </div>

        {/* Kuota SKS + Progress Bar */}
        <div className="content-surface min-w-0 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[var(--ink-muted)]">Kuota Rencana KRS</p>
            <LiquidNumber size="sm" tone="blue" className="px-2 text-[10px]">
              {sksFillPct}%
            </LiquidNumber>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <LiquidNumber size="lg" tone="violet" className="px-3">
              {evaluation.plannedSks}
            </LiquidNumber>
            <span className="font-mono-data text-xs font-medium text-[var(--ink-secondary)]">
              / {evaluation.maxSks} SKS
            </span>
          </div>
          <div className="liquid-progress-track mt-2.5 !h-1.5">
            <div className="liquid-progress-fill" style={{ width: `${sksFillPct}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
            Sisa:{' '}
            <span className="font-mono-data font-semibold text-[var(--ink-primary)]">
              {evaluation.remainingSks} SKS
            </span>{' '}
            · Lulus: <span className="font-mono-data">{evaluation.passedSks} SKS</span>
          </p>
        </div>

        {/* Keseimbangan Praktik */}
        <div
          className={`content-surface min-w-0 p-4 ${
            evaluation.labLoadLevel === 'OVERLOAD'
              ? '!border-[var(--danger-border)] !bg-[var(--danger-bg)]'
              : evaluation.labLoadLevel === 'WASPADA'
                ? '!border-[var(--prism-blue-border)] !bg-[var(--prism-blue-soft)]'
                : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-semibold text-[var(--ink-muted)]">
              Keseimbangan Praktik
            </p>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono-data text-[10px] font-semibold ${
                evaluation.labLoadLevel === 'OVERLOAD'
                  ? 'border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-ink)]'
                  : evaluation.labLoadLevel === 'WASPADA'
                    ? 'liquid-badge-blue'
                    : 'liquid-badge-mint'
              }`}
            >
              {evaluation.labLoadLevel}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <LiquidNumber
              size="md"
              tone={evaluation.labLoadLevel === 'AMAN' ? 'mint' : 'blue'}
              className="px-2.5"
            >
              {evaluation.intensiveLabCount}
            </LiquidNumber>
            <p className="text-sm font-bold text-[var(--ink-primary)]">
              {cluster === 'TEKNIK' ? 'Lab Intensif' : 'Proyek Intensif'}
            </p>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            {workloadMessage}
          </p>
        </div>

        {/* Pengecekan Urutan Syarat */}
        <div className="content-surface min-w-0 p-4">
          <p className="text-xs font-semibold text-[var(--ink-muted)]">Pengecekan Urutan Syarat</p>
          <p
            className={`mt-1.5 text-lg font-bold ${
              evaluation.cycleCheck.hasCycle
                ? 'text-[var(--danger-ink)]'
                : 'text-[var(--prism-mint-ink)]'
            }`}
          >
            {evaluation.cycleCheck.hasCycle ? 'Ada Syarat Berputar' : 'Aman & Valid'}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)]">
            <span>Wajib terlanggar:</span>
            <LiquidNumber
              size="sm"
              tone={evaluation.hardViolations.length > 0 ? 'violet' : 'mint'}
            >
              {evaluation.hardViolations.length}
            </LiquidNumber>
            <span>· Anjuran:</span>
            <LiquidNumber size="sm" tone="blue">
              {evaluation.softWarnings.length}
            </LiquidNumber>
          </div>
        </div>
      </div>

      {/* Bar Kontrol Mode Klik (Liquid Glass Sliding Droplet) & Legenda */}
      <div className="content-surface flex min-w-0 flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <GlassSegmentedControl
            options={INTERACTION_MODE_OPTIONS}
            value={interactionMode}
            onChange={setInteractionMode}
            ariaLabel="Pilih cara klik mata kuliah"
          />
          <button
            type="button"
            data-liquid=""
            onClick={handleResetBySemester}
            className="liquid-glass-pill inline-flex min-h-[42px] items-center gap-1.5 px-3.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Reset Status</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border border-[var(--prism-mint-border)] bg-[var(--prism-mint-tint)]" />
            Sudah Lulus
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border border-[var(--prism-violet-border)] bg-[var(--glass-droplet-bg)]" />
            Masuk Draf KRS
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)]" />
            Bisa Diambil
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border border-[var(--border-ledger)] bg-[var(--bg-subtle)]" />
            Terkunci
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--prism-blue-ink)]">
            <span className="h-3 w-3 rounded-full border border-[var(--prism-blue-border)] bg-[var(--prism-blue-tint)]" />
            Matkul Kunci
          </span>
        </div>
      </div>

      {/* Area Utama: Peta Mata Kuliah per Semester + Detail Mata Kuliah & Ringkasan Draf */}
      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-8">
          {loadingData ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
              {[0, 1, 2, 3].map((col) => (
                <div key={col} className="content-surface space-y-2.5 p-3">
                  <LiquidSkeleton className="h-5 w-24 rounded-full" />
                  <LiquidSkeleton className="h-20 w-full rounded-2xl" />
                  <LiquidSkeleton className="h-20 w-full rounded-2xl" />
                  <LiquidSkeleton className="h-20 w-full rounded-2xl" />
                </div>
              ))}
            </div>
          ) : (
            <div className="min-w-0 space-y-2.5">
              <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                Klik satu mata kuliah untuk memilihnya sekaligus melihat hubungan syaratnya (
                <span className="font-semibold text-[var(--prism-blue-ink)]">bingkai biru</span> =
                syarat sebelumnya,{' '}
                <span className="font-semibold text-[var(--prism-mint-ink)]">
                  bingkai hijau mint
                </span>{' '}
                = matkul lanjutan yang terbuka).
              </p>

              <div className="w-full max-w-full overflow-x-auto pb-2">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:min-w-[740px] md:grid-cols-4">
                  {semesters.map(([semNum, semNodes]) => (
                    <section
                      key={semNum}
                      aria-label={`Semester ${semNum}`}
                      className="content-surface min-w-0 p-3"
                    >
                      <header className="mb-2.5 flex items-center justify-between gap-2 border-b border-[var(--border-ledger)] pb-2">
                        <div className="flex items-center gap-1.5">
                          <LiquidNumber size="sm" tone="neutral" className="text-[10px]">
                            S{semNum}
                          </LiquidNumber>
                          <h2 className="font-mono-data text-[11px] font-bold text-[var(--ink-primary)]">
                            SEM {semNum}
                          </h2>
                        </div>
                        <LiquidNumber size="sm" tone="violet" className="px-2 text-[10px]">
                          {semNodes.reduce((acc, n) => acc + n.course.sks, 0)} SKS
                        </LiquidNumber>
                      </header>

                      <div className="space-y-2.5">
                        {semNodes.length === 0 ? (
                          <p className="py-4 text-center text-[11px] text-[var(--ink-muted)]">
                            Kosong
                          </p>
                        ) : (
                          semNodes.map((node) => {
                            const code = node.course.course_code
                            const isSelected = selectedNode?.course.course_code === code
                            const isRequiredBefore = requiredBeforeSet.has(code)
                            const isUnlockedNext = unlockedNextSet.has(code)

                            let cardTone =
                              'border-[var(--border-strong)] bg-[var(--surface-content-solid)] text-[var(--ink-primary)] hover:border-[var(--prism-violet-border)]'
                            if (node.status === 'PASSED') {
                              cardTone =
                                'border-[var(--prism-mint-border)] bg-[var(--prism-mint-soft)] text-[var(--prism-mint-ink)] backdrop-blur-md'
                            } else if (node.status === 'PLANNED') {
                              cardTone =
                                'liquid-active-droplet !rounded-2xl !border-[var(--prism-violet-border)] text-[var(--ink-primary)]'
                            } else if (node.status === 'LOCKED') {
                              cardTone =
                                'border-[var(--border-ledger)] bg-[var(--bg-subtle)] text-[var(--ink-muted)] opacity-80'
                            }

                            const ringClass = isSelected
                              ? 'ring-2 ring-[var(--ink-primary)] ring-offset-2 ring-offset-[var(--bg-canvas)]'
                              : isRequiredBefore
                                ? 'ring-2 ring-[var(--prism-blue)]'
                                : isUnlockedNext
                                  ? 'ring-2 ring-[var(--prism-mint)]'
                                  : ''

                            return (
                              <button
                                key={code}
                                type="button"
                                data-liquid=""
                                onClick={() => handleNodeClick(node)}
                                className={`liquid-card-interactive w-full overflow-hidden rounded-2xl border p-2.5 text-left transition-all duration-150 ${cardTone} ${ringClass}`}
                              >
                                <div className="relative z-[2] flex items-center justify-between gap-1 font-mono-data text-[11px]">
                                  <span className="truncate font-semibold">{code}</span>
                                  <span className="shrink-0 opacity-85">{node.course.sks} SKS</span>
                                </div>
                                <p className="relative z-[2] mt-1 break-words text-xs font-semibold leading-snug">
                                  {node.course.course_name}
                                </p>
                                <div className="relative z-[2] mt-2 flex flex-wrap items-center gap-1">
                                  {node.status === 'PASSED' && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold">
                                      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                      Lulus
                                    </span>
                                  )}
                                  {node.status === 'PLANNED' && (
                                    <span className="liquid-badge-violet inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold">
                                      <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
                                      Dipilih
                                    </span>
                                  )}
                                  {node.status === 'AVAILABLE' && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--prism-violet-ink)]">
                                      <Unlock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                      Bisa Diambil
                                    </span>
                                  )}
                                  {node.status === 'LOCKED' && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-medium">
                                      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                      Terkunci
                                    </span>
                                  )}

                                  {node.course.is_critical_path && (
                                    <span className="liquid-badge-blue rounded-full px-1.5 py-0.5 text-[10px] font-semibold">
                                      Kunci
                                    </span>
                                  )}
                                  {node.course.lab_intensity >= 3 && (
                                    <span className="rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                                      {localDataset.heavyBadgeLabel}
                                    </span>
                                  )}
                                </div>
                              </button>
                            )
                          })
                        )}
                      </div>
                    </section>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Panel Kanan: Detail Mata Kuliah & Ringkasan Draf KRS */}
        <aside className="min-w-0 space-y-4 xl:col-span-4">
          {selectedNode && (
            <div className="content-surface min-w-0 overflow-hidden p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="liquid-badge-violet truncate rounded-full px-2.5 py-0.5 font-mono-data text-[11px] font-semibold">
                  Detail · {selectedNode.course.course_code}
                </span>
                <LiquidIcon icon={GitBranch} size="xs" tone="blue" />
              </div>
              <h2 className="mt-2.5 break-words text-base font-bold text-[var(--ink-primary)]">
                {selectedNode.course.course_name}
              </h2>
              <p className="mt-1 font-mono-data text-xs text-[var(--ink-secondary)]">
                Sem {selectedNode.course.ideal_semester} · {selectedNode.course.sks} SKS (T:
                {selectedNode.course.theory_sks} / P:{selectedNode.course.practicum_sks}) ·{' '}
                {cluster === 'TEKNIK' ? 'Lab' : 'Praktik'} {selectedNode.course.lab_intensity}/3
              </p>

              {selectedNode.blockReason && (
                <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-[var(--prism-blue-border)] bg-[var(--prism-blue-soft)] p-3 text-xs text-[var(--prism-blue-ink)] backdrop-blur-md">
                  <LiquidIcon icon={AlertTriangle} size="xs" tone="blue" className="mt-0.5" />
                  <span className="min-w-0 break-words leading-relaxed">
                    {selectedNode.blockReason}
                  </span>
                </div>
              )}

              <div className="mt-4 space-y-3.5 border-t border-[var(--border-ledger)] pt-3.5 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--ink-primary)]">
                    Syarat Sebelumnya (Bingkai Biru):
                  </p>
                  {selectedNode.hardPrereqs.length === 0 && selectedNode.softPrereqs.length === 0 ? (
                    <p className="mt-1 text-[var(--ink-muted)]">
                      Tidak ada syarat sebelumnya (bisa diambil langsung).
                    </p>
                  ) : (
                    <ul className="mt-1.5 space-y-1.5">
                      {selectedNode.hardPrereqs.map((code) => (
                        <li
                          key={code}
                          className="flex min-w-0 items-center justify-between gap-2 text-[var(--ink-secondary)]"
                        >
                          <span className="min-w-0 flex-1 truncate">
                            <strong className="font-mono-data text-[var(--prism-blue-ink)]">
                              [Wajib] {code}
                            </strong>{' '}
                            {evaluation.nodeMap[code]?.course.course_name}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemovePrereqFromSelected(code)}
                            aria-label={`Lepas syarat ${code}`}
                            className="shrink-0 rounded-full border border-[var(--danger-border)] bg-[var(--danger-bg)] px-2.5 py-1 text-[10px] font-semibold text-[var(--danger-ink)] backdrop-blur-md"
                          >
                            Lepas
                          </button>
                        </li>
                      ))}
                      {selectedNode.softPrereqs.map((code) => (
                        <li
                          key={code}
                          className="flex min-w-0 items-center justify-between gap-2 text-[var(--ink-muted)]"
                        >
                          <span className="min-w-0 flex-1 truncate">
                            <span className="font-mono-data">[Anjuran] {code}</span>{' '}
                            {evaluation.nodeMap[code]?.course.course_name}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemovePrereqFromSelected(code)}
                            aria-label={`Lepas syarat ${code}`}
                            className="shrink-0 rounded-full border border-[var(--danger-border)] bg-[var(--danger-bg)] px-2.5 py-1 text-[10px] font-semibold text-[var(--danger-ink)] backdrop-blur-md"
                          >
                            Lepas
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Kontrol Tambah Syarat */}
                  <div className="mt-3 flex min-w-0 flex-col gap-2 sm:flex-row">
                    <select
                      aria-label="Pilih mata kuliah syarat baru"
                      value={inspectorPrereqCode}
                      onChange={(e) => setInspectorPrereqCode(e.target.value)}
                      className="min-h-[42px] w-full max-w-full min-w-0 flex-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3 text-xs"
                    >
                      <option value="">+ Tambah syarat sebelumnya...</option>
                      {courses
                        .filter((c) => c.course_code !== selectedNode.course.course_code)
                        .map((c) => (
                          <option key={c.course_code} value={c.course_code}>
                            {c.course_code} · {c.course_name}
                          </option>
                        ))}
                    </select>
                    <div className="flex shrink-0 gap-1.5">
                      <select
                        aria-label="Sifat syarat"
                        value={inspectorPrereqRule}
                        onChange={(e) => setInspectorPrereqRule(e.target.value as 'HARD' | 'SOFT')}
                        className="min-h-[42px] rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-2.5 text-xs"
                      >
                        <option value="HARD">Wajib</option>
                        <option value="SOFT">Anjuran</option>
                      </select>
                      <button
                        type="button"
                        data-liquid=""
                        disabled={!inspectorPrereqCode}
                        onClick={handleAddPrereqToSelected}
                        className="liquid-glass-btn-primary min-h-[42px] px-3.5 text-xs font-semibold disabled:opacity-40"
                      >
                        Tambah
                      </button>
                    </div>
                  </div>
                </div>

                <div className="min-w-0">
                  <p className="font-semibold text-[var(--ink-primary)]">
                    Membuka Mata Kuliah Berikutnya (Bingkai Hijau Mint):
                  </p>
                  {selectedNode.unlocksCourses.length === 0 ? (
                    <p className="mt-1 text-[var(--ink-muted)]">
                      Tidak menjadi syarat bagi mata kuliah semester selanjutnya.
                    </p>
                  ) : (
                    <ul className="mt-1.5 space-y-1">
                      {selectedNode.unlocksCourses.map((code) => (
                        <li
                          key={code}
                          className="truncate font-mono-data font-medium text-[var(--prism-mint-ink)]"
                        >
                          {code}: {evaluation.nodeMap[code]?.course.course_name}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {courses.length > 1 && (
                  <div className="border-t border-[var(--border-ledger)] pt-3">
                    <button
                      type="button"
                      onClick={handleDeleteSelectedCourse}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 text-xs font-semibold text-[var(--danger-ink)] backdrop-blur-md transition-transform active:scale-[0.97]"
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Hapus Matkul {selectedNode.course.course_code}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Ringkasan Draf KRS & Perkiraan Skor Akademik */}
          <div className="content-surface min-w-0 overflow-hidden p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Draf Rencana KRS</h2>
              <LiquidNumber size="sm" tone="violet" className="px-2.5 text-[11px]">
                {plannedCodes.length} MK · {evaluation.plannedSks} SKS
              </LiquidNumber>
            </div>

            {plannedCodes.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                Belum ada mata kuliah dipilih. Klik mata kuliah berstatus{' '}
                <strong className="font-semibold text-[var(--ink-primary)]">Bisa Diambil</strong> di
                daftar semester, atau tekan{' '}
                <strong className="font-semibold text-[var(--ink-primary)]">
                  Sarankan Draf KRS Aman
                </strong>
                .
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border-ledger)] text-xs">
                {plannedCodes.map((code) => {
                  const item = evaluation.nodeMap[code]?.course
                  if (!item) return null
                  return (
                    <li
                      key={code}
                      className="flex min-w-0 items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-mono-data font-semibold text-[var(--prism-violet-ink)]">
                          {item.course_code}
                        </span>
                        <p className="truncate text-[var(--ink-primary)]">{item.course_name}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <LiquidNumber size="sm" tone="neutral" className="px-2 text-[10px]">
                          {item.sks} SKS
                        </LiquidNumber>
                        <button
                          type="button"
                          onClick={() => setPlannedCodes((prev) => prev.filter((c) => c !== code))}
                          aria-label={`Hapus ${item.course_name} dari draf KRS`}
                          className="min-h-[36px] rounded-full border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 text-[11px] font-semibold text-[var(--danger-ink)] backdrop-blur-md"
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
              <div className="mt-3 rounded-2xl border border-[var(--prism-blue-border)] bg-[var(--prism-blue-soft)] p-3 text-xs text-[var(--prism-blue-ink)] backdrop-blur-md">
                <p className="font-semibold">Catatan Syarat Anjuran:</p>
                <ul className="mt-1 list-disc pl-4">
                  {evaluation.softWarnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-4 rounded-2xl border border-[var(--border-ledger)] bg-[var(--bg-subtle)] p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[var(--ink-primary)]">
                  Perkiraan Skor Akademik
                </span>
                <LiquidNumber
                  size="sm"
                  tone={acadDelta > 0 ? 'mint' : acadDelta < 0 ? 'blue' : 'neutral'}
                  className="px-2.5 text-[11px]"
                >
                  {currentAcad} {'->'} {predictedAcad}/100 ({acadDelta > 0 ? `+${acadDelta}` : acadDelta})
                </LiquidNumber>
              </div>
              <div className="liquid-progress-track mt-2.5 !h-1.5">
                <div className="liquid-progress-fill" style={{ width: `${predictedAcad}%` }} />
              </div>
              <p className="mt-2 break-words text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                {evaluation.acadScoreBreakdown.explanation}
              </p>
            </div>

            <button
              type="button"
              data-liquid=""
              onClick={() => void handleSaveToProfileAndDb()}
              className="liquid-glass-btn-primary mt-4 min-h-[46px] w-full px-4 text-sm font-semibold"
            >
              Simpan Draf KRS & Perbarui Skor Akademik
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}