import { describe, expect, it } from 'vitest'
import {
  CURATED_SCHOLARSHIPS_CATALOG,
  evaluateScholarshipForStudent,
} from './scholarships'
import { DEMO_STUDENT_PROFILE } from './profile'

describe('Tahap 4: Klasterisasi & Evaluasi Kelayakan Beasiswa Berdasarkan Profil Akun', () => {
  it('meloloskan beasiswa Semester 1 (TELADAN/Beasiswa Unggulan) dan menahan Djarum Sem 4 bagi mahasiswa Semester 1', () => {
    const sem1Profile = {
      ...DEMO_STUDENT_PROFILE,
      active_semester: 1,
      study_program: 'S1 Manajemen',
      major_cluster: 'EKONOMI_BISNIS' as const,
    }

    const teladan = CURATED_SCHOLARSHIPS_CATALOG.find((s) => s.id === 'tanoto-teladan')!
    const djarum = CURATED_SCHOLARSHIPS_CATALOG.find((s) => s.id === 'djarum-beasiswa-plus')!

    const evalTeladan = evaluateScholarshipForStudent({
      scholarship: teladan,
      profile: sem1Profile,
    })
    const evalDjarum = evaluateScholarshipForStudent({
      scholarship: djarum,
      profile: sem1Profile,
    })

    expect(evalTeladan.eligible).toBe(true)
    expect(evalTeladan.eligibilityBadge).toBe('COCOK_SEKARANG')

    expect(evalDjarum.eligible).toBe(false)
    expect(evalDjarum.eligibilityBadge).toBe('BELUM_MEMENUHI')
    expect(evalDjarum.reasons[0]).toContain('Semester 4')
  })

  it('menandai Djarum Beasiswa Plus sebagai SEGERA_TERBUKA bagi mahasiswa Semester 3 dan COCOK_SEKARANG bagi Semester 4', () => {
    const djarum = CURATED_SCHOLARSHIPS_CATALOG.find((s) => s.id === 'djarum-beasiswa-plus')!

    const evalSem3 = evaluateScholarshipForStudent({
      scholarship: djarum,
      profile: { ...DEMO_STUDENT_PROFILE, active_semester: 3 },
    })
    const evalSem4 = evaluateScholarshipForStudent({
      scholarship: djarum,
      profile: { ...DEMO_STUDENT_PROFILE, active_semester: 4 },
    })

    expect(evalSem3.eligible).toBe(false)
    expect(evalSem3.eligibilityBadge).toBe('SEGERA_TERBUKA')
    expect(evalSem4.eligible).toBe(true)
    expect(evalSem4.eligibilityBadge).toBe('COCOK_SEKARANG')
  })
})