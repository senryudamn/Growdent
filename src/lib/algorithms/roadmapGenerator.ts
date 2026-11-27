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
  isByocSynthesized: boolean
  krsCourseHighlights: string[]
  missions: MicroMission[]
}

const ACTIVE_KRS_CONTEXT_KEY = 'growdent_active_krs_context_v1'

const ELEKTRO_MEKATRONIKA_HINTS = [
  'mekatronika',
  'elektro',
  'elektronika',
  'robotika',
  'otomasi',
  'instrumentasi',
  'kendali',
  'telkom',
  'telekomunikasi',
]

const EN_TOPIC_HINTS: Array<[RegExp, string]> = [
  [/\bteknik sipil\b/gi, 'civil engineering'],
  [/\bteknik mesin\b/gi, 'mechanical engineering'],
  [/\bteknik elektro\b/gi, 'electrical engineering'],
  [/\bteknik industri\b/gi, 'industrial engineering'],
  [/\bteknik mekatronika\b/gi, 'mechatronics engineering'],
  [/\bteknik informatika\b/gi, 'computer science'],
  [/\bteknologi informasi\b/gi, 'information technology'],
  [/\bkajian teks\b/gi, 'text analysis'],
  [/\bwacana kritis\b/gi, 'critical discourse analysis'],
  [/\bwacana\b/gi, 'discourse analysis'],
  [/\bbahasa\b/gi, 'linguistics'],
  [/\bsastra\b/gi, 'literature'],
  [/\bkebudayaan\b/gi, 'cultural studies'],
  [/\bpenulisan akademik\b/gi, 'academic writing'],
  [/\bpenulisan esai ilmiah\b/gi, 'academic essay writing'],
  [/\bliterasi kritis\b/gi, 'critical literacy'],
  [/\bmetodologi penelitian\b/gi, 'research methodology'],
  [/\bstatis tak tentu\b/gi, 'statically indeterminate'],
  [/\banalisis struktur\b/gi, 'structural analysis'],
  [/\bmekanika tanah\b/gi, 'soil mechanics'],
  [/\bmekanika bahan\b/gi, 'mechanics of materials'],
  [/\bmekanika teknik\b/gi, 'engineering mechanics'],
  [/\bbeton bertulang\b/gi, 'reinforced concrete design'],
  [/\brekayasa pondasi\b/gi, 'foundation engineering'],
  [/\bhidrolika\b/gi, 'hydraulics engineering'],
  [/\bmanajemen proyek konstruksi\b/gi, 'construction project management'],
  [/\bmanajemen keuangan\b/gi, 'financial management'],
  [/\bmanajemen pemasaran\b/gi, 'marketing management'],
  [/\bmanajemen operasional\b/gi, 'operations management'],
  [/\bmanajemen risiko\b/gi, 'risk management'],
  [/\bmanajemen\b/gi, 'management'],
  [/\bakuntansi biaya\b/gi, 'cost accounting'],
  [/\bakuntansi\b/gi, 'accounting'],
  [/\bekonomi mikro\b/gi, 'microeconomics'],
  [/\bekonomi makro\b/gi, 'macroeconomics'],
  [/\bekonomi\b/gi, 'economics'],
  [/\bstatistika bisnis\b/gi, 'business statistics'],
  [/\bstatistika\b/gi, 'statistics'],
  [/\briset pemasaran\b/gi, 'marketing research'],
  [/\bperilaku konsumen\b/gi, 'consumer behavior'],
  [/\bkewirausahaan\b/gi, 'entrepreneurship'],
  [/\bstudi kelayakan bisnis\b/gi, 'business feasibility study'],
  [/\bbisnis\b/gi, 'business'],
  [/\bbasis data\b/gi, 'database sql'],
  [/\bstruktur data\b/gi, 'data structures'],
  [/\balgoritma\b/gi, 'algorithms'],
  [/\bpemrograman\b/gi, 'programming'],
  [/\bkecerdasan buatan\b/gi, 'artificial intelligence'],
  [/\brekayasa perangkat lunak\b/gi, 'software engineering'],
  [/\bjaringan komputer\b/gi, 'computer networks'],
  [/\bkeamanan informasi\b/gi, 'information security'],
  [/\brangkaian listrik\b/gi, 'electric circuits'],
  [/\belektronika\b/gi, 'electronics'],
  [/\bsistem kendali\b/gi, 'control systems'],
  [/\bmikrokontroler\b/gi, 'microcontroller'],
  [/\botomasi industri\b/gi, 'industrial automation plc'],
  [/\bsistem tertanam\b/gi, 'embedded systems'],
  [/\bpendidikan\b/gi, 'education'],
  [/\bpsikologi sosial\b/gi, 'social psychology'],
  [/\bsosiologi\b/gi, 'sociology'],
  [/\bkomunikasi\b/gi, 'communication'],
  [/\bperancangan\b/gi, 'design'],
  [/\bpemodelan\b/gi, 'modeling'],
  [/\banalisis\b/gi, 'analysis'],
  [/\bpraktikum\b/gi, 'lab'],
  [/\bpraktik\b/gi, 'practical'],
  [/\bdasar\b/gi, 'fundamentals'],
  [/\bpengantar\b/gi, 'introduction'],
  [/\blanjutan\b/gi, 'advanced'],
  [/\b(dan|untuk|di|pada|tentang)\b/gi, ''],
]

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
    {
      axis: 'c_acad',
      code: labels[0].code,
      label: labels[0].fullLabel,
      score: profile.state_vector_st.c_acad,
    },
    {
      axis: 'c_prac',
      code: labels[1].code,
      label: labels[1].fullLabel,
      score: profile.state_vector_st.c_prac,
    },
    {
      axis: 'c_comp',
      code: labels[2].code,
      label: labels[2].fullLabel,
      score: profile.state_vector_st.c_comp,
    },
    {
      axis: 'c_collab',
      code: labels[3].code,
      label: labels[3].fullLabel,
      score: profile.state_vector_st.c_collab,
    },
  ]
  entries.sort((a, b) => a.score - b.score)
  return entries[0]
}

