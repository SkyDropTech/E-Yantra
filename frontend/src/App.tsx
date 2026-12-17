import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const LiveMonitoringPage = lazy(() =>
  import('./pages/LiveMonitoringPage').then((m) => ({ default: m.LiveMonitoringPage }))
);
const DetectionsPage = lazy(() =>
  import('./pages/DetectionsPage').then((m) => ({ default: m.DetectionsPage }))
);
const SpeciesInsightsPage = lazy(() =>
  import('./pages/SpeciesInsightsPage').then((m) => ({ default: m.SpeciesInsightsPage }))
);
const CameraNetworkPage = lazy(() =>
  import('./pages/CameraNetworkPage').then((m) => ({ default: m.CameraNetworkPage }))
);
const ZoneAnalysisPage = lazy(() =>
  import('./pages/ZoneAnalysisPage').then((m) => ({ default: m.ZoneAnalysisPage }))
);
const BiodiversityTrendsPage = lazy(() =>
  import('./pages/BiodiversityTrendsPage').then((m) => ({ default: m.BiodiversityTrendsPage }))
);
const AlertsPage = lazy(() =>
  import('./pages/AlertsPage').then((m) => ({ default: m.AlertsPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

const RouteFallback: React.FC = () => (
  <div className="flex items-center justify-center min-h-[280px] text-xs font-medium text-stone-400">
    Loading module...
  </div>
);

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/live" element={<LiveMonitoringPage />} />
            <Route path="/detections" element={<DetectionsPage />} />
            <Route path="/species" element={<SpeciesInsightsPage />} />
            <Route path="/cameras" element={<CameraNetworkPage />} />
            <Route path="/zones" element={<ZoneAnalysisPage />} />
            <Route path="/trends" element={<BiodiversityTrendsPage />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
