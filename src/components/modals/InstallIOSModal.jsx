import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Share,
  PlusSquare,
  CheckCircle2,
  X,
  Smartphone,
  Download,
  MoreVertical,
  MoreHorizontal,
  Menu,
  Compass,
  Monitor,
  Copy,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';

function getStepsForPlatform(tab, browser) {
  if (tab === 'ios') {
    if (browser === 'chrome') {
      return {
        subtitle: 'Passaggi per Chrome su iPhone e iPad',
        steps: [
          {
            icon: Share,
            title: '1. Tocca Condividi in alto a destra',
            desc: 'Premi l’icona quadrata con la freccia verso l’alto nella barra degli indirizzi di Chrome.',
          },
          {
            icon: PlusSquare,
            title: '2. Seleziona "Aggiungi alla schermata Home"',
            desc: 'Scorri il foglio di condivisione verso il basso finché trovi "Aggiungi alla schermata Home".',
          },
          {
            icon: CheckCircle2,
            title: '3. Conferma e apri dalla Home',
            desc: 'Se non vedi l’opzione in Chrome, copia il link e aprilo con Safari per l’installazione migliore su iOS.',
          },
        ],
      };
    }

    return {
      subtitle: 'Passaggi rapidi in Safari su iPhone e iPad',
      steps: [
        {
          icon: Share,
          title: '1. Tocca il tasto Condividi',
          desc: 'Premi l’icona con il quadrato e la freccia verso l’alto nella barra in basso (o in alto su iPad).',
        },
        {
          icon: PlusSquare,
          title: '2. Scegli "Aggiungi alla schermata Home"',
          desc: 'Scorri il menu verso il basso (o tocca "Altro") e seleziona l’icona con il simbolo +.',
        },
        {
          icon: CheckCircle2,
          title: '3. Tocca "Aggiungi" in alto a destra',
          desc: 'Libreria 2ALD apparirà tra le tue app con icona dedicata, schermo intero e avvio immediato.',
        },
      ],
    };
  }

  if (tab === 'android') {
    if (browser === 'samsung') {
      return {
        subtitle: 'Passaggi per Samsung Internet su Android',
        steps: [
          {
            icon: Menu,
            title: '1. Apri il menu ≡ in basso a destra',
            desc: 'Tocca le tre linee orizzontali nella barra inferiore di Samsung Internet.',
          },
          {
            icon: PlusSquare,
            title: '2. Tocca "Aggiungi pagina a"',
            desc: 'Seleziona "Schermata Home" (oppure tocca l’icona di download + nella barra degli indirizzi).',
          },
          {
            icon: CheckCircle2,
            title: '3. Conferma con "Aggiungi"',
            desc: 'L’icona di Libreria 2ALD verrà salvata subito tra le app del telefono.',
          },
        ],
      };
    }

    if (browser === 'firefox') {
      return {
        subtitle: 'Passaggi per Firefox su Android',
        steps: [
          {
            icon: MoreVertical,
            title: '1. Apri il menu con i tre puntini',
            desc: 'Tocca il pulsante con i tre puntini verticali accanto alla barra dell’indirizzo.',
          },
          {
            icon: Download,
            title: '2. Scegli "Installa" o "Aggiungi a schermata Home"',
            desc: 'Troverai la voce direttamente dentro il menu di Firefox.',
          },
          {
            icon: CheckCircle2,
            title: '3. Conferma l’installazione',
            desc: 'Potrai aprire Libreria 2ALD come una vera app a tutto schermo.',
          },
        ],
      };
    }

    return {
      subtitle: `Passaggi per ${browser === 'edge' ? 'Edge' : 'Chrome'} su Android`,
      steps: [
        {
          icon: MoreVertical,
          title: '1. Tocca il menu ⋮ in alto a destra',
          desc: 'Apri il menu con i tre puntini verticali nella barra superiore del browser.',
        },
        {
          icon: Download,
          title: '2. Seleziona "Installa app" o "Aggiungi a schermata Home"',
          desc: 'Se il browser la riconosce come app, vedrai subito la voce dedicata "Installa app".',
        },
        {
          icon: CheckCircle2,
          title: '3. Conferma con "Installa"',
          desc: 'Libreria 2ALD si aprirà a schermo intero senza barra del browser.',
        },
      ],
    };
  }

  // Desktop (Windows / macOS / Linux)
  if (browser === 'safari') {
    return {
      subtitle: 'Passaggi per Safari su Mac (macOS Sonoma o successivo)',
      steps: [
        {
          icon: Compass,
          title: '1. Apri il menu "File" in alto',
          desc: 'Nella barra dei menu di Safari in alto a sinistra clicca su File (oppure Condividi nella barra strumenti).',
        },
        {
          icon: PlusSquare,
          title: '2. Clicca su "Aggiungi al Dock..."',
          desc: 'Mac creerà un’app autonoma di Libreria 2ALD pronta nel tuo Dock.',
        },
        {
          icon: CheckCircle2,
          title: '3. Conferma con "Aggiungi"',
          desc: 'Potrai lanciarla da Spotlight o dal Dock come qualsiasi altra applicazione.',
        },
      ],
    };
  }

  if (browser === 'firefox') {
    return {
      subtitle: 'Nota per Firefox su computer',
      steps: [
        {
          icon: Monitor,
          title: '1. Apri con Chrome o Microsoft Edge',
          desc: 'Firefox desktop non supporta ancora l’installazione diretta delle Web App come app autonome.',
        },
        {
          icon: Download,
          title: '2. Oppure trascina l’indirizzo sul Desktop',
          desc: 'Puoi copiare il link qui sotto e aprirlo in Chrome/Edge per installarla con un clic, o salvarlo nei preferiti.',
        },
      ],
    };
  }

  return {
    subtitle: `Passaggi per ${browser === 'edge' ? 'Microsoft Edge' : 'Google Chrome'} su PC o Mac`,
    steps: [
      {
        icon: Download,
        title: '1. Guarda a destra nella barra indirizzi',
        desc: 'Clicca sulla piccola icona di installazione (schermo con freccia o +) alla destra dell’URL.',
      },
      {
        icon: MoreHorizontal,
        title: '2. Oppure apri il menu del browser',
        desc: 'Vai su "Trasmetti, salva e condividi" → "Installa Libreria 2ALD" (o "App" in Edge).',
      },
      {
        icon: CheckCircle2,
        title: '3. Conferma con "Installa"',
        desc: 'Si aprirà in una finestra dedicata e verrà aggiunta tra le app del sistema.',
      },
    ],
  };
}

