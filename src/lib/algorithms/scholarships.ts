import type { MajorCluster, StudentProfile } from '../../types/growdent'
import type { MediaSourceItem } from './growth'
import { resolveMajorCluster } from './majorCluster'

export type ScholarshipCategory =
  | 'PRESTASI_AKADEMIK'
  | 'KEPEMIMPINAN_ORGANISASI'
  | 'BANTUAN_EKONOMI'
  | 'RISET_KARYA'
  | 'PERTUKARAN_GLOBAL'

export type ScholarshipFundingType = 'PENUH' | 'PARSIAL' | 'TUNJANGAN'

export interface ScholarshipItem {
  id: string
  title: string
  provider: string
  category: ScholarshipCategory
  funding_type: ScholarshipFundingType
  min_semester: number
  max_semester: number
  min_ipk: number
  allowed_clusters: MajorCluster[] // kosong berarti terbuka untuk semua jurusan
  target_audience_label: string
  benefits_summary: string
  requirements_summary: string
  registration_deadline: string | null
  deadline_label?: string
  official_url: string
  media_sources?: MediaSourceItem[]
  source_origin?: 'supabase_live' | 'curated'
  last_synced_at?: string
}

export interface EvaluatedScholarship {
  scholarship: ScholarshipItem
  eligible: boolean
  eligibilityBadge: 'COCOK_SEKARANG' | 'SEGERA_TERBUKA' | 'BELUM_MEMENUHI'
  reasons: string[]
  matchScore: number // 0-100
}

export const SCHOLARSHIP_CATEGORY_LABELS: Record<ScholarshipCategory, string> = {
  PRESTASI_AKADEMIK: 'Prestasi & Akademik',
  KEPEMIMPINAN_ORGANISASI: 'Kepemimpinan & Pengembangan Diri',
  BANTUAN_EKONOMI: 'Bantuan Biaya Kuliah & UKT',
  RISET_KARYA: 'Riset, Teknologi & Karya',
  PERTUKARAN_GLOBAL: 'Pertukaran & Studi Lanjut',
}

export const FUNDING_TYPE_LABELS: Record<ScholarshipFundingType, string> = {
  PENUH: 'Biaya Kuliah + Biaya Hidup',
  PARSIAL: 'Bantuan UKT / SPP',
  TUNJANGAN: 'Tunjangan Bulanan & Pembinaan',
}

