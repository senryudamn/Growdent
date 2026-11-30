import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { DEMO_STUDENT_PROFILE, deriveReadinessStage } from './algorithms/profile'
import { getDefaultOutputRoleForMajor, resolveMajorCluster } from './algorithms/majorCluster'
import type { StateVectorSt, StudentProfile } from '../types/growdent'

const STORAGE_KEY = 'growdent_profile_v1'

export interface AuthUserSummary {
  id: string
  email: string
  fullName: string
  avatarUrl?: string
}

interface ProfileContextValue {
  profile: StudentProfile | null
  authUser: AuthUserSummary | null
  isProfileRegistered: boolean
  loading: boolean
  error: string | null
  signInWithGoogle: () => Promise<void>
  activateDemoMode: () => void
  saveProfile: (nextProfile: StudentProfile) => Promise<void>
  updateStateVector: (patch: Partial<StateVectorSt>) => Promise<void>
  signOut: () => Promise<void>
  clearError: () => void
}

const ProfileContext = createContext<ProfileContextValue | undefined>(undefined)

function hydrateProfile(raw: StudentProfile): StudentProfile {
  const cluster = resolveMajorCluster(raw.study_program, raw.major_cluster)
  return {
    ...raw,
    university: raw.university ?? (raw.is_demo ? 'Universitas Negeri Yogyakarta' : undefined),
    major_cluster: cluster,
    target_output_role:
      raw.target_output_role ?? getDefaultOutputRoleForMajor(raw.study_program, cluster),
    readiness_stage: deriveReadinessStage(raw.state_vector_st),
  }
}

function readLocalProfile(): StudentProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return hydrateProfile(JSON.parse(raw) as StudentProfile)
  } catch {
    return null
  }
}

function isLocalOnlyProfile(p: StudentProfile | null): boolean {
  if (!p) return false
  return Boolean(p.is_demo) || p.id.startsWith('local-')
}

function extractAuthSummary(user: User): AuthUserSummary {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>
  const metaName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    ''
  const avatarUrl =
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    (typeof meta.picture === 'string' && meta.picture) ||
    undefined

  return {
    id: user.id,
    email: user.email ?? '',
    fullName: metaName || user.email?.split('@')[0] || '',
    avatarUrl,
  }
}

function hasOAuthParamsInUrl(): boolean {
  if (typeof window === 'undefined') return false
  const { search, hash } = window.location
  return (
    search.includes('code=') ||
    search.includes('error=') ||
    search.includes('auth=callback') ||
    hash.includes('access_token=') ||
    hash.includes('error=')
  )
}

