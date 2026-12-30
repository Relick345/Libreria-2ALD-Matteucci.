import { useEffect, useState, useCallback, useMemo } from 'react';

export function detectDeviceAndBrowser(
  userAgent = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '',
  platform = typeof navigator !== 'undefined' ? navigator.platform || '' : '',
  maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0
) {
  const ua = String(userAgent || '');
  const plat = String(platform || '');

  let os = 'other';
  if (/iPad/.test(ua) || (plat === 'MacIntel' && maxTouchPoints > 1)) {
    os = 'ipados';
  } else if (/iPhone|iPod/.test(ua)) {
    os = 'ios';
  } else if (/Android/i.test(ua)) {
    os = 'android';
  } else if (/Macintosh|Mac OS X/i.test(ua) || /Mac/.test(plat)) {
    os = 'macos';
  } else if (/Windows/i.test(ua) || /Win/.test(plat)) {
    os = 'windows';
  } else if (/Linux|X11/i.test(ua) || /Linux/.test(plat)) {
    os = 'linux';
  }

  const isInAppBrowser = /FBAN|FBAV|Instagram|WhatsApp|TikTok|Bytedance|Snapchat|Line\/|;\s*wv\)/i.test(ua);

  let browser = 'other';
  if (isInAppBrowser) {
    browser = 'inapp';
  } else if (/SamsungBrowser/i.test(ua)) {
    browser = 'samsung';
  } else if (/EdgA|EdgiOS|\bEdg\//i.test(ua)) {
    browser = 'edge';
  } else if (/OPR\/|OPT\/|Opera/i.test(ua)) {
    browser = 'opera';
  } else if (/Firefox|FxiOS/i.test(ua)) {
    browser = 'firefox';
  } else if (/Chrome|CriOS/i.test(ua)) {
    browser = 'chrome';
  } else if (/Safari/i.test(ua) && os !== 'android') {
    browser = 'safari';
  }

  const osLabels = {
    ios: 'iPhone',
    ipados: 'iPad',
    android: 'Android',
    macos: 'Mac',
    windows: 'Windows',
    linux: 'Linux',
    other: 'Dispositivo',
  };

  const browserLabels = {
    safari: 'Safari',
    chrome: 'Chrome',
    edge: 'Edge',
    firefox: 'Firefox',
    samsung: 'Samsung Internet',
    opera: 'Opera',
    inapp: 'Browser interno',
    other: 'Browser',
  };

  const platformTab =
    os === 'ios' || os === 'ipados' ? 'ios' : os === 'android' ? 'android' : 'desktop';

  const isAppleMobile = os === 'ios' || os === 'ipados';
  const isMobile = isAppleMobile || os === 'android';
  // Etichetta installazione onesta per piattaforma: su iPhone/iPad si
  // aggiunge alla Home, altrove si installa. Linux/sconosciuto: testo
  // generico senza suffisso (mai "Aggiungi alla Home · Linux").
  const installLabel = isAppleMobile
    ? `Aggiungi alla Home · ${osLabels[os]}`
    : os === 'android'
      ? "Installa l'app · Android"
      : os === 'windows'
        ? "Installa l'app · Windows"
        : os === 'macos'
          ? "Installa l'app · Mac"
          : "Installa l'app";

  return {
    os,
    browser,
    isInAppBrowser,
    osLabel: osLabels[os] || 'Dispositivo',
    browserLabel: browserLabels[browser] || 'Browser',
    platformTab,
    isAppleMobile,
    isMobile,
    installLabel,
  };
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(() =>
    typeof window !== 'undefined' ? window.__pwaDeferredPrompt || null : null
  );
  const [isStandalone, setIsStandalone] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const deviceInfo = useMemo(() => detectDeviceAndBrowser(), []);

  useEffect(() => {
    const checkStandalone = () => {
      const standaloneMatch = window.matchMedia?.('(display-mode: standalone)')?.matches;
      const iosStandalone = window.navigator.standalone === true;
      setIsStandalone(Boolean(standaloneMatch || iosStandalone));
    };
    checkStandalone();

    const syncFromWindow = () => {
      if (window.__pwaDeferredPrompt) {
        setDeferredPrompt(window.__pwaDeferredPrompt);
      }
    };
    syncFromWindow();

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      window.__pwaDeferredPrompt = e;
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      window.__pwaDeferredPrompt = null;
      setDeferredPrompt(null);
      setIsStandalone(true);
      setShowGuide(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('pwa-prompt-ready', syncFromWindow);
    window.addEventListener('appinstalled', handleAppInstalled);
    const mq = window.matchMedia?.('(display-mode: standalone)');
    mq?.addEventListener?.('change', checkStandalone);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('pwa-prompt-ready', syncFromWindow);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mq?.removeEventListener?.('change', checkStandalone);
    };
  }, []);

  const activePrompt =
    deferredPrompt || (typeof window !== 'undefined' ? window.__pwaDeferredPrompt : null);
  const canPromptNative = Boolean(activePrompt);
  const isIOSSafari = deviceInfo.isAppleMobile && deviceInfo.browser === 'safari';
  const canInstall = !isStandalone;

  const openGuide = useCallback(() => {
    setShowGuide(true);
  }, []);

  const triggerInstall = useCallback(async () => {
    const promptEvent =
      deferredPrompt || (typeof window !== 'undefined' ? window.__pwaDeferredPrompt : null);

    if (promptEvent) {
      setDeferredPrompt(null);
      if (typeof window !== 'undefined') window.__pwaDeferredPrompt = null;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice?.outcome === 'accepted') {
          setShowGuide(false);
        }
      } catch {
        setShowGuide(true);
      }
      return;
    }

    setShowGuide(true);
  }, [deferredPrompt]);

  return {
    isStandalone,
    isIOSSafari,
    canPromptNative,
    canInstall,
    // Pronta da mostrare: prompt nativo = installazione diretta.
    installLabel: canPromptNative ? "Installa l'app" : deviceInfo.installLabel,
    deviceInfo,
    showGuide,
    setShowGuide,
    showIOSGuide: showGuide,
    setShowIOSGuide: setShowGuide,
    openGuide,
    triggerInstall,
  };
}
