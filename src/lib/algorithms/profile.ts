import type {
  BaselineLevel,
  KrsPriority,
  LearningStyle,
  ReadinessStage,
  SchoolBackground,
  StateVectorSt,
  StudentProfile,
  TargetTrack,
} from '../../types/growdent'

export interface CalibrationInput {
  active_semester: number
  school_background: SchoolBackground
  target_track: TargetTrack
  krs_priority: KrsPriority
}

export function deriveBaselineLevel(school: SchoolBackground): BaselineLevel {
  if (school === 'SMA_NON_IPA') return 0
  if (school === 'SMA_IPA') return 1
  return 2
}

export function isEngineeringOrLabMajor(studyProgram = ''): boolean {
  const normalized = studyProgram.toLowerCase()
  return [
    'teknik',
    'mekatronika',
    'elektro',
    'mesin',
    'informatika',
    'komputer',
    'sipil',
    'otomotif',
    'fisika',
    'kimia',
    'biologi',
    'robotika',
  ].some((kw) => normalized.includes(kw))
}

export function getBaselineDescription(
  level: BaselineLevel,
  studyProgram = '',
): {
  label: string
  focus: string
  bridgingNote: string
} {
  const isTech = isEngineeringOrLabMajor(studyProgram)

  if (level === 0) {
    return {
      label: 'Level 0 (SMA Non-IPA)',
      focus: isTech
        ? 'Penguatan Sains Dasar, Matematika Teknik & Pengenalan Instrumen'
        : 'Penguatan Literasi Kuantitatif, Analisis Data & Metodologi Riset',
      bridgingNote: isTech
        ? 'Modul bridging awal diprioritaskan pada kalkulus dasar, fisika listrik, dan pengenalan instrumen laboratorium sebelum masuk praktikum inti.'
        : 'Fondasi sosial-humaniora sudah terbentuk. Modul bridging diprioritaskan pada literasi data, statistik terapan, dan pemodelan masalah untuk lomba lintas jurusan.',
    }
  }
  if (level === 1) {
    return {
      label: 'Level 1 (SMA IPA)',
      focus: isTech
        ? 'Bridging Praktikum Dasar, Alat Ukur & Perakitan Komponen Fisik'
        : 'Bridging Praktik Lapangan, Studi Kasus Terapan & Portofolio Proyek',
      bridgingNote: isTech
        ? 'Fondasi teori sains sudah terbentuk. Sistem memprioritaskan jam terbang praktikum bengkel, alat ukur laboratorium, desain purwarupa, dan pemrograman dasar.'
        : 'Fondasi penalaran analitis sudah terbentuk. Sistem memprioritaskan proyek terapan, riset pengguna, dan kolaborasi lintas fakultas.',
    }
  }
  return {
    label: 'Level 2 (SMK / Vokasi)',
    focus: 'Kerangka Teori Akademik, Pemodelan Matematis & Penulisan Ilmiah',
    bridgingNote:
      'Bekal praktikum lapangan sudah kuat. Sistem memfokuskan bridging pada kerangka teori akademik, analisis terstruktur, dan penulisan proposal ilmiah.',
  }
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)))
}

export function calibrateInitialStateVector(input: CalibrationInput): StateVectorSt {
  const semFactor = Math.min(8, Math.max(1, input.active_semester)) - 1
  const level = deriveBaselineLevel(input.school_background)

  // Nilai dasar terkalibrasi dari bekal sekolah + progres semester aktif
  let cAcad = (level === 1 ? 34 : level === 2 ? 26 : 20) + semFactor * 8
  let cPrac = (level === 2 ? 42 : level === 1 ? 24 : 18) + semFactor * 6
  let cComp = 12 + semFactor * 5
  let cCollab = 18 + semFactor * 4

  if (input.target_track === 'KOMPETISI' || input.target_track === 'PKM') {
    cComp += 6
    cCollab += 5
  } else if (input.target_track === 'RISET') {
    cAcad += 5
  } else if (input.target_track === 'KARIER_INDUSTRI') {
    cPrac += 5
  }

  if (input.krs_priority === 'LULUS_CEPAT') cAcad += 4
  if (input.krs_priority === 'SKILL_LOMBA') cPrac += 4

  return {
    c_acad: clampScore(cAcad),
    c_prac: clampScore(cPrac),
    c_comp: clampScore(cComp),
    c_collab: clampScore(cCollab),
  }
}

export function deriveReadinessStage(st: StateVectorSt): ReadinessStage {
  const avg = (st.c_acad + st.c_prac + st.c_comp + st.c_collab) / 4
  if (avg >= 72 && st.c_comp >= 65) return 'RESEARCH_INDUSTRY_SPECIALIST'
  if (avg >= 45 && st.c_prac >= 40) return 'COMPETITION_READY'
  return 'FOUNDATION_BUILDER'
}

export function formatReadinessLabel(stage: ReadinessStage): string {
  if (stage === 'RESEARCH_INDUSTRY_SPECIALIST') return 'Research / Industry Specialist'
  if (stage === 'COMPETITION_READY') return 'Competition Ready'
  return 'Foundation Builder'
}

export function formatLearningStyle(style: LearningStyle): string {
  const map: Record<LearningStyle, string> = {
    VISUAL: 'Visual (Video & Diagram)',
    AUDITORI: 'Auditori (Penjelasan & Diskusi)',
    KINESTETIK: 'Kinestetik (Simulasi & Mini-Project)',
    READING: 'Reading / Writing (PDF & Datasheet)',
  }
  return map[style]
}

export const DEMO_STUDENT_PROFILE: StudentProfile = {
  id: 'demo-mekatronika-uny',
  full_name: 'Mode Demo Juri (Mekatronika UNY)',
  email: 'demo.juri@student.uny.ac.id',
  nim: '24050630024',
  study_program: 'S1 Pendidikan Teknik Mekatronika',
  active_semester: 5,
  school_background: 'SMA_IPA',
  baseline_level: 1,
  learning_style: 'KINESTETIK',
  target_track: 'KOMPETISI',
  krs_priority: 'SKILL_LOMBA',
  state_vector_st: {
    c_acad: 66,
    c_prac: 52,
    c_comp: 38,
    c_collab: 39,
  },
  readiness_stage: 'COMPETITION_READY',
  is_demo: true,
}