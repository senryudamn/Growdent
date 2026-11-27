import type { CourseItem, CoursePrerequisite, KrsPriority } from '../../types/growdent'

export type CourseNodeStatus = 'PASSED' | 'PLANNED' | 'AVAILABLE' | 'LOCKED'
export type LabLoadLevel = 'AMAN' | 'WASPADA' | 'OVERLOAD'

export interface CycleCheckResult {
  hasCycle: boolean
  cycleNodes: string[]
  topologicalOrder: string[]
}

export interface EvaluatedCourseNode {
  course: CourseItem
  status: CourseNodeStatus
  hardPrereqs: string[]
  softPrereqs: string[]
  missingHardPrereqs: string[]
  missingSoftPrereqs: string[]
  unlocksCourses: string[]
  canPlan: boolean
  blockReason: string | null
}

export interface AcadScoreBreakdown {
  baseFloor: number
  passedSksPoints: number
  ipsPoints: number
  validPlanBonus: number
  penaltyPoints: number
  totalScore: number
  explanation: string
}

export interface KrsEvaluationSummary {
  cycleCheck: CycleCheckResult
  nodes: EvaluatedCourseNode[]
  nodeMap: Record<string, EvaluatedCourseNode>
  maxSks: number
  passedSks: number
  plannedSks: number
  remainingSks: number
  hardViolations: string[]
  softWarnings: string[]
  labIntensityTotal: number
  intensiveLabCount: number
  labLoadLevel: LabLoadLevel
  labWarningMessage: string
  calculatedAcadScore: number
  acadScoreBreakdown: AcadScoreBreakdown
}

const COMPETITION_PRIORITY_TAGS = new Set([
  'iot',
  'robotika',
  'ai-ml',
  'mikrokontroler',
  'plc',
  'pcb',
  'riset',
  'pkm',
  'software',
  'web',
  'cloud',
  'data',
  'algoritma',
  'business-case',
  'businessplan',
  'p2mw',
  'wirausaha',
  'keuangan',
  'lkti',
  'essay',
  'lidm',
  'kreatif',
  'publikasi',
  'kolaborasi',
])

/**
 * Menentukan batas SKS maksimal berdasarkan IPS semester sebelumnya (aturan umum S1).
 */
export function getMaxSksFromIps(ips: number, activeSemester = 3): number {
  if (activeSemester <= 2) return 20
  if (ips >= 3.0) return 24
  if (ips >= 2.5) return 21
  if (ips >= 2.0) return 18
  return 15
}

/**
 * Algoritma Kahn kompleksitas O(V + E) untuk validasi integritas DAG kurikulum
 * dan deteksi otomatis siklus dependensi yang tidak valid.
 */
export function detectCurriculumCycles(
  courses: CourseItem[],
  prerequisites: CoursePrerequisite[],
): CycleCheckResult {
  const validCodes = new Set(courses.map((c) => c.course_code))
  const inDegree = new Map<string, number>()
  const adj = new Map<string, string[]>()

  for (const code of validCodes) {
    inDegree.set(code, 0)
    adj.set(code, [])
  }

  for (const edge of prerequisites) {
    if (!validCodes.has(edge.course_code) || !validCodes.has(edge.prereq_code)) {
      continue
    }
    adj.get(edge.prereq_code)!.push(edge.course_code)
    inDegree.set(edge.course_code, (inDegree.get(edge.course_code) ?? 0) + 1)
  }

  const queue: string[] = []
  for (const [code, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(code)
  }

  const topologicalOrder: string[] = []
  let head = 0
  while (head < queue.length) {
    const current = queue[head++]
    topologicalOrder.push(current)

    for (const next of adj.get(current) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 0) - 1
      inDegree.set(next, nextDeg)
      if (nextDeg === 0) queue.push(next)
    }
  }

  const hasCycle = topologicalOrder.length !== validCodes.size
  const visitedSet = new Set(topologicalOrder)
  const cycleNodes = hasCycle ? [...validCodes].filter((code) => !visitedSet.has(code)) : []

  return { hasCycle, cycleNodes, topologicalOrder }
}

/**
 * Evaluasi seluruh simpul graf kurikulum dan draf KRS dalam kompleksitas O(V + E).
 */
