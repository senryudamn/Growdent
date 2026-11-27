import { describe, expect, it } from 'vitest'
import {
  detectCurriculumCycles,
  evaluateCurriculumDag,
  getMaxSksFromIps,
  recommendNextSemesterKrs,
} from './dag'
import {
  EKONOMI_BISNIS_COURSES,
  EKONOMI_BISNIS_PREREQUISITES,
  HUMANIORA_PENDIDIKAN_COURSES,
  HUMANIORA_PENDIDIKAN_PREREQUISITES,
  KOMPUTASI_IT_COURSES,
  KOMPUTASI_IT_PREREQUISITES,
  MEKATRONIKA_COURSES,
  MEKATRONIKA_PREREQUISITES,
} from '../../features/krs/curriculumData'

describe('Modul 2: Mesin DAG Kurikulum O(V+E), 4 Rumpun & Transparansi Skor C-acad', () => {
  it('memastikan seluruh 4 dataset rumpun bebas siklus dependensi (valid DAG)', () => {
    const datasets = [
      { courses: MEKATRONIKA_COURSES, prereqs: MEKATRONIKA_PREREQUISITES },
      { courses: KOMPUTASI_IT_COURSES, prereqs: KOMPUTASI_IT_PREREQUISITES },
      { courses: EKONOMI_BISNIS_COURSES, prereqs: EKONOMI_BISNIS_PREREQUISITES },
      { courses: HUMANIORA_PENDIDIKAN_COURSES, prereqs: HUMANIORA_PENDIDIKAN_PREREQUISITES },
    ]

    for (const ds of datasets) {
      const result = detectCurriculumCycles(ds.courses, ds.prereqs)
      expect(result.hasCycle).toBe(false)
      expect(result.cycleNodes).toHaveLength(0)
      expect(result.topologicalOrder).toHaveLength(ds.courses.length)
    }
  })

  it('mendeteksi siklus tidak valid jika terdapat prasyarat saling mengunci', () => {
    const cyclicEdges = [
      ...MEKATRONIKA_PREREQUISITES,
      { course_code: 'MKT6101', prereq_code: 'MKT6202', rule_type: 'HARD' as const, min_grade: 'C' },
    ]
    const result = detectCurriculumCycles(MEKATRONIKA_COURSES, cyclicEdges)
    expect(result.hasCycle).toBe(true)
    expect(result.cycleNodes).toContain('MKT6101')
    expect(result.cycleNodes).toContain('MKT6202')
  })

  it('memblokir mata kuliah ketika prasyarat keras belum lulus tetapi meloloskan prasyarat lunak', () => {
    const summary = evaluateCurriculumDag({
      courses: MEKATRONIKA_COURSES,
      prerequisites: MEKATRONIKA_PREREQUISITES,
      passedCodes: ['MKT6101', 'MKT6102', 'MKT6201'],
      plannedCodes: ['MKT6204'],
      lastIps: 3.4,
      activeSemester: 3,
    })

    expect(summary.nodeMap['MKT6302'].status).toBe('LOCKED')
    expect(summary.nodeMap['MKT6302'].missingHardPrereqs).toEqual(['MKT6203'])
    expect(summary.nodeMap['MKT6204'].status).toBe('PLANNED')
    expect(summary.hardViolations).toHaveLength(0)
    expect(summary.softWarnings.length).toBeGreaterThan(0)
  })

  it('memicu peringatan dini OVERLOAD saat menumpuk 3 mata kuliah praktikum intensif', () => {
    const passed = [
      'MKT6101', 'MKT6102', 'MKT6103', 'MKT6201', 'MKT6202',
      'MKT6203', 'MKT6301', 'MKT6302', 'MKT6401',
    ]
    const summary = evaluateCurriculumDag({
      courses: MEKATRONIKA_COURSES,
      prerequisites: MEKATRONIKA_PREREQUISITES,
      passedCodes: passed,
      plannedCodes: ['MKT6402', 'MKT6501', 'MKT6502'],
      lastIps: 3.6,
      activeSemester: 5,
    })

    expect(summary.intensiveLabCount).toBe(3)
    expect(summary.labLoadLevel).toBe('OVERLOAD')
    expect(summary.acadScoreBreakdown.penaltyPoints).toBe(5)
  })

  it('menaikkan skor C-acad secara transparan saat draf KRS valid (tidak turun misterius di S1 Manajemen)', () => {
    const passedSem12 = EKONOMI_BISNIS_COURSES.filter((c) => c.ideal_semester <= 2).map(
      (c) => c.course_code,
    )
    const noPlan = evaluateCurriculumDag({
      courses: EKONOMI_BISNIS_COURSES,
      prerequisites: EKONOMI_BISNIS_PREREQUISITES,
      passedCodes: passedSem12,
      plannedCodes: [],
      lastIps: 3.35,
      activeSemester: 3,
    })
    const withValidPlan = evaluateCurriculumDag({
      courses: EKONOMI_BISNIS_COURSES,
      prerequisites: EKONOMI_BISNIS_PREREQUISITES,
      passedCodes: passedSem12,
      plannedCodes: ['MNJ6301', 'MNJ6302', 'MNJ6303', 'MNJ6304'],
      lastIps: 3.35,
      activeSemester: 3,
    })

    expect(withValidPlan.hardViolations).toHaveLength(0)
    expect(withValidPlan.calculatedAcadScore).toBeGreaterThan(noPlan.calculatedAcadScore)
    expect(withValidPlan.calculatedAcadScore).toBeGreaterThanOrEqual(54)
    expect(withValidPlan.acadScoreBreakdown.validPlanBonus).toBeGreaterThan(0)
  })

  it('menghasilkan rekomendasi KRS otomatis dengan 0% pelanggaran prasyarat keras dan batas SKS', () => {
    const passed = ['MKT6101', 'MKT6102', 'MKT6103', 'MKT6104', 'MKT6201', 'MKT6202', 'MKT6203']
    const recommended = recommendNextSemesterKrs({
      courses: MEKATRONIKA_COURSES,
      prerequisites: MEKATRONIKA_PREREQUISITES,
      passedCodes: passed,
      lastIps: 2.75,
      activeSemester: 3,
      priority: 'SEIMBANG',
    })

    const verified = evaluateCurriculumDag({
      courses: MEKATRONIKA_COURSES,
      prerequisites: MEKATRONIKA_PREREQUISITES,
      passedCodes: passed,
      plannedCodes: recommended,
      lastIps: 2.75,
      activeSemester: 3,
    })

    expect(recommended.length).toBeGreaterThan(0)
    expect(verified.hardViolations).toHaveLength(0)
    expect(verified.plannedSks).toBeLessThanOrEqual(getMaxSksFromIps(2.75, 3))
    expect(verified.labLoadLevel).not.toBe('OVERLOAD')
  })
})