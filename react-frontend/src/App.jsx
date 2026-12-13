import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Navigate, Routes, Route, useLocation } from "react-router-dom";

import AtlasBoundary from "./components/AtlasBoundary";
import HomePage from "./pages/HomePage";
import PeriodsPage from "./pages/PeriodsPage";
import PeriodDetailPage from "./pages/PeriodDetailPage";
import EventDetailPage from "./pages/EventDetailPage";
import FigureDetailPage from "./pages/FigureDetailPage";

import QuizGamesPage from "./pages/QuizGamesPage";
import QuizPage from "./pages/QuizPage";

import CharacterQuizPage from "./pages/CharacterQuizPage";

import RomanQuotesPage from "./pages/RomanQuotesPage";
import RomanQuoteDetailPage from "./pages/RomanQuoteDetailPage";

const HistoricalMapV2Page = lazy(() => import("./pages/HistoricalMapV2Page"));

function LegacyMapRedirect() {
  const { search, hash } = useLocation();
  return <Navigate replace to={{ pathname: "/historical-map-v2", search, hash }} />;
}

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/roman-quotes" element={<RomanQuotesPage />} />
        <Route path="/roman-quotes/:slug" element={<RomanQuoteDetailPage />} />
        <Route path="/periods" element={<PeriodsPage />} />
        <Route path="/period/:id" element={<PeriodDetailPage />} />
        <Route path="/event/:id" element={<EventDetailPage />} />
        <Route path="/figure/:id" element={<FigureDetailPage />} />
        <Route path="/quiz-games" element={<QuizGamesPage />} />
        <Route path="/quiz/characters" element={<CharacterQuizPage />} />
        <Route path="/quiz" element={<QuizPage />} />
        <Route path="/historical-map" element={<LegacyMapRedirect />} />
        <Route
          path="/historical-map-v2"
          element={
            <AtlasBoundary>
              <Suspense fallback={<p className="atlas-loading" role="status">Loading atlas…</p>}>
                <HistoricalMapV2Page />
              </Suspense>
            </AtlasBoundary>
          }
        />
      </Routes>
    </Router>
  );
}

export default App;
