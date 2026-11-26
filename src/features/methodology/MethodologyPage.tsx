import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Database, ExternalLink, ShieldCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase'

interface IndexedDocStat {
  doc_title: string
  doc_category: string
  source_url: string
  chunks: number
}

const ALGORITHMS = [
  {
    module: 'Modul 2 · Smart KRS Advisor',
    name: 'Directed Acyclic Graph (DAG) Kahn Algorithm O(V + E)',
    formula: 'Topological Sort + Validasi Prasyarat Keras (HARD) & Lunak (SOFT) + Lab-Stacking Index',
    rationale:
      'Menjamin 0% pelanggaran prasyarat keras, 0% pelanggaran batas SKS berdasarkan IPS, dan deteksi siklus dependensi secara deterministik sebelum perwalian DPA.',
  },
  {
    module: 'Modul 3 · Hidden Curriculum',
    name: 'Reverse-Growth Weighted Multi-Criteria Cosine Similarity',
    formula: 'Score(U, pj) = 0.50 * sim(C_taken, C_pj) + 0.25 * sim(b_U, b_pj) + 0.25 * sim(s_U+1, s_pj)',
    rationale:
      'Memetakan jalur mundur dari rekam jejak senior sukses sesuai kemiripan mata kuliah, bekal awal (Level 0-2), dan semester aktif, dengan rule-based fallback otomatis bila skor < 0.35.',
  },
  {
    module: 'Modul 4 · Radar Lomba Berklasemen',
    name: 'Hard Constraint Filter + Multi-Tier M_score',
    formula: 'M_score = B_klasemen * (0.55 * Sim_KRS_Role + 0.25 * Bonus_linjur + 0.20 * Fit_gaya_belajar) * Filter_syarat',
    rationale:
      'Memprioritaskan lomba berdampak rekognisi tinggi (Belmawa 1.3x, Internasional 1.2x, Nasional 1.0x), menyaring mutlak lomba yang tidak memenuhi syarat semester/prodi, dan mendorong tim lintas jurusan.',
  },
  {
    module: 'Modul 5 · Team Matching Board',
    name: 'Complementary Vector Matching (Anti-Similarity Peran)',
    formula: 'Compat = 0.45 * AntiSim(Peran) + 0.25 * Align(Lomba) + 0.18 * Align(Jadwal) + 0.12 * Bonus(Linjur)',
    rationale:
      'Mencari kandidat dengan peran berbeda (Hacker, Researcher, Designer, Hustler) untuk mengisi slot kosong tim pada target lomba dan jadwal kerja yang selaras.',
  },
  {
    module: 'Modul 6 · AI Campus Copilot',
    name: 'Hybrid RAG (Dense pgvector 768-dim + Indonesian BM25) & Escalation Gate',
    formula: 'Relevance = min(1.0, 0.75 * S_dense + 0.25 * max(S_dense, S_lexical)); Eskalasi otomatis bila < 0.70',
    rationale:
      'Menggabungkan pencarian makna semantik dan istilah eksak dokumen resmi portal akademik.uny.ac.id. Jawaban spekulatif ditahan otomatis di bawah skor 0.70 dan dialihkan ke draf tiket DPA.',
  },
] as const

const SCOPE_MATRIX = [
  {
    module: 'M1 · Auth & Profiling',
    semifinal: 'Google OAuth 2.0, Mode Demo Juri, Baseline Leveling 0-2 adaptif lintas jurusan, visualisasi 4 sumbu St.',
    finalDay: 'Impor otomatis riwayat transkrip nilai PDF ke pembaruan vektor St.',
  },
  {
    module: 'M2 · Smart KRS & DAG',
    semifinal: 'Graf DAG O(V+E) dataset Mekatronika UNY, validasi HARD/SOFT, peringatan lab, ekspor Google Calendar.',
    finalDay: 'Unggah silabus/kurikulum PDF mandiri oleh mahasiswa lintas prodi (Auto-DAG Builder).',
  },
  {
    module: 'M3 · Hidden Curriculum',
    semifinal: 'Weighted Cosine senior, kurasi video YouTube Data API v3, modul PDF, unggah tautan Proof-of-Growth.',
    finalDay: 'Otomatisasi Adaptive Re-Routing real-time saat status kelulusan KRS berubah atau gagal prasyarat.',
  },
  {
    module: 'M4 · Radar Lomba',
    semifinal: 'Katalog 3 klasemen, perhitungan M_score, Hard Constraint Filter, dan sync Google Calendar.',
    finalDay: 'AI Guidebook Parser langsung dari unggahan PDF panduan lomba baru ke kartu rekomendasi.',
  },
  {
    module: 'M5 · Team Board',
    semifinal: 'Papan rekrutmen 4 peran komplementer, skor anti-similarity, lencana Proof-of-Growth, dan buka lowongan.',
    finalDay: 'Notifikasi pencocokan otomatis dan validasi kontribusi tim ke sumbu C-collab.',
  },
  {
    module: 'M6 · AI Campus Copilot',
    semifinal: 'Cloud PDF Ingestion UNY (0 unduh lokal), Hybrid RAG pgvector + BM25 bersitasi halaman, Escalation Gate < 0.70.',
    finalDay: 'Pengiriman tiket eskalasi terintegrasi dan dasbor analitik pertanyaan ter-eskalasi untuk DPA/Kaprodi.',
  },
] as const

