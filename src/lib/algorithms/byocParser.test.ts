import { describe, expect, it } from 'vitest'
import {
  parseCurriculumTextLocally,
  SAMPLE_BYOC_TEXT,
  sanitizeByocCurriculum,
} from './byocParser'
import { getCurriculumDatasetForCluster } from '../../features/krs/curriculumData'

describe('Fase 2A: BYOC Curriculum Parser, Anti-Cycle Sanitizer & Dataset Komputasi TI', () => {
  it('mem-parsing teks kurikulum salinan SIAKAD menjadi simpul matkul dan prasyarat keras/lunak', () => {
    const parsed = parseCurriculumTextLocally(SAMPLE_BYOC_TEXT)

    expect(parsed.courses.length).toBe(12)
    expect(parsed.removedCycleEdges).toBe(0)

    const beton = parsed.courses.find((c) => c.course_code === 'SIP1401')
    expect(beton?.ideal_semester).toBe(4)
    expect(beton?.lab_intensity).toBeGreaterThanOrEqual(2)

    const betonPrereqs = parsed.prerequisites
      .filter((p) => p.course_code === 'SIP1401')
      .map((p) => p.prereq_code)
    expect(betonPrereqs).toContain('SIP1301')
    expect(betonPrereqs).toContain('SIP1203')

    const softEdge = parsed.prerequisites.find(
      (p) => p.course_code === 'SIP1403' && p.prereq_code === 'SIP1202',
    )
    expect(softEdge?.rule_type).toBe('SOFT')
  })

  it('mematahkan siklus prasyarat secara otomatis agar graf DAG tidak pernah error', () => {
    const res = sanitizeByocCurriculum(
      [
        { course_code: 'AKN101', course_name: 'Pengantar Akuntansi', sks: 3, ideal_semester: 1 },
        { course_code: 'AKN201', course_name: 'Akuntansi Menengah', sks: 3, ideal_semester: 2 },
      ],
      [
        { course_code: 'AKN201', prereq_code: 'AKN101', rule_type: 'HARD' },
        { course_code: 'AKN101', prereq_code: 'AKN201', rule_type: 'HARD' },
      ],
    )

    expect(res.removedCycleEdges).toBe(1)
    expect(res.prerequisites.length).toBe(1)
  })

  it('menyediakan dataset khusus Komputasi & TI untuk rumpun KOMPUTASI_IT', () => {
    const bundle = getCurriculumDatasetForCluster('KOMPUTASI_IT')
    expect(bundle.courses.length).toBeGreaterThanOrEqual(20)
    expect(bundle.courses[0].course_code.startsWith('TIF')).toBe(true)
  })
})