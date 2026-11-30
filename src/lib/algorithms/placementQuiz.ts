import type {
  DiagnosticSummary,
  KrsPriority,
  LearningStyle,
  MajorCluster,
  SchoolBackground,
  StateVectorSt,
  TargetOutputRole,
  TargetTrack,
} from '../../types/growdent'
import { calibrateInitialStateVector } from './profile'
import { getAxisLabelsForCluster, getDefaultOutputRoleForMajor } from './majorCluster'

export interface PlacementOption {
  id: string
  label: string
  hint?: string
  acadDelta?: number
  pracDelta?: number
  compDelta?: number
  collabDelta?: number
  learningStyle?: LearningStyle
  outputRole?: TargetOutputRole
  targetTrack?: TargetTrack
  krsPriority?: KrsPriority
  correctnessPoints?: number // 0..20 untuk ringkasan penguasaan diagnostik
}

export interface PlacementQuestion {
  id: string
  aspectLabel: string
  prompt: string
  options: PlacementOption[]
}

export interface PlacementEvaluationResult {
  stateVector: StateVectorSt
  learningStyle: LearningStyle
  targetOutputRole: TargetOutputRole
  targetTrack: TargetTrack
  krsPriority: KrsPriority
  summary: DiagnosticSummary
}

const LEARNING_STYLE_QUESTION: PlacementQuestion = {
  id: 'q3_style',
  aspectLabel: 'Cara Belajar Paling Efektif',
  prompt: 'Saat menemui materi kuliah baru yang terasa sulit, cara belajar apa yang paling cepat membuatmu paham?',
  options: [
    {
      id: 'vis',
      label: 'Menonton video penjelasan singkat, diagram alur, atau contoh visual langkah demi langkah',
      learningStyle: 'VISUAL',
      correctnessPoints: 16,
    },
    {
      id: 'kin',
      label: 'Langsung mencoba praktik mandiri, membuat mini proyek, atau membedah studi kasus nyata',
      learningStyle: 'KINESTETIK',
      pracDelta: 4,
      correctnessPoints: 18,
    },
    {
      id: 'read',
      label: 'Membaca modul PDF, buku rujukan, atau merangkum poin penting menjadi catatan sendiri',
      learningStyle: 'READING',
      acadDelta: 4,
      correctnessPoints: 16,
    },
    {
      id: 'aud',
      label: 'Berdiskusi dengan teman, mendengarkan pemaparan, atau menjelaskan ulang materi secara lisan',
      learningStyle: 'AUDITORI',
      collabDelta: 4,
      correctnessPoints: 16,
    },
  ],
}

const COLLAB_PORTFOLIO_QUESTION: PlacementQuestion = {
  id: 'q5_collab',
  aspectLabel: 'Pengalaman Karya & Tim',
  prompt: 'Sejauh mana pengalamanmu dalam membuat proyek portofolio, organisasi, atau tim lomba lintas jurusan?',
  options: [
    {
      id: 'new',
      label: 'Belum pernah sama sekali, masih fokus beradaptasi dengan ritme perkuliahan',
      compDelta: -4,
      collabDelta: -4,
      krsPriority: 'SEIMBANG',
      correctnessPoints: 8,
    },
    {
      id: 'class_team',
      label: 'Pernah mengerjakan tugas kelompok di prodi sendiri, tetapi belum punya portofolio di luar kelas',
      compDelta: 2,
      collabDelta: 4,
      krsPriority: 'SEIMBANG',
      correctnessPoints: 14,
    },
    {
      id: 'active_proj',
      label: 'Sudah punya 1-2 karya atau proyek mandiri/organisasi yang terdokumentasi',
      compDelta: 10,
      collabDelta: 10,
      krsPriority: 'SKILL_LOMBA',
      correctnessPoints: 18,
    },
    {
      id: 'comp_veteran',
      label: 'Pernah ikut kompetisi nasional, PKM/P2MW, atau kolaborasi proyek bersama mahasiswa beda jurusan',
      compDelta: 18,
      collabDelta: 16,
      krsPriority: 'SKILL_LOMBA',
      correctnessPoints: 20,
    },
  ],
}

