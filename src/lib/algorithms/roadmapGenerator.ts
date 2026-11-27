import type { StateVectorSt, StudentProfile, TargetOutputRole } from '../../types/growdent'
import {
  formatOutputRoleLabel,
  getAxisLabelsForCluster,
  getDefaultOutputRoleForMajor,
  resolveMajorCluster,
} from './majorCluster'
import type { MicroMission } from './growth'

export interface ActiveKrsContext {
  programName: string
  cluster: string
  dataSource: string
  passedNames: string[]
  plannedNames: string[]
  upcomingCourses: Array<{
    code: string
    name: string
    semester: number
    tags: string[]
  }>
  tags: string[]
}

export interface WeakestAxisInfo {
  axis: keyof StateVectorSt
  code: 'C-acad' | 'C-prac' | 'C-comp' | 'C-collab'
  label: string
  score: number
}

export interface GoalDrivenRoadmapResult {
  targetOutputRole: TargetOutputRole
  roleLabel: string
  weakestAxis: WeakestAxisInfo
  krsContextUsed: boolean
  krsCourseHighlights: string[]
  missions: MicroMission[]
}

const ACTIVE_KRS_CONTEXT_KEY = 'growdent_active_krs_context_v1'

export function readActiveKrsContext(studyProgram: string): ActiveKrsContext | null {
  try {
    const raw = localStorage.getItem(ACTIVE_KRS_CONTEXT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ActiveKrsContext
    if (
      !parsed.programName ||
      parsed.programName.toLowerCase().trim() !== studyProgram.toLowerCase().trim()
    ) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function findWeakestAxis(profile: StudentProfile): WeakestAxisInfo {
  const cluster = resolveMajorCluster(profile.study_program, profile.major_cluster)
  const labels = getAxisLabelsForCluster(cluster)
  const entries: Array<{
    axis: keyof StateVectorSt
    code: 'C-acad' | 'C-prac' | 'C-comp' | 'C-collab'
    label: string
    score: number
  }> = [
    { axis: 'c_acad', code: labels[0].code, label: labels[0].fullLabel, score: profile.state_vector_st.c_acad },
    { axis: 'c_prac', code: labels[1].code, label: labels[1].fullLabel, score: profile.state_vector_st.c_prac },
    { axis: 'c_comp', code: labels[2].code, label: labels[2].fullLabel, score: profile.state_vector_st.c_comp },
    { axis: 'c_collab', code: labels[3].code, label: labels[3].fullLabel, score: profile.state_vector_st.c_collab },
  ]
  entries.sort((a, b) => a.score - b.score)
  return entries[0]
}

const ROLE_MISSION_BANK: Record<TargetOutputRole, MicroMission[]> = {
  SOFTWARE_AI: [
    {
      id: 'role-sw-api-deploy',
      semester_target: 3,
      title: 'Bangun REST API / Web Full-Stack Teruji & Deploy ke Cloud',
      skill_gap_label: 'Celah Tugas Coding Lokal vs Standar Produksi Industri & Hackathon',
      youtube_query: 'tutorial deploy fullstack react api cloudflare pages supabase',
      youtube_query_en: 'fullstack typescript rest api deployment best practices',
      reading_resource_title: 'Cloudflare Pages & Full-Stack Deployment Docs',
      reading_resource_url: 'https://developers.cloudflare.com/pages/',
      kinesthetic_task:
        'Bangun 1 mini aplikasi web atau REST API dengan validasi error dan dokumentasi README lengkap, lalu publikasikan ke GitHub.',
      axis_impact: 'c_prac',
      points: 10,
      origin: 'ROLE_BANK',
    },
    {
      id: 'role-sw-ai-eval',
      semester_target: 4,
      title: 'Eksperimen Pipeline AI / Data & Evaluasi Metrik Nyata',
      skill_gap_label: 'Menutup Celah Demo AI Mentah vs Evaluasi Akurasi & Latensi Terukur',
      youtube_query: 'tutorial machine learning evaluation metrics python scikit learn',
      youtube_query_en: 'llm rag evaluation precision recall latency tutorial',
      reading_resource_title: 'Google AI for Developers Documentation',
      reading_resource_url: 'https://ai.google.dev/gemini-api/docs',
      kinesthetic_task:
        'Uji model ML atau pipeline RAG pada minimal 10 kasus uji nyata, catat metrik akurasi serta latensi pada tabel laporan di repositori publik.',
      axis_impact: 'c_comp',
      points: 10,
      origin: 'ROLE_BANK',
    },
    {
      id: 'role-sw-collab-git',
      semester_target: 5,
      title: 'Kolaborasi Git Workflow (PR & Code Review) bersama Rekan Non-IT',
      skill_gap_label: 'Komunikasi Spesifikasi Teknis dengan Desainer & Strategis Bisnis',
      youtube_query: 'git workflow pull request code review tim developer',
      youtube_query_en: 'github pull request workflow team collaboration tutorial',
      reading_resource_title: 'GitHub Flow Collaborative Guide',
      reading_resource_url: 'https://docs.github.com/en/get-started/using-github/github-flow',
      kinesthetic_task:
        'Susun spesifikasi fitur bersama rekan desain/bisnis dan kelola minimal 2 Pull Request terstruktur untuk persiapan GEMASTIK atau Hackathon.',
      axis_impact: 'c_collab',
      points: 10,
      origin: 'ROLE_BANK',
    },
  ],
  HARDWARE_IOT: [
    {
      id: 'role-hw-sensor-calib',
      semester_target: 3,
      title: 'Akuisisi & Kalibrasi Multi-Sensor (Filter Noise + Log Data)',
      skill_gap_label: 'Celah Simulasi Kelas vs Ketahanan Hardware di Lapangan',
      youtube_query: 'esp32 kalibrasi sensor hx711 mpu6050 filter data',
      youtube_query_en: 'esp32 sensor calibration kalman moving average filter',
      reading_resource_title: 'ESP-IDF Peripheral & Sensor Interfacing Guide',
      reading_resource_url: 'https://docs.espressif.com/projects/esp-idf/en/stable/esp32/',
      kinesthetic_task:
        'Implementasikan pembacaan minimal 2 sensor fisik atau simulasi Wokwi dengan filter derau dan unggah kode serta tabel error kalibrasi ke GitHub.',
      axis_impact: 'c_prac',
      points: 10,
      origin: 'ROLE_BANK',
    },
    {
      id: 'role-hw-pcb-cad',
      semester_target: 5,
      title: 'Desain PCB 2-Layer DFM / Model CAD Siap Purwarupa Lomba',
      skill_gap_label: 'Transisi Breadboard & Sketsa ke Purwarupa Andal Siap Demo Juri',
      youtube_query: 'tutorial desain pcb kicad 2 layer aturan drc pemula',
      youtube_query_en: 'kicad 2 layer pcb layout design rules drc tutorial',
      reading_resource_title: 'KiCad Official Documentation',
      reading_resource_url: 'https://docs.kicad.org/',
      kinesthetic_task:
        'Rancang skematik dan layout PCB 2-layer bebas DRC error (atau model CAD mekanik/struktur) lalu unggah berkas desain ke repositori atau Google Drive.',
      axis_impact: 'c_comp',
      points: 12,
      origin: 'ROLE_BANK',
    },
    {
      id: 'role-hw-team-demo',
      semester_target: 5,
      title: 'Integrasi Sistem Fisik ke Dashboard Web/Mobile Lintas Prodi',
      skill_gap_label: 'Sinergi Engineer Hardware dengan Tim Software & Riset',
      youtube_query: 'esp32 kirim data ke dashboard web realtime mqtt http',
      youtube_query_en: 'esp32 telemetry dashboard http mqtt architecture',
      reading_resource_title: 'Pedoman Pembelajaran Luar Kampus & Rekognisi UNY',
      reading_resource_url: 'https://akademik.uny.ac.id/id/pembelajaran-luar-kampus-dan-rekognisi',
      kinesthetic_task:
        'Dokumentasikan protokol komunikasi perangkat ke antarmuka pengguna bersama minimal 1 rekan beda program studi.',
      axis_impact: 'c_collab',
      points: 10,
      origin: 'ROLE_BANK',
    },
  ],
  UIUX_CREATIVE: [
    {
      id: 'role-ux-design-token',
      semester_target: 3,
      title: 'Bangun Design System Token & Komponen Responsif di Figma',
      skill_gap_label: 'Celah Desain Poster Statis vs Sistem Desain Produk Digital',
      youtube_query: 'tutorial figma variables design system token pemula',
      youtube_query_en: 'figma design tokens variables component library tutorial',
      reading_resource_title: 'W3C Web Content Accessibility Guidelines (WCAG) Overview',
      reading_resource_url: 'https://www.w3.org/WAI/standards-guidelines/wcag/',
      kinesthetic_task:
        'Buat variabel warna (lolos kontras AA >= 4.5:1), skala tipografi, dan 6 komponen interaktif di Figma lalu bagikan tautan publiknya.',
      axis_impact: 'c_prac',
      points: 10,
      origin: 'ROLE_BANK',
    },
    {
      id: 'role-ux-usability',
      semester_target: 4,
      title: 'Usability Testing 5 Responden & Iterasi Prototipe Berbasis Bukti',
      skill_gap_label: 'Menutup Celah Asumsi Estetika vs Validasi Kemudahan Pengguna',
      youtube_query: 'cara melakukan usability testing figma sus score indonesia',
      youtube_query_en: 'how to run usability testing 5 users ux case study',
      reading_resource_title: 'Nielsen Norman Group: Why You Only Need to Test with 5 Users',
      reading_resource_url: 'https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/',
      kinesthetic_task:
        'Uji prototipe kepada 5 responden, ukur tingkat penyelesaian tugas (task completion rate), lalu dokumentasikan perbaikan sebelum-sesudah.',
      axis_impact: 'c_comp',
      points: 10,
      origin: 'ROLE_BANK',
    },
    {
      id: 'role-ux-handoff',
      semester_target: 5,
      title: 'Design-to-Dev Handoff & Storytelling Presentasi Lomba UX / LIDM',
      skill_gap_label: 'Kolaborasi Kreator Visual bersama Developer dan Peneliti',
      youtube_query: 'cara design handoff figma ke developer tim produk',
      youtube_query_en: 'figma developer handoff best practices ux portfolio',
      reading_resource_title: 'Assertion-Evidence Presentation Design Guide',
      reading_resource_url: 'https://www.assertion-evidence.com/',
      kinesthetic_task:
        'Susun dokumen spesifikasi status komponen (Empty, Loading, Error) dan dek studi kasus 8 slide bersama rekan tim lintas jurusan.',
      axis_impact: 'c_collab',
      points: 10,
      origin: 'ROLE_BANK',
    },
  ],
  BUSINESS_FOUNDER: [
    {
      id: 'role-biz-unit-econ',
      semester_target: 3,
      title: 'Pemodelan Keuangan 3-Statement, Unit Economics & Sensitivitas BEP',
      skill_gap_label: 'Celah Teori Manajemen Kelas vs Ketajaman Finansial Juri Bisnis',
      youtube_query: 'cara hitung unit economics bep proyeksi keuangan excel',
      youtube_query_en: 'startup unit economics financial model spreadsheet tutorial',
      reading_resource_title: 'Panduan Pengembangan Kurikulum & MBKM UNY',
      reading_resource_url: 'https://akademik.uny.ac.id/id/kurikulum-uny-2025',
      kinesthetic_task:
        'Susun proyeksi arus kas 12 bulan (HPP, margin kontribusi, CAC/LTV, dan titik impas) untuk 1 studi kasus usaha di Google Sheets publik.',
      axis_impact: 'c_prac',
      points: 10,
      origin: 'ROLE_BANK',
    },
    {
      id: 'role-biz-case-mece',
      semester_target: 4,
      title: 'Bedah Business Case Nasional: Issue Tree MECE & Go-to-Market',
      skill_gap_label: 'Struktur Argumentasi Strategis Terukur untuk Business Case & P2MW',
      youtube_query: 'cara mengerjakan business case competition mece framework',
      youtube_query_en: 'business case competition mece issue tree deck structure',
      reading_resource_title: 'Assertion-Evidence Strategic Deck Structure',
      reading_resource_url: 'https://www.assertion-evidence.com/',
      kinesthetic_task:
        'Buat dek rekomendasi strategis 10 slide berbasis data finansial dan analisis risiko untuk 1 kasus perusahaan terbuka atau proposal P2MW.',
      axis_impact: 'c_comp',
      points: 10,
      origin: 'ROLE_BANK',
    },
    {
      id: 'role-biz-customer-pitch',
      semester_target: 5,
      title: 'Customer Discovery (15 Responden) & Pitch Lintas Fakultas',
      skill_gap_label: 'Validasi Permintaan Nyata dan Sinergi Tim Produk-Bisnis',
      youtube_query: 'cara validasi ide bisnis customer discovery wawancara pengguna',
      youtube_query_en: 'the mom test customer discovery interview startup validation',
      reading_resource_title: 'Pedoman Pembelajaran Luar Kampus & Rekognisi UNY',
      reading_resource_url: 'https://akademik.uny.ac.id/id/pembelajaran-luar-kampus-dan-rekognisi',
      kinesthetic_task:
        'Wawancarai 15 calon pelanggan, rangkum kesediaan membayar (willingness-to-pay), dan susun pitch deck bersama minimal 1 rekan beda prodi.',
      axis_impact: 'c_collab',
      points: 10,
      origin: 'ROLE_BANK',
    },
  ],
  ACADEMIC_RESEARCHER: [
    {
      id: 'role-res-lit-matrix',
      semester_target: 2,
      title: 'Matriks Sintesis 10 Artikel Jurnal & Manajemen Sitasi Zotero',
      skill_gap_label: 'Celah Esai Opini vs Tinjauan Pustaka Berbasis Bukti Ilmiah',
      youtube_query: 'cara membuat literature review matrix dan sitasi zotero',
      youtube_query_en: 'how to create literature review synthesis matrix zotero',
      reading_resource_title: 'Zotero Official Documentation & Citation Guide',
      reading_resource_url: 'https://www.zotero.org/support/',
      kinesthetic_task:
        'Bangun tabel sintesis 10 artikel terbitan 5 tahun terakhir (metode, temuan, gap penelitian) lengkap dengan daftar pustaka APA/IEEE.',
      axis_impact: 'c_acad',
      points: 10,
      origin: 'ROLE_BANK',
    },
    {
      id: 'role-res-data-analysis',
      semester_target: 4,
      title: 'Olah Data Empiris (Statistika Dasar / Coding Kualitatif) untuk LKTI',
      skill_gap_label: 'Menutup Celah Gagasan Konseptual Tanpa Pengujian Data',
      youtube_query: 'tutorial uji validitas reliabilitas kuesioner dan olah data penelitian',
      youtube_query_en: 'quantitative qualitative research data analysis spss r tutorial',
      reading_resource_title: 'Panduan Kurikulum & Evaluasi UNY 2025',
      reading_resource_url: 'https://akademik.uny.ac.id/id/kurikulum-uny-2025',
      kinesthetic_task:
        'Kumpulkan minimal 20 data responden atau sampel teks, olah secara deskriptif/kualitatif, dan visualisasikan 3 grafik temuan utama.',
      axis_impact: 'c_prac',
      points: 10,
      origin: 'ROLE_BANK',
    },
    {
      id: 'role-res-imrad-pkm',
      semester_target: 5,
      title: 'Drafting Naskah IMRaD (SINTA / PKM / LKTI) Lintas Disiplin',
      skill_gap_label: 'Standar Penulisan Publikasi Ilmiah & Kolaborasi Multidisiplin',
      youtube_query: 'cara menulis artikel jurnal sinta struktur imrad dan lolos pkm',
      youtube_query_en: 'how to write imrad academic research paper structure',
      reading_resource_title: 'Portal Resmi SIMBELMAWA Kemdiktisaintek',
      reading_resource_url: 'https://simbelmawa.kemdikbud.go.id',
      kinesthetic_task:
        'Susun draf naskah IMRaD (Abstrak, Pendahuluan, Metode, Hasil) atau proposal PKM bersama minimal 1 rekan lintas program studi.',
      axis_impact: 'c_comp',
      points: 12,
      origin: 'ROLE_BANK',
    },
  ],
  EDUCATOR_EDTECH: [
    {
      id: 'role-edu-blueprint',
      semester_target: 3,
      title: 'Perancangan Modul Ajar Interaktif & Rubrik Asesmen Autentik',
      skill_gap_label: 'Celah Materi Konvensional vs Pembelajaran Aktif Berbasis Proyek',
      youtube_query: 'cara menyusun rubrik asesmen autentik dan media pembelajaran interaktif',
      youtube_query_en: 'instructional design rubric authentic assessment active learning',
      reading_resource_title: 'Panduan Pengembangan Kurikulum OBE UNY 2025',
      reading_resource_url: 'https://akademik.uny.ac.id/id/kurikulum-uny-2025',
      kinesthetic_task:
        'Susun rancangan 1 modul ajar interaktif lengkap dengan capaian belajar terukur dan rubrik evaluasi berbasis bukti.',
      axis_impact: 'c_prac',
      points: 10,
      origin: 'ROLE_BANK',
    },
    {
      id: 'role-edu-lidm-proto',
      semester_target: 4,
      title: 'Prototipe Media Edukasi Digital / Video Microlearning (Siap LIDM)',
      skill_gap_label: 'Transformasi Gagasan Pedagogis Menjadi Produk Digital Teruji',
      youtube_query: 'tips lolos finalis lidm inovasi pembelajaran digital puspresnas',
      youtube_query_en: 'interactive microlearning edtech prototype storyboard tutorial',
      reading_resource_title: 'Pedoman Pembelajaran Luar Kampus & Rekognisi UNY',
      reading_resource_url: 'https://akademik.uny.ac.id/id/pembelajaran-luar-kampus-dan-rekognisi',
      kinesthetic_task:
        'Buat storyboard dan prototipe media belajar digital atau video edukasi 3 menit, lalu dokumentasikan uji coba terbatas pada 5 peserta.',
      axis_impact: 'c_comp',
      points: 12,
      origin: 'ROLE_BANK',
    },
    {
      id: 'role-edu-collab-dev',
      semester_target: 5,
      title: 'Kolaborasi Pedagogi-Desain-Teknologi untuk Produk EdTech',
      skill_gap_label: 'Menjembatani Kebutuhan Belajar dengan Implementasi Teknis Tim',
      youtube_query: 'kolaborasi pengembangan aplikasi edtech tim lintas jurusan',
      youtube_query_en: 'edtech product design collaboration educator developer',
      reading_resource_title: 'Assertion-Evidence Presentation Design Guide',
      reading_resource_url: 'https://www.assertion-evidence.com/',
      kinesthetic_task:
        'Susun dokumen alur pengguna (user flow) dan skenario evaluasi dampak belajar bersama rekan dari prodi teknologi atau desain.',
      axis_impact: 'c_collab',
      points: 10,
      origin: 'ROLE_BANK',
    },
  ],
}

export function generateGoalDrivenRoadmap(params: {
  profile: StudentProfile
  krsContext: ActiveKrsContext | null
}): GoalDrivenRoadmapResult {
  const { profile, krsContext } = params
  const cluster = resolveMajorCluster(profile.study_program, profile.major_cluster)
  const targetOutputRole =
    profile.target_output_role ?? getDefaultOutputRoleForMajor(profile.study_program, cluster)
  const roleLabel = formatOutputRoleLabel(targetOutputRole)
  const weakestAxis = findWeakestAxis(profile)

  const missions: MicroMission[] = []
  const krsCourseHighlights: string[] = []

  // 1. Misi Kontekstual Berbasis Gap Mata Kuliah Asli di Smart KRS (termasuk BYOC prodi apa pun)
  if (krsContext && krsContext.upcomingCourses.length > 0) {
    const focusCourse = krsContext.upcomingCourses[0]
    krsCourseHighlights.push(`${focusCourse.code} ${focusCourse.name}`)

    const secondaryCourse = krsContext.upcomingCourses[1]
    if (secondaryCourse) {
      krsCourseHighlights.push(`${secondaryCourse.code} ${secondaryCourse.name}`)
    }

    const cleanName = focusCourse.name.replace(/&/g, 'dan')
    missions.push({
      id: `krs-gap-${focusCourse.code.toLowerCase()}`,
      semester_target: focusCourse.semester,
      title: `Jembatan Praktik KRS (${focusCourse.code}): Mini-Proyek ${focusCourse.name}`,
      skill_gap_label: `Sinkronisasi Mata Kuliah Aktif ${profile.study_program} -> Target ${roleLabel}`,
      youtube_query: `tutorial praktik ${cleanName}`,
      youtube_query_en: `${cleanName} practical project tutorial`,
      reading_resource_title: `Referensi & Standar Akademik (${profile.study_program})`,
      reading_resource_url: 'https://akademik.uny.ac.id/id/kurikulum-uny-2025',
      kinesthetic_task: `Pilih 1 studi kasus nyata yang relevan dengan "${focusCourse.name}" (${focusCourse.code}) dan selesaikan keluaran praktis sesuai peran ${roleLabel}${
        secondaryCourse ? ` (hubungkan juga dengan konsep ${secondaryCourse.name})` : ''
      }. Unggah tautan hasil karya beserta refleksi pembelajarannya.`,
      axis_impact: weakestAxis.axis,
      points: 10,
      origin: 'KRS_GAP',
      priority_reason: `Menutup gap mata kuliah KRS (${focusCourse.code}) sekaligus mendongkrak sumbu terlemah ${weakestAxis.code} (${weakestAxis.score}/100).`,
    })
  }

  // 2. Misi Inti dari Bank Peran Target (Role-Driven)
  const roleMissions = ROLE_MISSION_BANK[targetOutputRole].map((m) => {
    const boostsWeakest = m.axis_impact === weakestAxis.axis
    return {
      ...m,
      priority_reason: boostsWeakest
        ? `Prioritas sumbu terlemah Anda: ${weakestAxis.code} (${weakestAxis.score}/100 · ${weakestAxis.label}).`
        : undefined,
    }
  })

  // Urutkan agar misi KRS-Gap di posisi #1, diikuti misi yang langsung menaikkan sumbu terlemah
  roleMissions.sort((a, b) => {
    const aWeak = a.axis_impact === weakestAxis.axis ? 1 : 0
    const bWeak = b.axis_impact === weakestAxis.axis ? 1 : 0
    return bWeak - aWeak
  })

  missions.push(...roleMissions)

  return {
    targetOutputRole,
    roleLabel,
    weakestAxis,
    krsContextUsed: Boolean(krsContext && krsContext.upcomingCourses.length > 0),
    krsCourseHighlights,
    missions,
  }
}