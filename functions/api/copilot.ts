/**
 * Cloudflare Pages Function: POST /api/copilot
 * Asisten AI Growdent Multi-Kampus & Multi-Mode:
 * - Menjawab pertanyaan bebas mahasiswa lintas kampus (karier, studi, materi, lomba, beasiswa, tim, panduan Growdent)
 * - Auto-fallback antar model Gemini aktif (seri 3.x + alias latest), retry otomatis saat HTTP 503,
 *   dan deteksi multi-model otomatis dari /v1beta/models
 * - Mode Bantuan Kampus adaptif: (1) Teks pedoman tempelan pengguna, (2) Hybrid RAG UNY, (3) Panduan umum PT Indonesia
 */

type AssistantMode =
  | 'AUTO'
  | 'STUDI_KARIER'
  | 'PELUANG_TIM'
  | 'BANTUAN_KAMPUS'
  | 'PANDUAN_GROWDENT'

type ResolvedAssistantMode = Exclude<AssistantMode, 'AUTO'>

type GroundingSource =
  | 'GROWDENT_COACH'
  | 'USER_CAMPUS_EXCERPT'
  | 'UNY_OFFICIAL_RAG'
  | 'UNIVERSAL_CAMPUS_GUIDE'

interface AcademicCitation {
  id: string
  doc_title: string
  doc_category: string
  source_url: string
  page_number: number
  content: string
  dense_score: number
  lexical_score: number
  relevance_score: number
}

interface SuggestedRoute {
  label: string
  path: string
}

interface CopilotEnv {
  GEMINI_API_KEY?: string
  GOOGLE_API_KEY?: string
  GEMINI_CHAT_MODEL?: string
  GEMINI_EMBEDDING_MODEL?: string
  SUPABASE_URL?: string
  VITE_SUPABASE_URL?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  SUPABASE_ANON_KEY?: string
  VITE_SUPABASE_ANON_KEY?: string
}

interface CfFunctionContext {
  request: Request
  env: CopilotEnv
}

interface IncomingStudentContext {
  fullName?: string
  university?: string
  studyProgram?: string
  majorCluster?: string
  clusterLabel?: string
  activeSemester?: number
  targetCareer?: string
  learningStyle?: string
  weakestArea?: string
  krsPlannedCourses?: string[]
  krsPassedCount?: number
}

interface CopilotRequestBody {
  question?: string
  query?: string
  mode?: AssistantMode
  customRuleText?: string
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
  studentContext?: IncomingStudentContext
  profile?: {
    full_name?: string
    university?: string
    study_program?: string
    major_cluster?: string
    active_semester?: number
    target_output_role?: string
    learning_style?: string
  }
}

const MODE_LABELS: Record<ResolvedAssistantMode, string> = {
  STUDI_KARIER: 'Studi & Karier',
  PELUANG_TIM: 'Peluang & Tim',
  BANTUAN_KAMPUS: 'Bantuan Kampus',
  PANDUAN_GROWDENT: 'Panduan Growdent',
}

const CORS_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status, headers: CORS_HEADERS })
}

function isUnyName(university?: string): boolean {
  const norm = (university ?? '').toLowerCase().trim()
  if (!norm) return false
  return norm.includes('universitas negeri yogyakarta') || /\buny\b/.test(norm)
}

function mentionsUnyExplicitly(text: string): boolean {
  const lower = text.toLowerCase()
  return /\buny\b/.test(lower) || lower.includes('universitas negeri yogyakarta')
}

function expandShortAcademicQuery(rawQuestion: string): string {
  const q = rawQuestion.trim()
  const lower = q.toLowerCase()
  const expansions: string[] = []

  if (/\buas\b/.test(lower) && !lower.includes('ujian akhir semester')) {
    expansions.push('Ujian Akhir Semester jadwal kalender akademik')
  }
  if (/\buts\b/.test(lower) && !lower.includes('ujian tengah semester')) {
    expansions.push('Ujian Tengah Semester jadwal kalender akademik')
  }
  if (/\bkrs\b/.test(lower) && !lower.includes('kartu rencana studi')) {
    expansions.push('Kartu Rencana Studi perwalian')
  }
  if (/\bsks\b/.test(lower) && !lower.includes('satuan kredit semester')) {
    expansions.push('Satuan Kredit Semester beban studi')
  }
  if (/\bdpa\b/.test(lower) && !lower.includes('dosen pembimbing akademik')) {
    expansions.push('Dosen Pembimbing Akademik')
  }
  if (/\bkkn\b/.test(lower) && !lower.includes('kuliah kerja nyata')) {
    expansions.push('Kuliah Kerja Nyata')
  }

  if (expansions.length === 0) return q
  return `${q} (${expansions.join(', ')})`
}

