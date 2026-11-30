import { useId } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  CheckCircle2,
  GitBranch,
  GraduationCap,
  SlidersHorizontal,
  Trophy,
  Users,
} from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import {
  formatOutputRoleLabel,
  getAxisLabelsForCluster,
  getMajorClusterMeta,
  resolveMajorCluster,
} from '../../lib/algorithms/majorCluster'
import {
  evaluatePriorKnowledgeAlignment,
  formatLearningStyle,
} from '../../lib/algorithms/profile'
import {
  LiquidIcon,
  LiquidNumber,
  type LiquidTone,
} from '../../components/ui/LiquidPrimitives'
import type { ReadinessStage } from '../../types/growdent'

function getStageBadge(stage: ReadinessStage): { label: string; badgeClass: string } {
  if (stage === 'RESEARCH_INDUSTRY_SPECIALIST') {
    return { label: 'Siap Karier & Riset', badgeClass: 'liquid-badge-mint' }
  }
  if (stage === 'COMPETITION_READY') {
    return { label: 'Siap Berkarya & Lomba', badgeClass: 'liquid-badge-blue' }
  }
  return { label: 'Tahap Bangun Fondasi', badgeClass: 'liquid-badge-violet' }
}

function ReadinessRadarSvg({
  values,
  labels,
}: {
  values: [number, number, number, number]
  labels: [string, string, string, string]
}) {
  const gradId = useId()
  const cx = 210
  const cy = 132
  const maxR = 76
  const [vTop, vRight, vBottom, vLeft] = values

  const ptTop = { x: cx, y: cy - (vTop / 100) * maxR }
  const ptRight = { x: cx + (vRight / 100) * maxR, y: cy }
  const ptBottom = { x: cx, y: cy + (vBottom / 100) * maxR }
  const ptLeft = { x: cx - (vLeft / 100) * maxR, y: cy }

  const polygonPoints = `${ptTop.x},${ptTop.y} ${ptRight.x},${ptRight.y} ${ptBottom.x},${ptBottom.y} ${ptLeft.x},${ptLeft.y}`

  return (
    <svg
      viewBox="0 0 420 264"
      className="mx-auto h-56 w-full max-w-[420px]"
      role="img"
      aria-label={`Diagram kesiapan studi dan karier: ${labels[0]} ${vTop}, ${labels[1]} ${vRight}, ${labels[2]} ${vBottom}, ${labels[3]} ${vLeft}`}
    >
      <defs>
        <linearGradient id={`${gradId}-fill`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(167, 139, 250, 0.3)" />
          <stop offset="50%" stopColor="rgba(56, 189, 248, 0.24)" />
          <stop offset="100%" stopColor="rgba(52, 211, 153, 0.3)" />
        </linearGradient>
        <linearGradient id={`${gradId}-stroke`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(167, 139, 250, 0.85)" />
          <stop offset="52%" stopColor="rgba(56, 189, 248, 0.85)" />
          <stop offset="100%" stopColor="rgba(52, 211, 153, 0.85)" />
        </linearGradient>
      </defs>

      {[0.25, 0.5, 0.75, 1].map((ratio) => (
        <polygon
          key={ratio}
          points={`${cx},${cy - maxR * ratio} ${cx + maxR * ratio},${cy} ${cx},${cy + maxR * ratio} ${cx - maxR * ratio},${cy}`}
          fill="none"
          stroke="var(--border-strong)"
          strokeOpacity={ratio === 1 ? '0.62' : '0.36'}
          strokeWidth="1"
        />
      ))}

      <line
        x1={cx}
        y1={cy - maxR}
        x2={cx}
        y2={cy + maxR}
        stroke="var(--border-strong)"
        strokeOpacity="0.42"
        strokeWidth="1"
      />
      <line
        x1={cx - maxR}
        y1={cy}
        x2={cx + maxR}
        y2={cy}
        stroke="var(--border-strong)"
        strokeOpacity="0.42"
        strokeWidth="1"
      />

      {/* Area Skor Prisma Transparan */}
      <polygon
        points={polygonPoints}
        fill={`url(#${gradId}-fill)`}
        stroke={`url(#${gradId}-stroke)`}
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Tetesan Simpul Kaca */}
      {[
        { pt: ptTop, fill: 'rgba(167, 139, 250, 0.42)', stroke: 'rgba(167, 139, 250, 0.92)' },
        { pt: ptRight, fill: 'rgba(56, 189, 248, 0.42)', stroke: 'rgba(56, 189, 248, 0.92)' },
        { pt: ptBottom, fill: 'rgba(52, 211, 153, 0.42)', stroke: 'rgba(52, 211, 153, 0.92)' },
        { pt: ptLeft, fill: 'rgba(167, 139, 250, 0.42)', stroke: 'rgba(167, 139, 250, 0.92)' },
      ].map(({ pt, fill, stroke }, idx) => (
        <g key={idx}>
          <circle cx={pt.x} cy={pt.y} r="6" fill={fill} stroke={stroke} strokeWidth="1.5" />
          <circle cx={pt.x - 1.4} cy={pt.y - 1.4} r="1.5" fill="rgba(255,255,255,0.85)" />
        </g>
      ))}

      <text
        x={cx}
        y={cy - maxR - 14}
        textAnchor="middle"
        fill="var(--ink-primary)"
        className="font-sans text-[11px] font-semibold"
      >
        {labels[0]} ({vTop})
      </text>
      <text
        x={cx + maxR + 10}
        y={cy + 4}
        textAnchor="start"
        fill="var(--ink-primary)"
        className="font-sans text-[11px] font-semibold"
      >
        {labels[1]} ({vRight})
      </text>
      <text
        x={cx}
        y={cy + maxR + 22}
        textAnchor="middle"
        fill="var(--ink-primary)"
        className="font-sans text-[11px] font-semibold"
      >
        {labels[2]} ({vBottom})
      </text>
      <text
        x={cx - maxR - 10}
        y={cy + 4}
        textAnchor="end"
        fill="var(--ink-primary)"
        className="font-sans text-[11px] font-semibold"
      >
        {labels[3]} ({vLeft})
      </text>
    </svg>
  )
}

export function DashboardPage() {
  const { profile } = useProfile()
  if (!profile) return null

  const { state_vector_st: st } = profile
  const cluster = resolveMajorCluster(profile.study_program, profile.major_cluster)
  const clusterMeta = getMajorClusterMeta(profile.study_program, cluster)
  const axisLabels = getAxisLabelsForCluster(cluster)
  const alignment = evaluatePriorKnowledgeAlignment(
    profile.school_background,
    profile.study_program,
    cluster,
  )
  const stageBadge = getStageBadge(profile.readiness_stage)

  const roadmapDescByCluster = {
    KOMPUTASI_IT:
      'Ikuti misi belajar mingguan untuk membangun aplikasi, proyek data/AI, dan portofolio siap karier.',
    TEKNIK:
      'Ikuti misi praktik mandiri di luar kelas untuk memperkuat pemahaman alat, simulasi, dan rancangan proyek.',
    EKONOMI_BISNIS:
      'Latih analisis keuangan, bedah studi kasus bisnis, dan validasi pasar lewat misi belajar mingguan.',
    HUMANIORA_PENDIDIKAN:
      'Perkuat riset empiris, karya tulis, dan produksi media kreatif lewat misi belajar bertahap.',
  } as const

  const primaryWorkspaceCards: Array<{
    to: string
    badge: string
    badgeClass: string
    tone: LiquidTone
    title: string
    desc: string
    icon: typeof GitBranch
    cta: string
  }> = [
    {
      to: '/app/krs',
      badge: 'Utama · KRS',
      badgeClass: 'liquid-badge-violet',
      tone: 'violet',
      title: 'Rencana KRS & Urutan Mata Kuliah',
      desc: 'Cek mata kuliah yang sudah bisa diambil tanpa salah syarat, pantau beban praktik, dan tajamkan pilihan studi sesuai arah kariermu.',
      icon: GitBranch,
      cta: 'Susun Rencana KRS',
    },
    {
      to: '/app/roadmap',
      badge: 'Utama · Misi',
      badgeClass: 'liquid-badge-mint',
      tone: 'mint',
      title: 'Peta Jalan & Misi Belajar',
      desc: roadmapDescByCluster[cluster],
      icon: BookOpen,
      cta: 'Buka Misi Belajar',
    },
  ]

  const supportWorkspaceCards: Array<{
    to: string
    tone: LiquidTone
    title: string
    desc: string
    icon: typeof Trophy
    cta: string
  }> = [
    {
      to: '/app/lomba',
      tone: 'violet',
      title: 'Info Lomba & Kompetisi',
      desc: 'Temukan lomba yang cocok dengan semester dan bidangmu dari berbagai sumber media tanpa duplikat.',
      icon: Trophy,
      cta: 'Lihat Peluang Lomba',
    },
    {
      to: '/app/beasiswa',
      tone: 'blue',
      title: 'Info Beasiswa & Kriteria',
      desc: 'Pantau peluang beasiswa yang otomatis dikelompokkan sesuai semester, kategori bantuan, dan sumber resminya.',
      icon: GraduationCap,
      cta: 'Lihat Info Beasiswa',
    },
    {
      to: '/app/tim',
      tone: 'mint',
      title: 'Cari Rekan Tim Lintas Jurusan',
      desc: 'Temukan partner dengan peran berbeda (Teknis, Peneliti, Desain, Bisnis) untuk ikut lomba atau proyek bersama.',
      icon: Users,
      cta: 'Buka Papan Tim',
    },
    {
      to: '/app/copilot',
      tone: 'prism',
      title: 'Asisten AI Growdent',
      desc: 'Tanya strategi studi, karier, peluang, cara pakai Growdent, atau bedah potongan pedoman kampusmu.',
      icon: Bot,
      cta: 'Mulai Diskusi AI',
    },
  ]

  const axisCards: Array<{
    label: string
    short: string
    value: number
    tone: LiquidTone
  }> = [
    {
      label: axisLabels[0].fullLabel,
      short: axisLabels[0].shortLabel,
      value: st.c_acad,
      tone: 'violet',
    },
    {
      label: axisLabels[1].fullLabel,
      short: axisLabels[1].shortLabel,
      value: st.c_prac,
      tone: 'blue',
    },
    {
      label: axisLabels[2].fullLabel,
      short: axisLabels[2].shortLabel,
      value: st.c_comp,
      tone: 'mint',
    },
    {
      label: axisLabels[3].fullLabel,
      short: axisLabels[3].shortLabel,
      value: st.c_collab,
      tone: 'prism',
    },
  ]

  const weakestCard = [...axisCards].sort((a, b) => a.value - b.value)[0]

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Header Profil Ringkas */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <LiquidNumber size="sm" tone="violet" className="px-2.5 text-[11px]">
              Semester {profile.active_semester}
            </LiquidNumber>
            <span className="liquid-badge-blue rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
              {clusterMeta.shortLabel}
            </span>
            {profile.university && (
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                {profile.university}
              </span>
            )}
          </div>
          <h1 className="truncate text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
            Halo,{' '}
            <span className="font-editorial font-normal italic text-[var(--prism-violet-ink)]">
              {profile.full_name}
            </span>
          </h1>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
            {profile.study_program} · Target Karier:{' '}
            <strong className="font-semibold text-[var(--ink-primary)]">
              {formatOutputRoleLabel(profile.target_output_role)}
            </strong>{' '}
            · {formatLearningStyle(profile.learning_style)}
          </p>
        </div>

        <Link
          to="/onboarding"
          data-liquid=""
          className="liquid-glass-btn group min-h-[44px] shrink-0 pl-2 pr-4 text-xs font-semibold sm:text-sm"
        >
          <LiquidIcon icon={SlidersHorizontal} size="xs" tone="blue" />
          <span>Ubah Profil / Tes Awal</span>
        </Link>
      </div>

      {/* Peta Kesiapan 4 Bidang + Rekomendasi Arah Pengembangan */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="content-surface min-w-0 p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--ink-primary)]">
              Peta Kesiapan Saat Ini
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${stageBadge.badgeClass}`}
            >
              {stageBadge.label}
            </span>
          </div>

          <div className="mt-2">
            <ReadinessRadarSvg
              values={[st.c_acad, st.c_prac, st.c_comp, st.c_collab]}
              labels={[
                axisLabels[0].shortLabel,
                axisLabels[1].shortLabel,
                axisLabels[2].shortLabel,
                axisLabels[3].shortLabel,
              ]}
            />
          </div>

          {profile.diagnostic_summary?.completed && (
            <div className="mt-1 flex items-center justify-center gap-2 text-xs font-medium text-[var(--prism-mint-ink)]">
              <LiquidIcon icon={CheckCircle2} size="xs" tone="mint" />
              <span>Sudah terkalibrasi lewat Tes Pemetaan Awal prodi</span>
            </div>
          )}
        </section>

        <section className="content-surface flex min-w-0 flex-col justify-between p-5 lg:col-span-7">
          <div>
            <span className="liquid-badge-blue inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
              Saran Fokus Pengembangan Semester Ini
            </span>
            <h2 className="mt-2.5 text-lg font-bold text-[var(--ink-primary)] sm:text-xl">
              {alignment.focus}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {alignment.bridgingNote}
            </p>
            <div className="mt-3.5 rounded-2xl border border-[var(--prism-violet-border)] bg-[var(--prism-violet-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--ink-secondary)] backdrop-blur-md">
              Area yang paling berpeluang ditingkatkan sekarang adalah{' '}
              <strong className="font-semibold text-[var(--ink-primary)]">
                {weakestCard.label} ({weakestCard.value}/100)
              </strong>
              . Mulai dari misi teratas di halaman Peta Jalan & Misi untuk menaikkan skornya.
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[var(--border-ledger)] pt-4 sm:grid-cols-4">
            {axisCards.map((item) => (
              <div
                key={item.label}
                data-liquid=""
                className="liquid-card-interactive group overflow-hidden rounded-2xl border border-[var(--border-ledger)] bg-[var(--surface-content-solid)] p-3"
              >
                <div className="flex items-baseline justify-between gap-1">
                  <LiquidNumber tone={item.tone} size="md" className="px-2.5">
                    {item.value}
                  </LiquidNumber>
                  <span className="font-mono-data text-[10px] text-[var(--ink-muted)]">/100</span>
                </div>
                <div className="liquid-progress-track mt-2.5 !h-1.5">
                  <div className="liquid-progress-fill" style={{ width: `${item.value}%` }} />
                </div>
                <p className="mt-2 text-xs font-semibold leading-snug text-[var(--ink-primary)]">
                  {item.short}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Bagian 1: Ruang Utama Studi & Karier */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            Ruang Utama: Rencana Studi & Karier
          </h2>
          <span className="text-xs text-[var(--ink-muted)]">
            Fokus harian untuk menyusun kuliah dan skill kamu
          </span>
        </div>

        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {primaryWorkspaceCards.map(({ to, badge, badgeClass, tone, title, desc, icon, cta }) => (
            <Link
              key={to}
              to={to}
              data-liquid=""
              className="content-surface liquid-card-interactive group flex min-w-0 flex-col justify-between overflow-hidden p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--prism-violet-border)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}
                  >
                    {badge}
                  </span>
                  <LiquidIcon icon={icon} tone={tone} size="md" />
                </div>
                <h3 className="mt-3.5 text-base font-bold text-[var(--ink-primary)]">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">{desc}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--prism-violet-ink)]">
                <span>{cta}</span>
                <ArrowUpRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Bagian 2: Ruang Pendukung Peluang, Beasiswa & Bantuan AI */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            Peluang Lomba, Beasiswa, Tim & Asisten AI
          </h2>
          <span className="text-xs text-[var(--ink-muted)]">
            Fitur pendukung untuk memperluas pengalaman di luar kelas
          </span>
        </div>

        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {supportWorkspaceCards.map(({ to, tone, title, desc, icon, cta }) => (
            <Link
              key={to}
              to={to}
              data-liquid=""
              className="content-surface liquid-card-interactive group flex min-w-0 flex-col justify-between overflow-hidden p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--prism-blue-border)]"
            >
              <div>
                <LiquidIcon icon={icon} tone={tone} size="sm" />
                <h3 className="mt-3.5 text-sm font-bold text-[var(--ink-primary)]">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">{desc}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--prism-violet-ink)]">
                <span>{cta}</span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}