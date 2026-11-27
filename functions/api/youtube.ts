interface PagesEnv {
  YOUTUBE_API_KEY?: string
  GEMINI_API_KEY?: string
  GEMINI_CHAT_MODEL?: string
}

interface PagesContext {
  request: Request
  env: PagesEnv
}

interface YouTubeSearchItem {
  id?: { videoId?: string }
  snippet?: {
    title?: string
    description?: string
    channelTitle?: string
    thumbnails?: {
      medium?: { url?: string }
      default?: { url?: string }
    }
  }
}

const NOISE_TITLE_HINTS = [
  'webinar',
  'pembukaan',
  'sambutan',
  'kuliah umum',
  'rapat kerja',
  'sosialisasi',
  'pembangunan daerah',
  'sidang skripsi',
  'dies natalis',
  'wisuda',
  'pelantikan',
]

const INDONESIAN_MARKERS = [
  'kajian',
  'dasar',
  'pengantar',
  'bahasa',
  'wacana',
  'teks',
  'dan',
  'untuk',
  'cara',
  'membuat',
  'analisis',
  'manajemen',
  'keuangan',
  'pemasaran',
  'akuntansi',
  'penelitian',
  'struktur',
  'statis',
  'mekanika',
  'tanah',
  'beton',
  'sistem',
  'rangkaian',
  'listrik',
  'perancangan',
  'pemodelan',
  'jaringan',
  'basis',
  'kecerdasan',
  'buatan',
  'pendidikan',
  'kebudayaan',
  'sastra',
  'penulisan',
  'ilmiah',
]

const ACADEMIC_PHRASE_MAP: Array<[RegExp, string]> = [
  [/\bkajian teks\b/gi, 'text analysis'],
  [/\bwacana kritis\b/gi, 'critical discourse analysis'],
  [/\bwacana\b/gi, 'discourse analysis'],
  [/\bbahasa\b/gi, 'linguistics'],
  [/\bsastra\b/gi, 'literature'],
  [/\bpenulisan akademik\b/gi, 'academic writing'],
  [/\bpenulisan esai ilmiah\b/gi, 'academic essay writing'],
  [/\bliterasi kritis\b/gi, 'critical literacy'],
  [/\bmetodologi penelitian\b/gi, 'research methodology'],
  [/\bstatis tak tentu\b/gi, 'statically indeterminate'],
  [/\banalisis struktur\b/gi, 'structural analysis'],
  [/\bmekanika tanah\b/gi, 'soil mechanics'],
  [/\bmekanika bahan\b/gi, 'mechanics of materials'],
  [/\bbeton bertulang\b/gi, 'reinforced concrete design'],
  [/\bhidrolika\b/gi, 'hydraulics engineering'],
  [/\bmanajemen keuangan\b/gi, 'financial management'],
  [/\bmanajemen pemasaran\b/gi, 'marketing management'],
  [/\bmanajemen operasional\b/gi, 'operations management'],
  [/\bakuntansi biaya\b/gi, 'cost accounting'],
  [/\bakuntansi\b/gi, 'accounting'],
  [/\bstatistika bisnis\b/gi, 'business statistics'],
  [/\bstatistika\b/gi, 'statistics'],
  [/\briset pemasaran\b/gi, 'marketing research'],
  [/\bperilaku konsumen\b/gi, 'consumer behavior'],
  [/\bkewirausahaan\b/gi, 'entrepreneurship'],
  [/\bbasis data\b/gi, 'relational database sql'],
  [/\bstruktur data\b/gi, 'data structures'],
  [/\balgoritma\b/gi, 'algorithms'],
  [/\bpemrograman\b/gi, 'programming'],
  [/\bkecerdasan buatan\b/gi, 'artificial intelligence'],
  [/\brekayasa perangkat lunak\b/gi, 'software engineering'],
  [/\bjaringan komputer\b/gi, 'computer networks'],
  [/\brangkaian listrik\b/gi, 'electric circuits'],
  [/\bsistem kendali\b/gi, 'control systems'],
  [/\bmikrokontroler\b/gi, 'microcontroller'],
  [/\botomasi industri\b/gi, 'industrial automation plc'],
  [/\bpendidikan\b/gi, 'education'],
  [/\bpsikologi sosial\b/gi, 'social psychology'],
  [/\bsosiologi\b/gi, 'sociology'],
  [/\bkomunikasi\b/gi, 'communication'],
  [/\bpraktikum\b/gi, 'lab'],
  [/\bpraktik\b/gi, 'practical'],
  [/\bdasar\b/gi, 'fundamentals'],
  [/\bpengantar\b/gi, 'introduction'],
  [/\blanjutan\b/gi, 'advanced'],
  [/\bdan\b/gi, ''],
  [/\buntuk\b/gi, ''],
]

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}

