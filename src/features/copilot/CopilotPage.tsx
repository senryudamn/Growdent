import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  Check,
  Compass,
  Copy,
  FileText,
  GraduationCap,
  Send,
  Trash2,
  User,
} from 'lucide-react'
import { useProfile } from '../../lib/profileContext'
import {
  buildAssistantContextSnapshot,
  getAssistantModeLabel,
  getStarterPromptsForUser,
  type AssistantMode,
  type ResolvedAssistantMode,
} from '../../lib/algorithms/growdentAssistant'
import {
  GlassSegmentedControl,
  LiquidIcon,
  LiquidNumber,
} from '../../components/ui/LiquidPrimitives'
import type { AcademicCitation } from '../../types/growdent'

type GroundingSource =
  | 'GROWDENT_COACH'
  | 'USER_CAMPUS_EXCERPT'
  | 'UNY_OFFICIAL_RAG'
  | 'UNIVERSAL_CAMPUS_GUIDE'

interface SuggestedRoute {
  label: string
  path: string
}

interface CopilotApiResponse {
  answer: string
  escalated?: boolean
  escalationReason?: 'LOW_RELEVANCE' | 'GROUNDEDNESS_GAP' | null
  relevanceScore?: number
  citations?: AcademicCitation[]
  dpaDraft?: string | null
  resolvedMode?: ResolvedAssistantMode
  modeLabel?: string
  groundingSource?: GroundingSource
  campusScope?: string
  suggestedRoutes?: SuggestedRoute[]
  usedFallback?: boolean
  fallbackReason?: string | null
  latencyMs?: number
  error?: string
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  modeLabel?: string
  groundingSource?: GroundingSource
  campusScope?: string
  citations?: AcademicCitation[]
  dpaDraft?: string | null
  suggestedRoutes?: SuggestedRoute[]
  escalated?: boolean
  usedFallback?: boolean
  fallbackReason?: string | null
  createdAt: string
}

const MODE_OPTIONS: Array<{ value: AssistantMode; label: string }> = [
  { value: 'AUTO', label: 'Otomatis' },
  { value: 'STUDI_KARIER', label: 'Studi & Karier' },
  { value: 'PELUANG_TIM', label: 'Peluang & Tim' },
  { value: 'BANTUAN_KAMPUS', label: 'Bantuan Kampus' },
  { value: 'PANDUAN_GROWDENT', label: 'Panduan Growdent' },
]

function getPromptBadgeClass(mode: ResolvedAssistantMode): string {
  if (mode === 'STUDI_KARIER') return 'liquid-badge-violet'
  if (mode === 'PELUANG_TIM') return 'liquid-badge-blue'
  if (mode === 'BANTUAN_KAMPUS') return 'liquid-badge-mint'
  return 'liquid-badge-violet'
}

function formatGroundingBadge(source?: GroundingSource): string | null {
  if (!source) return null
  if (source === 'USER_CAMPUS_EXCERPT') {
    return 'Berdasarkan potongan aturan kampus yang ditempel'
  }
  if (source === 'UNY_OFFICIAL_RAG') {
    return 'Rujukan dokumen pedoman kampus terindeks'
  }
  if (source === 'UNIVERSAL_CAMPUS_GUIDE') {
    return 'Panduan umum perguruan tinggi Indonesia'
  }
  return 'Pendampingan personal Growdent'
}

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={idx} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={idx}>{part}</span>
    ),
  )
}

function renderFormattedContent(text: string) {
  return text.split('\n').map((rawLine, lineIdx) => {
    const trimmed = rawLine.trim()
    if (!trimmed) {
      return <div key={lineIdx} className="h-2" aria-hidden="true" />
    }

    const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/)
    if (headingMatch) {
      return (
        <p key={lineIdx} className="pt-1 font-display font-bold leading-snug">
          {renderInlineBold(headingMatch[1])}
        </p>
      )
    }

    const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/)
    if (bulletMatch) {
      return (
        <div key={lineIdx} className="flex items-start gap-2 pl-1 leading-relaxed">
          <span
            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--prism-blue)] shadow-[0_0_6px_var(--prism-blue-glow)]"
            aria-hidden="true"
          />
          <p className="min-w-0 flex-1">{renderInlineBold(bulletMatch[1])}</p>
        </div>
      )
    }

    return (
      <p key={lineIdx} className="leading-relaxed">
        {renderInlineBold(rawLine)}
      </p>
    )
  })
}