function isElektroOrMekatronikaMajor(studyProgram: string): boolean {
  const lower = studyProgram.toLowerCase()
  return ELEKTRO_MEKATRONIKA_HINTS.some((kw) => lower.includes(kw))
}

function cleanQueryPhrase(text: string): string {
  return text
    .replace(/&/g, 'dan')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function toEnglishQueryHint(indonesianText: string, suffix = 'tutorial'): string {
  let text = cleanQueryPhrase(indonesianText)
  for (const [pattern, replacement] of EN_TOPIC_HINTS) {
    text = text.replace(pattern, replacement)
  }

  const seen = new Set<string>()
  const coreTokens: string[] = []
  for (const tok of text.split(/\s+/).filter(Boolean)) {
    const key = tok.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    coreTokens.push(tok)
    if (coreTokens.length >= 6) break
  }

  const suffixTokens = suffix
    .split(/\s+/)
    .filter((tok) => tok && !seen.has(tok.toLowerCase()))

  return [...coreTokens, ...suffixTokens].join(' ').trim()
}

function buildDomainAppliedEngineeringMissions(
  studyProgram: string,
  activeSemester: number,
): MicroMission[] {
  const cleanMajor = cleanQueryPhrase(studyProgram.replace(/^s1\s+/i, ''))
  return [
    {
      id: 'role-eng-sim-calc',
      semester_target: Math.min(8, Math.max(2, activeSemester)),
      title: `Pemodelan Teknis & Validasi Perhitungan Inti (${studyProgram})`,
      skill_gap_label: `Celah Soal Teori Kelas vs Pemodelan Standar Industri ${cleanMajor}`,
      youtube_query: `tutorial pemodelan simulasi analisis ${cleanMajor}`,
      youtube_query_en: toEnglishQueryHint(cleanMajor, 'analysis simulation tutorial'),
      reading_resource_title: 'Panduan Pengembangan Kurikulum OBE UNY 2025',
      reading_resource_url: 'https://akademik.uny.ac.id/id/kurikulum-uny-2025',
      kinesthetic_task: `Susun 1 lembar kerja pemodelan/perhitungan teknis sesuai standar ${studyProgram} lengkap dengan uji sensitivitas parameter, lalu unggah tautan dokumentasinya.`,
      axis_impact: 'c_prac',
      points: 10,
      origin: 'ROLE_BANK',
    },
    {
      id: 'role-eng-design-comp',
      semester_target: Math.min(8, Math.max(3, activeSemester + 1)),
      title: `Studi Kasus Rancangan & Karya Lomba Nasional (${studyProgram})`,
      skill_gap_label: 'Transisi Tugas Mata Kuliah Menjadi Portofolio Kompetisi Terukur',
      youtube_query: `cara menyusun karya lomba inovasi nasional ${cleanMajor}`,
      youtube_query_en: toEnglishQueryHint(cleanMajor, 'design case study'),
      reading_resource_title: 'Portal Resmi SIMBELMAWA Kemdiktisaintek',
      reading_resource_url: 'https://simbelmawa.kemdikbud.go.id',
      kinesthetic_task: `Rancang 1 solusi terapan khas ${studyProgram} yang siap diajukan ke kompetisi nasional atau PKM lengkap dengan analisis biaya, standar keselamatan, dan metrik kinerja.`,
      axis_impact: 'c_comp',
      points: 12,
      origin: 'ROLE_BANK',
    },
    {
      id: 'role-eng-cross-collab',
      semester_target: Math.min(8, Math.max(4, activeSemester + 1)),
      title: `Kolaborasi Multidisiplin: Integrasi ${studyProgram} dengan Tim Lintas Fakultas`,
      skill_gap_label: 'Komunikasi Spesifikasi Teknis dengan Tim Bisnis, Desain & TI',
      youtube_query: `cara presentasi pitch deck proyek rekayasa dan pkm lintas jurusan`,
      youtube_query_en: 'engineering multidisciplinary capstone pitch deck structure',
      reading_resource_title: 'Pedoman Pembelajaran Luar Kampus & Rekognisi UNY',
      reading_resource_url: 'https://akademik.uny.ac.id/id/pembelajaran-luar-kampus-dan-rekognisi',
      kinesthetic_task: `Susun dokumen kolaborasi proyek (pembagian peran, jadwal kerja, dan ringkasan dampak proyek ${studyProgram}) bersama minimal 1 mahasiswa beda program studi.`,
      axis_impact: 'c_collab',
      points: 10,
      origin: 'ROLE_BANK',
    },
  ]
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
        'Rancang skematik dan layout PCB 2-layer bebas DRC error (atau model CAD mekanik) lalu unggah berkas desain ke repositori atau Google Drive.',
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

function synthesizeFullByocMissions(params: {
  profile: StudentProfile
  krsContext: ActiveKrsContext
  weakestAxis: WeakestAxisInfo
  roleLabel: string
}): MicroMission[] {
  const { profile, krsContext, weakestAxis, roleLabel } = params
  const courses = krsContext.upcomingCourses
  const c1 = courses[0]
  const c2 = courses[1] ?? c1
  const c3 = courses[2]
  const cleanMajor = cleanQueryPhrase(profile.study_program.replace(/^s1\s+/i, ''))

  const secondaryAxes: Array<keyof StateVectorSt> = ['c_prac', 'c_comp', 'c_acad', 'c_collab'].filter(
    (ax) => ax !== weakestAxis.axis,
  ) as Array<keyof StateVectorSt>

  const c1Clean = cleanQueryPhrase(c1.name)
  const c2Clean = cleanQueryPhrase(c2.name)
  const c3Clean = c3 ? cleanQueryPhrase(c3.name) : cleanMajor

  return [
    {
      id: `byoc-m1-${c1.code.toLowerCase()}`,
      semester_target: c1.semester,
      title: `Jembatan Praktik KRS (${c1.code}): Mini-Proyek ${c1.name}`,
      skill_gap_label: `Sinkronisasi Kurikulum BYOC ${profile.study_program} -> ${roleLabel}`,
      youtube_query: `tutorial praktik ${c1Clean} ${cleanMajor}`,
      youtube_query_en: toEnglishQueryHint(c1Clean, 'tutorial'),
      reading_resource_title: `Standar Kompetensi & Kurikulum OBE (${profile.study_program})`,
      reading_resource_url: 'https://akademik.uny.ac.id/id/kurikulum-uny-2025',
      kinesthetic_task: `Pilih 1 studi kasus nyata pada mata kuliah "${c1.name}" (${c1.code}), kerjakan simulasi/analisis teknisnya, lalu unggah tautan hasil kerja beserta refleksi kendala yang diselesaikan.`,
      axis_impact: weakestAxis.axis,
      points: 10,
      origin: 'KRS_GAP',
      priority_reason: `Prioritas utama: menutup gap mata kuliah BYOC (${c1.code}) sekaligus mendongkrak sumbu terlemah ${weakestAxis.code} (${weakestAxis.score}/100).`,
    },
    {
      id: `byoc-m2-${c2.code.toLowerCase()}`,
      semester_target: c2.semester,
      title: `Pendalaman Kasus & Karya Lomba (${c2.code}): ${c2.name}`,
      skill_gap_label: `Transformasi Materi ${c2.code} ke Portofolio Kompetisi / PKM`,
      youtube_query: `studi kasus penerapan ${c2Clean} ${cleanMajor}`,
      youtube_query_en: toEnglishQueryHint(c2Clean, 'case study'),
      reading_resource_title: 'Portal Resmi SIMBELMAWA Kemdiktisaintek',
      reading_resource_url: 'https://simbelmawa.kemdikbud.go.id',
      kinesthetic_task: `Kembangkan rancangan terapan atau analisis komparatif berbasis "${c2.name}" (${c2.code}) yang menjawab 1 masalah nyata di lapangan, lengkap dengan metrik evaluasi atau estimasi kelayakan.`,
      axis_impact: secondaryAxes[0],
      points: 10,
      origin: 'KRS_GAP',
      priority_reason: `Disintesis dari mata kuliah BYOC semester ${c2.semester} agar relevan dengan prodi ${profile.study_program}.`,
    },
    {
      id: `byoc-m3-${c3 ? c3.code.toLowerCase() : 'validasi'}`,
      semester_target: c3 ? c3.semester : Math.min(8, profile.active_semester + 1),
      title: c3
        ? `Validasi Standar & Metodologi (${c3.code}): ${c3.name}`
        : `Validasi Standar Teknis & Tinjauan Pustaka (${profile.study_program})`,
      skill_gap_label: `Menutup Celah Teori Kelas vs Standar Profesional & Riset ${cleanMajor}`,
      youtube_query: `metodologi analisis dan standar ${c3Clean} ${cleanMajor}`,
      youtube_query_en: toEnglishQueryHint(c3Clean, 'methodology guide'),
      reading_resource_title: 'Panduan Penulisan Ilmiah & Sitasi Zotero',
      reading_resource_url: 'https://www.zotero.org/support/',
      kinesthetic_task: c3
        ? `Susun lembar verifikasi standar/metode dan rangkuman 5 referensi ilmiah terkini yang mendukung "${c3.name}" (${c3.code}) di dokumen publik.`
        : `Rangkum 5 referensi standar industri atau jurnal terkini di bidang ${profile.study_program} dalam matriks perbandingan terstruktur.`,
      axis_impact: secondaryAxes[1],
      points: 10,
      origin: 'KRS_GAP',
    },
    {
      id: `byoc-m4-collab-${c1.code.toLowerCase()}`,
      semester_target: Math.min(8, profile.active_semester + 1),
      title: `Kolaborasi Lintas Fakultas: Integrasi ${c1.name} dalam Tim Lomba`,
      skill_gap_label: `Sinergi Keahlian ${profile.study_program} (${roleLabel}) dengan Rekan Beda Prodi`,
      youtube_query: `cara membuat pitch deck lomba nasional dan pkm tim lintas jurusan`,
      youtube_query_en: 'cross functional student competition pitch deck assertion evidence',
      reading_resource_title: 'Assertion-Evidence Presentation Design Guide',
      reading_resource_url: 'https://www.assertion-evidence.com/',
      kinesthetic_task: `Susun proposal ringkas atau pitch deck 8 slide yang memadukan kontribusi ${profile.study_program} (berbasis ${c1.code}${
        c2.code !== c1.code ? ` & ${c2.code}` : ''
      }) bersama minimal 1 rekan dari fakultas berbeda.`,
      axis_impact: secondaryAxes[2],
      points: 10,
      origin: 'KRS_GAP',
    },
  ]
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

  const hasUpcomingKrs = Boolean(krsContext && krsContext.upcomingCourses.length > 0)
  const isCustomByoc = Boolean(krsContext && krsContext.dataSource.startsWith('BYOC_'))
  const krsCourseHighlights = (krsContext?.upcomingCourses ?? [])
    .slice(0, 3)
    .map((c) => `${c.code} ${c.name}`)

  // Jalur 1: Jika mahasiswa sudah mengimpor kurikulum BYOC sendiri, seluruh 4 misi (#1-#4) disintesis penuh dari BYOC + Prodi + Sumbu Terlemah
  if (isCustomByoc && hasUpcomingKrs && krsContext) {
    const byocMissions = synthesizeFullByocMissions({
      profile,
      krsContext,
      weakestAxis,
      roleLabel,
    })
    return {
      targetOutputRole,
      roleLabel,
      weakestAxis,
      krsContextUsed: true,
      isByocSynthesized: true,
      krsCourseHighlights,
      missions: byocMissions,
    }
  }

  // Jalur 2: Preset prodi -> Misi #1 dari gap KRS aktif + Misi #2-#4 dari bank peran (anti-bocor PCB/ESP32 untuk teknik non-elektro)
  const missions: MicroMission[] = []
  if (hasUpcomingKrs && krsContext) {
    const focusCourse = krsContext.upcomingCourses[0]
    const secondaryCourse = krsContext.upcomingCourses[1]
    const cleanName = cleanQueryPhrase(focusCourse.name)
    missions.push({
      id: `krs-gap-${focusCourse.code.toLowerCase()}`,
      semester_target: focusCourse.semester,
      title: `Jembatan Praktik KRS (${focusCourse.code}): Mini-Proyek ${focusCourse.name}`,
      skill_gap_label: `Sinkronisasi Mata Kuliah Aktif ${profile.study_program} -> Target ${roleLabel}`,
      youtube_query: `tutorial praktik ${cleanName}`,
      youtube_query_en: toEnglishQueryHint(cleanName, 'tutorial'),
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

  const baseRoleBank =
    targetOutputRole === 'HARDWARE_IOT' && !isElektroOrMekatronikaMajor(profile.study_program)
      ? buildDomainAppliedEngineeringMissions(profile.study_program, profile.active_semester)
      : ROLE_MISSION_BANK[targetOutputRole]

  const roleMissions = baseRoleBank.map((m) => {
    const boostsWeakest = m.axis_impact === weakestAxis.axis
    return {
      ...m,
      priority_reason: boostsWeakest
        ? `Prioritas sumbu terlemah Anda: ${weakestAxis.code} (${weakestAxis.score}/100 · ${weakestAxis.label}).`
        : undefined,
    }
  })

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
    krsContextUsed: hasUpcomingKrs,
    isByocSynthesized: false,
    krsCourseHighlights,
    missions,
  }
}