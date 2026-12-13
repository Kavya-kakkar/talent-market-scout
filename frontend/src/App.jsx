import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { LoadingSkeleton } from './components/LoadingSkeleton.jsx'
import { ProfileProvider, useProfile } from './context/ProfileContext.jsx'
import AppLayout from './layouts/AppLayout.jsx'

const LoginPage = lazy(() => import('./pages/LoginPage.jsx'))
const OverviewDashboardPage = lazy(() => import('./pages/OverviewDashboardPage.jsx'))
const NewMarketSearchPage = lazy(() => import('./pages/NewMarketSearchPage.jsx'))
const ClarificationPage = lazy(() => import('./pages/ClarificationPage.jsx'))
const WorkflowExecutionPage = lazy(() => import('./pages/WorkflowExecutionPage.jsx'))
const MarketIntelligenceReportPage = lazy(() => import('./pages/MarketIntelligenceReportPage.jsx'))
const MarketReportsPage = lazy(() => import('./pages/MarketReportsPage.jsx'))
const SkillsIntelligencePage = lazy(() => import('./pages/SkillsIntelligencePage.jsx'))
const SalaryInsightsPage = lazy(() => import('./pages/SalaryInsightsPage.jsx'))
const ProfilePage = lazy(() => import('./pages/ProfilePage.jsx'))
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'))
const HelpPage = lazy(() => import('./pages/HelpPage.jsx'))

function PageFallback() {
  return (
    <div className="max-w-[1120px] mx-auto">
      <LoadingSkeleton cards={4} />
    </div>
  )
}

function ProtectedShell() {
  const { authenticated, loading } = useProfile()
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-screen bg-light-surface-variant p-gutter-xl">
        <PageFallback />
      </div>
    )
  }

  if (!authenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return (
    <AppLayout>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<OverviewDashboardPage />} />
          <Route path="/search" element={<NewMarketSearchPage />} />
          <Route path="/clarification/:threadId" element={<ClarificationPage />} />
          <Route path="/workflow" element={<WorkflowExecutionPage />} />
          <Route path="/workflow/:threadId" element={<WorkflowExecutionPage />} />
          <Route path="/reports" element={<MarketReportsPage />} />
          <Route path="/reports/:reportId" element={<MarketIntelligenceReportPage />} />
          <Route path="/skills" element={<SkillsIntelligencePage />} />
          <Route path="/salaries" element={<SalaryInsightsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppLayout>
  )
}

function LoginRoute() {
  const { authenticated, loading } = useProfile()
  if (loading) {
    return (
      <div className="min-h-screen bg-light-surface-variant p-gutter-xl">
        <PageFallback />
      </div>
    )
  }
  if (authenticated) {
    return <Navigate to="/" replace />
  }
  return (
    <Suspense fallback={<PageFallback />}>
      <LoginPage />
    </Suspense>
  )
}

export default function App() {
  return (
    <ProfileProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginRoute />} />
          <Route path="/*" element={<ProtectedShell />} />
        </Routes>
      </BrowserRouter>
    </ProfileProvider>
  )
}
