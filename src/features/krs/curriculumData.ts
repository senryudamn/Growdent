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

export function getDefaultPassedCoursesForSemester(activeSemester: number): string[] {
  return MEKATRONIKA_COURSES.filter((c) => c.ideal_semester < activeSemester).map(
    (c) => c.course_code,
  )
}