import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Database, ExternalLink, ShieldCheck, Trophy } from 'lucide-react'
import { supabase } from '../../lib/supabase'

interface IndexedDocStat {
  doc_title: string
  doc_category: string
  source_url: string
  chunks: number
}

const ALGORITHMS = [
  {
    module: 'Modul 1 · Student State Profiling (St)',
    name: 'Prior-Knowledge Alignment Matrix (B_sekolah x R_prodi) + Semester Decay',
    formula:
      'w_school(s) = max(0.20, 1 - 0.18 * (s - 1)); Base(s) = Base_align * w_school + Base_neutral * (1 - w_school)',
    rationale:
      'Menghilangkan bias STEM-centrism dengan menilai keselarasan latar belakang sekolah terhadap 4 rumpun ilmu (Komputasi/TI, Teknik/Sains, Ekonomi/Bisnis, Humaniora/Pendidikan). Pengaruh asal sekolah meluruh secara bertahap mulai semester 3 seiring bertambahnya mata kuliah inti prodi.',
  },
  {
    module: 'Modul 2 · Smart KRS Advisor (BYOC)',
    name: 'Curriculum-Agnostic DAG (Kahn O(V + E)) + Transparansi Skor C-acad',
    formula:
      'C_acad = 15 + 50*(SKS_lulus/SKS_total) + 25*(IPS/4) + Bonus_draf_valid(0..10) - Penalti_pelanggaran',
    rationale:
      'Mendukung preset prodi, impor mandiri teks kurikulum SIAKAD/pedoman via Gemini Structured JSON (dengan fallback parser lokal & pemutus siklus otomatis), serta Inline DAG Editor. Menjamin 0% pelanggaran prasyarat keras dan menampilkan rincian delta skor C-acad sebelum disimpan.',
  },
  {
    module: 'Modul 3 · Hidden Curriculum & Proof-of-Growth',
    name: 'Goal-Driven Roadmap (Gap KRS + Target Peran + Sumbu Terlemah) & Server Proof Verifier',
    formula:
      'Priority = KRS_Gap(BYOC) + Target_Role(6 Peran) + ArgMin(St); Validasi Bukti = HTTP/GitHub API + Refleksi >= 40 kar.',
    rationale:
      'Membangkitkan misi belajar mikro dari mata kuliah aktif/BYOC di Smart KRS, target peran output mahasiswa, dan sumbu terlemah St. Kenaikan skor St hanya diberikan setelah tautan bukti lolos pemeriksaan eksistensi server (/api/verify-proof) dan refleksi capaian, didukung kurasi YouTube ID/EN dengan filter kebisingan.',
  },
  {
    module: 'Modul 4 · Radar Lomba Multi-Media',
    name: 'Serper.dev Aggregator + pgvector Entity Resolution (>= 0.86) + Multi-Tier M_score',
    formula:
      'M_score = B_klasemen * (0.55 * Sim_KRS_Role + 0.25 * Bonus_linjur + 0.20 * Fit_gaya_belajar) * Filter_syarat',
    rationale:
      'Mengumpulkan informasi lomba mahasiswa lintas media (Web Resmi, Instagram, TikTok, Portal Lomba) via Serper.dev tanpa scraping langsung. Duplikat lintas platform digabung ke satu kartu melalui canonical_key + pgvector cosine >= 0.86 dengan daftar tautan sumber media lengkap dan tanpa mengarang tanggal poster.',
  },
  {
    module: 'Modul 5 · Team Matching Board',
    name: 'Complementary Vector Matching (Anti-Similarity Peran)',
    formula:
      'Compat = 0.45 * AntiSim(Peran) + 0.25 * Align(Lomba) + 0.18 * Align(Jadwal) + 0.12 * Bonus(Linjur)',
    rationale:
      'Mencari kandidat dengan peran komplementer (Eksekutor Teknis, Peneliti, Kreator Visual, Strategis Bisnis) untuk mengisi slot kosong tim pada target lomba dan jadwal kerja yang selaras lintas fakultas.',
  },
  {
    module: 'Modul 6 · AI Campus Copilot',
    name: 'Hybrid RAG (Dense pgvector 768-dim + Indonesian BM25) & Escalation Gate',
    formula:
      'Relevance = min(1.0, 0.75 * S_dense + 0.25 * max(S_dense, S_lexical)); Eskalasi otomatis bila < 0.70',
    rationale:
      'Menggabungkan pencarian makna semantik dan istilah eksak dokumen resmi portal akademik.uny.ac.id. Jawaban spekulatif ditahan otomatis di bawah skor 0.70 dan dialihkan ke draf tiket konsultasi DPA.',
  },
] as const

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
    module: 'M1 · Auth & Profiling',
    semifinal:
      'Google OAuth 2.0, persistensi localStorage tahan reload, 4 rumpun ilmu (+ konfirmasi manual), 6 target peran output, Matriks Prior-Knowledge Alignment + Semester Decay, dan 4 sumbu St adaptif.',
    finalDay: 'Impor otomatis riwayat transkrip nilai PDF ke pembaruan vektor St.',
  },
  {
    module: 'M2 · Smart KRS & DAG',
    semifinal:
      'Graf DAG O(V+E) 4 rumpun, BYOC Instant Paste/Upload .txt/.csv (Gemini JSON + fallback lokal anti-siklus), Inline DAG Editor, transparansi delta C-acad, dan ekspor Google Calendar DPA.',
    finalDay:
      'Parser PDF buku pedoman prodi langsung serta berbagi katalog kurikulum lintas prodi terverifikasi.',
  },
  {
    module: 'M3 · Hidden Curriculum',
    semifinal:
      'Generator misi Goal-Driven (Gap KRS BYOC + Target Peran + Sumbu Terlemah), kurasi YouTube API ID/EN + tombol Ganti Video, dan verifikasi bukti backend (/api/verify-proof + refleksi wajib).',
    finalDay:
      'Otomatisasi Adaptive Re-Routing real-time saat status kelulusan KRS berubah atau gagal prasyarat.',
  },
  {
    module: 'M4 · Radar Lomba',
    semifinal:
      'Aggregator harian Serper.dev + Gemini + deduplikasi pgvector (Web Resmi, IG, TikTok, Portal) dengan lencana multi-media, filter bidang, M_score 3 klasemen, dan Hard Constraint Filter.',
    finalDay: 'AI Guidebook Parser langsung dari unggahan PDF panduan lomba baru ke kartu rekomendasi.',
  },
  {
    module: 'M5 · Team Board',
    semifinal:
      'Papan rekrutmen 4 peran komplementer lintas fakultas, skor anti-similarity, lencana Proof-of-Growth, dan formulir buka lowongan tim.',
    finalDay: 'Notifikasi pencocokan otomatis dan validasi kontribusi tim ke sumbu C-collab.',
  },
  {
    module: 'M6 · AI Campus Copilot',
    semifinal:
      'Cloud PDF Ingestion UNY (0 unduh lokal), Hybrid RAG pgvector + BM25 bersitasi halaman, Escalation Gate otomatis pada skor < 0.70.',
    finalDay:
      'Pengiriman tiket eskalasi terintegrasi dan dasbor analitik pertanyaan ter-eskalasi untuk DPA/Kaprodi.',
  },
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
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-ledger)] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to="/"
            className="shrink-0 font-display text-base font-extrabold text-[var(--forest-700)] sm:text-lg"
          >
            GROWDENT
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--forest-700)] sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              Beranda
            </Link>
            <Link
              to="/app"
              className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-lg bg-[var(--forest-700)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--forest-800)] sm:px-4 sm:text-sm"
            >
              <span className="sm:hidden">Ruang Kerja</span>
              <span className="hidden sm:inline">Buka Ruang Kerja</span>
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
            Metodologi Teknis, Validitas Lintas Fakultas & Sumber Resmi UNY
          </h1>
          <p className="mt-2 max-w-[72ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
            Growdent beroperasi sebagai ruang kerja akademik lintas fakultas (pilot UNY) tanpa
            ketergantungan API SIAKAD internal dan tanpa menyimpan berkas PDF mentah di perangkat
            pengguna. Seluruh keputusan rekomendasi, penyelarasan skor awal, dan verifikasi bukti
            dirancang transparan agar dapat diaudit oleh mahasiswa maupun dosen pembimbing.
          </p>
        </section>

        {/* 1. Transparansi 6 Mesin Algoritma Inti */}
        <section aria-labelledby="heading-algo">
          <h2 id="heading-algo" className="text-xl font-bold text-[var(--ink-primary)]">
            1. Transparansi 6 Mesin Algoritma Inti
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

        {/* 2. Matriks Prior-Knowledge Alignment (Anti Bias STEM) */}
        <section aria-labelledby="heading-alignment">
          <h2 id="heading-alignment" className="text-xl font-bold text-[var(--ink-primary)]">
            2. Matriks Prior-Knowledge Alignment (Penghapusan Bias STEM)
          </h2>
          <p className="mt-1.5 max-w-[72ch] text-sm text-[var(--ink-secondary)]">
            Alih-alih menggunakan skala defisit satu arah (Non-IPA &lt; IPA &lt; SMK), Modul 1
            mengevaluasi interaksi antara asal sekolah dan rumpun program studi agar mahasiswa IPS
            di S1 Manajemen atau Sastra Indonesia terbaca linier, bukan berangkat dari nol.
          </p>

          <div className="mt-4 overflow-x-auto rounded-lg border border-[var(--border-ledger)] bg-white">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--border-ledger)] bg-[var(--bg-subtle)] font-semibold text-[var(--ink-secondary)]">
                  <th className="px-4 py-3">Asal Sekolah</th>
                  <th className="px-4 py-3">Komputasi & TI</th>
                  <th className="px-4 py-3">Teknik & Sains</th>
                  <th className="px-4 py-3">Ekonomi & Bisnis</th>
                  <th className="px-4 py-3">Humaniora & Pendidikan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-ledger)]">
                {ALIGNMENT_MATRIX.map((row) => (
                  <tr key={row.school}>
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

        {/* 3. Audit Live Indeks Dokumen Resmi UNY & Katalog Lomba */}
        <section aria-labelledby="heading-sources">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="heading-sources" className="text-xl font-bold text-[var(--ink-primary)]">
              3. Audit Langsung Indeks Cloud Supabase (PDF UNY & Radar Lomba)
            </h2>
            <div className="flex flex-wrap items-center gap-3 font-mono-data text-xs font-semibold text-[var(--forest-700)]">
              <span className="inline-flex items-center gap-1.5">
                <Database className="h-4 w-4" aria-hidden="true" />
                {loading ? 'Memeriksa Supabase...' : `${sourceBreakdown} · ${totalChunks} Chunks`}
              </span>
              {liveCompCount !== null && (
                <span className="inline-flex items-center gap-1.5 text-[var(--ochre-ink)]">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  {liveCompCount} Lomba Multi-Media Belum Lewat Tenggat
                </span>
              )}
            </div>
          </div>
          <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
            Dokumen akademik diekstrak melalui GitHub Actions langsung ke RAM server dari{' '}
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
                  <th className="px-4 py-3 text-right font-mono-data">Chunks</th>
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

        {/* 4. Bukti Pengujian Terverifikasi & Protokol Validasi Empiris */}
        <section aria-labelledby="heading-validation">
          <h2 id="heading-validation" className="text-xl font-bold text-[var(--ink-primary)]">
            4. Status Verifikasi Teknis & Validasi Empiris
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="ledger-panel p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--forest-800)]">
                <CheckCircle2 className="h-4 w-4 text-[var(--forest-700)]" aria-hidden="true" />
                <span>Terverifikasi pada Purwarupa Semifinal</span>
              </div>
              <ul className="mt-3 list-disc space-y-2 pl-4 text-sm text-[var(--ink-secondary)]">
                <li>
                  <strong>Pengujian Otomatis (Vitest & Pytest):</strong> 29 unit test TypeScript
                  (4 rumpun ilmu, Alignment Matrix, Semester Decay, BYOC Parser & anti-siklus, DAG
                  O(V+E), transparansi C-acad, Goal-Driven Roadmap, anti-dummy Proof Validator,
                  M_score, Anti-Similarity Tim, Escalation Gate) dan 12 unit test Python (7 PDF
                  ingestion + 5 deduplikasi lomba Serper.dev) lulus.
                </li>
                <li>
                  <strong>Benchmark Hybrid RAG Produksi:</strong> Respons bersitasi halaman UNY
                  terukur pada ~2,44 detik dengan gemini-3.5-flash-lite (lulus target &lt; 10 detik)
                  dan Escalation Gate aktif otomatis pada skor &lt; 0.70.
                </li>
                <li>
                  <strong>Infrastruktur Free Tier Terpadu:</strong> Cloudflare Pages + Functions,
                  Supabase PostgreSQL pgvector, GitHub Actions, Serper.dev Search API, Google OAuth,
                  Gemini API, YouTube Data API v3, dan Google Calendar.
                </li>
              </ul>
            </div>

            <div className="ledger-panel p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--ochre-ink)]">
                <ShieldCheck className="h-4 w-4 text-[var(--ochre-600)]" aria-hidden="true" />
                <span>Protokol Validasi Pengguna (Pilot UNY)</span>
              </div>
              <p className="mt-3 text-sm text-[var(--ink-secondary)]">
                Untuk menindaklanjuti kebutuhan validasi empiris langsung, tim menjalankan uji coba
                terukur menggunakan Google Forms dan Google Sheets pada mahasiswa UNY lintas
                fakultas dan asal sekolah (SMA Non-IPA, SMA IPA, SMK) dengan 3 indikator objektif:
              </p>
              <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-sm text-[var(--ink-secondary)]">
                <li>Selisih waktu pencarian aturan SKS/rekognisi: manual PDF vs AI Copilot.</li>
                <li>Tingkat deteksi pelanggaran prasyarat keras sebelum konsultasi DPA.</li>
                <li>Skor kegunaan (SUS) dan relevansi misi Hidden Curriculum lintas rumpun.</li>
              </ol>
            </div>
          </div>
        </section>

        {/* 5. Matriks Semifinal vs Live Build Final Day */}
        <section aria-labelledby="heading-matrix">
          <h2 id="heading-matrix" className="text-xl font-bold text-[var(--ink-primary)]">
            5. Matriks Ruang Lingkup: Semifinal vs Live Build Final Day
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