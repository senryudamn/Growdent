import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  ExternalLink,
  ShieldCheck,
  Trophy,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import {
  LiquidAmbientBackdrop,
  LiquidIcon,
  LiquidNumber,
  LiquidSkeleton,
  ScrollProgressBar,
  ThemeTogglePill,
  type LiquidTone,
} from '../../components/ui/LiquidPrimitives'

interface IndexedDocStat {
  doc_title: string
  doc_category: string
  source_url: string
  chunks: number
}

const ALGORITHMS: Array<{
  code: string
  module: string
  tone: LiquidTone
  badgeClass: string
  name: string
  formula: string
  rationale: string
}> = [
  {
    code: 'M1',
    module: 'Modul 1 · Student State Profiling (St)',
    tone: 'violet',
    badgeClass: 'liquid-badge-violet',
    name: 'Prior-Knowledge Alignment Matrix (B_sekolah x R_prodi) + Semester Decay',
    formula:
      'w_school(s) = max(0.20, 1 - 0.18 * (s - 1)); Base(s) = Base_align * w_school + Base_neutral * (1 - w_school)',
    rationale:
      'Menghilangkan bias STEM-centrism dengan menilai keselarasan latar belakang sekolah terhadap 4 rumpun ilmu (Komputasi/TI, Teknik/Sains, Ekonomi/Bisnis, Humaniora/Pendidikan). Pengaruh asal sekolah meluruh secara bertahap mulai semester 3 seiring bertambahnya mata kuliah inti prodi.',
  },
  {
    code: 'M2',
    module: 'Modul 2 · Smart KRS Advisor (BYOC)',
    tone: 'blue',
    badgeClass: 'liquid-badge-blue',
    name: 'Curriculum-Agnostic DAG (Kahn O(V + E)) + Transparansi Skor C-acad',
    formula:
      'C_acad = 15 + 50*(SKS_lulus/SKS_total) + 25*(IPS/4) + Bonus_draf_valid(0..10) - Penalti_pelanggaran',
    rationale:
      'Mendukung preset prodi, impor mandiri teks kurikulum SIAKAD/pedoman via Gemini Structured JSON (dengan fallback parser lokal & pemutus siklus otomatis), serta Inline DAG Editor. Menjamin 0% pelanggaran prasyarat keras dan menampilkan rincian delta skor C-acad sebelum disimpan.',
  },
  {
    code: 'M3',
    module: 'Modul 3 · Hidden Curriculum & Proof-of-Growth',
    tone: 'mint',
    badgeClass: 'liquid-badge-mint',
    name: 'Goal-Driven Roadmap (Gap KRS + Target Peran + Sumbu Terlemah) & Server Proof Verifier',
    formula:
      'Priority = KRS_Gap(BYOC) + Target_Role(6 Peran) + ArgMin(St); Validasi Bukti = HTTP/GitHub API + Refleksi >= 40 kar.',
    rationale:
      'Membangkitkan misi belajar mikro dari mata kuliah aktif/BYOC di Smart KRS, target peran output mahasiswa, dan sumbu terlemah St. Kenaikan skor St hanya diberikan setelah tautan bukti lolos pemeriksaan eksistensi server (/api/verify-proof) dan refleksi capaian, didukung kurasi YouTube ID/EN dengan filter kebisingan.',
  },
  {
    code: 'M4',
    module: 'Modul 4 · Radar Lomba Multi-Media',
    tone: 'violet',
    badgeClass: 'liquid-badge-violet',
    name: 'Serper.dev Aggregator + pgvector Entity Resolution (>= 0.86) + Multi-Tier M_score',
    formula:
      'M_score = B_klasemen * (0.55 * Sim_KRS_Role + 0.25 * Bonus_linjur + 0.20 * Fit_gaya_belajar) * Filter_syarat',
    rationale:
      'Mengumpulkan informasi lomba mahasiswa lintas media (Web Resmi, Instagram, TikTok, Portal Lomba) via Serper.dev tanpa scraping langsung. Duplikat lintas platform digabung ke satu kartu melalui canonical_key + pgvector cosine >= 0.86 dengan daftar tautan sumber media lengkap dan tanpa mengarang tanggal poster.',
  },
  {
    code: 'M5',
    module: 'Modul 5 · Team Matching Board',
    tone: 'blue',
    badgeClass: 'liquid-badge-blue',
    name: 'Complementary Vector Matching (Anti-Similarity Peran)',
    formula:
      'Compat = 0.45 * AntiSim(Peran) + 0.25 * Align(Lomba) + 0.18 * Align(Jadwal) + 0.12 * Bonus(Linjur)',
    rationale:
      'Mencari kandidat dengan peran komplementer (Eksekutor Teknis, Peneliti, Kreator Visual, Strategis Bisnis) untuk mengisi slot kosong tim pada target lomba dan jadwal kerja yang selaras lintas fakultas.',
  },
  {
    code: 'M6',
    module: 'Modul 6 · AI Campus Copilot',
    tone: 'mint',
    badgeClass: 'liquid-badge-mint',
    name: 'Hybrid RAG (Dense pgvector 768-dim + Indonesian BM25) & Escalation Gate',
    formula:
      'Relevance = min(1.0, 0.75 * S_dense + 0.25 * max(S_dense, S_lexical)); Eskalasi otomatis bila < 0.70',
    rationale:
      'Menggabungkan pencarian makna semantik dan istilah eksak dokumen pedoman akademik terindeks. Jawaban spekulatif ditahan otomatis di bawah skor 0.70 dan dialihkan ke draf pesan konsultasi DPA.',
  },
]

