import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Layout } from './components/Layout';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { AdminPage } from './pages/AdminPage';
import { HomePage } from './pages/HomePage';
import { MonthPage } from './pages/MonthPage';
import { PartDetailPage } from './pages/PartDetailPage';
import { PartFormPage } from './pages/PartFormPage';
import { RulesPage } from './pages/RulesPage';
import { YearSpacePage } from './pages/YearSpacePage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Layout>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/year" element={<YearSpacePage />} />
                <Route path="/month/:month" element={<MonthPage />} />
                <Route path="/part/:id" element={<PartDetailPage />} />
                <Route path="/part/:id/edit" element={<PartFormPage />} />
                <Route path="/new" element={<PartFormPage />} />
                <Route path="/rules" element={<RulesPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </MotionConfig>
  );
}

export default App;
