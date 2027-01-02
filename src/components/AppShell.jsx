import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import {
  BookOpen,
  Backpack,
  MessageSquareHeart,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  LogOut,
  Download,
  WifiOff,
  Sun,
  Moon,
  ArrowUp,
} from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary';
import { useTheme } from '../hooks/useTheme';
import { Avatar } from './Avatar';
import { isScaduto } from '../lib/utils';

function PopBadge({ value, tone, className = 'dock-badge' }) {
  return (
    <motion.span
      key={value}
      aria-hidden="true"
      data-tone={tone}
      initial={{ scale: 0.4, opacity: 0 }}
      animate={{ scale: [1.35, 1], opacity: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 20 }}
      className={className}
    >
      {value}
    </motion.span>
  );
}

export function AppShell({ activeTab, onChangeTab, onOpenProfile, pwa, children }) {
  const {
    user,
    userData,
    isAdmin,
    isGod,
    books,
    requests,
    now,
    isOffline,
    logout,
  } = useLibrary();

  const { resolvedTheme, toggleQuickTheme } = useTheme();
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const reduceMotion = useReducedMotion();

  /* Scroll: un solo listener passive, lavoro rimandato a rAF e setState
     solo quando il valore cambia davvero. Isteresi sulle soglie: niente
     flicker di ombra/scala se ci si ferma esattamente sulla soglia.
     L'altezza header NON cambia mai (vedi sotto): niente layout shift,
     niente oscillazione scrollY <-> altezza, niente salti. */
  useEffect(() => {
    let raf = 0;
    let lastScrolled = window.scrollY > 28;
    let lastTop = window.scrollY > 420;
    let anchor = window.scrollY; // ultimo punto in cui la direzione e' cambiata
    let compact = false;
    const root = document.documentElement;
    setScrolled(lastScrolled);
    setShowScrollTop(lastTop);
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      // Telefono: scorrendo in giu' l'header si ritira (solo transform),
      // risalendo torna subito. Vicino alla cima e' sempre visibile.
      const nextCompact = y < 260 ? false : compact ? y > anchor - 24 : y > anchor + 24;
      if (nextCompact !== compact) {
        compact = nextCompact;
        anchor = y;
        root.toggleAttribute('data-compact', compact);
      } else {
        anchor = compact ? Math.max(anchor, y) : Math.min(anchor, y);
      }
      const nextScrolled = lastScrolled ? y > 10 : y > 40;
      const nextTop = lastTop ? y > 360 : y > 420;
      if (nextScrolled !== lastScrolled) { lastScrolled = nextScrolled; setScrolled(nextScrolled); }
      if (nextTop !== lastTop) { lastTop = nextTop; setShowScrollTop(nextTop); }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      root.removeAttribute('data-compact');
    };
  }, []);

  /* --- Dock liquid glass (mobile) ---
     Un solo indicatore vetro assoluto nella dock: a riposo sta dietro
     l'icona attiva; premendo e trascinando segue il dito (pointer
     events + setPointerCapture dopo la soglia di drag, cosi' il tap
     normale e il click da tastiera restano quelli dei <button>),
     si allunga con la velocita' (stretch elastico) e al rilascio
     scatta con una molla sulla tab piu' vicina, cambiandola.
     Solo transform/opacity: la dock fixed non si muove mai in verticale. */
  const dockRef = useRef(null);
  const dockBtnRefs = useRef([]);
  const pillX = useMotionValue(0);
  const pillScaleX = useMotionValue(1);
  const pillScaleY = useMotionValue(1);
  const pillAnimRef = useRef(null);
  const dragRef = useRef(null); // { pointerId, startX, lastX, lastT, dragging, preview }
  const suppressClickUntilRef = useRef(0);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const [dockPreview, setDockPreview] = useState(null); // idx sotto il dito durante il drag
  const [dockPressed, setDockPressed] = useState(false);
  const PILL_W = 56; // w-14, come la vecchia pillola dietro l'icona

  const dockCenters = () => {
    const dock = dockRef.current;
    if (!dock) return [];
    const dockRect = dock.getBoundingClientRect();
    return dockBtnRefs.current.map((btn) => {
      if (!btn) return 0;
      const r = btn.getBoundingClientRect();
      return r.left - dockRect.left + r.width / 2;
    });
  };

  const stopPillAnim = () => { pillAnimRef.current?.stop(); pillAnimRef.current = null; };

  const springPillTo = (centerX, instant = false) => {
    stopPillAnim();
    const target = centerX - PILL_W / 2;
    if (instant || reduceMotion) { pillX.set(target); return; }
    pillAnimRef.current = animate(pillX, target, { type: 'spring', stiffness: 520, damping: 34, mass: 0.9 });
  };

  const springPillScale = (sx, sy) => {
    if (reduceMotion) { pillScaleX.set(1); pillScaleY.set(1); return; }
    animate(pillScaleX, sx, { type: 'spring', stiffness: 420, damping: 26 });
    animate(pillScaleY, sy, { type: 'spring', stiffness: 420, damping: 26 });
  };

  const myLoans = books.filter((b) => b.noleggiato_da_uid === user?.uid);
  const myExpiredCount = myLoans.filter((b) => isScaduto(b.scadenza, now)).length;
  const pendingCount = requests.length;

  const primaryTabs = [
    { id: 'catalogo', label: 'Catalogo', icon: BookOpen },
    {
      id: 'prestiti',
      label: 'I Miei Libri',
      mobileLabel: 'Miei Libri',
      icon: Backpack,
      badge: myExpiredCount > 0 ? myExpiredCount : myLoans.length > 0 ? myLoans.length : null,
      badgeTone: myExpiredCount > 0 ? 'danger' : 'brand',
      badgeLabel:
        myExpiredCount > 0
          ? `${myExpiredCount} prestiti scaduti`
          : myLoans.length > 0
            ? `${myLoans.length} libri in prestito`
            : null,
    },
    { id: 'recensioni', label: 'Social', icon: MessageSquareHeart },
    { id: 'proponi', label: 'Proponi', icon: PlusCircle },
  ];

  const activeDockIdx = primaryTabs.findIndex((t) => t.id === activeTab);

  // Posizione a riposo dell'indicatore: segue la tab attiva (tap,
  // tastiera, cambio da header) con la molla; istantanea al primo
  // layout e al resize. Se la tab attiva non e' nella dock (admin/god)
  // l'indicatore si nasconde (opacity via style sotto).
  const pillPlacedRef = useRef(false);
  useLayoutEffect(() => {
    if (activeDockIdx < 0 || dragRef.current?.dragging) return;
    const centers = dockCenters();
    if (!centers.length) return;
    springPillTo(centers[activeDockIdx], !pillPlacedRef.current);
    pillPlacedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDockIdx]);

  useEffect(() => {
    const dock = dockRef.current;
    if (!dock || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (dragRef.current?.dragging || activeDockIdx < 0) return;
      const centers = dockCenters();
      if (centers.length) springPillTo(centers[activeDockIdx], true);
    });
    ro.observe(dock);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDockIdx]);

  const nearestDockIdx = (centers, x) => {
    let best = 0;
    let bestDist = Infinity;
    centers.forEach((c, i) => {
      const d = Math.abs(c - x);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    return best;
  };

  const onDockPointerDown = (e) => {
    if (reduceMotion || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const dock = dockRef.current;
    if (!dock) return;
    const rect = dock.getBoundingClientRect();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      lastX: e.clientX,
      lastT: e.timeStamp,
      dragging: false,
      preview: nearestDockIdx(dockCenters(), e.clientX - rect.left),
    };
    setDockPressed(true);
    setDockPreview(dragRef.current.preview);
    // Come su iOS: alla pressione il vetro scivola sotto il dito e si
    // gonfia; se poi e' un tap, il click cambia tab e resta li'.
    const centers = dockCenters();
    if (centers.length) springPillTo(centers[dragRef.current.preview]);
    springPillScale(1.14, 1.08);
  };

  const onDockPointerLeave = () => {
    const drag = dragRef.current;
    if (!drag || drag.dragging) return;
    // Dito uscito dalla dock prima del drag: annulla la pressione.
    dragRef.current = null;
    setDockPressed(false);
    setDockPreview(null);
    springPillScale(1, 1);
    const centers = dockCenters();
    if (activeDockIdx >= 0 && centers.length) springPillTo(centers[activeDockIdx]);
  };

  const onDockPointerMove = (e) => {
    const drag = dragRef.current;
    const dock = dockRef.current;
    if (!drag || !dock || e.pointerId !== drag.pointerId) return;
    const rect = dock.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const centers = dockCenters();
    if (!centers.length) return;

    if (!drag.dragging) {
      // Sotto soglia e' un tap: niente capture, il click del button
      // resta intatto. Oltre soglia parte il drag vero.
      if (Math.abs(e.clientX - drag.startX) < 10) return;
      drag.dragging = true;
      try { dock.setPointerCapture(e.pointerId); } catch { /* capture non disponibile */ }
      stopPillAnim();
    }

    // Il vetro segue il dito; oltre le tab estreme resiste (rubber-band).
    const min = centers[0];
    const max = centers[centers.length - 1];
    const clamped = x < min ? min + (x - min) * 0.35 : x > max ? max + (x - max) * 0.35 : x;
    pillX.set(clamped - PILL_W / 2);

    // Stretch elastico proporzionale alla velocita' del dito.
    const dt = Math.max(1, e.timeStamp - drag.lastT);
    const velocity = Math.abs(e.clientX - drag.lastX) / dt; // px/ms
    drag.lastX = e.clientX;
    drag.lastT = e.timeStamp;
    const stretch = Math.min(1.45, 1.14 + velocity * 0.22);
    springPillScale(stretch, stretch > 1.25 ? 1.02 : 1.08);

    const preview = nearestDockIdx(centers, x);
    if (preview !== drag.preview) {
      drag.preview = preview;
      setDockPreview(preview);
      try { navigator.vibrate?.(4); } catch { /* niente aptica */ }
    } else if (dockPreview !== preview) {
      setDockPreview(preview);
    }
  };

  const endDockDrag = (e, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    dragRef.current = null;
    setDockPressed(false);
    setDockPreview(null);
    springPillScale(1, 1);
    if (!drag.dragging) {
      // Tap: ci pensa il click del button. Se il click non arriva
      // (rilascio fuori dal button) o e' un annullamento, il vetro
      // torna sulla tab attiva invece di restare sotto il dito.
      const centers = dockCenters();
      const backToActive = () => {
        if (activeDockIdx >= 0 && centers.length) springPillTo(centers[activeDockIdx]);
      };
      if (cancelled) backToActive();
      else if (drag.preview !== activeDockIdx) {
        const tabAtPress = activeTab;
        setTimeout(() => {
          if (!dragRef.current && activeTabRef.current === tabAtPress) backToActive();
        }, 150);
      }
      return;
    }
    // Drag vero: il click che segue non deve riattivare la tab di partenza.
    suppressClickUntilRef.current = Date.now() + 400;
    const centers = dockCenters();
    if (!centers.length) return;
    const targetIdx = cancelled ? activeDockIdx : drag.preview;
    if (targetIdx >= 0) springPillTo(centers[targetIdx]);
    if (!cancelled && targetIdx >= 0 && primaryTabs[targetIdx].id !== activeTab) {
      try { navigator.vibrate?.(8); } catch { /* niente aptica */ }
      onChangeTab(primaryTabs[targetIdx].id);
    }
  };

  const desktopTabs = [
    ...primaryTabs,
    ...(isAdmin
      ? [
          {
            id: 'admin',
            label: 'Admin',
            icon: ShieldCheck,
            badge: pendingCount > 0 ? pendingCount : null,
            badgeTone: 'warn',
            badgeLabel: pendingCount > 0 ? `${pendingCount} richieste in attesa` : null,
          },
        ]
      : []),
    ...(isGod ? [{ id: 'god', label: "L'Olimpo", icon: Sparkles }] : []),
  ];

  const displayName = userData.nome || user?.displayName || 'Lettore';
  const installLabel = pwa?.installLabel || "Installa l'app";

  return (
    <div className="relative min-h-[100svh] flex flex-col">
      <div className="ambient-bg-canvas" aria-hidden="true" />

      {/* Sticky Translucent Header: logo+titolo compatti, azioni circolari.
          Su mobile restano tema + avatar + logout (icona); il download
          compare solo se l'installazione nativa e' davvero disponibile
          (altrimenti vive in banner/profilo/login, niente affollamento). */}
      <header data-scrolled={scrolled} className="app-header sticky top-0 z-40 chrome-translucent border-b border-[var(--border-subtle)] pt-safe">
        {/* Altezza FISSA sempre (h-14 / sm:h-16 = --header-h in index.css):
            il compattamento allo scroll e' solo transform su logo/azioni
            + ombra. Cambiare altezza a uno sticky sposta tutto il
            contenuto e fa oscillare lo scroll: era il salto sopra/sotto. */}
        <div className="app-header-inner max-w-[1380px] mx-auto px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 h-14 sm:h-16">
          <button
            type="button"
            onClick={() => onChangeTab('catalogo')}
            aria-label="Libreria 2ALD, vai al catalogo"
            className="app-header-logo flex items-center gap-2 text-left btn-press min-w-0 md:shrink-0 rounded-full"
          >
            <img
              src="./icons/icon-192.png"
              alt=""
              className="w-8 h-8 sm:w-9 sm:h-9 aspect-square flex-none rounded-[10px] sm:rounded-xl img-outline shadow-xs"
            />
            <span className="font-display text-[15px] sm:text-xl font-bold tracking-tight text-[var(--ink-primary)] whitespace-nowrap truncate">
              {/* Con i tasti admin sul telefono non c'e' posto per tutto */}
              <span className={isAdmin ? 'hidden sm:inline md:hidden 2xl:inline' : ''}>Libreria </span>
              <span className="text-[var(--brand-soft-text)]">2ALD</span>
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav
            aria-label="Navigazione principale"
            className="hidden md:flex items-center gap-1 p-1 rounded-2xl bg-[var(--bg-subtle)] shrink-0"
          >
            {desktopTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={tab.badgeLabel ? `${tab.label}, ${tab.badgeLabel}` : undefined}
                  className={`relative z-10 inline-flex items-center gap-1.5 lg:gap-2 md:px-2.5 lg:px-3.5 min-h-[40px] py-2 rounded-xl md:text-xs lg:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors btn-press ${
                    isActive
                      ? 'text-white'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      style={
                        tab.id === 'god'
                          ? { backgroundColor: '#171C28' }
                          : { backgroundImage: 'linear-gradient(135deg, #2E1065, var(--brand-fill) 58%, var(--brand-fill-to))' }
                      }
                      className="absolute inset-0 rounded-xl -z-10 shadow-sm"
                    />
                  )}
                  <Icon size={16} strokeWidth={1.85} aria-hidden="true" />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <motion.span
                      key={tab.badge}
                      aria-hidden="true"
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: [1.35, 1], opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                      className={`px-1.5 py-0.5 rounded-full text-caption font-bold leading-none tabular-nums ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : tab.badgeTone === 'danger'
                          ? 'bg-[#DC2626] text-white'
                          : tab.badgeTone === 'warn'
                          ? 'bg-[var(--warn-soft)] text-[var(--warn-text)]'
                          : 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                      }`}
                    >
                      {tab.badge}
                    </motion.span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Actions: cerchi 40px (44 su touch via .icon-btn) */}
          <div className="app-header-actions flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => onChangeTab('admin')}
                aria-label={pendingCount > 0 ? `Pannello Admin, ${pendingCount} richieste in attesa` : 'Pannello Admin'}
                aria-current={activeTab === 'admin' ? 'page' : undefined}
                className={`md:hidden icon-btn relative btn-press ${
                  activeTab === 'admin' ? 'btn-brand text-white' : ''
                }`}
              >
                <ShieldCheck size={17} strokeWidth={1.85} aria-hidden="true" />
                {pendingCount > 0 && <PopBadge value={pendingCount} tone="danger" />}
              </button>
            )}

            {isGod && (
              <button
                type="button"
                onClick={() => onChangeTab('god')}
                aria-label="L'Olimpo"
                aria-current={activeTab === 'god' ? 'page' : undefined}
                className={`md:hidden icon-btn btn-press ${
                  activeTab === 'god' ? 'bg-[#171C28] text-white' : ''
                }`}
              >
                <Sparkles size={17} strokeWidth={1.85} aria-hidden="true" />
              </button>
            )}

            {/* Quick Theme Toggle */}
            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label={resolvedTheme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
              title="Cambia tema Chiaro/Scuro"
              className="icon-btn btn-press overflow-hidden"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={resolvedTheme}
                  initial={{ rotate: -40, scale: 0.6, opacity: 0 }}
                  animate={{ rotate: 0, scale: 1, opacity: 1 }}
                  exit={{ rotate: 40, scale: 0.6, opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  className="flex items-center justify-center"
                >
                  {resolvedTheme === 'dark' ? (
                    <Sun size={17} strokeWidth={1.85} aria-hidden="true" />
                  ) : (
                    <Moon size={17} strokeWidth={1.85} aria-hidden="true" />
                  )}
                </motion.span>
              </AnimatePresence>
            </button>

            {/* Installa: mobile solo con prompt nativo reale, compatto;
                da sm in su pillola con etichetta piattaforma corretta */}
            {pwa?.canInstall && (
              <button
                type="button"
                onClick={pwa.triggerInstall}
                aria-label={installLabel}
                title={installLabel}
                className={`icon-btn relative btn-press text-[var(--brand-soft-text)] sm:w-auto sm:px-3.5 sm:gap-1.5 text-xs font-bold ${
                  pwa.canPromptNative ? '' : 'hidden sm:inline-flex'
                }`}
              >
                <Download size={16} strokeWidth={1.9} aria-hidden="true" />
                <span className={isAdmin ? 'hidden 2xl:inline' : 'hidden sm:inline'}>Installa</span>
                {pwa.canPromptNative && (
                  <span
                    aria-hidden="true"
                    className="sm:hidden absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#059669]"
                  />
                )}
              </button>
            )}

            {/* Profilo: avatar perfettamente rotondo, nome solo su lg */}
            <button
              type="button"
              onClick={onOpenProfile}
              aria-label={`Profilo di ${displayName}`}
              title={displayName}
              className="h-10 min-w-10 lg:min-w-0 flex-none flex items-center gap-2 p-[3px] lg:pr-3 rounded-full bg-[var(--bg-card-solid)] shadow-[var(--shadow-card)] btn-press"
            >
              <Avatar src={userData.avatar} name={displayName} size="header" />
              <span className="hidden lg:inline text-xs font-bold text-[var(--ink-primary)] max-w-[190px] xl:max-w-[230px] truncate">
                {displayName}
              </span>
              {userData.badge && (
                <span className={`hidden ${isAdmin ? '2xl:inline' : 'lg:inline'} px-1.5 py-0.5 rounded-md bg-[var(--warn-soft)] text-[var(--warn-text)] text-micro font-bold uppercase whitespace-nowrap`}>
                  {userData.badge}
                </span>
              )}
            </button>

            {/* Logout: icona chiara circolare su mobile (nel profilo non
                c'e' un logout), pillola con testo da sm in su */}
            <button
              type="button"
              onClick={logout}
              aria-label="Esci dall'account"
              title="Esci"
              className="icon-btn btn-press hover:text-[var(--danger-text)] sm:w-auto sm:px-3.5 sm:gap-1.5 text-xs font-semibold"
            >
              <LogOut size={16} strokeWidth={1.85} aria-hidden="true" />
              <span className={isAdmin ? 'hidden 2xl:inline' : 'hidden sm:inline'}>Esci</span>
            </button>
          </div>
        </div>

        {isOffline && (
          <div role="status" className="absolute inset-x-0 top-full bg-[var(--warn-soft)] text-[var(--warn-text)] border-b border-[var(--border-subtle)] px-4 py-1.5 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm">
            <WifiOff size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Connessione assente: stai visualizzando i dati in cache</span>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-[1380px] w-full mx-auto px-3 sm:px-6 pt-3 sm:pt-7 pb-22 md:pb-12">
        {children}
      </main>

      {/* Torna in cima: solo PC. Sul telefono copriva i pulsanti delle card,
          li' basta ritoccare la sezione attiva nella dock. */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            aria-label="Torna in cima"
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.9 }}
            transition={{ duration: 0.18 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="hidden md:flex fixed right-6 bottom-6 z-30 w-11 h-11 rounded-full bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-[var(--shadow-dock)] items-center justify-center btn-press"
          >
            <ArrowUp size={17} strokeWidth={2} aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Mobile Floating Glass Dock liquid glass: indicatore vetro unico
          che segue il dito in drag (vedi handler sopra), tap e tastiera
          invariati sui button. La dock e' fixed e non si muove mai in
          verticale: si muove solo l'indicatore, in transform. */}
      <nav
        ref={dockRef}
        aria-label="Menu mobile"
        onPointerDown={onDockPointerDown}
        onPointerMove={onDockPointerMove}
        onPointerUp={(e) => endDockDrag(e)}
        onPointerCancel={(e) => endDockDrag(e, true)}
        onPointerLeave={onDockPointerLeave}
        onContextMenu={(e) => e.preventDefault()}
        className="md:hidden fixed inset-x-3 bottom-[max(0.45rem,env(safe-area-inset-bottom,0px))] z-40 max-w-md mx-auto mobile-floating-dock dock-liquid rounded-[26px] p-1.5"
      >
        {/* Indicatore: top = padding dock (6px) + padding button (6px),
            altezza = icona (32px). Dietro icone/etichette/badge (z-0),
            badge e icone restano leggibili sopra il vetro. */}
        <motion.span
          aria-hidden="true"
          data-pressed={dockPressed || undefined}
          style={{
            x: pillX,
            scaleX: pillScaleX,
            scaleY: pillScaleY,
            opacity: activeDockIdx >= 0 || dockPreview !== null ? 1 : 0,
          }}
          className="dock-liquid-indicator absolute left-0 top-3 z-0 h-8 w-14 rounded-full pointer-events-none"
        />
        <div className="relative z-10 grid grid-cols-4 gap-0.5">
          {primaryTabs.map((tab, idx) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            // Durante il drag l'evidenza segue il dito (anteprima),
            // aria-current resta sulla tab attiva finche' non si rilascia.
            const isHighlighted = dockPreview !== null ? dockPreview === idx : isActive;
            return (
              <button
                key={tab.id}
                ref={(el) => { dockBtnRefs.current[idx] = el; }}
                type="button"
                onClick={() => {
                  if (Date.now() < suppressClickUntilRef.current) return;
                  try { navigator.vibrate?.(8); } catch { /* niente aptica */ }
                  onChangeTab(tab.id);
                }}
                aria-current={isActive ? 'page' : undefined}
                aria-label={tab.badgeLabel ? `${tab.mobileLabel || tab.label}, ${tab.badgeLabel}` : undefined}
                className="relative flex flex-col min-h-[56px] items-center justify-center gap-[3px] py-1.5 rounded-[20px]"
              >
                <span
                  data-dock={tab.id}
                  className="relative flex items-center justify-center w-14 h-8"
                >
                  <Icon
                    size={20}
                    strokeWidth={isHighlighted ? 2.1 : 1.8}
                    aria-hidden="true"
                    className={`relative transition-colors duration-150 ${isHighlighted ? 'text-white' : 'text-[var(--ink-secondary)]'}`}
                  />
                  {tab.badge && <PopBadge value={tab.badge} tone={tab.badgeTone === 'danger' ? 'danger' : 'brand'} />}
                </span>
                <span
                  className={`text-micro leading-[1.15] transition-colors duration-150 ${
                    isHighlighted
                      ? 'font-bold text-[var(--brand-soft-text)]'
                      : 'font-medium text-[var(--ink-secondary)]'
                  }`}
                >
                  {tab.mobileLabel || tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