const CLUSTER_SPECIFIC_QUESTIONS: Record<MajorCluster, PlacementQuestion[]> = {
  KOMPUTASI_IT: [
    {
      id: 'q1_concept',
      aspectLabel: 'Pemahaman Konsep Dasar IT',
      prompt: 'Jika aplikasi web mulai lambat saat membaca ribuan data dari database, langkah teknis paling tepat untuk menyelidikinya pertama kali adalah...',
      options: [
        {
          id: 'a',
          label: 'Memeriksa query database, menambahkan indeks pada kolom pencarian, dan membatasi jumlah data per halaman',
          acadDelta: 12,
          pracDelta: 4,
          correctnessPoints: 20,
        },
        {
          id: 'b',
          label: 'Mengganti warna dan tata letak tombol agar pengguna tidak sadar halaman sedang memuat',
          acadDelta: -4,
          correctnessPoints: 6,
        },
        {
          id: 'c',
          label: 'Menyalin ulang seluruh proyek ke folder baru supaya lebih segar',
          acadDelta: -6,
          correctnessPoints: 4,
        },
        {
          id: 'd',
          label: 'Belum terbiasa dengan konsep query database dan optimasi performa aplikasi',
          acadDelta: -2,
          correctnessPoints: 10,
        },
      ],
    },
    {
      id: 'q2_practice',
      aspectLabel: 'Pengalaman Praktik Ngoding & Sistem',
      prompt: 'Bagaimana pengalaman praktikmu saat ini di bidang pemrograman, data, atau pengembangan produk digital?',
      options: [
        {
          id: 'p0',
          label: 'Baru mulai mengenal logika pemrograman dasar di kelas',
          pracDelta: -6,
          correctnessPoints: 8,
        },
        {
          id: 'p1',
          label: 'Bisa mengerjakan tugas coding dasar, tetapi belum pernah memublikasikan aplikasi atau API online',
          pracDelta: 4,
          correctnessPoints: 14,
        },
        {
          id: 'p2',
          label: 'Sudah pernah membangun aplikasi web/mobile atau analisis data dan menyimpannya di GitHub',
          pracDelta: 14,
          compDelta: 6,
          correctnessPoints: 20,
        },
      ],
    },
    LEARNING_STYLE_QUESTION,
    {
      id: 'q4_career',
      aspectLabel: 'Arah Karier yang Ingin Dituju',
      prompt: 'Setelah lulus atau saat magang nanti, peran mana yang paling ingin kamu tekuni?',
      options: [
        {
          id: 'c_sw',
          label: 'Software Engineer, Full-Stack Developer, atau AI/Data Engineer',
          outputRole: 'SOFTWARE_AI',
          targetTrack: 'KARIER_INDUSTRI',
          correctnessPoints: 20,
        },
        {
          id: 'c_ux',
          label: 'UI/UX Designer, Product Designer, atau Kreator Produk Digital',
          outputRole: 'UIUX_CREATIVE',
          targetTrack: 'KOMPETISI',
          correctnessPoints: 20,
        },
        {
          id: 'c_res',
          label: 'Peneliti AI/Informatika, Penulis Paper Ilmiah, atau Peserta PKM/GEMASTIK',
          outputRole: 'ACADEMIC_RESEARCHER',
          targetTrack: 'RISET',
          correctnessPoints: 20,
        },
        {
          id: 'c_biz',
          label: 'Product Manager atau Founder Startup Teknologi',
          outputRole: 'BUSINESS_FOUNDER',
          targetTrack: 'PKM',
          correctnessPoints: 20,
        },
      ],
    },
    COLLAB_PORTFOLIO_QUESTION,
  ],

  TEKNIK: [
    {
      id: 'q1_concept',
      aspectLabel: 'Pemahaman Dasar Rekayasa',
      prompt: 'Saat hasil pengujian alat, simulasi, atau perhitungan rancangan berbeda jauh dari teori di buku, langkah rekayasa yang paling tepat adalah...',
      options: [
        {
          id: 'a',
          label: 'Memeriksa asumsi perhitungan, melakukan kalibrasi alat/parameter, dan mencatat selisih galat secara terukur',
          acadDelta: 12,
          pracDelta: 4,
          correctnessPoints: 20,
        },
        {
          id: 'b',
          label: 'Mengubah angka hasil pengukuran di laporan agar cocok dengan rumus teori',
          acadDelta: -6,
          correctnessPoints: 4,
        },
        {
          id: 'c',
          label: 'Langsung mengganti seluruh rancangan tanpa mencari tahu sumber galatnya',
          acadDelta: -2,
          correctnessPoints: 8,
        },
        {
          id: 'd',
          label: 'Belum terbiasa melakukan pengujian atau analisis galat di laboratorium/lapangan',
          acadDelta: -2,
          correctnessPoints: 10,
        },
      ],
    },
    {
      id: 'q2_practice',
      aspectLabel: 'Pengalaman Praktik Lab & Rancangan',
      prompt: 'Sejauh mana pengalaman praktikmu menggunakan perangkat lunak teknik, alat ukur, atau pembuatan rancangan fisik?',
      options: [
        {
          id: 'p0',
          label: 'Masih dominan teori di kelas, belum banyak jam terbang praktikum atau simulasi',
          pracDelta: -6,
          correctnessPoints: 8,
        },
        {
          id: 'p1',
          label: 'Sudah terbiasa mengikuti modul praktikum kelas, tetapi belum pernah merancang proyek mandiri dari nol',
          pracDelta: 4,
          correctnessPoints: 14,
        },
        {
          id: 'p2',
          label: 'Sudah pernah merancang, mensimulasikan, atau menguji purwarupa/model teknis secara mandiri',
          pracDelta: 14,
          compDelta: 6,
          correctnessPoints: 20,
        },
      ],
    },
    LEARNING_STYLE_QUESTION,
    {
      id: 'q4_career',
      aspectLabel: 'Arah Karier yang Ingin Dituju',
      prompt: 'Jalur pengembangan karier atau keahlian mana yang paling sesuai dengan rencanamu?',
      options: [
        {
          id: 'c_hw',
          label: 'Engineer Rekayasa, Otomasi/IoT, Infrastruktur, atau Perancang Sistem Teknis',
          outputRole: 'HARDWARE_IOT',
          targetTrack: 'KARIER_INDUSTRI',
          correctnessPoints: 20,
        },
        {
          id: 'c_sw',
          label: 'Software / AI Developer untuk aplikasi industri dan sistem cerdas',
          outputRole: 'SOFTWARE_AI',
          targetTrack: 'KOMPETISI',
          correctnessPoints: 20,
        },
        {
          id: 'c_res',
          label: 'Peneliti Rekayasa, PKM Karsa Cipta, atau Publikasi Ilmiah',
          outputRole: 'ACADEMIC_RESEARCHER',
          targetTrack: 'PKM',
          correctnessPoints: 20,
        },
        {
          id: 'c_edu',
          label: 'Pendidik Vokasi / Instruktur Teknologi & Pengembang Media Ajar',
          outputRole: 'EDUCATOR_EDTECH',
          targetTrack: 'KOMPETISI',
          correctnessPoints: 20,
        },
      ],
    },
    COLLAB_PORTFOLIO_QUESTION,
  ],

  EKONOMI_BISNIS: [
    {
      id: 'q1_concept',
      aspectLabel: 'Pemahaman Dasar Bisnis & Keuangan',
      prompt: 'Sebuah usaha mahasiswa punya omzet naik tiap bulan, tetapi kas selalu habis. Indikator pertama yang paling penting diperiksa adalah...',
      options: [
        {
          id: 'a',
          label: 'Margin kontribusi (harga jual dikurangi HPP), struktur biaya tetap, serta perputaran arus kas masuk dan keluar',
          acadDelta: 12,
          pracDelta: 4,
          correctnessPoints: 20,
        },
        {
          id: 'b',
          label: 'Jumlah pengikut media sosial saja tanpa melihat laporan biaya produksi',
          acadDelta: -6,
          correctnessPoints: 4,
        },
        {
          id: 'c',
          label: 'Menurunkan harga jual lebih murah lagi supaya pesanan makin banyak',
          acadDelta: -4,
          correctnessPoints: 6,
        },
        {
          id: 'd',
          label: 'Belum terbiasa membaca laporan arus kas dan perhitungan titik impas (BEP)',
          acadDelta: -2,
          correctnessPoints: 10,
        },
      ],
    },
    {
      id: 'q2_practice',
      aspectLabel: 'Pengalaman Praktik Analisis & Usaha',
      prompt: 'Bagaimana pengalaman praktikmu dalam menyusun model bisnis, olah data spreadsheet, atau membedah studi kasus perusahaan?',
      options: [
        {
          id: 'p0',
          label: 'Baru mempelajari teori dasar manajemen/ekonomi di perkuliahan',
          pracDelta: -6,
          correctnessPoints: 8,
        },
        {
          id: 'p1',
          label: 'Pernah membuat tugas rencana bisnis atau analisis SWOT sederhana di kelas',
          pracDelta: 4,
          correctnessPoints: 14,
        },
        {
          id: 'p2',
          label: 'Sudah pernah menyusun proyeksi keuangan di Excel/Sheets, riset pelanggan, atau menjalankan usaha nyata',
          pracDelta: 14,
          compDelta: 6,
          correctnessPoints: 20,
        },
      ],
    },
    LEARNING_STYLE_QUESTION,
    {
      id: 'q4_career',
      aspectLabel: 'Arah Karier yang Ingin Dituju',
      prompt: 'Arah karier atau pengembangan diri mana yang paling ingin kamu bangun selama kuliah?',
      options: [
        {
          id: 'c_biz',
          label: 'Business Analyst, Management Trainee, Keuangan Korporat, atau Founder Usaha (P2MW)',
          outputRole: 'BUSINESS_FOUNDER',
          targetTrack: 'KARIER_INDUSTRI',
          correctnessPoints: 20,
        },
        {
          id: 'c_res',
          label: 'Peneliti Ekonomi/Pasar, Analis Kebijakan, atau Peserta Business Case & LKTI',
          outputRole: 'ACADEMIC_RESEARCHER',
          targetTrack: 'KOMPETISI',
          correctnessPoints: 20,
        },
        {
          id: 'c_ux',
          label: 'Brand Strategist, Digital Marketing & Kreator Konten Produk',
          outputRole: 'UIUX_CREATIVE',
          targetTrack: 'KOMPETISI',
          correctnessPoints: 20,
        },
        {
          id: 'c_sw',
          label: 'Data & Business Intelligence (Analitik Data Bisnis Digital)',
          outputRole: 'SOFTWARE_AI',
          targetTrack: 'KARIER_INDUSTRI',
          correctnessPoints: 20,
        },
      ],
    },
    COLLAB_PORTFOLIO_QUESTION,
  ],

  HUMANIORA_PENDIDIKAN: [
    {
      id: 'q1_concept',
      aspectLabel: 'Pemahaman Dasar Riset & Literasi',
      prompt: 'Agar argumen dalam esai ilmiah, penelitian, atau perancangan program edukasi dinilai kuat secara akademik, unsur utama yang wajib ada adalah...',
      options: [
        {
          id: 'a',
          label: 'Rumusan masalah yang jelas, dukungan referensi jurnal/data empiris yang dapat diverifikasi, serta analisis kritis',
          acadDelta: 12,
          pracDelta: 4,
          correctnessPoints: 20,
        },
        {
          id: 'b',
          label: 'Opini pribadi yang panjang dengan bahasa puitis tanpa perlu sitasi sumber',
          acadDelta: -6,
          correctnessPoints: 4,
        },
        {
          id: 'c',
          label: 'Mengutip satu blog populer saja agar proses penulisan selesai lebih cepat',
          acadDelta: -4,
          correctnessPoints: 6,
        },
        {
          id: 'd',
          label: 'Belum terbiasa menyusun sintesis jurnal atau kerangka penulisan ilmiah',
          acadDelta: -2,
          correctnessPoints: 10,
        },
      ],
    },
    {
      id: 'q2_practice',
      aspectLabel: 'Pengalaman Karya Tulis, Media & Lapangan',
      prompt: 'Bagaimana pengalaman praktikmu saat ini dalam menghasilkan karya tulis, media kreatif, atau rancangan pembelajaran?',
      options: [
        {
          id: 'p0',
          label: 'Masih berfokus pada tugas harian kuliah dan belum punya karya portofolio khusus',
          pracDelta: -6,
          correctnessPoints: 8,
        },
        {
          id: 'p1',
          label: 'Pernah menulis makalah terstruktur, artikel populer, atau membuat media presentasi/video dasar',
          pracDelta: 4,
          correctnessPoints: 14,
        },
        {
          id: 'p2',
          label: 'Sudah pernah melakukan riset lapangan/survei, mendesain modul ajar, atau memublikasikan karya kreatif',
          pracDelta: 14,
          compDelta: 6,
          correctnessPoints: 20,
        },
      ],
    },
    LEARNING_STYLE_QUESTION,
    {
      id: 'q4_career',
      aspectLabel: 'Arah Karier yang Ingin Dituju',
      prompt: 'Peran karier atau bidang karya mana yang paling menarik untukmu?',
      options: [
        {
          id: 'c_edu',
          label: 'Pendidik Inovatif, Instructional Designer, atau Pengembang Media EdTech (LIDM)',
          outputRole: 'EDUCATOR_EDTECH',
          targetTrack: 'KOMPETISI',
          correctnessPoints: 20,
        },
        {
          id: 'c_res',
          label: 'Peneliti Sosial-Humaniora, Penulis Jurnal/LKTI, atau Analis Kebijakan Publik',
          outputRole: 'ACADEMIC_RESEARCHER',
          targetTrack: 'RISET',
          correctnessPoints: 20,
        },
        {
          id: 'c_ux',
          label: 'UI/UX Researcher, Desainer Komunikasi Visual, atau Kreator Storytelling Digital',
          outputRole: 'UIUX_CREATIVE',
          targetTrack: 'KARIER_INDUSTRI',
          correctnessPoints: 20,
        },
        {
          id: 'c_biz',
          label: 'Komunikasi Strategis, Public Relations, atau Penggerak Wirausaha Sosial',
          outputRole: 'BUSINESS_FOUNDER',
          targetTrack: 'PKM',
          correctnessPoints: 20,
        },
      ],
    },
    COLLAB_PORTFOLIO_QUESTION,
  ],
}

