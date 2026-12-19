import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { Loading } from "./components/ui";

const Overview = lazy(() => import("./pages/Overview"));
const EarthExplorer = lazy(() => import("./pages/EarthExplorer"));
const Atmosphere = lazy(() => import("./pages/Atmosphere"));
const Forests = lazy(() => import("./pages/Forests"));
const Oceans = lazy(() => import("./pages/Oceans"));
const Wildfires = lazy(() => import("./pages/Wildfires"));
const Climate = lazy(() => import("./pages/Climate"));
const Water = lazy(() => import("./pages/Water"));
const Risk = lazy(() => import("./pages/Risk"));
const History = lazy(() => import("./pages/History"));
const Assistant = lazy(() => import("./pages/Assistant"));
const DataObservatory = lazy(() => import("./pages/DataObservatory"));
const Methodology = lazy(() => import("./pages/Methodology"));
const Space = lazy(() => import("./pages/Space"));
const Learn = lazy(() => import("./pages/Learn"));
const NotFound = lazy(() => import("./pages/NotFound"));

export default function App() {
  return (
    <Layout>
      <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-24"><Loading label="Loading page" /></div>}>
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/explorer" element={<EarthExplorer />} />
          <Route path="/atmosphere" element={<Atmosphere />} />
          <Route path="/forests" element={<Forests />} />
          <Route path="/oceans" element={<Oceans />} />
          <Route path="/wildfires" element={<Wildfires />} />
          <Route path="/climate" element={<Climate />} />
          <Route path="/water" element={<Water />} />
          <Route path="/risk" element={<Risk />} />
          <Route path="/space" element={<Space />} />
          <Route path="/learn" element={<Learn />} />
          <Route path="/history" element={<History />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/data" element={<DataObservatory />} />
          <Route path="/methodology" element={<Methodology />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}
