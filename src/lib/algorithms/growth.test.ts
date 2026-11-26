import { describe, expect, it } from 'vitest'
import {
  computeCompetitionMScore,
  computeSeniorSimilarity,
  computeTeamComplementarity,
  cosineSimilarityBinary,
  type CompetitionItem,
  type SeniorRoadmapProfile,
  type TeamRecruitmentItem,
} from './growth'
import { DEMO_STUDENT_PROFILE } from './profile'

describe('Modul 3, 4 & 5: Cosine Similarity, M_score 3 Klasemen, dan Complementary Team Matching', () => {
  it('menghitung Cosine Similarity biner secara presisi', () => {
    expect(cosineSimilarityBinary(['iot', 'plc'], ['iot', 'plc'])).toBeCloseTo(1, 5)
    expect(cosineSimilarityBinary(['iot'], ['akuntansi'])).toBe(0)
    expect(cosineSimilarityBinary([], ['iot'])).toBe(0)
  })

  it('memilih senior dengan kemiripan lebih tinggi dan menandai rule-based fallback bila skor < 0.35', () => {
    const seniorCocok: SeniorRoadmapProfile = {
      id: 's1',
      persona_label: 'Senior Juara PKM-KC Mekatronika',
      school_background: 'SMA_IPA',
      target_track: 'KOMPETISI',
      graduated_semester: 8,
      completed_tags: ['mikrokontroler', 'sensor', 'iot', 'pcb'],
      achievement_highlight: 'Pendanaan PKM-KC & Finalis GEMASTIK',
      milestones: [
        {
          id: 'm1',
          semester_target: 5,
          title: 'Kalibrasi 10 Sensor Industri',
          skill_gap_label: 'Sensor',
          youtube_query: 'kalibrasi sensor esp32',
          reading_resource_title: 'Datasheet Sensor',
          reading_resource_url: 'https://akademik.uny.ac.id',
          kinesthetic_task: 'Rangkai sensor di ESP32',
          axis_impact: 'c_prac',
          points: 8,
        },
      ],
    }

    const resHigh = computeSeniorSimilarity({
      studentTags: ['mikrokontroler', 'sensor', 'iot'],
      schoolBackground: 'SMA_IPA',
      activeSemester: 4,
      targetTrack: 'KOMPETISI',
      senior: seniorCocok,
    })
    expect(resHigh.score).toBeGreaterThan(0.75)
    expect(resHigh.usedRuleFallback).toBe(false)

    const resLow = computeSeniorSimilarity({
      studentTags: ['sastra'],
      schoolBackground: 'SMA_NON_IPA',
      activeSemester: 1,
      targetTrack: 'RISET',
      senior: seniorCocok,
    })
    expect(resLow.score).toBeLessThan(resHigh.score)
  })

  it('menerapkan Hard Constraint Filter dan memberi prioritas lebih tinggi pada Klasemen 1 Belmawa (1.3x)', () => {
    const baseComp: CompetitionItem = {
      id: 'pkm-kc',
      title: 'PKM Karsa Cipta (Belmawa)',
      organizer: 'Belmawa Kemdiktisaintek',
      tier: 1,
      tier_weight: 1.3,
      min_semester: 1,
      max_semester: 7,
      requires_cross_major: true,
      locked_majors: [],
      required_roles: ['HACKER', 'RESEARCHER', 'DESIGNER', 'HUSTLER'],
      relevant_tags: ['iot', 'mikrokontroler', 'riset'],
      preferred_styles: ['KINESTETIK', 'VISUAL'],
      registration_deadline: '2027-03-15T23:59:00+07:00',
      guidebook_summary: {
        tema: 'Inovasi Teknologi',
        luaran_wajib: 'Purwarupa & Laporan Kemajuan',
        komposisi_tim: '3-5 Mahasiswa Lintas Prodi',
        konversi_sks: 'Mendukung rekognisi SKS sesuai pedoman UNY',
      },
      guidebook_url: 'https://simbelmawa.kemdikbud.go.id',
    }

    const tier3Comp: CompetitionItem = {
      ...baseComp,
      id: 'nasional-1',
      title: 'Hackathon Nasional Komunitas',
      tier: 3,
      tier_weight: 1.0,
      requires_cross_major: false,
    }

    const lockedComp: CompetitionItem = {
      ...baseComp,
      id: 'khusus-hukum',
      locked_majors: ['Ilmu Hukum'],
    }

    const sTier1 = computeCompetitionMScore({
      competition: baseComp,
      profile: DEMO_STUDENT_PROFILE,
      studentRole: 'HACKER',
      studentTags: ['iot', 'mikrokontroler', 'riset'],
      nowIso: '2026-11-27T08:00:00+07:00',
    })
    const sTier3 = computeCompetitionMScore({
      competition: tier3Comp,
      profile: DEMO_STUDENT_PROFILE,
      studentRole: 'HACKER',
      studentTags: ['iot', 'mikrokontroler', 'riset'],
      nowIso: '2026-11-27T08:00:00+07:00',
    })
    const sLocked = computeCompetitionMScore({
      competition: lockedComp,
      profile: DEMO_STUDENT_PROFILE,
      studentRole: 'HACKER',
      studentTags: ['iot'],
      nowIso: '2026-11-27T08:00:00+07:00',
    })

    expect(sTier1.eligible).toBe(true)
    expect(sTier1.mScore).toBeGreaterThan(sTier3.mScore)
    expect(sLocked.eligible).toBe(false)
    expect(sLocked.mScore).toBe(0)
  })

  it('menerapkan prinsip anti-similarity peran pada Complementary Team Matching Board', () => {
    const team: TeamRecruitmentItem = {
      id: 't1',
      competition_id: 'gemastik-2027',
      competition_title: 'GEMASTIK (Puspresnas)',
      team_name: 'Tim Otomasi Pintar UNY',
      creator_major: 'Pendidikan Teknik Mekatronika',
      creator_role: 'HACKER',
      filled_roles: [
        { name: 'Raka', major: 'Pendidikan Teknik Mekatronika', role: 'HACKER', verifiedProofCount: 3 },
      ],
      open_roles: ['DESIGNER', 'RESEARCHER', 'HUSTLER'],
      work_schedule: 'Malam & Akhir Pekan',
      pitch_summary: 'Purwarupa sistem inspeksi cerdas untuk UMKM.',
      status: 'OPEN',
    }

    const designerFit = computeTeamComplementarity({
      team,
      userRole: 'DESIGNER',
      userMajor: 'Desain Komunikasi Visual',
      userSchedule: 'Malam & Akhir Pekan',
      targetCompetitionId: 'gemastik-2027',
    })
    const duplicateHackerFit = computeTeamComplementarity({
      team,
      userRole: 'HACKER',
      userMajor: 'Pendidikan Teknik Mekatronika',
      userSchedule: 'Malam & Akhir Pekan',
      targetCompetitionId: 'gemastik-2027',
    })

    expect(designerFit.compatibilityScore).toBeGreaterThan(duplicateHackerFit.compatibilityScore)
    expect(designerFit.isRecommended).toBe(true)
    expect(duplicateHackerFit.isRecommended).toBe(false)
  })
})