const ALIGNMENT_MATRIX = [
  {
    school: 'SMA Non-IPA (IPS / Bahasa / Keagamaan)',
    it: 'Lintas Rumpun · Bridging Logika & Git',
    tech: 'Lintas Rumpun · Bridging Sains & Alat Ukur',
    biz: 'Linier Konseptual · Kasus & Keuangan',
    hum: 'Linier Konseptual · Riset & Karya Digital',
  },
  {
    school: 'SMA IPA / MA IPA',
    it: 'Linier Konseptual · Rekayasa Sistem',
    tech: 'Linier Konseptual · Akselerasi Lab',
    biz: 'Lintas Kuantitatif · Bridging Bisnis',
    hum: 'Lintas Rumpun · Bridging Wacana',
  },
  {
    school: 'SMK / Vokasi (Teknik, Bisnis, DKV, dll.)',
    it: 'Linier Terapan · Pendalaman Teori TI',
    tech: 'Linier Terapan · Pendalaman Teori',
    biz: 'Bekal Terapan · Akselerasi Strategi',
    hum: 'Bekal Terapan · Penguatan Ilmiah',
  },
] as const

const SCOPE_MATRIX = [
  {
    code: 'M1',
    module: 'Auth & Profiling',
    semifinal:
      'Google OAuth 2.0, persistensi localStorage tahan reload, 4 rumpun ilmu (+ konfirmasi manual), 6 target peran output, Matriks Prior-Knowledge Alignment + Semester Decay, dan 4 sumbu St adaptif.',
    finalDay: 'Impor otomatis riwayat transkrip nilai PDF ke pembaruan vektor St.',
  },
  {
    code: 'M2',
    module: 'Smart KRS & DAG',
    semifinal:
      'Graf DAG O(V+E) 4 rumpun, BYOC Instant Paste/Upload .txt/.csv (Gemini JSON + fallback lokal anti-siklus), Inline DAG Editor, transparansi delta C-acad, dan ekspor Google Calendar DPA.',
    finalDay:
      'Parser PDF buku pedoman prodi langsung serta berbagi katalog kurikulum lintas prodi terverifikasi.',
  },
  {
    code: 'M3',
    module: 'Hidden Curriculum',
    semifinal:
      'Generator misi Goal-Driven (Gap KRS BYOC + Target Peran + Sumbu Terlemah), kurasi YouTube API ID/EN + tombol Ganti Video, dan verifikasi bukti backend (/api/verify-proof + refleksi wajib).',
    finalDay:
      'Otomatisasi Adaptive Re-Routing real-time saat status kelulusan KRS berubah atau gagal prasyarat.',
  },
  {
    code: 'M4',
    module: 'Radar Lomba',
    semifinal:
      'Aggregator harian Serper.dev + Gemini + deduplikasi pgvector (Web Resmi, IG, TikTok, Portal) dengan lencana multi-media, filter bidang, M_score 3 klasemen, dan Hard Constraint Filter.',
    finalDay: 'AI Guidebook Parser langsung dari unggahan PDF panduan lomba baru ke kartu rekomendasi.',
  },
  {
    code: 'M5',
    module: 'Team Board',
    semifinal:
      'Papan rekrutmen 4 peran komplementer lintas fakultas, skor anti-similarity, lencana Proof-of-Growth, dan formulir buka lowongan tim.',
    finalDay: 'Notifikasi pencocokan otomatis dan validasi kontribusi tim ke sumbu C-collab.',
  },
  {
    code: 'M6',
    module: 'AI Campus Copilot',
    semifinal:
      'Cloud PDF Ingestion (0 unduh lokal), Hybrid RAG pgvector + BM25 bersitasi halaman, mode Bedah Aturan Kampus multi-universitas, dan Escalation Gate otomatis pada skor < 0.70.',
    finalDay:
      'Pengiriman tiket eskalasi terintegrasi dan dasbor analitik pertanyaan ter-eskalasi untuk DPA/Kaprodi.',
  },
] as const

