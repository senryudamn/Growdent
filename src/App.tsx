import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom'
import { ProfileProvider } from './lib/profileContext'
import { WorkspaceLayout } from './components/layout/WorkspaceLayout'
import { LandingPage } from './features/landing/LandingPage'
import { OnboardingPage } from './features/onboarding/OnboardingPage'
import { DashboardPage } from './features/dashboard/DashboardPage'

function StagePlaceholder({
  stage,
  title,
  description,
}: {
  stage: string
  title: string
  description: string
}) {
  return (
    <div className="ledger-panel p-6 sm:p-8">
      <p className="font-mono-data text-xs font-semibold text-[var(--ochre-ink)]">
        SIAP DIIMPLEMENTASIKAN PADA {stage}
      </p>
      <h1 className="mt-2 text-2xl font-bold text-[var(--ink-primary)]">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm text-[var(--ink-secondary)]">{description}</p>
      <div className="mt-5">
        <Link
          to="/app"
          className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--border-strong)] bg-white px-4 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
        >
          Kembali ke Ikhtisar Vektor St
        </Link>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <ProfileProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route
            path="/metodologi"
            element={
              <div className="min-h-dvh bg-[var(--bg-canvas)] p-6">
                <div className="mx-auto max-w-4xl">
                  <StagePlaceholder
                    stage="TAHAP 6"
                    title="Metodologi Algoritma, Sumber PDF UNY & Hasil Validasi"
                    description="Halaman transparansi rumus DAG O(V+E), Weighted Cosine Similarity, M_score 3 klasemen, Hybrid RAG pgvector + BM25, dan hasil uji empiris mahasiswa UNY."
                  />
                </div>
              </div>
            }
          />

          <Route path="/app" element={<WorkspaceLayout />}>
            <Route index element={<DashboardPage />} />
            <Route
              path="krs"
              element={
                <StagePlaceholder
                  stage="TAHAP 3"
                  title="Modul 2: Smart KRS Advisor & DAG Visualizer"
                  description="Mesin DAG O(V+E) dengan data kurikulum riil Pendidikan Teknik Mekatronika UNY, deteksi prasyarat keras/lunak, peringatan beban praktikum, dan ekspor Google Calendar."
                />
              }
            />
            <Route
              path="roadmap"
              element={
                <StagePlaceholder
                  stage="TAHAP 5"
                  title="Modul 3: Hidden Curriculum & Proof-of-Growth Roadmap"
                  description="Reverse-Growth Pathfinding berbasis senior, kurasi video YouTube API v3, modul PDF, dan unggahan bukti capaian untuk menaikkan vektor St."
                />
              }
            />
            <Route
              path="lomba"
              element={
                <StagePlaceholder
                  stage="TAHAP 5"
                  title="Modul 4: Radar Lomba 3 Klasemen & Linjur Matchmaker"
                  description="Katalog kompetisi Belmawa (1.3x), Internasional (1.2x), Nasional (1.0x), perhitungan M_score, filter syarat keras, dan sync Google Calendar."
                />
              }
            />
            <Route
              path="tim"
              element={
                <StagePlaceholder
                  stage="TAHAP 5"
                  title="Modul 5: Complementary Team Matching Board"
                  description="Papan rekrutmen tim lintas fakultas dengan pencocokan anti-similarity pada 4 peran (Hacker, Researcher, Designer, Hustler)."
                />
              }
            />
            <Route
              path="copilot"
              element={
                <StagePlaceholder
                  stage="TAHAP 4"
                  title="Modul 6: AI Campus Copilot & Escalation Gate"
                  description="Tanya-jawab Hybrid RAG bersitasi halaman langsung dari dokumen resmi akademik.uny.ac.id dengan pemicu draf tiket DPA otomatis di bawah skor 0.70."
                />
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ProfileProvider>
  )
}