function detectMode(question: string, requested?: AssistantMode): ResolvedAssistantMode {
  if (requested && requested !== 'AUTO') return requested
  const lower = question.toLowerCase()

  if (
    /(cara\s+(pakai|menggunakan|impor|upload|simpan|daftar|edit)|fitur\s+growdent|byoc|bukti\s+karya|tes\s+pemetaan|growdent\s+(bisa|itu|apa))/.test(
      lower,
    )
  ) {
    return 'PANDUAN_GROWDENT'
  }

  if (
    /(lomba|kompetisi|gemastik|pkm|p2mw|lidm|beasiswa|djarum|tanoto|kse|genbi|baznas|iisma|rekan\s+tim|cari\s+tim|linjur|lintas\s+jurusan|pitching|proposal\s+lomba)/.test(
      lower,
    )
  ) {
    return 'PELUANG_TIM'
  }

  if (
    /(aturan|peraturan|pedoman|kalender\s+akademik|kapan\s+(uas|uts|krs|libur|wisuda|kuliah)|ujian\s+akhir|ujian\s+tengah|konversi\s+sks|rekognisi|cuti\s+kuliah|drop\s+out|maksimal\s+sks|batas\s+sks|perwalian|baak|rektor|skpi)/.test(
      lower,
    )
  ) {
    return 'BANTUAN_KAMPUS'
  }

  return 'STUDI_KARIER'
}

function getSuggestedRoutes(mode: ResolvedAssistantMode): SuggestedRoute[] {
  if (mode === 'STUDI_KARIER') {
    return [
      { label: 'Buka Rencana KRS', path: '/app/krs' },
      { label: 'Lihat Peta Jalan & Misi', path: '/app/roadmap' },
    ]
  }
  if (mode === 'PELUANG_TIM') {
    return [
      { label: 'Jelajahi Info Lomba', path: '/app/lomba' },
      { label: 'Cek Info Beasiswa', path: '/app/beasiswa' },
      { label: 'Cari Rekan Tim', path: '/app/tim' },
    ]
  }
  if (mode === 'PANDUAN_GROWDENT') {
    return [
      { label: 'Buka Panduan Penggunaan', path: '/panduan' },
      { label: 'Impor Matkul di Rencana KRS', path: '/app/krs' },
    ]
  }
  return [
    { label: 'Susun Draf KRS', path: '/app/krs' },
    { label: 'Ringkasan Saya', path: '/app' },
  ]
}

function normalizeStudentContext(body: CopilotRequestBody): Required<
  Pick<
    IncomingStudentContext,
    'university' | 'studyProgram' | 'activeSemester' | 'targetCareer' | 'weakestArea'
  >
> & {
  fullName: string
  learningStyle: string
  krsPlannedCourses: string[]
  krsPassedCount: number
} {
  const sc = body.studentContext ?? {}
  const p = body.profile ?? {}

  return {
    fullName: sc.fullName || p.full_name || 'Mahasiswa',
    university: sc.university?.trim() || p.university?.trim() || 'Perguruan Tinggi Indonesia',
    studyProgram: sc.studyProgram?.trim() || p.study_program?.trim() || 'Program Studi Umum',
    activeSemester: Number(sc.activeSemester ?? p.active_semester ?? 1) || 1,
    targetCareer: sc.targetCareer?.trim() || p.target_output_role || 'Pengembangan Karier Terarah',
    learningStyle: sc.learningStyle?.trim() || p.learning_style || 'VISUAL',
    weakestArea: sc.weakestArea?.trim() || 'Belum dipetakan',
    krsPlannedCourses: Array.isArray(sc.krsPlannedCourses) ? sc.krsPlannedCourses.slice(0, 6) : [],
    krsPassedCount: Number(sc.krsPassedCount ?? 0) || 0,
  }
}

function buildDpaDraft(params: {
  university: string
  studyProgram: string
  semester: number
  question: string
  reasonNote: string
}): string {
  return [
    `Yth. Bapak/Ibu Dosen Pembimbing Akademik (DPA)`,
    `Program Studi ${params.studyProgram}, ${params.university}`,
    '',
    `Dengan hormat,`,
    `Saya mahasiswa Semester ${params.semester} izin berkonsultasi mengenai hal berikut:`,
    `"${params.question}"`,
    '',
    `Catatan tambahan: ${params.reasonNote}`,
    `Mohon arahan sesuai ketentuan resmi yang berlaku di ${params.university}. Terima kasih.`,
  ].join('\n')
}

function sanitizeConversationHistory(
  history?: Array<{ role: 'user' | 'assistant'; content: string }>,
): Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> {
  if (!Array.isArray(history) || history.length === 0) return []

  const cleaned: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = []
  for (const msg of history.slice(-6)) {
    const text = (msg.content ?? '').trim()
    if (!text) continue
    const role: 'user' | 'model' = msg.role === 'assistant' ? 'model' : 'user'
    if (cleaned.length === 0 && role === 'model') continue
    if (cleaned.length > 0 && cleaned[cleaned.length - 1].role === role) {
      cleaned[cleaned.length - 1].parts[0].text += `\n${text.slice(0, 600)}`
      continue
    }
    cleaned.push({ role, parts: [{ text: text.slice(0, 1200) }] })
  }

  if (cleaned.length > 0 && cleaned[cleaned.length - 1].role === 'user') {
    cleaned.pop()
  }
  return cleaned
}

