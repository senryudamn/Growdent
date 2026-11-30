import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  CheckCircle2,
  Database,
  GraduationCap,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import { supabase } from '../../lib/supabase'
import { getDefaultRoleForMajor, resolveMajorCluster } from '../../lib/algorithms/majorCluster'
import {
  computeTeamComplementarity,
  type TeamMemberSlot,
  type TeamRecruitmentItem,
  type WorkScheduleOption,
} from '../../lib/algorithms/growth'
import {
  LiquidIcon,
  LiquidNumber,
  LiquidSkeleton,
} from '../../components/ui/LiquidPrimitives'
import { COMPETITIONS_CATALOG, INITIAL_TEAM_RECRUITMENTS } from '../growthData'
import type { TeamRole } from '../../types/growdent'

const TEAMS_STORAGE_KEY = 'growdent_teams_v1'
const ALL_ROLES: TeamRole[] = ['HACKER', 'RESEARCHER', 'DESIGNER', 'HUSTLER']
const VALID_ROLES = new Set<TeamRole>(ALL_ROLES)

const ROLE_DISPLAY_LABELS: Record<TeamRole, string> = {
  HACKER: 'Teknis / Builder (Coding, Alat & Purwarupa)',
  RESEARCHER: 'Peneliti & Data (Riset, KTI & Analisis)',
  DESIGNER: 'Desain & Visual (UI/UX, Video & Poster)',
  HUSTLER: 'Bisnis & Pitching (Strategi, Keuangan & Presentasi)',
}

const ROLE_SHORT_LABELS: Record<TeamRole, string> = {
  HACKER: 'Teknis / Builder',
  RESEARCHER: 'Peneliti & Data',
  DESIGNER: 'Desain & Visual',
  HUSTLER: 'Bisnis & Pitching',
}

interface SupabaseTeamOpeningRow {
  id: string
  competition_id: string
  competition_title: string
  team_name: string
  creator_major: string
  creator_role: string
  filled_roles: TeamMemberSlot[] | null
  open_roles: string[] | null
  work_schedule: string
  pitch_summary: string
  status: string
}

function countLocalVerifiedProofs(): number {
  const uniqueIds = new Set<string>()
  for (const key of ['growdent_proofs_v2', 'growdent_proofs_v1']) {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) continue
      const parsed = JSON.parse(raw) as Record<string, unknown>
      for (const id of Object.keys(parsed)) uniqueIds.add(id)
    } catch {
      // abaikan entri rusak
    }
  }
  return uniqueIds.size
}

function mapRowToTeam(row: SupabaseTeamOpeningRow): TeamRecruitmentItem {
  const creatorRole = VALID_ROLES.has(row.creator_role as TeamRole)
    ? (row.creator_role as TeamRole)
    : 'HACKER'
  const openRoles = (row.open_roles ?? []).filter((r): r is TeamRole =>
    VALID_ROLES.has(r as TeamRole),
  )
  const filledRoles = Array.isArray(row.filled_roles) ? row.filled_roles : []
  const schedule: WorkScheduleOption =
    row.work_schedule === 'Siang / Sela Kuliah' || row.work_schedule === 'Fleksibel'
      ? row.work_schedule
      : 'Malam & Akhir Pekan'

  return {
    id: row.id,
    competition_id: row.competition_id,
    competition_title: row.competition_title,
    team_name: row.team_name,
    creator_major: row.creator_major,
    creator_role: creatorRole,
    filled_roles: filledRoles,
    open_roles: openRoles,
    work_schedule: schedule,
    pitch_summary: row.pitch_summary,
    status: row.status === 'FULL' || openRoles.length === 0 ? 'FULL' : 'OPEN',
  }
}

