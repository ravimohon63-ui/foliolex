import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { PaperGrain } from './components/ds/PaperGrain.tsx';
import { DuotoneFilterDefs } from './components/ds/DuotoneFigure.tsx';
import { OfflineIndicator } from './components/ds/PWAStatus.tsx';
import { ThemeProvider } from './contexts/ThemeContext.tsx';
import './fonts.css';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
} else if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary regionLabel="Folio">
    <ThemeProvider>
      <DuotoneFilterDefs />
      <PaperGrain />
      <App />
      <OfflineIndicator />
    </ThemeProvider>
  </ErrorBoundary>,
);
