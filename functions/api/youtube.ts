interface PagesEnv {
  YOUTUBE_API_KEY?: string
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
    titleLower.includes('belajar')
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

  const enhancedQuery =
    lang === 'en'
      ? `${rawQuery} tutorial practical guide`
      : `${rawQuery} tutorial`

  const ytUrl = new URL('https://www.googleapis.com/youtube/v3/search')
  ytUrl.searchParams.set('part', 'snippet')
  ytUrl.searchParams.set('type', 'video')
  ytUrl.searchParams.set('videoEmbeddable', 'true')
  ytUrl.searchParams.set('videoDuration', 'medium')
  ytUrl.searchParams.set('safeSearch', 'strict')
  ytUrl.searchParams.set('relevanceLanguage', lang)
  ytUrl.searchParams.set('order', 'relevance')
  ytUrl.searchParams.set('maxResults', '12')
  ytUrl.searchParams.set('q', enhancedQuery)
  ytUrl.searchParams.set('key', apiKey)

  try {
    const resp = await fetch(ytUrl.toString())
    if (!resp.ok) {
      const errText = await resp.text()
      return jsonResponse(
        {
          source: 'youtube_error',
          items: [],
          message: `YouTube Data API merespons HTTP ${resp.status}.`,
          detail: errText.slice(0, 200),
        },
        200,
      )
    }

    const data = (await resp.json()) as { items?: YouTubeSearchItem[] }
    const rawItems = data.items ?? []
    const queryLower = rawQuery.toLowerCase()
    const queryTokens = [
      ...new Set(
        queryLower
          .replace(/[^a-z0-9\s]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length >= 3 && !['cara', 'membuat', 'mahasiswa', 'untuk', 'dan'].includes(w)),
      ),
    ]

    const ranked = rawItems
      .map((item) => {
        const videoId = item.id?.videoId
        if (!videoId || excludeSet.has(videoId)) return null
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

    return jsonResponse({
      source: 'youtube_api_v3_reranked',
      lang,
      queryUsed: enhancedQuery,
      totalCandidates: ranked.length,
      items: topItems,
      message:
        topItems.length === 0
          ? 'Semua kandidat video untuk bahasa ini sudah diganti. Coba ganti bahasa tutorial (ID/EN) atau buka pencarian YouTube langsung.'
          : undefined,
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