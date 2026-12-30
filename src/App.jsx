import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig, AnimatePresence, motion } from 'motion/react';
import { Toaster } from 'sonner';
import { LibraryProvider, useLibrary } from './hooks/useLibrary';
import { isDemoMode } from './demo/isDemoMode';

// Provider demo lazy: i dati finti stanno in un chunk separato,
// scaricato solo con ?demo=1.
const DemoLibraryProvider = lazy(() =>
  import('./demo/DemoLibrary').then((m) => ({ default: m.DemoLibraryProvider }))
);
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

const TAB_ORDER = ['catalogo', 'prestiti', 'recensioni', 'proponi', 'admin', 'god'];
const validTab = (t) => (TAB_ORDER.includes(t) ? t : null);
const validBookId = (id) =>
  typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id) ? id : null;

function TabFallback() {
  return (
    <div role="status" aria-label="Caricamento sezione" className="space-y-3 sm:space-y-5">
      <div className="skeleton skeleton-line w-44 max-w-[60%]" />
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="surface-card p-3 sm:p-4 space-y-2.5">
            <div className="skeleton skeleton-cover w-20 sm:w-24 mx-auto" />
            <div className="skeleton skeleton-line w-4/5" />
            <div className="skeleton skeleton-line w-3/5" />
            <div className="skeleton h-10 rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

function AppContent() {
  const { authReady, user, isAdmin, isGod, touchActive } = useLibrary();
  const { resolvedTheme } = useTheme();
  const pwa = usePWAInstall();

  // Deep link (anche fuori demo, es. da notifica): ?tab=prestiti&book=<id>,
  // entrambi validati; tab admin/god restano comunque protette dai ruoli sotto.
  const [tab, setTab] = useState(
    () => validTab(new URLSearchParams(window.location.search).get('tab')) || 'catalogo'
  );
  const [selectedBookId, setSelectedBookId] = useState(() =>
    validBookId(new URLSearchParams(window.location.search).get('book'))
  );
  const [tabDirection, setTabDirection] = useState(1);
  const tabRef = useRef(tab);
  const [profileOpen, setProfileOpen] = useState(
    () => isDemoMode() && new URLSearchParams(window.location.search).get('profile') === '1'
  );
  const [reviewBookId, setReviewBookId] = useState(null);
  const [replyTarget, setReplyTarget] = useState(null);
  const [editBookId, setEditBookId] = useState(null);
  const [radarOpen, setRadarOpen] = useState(false);
  const [sguardoUid, setSguardoUid] = useState(null);

  useEffect(() => {
    tabRef.current = tab;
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

  const handleChangeTab = useCallback(
    (nextTab) => {
      const target = validTab(nextTab);
      if (!target) return;
      const from = TAB_ORDER.indexOf(tabRef.current);
      const to = TAB_ORDER.indexOf(target);
      if (to !== from) setTabDirection(to > from ? 1 : -1);
      tabRef.current = target;
      setTab(target);
      touchActive();
      // Istantaneo: lo smooth combatteva con la transizione direzionale.
      window.scrollTo({ top: 0, behavior: 'instant' });
    },
    [touchActive]
  );

  // Navigazione da notifica con app gia' aperta: messaggio dal service
  // worker (type LIBRERIA_NAVIGATE), unico listener. L'evento custom
  // 'libreria:navigate' resta accettato per compatibilita'.
  useEffect(() => {
    const navigate = (detail) => {
      if (!detail || typeof detail !== 'object') return;
      const targetTab = validTab(detail.tab);
      const bookId = validBookId(detail.bookId ?? detail.book);
      if (targetTab) handleChangeTab(targetTab);
      if (bookId) setSelectedBookId(bookId);
    };
    const onCustom = (e) => navigate(e.detail);
    const onSwMessage = (e) => {
      const data = e.data;
      if (data?.type === 'LIBRERIA_NAVIGATE') navigate(data.detail || data.payload || data);
    };
    window.addEventListener('libreria:navigate', onCustom);
    navigator.serviceWorker?.addEventListener?.('message', onSwMessage);
    return () => {
      window.removeEventListener('libreria:navigate', onCustom);
      navigator.serviceWorker?.removeEventListener?.('message', onSwMessage);
    };
  }, [handleChangeTab]);

  // Le push ad app aperta le mostra il service worker come notifiche
  // di sistema; il click arriva qui come messaggio SW LIBRERIA_NAVIGATE
  // (unico listener, sopra: niente bridge duplicato in notifications.js).

  return (
    <>
      <Toaster
        position="top-center"
        theme={resolvedTheme}
        closeButton
        toastOptions={{
          style: { fontFamily: 'Figtree, sans-serif' },
          classNames: {
            toast: 'libreria-toast',
            title: 'libreria-toast-title',
            description: 'libreria-toast-desc',
            success: 'libreria-toast-success',
            error: 'libreria-toast-error',
            warning: 'libreria-toast-warning',
            info: 'libreria-toast-info',
            closeButton: 'libreria-toast-close',
            actionButton: 'libreria-toast-action',
            cancelButton: 'libreria-toast-cancel',
          },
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
                <AnimatePresence mode="popLayout" initial={false} custom={tabDirection}>
                  <motion.div
                    key={effectiveTab}
                    custom={tabDirection}
                    variants={{
                      enter: (d) => ({ opacity: 0, x: d * 34, scale: 0.995 }),
                      center: { opacity: 1, x: 0, scale: 1 },
                      exit: (d) => ({
                        opacity: 0,
                        x: d * -22,
                        scale: 0.995,
                        transition: { duration: 0.14, ease: [0.23, 1, 0.32, 1] },
                      }),
                    }}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ type: 'spring', stiffness: 420, damping: 36, mass: 0.9 }}
                    className="w-full will-change-transform"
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

              <AnimatePresence>
                {selectedBookId && (
                  <Suspense key={`book-${selectedBookId}`} fallback={null}>
                    <BookDetailSheet
                      bookId={selectedBookId}
                      onClose={() => setSelectedBookId(null)}
                      onReply={(target) => setReplyTarget(target)}
                      onOpenReview={(id) => setReviewBookId(id)}
                    />
                  </Suspense>
                )}
              </AnimatePresence>
              <Suspense fallback={null}>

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
        {isDemoMode() ? (
          <Suspense
            fallback={
              <div className="min-h-[100dvh] flex items-center justify-center bg-[var(--bg-ground)]">
                <p className="font-display text-sm font-semibold text-[var(--ink-secondary)]">
                  Apertura anteprima demo...
                </p>
              </div>
            }
          >
            <DemoLibraryProvider>
              <ConfirmProvider>
                <AppContent />
              </ConfirmProvider>
            </DemoLibraryProvider>
          </Suspense>
        ) : (
        <LibraryProvider>
          <ConfirmProvider>
            <AppContent />
          </ConfirmProvider>
        </LibraryProvider>
        )}
      </ThemeProvider>
    </MotionConfig>
  );
}
