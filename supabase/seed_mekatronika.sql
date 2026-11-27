-- ============================================================================
-- GOLDEN DATASET: S1 PENDIDIKAN TEKNIK MEKATRONIKA UNY (SEMESTER 1 - 8)
-- ============================================================================

INSERT INTO public.courses
  (course_code, course_name, study_program, sks, ideal_semester, theory_sks, practicum_sks, lab_intensity, is_mandatory, is_critical_path, competency_tags)
VALUES
  -- Semester 1
  ('MKT6101', 'Matematika Teknik I', 'Pendidikan Teknik Mekatronika', 3, 1, 3, 0, 0, true, true, ARRAY['matematika','dasar-sains']),
  ('MKT6102', 'Fisika Teknik & Mekanika Dasar', 'Pendidikan Teknik Mekatronika', 3, 1, 2, 1, 1, true, true, ARRAY['fisika','mekanika']),
  ('MKT6103', 'Gambar Teknik & CAD Dasar', 'Pendidikan Teknik Mekatronika', 2, 1, 1, 1, 2, true, false, ARRAY['cad','desain-mekanik']),
  ('MKT6104', 'Pengantar Teknik Mekatronika & K3', 'Pendidikan Teknik Mekatronika', 2, 1, 2, 0, 0, true, false, ARRAY['mekatronika','k3']),

  -- Semester 2
  ('MKT6201', 'Rangkaian Listrik & Elektronika Analog', 'Pendidikan Teknik Mekatronika', 3, 2, 2, 1, 2, true, true, ARRAY['elektronika','rangkaian','alat-ukur']),
  ('MKT6202', 'Matematika Teknik II (Aljabar & Laplace)', 'Pendidikan Teknik Mekatronika', 3, 2, 3, 0, 0, true, true, ARRAY['matematika','kontrol']),
  ('MKT6203', 'Algoritma & Pemrograman C/C++', 'Pendidikan Teknik Mekatronika', 3, 2, 1, 2, 2, true, true, ARRAY['pemrograman','embedded']),
  ('MKT6204', 'Praktikum Bengkel Mekanik & Fabrikasi', 'Pendidikan Teknik Mekatronika', 2, 2, 0, 2, 3, true, false, ARRAY['manufaktur','praktikum']),

  -- Semester 3
  ('MKT6301', 'Elektronika Digital & Sistem Logika', 'Pendidikan Teknik Mekatronika', 3, 3, 2, 1, 2, true, true, ARRAY['digital','pcb']),
  ('MKT6302', 'Sistem Mikrokontroler & Antarmuka Sensor', 'Pendidikan Teknik Mekatronika', 3, 3, 1, 2, 3, true, true, ARRAY['mikrokontroler','sensor','esp32']),
  ('MKT6303', 'Kinematika & Dinamika Mekanisme', 'Pendidikan Teknik Mekatronika', 3, 3, 3, 0, 0, true, false, ARRAY['mekanika','robotika']),
  ('MKT6304', 'Desain PCB & Instrumentasi Pengukuran', 'Pendidikan Teknik Mekatronika', 2, 3, 1, 1, 2, true, false, ARRAY['pcb','instrumentasi','sensor']),

  -- Semester 4
  ('MKT6401', 'Sistem Kendali Otomatis (PID & Pemodelan)', 'Pendidikan Teknik Mekatronika', 3, 4, 2, 1, 2, true, true, ARRAY['kontrol','pid','matlab']),
  ('MKT6402', 'Otomasi Industri & Praktikum PLC', 'Pendidikan Teknik Mekatronika', 3, 4, 1, 2, 3, true, true, ARRAY['plc','otomasi','industri']),
  ('MKT6403', 'Elektronika Daya & Penggerak Aktuator', 'Pendidikan Teknik Mekatronika', 3, 4, 2, 1, 2, true, false, ARRAY['aktuator','motor','daya']),
  ('MKT6404', 'Pneumatik & Hidrolik Industri', 'Pendidikan Teknik Mekatronika', 2, 4, 1, 1, 2, true, false, ARRAY['pneumatik','otomasi']),

  -- Semester 5
  ('MKT6501', 'Sistem Tertanam & Internet of Things (IoT)', 'Pendidikan Teknik Mekatronika', 3, 5, 1, 2, 3, true, true, ARRAY['iot','embedded','cloud']),
  ('MKT6502', 'Robotika & Visi Komputer', 'Pendidikan Teknik Mekatronika', 3, 5, 1, 2, 3, true, true, ARRAY['robotika','ai-ml','computer-vision']),
  ('MKT6503', 'SCADA, HMI & Jaringan Industri', 'Pendidikan Teknik Mekatronika', 3, 5, 1, 2, 2, false, false, ARRAY['plc','scada','industri']),
  ('MKT6504', 'Metodologi Penelitian & Penulisan Ilmiah', 'Pendidikan Teknik Mekatronika', 2, 5, 2, 0, 0, true, true, ARRAY['riset','publikasi','pkm']),

  -- Semester 6
  ('MKT6601', 'Kecerdasan Buatan untuk Sistem Mekatronika', 'Pendidikan Teknik Mekatronika', 3, 6, 2, 1, 2, false, false, ARRAY['ai-ml','embedded','riset']),
  ('MKT6602', 'Proyek Desain Sistem Mekatronika Terpadu', 'Pendidikan Teknik Mekatronika', 4, 6, 1, 3, 3, true, true, ARRAY['capstone','prototipe','kolaborasi']),

  -- Semester 7 & 8
  ('MKT6701', 'Praktik Industri / Rekognisi MBKM & Lomba', 'Pendidikan Teknik Mekatronika', 4, 7, 0, 4, 1, true, true, ARRAY['mbkm','industri','lomba']),
  ('MKT6801', 'Tugas Akhir Skripsi (TAS)', 'Pendidikan Teknik Mekatronika', 6, 8, 2, 4, 1, true, true, ARRAY['skripsi','riset','publikasi'])