export function evaluateCurriculumDag(params: {
  courses: CourseItem[]
  prerequisites: CoursePrerequisite[]
  passedCodes: string[]
  plannedCodes: string[]
  lastIps: number
  activeSemester: number
}): KrsEvaluationSummary {
  const { courses, prerequisites, passedCodes, plannedCodes, lastIps, activeSemester } = params
  const cycleCheck = detectCurriculumCycles(courses, prerequisites)
  const maxSks = getMaxSksFromIps(lastIps, activeSemester)

  const passedSet = new Set(passedCodes)
  const plannedSet = new Set(plannedCodes.filter((code) => !passedSet.has(code)))

  // Bangun adjacency lists sekali jalan: O(V + E)
  const hardMap = new Map<string, string[]>()
  const softMap = new Map<string, string[]>()
  const unlocksMap = new Map<string, string[]>()

  for (const c of courses) {
    hardMap.set(c.course_code, [])
    softMap.set(c.course_code, [])
    unlocksMap.set(c.course_code, [])
  }

  for (const edge of prerequisites) {
    if (!hardMap.has(edge.course_code) || !hardMap.has(edge.prereq_code)) continue
    if (edge.rule_type === 'HARD') {
      hardMap.get(edge.course_code)!.push(edge.prereq_code)
    } else {
      softMap.get(edge.course_code)!.push(edge.prereq_code)
    }
    unlocksMap.get(edge.prereq_code)!.push(edge.course_code)
  }

  let passedSks = 0
  let plannedSks = 0
  let labIntensityTotal = 0
  let intensiveLabCount = 0
  const hardViolations: string[] = []
  const softWarnings: string[] = []

  for (const c of courses) {
    if (passedSet.has(c.course_code)) passedSks += c.sks
    if (plannedSet.has(c.course_code)) {
      plannedSks += c.sks
      labIntensityTotal += c.lab_intensity
      if (c.lab_intensity >= 3) intensiveLabCount += 1
    }
  }

  const remainingSks = maxSks - plannedSks
  const nodeMap: Record<string, EvaluatedCourseNode> = {}
  const nodes: EvaluatedCourseNode[] = []

  for (const course of courses) {
    const code = course.course_code
    const hardPrereqs = hardMap.get(code) ?? []
    const softPrereqs = softMap.get(code) ?? []
    const unlocksCourses = unlocksMap.get(code) ?? []

    const missingHardPrereqs = hardPrereqs.filter((p) => !passedSet.has(p))
    const missingSoftPrereqs = softPrereqs.filter((p) => !passedSet.has(p))

    let status: CourseNodeStatus
    let canPlan = false
    let blockReason: string | null = null

    if (passedSet.has(code)) {
      status = 'PASSED'
    } else if (plannedSet.has(code)) {
      status = 'PLANNED'
      canPlan = true
      if (missingHardPrereqs.length > 0) {
        hardViolations.push(`${code} membutuhkan prasyarat keras: ${missingHardPrereqs.join(', ')}`)
      }
      if (missingSoftPrereqs.length > 0) {
        softWarnings.push(`${code} menyarankan prasyarat lunak: ${missingSoftPrereqs.join(', ')}`)
      }
    } else if (missingHardPrereqs.length > 0) {
      status = 'LOCKED'
      blockReason = `Prasyarat keras belum lulus: ${missingHardPrereqs.join(', ')}`
    } else {
      status = 'AVAILABLE'
      if (plannedSks + course.sks > maxSks) {
        canPlan = false
        blockReason = `Melebihi batas SKS (${plannedSks + course.sks}/${maxSks} SKS)`
      } else {
        canPlan = true
      }
    }

    const evaluated: EvaluatedCourseNode = {
      course,
      status,
      hardPrereqs,
      softPrereqs,
      missingHardPrereqs,
      missingSoftPrereqs,
      unlocksCourses,
      canPlan,
      blockReason,
    }
    nodes.push(evaluated)
    nodeMap[code] = evaluated
  }

  if (plannedSks > maxSks) {
    hardViolations.push(`Total rencana KRS (${plannedSks} SKS) melampaui batas maksimum ${maxSks} SKS.`)
  }

  let labLoadLevel: LabLoadLevel = 'AMAN'
  let labWarningMessage = 'Komposisi teori dan praktikum/proyek masih seimbang.'

  if (intensiveLabCount >= 3 || labIntensityTotal >= 10) {
    labLoadLevel = 'OVERLOAD'
    labWarningMessage = `Tumpukan beban praktik berat terdeteksi (${intensiveLabCount} matkul intensif, skor beban ${labIntensityTotal}). Berisiko memicu bentrok jadwal dan kelelahan tugas.`
  } else if (intensiveLabCount === 2 || labIntensityTotal >= 7) {
    labLoadLevel = 'WASPADA'
    labWarningMessage = `Beban praktik cukup padat (${intensiveLabCount} matkul intensif, skor beban ${labIntensityTotal}). Pastikan manajemen waktu proyek tetap seimbang.`
  }

  // Kalkulasi C-acad transparan: Dasar(15) + Progres SKS(0-50) + Penguasaan IPS(0-25) + Bonus Draf Valid(0-10) - Penalti
  const totalCurriculumSks = courses.reduce((sum, c) => sum + c.sks, 0) || 1
  const safeIps = Math.min(4, Math.max(0, lastIps))
  const baseFloor = 15
  const passedSksPoints = Math.round((passedSks / totalCurriculumSks) * 50)
  const ipsPoints = Math.round((safeIps / 4) * 25)
  const validPlanBonus =
    plannedSks > 0 && hardViolations.length === 0
      ? Math.min(10, Math.max(2, Math.round((plannedSks / Math.max(1, maxSks)) * 10)))
      : 0
  const penaltyPoints =
    (hardViolations.length > 0 ? 8 : 0) + (labLoadLevel === 'OVERLOAD' ? 5 : 0)

  const calculatedAcadScore = Math.max(
    0,
    Math.min(100, baseFloor + passedSksPoints + ipsPoints + validPlanBonus - penaltyPoints),
  )

  const explanationParts = [
    `Dasar ${baseFloor}`,
    `Progres SKS lulus +${passedSksPoints} (${passedSks}/${totalCurriculumSks} SKS)`,
    `IPS ${safeIps.toFixed(2)} +${ipsPoints}`,
  ]
  if (validPlanBonus > 0) {
    explanationParts.push(`Draf KRS valid (${plannedSks} SKS) +${validPlanBonus}`)
  }
  if (penaltyPoints > 0) {
    const reasons: string[] = []
    if (hardViolations.length > 0) reasons.push('pelanggaran prasyarat/SKS')
    if (labLoadLevel === 'OVERLOAD') reasons.push('beban praktik OVERLOAD')
    explanationParts.push(`Penalti -${penaltyPoints} (${reasons.join(' & ')})`)
  }

  const acadScoreBreakdown: AcadScoreBreakdown = {
    baseFloor,
    passedSksPoints,
    ipsPoints,
    validPlanBonus,
    penaltyPoints,
    totalScore: calculatedAcadScore,
    explanation: explanationParts.join(' · '),
  }

  return {
    cycleCheck,
    nodes,
    nodeMap,
    maxSks,
    passedSks,
    plannedSks,
    remainingSks,
    hardViolations,
    softWarnings,
    labIntensityTotal,
    intensiveLabCount,
    labLoadLevel,
    labWarningMessage,
    calculatedAcadScore,
    acadScoreBreakdown,
  }
}

