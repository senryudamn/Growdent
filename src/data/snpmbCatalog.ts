export interface SnpmbCatalogData {
  source: string
  syncedAt: string | null
  universities: string[]
  majors: string[]
  isLiveSnpmb: boolean
}

/**
 * Menggabungkan nama kampus yang sama tanpa peka huruf besar/kecil atau spasi ganda.
 */
export function deduplicateUniversityNames(rawUniversities: string[]): string[] {
  const uniqueMap = new Map<string, string>()

  for (const raw of rawUniversities) {
    const cleaned = raw.replace(/\s+/g, ' ').trim()
    if (!cleaned) continue

    const key = cleaned
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, cleaned)
    }
  }

  return [...uniqueMap.values()].sort((a, b) => a.localeCompare(b, 'id'))
}

/**
 * Menggabungkan nama jurusan yang sama dari kampus berbeda menjadi tepat 1 entri unik
 * (tidak peka huruf besar/kecil, spasi ganda, maupun embel-embel PSDKU/Kampus cabang).
 */
export function deduplicateMajorNames(rawMajors: string[]): string[] {
  const uniqueMap = new Map<string, string>()

  for (const raw of rawMajors) {
    const cleaned = raw
      .replace(/\s+/g, ' ')
      .replace(
        /\s*(?:[-–]\s*|\(\s*)?\b(?:PSDKU\b|PDD\b|KAMPUS\b|KELAS\s+INTERNASIONAL\b|K\.)(?:\s+[^()]+)?\s*\)?\s*$/i,
        '',
      )
      .replace(/[\s\-–(]+$/, '')
      .trim()
    if (!cleaned) continue

    const key = cleaned
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, cleaned)
    }
  }

  return [...uniqueMap.values()].sort((a, b) => a.localeCompare(b, 'id'))
}

export const FALLBACK_UNIVERSITIES: string[] = [
  'Universitas Negeri Yogyakarta',
  'Universitas Gadjah Mada',
  'UPN "Veteran" Yogyakarta',
  'UIN Sunan Kalijaga Yogyakarta',
  'Institut Seni Indonesia Yogyakarta',
  'Universitas Indonesia',
  'Institut Teknologi Bandung',
  'Institut Pertanian Bogor',
  'Institut Teknologi Sepuluh Nopember',
  'Universitas Airlangga',
  'Universitas Diponegoro',
  'Universitas Padjadjaran',
  'Universitas Brawijaya',
  'Universitas Sebelas Maret',
  'Universitas Negeri Semarang',
  'Universitas Negeri Malang',
  'Universitas Negeri Surabaya',
  'Universitas Pendidikan Indonesia',
  'Universitas Negeri Jakarta',
  'Universitas Hasanuddin',
  'Universitas Sumatera Utara',
  'Universitas Andalas',
  'Universitas Syiah Kuala',
  'Universitas Udayana',
  'Universitas Jenderal Soedirman',
  'Universitas Jember',
  'Universitas Negeri Padang',
  'Universitas Negeri Medan',
  'Universitas Negeri Makassar',
  'Universitas Sriwijaya',
  'Universitas Lampung',
  'Universitas Riau',
  'Universitas Mulawarman',
  'Universitas Lambung Mangkurat',
  'Universitas Mataram',
  'Universitas Sam Ratulangi',
  'Universitas Terbuka',
  'Politeknik Elektronika Negeri Surabaya (PENS)',
  'Politeknik Negeri Bandung',
  'Politeknik Negeri Jakarta',
  'Politeknik Negeri Semarang',
  'Politeknik Negeri Malang',
  'Politeknik Perkapalan Negeri Surabaya',
]

