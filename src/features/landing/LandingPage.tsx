import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Lock, Unlock } from 'lucide-react'
import { useProfile } from '../../lib/profileContext'

const MODULES_LEDGER = [
  {
    code: 'M1',
    title: 'Student State Profiling (St)',
    input: 'Asal sekolah (SMA Non-IPA, SMA IPA, SMK Teknik), semester aktif, gaya belajar, jalur target.',
    output: 'Baseline Level (0-2) dan vektor kompetensi 4 sumbu: C-acad, C-prac, C-comp, C-collab.',
  },
  {
    code: 'M2',
    title: 'Smart KRS Advisor & DAG Visualizer',
    input: 'Riwayat kelulusan mata kuliah, batas SKS, dan struktur prasyarat kurikulum prodi.',
    output: 'Graf prasyarat O(V+E), deteksi Critical Path, peringatan tumpukan lab, ekspor Google Calendar.',
  },
  {
    code: 'M3',
    title: 'Hidden Curriculum Roadmap',
    input: 'Vektor St, peta profil senior sukses, dan unggahan tautan Proof-of-Growth.',
    output: 'Misi belajar mikro lintas modalitas (YouTube, PDF datasheet, mini-project) untuk menutup celah kelas.',
  },
  {
    code: 'M4',
    title: 'Radar Lomba Berklasemen & Linjur',
    input: 'Vektor KRS, peran unggulan, dan aturan keras penyelenggara kompetisi.',
    output: 'Peringkat lomba 3 Klasemen (Belmawa 1.3x, Internasional 1.2x, Nasional 1.0x) berbasis M_score.',
  },
  {
    code: 'M5',
    title: 'Complementary Team Matching Board',
    input: 'Target lomba terpilih, peran utama yang dikuasai, dan ketersediaan jadwal tim.',
    output: 'Pencocokan anti-similarity peran (Hacker, Researcher, Designer, Hustler) lintas fakultas.',
  },
  {
    code: 'M6',
    title: 'AI Campus Copilot & Escalation Gate',
    input: 'Pertanyaan aturan SKS, perwalian, rekognisi lomba, atau kalender akademik UNY.',
    output: 'Jawaban Hybrid RAG (pgvector + BM25) bersitasi halaman resmi, atau draf tiket DPA saat skor < 0.70.',
  },
] as const

