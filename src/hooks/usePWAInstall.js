import { useEffect, useState, useCallback } from 'react';

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOSSafari, setIsIOSSafari] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const checkStandalone = () => {
      const standaloneMatch = window.matchMedia?.('(display-mode: standalone)')?.matches;
      const iosStandalone = window.navigator.standalone === true;
      setIsStandalone(Boolean(standaloneMatch || iosStandalone));
    };
    checkStandalone();

    const ua = window.navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setIsIOSSafari(isIOS);

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    const mq = window.matchMedia?.('(display-mode: standalone)');
    mq?.addEventListener?.('change', checkStandalone);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mq?.removeEventListener?.('change', checkStandalone);
    };
  }, []);

  const canPromptNative = Boolean(deferredPrompt);
  const canInstall = !isStandalone && (canPromptNative || isIOSSafari);

  const triggerInstall = useCallback(async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setDeferredPrompt(null);
        }
      } catch {
        // Ignore user dismiss errors
      }
      return;
    }
    if (isIOSSafari) {
      setShowIOSGuide(true);
    }
  }, [deferredPrompt, isIOSSafari]);

  return {
    isStandalone,
    isIOSSafari,
    canPromptNative,
    canInstall,
    showIOSGuide,
    setShowIOSGuide,
    triggerInstall,
  };
}
