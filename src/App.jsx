import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig, AnimatePresence, motion, useReducedMotion } from 'motion/react';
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
import { EmailActionScreen, VerifyEmailScreen, takeEmailAction } from './components/EmailScreens';
import { AppShell } from './components/AppShell';
import { CatalogoView } from './components/CatalogoView';
import { trackCoverClick } from './lib/coverFlight';
import { rememberSeen } from './lib/recent';
import { useBackToClose } from './hooks/useBackToClose';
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

// Prima di tutto: un link di conferma non deve restare nell'indirizzo.
const openedFromEmail = isDemoMode() ? null : takeEmailAction();

const TAB_ORDER = ['catalogo', 'prestiti', 'recensioni', 'proponi', 'admin', 'god'];
const validTab = (t) => (TAB_ORDER.includes(t) ? t : null);
const validBookId = (id) =>
  typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id) ? id : null;

const readUrl = () => {
  const params = new URLSearchParams(window.location.search);
  return { tab: validTab(params.get('tab')) || 'catalogo', bookId: validBookId(params.get('book')) };
};

/* L'indirizzo segue la schermata: il tasto Indietro chiude la scheda del
   libro o torna alla sezione di prima, e ricaricando resti dove eri. */
function writeUrl({ tab, bookId }, { replace = false } = {}) {
  const params = new URLSearchParams();
  if (isDemoMode()) params.set('demo', '1');
  if (tab !== 'catalogo') params.set('tab', tab);
  if (bookId) params.set('book', bookId);
  const query = params.toString();
  const url = `${window.location.pathname}${query ? `?${query}` : ''}`;
  if (replace) window.history.replaceState(window.history.state, '', url);
  else window.history.pushState({ libreria: bookId ? 'book' : 'tab' }, '', url);
}

/* Cambio sezione. Il transform e' scritto per intero: cosi' motion lo
   affida alla scheda grafica, e scorre anche mentre la pagina si monta. */
