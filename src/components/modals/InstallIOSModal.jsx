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

function getStepsForPlatform(tab, deviceInfo) {
  const { browser, os } = deviceInfo;

  if (tab === 'ios') {
    if (browser === 'chrome') {
      return {
        subtitle: 'Passaggi per Google Chrome su iPhone e iPad',
        steps: [
          {
            icon: Share,
            title: '1. Tocca Condividi nella barra degli indirizzi',
            desc: 'Premi l’icona quadrata con la freccia verso l’alto in alto a destra accanto al link.',
          },
          {
            icon: PlusSquare,
            title: '2. Scegli "Aggiungi alla schermata Home"',
            desc: 'Scorri verso il basso l’elenco delle opzioni e tocca "Aggiungi alla schermata Home".',
          },
          {
            icon: CheckCircle2,
            title: '3. Tocca "Aggiungi" (o usa Safari)',
            desc: 'Conferma in alto a destra. Se non vedi l’opzione su Chrome, copia il link e aprilo in Safari.',
          },
        ],
      };
    }

    return {
      subtitle: 'Passaggi ufficiali in Safari su iPhone e iPad (iOS 17 / 18 / 26)',
      steps: [
        {
          icon: Share,
          title: '1. Apri il menu Condividi',
          desc: 'Tocca il tasto Condividi (quadrato con freccia verso l’alto) nella barra in basso. Su iOS recente, se non lo vedi subito, tocca i puntini ••• / menu pagina nella barra indirizzi e scegli Condividi.',
        },
        {
          icon: PlusSquare,
          title: '2. Tocca "Aggiungi alla schermata Home"',
          desc: 'Scorri verso il basso nel pannello fino a trovare "Aggiungi alla schermata Home" (se non c’è, scorri in fondo su Modifica azioni per aggiungerla).',
        },
        {
          icon: CheckCircle2,
          title: '3. Attiva "Apri come app web" e tocca Aggiungi',
          desc: 'Controlla che l’interruttore "Apri come app web" sia attivo, poi tocca Aggiungi in alto a destra per avere icona e schermo intero.',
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
            desc: 'Tocca le tre linee orizzontali nella barra inferiore (oppure l’icona + nella barra indirizzi).',
          },
          {
            icon: PlusSquare,
            title: '2. Scegli "Aggiungi pagina a" → "Schermata Home"',
            desc: 'Seleziona Schermata Home (o "Installa app" se mostrato dal browser).',
          },
          {
            icon: CheckCircle2,
            title: '3. Conferma con "Aggiungi"',
            desc: 'Libreria 2ALD apparirà tra le tue app con icona dedicata.',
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
            title: '1. Tocca i tre puntini ⋮',
            desc: 'Apri il menu accanto alla barra degli indirizzi di Firefox.',
          },
          {
            icon: Download,
            title: '2. Tocca "Installa" o "Aggiungi a schermata Home"',
            desc: 'Trovi la voce direttamente dentro il menu di Firefox.',
          },
          {
            icon: CheckCircle2,
            title: '3. Conferma l’aggiunta',
            desc: 'Potrai aprire la libreria a schermo intero dalla Home.',
          },
        ],
      };
    }

    return {
      subtitle: `Passaggi per ${browser === 'edge' ? 'Microsoft Edge' : 'Google Chrome'} su Android`,
      steps: [
        {
          icon: MoreVertical,
          title: '1. Tocca il menu ⋮ in alto a destra',
          desc: 'Apri il menu con i tre puntini verticali accanto alla barra dell’indirizzo.',
        },
        {
          icon: Download,
          title: '2. Scegli "Aggiungi a schermata Home" → "Installa"',
          desc: 'In Chrome/Edge comparirà "Installa app" (o "Aggiungi a schermata Home" → "Installa").',
        },
        {
          icon: CheckCircle2,
          title: '3. Conferma con "Installa"',
          desc: 'Verrà installata come vera app Android a schermo intero e senza barra del browser.',
        },
      ],
    };
  }

  // Desktop (Windows / macOS / Linux)
  if (browser === 'safari' && os === 'macos') {
    return {
      subtitle: 'Passaggi esatti per Safari su Mac (macOS Sonoma o successivo)',
      steps: [
        {
          icon: Compass,
          title: '1. Clicca "File" in alto (o il tasto Condividi)',
          desc: 'Nella barra dei menu in alto di Safari apri File, oppure clicca Condividi nella barra degli strumenti.',
        },
        {
          icon: PlusSquare,
          title: '2. Scegli "Aggiungi al Dock..."',
          desc: 'macOS creerà un’app autonoma di Libreria 2ALD con icona e finestra dedicata.',
        },
        {
          icon: CheckCircle2,
          title: '3. Conferma cliccando "Aggiungi"',
          desc: 'Da quel momento potrai avviarla direttamente dal Dock o da Spotlight.',
        },
      ],
    };
  }

  if (browser === 'edge') {
    return {
      subtitle: 'Passaggi esatti per Microsoft Edge su PC / Mac',
      steps: [
        {
          icon: Download,
          title: '1. Icona App nella barra indirizzi o menu ···',
          desc: 'Clicca l’icona "App disponibile" (+ / quadratini) a destra nella barra indirizzi, oppure clicca ··· (Impostazioni e altro) in alto a destra.',
        },
        {
          icon: Monitor,
          title: '2. Scegli "App" → "Installa questo sito come app"',
          desc: 'Nel menu ··· passa su "App" e clicca "Installa questo sito come app" (o "Installa Libreria 2ALD").',
        },
        {
          icon: CheckCircle2,
          title: '3. Conferma cliccando "Installa"',
          desc: 'Si aprirà in una finestra app autonoma e potrai fissarla sulla barra delle applicazioni o nel menu Start.',
        },
      ],
    };
  }

  if (browser === 'opera') {
    return {
      subtitle: 'Passaggi esatti per Opera su PC / Mac',
      steps: [
        {
          icon: Download,
          title: '1. Icona di installazione nella barra indirizzi',
          desc: 'Clicca l’icona dello schermo con freccia a destra nella barra URL, oppure apri menu Opera → Pagina.',
        },
        {
          icon: CheckCircle2,
          title: '2. Clicca "Installa app"',
          desc: 'Conferma nel popup: Opera aprirà Libreria 2ALD come applicazione indipendente.',
        },
      ],
    };
  }

  if (browser === 'firefox') {
    return {
      subtitle: 'Nota per Firefox su PC / Mac',
      steps: [
        {
          icon: Monitor,
          title: '1. Firefox desktop non installa le Web App direttamente',
          desc: 'Al momento Firefox su computer non include il popup nativo per installare i siti come app indipendenti.',
        },
        {
          icon: Copy,
          title: '2. Copia il link e aprilo in Chrome o Edge',
          desc: 'Su Chrome o Microsoft Edge il tasto "App" aprirà subito il popup di installazione su Windows/Mac.',
        },
      ],
    };
  }

  return {
    subtitle: 'Passaggi esatti per Google Chrome su PC / Mac',
    steps: [
      {
        icon: Download,
        title: '1. Icona di installazione a destra dell’indirizzo o menu ⋮',
        desc: 'Guarda a destra dentro la barra dell’indirizzo se vedi l’icona dello schermo con la freccia in giù, altrimenti clicca i tre puntini ⋮ in alto a destra.',
      },
      {
        icon: MoreHorizontal,
        title: '2. Vai su "Trasmetti, salva e condividi" → "Installa pagina come app..."',
        desc: 'Nel menu ⋮ apri "Trasmetti, salva e condividi" e clicca "Installa pagina come app..." (o "Installa Libreria 2ALD...").',
      },
      {
        icon: CheckCircle2,
        title: '3. Conferma cliccando "Installa"',
        desc: 'Si aprirà subito in una finestra dedicata come una vera app desktop e verrà salvata tra le applicazioni del PC.',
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

  const { subtitle, steps } = getStepsForPlatform(activeTab, deviceInfo);
  const platformTabs = [
    { id: 'ios', label: 'iPhone / iPad' },
    { id: 'android', label: 'Android' },
    { id: 'desktop', label: 'PC / Mac' },
  ];

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copiato! Aprilo nel browser per installare l’app.');
    } catch {
      toast.info('Copia l’indirizzo dalla barra del browser.');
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
                Installa o aggiungi alla Home
              </h2>
              <p className="text-caption font-semibold text-[var(--brand-soft-text)] mt-0.5 truncate">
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
              className="w-full py-2.5 sm:py-3 px-4 rounded-xl sm:rounded-2xl btn-brand font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Download size={17} strokeWidth={2} />
              <span>Installa subito con un clic</span>
            </button>
          )}

          {deviceInfo.isInAppBrowser && (
            <div className="rounded-2xl bg-[var(--warn-soft)] text-[var(--warn-text)] p-3.5 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle size={16} strokeWidth={2} className="shrink-0 mt-0.5" />
                <p className="text-xs font-medium leading-relaxed text-pretty">
                  Hai aperto il sito dentro un’app (es. WhatsApp o Instagram). Per installarla, apri questo link in{' '}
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
                  <p className="text-caption sm:text-xs text-[var(--ink-secondary)] mt-0.5 leading-relaxed text-pretty">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-1">
            {(deviceInfo.isInAppBrowser ||
              (activeTab === 'ios' && deviceInfo.browser === 'chrome') ||
              (activeTab === 'desktop' && deviceInfo.browser === 'firefox')) && (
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