ON CONFLICT (course_code) DO NOTHING;

INSERT INTO public.course_prerequisites (course_code, prereq_code, rule_type, min_grade)
VALUES
  -- Relasi ke Semester 2
  ('MKT6201', 'MKT6102', 'HARD', 'C'),
  ('MKT6202', 'MKT6101', 'HARD', 'C'),
  ('MKT6204', 'MKT6103', 'SOFT', 'C'),

  -- Relasi ke Semester 3
  ('MKT6301', 'MKT6201', 'HARD', 'C'),
  ('MKT6302', 'MKT6201', 'HARD', 'C'),
  ('MKT6302', 'MKT6203', 'HARD', 'C'),
  ('MKT6303', 'MKT6102', 'HARD', 'C'),
  ('MKT6304', 'MKT6201', 'HARD', 'C'),
  ('MKT6304', 'MKT6103', 'SOFT', 'C'),

  -- Relasi ke Semester 4
  ('MKT6401', 'MKT6202', 'HARD', 'C'),
  ('MKT6401', 'MKT6201', 'SOFT', 'C'),
  ('MKT6402', 'MKT6301', 'HARD', 'C'),
  ('MKT6403', 'MKT6201', 'HARD', 'C'),
  ('MKT6404', 'MKT6102', 'SOFT', 'C'),

  -- Relasi ke Semester 5
  ('MKT6501', 'MKT6302', 'HARD', 'C'),
  ('MKT6501', 'MKT6304', 'SOFT', 'C'),
  ('MKT6502', 'MKT6302', 'HARD', 'C'),
  ('MKT6502', 'MKT6401', 'HARD', 'C'),
  ('MKT6502', 'MKT6303', 'SOFT', 'C'),
  ('MKT6503', 'MKT6402', 'HARD', 'C'),

  -- Relasi ke Semester 6
  ('MKT6601', 'MKT6203', 'HARD', 'C'),
  ('MKT6601', 'MKT6401', 'SOFT', 'C'),
  ('MKT6602', 'MKT6501', 'HARD', 'C'),
  ('MKT6602', 'MKT6402', 'HARD', 'C'),
  ('MKT6602', 'MKT6403', 'SOFT', 'C'),

  -- Relasi ke Semester 7 & 8
  ('MKT6701', 'MKT6602', 'SOFT', 'C'),
  ('MKT6801', 'MKT6504', 'HARD', 'C'),
  ('MKT6801', 'MKT6602', 'HARD', 'C')
ON CONFLICT (course_code, prereq_code) DO NOTHING;