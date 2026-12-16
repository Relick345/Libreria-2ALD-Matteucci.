import React from 'react';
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
    <div className="min-h-[100dvh] flex flex-col bg-[#F6F7F5]">
      {/* Sticky Translucent Header */}
      <header className="sticky top-0 z-40 chrome-translucent border-b border-black/[0.06] pt-safe">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onChangeTab('catalogo')}
            className="flex items-center gap-2.5 text-left btn-press"
          >
            <img
              src="./icons/icon-192.png"
              alt="Libreria 2ALD"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl img-outline shrink-0"
            />
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-[#14191F]">
              Libreria <span className="text-[#133B5C]">2ALD</span>
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav aria-label="Navigazione principale" className="hidden md:flex items-center gap-1">
            {desktopTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors btn-press ${
                    isActive
                      ? tab.id === 'god'
                        ? 'bg-[#14191F] text-white'
                        : 'bg-[#133B5C] text-white'
                      : 'text-[#525B66] hover:bg-[#ECEEEB] hover:text-[#14191F]'
                  }`}
                >
                  <Icon size={16} strokeWidth={1.75} />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold leading-none tabular-nums ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : tab.badgeTone === 'danger'
                          ? 'bg-[#C8281D] text-white'
                          : tab.badgeTone === 'warn'
                          ? 'bg-[#FEF5E6] text-[#B4690E]'
                          : 'bg-[#E8F0F6] text-[#133B5C]'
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
            {/* Mobile Admin / God shortcuts */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => onChangeTab('admin')}
                aria-label="Pannello Admin"
                className={`md:hidden relative w-9 h-9 rounded-xl flex items-center justify-center btn-press ${
                  activeTab === 'admin'
                    ? 'bg-[#133B5C] text-white'
                    : 'bg-white text-[#525B66] shadow-xs'
                }`}
              >
                <ShieldCheck size={17} strokeWidth={1.75} />
                {pendingCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#C8281D] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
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
                    ? 'bg-[#14191F] text-white'
                    : 'bg-white text-[#525B66] shadow-xs'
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
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E8F0F6] text-[#133B5C] hover:bg-[#D7E5F0] text-xs font-bold btn-press"
              >
                {pwa.isIOSSafari ? <Share size={14} strokeWidth={1.75} /> : <Download size={14} strokeWidth={1.75} />}
                <span>Installa</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenProfile}
              className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-white hover:bg-[#ECEEEB] shadow-[var(--shadow-card)] btn-press"
            >
              <Avatar src={userData.avatar} name={displayName} size="sm" />
              <span className="hidden lg:inline text-xs font-bold text-[#14191F] max-w-[140px] truncate">
                {displayName}
              </span>
              {userData.badge && (
                <span className="hidden xl:inline px-1.5 py-0.5 rounded bg-[#FEF5E6] text-[#9A5509] text-[10px] font-bold uppercase">
                  {userData.badge}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              aria-label="Esci dall'account"
              title="Esci"
              className="w-9 h-9 sm:w-auto sm:px-3 sm:h-9 rounded-xl bg-white hover:bg-[#FDECEB] text-[#525B66] hover:text-[#C8281D] shadow-[var(--shadow-card)] inline-flex items-center justify-center gap-1.5 text-xs font-semibold btn-press"
            >
              <LogOut size={15} strokeWidth={1.75} />
              <span className="hidden sm:inline">Esci</span>
            </button>
          </div>
        </div>

        {isOffline && (
          <div className="bg-[#FEF5E6] text-[#8F5008] border-t border-[#F4DFB8] px-4 py-1.5 text-xs font-semibold flex items-center justify-center gap-2">
            <WifiOff size={14} strokeWidth={1.75} />
            <span>Connessione assente: stai visualizzando i dati in cache</span>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-24 md:pb-12">
        <InstallBanner pwa={pwa} />
        {children}
      </main>

      {/* Mobile Native Bottom Tab Bar */}
      <nav
        aria-label="Menu mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 chrome-translucent border-t border-black/[0.08] pb-safe"
      >
        <div className="grid grid-cols-4 h-15 px-1">
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors btn-press ${
                  isActive ? 'text-[#133B5C]' : 'text-[#525B66]'
                }`}
              >
                <div className="relative">
                  <Icon size={20} strokeWidth={isActive ? 2.1 : 1.75} />
                  {tab.badge && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums ${
                        tab.badgeTone === 'danger'
                          ? 'bg-[#C8281D] text-white'
                          : 'bg-[#133B5C] text-white'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className={`text-[11px] leading-tight ${isActive ? 'font-bold' : 'font-medium'}`}>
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
