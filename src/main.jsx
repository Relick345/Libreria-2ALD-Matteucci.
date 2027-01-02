import React from 'react';
import ReactDOM from 'react-dom/client';
import { toast } from 'sonner';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

// Dopo una nuova pubblicazione i vecchi file non esistono piu': se una
// pagina rimasta aperta ne chiede uno, ricarica (al massimo una volta al minuto).
window.addEventListener('vite:preloadError', (event) => {
  if (!navigator.onLine) return;
  try {
    const last = Number(sessionStorage.getItem('libreria_chunk_reload')) || 0;
    if (Date.now() - last < 60_000) return;
    sessionStorage.setItem('libreria_chunk_reload', String(Date.now()));
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  // Se un SW controlla gia' la pagina, un controllerchange significa
  // "nuova versione attiva": avvisa con un toast, MAI reload automatico
  // (l'utente potrebbe stare scrivendo una recensione). Al primo
  // install controller e' null e il claim iniziale non deve avvisare.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let updateToastShown = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || updateToastShown) return;
    updateToastShown = true;
    toast.info('Nuova versione disponibile', {
      description: 'Ricarica quando vuoi per usarla.',
      duration: 15000,
      action: {
        label: 'Ricarica',
        onClick: () => window.location.reload(),
      },
    });
  });

  navigator.serviceWorker
    .register('./sw.js', { scope: './', updateViaCache: 'none' })
    .then((registration) => {
      // PWA riaperta dal background: cerca subito una nuova versione
      // invece di aspettare il controllo periodico del browser.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          registration?.update().catch(() => {});
        }
      });
    })
    .catch(() => {});
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
