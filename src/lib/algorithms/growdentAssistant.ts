import type { StudentProfile } from '../../types/growdent'
import {
  formatOutputRoleLabel,
  getAxisLabelsForCluster,
  getMajorClusterMeta,
  resolveMajorCluster,
} from './majorCluster'
import { readActiveKrsContext } from './roadmapGenerator'

export type AssistantMode =
  | 'AUTO'
  | 'STUDI_KARIER'
  | 'PELUANG_TIM'
  | 'BANTUAN_KAMPUS'
  | 'PANDUAN_GROWDENT'

export type ResolvedAssistantMode = Exclude<AssistantMode, 'AUTO'>

export interface AssistantPromptSuggestion {
  mode: ResolvedAssistantMode
  badge: string
  question: string
}

export interface AssistantContextSnapshot {
  university: string
  isUnyCampus: boolean
  studyProgram: string
  clusterLabel: string
  activeSemester: number
  targetCareer: string
  weakestArea: string
  krsPlannedCourses: string[]
  krsPassedCount: number
  krsProgramMatched: boolean
}

const MODE_LABELS: Record<ResolvedAssistantMode, string> = {
  STUDI_KARIER: 'Studi & Karier',
  PELUANG_TIM: 'Peluang & Tim',
  BANTUAN_KAMPUS: 'Bantuan Kampus',
  PANDUAN_GROWDENT: 'Panduan Growdent',
}

export function getAssistantModeLabel(mode: ResolvedAssistantMode): string {
  return MODE_LABELS[mode]
}

/**
 * Menentukan apakah kampus pengguna adalah UNY (yang saat ini punya arsip PDF resmi terindeks).
 * Mahasiswa kampus lain otomatis dilayani dalam mode Multi-Kampus Universal tanpa dipaksa aturan UNY.
 */
export function isUnyCampus(university?: string): boolean {
  const norm = (university ?? '').toLowerCase().trim()
  if (!norm) return false
  return norm.includes('universitas negeri yogyakarta') || /\buny\b/.test(norm)
}

/**
 * Memperluas singkatan akademik pendek (seperti "kapan uas", "syarat krs")
 * agar pencarian semantik dan kata kunci tidak gagal menangkap dokumen yang relevan.
 */
export function expandShortAcademicQuery(rawQuestion: string): string {
  const q = rawQuestion.trim()
  const lower = q.toLowerCase()
  const expansions: string[] = []

  if (/\buas\b/.test(lower) && !lower.includes('ujian akhir semester')) {
    expansions.push('Ujian Akhir Semester')
  }
  if (/\buts\b/.test(lower) && !lower.includes('ujian tengah semester')) {
    expansions.push('Ujian Tengah Semester')
  }
  if (/\bkrs\b/.test(lower) && !lower.includes('kartu rencana studi')) {
    expansions.push('Kartu Rencana Studi perwalian')
  }
  if (/\bsks\b/.test(lower) && !lower.includes('satuan kredit semester')) {
    expansions.push('Satuan Kredit Semester beban studi')
  }
  if (/\bdpa\b/.test(lower) && !lower.includes('dosen pembimbing akademik')) {
    expansions.push('Dosen Pembimbing Akademik')
  }
  if (/\bkkn\b/.test(lower) && !lower.includes('kuliah kerja nyata')) {
    expansions.push('Kuliah Kerja Nyata')
  }

  if (expansions.length === 0) return q
  return `${q} (${expansions.join(', ')})`
}

/**
 * Mengarahkan pertanyaan pengguna secara otomatis ke salah satu dari 4 ruang pendampingan Growdent.
 */
export function detectAssistantMode(
  question: string,
  selectedMode: AssistantMode = 'AUTO',
): ResolvedAssistantMode {
  if (selectedMode !== 'AUTO') return selectedMode

  const lower = question.toLowerCase()

  // 1. Cara pakai fitur / navigasi Growdent
  if (
    /(cara\s+(pakai|menggunakan|impor|upload|simpan|daftar|edit)|fitur\s+growdent|byoc|bukti\s+karya|tes\s+pemetaan|growdent\s+(bisa|itu|apa))/.test(
      lower,
    )
  ) {
    return 'PANDUAN_GROWDENT'
  }

  // 2. Peluang Lomba, Beasiswa & Cari Rekan Tim
  if (
    /(lomba|kompetisi|gemastik|pkm|p2mw|lidm|beasiswa|djarum|tanoto|kse|genbi|baznas|iisma|rekan\s+tim|cari\s+tim|linjur|lintas\s+jurusan|pitching|proposal\s+lomba)/.test(
      lower,
    )
  ) {
    return 'PELUANG_TIM'
  }

  // 3. Bantuan Aturan & Administrasi Kampus
  if (
    /(aturan|peraturan|pedoman|kalender\s+akademik|kapan\s+(uas|uts|krs|libur|wisuda|kuliah)|ujian\s+akhir|ujian\s+tengah|konversi\s+sks|rekognisi|cuti\s+kuliah|drop\s+out|maksimal\s+sks|batas\s+sks|perwalian|baak|rektor|skpi)/.test(
      lower,
    )
  ) {
    return 'BANTUAN_KAMPUS'
  }

  // 4. Default: Pendampingan Studi, KRS, Roadmap & Karier
  return 'STUDI_KARIER'
}