function isDeprecatedGeminiModel(modelName: string): boolean {
  const lower = modelName.toLowerCase()
  return (
    lower.includes('gemini-1.0') ||
    lower.includes('gemini-1.5') ||
    lower.includes('gemini-2.0') ||
    lower.includes('gemini-2.5')
  )
}

async function discoverActiveGeminiModels(
  apiKey: string,
  alreadyTried: Set<string>,
): Promise<string[]> {
  try {
    const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
      headers: { 'x-goog-api-key': apiKey },
    })
    if (!resp.ok) return []
    const data = (await resp.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>
    }

    const excludedKeywords = [
      '1.0',
      '1.5',
      '2.0',
      '2.5',
      'image',
      'tts',
      'audio',
      'live',
      'native',
      'robotics',
      'computer-use',
      'embedding',
      'aqa',
      'veo',
      'imagen',
    ]

    const eligible = (data.models ?? [])
      .filter((m) => {
        if (!m.name) return false
        const lower = m.name.toLowerCase()
        const cleanName = m.name.replace(/^models\//, '')
        const supportsChat = (m.supportedGenerationMethods ?? []).includes('generateContent')
        return (
          supportsChat &&
          lower.includes('gemini') &&
          !alreadyTried.has(cleanName) &&
          !excludedKeywords.some((kw) => lower.includes(kw))
        )
      })
      .map((m) => m.name!.replace(/^models\//, ''))

    // Prioritaskan model flash terbaru dulu, baru model chat gemini lainnya bila flash sedang padat
    const flashModels = eligible
      .filter((name) => name.toLowerCase().includes('flash'))
      .sort((a, b) => b.localeCompare(a))
    const otherModels = eligible
      .filter((name) => !name.toLowerCase().includes('flash'))
      .sort((a, b) => b.localeCompare(a))

    return [...flashModels, ...otherModels].slice(0, 4)
  } catch {
    return []
  }
}

async function callGeminiChat(params: {
  apiKey: string
  preferredModel?: string
  systemInstruction: string
  userPrompt: string
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
  temperature?: number
}): Promise<{ answer: string; modelUsed: string }> {
  const normalizedPreferred = params.preferredModel?.trim().replace(/^models\//, '')
  const validPreferred =
    normalizedPreferred && !isDeprecatedGeminiModel(normalizedPreferred)
      ? normalizedPreferred
      : undefined

  const candidates = [
    validPreferred,
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-flash-latest',
  ].filter((m, i, arr): m is string => Boolean(m) && arr.indexOf(m) === i)

  const contents = [
    ...sanitizeConversationHistory(params.history),
    { role: 'user' as const, parts: [{ text: params.userPrompt }] },
  ]

  const attemptErrors: string[] = []
  const triedSet = new Set<string>()

  const tryModel = async (model: string, allowRetry503 = true): Promise<string | null> => {
    triedSet.add(model)
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': params.apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: params.systemInstruction }] },
            contents,
            generationConfig: {
              temperature: params.temperature ?? 0.45,
              maxOutputTokens: 2048,
            },
          }),
        },
      )

      if (resp.status === 503 && allowRetry503) {
        await new Promise((r) => setTimeout(r, 800))
        return tryModel(model, false)
      }

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '')
        let shortMsg = errText.slice(0, 140)
        try {
          const parsed = JSON.parse(errText) as { error?: { message?: string } }
          if (parsed.error?.message) shortMsg = parsed.error.message
        } catch {
          // biarkan potongan teks mentah
        }
        attemptErrors.push(`${model} (HTTP ${resp.status}): ${shortMsg}`)
        return null
      }

      const data = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>
      }
      const parts = data.candidates?.[0]?.content?.parts ?? []
      const answer = parts
        .filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join('')
        .trim()

      if (answer) return answer
      attemptErrors.push(`${model}: mengembalikan jawaban kosong`)
      return null
    } catch (err) {
      attemptErrors.push(
        `${model}: ${err instanceof Error ? err.message : 'gagal terhubung ke Gemini'}`,
      )
      return null
    }
  }

  for (const model of candidates) {
    const answer = await tryModel(model)
    if (answer) return { answer, modelUsed: model }
  }

  // Fallback otomatis ke model aktif lain yang tersedia pada API key
  const discoveredModels = await discoverActiveGeminiModels(params.apiKey, triedSet)
  for (const model of discoveredModels) {
    const answer = await tryModel(model)
    if (answer) return { answer, modelUsed: model }
  }

  throw new Error(attemptErrors.join(' | ') || 'Tidak ada model Gemini yang merespons.')
}

