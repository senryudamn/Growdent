import type {
  AlignmentCategory,
  BaselineLevel,
  KrsPriority,
  LearningStyle,
  MajorCluster,
  ReadinessStage,
  SchoolBackground,
  StateVectorSt,
  StudentProfile,
  TargetOutputRole,
  TargetTrack,
} from '../../types/growdent'
import { resolveMajorCluster } from './majorCluster'

export interface CalibrationInput {
  active_semester: number
  school_background: SchoolBackground
  target_track: TargetTrack
  krs_priority: KrsPriority
  study_program?: string
  major_cluster?: MajorCluster
}

export interface PriorKnowledgeAlignment {
  alignment: AlignmentCategory
  label: string
  focus: string
  bridgingNote: string
  acadBase: number
  pracBase: number
}

export function deriveBaselineLevel(school: SchoolBackground): BaselineLevel {
  if (school === 'SMA_NON_IPA') return 0
  if (school === 'SMA_IPA') return 1
  return 2
}

export function isEngineeringOrLabMajor(
  studyProgram = '',
  overrideCluster?: MajorCluster,
): boolean {
  const cluster = resolveMajorCluster(studyProgram, overrideCluster)
  return cluster === 'TEKNIK' || cluster === 'KOMPUTASI_IT'
}

export function evaluatePriorKnowledgeAlignment(
  school: SchoolBackground,
  studyProgram = '',
  overrideCluster?: MajorCluster,
): PriorKnowledgeAlignment {
  const cluster = resolveMajorCluster(studyProgram, overrideCluster)

  if (cluster === 'KOMPUTASI_IT') {
    if (school === 'SMA_NON_IPA') {
      return {
        alignment: 'LINTAS_BRIDGING',
        label: 'Lintas Rumpun · Bridging Logika & Kode',
        focus: 'Penguatan Logika Pemrograman, Matematika Diskrit & Alur Git Dasar',
        bridgingNote:
          'Masuk rumpun Komputasi dari jalur non-IPA. Modul awal diprioritaskan pada logika algoritmik, dasar pemrograman terstruktur, dan versi kontrol Git sebelum proyek perangkat lunak.',
        acadBase: 26,
        pracBase: 24,
      }
    }
    if (school === 'SMA_IPA') {
      return {
        alignment: 'LINIER_KONSEPTUAL',
        label: 'Linier Konseptual · Akselerasi Rekayasa Sistem',
        focus: 'Transisi Algoritma ke Arsitektur Aplikasi, Basis Data & Deployment',
        bridgingNote:
          'Fondasi logika matematis sudah kuat. Sistem mengarahkan pengembangan ke praktik rekayasa perangkat lunak, API, dan portofolio repositori publik untuk hackathon atau GEMASTIK.',
        acadBase: 36,
        pracBase: 28,
      }
    }
    return {
      alignment: 'LINIER_TERAPAN',
      label: 'Linier Terapan (SMK / Vokasi) · Pendalaman Teori',
      focus: 'Struktur Data Formal, Kompleksitas Algoritma & Metodologi Riset TI',
      bridgingNote:
        'Jam terbang praktik ngoding sudah terbentuk. Sistem menyeimbangkan penguatan pada teori komputasi, desain sistem berskala, dan penulisan makalah teknis.',
      acadBase: 30,
      pracBase: 44,
    }
  }

  if (cluster === 'TEKNIK') {
    if (school === 'SMA_NON_IPA') {
      return {
        alignment: 'LINTAS_BRIDGING',
        label: 'Lintas Rumpun · Bridging Sains & Alat Ukur',
        focus: 'Penguatan Matematika Teknik, Fisika Dasar & Pengenalan Instrumen Lab',
        bridgingNote:
          'Masuk rumpun Teknik/Sains dari jalur non-IPA. Modul bridging awal diprioritaskan pada kalkulus dasar, fisika terapan, dan keselamatan instrumen sebelum praktikum inti.',
        acadBase: 22,
        pracBase: 20,
      }
    }
    if (school === 'SMA_IPA') {
      return {
        alignment: 'LINIER_KONSEPTUAL',
        label: 'Linier Konseptual · Akselerasi Praktikum Lab',
        focus: 'Bridging Praktikum Bengkel, Alat Ukur & Perakitan Purwarupa Fisik',
        bridgingNote:
          'Fondasi teori sains sudah terbentuk. Sistem memprioritaskan jam terbang praktikum bengkel, alat ukur laboratorium, desain purwarupa, dan integrasi sistem.',
        acadBase: 35,
        pracBase: 25,
      }
    }
    return {
      alignment: 'LINIER_TERAPAN',
      label: 'Linier Terapan (SMK / Vokasi) · Pendalaman Teori',
      focus: 'Pemodelan Matematis, Teori Sistem & Penulisan Proposal Ilmiah',
      bridgingNote:
        'Bekal praktikum lapangan sudah kuat. Sistem memfokuskan pengembangan pada kerangka teori rekayasa, analisis matematis, dan penulisan proposal ilmiah.',
      acadBase: 28,
      pracBase: 44,
    }
  }

  if (cluster === 'EKONOMI_BISNIS') {
    if (school === 'SMA_NON_IPA') {
      return {
        alignment: 'LINIER_KONSEPTUAL',
        label: 'Linier Konseptual · Penguatan Kasus & Keuangan',
        focus: 'Analisis Keuangan, Pemodelan Bisnis & Validasi Pasar Terukur',
        bridgingNote:
          'Bekal ekonomi dan sosial dari sekolah sudah selaras dengan rumpun Ekonomi & Bisnis. Prioritas diarahkan ke pemodelan spreadsheet, bedah business case, dan validasi pasar P2MW.',
        acadBase: 36,
        pracBase: 30,
      }
    }
    if (school === 'SMA_IPA') {
      return {
        alignment: 'LINTAS_KUANTITATIF',
        label: 'Lintas Rumpun Kuantitatif · Bridging Bisnis',
        focus: 'Fondasi Akuntansi, Perilaku Pasar & Kerangka Strategi Bisnis',
        bridgingNote:
          'Keunggulan analitis kuantitatif menjadi modal kuat untuk keuangan dan data pasar. Modul awal menjembatani prinsip akuntansi, pemasaran strategis, dan analisis kasus perusahaan.',
        acadBase: 34,
        pracBase: 28,
      }
    }
    return {
      alignment: 'LINIER_TERAPAN',
      label: 'Bekal Terapan (SMK / Vokasi) · Akselerasi Strategi',
      focus: 'Strategi Korporat, Kebijakan Ekonomi & Riset Pasar Empiris',
      bridgingNote:
        'Keterampilan praktik administrasi atau usaha sudah terbentuk. Sistem memfokuskan pengembangan pada analisis strategi tingkat korporat, valuasi, dan metodologi riset bisnis.',
      acadBase: 30,
      pracBase: 38,
    }
  }

  // HUMANIORA_PENDIDIKAN
  if (school === 'SMA_NON_IPA') {
    return {
      alignment: 'LINIER_KONSEPTUAL',
      label: 'Linier Konseptual · Akselerasi Riset & Karya',
      focus: 'Metodologi Riset Empiris, Analisis Wacana & Produksi Karya Digital',
      bridgingNote:
        'Fondasi literasi, bahasa, dan kajian sosial sudah selaras dengan program studi. Prioritas diarahkan ke sintesis jurnal, pengolahan data empiris, serta karya esai, LKTI, atau LIDM.',
      acadBase: 36,
      pracBase: 30,
    }
  }
  if (school === 'SMA_IPA') {
    return {
      alignment: 'LINTAS_BRIDGING',
      label: 'Lintas Rumpun · Bridging Wacana & Humaniora',
      focus: 'Teori Sosial-Humaniora, Retorika Kritis & Metode Kualitatif',
      bridgingNote:
        'Pola pikir metodologis sains menjadi nilai tambah saat menyusun riset. Sistem menjembatani kajian teori humaniora, analisis kualitatif, dan penyusunan argumen kebijakan atau edukasi.',
      acadBase: 32,
      pracBase: 28,
    }
  }
  return {
    alignment: 'LINIER_TERAPAN',
    label: 'Bekal Terapan (SMK / Vokasi) · Penguatan Ilmiah',
    focus: 'Kerangka Teoretis, Metodologi Penelitian & Publikasi Akademik',
    bridgingNote:
      'Keterampilan produksi media atau praktik kreatif sudah menjadi keunggulan. Sistem memperkuat landasan teoretis, sitasi ilmiah, dan struktur karya tulis untuk kompetisi nasional.',
    acadBase: 30,
    pracBase: 38,
  }
}