function readOAuthErrorFromUrl(): string | null {
  if (typeof window === 'undefined') return null
  const searchParams = new URLSearchParams(window.location.search)
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const errDesc =
    searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error')
  return errDesc ? decodeURIComponent(errDesc.replace(/\+/g, ' ')) : null
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<StudentProfile | null>(() => readLocalProfile())
  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(null)
  const [isProfileRegistered, setIsProfileRegistered] = useState<boolean>(() => {
    const local = readLocalProfile()
    return Boolean(local && !local.is_demo && local.study_program?.trim())
  })
  const [loading, setLoading] = useState<boolean>(
    () => Boolean(supabase) && (!readLocalProfile() || hasOAuthParamsInUrl()),
  )
  const [error, setError] = useState<string | null>(() => readOAuthErrorFromUrl())

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    let mounted = true

    async function syncAuthenticatedUser(user: User) {
      const summary = extractAuthSummary(user)
      if (!mounted) return
      setAuthUser(summary)

      const localBefore = readLocalProfile()
      const localMatchesUser = Boolean(localBefore && localBefore.id === user.id && !localBefore.is_demo)

      const { data: row, error: fetchErr } = await supabase!
        .from('users_profile')
        .select('*')
        .eq('id', user.id)
        .maybeSingle()

      if (!mounted) return

      if (fetchErr) {
        // Jika query DB bermasalah sementara, cek apakah user sudah punya profil lokal miliknya sendiri
        if (localMatchesUser && localBefore?.study_program?.trim()) {
          setProfile(localBefore)
          setIsProfileRegistered(true)
        } else {
          setProfile(null)
          setIsProfileRegistered(false)
        }
        return
      }

      const dbRow = row as StudentProfile | null
      const hasValidDbProfile = Boolean(dbRow && dbRow.study_program && dbRow.study_program.trim())

      if (hasValidDbProfile && dbRow) {
        const loaded = hydrateProfile({
          ...dbRow,
          full_name: dbRow.full_name || summary.fullName,
          email: dbRow.email || summary.email,
          university: dbRow.university ?? (localMatchesUser ? localBefore?.university : undefined),
          major_cluster:
            dbRow.major_cluster ?? (localMatchesUser ? localBefore?.major_cluster : undefined),
          target_output_role:
            dbRow.target_output_role ??
            (localMatchesUser ? localBefore?.target_output_role : undefined),
          diagnostic_summary:
            dbRow.diagnostic_summary ??
            (localMatchesUser ? localBefore?.diagnostic_summary : undefined),
          is_demo: false,
        })
        setProfile(loaded)
        setIsProfileRegistered(true)
        localStorage.setItem(STORAGE_KEY, JSON.stringify(loaded))
      } else {
        // Akun Google BARU / belum mengisi identitas kuliah -> arahkan ke pengisian identitas
        if (!localMatchesUser) {
          localStorage.removeItem(STORAGE_KEY)
        }
        setProfile(null)
        setIsProfileRegistered(false)
      }
    }

    async function loadSession() {
      try {
        const urlErr = readOAuthErrorFromUrl()
        if (urlErr && mounted) {
          setError(`Login Google belum berhasil: ${urlErr}`)
        }

        const { data, error: sessionErr } = await supabase!.auth.getSession()
        if (sessionErr) throw sessionErr

        const user = data.session?.user
        if (user && mounted) {
          await syncAuthenticatedUser(user)
        } else if (mounted) {
          setAuthUser(null)
          const local = readLocalProfile()
          if (local) {
            setProfile(local)
            setIsProfileRegistered(!local.is_demo && Boolean(local.study_program?.trim()))
          } else {
            setProfile(null)
            setIsProfileRegistered(false)
          }
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Gagal memuat sesi pengguna.')
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }

    void loadSession()

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setAuthUser(null)
        setIsProfileRegistered(false)
        const local = readLocalProfile()
        if (!isLocalOnlyProfile(local)) {
          localStorage.removeItem(STORAGE_KEY)
          setProfile(null)
        }
        return
      }
      if (session?.user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
        setLoading(true)
        void syncAuthenticatedUser(session.user).finally(() => {
          if (mounted) setLoading(false)
        })
      }
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  async function signInWithGoogle() {
    setError(null)
    if (!supabase) {
      setError('Konfigurasi VITE_SUPABASE_URL belum tersedia. Gunakan Mode Akun Contoh di bawah.')
      return
    }
    const { error: authErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/onboarding?auth=callback`,
        queryParams: {
          prompt: 'select_account',
        },
      },
    })
    if (authErr) {
      setError(`Gagal memulai Google OAuth: ${authErr.message}`)
    }
  }

  function activateDemoMode() {
    setError(null)
    const demo = hydrateProfile(DEMO_STUDENT_PROFILE)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(demo))
    setProfile(demo)
    setIsProfileRegistered(false)
  }

  async function saveProfile(nextProfile: StudentProfile) {
    setError(null)
    const normalized = hydrateProfile(nextProfile)

    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized))
    setProfile(normalized)
    setIsProfileRegistered(!normalized.is_demo && Boolean(normalized.study_program?.trim()))

    if (supabase && !isLocalOnlyProfile(normalized)) {
      const { data: authData } = await supabase.auth.getUser()
      if (authData.user) {
        const fullPayload = {
          id: authData.user.id,
          full_name: normalized.full_name,
          email: normalized.email || authData.user.email || '',
          nim: normalized.nim ?? null,
          university: normalized.university ?? null,
          study_program: normalized.study_program,
          major_cluster: normalized.major_cluster ?? null,
          target_output_role: normalized.target_output_role ?? null,
          active_semester: normalized.active_semester,
          school_background: normalized.school_background,
          baseline_level: normalized.baseline_level,
          learning_style: normalized.learning_style,
          target_track: normalized.target_track,
          krs_priority: normalized.krs_priority,
          state_vector_st: normalized.state_vector_st,
          readiness_stage: normalized.readiness_stage,
          diagnostic_summary: normalized.diagnostic_summary ?? null,
          updated_at: new Date().toISOString(),
        }

        const { error: upsertErr } = await supabase.from('users_profile').upsert(fullPayload)

        if (upsertErr) {
          // Fallback otomatis ke kolom inti apabila skema tabel belum menambahkan kolom tambahan
          const isMissingColumn =
            upsertErr.code === '42703' ||
            upsertErr.code === 'PGRST204' ||
            upsertErr.message.toLowerCase().includes('column')

          if (isMissingColumn) {
            const { error: coreErr } = await supabase.from('users_profile').upsert({
              id: authData.user.id,
              full_name: normalized.full_name,
              email: normalized.email || authData.user.email || '',
              nim: normalized.nim ?? null,
              study_program: normalized.study_program,
              active_semester: normalized.active_semester,
              school_background: normalized.school_background,
              baseline_level: normalized.baseline_level,
              learning_style: normalized.learning_style,
              target_track: normalized.target_track,
              krs_priority: normalized.krs_priority,
              state_vector_st: normalized.state_vector_st,
              readiness_stage: normalized.readiness_stage,
              updated_at: new Date().toISOString(),
            })
            if (!coreErr) return
            setError(
              `Profil tersimpan lokal, tetapi sinkronisasi Supabase tertunda: ${coreErr.message}`,
            )
            return
          }

          setError(
            `Profil tersimpan lokal, tetapi sinkronisasi Supabase tertunda: ${upsertErr.message}`,
          )
        }
      }
    }
  }

  async function updateStateVector(patch: Partial<StateVectorSt>) {
    if (!profile) return
    const nextVector: StateVectorSt = {
      c_acad: Math.min(100, Math.max(0, patch.c_acad ?? profile.state_vector_st.c_acad)),
      c_prac: Math.min(100, Math.max(0, patch.c_prac ?? profile.state_vector_st.c_prac)),
      c_comp: Math.min(100, Math.max(0, patch.c_comp ?? profile.state_vector_st.c_comp)),
      c_collab: Math.min(100, Math.max(0, patch.c_collab ?? profile.state_vector_st.c_collab)),
    }
    await saveProfile({ ...profile, state_vector_st: nextVector })
  }

  async function signOut() {
    localStorage.removeItem(STORAGE_KEY)
    setProfile(null)
    setAuthUser(null)
    setIsProfileRegistered(false)
    if (supabase) {
      await supabase.auth.signOut()
    }
  }

  return (
    <ProfileContext.Provider
      value={{
        profile,
        authUser,
        isProfileRegistered,
        loading,
        error,
        signInWithGoogle,
        activateDemoMode,
        saveProfile,
        updateStateVector,
        signOut,
        clearError: () => setError(null),
      }}
    >
      {children}
    </ProfileContext.Provider>
  )
}

export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext)
  if (!ctx) throw new Error('useProfile harus dipanggil di dalam ProfileProvider')
  return ctx
}