const VALIDATION_INDICATORS = [
  'Selisih waktu pencarian aturan SKS/rekognisi: manual dokumen vs Asisten AI.',
  'Tingkat deteksi pelanggaran prasyarat keras sebelum konsultasi DPA.',
  'Skor kegunaan (SUS) dan relevansi misi Hidden Curriculum lintas rumpun.',
] as const

export function MethodologyPage() {
  const [docs, setDocs] = useState<IndexedDocStat[]>([])
  const [liveCompCount, setLiveCompCount] = useState<number | null>(null)
  const [loading, setLoading] = useState<boolean>(Boolean(supabase))

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }
    let mounted = true
    async function loadAuditStats() {
      try {
        const [{ data: chunkRows }, { data: compRows }] = await Promise.all([
          supabase!
            .from('academic_docs_chunks')
            .select('doc_title, doc_category, source_url')
            .limit(2000),
          supabase!
            .from('competitions')
            .select('id, registration_deadline')
            .eq('is_active', true),
        ])

        if (!mounted) return

        if (Array.isArray(compRows)) {
          const nowMs = Date.now()
          const activeValidCount = (
            compRows as Array<{ id: string; registration_deadline: string | null }>
          ).filter((row) => {
            if (!row.registration_deadline) return true
            const dl = new Date(row.registration_deadline).getTime()
            return Number.isNaN(dl) || dl >= nowMs
          }).length
          setLiveCompCount(activeValidCount)
        }

        if (chunkRows) {
          const grouped = new Map<string, IndexedDocStat>()
          for (const row of chunkRows as Array<{
            doc_title: string
            doc_category: string
            source_url: string
          }>) {
            const prev = grouped.get(row.source_url)
            if (prev) prev.chunks += 1
            else {
              grouped.set(row.source_url, {
                doc_title: row.doc_title,
                doc_category: row.doc_category,
                source_url: row.source_url,
                chunks: 1,
              })
            }
          }
          setDocs([...grouped.values()])
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }
    void loadAuditStats()
    return () => {
      mounted = false
    }
  }, [])

  const totalChunks = docs.reduce((acc, d) => acc + d.chunks, 0)
  const pdfCount = docs.filter((d) => d.source_url.toLowerCase().includes('.pdf')).length
  const webCount = docs.length - pdfCount
  const sourceBreakdown =
    webCount > 0 ? `${docs.length} Sumber (${pdfCount} PDF + ${webCount} Laman)` : `${pdfCount} PDF`

  return (
    <div className="relative min-h-dvh text-[var(--ink-primary)]">
      <ScrollProgressBar />
      <LiquidAmbientBackdrop />

      {/* Floating Curved Water-Lens Header */}
      <div className="sticky top-2.5 z-30 px-3 sm:px-6">
        <header
          data-liquid=""
          className="liquid-glass mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 rounded-full px-3.5 sm:h-16 sm:px-5"
        >
          <Link
            to="/"
            className="shrink-0 font-display text-base font-extrabold tracking-tight sm:text-lg"
          >
            <span className="bg-gradient-to-r from-[var(--prism-violet-ink)] via-[var(--prism-blue-ink)] to-[var(--prism-mint-ink)] bg-clip-text text-transparent">
              GROWDENT
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/"
              className="group inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap px-1 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--prism-violet-ink)] sm:text-sm"
            >
              <LiquidIcon icon={ArrowLeft} size="xs" tone="neutral" />
              <span>Beranda</span>
            </Link>
            <ThemeTogglePill />
            <Link
              to="/app"
              data-liquid=""
              className="liquid-glass-btn-primary min-h-[42px] shrink-0 whitespace-nowrap px-4 text-xs font-semibold sm:px-5 sm:text-sm"
            >
              <span className="sm:hidden">Ruang Kerja</span>
              <span className="hidden sm:inline">Buka Ruang Kerja</span>
            </Link>
          </div>
        </header>
      </div>

      <main className="mx-auto max-w-5xl space-y-11 px-4 py-10 sm:px-6">
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="liquid-badge-violet inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-data text-[11px] font-semibold">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[var(--prism-violet)] shadow-[0_0_8px_var(--prism-violet-glow)]"
                aria-hidden="true"
              />
              Dokumentasi Transparansi Algoritma & Arsitektur
            </span>
            <LiquidNumber size="sm" tone="mint" className="px-2.5 text-[11px]">
              Stack 2026
            </LiquidNumber>
          </div>
          <h1 className="text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
            Metodologi Teknis, Validitas Lintas Fakultas &{' '}
            <span className="font-editorial font-normal italic text-[var(--prism-blue-ink)]">
              Sumber Resmi
            </span>
          </h1>
          <p className="max-w-[72ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
            Growdent beroperasi sebagai ruang kerja akademik lintas kampus tanpa ketergantungan API
            SIAKAD internal dan tanpa menyimpan berkas PDF mentah di perangkat pengguna. Seluruh
            keputusan rekomendasi, penyelarasan skor awal, dan verifikasi bukti dirancang transparan
            agar dapat diaudit oleh mahasiswa maupun dosen pembimbing.
          </p>
        </section>

        {/* 1. Transparansi 6 Mesin Algoritma Inti */}
        <section aria-labelledby="heading-algo" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <LiquidNumber size="md" tone="violet">
              01
            </LiquidNumber>
            <h2 id="heading-algo" className="text-xl font-bold text-[var(--ink-primary)]">
              Transparansi 6 Mesin Algoritma Inti
            </h2>
          </div>

          <div className="space-y-3.5">
            {ALGORITHMS.map((algo) => (
              <article
                key={algo.name}
                data-liquid=""
                className="content-surface liquid-card-interactive overflow-hidden p-5 sm:p-6"
              >
                <div className="relative z-[2] flex flex-wrap items-center gap-2">
                  <LiquidNumber size="sm" tone={algo.tone}>
                    {algo.code}
                  </LiquidNumber>
                  <span
                    className={`rounded-full px-3 py-0.5 font-mono-data text-[11px] font-semibold ${algo.badgeClass}`}
                  >
                    {algo.module}
                  </span>
                </div>
                <h3 className="relative z-[2] mt-2.5 text-base font-bold text-[var(--ink-primary)]">
                  {algo.name}
                </h3>
                <p className="relative z-[2] mt-2.5 overflow-x-auto rounded-2xl border border-[var(--border-ledger)] bg-[var(--bg-subtle)] px-3.5 py-2.5 font-mono-data text-xs text-[var(--ink-primary)]">
                  {algo.formula}
                </p>
                <p className="relative z-[2] mt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {algo.rationale}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* 2. Matriks Prior-Knowledge Alignment (Anti Bias STEM) */}
        <section aria-labelledby="heading-alignment" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <LiquidNumber size="md" tone="blue">
              02
            </LiquidNumber>
            <h2 id="heading-alignment" className="text-xl font-bold text-[var(--ink-primary)]">
              Matriks Prior-Knowledge Alignment (Penghapusan Bias STEM)
            </h2>
          </div>

          <p className="max-w-[72ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
            Alih-alih menggunakan skala defisit satu arah (Non-IPA &lt; IPA &lt; SMK), Modul 1
            mengevaluasi interaksi antara asal sekolah dan rumpun program studi agar mahasiswa IPS
            di S1 Manajemen atau Sastra Indonesia terbaca linier, bukan berangkat dari nol.
          </p>

          <div className="content-surface overflow-x-auto p-1">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--border-ledger)] bg-[var(--bg-subtle)] font-semibold text-[var(--ink-secondary)]">
                  <th className="rounded-tl-2xl px-4 py-3">Asal Sekolah</th>
                  <th className="px-4 py-3">Komputasi & TI</th>
                  <th className="px-4 py-3">Teknik & Sains</th>
                  <th className="px-4 py-3">Ekonomi & Bisnis</th>
                  <th className="rounded-tr-2xl px-4 py-3">Humaniora & Pendidikan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-ledger)]">
                {ALIGNMENT_MATRIX.map((row) => (
                  <tr
                    key={row.school}
                    className="transition-colors hover:bg-[var(--bg-subtle)]/50"
                  >
                    <td className="px-4 py-3 align-top font-semibold text-[var(--ink-primary)]">
                      {row.school}
                    </td>
                    <td className="px-4 py-3 align-top text-[var(--ink-secondary)]">{row.it}</td>
                    <td className="px-4 py-3 align-top text-[var(--ink-secondary)]">{row.tech}</td>
                    <td className="px-4 py-3 align-top text-[var(--ink-secondary)]">{row.biz}</td>
                    <td className="px-4 py-3 align-top text-[var(--ink-secondary)]">{row.hum}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Audit Live Indeks Dokumen Resmi & Katalog Lomba */}
        <section aria-labelledby="heading-sources" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <LiquidNumber size="md" tone="mint">
                03
              </LiquidNumber>
              <h2 id="heading-sources" className="text-xl font-bold text-[var(--ink-primary)]">
                Audit Langsung Indeks Cloud Supabase
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono-data text-xs font-semibold">
              <span className="liquid-badge-mint inline-flex items-center gap-2 rounded-full pl-1.5 pr-3 py-1">
                <LiquidIcon icon={Database} size="xs" tone="mint" />
                <span>
                  {loading ? 'Memeriksa Supabase...' : `${sourceBreakdown} · ${totalChunks} Chunks`}
                </span>
              </span>
              {liveCompCount !== null && (
                <span className="liquid-badge-blue inline-flex items-center gap-2 rounded-full pl-1.5 pr-3 py-1">
                  <LiquidIcon icon={Trophy} size="xs" tone="blue" />
                  <span>{liveCompCount} Lomba Aktif</span>
                </span>
              )}
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
            Dokumen pedoman akademik diproses melalui pipeline terkelola langsung ke memori server
            (0 penyimpanan file mentah di klien) dan disimpan sebagai vektor 768-dimensi di Supabase
            pgvector agar respons kueri tetap cepat.
          </p>

          <div className="content-surface overflow-x-auto p-1">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--border-ledger)] bg-[var(--bg-subtle)] font-semibold text-[var(--ink-secondary)]">
                  <th className="rounded-tl-2xl px-4 py-3">Dokumen Pedoman Terindeks</th>
                  <th className="px-4 py-3 font-mono-data">Kategori</th>
                  <th className="px-4 py-3 text-right font-mono-data">Chunks</th>
                  <th className="rounded-tr-2xl px-4 py-3 text-right">Verifikasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-ledger)]">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="space-y-2.5 px-4 py-4">
                      <LiquidSkeleton className="h-4 w-3/4" />
                      <LiquidSkeleton className="h-4 w-2/3" />
                      <LiquidSkeleton className="h-4 w-4/5" />
                    </td>
                  </tr>
                ) : docs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-4 text-[var(--ink-secondary)]">
                      Belum ada chunk terdeteksi dari koneksi browser saat ini.
                    </td>
                  </tr>
                ) : (
                  docs.map((doc) => (
                    <tr
                      key={doc.source_url}
                      className="transition-colors hover:bg-[var(--bg-subtle)]/50"
                    >
                      <td className="px-4 py-3 font-medium text-[var(--ink-primary)]">
                        {doc.doc_title}
                      </td>
                      <td className="px-4 py-3 font-mono-data text-xs text-[var(--ink-secondary)]">
                        {doc.doc_category}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <LiquidNumber size="sm" tone="violet" className="px-2.5">
                          {doc.chunks}
                        </LiquidNumber>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <a
                          href={doc.source_url}
                          target="_blank"
                          rel="noreferrer"
                          data-liquid=""
                          className="liquid-glass-pill inline-flex min-h-[34px] items-center gap-1.5 px-3 font-mono-data text-xs font-semibold text-[var(--prism-blue-ink)]"
                        >
                          <span>Buka Asli</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. Bukti Pengujian Terverifikasi & Protokol Validasi Empiris */}
        <section aria-labelledby="heading-validation" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <LiquidNumber size="md" tone="violet">
              04
            </LiquidNumber>
            <h2 id="heading-validation" className="text-xl font-bold text-[var(--ink-primary)]">
              Status Verifikasi Teknis & Validasi Empiris
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="content-surface p-5 sm:p-6">
              <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--prism-mint-ink)]">
                <LiquidIcon icon={CheckCircle2} size="sm" tone="mint" />
                <span>Terverifikasi pada Purwarupa Semifinal</span>
              </div>
              <ul className="mt-4 list-disc space-y-2.5 pl-4 text-sm leading-relaxed text-[var(--ink-secondary)]">
                <li>
                  <strong className="font-semibold text-[var(--ink-primary)]">
                    Pengujian Otomatis (Vitest & Pytest):
                  </strong>{' '}
                  29 unit test TypeScript (4 rumpun ilmu, Alignment Matrix, Semester Decay, BYOC
                  Parser & anti-siklus, DAG O(V+E), transparansi C-acad, Goal-Driven Roadmap,
                  anti-dummy Proof Validator, M_score, Anti-Similarity Tim, Escalation Gate) dan 12
                  unit test Python lulus.
                </li>
                <li>
                  <strong className="font-semibold text-[var(--ink-primary)]">
                    Benchmark Hybrid RAG Produksi:
                  </strong>{' '}
                  Respons bersitasi halaman terukur di bawah ambang batas 10 detik dan Escalation
                  Gate aktif otomatis pada skor &lt; 0.70.
                </li>
                <li>
                  <strong className="font-semibold text-[var(--ink-primary)]">
                    Infrastruktur Cloud Terpadu:
                  </strong>{' '}
                  Cloudflare Pages + Functions, Supabase PostgreSQL pgvector, GitHub Actions,
                  Serper.dev Search API, Google OAuth, Gemini API, YouTube Data API v3, dan Google
                  Calendar.
                </li>
              </ul>
            </div>

            <div className="content-surface p-5 sm:p-6">
              <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--prism-blue-ink)]">
                <LiquidIcon icon={ShieldCheck} size="sm" tone="blue" />
                <span>Protokol Validasi Pengguna Multi-Kampus</span>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[var(--ink-secondary)]">
                Validasi langsung dilakukan pada mahasiswa lintas jurusan dan asal sekolah (SMA
                Non-IPA, SMA IPA, SMK) menggunakan 3 indikator objektif:
              </p>
              <ol className="mt-3.5 space-y-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                {VALIDATION_INDICATORS.map((text, idx) => (
                  <li key={text} className="flex items-start gap-2.5">
                    <LiquidNumber
                      size="sm"
                      tone={idx === 0 ? 'violet' : idx === 1 ? 'blue' : 'mint'}
                      className="mt-0.5"
                    >
                      0{idx + 1}
                    </LiquidNumber>
                    <span>{text}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* 5. Matriks Semifinal vs Live Build Final Day */}
        <section aria-labelledby="heading-matrix" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <LiquidNumber size="md" tone="prism">
              05
            </LiquidNumber>
            <h2 id="heading-matrix" className="text-xl font-bold text-[var(--ink-primary)]">
              Matriks Ruang Lingkup: Semifinal vs Live Build Final Day
            </h2>
          </div>

          <div className="content-surface overflow-x-auto p-1">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--border-ledger)] bg-[var(--bg-subtle)] font-semibold text-[var(--ink-secondary)]">
                  <th className="rounded-tl-2xl px-4 py-3">Modul</th>
                  <th className="px-4 py-3">Purwarupa Semifinal</th>
                  <th className="rounded-tr-2xl px-4 py-3">Ruang Live Build Final Day</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-ledger)]">
                {SCOPE_MATRIX.map((row, idx) => (
                  <tr
                    key={row.code}
                    className="transition-colors hover:bg-[var(--bg-subtle)]/50"
                  >
                    <td className="px-4 py-3 align-top">
                      <div className="flex items-center gap-2">
                        <LiquidNumber
                          size="sm"
                          tone={idx % 3 === 0 ? 'violet' : idx % 3 === 1 ? 'blue' : 'mint'}
                        >
                          {row.code}
                        </LiquidNumber>
                        <span className="font-mono-data font-semibold text-[var(--ink-primary)]">
                          {row.module}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-[var(--ink-primary)]">
                      {row.semifinal}
                    </td>
                    <td className="px-4 py-3 align-top text-[var(--ink-secondary)]">
                      {row.finalDay}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  )
}