export function getBaselineDescription(
  level: BaselineLevel,
  studyProgram = '',
  overrideCluster?: MajorCluster,
): {
  label: string
  focus: string
  bridgingNote: string
  alignment: AlignmentCategory
} {
  const school: SchoolBackground =
    level === 0 ? 'SMA_NON_IPA' : level === 1 ? 'SMA_IPA' : 'SMK_TEKNIK'
  const res = evaluatePriorKnowledgeAlignment(school, studyProgram, overrideCluster)
  return {
    label: res.label,
    focus: res.focus,
    bridgingNote: res.bridgingNote,
    alignment: res.alignment,
  }
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)))
}

export function calibrateInitialStateVector(input: CalibrationInput): StateVectorSt {
  const sem = Math.min(8, Math.max(1, input.active_semester))
  const semFactor = sem - 1

  // Jika study_program/major_cluster tidak dikirim (mis. uji default), gunakan acuan TEKNIK
  const effectiveCluster =
    input.major_cluster ??
    (input.study_program ? resolveMajorCluster(input.study_program) : 'TEKNIK')

  const alignment = evaluatePriorKnowledgeAlignment(
    input.school_background,
    input.study_program ?? '',
    effectiveCluster,
  )

  // Semester Decay: bobot latar belakang SMA meluruh seiring bertambahnya semester kuliah
  const schoolWeight = Math.max(0.2, 1 - semFactor * 0.18)
  const neutralCollegeAcad = 34
  const neutralCollegePrac = 32

  const blendedAcadBase =
    alignment.acadBase * schoolWeight + neutralCollegeAcad * (1 - schoolWeight)
  const blendedPracBase =
    alignment.pracBase * schoolWeight + neutralCollegePrac * (1 - schoolWeight)

  let cAcad = blendedAcadBase + semFactor * 8
  let cPrac = blendedPracBase + semFactor * 6.5
  let cComp = 14 + semFactor * 5
  let cCollab = 20 + semFactor * 4.5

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
    AUDITORI: 'Auditori (Diskusi & Audio)',
    KINESTETIK: 'Kinestetik (Praktik & Proyek)',
    READING: 'Reading (PDF & Catatan)',
  }
  return map[style]
}

export const DEMO_STUDENT_PROFILE: StudentProfile = {
  id: 'demo-mekatronika-uny',
  full_name: 'Mode Demo Juri (Mekatronika UNY)',
  email: 'demo.juri@student.uny.ac.id',
  nim: '24050630024',
  study_program: 'S1 Pendidikan Teknik Mekatronika',
  major_cluster: 'TEKNIK',
  target_output_role: 'HARDWARE_IOT' as TargetOutputRole,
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