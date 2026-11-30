import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  GitBranch,
  Lock,
  Trophy,
  Unlock,
} from 'lucide-react'
import {
  GlassSegmentedControl,
  LiquidAmbientBackdrop,
  LiquidIcon,
  LiquidNumber,
  ScrollProgressBar,
  ThemeTogglePill,
  type LiquidTone,
} from '../../components/ui/LiquidPrimitives'

type PreviewMajor = 'TEKNIK' | 'MANAJEMEN'

const MAJOR_TAB_OPTIONS: Array<{ value: PreviewMajor; label: string }> = [
  { value: 'TEKNIK', label: 'Contoh Prodi Teknik' },
  { value: 'MANAJEMEN', label: 'Contoh Prodi Manajemen' },
]

const COURSE_PREVIEW: Record<
  PreviewMajor,
  {
    label: string
    prompt: string
    reqA: { code: string; name: string; sks: number }
    reqB: { code: string; name: string; sks: number }
    nextCourse: {
      code: string
      name: string
      sks: number
      readyText: string
      blockedText: string
    }
  }
> = {
  TEKNIK: {
    label: 'Contoh Prodi Teknik',
    prompt: 'Klik dua mata kuliah Semester 2 di bawah untuk melihat pengaruhnya ke Semester 3:',
    reqA: { code: 'MKT6201', name: 'Rangkaian Listrik & Elektronika', sks: 3 },
    reqB: { code: 'MKT6203', name: 'Algoritma & Pemrograman', sks: 3 },
    nextCourse: {
      code: 'MKT6302',
      name: 'Sistem Mikrokontroler & Antarmuka Sensor',
      sks: 3,
      readyText:
        'Semua mata kuliah syarat sudah lulus. Mata kuliah ini aman dimasukkan ke rencana KRS.',
      blockedText:
        'Masih ada mata kuliah syarat yang belum lulus. Sistem menandainya agar kamu tidak salah ambil saat pengisian KRS.',
    },
  },
  MANAJEMEN: {
    label: 'Contoh Prodi Manajemen',
    prompt: 'Klik dua mata kuliah Semester 2-3 di bawah untuk melihat pengaruhnya ke Semester 4:',
    reqA: { code: 'MNJ6201', name: 'Statistika Bisnis', sks: 3 },
    reqB: { code: 'MNJ6302', name: 'Manajemen Pemasaran', sks: 3 },
    nextCourse: {
      code: 'MNJ6402',
      name: 'Riset Pemasaran & Perilaku Konsumen',
      sks: 3,
      readyText:
        'Semua mata kuliah syarat sudah lulus. Kamu siap mengambil mata kuliah lanjutan ini.',
      blockedText:
        'Selesaikan Statistika Bisnis dan Manajemen Pemasaran lebih dulu sebelum mengambil mata kuliah ini.',
    },
  },
}

const GUIDE_STEPS: Array<{
  step: string
  icon: typeof Compass
  tone: LiquidTone
  title: string
  desc: string
}> = [
  {
    step: '01',
    icon: Compass,
    tone: 'violet',
    title: 'Masuk & Ikuti Pemetaan Awal',
    desc: 'Pilih asal kampus, program studi, semester, serta minat karier kamu. Setelah itu, ikuti pemetaan singkat agar Growdent mengenali titik awal dan target perkembanganmu.',
  },
  {
    step: '02',
    icon: GitBranch,
    tone: 'blue',
    title: 'Susun Urutan KRS & Penajaman Arah',
    desc: 'Lihat mata kuliah apa saja yang sudah bisa diambil tanpa menabrak syarat, pantau beban praktik agar tidak menumpuk, dan tajamkan pilihan studi sesuai karier incaran.',
  },
  {
    step: '03',
    icon: BookOpen,
    tone: 'mint',
    title: 'Jalankan Misi Belajar & Simpan Bukti Karya',
    desc: 'Dapatkan misi belajar mingguan lengkap dengan tutorial video dan bahan bacaan. Unggah bukti karya lewat Google Drive, portofolio web, sertifikat, atau GitHub untuk menaikkan skor kesiapanmu.',
  },
  {
    step: '04',
    icon: Trophy,
    tone: 'prism',
    title: 'Jelajahi Lomba, Beasiswa, Tim & Tanya AI',
    desc: 'Sebagai fitur pendukung, temukan rekomendasi lomba dan beasiswa yang cocok dengan semestermu, cari rekan tim lintas jurusan, dan berdiskusi bebas dengan Asisten AI Growdent.',
  },
]

