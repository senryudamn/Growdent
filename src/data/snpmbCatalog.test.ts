import { describe, expect, it } from 'vitest'
import { deduplicateMajorNames } from './snpmbCatalog'

describe('Katalog Jurusan SNPMB (Deduplikasi Lintas Kampus)', () => {
  it('menggabungkan jurusan identik dari kampus berbeda dan embel-embel PSDKU menjadi satu entri saja', () => {
    const rawFromMultiplePtns = [
      'S1 Teknik Informatika',
      's1 teknik informatika',
      'S1 Teknik Informatika (PSDKU Kediri)',
      'S1 Teknik Informatika - Kampus Wates',
      'S1 Psikologi',
      'S1 Psikologi',
      'D4 Akuntansi',
      'S1 Akuntansi',
    ]

    const result = deduplicateMajorNames(rawFromMultiplePtns)
    expect(result).toEqual([
      'D4 Akuntansi',
      'S1 Akuntansi',
      'S1 Psikologi',
      'S1 Teknik Informatika',
    ])
  })

  it('mempertahankan singkatan normal dalam kurung seperti (PGSD)', () => {
    const result = deduplicateMajorNames([
      'S1 Pendidikan Guru Sekolah Dasar (PGSD)',
      'S1 Pendidikan Guru Sekolah Dasar (PGSD)',
    ])
    expect(result).toEqual(['S1 Pendidikan Guru Sekolah Dasar (PGSD)'])
  })
})