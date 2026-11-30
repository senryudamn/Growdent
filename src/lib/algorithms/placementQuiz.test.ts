import { describe, expect, it } from 'vitest'
import { evaluatePlacementQuiz, getPlacementQuestionsForCluster } from './placementQuiz'

describe('Tahap 2: Tes Pemetaan Awal 5 Soal Adaptif Prodi', () => {
  it('menyediakan 5 soal spesifik untuk setiap rumpun ilmu', () => {
    const itQs = getPlacementQuestionsForCluster('KOMPUTASI_IT')
    const bizQs = getPlacementQuestionsForCluster('EKONOMI_BISNIS')
    const humQs = getPlacementQuestionsForCluster('HUMANIORA_PENDIDIKAN')
    const techQs = getPlacementQuestionsForCluster('TEKNIK')

    expect(itQs).toHaveLength(5)
    expect(bizQs).toHaveLength(5)
    expect(humQs).toHaveLength(5)
    expect(techQs).toHaveLength(5)

    expect(itQs[0].prompt.toLowerCase()).toContain('database')
    expect(bizQs[0].prompt.toLowerCase()).toContain('omzet')
    expect(humQs[0].prompt.toLowerCase()).toContain('esai ilmiah')
    expect(techQs[0].prompt.toLowerCase()).toContain('pengujian alat')
  })

  it('menghitung skor kesiapan, gaya belajar, dan arah karier berdasarkan jawaban tes', () => {
    const strongRes = evaluatePlacementQuiz({
      cluster: 'EKONOMI_BISNIS',
      studyProgram: 'S1 Manajemen',
      activeSemester: 3,
      schoolBackground: 'SMA_NON_IPA',
      answers: {
        q1_concept: 'a',
        q2_practice: 'p2',
        q3_style: 'kin',
        q4_career: 'c_biz',
        q5_collab: 'comp_veteran',
      },
    })

    const beginnerRes = evaluatePlacementQuiz({
      cluster: 'EKONOMI_BISNIS',
      studyProgram: 'S1 Manajemen',
      activeSemester: 3,
      schoolBackground: 'SMA_NON_IPA',
      answers: {
        q1_concept: 'd',
        q2_practice: 'p0',
        q3_style: 'vis',
        q4_career: 'c_res',
        q5_collab: 'new',
      },
    })

    expect(strongRes.summary.completed).toBe(true)
    expect(strongRes.learningStyle).toBe('KINESTETIK')
    expect(strongRes.targetOutputRole).toBe('BUSINESS_FOUNDER')
    expect(beginnerRes.learningStyle).toBe('VISUAL')
    expect(beginnerRes.targetOutputRole).toBe('ACADEMIC_RESEARCHER')

    expect(strongRes.stateVector.c_acad).toBeGreaterThan(beginnerRes.stateVector.c_acad)
    expect(strongRes.stateVector.c_prac).toBeGreaterThan(beginnerRes.stateVector.c_prac)
    expect(strongRes.stateVector.c_comp).toBeGreaterThan(beginnerRes.stateVector.c_comp)
    expect(strongRes.summary.scorePercent).toBeGreaterThan(beginnerRes.summary.scorePercent)
  })
})