const slide = (x, scale) => `translateX(${x}px) scale(${scale})`;
const TAB_SLIDE = {
  enter: (d) => ({ opacity: 0, transform: slide(d * 34, 0.995) }),
  center: { opacity: 1, transform: slide(0, 1) },
  exit: (d) => ({
    opacity: 0,
    transform: slide(d * -22, 0.995),
    transition: { duration: 0.14, ease: [0.23, 1, 0.32, 1] },
  }),
};
const TAB_FADE = {
  enter: { opacity: 0 },
  center: { opacity: 1 },
  exit: { opacity: 0, transition: { duration: 0.14 } },
};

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
  const { authReady, user, isAdmin, isGod, isLoaded, touchActive, pendingVerification } = useLibrary();
  const uid = user?.uid;
  const [emailAction, setEmailAction] = useState(() => (openedFromEmail?.mode ? openedFromEmail : null));
  const { resolvedTheme } = useTheme();
  const pwa = usePWAInstall();
  const reduceMotion = useReducedMotion();

  // Link diretto: ?tab=prestiti&book=<id>, entrambi validati; le tab
  // admin/god restano comunque protette dai ruoli sotto.
  const [tab, setTab] = useState(() => readUrl().tab);
  const [selectedBookId, setSelectedBookId] = useState(() => readUrl().bookId);
  const bookRef = useRef(selectedBookId);
  // Ordine in cui si sfogliano i libri dalla scheda (quello della griglia).
  const [browseIds, setBrowseIds] = useState(null);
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
  useBackToClose(
    'modale',
    Boolean(profileOpen || reviewBookId || replyTarget || editBookId || radarOpen || sguardoUid),
    () => {
      setProfileOpen(false);
      setReviewBookId(null);
      setReplyTarget(null);
      setEditBookId(null);
      setRadarOpen(false);
      setSguardoUid(null);
    }
  );

  useEffect(() => {
    tabRef.current = tab;
    // Il ruolo arriva col profilo: prima di allora non si decide nulla.
    if (!isLoaded) return;
    if ((tab === 'admin' && !isAdmin) || (tab === 'god' && !isGod)) {
      setTab('catalogo');
      writeUrl({ tab: 'catalogo', bookId: bookRef.current }, { replace: true });
    }
  }, [tab, isAdmin, isGod, isLoaded]);

  // Le altre schermate si scaricano a riposo, quando il service worker
  // e' pronto a salvarle: si aprono subito e funzionano anche offline.
  const signedIn = Boolean(user);
  useEffect(() => {
    if (!signedIn) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (import.meta.env.PROD) await navigator.serviceWorker?.ready;
      if (cancelled) return;
      Promise.allSettled([
        import('./components/BookDetailSheet'),
        import('./components/PrestitiView'),
        import('./components/SocialView'),
        import('./components/ProponiView'),
        import('./components/modals/ProfileModal'),
      ]);
    }, 1500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [signedIn]);

  useEffect(() => {
    document.addEventListener('click', trackCoverClick, true);
    return () => document.removeEventListener('click', trackCoverClick, true);
  }, []);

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

  const showTab = useCallback((target) => {
    const from = TAB_ORDER.indexOf(tabRef.current);
    const to = TAB_ORDER.indexOf(target);
    if (to !== from) setTabDirection(to > from ? 1 : -1);
    tabRef.current = target;
    setTab(target);
    // Istantaneo: lo smooth combatteva con la transizione direzionale.
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleChangeTab = useCallback(
    (nextTab) => {
      const target = validTab(nextTab);
      if (!target) return;
      if (target === tabRef.current) {
        // Ritoccare la sezione aperta riporta in cima, come nelle app.
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      writeUrl({ tab: target });
      showTab(target);
      touchActive();
    },
    [showTab, touchActive]
  );

  const openBook = useCallback((id, ids) => {
    if (!validBookId(id) || bookRef.current === id) return;
    if (!bookRef.current) setBrowseIds(Array.isArray(ids) ? ids : null);
    writeUrl({ tab: tabRef.current, bookId: id }, { replace: Boolean(bookRef.current) });
    bookRef.current = id;
    setSelectedBookId(id);
    if (uid) rememberSeen(uid, id);
  }, [uid]);

  const closeBook = useCallback(() => {
    if (!bookRef.current) return;
    bookRef.current = null;
    setSelectedBookId(null);
    // Aperta da qui: si torna indietro. Arrivati da un link: si ripulisce l'URL.
    if (window.history.state?.libreria === 'book') window.history.back();
    else writeUrl({ tab: tabRef.current }, { replace: true });
  }, []);

  // Tasto Indietro / Avanti del browser o del telefono.
  useEffect(() => {
    const onPopState = () => {
      const next = readUrl();
      bookRef.current = next.bookId;
      setSelectedBookId(next.bookId);
      if (next.tab !== tabRef.current) showTab(next.tab);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [showTab]);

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

      {emailAction ? (
        <EmailActionScreen action={emailAction} onDone={() => setEmailAction(null)} />
      ) : !authReady ? (
        <div className="min-h-[100svh] flex flex-col items-center justify-center bg-[var(--bg-ground)] gap-4">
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
      ) : pendingVerification ? (
        <VerifyEmailScreen />
      ) : !user ? (
        <>
          <AuthScreen pwa={pwa} returned={openedFromEmail?.returned} />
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
                {/* Le due sezioni stanno nella stessa cella: quella che esce non
                    sposta quella che entra, e nessuno deve misurarle. */}
                <div className="tab-stack">
                <AnimatePresence initial={false} custom={tabDirection}>
                  <motion.div
                    key={effectiveTab}
                    custom={tabDirection}
                    variants={reduceMotion ? TAB_FADE : TAB_SLIDE}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ type: 'spring', stiffness: 420, damping: 36, mass: 0.9 }}
                    className="w-full will-change-transform"
                  >
                    {effectiveTab === 'catalogo' ? (
                      <CatalogoView
                        onSelectBook={openBook}
                        onGoLoans={() => handleChangeTab('prestiti')}
                      />
                    ) : (
                      <Suspense fallback={<TabFallback />}>
                        {effectiveTab === 'prestiti' && (
                          <PrestitiView
                            onSelectBook={openBook}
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
                </div>
              </AppShell>

              <InstallIOSModal
                open={pwa.showGuide}
                onClose={() => pwa.setShowGuide(false)}
                pwa={pwa}
              />

              <AnimatePresence>
                {selectedBookId && (
                  <Suspense key="book" fallback={null}>
                    <BookDetailSheet
                      bookId={selectedBookId}
                      browseIds={browseIds}
                      onNavigate={openBook}
                      onClose={closeBook}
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
              <div className="min-h-[100svh] flex items-center justify-center bg-[var(--bg-ground)]">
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
