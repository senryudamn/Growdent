interface PagesContext {
  request: Request
}

interface VerifyProofBody {
  proofUrl?: string
  proofType?: 'GITHUB' | 'GDRIVE' | 'CERTIFICATE' | 'TEAM_VALIDATION'
  reflection?: string
  missionTitle?: string
}

const PLACEHOLDER_PATTERNS = [
  /example\.com/i,
  /localhost/i,
  /127\.0\.0\.1/i,
  /\/d\/test[-_a-z0-9]{0,20}(?:\/|$)/i,
  /dummy/i,
  /placeholder/i,
  /asdf|qwerty|lorem/i,
]

const GENERIC_ROOT_HOSTS = new Set([
  'google.com',
  'www.google.com',
  'docs.google.com',
  'drive.google.com',
  'github.com',
  'www.github.com',
  'youtube.com',
  'www.youtube.com',
])

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

function validateReflectionText(reflection: string): string | null {
  const clean = reflection.trim()
  if (clean.length < 40) {
    return 'Ringkasan refleksi capaian minimal 40 karakter (jelaskan apa yang dibuat, diuji, atau dipelajari).'
  }
  const words = clean
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2)
  const uniqueWords = new Set(words)
  if (uniqueWords.size < 6) {
    return 'Ringkasan refleksi terlalu singkat atau berulang. Tulis minimal 6 kata bermakna.'
  }
  return null
}

function extractHtmlTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]{1,180})<\/title>/i)
  if (!match) return null
  return match[1].replace(/\s+/g, ' ').trim()
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  let body: VerifyProofBody
  try {
    body = (await context.request.json()) as VerifyProofBody
  } catch {
    return jsonResponse({ verified: false, reason: 'Payload JSON tidak valid.' }, 400)
  }

  const rawUrl = String(body.proofUrl ?? '').trim()
  const proofType = body.proofType ?? 'GDRIVE'
  const reflection = String(body.reflection ?? '').trim()

  const reflectionErr = validateReflectionText(reflection)
  if (reflectionErr) {
    return jsonResponse({ verified: false, reason: reflectionErr }, 422)
  }

  let parsedUrl: URL
  try {
    parsedUrl = new URL(rawUrl)
  } catch {
    return jsonResponse({ verified: false, reason: 'Format URL tidak valid.' }, 422)
  }

  if (parsedUrl.protocol !== 'https:') {
    return jsonResponse(
      { verified: false, reason: 'Gunakan tautan aman berawalan https://.' },
      422,
    )
  }

  const host = parsedUrl.hostname.toLowerCase()
  const path = parsedUrl.pathname.replace(/\/+$/, '')

  if (PLACEHOLDER_PATTERNS.some((re) => re.test(rawUrl))) {
    return jsonResponse(
      {
        verified: false,
        reason: 'Tautan terdeteksi sebagai URL contoh/dummy. Unggah tautan karya asli Anda.',
      },
      422,
    )
  }

  if (GENERIC_ROOT_HOSTS.has(host) && (!path || path === '/')) {
    return jsonResponse(
      {
        verified: false,
        reason: 'Tautan hanya mengarah ke halaman beranda situs, bukan berkas atau repositori spesifik.',
      },
      422,
    )
  }

  // Validasi khusus GitHub via REST API publik (cek eksistensi repo asli)
  if (proofType === 'GITHUB' || host === 'github.com' || host === 'www.github.com') {
    const segments = path.split('/').filter(Boolean)
    if (segments.length < 2) {
      return jsonResponse(
        {
          verified: false,
          reason: 'Tautan GitHub wajib menyertakan pemilik dan nama repositori (https://github.com/user/repo).',
        },
        422,
      )
    }

    const [owner, rawRepo] = segments
    const repo = rawRepo.replace(/\.git$/i, '')
    try {
      const ghResp = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'Growdent-Proof-Verifier/1.0',
        },
      })

      if (ghResp.status === 404) {
        return jsonResponse(
          {
            verified: false,
            reason: `Repositori GitHub ${owner}/${repo} tidak ditemukan atau masih bersifat private.`,
          },
          422,
        )
      }

      if (ghResp.ok) {
        const repoData = (await ghResp.json()) as {
          full_name?: string
          description?: string | null
          language?: string | null
        }
        return jsonResponse({
          verified: true,
          mode: 'server_github_api',
          httpStatus: 200,
          metadataTitle: repoData.full_name
            ? `GitHub Repo: ${repoData.full_name}${repoData.language ? ` (${repoData.language})` : ''}`
            : `GitHub Repo: ${owner}/${repo}`,
          note: repoData.description || 'Repositori publik terverifikasi aktif di GitHub.',
        })
      }
    } catch {
      return jsonResponse(
        {
          verified: false,
          reason: 'Gagal menghubungi GitHub API untuk memeriksa eksistensi repositori.',
        },
        502,
      )
    }
  }

  // Validasi struktur ID Google Docs / Sheets / Slides / Drive (ID asli minimal 22 karakter)
  if (host === 'docs.google.com' || host === 'drive.google.com') {
    const idMatch = path.match(/\/d\/([a-zA-Z0-9_-]+)/)
    const queryId = parsedUrl.searchParams.get('id')
    const docId = idMatch?.[1] ?? queryId ?? ''
    if (docId.length < 22) {
      return jsonResponse(
        {
          verified: false,
          reason:
            'ID berkas Google Docs/Drive tidak valid atau terlalu pendek (contoh ID asli panjangnya >= 25 karakter).',
        },
        422,
      )
    }
  }

  // Pengecekan HTTP aktual untuk URL non-GitHub
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 7500)
  try {
    const resp = await fetch(rawUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; GrowdentVerifier/1.0)',
        Accept: 'text/html,application/pdf,*/*;q=0.8',
      },
    })
    clearTimeout(timer)

    if (resp.status === 404 || resp.status === 410 || resp.status >= 500) {
      return jsonResponse(
        {
          verified: false,
          reason: `Tautan mengembalikan HTTP ${resp.status} (dokumen tidak ditemukan atau tidak dapat diakses).`,
        },
        422,
      )
    }

    const contentType = resp.headers.get('content-type') ?? ''
    let title: string | null = null
    if (contentType.includes('text/html')) {
      const htmlSnippet = (await resp.text()).slice(0, 12000)
      title = extractHtmlTitle(htmlSnippet)
      const lowerBody = htmlSnippet.toLowerCase()
      if (
        lowerBody.includes('sorry, the file you have requested does not exist') ||
        lowerBody.includes('file yang anda minta tidak ada') ||
        (title && /\b(404|not found|tidak ditemukan)\b/i.test(title))
      ) {
        return jsonResponse(
          {
            verified: false,
            reason: 'Halaman tujuan menyatakan berkas tidak ditemukan (404). Pastikan tautan publik dan benar.',
          },
          422,
        )
      }
      if (
        (host === 'docs.google.com' || host === 'drive.google.com') &&
        resp.url.includes('accounts.google.com')
      ) {
        return jsonResponse(
          {
            verified: false,
            reason:
              'Berkas Google Drive/Docs masih terkunci privat. Ubah akses berbagi menjadi "Siapa saja yang memiliki link (Pelihat)".',
          },
          422,
        )
      }
    }

    return jsonResponse({
      verified: true,
      mode: 'server_http_verified',
      httpStatus: resp.status,
      metadataTitle: title || `Dokumen aktif (${host})`,
      note: `Tautan merespons HTTP ${resp.status} dan refleksi capaian memenuhi standar verifikasi.`,
    })
  } catch (err) {
    clearTimeout(timer)
    return jsonResponse(
      {
        verified: false,
        reason:
          err instanceof Error && err.name === 'AbortError'
            ? 'Pemeriksaan tautan melebihi batas waktu (timeout). Pastikan server tujuan aktif.'
            : 'Tautan tidak dapat dijangkau dari server. Periksa kembali domain dan akses publik URL.',
      },
      422,
    )
  }
}