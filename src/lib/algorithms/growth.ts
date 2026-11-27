import type {
  LearningStyle,
  SchoolBackground,
  StudentProfile,
  TargetTrack,
  TeamRole,
} from '../../types/growdent'
import { resolveMajorCluster, type MajorCluster } from './majorCluster'

// -------------------- MODUL 3: HIDDEN CURRICULUM --------------------
export interface MicroMission {
  id: string
  semester_target: number
  title: string
  skill_gap_label: string
  youtube_query: string
  reading_resource_title: string
  reading_resource_url: string
  kinesthetic_task: string
  axis_impact: 'c_acad' | 'c_prac' | 'c_comp' | 'c_collab'
  points: number
  required_for_levels?: Array<0 | 1 | 2>
  youtube_query_en?: string
  origin?: 'KRS_GAP' | 'ROLE_BANK' | 'SENIOR_BENCHMARK'
  priority_reason?: string
}

export interface SeniorRoadmapProfile {
  id: string
  persona_label: string
  domain: MajorCluster | 'ALL'
  school_background: SchoolBackground
  target_track: TargetTrack
  graduated_semester: number
  completed_tags: string[]
  achievement_highlight: string
  milestones: MicroMission[]
}

export interface SeniorMatchResult {
  senior: SeniorRoadmapProfile
  score: number
  courseSim: number
  backgroundSim: number
  semesterSim: number
  usedRuleFallback: boolean
}

export function cosineSimilarityBinary(tagsA: string[], tagsB: string[]): number {
  const setA = new Set(tagsA.map((t) => t.toLowerCase()))
  const setB = new Set(tagsB.map((t) => t.toLowerCase()))
  if (setA.size === 0 || setB.size === 0) return 0

  let intersection = 0
  for (const item of setA) {
    if (setB.has(item)) intersection += 1
  }
  return intersection / (Math.sqrt(setA.size) * Math.sqrt(setB.size))
}

export function computeSeniorSimilarity(params: {
  studentTags: string[]
  schoolBackground: SchoolBackground
  activeSemester: number
  targetTrack: TargetTrack
  senior: SeniorRoadmapProfile
}): SeniorMatchResult {
  const { studentTags, schoolBackground, activeSemester, targetTrack, senior } = params
  const w1 = 0.5
  const w2 = 0.25
  const w3 = 0.25

  const courseSim = cosineSimilarityBinary(studentTags, senior.completed_tags)
  const bgMatch = schoolBackground === senior.school_background ? 1.0 : 0.45
  const trackMatch = targetTrack === senior.target_track ? 1.0 : 0.4
  const backgroundSim = 0.5 * bgMatch + 0.5 * trackMatch

  const nextSem = Math.min(8, activeSemester + 1)
  const maxMilestoneSem = Math.max(...senior.milestones.map((m) => m.semester_target), 4)
  const semDiff = Math.abs(nextSem - Math.min(nextSem, maxMilestoneSem))
  const semesterSim = Math.max(0, 1 - semDiff / 6)

  const rawScore = w1 * courseSim + w2 * backgroundSim + w3 * semesterSim
  const rounded = Math.round(rawScore * 1000) / 1000

  return {
    senior,
    score: rounded,
    courseSim: Math.round(courseSim * 1000) / 1000,
    backgroundSim: Math.round(backgroundSim * 1000) / 1000,
    semesterSim: Math.round(semesterSim * 1000) / 1000,
    usedRuleFallback: rounded < 0.35,
  }
}

export function pickBestSeniorRoadmap(params: {
  profile: StudentProfile
  studentTags: string[]
  seniors: SeniorRoadmapProfile[]
}): SeniorMatchResult {
  const userCluster = resolveMajorCluster(
    params.profile.study_program,
    params.profile.major_cluster,
  )
  const domainCompatible = params.seniors.filter(
    (s) => s.domain === userCluster || s.domain === 'ALL',
  )
  const pool = domainCompatible.length > 0 ? domainCompatible : params.seniors

  const ranked = pool.map((senior) => {
    const res = computeSeniorSimilarity({
      studentTags: params.studentTags,
      schoolBackground: params.profile.school_background,
      activeSemester: params.profile.active_semester,
      targetTrack: params.profile.target_track,
      senior,
    })
    const domainPriority = senior.domain === userCluster ? 0.08 : 0
    return { res, sortScore: res.score + domainPriority }
  })

  ranked.sort((a, b) => b.sortScore - a.sortScore)
  return ranked[0].res
}

