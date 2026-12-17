import React, { Suspense, lazy, useEffect, useState } from 'react';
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
import { InstallIOSModal } from './components/modals/InstallIOSModal';

const PrestitiView = lazy(() => import('./components/PrestitiView').then((m) => ({ default: m.PrestitiView })));
const SocialView = lazy(() => import('./components/SocialView').then((m) => ({ default: m.SocialView })));
const ProponiView = lazy(() => import('./components/ProponiView').then((m) => ({ default: m.ProponiView })));
const AdminView = lazy(() => import('./components/AdminView').then((m) => ({ default: m.AdminView })));
const OlimpoView = lazy(() => import('./components/OlimpoView').then((m) => ({ default: m.OlimpoView })));
const BookDetailSheet = lazy(() => import('./components/BookDetailSheet').then((m) => ({ default: m.BookDetailSheet })));
const ProfileModal = lazy(() => import('./components/modals/ProfileModal').then((m) => ({ default: m.ProfileModal })));
const ReviewModal = lazy(() => import('./components/modals/ReviewModal').then((m) => ({ default: m.ReviewModal })));
const ReplyModal = lazy(() => import('./components/modals/ReplyModal').then((m) => ({ default: m.ReplyModal })));
const EditBookModal = lazy(() => import('./components/modals/EditBookModal').then((m) => ({ default: m.EditBookModal })));
const RadarModal = lazy(() => import('./components/modals/GodModals').then((m) => ({ default: m.RadarModal })));
const SguardoDivinoModal = lazy(() =>
  import('./components/modals/GodModals').then((m) => ({ default: m.SguardoDivinoModal }))
);

function TabFallback() {
  return (
    <div className="surface-card p-8 text-center text-xs font-semibold text-[var(--ink-muted)]">
      Caricamento sezione...
    </div>
  );
}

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

  useEffect(() => {
    const mqDesktop = window.matchMedia?.('(min-width: 768px)');
    const mqWide = window.matchMedia?.('(min-width: 1024px)');
    const mqFinePointer = window.matchMedia?.('(pointer: fine)');
    const updateDeviceAttr = () => {
      const isDesktopWidth = Boolean(mqDesktop?.matches);
      const isWideFine = Boolean(mqWide?.matches && mqFinePointer?.matches);
      const isPhoneOS = pwa.deviceInfo.isAppleMobile || pwa.deviceInfo.os === 'android';
      const isDesktop = isWideFine || (isDesktopWidth && !isPhoneOS);
      document.documentElement.dataset.device = isDesktop ? 'desktop' : 'mobile';
    };
    updateDeviceAttr();
    mqDesktop?.addEventListener?.('change', updateDeviceAttr);
    mqWide?.addEventListener?.('change', updateDeviceAttr);
    mqFinePointer?.addEventListener?.('change', updateDeviceAttr);
    return () => {
      mqDesktop?.removeEventListener?.('change', updateDeviceAttr);
      mqWide?.removeEventListener?.('change', updateDeviceAttr);
      mqFinePointer?.removeEventListener?.('change', updateDeviceAttr);
    };
  }, [pwa.deviceInfo.isAppleMobile, pwa.deviceInfo.os]);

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
                    {effectiveTab === 'catalogo' ? (
                      <CatalogoView
                        onSelectBook={(id) => setSelectedBookId(id)}
                        onGoLoans={() => handleChangeTab('prestiti')}
                      />
                    ) : (
                      <Suspense fallback={<TabFallback />}>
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
                      </Suspense>
                    )}
                  </motion.div>
                </AnimatePresence>
              </AppShell>

              <InstallIOSModal
                open={pwa.showGuide}
                onClose={() => pwa.setShowGuide(false)}
                pwa={pwa}
              />

              <Suspense fallback={null}>
                {selectedBookId && (
                  <BookDetailSheet
                    bookId={selectedBookId}
                    onClose={() => setSelectedBookId(null)}
                    onReply={(target) => setReplyTarget(target)}
                    onOpenReview={(id) => setReviewBookId(id)}
                  />
                )}

                {profileOpen && (
                  <ProfileModal
                    open={profileOpen}
                    onClose={() => setProfileOpen(false)}
                    pwa={pwa}
                  />
                )}

                {reviewBookId && (
                  <ReviewModal
                    bookId={reviewBookId}
                    onClose={() => setReviewBookId(null)}
                  />
                )}

                {replyTarget && (
                  <ReplyModal
                    target={replyTarget}
                    onClose={() => setReplyTarget(null)}
                  />
                )}

                {editBookId && (
                  <EditBookModal
                    bookId={editBookId}
                    onClose={() => setEditBookId(null)}
                  />
                )}

                {radarOpen && (
                  <RadarModal
                    open={radarOpen}
                    onClose={() => setRadarOpen(false)}
                  />
                )}

                {sguardoUid && (
                  <SguardoDivinoModal
                    uid={sguardoUid}
                    onClose={() => setSguardoUid(null)}
                  />
                )}
              </Suspense>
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
