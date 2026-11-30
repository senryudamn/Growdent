import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  Bot,
  Compass,
  GitBranch,
  GraduationCap,
  Trophy,
  Users,
} from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import {
  LiquidAmbientBackdrop,
  LiquidIcon,
  LiquidNumber,
  ScrollProgressBar,
  ThemeTogglePill,
  type LiquidTone,
} from '../../components/ui/LiquidPrimitives'

const CAREER_JOURNEY_STAGES: Array<{
  phase: string
  badgeClass: string
  tone: LiquidTone
  title: string
  detail: string
}> = [
  {
    phase: 'Semester 1-2',
    badgeClass: 'liquid-badge-violet',
    tone: 'violet',
    title: 'Kenali Titik Awal & Bangun Fondasi',
    detail: 'Pemetaan awal sesuai prodi dan bekal sekolah agar transisi kuliah lebih terarah.',
  },
  {
    phase: 'Semester 3-4',
    badgeClass: 'liquid-badge-blue',
    tone: 'blue',
    title: 'Susun KRS Aman & Tajamkan Skill',
    detail:
      'Atur urutan mata kuliah tanpa tabrakan syarat sekaligus tutup celah materi di luar kelas.',
  },
  {
    phase: 'Semester 5-6',
    badgeClass: 'liquid-badge-mint',
    tone: 'mint',
    title: 'Bangun Portofolio, Lomba & Kolaborasi',
    detail:
      'Ubah proyek dan latihan mandiri menjadi bukti karya nyata, ikuti lomba, atau cari rekan tim.',
  },
  {
    phase: 'Semester 7-8',
    badgeClass: 'liquid-badge-violet',
    tone: 'prism',
    title: 'Siap Karier, Magang & Tugas Akhir',
    detail:
      'Arsipkan rekam jejak belajar dan karya sebagai bekal magang, riset, atau masuk dunia kerja.',
  },
]

const CORE_PILLARS: Array<{
  icon: typeof Compass
  tone: LiquidTone
  title: string
  desc: string
}> = [
  {
    icon: Compass,
    tone: 'violet',
    title: 'Peta Jalan Kuliah & Karier',
    desc: 'Ubah tujuan kariermu menjadi langkah belajar yang terukur, disesuaikan dengan jurusan dan ritme belajarmu.',
  },
  {
    icon: GitBranch,
    tone: 'blue',
    title: 'Perencanaan KRS Sesuai Arah',
    desc: 'Impor daftar mata kuliah dari SIAKAD kampusmu, cek urutan syarat sebelum perwalian, dan jaga beban praktik tetap seimbang.',
  },
  {
    icon: BookOpen,
    tone: 'mint',
    title: 'Misi Belajar & Bukti Karya Mandiri',
    desc: 'Lengkapi materi kelas dengan tutorial video dan bahan bacaan, lalu simpan bukti karya lewat Google Drive, portofolio, atau GitHub.',
  },
]

const SUPPORT_FEATURES: Array<{
  icon: typeof Trophy
  tone: LiquidTone
  title: string
  desc: string
}> = [
  {
    icon: Trophy,
    tone: 'violet',
    title: 'Info Lomba & Kompetisi',
    desc: 'Kumpulan informasi kompetisi dari berbagai kanal yang disaring agar sesuai dengan semester dan bidang minatmu.',
  },
  {
    icon: GraduationCap,
    tone: 'blue',
    title: 'Info Beasiswa Terfilter',
    desc: 'Peluang beasiswa yang otomatis dikelompokkan sesuai semester aktif, kategori bantuan, dan sumber resminya.',
  },
  {
    icon: Users,
    tone: 'mint',
    title: 'Cari Rekan Tim Lintas Jurusan',
    desc: 'Temukan partner dengan peran berbeda (Teknis, Peneliti, Desain, Bisnis) untuk proyek atau kompetisi bersama.',
  },
  {
    icon: Bot,
    tone: 'prism',
    title: 'Asisten AI Growdent Multi-Kampus',
    desc: 'Diskusi strategi studi, karier, peluang, hingga membedah potongan pedoman akademik dari kampus mana pun.',
  },
]

