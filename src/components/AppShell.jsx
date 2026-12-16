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

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 420);
    };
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
          },
        ]
      : []),
    ...(isGod ? [{ id: 'god', label: "L'Olimpo", icon: Sparkles }] : []),
  ];

  const displayName = userData.nome || user?.displayName || 'Lettore';

  return (
    <div className="relative min-h-[100dvh] flex flex-col">
      <div className="ambient-bg-canvas" aria-hidden="true" />

      {/* Sticky Translucent Header */}
      <header className="sticky top-0 z-40 chrome-translucent border-b border-[var(--border-subtle)] pt-safe">
        <div className="max-w-[1380px] mx-auto px-3 sm:px-6 h-12 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => onChangeTab('catalogo')}
            className="flex items-center gap-2 sm:gap-2.5 text-left btn-press shrink-0 whitespace-nowrap"
          >
            <img
              src="./icons/icon-192.png"
              alt="Libreria 2ALD"
              className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl img-outline shrink-0 shadow-xs"
            />
            <span className="font-display text-base sm:text-xl font-bold tracking-tight text-[var(--ink-primary)] whitespace-nowrap">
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
                  className={`relative z-10 inline-flex items-center gap-1.5 lg:gap-2 md:px-2.5 lg:px-3.5 py-2 rounded-xl md:text-xs lg:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors btn-press ${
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
                          : { backgroundImage: 'linear-gradient(135deg, var(--brand), var(--brand-to))' }
                      }
                      className="absolute inset-0 rounded-xl -z-10 shadow-sm"
                    />
                  )}
                  <Icon size={16} strokeWidth={1.85} />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold leading-none tabular-nums ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : tab.badgeTone === 'danger'
                          ? 'bg-[var(--danger)] text-white'
                          : tab.badgeTone === 'warn'
                          ? 'bg-[var(--warn-soft)] text-[var(--warn-text)]'
                          : 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => onChangeTab('admin')}
                aria-label="Pannello Admin"
                className={`md:hidden relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center btn-press ${
                  activeTab === 'admin'
                    ? 'btn-brand'
                    : 'bg-[var(--bg-card-solid)] text-[var(--ink-secondary)] shadow-[var(--shadow-card)]'
                }`}
              >
                <ShieldCheck size={15} strokeWidth={1.75} />
                {pendingCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--danger)] text-white text-[9.5px] font-bold flex items-center justify-center tabular-nums">
                    {pendingCount}
                  </span>
                )}
              </button>
            )}

            {isGod && (
              <button
                type="button"
                onClick={() => onChangeTab('god')}
                aria-label="L'Olimpo"
                className={`md:hidden w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center btn-press ${
                  activeTab === 'god'
                    ? 'bg-[#171C28] text-white'
                    : 'bg-[var(--bg-card-solid)] text-[var(--ink-secondary)] shadow-[var(--shadow-card)]'
                }`}
              >
                <Sparkles size={15} strokeWidth={1.75} />
              </button>
            )}

            {/* Quick Theme Toggle */}
            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label={resolvedTheme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
              title="Cambia tema Chiaro/Scuro"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-[var(--bg-card-solid)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] shadow-[var(--shadow-card)] flex items-center justify-center btn-press overflow-hidden"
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
                    <Sun size={15} strokeWidth={1.8} />
                  ) : (
                    <Moon size={15} strokeWidth={1.8} />
                  )}
                </motion.span>
              </AnimatePresence>
            </button>

            {pwa?.canInstall && (
              <button
                type="button"
                onClick={pwa.triggerInstall}
                aria-label={pwa.canPromptNative ? 'Installa Libreria 2ALD' : 'Installa o aggiungi alla schermata Home'}
                title={
                  pwa.canPromptNative
                    ? 'Installa subito sul dispositivo'
                    : `Aggiungi alla Home (${pwa.deviceInfo?.osLabel || 'App'})`
                }
                className="relative w-8 h-8 sm:w-auto sm:h-9 sm:px-3 rounded-lg sm:rounded-xl bg-[var(--bg-card-solid)] text-[var(--brand-soft-text)] shadow-[var(--shadow-card)] inline-flex items-center justify-center gap-1.5 text-xs font-bold btn-press"
              >
                <Download size={15} strokeWidth={1.85} />
                <span className="hidden sm:inline">{pwa.canPromptNative ? 'Installa' : 'App'}</span>
                {pwa.canPromptNative && (
                  <span
                    aria-hidden="true"
                    className="sm:hidden absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#10B981]"
                  />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenProfile}
              title={displayName}
              className="flex items-center gap-2 pl-1 pr-1.5 sm:pl-1.5 sm:pr-2.5 py-0.5 sm:py-1 rounded-full bg-[var(--bg-card-solid)] shadow-[var(--shadow-card)] btn-press shrink-0"
            >
              <Avatar src={userData.avatar} name={displayName} size="sm" />
              <span className="hidden lg:inline text-xs font-bold text-[var(--ink-primary)] max-w-[190px] xl:max-w-[230px] truncate">
                {displayName}
              </span>
              {userData.badge && (
                <span className="hidden lg:inline px-1.5 py-0.5 rounded-md bg-[var(--warn-soft)] text-[var(--warn-text)] text-[10px] font-bold uppercase whitespace-nowrap">
                  {userData.badge}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              aria-label="Esci dall'account"
              title="Esci"
              className="w-8 h-8 sm:w-auto sm:px-3 sm:h-9 rounded-lg sm:rounded-xl bg-[var(--bg-card-solid)] text-[var(--ink-secondary)] hover:text-[var(--danger-text)] shadow-[var(--shadow-card)] inline-flex items-center justify-center gap-1.5 text-xs font-semibold btn-press"
            >
              <LogOut size={14} strokeWidth={1.75} />
              <span className="hidden sm:inline">Esci</span>
            </button>
          </div>
        </div>

        {isOffline && (
          <div className="bg-[var(--warn-soft)] text-[var(--warn-text)] border-t border-[var(--border-subtle)] px-4 py-1.5 text-xs font-semibold flex items-center justify-center gap-2">
            <WifiOff size={14} strokeWidth={1.75} />
            <span>Connessione assente: stai visualizzando i dati in cache</span>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-[1380px] w-full mx-auto px-3 sm:px-6 pt-3 sm:pt-7 pb-22 md:pb-12">
        {children}
      </main>

      {/* Floating Scroll-to-Top */}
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
            className="fixed right-3.5 sm:right-6 bottom-[calc(4.4rem+env(safe-area-inset-bottom,0px))] md:bottom-6 z-30 w-10 h-10 rounded-full bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-[var(--shadow-dock)] flex items-center justify-center btn-press"
          >
            <ArrowUp size={17} strokeWidth={2} />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Mobile Native Floating Glass Dock */}
      <nav
        aria-label="Menu mobile"
        className="md:hidden fixed inset-x-3 bottom-[max(0.45rem,env(safe-area-inset-bottom,0px))] z-40 max-w-md mx-auto mobile-floating-dock rounded-[20px] p-1"
      >
        <div className="grid grid-cols-4 gap-0.5">
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`relative z-10 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-[16px] transition-colors btn-press ${
                  isActive ? 'text-white' : 'text-[var(--ink-secondary)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-tab-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    style={{ backgroundImage: 'linear-gradient(135deg, var(--brand), var(--brand-to))' }}
                    className="absolute inset-0 rounded-[16px] shadow-sm -z-10"
                  />
                )}
                <motion.div
                  animate={isActive ? { scale: 1.06 } : { scale: 1 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                  className="relative"
                >
                  <Icon size={17} strokeWidth={isActive ? 2.1 : 1.75} />
                  {tab.badge && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[14px] h-[14px] px-1 rounded-full text-[9px] font-bold flex items-center justify-center tabular-nums ${
                        isActive
                          ? 'bg-white text-[var(--brand)]'
                          : tab.badgeTone === 'danger'
                          ? 'bg-[var(--danger)] text-white'
                          : 'bg-[var(--brand)] text-white'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </motion.div>
                <span className={`text-[9.5px] leading-tight ${isActive ? 'font-bold' : 'font-medium'}`}>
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