function looksIndonesian(text: string): boolean {
  const lower = text.toLowerCase()
  return INDONESIAN_MARKERS.some((word) => new RegExp(`\\b${word}\\b`, 'i').test(lower))
}

function localTranslateToEnglishQuery(rawQuery: string): string {
  let translated = rawQuery
  for (const [pattern, replacement] of ACADEMIC_PHRASE_MAP) {
    translated = translated.replace(pattern, replacement)
  }
  const tokens = translated
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

  // Hapus duplikasi kata berurutan atau berulang (mis. "tutorial tutorial", "practical ... practical")
  const deduped: string[] = []
  const seen = new Set<string>()
  for (const tok of tokens) {
    const key = tok.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    deduped.push(tok)
  }
  return deduped.slice(0, 7).join(' ')
}

async function translateQueryToEnglishWithGemini(
  rawQuery: string,
  env: PagesEnv,
): Promise<string | null> {
  const apiKey = env.GEMINI_API_KEY?.trim()
  if (!apiKey) return null

  const model = env.GEMINI_CHAT_MODEL?.trim() || 'gemini-2.5-flash-lite'
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 2500)

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Convert this Indonesian university study topic into a concise 3 to 6 word English YouTube tutorial search query. Return ONLY the plain English query text without quotes or explanation.\nTopic: ${rawQuery}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 32,
          },
        }),
      },
    )
    clearTimeout(timer)
    if (!resp.ok) return null
    const data = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    }
    const text = (data.candidates?.[0]?.content?.parts?.[0]?.text ?? '')
      .replace(/["'`\r\n]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    return text.length >= 3 ? text : null
  } catch {
    clearTimeout(timer)
    return null
  }
}

function buildFinalSearchQuery(baseQuery: string, lang: 'id' | 'en'): string {
  const clean = baseQuery.replace(/\s+/g, ' ').trim()
  const lower = clean.toLowerCase()
  if (lang === 'en') {
    if (lower.includes('tutorial') || lower.includes('guide') || lower.includes('lecture')) {
      return clean
    }
    return `${clean} tutorial`
  }
  if (lower.includes('tutorial') || lower.includes('cara') || lower.includes('belajar')) {
    return clean
  }
  return `${clean} tutorial`
}

async function fetchYouTubeSearch(params: {
  apiKey: string
  query: string
  lang?: 'id' | 'en'
  enforceMediumDuration: boolean
}): Promise<{ ok: boolean; status: number; items: YouTubeSearchItem[]; errText?: string }> {
  const ytUrl = new URL('https://www.googleapis.com/youtube/v3/search')
  ytUrl.searchParams.set('part', 'snippet')
  ytUrl.searchParams.set('type', 'video')
  ytUrl.searchParams.set('videoEmbeddable', 'true')
  if (params.enforceMediumDuration) {
    ytUrl.searchParams.set('videoDuration', 'medium')
  }
  ytUrl.searchParams.set('safeSearch', 'strict')
  if (params.lang) {
    ytUrl.searchParams.set('relevanceLanguage', params.lang)
  }
  ytUrl.searchParams.set('order', 'relevance')
  ytUrl.searchParams.set('maxResults', '12')
  ytUrl.searchParams.set('q', params.query)
  ytUrl.searchParams.set('key', params.apiKey)

  const resp = await fetch(ytUrl.toString())
  if (!resp.ok) {
    const errText = await resp.text()
    return { ok: false, status: resp.status, items: [], errText }
  }
  const data = (await resp.json()) as { items?: YouTubeSearchItem[] }
  return { ok: true, status: 200, items: data.items ?? [] }
}

