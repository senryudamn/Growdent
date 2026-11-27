import type { MajorCluster, TargetOutputRole, TeamRole } from '../../types/growdent'

export type { MajorCluster }

export interface MajorClusterMeta {
  cluster: MajorCluster
  label: string
  shortLabel: string
  defaultRole: TeamRole
  defaultOutputRole: TargetOutputRole
  defaultTags: string[]
  curriculumLabel: string
}

export interface AxisOperationalLabel {
  code: 'C-acad' | 'C-prac' | 'C-comp' | 'C-collab'
  fullLabel: string
  shortLabel: string
}

export const MAJOR_CLUSTER_OPTIONS: Array<{ value: MajorCluster; label: string }> = [
  { value: 'KOMPUTASI_IT', label: 'Komputasi, TI & Sains Data' },
  { value: 'TEKNIK', label: 'Teknik, Rekayasa & Sains Lab' },
  { value: 'EKONOMI_BISNIS', label: 'Ekonomi, Manajemen & Bisnis' },
  { value: 'HUMANIORA_PENDIDIKAN', label: 'Humaniora, Bahasa, Pendidikan & Kreatif' },
]

export const TARGET_OUTPUT_ROLE_OPTIONS: Array<{
  value: TargetOutputRole
  label: string
  shortLabel: string
  teamRole: TeamRole
}> = [
  {
    value: 'SOFTWARE_AI',
    label: 'Software / AI Builder (Web, Mobile, Data & ML)',
    shortLabel: 'Software / AI Builder',
    teamRole: 'HACKER',
  },
  {
    value: 'HARDWARE_IOT',
    label: 'Hardware / IoT & Rekayasa Sistem Fisik',
    shortLabel: 'Hardware / IoT Engineer',
    teamRole: 'HACKER',
  },
  {
    value: 'UIUX_CREATIVE',
    label: 'UI/UX, Desain Visual & Media Kreatif',
    shortLabel: 'UI/UX & Visual Designer',
    teamRole: 'DESIGNER',
  },
  {
    value: 'BUSINESS_FOUNDER',
    label: 'Business Strategist, Keuangan & Founder (P2MW)',
    shortLabel: 'Business Strategist / Founder',
    teamRole: 'HUSTLER',
  },
  {
    value: 'ACADEMIC_RESEARCHER',
    label: 'Academic Researcher, Penulis LKTI/Esai & PKM',
    shortLabel: 'Academic Researcher / LKTI',
    teamRole: 'RESEARCHER',
  },
  {
    value: 'EDUCATOR_EDTECH',
    label: 'Educator, Inovator Pembelajaran & EdTech (LIDM)',
    shortLabel: 'Educator / EdTech',
    teamRole: 'DESIGNER',
  },
]

const KOMPUTASI_KEYWORDS = [
  'teknologi informasi',
  'informatika',
  'ilmu komputer',
  'sistem informasi',
  'rekayasa perangkat lunak',
  'teknik komputer',
  'sains data',
  'data science',
  'kecerdasan buatan',
  'keamanan siber',
  'cyber',
  'komputasi',
  'software',
]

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
  'sipil',
  'otomotif',
  'industri',
  'fisika',
  'kimia',
  'biologi',
  'robotika',
  'matematika',
  'statistika',
  'arsitektur',
  'geografi',
  'farmasi',
  'kedokteran',
  'gizi',
  'pertanian',
  'kelautan',
]

const DESIGN_KEYWORDS = ['dkv', 'desain', 'seni', 'multimedia', 'animasi', 'film', 'kriya']
const EDUCATOR_KEYWORDS = ['pendidikan', 'pgsd', 'teknologi pendidikan', 'kurikulum', 'paud']

export function detectMajorCluster(studyProgram = ''): MajorCluster {
  const normalized = studyProgram.toLowerCase()
  if (KOMPUTASI_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return 'KOMPUTASI_IT'
  }
  if (EKONOMI_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return 'EKONOMI_BISNIS'
  }
  if (TEKNIK_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return 'TEKNIK'
  }
  return 'HUMANIORA_PENDIDIKAN'
}

export function resolveMajorCluster(
  studyProgram = '',
  overrideCluster?: MajorCluster,
): MajorCluster {
  return overrideCluster ?? detectMajorCluster(studyProgram)
}

export function getDefaultOutputRoleForMajor(
  studyProgram = '',
  overrideCluster?: MajorCluster,
): TargetOutputRole {
  const normalized = studyProgram.toLowerCase()
  const cluster = resolveMajorCluster(studyProgram, overrideCluster)

  if (cluster === 'KOMPUTASI_IT') return 'SOFTWARE_AI'
  if (cluster === 'EKONOMI_BISNIS') return 'BUSINESS_FOUNDER'
  if (cluster === 'TEKNIK') return 'HARDWARE_IOT'
  if (DESIGN_KEYWORDS.some((kw) => normalized.includes(kw))) return 'UIUX_CREATIVE'
  if (EDUCATOR_KEYWORDS.some((kw) => normalized.includes(kw))) return 'EDUCATOR_EDTECH'
  return 'ACADEMIC_RESEARCHER'
}

