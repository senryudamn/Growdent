import { describe, expect, it } from 'vitest'
import {
  buildDpaTicketDraft,
  buildSourcePageUrl,
  ESCALATION_THRESHOLD,
  evaluateEscalationGate,
} from './copilot'
import { DEMO_STUDENT_PROFILE } from './profile'

describe('Modul 6: Hybrid RAG Escalation Gate & Sitasi Halaman', () => {
  it('memicu eskalasi otomatis ketika tidak ada dokumen atau skor di bawah 0.70', () => {
    const emptyRes = evaluateEscalationGate([])
    expect(emptyRes.shouldEscalate).toBe(true)
    expect(emptyRes.topRelevanceScore).toBe(0)

    const lowRes = evaluateEscalationGate([{ relevance_score: 0.69 }, { relevance_score: 0.42 }])
    expect(lowRes.shouldEscalate).toBe(true)
    expect(lowRes.topRelevanceScore).toBe(0.69)
  })

  it('meloloskan jawaban bersitasi ketika skor relevansi >= 0.70', () => {
    const passRes = evaluateEscalationGate([
      { relevance_score: 0.55 },
      { relevance_score: ESCALATION_THRESHOLD },
    ])
    expect(passRes.shouldEscalate).toBe(false)
    expect(passRes.topRelevanceScore).toBe(0.7)
  })

  it('menambahkan anchor #page=X khusus untuk tautan PDF', () => {
    expect(buildSourcePageUrl('https://akademik.uny.ac.id/files/peraturan.pdf', 14)).toBe(
      'https://akademik.uny.ac.id/files/peraturan.pdf#page=14',
    )
    expect(buildSourcePageUrl('https://akademik.uny.ac.id/id/kurikulum-uny-2025', 1)).toBe(
      'https://akademik.uny.ac.id/id/kurikulum-uny-2025',
    )
  })

  it('menyusun draf tiket konsultasi DPA lengkap dengan konteks KRS mahasiswa', () => {
    const ticket = buildDpaTicketDraft({
      question: 'Apakah saya bisa mengambil 26 SKS karena ingin lulus 3,5 tahun?',
      topRelevanceScore: 0.52,
      profile: DEMO_STUDENT_PROFILE,
      plannedCourseCodes: ['MKT6501', 'MKT6502'],
    })

    expect(ticket.draftMessageForDpa).toContain(DEMO_STUDENT_PROFILE.full_name)
    expect(ticket.draftMessageForDpa).toContain('MKT6501, MKT6502')
    expect(ticket.draftMessageForDpa).toContain('0.52')
  })
})