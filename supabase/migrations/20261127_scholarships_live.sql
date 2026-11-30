-- Migrasi Tahap 4: Radar Beasiswa Multi-Sumber & Klasterisasi Kriteria
create table if not exists public.scholarships (
  id text primary key,
  canonical_key text unique,
  title text not null,
  provider text not null,
  category text not null check (
    category in (
      'PRESTASI_AKADEMIK',
      'KEPEMIMPINAN_ORGANISASI',
      'BANTUAN_EKONOMI',
      'RISET_KARYA',
      'PERTUKARAN_GLOBAL'
    )
  ),
  funding_type text not null default 'PARSIAL' check (funding_type in ('PENUH', 'PARSIAL', 'TUNJANGAN')),
  min_semester integer not null default 1 check (min_semester between 1 and 8),
  max_semester integer not null default 8 check (max_semester between 1 and 8),
  min_ipk numeric(3, 2) default 0.00,
  allowed_clusters text[] not null default '{}',
  target_audience_label text not null,
  benefits_summary text not null,
  requirements_summary text not null,
  registration_deadline timestamptz null,
  deadline_label text null,
  official_url text not null,
  media_sources jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  last_synced_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_scholarships_active_cat
  on public.scholarships (is_active, category, min_semester, max_semester);

alter table public.scholarships enable row level security;

drop policy if exists "scholarships_select_public" on public.scholarships;
create policy "scholarships_select_public"
  on public.scholarships for select
  to anon, authenticated
  using (is_active = true);