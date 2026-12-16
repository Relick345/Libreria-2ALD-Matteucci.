import React from 'react';
import { motion } from 'motion/react';
import {
  BookOpen,
  Backpack,
  MessageSquareHeart,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  LogOut,
  Download,
  Share,
  WifiOff,
} from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary';
import { Avatar } from './Avatar';
import { InstallBanner } from './InstallBanner';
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
      {/* Atmospheric warm sunlit background */}
      <div className="ambient-bg-canvas" aria-hidden="true" />

      {/* Sticky Translucent Header */}
      <header className="sticky top-0 z-40 chrome-translucent border-b border-black/[0.06] pt-safe">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onChangeTab('catalogo')}
            className="flex items-center gap-2.5 text-left btn-press"
          >
            <img
              src="./icons/icon-192.png"
              alt="Libreria 2ALD"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl img-outline shrink-0 shadow-xs"
            />
            <span className="font-serif-book text-lg sm:text-xl font-bold tracking-tight text-[#171A21]">
              Libreria <span className="text-[#2B457E]">2ALD</span>
            </span>
          </button>

          {/* Desktop Navigation with Sliding Spring Pill */}
          <nav aria-label="Navigazione principale" className="hidden md:flex items-center gap-1 p-1 rounded-2xl bg-[#F1ECE3]/80">
            {desktopTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeTab(tab.id)}
                  className={`relative z-10 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors btn-press ${
                    isActive
                      ? 'text-white'
                      : 'text-[#535A66] hover:text-[#171A21]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className={`absolute inset-0 rounded-xl -z-10 shadow-sm ${
                        tab.id === 'god'
                          ? 'bg-[#151820]'
                          : 'bg-gradient-to-r from-[#2B457E] to-[#3B57A8]'
                      }`}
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
                          ? 'bg-[#D63E3E] text-white'
                          : tab.badgeTone === 'warn'
                          ? 'bg-[#FEF4E4] text-[#C57811]'
                          : 'bg-[#EBF0FC] text-[#2B457E]'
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
          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => onChangeTab('admin')}
                aria-label="Pannello Admin"
                className={`md:hidden relative w-9 h-9 rounded-xl flex items-center justify-center btn-press ${
                  activeTab === 'admin'
                    ? 'bg-[#2B457E] text-white'
                    : 'bg-white/90 text-[#535A66] shadow-[var(--shadow-card)]'
                }`}
              >
                <ShieldCheck size={17} strokeWidth={1.75} />
                {pendingCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#D63E3E] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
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
                className={`md:hidden w-9 h-9 rounded-xl flex items-center justify-center btn-press ${
                  activeTab === 'god'
                    ? 'bg-[#171A21] text-white'
                    : 'bg-white/90 text-[#535A66] shadow-[var(--shadow-card)]'
                }`}
              >
                <Sparkles size={17} strokeWidth={1.75} />
              </button>
            )}

            {pwa?.canInstall && (
              <button
                type="button"
                onClick={pwa.triggerInstall}
                title={pwa.isIOSSafari ? 'Installa su iPhone' : 'Installa app'}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EBF0FC] text-[#2B457E] hover:bg-[#DBE4FB] text-xs font-bold btn-press"
              >
                {pwa.isIOSSafari ? <Share size={14} strokeWidth={1.75} /> : <Download size={14} strokeWidth={1.75} />}
                <span>Installa</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenProfile}
              className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-white/95 hover:bg-white shadow-[var(--shadow-card)] btn-press"
            >
              <Avatar src={userData.avatar} name={displayName} size="sm" />
              <span className="hidden lg:inline text-xs font-bold text-[#171A21] max-w-[140px] truncate">
                {displayName}
              </span>
              {userData.badge && (
                <span className="hidden xl:inline px-1.5 py-0.5 rounded bg-[#FEF4E4] text-[#9A5509] text-[10px] font-bold uppercase">
                  {userData.badge}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              aria-label="Esci dall'account"
              title="Esci"
              className="w-9 h-9 sm:w-auto sm:px-3 sm:h-9 rounded-xl bg-white/95 hover:bg-[#FEECEC] text-[#535A66] hover:text-[#D63E3E] shadow-[var(--shadow-card)] inline-flex items-center justify-center gap-1.5 text-xs font-semibold btn-press"
            >
              <LogOut size={15} strokeWidth={1.75} />
              <span className="hidden sm:inline">Esci</span>
            </button>
          </div>
        </div>

        {isOffline && (
          <div className="bg-[#FEF4E4] text-[#8F5008] border-t border-[#F4DFB8] px-4 py-1.5 text-xs font-semibold flex items-center justify-center gap-2">
            <WifiOff size={14} strokeWidth={1.75} />
            <span>Connessione assente: stai visualizzando i dati in cache</span>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 pt-4 sm:pt-7 pb-28 md:pb-12">
        <InstallBanner pwa={pwa} />
        {children}
      </main>

      {/* Mobile Native Floating Glass Dock */}
      <nav
        aria-label="Menu mobile"
        className="md:hidden fixed inset-x-3.5 bottom-[max(0.7rem,env(safe-area-inset-bottom,0px))] z-40 max-w-md mx-auto mobile-floating-dock rounded-[26px] p-1.5"
      >
        <div className="grid grid-cols-4 gap-1">
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`relative z-10 flex flex-col items-center justify-center gap-0.5 py-2 rounded-[20px] transition-colors btn-press ${
                  isActive ? 'text-white' : 'text-[#535A66]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-tab-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-[20px] bg-gradient-to-r from-[#2B457E] to-[#3B57A8] shadow-sm -z-10"
                  />
                )}
                <motion.div
                  animate={isActive ? { scale: 1.08 } : { scale: 1 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                  className="relative"
                >
                  <Icon size={20} strokeWidth={isActive ? 2.1 : 1.75} />
                  {tab.badge && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums ${
                        isActive
                          ? 'bg-white text-[#2B457E]'
                          : tab.badgeTone === 'danger'
                          ? 'bg-[#D63E3E] text-white'
                          : 'bg-[#2B457E] text-white'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </motion.div>
                <span className={`text-[10.5px] leading-tight ${isActive ? 'font-bold' : 'font-medium'}`}>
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