function scoreVideoRelevance(
  title: string,
  description: string,
  queryTokens: string[],
  rawQueryLower: string,
): number {
  const titleLower = title.toLowerCase()
  const descLower = description.toLowerCase()
  let score = 0

  for (const tok of queryTokens) {
    if (titleLower.includes(tok)) score += 3.0
    else if (descLower.includes(tok)) score += 1.2
  }

  if (
    titleLower.includes('tutorial') ||
    titleLower.includes('cara') ||
    titleLower.includes('guide') ||
    titleLower.includes('panduan') ||
    titleLower.includes('belajar') ||
    titleLower.includes('explained') ||
    titleLower.includes('course')
  ) {
    score += 1.5
  }

  for (const noise of NOISE_TITLE_HINTS) {
    if (titleLower.includes(noise) && !rawQueryLower.includes(noise)) {
      score -= 6.0
    }
  }

  return score
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const url = new URL(context.request.url)
  const rawQuery = (url.searchParams.get('q') ?? '').trim()
  const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'id'
  const excludeRaw = url.searchParams.get('exclude') ?? ''
  const excludeSet = new Set(
    excludeRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  )

  if (!rawQuery) {
    return jsonResponse({ source: 'error', items: [], message: 'Parameter q wajib diisi.' }, 400)
  }

  const apiKey = context.env.YOUTUBE_API_KEY?.trim()
  if (!apiKey) {
    return jsonResponse(
      {
        source: 'missing_key',
        items: [],
        message: 'YOUTUBE_API_KEY belum terkonfigurasi. Gunakan tautan pencarian YouTube langsung.',
      },
      200,
    )
  }

  // Untuk mode EN, ubah kata kunci campuran Bahasa Indonesia menjadi kueri Inggris yang bersih
  let preparedBase = rawQuery
  if (lang === 'en' && looksIndonesian(rawQuery)) {
    const localTranslated = localTranslateToEnglishQuery(rawQuery)
    if (looksIndonesian(localTranslated)) {
      const geminiTranslated = await translateQueryToEnglishWithGemini(rawQuery, context.env)
      preparedBase = geminiTranslated || localTranslated
    } else {
      preparedBase = localTranslated
    }
  }

  const primaryQuery = buildFinalSearchQuery(preparedBase, lang)

  try {
    // Percobaan 1: Pencarian presisi (durasi medium + bahasa target)
    let searchResult = await fetchYouTubeSearch({
      apiKey,
      query: primaryQuery,
      lang,
      enforceMediumDuration: true,
    })

    if (!searchResult.ok) {
      return jsonResponse(
        {
          source: 'youtube_error',
          items: [],
          message: `YouTube Data API merespons HTTP ${searchResult.status}.`,
          detail: (searchResult.errText ?? '').slice(0, 200),
        },
        200,
      )
    }

    let queryUsed = primaryQuery
    let availableItems = searchResult.items.filter(
      (i) => i.id?.videoId && !excludeSet.has(i.id.videoId),
    )

    // Percobaan 2 (Fallback pelonggaran): jika hasil 0, lepas filter durasi medium & ringkas kueri ke 4 kata inti
    if (availableItems.length === 0) {
      const coreFallback = preparedBase
        .replace(/\b(practical|project|guide|tutorial|dasar|pengantar)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim()
        .split(' ')
        .slice(0, 4)
        .join(' ')

      const fallbackQuery = `${coreFallback || preparedBase} ${lang === 'en' ? 'explained' : 'materi'}`.trim()
      const retry = await fetchYouTubeSearch({
        apiKey,
        query: fallbackQuery,
        lang,
        enforceMediumDuration: false,
      })

      if (retry.ok && retry.items.length > 0) {
        queryUsed = fallbackQuery
        availableItems = retry.items.filter(
          (i) => i.id?.videoId && !excludeSet.has(i.id.videoId),
        )
      }
    }

    const queryLower = queryUsed.toLowerCase()
    const queryTokens = [
      ...new Set(
        queryLower
          .replace(/[^a-z0-9\s]/g, ' ')
          .split(/\s+/)
          .filter(
            (w) =>
              w.length >= 3 &&
              !['cara', 'membuat', 'mahasiswa', 'untuk', 'dan', 'the', 'and', 'for'].includes(w),
          ),
      ),
    ]

    const ranked = availableItems
      .map((item) => {
        const videoId = item.id?.videoId
        if (!videoId) return null
        const title = decodeHtmlEntities(item.snippet?.title ?? 'Video Pembelajaran')
        const description = decodeHtmlEntities(item.snippet?.description ?? '')
        const channelTitle = decodeHtmlEntities(item.snippet?.channelTitle ?? 'YouTube')
        const thumbnailUrl =
          item.snippet?.thumbnails?.medium?.url ?? item.snippet?.thumbnails?.default?.url ?? ''
        const relevanceScore = scoreVideoRelevance(title, description, queryTokens, queryLower)

        return {
          videoId,
          title,
          channelTitle,
          thumbnailUrl,
          watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
          relevanceScore,
        }
      })
      .filter((v): v is NonNullable<typeof v> => v !== null)
      .sort((a, b) => b.relevanceScore - a.relevanceScore)

    const topItems = ranked.slice(0, 3).map(({ relevanceScore: _score, ...rest }) => rest)

    const emptyMessage =
      excludeSet.size > 0
        ? 'Semua kandidat video untuk bahasa ini sudah diganti. Coba ganti bahasa tutorial (ID/EN) atau buka pencarian YouTube langsung.'
        : `Belum ditemukan video tutorial (${lang.toUpperCase()}) yang cocok untuk kata kunci "${queryUsed}". Coba ganti bahasa atau buka pencarian YouTube langsung.`

    return jsonResponse({
      source: 'youtube_api_v3_reranked',
      lang,
      queryUsed,
      totalCandidates: ranked.length,
      items: topItems,
      message: topItems.length === 0 ? emptyMessage : undefined,
    })
  } catch (err) {
    return jsonResponse(
      {
        source: 'network_error',
        items: [],
        message: err instanceof Error ? err.message : 'Gagal memuat kurasi YouTube API.',
      },
      200,
    )
  }
}