interface Env {
  GEMINI_API_KEY?: string
  SUPABASE_URL?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  GEMINI_EMBEDDING_MODEL?: string
  GEMINI_CHAT_MODEL?: string
}

interface CopilotRequestBody {
  question?: string
  userId?: string
  studentContext?: {
    fullName?: string
    nim?: string
    studyProgram?: string
    activeSemester?: number
    plannedCourses?: string[]
  }
}

interface MatchedChunk {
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

const ESCALATION_THRESHOLD = 0.7
const EMBEDDING_DIM = 768
// Prioritaskan seri Flash-Lite terbaru untuk latensi rendah (< 10 detik), lalu Flash penuh
const DEFAULT_CHAT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash']

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

function buildSupabaseHeaders(serviceKey: string): Record<string, string> {
  const cleanKey = serviceKey.trim()
  const headers: Record<string, string> = {
    apikey: cleanKey,
    'Content-Type': 'application/json',
  }
  if (cleanKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${cleanKey}`
  }
  return headers
}

async function embedQuery768(question: string, apiKey: string, model: string): Promise<number[]> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent`
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey.trim(),
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      model: `models/${model}`,
      content: { parts: [{ text: question }] },
      taskType: 'RETRIEVAL_QUERY',
      outputDimensionality: EMBEDDING_DIM,
    }),
  })

  if (!resp.ok) {
    const errText = await resp.text()
    throw new Error(`Gemini Embedding gagal (${resp.status}): ${errText.slice(0, 220)}`)
  }

  const data = (await resp.json()) as { embedding?: { values?: number[] } }
  const values = data.embedding?.values
  if (!values || values.length !== EMBEDDING_DIM) {
    throw new Error('Dimensi embedding query tidak valid (harus 768).')
  }
  return values
}

/**
 * Fallback otomatis membaca daftar model teks Flash stabil dari API Google AI Studio
 * (menghindari model preview, omni, audio, image, dan versi lawas 2.x).
 */
async function discoverStableFlashModels(apiKey: string): Promise<string[]> {
  try {
    const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
      headers: { 'x-goog-api-key': apiKey.trim() },
      signal: AbortSignal.timeout(10000),
    })
    if (!resp.ok) return []

    const data = (await resp.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>
    }

    const blocked = ['2.0', '2.5', '1.5', 'omni', 'preview', 'exp', 'image', 'audio', 'tts', 'vision']

    const candidates = (data.models ?? [])
      .filter((m) => {
        const name = (m.name ?? '').toLowerCase()
        const methods = m.supportedGenerationMethods ?? []
        return (
          methods.includes('generateContent') &&
          name.includes('gemini') &&
          name.includes('flash') &&
          !blocked.some((b) => name.includes(b))
        )
      })
      .map((m) => (m.name ?? '').replace(/^models\//, ''))
      .filter(Boolean)

    // Dahulukan varian -lite agar paling cepat, lalu urutkan versi terbaru
    candidates.sort((a, b) => {
      const aLite = a.includes('lite') ? 1 : 0
      const bLite = b.includes('lite') ? 1 : 0
      if (aLite !== bLite) return bLite - aLite
      return b.localeCompare(a, undefined, { numeric: true })
    })

    return candidates
  } catch {
    return []
  }
}