/**
 * Menyusun ringkasan konteks profil aktif yang aman (mencegah kebocoran kode KRS dari prodi sebelumnya).
 */
export function buildAssistantContextSnapshot(profile: StudentProfile): AssistantContextSnapshot {
  const cluster = resolveMajorCluster(profile.study_program, profile.major_cluster)
  const clusterMeta = getMajorClusterMeta(profile.study_program, cluster)
  const axisLabels = getAxisLabelsForCluster(cluster)

  const scoredAxes = [
    { label: axisLabels[0].fullLabel, value: profile.state_vector_st.c_acad },
    { label: axisLabels[1].fullLabel, value: profile.state_vector_st.c_prac },
    { label: axisLabels[2].fullLabel, value: profile.state_vector_st.c_comp },
    { label: axisLabels[3].fullLabel, value: profile.state_vector_st.c_collab },
  ].sort((a, b) => a.value - b.value)

  const krsContext = readActiveKrsContext(profile.study_program)
  const krsProgramMatched =
    Boolean(krsContext) &&
    krsContext!.programName.toLowerCase().trim() === profile.study_program.toLowerCase().trim()

  const universityName =
    profile.university?.trim() ||
    (profile.is_demo ? 'Universitas Negeri Yogyakarta' : 'Perguruan Tinggi Indonesia')

  return {
    university: universityName,
    isUnyCampus: isUnyCampus(universityName),
    studyProgram: profile.study_program,
    clusterLabel: clusterMeta.shortLabel,
    activeSemester: profile.active_semester,
    targetCareer: formatOutputRoleLabel(profile.target_output_role),
    weakestArea: `${scoredAxes[0].label} (${scoredAxes[0].value}/100)`,
    krsPlannedCourses: krsProgramMatched ? (krsContext?.plannedNames ?? []).slice(0, 6) : [],
    krsPassedCount: krsProgramMatched ? (krsContext?.passedNames.length ?? 0) : 0,
    krsProgramMatched,
  }
}

/**
 * Menghasilkan 4 contoh pertanyaan cepat yang adaptif terhadap kampus, prodi, dan 3 grup menu Growdent.
 */
export function getStarterPromptsForUser(profile: StudentProfile): AssistantPromptSuggestion[] {
  const ctx = buildAssistantContextSnapshot(profile)
  return [
    {
      mode: 'STUDI_KARIER',
      badge: 'Studi & Karier',
      question: `Untuk mahasiswa ${ctx.studyProgram} Semester ${ctx.activeSemester} dengan target ${ctx.targetCareer}, skill dan portofolio apa yang paling penting saya bangun semester ini?`,
    },
    {
      mode: 'PELUANG_TIM',
      badge: 'Peluang & Tim',
      question: `Rekomendasikan strategi memilih lomba, beasiswa yang cocok untuk Semester ${ctx.activeSemester}, dan komposisi rekan tim lintas jurusan yang ideal untuk saya.`,
    },
    {
      mode: 'BANTUAN_KAMPUS',
      badge: 'Bantuan Kampus',
      question: ctx.isUnyCampus
        ? 'Bagaimana jadwal kalender akademik UNY, aturan perwalian KRS, dan peluang rekognisi prestasi lomba?'
        : `Apa saja aturan umum KRS, batas SKS, dan hal yang perlu saya siapkan sebelum konsultasi perwalian dengan DPA di ${ctx.university}?`,
    },
    {
      mode: 'PANDUAN_GROWDENT',
      badge: 'Panduan Growdent',
      question: `Bagaimana cara mengimpor daftar mata kuliah ${ctx.studyProgram} dari SIAKAD ke menu Rencana KRS dan menyimpan bukti karya di Growdent?`,
    },
  ]
}