// -------------------- MODUL 4: RADAR LOMBA & M_SCORE --------------------
export type CompetitionCategory =
  | 'TEKNOLOGI'
  | 'BISNIS'
  | 'RISET_ESAI'
  | 'KREATIF_DESAIN'
  | 'PENDIDIKAN_SOSIAL'

export interface MediaSourceItem {
  platform: 'Web Resmi' | 'Portal Lomba' | 'Instagram' | 'TikTok' | 'Web' | string
  label: string
  url: string
}

export interface CompetitionItem {
  id: string
  title: string
  organizer: string
  tier: 1 | 2 | 3
  tier_weight: number // 1.30 | 1.20 | 1.00
  min_semester: number
  max_semester: number
  requires_cross_major: boolean
  locked_majors: string[] // kosong = terbuka lintas jurusan
  required_roles: TeamRole[]
  relevant_tags: string[]
  preferred_styles: LearningStyle[]
  registration_deadline: string | null // null jika tenggat hanya ada di gambar poster
  deadline_label?: string
  guidebook_summary: {
    tema: string
    luaran_wajib: string
    komposisi_tim: string
    konversi_sks: string
  }
  guidebook_url: string
  media_sources?: MediaSourceItem[]
  source_origin?: 'supabase_live' | 'curated'
  last_synced_at?: string
}

export function deriveCompetitionCategory(comp: CompetitionItem): CompetitionCategory {
  const blob = [
    comp.title,
    comp.organizer,
    comp.guidebook_summary.tema,
    ...comp.relevant_tags,
  ]
    .join(' ')
    .toLowerCase()

  if (
    ['bisnis', 'business', 'wirausaha', 'p2mw', 'akuntansi', 'manajemen', 'keuangan', 'startup'].some(
      (kw) => blob.includes(kw),
    )
  ) {
    return 'BISNIS'
  }
  if (
    ['video', 'desain', 'poster', 'kreatif', 'animasi', 'fotografi', 'ui/ux', 'ux'].some((kw) =>
      blob.includes(kw),
    )
  ) {
    return 'KREATIF_DESAIN'
  }
  if (
    ['pendidikan', 'lidm', 'pembelajaran', 'sosial', 'budaya', 'sastra', 'pilmapres'].some((kw) =>
      blob.includes(kw),
    )
  ) {
    return 'PENDIDIKAN_SOSIAL'
  }
  if (
    ['essay', 'esai', 'lkti', 'karya tulis', 'riset', 'ilmiah', 'paper', 'pkm'].some((kw) =>
      blob.includes(kw),
    ) &&
    !blob.includes('karsa cipta') &&
    !blob.includes('gemastik')
  ) {
    return 'RISET_ESAI'
  }
  return 'TEKNOLOGI'
}

export interface CompetitionScoreResult {
  competition: CompetitionItem
  category: CompetitionCategory
  eligible: boolean
  rejectReasons: string[]
  mScore: number // 0 .. 1.30
  matchPercentage: number // 0 .. 100
  breakdown: {
    bKlasemen: number
    simKrsRole: number
    bonusLinjur: number
    fitGayaBelajar: number
  }
}

export function computeCompetitionMScore(params: {
  competition: CompetitionItem
  profile: StudentProfile
  studentRole: TeamRole
  studentTags: string[]
  nowIso?: string
}): CompetitionScoreResult {
  const { competition, profile, studentRole, studentTags } = params
  const nowMs = params.nowIso ? new Date(params.nowIso).getTime() : Date.now()
  const category = deriveCompetitionCategory(competition)

  // Hard Constraint Filter (Filter_syarat)
  const rejectReasons: string[] = []
  if (
    profile.active_semester < competition.min_semester ||
    profile.active_semester > competition.max_semester
  ) {
    rejectReasons.push(
      `Batas semester peserta ${competition.min_semester}-${competition.max_semester} (Anda Semester ${profile.active_semester}).`,
    )
  }
  if (
    competition.locked_majors.length > 0 &&
    !competition.locked_majors.some((m) =>
      profile.study_program.toLowerCase().includes(m.toLowerCase()),
    )
  ) {
    rejectReasons.push(`Khusus program studi: ${competition.locked_majors.join(', ')}.`)
  }
  if (competition.registration_deadline) {
    const deadlineMs = new Date(competition.registration_deadline).getTime()
    if (!Number.isNaN(deadlineMs) && deadlineMs < nowMs) {
      rejectReasons.push('Tenggat pendaftaran telah lewat.')
    }
  }

  const eligible = rejectReasons.length === 0
  const filterSyarat = eligible ? 1 : 0

  const tagSim = cosineSimilarityBinary(studentTags, competition.relevant_tags)
  const roleFit = competition.required_roles.includes(studentRole) ? 1.0 : 0.35
  const simKrsRole = Math.min(1, 0.55 * tagSim + 0.45 * roleFit)

  const bonusLinjur = competition.requires_cross_major ? 1.0 : 0.5
  const fitGayaBelajar = competition.preferred_styles.includes(profile.learning_style) ? 1.0 : 0.72

  const w1 = 0.55
  const w2 = 0.25
  const w3 = 0.2
  const rawMScore =
    competition.tier_weight *
    (w1 * simKrsRole + w2 * bonusLinjur + w3 * fitGayaBelajar) *
    filterSyarat

  const mScore = Math.round(rawMScore * 1000) / 1000
  const matchPercentage = Math.min(100, Math.round((mScore / 1.3) * 100))

  return {
    competition,
    category,
    eligible,
    rejectReasons,
    mScore,
    matchPercentage,
    breakdown: {
      bKlasemen: competition.tier_weight,
      simKrsRole: Math.round(simKrsRole * 100) / 100,
      bonusLinjur,
      fitGayaBelajar,
    },
  }
}

