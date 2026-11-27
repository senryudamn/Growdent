import { describe, expect, it } from 'vitest'
import { generateGoalDrivenRoadmap } from './roadmapGenerator'
import { validateProofLocally } from './proofValidator'
import { DEMO_STUDENT_PROFILE } from './profile'

describe('Fase 3 & Gelombang 2: Goal-Driven Hidden Curriculum (Full BYOC #1-#4) & Proof Validator', () => {
  it('mensintesis seluruh 4 misi (#1-#4) dari kurikulum BYOC Teknik Sipil tanpa kebocoran PCB/ESP32', () => {
    const sipilProfile = {
      ...DEMO_STUDENT_PROFILE,
      study_program: 'S1 Teknik Sipil',
      major_cluster: 'TEKNIK' as const,
      target_output_role: 'HARDWARE_IOT' as const,
      state_vector_st: { c_acad: 58, c_prac: 48, c_comp: 24, c_collab: 40 },
    }

    const res = generateGoalDrivenRoadmap({
      profile: sipilProfile,
      krsContext: {
        programName: 'S1 Teknik Sipil',
        cluster: 'TEKNIK',
        dataSource: 'BYOC_AI',
        passedNames: ['Statika & Mekanika Teknik I'],
        plannedNames: ['Analisis Struktur Statis Tak Tentu'],
        upcomingCourses: [
          {
            code: 'SIP1301',
            name: 'Analisis Struktur Statis Tak Tentu',
            semester: 3,
            tags: ['analisis', 'struktur'],
          },
          {
            code: 'SIP1302',
            name: 'Mekanika Tanah I',
            semester: 3,
            tags: ['mekanika', 'tanah'],
          },
          {
            code: 'SIP1401',
            name: 'Perancangan Struktur Beton Bertulang',
            semester: 4,
            tags: ['beton', 'struktur'],
          },
        ],
        tags: ['analisis', 'struktur', 'tanah', 'beton'],
      },
    })

    expect(res.weakestAxis.axis).toBe('c_comp')
    expect(res.isByocSynthesized).toBe(true)
    expect(res.missions).toHaveLength(4)
    expect(res.missions.every((m) => m.origin === 'KRS_GAP')).toBe(true)
    expect(res.missions[0].title).toContain('SIP1301')
    expect(res.missions[1].title).toContain('SIP1302')
    expect(res.missions[2].title).toContain('SIP1401')

    const joinedTitles = res.missions.map((m) => m.title.toLowerCase()).join(' ')
    expect(joinedTitles).not.toContain('pcb')
    expect(joinedTitles).not.toContain('esp32')
    expect(joinedTitles).not.toContain('multi-sensor')
  })

  it('mencegah misi PCB/ESP32 bocor ke Teknik Sipil meski sebelum impor BYOC', () => {
    const sipilNoByoc = {
      ...DEMO_STUDENT_PROFILE,
      study_program: 'S1 Teknik Sipil',
      major_cluster: 'TEKNIK' as const,
      target_output_role: 'HARDWARE_IOT' as const,
    }
    const res = generateGoalDrivenRoadmap({ profile: sipilNoByoc, krsContext: null })
    const joined = res.missions.map((m) => m.title.toLowerCase()).join(' ')
    expect(joined).not.toContain('pcb')
    expect(joined).not.toContain('multi-sensor')
    expect(joined).toContain('teknik sipil')
  })

  it('menghasilkan misi spesifik peran UI/UX Designer untuk mahasiswa DKV tanpa misi elektronika', () => {
    const dkvProfile = {
      ...DEMO_STUDENT_PROFILE,
      study_program: 'S1 Desain Komunikasi Visual',
      major_cluster: 'HUMANIORA_PENDIDIKAN' as const,
      target_output_role: 'UIUX_CREATIVE' as const,
      state_vector_st: { c_acad: 52, c_prac: 46, c_comp: 30, c_collab: 35 },
    }

    const res = generateGoalDrivenRoadmap({ profile: dkvProfile, krsContext: null })
    expect(res.missions.some((m) => m.title.toLowerCase().includes('figma'))).toBe(true)
    expect(res.missions.some((m) => m.title.toLowerCase().includes('pcb'))).toBe(false)
  })

  it('menolak tautan dummy Google Docs (test-umkm-123), homepage generik, dan refleksi terlalu singkat', () => {
    const dummyDoc = validateProofLocally({
      proofUrl: 'https://docs.google.com/document/d/test-umkm-123',
      proofType: 'GDRIVE',
      reflection:
        'Saya menyusun model arus kas 12 bulan untuk studi kasus UMKM kedai kopi lengkap dengan perhitungan BEP.',
    })
    expect(dummyDoc.ok).toBe(false)

    const rootHost = validateProofLocally({
      proofUrl: 'https://github.com/',
      proofType: 'GITHUB',
      reflection:
        'Saya membangun aplikasi web fullstack dengan validasi input dan unit test vitest.',
    })
    expect(rootHost.ok).toBe(false)

    const shortReflection = validateProofLocally({
      proofUrl: 'https://github.com/senryudamn/Growdent',
      proofType: 'GITHUB',
      reflection: 'sudah selesai',
    })
    expect(shortReflection.ok).toBe(false)

    const validGithub = validateProofLocally({
      proofUrl: 'https://github.com/senryudamn/Growdent',
      proofType: 'GITHUB',
      reflection:
        'Membangun fitur BYOC Smart KRS dan memverifikasi integritas graf DAG 0 siklus memakai 6 unit test Vitest.',
    })
    expect(validGithub.ok).toBe(true)
  })
})