import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Lock, Unlock } from 'lucide-react'
import { useProfile } from '../../lib/profileContext'

const MODULES_LEDGER = [
  {
    code: 'M1',
    title: 'Prior-Knowledge Alignment & Vektor St',
    input: 'Program studi, konfirmasi rumpun (Komputasi/TI, Teknik, Ekonomi, Humaniora), asal sekolah, semester, dan target peran.',
    output: 'Status penyelarasan pengetahuan awal (Semester Decay) dan 4 sumbu adaptif: C-acad, C-prac, C-comp, C-collab.',
  },
  {
    code: 'M2',
    title: 'Smart KRS Advisor & DAG Visualizer',
    input: 'Riwayat kelulusan mata kuliah, IPS terakhir, prioritas studi, dan struktur prasyarat kurikulum prodi.',
    output: 'Graf prasyarat O(V+E), deteksi jalur kritis, kontrol beban praktik atau proyek, dan ekspor jadwal konsultasi DPA.',
  },
  {
    code: 'M3',
    title: 'Hidden Curriculum Roadmap',
    input: 'Vektor St, gap kompetensi KRS, target peran output, dan tautan bukti capaian (Proof-of-Growth).',
    output: 'Misi belajar mikro lintas modalitas (kurasi video YouTube, referensi resmi, dan mini-project) sesuai disiplin ilmu.',
  },
  {
    code: 'M4',
    title: 'Radar Lomba 3 Klasemen & Multi-Media',
    input: 'Peran fungsional, bidang lomba, profil semester/prodi, dan agregasi lomba lintas media tanpa duplikat.',
    output: 'Peringkat lomba 3 Klasemen (Belmawa 1.3x, Internasional 1.2x, Nasional 1.0x) lengkap dengan Hard Filter dan tautan sumber.',
  },
  {
    code: 'M5',
    title: 'Complementary Team Matching Board',
    input: 'Target kompetisi, peran utama yang dikuasai, dan ketersediaan jadwal kerja tim.',
    output: 'Pencocokan anti-similarity peran (Eksekutor Teknis, Peneliti, Kreator Visual, Strategis Bisnis) lintas fakultas.',
  },
  {
    code: 'M6',
    title: 'AI Campus Copilot & Escalation Gate',
    input: 'Pertanyaan seputar aturan SKS, perwalian, rekognisi lomba, atau kalender akademik resmi UNY.',
    output: 'Jawaban Hybrid RAG (pgvector + BM25) bersitasi halaman resmi, atau draf tiket DPA otomatis saat relevansi < 0.70.',
  },
] as const

type PreviewDomain = 'TEKNIK' | 'EKONOMI'

const DAG_SCENARIOS: Record<
  PreviewDomain,
  {
    tabLabel: string
    prompt: string
    prereqA: { code: string; name: string; sks: number }
    prereqB: { code: string; name: string; sks: number }
    target: {
      code: string
      badge: string
      name: string
      sks: number
      unlockedText: string
      lockedText: string
    }
  }
> = {
  TEKNIK: {
    tabLabel: 'Contoh: Teknik (MKT)',
    prompt: 'Klik dua prasyarat Semester 2 di bawah untuk menguji kunci mata kuliah Semester 3:',
    prereqA: { code: 'MKT6201', name: 'Rangkaian Listrik & Elektronika Analog', sks: 3 },
    prereqB: { code: 'MKT6203', name: 'Algoritma & Pemrograman C/C++', sks: 3 },
    target: {
      code: 'MKT6302',
      badge: 'MKT6302 · JALUR KRITIS · LAB INTENSIF',
      name: 'Sistem Mikrokontroler & Antarmuka Sensor',
      sks: 3,
      unlockedText: 'Seluruh prasyarat keras terpenuhi. Aman masuk draf KRS Semester 3.',
      lockedText: 'Prasyarat keras belum lengkap. Sistem memblokir pengambilan agar tidak melanggar aturan KRS.',
    },
  },
  EKONOMI: {
    tabLabel: 'Contoh: Manajemen (MNJ)',
    prompt: 'Klik dua prasyarat Semester 2-3 di bawah untuk menguji kunci mata kuliah Semester 4:',
    prereqA: { code: 'MNJ6201', name: 'Statistika Bisnis & Probabilitas', sks: 3 },
    prereqB: { code: 'MNJ6302', name: 'Manajemen Pemasaran', sks: 3 },
    target: {
      code: 'MNJ6402',
      badge: 'MNJ6402 · JALUR KRITIS · PROYEK RISET',
      name: 'Riset Pemasaran & Perilaku Konsumen',
      sks: 3,
      unlockedText: 'Seluruh prasyarat keras terpenuhi. Aman masuk draf KRS Semester 4.',
      lockedText: 'Prasyarat keras belum lengkap. Selesaikan Statistika Bisnis dan Manajemen Pemasaran lebih dulu.',
    },
  },
}

