import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { Loading } from "./components/ui";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Atlas = lazy(() => import("./pages/Atlas"));
const Energy = lazy(() => import("./pages/Energy"));
const Transport = lazy(() => import("./pages/Transport"));
const Water = lazy(() => import("./pages/Water"));
const Digital = lazy(() => import("./pages/Digital"));
const Projects = lazy(() => import("./pages/Projects"));
const Countries = lazy(() => import("./pages/Countries"));
const Access = lazy(() => import("./pages/Access"));
const Correlation = lazy(() => import("./pages/Correlation"));
const History = lazy(() => import("./pages/History"));
const Reports = lazy(() => import("./pages/Reports"));
const Assistant = lazy(() => import("./pages/Assistant"));
const DataObservatory = lazy(() => import("./pages/DataObservatory"));
const Methodology = lazy(() => import("./pages/Methodology"));
const NotFound = lazy(() => import("./pages/NotFound"));

export default function App() {
  return (
    <Layout>
      <Suspense fallback={<Loading label="Loading module" />}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/atlas" element={<Atlas />} />
          <Route path="/energy" element={<Energy />} />
          <Route path="/transport" element={<Transport />} />
          <Route path="/water" element={<Water />} />
          <Route path="/digital" element={<Digital />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/countries" element={<Countries />} />
          <Route path="/countries/:iso3" element={<Countries />} />
          <Route path="/access" element={<Access />} />
          <Route path="/correlation" element={<Correlation />} />
          <Route path="/history" element={<History />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/data" element={<DataObservatory />} />
          <Route path="/methodology" element={<Methodology />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}
