import { describe, expect, it } from 'vitest'
import {
  calibrateInitialStateVector,
  deriveBaselineLevel,
  deriveReadinessStage,
} from './profile'

describe('Modul 1: Baseline Leveling & Kalibrasi Vektor St', () => {
  it('memetakan asal sekolah ke Level 0, 1, dan 2 dengan benar', () => {
    expect(deriveBaselineLevel('SMA_NON_IPA')).toBe(0)
    expect(deriveBaselineLevel('SMA_IPA')).toBe(1)
    expect(deriveBaselineLevel('SMK_TEKNIK')).toBe(2)
  })

  it('memberi skor awal C-prac lebih tinggi pada lulusan SMK Teknik dibanding SMA IPA di semester 1', () => {
    const smaIpa = calibrateInitialStateVector({
      active_semester: 1,
      school_background: 'SMA_IPA',
      target_track: 'KOMPETISI',
      krs_priority: 'SEIMBANG',
    })
    const smkTeknik = calibrateInitialStateVector({
      active_semester: 1,
      school_background: 'SMK_TEKNIK',
      target_track: 'KOMPETISI',
      krs_priority: 'SEIMBANG',
    })

    expect(smkTeknik.c_prac).toBeGreaterThan(smaIpa.c_prac)
    expect(smaIpa.c_acad).toBeGreaterThan(smkTeknik.c_acad)
  })

  it('menjaga seluruh nilai sumbu St tetap pada rentang 0-100', () => {
    const maxSem = calibrateInitialStateVector({
      active_semester: 14,
      school_background: 'SMK_TEKNIK',
      target_track: 'KOMPETISI',
      krs_priority: 'SKILL_LOMBA',
    })
    expect(maxSem.c_acad).toBeLessThanOrEqual(100)
    expect(maxSem.c_prac).toBeLessThanOrEqual(100)
    expect(maxSem.c_comp).toBeLessThanOrEqual(100)
    expect(maxSem.c_collab).toBeLessThanOrEqual(100)
  })

  it('menentukan tahapan kesiapan secara bertahap sesuai nilai vektor St', () => {
    expect(deriveReadinessStage({ c_acad: 25, c_prac: 25, c_comp: 15, c_collab: 20 })).toBe(
      'FOUNDATION_BUILDER',
    )
    expect(deriveReadinessStage({ c_acad: 60, c_prac: 50, c_comp: 40, c_collab: 40 })).toBe(
      'COMPETITION_READY',
    )
    expect(deriveReadinessStage({ c_acad: 82, c_prac: 78, c_comp: 72, c_collab: 70 })).toBe(
      'RESEARCH_INDUSTRY_SPECIALIST',
    )
  })
})