import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, Plus, ShieldCheck, UserPlus, Users, X } from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import {
  computeTeamComplementarity,
  type TeamRecruitmentItem,
  type WorkScheduleOption,
} from '../../lib/algorithms/growth'
import { COMPETITIONS_CATALOG, INITIAL_TEAM_RECRUITMENTS } from '../growthData'
import type { TeamRole } from '../../types/growdent'

const TEAMS_STORAGE_KEY = 'growdent_teams_v1'
const ALL_ROLES: TeamRole[] = ['HACKER', 'RESEARCHER', 'DESIGNER', 'HUSTLER']

function countLocalVerifiedProofs(): number {
  try {
    const raw = localStorage.getItem('growdent_proofs_v1')
    return raw ? Object.keys(JSON.parse(raw) as Record<string, unknown>).length : 0
  } catch {
    return 0
  }
}

export function TeamBoardPage() {
  const { profile, updateStateVector } = useProfile()
  const [searchParams] = useSearchParams()
  const initialCompId = searchParams.get('lomba') || ''

  const [teams, setTeams] = useState<TeamRecruitmentItem[]>(() => {
    try {
      const raw = localStorage.getItem(TEAMS_STORAGE_KEY)
      return raw ? (JSON.parse(raw) as TeamRecruitmentItem[]) : INITIAL_TEAM_RECRUITMENTS
    } catch {
      return INITIAL_TEAM_RECRUITMENTS
    }
  })

  const [userRole, setUserRole] = useState<TeamRole>('DESIGNER')
  const [userSchedule, setUserSchedule] = useState<WorkScheduleOption>('Malam & Akhir Pekan')
  const [targetCompId, setTargetCompId] = useState<string>(initialCompId)
  const [notice, setNotice] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)

  // State form buka rekrutmen baru
  const [newTeamName, setNewTeamName] = useState('')
  const [newCompId, setNewCompId] = useState(COMPETITIONS_CATALOG[0].id)
  const [newOpenRoles, setNewOpenRoles] = useState<TeamRole[]>(['DESIGNER', 'RESEARCHER'])
  const [newPitch, setNewPitch] = useState('')

  const userVerifiedCount = countLocalVerifiedProofs()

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
    setNotice(null)
    let joinedTitle = ''

    setTeams((prev) =>
      prev.map((t) => {
        if (t.id !== teamId) return t
        if (!t.open_roles.includes(userRole)) return t
        if (t.filled_roles.some((m) => m.name === profile.full_name)) return t

        joinedTitle = t.team_name
        const nextOpen = t.open_roles.filter((r) => r !== userRole)
        return {
          ...t,
          filled_roles: [
            ...t.filled_roles,
            {
              name: profile.full_name,
              major: profile.study_program,
              role: userRole,
              verifiedProofCount: userVerifiedCount,
            },
          ],
          open_roles: nextOpen,
          status: nextOpen.length === 0 ? 'FULL' : 'OPEN',
        }
      }),
    )

    if (joinedTitle) {
      await updateStateVector({
        c_collab: Math.min(100, profile.state_vector_st.c_collab + 12),
      })
      setNotice(
        `Anda bergabung sebagai ${userRole} pada "${joinedTitle}". Sumbu C-collab pada Vektor St naik +12 poin.`,
      )
    }
  }

  function toggleOpenRole(role: TeamRole) {
    if (role === userRole) return
    setNewOpenRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    )
  }

  function handleCreateTeam(e: FormEvent) {
    e.preventDefault()
    if (!profile || !newTeamName.trim() || !newPitch.trim()) return

    const comp = COMPETITIONS_CATALOG.find((c) => c.id === newCompId) ?? COMPETITIONS_CATALOG[0]
    const cleanOpen = newOpenRoles.filter((r) => r !== userRole)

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
      open_roles: cleanOpen.length > 0 ? cleanOpen : ALL_ROLES.filter((r) => r !== userRole),
      work_schedule: userSchedule,
      pitch_summary: newPitch.trim(),
      status: 'OPEN',
    }

    setTeams((prev) => [created, ...prev])
    setNewTeamName('')
    setNewPitch('')
    setShowCreateForm(false)
    setNotice(`Lowongan tim "${created.team_name}" berhasil dipublikasikan di papan lintas fakultas UNY.`)
  }

  return (
    <div className="space-y-6">
      {/* Header Modul 5 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
            MODUL 5 · COMPLEMENTARY VECTOR MATCHING (ANTI-SIMILARITY PERAN)
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[var(--ink-primary)]">
            Papan Rekrutmen Tim Lintas Jurusan
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Mempertemukan mahasiswa lintas fakultas UNY dengan peran saling melengkapi (Hacker,
            Researcher, Designer, Hustler) untuk target lomba yang sama.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--forest-700)] px-4 text-sm font-semibold text-white hover:bg-[var(--forest-800)]"
        >
          {showCreateForm ? (
            <>
              <X className="h-4 w-4" aria-hidden="true" />
              Tutup Formulir
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Buka Rekrutmen Tim
            </>
          )}
        </button>
      </div>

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
        <form onSubmit={handleCreateTeam} className="ledger-panel space-y-4 p-5">
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            Buka Slot Rekrutmen Tim Baru (Peran Anda: {userRole})
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="teamName" className="block text-xs font-semibold text-[var(--ink-primary)]">
                Nama Tim / Ide Proyek
              </label>
              <input
                id="teamName"
                type="text"
                required
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="Contoh: Tim PKM-KC AgroSensor UNY"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="newCompSelect" className="block text-xs font-semibold text-[var(--ink-primary)]">
                Target Kompetisi
              </label>
              <select
                id="newCompSelect"
                value={newCompId}
                onChange={(e) => setNewCompId(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm"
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
                    className={`min-h-[40px] rounded-lg border px-3.5 font-mono-data text-xs font-semibold ${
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

          <div>
            <label htmlFor="teamPitch" className="block text-xs font-semibold text-[var(--ink-primary)]">
              Ringkasan Ide & Ekspektasi Kolaborasi
            </label>
            <textarea
              id="teamPitch"
              rows={2}
              required
              value={newPitch}
              onChange={(e) => setNewPitch(e.target.value)}
              placeholder="Jelaskan singkat solusi yang ingin dibangun dan kontribusi yang dibutuhkan."
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-white p-3 text-sm"
            />
          </div>

          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--forest-700)] px-5 text-sm font-semibold text-white hover:bg-[var(--forest-800)]"
          >
            Publikasikan Lowongan Tim
          </button>
        </form>
      )}

      {/* Kontrol Kalibrasi Pencocokan Komplementer */}
      <section className="ledger-panel grid gap-4 p-4 sm:p-5 lg:grid-cols-3">
        <div>
          <label htmlFor="boardRole" className="block text-xs font-semibold text-[var(--ink-primary)]">
            Peran Utama Anda
          </label>
          <select
            id="boardRole"
            value={userRole}
            onChange={(e) => setUserRole(e.target.value as TeamRole)}
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm"
          >
            <option value="HACKER">HACKER (Builder / Teknis)</option>
            <option value="RESEARCHER">RESEARCHER (Metodologi & Data)</option>
            <option value="DESIGNER">DESIGNER (UI/UX & Visual)</option>
            <option value="HUSTLER">HUSTLER (Bisnis & Pitching)</option>
          </select>
        </div>

        <div>
          <label htmlFor="boardSchedule" className="block text-xs font-semibold text-[var(--ink-primary)]">
            Ketersediaan Jadwal Kerja
          </label>
          <select
            id="boardSchedule"
            value={userSchedule}
            onChange={(e) => setUserSchedule(e.target.value as WorkScheduleOption)}
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm"
          >
            <option value="Malam & Akhir Pekan">Malam & Akhir Pekan</option>
            <option value="Siang / Sela Kuliah">Siang / Sela Kuliah</option>
            <option value="Fleksibel">Fleksibel</option>
          </select>
        </div>

        <div>
          <label htmlFor="boardComp" className="block text-xs font-semibold text-[var(--ink-primary)]">
            Prioritas Target Lomba
          </label>
          <select
            id="boardComp"
            value={targetCompId}
            onChange={(e) => setTargetCompId(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm"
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
      <div className="space-y-4">
        {rankedTeams.map((evalItem) => {
          const { team, compatibilityScore, reasons, isRecommended } = evalItem
          const alreadyMember = team.filled_roles.some((m) => m.name === profile.full_name)
          const canJoinRole = team.open_roles.includes(userRole) && !alreadyMember

          return (
            <article
              key={team.id}
              className={`ledger-panel p-5 ${
                isRecommended ? 'border-[var(--forest-700)]' : ''
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-data rounded border border-[var(--ochre-border)] bg-[var(--ochre-100)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ochre-ink)]">
                      {team.competition_title}
                    </span>
                    <span className="font-mono-data text-xs text-[var(--ink-muted)]">
                      Slot Terisi {team.filled_roles.length}/4 · {team.work_schedule}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-bold text-[var(--ink-primary)]">
                    {team.team_name}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--ink-secondary)]">{team.pitch_summary}</p>
                </div>

                <div className="shrink-0 text-left sm:text-right">
                  <p className="font-mono-data text-xs text-[var(--ink-muted)]">SKOR KOMPLEMENTER</p>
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
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {ALL_ROLES.map((role) => {
                  const member = team.filled_roles.find((m) => m.role === role)
                  const isOpen = team.open_roles.includes(role)
                  return (
                    <div
                      key={role}
                      className={`rounded-lg border p-3 text-xs ${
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
                          <p className="mt-1 font-semibold text-[var(--forest-800)]">{member.name}</p>
                          <p className="truncate text-[11px] text-[var(--ink-secondary)]">
                            {member.major}
                          </p>
                          <p className="mt-1.5 inline-flex items-center gap-1 font-mono-data text-[10px] text-[var(--forest-700)]">
                            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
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
                      <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--forest-700)]" aria-hidden="true" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>

                <div className="shrink-0">
                  {alreadyMember ? (
                    <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--forest-border)] bg-[var(--forest-100)] px-4 text-xs font-semibold text-[var(--forest-800)]">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Sudah Bergabung di Tim Ini
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canJoinRole}
                      onClick={() => void handleJoinTeam(team.id)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--forest-700)] px-4 text-xs font-semibold text-white transition-colors hover:bg-[var(--forest-800)] disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-muted)]"
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      {canJoinRole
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
    </div>
  )
}