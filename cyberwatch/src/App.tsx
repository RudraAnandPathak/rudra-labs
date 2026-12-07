import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ErrorBoundary from './components/ErrorBoundary';
import { Loading } from './components/ui';

const Overview = lazy(() => import('./pages/Overview'));
const Threats = lazy(() => import('./pages/Threats'));
const Vulns = lazy(() => import('./pages/Vulns'));
const VulnDetail = lazy(() => import('./pages/VulnDetail'));
const India = lazy(() => import('./pages/India'));
const News = lazy(() => import('./pages/News'));
const Timeline = lazy(() => import('./pages/Timeline'));
const Analyst = lazy(() => import('./pages/Analyst'));
const Phishing = lazy(() => import('./pages/Phishing'));
const Scorecard = lazy(() => import('./pages/Scorecard'));
const Learn = lazy(() => import('./pages/Learn'));
const LessonPage = lazy(() => import('./pages/Learn').then((m) => ({ default: m.LessonPage })));
const DataPage = lazy(() => import('./pages/DataPage'));

export default function App() {
  return (
    <Layout>
      <ErrorBoundary>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/threats" element={<Threats />} />
            <Route path="/vulns" element={<Vulns />} />
            <Route path="/vulns/:id" element={<VulnDetail />} />
            <Route path="/india" element={<India />} />
            <Route path="/news" element={<News />} />
            <Route path="/timeline" element={<Timeline />} />
            <Route path="/analyst" element={<Analyst />} />
            <Route path="/phishing" element={<Phishing />} />
            <Route path="/scorecard" element={<Scorecard />} />
            <Route path="/learn" element={<Learn />} />
            <Route path="/learn/:lesson" element={<LessonPage />} />
            <Route path="/data" element={<DataPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </Layout>
  );
}
