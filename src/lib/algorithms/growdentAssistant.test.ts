import { describe, expect, it } from 'vitest'
import {
  buildAssistantContextSnapshot,
  detectAssistantMode,
  expandShortAcademicQuery,
  getStarterPromptsForUser,
  isUnyCampus,
} from './growdentAssistant'
import { DEMO_STUDENT_PROFILE } from './profile'

describe('Asisten AI Growdent Multi-Kampus & Router Topik', () => {
  it('membedakan kampus UNY dan kampus lain secara akurat', () => {
    expect(isUnyCampus('Universitas Negeri Yogyakarta')).toBe(true)
    expect(isUnyCampus('UNY')).toBe(true)
    expect(isUnyCampus('Universitas Gadjah Mada')).toBe(false)
    expect(isUnyCampus('Institut Teknologi Bandung')).toBe(false)
    expect(isUnyCampus('')).toBe(false)
  })

  it('mengarahkan pertanyaan otomatis ke 4 ruang pendampingan Growdent', () => {
    expect(detectAssistantMode('Cara impor mata kuliah dari SIAKAD ke Growdent')).toBe(
      'PANDUAN_GROWDENT',
    )
    expect(detectAssistantMode('Beasiswa apa yang cocok buat semester 1 dan tips cari tim lomba?')).toBe(
      'PELUANG_TIM',
    )
    expect(detectAssistantMode('kapan uas semester ini?')).toBe('BANTUAN_KAMPUS')
    expect(detectAssistantMode('Skill apa yang harus saya pelajari untuk karier Product Analyst?')).toBe(
      'STUDI_KARIER',
    )
  })

  it('memperluas singkatan pendek agar pencarian aturan/kalender tidak gagal skor', () => {
    const expanded = expandShortAcademicQuery('kapan uas')
    expect(expanded).toContain('Ujian Akhir Semester')
  })

  it('menyesuaikan saran pertanyaan dengan kampus non-UNY tanpa memaksa label UNY', () => {
    const ugmStudent = {
      ...DEMO_STUDENT_PROFILE,
      is_demo: false,
      university: 'Universitas Gadjah Mada',
      study_program: 'S1 Akuntansi',
      major_cluster: 'EKONOMI_BISNIS' as const,
      active_semester: 1,
    }

    const snap = buildAssistantContextSnapshot(ugmStudent)
    expect(snap.isUnyCampus).toBe(false)
    expect(snap.university).toBe('Universitas Gadjah Mada')

    const prompts = getStarterPromptsForUser(ugmStudent)
    const campusPrompt = prompts.find((p) => p.mode === 'BANTUAN_KAMPUS')
    expect(campusPrompt?.question).toContain('Universitas Gadjah Mada')
    expect(campusPrompt?.question).not.toContain('UNY')
  })
})