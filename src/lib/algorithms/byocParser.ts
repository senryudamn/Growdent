import type { CourseItem, CoursePrerequisite } from '../../types/growdent'

export interface CustomCurriculumRecord {
  programName: string
  sourceType: 'BYOC_AI' | 'BYOC_LOCAL' | 'BYOC_MANUAL'
  updatedAt: string
  courses: CourseItem[]
  prerequisites: CoursePrerequisite[]
}

export interface ByocSanitizeResult {
  courses: CourseItem[]
  prerequisites: CoursePrerequisite[]
  removedCycleEdges: number
}

export const SAMPLE_BYOC_TEXT = `Semester 1
SIP1101 | Matematika Rekayasa I | 3 SKS
SIP1102 | Statika & Mekanika Teknik I | 3 SKS
SIP1103 | Gambar Teknik & CAD Sipil | 2 SKS | Praktikum

Semester 2
SIP1201 | Mekanika Bahan | 3 SKS | Prasyarat: SIP1102
SIP1202 | Ilmu Ukur Tanah & Pemetaan | 3 SKS | Praktikum | Prasyarat: SIP1103
SIP1203 | Teknologi Bahan Konstruksi | 3 SKS | Praktikum

Semester 3
SIP1301 | Analisis Struktur Statis Tak Tentu | 3 SKS | Prasyarat: SIP1201
SIP1302 | Mekanika Tanah I | 3 SKS | Praktikum | Prasyarat: SIP1201
SIP1303 | Hidrolika Dasar | 3 SKS | Prasyarat: SIP1101

Semester 4
SIP1401 | Perancangan Struktur Beton Bertulang | 3 SKS | Proyek | Prasyarat: SIP1301, SIP1203
SIP1402 | Rekayasa Pondasi | 3 SKS | Prasyarat: SIP1302
SIP1403 | Manajemen Proyek Konstruksi | 3 SKS | Prasyarat: SIP1202 (lunak)`

const PRACTICUM_HINTS = [
  'praktikum',
  'praktik',
  'lab',
  'bengkel',
  'studio',
  'proyek',
  'capstone',
  'simulasi',
  'pemrograman',
  'cad',
  'pemetaan',
  'produksi',
]

function slugifyProgram(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'prodi-kustom'
  )
}

export function getByocStorageKey(programName: string): string {
  return `growdent_byoc_v1_${slugifyProgram(programName)}`
}

export function loadCustomCurriculum(programName: string): CustomCurriculumRecord | null {
  try {
    const raw = localStorage.getItem(getByocStorageKey(programName))
    if (!raw) return null
    const parsed = JSON.parse(raw) as CustomCurriculumRecord
    if (!Array.isArray(parsed.courses) || parsed.courses.length === 0) return null
    return parsed
  } catch {
    return null
  }
}

export function saveCustomCurriculum(record: CustomCurriculumRecord): void {
  localStorage.setItem(getByocStorageKey(record.programName), JSON.stringify(record))
}

export function deleteCustomCurriculum(programName: string): void {
  localStorage.removeItem(getByocStorageKey(programName))
}

function deriveTagsFromName(courseName: string): string[] {
  const stop = new Set([
    'dan',
    'untuk',
    'dasar',
    'pengantar',
    'ilmu',
    'teknik',
    'sistem',
    'praktikum',
    'lanjut',
    'lanjutan',
    'terapan',
    'mata',
    'kuliah',
  ])
  const tokens = courseName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stop.has(w))
  return [...new Set(tokens)].slice(0, 5)
}

function reachesTarget(
  adj: Map<string, string[]>,
  start: string,
  target: string,
): boolean {
  const visited = new Set<string>()
  const stack = [start]
  while (stack.length > 0) {
    const curr = stack.pop()!
    if (curr === target) return true
    if (visited.has(curr)) continue
    visited.add(curr)
    for (const next of adj.get(curr) ?? []) {
      stack.push(next)
    }
  }
  return false
}

