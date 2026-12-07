import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { DataProvider } from "./components/DataContext";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Layout } from "./components/Layout";
import { Skeleton } from "./components/ui";
import Overview from "./pages/Overview";
import Universities from "./pages/Universities";
import UniversityDetail from "./pages/UniversityDetail";
import Scholarships from "./pages/Scholarships";
import ScholarshipDetail from "./pages/ScholarshipDetail";
import SearchResults from "./pages/SearchResults";
import Analyzer from "./pages/Analyzer";
import Planner from "./pages/Planner";
import Match from "./pages/Match";
const Counselor = lazy(() => import("./pages/Counselor"));
import About from "./pages/About";
import NotFound from "./pages/NotFound";
const Featured = lazy(() => import("./pages/Featured"));
const Shortlist = lazy(() => import("./pages/Shortlist"));
const NtuProgramme = lazy(() => import("./pages/NtuProgramme"));
const Ntu = lazy(() => import("./pages/Ntu"));
const Compare = lazy(() => import("./pages/Compare"));
const Tools = lazy(() => import("./pages/Tools"));
const Privacy = lazy(() => import("./pages/Privacy"));
const DataQuality = lazy(() => import("./pages/DataQuality"));
const Countries = lazy(() => import("./pages/Countries"));

const Fallback = () => <div className="space-y-4" aria-busy="true"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-64 w-full" /></div>;
export default function App() {
  return (
    <DataProvider>
      <Layout>
        <ErrorBoundary>
          <Suspense fallback={<Fallback />}>
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/universities" element={<Universities />} />
              <Route path="/universities/:id" element={<UniversityDetail />} />
              <Route path="/featured" element={<Featured />} />
              <Route path="/shortlist" element={<Shortlist />} />
              <Route path="/ntu" element={<Ntu />} />
              <Route path="/ntu/programmes/:id" element={<NtuProgramme />} />
              <Route path="/scholarships" element={<Scholarships />} />
              <Route path="/scholarships/:id" element={<ScholarshipDetail />} />
              <Route path="/search" element={<SearchResults />} />
              <Route path="/compare" element={<Compare />} />
              <Route path="/analyzer" element={<Analyzer />} />
              <Route path="/match" element={<Match />} />
              <Route path="/planner" element={<Planner />} />
              <Route path="/counselor" element={<Counselor />} />
              <Route path="/tools/:tool" element={<Tools />} />
              <Route path="/countries" element={<Countries />} />
              <Route path="/countries/:code" element={<Countries />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/data-quality" element={<DataQuality />} />
              <Route path="/about" element={<About />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </Layout>
    </DataProvider>
  );
}