async function generateQueryEmbedding(
  apiKey: string,
  text: string,
  preferredModel?: string,
): Promise<number[] | null> {
  const modelsToTry = [
    preferredModel?.trim().replace(/^models\//, '') || 'gemini-embedding-001',
    'text-embedding-004',
  ]

  for (const model of modelsToTry) {
    try {
      const payload: Record<string, unknown> = {
        content: { parts: [{ text }] },
      }
      if (model.includes('gemini-embedding')) {
        payload.outputDimensionality = 768
      }

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify(payload),
        },
      )
      if (!resp.ok) continue
      const json = (await resp.json()) as { embedding?: { values?: number[] } }
      if (Array.isArray(json.embedding?.values) && json.embedding.values.length > 0) {
        return json.embedding.values
      }
    } catch {
      continue
    }
  }
  return null
}

async function retrieveUnyCitations(params: {
  env: CopilotEnv
  expandedQuery: string
}): Promise<AcademicCitation[]> {
  const supaUrl = (params.env.SUPABASE_URL || params.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
  const supaKey =
    params.env.SUPABASE_SERVICE_ROLE_KEY ||
    params.env.SUPABASE_ANON_KEY ||
    params.env.VITE_SUPABASE_ANON_KEY ||
    ''
  const geminiKey = (params.env.GEMINI_API_KEY || params.env.GOOGLE_API_KEY || '').trim()

  if (!supaUrl || !supaKey) return []

  const embedding = geminiKey
    ? await generateQueryEmbedding(geminiKey, params.expandedQuery, params.env.GEMINI_EMBEDDING_MODEL)
    : null

  const headers = {
    apikey: supaKey,
    Authorization: `Bearer ${supaKey}`,
    'Content-Type': 'application/json',
  }

  if (embedding) {
    for (const rpcName of ['match_academic_docs_hybrid', 'match_academic_docs']) {
      try {
        const rpcBody =
          rpcName === 'match_academic_docs_hybrid'
            ? {
                query_embedding: embedding,
                query_text: params.expandedQuery,
                match_count: 5,
              }
            : {
                query_embedding: embedding,
                match_threshold: 0.4,
                match_count: 5,
              }

        const resp = await fetch(`${supaUrl}/rest/v1/rpc/${rpcName}`, {
          method: 'POST',
          headers,
          body: JSON.stringify(rpcBody),
        })
        if (!resp.ok) continue
        const rows = (await resp.json()) as Array<Record<string, unknown>>
        if (!Array.isArray(rows) || rows.length === 0) continue

        return rows.map((row, idx) => {
          const dense = Number(row.dense_score ?? row.similarity ?? 0)
          const lexical = Number(row.lexical_score ?? row.fts_rank ?? 0)
          const relevance =
            row.relevance_score !== undefined
              ? Number(row.relevance_score)
              : Math.min(1, 0.75 * dense + 0.25 * Math.max(dense, lexical))

          return {
            id: String(row.id ?? `chunk-${idx}`),
            doc_title: String(row.doc_title ?? 'Pedoman Akademik UNY'),
            doc_category: String(row.doc_category ?? 'PEDOMAN_AKADEMIK'),
            source_url: String(
              row.source_url ?? 'https://akademik.uny.ac.id/id/pembelajaran-dan-kurikulum',
            ),
            page_number: Number(row.page_number ?? 1) || 1,
            content: String(row.content ?? ''),
            dense_score: Number(dense.toFixed(4)),
            lexical_score: Number(lexical.toFixed(4)),
            relevance_score: Number(relevance.toFixed(4)),
          }
        })
      } catch {
        continue
      }
    }
  }

  const keywords = params.expandedQuery
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3)
    .slice(0, 3)

  if (keywords.length === 0) return []

  try {
    const orFilter = keywords.map((k) => `content.ilike.*${k}*`).join(',')
    const resp = await fetch(
      `${supaUrl}/rest/v1/academic_docs_chunks?select=id,doc_title,doc_category,source_url,page_number,content&or=(${encodeURIComponent(orFilter)})&limit=5`,
      { headers },
    )
    if (!resp.ok) return []
    const rows = (await resp.json()) as Array<Record<string, unknown>>
    return rows.map((row, idx) => ({
      id: String(row.id ?? `lex-${idx}`),
      doc_title: String(row.doc_title ?? 'Pedoman Akademik UNY'),
      doc_category: String(row.doc_category ?? 'PEDOMAN_AKADEMIK'),
      source_url: String(
        row.source_url ?? 'https://akademik.uny.ac.id/id/pembelajaran-dan-kurikulum',
      ),
      page_number: Number(row.page_number ?? 1) || 1,
      content: String(row.content ?? ''),
      dense_score: 0.65,
      lexical_score: 0.72,
      relevance_score: 0.67,
    }))
  } catch {
    return []
  }
}

