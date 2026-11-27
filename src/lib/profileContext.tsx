import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import { DEMO_STUDENT_PROFILE, deriveReadinessStage } from './algorithms/profile'
import { getDefaultOutputRoleForMajor, resolveMajorCluster } from './algorithms/majorCluster'
import type { StateVectorSt, StudentProfile } from '../types/growdent'

const STORAGE_KEY = 'growdent_profile_v1'

interface ProfileContextValue {
  profile: StudentProfile | null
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

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<StudentProfile | null>(() => readLocalProfile())
  const [loading, setLoading] = useState<boolean>(() => Boolean(supabase) && !readLocalProfile())
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    let mounted = true

    async function loadSession() {
      try {
        const { data, error: sessionErr } = await supabase!.auth.getSession()
        if (sessionErr) throw sessionErr

        const user = data.session?.user
        if (user && mounted) {
          const localBefore = readLocalProfile()
          const { data: row } = await supabase!
            .from('users_profile')
            .select('*')
            .eq('id', user.id)
            .maybeSingle()

          if (row && mounted) {
            const loaded = hydrateProfile({
              ...(row as StudentProfile),
              major_cluster: localBefore?.major_cluster,
              target_output_role: localBefore?.target_output_role,
              is_demo: false,
            })
            setProfile(loaded)
            localStorage.setItem(STORAGE_KEY, JSON.stringify(loaded))
          } else if (mounted) {
            const draft = hydrateProfile({
              ...DEMO_STUDENT_PROFILE,
              id: user.id,
              full_name:
                (user.user_metadata?.full_name as string | undefined) ||
                user.email?.split('@')[0] ||
                'Mahasiswa UNY',
              email: user.email ?? '',
              is_demo: false,
            })
            setProfile(draft)
            localStorage.setItem(STORAGE_KEY, JSON.stringify(draft))
          }
        } else if (mounted) {
          // Pertahankan profil lokal atau demo saat membuka URL langsung tanpa login OAuth
          const local = readLocalProfile()
          if (local) {
            setProfile(local)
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
        const local = readLocalProfile()
        if (!isLocalOnlyProfile(local)) {
          localStorage.removeItem(STORAGE_KEY)
          setProfile(null)
        }
        return
      }
      if (session?.user) {
        void loadSession()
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
      setError('Konfigurasi VITE_SUPABASE_URL belum tersedia. Gunakan Mode Demo Juri di bawah.')
      return
    }
    const { error: authErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/onboarding`,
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
  }

  async function saveProfile(nextProfile: StudentProfile) {
    setError(null)
    const normalized = hydrateProfile(nextProfile)

    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized))
    setProfile(normalized)

    if (supabase && !isLocalOnlyProfile(normalized)) {
      const { data: authData } = await supabase.auth.getUser()
      if (authData.user) {
        const { error: upsertErr } = await supabase.from('users_profile').upsert({
          id: authData.user.id,
          full_name: normalized.full_name,
          email: normalized.email,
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
        if (upsertErr) {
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
    if (supabase) {
      await supabase.auth.signOut()
    }
  }

  return (
    <ProfileContext.Provider
      value={{
        profile,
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