-- Tahap 1: Skema Katalog Lomba Multi-Sumber & Mesin Anti-Duplikat (Serper.dev + pgvector)
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS public.competitions (
  id TEXT PRIMARY KEY,
  canonical_key TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  organizer TEXT NOT NULL DEFAULT 'Penyelenggara Terlampir',
  tier SMALLINT NOT NULL DEFAULT 3 CHECK (tier IN (1, 2, 3)),
  tier_weight NUMERIC(3, 2) NOT NULL DEFAULT 1.00,
  min_semester SMALLINT NOT NULL DEFAULT 1,
  max_semester SMALLINT NOT NULL DEFAULT 8,
  requires_cross_major BOOLEAN NOT NULL DEFAULT FALSE,
  locked_majors TEXT[] NOT NULL DEFAULT '{}',
  required_roles TEXT[] NOT NULL DEFAULT ARRAY['HACKER', 'RESEARCHER', 'DESIGNER', 'HUSTLER'],
  relevant_tags TEXT[] NOT NULL DEFAULT '{}',
  preferred_styles TEXT[] NOT NULL DEFAULT ARRAY['KINESTETIK', 'VISUAL', 'READING'],
  registration_deadline TIMESTAMPTZ NULL,
  deadline_label TEXT NOT NULL DEFAULT 'Cek tenggat pada poster sumber',
  guidebook_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  guidebook_url TEXT NOT NULL,
  media_sources JSONB NOT NULL DEFAULT '[]'::jsonb,
  embedding VECTOR(768),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Jaga kompatibilitas jika tabel competitions versi awal sudah pernah dibuat sebelumnya
ALTER TABLE public.competitions ADD COLUMN IF NOT EXISTS canonical_key TEXT;
ALTER TABLE public.competitions ADD COLUMN IF NOT EXISTS deadline_label TEXT NOT NULL DEFAULT 'Cek tenggat pada poster sumber';
ALTER TABLE public.competitions ADD COLUMN IF NOT EXISTS media_sources JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.competitions ADD COLUMN IF NOT EXISTS embedding VECTOR(768);
ALTER TABLE public.competitions ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.competitions ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS idx_competitions_canonical_key
  ON public.competitions (canonical_key)
  WHERE canonical_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_competitions_embedding_hnsw
  ON public.competitions
  USING hnsw (embedding vector_cosine_ops);

CREATE INDEX IF NOT EXISTS idx_competitions_active_tier
  ON public.competitions (is_active, tier, last_synced_at DESC);

-- Kebijakan akses: publik boleh membaca lomba aktif, penulisan hanya lewat service_role (GitHub Actions)
ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read active competitions" ON public.competitions;
CREATE POLICY "Public read active competitions"
  ON public.competitions
  FOR SELECT
  USING (is_active = TRUE);

-- RPC Entity Resolution: cari lomba yang sudah ada berdasarkan kemiripan semantik vektor 768-dim
CREATE OR REPLACE FUNCTION public.match_duplicate_competition(
  query_embedding VECTOR(768),
  similarity_threshold DOUBLE PRECISION DEFAULT 0.86
)
RETURNS TABLE (
  id TEXT,
  canonical_key TEXT,
  title TEXT,
  organizer TEXT,
  registration_deadline TIMESTAMPTZ,
  deadline_label TEXT,
  guidebook_url TEXT,
  media_sources JSONB,
  similarity DOUBLE PRECISION
)
LANGUAGE sql
STABLE
AS $$
  SELECT
    c.id::TEXT AS id,
    c.canonical_key,
    c.title,
    c.organizer,
    c.registration_deadline,
    c.deadline_label,
    c.guidebook_url,
    c.media_sources,
    ROUND((1.0 - (c.embedding <=> query_embedding))::NUMERIC, 4)::DOUBLE PRECISION AS similarity
  FROM public.competitions c
  WHERE c.embedding IS NOT NULL
    AND (1.0 - (c.embedding <=> query_embedding)) >= similarity_threshold
  ORDER BY c.embedding <=> query_embedding ASC
  LIMIT 1;
$$;