export type SchoolBackground = 'SMA_NON_IPA' | 'SMA_IPA' | 'SMK_TEKNIK'
export type BaselineLevel = 0 | 1 | 2
export type LearningStyle = 'VISUAL' | 'AUDITORI' | 'KINESTETIK' | 'READING'
export type TargetTrack = 'KOMPETISI' | 'PKM' | 'RISET' | 'KARIER_INDUSTRI'
export type KrsPriority = 'LULUS_CEPAT' | 'SKILL_LOMBA' | 'SEIMBANG'
export type ReadinessStage =
  | 'FOUNDATION_BUILDER'
  | 'COMPETITION_READY'
  | 'RESEARCH_INDUSTRY_SPECIALIST'
export type TeamRole = 'HACKER' | 'RESEARCHER' | 'DESIGNER' | 'HUSTLER'

export type MajorCluster =
  | 'KOMPUTASI_IT'
  | 'TEKNIK'
  | 'EKONOMI_BISNIS'
  | 'HUMANIORA_PENDIDIKAN'

export type TargetOutputRole =
  | 'SOFTWARE_AI'
  | 'HARDWARE_IOT'
  | 'UIUX_CREATIVE'
  | 'BUSINESS_FOUNDER'
  | 'ACADEMIC_RESEARCHER'
  | 'EDUCATOR_EDTECH'

export type AlignmentCategory =
  | 'LINIER_KONSEPTUAL'
  | 'LINIER_TERAPAN'
  | 'LINTAS_KUANTITATIF'
  | 'LINTAS_BRIDGING'

export interface StateVectorSt {
  c_acad: number // 0-100: Penguasaan Akademik / Keilmuan
  c_prac: number // 0-100: Kedalaman Praktik / Proyek / Studi Kasus
  c_comp: number // 0-100: Portofolio Lomba & Riset
  c_collab: number // 0-100: Kolaborasi Lintas Jurusan
}

export interface DiagnosticSummary {
  completed: boolean
  scorePercent: number
  strongArea: string
  focusArea: string
  answeredAt: string
}

export interface StudentProfile {
  id: string
  full_name: string
  email: string
  nim?: string
  university?: string
  study_program: string
  major_cluster?: MajorCluster
  target_output_role?: TargetOutputRole
  active_semester: number
  school_background: SchoolBackground
  baseline_level: BaselineLevel
  learning_style: LearningStyle
  target_track: TargetTrack
  krs_priority: KrsPriority
  state_vector_st: StateVectorSt
  readiness_stage: ReadinessStage
  diagnostic_summary?: DiagnosticSummary
  is_demo?: boolean
}

export interface CourseItem {
  course_code: string
  course_name: string
  sks: number
  ideal_semester: number
  theory_sks: number
  practicum_sks: number
  lab_intensity: 0 | 1 | 2 | 3
  is_mandatory: boolean
  is_critical_path: boolean
  competency_tags: string[]
}

export interface CoursePrerequisite {
  course_code: string
  prereq_code: string
  rule_type: 'HARD' | 'SOFT'
  min_grade: string
}

export interface AcademicCitation {
  id: string
  doc_title: string
  doc_category: string
  source_url: string
  page_number: number
  content: string
  dense_score: number
  lexical_score: number
  relevance_score: number
}