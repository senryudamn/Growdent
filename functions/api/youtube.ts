interface Env {
  YOUTUBE_API_KEY?: string
}

interface YouTubeSearchItem {
  id?: { videoId?: string }
  snippet?: {
    title?: string
    channelTitle?: string
    description?: string
    thumbnails?: { medium?: { url?: string } }
  }
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=1800',
    },
  })
}

export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  const url = new URL(context.request.url)
  const query = (url.searchParams.get('q') ?? '').trim()

  if (query.length < 3) {
    return jsonResponse({ error: 'Parameter pencarian q minimal 3 karakter.' }, 400)
  }

  const apiKey = context.env.YOUTUBE_API_KEY?.trim()
  if (!apiKey) {
    return jsonResponse({
      source: 'unconfigured',
      items: [],
      message: 'YOUTUBE_API_KEY belum terkonfigurasi di .dev.vars atau Cloudflare Pages Secrets.',
    })
  }

  try {
    const endpoint = new URL('https://www.googleapis.com/youtube/v3/search')
    endpoint.searchParams.set('part', 'snippet')
    endpoint.searchParams.set('type', 'video')
    endpoint.searchParams.set('videoEmbeddable', 'true')
    endpoint.searchParams.set('safeSearch', 'strict')
    endpoint.searchParams.set('maxResults', '3')
    endpoint.searchParams.set('q', `${query} tutorial indonesia`)
    endpoint.searchParams.set('key', apiKey)

    const resp = await fetch(endpoint.toString(), { signal: AbortSignal.timeout(10000) })
    if (!resp.ok) {
      const errText = await resp.text()
      return jsonResponse(
        {
          source: 'error',
          items: [],
          message: `YouTube Data API (${resp.status}): ${errText.slice(0, 180)}`,
        },
        502,
      )
    }

    const payload = (await resp.json()) as { items?: YouTubeSearchItem[] }
    const items = (payload.items ?? [])
      .filter((item) => Boolean(item.id?.videoId))
      .map((item) => ({
        videoId: item.id!.videoId!,
        title: item.snippet?.title ?? 'Video Tutorial',
        channelTitle: item.snippet?.channelTitle ?? 'YouTube Edukasi',
        thumbnailUrl: item.snippet?.thumbnails?.medium?.url ?? '',
        watchUrl: `https://www.youtube.com/watch?v=${item.id!.videoId!}`,
      }))

    return jsonResponse({ source: 'youtube_api', items })
  } catch (err) {
    return jsonResponse(
      {
        source: 'error',
        items: [],
        message: err instanceof Error ? err.message : 'Gagal menghubungi YouTube Data API v3.',
      },
      500,
    )
  }
}