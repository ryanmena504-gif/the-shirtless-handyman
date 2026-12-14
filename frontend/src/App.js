import "@/App.css";
import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "./lib/AuthContext";
import { LeadGenWidgets } from "./components/LeadGenWidgets";
import { trackVisit } from "./utils/leadSource";
import { warmUpApi } from "./lib/apiBase";
import HomePage from "./pages/HomePage";
import UploadPage from "./pages/UploadPage";
import AnalysisPage from "./pages/AnalysisPage";
import ResultsPage from "./pages/ResultsPage";
import ContractorLoginPage from "./pages/ContractorLoginPage";
import ContractorRegisterPage from "./pages/ContractorRegisterPage";
import ContractorDashboardPage from "./pages/ContractorDashboardPage";
import AdminPage from "./pages/AdminPage";
import AdminSchedulePage from "./pages/AdminSchedulePage";
import SharePage from "./pages/SharePage";
import PortfolioPage from "./pages/PortfolioPage";
import LocalServiceRoute from "./pages/LocalServiceRoute";
import BlogIndexPage from "./pages/BlogIndexPage";
import BlogPostPage from "./pages/BlogPostPage";
import AboutPage from "./pages/AboutPage";
import HowIStartedPage from "./pages/HowIStartedPage";
import QrCodePage from "./pages/QrCodePage";
import ContractorsPage from "./pages/ContractorsPage";
import BookPage from "./pages/BookPage";
import FaqPage from "./pages/FaqPage";
import FinishesPage from "./pages/FinishesPage";
import ShopPage from "./pages/ShopPage";
import NotFoundPage from "./pages/NotFoundPage";

/**
 * ScrollToHash — makes #anchor nav links (e.g. "Process" -> /#how-it-works)
 * actually scroll. React Router navigates via pushState, which does NOT fire
 * the window "hashchange" event, so hash links clicked from the same page
 * otherwise do nothing. This listens to the router location instead and
 * scrolls to the hashed element after the target route mounts.
 */
function ScrollToHash() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const id = hash.replace("#", "");
    const t = setTimeout(() => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
    return () => clearTimeout(t);
  }, [pathname, hash]);
  return null;
}

function App() {
  useEffect(() => {
    trackVisit();
    warmUpApi();
  }, []);
  return (
    <HelmetProvider>
      <BrowserRouter>
        <ScrollToHash />
        <AuthProvider>
          <Toaster position="top-right" richColors />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/book" element={<BookPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/finishes" element={<FinishesPage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/upload" element={<UploadPage />} />
            <Route path="/analysis/:projectId" element={<AnalysisPage />} />
            <Route path="/results/:projectId" element={<ResultsPage />} />
            <Route path="/contractor/login" element={<ContractorLoginPage />} />
            <Route path="/contractor/register" element={<ContractorRegisterPage />} />
            <Route path="/contractor/dashboard" element={<ContractorDashboardPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/admin/schedule" element={<AdminSchedulePage />} />
            <Route path="/portfolio" element={<PortfolioPage />} />
            {/* Old /work URL -> portfolio (the nav's real Work page lives here) */}
            <Route path="/work" element={<Navigate to="/portfolio" replace />} />
            <Route path="/share/:shareId" element={<SharePage />} />

            {/* Local-SEO landing pages (all five share the LocalServiceRoute → LocalServicePage template) */}
            <Route path="/microcement-new-orleans" element={<LocalServiceRoute />} />
            <Route path="/microcement-installers-new-orleans" element={<LocalServiceRoute />} />
            <Route path="/microcement-metairie" element={<LocalServiceRoute />} />
            <Route path="/tadelakt-new-orleans" element={<LocalServiceRoute />} />
            <Route path="/rockscape-walls-new-orleans" element={<LocalServiceRoute />} />
            <Route path="/pool-deck-resurfacing-new-orleans" element={<LocalServiceRoute />} />

            {/* Core service pages — one per thing Ryan sells */}
            <Route path="/microcement-showers-new-orleans" element={<LocalServiceRoute />} />
            <Route path="/bathroom-remodel-new-orleans" element={<LocalServiceRoute />} />
            <Route path="/venetian-plaster-new-orleans" element={<LocalServiceRoute />} />
            <Route path="/microcement-countertops-new-orleans" element={<LocalServiceRoute />} />
            <Route path="/walk-in-shower-remodel-new-orleans" element={<LocalServiceRoute />} />
            <Route path="/tub-to-shower-conversion-new-orleans" element={<LocalServiceRoute />} />
            <Route path="/microcement-mandeville" element={<LocalServiceRoute />} />
            <Route path="/microcement-covington" element={<LocalServiceRoute />} />
            <Route path="/microcement-slidell" element={<LocalServiceRoute />} />

            {/* Neighborhood handyman micro-pages — long-tail local SEO */}
            <Route path="/lakeview-handyman" element={<LocalServiceRoute />} />
            <Route path="/uptown-handyman" element={<LocalServiceRoute />} />
            <Route path="/mid-city-handyman" element={<LocalServiceRoute />} />
            <Route path="/bywater-handyman" element={<LocalServiceRoute />} />
            <Route path="/french-quarter-handyman" element={<LocalServiceRoute />} />
            <Route path="/garden-district-handyman" element={<LocalServiceRoute />} />

            {/* Blog */}
            <Route path="/blog" element={<BlogIndexPage />} />
            <Route path="/blog/:slug" element={<BlogPostPage />} />
            {/* /journal -> /blog (the live journal is served at /blog) */}
            <Route path="/journal" element={<Navigate to="/blog" replace />} />
            <Route path="/journal/*" element={<Navigate to="/blog" replace />} />

            {/* About */}
            <Route path="/about" element={<AboutPage />} />

            {/* Linked from the homepage + footer; was missing, so those links rendered a blank page */}
            <Route path="/contractors" element={<ContractorsPage />} />

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          <LeadGenWidgets />
        </AuthProvider>
      </BrowserRouter>
    </HelmetProvider>
  );
}

export default App;
