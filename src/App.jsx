import React, { useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { BookOpen } from 'lucide-react';
import { LibraryProvider, useLibrary } from './hooks/useLibrary';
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

  if (!authReady) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-[#F6F7F5] gap-3">
        <div className="w-12 h-12 rounded-2xl bg-[#133B5C] text-white flex items-center justify-center animate-pulse">
          <BookOpen size={24} strokeWidth={1.75} />
        </div>
        <p className="text-sm font-semibold text-[#525B66]">Caricamento Libreria 2ALD...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthScreen pwa={pwa} />
        <InstallIOSModal open={pwa.showIOSGuide} onClose={() => pwa.setShowIOSGuide(false)} />
      </>
    );
  }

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
        open={pwa.showIOSGuide}
        onClose={() => pwa.setShowIOSGuide(false)}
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
}

export default function App() {
  return (
    <LibraryProvider>
      <ConfirmProvider>
        <Toaster
          position="top-center"
          richColors
          toastOptions={{
            style: { fontFamily: 'Figtree, sans-serif' },
          }}
        />
        <AppContent />
      </ConfirmProvider>
    </LibraryProvider>
  );
}