export function LandingPage() {
  const { activateDemoMode } = useProfile()
  const navigate = useNavigate()

  // State interaktif langsung di layar pertama (live HTML UI untuk software)
  const [previewTab, setPreviewTab] = useState<'DAG' | 'RAG'>('DAG')
  const [passedRangkaian, setPassedRangkaian] = useState(true)
  const [passedPemrograman, setPassedPemrograman] = useState(true)
  const mikrokontrolerUnlocked = passedRangkaian && passedPemrograman

  function handleStartDemo() {
    activateDemoMode()
    navigate('/app')
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Header: 4 elemen nyata saja */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-ledger)] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="font-display text-lg font-extrabold tracking-tight text-[var(--forest-700)]">
            GROWDENT
          </Link>

          <nav aria-label="Navigasi Utama" className="flex items-center gap-4 sm:gap-6">
            <a
              href="#arsitektur-modul"
              className="hidden text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--forest-700)] sm:inline"
            >
              Alur 6 Modul
            </a>
            <Link
              to="/metodologi"
              className="text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--forest-700)]"
            >
              Metodologi & Data UNY
            </Link>
            <Link
              to="/onboarding"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--forest-700)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--forest-800)]"
            >
              Kalibrasi Profil
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero: 1 layar fokus penuh, 2 kolom asimetris (Copy kiri + Live UI Fragment kanan) */}
      <section className="ledger-grid-bg border-b border-[var(--border-ledger)]">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="lg:col-span-6">
            <p className="font-mono-data text-xs font-medium text-[var(--forest-700)]">
              NAVIGATOR AKADEMIK & HIDDEN CURRICULUM · PILOT UNY
            </p>
            <h1
              className="mt-3 font-display font-extrabold leading-[1.12] text-[var(--ink-primary)]"
              style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)' }}
            >
              Petakan KRS, tutup celah praktikum, dan temukan tim lintas jurusan dari satu ruang kerja akademik.
            </h1>
            <p className="mt-5 max-w-[60ch] text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
              Growdent mengolah pedoman akademik resmi UNY menjadi graf prasyarat mata kuliah, misi
              belajar mandiri sesuai bekal SMA atau SMK, dan asisten aturan bersitasi halaman langsung.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/onboarding"
                className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[var(--forest-700)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--forest-800)]"
              >
                Kalibrasi Profil Mahasiswa
              </Link>
              <button
                type="button"
                onClick={handleStartDemo}
                className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-[var(--border-strong)] bg-white px-6 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                Coba Demo Data Mekatronika UNY
              </button>
            </div>

            <p className="mt-5 text-xs text-[var(--ink-muted)]">
              Rekomendasi Perencanaan Awal: Wajib dikonsultasikan dan disetujui oleh Dosen Pembimbing
              Akademik (DPA).
            </p>
          </div>

          {/* Fragmen UI Produk Hidup (Interaktif langsung di Hero) */}
          <div className="lg:col-span-6">
            <div className="ledger-panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--border-ledger)] bg-[var(--bg-subtle)] px-4 py-2.5">
                <span className="font-mono-data text-xs font-semibold text-[var(--ink-primary)]">
                  PRATINJAU INTERAKTIF MESIN GROWDENT
                </span>
                <div className="flex gap-1" role="tablist" aria-label="Pilih mode pratinjau">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewTab === 'DAG'}
                    onClick={() => setPreviewTab('DAG')}
                    className={`rounded px-2.5 py-1 font-mono-data text-xs font-medium ${
                      previewTab === 'DAG'
                        ? 'bg-[var(--forest-700)] text-white'
                        : 'text-[var(--ink-secondary)] hover:bg-white'
                    }`}
                  >
                    DAG KRS
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewTab === 'RAG'}
                    onClick={() => setPreviewTab('RAG')}
                    className={`rounded px-2.5 py-1 font-mono-data text-xs font-medium ${
                      previewTab === 'RAG'
                        ? 'bg-[var(--forest-700)] text-white'
                        : 'text-[var(--ink-secondary)] hover:bg-white'
                    }`}
                  >
                    RAG Sitasi UNY
                  </button>
                </div>
              </div>

              {previewTab === 'DAG' ? (
                <div className="p-5">
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Klik dua prasyarat Semester 2 di bawah untuk menguji status kunci mata kuliah Semester 3 secara langsung:
                  </p>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setPassedRangkaian((v) => !v)}
                      className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                        passedRangkaian
                          ? 'border-[var(--forest-border)] bg-[var(--forest-100)]'
                          : 'border-[var(--border-strong)] bg-white'
                      }`}
                    >
                      <span className="font-mono-data text-xs text-[var(--forest-800)]">
                        MKT6201 · 3 SKS (Prasyarat Keras)
                      </span>
                      <span className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">
                        Rangkaian Listrik & Elektronika
                      </span>
                      <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--forest-800)]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {passedRangkaian ? 'Status: Lulus (Klik untuk ubah)' : 'Status: Belum Lulus'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPassedPemrograman((v) => !v)}
                      className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                        passedPemrograman
                          ? 'border-[var(--forest-border)] bg-[var(--forest-100)]'
                          : 'border-[var(--border-strong)] bg-white'
                      }`}
                    >
                      <span className="font-mono-data text-xs text-[var(--forest-800)]">
                        MKT6204 · 3 SKS (Prasyarat Keras)
                      </span>
                      <span className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">
                        Algoritma & Pemrograman C
                      </span>
                      <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--forest-800)]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {passedPemrograman ? 'Status: Lulus (Klik untuk ubah)' : 'Status: Belum Lulus'}
                      </span>
                    </button>
                  </div>

                  <div className="my-3 flex items-center justify-center font-mono-data text-xs text-[var(--ink-muted)]">
                    ▼ Validasi Graf Prasyarat O(V + E)
                  </div>

                  <div
                    className={`rounded-lg border p-4 ${
                      mikrokontrolerUnlocked
                        ? 'border-[var(--forest-700)] bg-white'
                        : 'border-[var(--ochre-border)] bg-[var(--ochre-100)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-data text-xs font-semibold text-[var(--ochre-ink)]">
                        MKT6302 · JALUR KRITIS · LAB INTENSIF
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-data text-xs font-semibold">
                        {mikrokontrolerUnlocked ? (
                          <>
                            <Unlock className="h-3.5 w-3.5 text-[var(--forest-700)]" aria-hidden="true" />
                            <span className="text-[var(--forest-700)]">TERSEDIA</span>
                          </>
                        ) : (
                          <>
                            <Lock className="h-3.5 w-3.5 text-[var(--ochre-ink)]" aria-hidden="true" />
                            <span className="text-[var(--ochre-ink)]">TERKUNCI</span>
                          </>
                        )}
                      </span>
                    </div>
                    <p className="mt-1.5 text-base font-bold text-[var(--ink-primary)]">
                      Sistem Mikrokontroler & Antarmuka Sensor (3 SKS)
                    </p>
                    <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                      {mikrokontrolerUnlocked
                        ? 'Seluruh prasyarat keras terpenuhi. Aman masuk draf KRS Semester 3.'
                        : 'Prasyarat keras belum lengkap. Sistem memblokir pengambilan agar tidak menabrak aturan KRS.'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-5">
                  <div className="rounded-lg border border-[var(--border-ledger)] bg-[var(--bg-canvas)] p-3">
                    <p className="font-mono-data text-xs text-[var(--ink-muted)]">CONTOH PERTANYAAN MAHASISWA</p>
                    <p className="mt-1 text-sm font-medium text-[var(--ink-primary)]">
                      Bagaimana ketentuan konversi SKS kegiatan lomba nasional atau pembelajaran luar kampus di UNY?
                    </p>
                  </div>

                  <div className="mt-3 rounded-lg border border-[var(--forest-border)] bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                        HYBRID RAG: PGVECTOR + BM25
                      </span>
                      <span className="font-mono-data rounded bg-[var(--forest-100)] px-2 py-0.5 text-xs font-semibold text-[var(--forest-800)]">
                        Relevansi: 0.86 (&ge; 0.70)
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                      Jawaban disusun langsung dari potongan dokumen resmi yang terindeks dari portal
                      akademik UNY, lengkap dengan nomor halaman dan tautan berkas asli untuk verifikasi.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border-ledger)] pt-3 font-mono-data text-xs">
                      <span className="rounded border border-[var(--border-ledger)] bg-[var(--bg-subtle)] px-2 py-1 text-[var(--ink-primary)]">
                        Peraturan Akademik UNY 2025 [Hal. Terindeks]
                      </span>
                      <span className="rounded border border-[var(--ochre-border)] bg-[var(--ochre-100)] px-2 py-1 text-[var(--ochre-ink)]">
                        Escalation Gate DPA aktif bila skor &lt; 0.70
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Arsitektur 6 Modul dalam Format Ledger Terstruktur (bukan 3 kartu klise) */}
      <section id="arsitektur-modul" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
            Enam Modul Terhubung dalam Siklus Perkembangan Tertutup
          </h2>
          <p className="mt-2 text-[var(--ink-secondary)]">
            Setiap kelulusan KRS dan bukti praktikum mandiri memperbarui vektor kompetensi mahasiswa,
            menyesuaikan peta belajar, dan membuka rekomendasi lomba serta rekan tim yang relevan.
          </p>
        </div>

        <div className="mt-8 overflow-x-auto rounded-lg border border-[var(--border-ledger)] bg-white">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-ledger)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-secondary)]">
                <th className="px-4 py-3 font-mono-data">KODE</th>
                <th className="px-4 py-3">MODUL FITUR</th>
                <th className="px-4 py-3">INPUT MAHASISWA</th>
                <th className="px-4 py-3">KELUARAN SISTEM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-ledger)]">
              {MODULES_LEDGER.map((mod) => (
                <tr key={mod.code} className="hover:bg-[var(--bg-canvas)]">
                  <td className="px-4 py-3.5 align-top font-mono-data font-semibold text-[var(--forest-700)]">
                    {mod.code}
                  </td>
                  <td className="px-4 py-3.5 align-top font-semibold text-[var(--ink-primary)]">
                    {mod.title}
                  </td>
                  <td className="px-4 py-3.5 align-top text-[var(--ink-secondary)]">{mod.input}</td>
                  <td className="px-4 py-3.5 align-top text-[var(--ink-primary)]">{mod.output}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Guardrail Tata Kelola */}
        <div className="mt-8 flex flex-col gap-4 rounded-lg border border-[var(--ochre-border)] bg-[var(--ochre-100)] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ochre-ink)]" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-[var(--ochre-ink)]">
                Academic Governance Guardrail
              </h3>
              <p className="mt-1 text-sm text-[var(--ink-primary)]">
                Growdent membantu persiapan KRS dan pencarian aturan sebelum sesi perwalian, tanpa
                mengambil alih wewenang resmi Dosen Pembimbing Akademik (DPA) maupun Ketua Program Studi.
              </p>
            </div>
          </div>
          <Link
            to="/onboarding"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg bg-[var(--forest-700)] px-5 text-sm font-semibold text-white hover:bg-[var(--forest-800)]"
          >
            Mulai Kalibrasi
          </Link>
        </div>
      </section>

      {/* Footer Ringkas Berisi Tujuan Nyata Saja */}
      <footer className="border-t border-[var(--border-ledger)] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-[var(--ink-secondary)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="font-medium text-[var(--ink-primary)]">
            Growdent · Purwarupa Semifinal STACK 2026 (GDGOC ITB)
          </p>
          <div className="flex flex-wrap gap-5">
            <Link to="/metodologi" className="hover:text-[var(--forest-700)] hover:underline">
              Transparansi Algoritma
            </Link>
            <a
              href="https://akademik.uny.ac.id/id/pembelajaran-dan-kurikulum"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--forest-700)] hover:underline"
            >
              Portal Akademik UNY
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}