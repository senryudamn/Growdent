import { describe, expect, it } from 'vitest'
import {
  calibrateInitialStateVector,
  deriveBaselineLevel,
  deriveReadinessStage,
  evaluatePriorKnowledgeAlignment,
  getBaselineDescription,
  isEngineeringOrLabMajor,
} from './profile'
import { detectMajorCluster, getAxisLabelsForCluster } from './majorCluster'

describe('Modul 1: Klasifikasi 4 Rumpun, Prior-Knowledge Alignment & Semester Decay', () => {
  it('memetakan S1 Teknologi Informasi dan Informatika ke rumpun KOMPUTASI_IT, bukan Humaniora', () => {
    expect(detectMajorCluster('S1 Teknologi Informasi')).toBe('KOMPUTASI_IT')
    expect(detectMajorCluster('S1 Pendidikan Teknik Informatika')).toBe('KOMPUTASI_IT')
    expect(detectMajorCluster('S1 Sains Data')).toBe('KOMPUTASI_IT')
    expect(detectMajorCluster('S1 Teknik Sipil')).toBe('TEKNIK')
    expect(detectMajorCluster('S1 Manajemen')).toBe('EKONOMI_BISNIS')
    expect(detectMajorCluster('S1 Sastra Indonesia')).toBe('HUMANIORA_PENDIDIKAN')
  })

  it('memetakan asal sekolah ke baseline level 0, 1, dan 2 untuk kompatibilitas skema', () => {
    expect(deriveBaselineLevel('SMA_NON_IPA')).toBe(0)
    expect(deriveBaselineLevel('SMA_IPA')).toBe(1)
    expect(deriveBaselineLevel('SMK_TEKNIK')).toBe(2)
    expect(isEngineeringOrLabMajor('S1 Teknologi Informasi')).toBe(true)
    expect(isEngineeringOrLabMajor('S1 Manajemen')).toBe(false)
  })

  it('menghilangkan bias STEM: SMA Non-IPA di S1 Manajemen terbaca Linier Konseptual tanpa penalti', () => {
    const mnjIps = evaluatePriorKnowledgeAlignment('SMA_NON_IPA', 'S1 Manajemen')
    expect(mnjIps.alignment).toBe('LINIER_KONSEPTUAL')
    expect(mnjIps.bridgingNote.toLowerCase()).toContain('business case')
    expect(mnjIps.bridgingNote.toLowerCase()).not.toContain('osiloskop')

    const mnjSem3 = calibrateInitialStateVector({
      active_semester: 3,
      school_background: 'SMA_NON_IPA',
      target_track: 'KOMPETISI',
      krs_priority: 'SEIMBANG',
      study_program: 'S1 Manajemen',
    })
    expect(mnjSem3.c_acad).toBeGreaterThanOrEqual(50)
    expect(mnjSem3.c_prac).toBeGreaterThanOrEqual(42)

    const desc = getBaselineDescription(0, 'S1 Manajemen')
    expect(desc.alignment).toBe('LINIER_KONSEPTUAL')
  })

  it('menerapkan Semester Decay sehingga efek asal sekolah meluruh di semester lanjut', () => {
    const sem1NonIpa = calibrateInitialStateVector({
      active_semester: 1,
      school_background: 'SMA_NON_IPA',
      target_track: 'KOMPETISI',
      krs_priority: 'SEIMBANG',
      study_program: 'S1 Pendidikan Teknik Mekatronika',
    })
    const sem1Ipa = calibrateInitialStateVector({
      active_semester: 1,
      school_background: 'SMA_IPA',
      target_track: 'KOMPETISI',
      krs_priority: 'SEIMBANG',
      study_program: 'S1 Pendidikan Teknik Mekatronika',
    })
    const sem6NonIpa = calibrateInitialStateVector({
      active_semester: 6,
      school_background: 'SMA_NON_IPA',
      target_track: 'KOMPETISI',
      krs_priority: 'SEIMBANG',
      study_program: 'S1 Pendidikan Teknik Mekatronika',
    })
    const sem6Ipa = calibrateInitialStateVector({
      active_semester: 6,
      school_background: 'SMA_IPA',
      target_track: 'KOMPETISI',
      krs_priority: 'SEIMBANG',
      study_program: 'S1 Pendidikan Teknik Mekatronika',
    })

    const gapSem1 = Math.abs(sem1Ipa.c_acad - sem1NonIpa.c_acad)
    const gapSem6 = Math.abs(sem6Ipa.c_acad - sem6NonIpa.c_acad)
    expect(gapSem6).toBeLessThan(gapSem1)
  })

  it('memberi skor awal C-prac lebih tinggi pada lulusan SMK dibanding SMA IPA di semester 1 Teknik', () => {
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

  it('menyediakan label 4 sumbu operasional berbeda untuk tiap rumpun ilmu', () => {
    const itAxes = getAxisLabelsForCluster('KOMPUTASI_IT')
    const bizAxes = getAxisLabelsForCluster('EKONOMI_BISNIS')
    expect(itAxes[1].fullLabel).not.toBe(bizAxes[1].fullLabel)
    expect(bizAxes[1].fullLabel.toLowerCase()).toContain('bisnis')
  })

  it('menjaga seluruh nilai sumbu St pada rentang 0-100 dan menentukan readiness stage', () => {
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