export const FALLBACK_UNIQUE_MAJORS: string[] = deduplicateMajorNames([
  // Komputasi & TI
  'S1 Ilmu Komputer',
  'S1 Teknik Informatika',
  'S1 Informatika',
  'S1 Sistem Informasi',
  'S1 Teknologi Informasi',
  'S1 Rekayasa Perangkat Lunak',
  'S1 Sains Data',
  'S1 Pendidikan Teknik Informatika',
  'S1 Kecerdasan Artifisial',
  'S1 Keamanan Siber',
  'D4 Teknologi Rekayasa Perangkat Lunak',
  'D4 Teknik Informatika',
  // Teknik, Rekayasa & Sains
  'S1 Pendidikan Teknik Mekatronika',
  'S1 Teknik Mekatronika',
  'S1 Teknik Elektro',
  'S1 Pendidikan Teknik Elektro',
  'S1 Teknik Mesin',
  'S1 Pendidikan Teknik Mesin',
  'S1 Teknik Sipil',
  'S1 Pendidikan Teknik Sipil dan Perencanaan',
  'S1 Arsitektur',
  'S1 Perencanaan Wilayah dan Kota',
  'S1 Teknik Industri',
  'S1 Teknik Kimia',
  'S1 Teknik Lingkungan',
  'S1 Teknik Geologi',
  'S1 Teknik Geodesi',
  'S1 Teknik Pertambangan',
  'S1 Teknik Perminyakan',
  'S1 Teknik Metalurgi dan Material',
  'S1 Teknik Biomedis',
  'S1 Teknik Fisika',
  'S1 Teknik Pertanian',
  'S1 Teknologi Pangan',
  'S1 Matematika',
  'S1 Pendidikan Matematika',
  'S1 Statistika',
  'S1 Fisika',
  'S1 Pendidikan Fisika',
  'S1 Kimia',
  'S1 Pendidikan Kimia',
  'S1 Biologi',
  'S1 Pendidikan Biologi',
  'S1 Pendidikan IPA',
  'S1 Kedokteran',
  'S1 Kedokteran Gigi',
  'S1 Kedokteran Hewan',
  'S1 Farmasi',
  'S1 Ilmu Keperawatan',
  'S1 Kesehatan Masyarakat',
  'S1 Ilmu Gizi',
  'S1 Agroteknologi',
  'S1 Agribisnis',
  'S1 Kehutanan',
  'S1 Peternakan',
  'S1 Ilmu Kelautan',
  'D4 Teknik Elektronika',
  'D4 Teknik Mesin',
  'D4 Teknik Sipil',
  // Ekonomi & Bisnis
  'S1 Manajemen',
  'S1 Akuntansi',
  'S1 Ilmu Ekonomi',
  'S1 Ekonomi Pembangunan',
  'S1 Ekonomi Islam',
  'S1 Administrasi Bisnis',
  'S1 Bisnis Digital',
  'S1 Kewirausahaan',
  'S1 Pendidikan Ekonomi',
  'S1 Pendidikan Akuntansi',
  'S1 Pendidikan Administrasi Perkantoran',
  'D4 Akuntansi',
  'D4 Manajemen Pemasaran',
  'D4 Pengelolaan Perhotelan',
  // Humaniora, Sosial, Seni & Pendidikan
  'S1 Psikologi',
  'S1 Ilmu Hukum',
  'S1 Ilmu Komunikasi',
  'S1 Hubungan Internasional',
  'S1 Ilmu Politik',
  'S1 Ilmu Pemerintahan',
  'S1 Administrasi Publik',
  'S1 Sosiologi',
  'S1 Antropologi',
  'S1 Geografi',
  'S1 Sejarah',
  'S1 Filsafat',
  'S1 Sastra Indonesia',
  'S1 Sastra Inggris',
  'S1 Sastra Jepang',
  'S1 Sastra Jawa',
  'S1 Sastra Arab',
  'S1 Desain Komunikasi Visual',
  'S1 Desain Produk',
  'S1 Desain Interior',
  'S1 Seni Rupa Murni',
  'S1 Film dan Televisi',
  'S1 Pariwisata',
  'S1 Teknologi Pendidikan',
  'S1 Manajemen Pendidikan',
  'S1 Bimbingan dan Konseling',
  'S1 Pendidikan Guru Sekolah Dasar (PGSD)',
  'S1 Pendidikan Guru PAUD',
  'S1 Pendidikan Luar Biasa',
  'S1 Pendidikan Bahasa dan Sastra Indonesia',
  'S1 Pendidikan Bahasa Inggris',
  'S1 Pendidikan Jasmani, Kesehatan, dan Rekreasi',
  'S1 Ilmu Keolahragaan',
  'S1 Pendidikan Tata Boga',
  'S1 Pendidikan Tata Busana',
  'S1 Pendidikan Seni Tari',
  'S1 Pendidikan Seni Musik',
])

let cachedCatalog: SnpmbCatalogData | null = null

export function getFallbackSnpmbCatalog(): SnpmbCatalogData {
  return {
    source: 'https://snpmb.id/snbp/daya-tampung-snbp',
    syncedAt: null,
    universities: FALLBACK_UNIVERSITIES,
    majors: FALLBACK_UNIQUE_MAJORS,
    isLiveSnpmb: false,
  }
}

export async function loadSnpmbCatalog(): Promise<SnpmbCatalogData> {
  if (cachedCatalog) return cachedCatalog

  try {
    const resp = await fetch('/data/snpmb-catalog.json')
    const ct = resp.headers.get('content-type') ?? ''
    if (!resp.ok || !ct.includes('application/json')) {
      return getFallbackSnpmbCatalog()
    }

    const raw = (await resp.json()) as {
      source?: string
      syncedAt?: string | null
      universities?: string[]
      majors?: string[]
    }

    const rawUniversities = Array.isArray(raw.universities) ? raw.universities : []
    const rawMajors = Array.isArray(raw.majors) ? raw.majors : []

    // Gabungkan data SNPMB dengan fallback agar daftar jurusan inti tidak pernah hilang
    const universities = deduplicateUniversityNames([
      ...FALLBACK_UNIVERSITIES,
      ...rawUniversities,
    ])
    const majors = deduplicateMajorNames([
      ...FALLBACK_UNIQUE_MAJORS,
      ...rawMajors,
    ])

    cachedCatalog = {
      source: raw.source || 'https://snpmb.id/snbp/daya-tampung-snbp',
      syncedAt: raw.syncedAt ?? null,
      universities,
      majors,
      isLiveSnpmb: rawUniversities.length >= 50,
    }
    return cachedCatalog
  } catch {
    return getFallbackSnpmbCatalog()
  }
}