export function sanitizeByocCurriculum(
  rawCourses: Array<Partial<CourseItem>>,
  rawPrerequisites: Array<Partial<CoursePrerequisite>>,
): ByocSanitizeResult {
  const courseMap = new Map<string, CourseItem>()

  rawCourses.forEach((item, idx) => {
    const name = String(item.course_name ?? '').trim()
    if (!name) return

    const semester = Math.max(1, Math.min(8, Math.round(Number(item.ideal_semester) || 1)))
    const fallbackCode = `MK${semester}${String(idx + 1).padStart(2, '0')}`
    const cleanCode =
      String(item.course_code ?? '')
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '')
        .slice(0, 14) || fallbackCode

    if (courseMap.has(cleanCode)) return

    const sks = Math.max(1, Math.min(6, Math.round(Number(item.sks) || 3)))
    const hasPracticeHint = PRACTICUM_HINTS.some((kw) => name.toLowerCase().includes(kw))

    let practicumSks =
      typeof item.practicum_sks === 'number'
        ? Math.max(0, Math.min(sks, Math.round(item.practicum_sks)))
        : hasPracticeHint
          ? Math.min(sks, sks >= 3 ? 2 : 1)
          : 0
    const theorySks = Math.max(0, sks - practicumSks)
    practicumSks = sks - theorySks

    const rawLab = Number(item.lab_intensity)
    const labIntensity: 0 | 1 | 2 | 3 =
      rawLab === 0 || rawLab === 1 || rawLab === 2 || rawLab === 3
        ? rawLab
        : practicumSks >= 2
          ? 2
          : practicumSks === 1
            ? 1
            : 0

    const tags =
      Array.isArray(item.competency_tags) && item.competency_tags.length > 0
        ? item.competency_tags
            .map((t) => String(t).toLowerCase().trim())
            .filter(Boolean)
            .slice(0, 6)
        : deriveTagsFromName(name)

    courseMap.set(cleanCode, {
      course_code: cleanCode,
      course_name: name.slice(0, 110),
      sks,
      ideal_semester: semester,
      theory_sks: theorySks,
      practicum_sks: practicumSks,
      lab_intensity: labIntensity,
      is_mandatory: item.is_mandatory !== false,
      is_critical_path: Boolean(item.is_critical_path),
      competency_tags: tags.length > 0 ? tags : ['inti-prodi'],
    })
  })

  const courses = [...courseMap.values()].sort(
    (a, b) => a.ideal_semester - b.ideal_semester || a.course_code.localeCompare(b.course_code),
  )

  // Bangun edge prasyarat sambil mencegah duplikat dan siklus (DAG murni)
  const adj = new Map<string, string[]>() // prereq -> [courses]
  const seenEdge = new Set<string>()
  const prerequisites: CoursePrerequisite[] = []
  let removedCycleEdges = 0

  for (const edge of rawPrerequisites) {
    const courseCode = String(edge.course_code ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
    const prereqCode = String(edge.prereq_code ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')

    if (!courseCode || !prereqCode || courseCode === prereqCode) continue
    if (!courseMap.has(courseCode) || !courseMap.has(prereqCode)) continue

    const edgeKey = `${courseCode}<-${prereqCode}`
    if (seenEdge.has(edgeKey)) continue

    // Cek apakah menambah prereqCode -> courseCode membentuk siklus (courseCode sudah menjangkau prereqCode)
    if (reachesTarget(adj, courseCode, prereqCode)) {
      removedCycleEdges += 1
      continue
    }

    seenEdge.add(edgeKey)
    const list = adj.get(prereqCode) ?? []
    list.push(courseCode)
    adj.set(prereqCode, list)

    prerequisites.push({
      course_code: courseCode,
      prereq_code: prereqCode,
      rule_type: edge.rule_type === 'SOFT' ? 'SOFT' : 'HARD',
      min_grade: String(edge.min_grade || 'C').slice(0, 4),
    })
  }

  // Tandai critical path otomatis bagi mata kuliah yang membuka >= 1 matkul lain atau punya >= 1 prasyarat keras
  const unlocksCount = new Map<string, number>()
  for (const p of prerequisites) {
    unlocksCount.set(p.prereq_code, (unlocksCount.get(p.prereq_code) ?? 0) + 1)
  }
  for (const c of courses) {
    if (!c.is_critical_path && (unlocksCount.get(c.course_code) ?? 0) >= 1) {
      c.is_critical_path = true
    }
  }

  return { courses, prerequisites, removedCycleEdges }
}

const ROMAN_MAP: Record<string, number> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
}

