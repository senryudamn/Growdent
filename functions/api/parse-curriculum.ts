interface PagesEnv {
  GEMINI_API_KEY?: string
  GOOGLE_API_KEY?: string
  GEMINI_CHAT_MODEL?: string
}

interface PagesContext {
  request: Request
  env: PagesEnv
}

interface ParseRequestBody {
  rawText?: string
  studyProgram?: string
  cluster?: string
}

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models'

const RESPONSE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: RESPONSE_HEADERS,
  })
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
    const resp = await fetch(GEMINI_BASE_URL, {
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

async function callGeminiStructuredJson(params: {
  apiKey: string
  preferredModel?: string
  prompt: string
}): Promise<{ rawJson: string; modelUsed: string }> {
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

  const attemptErrors: string[] = []
  const triedSet = new Set<string>()

  const tryModel = async (model: string, allowRetry503 = true): Promise<string | null> => {
    triedSet.add(model)
    const endpoint = `${GEMINI_BASE_URL}/${model}:generateContent`
    const payload: Record<string, unknown> = {
      contents: [{ role: 'user', parts: [{ text: params.prompt }] }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingLevel: 'minimal' },
      },
    }

    try {
      let resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': params.apiKey,
        },
        body: JSON.stringify(payload),
      })

      // Sebagian model tidak mendukung thinkingConfig; ulangi sekali tanpa thinkingConfig
      if (resp.status === 400) {
        const genConfig = payload.generationConfig as Record<string, unknown>
        delete genConfig.thinkingConfig
        resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': params.apiKey,
          },
          body: JSON.stringify(payload),
        })
      }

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
      const rawJson = parts
        .filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text ?? '')
        .join('')
        .trim()
        .replace(/^```(?:json)?\s*|\s*```$/g, '')

      if (rawJson) return rawJson
      attemptErrors.push(`${model}: mengembalikan JSON kosong`)
      return null
    } catch (err) {
      attemptErrors.push(
        `${model}: ${err instanceof Error ? err.message : 'gagal terhubung ke Gemini'}`,
      )
      return null
    }
  }

  for (const model of candidates) {
    const rawJson = await tryModel(model)
    if (rawJson) return { rawJson, modelUsed: model }
  }

  const discoveredModels = await discoverActiveGeminiModels(params.apiKey, triedSet)
  for (const model of discoveredModels) {
    const rawJson = await tryModel(model)
    if (rawJson) return { rawJson, modelUsed: model }
  }

  throw new Error(attemptErrors.join(' | ') || 'Tidak ada model Gemini yang merespons.')
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: RESPONSE_HEADERS })
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const apiKey = (context.env.GEMINI_API_KEY || context.env.GOOGLE_API_KEY || '').trim()
  if (!apiKey) {
    return jsonResponse(
      { error: 'GEMINI_API_KEY belum terpasang di server. Gunakan parser lokal.' },
      503,
    )
  }

  let body: ParseRequestBody
  try {
    body = (await context.request.json()) as ParseRequestBody
  } catch {
    return jsonResponse({ error: 'Format body JSON tidak valid.' }, 400)
  }

  const rawText = String(body.rawText ?? '').trim()
  const studyProgram = String(body.studyProgram ?? 'Program Studi Mahasiswa').trim()

  if (rawText.length < 20) {
    return jsonResponse(
      { error: 'Tempel minimal beberapa baris daftar mata kuliah (minimal 20 karakter).' },
      400,
    )
  }
  if (rawText.length > 25000) {
    return jsonResponse(
      { error: 'Teks terlalu panjang (maksimal 25.000 karakter per pemrosesan).' },
      400,
    )
  }

  const prompt = `Ekstrak daftar mata kuliah dan relasi prasyarat dari teks kurikulum berikut untuk program studi "${studyProgram}".

ATURAN KETAT:
1. HANYA ekstrak mata kuliah yang benar-benar tertulis pada teks di bawah. Jangan mengarang mata kuliah baru.
2. Jika kode mata kuliah tidak tertulis, buat kode singkat konsisten seperti MK101, MK201 sesuai semesternya.
3. Pastikan setiap prasyarat menunjuk ke course_code yang ada di daftar courses dan TIDAK membentuk siklus.
4. Tetapkan practicum_sks dan lab_intensity (0=teori penuh, 1=ringan, 2=praktik/studio/coding, 3=lab/proyek berat) secara wajar sesuai nama mata kuliah.

TEKS KURIKULUM:
${rawText}

Kembalikan HANYA JSON valid dengan struktur persis berikut:
{
  "courses": [
    {
      "course_code": "KODE01",
      "course_name": "Nama Mata Kuliah",
      "sks": 3,
      "ideal_semester": 1,
      "theory_sks": 2,
      "practicum_sks": 1,
      "lab_intensity": 1,
      "is_mandatory": true,
      "is_critical_path": false,
      "competency_tags": ["tag1", "tag2"]
    }
  ],
  "prerequisites": [
    {
      "course_code": "KODE02",
      "prereq_code": "KODE01",
      "rule_type": "HARD",
      "min_grade": "C"
    }
  ]
}`

  try {
    const { rawJson, modelUsed } = await callGeminiStructuredJson({
      apiKey,
      preferredModel: context.env.GEMINI_CHAT_MODEL,
      prompt,
    })

    const parsed = JSON.parse(rawJson) as {
      courses?: unknown[]
      prerequisites?: unknown[]
    }

    if (!Array.isArray(parsed.courses) || parsed.courses.length === 0) {
      return jsonResponse(
        { error: 'AI tidak menemukan daftar mata kuliah terstruktur dari teks tersebut.' },
        422,
      )
    }

    return jsonResponse({
      source: 'gemini_structured',
      model: modelUsed,
      courses: parsed.courses,
      prerequisites: Array.isArray(parsed.prerequisites) ? parsed.prerequisites : [],
    })
  } catch (err) {
    return jsonResponse(
      {
        error: err instanceof Error ? err.message : 'Gagal memproses teks kurikulum dengan AI.',
      },
      502,
    )
  }
}