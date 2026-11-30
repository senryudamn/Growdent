-- Penyesuaian kolom terbaru pada tabel public.profiles (Asal Kampus & Tes Pemetaan Awal)
alter table public.profiles
  add column if not exists university text,
  add column if not exists major_cluster text,
  add column if not exists target_output_role text,
  add column if not exists diagnostic_summary jsonb;

-- (Opsional) Index ringan bila nanti ingin filter analitik / komunitas per kampus
create index if not exists idx_profiles_university
  on public.profiles (university);

-- Muat ulang cache skema API Supabase (PostgREST) agar kolom baru langsung terbaca
notify pgrst, 'reload schema';