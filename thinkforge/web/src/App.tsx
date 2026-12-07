import { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/Toast';
import { LoadingBlock } from './components/ui';
import { IdentityProvider } from './lib/identity';
import { Archive } from './pages/Archive';
import { DailyPage } from './pages/DailyPage';
import { Home } from './pages/Home';
import { Leaderboard } from './pages/Leaderboard';
import { NotFound } from './pages/NotFound';
import { ProblemPage } from './pages/ProblemPage';
import { Stats } from './pages/Stats';

// The publisher dashboard is code-split so visitors never download it.
const AdminApp = lazy(() => import('./admin/AdminApp').then((m) => ({ default: m.AdminApp })));
const Overview = lazy(() => import('./admin/Overview').then((m) => ({ default: m.Overview })));
const ProblemsList = lazy(() => import('./admin/ProblemsList').then((m) => ({ default: m.ProblemsList })));
const Editor = lazy(() => import('./admin/Editor').then((m) => ({ default: m.Editor })));
const DailyAdmin = lazy(() => import('./admin/DailyAdmin').then((m) => ({ default: m.DailyAdmin })));
const ImagesAdmin = lazy(() => import('./admin/ImagesAdmin').then((m) => ({ default: m.ImagesAdmin })));
const FieldsAdmin = lazy(() => import('./admin/FieldsAdmin').then((m) => ({ default: m.FieldsAdmin })));
const SettingsAdmin = lazy(() => import('./admin/SettingsAdmin').then((m) => ({ default: m.SettingsAdmin })));

const fallback = (
  <div className="wrap py-16">
    <LoadingBlock lines={6} />
  </div>
);
const s = (el: React.ReactNode) => <Suspense fallback={fallback}>{el}</Suspense>;

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/problems', element: <Archive /> },
      { path: '/problem/:num', element: <ProblemPage /> },
      { path: '/daily', element: <DailyPage /> },
      { path: '/leaderboard', element: <Leaderboard /> },
      { path: '/stats', element: <Stats /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    path: '/admin',
    element: s(<AdminApp />),
    children: [
      { index: true, element: s(<Overview />) },
      { path: 'problems', element: s(<ProblemsList />) },
      { path: 'problems/new', element: s(<Editor key="new" />) },
      { path: 'problems/:id', element: s(<Editor />) },
      { path: 'daily', element: s(<DailyAdmin />) },
      { path: 'images', element: s(<ImagesAdmin />) },
      { path: 'fields', element: s(<FieldsAdmin />) },
      { path: 'settings', element: s(<SettingsAdmin />) },
    ],
  },
]);

export function App() {
  return (
    <ToastProvider>
      <IdentityProvider>
        <RouterProvider router={router} />
      </IdentityProvider>
    </ToastProvider>
  );
}