export function getPlacementQuestionsForCluster(cluster: MajorCluster): PlacementQuestion[] {
  return CLUSTER_SPECIFIC_QUESTIONS[cluster]
}

function clamp(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)))
}

export function evaluatePlacementQuiz(params: {
  cluster: MajorCluster
  studyProgram: string
  activeSemester: number
  schoolBackground: SchoolBackground
  answers: Record<string, string>
  overrideOutputRole?: TargetOutputRole
  overrideKrsPriority?: KrsPriority
}): PlacementEvaluationResult {
  const {
    cluster,
    studyProgram,
    activeSemester,
    schoolBackground,
    answers,
    overrideOutputRole,
    overrideKrsPriority,
  } = params

  const questions = getPlacementQuestionsForCluster(cluster)

  let learningStyle: LearningStyle = 'VISUAL'
  let targetOutputRole: TargetOutputRole = getDefaultOutputRoleForMajor(studyProgram, cluster)
  let targetTrack: TargetTrack = 'KARIER_INDUSTRI'
  let krsPriority: KrsPriority = 'SEIMBANG'

  let acadDelta = 0
  let pracDelta = 0
  let compDelta = 0
  let collabDelta = 0
  let totalPoints = 0
  let answeredCount = 0

  for (const q of questions) {
    const selectedId = answers[q.id]
    const opt = q.options.find((o) => o.id === selectedId)
    if (!opt) continue
    answeredCount += 1

    acadDelta += opt.acadDelta ?? 0
    pracDelta += opt.pracDelta ?? 0
    compDelta += opt.compDelta ?? 0
    collabDelta += opt.collabDelta ?? 0
    totalPoints += opt.correctnessPoints ?? 12

    if (opt.learningStyle) learningStyle = opt.learningStyle
    if (opt.outputRole) targetOutputRole = opt.outputRole
    if (opt.targetTrack) targetTrack = opt.targetTrack
    if (opt.krsPriority) krsPriority = opt.krsPriority
  }

  if (overrideOutputRole) targetOutputRole = overrideOutputRole
  if (overrideKrsPriority) krsPriority = overrideKrsPriority

  const base = calibrateInitialStateVector({
    active_semester: activeSemester,
    school_background: schoolBackground,
    target_track: targetTrack,
    krs_priority: krsPriority,
    study_program: studyProgram,
    major_cluster: cluster,
  })

  const stateVector: StateVectorSt = {
    c_acad: clamp(base.c_acad + acadDelta),
    c_prac: clamp(base.c_prac + pracDelta),
    c_comp: clamp(base.c_comp + compDelta),
    c_collab: clamp(base.c_collab + collabDelta),
  }

  const axisLabels = getAxisLabelsForCluster(cluster)
  const scoredAxes = [
    { label: axisLabels[0].fullLabel, score: stateVector.c_acad },
    { label: axisLabels[1].fullLabel, score: stateVector.c_prac },
    { label: axisLabels[2].fullLabel, score: stateVector.c_comp },
    { label: axisLabels[3].fullLabel, score: stateVector.c_collab },
  ].sort((a, b) => b.score - a.score)

  const scorePercent =
    answeredCount > 0 ? Math.min(100, Math.round((totalPoints / (questions.length * 20)) * 100)) : 50

  return {
    stateVector,
    learningStyle,
    targetOutputRole,
    targetTrack,
    krsPriority,
    summary: {
      completed: answeredCount === questions.length,
      scorePercent,
      strongArea: scoredAxes[0].label,
      focusArea: scoredAxes[scoredAxes.length - 1].label,
      answeredAt: new Date().toISOString(),
    },
  }
}