export function CopilotPage() {
  const { profile } = useProfile()

  const [selectedMode, setSelectedMode] = useState<AssistantMode>('AUTO')
  const [input, setInput] = useState('')
  const [showRuleBox, setShowRuleBox] = useState(false)
  const [customRuleText, setCustomRuleText] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [sending, setSending] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const bottomRef = useRef<HTMLDivElement>(null)

  const contextSnap = useMemo(
    () => (profile ? buildAssistantContextSnapshot(profile) : null),
    [profile],
  )

  const starterPrompts = useMemo(
    () => (profile ? getStarterPromptsForUser(profile) : []),
    [profile],
  )

  if (!profile || !contextSnap) return null

  const hasActiveCustomRule = customRuleText.trim().length >= 30

  async function sendQuestion(rawQuestion: string, modeOverride?: AssistantMode) {
    const question = rawQuestion.trim()
    if (!question || sending || !profile || !contextSnap) return

    setErrorMsg(null)
    setSending(true)

    const activeMode = modeOverride ?? selectedMode
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: question,
      modeLabel: activeMode === 'AUTO' ? undefined : getAssistantModeLabel(activeMode),
      createdAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    }

    const nextHistory = [...messages, userMsg].slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }))

    setMessages((prev) => [...prev, userMsg])
    setInput('')

    try {
      const resp = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          mode: activeMode,
          customRuleText: customRuleText.trim() || undefined,
          history: nextHistory.slice(0, -1),
          studentContext: {
            fullName: profile.full_name,
            university: contextSnap.university,
            studyProgram: contextSnap.studyProgram,
            clusterLabel: contextSnap.clusterLabel,
            activeSemester: contextSnap.activeSemester,
            targetCareer: contextSnap.targetCareer,
            learningStyle: profile.learning_style,
            weakestArea: contextSnap.weakestArea,
            krsPlannedCourses: contextSnap.krsPlannedCourses,
            krsPassedCount: contextSnap.krsPassedCount,
          },
        }),
      })

      const ct = resp.headers.get('content-type') ?? ''
      if (!ct.includes('application/json')) {
        throw new Error(
          'Endpoint /api/copilot belum aktif di mode Vite biasa. Jalankan lewat Wrangler (npx wrangler pages dev dist) atau uji di versi produksi.',
        )
      }

      const data = (await resp.json()) as CopilotApiResponse
      if (!resp.ok || data.error) {
        throw new Error(data.error || `Gagal memproses pertanyaan (HTTP ${resp.status}).`)
      }

      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        modeLabel: data.modeLabel,
        groundingSource: data.groundingSource,
        campusScope: data.campusScope,
        citations: data.citations ?? [],
        dpaDraft: data.dpaDraft ?? null,
        suggestedRoutes: data.suggestedRoutes ?? [],
        escalated: Boolean(data.escalated),
        usedFallback: Boolean(data.usedFallback),
        fallbackReason: data.fallbackReason ?? null,
        createdAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      }

      setMessages((prev) => [...prev, assistantMsg])
      setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
      }, 60)
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Terjadi kendala saat menghubungi Asisten AI Growdent.',
      )
    } finally {
      setSending(false)
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault()
    void sendQuestion(input)
  }

  async function handleCopyDraft(msgId: string, draftText: string) {
    try {
      await navigator.clipboard.writeText(draftText)
      setCopiedId(msgId)
      setTimeout(() => setCopiedId((curr) => (curr === msgId ? null : curr)), 2000)
    } catch {
      setErrorMsg('Gagal menyalin draf otomatis. Kamu bisa memblok dan menyalin teks secara manual.')
    }
  }

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Header */}
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <span className="liquid-badge-mint inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[var(--prism-mint)] shadow-[0_0_8px_var(--prism-mint-glow)]"
              aria-hidden="true"
            />
            Pendamping Multi-Kampus · Semua Perguruan Tinggi
          </span>
          <h1 className="text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
            Asisten AI{' '}
            <span className="font-editorial font-normal italic text-[var(--prism-violet-ink)]">
              Growdent
            </span>
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            Tanyakan strategi studi, rencana KRS, prospek karier, peluang lomba dan beasiswa, cara
            memakai fitur Growdent, atau bedah aturan kampus mana pun di satu tempat.
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            data-liquid=""
            onClick={() => {
              setMessages([])
              setErrorMsg(null)
            }}
            className="liquid-glass-btn min-h-[44px] shrink-0 pl-2 pr-4 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--danger-ink)]"
          >
            <LiquidIcon icon={Trash2} size="xs" tone="neutral" />
            <span>Bersihkan Obrolan</span>
          </button>
        )}
      </div>

      {/* Layout Utama: Area Chat Kiri + Panel Konteks & Bedah Aturan Kampus Kanan */}
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Kolom Kiri: Obrolan */}
        <section className="content-surface flex min-w-0 flex-col overflow-hidden lg:col-span-8">
          {/* Control Strip Liquid Glass: Pemilih Fokus Topik (Sliding Droplet) */}
          <div className="border-b border-[var(--border-ledger)] bg-[var(--bg-subtle)]/55 px-3.5 py-3 sm:px-4">
            <GlassSegmentedControl
              options={MODE_OPTIONS}
              value={selectedMode}
              onChange={setSelectedMode}
              ariaLabel="Pilih fokus topik asisten"
            />
          </div>

          {/* Daftar Pesan */}
          <div className="min-h-[390px] max-h-[60dvh] flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            {messages.length === 0 ? (
              <div className="space-y-5 py-1">
                <div
                  data-liquid=""
                  className="liquid-glass rounded-3xl p-4 sm:p-5"
                >
                  <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--ink-primary)]">
                    <LiquidIcon icon={Compass} size="sm" tone="violet" />
                    <span>Halo, {profile.full_name}. Ada yang ingin kita rencanakan hari ini?</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Jawaban otomatis menyesuaikan profilmu di{' '}
                    <strong className="font-semibold text-[var(--ink-primary)]">
                      {contextSnap.university}
                    </strong>{' '}
                    ({contextSnap.studyProgram}, Semester {contextSnap.activeSemester}). Pilih salah
                    satu pemantik di bawah atau ketik pertanyaanmu secara bebas.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {starterPrompts.map((item, idx) => (
                    <button
                      key={item.badge}
                      type="button"
                      data-liquid=""
                      disabled={sending}
                      onClick={() => void sendQuestion(item.question, item.mode)}
                      className="liquid-card-interactive group flex min-h-[108px] flex-col items-start justify-between overflow-hidden rounded-2xl border border-[var(--border-ledger)] bg-[var(--surface-content-solid)] p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--prism-violet-border)] disabled:opacity-60"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getPromptBadgeClass(item.mode)}`}
                        >
                          {item.badge}
                        </span>
                        <LiquidNumber size="sm" tone="neutral" className="text-[10px]">
                          0{idx + 1}
                        </LiquidNumber>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink-primary)]">
                        {item.question}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user'
                const groundingLabel = formatGroundingBadge(msg.groundingSource)

                return (
                  <article
                    key={msg.id}
                    className={`flex items-start gap-2.5 sm:gap-3 ${
                      isUser ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {!isUser && <LiquidIcon icon={Bot} size="sm" tone="violet" />}

                    <div
                      data-liquid={isUser ? '' : undefined}
                      className={`min-w-0 max-w-[88%] rounded-3xl border p-3.5 text-sm sm:p-4 ${
                        isUser
                          ? 'liquid-glass rounded-br-md !border-[var(--prism-violet-border)] text-[var(--ink-primary)]'
                          : 'rounded-bl-md border-[var(--border-ledger)] bg-[var(--surface-content-solid)] text-[var(--ink-primary)]'
                      }`}
                    >
                      {!isUser && (msg.modeLabel || groundingLabel) && (
                        <div className="mb-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                          {msg.modeLabel && (
                            <span className="liquid-badge-violet rounded-full px-2.5 py-0.5 font-semibold">
                              {msg.modeLabel}
                            </span>
                          )}
                          {groundingLabel && (
                            <span className="text-[var(--ink-muted)]">{groundingLabel}</span>
                          )}
                        </div>
                      )}

                      <div className="space-y-1 break-words">
                        {renderFormattedContent(msg.content)}
                      </div>

                      {!isUser && msg.usedFallback && msg.fallbackReason && (
                        <div className="mt-3 rounded-2xl border border-[var(--prism-blue-border)] bg-[var(--prism-blue-soft)] px-3 py-2 text-[11px] leading-relaxed text-[var(--prism-blue-ink)] backdrop-blur-md">
                          <strong className="font-semibold">Info Koneksi AI:</strong>{' '}
                          {msg.fallbackReason}
                        </div>
                      )}

                      {!isUser && msg.suggestedRoutes && msg.suggestedRoutes.length > 0 && (
                        <div className="mt-3.5 flex flex-wrap gap-2 border-t border-[var(--border-ledger)] pt-3">
                          {msg.suggestedRoutes.map((route) => (
                            <Link
                              key={`${msg.id}-${route.path}`}
                              to={route.path}
                              data-liquid=""
                              className="liquid-glass-pill inline-flex min-h-[38px] items-center gap-1.5 px-3.5 text-xs font-semibold text-[var(--prism-violet-ink)]"
                            >
                              <span>{route.label}</span>
                              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            </Link>
                          ))}
                        </div>
                      )}

                      {!isUser && msg.citations && msg.citations.length > 0 && (
                        <div className="mt-3 border-t border-[var(--border-ledger)] pt-3">
                          <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--ink-secondary)]">
                            <span>Rujukan Sumber</span>
                            <LiquidNumber size="sm" tone="blue" className="text-[10px]">
                              {msg.citations.length}
                            </LiquidNumber>
                          </div>
                          <ul className="mt-1.5 space-y-1 text-xs">
                            {msg.citations.slice(0, 3).map((cit) => (
                              <li key={cit.id} className="text-[var(--ink-secondary)]">
                                {cit.source_url ? (
                                  <a
                                    href={cit.source_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-medium text-[var(--prism-blue-ink)] underline"
                                  >
                                    {cit.doc_title} (Hal. {cit.page_number})
                                  </a>
                                ) : (
                                  <span className="font-medium text-[var(--ink-primary)]">
                                    {cit.doc_title}
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {!isUser && msg.dpaDraft && (
                        <div className="mt-3 rounded-2xl border border-[var(--prism-blue-border)] bg-[var(--prism-blue-soft)] p-3.5 text-xs backdrop-blur-md">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-[var(--prism-blue-ink)]">
                              Draf Pesan Konsultasi DPA
                            </p>
                            <button
                              type="button"
                              data-liquid=""
                              onClick={() => void handleCopyDraft(msg.id, msg.dpaDraft!)}
                              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[11px] font-semibold transition-all ${
                                copiedId === msg.id
                                  ? 'liquid-badge-mint'
                                  : 'liquid-glass-pill text-[var(--ink-primary)]'
                              }`}
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  Tersalin
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  Salin Draf
                                </>
                              )}
                            </button>
                          </div>
                          <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-[var(--ink-primary)]">
                            {msg.dpaDraft}
                          </pre>
                        </div>
                      )}

                      <p className="mt-2.5 font-mono-data text-[10px] text-[var(--ink-muted)]">
                        {msg.createdAt}
                      </p>
                    </div>

                    {isUser && <LiquidIcon icon={User} size="sm" tone="blue" />}
                  </article>
                )
              })
            )}

            {/* Indikator Mengetik Cair (Tetesan Pastel-Neon Transparan) */}
            {sending && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2.5 pl-1 text-xs text-[var(--ink-secondary)]"
              >
                <LiquidIcon icon={Bot} size="sm" tone="violet" />
                <div className="liquid-glass-pill inline-flex items-center gap-2.5 px-4 py-2">
                  <span className="flex items-center gap-1.5" aria-hidden="true">
                    <span
                      className="h-2.5 w-2.5 animate-bounce rounded-full border border-[var(--prism-violet-border)] bg-[var(--prism-violet-tint-strong)] shadow-[0_0_8px_var(--prism-violet-glow)] motion-reduce:animate-none"
                      style={{ animationDelay: '0ms' }}
                    />
                    <span
                      className="h-2.5 w-2.5 animate-bounce rounded-full border border-[var(--prism-blue-border)] bg-[var(--prism-blue-tint-strong)] shadow-[0_0_8px_var(--prism-blue-glow)] motion-reduce:animate-none"
                      style={{ animationDelay: '140ms' }}
                    />
                    <span
                      className="h-2.5 w-2.5 animate-bounce rounded-full border border-[var(--prism-mint-border)] bg-[var(--prism-mint-tint-strong)] shadow-[0_0_8px_var(--prism-mint-glow)] motion-reduce:animate-none"
                      style={{ animationDelay: '280ms' }}
                    />
                  </span>
                  <span className="font-medium text-[var(--ink-primary)]">
                    Menyusun jawaban sesuai profilmu...
                  </span>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mx-4 mb-2 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger-ink)] backdrop-blur-md"
            >
              {errorMsg}
            </div>
          )}

          {/* Composer Input Melayang (Water-Lens Glass Control Bar) */}
          <form
            onSubmit={handleFormSubmit}
            data-liquid=""
            className="liquid-glass border-x-0 border-b-0 p-3 sm:p-4"
          >
            {hasActiveCustomRule && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-full border border-[var(--prism-mint-border)] bg-[var(--prism-mint-soft)] px-3.5 py-1 text-[11px] font-semibold text-[var(--prism-mint-ink)] backdrop-blur-md">
                <span className="truncate">
                  Teks aturan kampus terlampir ({customRuleText.trim().length} karakter)
                </span>
                <button
                  type="button"
                  onClick={() => setCustomRuleText('')}
                  className="shrink-0 underline"
                >
                  Lepas
                </button>
              </div>
            )}

            <div className="flex items-end gap-2">
              <label htmlFor="assistantInput" className="sr-only">
                Tulis pertanyaan untuk Asisten AI Growdent
              </label>
              <textarea
                id="assistantInput"
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    void sendQuestion(input)
                  }
                }}
                placeholder="Tulis pertanyaanmu tentang KRS, prospek karier, roadmap skill, lomba, beasiswa, atau aturan kampus..."
                className="min-h-[48px] flex-1 resize-none rounded-3xl border border-[var(--border-strong)] bg-[var(--surface-content-solid)] px-4 py-2.5 text-sm text-[var(--ink-primary)]"
              />
              <button
                type="submit"
                data-liquid=""
                disabled={sending || !input.trim()}
                aria-label="Kirim pertanyaan"
                className="liquid-glass-btn-primary group min-h-[48px] shrink-0 pl-2 pr-4 text-sm font-semibold disabled:opacity-50"
              >
                <LiquidIcon icon={Send} size="xs" tone="prism" />
                <span className="hidden sm:inline">Kirim</span>
              </button>
            </div>

            <div className="mt-1.5 flex items-center justify-between px-1 text-[10px] text-[var(--ink-muted)]">
              <span>Enter untuk kirim · Shift+Enter untuk baris baru</span>
              <span className="font-mono-data">{input.length} kar</span>
            </div>
          </form>
        </section>

        {/* Kolom Kanan: Konteks Profil Aktif & Bedah Aturan Kampus */}
        <aside className="min-w-0 space-y-4 lg:col-span-4">
          <div className="content-surface p-5">
            <div className="flex items-center gap-2.5 text-xs font-bold text-[var(--prism-violet-ink)]">
              <LiquidIcon icon={GraduationCap} size="sm" tone="violet" />
              <span>Konteks Profil yang Dibaca AI</span>
            </div>
            <dl className="mt-3.5 space-y-2.5 text-xs">
              <div>
                <dt className="text-[var(--ink-muted)]">Asal Kampus</dt>
                <dd className="font-semibold text-[var(--ink-primary)]">{contextSnap.university}</dd>
              </div>
              <div>
                <dt className="text-[var(--ink-muted)]">Program Studi & Semester</dt>
                <dd className="mt-0.5 flex flex-wrap items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                  <span>{contextSnap.studyProgram}</span>
                  <LiquidNumber size="sm" tone="violet" className="px-2 text-[10px]">
                    Sem {contextSnap.activeSemester}
                  </LiquidNumber>
                </dd>
              </div>
              <div>
                <dt className="text-[var(--ink-muted)]">Target Karier</dt>
                <dd className="font-semibold text-[var(--ink-primary)]">
                  {contextSnap.targetCareer}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--ink-muted)]">Area Fokus Awal</dt>
                <dd className="font-semibold text-[var(--prism-blue-ink)]">
                  {contextSnap.weakestArea}
                </dd>
              </div>
            </dl>
            <div className="mt-3.5 flex items-start gap-2 border-t border-[var(--border-ledger)] pt-3 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
              <span
                className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--prism-mint)] shadow-[0_0_8px_var(--prism-mint-glow)]"
                aria-hidden="true"
              />
              <p>
                Mode Multi-Kampus aktif untuk semua perguruan tinggi. AI menyesuaikan jawaban dengan
                profilmu serta terbuka untuk pertanyaan dari universitas mana pun.
              </p>
            </div>
          </div>

          <div className="content-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5 text-xs font-bold text-[var(--ink-primary)]">
                <LiquidIcon icon={FileText} size="sm" tone="blue" />
                <span>Bedah Aturan Kampus</span>
              </div>
              <button
                type="button"
                data-liquid=""
                onClick={() => setShowRuleBox((v) => !v)}
                className="liquid-glass-pill min-h-[36px] shrink-0 whitespace-nowrap px-3 text-[11px] font-semibold text-[var(--prism-violet-ink)]"
              >
                {showRuleBox ? 'Sembunyikan' : 'Tempel Teks'}
              </button>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
              Punya potongan peraturan akademik, syarat SKS, atau kalender dari SIAKAD maupun portal
              akademik universitas mana pun? Tempelkan di sini agar AI menjawab khusus berdasarkan
              teks tersebut.
            </p>

            {showRuleBox && (
              <div className="mt-3 space-y-2">
                <label htmlFor="customRuleTextarea" className="sr-only">
                  Tempel potongan pedoman universitas
                </label>
                <textarea
                  id="customRuleTextarea"
                  rows={5}
                  value={customRuleText}
                  onChange={(e) => setCustomRuleText(e.target.value)}
                  placeholder="Tempel pasal peraturan akademik, syarat SKS, atau jadwal kalender dari universitas mana pun..."
                  className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-content-solid)] p-3 text-xs text-[var(--ink-primary)]"
                />
                {customRuleText.trim().length > 0 && (
                  <div className="flex items-center justify-between text-[11px]">
                    <span
                      className={`font-mono-data font-semibold ${
                        hasActiveCustomRule
                          ? 'text-[var(--prism-mint-ink)]'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {hasActiveCustomRule
                        ? `Aktif (${customRuleText.trim().length} kar)`
                        : `Min. 30 karakter (${customRuleText.trim().length}/30)`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCustomRuleText('')}
                      className="font-semibold text-[var(--danger-ink)] underline"
                    >
                      Hapus
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="content-surface p-4 text-xs text-[var(--ink-secondary)]">
            <div className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
              <LiquidIcon icon={BookOpen} size="xs" tone="mint" />
              <span>Baru memakai Growdent?</span>
            </div>
            <p className="mt-1.5 leading-relaxed">
              Lihat ringkasan 4 langkah pemakaian dan simulasi contoh KRS di halaman{' '}
              <Link
                to="/panduan"
                className="font-semibold text-[var(--prism-violet-ink)] underline"
              >
                Panduan Penggunaan
              </Link>
              .
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}