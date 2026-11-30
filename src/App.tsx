import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ProfileProvider } from './lib/profileContext'
import { WorkspaceLayout } from './components/layout/WorkspaceLayout'
import { LandingPage } from './features/landing/LandingPage'

const GuidePage = lazy(() =>
  import('./features/guide/GuidePage').then((m) => ({ default: m.GuidePage })),
)
const OnboardingPage = lazy(() =>
  import('./features/onboarding/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
)
const MethodologyPage = lazy(() =>
  import('./features/methodology/MethodologyPage').then((m) => ({ default: m.MethodologyPage })),
)
const DashboardPage = lazy(() =>
  import('./features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const KrsAdvisorPage = lazy(() =>
  import('./features/krs/KrsAdvisorPage').then((m) => ({ default: m.KrsAdvisorPage })),
)
const RoadmapPage = lazy(() =>
  import('./features/roadmap/RoadmapPage').then((m) => ({ default: m.RoadmapPage })),
)
const CompetitionsPage = lazy(() =>
  import('./features/competitions/CompetitionsPage').then((m) => ({ default: m.CompetitionsPage })),
)
const ScholarshipsPage = lazy(() =>
  import('./features/scholarships/ScholarshipsPage').then((m) => ({ default: m.ScholarshipsPage })),
)
const TeamBoardPage = lazy(() =>
  import('./features/teams/TeamBoardPage').then((m) => ({ default: m.TeamBoardPage })),
)
const CopilotPage = lazy(() =>
  import('./features/copilot/CopilotPage').then((m) => ({ default: m.CopilotPage })),
)

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname])
  return null
}

function RouteFallback() {
  return (
    <div className="flex min-h-[50dvh] items-center justify-center p-6">
      <p className="font-mono-data text-xs text-[var(--forest-700)]">MEMUAT HALAMAN...</p>
    </div>
  )
}

export default function App() {
  return (
    <ProfileProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/panduan" element={<GuidePage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/metodologi" element={<MethodologyPage />} />

            <Route path="/app" element={<WorkspaceLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="krs" element={<KrsAdvisorPage />} />
              <Route path="roadmap" element={<RoadmapPage />} />
              <Route path="lomba" element={<CompetitionsPage />} />
              <Route path="beasiswa" element={<ScholarshipsPage />} />
              <Route path="tim" element={<TeamBoardPage />} />
              <Route path="copilot" element={<CopilotPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ProfileProvider>
  )
}