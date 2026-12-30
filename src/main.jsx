import React from 'react';
import ReactDOM from 'react-dom/client';
import { toast } from 'sonner';
import App from './App';
import './index.css';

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
          registration.update().catch(() => {});
        }
      });
    })
    .catch(() => {});
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
