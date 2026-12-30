import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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

  useEffect(() => {
    const onScroll = () => {
      // setState con stesso valore: React non ri-renderizza, scroll fluido.
      setShowScrollTop(window.scrollY > 420);
      setScrolled(window.scrollY > 28);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
    <div className="relative min-h-[100dvh] flex flex-col">
      <div className="ambient-bg-canvas" aria-hidden="true" />

      {/* Sticky Translucent Header: logo+titolo compatti, azioni circolari.
          Su mobile restano tema + avatar + logout (icona); il download
          compare solo se l'installazione nativa e' davvero disponibile
          (altrimenti vive in banner/profilo/login, niente affollamento). */}
      <header data-scrolled={scrolled} className="app-header sticky top-0 z-40 chrome-translucent border-b border-[var(--border-subtle)] pt-safe">
        <div className={`app-header-inner max-w-[1380px] mx-auto px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 ${scrolled ? 'h-12 sm:h-14' : 'h-14 sm:h-16'}`}>
          <button
            type="button"
            onClick={() => onChangeTab('catalogo')}
            aria-label="Libreria 2ALD, vai al catalogo"
            className="app-header-logo flex items-center gap-2 text-left btn-press min-w-0 rounded-full"
          >
            <img
              src="./icons/icon-192.png"
              alt=""
              className="w-8 h-8 sm:w-9 sm:h-9 aspect-square flex-none rounded-[10px] sm:rounded-xl img-outline shadow-xs"
            />
            <span className="font-display text-[15px] sm:text-xl font-bold tracking-tight text-[var(--ink-primary)] whitespace-nowrap truncate">
              Libreria <span className="text-[var(--brand)]">2ALD</span>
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
                          : { backgroundImage: 'linear-gradient(135deg, #2E1065, var(--brand) 58%, var(--brand-to))' }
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
                      className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold leading-none tabular-nums ${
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
                <span className="hidden sm:inline">Installa</span>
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
                <span className="hidden lg:inline px-1.5 py-0.5 rounded-md bg-[var(--warn-soft)] text-[var(--warn-text)] text-[10px] font-bold uppercase whitespace-nowrap">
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
              <span className="hidden sm:inline">Esci</span>
            </button>
          </div>
        </div>

        {isOffline && (
          <div role="status" className="bg-[var(--warn-soft)] text-[var(--warn-text)] border-t border-[var(--border-subtle)] px-4 py-1.5 text-xs font-semibold flex items-center justify-center gap-2">
            <WifiOff size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Connessione assente: stai visualizzando i dati in cache</span>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-[1380px] w-full mx-auto px-3 sm:px-6 pt-3 sm:pt-7 pb-22 md:pb-12">
        {children}
      </main>

      {/* Floating Scroll-to-Top (sopra dock + badge demo, senza coprirli) */}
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
            className="fixed right-3.5 sm:right-6 bottom-[calc(8.1rem+env(safe-area-inset-bottom,0px))] md:bottom-6 z-30 w-11 h-11 rounded-full bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-[var(--shadow-dock)] flex items-center justify-center btn-press"
          >
            <ArrowUp size={17} strokeWidth={2} aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Mobile Floating Glass Dock: icone + etichette sempre visibili,
          pillola attiva elegante dietro la sola icona, badge con bordo */}
      <nav
        aria-label="Menu mobile"
        className="md:hidden fixed inset-x-3 bottom-[max(0.45rem,env(safe-area-inset-bottom,0px))] z-40 max-w-md mx-auto mobile-floating-dock rounded-[26px] p-1.5"
      >
        <div className="grid grid-cols-4 gap-0.5">
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => { try{navigator.vibrate?.(8)}catch{} onChangeTab(tab.id); }}
                aria-current={isActive ? 'page' : undefined}
                aria-label={tab.badgeLabel ? `${tab.mobileLabel || tab.label}, ${tab.badgeLabel}` : undefined}
                className="relative flex flex-col min-h-[56px] items-center justify-center gap-[3px] py-1.5 rounded-[20px] btn-press"
              >
                <span className="relative flex items-center justify-center w-14 h-8">
                  {isActive && (
                    <motion.span
                      layoutId="mobile-tab-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="dock-active-pill absolute inset-0 rounded-full"
                    />
                  )}
                  <Icon
                    size={20}
                    strokeWidth={isActive ? 2.1 : 1.8}
                    aria-hidden="true"
                    className={`relative ${isActive ? 'text-white' : 'text-[var(--ink-secondary)]'}`}
                  />
                  {tab.badge && <PopBadge value={tab.badge} tone={tab.badgeTone === 'danger' ? 'danger' : 'brand'} />}
                </span>
                <span
                  className={`text-[10.5px] leading-[1.15] ${
                    isActive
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