export const CURATED_SCHOLARSHIPS_CATALOG: ScholarshipItem[] = [
  {
    id: 'beasiswa-unggulan-kemdikbud',
    title: 'Beasiswa Unggulan (Masyarakat Berprestasi)',
    provider: 'Kemendikdasmen / Kemdiktisaintek RI',
    category: 'PRESTASI_AKADEMIK',
    funding_type: 'PENUH',
    min_semester: 1,
    max_semester: 3,
    min_ipk: 3.25,
    allowed_clusters: [],
    target_audience_label: 'Mahasiswa baru (Sem 1) atau on-going maksimal Semester 3 semua jurusan',
    benefits_summary: 'Biaya pendidikan penuh, tunjangan biaya hidup bulanan, dan biaya buku.',
    requirements_summary:
      'Sertifikat prestasi tingkat kabupaten/nasional/internasional, UKBI, esai kontribusi, dan IPK minimal 3.25 bagi mahasiswa aktif.',
    registration_deadline: null,
    deadline_label: 'Pembukaan tahunan (cek portal resmi)',
    official_url: 'https://beasiswaunggulan.kemdikbud.go.id',
    media_sources: [
      {
        platform: 'Web Resmi',
        label: 'Portal Beasiswa Unggulan',
        url: 'https://beasiswaunggulan.kemdikbud.go.id',
      },
      {
        platform: 'Google Search',
        label: 'Cari Update Jadwal Terbaru',
        url: 'https://www.google.com/search?q=jadwal+pendaftaran+beasiswa+unggulan+mahasiswa+terbaru',
      },
    ],
    source_origin: 'curated',
  },
  {
    id: 'tanoto-teladan',
    title: 'Beasiswa TELADAN (Transformasi Edukasi Pemimpin Masa Depan)',
    provider: 'Tanoto Foundation',
    category: 'KEPEMIMPINAN_ORGANISASI',
    funding_type: 'PENUH',
    min_semester: 1,
    max_semester: 2,
    min_ipk: 3.0,
    allowed_clusters: [],
    target_audience_label: 'Khusus mahasiswa reguler Semester 1 (awal kuliah) semua jurusan',
    benefits_summary:
      'Dukungan biaya kuliah penuh, tunjangan biaya hidup, pelatihan kepemimpinan terstruktur 3,5 tahun, dan jejaring global.',
    requirements_summary:
      'Mahasiswa semester 1 di kampus mitra, aktif berorganisasi/komunitas, dan memiliki rekam jejak kepemimpinan sejak SMA/SMK.',
    registration_deadline: null,
    deadline_label: 'Biasanya dibuka Agustus-Oktober tiap tahun',
    official_url: 'https://www.tanotofoundation.org/id/teladan/',
    media_sources: [
      {
        platform: 'Web Resmi',
        label: 'Tanoto Foundation TELADAN',
        url: 'https://www.tanotofoundation.org/id/teladan/',
      },
      {
        platform: 'Instagram',
        label: 'Instagram @tanotoeducation',
        url: 'https://www.instagram.com/tanotoeducation/',
      },
    ],
    source_origin: 'curated',
  },
  {
    id: 'beasiswa-kse',
    title: 'Beasiswa Karya Salemba Empat (KSE)',
    provider: 'Yayasan Karya Salemba Empat',
    category: 'BANTUAN_EKONOMI',
    funding_type: 'TUNJANGAN',
    min_semester: 2,
    max_semester: 6,
    min_ipk: 3.0,
    allowed_clusters: [],
    target_audience_label: 'Mahasiswa S1 aktif minimal Semester 2 di PTN mitra (termasuk UNY)',
    benefits_summary:
      'Tunjangan pendidikan bulanan, program pengembangan kepemimpinan, wirausaha, dan komunitas Paguyuban KSE kampus.',
    requirements_summary:
      'Mahasiswa S1 PTN mitra minimal semester 2, belum menikah, melampirkan esai motivasi dan surat keterangan penghasilan orang tua.',
    registration_deadline: null,
    deadline_label: 'Pembukaan tahunan (cek portal KSE)',
    official_url: 'https://kse.or.id',
    media_sources: [
      {
        platform: 'Web Resmi',
        label: 'Yayasan KSE',
        url: 'https://kse.or.id',
      },
      {
        platform: 'Instagram',
        label: 'Instagram @beasiswa_kse',
        url: 'https://www.instagram.com/beasiswa_kse/',
      },
    ],
    source_origin: 'curated',
  },
  {
    id: 'beasiswa-bank-indonesia-genbi',
    title: 'Beasiswa Bank Indonesia (Generasi Baru Indonesia / GenBI)',
    provider: 'Bank Indonesia',
    category: 'KEPEMIMPINAN_ORGANISASI',
    funding_type: 'TUNJANGAN',
    min_semester: 3,
    max_semester: 6,
    min_ipk: 3.0,
    allowed_clusters: [],
    target_audience_label: 'Mahasiswa S1 aktif minimal Semester 3 / 40 SKS (PTN mitra termasuk UNY)',
    benefits_summary:
      'Bantuan biaya pendidikan per semester, pembinaan komunitas GenBI, pelatihan kepemimpinan, dan akses program sosial Bank Indonesia.',
    requirements_summary:
      'Telah menempuh minimal 40 SKS (Semester 3 ke atas), IPK minimal 3.00, aktif kegiatan sosial/organisasi, dan rekomendasi kampus.',
    registration_deadline: null,
    deadline_label: 'Seleksi melalui kemahasiswaan kampus',
    official_url: 'https://www.bi.go.id',
    media_sources: [
      {
        platform: 'Web Resmi',
        label: 'Portal Bank Indonesia',
        url: 'https://www.bi.go.id',
      },
      {
        platform: 'Google Search',
        label: 'Info GenBI UNY Terbaru',
        url: 'https://www.google.com/search?q=pendaftaran+beasiswa+bank+indonesia+genbi+uny',
      },
    ],
    source_origin: 'curated',
  },
  {
    id: 'djarum-beasiswa-plus',
    title: 'Djarum Beasiswa Plus',
    provider: 'Djarum Foundation',
    category: 'KEPEMIMPINAN_ORGANISASI',
    funding_type: 'TUNJANGAN',
    min_semester: 4,
    max_semester: 4,
    min_ipk: 3.0,
    allowed_clusters: [],
    target_audience_label: 'Khusus mahasiswa S1/D4 yang sedang menempuh Semester 4 semua jurusan',
    benefits_summary:
      'Dana beasiswa selama 1 tahun penuh serta pelatihan soft skills (Character Building, Leadership Development, Nation Building).',
    requirements_summary:
      'Sedang berada di Semester 4, IPK minimum 3.00 pada semester 3, aktif berorganisasi di dalam atau luar kampus.',
    registration_deadline: null,
    deadline_label: 'Pendaftaran rutin tiap awal tahun untuk Sem 4',
    official_url: 'https://djarumbeasiswaplus.org',
    media_sources: [
      {
        platform: 'Web Resmi',
        label: 'Djarum Beasiswa Plus',
        url: 'https://djarumbeasiswaplus.org',
      },
      {
        platform: 'Instagram',
        label: 'Instagram @djarumbeasiswaplus',
        url: 'https://www.instagram.com/djarumbeasiswaplus/',
      },
    ],
    source_origin: 'curated',
  },
  {
    id: 'beasiswa-baznas-cendekia',
    title: 'Beasiswa Cendekia BAZNAS (BCB) Dalam Negeri',
    provider: 'BAZNAS RI',
    category: 'BANTUAN_EKONOMI',
    funding_type: 'PARSIAL',
    min_semester: 5,
    max_semester: 6,
    min_ipk: 3.0,
    allowed_clusters: [],
    target_audience_label: 'Mahasiswa S1/D4 aktif Semester 5 di kampus mitra BAZNAS (termasuk UNY)',
    benefits_summary:
      'Subsidi UKT hingga 4 semester, mentoring berkala, serta pembinaan prestasi akademik, wirausaha, dan aktivis.',
    requirements_summary:
      'Mahasiswa semester 5 kampus mitra, IPK minimal 3.00, memilih kategori Prestasi, Aktivis, Wirausaha, atau Jurusan Prioritas.',
    registration_deadline: null,
    deadline_label: 'Pembukaan tahunan untuk Semester 5',
    official_url: 'https://beasiswa.baznas.go.id',
    media_sources: [
      {
        platform: 'Web Resmi',
        label: 'Portal Beasiswa BAZNAS',
        url: 'https://beasiswa.baznas.go.id',
      },
      {
        platform: 'Instagram',
        label: 'Instagram @beasiswabaznasri',
        url: 'https://www.instagram.com/beasiswabaznasri/',
      },
    ],
    source_origin: 'curated',
  },
  {
    id: 'beasiswa-riset-brin-barista',
    title: 'BARISTA (Bantuan Riset Talenta Riset & Inovasi) BRIN',
    provider: 'Badan Riset dan Inovasi Nasional (BRIN)',
    category: 'RISET_KARYA',
    funding_type: 'PARSIAL',
    min_semester: 6,
    max_semester: 8,
    min_ipk: 3.0,
    allowed_clusters: ['KOMPUTASI_IT', 'TEKNIK', 'EKONOMI_BISNIS', 'HUMANIORA_PENDIDIKAN'],
    target_audience_label: 'Mahasiswa tingkat akhir (Sem 6-8) yang sedang menyusun skripsi/riset',
    benefits_summary:
      'Bantuan biaya UKT/SPP dan dukungan riset tugas akhir bersama peneliti pembimbing di pusat riset BRIN.',
    requirements_summary:
      'Mahasiswa aktif tingkat akhir yang menyusun tugas akhir/skripsi bertema riset kolaboratif dengan unit kerja BRIN.',
    registration_deadline: null,
    deadline_label: 'Cek gelombang pembukaan di portal BRIN',
    official_url: 'https://manajementalenta.brin.go.id',
    media_sources: [
      {
        platform: 'Web Resmi',
        label: 'Manajemen Talenta BRIN',
        url: 'https://manajementalenta.brin.go.id',
      },
      {
        platform: 'Google Search',
        label: 'Info BARISTA BRIN Terbaru',
        url: 'https://www.google.com/search?q=pendaftaran+beasiswa+barista+brin+mahasiswa',
      },
    ],
    source_origin: 'curated',
  },
  {
    id: 'iisma-pertukaran-global',
    title: 'Program Pertukaran Mahasiswa Internasional (IISMA / Mobility)',
    provider: 'Kemdiktisaintek RI',
    category: 'PERTUKARAN_GLOBAL',
    funding_type: 'PENUH',
    min_semester: 4,
    max_semester: 6,
    min_ipk: 3.0,
    allowed_clusters: [],
    target_audience_label: 'Mahasiswa S1 aktif Semester 4 atau Semester 6 semua jurusan',
    benefits_summary:
      'Biaya kuliah 1 semester di universitas luar negeri mitra, tiket pesawat PP, asuransi, dan tunjangan hidup, plus rekognisi SKS.',
    requirements_summary:
      'IPK minimal 3.00, sertifikat kecakapan bahasa Inggris (IELTS/TOEFL iBT/Duolingo), dan esai rencana studi lintas disiplin.',
    registration_deadline: null,
    deadline_label: 'Pendaftaran rutin tiap awal tahun',
    official_url: 'https://iisma.kemdikbud.go.id',
    media_sources: [
      {
        platform: 'Web Resmi',
        label: 'Portal Resmi IISMA',
        url: 'https://iisma.kemdikbud.go.id',
      },
      {
        platform: 'Instagram',
        label: 'Instagram @iisma_ri',
        url: 'https://www.instagram.com/iisma_ri/',
      },
    ],
    source_origin: 'curated',
  },
]

