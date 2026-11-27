import type { TeamRole } from '../../types/growdent'

export type MajorCluster = 'TEKNIK' | 'EKONOMI_BISNIS' | 'HUMANIORA_PENDIDIKAN'

export interface MajorClusterMeta {
  cluster: MajorCluster
  label: string
  defaultRole: TeamRole
  defaultTags: string[]
  curriculumLabel: string
}

const EKONOMI_KEYWORDS = [
  'manajemen',
  'akuntansi',
  'ekonomi',
  'bisnis',
  'keuangan',
  'kewirausahaan',
  'pemasaran',
  'perbankan',
  'administrasi bisnis',
  'administrasi niaga',
]

const TEKNIK_KEYWORDS = [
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
  'sistem informasi',
  'matematika',
  'statistika',
  'arsitektur',
]

const DESIGN_KEYWORDS = ['dkv', 'desain', 'seni', 'multimedia', 'animasi', 'film', 'kriya']

export function detectMajorCluster(studyProgram = ''): MajorCluster {
  const normalized = studyProgram.toLowerCase()
  if (EKONOMI_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return 'EKONOMI_BISNIS'
  }
  if (TEKNIK_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return 'TEKNIK'
  }
  return 'HUMANIORA_PENDIDIKAN'
}

export function getDefaultRoleForMajor(studyProgram = ''): TeamRole {
  const normalized = studyProgram.toLowerCase()
  if (DESIGN_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return 'DESIGNER'
  }
  const cluster = detectMajorCluster(studyProgram)
  if (cluster === 'TEKNIK') return 'HACKER'
  if (cluster === 'EKONOMI_BISNIS') return 'HUSTLER'
  return 'RESEARCHER'
}

export function getMajorClusterMeta(studyProgram = ''): MajorClusterMeta {
  const cluster = detectMajorCluster(studyProgram)
  const defaultRole = getDefaultRoleForMajor(studyProgram)

  if (cluster === 'TEKNIK') {
    return {
      cluster,
      label: 'Rumpun Teknik, Sains & Teknologi',
      defaultRole,
      defaultTags: ['elektronika', 'mikrokontroler', 'sensor', 'iot', 'ai-ml', 'pemrograman'],
      curriculumLabel: 'Kurikulum Referensi Teknik (Mekatronika UNY)',
    }
  }

  if (cluster === 'EKONOMI_BISNIS') {
    return {
      cluster,
      label: 'Rumpun Ekonomi, Manajemen & Bisnis',
      defaultRole,
      defaultTags: [
        'manajemen',
        'bisnis',
        'business-case',
        'businessplan',
        'keuangan',
        'wirausaha',
        'riset',
        'kolaborasi',
      ],
      curriculumLabel: 'Kurikulum Adaptif Ekonomi & Bisnis',
    }
  }

  return {
    cluster,
    label: 'Rumpun Humaniora, Bahasa, Pendidikan & Kreatif',
    defaultRole,
    defaultTags: [
      'riset',
      'essay',
      'lkti',
      'pendidikan',
      'publikasi',
      'kreatif',
      'video',
      'kolaborasi',
      'pkm',
    ],
    curriculumLabel: 'Kurikulum Adaptif Humaniora, Pendidikan & Kreatif',
  }
}