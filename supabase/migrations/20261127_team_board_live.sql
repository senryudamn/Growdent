-- Migrasi Modul 5: Complementary Team Matching Board (Persisten Lintas Perangkat)
create table if not exists public.team_openings (
  id text primary key,
  competition_id text not null,
  competition_title text not null,
  team_name text not null check (char_length(trim(team_name)) >= 3),
  creator_major text not null,
  creator_role text not null check (creator_role in ('HACKER', 'RESEARCHER', 'DESIGNER', 'HUSTLER')),
  filled_roles jsonb not null default '[]'::jsonb,
  open_roles text[] not null default '{}',
  work_schedule text not null check (work_schedule in ('Malam & Akhir Pekan', 'Siang / Sela Kuliah', 'Fleksibel')),
  pitch_summary text not null check (char_length(trim(pitch_summary)) >= 10),
  status text not null default 'OPEN' check (status in ('OPEN', 'FULL')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.team_applications (
  id uuid primary key default gen_random_uuid(),
  team_id text not null references public.team_openings(id) on delete cascade,
  applicant_name text not null check (char_length(trim(applicant_name)) >= 2),
  applicant_major text not null,
  applicant_role text not null check (applicant_role in ('HACKER', 'RESEARCHER', 'DESIGNER', 'HUSTLER')),
  verified_proof_count integer not null default 0 check (verified_proof_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_team_openings_created_at on public.team_openings (created_at desc);
create index if not exists idx_team_applications_team_id on public.team_applications (team_id);

alter table public.team_openings enable row level security;
alter table public.team_applications enable row level security;

-- Kebijakan RLS Pilot UNY: izinkan baca/buat/gabung bagi akun OAuth maupun sesi kalibrasi/demo juri
drop policy if exists "team_openings_select_public" on public.team_openings;
create policy "team_openings_select_public"
  on public.team_openings for select
  to anon, authenticated
  using (true);

drop policy if exists "team_openings_insert_public" on public.team_openings;
create policy "team_openings_insert_public"
  on public.team_openings for insert
  to anon, authenticated
  with check (char_length(trim(team_name)) >= 3 and char_length(trim(pitch_summary)) >= 10);

drop policy if exists "team_openings_update_public" on public.team_openings;
create policy "team_openings_update_public"
  on public.team_openings for update
  to anon, authenticated
  using (true)
  with check (status in ('OPEN', 'FULL'));

drop policy if exists "team_applications_select_public" on public.team_applications;
create policy "team_applications_select_public"
  on public.team_applications for select
  to anon, authenticated
  using (true);

drop policy if exists "team_applications_insert_public" on public.team_applications;
create policy "team_applications_insert_public"
  on public.team_applications for insert
  to anon, authenticated
  with check (char_length(trim(applicant_name)) >= 2);

-- Seed 3 tim awal lintas fakultas UNY (tidak menimpa jika sudah ada)
insert into public.team_openings (
  id, competition_id, competition_title, team_name, creator_major, creator_role,
  filled_roles, open_roles, work_schedule, pitch_summary, status
)
values
  (
    'team-gemastik-iot-uny',
    'gemastik-2027',
    'GEMASTIK (Pagelaran Mahasiswa Nasional TIK)',
    'Tim Piranti Cerdas & Visi UNY',
    'S1 Pendidikan Teknik Mekatronika',
    'HACKER',
    '[
      {"name":"Raka Kanz M.","major":"S1 Pendidikan Teknik Mekatronika","role":"HACKER","verifiedProofCount":3},
      {"name":"Nadia P.","major":"S1 Teknologi Pendidikan","role":"RESEARCHER","verifiedProofCount":2}
    ]'::jsonb,
    array['DESIGNER','HUSTLER'],
    'Malam & Akhir Pekan',
    'Membangun alat bantu pemantauan energi bengkel kampus berbasis ESP32 dan dashboard analitik. Butuh UI/UX Designer dan Pitcher bisnis.',
    'OPEN'
  ),
  (
    'team-pkm-kc-agri',
    'pkm-kc-2027',
    'PKM Karsa Cipta & Karya Inovatif (Belmawa)',
    'Tim PKM-KC Smart Vivarium & Biometrik',
    'S1 Biologi',
    'RESEARCHER',
    '[
      {"name":"Alya Rahma","major":"S1 Biologi","role":"RESEARCHER","verifiedProofCount":2},
      {"name":"Bagas W.","major":"S1 Desain Komunikasi Visual","role":"DESIGNER","verifiedProofCount":2}
    ]'::jsonb,
    array['HACKER','HUSTLER'],
    'Malam & Akhir Pekan',
    'Sistem pemantauan mikroklimat dan penimbangan biometrik satwa otomatis. Butuh Eksekutor Teknis IoT dan Strategis Bisnis untuk analisis biaya.',
    'OPEN'
  ),
  (
    'team-lidm-edutech',
    'lidm-2027',
    'LIDM (Lomba Inovasi Digital Mahasiswa)',
    'Tim LIDM Literasi & Media Interaktif',
    'S1 Manajemen',
    'HUSTLER',
    '[
      {"name":"Dina Larasati","major":"S1 Manajemen","role":"HUSTLER","verifiedProofCount":1}
    ]'::jsonb,
    array['HACKER','DESIGNER','RESEARCHER'],
    'Fleksibel',
    'Media pembelajaran interaktif berbasis web dan storytelling untuk literasi digital pelajar. Terbuka untuk seluruh fakultas UNY.',
    'OPEN'
  )
on conflict (id) do nothing;