export function LandingPage() {
  const { activateDemoMode } = useProfile()
  const navigate = useNavigate()

  function handleTryDemo() {
    activateDemoMode()
    navigate('/app')
  }

  return (
    <div className="relative min-h-dvh text-[var(--ink-primary)]">
      <ScrollProgressBar />
      <LiquidAmbientBackdrop />

      {/* Floating Curved Water-Lens Header */}
      <div className="sticky top-2.5 z-30 px-3 sm:px-6">
        <header
          data-liquid=""
          className="liquid-glass mx-auto flex h-14 max-w-6xl items-center justify-between gap-2.5 rounded-full px-3.5 sm:h-16 sm:px-5"
        >
          <Link
            to="/"
            className="shrink-0 font-display text-base font-extrabold tracking-tight sm:text-lg"
          >
            <span className="bg-gradient-to-r from-[var(--prism-violet-ink)] via-[var(--prism-blue-ink)] to-[var(--prism-mint-ink)] bg-clip-text text-transparent">
              GROWDENT
            </span>
          </Link>

          <nav aria-label="Navigasi Utama" className="flex items-center gap-2 sm:gap-4">
            <Link
              to="/panduan"
              className="inline-flex min-h-[44px] items-center whitespace-nowrap px-2 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--prism-violet-ink)] sm:text-sm"
            >
              <span className="sm:hidden">Panduan</span>
              <span className="hidden sm:inline">Panduan Penggunaan</span>
            </Link>
            <a
              href="#fitur-utama"
              className="hidden text-sm font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--prism-violet-ink)] md:inline"
            >
              Fitur Utama
            </a>
            <ThemeTogglePill />
            <Link
              to="/onboarding"
              data-liquid=""
              className="liquid-glass-btn-primary min-h-[42px] shrink-0 whitespace-nowrap px-4 text-xs font-semibold sm:px-5 sm:text-sm"
            >
              Masuk
            </Link>
          </nav>
        </header>
      </div>

      {/* Hero: Fokus utama pada peta jalan kuliah & pengembangan karier */}
      <section className="border-b border-[var(--border-ledger)]">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="lg:col-span-6">
            <span className="liquid-badge-blue inline-flex items-center gap-2 rounded-full px-3.5 py-1 font-mono-data text-[11px] font-semibold">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[var(--prism-mint)] shadow-[0_0_8px_var(--prism-mint-glow)]"
                aria-hidden="true"
              />
              Ruang Kerja Mahasiswa Multi-Kampus Indonesia
            </span>

            <h1
              className="mt-4 font-display font-extrabold leading-[1.1] text-[var(--ink-primary)]"
              style={{ fontSize: 'clamp(2rem, 4.1vw, 3.35rem)' }}
            >
              Rancang peta jalan kuliah dan{' '}
              <span className="font-editorial font-normal italic text-[var(--prism-violet-ink)]">
                pengembangan karier
              </span>{' '}
              dari semester awal sampai lulus.
            </h1>

            <p className="mt-5 max-w-[58ch] text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
              Growdent membantu mahasiswa dari berbagai perguruan tinggi menyusun rencana studi,
              menutup celah keterampilan di luar kelas, dan membangun portofolio terarah sesuai
              jurusan serta tujuan karier masing-masing.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/onboarding"
                data-liquid=""
                className="liquid-glass-btn-primary group min-h-[50px] pl-6 pr-2 text-sm font-semibold"
              >
                <span>Masuk & Mulai Pemetaan</span>
                <LiquidIcon icon={ArrowRight} size="sm" tone="prism" />
              </Link>
              <Link
                to="/panduan"
                data-liquid=""
                className="liquid-glass-btn min-h-[50px] px-6 text-sm font-semibold"
              >
                Panduan & Contoh Alur
              </Link>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--ink-secondary)]">
              <button
                type="button"
                onClick={handleTryDemo}
                className="min-h-[40px] font-semibold text-[var(--prism-violet-ink)] underline transition-colors hover:text-[var(--prism-blue-ink)]"
              >
                Coba langsung dengan akun contoh
              </button>
              <span className="text-[var(--ink-muted)]">
                Rencana KRS tetap dikonsultasikan bersama Dosen Pembimbing Akademik (DPA).
              </span>
            </div>
          </div>

          {/* Kanan: Alur peta perjalanan kuliah & karier per fase semester */}
          <div className="lg:col-span-6">
            <div className="content-surface p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-ledger)] pb-3.5">
                <p className="font-display text-sm font-bold text-[var(--ink-primary)]">
                  Arah Perjalanan Kuliah & Karier
                </p>
                <LiquidNumber size="sm" tone="mint" className="px-2.5 text-[10px]">
                  4 Fase
                </LiquidNumber>
              </div>

              <ol className="mt-4 space-y-3">
                {CAREER_JOURNEY_STAGES.map((stage, idx) => (
                  <li
                    key={stage.phase}
                    data-liquid=""
                    className="liquid-card-interactive group flex gap-3.5 overflow-hidden rounded-2xl border border-[var(--border-ledger)] bg-[var(--surface-content-solid)] p-3.5 transition-all duration-200 hover:border-[var(--prism-violet-border)]"
                  >
                    <LiquidNumber tone={stage.tone} size="md">
                      0{idx + 1}
                    </LiquidNumber>
                    <div className="min-w-0">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 font-mono-data text-[10px] font-semibold ${stage.badgeClass}`}
                      >
                        {stage.phase}
                      </span>
                      <p className="mt-1 text-sm font-bold text-[var(--ink-primary)]">
                        {stage.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {stage.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Fitur Utama (Roadmapping & Studi) + Fitur Pendukung */}
      <section id="fitur-utama" className="mx-auto max-w-6xl space-y-12 px-4 py-14 sm:px-6">
        <div>
          <div className="max-w-2xl">
            <span className="liquid-badge-violet inline-block rounded-full px-3 py-1 font-mono-data text-[11px] font-semibold">
              Pilar Inti
            </span>
            <h2 className="mt-3 text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
              Fokus Utama: Peta Jalan Studi dan Karier
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
              Dirancang agar kamu tahu langkah belajar yang perlu diambil semester ini, mata kuliah
              mana yang mendukung tujuan kariermu, dan bukti karya apa yang perlu dikumpulkan.
            </p>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {CORE_PILLARS.map(({ icon, tone, title, desc }) => (
              <article
                key={title}
                data-liquid=""
                className="content-surface liquid-card-interactive group overflow-hidden p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--prism-violet-border)]"
              >
                <LiquidIcon icon={icon} tone={tone} size="lg" />
                <h3 className="mt-4 text-base font-bold text-[var(--ink-primary)]">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">{desc}</p>
              </article>
            ))}
          </div>
        </div>

        {/* Fitur Pendukung */}
        <div className="border-t border-[var(--border-ledger)] pt-10">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-[var(--ink-primary)] sm:text-2xl">
                Fitur Pendukung di Dalam Ruang Kerja
              </h2>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Lengkapi perjalanan kuliahmu dengan info lomba, beasiswa, rekan tim, dan asisten AI
                multi-kampus.
              </p>
            </div>
            <Link
              to="/panduan"
              className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[var(--prism-violet-ink)] underline transition-colors hover:text-[var(--prism-blue-ink)]"
            >
              Lihat panduan penggunaan
            </Link>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SUPPORT_FEATURES.map(({ icon, tone, title, desc }) => (
              <article
                key={title}
                data-liquid=""
                className="content-surface liquid-card-interactive group overflow-hidden p-4 transition-all duration-200 hover:border-[var(--prism-blue-border)]"
              >
                <div className="flex items-center gap-3">
                  <LiquidIcon icon={icon} tone={tone} size="sm" />
                  <h3 className="text-sm font-bold leading-snug text-[var(--ink-primary)]">
                    {title}
                  </h3>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">{desc}</p>
              </article>
            ))}
          </div>
        </div>

        {/* Ajakan Memulai (Curved Water-Lens CTA Panel) */}
        <div
          data-liquid=""
          className="liquid-glass flex flex-col gap-4 rounded-[2rem] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7"
        >
          <div className="max-w-xl">
            <h2 className="text-lg font-bold text-[var(--ink-primary)] sm:text-xl">
              Mulai susun peta jalan kuliah dan kariermu hari ini
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Pilih kampus dan program studimu, lengkapi pemetaan awal 5 soal singkat, lalu langsung
              gunakan rencana studi dan misi belajar yang relevan untukmu.
            </p>
          </div>
          <Link
            to="/onboarding"
            data-liquid=""
            className="liquid-glass-btn-primary group min-h-[48px] shrink-0 pl-5 pr-2 text-sm font-semibold"
          >
            <span>Masuk & Mulai</span>
            <LiquidIcon icon={ArrowRight} size="sm" tone="mint" />
          </Link>
        </div>
      </section>

      {/* Footer Ringkas */}
      <footer className="border-t border-[var(--border-ledger)] bg-[var(--surface-content)] backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-[var(--ink-secondary)] sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:text-sm">
          <p className="font-medium text-[var(--ink-primary)]">
            Growdent · Pendamping Rencana Kuliah, Karier & Peluang Mahasiswa Indonesia
          </p>
          <div className="flex flex-wrap gap-5">
            <Link
              to="/panduan"
              className="font-medium transition-colors hover:text-[var(--prism-violet-ink)] hover:underline"
            >
              Panduan Penggunaan
            </Link>
            <Link
              to="/metodologi"
              className="font-medium transition-colors hover:text-[var(--prism-violet-ink)] hover:underline"
            >
              Metodologi Teknis
            </Link>
            <Link
              to="/onboarding"
              className="font-medium text-[var(--prism-violet-ink)] hover:underline"
            >
              Mulai Pemetaan
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}