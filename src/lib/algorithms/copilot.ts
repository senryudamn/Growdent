import type { AcademicCitation, StudentProfile } from '../../types/growdent'

export const ESCALATION_THRESHOLD = 0.7

export interface DpaTicketDraft {
  question: string
  topRelevanceScore: number
  studentSummary: string
  krsContextSummary: string
  missingTopicSummary: string
  draftMessageForDpa: string
}

export interface EscalationDecision {
  shouldEscalate: boolean
  topRelevanceScore: number
  reason: string
}

export function evaluateEscalationGate(
  citations: Pick<AcademicCitation, 'relevance_score'>[],
  threshold = ESCALATION_THRESHOLD,
): EscalationDecision {
  if (citations.length === 0) {
    return {
      shouldEscalate: true,
      topRelevanceScore: 0,
      reason: 'Tidak ditemukan potongan dokumen resmi UNY yang relevan di indeks basis pengetahuan.',
    }
  }

  const topRelevanceScore = Math.max(...citations.map((c) => Number(c.relevance_score) || 0))
  const rounded = Math.round(topRelevanceScore * 1000) / 1000

  if (rounded < threshold) {
    return {
      shouldEscalate: true,
      topRelevanceScore: rounded,
      reason: `Skor relevansi tertinggi (${rounded.toFixed(2)}) berada di bawah ambang keamanan ${threshold.toFixed(2)}. Jawaban spekulatif ditahan otomatis.`,
    }
  }

  return {
    shouldEscalate: false,
    topRelevanceScore: rounded,
    reason: `Skor relevansi (${rounded.toFixed(2)}) memenuhi ambang verifikasi (>= ${threshold.toFixed(2)}).`,
  }
}

export function buildSourcePageUrl(sourceUrl: string, pageNumber: number): string {
  const clean = sourceUrl.split('#')[0]
  if (clean.toLowerCase().includes('.pdf') && pageNumber >= 1) {
    return `${clean}#page=${pageNumber}`
  }
  return clean
}

export function buildDpaTicketDraft(params: {
  question: string
  topRelevanceScore: number
  profile: StudentProfile | null
  plannedCourseCodes: string[]
  missingTopicSummary?: string
}): DpaTicketDraft {
  const { question, topRelevanceScore, profile, plannedCourseCodes, missingTopicSummary } = params

  const studentSummary = profile
    ? `${profile.full_name} (${profile.nim || 'NIM belum diisi'}) · ${profile.study_program} · Semester ${profile.active_semester}`
    : 'Mahasiswa UNY (Profil belum lengkap)'

  const krsContextSummary =
    plannedCourseCodes.length > 0
      ? `Draf rencana KRS aktif: ${plannedCourseCodes.join(', ')}`
      : 'Belum ada mata kuliah dipilih pada draf KRS aktif'

  const missingSummary =
    missingTopicSummary ||
    'Topik pertanyaan tidak tercantum secara eksplisit pada dokumen Peraturan Akademik, Pedoman Kurikulum OBE, atau Kalender Akademik UNY yang terindeks, atau membutuhkan keputusan diskresi dosen.'

  const draftMessageForDpa = [
    'Yth. Bapak/Ibu Dosen Pembimbing Akademik (DPA),',
    '',
    `Saya ${profile?.full_name || '[Nama Mahasiswa]'} (NIM: ${profile?.nim || '[NIM]'}, Semester ${profile?.active_semester || '[Semester]'}, ${profile?.study_program || 'Pendidikan Teknik Mekatronika'}) izin mengajukan konsultasi terkait hal berikut:`,
    '',
    `Pertanyaan: "${question.trim()}"`,
    `Konteks KRS: ${krsContextSummary}.`,
    `Catatan Sistem Growdent: Pencarian pada dokumen pedoman resmi UNY menghasilkan skor relevansi ${topRelevanceScore.toFixed(2)} (di bawah ambang batas ${ESCALATION_THRESHOLD.toFixed(2)}), sehingga diperlukan arahan resmi dari Bapak/Ibu DPA.`,
    '',
    'Terima kasih atas waktu dan bimbingan Bapak/Ibu.',
  ].join('\n')

  return {
    question: question.trim(),
    topRelevanceScore,
    studentSummary,
    krsContextSummary,
    missingTopicSummary: missingSummary,
    draftMessageForDpa,
  }
}