function buildFallbackOfflineAnswer(
  mode: ResolvedAssistantMode,
  ctx: ReturnType<typeof normalizeStudentContext>,
): string {
  if (mode === 'PANDUAN_GROWDENT') {
    return [
      `Panduan singkat fitur Growdent untuk mahasiswa ${ctx.studyProgram} (${ctx.university}):`,
      `1. **Rencana KRS:** Klik "Impor Daftar Matkul Prodi" untuk menyalin daftar mata kuliah dari SIAKAD ${ctx.university}.`,
      `2. **Peta Jalan & Misi:** Selesaikan misi belajar mingguan dan simpan bukti karya lewat Google Drive, portofolio web, atau GitHub.`,
      `3. **Peluang & Tim:** Pantau Info Lomba, Info Beasiswa sesuai Semester ${ctx.activeSemester}, dan papan Cari Rekan Tim.`,
    ].join('\n')
  }

  return `Layanan AI Gemini sedang tidak aktif pada server ini, sehingga saya belum bisa menjawab pertanyaan bebasmu secara penuh. Pastikan variabel GEMINI_API_KEY aktif dan kuota tersedia di .dev.vars (lokal) atau Environment Variables Cloudflare Pages.`
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS })
}

export async function onRequestPost(context: CfFunctionContext): Promise<Response> {
  const startedAt = Date.now()
  let body: CopilotRequestBody

  try {
    body = (await context.request.json()) as CopilotRequestBody
  } catch {
    return jsonResponse({ error: 'Body permintaan harus berupa JSON valid.' }, 400)
  }

  const rawQuestion = (body.question ?? body.query ?? '').trim()
  if (rawQuestion.length < 2) {
    return jsonResponse({ error: 'Tuliskan pertanyaan minimal 2 karakter.' }, 400)
  }

  const ctx = normalizeStudentContext(body)
  const resolvedMode = detectMode(rawQuestion, body.mode)
  const modeLabel = MODE_LABELS[resolvedMode]
  const suggestedRoutes = getSuggestedRoutes(resolvedMode)
  const customRuleText = (body.customRuleText ?? '').trim()

  const geminiKey = (context.env.GEMINI_API_KEY || context.env.GOOGLE_API_KEY || '').trim()
  const geminiModel = context.env.GEMINI_CHAT_MODEL?.trim()

  const profileSummaryBlock = [
    `Nama: ${ctx.fullName}`,
    `Asal Kampus: ${ctx.university}`,
    `Program Studi: ${ctx.studyProgram}`,
    `Semester Aktif: ${ctx.activeSemester}`,
    `Target Karier: ${ctx.targetCareer}`,
    `Gaya Belajar: ${ctx.learningStyle}`,
    `Area Fokus Terlemah: ${ctx.weakestArea}`,
    ctx.krsPlannedCourses.length > 0
      ? `Rencana Mata Kuliah KRS: ${ctx.krsPlannedCourses.join(', ')}`
      : 'Rencana Mata Kuliah KRS: belum dipilih',
  ].join('\n')

  const growdentKnowledgeBlock = [
    'Menu Growdent yang bisa disarankan secara natural bila relevan:',
    '- Studi & Karier: Ringkasan Saya (/app), Rencana KRS (/app/krs), Peta Jalan & Misi (/app/roadmap).',
    '- Peluang & Tim: Info Lomba (/app/lomba), Info Beasiswa (/app/beasiswa), Cari Rekan Tim (/app/tim).',
    '- Bantuan & AI: Asisten AI Growdent (/app/copilot), Panduan Penggunaan (/panduan).',
  ].join('\n')

  // =========================================================================
  // JALUR A: TANYA BEBAS & PENDAMPINGAN GROWDENT (STUDI & KARIER / PELUANG / PANDUAN)
  // =========================================================================
  if (resolvedMode !== 'BANTUAN_KAMPUS') {
    const modeDirectives: Record<Exclude<ResolvedAssistantMode, 'BANTUAN_KAMPUS'>, string> = {
      STUDI_KARIER:
        'Jawab langsung pertanyaan spesifik mahasiswa secara menyeluruh, konkret, dan relevan (misalnya daftar prospek kerja, perbandingan peran karier, skill teknis/non-teknis, tips belajar, ide proyek/skripsi, atau strategi KRS). Jangan memaksa jawaban menjadi template generik. Setelah menjawab inti pertanyaan dengan tuntas, boleh tambahkan 1 kalimat singkat cara memanfaatkannya di Growdent jika memang nyambung.',
      PELUANG_TIM:
        'Jawab langsung pertanyaan mahasiswa mengenai lomba, beasiswa, penyusunan proposal/pitching, atau pembentukan tim lintas jurusan secara konkret dan aplikatif.',
      PANDUAN_GROWDENT:
        'Jelaskan langkah penggunaan fitur Growdent dengan bahasa sehari-hari yang ramah mahasiswa awam (tanpa jargon teknis internal).',
    }

    const systemInstruction = [
      'Kamu adalah Asisten AI Growdent, teman diskusi studi dan karier untuk mahasiswa dari SELURUH kampus di Indonesia.',
      'ATURAN UTAMA:',
      '- Prioritas #1: Jawab langsung apa yang benar-benar ditanyakan pengguna secara bebas, informatif, dan spesifik.',
      '- Gunakan konteks profil mahasiswa hanya untuk memperkaya jawaban, bukan untuk membatasi topik pertanyaan.',
      '- Jangan mengasumsikan pengguna berasal dari UNY jika Asal Kampus di profil bukan UNY.',
      '- Gunakan Bahasa Indonesia yang natural, jelas, dan rapi (gunakan poin bernomor atau bullet singkat).',
      modeDirectives[resolvedMode],
      '',
      growdentKnowledgeBlock,
      '',
      'Konteks Profil Mahasiswa Saat Ini:',
      profileSummaryBlock,
    ].join('\n')

    let answer = ''
    let modelUsed: string | null = null
    let usedFallback = false
    let fallbackReason: string | null = null

    if (!geminiKey) {
      usedFallback = true
      fallbackReason =
        'GEMINI_API_KEY belum terbaca di server. Jika menjalankan lokal lewat Wrangler, tambahkan GEMINI_API_KEY di file .dev.vars lalu restart Wrangler.'
      answer = buildFallbackOfflineAnswer(resolvedMode, ctx)
    } else {
      try {
        const res = await callGeminiChat({
          apiKey: geminiKey,
          preferredModel: geminiModel,
          systemInstruction,
          userPrompt: rawQuestion,
          history: body.history,
          temperature: 0.45,
        })
        answer = res.answer
        modelUsed = res.modelUsed
      } catch (err) {
        usedFallback = true
        fallbackReason =
          err instanceof Error ? err.message : 'Gagal menghubungi Gemini API dari server.'
        answer = buildFallbackOfflineAnswer(resolvedMode, ctx)
      }
    }

    return jsonResponse({
      answer,
      modelUsed,
      escalated: false,
      escalationReason: null,
      relevanceScore: 1,
      citations: [],
      dpaDraft: null,
      resolvedMode,
      modeLabel,
      groundingSource: 'GROWDENT_COACH' as GroundingSource,
      campusScope: ctx.university,
      suggestedRoutes,
      usedFallback,
      fallbackReason,
      latencyMs: Date.now() - startedAt,
    })
  }

  // =========================================================================
  // JALUR B1: BANTUAN KAMPUS BERBASIS TEKS ATURAN YANG DITEMPEL PENGGUNA (SEMUA KAMPUS)
  // =========================================================================
  if (customRuleText.length >= 30) {
    const excerpt = customRuleText.slice(0, 6000)
    const userCitation: AcademicCitation = {
      id: 'user-campus-excerpt',
      doc_title: `Potongan Pedoman Kampus (${ctx.university})`,
      doc_category: 'TEKS_PENGGUNA',
      source_url: '',
      page_number: 1,
      content: excerpt.slice(0, 400),
      dense_score: 1,
      lexical_score: 1,
      relevance_score: 1,
    }

    if (!geminiKey) {
      return jsonResponse({
        answer: buildFallbackOfflineAnswer('BANTUAN_KAMPUS', ctx),
        modelUsed: null,
        escalated: false,
        escalationReason: null,
        relevanceScore: 1,
        citations: [userCitation],
        dpaDraft: null,
        resolvedMode,
        modeLabel,
        groundingSource: 'USER_CAMPUS_EXCERPT' as GroundingSource,
        campusScope: ctx.university,
        suggestedRoutes,
        usedFallback: true,
        fallbackReason: 'GEMINI_API_KEY belum terbaca di server (.dev.vars / Cloudflare Secrets).',
        latencyMs: Date.now() - startedAt,
      })
    }

    const systemInstruction = [
      `Kamu adalah Asisten AI Growdent yang membedah potongan pedoman akademik yang ditempel mahasiswa (${ctx.university}, ${ctx.studyProgram}).`,
      '- Jawab HANYA berdasarkan teks pedoman yang ditempel mahasiswa di bawah.',
      '- Jika teks tersebut tidak memuat angka, tanggal, atau syarat yang ditanyakan, awali jawaban persis dengan token [INSUFFICIENT_SOURCE] lalu jelaskan bagian apa yang belum tercantum.',
    ].join('\n')

    try {
      const { answer: rawAnswer, modelUsed } = await callGeminiChat({
        apiKey: geminiKey,
        preferredModel: geminiModel,
        systemInstruction,
        userPrompt: `POTONGAN PEDOMAN KAMPUS:\n"""\n${excerpt}\n"""\n\nPERTANYAAN MAHASISWA:\n${rawQuestion}`,
        temperature: 0.1,
      })

      const insufficient = rawAnswer.includes('[INSUFFICIENT_SOURCE]')
      const cleanAnswer = rawAnswer.replace(/\[INSUFFICIENT_SOURCE\]/g, '').trim()

      return jsonResponse({
        answer: cleanAnswer,
        modelUsed,
        escalated: insufficient,
        escalationReason: insufficient ? 'GROUNDEDNESS_GAP' : null,
        relevanceScore: 1,
        citations: [userCitation],
        dpaDraft: insufficient
          ? buildDpaDraft({
              university: ctx.university,
              studyProgram: ctx.studyProgram,
              semester: ctx.activeSemester,
              question: rawQuestion,
              reasonNote:
                'Potongan pedoman yang saya baca belum mencantumkan rincian spesifik atas pertanyaan ini.',
            })
          : null,
        resolvedMode,
        modeLabel,
        groundingSource: 'USER_CAMPUS_EXCERPT' as GroundingSource,
        campusScope: ctx.university,
        suggestedRoutes,
        usedFallback: false,
        fallbackReason: null,
        latencyMs: Date.now() - startedAt,
      })
    } catch (err) {
      return jsonResponse({
        answer: buildFallbackOfflineAnswer('BANTUAN_KAMPUS', ctx),
        modelUsed: null,
        escalated: false,
        escalationReason: null,
        relevanceScore: 0.8,
        citations: [userCitation],
        dpaDraft: null,
        resolvedMode,
        modeLabel,
        groundingSource: 'USER_CAMPUS_EXCERPT' as GroundingSource,
        campusScope: ctx.university,
        suggestedRoutes,
        usedFallback: true,
        fallbackReason: err instanceof Error ? err.message : 'Gagal menghubungi Gemini API.',
        latencyMs: Date.now() - startedAt,
      })
    }
  }

  // =========================================================================
  // JALUR B2: BANTUAN KAMPUS UNTUK UNY (HYBRID RAG ARSIP PDF RESMI UNY)
  // =========================================================================
  const useUnyRag = isUnyName(ctx.university) || mentionsUnyExplicitly(rawQuestion)

  if (useUnyRag) {
    const expandedQuery = expandShortAcademicQuery(rawQuestion)
    const citations = await retrieveUnyCitations({ env: context.env, expandedQuery })
    const topScore = citations[0]?.relevance_score ?? 0

    const isShortExpanded = expandedQuery !== rawQuestion
    const effectiveThreshold = isShortExpanded ? 0.62 : 0.7

    if (citations.length === 0 || topScore < effectiveThreshold) {
      const dpaDraft = buildDpaDraft({
        university: 'Universitas Negeri Yogyakarta',
        studyProgram: ctx.studyProgram,
        semester: ctx.activeSemester,
        question: rawQuestion,
        reasonNote:
          'Topik ini belum tercakup secara rinci pada dokumen pedoman UNY yang saat ini terindeks di Growdent.',
      })

      return jsonResponse({
        answer: [
          `Pertanyaanmu belum ditemukan secara pasti pada arsip pedoman akademik UNY yang saat ini terindeks (skor kecocokan tertinggi ${topScore.toFixed(2)}).`,
          `Silakan gunakan draf pesan konsultasi DPA di bawah, atau tempelkan potongan edaran/pedoman resmi fakultasmu di panel "Bedah Aturan Kampus" agar bisa langsung saya bantu rangkum.`,
        ].join('\n\n'),
        modelUsed: null,
        escalated: true,
        escalationReason: 'LOW_RELEVANCE',
        relevanceScore: topScore,
        citations: citations.slice(0, 3),
        dpaDraft,
        resolvedMode,
        modeLabel,
        groundingSource: 'UNY_OFFICIAL_RAG' as GroundingSource,
        campusScope: 'Universitas Negeri Yogyakarta',
        expandedQuery,
        suggestedRoutes,
        usedFallback: false,
        fallbackReason: null,
        latencyMs: Date.now() - startedAt,
      })
    }

    const contextChunks = citations
      .slice(0, 4)
      .map(
        (c, idx) =>
          `[Sumber ${idx + 1}: ${c.doc_title}, Halaman ${c.page_number}]\n${c.content.slice(0, 900)}`,
      )
      .join('\n\n')

    if (!geminiKey) {
      return jsonResponse({
        answer: `Ditemukan rujukan terkait di ${citations[0].doc_title} (Halaman ${citations[0].page_number}):\n\n"${citations[0].content.slice(0, 360)}..."`,
        modelUsed: null,
        escalated: false,
        escalationReason: null,
        relevanceScore: topScore,
        citations: citations.slice(0, 4),
        dpaDraft: null,
        resolvedMode,
        modeLabel,
        groundingSource: 'UNY_OFFICIAL_RAG' as GroundingSource,
        campusScope: 'Universitas Negeri Yogyakarta',
        expandedQuery,
        suggestedRoutes,
        usedFallback: true,
        fallbackReason: 'GEMINI_API_KEY belum terbaca di server.',
        latencyMs: Date.now() - startedAt,
      })
    }

    const systemInstruction = [
      'Kamu adalah Asisten AI Growdent untuk pertanyaan aturan akademik Universitas Negeri Yogyakarta (UNY).',
      '- Jawab HANYA berdasarkan potongan dokumen resmi UNY yang diberikan.',
      '- Cantumkan rujukan nama dokumen dan nomor halaman secara ringkas.',
      '- Jika potongan dokumen TIDAK memuat jawaban spesifik atau angka/tanggal yang ditanyakan, awali jawaban persis dengan token [INSUFFICIENT_SOURCE] lalu jelaskan informasi apa yang belum tertulis.',
    ].join('\n')

    try {
      const { answer: rawAnswer, modelUsed } = await callGeminiChat({
        apiKey: geminiKey,
        preferredModel: geminiModel,
        systemInstruction,
        userPrompt: `POTONGAN DOKUMEN RESMI UNY:\n${contextChunks}\n\nPERTANYAAN MAHASISWA:\n${rawQuestion}`,
        temperature: 0.1,
      })

      const isGap = rawAnswer.includes('[INSUFFICIENT_SOURCE]')
      const cleanAnswer = rawAnswer.replace(/\[INSUFFICIENT_SOURCE\]/g, '').trim()

      return jsonResponse({
        answer: cleanAnswer,
        modelUsed,
        escalated: isGap,
        escalationReason: isGap ? 'GROUNDEDNESS_GAP' : null,
        relevanceScore: topScore,
        citations: citations.slice(0, 4),
        dpaDraft: isGap
          ? buildDpaDraft({
              university: 'Universitas Negeri Yogyakarta',
              studyProgram: ctx.studyProgram,
              semester: ctx.activeSemester,
              question: rawQuestion,
              reasonNote:
                'Arsip pedoman yang terindeks belum mencantumkan rincian teknis/angka spesifik untuk pertanyaan ini.',
            })
          : null,
        resolvedMode,
        modeLabel,
        groundingSource: 'UNY_OFFICIAL_RAG' as GroundingSource,
        campusScope: 'Universitas Negeri Yogyakarta',
        expandedQuery,
        suggestedRoutes,
        usedFallback: false,
        fallbackReason: null,
        latencyMs: Date.now() - startedAt,
      })
    } catch (err) {
      return jsonResponse({
        answer: `Berikut kutipan paling relevan dari ${citations[0].doc_title} (Halaman ${citations[0].page_number}):\n\n"${citations[0].content.slice(0, 400)}..."`,
        modelUsed: null,
        escalated: false,
        escalationReason: null,
        relevanceScore: topScore,
        citations: citations.slice(0, 4),
        dpaDraft: null,
        resolvedMode,
        modeLabel,
        groundingSource: 'UNY_OFFICIAL_RAG' as GroundingSource,
        campusScope: 'Universitas Negeri Yogyakarta',
        expandedQuery,
        suggestedRoutes,
        usedFallback: true,
        fallbackReason: err instanceof Error ? err.message : 'Gagal menghubungi Gemini API.',
        latencyMs: Date.now() - startedAt,
      })
    }
  }

  // =========================================================================
  // JALUR B3: BANTUAN KAMPUS UNIVERSAL UNTUK SEMUA KAMPUS NON-UNY
  // =========================================================================
  const universalSystemInstruction = [
    `Kamu adalah Asisten AI Growdent yang membantu mahasiswa dari ${ctx.university} (${ctx.studyProgram}, Semester ${ctx.activeSemester}).`,
    `- Jangan menyebut atau memaksakan aturan UNY karena mahasiswa ini berasal dari ${ctx.university}.`,
    '- Jawab pertanyaan dengan jelas berdasarkan acuan umum perguruan tinggi di Indonesia (SN-Dikti dan praktik umum KRS/perwalian/SKS).',
    `- Ingatkan secara ringkas bahwa tanggal pasti atau angka spesifik tetap diverifikasi di SIAKAD/DPA ${ctx.university}, atau tempelkan potongannya di fitur "Bedah Aturan Kampus".`,
  ].join('\n')

  let universalAnswer = ''
  let modelUsed: string | null = null
  let usedFallback = false
  let fallbackReason: string | null = null

  if (!geminiKey) {
    usedFallback = true
    fallbackReason = 'GEMINI_API_KEY belum terbaca di server (.dev.vars / Cloudflare Secrets).'
    universalAnswer = buildFallbackOfflineAnswer('BANTUAN_KAMPUS', ctx)
  } else {
    try {
      const res = await callGeminiChat({
        apiKey: geminiKey,
        preferredModel: geminiModel,
        systemInstruction: universalSystemInstruction,
        userPrompt: rawQuestion,
        history: body.history,
        temperature: 0.25,
      })
      universalAnswer = res.answer
      modelUsed = res.modelUsed
    } catch (err) {
      usedFallback = true
      fallbackReason = err instanceof Error ? err.message : 'Gagal menghubungi Gemini API.'
      universalAnswer = buildFallbackOfflineAnswer('BANTUAN_KAMPUS', ctx)
    }
  }

  const universalDpaDraft = buildDpaDraft({
    university: ctx.university,
    studyProgram: ctx.studyProgram,
    semester: ctx.activeSemester,
    question: rawQuestion,
    reasonNote: `Saya ingin memastikan ketentuan resmi terbaru yang berlaku di ${ctx.university}.`,
  })

  return jsonResponse({
    answer: universalAnswer,
    modelUsed,
    escalated: false,
    escalationReason: null,
    relevanceScore: 0.85,
    citations: [],
    dpaDraft: universalDpaDraft,
    resolvedMode,
    modeLabel,
    groundingSource: 'UNIVERSAL_CAMPUS_GUIDE' as GroundingSource,
    campusScope: ctx.university,
    suggestedRoutes,
    usedFallback,
    fallbackReason,
    latencyMs: Date.now() - startedAt,
  })
}