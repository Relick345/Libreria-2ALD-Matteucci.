import React, { useEffect, useState } from 'react';
import { MotionConfig, AnimatePresence, motion } from 'motion/react';
import { Toaster } from 'sonner';
import { LibraryProvider, useLibrary } from './hooks/useLibrary';
import { ThemeProvider, useTheme } from './hooks/useTheme';
import { usePWAInstall } from './hooks/usePWAInstall';
import { ConfirmProvider } from './components/ConfirmDialog';
import { ChaosEngine } from './components/ChaosEngine';
import { AuthScreen } from './components/AuthScreen';
import { AppShell } from './components/AppShell';
import { CatalogoView } from './components/CatalogoView';
import { PrestitiView } from './components/PrestitiView';
import { SocialView } from './components/SocialView';
import { ProponiView } from './components/ProponiView';
import { AdminView } from './components/AdminView';
import { OlimpoView } from './components/OlimpoView';
import { BookDetailSheet } from './components/BookDetailSheet';
import { ProfileModal } from './components/modals/ProfileModal';
import { InstallIOSModal } from './components/modals/InstallIOSModal';
import { ReviewModal } from './components/modals/ReviewModal';
import { ReplyModal } from './components/modals/ReplyModal';
import { EditBookModal } from './components/modals/EditBookModal';
import { RadarModal, SguardoDivinoModal } from './components/modals/GodModals';

function AppContent() {
  const { authReady, user, isAdmin, isGod, touchActive } = useLibrary();
  const { resolvedTheme } = useTheme();
  const pwa = usePWAInstall();

  const [tab, setTab] = useState('catalogo');
  const [selectedBookId, setSelectedBookId] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [reviewBookId, setReviewBookId] = useState(null);
  const [replyTarget, setReplyTarget] = useState(null);
  const [editBookId, setEditBookId] = useState(null);
  const [radarOpen, setRadarOpen] = useState(false);
  const [sguardoUid, setSguardoUid] = useState(null);

  useEffect(() => {
    if (tab === 'admin' && !isAdmin) setTab('catalogo');
    if (tab === 'god' && !isGod) setTab('catalogo');
  }, [tab, isAdmin, isGod]);

  const handleChangeTab = (nextTab) => {
    setTab(nextTab);
    touchActive();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <Toaster
        position="top-center"
        theme={resolvedTheme}
        richColors
        toastOptions={{
          style: { fontFamily: 'Figtree, sans-serif' },
        }}
      />

      {!authReady ? (
        <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-[var(--bg-ground)] gap-4">
          <div className="relative">
            <div
              aria-hidden="true"
              style={{ backgroundColor: 'var(--brand-glow)' }}
              className="absolute -inset-2 rounded-3xl blur-lg animate-pulse"
            />
            <img
              src="./icons/icon-192.png"
              alt="Libreria 2ALD"
              className="relative w-14 h-14 rounded-2xl img-outline shadow-sm"
            />
          </div>
          <p className="font-display text-sm font-semibold text-[var(--ink-secondary)]">Apertura Libreria 2ALD...</p>
        </div>
      ) : !user ? (
        <>
          <AuthScreen pwa={pwa} />
          <InstallIOSModal
            open={pwa.showGuide}
            onClose={() => pwa.setShowGuide(false)}
            pwa={pwa}
          />
        </>
      ) : (
        (() => {
          const effectiveTab =
            tab === 'admin' && !isAdmin ? 'catalogo' : tab === 'god' && !isGod ? 'catalogo' : tab;

          return (
            <>
              <ChaosEngine />
              <AppShell
                activeTab={effectiveTab}
                onChangeTab={handleChangeTab}
                onOpenProfile={() => setProfileOpen(true)}
                pwa={pwa}
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={effectiveTab}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                  >
                    {effectiveTab === 'catalogo' && (
                      <CatalogoView onSelectBook={(id) => setSelectedBookId(id)} />
                    )}
                    {effectiveTab === 'prestiti' && (
                      <PrestitiView
                        onSelectBook={(id) => setSelectedBookId(id)}
                        onOpenReview={(id) => setReviewBookId(id)}
                        onOpenEditBook={(id) => setEditBookId(id)}
                        onGoCatalog={() => handleChangeTab('catalogo')}
                      />
                    )}
                    {effectiveTab === 'recensioni' && (
                      <SocialView
                        onOpenReview={(id) => setReviewBookId(id)}
                        onReply={(target) => setReplyTarget(target)}
                      />
                    )}
                    {effectiveTab === 'proponi' && <ProponiView />}
                    {effectiveTab === 'admin' && isAdmin && (
                      <AdminView
                        onOpenEditBook={(id) => setEditBookId(id)}
                        onOpenSguardo={(uid) => setSguardoUid(uid)}
                      />
                    )}
                    {effectiveTab === 'god' && isGod && (
                      <OlimpoView onOpenRadar={() => setRadarOpen(true)} />
                    )}
                  </motion.div>
                </AnimatePresence>
              </AppShell>

              <BookDetailSheet
                bookId={selectedBookId}
                onClose={() => setSelectedBookId(null)}
                onReply={(target) => setReplyTarget(target)}
                onOpenReview={(id) => setReviewBookId(id)}
              />

              <ProfileModal
                open={profileOpen}
                onClose={() => setProfileOpen(false)}
                pwa={pwa}
              />

              <InstallIOSModal
                open={pwa.showGuide}
                onClose={() => pwa.setShowGuide(false)}
                pwa={pwa}
              />

              <ReviewModal
                bookId={reviewBookId}
                onClose={() => setReviewBookId(null)}
              />

              <ReplyModal
                target={replyTarget}
                onClose={() => setReplyTarget(null)}
              />

              <EditBookModal
                bookId={editBookId}
                onClose={() => setEditBookId(null)}
              />

              <RadarModal
                open={radarOpen}
                onClose={() => setRadarOpen(false)}
              />

              <SguardoDivinoModal
                uid={sguardoUid}
                onClose={() => setSguardoUid(null)}
              />
            </>
          );
        })()
      )}
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <LibraryProvider>
          <ConfirmProvider>
            <AppContent />
          </ConfirmProvider>
        </LibraryProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
