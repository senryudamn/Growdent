interface PagesEnv {
  GEMINI_API_KEY?: string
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

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const apiKey = context.env.GEMINI_API_KEY?.trim()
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

  const model = context.env.GEMINI_CHAT_MODEL?.trim() || 'gemini-3.5-flash-lite'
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

  const endpoint = `${GEMINI_BASE_URL}/${model}:generateContent`
  const payload: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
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
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
    })

    if (resp.status === 400) {
      const genConfig = payload.generationConfig as Record<string, unknown>
      delete genConfig.thinkingConfig
      resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
      })
    }

    if (!resp.ok) {
      const errDetail = await resp.text()
      return jsonResponse(
        { error: `Gemini API mengembalikan HTTP ${resp.status}`, detail: errDetail.slice(0, 240) },
        502,
      )
    }

    const data = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>
    }
    const parts = data.candidates?.[0]?.content?.parts ?? []
    const rawJson = parts
      .filter((p) => !p.thought)
      .map((p) => p.text ?? '')
      .join('')
      .trim()
      .replace(/^```(?:json)?\s*|\s*```$/g, '')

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
      model,
      courses: parsed.courses,
      prerequisites: Array.isArray(parsed.prerequisites) ? parsed.prerequisites : [],
    })
  } catch (err) {
    return jsonResponse(
      {
        error: err instanceof Error ? err.message : 'Gagal memproses teks kurikulum dengan AI.',
      },
      500,
    )
  }
}