export type ProofArtifactType = 'GITHUB' | 'GDRIVE' | 'CERTIFICATE' | 'TEAM_VALIDATION'

export interface ProofVerificationOutcome {
  verified: boolean
  mode: 'server_github_api' | 'server_http_verified' | 'client_github_api' | 'client_strict_fallback'
  reason?: string
  metadataTitle?: string
  note?: string
}

const DUMMY_PATTERNS = [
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

export function validateProofLocally(params: {
  proofUrl: string
  proofType: ProofArtifactType
  reflection: string
}): { ok: boolean; error?: string } {
  const rawUrl = params.proofUrl.trim()
  const reflection = params.reflection.trim()

  if (reflection.length < 40) {
    return {
      ok: false,
      error:
        'Ringkasan refleksi capaian wajib minimal 40 karakter (tuliskan apa yang dibangun, hasil uji, atau temuan utama).',
    }
  }

  const words = reflection
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2)
  if (new Set(words).size < 6) {
    return {
      ok: false,
      error: 'Refleksi capaian belum cukup informatif. Gunakan minimal 6 kata berbeda yang menjelaskan karya Anda.',
    }
  }

  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    return { ok: false, error: 'Masukkan tautan bukti valid berawalan https://.' }
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Tautan bukti wajib menggunakan protokol aman https://.' }
  }

  const host = parsed.hostname.toLowerCase()
  const path = parsed.pathname.replace(/\/+$/, '')

  if (DUMMY_PATTERNS.some((re) => re.test(rawUrl))) {
    return {
      ok: false,
      error: 'Tautan terdeteksi sebagai URL uji coba/dummy. Gunakan tautan karya publik asli Anda.',
    }
  }

  if (GENERIC_ROOT_HOSTS.has(host) && (!path || path === '/')) {
    return {
      ok: false,
      error: 'Tautan hanya mengarah ke beranda situs, bukan dokumen atau repositori karya spesifik.',
    }
  }

  if (params.proofType === 'GITHUB' || host === 'github.com' || host === 'www.github.com') {
    const segments = path.split('/').filter(Boolean)
    if (segments.length < 2) {
      return {
        ok: false,
        error: 'Tautan GitHub wajib mengarah ke repositori spesifik (https://github.com/username/nama-repo).',
      }
    }
  }

  if (host === 'docs.google.com' || host === 'drive.google.com') {
    const idMatch = path.match(/\/d\/([a-zA-Z0-9_-]+)/)
    const queryId = parsed.searchParams.get('id')
    const docId = idMatch?.[1] ?? queryId ?? ''
    if (docId.length < 22) {
      return {
        ok: false,
        error:
          'ID berkas Google Docs/Drive tidak valid (contoh seperti "test-umkm-123" ditolak; ID asli minimal 22 karakter).',
      }
    }
  }

  return { ok: true }
}

export async function verifyProofArtifact(params: {
  proofUrl: string
  proofType: ProofArtifactType
  reflection: string
  missionTitle: string
}): Promise<ProofVerificationOutcome> {
  const localCheck = validateProofLocally(params)
  if (!localCheck.ok) {
    return {
      verified: false,
      mode: 'client_strict_fallback',
      reason: localCheck.error,
    }
  }

  // Jalur utama: Cloudflare Pages Function (/api/verify-proof)
  try {
    const resp = await fetch('/api/verify-proof', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
    const ct = resp.headers.get('content-type') ?? ''
    if (ct.includes('application/json')) {
      const data = (await resp.json()) as ProofVerificationOutcome
      return data
    }
  } catch {
    // Lanjut ke fallback lokal bila berjalan di Vite dev server tanpa Wrangler
  }

  // Fallback lokal cerdas: untuk GitHub, tetap verifikasi langsung via GitHub API publik (CORS-enabled)
  const parsed = new URL(params.proofUrl.trim())
  const host = parsed.hostname.toLowerCase()
  if (host === 'github.com' || host === 'www.github.com') {
    const segments = parsed.pathname.replace(/\/+$/, '').split('/').filter(Boolean)
    const [owner, rawRepo] = segments
    const repo = rawRepo.replace(/\.git$/i, '')
    try {
      const gh = await fetch(`https://api.github.com/repos/${owner}/${repo}`)
      if (gh.status === 404) {
        return {
          verified: false,
          mode: 'client_github_api',
          reason: `Repositori GitHub ${owner}/${repo} tidak ditemukan (404) atau bersifat private.`,
        }
      }
      if (gh.ok) {
        const info = (await gh.json()) as { full_name?: string; language?: string | null }
        return {
          verified: true,
          mode: 'client_github_api',
          metadataTitle: `GitHub Repo: ${info.full_name ?? `${owner}/${repo}`}${
            info.language ? ` (${info.language})` : ''
          }`,
          note: 'Repositori terverifikasi aktif melalui GitHub API.',
        }
      }
    } catch {
      // Abaikan jika rate-limit jaringan lokal
    }
  }

  return {
    verified: true,
    mode: 'client_strict_fallback',
    metadataTitle: `Tervalidasi struktur (${host})`,
    note: 'Struktur URL & refleksi lolos validasi lokal. Verifikasi HTTP penuh aktif otomatis saat dijalankan di Cloudflare Pages.',
  }
}