export function MethodologyPage() {
  const [docs, setDocs] = useState<IndexedDocStat[]>([])
  const [loading, setLoading] = useState<boolean>(Boolean(supabase))

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }
    let mounted = true
    async function loadDocs() {
      try {
        const { data } = await supabase!
          .from('academic_docs_chunks')
          .select('doc_title, doc_category, source_url')
          .limit(2000)

        if (!mounted || !data) return
        const grouped = new Map<string, IndexedDocStat>()
        for (const row of data as Array<{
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
      } finally {
        if (mounted) setLoading(false)
      }
    }
    void loadDocs()
    return () => {
      mounted = false
    }
  }, [])

  const totalChunks = docs.reduce((acc, d) => acc + d.chunks, 0)

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-ledger)] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="font-display text-lg font-extrabold text-[var(--forest-700)]">
            GROWDENT
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--forest-700)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Beranda
            </Link>
            <Link
              to="/app"
              className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--forest-700)] px-4 text-sm font-semibold text-white hover:bg-[var(--forest-800)]"
            >
              Buka Ruang Kerja
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6">
        <section>
          <p className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
            DOKUMENTASI TRANSPARANSI ALGORITMA & ARSITEKTUR · STACK 2026
          </p>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
            Metodologi Teknis, Sumber Resmi UNY & Batas Ruang Lingkup
          </h1>
          <p className="mt-2 max-w-[70ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
            Growdent beroperasi sebagai satu pilot tingkat universitas (UNY Lintas Fakultas) tanpa
            ketergantungan API SIAKAD internal dan tanpa menyimpan file PDF mentah di perangkat
            pengguna. Seluruh keputusan rekomendasi dihitung secara transparan dan dapat diaudit.
          </p>
        </section>

        {/* 1. Transparansi Formula Algoritma */}
        <section aria-labelledby="heading-algo">
          <h2 id="heading-algo" className="text-xl font-bold text-[var(--ink-primary)]">
            1. Transparansi 5 Mesin Algoritma Inti
          </h2>
          <div className="mt-4 space-y-3">
            {ALGORITHMS.map((algo) => (
              <article key={algo.name} className="ledger-panel p-5">
                <p className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                  {algo.module}
                </p>
                <h3 className="mt-1 text-base font-bold text-[var(--ink-primary)]">{algo.name}</h3>
                <p className="mt-2 overflow-x-auto rounded border border-[var(--border-ledger)] bg-[var(--bg-canvas)] px-3 py-2 font-mono-data text-xs text-[var(--ink-primary)]">
                  {algo.formula}
                </p>
                <p className="mt-2.5 text-sm text-[var(--ink-secondary)]">{algo.rationale}</p>
              </article>
            ))}
          </div>
        </section>

        {/* 2. Audit Live Indeks Dokumen Resmi UNY */}
        <section aria-labelledby="heading-sources">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="heading-sources" className="text-xl font-bold text-[var(--ink-primary)]">
              2. Audit Langsung Indeks Dokumen Resmi UNY (Cloud Ingestion)
            </h2>
            <span className="inline-flex items-center gap-1.5 font-mono-data text-xs font-semibold text-[var(--forest-700)]">
              <Database className="h-4 w-4" aria-hidden="true" />
              {loading ? 'Memeriksa Supabase...' : `${docs.length} Sumber · ${totalChunks} Chunks`}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
            Dokumen diekstrak melalui GitHub Actions langsung ke RAM server dari{' '}
            <a
              href="https://akademik.uny.ac.id/id/pembelajaran-dan-kurikulum"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-[var(--forest-700)] underline"
            >
              akademik.uny.ac.id
            </a>{' '}
            dan disimpan sebagai vektor 768-dimensi di Supabase pgvector agar latensi runtime di
            Cloudflare Pages stabil di bawah 10 detik.
          </p>

          <div className="mt-4 overflow-x-auto rounded-lg border border-[var(--border-ledger)] bg-white">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--border-ledger)] bg-[var(--bg-subtle)] font-semibold text-[var(--ink-secondary)]">
                  <th className="px-4 py-3">Dokumen Resmi UNY</th>
                  <th className="px-4 py-3 font-mono-data">Kategori</th>
                  <th className="px-4 py-3 font-mono-data text-right">Chunks</th>
                  <th className="px-4 py-3 text-right">Verifikasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-ledger)]">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-4 font-mono-data text-[var(--ink-muted)]">
                      Memuat daftar dokumen dari Supabase...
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
                    <tr key={doc.source_url}>
                      <td className="px-4 py-3 font-medium text-[var(--ink-primary)]">
                        {doc.doc_title}
                      </td>
                      <td className="px-4 py-3 font-mono-data text-xs text-[var(--ink-secondary)]">
                        {doc.doc_category}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-data font-semibold text-[var(--forest-700)]">
                        {doc.chunks}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <a
                          href={doc.source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-mono-data text-xs font-semibold text-[var(--forest-700)] underline"
                        >
                          Buka Asli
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

        {/* 3. Bukti Pengujian Terverifikasi & Protokol Validasi Empiris */}
        <section aria-labelledby="heading-validation">
          <h2 id="heading-validation" className="text-xl font-bold text-[var(--ink-primary)]">
            3. Status Verifikasi Teknis & Validasi Empiris
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="ledger-panel p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--forest-800)]">
                <CheckCircle2 className="h-4 w-4 text-[var(--forest-700)]" aria-hidden="true" />
                <span>Terverifikasi pada Purwarupa Semifinal</span>
              </div>
              <ul className="mt-3 space-y-2 text-sm text-[var(--ink-secondary)]">
                <li>
                  • <strong>Pengujian Otomatis (Vitest & Pytest):</strong> 17 unit test TypeScript
                  (Profil, DAG O(V+E), Cosine, M_score, Anti-Similarity Tim, Escalation Gate) dan 7
                  unit test Python ingestion lulus.
                </li>
                <li>
                  • <strong>Benchmark Hybrid RAG Lokal:</strong> Respons bersitasi halaman UNY
                  terukur pada ~2,64 detik dengan gemini-3.5-flash-lite (lulus target &lt; 10 detik)
                  dan Escalation Gate aktif otomatis pada skor &lt; 0.70.
                </li>
                <li>
                  • <strong>Infrastruktur 100% Free Tier:</strong> Cloudflare Pages + Functions,
                  Supabase PostgreSQL pgvector, GitHub Actions, Google OAuth, Gemini API, YouTube
                  Data API v3, dan Google Calendar.
                </li>
              </ul>
            </div>

            <div className="ledger-panel p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--ochre-ink)]">
                <ShieldCheck className="h-4 w-4 text-[var(--ochre-600)]" aria-hidden="true" />
                <span>Protokol Validasi Pengguna (Pilot UNY)</span>
              </div>
              <p className="mt-3 text-sm text-[var(--ink-secondary)]">
                Untuk menindaklanjuti catatan juri terkait validasi empiris langsung, tim menjalankan
                uji coba terukur menggunakan Google Forms dan Google Sheets pada mahasiswa UNY lintas
                latar belakang (SMA Non-IPA, SMA IPA, SMK) dengan 3 indikator objektif:
              </p>
              <ul className="mt-2.5 space-y-1.5 text-sm text-[var(--ink-secondary)]">
                <li>1. Selisih waktu pencarian aturan SKS/rekognisi: manual PDF vs AI Copilot.</li>
                <li>2. Tingkat deteksi pelanggaran prasyarat keras sebelum konsultasi DPA.</li>
                <li>3. Skor kegunaan (SUS) dan relevansi misi Hidden Curriculum lintas modalitas.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* 4. Matriks Semifinal vs Live Build Final Day */}
        <section aria-labelledby="heading-matrix">
          <h2 id="heading-matrix" className="text-xl font-bold text-[var(--ink-primary)]">
            4. Matriks Ruang Lingkup: Semifinal vs Live Build Final Day
          </h2>
          <div className="mt-4 overflow-x-auto rounded-lg border border-[var(--border-ledger)] bg-white">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--border-ledger)] bg-[var(--bg-subtle)] font-semibold text-[var(--ink-secondary)]">
                  <th className="px-4 py-3">Modul</th>
                  <th className="px-4 py-3">Purwarupa Semifinal (30 Nov 2026)</th>
                  <th className="px-4 py-3">Ruang Live Build Final Day (16 Des 2026)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-ledger)]">
                {SCOPE_MATRIX.map((row) => (
                  <tr key={row.module}>
                    <td className="px-4 py-3 align-top font-mono-data font-semibold text-[var(--forest-700)]">
                      {row.module}
                    </td>
                    <td className="px-4 py-3 align-top text-[var(--ink-primary)]">{row.semifinal}</td>
                    <td className="px-4 py-3 align-top text-[var(--ink-secondary)]">{row.finalDay}</td>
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