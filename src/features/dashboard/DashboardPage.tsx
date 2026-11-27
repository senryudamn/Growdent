import { Link } from 'react-router-dom'
import { BookOpen, FileText, GitBranch, Trophy, Users } from 'lucide-react'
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
  formatReadinessLabel,
} from '../../lib/algorithms/profile'

function StateRadarSvg({
  cAcad,
  cPrac,
  cComp,
  cCollab,
}: {
  cAcad: number
  cPrac: number
  cComp: number
  cCollab: number
}) {
  const cx = 185
  const cy = 125
  const maxR = 76

  const pTop = `${cx},${cy - (cAcad / 100) * maxR}`
  const pRight = `${cx + (cPrac / 100) * maxR},${cy}`
  const pBottom = `${cx},${cy + (cComp / 100) * maxR}`
  const pLeft = `${cx - (cCollab / 100) * maxR},${cy}`

  return (
    <svg
      viewBox="0 0 370 250"
      className="mx-auto h-56 w-full max-w-[370px]"
      role="img"
      aria-label={`Diagram 4 sumbu vektor kompetensi St: C-acad ${cAcad}, C-prac ${cPrac}, C-comp ${cComp}, C-collab ${cCollab}`}
    >
      {[0.25, 0.5, 0.75, 1].map((ratio) => (
        <polygon
          key={ratio}
          points={`${cx},${cy - maxR * ratio} ${cx + maxR * ratio},${cy} ${cx},${cy + maxR * ratio} ${cx - maxR * ratio},${cy}`}
          fill="none"
          stroke="#d8ddd4"
          strokeWidth="1"
        />
      ))}
      <line x1={cx} y1={cy - maxR} x2={cx} y2={cy + maxR} stroke="#d8ddd4" strokeWidth="1" />
      <line x1={cx - maxR} y1={cy} x2={cx + maxR} y2={cy} stroke="#d8ddd4" strokeWidth="1" />

      <polygon
        points={`${pTop} ${pRight} ${pBottom} ${pLeft}`}
        fill="rgba(27, 77, 62, 0.18)"
        stroke="#1b4d3e"
        strokeWidth="2"
      />

      <text
        x={cx}
        y={cy - maxR - 14}
        textAnchor="middle"
        className="fill-[#14211d] font-mono text-[11px] font-semibold"
      >
        C-acad ({cAcad})
      </text>
      <text
        x={cx + maxR + 12}
        y={cy + 4}
        textAnchor="start"
        className="fill-[#14211d] font-mono text-[11px] font-semibold"
      >
        C-prac ({cPrac})
      </text>
      <text
        x={cx}
        y={cy + maxR + 22}
        textAnchor="middle"
        className="fill-[#14211d] font-mono text-[11px] font-semibold"
      >
        C-comp ({cComp})
      </text>
      <text
        x={cx - maxR - 12}
        y={cy + 4}
        textAnchor="end"
        className="fill-[#14211d] font-mono text-[11px] font-semibold"
      >
        C-collab ({cCollab})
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

  const roadmapDescByCluster = {
    KOMPUTASI_IT: 'Tutup celah rekayasa perangkat lunak, API, dan proyek AI lewat misi belajar mikro.',
    TEKNIK: 'Tutup celah sensor, PLC, dan praktikum lapangan lewat misi belajar mikro.',
    EKONOMI_BISNIS: 'Tutup celah pemodelan keuangan, business case, dan validasi pasar P2MW lewat misi mikro.',
    HUMANIORA_PENDIDIKAN: 'Tutup celah riset empiris, karya ilmiah, dan produksi media edukasi lewat misi mikro.',
  } as const

  const quickModules = [
    {
      to: '/app/krs',
      title: 'Smart KRS & DAG Prasyarat',
      desc: 'Validasi rencana KRS semester depan, jalur kritis, dan keseimbangan beban studi.',
      icon: GitBranch,
      tag: 'Modul 2',
    },
    {
      to: '/app/roadmap',
      title: 'Hidden Curriculum Roadmap',
      desc: roadmapDescByCluster[cluster],
      icon: BookOpen,
      tag: 'Modul 3',
    },
    {
      to: '/app/lomba',
      title: 'Radar Lomba 3 Klasemen',
      desc: 'Saring PKM, P2MW, GEMASTIK, dan kompetisi lintas media berdasarkan M_score.',
      icon: Trophy,
      tag: 'Modul 4',
    },
    {
      to: '/app/tim',
      title: 'Team Board Lintas Jurusan',
      desc: 'Cari rekan peran komplementer (Eksekutor, Peneliti, Kreator, Strategis Bisnis).',
      icon: Users,
      tag: 'Modul 5',
    },
    {
      to: '/app/copilot',
      title: 'AI Campus Copilot (RAG UNY)',
      desc: 'Tanya peraturan akademik UNY bersitasi halaman atau buat draf tiket DPA.',
      icon: FileText,
      tag: 'Modul 6',
    },
  ]

  const axisCards = [
    { ...axisLabels[0], v: st.c_acad },
    { ...axisLabels[1], v: st.c_prac },
    { ...axisLabels[2], v: st.c_comp },
    { ...axisLabels[3], v: st.c_collab },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-data text-xs text-[var(--forest-700)]">
            IKHTISAR MAHASISWA · SEMESTER {profile.active_semester} · {clusterMeta.shortLabel.toUpperCase()}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[var(--ink-primary)]">
            {profile.full_name}
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            {profile.study_program} · Target: {formatOutputRoleLabel(profile.target_output_role)} ·{' '}
            {formatLearningStyle(profile.learning_style)}
          </p>
        </div>
        <Link
          to="/onboarding"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-white px-4 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
        >
          Kalibrasi Ulang Profil
        </Link>
      </div>

      {/* Ringkasan Vektor St + Matriks Prior-Knowledge Alignment */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="ledger-panel p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--ink-primary)]">Vektor Kompetensi (St)</h2>
            <span className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
              {formatReadinessLabel(profile.readiness_stage)}
            </span>
          </div>
          <div className="mt-3">
            <StateRadarSvg
              cAcad={st.c_acad}
              cPrac={st.c_prac}
              cComp={st.c_comp}
              cCollab={st.c_collab}
            />
          </div>
        </section>

        <section className="ledger-panel flex flex-col justify-between p-5 lg:col-span-7">
          <div>
            <p className="font-mono-data text-xs font-semibold text-[var(--ochre-ink)]">
              PENYELARASAN PENGETAHUAN AWAL · {alignment.label.toUpperCase()}
            </p>
            <h2 className="mt-1.5 text-lg font-bold text-[var(--ink-primary)]">
              {alignment.focus}
            </h2>
            <p className="mt-2 text-sm text-[var(--ink-secondary)]">{alignment.bridgingNote}</p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[var(--border-ledger)] pt-4 sm:grid-cols-4">
            {axisCards.map((item) => (
              <div
                key={item.code}
                className="rounded-lg border border-[var(--border-ledger)] bg-[var(--bg-canvas)] p-3"
              >
                <p className="font-mono-data text-xs text-[var(--ink-muted)]">{item.code}</p>
                <p className="mt-1 font-mono-data text-xl font-bold text-[var(--forest-700)]">
                  {item.v}
                </p>
                <p className="text-xs text-[var(--ink-secondary)]">{item.shortLabel}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Daftar Akses Modul Operasional */}
      <section>
        <h2 className="text-base font-bold text-[var(--ink-primary)]">Ruang Kerja Modul Growdent</h2>
        <div className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {quickModules.map(({ to, title, desc, icon: Icon, tag }) => (
            <Link
              key={to}
              to={to}
              className="ledger-panel flex flex-col justify-between p-5 transition-colors hover:border-[var(--forest-700)]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                    {tag}
                  </span>
                  <Icon className="h-4 w-4 text-[var(--ink-secondary)]" aria-hidden="true" />
                </div>
                <h3 className="mt-2.5 text-base font-bold text-[var(--ink-primary)]">{title}</h3>
                <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">{desc}</p>
              </div>
              <span className="mt-4 text-xs font-semibold text-[var(--forest-700)] underline">
                Buka modul
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}