export function parseCurriculumTextLocally(rawText: string): ByocSanitizeResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  let currentSemester = 1
  const draftCourses: Array<Partial<CourseItem>> = []
  const pendingPrereqs: Array<{ courseCode: string; rawPrereqText: string }> = []

  for (const line of lines) {
    // Deteksi header semester: "Semester 3", "SEMESTER IV", "Smt 2"
    const semHeader = line.match(/^(?:semester|smt|sem)\s*([1-8]|viii|vii|vi|iv|v|iii|ii|i)\b/i)
    if (semHeader && line.length <= 28) {
      const token = semHeader[1].toUpperCase()
      currentSemester = ROMAN_MAP[token] ?? Number(token)
      continue
    }

    // Lewati baris header tabel CSV/TSV
    if (/^(kode|no|code)[,;\t|]/i.test(line)) continue

    let working = line.replace(/^\d+[.)]\s*/, '').trim()
    let prereqSegment = ''

    const prereqMatch = working.match(/(?:prasyarat|prereq(?:uisite)?)\s*[:=-]\s*(.+)$/i)
    if (prereqMatch) {
      prereqSegment = prereqMatch[1].trim()
      working = working.slice(0, prereqMatch.index).replace(/[|;,-]\s*$/, '').trim()
    }

    // Cek angka semester inline: "Sem 4" atau "Smt 4"
    let inlineSemester = currentSemester
    const inlineSemMatch = working.match(/\b(?:semester|smt|sem)\s*([1-8])\b/i)
    if (inlineSemMatch) {
      inlineSemester = Number(inlineSemMatch[1])
      working = working.replace(inlineSemMatch[0], '').trim()
    }

    // Ekstrak SKS: "3 SKS" atau "(3)"
    let sks = 3
    const sksMatch = working.match(/\(?\b([1-6])\s*sks\b\)?/i)
    if (sksMatch) {
      sks = Number(sksMatch[1])
      working = working.replace(sksMatch[0], '').trim()
    }

    // Pisahkan berdasarkan delimiter umum (pipe, tab, titik koma, atau koma)
    const cols = working
      .split(/[|\t;]+/)
      .map((s) => s.trim())
      .filter(Boolean)

    let code = ''
    let name = ''
    let hasPracticumFlag = PRACTICUM_HINTS.some((kw) => line.toLowerCase().includes(kw))

    if (cols.length >= 2) {
      if (/^[A-Z]{2,5}[- ]?\d{2,5}[A-Z]?$/i.test(cols[0])) {
        code = cols[0].replace(/\s+/g, '').toUpperCase()
        name = cols[1]
      } else {
        name = cols[0]
      }
      for (const extra of cols.slice(2)) {
        if (/^[1-6]$/.test(extra)) sks = Number(extra)
        if (/praktik|lab|proyek|studio/i.test(extra)) hasPracticumFlag = true
      }
    } else {
      const codePrefix = working.match(/^([A-Z]{2,5}[- ]?\d{2,5}[A-Z]?)\s*[-:]?\s+(.+)$/i)
      if (codePrefix) {
        code = codePrefix[1].replace(/\s+/g, '').toUpperCase()
        name = codePrefix[2].trim()
      } else {
        name = working
      }
    }

    name = name.replace(/^[|\-,:\s]+|[|\-,:\s]+$/g, '').trim()
    if (name.length < 3) continue

    const assignedCode =
      code || `MK${inlineSemester}${String(draftCourses.length + 1).padStart(2, '0')}`

    draftCourses.push({
      course_code: assignedCode,
      course_name: name,
      sks,
      ideal_semester: inlineSemester,
      practicum_sks: hasPracticumFlag ? Math.min(sks, sks >= 3 ? 2 : 1) : 0,
      lab_intensity: hasPracticumFlag ? (line.toLowerCase().includes('proyek') ? 3 : 2) : 0,
      is_mandatory: !/pilihan|elektif/i.test(line),
    })

    if (prereqSegment && !/^(-|tidak ada|none|null)$/i.test(prereqSegment)) {
      pendingPrereqs.push({ courseCode: assignedCode, rawPrereqText: prereqSegment })
    }
  }

  const draftEdges: Array<Partial<CoursePrerequisite>> = []
  for (const item of pendingPrereqs) {
    const parts = item.rawPrereqText
      .split(/[,;&/]+/)
      .map((p) => p.trim())
      .filter(Boolean)

    for (const part of parts) {
      const isSoft = /lunak|soft|opsional|anjuran/i.test(part)
      const codeHit = part.match(/\b([A-Z]{2,5}-?\d{2,5}[A-Z]?)\b/i)
      if (codeHit) {
        draftEdges.push({
          course_code: item.courseCode,
          prereq_code: codeHit[1].toUpperCase(),
          rule_type: isSoft ? 'SOFT' : 'HARD',
          min_grade: 'C',
        })
        continue
      }

      // Cocokkan berdasarkan nama mata kuliah jika prasyarat ditulis tanpa kode
      const cleanRef = part.replace(/\(.*?\)/g, '').trim().toLowerCase()
      if (cleanRef.length >= 4) {
        const matched = draftCourses.find((c) =>
          String(c.course_name ?? '').toLowerCase().includes(cleanRef),
        )
        if (matched?.course_code) {
          draftEdges.push({
            course_code: item.courseCode,
            prereq_code: matched.course_code,
            rule_type: isSoft ? 'SOFT' : 'HARD',
            min_grade: 'C',
          })
        }
      }
    }
  }

  return sanitizeByocCurriculum(draftCourses, draftEdges)
}