export function LandingPage() {
  const { activateDemoMode } = useProfile()
  const navigate = useNavigate()

  const [previewTab, setPreviewTab] = useState<'DAG' | 'RAG'>('DAG')
  const [previewDomain, setPreviewDomain] = useState<PreviewDomain>('TEKNIK')
  const [passedPrereqA, setPassedPrereqA] = useState(true)
  const [passedPrereqB, setPassedPrereqB] = useState(true)

  const scenario = DAG_SCENARIOS[previewDomain]
  const targetUnlocked = passedPrereqA && passedPrereqB

  function handleSwitchDomain(nextDomain: PreviewDomain) {
    setPreviewDomain(nextDomain)
    setPassedPrereqA(true)
    setPassedPrereqB(true)
  }

  function handleStartDemo() {
    activateDemoMode()
    navigate('/app')
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Header: 4 elemen nyata, bebas tabrakan pada viewport 320px-1440px */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-ledger)] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to="/"
            className="shrink-0 font-display text-base font-extrabold tracking-tight text-[var(--forest-700)] sm:text-lg"
          >
            GROWDENT
          </Link>

          <nav aria-label="Navigasi Utama" className="flex items-center gap-3 sm:gap-6">
            <a
              href="#arsitektur-modul"
              className="hidden text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--forest-700)] md:inline"
            >
              Alur 6 Modul
            </a>
            <Link
              to="/metodologi"
              className="inline-flex min-h-[44px] items-center whitespace-nowrap text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--forest-700)] sm:text-sm"
            >
              <span className="sm:hidden">Metodologi</span>
              <span className="hidden sm:inline">Metodologi & Data UNY</span>
            </Link>
            <Link
              to="/onboarding"
              className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-lg bg-[var(--forest-700)] px-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--forest-800)] sm:px-4 sm:text-sm"
            >
              <span className="sm:hidden">Kalibrasi</span>
              <span className="hidden sm:inline">Kalibrasi Profil</span>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero: 1 layar fokus penuh, 2 kolom asimetris (Copy kiri + Live UI Fragment kanan) */}
      <section className="ledger-grid-bg border-b border-[var(--border-ledger)]">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 md:py-16 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="lg:col-span-6">
            <p className="font-mono-data text-xs font-medium text-[var(--forest-700)]">
              NAVIGATOR AKADEMIK LINTAS FAKULTAS · PILOT UNY
            </p>
            <h1
              className="mt-3 font-display font-extrabold leading-[1.12] text-[var(--ink-primary)]"
              style={{ fontSize: 'clamp(1.85rem, 4vw, 3.15rem)' }}
            >
              Petakan KRS, tutup celah kompetensi prodi, dan temukan tim lintas jurusan dari satu
              ruang kerja akademik.
            </h1>
            <p className="mt-5 max-w-[60ch] text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
              Growdent memadukan pedoman akademik resmi UNY, matriks penyelarasan bekal sekolah
              untuk semua rumpun ilmu, dan asisten aturan bersitasi halaman langsung.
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
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-ledger)] bg-[var(--bg-subtle)] px-4 py-2.5">
                <span className="font-mono-data text-[11px] font-semibold text-[var(--ink-primary)] sm:text-xs">
                  PRATINJAU INTERAKTIF MESIN GROWDENT
                </span>
                <div className="flex gap-1" role="tablist" aria-label="Pilih mode pratinjau">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewTab === 'DAG'}
                    onClick={() => setPreviewTab('DAG')}
                    className={`min-h-[36px] rounded px-2.5 py-1 font-mono-data text-xs font-medium transition-colors ${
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
                    className={`min-h-[36px] rounded px-2.5 py-1 font-mono-data text-xs font-medium transition-colors ${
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
                <div className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-[var(--ink-secondary)]">{scenario.prompt}</p>
                    <div
                      className="inline-flex rounded-md border border-[var(--border-ledger)] bg-[var(--bg-canvas)] p-0.5"
                      role="group"
                      aria-label="Pilih contoh rumpun prodi"
                    >
                      {(['TEKNIK', 'EKONOMI'] as const).map((dom) => (
                        <button
                          key={dom}
                          type="button"
                          onClick={() => handleSwitchDomain(dom)}
                          className={`min-h-[32px] rounded px-2.5 font-mono-data text-[11px] font-semibold transition-colors ${
                            previewDomain === dom
                              ? 'bg-white text-[var(--forest-700)] ring-1 ring-[var(--border-strong)]'
                              : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                          }`}
                        >
                          {DAG_SCENARIOS[dom].tabLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setPassedPrereqA((v) => !v)}
                      className={`flex min-h-[112px] flex-col items-start justify-between rounded-lg border p-3.5 text-left transition-colors ${
                        passedPrereqA
                          ? 'border-[var(--forest-border)] bg-[var(--forest-100)]'
                          : 'border-[var(--border-strong)] bg-white'
                      }`}
                    >
                      <div>
                        <span className="font-mono-data text-xs text-[var(--forest-800)]">
                          {scenario.prereqA.code} · {scenario.prereqA.sks} SKS (Keras)
                        </span>
                        <p className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">
                          {scenario.prereqA.name}
                        </p>
                      </div>
                      <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--forest-800)]">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {passedPrereqA ? 'Status: Lulus (Klik ubah)' : 'Status: Belum Lulus'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPassedPrereqB((v) => !v)}
                      className={`flex min-h-[112px] flex-col items-start justify-between rounded-lg border p-3.5 text-left transition-colors ${
                        passedPrereqB
                          ? 'border-[var(--forest-border)] bg-[var(--forest-100)]'
                          : 'border-[var(--border-strong)] bg-white'
                      }`}
                    >
                      <div>
                        <span className="font-mono-data text-xs text-[var(--forest-800)]">
                          {scenario.prereqB.code} · {scenario.prereqB.sks} SKS (Keras)
                        </span>
                        <p className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">
                          {scenario.prereqB.name}
                        </p>
                      </div>
                      <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--forest-800)]">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {passedPrereqB ? 'Status: Lulus (Klik ubah)' : 'Status: Belum Lulus'}
                      </span>
                    </button>
                  </div>

                  <div className="my-3 flex items-center justify-center font-mono-data text-xs text-[var(--ink-muted)]">
                    ▼ Validasi Graf Prasyarat O(V + E)
                  </div>

                  <div
                    className={`rounded-lg border p-4 ${
                      targetUnlocked
                        ? 'border-[var(--forest-700)] bg-white'
                        : 'border-[var(--ochre-border)] bg-[var(--ochre-100)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-data text-xs font-semibold text-[var(--ochre-ink)]">
                        {scenario.target.badge}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-data text-xs font-semibold">
                        {targetUnlocked ? (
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
                      {scenario.target.name} ({scenario.target.sks} SKS)
                    </p>
                    <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                      {targetUnlocked ? scenario.target.unlockedText : scenario.target.lockedText}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-4 sm:p-5">
                  <div className="rounded-lg border border-[var(--border-ledger)] bg-[var(--bg-canvas)] p-3">
                    <p className="font-mono-data text-xs text-[var(--ink-muted)]">
                      CONTOH PERTANYAAN MAHASISWA
                    </p>
                    <p className="mt-1 text-sm font-medium text-[var(--ink-primary)]">
                      Bagaimana ketentuan konversi SKS kegiatan lomba nasional atau pembelajaran luar
                      kampus di UNY?
                    </p>
                  </div>

                  <div className="mt-3 rounded-lg border border-[var(--forest-border)] bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                        ILUSTRASI ALUR HYBRID RAG (PGVECTOR + BM25)
                      </span>
                      <span className="font-mono-data rounded bg-[var(--forest-100)] px-2 py-0.5 text-xs font-semibold text-[var(--forest-800)]">
                        Ambang Relevansi &ge; 0.70
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                      Di ruang kerja Modul 6, jawaban disusun langsung dari potongan PDF resmi portal
                      akademik UNY lengkap dengan nomor halaman dan tautan berkas asli untuk verifikasi.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border-ledger)] pt-3 font-mono-data text-xs">
                      <span className="rounded border border-[var(--border-ledger)] bg-[var(--bg-subtle)] px-2 py-1 text-[var(--ink-primary)]">
                        Sumber: dokumen PDF resmi akademik.uny.ac.id
                      </span>
                      <span className="rounded border border-[var(--ochre-border)] bg-[var(--ochre-100)] px-2 py-1 text-[var(--ochre-ink)]">
                        Escalation Gate DPA aktif saat skor &lt; 0.70
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Arsitektur 6 Modul: Kartu bertumpuk rapi di mobile (< md), Tabel Ledger di desktop (>= md) */}
      <section id="arsitektur-modul" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
            Enam Modul Terhubung dalam Siklus Perkembangan Tertutup
          </h2>
          <p className="mt-2 text-[var(--ink-secondary)]">
            Setiap progres KRS dan bukti karya mandiri memperbarui vektor kompetensi mahasiswa,
            menyesuaikan peta belajar, dan membuka rekomendasi lomba serta rekan tim yang relevan.
          </p>
        </div>

        {/* Tampilan Mobile: Reflow vertikal tanpa scroll horizontal */}
        <div className="mt-6 space-y-3 md:hidden">
          {MODULES_LEDGER.map((mod) => (
            <article key={mod.code} className="ledger-panel p-4">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono-data text-xs font-bold text-[var(--forest-700)]">
                  {mod.code}
                </span>
                <h3 className="text-sm font-bold text-[var(--ink-primary)]">{mod.title}</h3>
              </div>
              <dl className="mt-2.5 space-y-1.5 text-xs">
                <div>
                  <dt className="font-semibold text-[var(--ink-secondary)]">Input:</dt>
                  <dd className="text-[var(--ink-secondary)]">{mod.input}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[var(--ink-primary)]">Keluaran:</dt>
                  <dd className="text-[var(--ink-primary)]">{mod.output}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>

        {/* Tampilan Tablet & Desktop: Tabel Ledger Terstruktur */}
        <div className="mt-8 hidden overflow-hidden rounded-lg border border-[var(--border-ledger)] bg-white md:block">
          <table className="w-full border-collapse text-left text-sm">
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
                mengambil alih wewenang resmi Dosen Pembimbing Akademik (DPA) maupun Ketua Program
                Studi.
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