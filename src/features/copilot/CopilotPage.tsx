import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Send,
  ShieldAlert,
} from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import { supabase } from '../../lib/supabase'
import {
  buildDpaTicketDraft,
  buildSourcePageUrl,
  ESCALATION_THRESHOLD,
} from '../../lib/algorithms/copilot'
import { readActiveKrsContext } from '../../lib/algorithms/roadmapGenerator'
import type { AcademicCitation } from '../../types/growdent'

interface CopilotApiResponse {
  escalated: boolean
  escalationReason: string | null
  topRelevanceScore: number
  latencyMs: number
  modelUsed: string | null
  answer: string | null
  citations: AcademicCitation[]
  error?: string
}

interface IndexedDocSummary {
  doc_title: string
  doc_category: string
  source_url: string
  chunkCount: number
}

interface SavedLocalTicket {
  id: string
  createdAt: string
  question: string
  topRelevanceScore: number
  escalationMode: 'LOW_RELEVANCE' | 'GROUNDEDNESS_GAP'
  draftMessageForDpa: string
}

const LOCAL_TICKETS_KEY = 'growdent_dpa_tickets_v1'

const PRESET_GROUNDED_QUESTIONS = [
  'Berapa batas maksimal SKS yang boleh diambil mahasiswa S1 berdasarkan IPS di UNY?',
  'Bagaimana ketentuan rekognisi dan konversi SKS untuk kegiatan pembelajaran luar kampus di UNY?',
  'Kapan jadwal periode KRS dan perkuliahan pada Kalender Akademik UNY 2026/2027?',
]

const PRESET_ESCALATION_QUESTIONS = [
  'Saya sakit rawat inap 3 minggu dan ketinggalan praktikum, apakah dosen wajib memberi nilai minimal B tanpa susulan?',
  'Apakah saya bisa meminta keringanan khusus mengambil 28 SKS semester ini untuk mengejar wisuda cepat?',
]

function readPlannedKrsList(studyProgram?: string): string[] {
  if (studyProgram) {
    const activeCtx = readActiveKrsContext(studyProgram)
    if (activeCtx && activeCtx.plannedNames.length > 0) {
      return activeCtx.plannedNames
    }
  }
  try {
    const raw = localStorage.getItem('growdent_krs_state_v1')
    if (!raw) return []
    const parsed = JSON.parse(raw) as { plannedCodes?: string[] }
    return Array.isArray(parsed.plannedCodes) ? parsed.plannedCodes : []
  } catch {
    return []
  }
}

function readLocalTickets(): SavedLocalTicket[] {
  try {
    const raw = localStorage.getItem(LOCAL_TICKETS_KEY)
    return raw ? (JSON.parse(raw) as SavedLocalTicket[]) : []
  } catch {
    return []
  }
}