async function callGeminiOnce(params: {
  model: string
  apiKey: string
  systemInstruction: string
  userPrompt: string
  generationConfig: Record<string, unknown>
  timeoutMs: number
}): Promise<{ ok: true; text: string } | { ok: false; status: number; detail: string }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${params.model}:generateContent`
  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'x-goog-api-key': params.apiKey.trim(),
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(params.timeoutMs),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: params.systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: params.userPrompt }] }],
        generationConfig: params.generationConfig,
      }),
    })

    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        detail: `${params.model} (${resp.status}): ${(await resp.text()).slice(0, 180)}`,
      }
    }

    const data = (await resp.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> }
      }>
    }

    const parts = data.candidates?.[0]?.content?.parts ?? []
    const visibleText = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim()

    if (!visibleText) {
      return { ok: false, status: 502, detail: `${params.model} mengembalikan respons kosong.` }
    }

    return { ok: true, text: visibleText }
  } catch (err) {
    return {
      ok: false,
      status: 504,
      detail: `${params.model} timeout/jaringan: ${err instanceof Error ? err.message : 'unknown'}`,
    }
  }
}

/**
 * Memanggil model seri Gemini 3 dengan mode low-latency (thinkingLevel: minimal lebih dulu)
 * agar respons selesai di bawah 10 detik dan tidak terpotong oleh token penalaran internal.
 */
async function callGeminiFast(params: {
  model: string
  apiKey: string
  systemInstruction: string
  userPrompt: string
}): Promise<{ ok: true; text: string } | { ok: false; status: number; detail: string }> {
  const timeoutMs = params.model.includes('lite') ? 18000 : 28000

  const configs: Array<Record<string, unknown>> = [
    {
      temperature: 0.15,
      maxOutputTokens: 1536,
      thinkingConfig: { thinkingLevel: 'minimal' },
    },
    {
      temperature: 0.15,
      maxOutputTokens: 1536,
      thinkingConfig: { thinkingBudget: 0 },
    },
    {
      temperature: 0.15,
      maxOutputTokens: 2048,
    },
  ]

  let lastFail: { ok: false; status: number; detail: string } = {
    ok: false,
    status: 500,
    detail: `${params.model} gagal dipanggil.`,
  }

  for (const cfg of configs) {
    const attempt = await callGeminiOnce({ ...params, generationConfig: cfg, timeoutMs })
    if (attempt.ok) return attempt
    lastFail = attempt
    // Coba variasi thinkingConfig berikutnya hanya jika API menolak format field (HTTP 400)
    if (attempt.status !== 400) break
  }

  return lastFail
}

async function generateGroundedAnswer(params: {
  question: string
  chunks: MatchedChunk[]
  apiKey: string
  preferredModel?: string
}): Promise<{ answer: string; modelUsed: string; needsEscalation: boolean }> {
  const { question, chunks, apiKey, preferredModel } = params

  // Batasi ke 3 potongan paling relevan agar prompt padat dan generasi tetap cepat (< 10 dtk)
  const contextBlock = chunks
    .slice(0, 3)
    .map(
      (c, idx) =>
        `[SUMBER ${idx + 1}] Dokumen: ${c.doc_title} | Halaman: ${c.page_number} | Kategori: ${c.doc_category}\nKutipan:\n${c.content.slice(0, 900)}`,
    )
    .join('\n\n---\n\n')

  const systemInstruction = [
    'Anda adalah AI Campus Copilot Growdent untuk mahasiswa Universitas Negeri Yogyakarta (UNY).',
    'ATURAN KETAT (ANTI HALUSINASI):',
    '1. Jawab HANYA berdasarkan kutipan dokumen resmi pada KONTEKS DOKUMEN.',
    '2. Setiap pernyataan aturan, angka SKS, tanggal, atau prosedur WAJIB diakhiri sitasi dalam format [Judul Dokumen, Hal. X].',
    '3. Jangan mengarang aturan atau pasal yang tidak ada di konteks.',
    '4. Jika konteks tidak memuat jawaban spesifik untuk pertanyaan mahasiswa, awali respons persis dengan "ESCALATE_REQUIRED:" diikuti satu kalimat alasan konsultasi ke DPA.',
    '5. Tulis jawaban ringkas, lengkap, terstruktur (maksimal 5 poin), tanpa tanda em-dash, dan tutup dengan satu kalimat pengingat bahwa keputusan resmi tetap pada DPA/Kaprodi.',
  ].join('\n')

  const userPrompt = `KONTEKS DOKUMEN RESMI UNY:\n${contextBlock}\n\nPERTANYAAN MAHASISWA:\n${question}`

  const modelsToTry = [preferredModel, ...DEFAULT_CHAT_MODELS].filter(
    (m, i, arr): m is string => Boolean(m) && arr.indexOf(m) === i,
  )

  const errors: string[] = []
  for (const model of modelsToTry) {
    const attempt = await callGeminiFast({ model, apiKey, systemInstruction, userPrompt })
    if (attempt.ok) {
      const needsEscalation = attempt.text.startsWith('ESCALATE_REQUIRED:')
      const cleanAnswer = needsEscalation
        ? attempt.text.replace(/^ESCALATE_REQUIRED:\s*/i, '').trim()
        : attempt.text
      return { answer: cleanAnswer, modelUsed: model, needsEscalation }
    }
    errors.push(attempt.detail)
  }

  const discovered = await discoverStableFlashModels(apiKey)
  for (const model of discovered) {
    if (modelsToTry.includes(model)) continue
    const attempt = await callGeminiFast({ model, apiKey, systemInstruction, userPrompt })
    if (attempt.ok) {
      const needsEscalation = attempt.text.startsWith('ESCALATE_REQUIRED:')
      const cleanAnswer = needsEscalation
        ? attempt.text.replace(/^ESCALATE_REQUIRED:\s*/i, '').trim()
        : attempt.text
      return { answer: cleanAnswer, modelUsed: model, needsEscalation }
    }
    errors.push(attempt.detail)
  }

  throw new Error(`Gemini Generation gagal: ${errors.join(' | ')}`)
}

export async function onRequestPost(context: {
  request: Request
  env: Env
}): Promise<Response> {
  const startedAt = Date.now()

  try {
    const { GEMINI_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = context.env
    if (!GEMINI_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return jsonResponse(
        {
          error:
            'Variabel server GEMINI_API_KEY, SUPABASE_URL, atau SUPABASE_SERVICE_ROLE_KEY belum terkonfigurasi di Cloudflare Pages / .dev.vars.',
        },
        500,
      )
    }

    const body = (await context.request.json()) as CopilotRequestBody
    const question = body.question?.trim() ?? ''
    if (question.length < 4) {
      return jsonResponse({ error: 'Pertanyaan terlalu singkat. Tuliskan minimal 4 karakter.' }, 400)
    }

    const embeddingModel = (context.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001').trim()
    const chatModel = context.env.GEMINI_CHAT_MODEL?.trim()

    // 1. Embedding query 768-dimensi
    const tEmbed = Date.now()
    const queryEmbedding = await embedQuery768(question, GEMINI_API_KEY, embeddingModel)
    const embedMs = Date.now() - tEmbed

    // 2. Hybrid Search (Dense pgvector + Indonesian BM25) di Supabase
    const tRpc = Date.now()
    const supabaseHeaders = buildSupabaseHeaders(SUPABASE_SERVICE_ROLE_KEY)
    const rpcEndpoint = `${SUPABASE_URL.trim().replace(/\/$/, '')}/rest/v1/rpc/match_academic_docs`
    const rpcResp = await fetch(rpcEndpoint, {
      method: 'POST',
      headers: supabaseHeaders,
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        query_text: question,
        query_embedding: queryEmbedding,
        match_count: 5,
      }),
    })

    if (!rpcResp.ok) {
      const errText = await rpcResp.text()
      return jsonResponse(
        { error: `Hybrid Search Supabase gagal (${rpcResp.status}): ${errText.slice(0, 220)}` },
        502,
      )
    }

    const citations = (await rpcResp.json()) as MatchedChunk[]
    const retrievalMs = Date.now() - tRpc

    const topRelevanceScore =
      citations.length > 0
        ? Math.round(Math.max(...citations.map((c) => Number(c.relevance_score) || 0)) * 1000) /
          1000
        : 0

    // 3. Escalation Gate tahap 1: ambang batas relevansi < 0.70
    if (citations.length === 0 || topRelevanceScore < ESCALATION_THRESHOLD) {
      const latencyMs = Date.now() - startedAt
      console.log(`[copilot] escalated embed=${embedMs}ms rpc=${retrievalMs}ms total=${latencyMs}ms`)
      return jsonResponse({
        escalated: true,
        escalationReason:
          citations.length === 0
            ? 'Belum ada dokumen pedoman UNY yang terindeks pada tabel academic_docs_chunks.'
            : `Skor relevansi tertinggi (${topRelevanceScore.toFixed(2)}) berada di bawah ambang keamanan ${ESCALATION_THRESHOLD.toFixed(2)}.`,
        topRelevanceScore,
        latencyMs,
        timings: { embedMs, retrievalMs, generateMs: 0 },
        modelUsed: null,
        answer: null,
        citations,
      })
    }

    // 4. Grounded Generation cepat bersitasi halaman via Gemini API
    const tGen = Date.now()
    const generated = await generateGroundedAnswer({
      question,
      chunks: citations,
      apiKey: GEMINI_API_KEY,
      preferredModel: chatModel,
    })
    const generateMs = Date.now() - tGen
    const latencyMs = Date.now() - startedAt

    console.log(
      `[copilot] model=${generated.modelUsed} embed=${embedMs}ms rpc=${retrievalMs}ms gen=${generateMs}ms total=${latencyMs}ms`,
    )

    if (generated.needsEscalation) {
      return jsonResponse({
        escalated: true,
        escalationReason: generated.answer,
        topRelevanceScore,
        latencyMs,
        timings: { embedMs, retrievalMs, generateMs },
        modelUsed: generated.modelUsed,
        answer: null,
        citations,
      })
    }

    return jsonResponse({
      escalated: false,
      escalationReason: null,
      topRelevanceScore,
      latencyMs,
      timings: { embedMs, retrievalMs, generateMs },
      modelUsed: generated.modelUsed,
      answer: generated.answer,
      citations,
    })
  } catch (err) {
    return jsonResponse(
      {
        error: err instanceof Error ? err.message : 'Terjadi kesalahan pada AI Campus Copilot.',
      },
      500,
    )
  }
}