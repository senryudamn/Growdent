import { useEffect, useState, type FormEvent } from 'react'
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

const PRESET_GROUNDED_QUESTIONS = [
  'Berapa batas maksimal SKS yang boleh diambil mahasiswa S1 berdasarkan IPS di UNY?',
  'Bagaimana ketentuan rekognisi dan konversi SKS untuk kegiatan pembelajaran luar kampus di UNY?',
  'Kapan jadwal periode KRS dan perkuliahan pada Kalender Akademik UNY 2026/2027?',
]

const PRESET_ESCALATION_QUESTIONS = [
  'Saya sakit rawat inap 3 minggu dan ketinggalan praktikum, apakah dosen wajib memberi nilai minimal B tanpa susulan?',
  'Apakah saya bisa meminta keringanan khusus mengambil 28 SKS semester ini untuk mengejar wisuda cepat?',
]

function readPlannedKrsCodes(): string[] {
  try {
    const raw = localStorage.getItem('growdent_krs_state_v1')
    if (!raw) return []
    const parsed = JSON.parse(raw) as { plannedCodes?: string[] }
    return Array.isArray(parsed.plannedCodes) ? parsed.plannedCodes : []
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

  const plannedCourses = readPlannedKrsCodes()

  // Ambil ringkasan dokumen UNY yang sudah terindeks di Supabase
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
          'Endpoint /api/copilot belum aktif pada server lokal Vite biasa. Jalankan dengan "npx wrangler pages dev -- npm run dev" atau uji setelah deploy ke Cloudflare Pages.',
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

  const dpaTicket =
    result && result.escalated
      ? buildDpaTicketDraft({
          question: lastAsked,
          topRelevanceScore: result.topRelevanceScore,
          profile,
          plannedCourseCodes: plannedCourses,
          missingTopicSummary: result.escalationReason ?? undefined,
        })
      : null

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
    if (!dpaTicket) return
    setTicketSaveMsg(null)

    if (!supabase || !profile || profile.is_demo) {
      setTicketSaveMsg(
        'Draf tiket siap dikirim ke DPA (pada Mode Demo, tiket disimpan sementara di sesi browser dan dapat langsung disalin).',
      )
      return
    }

    const { data: authData } = await supabase.auth.getUser()
    if (!authData.user) {
      setTicketSaveMsg('Silakan login Google OAuth untuk menyimpan riwayat tiket ke akun Anda.')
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
      setTicketSaveMsg(`Gagal menyimpan tiket ke database: ${insertErr.message}`)
    } else {
      setTicketSaveMsg('Tiket konsultasi DPA berhasil dicatat ke tabel escalation_tickets Supabase.')
    }
  }

  const totalChunks = indexedDocs.reduce((sum, d) => sum + d.chunkCount, 0)

  return (
    <div className="space-y-6">
      {/* Header Modul 6 */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
            MODUL 6 · HYBRID RAG (PGVECTOR + BM25) & ESCALATION GATE
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[var(--ink-primary)]">
            AI Campus Copilot Bersitasi Halaman UNY
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Ajukan pertanyaan aturan KRS, SKS, kalender akademik, atau rekognisi lomba. Jawaban
            dikunci pada dokumen resmi UNY dan otomatis dialihkan ke draf tiket DPA jika relevansi
            di bawah {ESCALATION_THRESHOLD.toFixed(2)}.
          </p>
        </div>

        <div className="font-mono-data shrink-0 rounded-lg border border-[var(--border-ledger)] bg-white px-3.5 py-2 text-xs text-[var(--ink-secondary)]">
          Indeks Aktif:{' '}
          <strong className="text-[var(--forest-700)]">
            {loadingDocs ? 'Memuat...' : `${indexedDocs.length} Dokumen (${totalChunks} Chunks)`}
          </strong>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Kolom Kiri: Form Tanya & Output Jawaban / Escalation Gate */}
        <div className="space-y-5 xl:col-span-8">
          <form onSubmit={handleSubmit} className="ledger-panel p-5">
            <label htmlFor="copilotQuestion" className="block text-sm font-semibold text-[var(--ink-primary)]">
              Pertanyaan Aturan Akademik atau Kurikulum UNY
            </label>
            <textarea
              id="copilotQuestion"
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Contoh: Berapa batas maksimal SKS untuk mahasiswa dengan IPS 3,20 atau bagaimana syarat konversi SKS lomba?"
              className="mt-2 w-full rounded-lg border border-[var(--border-strong)] bg-white p-3 text-sm text-[var(--ink-primary)]"
            />
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-mono-data text-xs text-[var(--ink-muted)]">
                Ambang Verifikasi: &ge; {ESCALATION_THRESHOLD.toFixed(2)} · Target Latensi: &lt; 10 detik
              </p>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--forest-700)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--forest-800)] disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {loading ? 'Mencari di Indeks UNY...' : 'Tanya Copilot'}
              </button>
            </div>
          </form>

          {/* Error State */}
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-sm text-[var(--danger-ink)]"
            >
              <p className="font-semibold">Permintaan belum dapat diproses</p>
              <p className="mt-1">{error}</p>
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="ledger-panel p-6" aria-live="polite">
              <p className="font-mono-data text-xs font-semibold text-[var(--forest-700)]">
                MENJALANKAN HYBRID RETRIEVAL PIPELINE...
              </p>
              <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                1. Menghasilkan vektor query 768-dimensi · 2. Mencocokkan pgvector + BM25 pada
                dokumen resmi UNY · 3. Memverifikasi ambang relevansi 0.70.
              </p>
            </div>
          )}

          {/* Empty State Awal */}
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
                    Jalur 1: Pertanyaan Terjawab dari Dokumen Resmi UNY (Skor &ge; 0.70)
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
                    Jalur 2: Pertanyaan Diskresi / Di Luar Pedoman (Uji Escalation Gate &lt; 0.70)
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

          {/* Hasil: Jawaban Grounded Bersitasi ATAU Escalation Gate DPA */}
          {!loading && result && (
            <div className="space-y-4">
              {/* Bar Metrik Retrieval */}
              <div className="ledger-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`font-mono-data rounded px-2.5 py-1 font-semibold ${
                      result.escalated
                        ? 'bg-[var(--ochre-100)] text-[var(--ochre-ink)] border border-[var(--ochre-border)]'
                        : 'bg-[var(--forest-100)] text-[var(--forest-800)] border border-[var(--forest-border)]'
                    }`}
                  >
                    {result.escalated ? 'ESCALATION GATE AKTIF' : 'TERVERIFIKASI DOKUMEN RESMI'}
                  </span>
                  <span className="font-mono-data text-[var(--ink-secondary)]">
                    Skor Tertinggi: <strong className="text-[var(--ink-primary)]">{result.topRelevanceScore.toFixed(3)}</strong>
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
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ochre-ink)]" aria-hidden="true" />
                    <div>
                      <h2 className="text-base font-bold text-[var(--ochre-ink)]">
                        Jawaban AI Ditahan: Eskalasi Otomatis ke Dosen Pembimbing Akademik (DPA)
                      </h2>
                      <p className="mt-1 text-sm text-[var(--ink-primary)]">
                        Aturan ini tidak tercantum jelas pada dokumen pedoman UNY yang terindeks.
                        Draf tiket konsultasi untuk DPA telah disiapkan di bawah agar Anda mendapat
                        keputusan resmi.
                      </p>
                      <p className="mt-1.5 font-mono-data text-xs text-[var(--ochre-ink)]">
                        Alasan: {result.escalationReason}
                      </p>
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

                    <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--ink-primary)]">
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
                      <p className="mt-3 text-xs font-medium text-[var(--forest-800)]">{ticketSaveMsg}</p>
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
                  <div className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink-primary)]">
                    {result.answer}
                  </div>
                </section>
              )}

              {/* Daftar Sitasi Halaman Terambil */}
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
                            <span className="font-mono-data rounded bg-white px-2 py-0.5 text-xs font-semibold text-[var(--forest-800)] border border-[var(--forest-border)]">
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

        {/* Kolom Kanan: Daftar Sumber Resmi UNY Terindeks & Catatan Tata Kelola */}
        <aside className="space-y-4 xl:col-span-4">
          <div className="ledger-panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                Dokumen UNY Terindeks di Supabase
              </h2>
              <FileText className="h-4 w-4 text-[var(--forest-700)]" aria-hidden="true" />
            </div>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Diindeks langsung dari portal akademik.uny.ac.id lewat Cloud Ingestion tanpa unduh lokal.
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

          <div className="ledger-panel p-5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ochre-ink)]" aria-hidden="true" />
              <div className="text-xs text-[var(--ink-secondary)]">
                <p className="font-semibold text-[var(--ink-primary)]">Cara Kerja Guardrail</p>
                <p className="mt-1 leading-relaxed">
                  Jika pertanyaan menyangkut kebijakan khusus, pengecualian nilai, atau aturan baru
                  yang tidak ditemukan dengan skor minimal 0.70, Copilot menahan jawaban AI dan
                  membantu Anda menyusun draf tiket konsultasi untuk DPA.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}