import type { MajorCluster } from '../../lib/algorithms/majorCluster'
import type { CourseItem, CoursePrerequisite } from '../../types/growdent'

export const MEKATRONIKA_COURSES: CourseItem[] = [
  { course_code: 'MKT6101', course_name: 'Matematika Teknik I', sks: 3, ideal_semester: 1, theory_sks: 3, practicum_sks: 0, lab_intensity: 0, is_mandatory: true, is_critical_path: true, competency_tags: ['matematika', 'dasar-sains'] },
  { course_code: 'MKT6102', course_name: 'Fisika Teknik & Mekanika Dasar', sks: 3, ideal_semester: 1, theory_sks: 2, practicum_sks: 1, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['fisika', 'mekanika'] },
  { course_code: 'MKT6103', course_name: 'Gambar Teknik & CAD Dasar', sks: 2, ideal_semester: 1, theory_sks: 1, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: false, competency_tags: ['cad', 'desain-mekanik'] },
  { course_code: 'MKT6104', course_name: 'Pengantar Teknik Mekatronika & K3', sks: 2, ideal_semester: 1, theory_sks: 2, practicum_sks: 0, lab_intensity: 0, is_mandatory: true, is_critical_path: false, competency_tags: ['mekatronika', 'k3'] },

  { course_code: 'MKT6201', course_name: 'Rangkaian Listrik & Elektronika Analog', sks: 3, ideal_semester: 2, theory_sks: 2, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: true, competency_tags: ['elektronika', 'rangkaian', 'alat-ukur'] },
  { course_code: 'MKT6202', course_name: 'Matematika Teknik II (Aljabar & Laplace)', sks: 3, ideal_semester: 2, theory_sks: 3, practicum_sks: 0, lab_intensity: 0, is_mandatory: true, is_critical_path: true, competency_tags: ['matematika', 'kontrol'] },
  { course_code: 'MKT6203', course_name: 'Algoritma & Pemrograman C/C++', sks: 3, ideal_semester: 2, theory_sks: 1, practicum_sks: 2, lab_intensity: 2, is_mandatory: true, is_critical_path: true, competency_tags: ['pemrograman', 'embedded'] },
  { course_code: 'MKT6204', course_name: 'Praktikum Bengkel Mekanik & Fabrikasi', sks: 2, ideal_semester: 2, theory_sks: 0, practicum_sks: 2, lab_intensity: 3, is_mandatory: true, is_critical_path: false, competency_tags: ['manufaktur', 'praktikum'] },

  { course_code: 'MKT6301', course_name: 'Elektronika Digital & Sistem Logika', sks: 3, ideal_semester: 3, theory_sks: 2, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: true, competency_tags: ['digital', 'pcb'] },
  { course_code: 'MKT6302', course_name: 'Sistem Mikrokontroler & Antarmuka Sensor', sks: 3, ideal_semester: 3, theory_sks: 1, practicum_sks: 2, lab_intensity: 3, is_mandatory: true, is_critical_path: true, competency_tags: ['mikrokontroler', 'sensor', 'esp32'] },
  { course_code: 'MKT6303', course_name: 'Kinematika & Dinamika Mekanisme', sks: 3, ideal_semester: 3, theory_sks: 3, practicum_sks: 0, lab_intensity: 0, is_mandatory: true, is_critical_path: false, competency_tags: ['mekanika', 'robotika'] },
  { course_code: 'MKT6304', course_name: 'Desain PCB & Instrumentasi Pengukuran', sks: 2, ideal_semester: 3, theory_sks: 1, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: false, competency_tags: ['pcb', 'instrumentasi', 'sensor'] },

  { course_code: 'MKT6401', course_name: 'Sistem Kendali Otomatis (PID & Pemodelan)', sks: 3, ideal_semester: 4, theory_sks: 2, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: true, competency_tags: ['kontrol', 'pid', 'matlab'] },
  { course_code: 'MKT6402', course_name: 'Otomasi Industri & Praktikum PLC', sks: 3, ideal_semester: 4, theory_sks: 1, practicum_sks: 2, lab_intensity: 3, is_mandatory: true, is_critical_path: true, competency_tags: ['plc', 'otomasi', 'industri'] },
  { course_code: 'MKT6403', course_name: 'Elektronika Daya & Penggerak Aktuator', sks: 3, ideal_semester: 4, theory_sks: 2, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: false, competency_tags: ['aktuator', 'motor', 'daya'] },
  { course_code: 'MKT6404', course_name: 'Pneumatik & Hidrolik Industri', sks: 2, ideal_semester: 4, theory_sks: 1, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: false, competency_tags: ['pneumatik', 'otomasi'] },

  { course_code: 'MKT6501', course_name: 'Sistem Tertanam & Internet of Things (IoT)', sks: 3, ideal_semester: 5, theory_sks: 1, practicum_sks: 2, lab_intensity: 3, is_mandatory: true, is_critical_path: true, competency_tags: ['iot', 'embedded', 'cloud'] },
  { course_code: 'MKT6502', course_name: 'Robotika & Visi Komputer', sks: 3, ideal_semester: 5, theory_sks: 1, practicum_sks: 2, lab_intensity: 3, is_mandatory: true, is_critical_path: true, competency_tags: ['robotika', 'ai-ml', 'computer-vision'] },
  { course_code: 'MKT6503', course_name: 'SCADA, HMI & Jaringan Industri', sks: 3, ideal_semester: 5, theory_sks: 1, practicum_sks: 2, lab_intensity: 2, is_mandatory: false, is_critical_path: false, competency_tags: ['plc', 'scada', 'industri'] },
  { course_code: 'MKT6504', course_name: 'Metodologi Penelitian & Penulisan Ilmiah', sks: 2, ideal_semester: 5, theory_sks: 2, practicum_sks: 0, lab_intensity: 0, is_mandatory: true, is_critical_path: true, competency_tags: ['riset', 'publikasi', 'pkm'] },

  { course_code: 'MKT6601', course_name: 'Kecerdasan Buatan untuk Sistem Mekatronika', sks: 3, ideal_semester: 6, theory_sks: 2, practicum_sks: 1, lab_intensity: 2, is_mandatory: false, is_critical_path: false, competency_tags: ['ai-ml', 'embedded', 'riset'] },
  { course_code: 'MKT6602', course_name: 'Proyek Desain Sistem Mekatronika Terpadu', sks: 4, ideal_semester: 6, theory_sks: 1, practicum_sks: 3, lab_intensity: 3, is_mandatory: true, is_critical_path: true, competency_tags: ['capstone', 'prototipe', 'kolaborasi'] },

  { course_code: 'MKT6701', course_name: 'Praktik Industri / Rekognisi MBKM & Lomba', sks: 4, ideal_semester: 7, theory_sks: 0, practicum_sks: 4, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['mbkm', 'industri', 'lomba'] },
  { course_code: 'MKT6801', course_name: 'Tugas Akhir Skripsi (TAS)', sks: 6, ideal_semester: 8, theory_sks: 2, practicum_sks: 4, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['skripsi', 'riset', 'publikasi'] },
]