export function GuidePage() {
  const [majorTab, setMajorTab] = useState<PreviewMajor>('TEKNIK')
  const [passedA, setPassedA] = useState(true)
  const [passedB, setPassedB] = useState(true)

  const current = COURSE_PREVIEW[majorTab]
  const unlocked = passedA && passedB
  const unlockedCount = Number(passedA) + Number(passedB)

  function handleSwitchMajor(next: PreviewMajor) {
    setMajorTab(next)
    setPassedA(true)
    setPassedB(true)
  }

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
              to="/onboarding"
              data-liquid=""
              className="liquid-glass-btn-primary min-h-[42px] shrink-0 whitespace-nowrap px-4 text-xs font-semibold sm:px-5 sm:text-sm"
            >
              Masuk & Mulai
            </Link>
          </div>
        </header>
      </div>

      <main className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6">
        <section className="max-w-2xl space-y-2.5">
          <span className="liquid-badge-blue inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono-data text-[11px] font-semibold">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[var(--prism-blue)] shadow-[0_0_8px_var(--prism-blue-glow)]"
              aria-hidden="true"
            />
            Panduan Langkah Demi Langkah
          </span>
          <h1 className="text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
            Panduan Penggunaan{' '}
            <span className="font-editorial font-normal italic text-[var(--prism-violet-ink)]">
              Growdent
            </span>
          </h1>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
            Halaman ini menjelaskan alur pemakaian Growdent dari awal sampai selesai, lengkap dengan
            simulasi contoh supaya kamu punya gambaran sebelum mulai menyusun peta jalan kuliah dan
            kariermu sendiri.
          </p>
        </section>

        {/* 4 Langkah Penggunaan */}
        <section aria-labelledby="guide-steps-heading" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <LiquidNumber size="sm" tone="violet">
              04
            </LiquidNumber>
            <h2 id="guide-steps-heading" className="text-lg font-bold text-[var(--ink-primary)]">
              Empat Langkah Memulai di Growdent
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {GUIDE_STEPS.map(({ step, icon, tone, title, desc }) => (
              <article
                key={step}
                data-liquid=""
                className="content-surface liquid-card-interactive group overflow-hidden p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--prism-violet-border)]"
              >
                <div className="relative z-[2] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <LiquidNumber size="md" tone={tone}>
                      {step}
                    </LiquidNumber>
                    <span className="font-mono-data text-[11px] font-semibold text-[var(--ink-muted)]">
                      LANGKAH {step}
                    </span>
                  </div>
                  <LiquidIcon icon={icon} tone={tone} size="sm" />
                </div>
                <h3 className="relative z-[2] mt-3.5 text-base font-bold text-[var(--ink-primary)]">
                  {title}
                </h3>
                <p className="relative z-[2] mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {desc}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Simulasi Interaktif Pengecekan Prasyarat */}
        <section aria-labelledby="guide-sim-heading" className="content-surface overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-ledger)] bg-[var(--bg-subtle)]/70 px-5 py-4">
            <div>
              <h2 id="guide-sim-heading" className="text-sm font-bold text-[var(--ink-primary)]">
                Simulasi Contoh: Pengecekan Urutan Mata Kuliah
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                Coba ubah status kelulusan di bawah untuk melihat bagaimana Growdent mencegah salah
                ambil mata kuliah.
              </p>
            </div>

            <GlassSegmentedControl
              options={MAJOR_TAB_OPTIONS}
              value={majorTab}
              onChange={handleSwitchMajor}
              ariaLabel="Pilih contoh jurusan"
            />
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-[var(--ink-secondary)]">{current.prompt}</p>
              <LiquidNumber
                size="sm"
                tone={unlocked ? 'mint' : 'blue'}
                className="px-2.5 text-[11px]"
              >
                Syarat: {unlockedCount}/2
              </LiquidNumber>
            </div>

            <div className="liquid-progress-track mt-2.5 !h-1.5">
              <div
                className="liquid-progress-fill"
                style={{ width: `${(unlockedCount / 2) * 100}%` }}
              />
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                data-liquid=""
                aria-pressed={passedA}
                onClick={() => setPassedA((v) => !v)}
                className={`liquid-card-interactive group flex min-h-[112px] flex-col items-start justify-between overflow-hidden rounded-2xl border p-4 text-left transition-all duration-150 ${
                  passedA
                    ? 'liquid-active-droplet !rounded-2xl !border-[var(--prism-mint-border)]'
                    : 'border-[var(--border-strong)] bg-[var(--surface-content-solid)] hover:border-[var(--prism-violet-border)]'
                }`}
              >
                <div className="relative z-[2] w-full">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-data text-xs font-semibold text-[var(--prism-mint-ink)]">
                      {current.reqA.code}
                    </span>
                    <LiquidNumber size="sm" tone={passedA ? 'mint' : 'neutral'} className="px-2 text-[10px]">
                      {current.reqA.sks} SKS
                    </LiquidNumber>
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-[var(--ink-primary)]">
                    {current.reqA.name}
                  </p>
                </div>
                <span className="relative z-[2] mt-2.5 inline-flex items-center gap-2 text-xs font-semibold text-[var(--prism-mint-ink)]">
                  <LiquidIcon icon={CheckCircle2} size="xs" tone={passedA ? 'mint' : 'neutral'} />
                  <span>{passedA ? 'Sudah Lulus (Klik ubah)' : 'Belum Lulus (Klik ubah)'}</span>
                </span>
              </button>

              <button
                type="button"
                data-liquid=""
                aria-pressed={passedB}
                onClick={() => setPassedB((v) => !v)}
                className={`liquid-card-interactive group flex min-h-[112px] flex-col items-start justify-between overflow-hidden rounded-2xl border p-4 text-left transition-all duration-150 ${
                  passedB
                    ? 'liquid-active-droplet !rounded-2xl !border-[var(--prism-mint-border)]'
                    : 'border-[var(--border-strong)] bg-[var(--surface-content-solid)] hover:border-[var(--prism-violet-border)]'
                }`}
              >
                <div className="relative z-[2] w-full">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-data text-xs font-semibold text-[var(--prism-mint-ink)]">
                      {current.reqB.code}
                    </span>
                    <LiquidNumber size="sm" tone={passedB ? 'mint' : 'neutral'} className="px-2 text-[10px]">
                      {current.reqB.sks} SKS
                    </LiquidNumber>
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-[var(--ink-primary)]">
                    {current.reqB.name}
                  </p>
                </div>
                <span className="relative z-[2] mt-2.5 inline-flex items-center gap-2 text-xs font-semibold text-[var(--prism-mint-ink)]">
                  <LiquidIcon icon={CheckCircle2} size="xs" tone={passedB ? 'mint' : 'neutral'} />
                  <span>{passedB ? 'Sudah Lulus (Klik ubah)' : 'Belum Lulus (Klik ubah)'}</span>
                </span>
              </button>
            </div>

            <div className="my-3.5 text-center font-mono-data text-[11px] font-medium text-[var(--ink-muted)]">
              Memengaruhi mata kuliah lanjutan berikut
            </div>

            <div
              data-liquid=""
              className={`liquid-card-interactive overflow-hidden rounded-2xl border p-4 backdrop-blur-md transition-colors ${
                unlocked
                  ? 'border-[var(--prism-mint-border)] bg-[var(--prism-mint-soft)]'
                  : 'border-[var(--prism-blue-border)] bg-[var(--prism-blue-soft)]'
              }`}
            >
              <div className="relative z-[2] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono-data text-xs font-semibold text-[var(--ink-secondary)]">
                    {current.nextCourse.code}
                  </span>
                  <LiquidNumber size="sm" tone={unlocked ? 'mint' : 'blue'} className="px-2 text-[10px]">
                    {current.nextCourse.sks} SKS
                  </LiquidNumber>
                </div>

                {unlocked ? (
                  <span className="liquid-badge-mint inline-flex items-center gap-1.5 rounded-full pl-1.5 pr-3 py-0.5 text-xs font-bold">
                    <LiquidIcon icon={Unlock} size="xs" tone="mint" />
                    <span>Bisa Diambil</span>
                  </span>
                ) : (
                  <span className="liquid-badge-blue inline-flex items-center gap-1.5 rounded-full pl-1.5 pr-3 py-0.5 text-xs font-bold">
                    <LiquidIcon icon={Lock} size="xs" tone="blue" />
                    <span>Belum Bisa Diambil</span>
                  </span>
                )}
              </div>
              <p className="relative z-[2] mt-2 text-base font-bold text-[var(--ink-primary)]">
                {current.nextCourse.name}
              </p>
              <p className="relative z-[2] mt-1 text-sm leading-relaxed text-[var(--ink-secondary)]">
                {unlocked ? current.nextCourse.readyText : current.nextCourse.blockedText}
              </p>
            </div>
          </div>
        </section>

        {/* Penutup & Tautan Metodologi (Curved Water-Lens CTA Panel) */}
        <section
          data-liquid=""
          className="liquid-glass flex flex-col gap-4 rounded-[2rem] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div>
            <h2 className="text-base font-bold text-[var(--ink-primary)] sm:text-lg">
              Siap Menyusun Peta Jalan Kuliah & Kariermu?
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Kamu bisa masuk dengan akun kampus, mengisi profil sendiri, atau mencoba akun contoh
              lebih dulu. Untuk melihat dokumentasi teknis dan arsitektur, buka halaman{' '}
              <Link
                to="/metodologi"
                className="font-semibold text-[var(--prism-violet-ink)] underline"
              >
                Metodologi Teknis
              </Link>
              .
            </p>
          </div>
          <Link
            to="/onboarding"
            data-liquid=""
            className="liquid-glass-btn-primary group min-h-[46px] shrink-0 pl-5 pr-2 text-sm font-semibold"
          >
            <span>Masuk & Mulai Pemetaan</span>
            <LiquidIcon icon={ArrowRight} size="xs" tone="prism" />
          </Link>
        </section>
      </main>
    </div>
  )
}