export function TeamBoardPage() {
  const { profile, updateStateVector } = useProfile()
  const [searchParams] = useSearchParams()
  const initialCompId = searchParams.get('lomba') || ''

  const studyProgram = profile?.study_program ?? ''
  const cluster = useMemo(
    () => resolveMajorCluster(studyProgram, profile?.major_cluster),
    [studyProgram, profile?.major_cluster],
  )
  const defaultRole = useMemo(
    () => getDefaultRoleForMajor(studyProgram, cluster, profile?.target_output_role),
    [studyProgram, cluster, profile?.target_output_role],
  )

  const [teams, setTeams] = useState<TeamRecruitmentItem[]>(() => {
    try {
      const raw = localStorage.getItem(TEAMS_STORAGE_KEY)
      return raw ? (JSON.parse(raw) as TeamRecruitmentItem[]) : INITIAL_TEAM_RECRUITMENTS
    } catch {
      return INITIAL_TEAM_RECRUITMENTS
    }
  })

  const [syncSource, setSyncSource] = useState<'SUPABASE' | 'LOKAL'>('LOKAL')
  const [loadingTeams, setLoadingTeams] = useState<boolean>(Boolean(supabase))
  const [dbError, setDbError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  const [userRole, setUserRole] = useState<TeamRole>(defaultRole)
  const [userSchedule, setUserSchedule] = useState<WorkScheduleOption>('Malam & Akhir Pekan')
  const [targetCompId, setTargetCompId] = useState<string>(initialCompId)
  const [notice, setNotice] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [submittingTeam, setSubmittingTeam] = useState(false)
  const [joiningTeamId, setJoiningTeamId] = useState<string | null>(null)

  const [newTeamName, setNewTeamName] = useState('')
  const [newCompId, setNewCompId] = useState(COMPETITIONS_CATALOG[0].id)
  const [newOpenRoles, setNewOpenRoles] = useState<TeamRole[]>(() =>
    ALL_ROLES.filter((r) => r !== defaultRole).slice(0, 2),
  )
  const [newPitch, setNewPitch] = useState('')

  const userVerifiedCount = countLocalVerifiedProofs()

  useEffect(() => {
    setUserRole(defaultRole)
  }, [defaultRole])

  useEffect(() => {
    setNewOpenRoles((prev) => {
      const filtered = prev.filter((r) => r !== userRole)
      return filtered.length > 0 ? filtered : ALL_ROLES.filter((r) => r !== userRole).slice(0, 2)
    })
  }, [userRole])

  useEffect(() => {
    if (!supabase) {
      setLoadingTeams(false)
      setSyncSource('LOKAL')
      return
    }

    let mounted = true
    async function loadLiveTeams() {
      setLoadingTeams(true)
      setDbError(null)
      try {
        const { data, error } = await supabase!
          .from('team_openings')
          .select(
            'id, competition_id, competition_title, team_name, creator_major, creator_role, filled_roles, open_roles, work_schedule, pitch_summary, status',
          )
          .order('created_at', { ascending: false })
          .limit(40)

        if (!mounted) return
        if (error) {
          setDbError(
            `Gagal menyinkronkan daftar tim terbaru (${error.message}). Menampilkan data cadangan lokal.`,
          )
          setSyncSource('LOKAL')
          return
        }

        const mapped = ((data ?? []) as SupabaseTeamOpeningRow[]).map(mapRowToTeam)
        if (mapped.length > 0) {
          setTeams(mapped)
          localStorage.setItem(TEAMS_STORAGE_KEY, JSON.stringify(mapped))
        }
        setSyncSource('SUPABASE')
      } catch (err) {
        if (!mounted) return
        setDbError(
          err instanceof Error
            ? `${err.message}. Menampilkan data cadangan lokal.`
            : 'Koneksi database terganggu. Menampilkan data cadangan lokal.',
        )
        setSyncSource('LOKAL')
      } finally {
        if (mounted) setLoadingTeams(false)
      }
    }

    void loadLiveTeams()
    return () => {
      mounted = false
    }
  }, [reloadTick])

  useEffect(() => {
    localStorage.setItem(TEAMS_STORAGE_KEY, JSON.stringify(teams))
  }, [teams])

  const rankedTeams = useMemo(() => {
    if (!profile) return []
    return teams
      .map((team) =>
        computeTeamComplementarity({
          team,
          userRole,
          userMajor: profile.study_program,
          userSchedule,
          targetCompetitionId: targetCompId || undefined,
        }),
      )
      .sort((a, b) => b.compatibilityScore - a.compatibilityScore)
  }, [teams, userRole, profile, userSchedule, targetCompId])

  if (!profile) return null

  async function handleJoinTeam(teamId: string) {
    if (!profile) return
    const targetTeam = teams.find((t) => t.id === teamId)
    if (!targetTeam) return
    if (!targetTeam.open_roles.includes(userRole)) return
    if (targetTeam.filled_roles.some((m) => m.name === profile.full_name)) return

    setNotice(null)
    setDbError(null)
    setJoiningTeamId(teamId)

    const newMember: TeamMemberSlot = {
      name: profile.full_name,
      major: profile.study_program,
      role: userRole,
      verifiedProofCount: userVerifiedCount,
    }
    const nextFilled = [...targetTeam.filled_roles, newMember]
    const nextOpen = targetTeam.open_roles.filter((r) => r !== userRole)
    const nextStatus: 'OPEN' | 'FULL' = nextOpen.length === 0 ? 'FULL' : 'OPEN'

    let persistedToDb = false

    try {
      if (supabase) {
        const { error: appErr } = await supabase.from('team_applications').insert({
          team_id: teamId,
          applicant_name: newMember.name,
          applicant_major: newMember.major,
          applicant_role: newMember.role,
          verified_proof_count: newMember.verifiedProofCount,
        })

        const { error: updErr } = await supabase
          .from('team_openings')
          .update({
            filled_roles: nextFilled,
            open_roles: nextOpen,
            status: nextStatus,
            updated_at: new Date().toISOString(),
          })
          .eq('id', teamId)

        if (!appErr && !updErr) {
          persistedToDb = true
          setSyncSource('SUPABASE')
        } else {
          setDbError(
            `Tersimpan lokal, tetapi sinkronisasi database tertunda (${appErr?.message || updErr?.message}).`,
          )
        }
      }

      setTeams((prev) =>
        prev.map((t) =>
          t.id === teamId
            ? {
                ...t,
                filled_roles: nextFilled,
                open_roles: nextOpen,
                status: nextStatus,
              }
            : t,
        ),
      )

      await updateStateVector({
        c_collab: Math.min(100, profile.state_vector_st.c_collab + 12),
      })

      setNotice(
        `Kamu bergabung sebagai ${ROLE_SHORT_LABELS[userRole]} pada "${targetTeam.team_name}"${
          persistedToDb ? ' (tersimpan otomatis dan langsung sinkron lintas perangkat)' : ''
        }. Skor Kolaborasi di Ringkasan Saya naik +12 poin.`,
      )
    } finally {
      setJoiningTeamId(null)
    }
  }

  function toggleOpenRole(role: TeamRole) {
    if (role === userRole) return
    setNewOpenRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    )
  }

  async function handleCreateTeam(e: FormEvent) {
    e.preventDefault()
    if (!profile || !newTeamName.trim() || !newPitch.trim()) return

    setNotice(null)
    setDbError(null)
    setSubmittingTeam(true)

    const comp = COMPETITIONS_CATALOG.find((c) => c.id === newCompId) ?? COMPETITIONS_CATALOG[0]
    const cleanOpen = newOpenRoles.filter((r) => r !== userRole)
    const finalOpenRoles = cleanOpen.length > 0 ? cleanOpen : ALL_ROLES.filter((r) => r !== userRole)

    const created: TeamRecruitmentItem = {
      id: `team-${Date.now()}`,
      competition_id: comp.id,
      competition_title: comp.title,
      team_name: newTeamName.trim(),
      creator_major: profile.study_program,
      creator_role: userRole,
      filled_roles: [
        {
          name: profile.full_name,
          major: profile.study_program,
          role: userRole,
          verifiedProofCount: userVerifiedCount,
        },
      ],
      open_roles: finalOpenRoles,
      work_schedule: userSchedule,
      pitch_summary: newPitch.trim(),
      status: 'OPEN',
    }

    let persistedToDb = false
    try {
      if (supabase) {
        const { error: insertErr } = await supabase.from('team_openings').insert({
          id: created.id,
          competition_id: created.competition_id,
          competition_title: created.competition_title,
          team_name: created.team_name,
          creator_major: created.creator_major,
          creator_role: created.creator_role,
          filled_roles: created.filled_roles,
          open_roles: created.open_roles,
          work_schedule: created.work_schedule,
          pitch_summary: created.pitch_summary,
          status: created.status,
        })

        if (!insertErr) {
          persistedToDb = true
          setSyncSource('SUPABASE')
        } else {
          setDbError(
            `Lowongan tampil lokal, tetapi gagal menyimpannya ke database (${insertErr.message}).`,
          )
        }
      }

      setTeams((prev) => [created, ...prev])
      setNewTeamName('')
      setNewPitch('')
      setShowCreateForm(false)
      setNotice(
        `Lowongan tim "${created.team_name}" berhasil dipublikasikan${
          persistedToDb ? ' dan langsung muncul bagi mahasiswa lain.' : ' pada sesi lokal.'
        }`,
      )
    } finally {
      setSubmittingTeam(false)
    }
  }

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Floating Control Layer: Sub-Navigasi Kapsul Lensa Air */}
      <nav
        aria-label="Navigasi Ruang Peluang"
        data-liquid=""
        className="liquid-glass inline-flex flex-wrap items-center gap-1.5 rounded-full p-1.5"
      >
        <Link
          to="/app/lomba"
          className="group inline-flex min-h-[42px] items-center gap-2 rounded-full pl-1.5 pr-4 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--ink-primary)]"
        >
          <LiquidIcon icon={Trophy} size="xs" tone="neutral" />
          <span>Info Lomba</span>
        </Link>
        <Link
          to="/app/beasiswa"
          className="group inline-flex min-h-[42px] items-center gap-2 rounded-full pl-1.5 pr-4 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--ink-primary)]"
        >
          <LiquidIcon icon={GraduationCap} size="xs" tone="neutral" />
          <span>Info Beasiswa</span>
        </Link>
        <Link
          to="/app/tim"
          aria-current="page"
          className="liquid-active-droplet group inline-flex min-h-[42px] items-center gap-2 pl-1.5 pr-4 text-xs font-semibold text-[var(--ink-primary)]"
        >
          <LiquidIcon icon={Users} size="xs" tone="mint" />
          <span>Cari Rekan Tim</span>
        </Link>
      </nav>

      {/* Header Halaman */}
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <span className="liquid-badge-mint inline-block rounded-full px-3 py-0.5 text-[11px] font-semibold">
            Ruang Kolaborasi · Peran Saling Melengkapi
          </span>
          <h1 className="text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
            Cari Rekan Tim{' '}
            <span className="font-editorial font-normal italic text-[var(--prism-violet-ink)]">
              Lintas Jurusan
            </span>
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            Gabung ke tim yang membutuhkan keahlianmu atau buka lowongan tim baru untuk ikut lomba
            dan proyek bersama mahasiswa dari berbagai jurusan.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className="liquid-badge-mint inline-flex min-h-[44px] items-center gap-2 rounded-full pl-2 pr-3.5 font-mono-data text-xs font-semibold">
            <LiquidIcon icon={Database} size="xs" tone="mint" />
            <span>
              {loadingTeams
                ? 'Menyinkronkan...'
                : syncSource === 'SUPABASE'
                  ? `${teams.length} Tim Aktif`
                  : `${teams.length} Tim Lokal`}
            </span>
          </span>
          <button
            type="button"
            data-liquid=""
            onClick={() => setReloadTick((n) => n + 1)}
            disabled={loadingTeams}
            aria-label="Muat ulang daftar tim"
            className="liquid-glass-btn min-h-[44px] px-3.5 text-xs font-semibold disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 shrink-0 ${loadingTeams ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Segarkan</span>
          </button>
          <button
            type="button"
            data-liquid=""
            onClick={() => setShowCreateForm((v) => !v)}
            className={
              showCreateForm
                ? 'liquid-glass-btn group min-h-[44px] pl-2 pr-4 text-xs font-semibold text-[var(--danger-ink)]'
                : 'liquid-glass-btn-primary group min-h-[44px] pl-2 pr-4 text-xs font-semibold sm:text-sm'
            }
          >
            {showCreateForm ? (
              <>
                <LiquidIcon icon={X} size="xs" tone="neutral" />
                <span>Tutup Formulir</span>
              </>
            ) : (
              <>
                <LiquidIcon icon={Plus} size="xs" tone="mint" />
                <span>Buka Lowongan Tim</span>
              </>
            )}
          </button>
        </div>
      </div>

      {dbError && (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--prism-blue-border)] bg-[var(--prism-blue-soft)] px-4 py-3 text-xs font-medium text-[var(--prism-blue-ink)] backdrop-blur-md"
        >
          {dbError}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-2xl border border-[var(--prism-mint-border)] bg-[var(--prism-mint-soft)] px-4 py-3 text-sm font-medium text-[var(--prism-mint-ink)] backdrop-blur-md"
        >
          {notice}
        </div>
      )}

      {/* Formulir Buka Rekrutmen Tim Baru */}
      {showCreateForm && (
        <form onSubmit={handleCreateTeam} className="content-surface min-w-0 space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--ink-primary)]">
              Buka Lowongan Tim Baru
            </h2>
            <span className="liquid-badge-violet rounded-full px-3 py-0.5 text-xs font-semibold">
              Peranmu: {ROLE_SHORT_LABELS[userRole]}
            </span>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <label
                htmlFor="teamName"
                className="block text-xs font-semibold text-[var(--ink-primary)]"
              >
                Nama Tim / Ide Proyek
              </label>
              <input
                id="teamName"
                type="text"
                required
                minLength={3}
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="Contoh: Tim PKM-KC AgroSensor"
                className="mt-1.5 min-h-[46px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-4 text-sm"
              />
            </div>
            <div className="min-w-0">
              <label
                htmlFor="newCompSelect"
                className="block text-xs font-semibold text-[var(--ink-primary)]"
              >
                Target Lomba
              </label>
              <select
                id="newCompSelect"
                value={newCompId}
                onChange={(e) => setNewCompId(e.target.value)}
                className="mt-1.5 min-h-[46px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 text-sm"
              >
                {COMPETITIONS_CATALOG.filter((c) => c.locked_majors.length === 0).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[var(--ink-primary)]">
              Peran Rekan yang Dibutuhkan (Pilih yang berbeda dari peranmu):
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {ALL_ROLES.filter((r) => r !== userRole).map((role) => {
                const active = newOpenRoles.includes(role)
                return (
                  <button
                    key={role}
                    type="button"
                    data-liquid=""
                    aria-pressed={active}
                    onClick={() => toggleOpenRole(role)}
                    className={
                      active
                        ? 'liquid-glass-btn-primary min-h-[42px] px-4 text-xs font-semibold'
                        : 'liquid-glass-btn min-h-[42px] px-4 text-xs font-semibold'
                    }
                  >
                    {active ? `Dicari: ${ROLE_SHORT_LABELS[role]}` : ROLE_SHORT_LABELS[role]}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="min-w-0">
            <label
              htmlFor="teamPitch"
              className="block text-xs font-semibold text-[var(--ink-primary)]"
            >
              Ringkasan Ide & Ekspektasi Kerja Sama (min. 10 karakter)
            </label>
            <textarea
              id="teamPitch"
              rows={2}
              required
              minLength={10}
              value={newPitch}
              onChange={(e) => setNewPitch(e.target.value)}
              placeholder="Ceritakan singkat gagasan proyek yang ingin dibuat dan bantuan peran apa yang dibutuhkan."
              className="mt-1.5 w-full max-w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-content-solid)] p-3.5 text-sm"
            />
          </div>

          <button
            type="submit"
            data-liquid=""
            disabled={submittingTeam}
            className="liquid-glass-btn-primary min-h-[46px] px-6 text-sm font-semibold disabled:opacity-60"
          >
            {submittingTeam ? 'Menyimpan Lowongan...' : 'Publikasikan Lowongan Tim'}
          </button>
        </form>
      )}

      {/* Kontrol Filter Pencocokan Tim */}
      <section className="content-surface grid min-w-0 grid-cols-1 gap-4 p-4 sm:p-5 lg:grid-cols-3">
        <div className="min-w-0">
          <label
            htmlFor="boardRole"
            className="block text-xs font-semibold text-[var(--ink-primary)]"
          >
            Peran Utamamu di Tim
          </label>
          <select
            id="boardRole"
            value={userRole}
            onChange={(e) => setUserRole(e.target.value as TeamRole)}
            className="mt-1.5 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 text-sm"
          >
            {ALL_ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_DISPLAY_LABELS[role]}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label
            htmlFor="boardSchedule"
            className="block text-xs font-semibold text-[var(--ink-primary)]"
          >
            Waktu Luang untuk Diskusi
          </label>
          <select
            id="boardSchedule"
            value={userSchedule}
            onChange={(e) => setUserSchedule(e.target.value as WorkScheduleOption)}
            className="mt-1.5 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 text-sm"
          >
            <option value="Malam & Akhir Pekan">Malam & Akhir Pekan</option>
            <option value="Siang / Sela Kuliah">Siang / Sela Kuliah</option>
            <option value="Fleksibel">Fleksibel</option>
          </select>
        </div>

        <div className="min-w-0">
          <label
            htmlFor="boardComp"
            className="block text-xs font-semibold text-[var(--ink-primary)]"
          >
            Filter Target Lomba
          </label>
          <select
            id="boardComp"
            value={targetCompId}
            onChange={(e) => setTargetCompId(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full max-w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-3.5 text-sm"
          >
            <option value="">Semua Target Lomba</option>
            {COMPETITIONS_CATALOG.filter((c) => c.locked_majors.length === 0).map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Daftar Tim Diurutkan Berdasarkan Kecocokan Peran & Jadwal */}
      {loadingTeams && rankedTeams.length === 0 ? (
        <div className="space-y-4">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="content-surface space-y-3 p-5">
              <div className="flex justify-between gap-2">
                <LiquidSkeleton className="h-5 w-44 rounded-full" />
                <LiquidSkeleton className="h-7 w-16 rounded-full" />
              </div>
              <LiquidSkeleton className="h-6 w-2/3" />
              <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                <LiquidSkeleton className="h-20 w-full rounded-2xl" />
                <LiquidSkeleton className="h-20 w-full rounded-2xl" />
                <LiquidSkeleton className="h-20 w-full rounded-2xl" />
                <LiquidSkeleton className="h-20 w-full rounded-2xl" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {rankedTeams.map((evalItem) => {
            const { team, compatibilityScore, reasons, isRecommended } = evalItem
            const alreadyMember = team.filled_roles.some((m) => m.name === profile.full_name)
            const canJoinRole = team.open_roles.includes(userRole) && !alreadyMember
            const isJoining = joiningTeamId === team.id

            return (
              <article
                key={team.id}
                data-liquid=""
                className={`content-surface liquid-card-interactive min-w-0 overflow-hidden p-5 transition-all duration-200 ${
                  isRecommended ? '!border-[var(--prism-violet-border)]' : ''
                }`}
              >
                <div className="relative z-[2] flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="liquid-badge-blue rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                        {team.competition_title}
                      </span>
                      <LiquidNumber size="sm" tone="neutral" className="px-2 text-[10px]">
                        {team.filled_roles.length}/4 Anggota
                      </LiquidNumber>
                      <span className="font-mono-data text-xs text-[var(--ink-muted)]">
                        {team.work_schedule}
                      </span>
                    </div>
                    <h2 className="mt-2 break-words text-lg font-bold text-[var(--ink-primary)]">
                      {team.team_name}
                    </h2>
                    <p className="mt-1 break-words text-sm leading-relaxed text-[var(--ink-secondary)]">
                      {team.pitch_summary}
                    </p>
                  </div>

                  <div className="w-full shrink-0 sm:w-36 sm:text-right">
                    <p className="text-xs font-medium text-[var(--ink-muted)]">Kecocokan Tim</p>
                    <div className="mt-1 sm:flex sm:justify-end">
                      <LiquidNumber
                        size="lg"
                        tone={isRecommended ? 'violet' : 'neutral'}
                        className="px-3"
                      >
                        {compatibilityScore}%
                      </LiquidNumber>
                    </div>
                    <div className="liquid-progress-track mt-2 !h-1.5">
                      <div
                        className="liquid-progress-fill"
                        style={{ width: `${Math.min(100, Math.max(8, compatibilityScore))}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* 4 Slot Peran Tim + Lencana Bukti Karya */}
                <div className="relative z-[2] mt-4 grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {ALL_ROLES.map((role) => {
                    const member = team.filled_roles.find((m) => m.role === role)
                    const isOpen = team.open_roles.includes(role)
                    return (
                      <div
                        key={role}
                        className={`min-w-0 rounded-2xl border p-3 text-xs backdrop-blur-md ${
                          member
                            ? 'border-[var(--prism-mint-border)] bg-[var(--prism-mint-soft)]'
                            : isOpen
                              ? 'border-dashed border-[var(--prism-violet-border)] bg-[var(--prism-violet-soft)]'
                              : 'border-[var(--border-ledger)] bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <p className="text-[11px] font-bold text-[var(--ink-primary)]">
                          {ROLE_SHORT_LABELS[role]}
                        </p>
                        {member ? (
                          <>
                            <p className="mt-1 truncate font-semibold text-[var(--prism-mint-ink)]">
                              {member.name}
                            </p>
                            <p className="truncate text-[11px] text-[var(--ink-secondary)]">
                              {member.major}
                            </p>
                            <div className="mt-2 inline-flex items-center gap-1.5 font-mono-data text-[10px] font-semibold text-[var(--prism-blue-ink)]">
                              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <LiquidNumber size="sm" tone="blue" className="px-1.5 text-[10px]">
                                {member.verifiedProofCount}
                              </LiquidNumber>
                              <span>Bukti Karya</span>
                            </div>
                          </>
                        ) : isOpen ? (
                          <p className="mt-1.5 font-semibold text-[var(--prism-violet-ink)]">
                            Slot Terbuka (Dibutuhkan)
                          </p>
                        ) : (
                          <p className="mt-1.5 text-[var(--ink-muted)]">Tidak dibuka</p>
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Alasan Kecocokan + Tombol Gabung */}
                <div className="relative z-[2] mt-4 flex flex-col gap-3 border-t border-[var(--border-ledger)] pt-4 lg:flex-row lg:items-center lg:justify-between">
                  <ul className="space-y-1.5 text-xs text-[var(--ink-secondary)]">
                    {reasons.map((reason) => (
                      <li key={reason} className="flex items-start gap-2">
                        <LiquidIcon icon={Users} size="xs" tone="blue" className="mt-0.5" />
                        <span className="leading-relaxed">{reason}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="shrink-0">
                    {alreadyMember ? (
                      <span className="liquid-badge-mint inline-flex min-h-[44px] items-center gap-2 rounded-full pl-2 pr-4 text-xs font-semibold">
                        <LiquidIcon icon={CheckCircle2} size="xs" tone="mint" />
                        <span>Sudah Bergabung di Tim Ini</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        data-liquid=""
                        disabled={!canJoinRole || isJoining}
                        onClick={() => void handleJoinTeam(team.id)}
                        className={
                          canJoinRole
                            ? 'liquid-glass-btn-primary group min-h-[44px] pl-2 pr-5 text-xs font-semibold disabled:opacity-60'
                            : 'inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border-ledger)] bg-[var(--bg-subtle)] px-4 text-xs font-semibold text-[var(--ink-muted)]'
                        }
                      >
                        {canJoinRole ? (
                          <LiquidIcon icon={UserPlus} size="xs" tone="mint" />
                        ) : (
                          <UserPlus className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
                        )}
                        <span>
                          {isJoining
                            ? 'Menyimpan...'
                            : canJoinRole
                              ? `Gabung (${ROLE_SHORT_LABELS[userRole]})`
                              : `Slot ${ROLE_SHORT_LABELS[userRole]} Penuh / Ditutup`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}