export const MEKATRONIKA_PREREQUISITES: CoursePrerequisite[] = [
  { course_code: 'MKT6201', prereq_code: 'MKT6102', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6202', prereq_code: 'MKT6101', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6204', prereq_code: 'MKT6103', rule_type: 'SOFT', min_grade: 'C' },

  { course_code: 'MKT6301', prereq_code: 'MKT6201', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6302', prereq_code: 'MKT6201', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6302', prereq_code: 'MKT6203', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6303', prereq_code: 'MKT6102', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6304', prereq_code: 'MKT6201', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6304', prereq_code: 'MKT6103', rule_type: 'SOFT', min_grade: 'C' },

  { course_code: 'MKT6401', prereq_code: 'MKT6202', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6401', prereq_code: 'MKT6201', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'MKT6402', prereq_code: 'MKT6301', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6403', prereq_code: 'MKT6201', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6404', prereq_code: 'MKT6102', rule_type: 'SOFT', min_grade: 'C' },

  { course_code: 'MKT6501', prereq_code: 'MKT6302', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6501', prereq_code: 'MKT6304', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'MKT6502', prereq_code: 'MKT6302', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6502', prereq_code: 'MKT6401', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6502', prereq_code: 'MKT6303', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'MKT6503', prereq_code: 'MKT6402', rule_type: 'HARD', min_grade: 'C' },

  { course_code: 'MKT6601', prereq_code: 'MKT6203', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6601', prereq_code: 'MKT6401', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'MKT6602', prereq_code: 'MKT6501', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6602', prereq_code: 'MKT6402', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6602', prereq_code: 'MKT6403', rule_type: 'SOFT', min_grade: 'C' },

  { course_code: 'MKT6701', prereq_code: 'MKT6602', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'MKT6801', prereq_code: 'MKT6504', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MKT6801', prereq_code: 'MKT6602', rule_type: 'HARD', min_grade: 'C' },
]

export const EKONOMI_BISNIS_COURSES: CourseItem[] = [
  { course_code: 'MNJ6101', course_name: 'Pengantar Manajemen & Bisnis', sks: 3, ideal_semester: 1, theory_sks: 3, practicum_sks: 0, lab_intensity: 0, is_mandatory: true, is_critical_path: true, competency_tags: ['manajemen', 'bisnis'] },
  { course_code: 'MNJ6102', course_name: 'Pengantar Akuntansi', sks: 3, ideal_semester: 1, theory_sks: 2, practicum_sks: 1, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['akuntansi', 'keuangan'] },
  { course_code: 'MNJ6103', course_name: 'Matematika Ekonomi & Bisnis', sks: 3, ideal_semester: 1, theory_sks: 3, practicum_sks: 0, lab_intensity: 0, is_mandatory: true, is_critical_path: true, competency_tags: ['matematika', 'kuantitatif'] },
  { course_code: 'MNJ6104', course_name: 'Pengantar Ekonomi Mikro', sks: 2, ideal_semester: 1, theory_sks: 2, practicum_sks: 0, lab_intensity: 0, is_mandatory: true, is_critical_path: false, competency_tags: ['ekonomi', 'pasar'] },

  { course_code: 'MNJ6201', course_name: 'Statistika Bisnis & Probabilitas', sks: 3, ideal_semester: 2, theory_sks: 2, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: true, competency_tags: ['statistika', 'analisis-data', 'riset'] },
  { course_code: 'MNJ6202', course_name: 'Akuntansi Biaya & Manajemen', sks: 3, ideal_semester: 2, theory_sks: 2, practicum_sks: 1, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['akuntansi', 'keuangan', 'hpp'] },
  { course_code: 'MNJ6203', course_name: 'Pengantar Ekonomi Makro', sks: 2, ideal_semester: 2, theory_sks: 2, practicum_sks: 0, lab_intensity: 0, is_mandatory: true, is_critical_path: false, competency_tags: ['ekonomi', 'kebijakan'] },
  { course_code: 'MNJ6204', course_name: 'Perilaku Organisasi & Komunikasi Bisnis', sks: 3, ideal_semester: 2, theory_sks: 2, practicum_sks: 1, lab_intensity: 1, is_mandatory: true, is_critical_path: false, competency_tags: ['manajemen', 'kolaborasi', 'pitching'] },

  { course_code: 'MNJ6301', course_name: 'Manajemen Keuangan Dasar', sks: 3, ideal_semester: 3, theory_sks: 2, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: true, competency_tags: ['keuangan', 'business-case', 'valuasi'] },
  { course_code: 'MNJ6302', course_name: 'Manajemen Pemasaran', sks: 3, ideal_semester: 3, theory_sks: 2, practicum_sks: 1, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['pemasaran', 'bisnis', 'brand'] },
  { course_code: 'MNJ6303', course_name: 'Manajemen Operasional & Rantai Pasok', sks: 3, ideal_semester: 3, theory_sks: 2, practicum_sks: 1, lab_intensity: 1, is_mandatory: true, is_critical_path: false, competency_tags: ['operasional', 'manajemen'] },
  { course_code: 'MNJ6304', course_name: 'Praktikum Spreadsheet & Pemodelan Bisnis', sks: 2, ideal_semester: 3, theory_sks: 0, practicum_sks: 2, lab_intensity: 3, is_mandatory: true, is_critical_path: false, competency_tags: ['keuangan', 'analisis-data', 'businessplan'] },

  { course_code: 'MNJ6401', course_name: 'Manajemen Keuangan Lanjutan & Valuasi', sks: 3, ideal_semester: 4, theory_sks: 2, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: true, competency_tags: ['keuangan', 'investasi', 'business-case'] },
  { course_code: 'MNJ6402', course_name: 'Riset Pemasaran & Perilaku Konsumen', sks: 3, ideal_semester: 4, theory_sks: 1, practicum_sks: 2, lab_intensity: 3, is_mandatory: true, is_critical_path: true, competency_tags: ['riset', 'pemasaran', 'survei'] },
  { course_code: 'MNJ6403', course_name: 'Manajemen Sumber Daya Manusia', sks: 3, ideal_semester: 4, theory_sks: 3, practicum_sks: 0, lab_intensity: 0, is_mandatory: true, is_critical_path: false, competency_tags: ['sdm', 'organisasi'] },
  { course_code: 'MNJ6404', course_name: 'Kewirausahaan & Inkubasi Bisnis (P2MW)', sks: 3, ideal_semester: 4, theory_sks: 1, practicum_sks: 2, lab_intensity: 3, is_mandatory: true, is_critical_path: false, competency_tags: ['wirausaha', 'businessplan', 'p2mw'] },

  { course_code: 'MNJ6501', course_name: 'Analisis Kasus Bisnis & Strategi Korporat', sks: 3, ideal_semester: 5, theory_sks: 1, practicum_sks: 2, lab_intensity: 3, is_mandatory: true, is_critical_path: true, competency_tags: ['business-case', 'strategi', 'manajemen'] },
  { course_code: 'MNJ6502', course_name: 'Bisnis Digital & Analitik Data Pasar', sks: 3, ideal_semester: 5, theory_sks: 1, practicum_sks: 2, lab_intensity: 2, is_mandatory: false, is_critical_path: false, competency_tags: ['bisnis-digital', 'analisis-data', 'kolaborasi'] },
  { course_code: 'MNJ6503', course_name: 'Studi Kelayakan Bisnis', sks: 3, ideal_semester: 5, theory_sks: 2, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: true, competency_tags: ['businessplan', 'keuangan', 'wirausaha'] },
  { course_code: 'MNJ6504', course_name: 'Metodologi Penelitian Bisnis', sks: 3, ideal_semester: 5, theory_sks: 2, practicum_sks: 1, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['riset', 'publikasi', 'pkm'] },

  { course_code: 'MNJ6601', course_name: 'Manajemen Risiko & Portofolio Investasi', sks: 3, ideal_semester: 6, theory_sks: 2, practicum_sks: 1, lab_intensity: 2, is_mandatory: false, is_critical_path: false, competency_tags: ['keuangan', 'investasi', 'risiko'] },
  { course_code: 'MNJ6602', course_name: 'Proyek Konsultasi UMKM & Simulasi Bisnis', sks: 4, ideal_semester: 6, theory_sks: 1, practicum_sks: 3, lab_intensity: 3, is_mandatory: true, is_critical_path: true, competency_tags: ['capstone', 'wirausaha', 'kolaborasi'] },

  { course_code: 'MNJ6701', course_name: 'Magang Industri / Rekognisi P2MW & Lomba', sks: 4, ideal_semester: 7, theory_sks: 0, practicum_sks: 4, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['mbkm', 'industri', 'lomba'] },
  { course_code: 'MNJ6801', course_name: 'Tugas Akhir Skripsi (TAS)', sks: 6, ideal_semester: 8, theory_sks: 2, practicum_sks: 4, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['skripsi', 'riset', 'publikasi'] },
]

export const EKONOMI_BISNIS_PREREQUISITES: CoursePrerequisite[] = [
  { course_code: 'MNJ6201', prereq_code: 'MNJ6103', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6202', prereq_code: 'MNJ6102', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6203', prereq_code: 'MNJ6104', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'MNJ6204', prereq_code: 'MNJ6101', rule_type: 'HARD', min_grade: 'C' },

  { course_code: 'MNJ6301', prereq_code: 'MNJ6202', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6301', prereq_code: 'MNJ6103', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'MNJ6302', prereq_code: 'MNJ6101', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6302', prereq_code: 'MNJ6204', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'MNJ6303', prereq_code: 'MNJ6201', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6304', prereq_code: 'MNJ6201', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6304', prereq_code: 'MNJ6102', rule_type: 'SOFT', min_grade: 'C' },

  { course_code: 'MNJ6401', prereq_code: 'MNJ6301', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6402', prereq_code: 'MNJ6302', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6402', prereq_code: 'MNJ6201', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6403', prereq_code: 'MNJ6204', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6404', prereq_code: 'MNJ6302', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'MNJ6404', prereq_code: 'MNJ6304', rule_type: 'SOFT', min_grade: 'C' },

  { course_code: 'MNJ6501', prereq_code: 'MNJ6401', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6501', prereq_code: 'MNJ6302', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6502', prereq_code: 'MNJ6402', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6502', prereq_code: 'MNJ6304', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'MNJ6503', prereq_code: 'MNJ6301', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6503', prereq_code: 'MNJ6303', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'MNJ6504', prereq_code: 'MNJ6201', rule_type: 'HARD', min_grade: 'C' },

  { course_code: 'MNJ6601', prereq_code: 'MNJ6401', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6602', prereq_code: 'MNJ6501', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6602', prereq_code: 'MNJ6503', rule_type: 'HARD', min_grade: 'C' },

  { course_code: 'MNJ6701', prereq_code: 'MNJ6602', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'MNJ6801', prereq_code: 'MNJ6504', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'MNJ6801', prereq_code: 'MNJ6602', rule_type: 'HARD', min_grade: 'C' },
]

export const HUMANIORA_PENDIDIKAN_COURSES: CourseItem[] = [
  { course_code: 'HUM6101', course_name: 'Pengantar Ilmu Humaniora & Kebudayaan', sks: 3, ideal_semester: 1, theory_sks: 3, practicum_sks: 0, lab_intensity: 0, is_mandatory: true, is_critical_path: true, competency_tags: ['humaniora', 'budaya'] },
  { course_code: 'HUM6102', course_name: 'Penulisan Akademik & Literasi Kritis', sks: 3, ideal_semester: 1, theory_sks: 2, practicum_sks: 1, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['essay', 'literasi', 'penulisan'] },
  { course_code: 'HUM6103', course_name: 'Filsafat Ilmu & Logika Penalaran', sks: 2, ideal_semester: 1, theory_sks: 2, practicum_sks: 0, lab_intensity: 0, is_mandatory: true, is_critical_path: true, competency_tags: ['logika', 'riset'] },
  { course_code: 'HUM6104', course_name: 'Pengantar Sosiologi & Komunikasi', sks: 2, ideal_semester: 1, theory_sks: 2, practicum_sks: 0, lab_intensity: 0, is_mandatory: true, is_critical_path: false, competency_tags: ['sosial', 'komunikasi'] },

  { course_code: 'HUM6201', course_name: 'Kajian Teks, Bahasa & Wacana Dasar', sks: 3, ideal_semester: 2, theory_sks: 2, practicum_sks: 1, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['bahasa', 'sastra', 'wacana'] },
  { course_code: 'HUM6202', course_name: 'Retorika, Presentasi & Komunikasi Publik', sks: 2, ideal_semester: 2, theory_sks: 1, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: false, competency_tags: ['komunikasi', 'presentasi'] },
  { course_code: 'HUM6203', course_name: 'Literasi Data & Statistika Sosial Dasar', sks: 3, ideal_semester: 2, theory_sks: 2, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: true, competency_tags: ['statistika', 'riset', 'analisis-data'] },
  { course_code: 'HUM6204', course_name: 'Dasar Desain Visual & Media Digital', sks: 3, ideal_semester: 2, theory_sks: 1, practicum_sks: 2, lab_intensity: 2, is_mandatory: true, is_critical_path: false, competency_tags: ['desain', 'kreatif', 'media'] },

  { course_code: 'HUM6301', course_name: 'Analisis Wacana Kritis & Semiotika', sks: 3, ideal_semester: 3, theory_sks: 2, practicum_sks: 1, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['wacana', 'riset', 'sastra'] },
  { course_code: 'HUM6302', course_name: 'Penulisan Esai Ilmiah & Artikel Populer', sks: 3, ideal_semester: 3, theory_sks: 1, practicum_sks: 2, lab_intensity: 2, is_mandatory: true, is_critical_path: true, competency_tags: ['essay', 'lkti', 'publikasi'] },
  { course_code: 'HUM6303', course_name: 'Psikologi Sosial & Dinamika Masyarakat', sks: 3, ideal_semester: 3, theory_sks: 3, practicum_sks: 0, lab_intensity: 0, is_mandatory: true, is_critical_path: false, competency_tags: ['sosial', 'pendidikan'] },
  { course_code: 'HUM6304', course_name: 'Praktik Produksi Konten & Storytelling Digital', sks: 3, ideal_semester: 3, theory_sks: 1, practicum_sks: 2, lab_intensity: 3, is_mandatory: true, is_critical_path: false, competency_tags: ['video', 'kreatif', 'storytelling'] },

  { course_code: 'HUM6401', course_name: 'Metodologi Penelitian Kualitatif & Etnografi', sks: 3, ideal_semester: 4, theory_sks: 2, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: true, competency_tags: ['riset', 'kualitatif', 'pkm'] },
  { course_code: 'HUM6402', course_name: 'Metodologi Penelitian Kuantitatif & Survei', sks: 3, ideal_semester: 4, theory_sks: 2, practicum_sks: 1, lab_intensity: 2, is_mandatory: true, is_critical_path: true, competency_tags: ['riset', 'survei', 'statistika'] },
  { course_code: 'HUM6403', course_name: 'Kajian Media, Budaya Populer & Inovasi Sosial', sks: 3, ideal_semester: 4, theory_sks: 2, practicum_sks: 1, lab_intensity: 1, is_mandatory: true, is_critical_path: false, competency_tags: ['media', 'budaya', 'sosial'] },
  { course_code: 'HUM6404', course_name: 'Desain Program Edukasi & Pengabdian Masyarakat', sks: 3, ideal_semester: 4, theory_sks: 1, practicum_sks: 2, lab_intensity: 3, is_mandatory: true, is_critical_path: false, competency_tags: ['pendidikan', 'pkm', 'kolaborasi'] },

  { course_code: 'HUM6501', course_name: 'Seminar Gagasan Ilmiah, LKTI & PKM-RSH', sks: 3, ideal_semester: 5, theory_sks: 1, practicum_sks: 2, lab_intensity: 2, is_mandatory: true, is_critical_path: true, competency_tags: ['lkti', 'pkm', 'riset'] },
  { course_code: 'HUM6502', course_name: 'Produksi Media Inovasi Digital (Persiapan LIDM)', sks: 3, ideal_semester: 5, theory_sks: 1, practicum_sks: 2, lab_intensity: 3, is_mandatory: false, is_critical_path: false, competency_tags: ['lidm', 'video', 'pendidikan', 'kreatif'] },
  { course_code: 'HUM6503', course_name: 'Penyuntingan Naskah & Publikasi Jurnal', sks: 2, ideal_semester: 5, theory_sks: 1, practicum_sks: 1, lab_intensity: 1, is_mandatory: false, is_critical_path: false, competency_tags: ['publikasi', 'essay'] },
  { course_code: 'HUM6504', course_name: 'Rancangan Proposal Penelitian', sks: 3, ideal_semester: 5, theory_sks: 2, practicum_sks: 1, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['riset', 'skripsi', 'publikasi'] },

  { course_code: 'HUM6601', course_name: 'Analisis Kebijakan Publik & Advokasi Sosial', sks: 3, ideal_semester: 6, theory_sks: 2, practicum_sks: 1, lab_intensity: 1, is_mandatory: false, is_critical_path: false, competency_tags: ['kebijakan', 'sosial', 'riset'] },
  { course_code: 'HUM6602', course_name: 'Proyek Kolaborasi Riset & Karya Kreatif Lintas Prodi', sks: 4, ideal_semester: 6, theory_sks: 1, practicum_sks: 3, lab_intensity: 3, is_mandatory: true, is_critical_path: true, competency_tags: ['capstone', 'kolaborasi', 'kreatif'] },

  { course_code: 'HUM6701', course_name: 'Praktik Lapangan / KKN / Rekognisi Lomba & MBKM', sks: 4, ideal_semester: 7, theory_sks: 0, practicum_sks: 4, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['mbkm', 'pendidikan', 'lomba'] },
  { course_code: 'HUM6801', course_name: 'Tugas Akhir Skripsi (TAS)', sks: 6, ideal_semester: 8, theory_sks: 2, practicum_sks: 4, lab_intensity: 1, is_mandatory: true, is_critical_path: true, competency_tags: ['skripsi', 'riset', 'publikasi'] },
]

export const HUMANIORA_PENDIDIKAN_PREREQUISITES: CoursePrerequisite[] = [
  { course_code: 'HUM6201', prereq_code: 'HUM6101', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6202', prereq_code: 'HUM6102', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6203', prereq_code: 'HUM6103', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6204', prereq_code: 'HUM6104', rule_type: 'SOFT', min_grade: 'C' },

  { course_code: 'HUM6301', prereq_code: 'HUM6201', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6302', prereq_code: 'HUM6102', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6302', prereq_code: 'HUM6202', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'HUM6303', prereq_code: 'HUM6104', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6304', prereq_code: 'HUM6204', rule_type: 'HARD', min_grade: 'C' },

  { course_code: 'HUM6401', prereq_code: 'HUM6301', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6401', prereq_code: 'HUM6203', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'HUM6402', prereq_code: 'HUM6203', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6403', prereq_code: 'HUM6303', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6403', prereq_code: 'HUM6301', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'HUM6404', prereq_code: 'HUM6202', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'HUM6404', prereq_code: 'HUM6304', rule_type: 'SOFT', min_grade: 'C' },

  { course_code: 'HUM6501', prereq_code: 'HUM6401', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6501', prereq_code: 'HUM6302', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6502', prereq_code: 'HUM6304', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6502', prereq_code: 'HUM6404', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'HUM6503', prereq_code: 'HUM6302', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6504', prereq_code: 'HUM6401', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6504', prereq_code: 'HUM6402', rule_type: 'SOFT', min_grade: 'C' },

  { course_code: 'HUM6601', prereq_code: 'HUM6403', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6602', prereq_code: 'HUM6501', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6602', prereq_code: 'HUM6502', rule_type: 'SOFT', min_grade: 'C' },

  { course_code: 'HUM6701', prereq_code: 'HUM6602', rule_type: 'SOFT', min_grade: 'C' },
  { course_code: 'HUM6801', prereq_code: 'HUM6504', rule_type: 'HARD', min_grade: 'C' },
  { course_code: 'HUM6801', prereq_code: 'HUM6602', rule_type: 'HARD', min_grade: 'C' },
]

export interface CurriculumDatasetBundle {
  courses: CourseItem[]
  prerequisites: CoursePrerequisite[]
  datasetLabel: string
  defaultSelectedCode: string
  workloadLabel: string
  heavyBadgeLabel: string
}

export function getCurriculumDatasetForCluster(cluster: MajorCluster): CurriculumDatasetBundle {
  if (cluster === 'EKONOMI_BISNIS') {
    return {
      courses: EKONOMI_BISNIS_COURSES,
      prerequisites: EKONOMI_BISNIS_PREREQUISITES,
      datasetLabel: 'Kurikulum Adaptif Ekonomi & Bisnis',
      defaultSelectedCode: 'MNJ6301',
      workloadLabel: 'BEBAN PRAKTIK & STUDI KASUS',
      heavyBadgeLabel: 'Proyek Berat',
    }
  }
  if (cluster === 'HUMANIORA_PENDIDIKAN') {
    return {
      courses: HUMANIORA_PENDIDIKAN_COURSES,
      prerequisites: HUMANIORA_PENDIDIKAN_PREREQUISITES,
      datasetLabel: 'Kurikulum Adaptif Humaniora & Pendidikan',
      defaultSelectedCode: 'HUM6302',
      workloadLabel: 'BEBAN PRAKTIK & PRODUKSI KARYA',
      heavyBadgeLabel: 'Proyek Berat',
    }
  }
  return {
    courses: MEKATRONIKA_COURSES,
    prerequisites: MEKATRONIKA_PREREQUISITES,
    datasetLabel: 'Golden Dataset Mekatronika UNY',
    defaultSelectedCode: 'MKT6501',
    workloadLabel: 'BEBAN PRAKTIKUM LAB',
    heavyBadgeLabel: 'Lab Berat',
  }
}

export function getDefaultPassedCoursesForSemester(
  activeSemester: number,
  courses: CourseItem[] = MEKATRONIKA_COURSES,
): string[] {
  return courses
    .filter((c) => c.ideal_semester < activeSemester)
    .map((c) => c.course_code)
}