export function CopilotPage() {
  const { profile } = useProfile()

  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<CopilotApiResponse | null>(null)
  const [lastAsked, setLastAsked] = useState('')

  const [indexedDocs, setIndexedDocs] = useState<IndexedDocSummary[]>([])
  const [loadingDocs, setLoadingDocs] = useState<boolean>(Boolean(supabase))
  const [copiedDraft, setCopiedDraft] = useState(false)
  const [ticketSaveMsg, setTicketSaveMsg] = useState<string | null>(null)
  const [savedTickets, setSavedTickets] = useState<SavedLocalTicket[]>(() => readLocalTickets())

  const plannedCourses = useMemo(
    () => readPlannedKrsList(profile?.study_program),
    [profile?.study_program],
  )

  useEffect(() => {
    if (!supabase) {
      setLoadingDocs(false)
      return
    }
    let mounted = true
    async function loadIndexedSummary() {
      try {
        const { data, error: queryErr } = await supabase!
          .from('academic_docs_chunks')
          .select('doc_title, doc_category, source_url')
          .limit(1000)

        if (queryErr) throw queryErr
        if (!mounted || !data) return

        const map = new Map<string, IndexedDocSummary>()
        for (const row of data as Array<{
          doc_title: string
          doc_category: string
          source_url: string
        }>) {
          const existing = map.get(row.source_url)
          if (existing) {
            existing.chunkCount += 1
          } else {
            map.set(row.source_url, {
              doc_title: row.doc_title,
              doc_category: row.doc_category,
              source_url: row.source_url,
              chunkCount: 1,
            })
          }
        }
        setIndexedDocs([...map.values()])
      } catch {
        // Tetap tampilkan halaman meski ringkasan belum bisa dimuat
      } finally {
        if (mounted) setLoadingDocs(false)
      }
    }
    void loadIndexedSummary()
    return () => {
      mounted = false
    }
  }, [])

  async function askCopilot(promptText: string) {
    const trimmed = promptText.trim()
    if (trimmed.length < 4) {
      setError('Tuliskan pertanyaan akademik minimal 4 karakter.')
      return
    }

    setQuestion(trimmed)
    setLastAsked(trimmed)
    setLoading(true)
    setError(null)
    setTicketSaveMsg(null)
    setCopiedDraft(false)

    try {
      const resp = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          userId: profile?.id,
          studentContext: {
            fullName: profile?.full_name,
            nim: profile?.nim,
            studyProgram: profile?.study_program,
            activeSemester: profile?.active_semester,
            plannedCourses,
          },
        }),
      })

      const contentType = resp.headers.get('content-type') ?? ''
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Endpoint /api/copilot belum aktif pada server lokal Vite biasa. Jalankan dengan "npx wrangler pages dev -- npm run dev" atau uji di Cloudflare Pages.',
        )
      }

      const data = (await resp.json()) as CopilotApiResponse
      if (!resp.ok || data.error) {
        throw new Error(data.error || `Gagal memproses pertanyaan (HTTP ${resp.status}).`)
      }

      setResult(data)
    } catch (err) {
      setResult(null)
      setError(err instanceof Error ? err.message : 'Gagal menghubungi layanan AI Campus Copilot.')
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    void askCopilot(question)
  }

  // Pisahkan dua penyebab eskalasi secara eksplisit:
  // 1) LOW_RELEVANCE: skor < 0.70 (dokumen tidak memadai)
  // 2) GROUNDEDNESS_GAP: skor >= 0.70 (dokumen terkait ditemukan, tetapi rincian teknis tidak tercantum eksplisit)
  const escalationMode: 'LOW_RELEVANCE' | 'GROUNDEDNESS_GAP' | null =
    result && result.escalated
      ? result.topRelevanceScore >= ESCALATION_THRESHOLD
        ? 'GROUNDEDNESS_GAP'
        : 'LOW_RELEVANCE'
      : null

  const dpaTicket = useMemo(() => {
    if (!result || !result.escalated || !escalationMode) return null

    const baseTicket = buildDpaTicketDraft({
      question: lastAsked,
      topRelevanceScore: result.topRelevanceScore,
      profile,
      plannedCourseCodes: plannedCourses,
      missingTopicSummary: result.escalationReason ?? undefined,
    })

    if (escalationMode === 'LOW_RELEVANCE') {
      return baseTicket
    }

    // Untuk skor >= 0.70 yang ditahan oleh groundedness check, susun draf tiket yang akurat (bebas kontradiksi angka)
    const studentName = profile?.full_name || 'Mahasiswa UNY'
    const nimPart = profile?.nim ? ` (NIM ${profile.nim})` : ''
    const prodiPart = profile?.study_program || 'Program Studi UNY'
    const semPart = profile?.active_semester ?? '-'
    const krsSummary =
      plannedCourses.length > 0 ? plannedCourses.slice(0, 6).join(', ') : 'Belum ada draf KRS dipilih'
    const topDocTitles = [...new Set(result.citations.slice(0, 2).map((c) => c.doc_title))].join(
      '; ',
    )

    const groundedDraft = [
      'Yth. Bapak/Ibu Dosen Pembimbing Akademik (DPA),',
      '',
      `Perkenalkan, saya ${studentName}${nimPart}, mahasiswa ${prodiPart} Semester ${semPart}.`,
      '',
      'Saya ingin mengonsultasikan pertanyaan akademik berikut:',
      `"${lastAsked}"`,
      '',
      `Catatan pencarian otomatis Growdent: dokumen terkait terdeteksi di indeks pedoman UNY (${
        topDocTitles || 'Pedoman Akademik UNY'
      }, skor relevansi ${result.topRelevanceScore.toFixed(2)} >= ambang ${ESCALATION_THRESHOLD.toFixed(
        2,
      )}), tetapi rincian teknis atau ketentuan spesifik yang saya tanyakan tidak tercantum secara eksplisit pada naskah sumber sehingga sistem menahan jawaban otomatis untuk mencegah kekeliruan aturan.`,
      `Konteks draf KRS saya saat ini: ${krsSummary}.`,
      '',
      'Mohon arahan dan konfirmasi resmi dari Bapak/Ibu DPA. Terima kasih.',
    ].join('\n')

    return {
      ...baseTicket,
      missingTopicSummary:
        result.escalationReason ||
        'Dokumen terkait ditemukan (>= 0.70), tetapi rincian teknis spesifik tidak tercantum eksplisit dalam naskah sumber.',
      draftMessageForDpa: groundedDraft,
    }
  }, [result, escalationMode, lastAsked, profile, plannedCourses])

  async function handleCopyTicket() {
    if (!dpaTicket) return
    try {
      await navigator.clipboard.writeText(dpaTicket.draftMessageForDpa)
      setCopiedDraft(true)
      setTimeout(() => setCopiedDraft(false), 2500)
    } catch {
      setError('Gagal menyalin otomatis. Silakan salin teks draf secara manual dari kotak tiket.')
    }
  }

  async function handleSaveTicketToSupabase() {
    if (!dpaTicket || !escalationMode) return
    setTicketSaveMsg(null)

    const localEntry: SavedLocalTicket = {
      id: `ticket-${Date.now()}`,
      createdAt: new Date().toISOString(),
      question: dpaTicket.question,
      topRelevanceScore: dpaTicket.topRelevanceScore,
      escalationMode,
      draftMessageForDpa: dpaTicket.draftMessageForDpa,
    }

    const updatedLocal = [localEntry, ...savedTickets].slice(0, 10)
    setSavedTickets(updatedLocal)
    localStorage.setItem(LOCAL_TICKETS_KEY, JSON.stringify(updatedLocal))

    if (!supabase || !profile || profile.is_demo || profile.id.startsWith('local-')) {
      setTicketSaveMsg(
        'Tiket konsultasi DPA dicatat pada riwayat sesi lokal browser Anda dan siap disalin untuk dikirim ke DPA.',
      )
      return
    }

    const { data: authData } = await supabase.auth.getUser()
    if (!authData.user) {
      setTicketSaveMsg(
        'Tiket tersimpan di browser lokal. Masuk dengan Google OAuth untuk menyinkronkannya ke akun Supabase.',
      )
      return
    }

    const { error: insertErr } = await supabase.from('escalation_tickets').insert({
      user_id: authData.user.id,
      question: dpaTicket.question,
      top_relevance_score: dpaTicket.topRelevanceScore,
      krs_context: { planned_courses: plannedCourses, semester: profile.active_semester },
      missing_topic_summary: dpaTicket.missingTopicSummary,
      draft_message_for_dpa: dpaTicket.draftMessageForDpa,
      status: 'DRAFT',
    })

    if (insertErr) {
      setTicketSaveMsg(
        `Tiket tersimpan lokal, tetapi sinkronisasi Supabase tertunda: ${insertErr.message}`,
      )
    } else {
      setTicketSaveMsg('Tiket konsultasi DPA berhasil dicatat ke tabel escalation_tickets Supabase.')
    }
  }

  const totalChunks = indexedDocs.reduce((sum, d) => sum + d.chunkCount, 0)
  const pdfCount = indexedDocs.filter((d) => d.source_url.toLowerCase().includes('.pdf')).length
  const webCount = indexedDocs.length - pdfCount
  const indexSummaryLabel =
    webCount > 0
      ? `${indexedDocs.length} Sumber (${pdfCount} PDF + ${webCount} Laman · ${totalChunks} Chunks)`
      : `${indexedDocs.length} Dokumen (${totalChunks} Chunks)`

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Header Modul 6 */}
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
            MODUL 6 · HYBRID RAG (PGVECTOR + BM25) & ESCALATION GATE
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[var(--ink-primary)]">
            AI Campus Copilot Bersitasi Halaman UNY
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Ajukan pertanyaan aturan KRS, SKS, kalender akademik, atau rekognisi lomba. Jawaban
            dikunci pada dokumen resmi UNY dan otomatis dialihkan ke draf tiket DPA jika relevansi
            di bawah {ESCALATION_THRESHOLD.toFixed(2)} atau rincian tidak tercantum eksplisit.
          </p>
        </div>

        <div className="font-mono-data shrink-0 rounded-lg border border-[var(--border-ledger)] bg-white px-3.5 py-2 text-xs text-[var(--ink-secondary)]">
          Indeks Aktif:{' '}
          <strong className="text-[var(--forest-700)]">
            {loadingDocs ? 'Memuat...' : indexSummaryLabel}
          </strong>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Kolom Kiri: Form Tanya & Output Jawaban / Escalation Gate */}
        <div className="min-w-0 space-y-5 xl:col-span-8">
          <form onSubmit={handleSubmit} className="ledger-panel p-5">
            <label
              htmlFor="copilotQuestion"
              className="block text-sm font-semibold text-[var(--ink-primary)]"
            >
              Pertanyaan Aturan Akademik atau Kurikulum UNY
            </label>
            <textarea
              id="copilotQuestion"
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Contoh: Bagaimana ketentuan konversi SKS lomba nasional atau kapan jadwal KRS pada Kalender Akademik UNY 2026/2027?"
              className="mt-2 w-full max-w-full rounded-lg border border-[var(--border-strong)] bg-white p-3 text-sm text-[var(--ink-primary)]"
            />
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-mono-data text-xs text-[var(--ink-muted)]">
                Ambang Retrieval: &ge; {ESCALATION_THRESHOLD.toFixed(2)} + Groundedness Check ·
                Target &lt; 10 dtk
              </p>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--forest-700)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--forest-800)] disabled:opacity-60"
              >
                <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                {loading ? 'Mencari di Indeks UNY...' : 'Tanya Copilot'}
              </button>
            </div>
          </form>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-sm text-[var(--danger-ink)]"
            >
              <p className="font-semibold">Permintaan belum dapat diproses</p>
              <p className="mt-1">{error}</p>
            </div>
          )}

          {loading && (
            <div className="ledger-panel p-6" aria-live="polite">
              <p className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                MENJALANKAN HYBRID RETRIEVAL PIPELINE...
              </p>
              <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                1. Menghasilkan vektor query 768-dimensi · 2. Mencocokkan pgvector + BM25 pada
                dokumen resmi UNY · 3. Memverifikasi ambang relevansi 0.70 dan ketercantuman
                eksplisit pada naskah.
              </p>
            </div>
          )}

          {!loading && !result && !error && (
            <div className="ledger-panel p-6">
              <p className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                UJI CEPAT DUA JALUR PIPELINE
              </p>
              <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                Pilih salah satu contoh pertanyaan di bawah untuk menguji pencarian bersitasi halaman
                atau menguji pemicu otomatis Escalation Gate DPA.
              </p>

              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-[var(--forest-800)]">
                    Jalur 1: Pertanyaan Terkait Dokumen Resmi UNY (Skor &ge; 0.70)
                  </p>
                  <div className="mt-2 flex flex-col gap-2">
                    {PRESET_GROUNDED_QUESTIONS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void askCopilot(q)}
                        className="min-h-[44px] rounded-lg border border-[var(--border-ledger)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-left text-sm text-[var(--ink-primary)] transition-colors hover:border-[var(--forest-700)] hover:bg-white"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[var(--ochre-ink)]">
                    Jalur 2: Pertanyaan Diskresi / Di Luar Pedoman (Uji Escalation Gate)
                  </p>
                  <div className="mt-2 flex flex-col gap-2">
                    {PRESET_ESCALATION_QUESTIONS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void askCopilot(q)}
                        className="min-h-[44px] rounded-lg border border-[var(--ochre-border)] bg-[var(--ochre-100)] px-3.5 py-2.5 text-left text-sm text-[var(--ink-primary)] transition-colors hover:opacity-90"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {!loading && result && (
            <div className="space-y-4">
              {/* Bar Metrik Retrieval */}
              <div className="ledger-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`font-mono-data rounded border px-2.5 py-1 font-semibold ${
                      result.escalated
                        ? 'border-[var(--ochre-border)] bg-[var(--ochre-100)] text-[var(--ochre-ink)]'
                        : 'border-[var(--forest-border)] bg-[var(--forest-100)] text-[var(--forest-800)]'
                    }`}
                  >
                    {escalationMode === 'GROUNDEDNESS_GAP'
                      ? 'ESKALASI ANTI-HALUSINASI (RINCIAN TIDAK EKSPLISIT)'
                      : result.escalated
                        ? 'ESCALATION GATE AKTIF (SKOR < 0.70)'
                        : 'TERVERIFIKASI DOKUMEN RESMI'}
                  </span>
                  <span className="font-mono-data text-[var(--ink-secondary)]">
                    Skor Tertinggi:{' '}
                    <strong className="text-[var(--ink-primary)]">
                      {result.topRelevanceScore.toFixed(3)}
                    </strong>
                  </span>
                </div>

                <span className="inline-flex items-center gap-1 font-mono-data text-[var(--ink-secondary)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--forest-700)]" aria-hidden="true" />
                  {(result.latencyMs / 1000).toFixed(2)} dtk
                  {result.latencyMs < 10000 ? ' (Lulus < 10 dtk)' : ''}
                </span>
              </div>

              {result.escalated && dpaTicket ? (
                <section
                  aria-label="Panel Escalation Gate DPA"
                  className="rounded-lg border border-[var(--ochre-border)] bg-[var(--ochre-100)] p-5"
                >
                  <div className="flex items-start gap-3">
                    <ShieldAlert
                      className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ochre-ink)]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-[var(--ochre-ink)]">
                        {escalationMode === 'GROUNDEDNESS_GAP'
                          ? 'Dokumen Terkait Ditemukan, Namun Rincian Spesifik Tidak Tercantum Eksplisit'
                          : 'Jawaban AI Ditahan: Skor Relevansi Dokumen di Bawah Ambang 0.70'}
                      </h2>
                      <p className="mt-1 text-sm text-[var(--ink-primary)]">
                        {escalationMode === 'GROUNDEDNESS_GAP'
                          ? `Dokumen pedoman UNY yang berkaitan ditemukan (skor ${result.topRelevanceScore.toFixed(3)} >= ${ESCALATION_THRESHOLD.toFixed(2)}), tetapi angka atau rincian teknis yang ditanyakan tidak tertulis eksplisit pada potongan sumber. Sistem menahan jawaban untuk mencegah halusinasi dan menyiapkan draf tiket konsultasi DPA.`
                          : `Skor kecocokan terhadap dokumen pedoman UNY yang terindeks berada di bawah ambang keamanan (${result.topRelevanceScore.toFixed(3)} < ${ESCALATION_THRESHOLD.toFixed(2)}). Draf tiket konsultasi untuk DPA telah disiapkan agar Anda memperoleh keputusan resmi.`}
                      </p>
                      {result.escalationReason && (
                        <p className="mt-1.5 font-mono-data text-xs text-[var(--ochre-ink)]">
                          Catatan sistem: {result.escalationReason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 rounded-lg border border-[var(--ochre-border)] bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-ledger)] pb-2.5 text-xs">
                      <span className="font-mono-data font-semibold text-[var(--ink-primary)]">
                        DRAF TIKET KONSULTASI DPA
                      </span>
                      <span className="font-mono-data text-[var(--ink-muted)]">
                        {dpaTicket.studentSummary}
                      </span>
                    </div>

                    <pre className="mt-3 whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-[var(--ink-primary)]">
                      {dpaTicket.draftMessageForDpa}
                    </pre>

                    <div className="mt-4 flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyTicket()}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--forest-700)] px-4 text-sm font-semibold text-white hover:bg-[var(--forest-800)]"
                      >
                        {copiedDraft ? (
                          <>
                            <Check className="h-4 w-4" aria-hidden="true" />
                            Tersalin ke Clipboard
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" aria-hidden="true" />
                            Salin Draf untuk DPA
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveTicketToSupabase()}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-white px-4 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        Catat Tiket Konsultasi
                      </button>
                    </div>

                    {ticketSaveMsg && (
                      <p role="status" className="mt-3 text-xs font-medium text-[var(--forest-800)]">
                        {ticketSaveMsg}
                      </p>
                    )}
                  </div>
                </section>
              ) : (
                <section aria-label="Jawaban Copilot Bersitasi" className="ledger-panel p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--border-ledger)] pb-3">
                    <h2 className="text-base font-bold text-[var(--ink-primary)]">
                      Jawaban Berdasarkan Pedoman Resmi UNY
                    </h2>
                    {result.modelUsed && (
                      <span className="font-mono-data text-xs text-[var(--ink-muted)]">
                        {result.modelUsed}
                      </span>
                    )}
                  </div>
                  <div className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--ink-primary)]">
                    {result.answer}
                  </div>
                </section>
              )}

              {result.citations.length > 0 && (
                <section aria-label="Sumber Dokumen Terambil" className="ledger-panel p-5">
                  <h3 className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                    BUKTI POTONGAN DOKUMEN TERAMBIL ({result.citations.length} CHUNKS TERATAS)
                  </h3>
                  <div className="mt-3 space-y-3">
                    {result.citations.map((cite) => (
                      <article
                        key={cite.id}
                        className="rounded-lg border border-[var(--border-ledger)] bg-[var(--bg-canvas)] p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-data rounded border border-[var(--forest-border)] bg-white px-2 py-0.5 text-xs font-semibold text-[var(--forest-800)]">
                              Hal. {cite.page_number}
                            </span>
                            <span className="text-xs font-bold text-[var(--ink-primary)]">
                              {cite.doc_title}
                            </span>
                          </div>
                          <a
                            href={buildSourcePageUrl(cite.source_url, cite.page_number)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono-data text-xs font-semibold text-[var(--forest-700)] underline"
                          >
                            Buka Sumber
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        </div>

                        <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
                          {cite.content}
                        </p>

                        <div className="mt-2 flex flex-wrap gap-3 font-mono-data text-[11px] text-[var(--ink-muted)]">
                          <span>Gabungan: {Number(cite.relevance_score).toFixed(3)}</span>
                          <span>Dense pgvector: {Number(cite.dense_score).toFixed(3)}</span>
                          <span>Keyword BM25: {Number(cite.lexical_score).toFixed(3)}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>

        {/* Kolom Kanan: Daftar Sumber Resmi UNY, Riwayat Tiket & Guardrail */}
        <aside className="min-w-0 space-y-4 xl:col-span-4">
          <div className="ledger-panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                Dokumen UNY Terindeks di Supabase
              </h2>
              <FileText className="h-4 w-4 text-[var(--forest-700)]" aria-hidden="true" />
            </div>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Diindeks langsung dari portal akademik.uny.ac.id lewat Cloud Ingestion tanpa unduh
              lokal.
            </p>

            {loadingDocs ? (
              <p className="mt-4 font-mono-data text-xs text-[var(--ink-muted)]">
                Memuat daftar indeks...
              </p>
            ) : indexedDocs.length === 0 ? (
              <div className="mt-3 rounded-lg border border-[var(--ochre-border)] bg-[var(--ochre-100)] p-3 text-xs text-[var(--ochre-ink)]">
                Belum ada chunk ditemukan di tabel academic_docs_chunks. Pastikan workflow GitHub
                Actions (dry_run = false) sudah selesai dijalankan.
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border-ledger)] text-xs">
                {indexedDocs.map((doc) => (
                  <li key={doc.source_url} className="py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <a
                        href={doc.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-[var(--ink-primary)] hover:text-[var(--forest-700)] hover:underline"
                      >
                        {doc.doc_title}
                      </a>
                      <span className="font-mono-data shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--forest-700)]">
                        {doc.chunkCount} ch
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono-data text-[10px] text-[var(--ink-muted)]">
                      {doc.doc_category}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {savedTickets.length > 0 && (
            <div className="ledger-panel p-5">
              <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                Riwayat Tiket DPA Tercatat ({savedTickets.length})
              </h2>
              <ul className="mt-2.5 divide-y divide-[var(--border-ledger)] text-xs">
                {savedTickets.slice(0, 3).map((t) => (
                  <li key={t.id} className="py-2">
                    <p className="line-clamp-2 font-medium text-[var(--ink-primary)]">
                      {t.question}
                    </p>
                    <p className="mt-0.5 font-mono-data text-[10px] text-[var(--ink-muted)]">
                      Skor {t.topRelevanceScore.toFixed(2)} ·{' '}
                      {t.escalationMode === 'GROUNDEDNESS_GAP'
                        ? 'Rincian belum eksplisit'
                        : 'Relevansi < 0.70'}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="ledger-panel p-5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ochre-ink)]"
                aria-hidden="true"
              />
              <div className="text-xs text-[var(--ink-secondary)]">
                <p className="font-semibold text-[var(--ink-primary)]">
                  Dua Lapisan Guardrail Anti-Halusinasi
                </p>
                <p className="mt-1 leading-relaxed">
                  Eskalasi DPA aktif pada dua kondisi: (1) skor relevansi dokumen di bawah 0.70,
                  atau (2) dokumen relevan ditemukan (&ge; 0.70) namun rincian teknis/angka spesifik
                  tidak tercantum eksplisit pada naskah sumber.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}