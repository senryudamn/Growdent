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

  // Panel BYOC & Inline DAG Editor
  const [activeToolPanel, setActiveToolPanel] = useState<'NONE' | 'BYOC' | 'EDITOR'>('NONE')
  const [byocRawText, setByocRawText] = useState('')
  const [byocProcessing, setByocProcessing] = useState(false)
  const [byocError, setByocError] = useState<string | null>(null)

  // Form tambah mata kuliah manual (Inline DAG Editor)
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

  // Form tambah prasyarat langsung di Inspektor Simpul
  const [inspectorPrereqCode, setInspectorPrereqCode] = useState('')
  const [inspectorPrereqRule, setInspectorPrereqRule] = useState<'HARD' | 'SOFT'>('HARD')

  // Muat kurikulum: Prioritas 1 = BYOC tersimpan untuk prodi ini -> Prioritas 2 = Supabase (Mekatronika) -> Prioritas 3 = Preset Rumpun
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
              ? `Gagal memuat tabel courses Supabase (${err.message}). Menggunakan dataset referensi lokal.`
              : 'Menggunakan dataset referensi lokal.',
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

  // Simpan state KRS per Program Studi + konteks aktif untuk Modul 3 & 4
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

      // Coba AI Structured JSON di Cloudflare Pages Functions dulu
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
        // Fallback otomatis ke parser lokal deterministik
      }

      if (!parsedResult || parsedResult.courses.length === 0) {
        parsedResult = parseCurriculumTextLocally(trimmed)
        usedSource = 'BYOC_LOCAL'
      }

      if (parsedResult.courses.length === 0) {
        setByocError(
          'Tidak ditemukan format mata kuliah yang dapat dibaca. Gunakan format sederhana seperti: KODE | Nama Matkul | 3 SKS | Prasyarat: KODE_LAMA.',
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
        `Kurikulum BYOC untuk ${studyProgram} berhasil dibentuk (${saved.courses.length} mata kuliah, ${saved.prerequisites.length} relasi prasyarat) via ${
          usedSource === 'BYOC_AI' ? 'Gemini Structured JSON' : 'Parser Lokal Deterministik'
        }${saved.removedCycleEdges > 0 ? `. ${saved.removedCycleEdges} relasi siklus dihapus otomatis.` : '.'}`,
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
    setSyncNotice(`Kurikulum kustom dihapus. Kembali ke ${dataset.datasetLabel}.`)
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
      setEditorError(`Kode mata kuliah ${cleanCode} sudah ada pada graf aktif.`)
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
    setSyncNotice(`Mata kuliah ${cleanCode} (${cleanName}) ditambahkan ke graf DAG ${studyProgram}.`)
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
        `Relasi ${inspectorPrereqCode} -> ${targetCode} ditolak otomatis karena membentuk siklus dependensi DAG.`,
      )
    } else {
      setSyncNotice(
        `Prasyarat ${inspectorPrereqRule === 'HARD' ? 'keras' : 'lunak'} ${inspectorPrereqCode} ditambahkan ke ${targetCode}.`,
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
    setSyncNotice(`Prasyarat ${prereqCode} dihapus dari ${targetCode}.`)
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
    setSyncNotice(`Simpul mata kuliah ${code} dihapus dari graf kustom.`)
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
      `Simulasi KRS (${studyProgram}) disimpan. Sumbu C-acad diperbarui ${prevScore} -> ${evaluation.calculatedAcadScore}/100 (${diffLabel}). Rincian: ${evaluation.acadScoreBreakdown.explanation}.`,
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

  const sourceBadgeText =
    dataSource === 'SUPABASE'
      ? 'Terverifikasi Prodi · Supabase Mekatronika UNY'
      : dataSource === 'BYOC_AI'
        ? `Kurikulum BYOC AI · ${studyProgram}`
        : dataSource === 'BYOC_LOCAL'
          ? `Kurikulum BYOC · ${studyProgram}`
          : dataSource === 'BYOC_MANUAL'
            ? `Graf Kustom Diedit · ${studyProgram}`
            : isVerifiedMekatronika
              ? 'Terverifikasi Prodi · Mekatronika UNY'
              : `Template ${clusterMeta.shortLabel} (Dapat Diganti via BYOC)`

  const workloadMessage =
    cluster === 'TEKNIK'
      ? evaluation.labWarningMessage
      : evaluation.labLoadLevel === 'OVERLOAD'
        ? 'Beban proyek atau praktik berat terlalu menumpuk di satu semester. Pertimbangkan menggeser 1 mata kuliah praktik.'
        : evaluation.labLoadLevel === 'WASPADA'
          ? 'Kombinasi tugas proyek cukup padat. Pastikan manajemen waktu riset dan studi kasus seimbang.'
          : 'Komposisi beban teori dan praktik/proyek berada pada rentang aman.'

  const isCustomByoc = dataSource.startsWith('BYOC_')

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Header Modul */}
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
              MODUL 2 · SMART KRS AGNOSTIC (BYOC + DAG O(V+E))
            </span>
            <span
              className={`font-mono-data rounded border px-2 py-0.5 text-xs font-semibold ${
                isCustomByoc || isVerifiedMekatronika
                  ? 'border-[var(--forest-border)] bg-[var(--forest-100)] text-[var(--forest-800)]'
                  : 'border-[var(--ochre-border)] bg-[var(--ochre-100)] text-[var(--ochre-ink)]'
              }`}
            >
              {sourceBadgeText}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[var(--ink-primary)]">
            Smart KRS Advisor & Visualizer Prasyarat
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Kurikulum aktif untuk <strong>{studyProgram}</strong> ({courses.length} mata kuliah).
            Anda bisa memakai preset, mengimpor teks kurikulum prodi sendiri (BYOC), atau mengedit
            simpul graf secara langsung.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={handleAutoRecommend}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--forest-700)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--forest-800)]"
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
            Susun Rekomendasi Aman
          </button>
          <a
            href={dpaCalendarUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-white px-4 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <Calendar className="h-4 w-4 shrink-0 text-[var(--forest-700)]" aria-hidden="true" />
            Ekspor Jadwal DPA
          </a>
        </div>
      </div>

      {/* Bar 3 Jalur Kurikulum BYOC & Inline Editor */}
      <section className="ledger-panel min-w-0 overflow-hidden p-4">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono-data text-[11px] font-semibold text-[var(--forest-700)]">
              BRING YOUR OWN CURRICULUM (BYOC) · SEMUA JURUSAN
            </p>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              {isCustomByoc
                ? `Graf kurikulum kustom untuk ${studyProgram} aktif dan tersimpan di browser Anda.`
                : isVerifiedMekatronika
                  ? 'Menggunakan kurikulum terverifikasi Mekatronika UNY. Anda tetap dapat mengimpor atau menyunting mata kuliah pilihan.'
                  : `Sedang memakai template umum ${clusterMeta.shortLabel}. Tempel daftar matkul prodi ${studyProgram} agar prasyarat 100% sesuai SIAKAD Anda.`}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveToolPanel((p) => (p === 'BYOC' ? 'NONE' : 'BYOC'))}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                activeToolPanel === 'BYOC'
                  ? 'border-[var(--forest-700)] bg-[var(--forest-700)] text-white'
                  : 'border-[var(--forest-border)] bg-[var(--forest-100)] text-[var(--forest-800)] hover:bg-[var(--forest-700)] hover:text-white'
              }`}
            >
              <FileUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              Impor Kurikulum Prodi (BYOC)
            </button>
            <button
              type="button"
              onClick={() => setActiveToolPanel((p) => (p === 'EDITOR' ? 'NONE' : 'EDITOR'))}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                activeToolPanel === 'EDITOR'
                  ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-white'
                  : 'border-[var(--border-strong)] bg-white text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Wrench className="h-4 w-4 shrink-0" aria-hidden="true" />
              Edit Graf Manual
            </button>
            {isCustomByoc && (
              <button
                type="button"
                onClick={handleResetToPreset}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-ledger)] bg-white px-3 text-xs font-medium text-[var(--danger-ink)] hover:bg-[var(--danger-bg)]"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Kembali ke Preset
              </button>
            )}
          </div>
        </div>

        {/* Panel Ekspansi 1: BYOC Instant Paste / File Upload */}
        {activeToolPanel === 'BYOC' && (
          <form
            onSubmit={handleByocImport}
            className="mt-4 min-w-0 space-y-3 border-t border-[var(--border-ledger)] pt-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="byocTextarea" className="text-xs font-bold text-[var(--ink-primary)]">
                Tempel Daftar Mata Kuliah dari SIAKAD / Buku Pedoman Prodi (atau unggah .txt / .csv)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setByocRawText(SAMPLE_BYOC_TEXT)
                    setByocError(null)
                  }}
                  className="inline-flex min-h-[36px] items-center rounded border border-[var(--ochre-border)] bg-[var(--ochre-100)] px-2.5 text-xs font-semibold text-[var(--ochre-ink)] hover:opacity-90"
                >
                  Muat Contoh Teknik Sipil
                </button>
                <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded border border-[var(--border-strong)] bg-white px-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]">
                  <FileUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
              className="w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white p-3 font-mono-data text-xs text-[var(--ink-primary)]"
            />

            {byocError && (
              <p role="alert" className="text-xs font-medium text-[var(--danger-ink)]">
                {byocError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--ink-muted)]">
                Diekstrak otomatis menjadi simpul DAG bebas siklus (Gemini Structured JSON + fallback
                parser lokal).
              </p>
              <button
                type="submit"
                disabled={byocProcessing}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--forest-700)] px-5 text-xs font-semibold text-white hover:bg-[var(--forest-800)] disabled:opacity-60"
              >
                {byocProcessing ? 'Membangun Graf DAG...' : 'Bangun Graf DAG Kurikulum Saya'}
              </button>
            </div>
          </form>
        )}

        {/* Panel Ekspansi 2: Inline DAG Editor (Tambah Mata Kuliah) */}
        {activeToolPanel === 'EDITOR' && (
          <form
            onSubmit={handleAddCourseManual}
            className="mt-4 min-w-0 space-y-3 border-t border-[var(--border-ledger)] pt-4"
          >
            <p className="text-xs font-bold text-[var(--ink-primary)]">
              Tambah Mata Kuliah Baru ke Graf DAG (Untuk ubah prasyarat/hapus simpul, klik mata
              kuliah di graf lalu gunakan panel Inspektor Simpul di bawah/kanan)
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
                  className="mt-1 min-h-[44px] w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 font-mono-data text-xs"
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
                  className="mt-1 min-h-[44px] w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-xs"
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
                  className="mt-1 min-h-[44px] w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 text-xs"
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
                  className="mt-1 min-h-[44px] w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 text-xs"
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
                  className="mt-1 min-h-[44px] w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 text-xs"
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
                  Prasyarat Awal (Opsional)
                </label>
                <select
                  id="newPrereq"
                  value={newCoursePrereq}
                  onChange={(e) => setNewCoursePrereq(e.target.value)}
                  className="mt-1 min-h-[44px] w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 text-xs"
                >
                  <option value="">Tanpa prasyarat</option>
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
                  Jenis Prasyarat
                </label>
                <select
                  id="newRule"
                  value={newCourseRule}
                  onChange={(e) => setNewCourseRule(e.target.value as 'HARD' | 'SOFT')}
                  className="mt-1 min-h-[44px] w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 text-xs"
                >
                  <option value="HARD">Prasyarat Keras (Wajib Lulus)</option>
                  <option value="SOFT">Prasyarat Lunak (Disarankan)</option>
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--forest-700)] px-4 text-xs font-semibold text-white hover:bg-[var(--forest-800)]"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                Tambah Simpul ke Graf
              </button>
            </div>

            {editorError && (
              <p role="alert" className="text-xs font-medium text-[var(--danger-ink)]">
                {editorError}
              </p>
            )}
          </form>
        )}
      </section>

      {/* Guardrail Tata Kelola */}
      <div className="rounded-lg border border-[var(--ochre-border)] bg-[var(--ochre-100)] px-4 py-3 text-sm text-[var(--ink-primary)]">
        <strong className="text-[var(--ochre-ink)]">Rekomendasi Perencanaan Awal:</strong> Wajib
        dikonsultasikan dan disetujui oleh Dosen Pembimbing Akademik (DPA).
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
      <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="ledger-panel min-w-0 p-4">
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

        <div className="ledger-panel min-w-0 p-4">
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
          className={`ledger-panel min-w-0 p-4 ${
            evaluation.labLoadLevel === 'OVERLOAD'
              ? 'border-[var(--danger-border)] bg-[var(--danger-bg)]'
              : evaluation.labLoadLevel === 'WASPADA'
                ? 'border-[var(--ochre-border)] bg-[var(--ochre-100)]'
                : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="truncate font-mono-data text-xs text-[var(--ink-muted)]">
              {localDataset.workloadLabel}
            </p>
            <span
              className={`shrink-0 font-mono-data rounded px-2 py-0.5 text-xs font-semibold ${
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

        <div className="ledger-panel min-w-0 p-4">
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
      <div className="ledger-panel flex min-w-0 flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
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
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Reset Status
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

      {/* Area Utama: Visualizer Graf Semester (Scroll Internal di Desktop, Stack Vertikal di HP) + Inspektor Simpul */}
      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-8">
          {loadingData ? (
            <div className="ledger-panel p-8 text-center text-sm text-[var(--ink-secondary)]">
              Memuat struktur graf mata kuliah...
            </div>
          ) : (
            <div className="min-w-0 space-y-2">
              <p className="hidden font-mono-data text-[11px] text-[var(--ink-muted)] md:block 2xl:hidden">
                Geser horizontal di dalam area graf bila kolom semester tidak seluruhnya terlihat.
              </p>
              <div className="w-full max-w-full overflow-x-auto pb-2">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:min-w-[740px] md:grid-cols-4">
                  {semesters.map(([semNum, semNodes]) => (
                    <section
                      key={semNum}
                      aria-label={`Semester ${semNum}`}
                      className="min-w-0 rounded-lg border border-[var(--border-ledger)] bg-white p-3"
                    >
                      <header className="mb-2.5 flex items-center justify-between gap-2 border-b border-[var(--border-ledger)] pb-2">
                        <h2 className="font-mono-data text-xs font-bold text-[var(--ink-primary)]">
                          SEMESTER {semNum}
                        </h2>
                        <span className="shrink-0 font-mono-data text-[11px] text-[var(--ink-muted)]">
                          {semNodes.reduce((acc, n) => acc + n.course.sks, 0)} SKS
                        </span>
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
                            const isUpstream = upstreamSet.has(code)
                            const isDownstream = downstreamSet.has(code)

                            let cardTone =
                              'border-[var(--border-strong)] bg-white text-[var(--ink-primary)] hover:border-[var(--forest-700)]'
                            if (node.status === 'PASSED') {
                              cardTone =
                                'border-[var(--forest-border)] bg-[var(--forest-100)] text-[var(--forest-800)]'
                            } else if (node.status === 'PLANNED') {
                              cardTone =
                                'border-[var(--forest-800)] bg-[var(--forest-700)] text-white'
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
                                  <span className="truncate font-semibold">{code}</span>
                                  <span className="shrink-0">{node.course.sks} SKS</span>
                                </div>
                                <p className="mt-1 break-words text-xs font-semibold leading-snug">
                                  {node.course.course_name}
                                </p>
                                <div className="mt-2 flex flex-wrap items-center gap-1">
                                  {node.status === 'PASSED' && (
                                    <span className="inline-flex items-center gap-0.5 font-mono-data text-[10px]">
                                      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                      Lulus
                                    </span>
                                  )}
                                  {node.status === 'PLANNED' && (
                                    <span className="inline-flex items-center gap-0.5 font-mono-data text-[10px] text-white">
                                      <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
                                      Dipilih
                                    </span>
                                  )}
                                  {node.status === 'AVAILABLE' && (
                                    <span className="inline-flex items-center gap-0.5 font-mono-data text-[10px] text-[var(--forest-700)]">
                                      <Unlock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                      Tersedia
                                    </span>
                                  )}
                                  {node.status === 'LOCKED' && (
                                    <span className="inline-flex items-center gap-0.5 font-mono-data text-[10px]">
                                      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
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

        {/* Panel Kanan (Stack di Bawah Graf pada < 1280px): Inspektor Simpul & Ringkasan Draf KRS */}
        <aside className="min-w-0 space-y-4 xl:col-span-4">
          {selectedNode && (
            <div className="ledger-panel min-w-0 overflow-hidden p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                  INSPEKTOR SIMPUL · {selectedNode.course.course_code}
                </span>
                <GitBranch className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]" aria-hidden="true" />
              </div>
              <h2 className="mt-1.5 break-words text-base font-bold text-[var(--ink-primary)]">
                {selectedNode.course.course_name}
              </h2>
              <p className="mt-1 font-mono-data text-xs text-[var(--ink-secondary)]">
                Semester Ideal {selectedNode.course.ideal_semester} · {selectedNode.course.sks} SKS
                (Teori {selectedNode.course.theory_sks} / Praktik {selectedNode.course.practicum_sks})
                · Intensitas {cluster === 'TEKNIK' ? 'Lab' : 'Praktik'}{' '}
                {selectedNode.course.lab_intensity}/3
              </p>

              {selectedNode.blockReason && (
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-[var(--ochre-border)] bg-[var(--ochre-100)] p-3 text-xs text-[var(--ochre-ink)]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 break-words">{selectedNode.blockReason}</span>
                </div>
              )}

              <div className="mt-4 space-y-3 border-t border-[var(--border-ledger)] pt-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--ink-primary)]">
                    Prasyarat Hulu (Ring Oranye di Graf):
                  </p>
                  {selectedNode.hardPrereqs.length === 0 && selectedNode.softPrereqs.length === 0 ? (
                    <p className="mt-1 text-[var(--ink-muted)]">
                      Tidak ada prasyarat (mata kuliah dasar).
                    </p>
                  ) : (
                    <ul className="mt-1 space-y-1.5">
                      {selectedNode.hardPrereqs.map((code) => (
                        <li
                          key={code}
                          className="flex min-w-0 items-center justify-between gap-2 font-mono-data text-[var(--ink-secondary)]"
                        >
                          <span className="min-w-0 flex-1 truncate">
                            [KERAS] {code}: {evaluation.nodeMap[code]?.course.course_name}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemovePrereqFromSelected(code)}
                            aria-label={`Hapus prasyarat ${code}`}
                            className="shrink-0 rounded border border-[var(--border-ledger)] px-2 py-1 text-[10px] text-[var(--danger-ink)] hover:bg-[var(--danger-bg)]"
                          >
                            Lepas
                          </button>
                        </li>
                      ))}
                      {selectedNode.softPrereqs.map((code) => (
                        <li
                          key={code}
                          className="flex min-w-0 items-center justify-between gap-2 font-mono-data text-[var(--ink-muted)]"
                        >
                          <span className="min-w-0 flex-1 truncate">
                            [LUNAK] {code}: {evaluation.nodeMap[code]?.course.course_name}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemovePrereqFromSelected(code)}
                            aria-label={`Hapus prasyarat ${code}`}
                            className="shrink-0 rounded border border-[var(--border-ledger)] px-2 py-1 text-[10px] text-[var(--danger-ink)] hover:bg-[var(--danger-bg)]"
                          >
                            Lepas
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Kontrol Inline Tambah Prasyarat */}
                  <div className="mt-2.5 flex min-w-0 flex-col gap-2 sm:flex-row">
                    <select
                      aria-label="Pilih mata kuliah prasyarat baru"
                      value={inspectorPrereqCode}
                      onChange={(e) => setInspectorPrereqCode(e.target.value)}
                      className="min-h-[40px] w-full max-w-full min-w-0 flex-1 rounded border border-[var(--border-strong)] bg-white px-2 text-xs"
                    >
                      <option value="">+ Hubungkan prasyarat...</option>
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
                        aria-label="Tipe prasyarat"
                        value={inspectorPrereqRule}
                        onChange={(e) => setInspectorPrereqRule(e.target.value as 'HARD' | 'SOFT')}
                        className="min-h-[40px] rounded border border-[var(--border-strong)] bg-white px-2 text-xs"
                      >
                        <option value="HARD">Keras</option>
                        <option value="SOFT">Lunak</option>
                      </select>
                      <button
                        type="button"
                        disabled={!inspectorPrereqCode}
                        onClick={handleAddPrereqToSelected}
                        className="min-h-[40px] rounded bg-[var(--forest-700)] px-3 text-xs font-semibold text-white hover:bg-[var(--forest-800)] disabled:opacity-40"
                      >
                        Tambah
                      </button>
                    </div>
                  </div>
                </div>

                <div className="min-w-0">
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
                        <li
                          key={code}
                          className="truncate font-mono-data text-[var(--forest-700)]"
                        >
                          {code}: {evaluation.nodeMap[code]?.course.course_name}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {courses.length > 1 && (
                  <div className="border-t border-[var(--border-ledger)] pt-2.5">
                    <button
                      type="button"
                      onClick={handleDeleteSelectedCourse}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded border border-[var(--danger-border)] bg-[var(--danger-bg)]/60 px-3 text-xs font-semibold text-[var(--danger-ink)] hover:bg-[var(--danger-bg)]"
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Hapus Simpul {selectedNode.course.course_code}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Ringkasan Draf KRS & Transparansi Skor C-acad */}
          <div className="ledger-panel min-w-0 overflow-hidden p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Draf Rencana KRS</h2>
              <span className="shrink-0 font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                {plannedCodes.length} Matkul · {evaluation.plannedSks} SKS
              </span>
            </div>

            {plannedCodes.length === 0 ? (
              <p className="mt-3 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 text-xs text-[var(--ink-secondary)]">
                Belum ada mata kuliah dipilih. Klik mata kuliah berstatus <strong>Tersedia</strong>{' '}
                pada graf, atau tekan tombol <strong>Susun Rekomendasi Aman</strong>.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border-ledger)] text-xs">
                {plannedCodes.map((code) => {
                  const item = evaluation.nodeMap[code]?.course
                  if (!item) return null
                  return (
                    <li key={code} className="flex min-w-0 items-center justify-between gap-2 py-2">
                      <div className="min-w-0 flex-1">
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

            {/* Kotak Transparansi Perubahan Skor C-acad */}
            <div className="mt-4 rounded-lg border border-[var(--border-ledger)] bg-[var(--bg-canvas)] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono-data">
                <span className="font-semibold text-[var(--ink-primary)]">
                  PREDIKSI VEKTOR C-acad
                </span>
                <span
                  className={`font-bold ${
                    acadDelta > 0
                      ? 'text-[var(--forest-700)]'
                      : acadDelta < 0
                        ? 'text-[var(--ochre-ink)]'
                        : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {currentAcad} {'->'} {predictedAcad}/100 ({acadDelta > 0 ? `+${acadDelta}` : acadDelta})
                </span>
              </div>
              <p className="mt-1.5 break-words text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                {evaluation.acadScoreBreakdown.explanation}
              </p>
            </div>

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