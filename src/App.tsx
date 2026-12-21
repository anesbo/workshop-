import { useCallback, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LanguageProvider } from './i18n/LanguageContext';
import { Preloader } from './components/Preloader';
import { HomePage } from './pages/HomePage';
import { AdminPage } from './pages/AdminPage';
import { AdminEmailsPage } from './pages/AdminEmailsPage';

export function App() {
  const [appReady, setAppReady] = useState(false);
  const handleReady = useCallback(() => setAppReady(true), []);

  return (
    <LanguageProvider>
      <Preloader onReady={handleReady} />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage ready={appReady} />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/emails" element={<AdminEmailsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </LanguageProvider>
  );
}

export default App;