export function getDefaultRoleForMajor(
  studyProgram = '',
  overrideCluster?: MajorCluster,
  targetOutputRole?: TargetOutputRole,
): TeamRole {
  if (targetOutputRole) {
    const found = TARGET_OUTPUT_ROLE_OPTIONS.find((opt) => opt.value === targetOutputRole)
    if (found) return found.teamRole
  }
  const normalized = studyProgram.toLowerCase()
  if (DESIGN_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return 'DESIGNER'
  }
  const cluster = resolveMajorCluster(studyProgram, overrideCluster)
  if (cluster === 'KOMPUTASI_IT' || cluster === 'TEKNIK') return 'HACKER'
  if (cluster === 'EKONOMI_BISNIS') return 'HUSTLER'
  return 'RESEARCHER'
}

export function formatOutputRoleLabel(role?: TargetOutputRole): string {
  const found = TARGET_OUTPUT_ROLE_OPTIONS.find((opt) => opt.value === role)
  return found ? found.shortLabel : 'Multi-Peran'
}

export function getMajorClusterMeta(
  studyProgram = '',
  overrideCluster?: MajorCluster,
): MajorClusterMeta {
  const cluster = resolveMajorCluster(studyProgram, overrideCluster)
  const defaultOutputRole = getDefaultOutputRoleForMajor(studyProgram, cluster)
  const defaultRole = getDefaultRoleForMajor(studyProgram, cluster, defaultOutputRole)

  if (cluster === 'KOMPUTASI_IT') {
    return {
      cluster,
      label: 'Rumpun Komputasi, TI & Sains Data',
      shortLabel: 'Komputasi & TI',
      defaultRole,
      defaultOutputRole,
      defaultTags: ['pemrograman', 'ai-ml', 'cloud', 'web', 'data', 'software', 'kolaborasi'],
      curriculumLabel: 'Kurikulum Adaptif Komputasi & TI',
    }
  }

  if (cluster === 'TEKNIK') {
    return {
      cluster,
      label: 'Rumpun Teknik, Rekayasa & Sains Lab',
      shortLabel: 'Teknik & Sains',
      defaultRole,
      defaultOutputRole,
      defaultTags: ['elektronika', 'mikrokontroler', 'sensor', 'iot', 'ai-ml', 'pemrograman'],
      curriculumLabel: 'Kurikulum Referensi Teknik (Mekatronika UNY)',
    }
  }

  if (cluster === 'EKONOMI_BISNIS') {
    return {
      cluster,
      label: 'Rumpun Ekonomi, Manajemen & Bisnis',
      shortLabel: 'Ekonomi & Bisnis',
      defaultRole,
      defaultOutputRole,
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
    shortLabel: 'Humaniora & Pend.',
    defaultRole,
    defaultOutputRole,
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

export function getAxisLabelsForCluster(cluster: MajorCluster): AxisOperationalLabel[] {
  if (cluster === 'KOMPUTASI_IT') {
    return [
      { code: 'C-acad', fullLabel: 'Algoritma & Rekayasa', shortLabel: 'Akademik IT' },
      { code: 'C-prac', fullLabel: 'Pengembangan Sistem & Kode', shortLabel: 'Proyek Kode' },
      { code: 'C-comp', fullLabel: 'Hackathon, GEMASTIK & Riset', shortLabel: 'Lomba/Riset' },
      { code: 'C-collab', fullLabel: 'Kolaborasi Produk Lintas Prodi', shortLabel: 'Kolaborasi' },
    ]
  }
  if (cluster === 'TEKNIK') {
    return [
      { code: 'C-acad', fullLabel: 'Penguasaan Teori & Sains', shortLabel: 'Teori/Sains' },
      { code: 'C-prac', fullLabel: 'Praktikum Lab & Purwarupa', shortLabel: 'Praktikum Lab' },
      { code: 'C-comp', fullLabel: 'Lomba Teknologi & Riset', shortLabel: 'Lomba/Riset' },
      { code: 'C-collab', fullLabel: 'Kolaborasi Lintas Jurusan', shortLabel: 'Kolaborasi' },
    ]
  }
  if (cluster === 'EKONOMI_BISNIS') {
    return [
      { code: 'C-acad', fullLabel: 'Fondasi Ekonomi & Manajemen', shortLabel: 'Ekonomi/Manaj.' },
      { code: 'C-prac', fullLabel: 'Studi Kasus & Pemodelan Bisnis', shortLabel: 'Studi Kasus' },
      { code: 'C-comp', fullLabel: 'Business Case, P2MW & Riset', shortLabel: 'Kompetisi' },
      { code: 'C-collab', fullLabel: 'Jejaring & Tim Multidisiplin', shortLabel: 'Kolaborasi' },
    ]
  }
  return [
    { code: 'C-acad', fullLabel: 'Keilmuan & Literasi Kritis', shortLabel: 'Keilmuan' },
    { code: 'C-prac', fullLabel: 'Produksi Karya & Praktik Lapangan', shortLabel: 'Karya/Praktik' },
    { code: 'C-comp', fullLabel: 'LKTI, Esai, LIDM & Publikasi', shortLabel: 'Karya/Lomba' },
    { code: 'C-collab', fullLabel: 'Kolaborasi & Advokasi Lintas Prodi', shortLabel: 'Kolaborasi' },
  ]
}