export function InstallGuideModal({ open, onClose, pwa }) {
  const deviceInfo = pwa?.deviceInfo || {
    os: 'other',
    browser: 'other',
    isInAppBrowser: false,
    osLabel: 'Dispositivo',
    browserLabel: 'Browser',
    platformTab: 'ios',
  };

  const [activeTab, setActiveTab] = useState(deviceInfo.platformTab || 'ios');

  useEffect(() => {
    if (!open) return;
    setActiveTab(deviceInfo.platformTab || 'ios');
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, deviceInfo.platformTab, onClose]);

  if (!open) return null;

  const { subtitle, steps } = getStepsForPlatform(activeTab, deviceInfo.browser);
  const platformTabs = [
    { id: 'ios', label: 'iPhone / iPad' },
    { id: 'android', label: 'Android' },
    { id: 'desktop', label: 'PC / Mac' },
  ];

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copiato! Aprilo in Safari o Chrome per installare l’app.');
    } catch {
      toast.info('Copia l’indirizzo dalla barra del browser per aprirlo in Safari o Chrome.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-[4px] modal-backdrop"
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-guide-title"
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
        className="bg-[var(--bg-card-solid)] text-[var(--ink-primary)] rounded-t-[22px] sm:rounded-3xl w-full max-w-md max-h-[92dvh] flex flex-col shadow-[var(--shadow-modal)] relative overflow-hidden"
      >
        <div className="p-4 sm:p-6 pb-3 flex items-start justify-between gap-2.5 sm:gap-3 shrink-0 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img
              src="./icons/icon-192.png"
              alt="Libreria 2ALD"
              className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl img-outline shadow-xs shrink-0"
            />
            <div className="min-w-0">
              <h2 id="install-guide-title" className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)] leading-snug">
                Metti Libreria 2ALD nella Home
              </h2>
              <p className="text-[11px] font-semibold text-[var(--brand-soft-text)] mt-0.5 truncate">
                Rilevato: {deviceInfo.osLabel} · {deviceInfo.browserLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[var(--ink-secondary)] bg-[var(--bg-subtle)] btn-press shrink-0"
          >
            <X size={17} strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-4 sm:p-6 pt-3 sm:pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:pb-6 overflow-y-auto space-y-3 sm:space-y-4">
          {pwa?.canPromptNative && (
            <button
              type="button"
              onClick={pwa.triggerInstall}
              className="w-full py-3 px-4 rounded-2xl btn-brand font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Download size={17} strokeWidth={2} />
              <span>Installa subito con un tocco</span>
            </button>
          )}

          {deviceInfo.isInAppBrowser && (
            <div className="rounded-2xl bg-[var(--warn-soft)] text-[var(--warn-text)] p-3.5 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle size={16} strokeWidth={2} className="shrink-0 mt-0.5" />
                <p className="text-xs font-medium leading-relaxed text-pretty">
                  Hai aperto il sito dentro un’app (es. WhatsApp o Instagram). Per aggiungerlo alla Home, apri questo link in{' '}
                  <strong>{deviceInfo.isAppleMobile ? 'Safari' : 'Chrome'}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[var(--bg-card-solid)] text-[var(--ink-primary)] text-xs font-bold shadow-xs btn-press"
              >
                <Copy size={13} strokeWidth={2} />
                <span>Copia link per aprirlo nel browser</span>
              </button>
            </div>
          )}

          {/* Platform tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[var(--bg-subtle)]">
            {platformTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold transition-colors btn-press ${
                    active
                      ? 'bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-xs'
                      : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <p className="text-xs font-medium text-[var(--ink-secondary)] px-0.5">{subtitle}</p>

          <div className="space-y-2 sm:space-y-2.5">
            {steps.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-2.5 sm:gap-3.5 p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-[var(--bg-subtle)]">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-[var(--bg-card-solid)] text-[var(--brand-soft-text)] flex items-center justify-center shrink-0 shadow-xs">
                  <Icon size={16} strokeWidth={1.8} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-[var(--ink-primary)] leading-snug">{title}</p>
                  <p className="text-[11px] sm:text-xs text-[var(--ink-secondary)] mt-0.5 leading-relaxed text-pretty">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-1">
            {(deviceInfo.isInAppBrowser || (activeTab === 'ios' && deviceInfo.browser === 'chrome') || (activeTab === 'desktop' && deviceInfo.browser === 'firefox')) && (
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-primary)] text-sm font-semibold btn-press shrink-0"
              >
                <Copy size={15} strokeWidth={1.8} />
                <span>Copia link</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl btn-brand font-semibold text-sm flex items-center justify-center gap-1.5"
            >
              <Smartphone size={15} strokeWidth={1.8} />
              <span>Ho capito</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export const InstallIOSModal = InstallGuideModal;
