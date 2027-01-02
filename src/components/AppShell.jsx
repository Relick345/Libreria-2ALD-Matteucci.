import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Backpack,
  MessageSquareHeart,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  Download,
  WifiOff,
  Sun,
  Moon,
  ArrowUp,
} from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary';
import { useTheme } from '../hooks/useTheme';
import { Avatar } from './Avatar';
import { LiquidDock, PopBadge } from './LiquidDock';
import { isScaduto } from '../lib/utils';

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
  } = useLibrary();

  const { resolvedTheme, toggleQuickTheme } = useTheme();
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [scrolled, setScrolled] = useState(false);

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

  const { loans, expired } = useMemo(() => {
    const mine = books.filter((b) => b.noleggiato_da_uid === user?.uid);
    return { loans: mine.length, expired: mine.filter((b) => isScaduto(b.scadenza, now)).length };
  }, [books, now, user?.uid]);
  const pendingCount = requests.length;

  // Stesso array finche' i numeri non cambiano: la dock non si ridisegna.
  const primaryTabs = useMemo(
    () => [
      { id: 'catalogo', label: 'Catalogo', icon: BookOpen },
      {
        id: 'prestiti',
        label: 'I Miei Libri',
        mobileLabel: 'Miei Libri',
        icon: Backpack,
        badge: expired || loans || null,
        badgeTone: expired > 0 ? 'danger' : 'brand',
        badgeLabel: expired > 0 ? `${expired} prestiti scaduti` : loans > 0 ? `${loans} libri in prestito` : null,
      },
      { id: 'recensioni', label: 'Social', icon: MessageSquareHeart },
      { id: 'proponi', label: 'Proponi', icon: PlusCircle },
    ],
    [loans, expired]
  );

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
          Su mobile restano tema + avatar (Esci sta nel profilo); il download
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

      <LiquidDock tabs={primaryTabs} activeTab={activeTab} onChangeTab={onChangeTab} />
    </div>
  );
}
