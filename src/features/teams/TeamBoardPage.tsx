import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, Database, Plus, RefreshCw, ShieldCheck, UserPlus, Users, X } from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import { supabase } from '../../lib/supabase'
import { getDefaultRoleForMajor, resolveMajorCluster } from '../../lib/algorithms/majorCluster'
import {
  computeTeamComplementarity,
  type TeamMemberSlot,
  type TeamRecruitmentItem,
  type WorkScheduleOption,
} from '../../lib/algorithms/growth'
import { COMPETITIONS_CATALOG, INITIAL_TEAM_RECRUITMENTS } from '../growthData'
import type { TeamRole } from '../../types/growdent'

const TEAMS_STORAGE_KEY = 'growdent_teams_v1'
const ALL_ROLES: TeamRole[] = ['HACKER', 'RESEARCHER', 'DESIGNER', 'HUSTLER']
const VALID_ROLES = new Set<TeamRole>(ALL_ROLES)

const ROLE_DISPLAY_LABELS: Record<TeamRole, string> = {
  HACKER: 'HACKER · Eksekutor Teknis / Builder',
  RESEARCHER: 'RESEARCHER · Peneliti & Analisis Data',
  DESIGNER: 'DESIGNER · Kreator Visual & UI/UX',
  HUSTLER: 'HUSTLER · Strategis Bisnis & Pitcher',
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

  // State form buka rekrutmen baru
  const [newTeamName, setNewTeamName] = useState('')
  const [newCompId, setNewCompId] = useState(COMPETITIONS_CATALOG[0].id)
  const [newOpenRoles, setNewOpenRoles] = useState<TeamRole[]>(() =>
    ALL_ROLES.filter((r) => r !== defaultRole).slice(0, 2),
  )
  const [newPitch, setNewPitch] = useState('')

  const userVerifiedCount = countLocalVerifiedProofs()

  // Sinkronkan peran default saat jurusan / target peran berubah
  useEffect(() => {
    setUserRole(defaultRole)
  }, [defaultRole])

  // Pastikan peran yang dicari tidak tumpang tindih dengan peran pengguna
  useEffect(() => {
    setNewOpenRoles((prev) => {
      const filtered = prev.filter((r) => r !== userRole)
      return filtered.length > 0 ? filtered : ALL_ROLES.filter((r) => r !== userRole).slice(0, 2)
    })
  }, [userRole])

  // Muat daftar lowongan tim langsung dari Supabase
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
            `Gagal menyinkronkan tabel team_openings Supabase (${error.message}). Menampilkan data cadangan lokal.`,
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
            : 'Koneksi Supabase terganggu. Menampilkan data cadangan lokal.',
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
            `Tersimpan lokal, tetapi pembaruan Supabase tertunda (${appErr?.message || updErr?.message}).`,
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
        `Anda bergabung sebagai ${userRole} pada "${targetTeam.team_name}"${
          persistedToDb ? ' (tercatat di Supabase team_applications & team_openings)' : ''
        }. Sumbu C-collab pada Vektor St naik +12 poin.`,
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
            `Lowongan tampil lokal, tetapi gagal menulis ke Supabase (${insertErr.message}).`,
          )
        }
      }

      setTeams((prev) => [created, ...prev])
      setNewTeamName('')
      setNewPitch('')
      setShowCreateForm(false)
      setNotice(
        `Lowongan tim "${created.team_name}" berhasil dipublikasikan${
          persistedToDb ? ' ke Supabase Live DB (persisten lintas perangkat).' : ' pada sesi lokal.'
        }`,
      )
    } finally {
      setSubmittingTeam(false)
    }
  }

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Header Modul 5 */}
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
            MODUL 5 · COMPLEMENTARY VECTOR MATCHING (ANTI-SIMILARITY PERAN)
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[var(--ink-primary)]">
            Papan Rekrutmen Tim Lintas Jurusan
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Mempertemukan mahasiswa lintas fakultas UNY dengan peran saling melengkapi untuk target
            lomba dan jadwal kerja yang selaras.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--forest-border)] bg-[var(--forest-100)] px-3 font-mono-data text-xs font-semibold text-[var(--forest-800)]">
            <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {loadingTeams
              ? 'Menyinkronkan...'
              : syncSource === 'SUPABASE'
                ? `${teams.length} Live DB`
                : `${teams.length} Lokal`}
          </span>
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            disabled={loadingTeams}
            aria-label="Muat ulang daftar tim dari Supabase"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 shrink-0 ${loadingTeams ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Segarkan
          </button>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--forest-700)] px-4 text-sm font-semibold text-white hover:bg-[var(--forest-800)]"
          >
            {showCreateForm ? (
              <>
                <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                Tutup Formulir
              </>
            ) : (
              <>
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                Buka Rekrutmen Tim
              </>
            )}
          </button>
        </div>
      </div>

      {dbError && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--ochre-border)] bg-[var(--ochre-100)] px-4 py-3 text-xs font-medium text-[var(--ochre-ink)]"
        >
          {dbError}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-lg border border-[var(--forest-border)] bg-[var(--forest-100)] px-4 py-3 text-sm font-medium text-[var(--forest-800)]"
        >
          {notice}
        </div>
      )}

      {/* Formulir Buka Rekrutmen Tim Baru */}
      {showCreateForm && (
        <form onSubmit={handleCreateTeam} className="ledger-panel min-w-0 space-y-4 p-5">
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            Buka Slot Rekrutmen Tim Baru (Peran Anda: {userRole})
          </h2>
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
                placeholder="Contoh: Tim PKM-KC AgroSensor UNY"
                className="mt-1 min-h-[44px] w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm"
              />
            </div>
            <div className="min-w-0">
              <label
                htmlFor="newCompSelect"
                className="block text-xs font-semibold text-[var(--ink-primary)]"
              >
                Target Kompetisi
              </label>
              <select
                id="newCompSelect"
                value={newCompId}
                onChange={(e) => setNewCompId(e.target.value)}
                className="mt-1 min-h-[44px] w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm"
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
              Slot Peran yang Dibutuhkan (Pilih yang berbeda dari peran Anda):
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {ALL_ROLES.filter((r) => r !== userRole).map((role) => {
                const active = newOpenRoles.includes(role)
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleOpenRole(role)}
                    className={`min-h-[44px] rounded-lg border px-3.5 font-mono-data text-xs font-semibold ${
                      active
                        ? 'border-[var(--forest-700)] bg-[var(--forest-700)] text-white'
                        : 'border-[var(--border-strong)] bg-white text-[var(--ink-primary)]'
                    }`}
                  >
                    {active ? `Dicari: ${role}` : role}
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
              Ringkasan Ide & Ekspektasi Kolaborasi (min. 10 karakter)
            </label>
            <textarea
              id="teamPitch"
              rows={2}
              required
              minLength={10}
              value={newPitch}
              onChange={(e) => setNewPitch(e.target.value)}
              placeholder="Jelaskan singkat solusi yang ingin dibangun dan kontribusi yang dibutuhkan."
              className="mt-1 w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white p-3 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submittingTeam}
            className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--forest-700)] px-5 text-sm font-semibold text-white hover:bg-[var(--forest-800)] disabled:opacity-60"
          >
            {submittingTeam ? 'Menyimpan ke Supabase...' : 'Publikasikan Lowongan Tim'}
          </button>
        </form>
      )}

      {/* Kontrol Kalibrasi Pencocokan Komplementer */}
      <section className="ledger-panel grid min-w-0 grid-cols-1 gap-4 p-4 sm:p-5 lg:grid-cols-3">
        <div className="min-w-0">
          <label
            htmlFor="boardRole"
            className="block text-xs font-semibold text-[var(--ink-primary)]"
          >
            Peran Utama Anda
          </label>
          <select
            id="boardRole"
            value={userRole}
            onChange={(e) => setUserRole(e.target.value as TeamRole)}
            className="mt-1.5 min-h-[44px] w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm"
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
            Ketersediaan Jadwal Kerja
          </label>
          <select
            id="boardSchedule"
            value={userSchedule}
            onChange={(e) => setUserSchedule(e.target.value as WorkScheduleOption)}
            className="mt-1.5 min-h-[44px] w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm"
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
            Prioritas Target Lomba
          </label>
          <select
            id="boardComp"
            value={targetCompId}
            onChange={(e) => setTargetCompId(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm"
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

      {/* Daftar Tim Diurutkan Berdasarkan Complementary Vector Matching */}
      {loadingTeams && rankedTeams.length === 0 ? (
        <div className="ledger-panel p-8 text-center font-mono-data text-xs text-[var(--forest-700)]">
          MEMUAT PAPAN REKRUTMEN TIM DARI SUPABASE...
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
                className={`ledger-panel min-w-0 p-5 ${
                  isRecommended ? 'border-[var(--forest-700)]' : ''
                }`}
              >
                <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-data rounded border border-[var(--ochre-border)] bg-[var(--ochre-100)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ochre-ink)]">
                        {team.competition_title}
                      </span>
                      <span className="font-mono-data text-xs text-[var(--ink-muted)]">
                        Slot Terisi {team.filled_roles.length}/4 · {team.work_schedule}
                      </span>
                    </div>
                    <h2 className="mt-2 break-words text-lg font-bold text-[var(--ink-primary)]">
                      {team.team_name}
                    </h2>
                    <p className="mt-1 break-words text-sm text-[var(--ink-secondary)]">
                      {team.pitch_summary}
                    </p>
                  </div>

                  <div className="shrink-0 text-left sm:text-right">
                    <p className="font-mono-data text-xs text-[var(--ink-muted)]">
                      SKOR KOMPLEMENTER
                    </p>
                    <p
                      className={`font-mono-data text-2xl font-bold ${
                        isRecommended ? 'text-[var(--forest-700)]' : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {compatibilityScore}%
                    </p>
                  </div>
                </div>

                {/* 4 Slot Peran Tim + Verified Portfolio Badge */}
                <div className="mt-4 grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {ALL_ROLES.map((role) => {
                    const member = team.filled_roles.find((m) => m.role === role)
                    const isOpen = team.open_roles.includes(role)
                    return (
                      <div
                        key={role}
                        className={`min-w-0 rounded-lg border p-3 text-xs ${
                          member
                            ? 'border-[var(--forest-border)] bg-[var(--forest-100)]/70'
                            : isOpen
                              ? 'border-dashed border-[var(--ochre-600)] bg-[var(--ochre-100)]/50'
                              : 'border-[var(--border-ledger)] bg-[var(--bg-canvas)]'
                        }`}
                      >
                        <p className="font-mono-data text-[11px] font-bold text-[var(--ink-primary)]">
                          {role}
                        </p>
                        {member ? (
                          <>
                            <p className="mt-1 truncate font-semibold text-[var(--forest-800)]">
                              {member.name}
                            </p>
                            <p className="truncate text-[11px] text-[var(--ink-secondary)]">
                              {member.major}
                            </p>
                            <p className="mt-1.5 inline-flex items-center gap-1 font-mono-data text-[10px] text-[var(--forest-700)]">
                              <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                              {member.verifiedProofCount} Proof-of-Growth
                            </p>
                          </>
                        ) : isOpen ? (
                          <p className="mt-1 font-medium text-[var(--ochre-ink)]">
                            Slot Terbuka (Dibutuhkan)
                          </p>
                        ) : (
                          <p className="mt-1 text-[var(--ink-muted)]">Tidak dibuka</p>
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Compatibility Breakdown + Tombol Gabung */}
                <div className="mt-4 flex flex-col gap-3 border-t border-[var(--border-ledger)] pt-4 lg:flex-row lg:items-center lg:justify-between">
                  <ul className="space-y-1 text-xs text-[var(--ink-secondary)]">
                    {reasons.map((reason) => (
                      <li key={reason} className="flex items-start gap-1.5">
                        <Users
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--forest-700)]"
                          aria-hidden="true"
                        />
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="shrink-0">
                    {alreadyMember ? (
                      <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--forest-border)] bg-[var(--forest-100)] px-4 text-xs font-semibold text-[var(--forest-800)]">
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Sudah Bergabung di Tim Ini
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!canJoinRole || isJoining}
                        onClick={() => void handleJoinTeam(team.id)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--forest-700)] px-4 text-xs font-semibold text-white transition-colors hover:bg-[var(--forest-800)] disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-muted)]"
                      >
                        <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {isJoining
                          ? 'Menyimpan ke Supabase...'
                          : canJoinRole
                            ? `Gabung sebagai ${userRole}`
                            : `Slot ${userRole} Tidak Tersedia`}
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