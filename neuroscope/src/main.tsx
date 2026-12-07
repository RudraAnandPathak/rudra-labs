import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./styles/index.css";
import App from "./App";
import { CorpusProvider } from "./lib/CorpusContext";

createRoot(document.getElementById("root")!).render(
  <StrictMode><BrowserRouter><CorpusProvider><App /></CorpusProvider></BrowserRouter></StrictMode>,
);
