import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import App from "./App";
import { DashboardLayout } from "./layouts/DashboardLayout";
import Home from "./pages/Home";
import TripPage from "./pages/TripPage";
import LinesPage from "./pages/LinesPage";
import StationsPage from "./pages/StationsPage";
import HistoryPage from "./pages/HistoryPage";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route element={<DashboardLayout />}>
          <Route path="/home" element={<Home />} />
          <Route path="/trip" element={<TripPage />} />
          <Route path="/lines" element={<LinesPage />} />
          <Route path="/stations" element={<StationsPage />} />
          <Route path="/history" element={<HistoryPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
