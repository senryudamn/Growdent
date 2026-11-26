import { describe, expect, it } from 'vitest'
import {
  detectCurriculumCycles,
  evaluateCurriculumDag,
  getMaxSksFromIps,
  recommendNextSemesterKrs,
} from './dag'
import {
  MEKATRONIKA_COURSES,
  MEKATRONIKA_PREREQUISITES,
} from '../../features/krs/curriculumData'

describe('Modul 2: Mesin DAG Kurikulum O(V+E) & Smart KRS Advisor', () => {
  it('memastikan dataset Mekatronika UNY bebas siklus dependensi (valid DAG)', () => {
    const result = detectCurriculumCycles(MEKATRONIKA_COURSES, MEKATRONIKA_PREREQUISITES)
    expect(result.hasCycle).toBe(false)
    expect(result.cycleNodes).toHaveLength(0)
    expect(result.topologicalOrder).toHaveLength(MEKATRONIKA_COURSES.length)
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
    // MKT6302 butuh HARD MKT6201 & MKT6203; MKT6204 hanya butuh SOFT MKT6103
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
    const passed = ['MKT6101', 'MKT6102', 'MKT6103', 'MKT6201', 'MKT6202', 'MKT6203', 'MKT6301', 'MKT6302', 'MKT6401']
    // MKT6402 (lab 3), MKT6501 (lab 3), MKT6502 (lab 3)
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
  })

  it('menghasilkan rekomendasi KRS otomatis dengan 0% pelanggaran prasyarat keras dan batas SKS', () => {
    const passed = ['MKT6101', 'MKT6102', 'MKT6103', 'MKT6104', 'MKT6201', 'MKT6202', 'MKT6203']
    const recommended = recommendNextSemesterKrs({
      courses: MEKATRONIKA_COURSES,
      prerequisites: MEKATRONIKA_PREREQUISITES,
      passedCodes: passed,
      lastIps: 2.75, // Batas maksimal 21 SKS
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