// -------------------- MODUL 5: COMPLEMENTARY TEAM BOARD --------------------
export type WorkScheduleOption = 'Malam & Akhir Pekan' | 'Siang / Sela Kuliah' | 'Fleksibel'

export interface TeamMemberSlot {
  name: string
  major: string
  role: TeamRole
  verifiedProofCount: number
}

export interface TeamRecruitmentItem {
  id: string
  competition_id: string
  competition_title: string
  team_name: string
  creator_major: string
  creator_role: TeamRole
  filled_roles: TeamMemberSlot[]
  open_roles: TeamRole[]
  work_schedule: WorkScheduleOption
  pitch_summary: string
  status: 'OPEN' | 'FULL'
}

export interface TeamMatchEvaluation {
  team: TeamRecruitmentItem
  compatibilityScore: number // 0 - 100
  roleAntiSimilarity: number
  goalAlignment: number
  scheduleAlignment: number
  reasons: string[]
  isRecommended: boolean
}

export function computeTeamComplementarity(params: {
  team: TeamRecruitmentItem
  userRole: TeamRole
  userMajor: string
  userSchedule: WorkScheduleOption
  targetCompetitionId?: string
}): TeamMatchEvaluation {
  const { team, userRole, userMajor, userSchedule, targetCompetitionId } = params
  const reasons: string[] = []

  const needsUserRole = team.open_roles.includes(userRole)
  const roleAntiSimilarity = needsUserRole ? 1.0 : 0.15
  if (needsUserRole) {
    reasons.push(
      `Peran ${userRole} Anda langsung mengisi slot kosong tim ini (anti-similarity optimal).`,
    )
  } else {
    reasons.push(
      `Slot peran ${userRole} sudah terisi. Tim ini sedang mencari ${team.open_roles.join(', ') || 'tidak ada'}.`,
    )
  }

  const goalAlignment =
    targetCompetitionId && team.competition_id === targetCompetitionId ? 1.0 : 0.72
  if (targetCompetitionId && team.competition_id === targetCompetitionId) {
    reasons.push(`Target lomba persis sama dengan pilihan Anda (${team.competition_title}).`)
  }

  let scheduleAlignment = 0.45
  if (team.work_schedule === userSchedule) {
    scheduleAlignment = 1.0
    reasons.push(`Jadwal kerja tim selaras (${team.work_schedule}).`)
  } else if (team.work_schedule === 'Fleksibel' || userSchedule === 'Fleksibel') {
    scheduleAlignment = 0.8
    reasons.push(`Jadwal fleksibel sehingga mudah disinkronkan (${team.work_schedule}).`)
  }

  const isCrossMajor = !team.filled_roles.some(
    (m) => m.major.toLowerCase() === userMajor.toLowerCase(),
  )
  const linjurBonus = isCrossMajor ? 1.0 : 0.55
  if (isCrossMajor) {
    reasons.push(`Program studi Anda (${userMajor}) melengkapi keragaman lintas jurusan tim ini.`)
  }

  const total =
    (0.45 * roleAntiSimilarity +
      0.25 * goalAlignment +
      0.18 * scheduleAlignment +
      0.12 * linjurBonus) *
    100

  const compatibilityScore = Math.round(total)

  return {
    team,
    compatibilityScore,
    roleAntiSimilarity,
    goalAlignment,
    scheduleAlignment,
    reasons,
    isRecommended: needsUserRole && compatibilityScore >= 70,
  }
}