export function isScholarshipNotExpired(deadline: string | null | undefined): boolean {
  if (!deadline) return true
  const ms = new Date(deadline).getTime()
  return Number.isNaN(ms) || ms >= Date.now()
}

export function evaluateScholarshipForStudent(params: {
  scholarship: ScholarshipItem
  profile: StudentProfile
}): EvaluatedScholarship {
  const { scholarship, profile } = params
  const sem = profile.active_semester
  const cluster = resolveMajorCluster(profile.study_program, profile.major_cluster)

  const reasons: string[] = []
  let semesterOk = true
  let soonEligible = false

  if (sem < scholarship.min_semester) {
    semesterOk = false
    const gap = scholarship.min_semester - sem
    if (gap === 1) {
      soonEligible = true
      reasons.push(
        `Dibuka mulai Semester ${scholarship.min_semester} (1 semester lagi dari posisimu saat ini).`,
      )
    } else {
      reasons.push(
        `Diperuntukkan minimal Semester ${scholarship.min_semester} (profilmu saat ini Semester ${sem}).`,
      )
    }
  } else if (sem > scholarship.max_semester) {
    semesterOk = false
    reasons.push(
      `Batas maksimal penerima adalah Semester ${scholarship.max_semester} (profilmu saat ini Semester ${sem}).`,
    )
  }

  let clusterOk = true
  if (
    scholarship.allowed_clusters.length > 0 &&
    !scholarship.allowed_clusters.includes(cluster)
  ) {
    clusterOk = false
    reasons.push('Bidang ilmu beasiswa ini dikhususkan bagi rumpun jurusan tertentu.')
  }

  const eligible = semesterOk && clusterOk

  // Skor kecocokan sederhana & transparan (0-100) untuk pengurutan
  let matchScore = eligible ? 72 : soonEligible ? 48 : 20

  if (eligible) {
    if (scholarship.funding_type === 'PENUH') matchScore += 10
    else if (scholarship.funding_type === 'TUNJANGAN') matchScore += 6

    // Bonus kesesuaian dengan jalur target / arah karier mahasiswa
    if (
      scholarship.category === 'RISET_KARYA' &&
      (profile.target_track === 'RISET' || profile.target_output_role === 'ACADEMIC_RESEARCHER')
    ) {
      matchScore += 14
    } else if (
      scholarship.category === 'KEPEMIMPINAN_ORGANISASI' &&
      (profile.target_output_role === 'BUSINESS_FOUNDER' || profile.target_track === 'KOMPETISI')
    ) {
      matchScore += 12
    } else if (scholarship.category === 'PRESTASI_AKADEMIK' && profile.state_vector_st.c_acad >= 55) {
      matchScore += 10
    } else if (scholarship.category === 'PERTUKARAN_GLOBAL' && sem >= 4 && sem <= 6) {
      matchScore += 10
    } else {
      matchScore += 6
    }

    reasons.push(`Sesuai dengan posisimu di Semester ${sem} (${profile.study_program}).`)
  }

  const eligibilityBadge: EvaluatedScholarship['eligibilityBadge'] = eligible
    ? 'COCOK_SEKARANG'
    : soonEligible && clusterOk
      ? 'SEGERA_TERBUKA'
      : 'BELUM_MEMENUHI'

  return {
    scholarship,
    eligible,
    eligibilityBadge,
    reasons,
    matchScore: Math.min(100, Math.max(0, Math.round(matchScore))),
  }
}