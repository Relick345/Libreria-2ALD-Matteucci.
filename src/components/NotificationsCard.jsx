import React, { useEffect, useState } from 'react';
import { Bell, BellOff, BellRing, Home } from 'lucide-react';
import { toast } from 'sonner';
import {
  getNotificationState,
  enableNotifications,
  disableNotifications,
  sendTestNotification,
  hasLocalNotificationToken,
  hasActivePushSubscription,
} from '../lib/notifications';

/**
 * Card notifiche push nel profilo. Mostra lo stato REALE, senza promesse:
 * - demo: anteprima, nessun permesso chiesto, nessuna notifica inviata
 * - not-configured: manca la VAPID/server, pulsante disabilitato
 * - ios-needs-home: iPhone/iPad fuori dalla Home, istruzioni oneste
 * - unsupported / denied / default / granted
 * Il permesso viene chiesto solo dal tap su "Attiva notifiche".
 */
export function NotificationsCard({ uid, isDemo = false, notificheAttive = false }) {
  const [state, setState] = useState(() => getNotificationState({ isDemo }));
  const [active, setActive] = useState(Boolean(notificheAttive) && hasLocalNotificationToken());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [testBusy, setTestBusy] = useState(false);
  const [testResult, setTestResult] = useState('');

  useEffect(() => {
    setState(getNotificationState({ isDemo }));
    setActive(Boolean(notificheAttive) && hasLocalNotificationToken());
  }, [isDemo, notificheAttive]);

  // Riverifica REALE al mount: il flag locale puo' dire "attive" mentre
  // la subscription e' stata revocata/cancellata dal browser. Se non
  // c'e' piu', la card torna a proporre l'attivazione.
  useEffect(() => {
    if (isDemo) return undefined;
    let cancelled = false;
    hasActivePushSubscription()
      .then((hasSub) => {
        if (cancelled) return;
        setState(getNotificationState({ isDemo }));
        setActive(hasSub && (Boolean(notificheAttive) || hasLocalNotificationToken()));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // Solo al mount: notificheAttive letto una volta di proposito.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDemo]);

  const refresh = () => setState(getNotificationState({ isDemo }));

  const handleEnable = async () => {
    setBusy(true);
    setError('');
    try {
      await enableNotifications(uid);
      setActive(true);
      refresh();
      toast.success('Notifiche attive su questo dispositivo');
    } catch (err) {
      setError(err.message || 'Attivazione non riuscita.');
      refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    setError('');
    try {
      await disableNotifications(uid);
      setActive(false);
      refresh();
      toast.success('Notifiche disattivate su questo dispositivo');
    } catch (err) {
      setError(err.message || 'Disattivazione non riuscita.');
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setTestBusy(true);
    setTestResult('');
    setError('');
    try {
      const { sent, devices } = await sendTestNotification();
      if (sent > 0) {
        setTestResult(
          `Prova inviata a ${sent} ${sent === 1 ? 'dispositivo' : 'dispositivi'}. ` +
            'Chiudi l’app e controlla: dovrebbe arrivare tra pochi secondi. ' +
            'Se non arriva, riapri l’app e riprova.'
        );
        toast.success('Notifica di prova inviata');
      } else if (devices === 0) {
        setTestResult(
          'Nessun dispositivo registrato per il tuo account: disattiva e riattiva le notifiche su questo dispositivo, poi riprova.'
        );
      } else {
        setTestResult(
          `Invio non riuscito su ${devices} ${devices === 1 ? 'dispositivo registrato' : 'dispositivi registrati'}: ` +
            'chiudi l’app, riaprila e riprova; se continua, disattiva e riattiva le notifiche.'
        );
      }
    } catch (err) {
      if (err?.status === 429 || err?.code === 'rate_limited') {
        setTestResult('Troppe prove ravvicinate: aspetta un minuto e riprova.');
      } else if (err?.status === 404) {
        setTestResult(
          'Il server notifiche non ha ancora la funzione di prova: va aggiornato dall’admin (Worker). Le notifiche normali non sono toccate.'
        );
      } else {
        setTestResult(
          `Prova non riuscita: ${err.message || 'errore di rete.'} Chiudi l’app e riprova tra poco.`
        );
      }
    } finally {
      setTestBusy(false);
    }
  };

  const shell = (icon, title, body, action) => (
    <div className="rounded-2xl bg-[var(--bg-subtle)] p-4 space-y-2.5">
      <p className="text-xs font-bold text-[var(--ink-secondary)] inline-flex items-center gap-1.5">
        {icon}
        Notifiche
        {state === 'demo' && (
          <span className="px-2 py-0.5 rounded-full bg-[var(--warn-soft)] text-[var(--warn-text)] text-[10px] font-bold uppercase tracking-wide">
            Anteprima
          </span>
        )}
      </p>
      <p className="text-sm font-semibold text-[var(--ink-primary)]">{title}</p>
      <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">{body}</p>
      {error && (
        <p role="alert" className="text-xs leading-relaxed text-[var(--danger-text,#b91c1c)]">
          {error}
        </p>
      )}
      {action}
    </div>
  );

  const disabledButton = (label) => (
    <button
      type="button"
      disabled
      className="w-full py-2.5 rounded-xl font-semibold text-sm bg-[var(--bg-card-solid)] text-[var(--ink-muted)] border border-[var(--border-subtle)] opacity-70 cursor-not-allowed"
    >
      {label}
    </button>
  );

  if (state === 'demo') {
    return shell(
      <Bell size={14} />,
      'Così appariranno le notifiche',
      'Anteprima demo: qui non chiediamo permessi veri e non inviamo nulla. ' +
        'Nell\u2019app vera le notifiche sono gratuite (Cloudflare Worker, nessun costo): ' +
        'con le notifiche attive riceveresti un avviso quando un prestito ' +
        'viene approvato, quando un libro in coda torna disponibile e quando una scadenza si avvicina.',
      disabledButton('Attiva notifiche (anteprima)')
    );
  }

  if (state === 'not-configured') {
    return shell(
      <BellOff size={14} />,
      'Notifiche non ancora attivate',
      'Notifiche gratuite tramite Cloudflare Worker, da attivare una volta sola ' +
        "dall'admin (nessun costo, nessuna carta). Finché non viene completata " +
        "l'attivazione, nessuna notifica può arrivare, anche dando il permesso. " +
        'L\u2019app funziona uguale: gli avvisi restano visibili dentro Libreria 2ALD.',
      disabledButton('Attiva notifiche')
    );
  }

  if (state === 'ios-needs-home') {
    return shell(
      <Home size={14} />,
      'Su iPhone/iPad serve l\u2019app in Home',
      'Da Safari in una scheda normale le notifiche push non esistono. Tocca Condividi > ' +
        '\u201CAggiungi alla schermata Home\u201D, poi apri Libreria 2ALD dall\u2019icona e torna qui ' +
        'per attivarle (serve iOS 16.4 o successivo).',
      disabledButton('Attiva notifiche')
    );
  }

  if (state === 'unsupported') {
    return shell(
      <BellOff size={14} />,
      'Browser non supportato',
      'Questo browser non supporta le notifiche push per le web app. ' +
        'Prova con Chrome su Android o desktop, oppure aggiungi l\u2019app alla Home su iPhone/iPad (iOS 16.4+).',
      disabledButton('Attiva notifiche')
    );
  }

  if (state === 'denied') {
    return shell(
      <BellOff size={14} />,
      'Notifiche bloccate',
      'Il permesso è stato negato per questo sito, quindi non possiamo chiederlo di nuovo da qui. ' +
        'Riattivalo dalle impostazioni del browser (icona del lucchetto / impostazioni sito > Notifiche), poi torna in questa schermata.',
      disabledButton('Attiva notifiche')
    );
  }

  if (state === 'granted' && active) {
    return shell(
      <BellRing size={14} />,
      'Notifiche attive su questo dispositivo',
      'Riceverai un avviso per prestiti approvati, libri in coda tornati disponibili e scadenze vicine, ' +
        'anche ad app chiusa. Su iPhone/iPad ogni notifica è sempre visibile, come richiede iOS. ' +
        'Con “Prova notifiche” ti mandi un avviso di prova: chiudi l’app e verifica che arrivi.',
      <>
        <button
          type="button"
          disabled={testBusy || busy}
          onClick={handleTest}
          className="w-full py-2.5 rounded-xl font-semibold text-sm btn-brand btn-press disabled:opacity-60"
        >
          {testBusy ? 'Invio prova…' : 'Prova notifiche'}
        </button>
        {testResult && (
          <p role="status" className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            {testResult}
          </p>
        )}
        <button
          type="button"
          disabled={busy || testBusy}
          onClick={handleDisable}
          className="w-full py-2.5 rounded-xl font-semibold text-sm text-[var(--ink-secondary)] bg-[var(--bg-card-solid)] border border-[var(--border-subtle)] btn-press disabled:opacity-60"
        >
          {busy ? 'Disattivazione...' : 'Disattiva su questo dispositivo'}
        </button>
      </>
    );
  }

  // 'default', oppure 'granted' ma token non (più) registrato su questo dispositivo.
  return shell(
    <Bell size={14} />,
    'Avvisi anche ad app chiusa',
    'Attiva le notifiche per sapere quando un prestito viene approvato, quando un libro ' +
      'che aspetti torna disponibile e quando una scadenza si avvicina. ' +
      'Il permesso viene chiesto solo ora, con il tuo tap.',
    <button
      type="button"
      disabled={busy}
      onClick={handleEnable}
      className="w-full py-2.5 rounded-xl font-semibold text-sm btn-brand btn-press disabled:opacity-60"
    >
      {busy ? 'Attivazione...' : 'Attiva notifiche'}
    </button>
  );
}
