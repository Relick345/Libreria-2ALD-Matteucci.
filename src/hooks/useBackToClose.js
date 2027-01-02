import { useEffect, useRef } from 'react';

/**
 * Il tasto Indietro del telefono chiude la finestra invece di lasciare la
 * pagina. Aperta: si aggiunge una voce alla cronologia con lo stesso URL;
 * chiusa dai suoi pulsanti: la voce si toglie.
 */
export function useBackToClose(key, open, close) {
  const pushed = useRef(false);
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    if (open && !pushed.current) {
      pushed.current = true;
      window.history.pushState({ finestra: key }, '');
    } else if (!open && pushed.current) {
      pushed.current = false;
      if (window.history.state?.finestra === key) window.history.back();
    }
  }, [key, open]);

  useEffect(() => {
    const onPopState = () => {
      if (!pushed.current || window.history.state?.finestra === key) return;
      pushed.current = false;
      closeRef.current();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [key]);
}