/**
 * Menyusun draf rekomendasi KRS semester depan secara otomatis (0% pelanggaran prasyarat keras & SKS)
 * sambil mempertimbangkan horizon semester aktif, Critical Path, batas beban praktik, dan prioritas.
 */
export function recommendNextSemesterKrs(params: {
  courses: CourseItem[]
  prerequisites: CoursePrerequisite[]
  passedCodes: string[]
  lastIps: number
  activeSemester: number
  priority: KrsPriority
}): string[] {
  const { courses, prerequisites, passedCodes, lastIps, activeSemester, priority } = params
  const evaluation = evaluateCurriculumDag({
    courses,
    prerequisites,
    passedCodes,
    plannedCodes: [],
    lastIps,
    activeSemester,
  })

  if (evaluation.cycleCheck.hasCycle) return []

  const allAvailable = evaluation.nodes.filter((n) => n.status === 'AVAILABLE')
  const horizonLimit = Math.min(8, Math.max(1, activeSemester) + 1)
  const withinHorizon = allAvailable.filter((n) => n.course.ideal_semester <= horizonLimit)
  const available = withinHorizon.length > 0 ? withinHorizon : allAvailable

  const scored = available.map((node) => {
    let score = 0
    if (node.course.is_critical_path) score += 50
    if (node.course.is_mandatory) score += 20
    score += node.unlocksCourses.length * 12

    const semDiff = node.course.ideal_semester - activeSemester
    if (semDiff <= 0) score += 25
    else if (semDiff === 1) score += 10
    else score -= semDiff * 14

    if (node.missingSoftPrereqs.length > 0) score -= 12

    if (priority === 'SKILL_LOMBA') {
      const hasCompetitionTag = node.course.competency_tags.some((t) =>
        COMPETITION_PRIORITY_TAGS.has(t.toLowerCase()),
      )
      if (hasCompetitionTag) score += 18
    } else if (priority === 'LULUS_CEPAT') {
      if (node.course.is_critical_path) score += 18
      score += node.course.sks * 3
    } else if (priority === 'SEIMBANG') {
      if (node.course.lab_intensity === 0) score += 6
    }

    return { node, score }
  })

  scored.sort((a, b) => b.score - a.score)

  const selected: string[] = []
  let sksUsed = 0
  let labUsed = 0
  let intensiveCount = 0
  const maxLabBudget = priority === 'SEIMBANG' ? 8 : 10
  const maxIntensiveLabs = priority === 'SEIMBANG' ? 2 : 3

  for (const { node } of scored) {
    if (sksUsed + node.course.sks > evaluation.maxSks) continue
    if (node.course.lab_intensity >= 3 && intensiveCount >= maxIntensiveLabs) continue
    if (labUsed + node.course.lab_intensity > maxLabBudget && selected.length >= 3) continue

    selected.push(node.course.course_code)
    sksUsed += node.course.sks
    labUsed += node.course.lab_intensity
    if (node.course.lab_intensity >= 3) intensiveCount += 1
  }

  return selected
}