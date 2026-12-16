import React, { useState } from 'react';
import { ThumbsUp, ThumbsDown, MessageSquare, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import { formatShortDate, resolveUser } from '../lib/utils';
import { Avatar } from './Avatar';
import { StarDisplay } from './StarRating';
import { useConfirm } from './ConfirmDialog';

function CommentTree({ recensioneId, parentId = null, depth = 0, onReply }) {
  const { comments, user, isAdmin, usersMap, vota, eliminaCommento } = useLibrary();
  const { confirm } = useConfirm();
  const [lightboxSrc, setLightboxSrc] = useState(null);

  const children = comments.filter(
    (c) => c.recensioneId === recensioneId && (c.parentId || null) === parentId
  );

  if (children.length === 0) return null;

  const indentCls = depth === 0 ? 'mt-3 pl-3.5 border-l-2 border-[#DFE3E8]' : 'mt-2.5 pl-3 border-l-2 border-[#E6E9ED]';

  return (
    <div className={indentCls}>
      <div className="space-y-2.5">
        {children.map((c) => {
          const author = resolveUser(c.uid, c.nomeUtente, c.avatar, c.badgeUtente, usersMap);
          const upCount = c.upvotes?.length || 0;
          const downCount = c.downvotes?.length || 0;
          const isUp = c.upvotes?.includes(user?.uid);
          const isDown = c.downvotes?.includes(user?.uid);
          const canDelete = isAdmin || c.uid === user?.uid;

          return (
            <div key={c.id}>
              <div className="rounded-xl bg-[#F6F7F5] p-3">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar src={author.avatar} name={author.nome} size="xs" />
                    <span className="text-xs font-bold text-[#14191F] truncate">{author.nome}</span>
                    {author.badge && (
                      <span className="px-1.5 py-0.5 rounded bg-[#FEF5E6] text-[#9A5509] text-[9px] font-bold uppercase shrink-0">
                        {author.badge}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-[#7C8590] shrink-0">{formatShortDate(c.data)}</span>
                </div>

                {c.testo && (
                  <p className="text-xs sm:text-sm text-[#2A3139] leading-relaxed break-words text-pretty">
                    {c.testo}
                  </p>
                )}

                {c.gifUrl && (
                  <img
                    src={c.gifUrl}
                    alt="GIF"
                    loading="lazy"
                    decoding="async"
                    className="mt-2 rounded-lg max-w-[180px] max-h-40 object-cover img-outline bg-[#ECEEEB]"
                  />
                )}

                {c.fotoUrl && (
                  <button
                    type="button"
                    onClick={() => setLightboxSrc(c.fotoUrl)}
                    className="mt-2 block rounded-lg overflow-hidden img-outline"
                  >
                    <img
                      src={c.fotoUrl}
                      alt="Allegato"
                      loading="lazy"
                      decoding="async"
                      className="max-w-[220px] max-h-44 object-contain bg-white"
                    />
                  </button>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => vota(c.id, 'up', 'commenti').catch(() => toast.error('Errore voto'))}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold tabular-nums btn-press ${
                      isUp ? 'bg-[#157A57] text-white' : 'bg-white text-[#525B66] hover:bg-[#ECEEEB]'
                    }`}
                  >
                    <ThumbsUp size={12} strokeWidth={1.75} />
                    {upCount}
                  </button>
                  <button
                    type="button"
                    onClick={() => vota(c.id, 'down', 'commenti').catch(() => toast.error('Errore voto'))}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold tabular-nums btn-press ${
                      isDown ? 'bg-[#C8281D] text-white' : 'bg-white text-[#525B66] hover:bg-[#ECEEEB]'
                    }`}
                  >
                    <ThumbsDown size={12} strokeWidth={1.75} />
                    {downCount}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onReply({
                        recensioneId,
                        parentId: c.id,
                        replyToName: author.nome,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#133B5C] bg-[#E8F0F6] hover:bg-[#D7E5F0] btn-press"
                  >
                    Rispondi
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: 'Eliminare questa risposta?',
                          tone: 'danger',
                          confirmLabel: 'Elimina',
                        });
                        if (ok) {
                          eliminaCommento(c.id).catch(() => toast.error('Errore eliminazione'));
                        }
                      }}
                      className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-[#C8281D] hover:bg-[#FDECEB] btn-press"
                    >
                      <Trash2 size={12} strokeWidth={1.75} />
                      Elimina
                    </button>
                  )}
                </div>
              </div>
              <CommentTree
                recensioneId={recensioneId}
                parentId={c.id}
                depth={depth + 1}
                onReply={onReply}
              />
            </div>
          );
        })}
      </div>

      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[140] bg-black/85 flex items-center justify-center p-4 modal-backdrop"
          onClick={() => setLightboxSrc(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            aria-label="Chiudi immagine"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center"
          >
            <X size={20} />
          </button>
          <img
            src={lightboxSrc}
            alt="Anteprima"
            className="max-w-full max-h-[88dvh] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}

export function ReviewList({ bookReviews, onReply }) {
  const { user, isAdmin, usersMap, vota, eliminaRecensione } = useLibrary();
  const { confirm } = useConfirm();
  const [lightboxSrc, setLightboxSrc] = useState(null);

  if (!bookReviews || bookReviews.length === 0) {
    return (
      <div className="rounded-xl bg-[#F6F7F5] py-8 px-4 text-center">
        <p className="text-sm font-semibold text-[#525B66]">Ancora nessuna recensione.</p>
        <p className="text-xs text-[#7C8590] mt-1">
          Quando qualcuno finisce di leggere questo libro, la discussione comparirà qui.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {bookReviews.map((r) => {
        const author = resolveUser(r.uid, r.nomeUtente, r.avatar, r.badgeUtente, usersMap);
        const textBody = r.commento || r.testo || '';
        const upCount = r.upvotes?.length || 0;
        const downCount = r.downvotes?.length || 0;
        const isUp = r.upvotes?.includes(user?.uid);
        const isDown = r.downvotes?.includes(user?.uid);
        const canDelete = isAdmin || r.uid === user?.uid;

        return (
          <article key={r.id} className="surface-card p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar src={author.avatar} name={author.nome} size="md" />
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span className="font-bold text-sm sm:text-base text-[#14191F] truncate">
                      {author.nome}
                    </span>
                    {author.badge && (
                      <span className="px-2 py-0.5 rounded-md bg-[#FEF5E6] text-[#9A5509] text-[10px] font-bold uppercase shrink-0">
                        {author.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#7C8590] mt-0.5">{formatShortDate(r.data)}</p>
                </div>
              </div>
              {Number(r.voto) > 0 && <StarDisplay rating={r.voto} size="sm" />}
            </div>

            {textBody && (
              <p className="text-sm text-[#2A3139] leading-relaxed break-words text-pretty mb-3">
                {textBody}
              </p>
            )}

            {r.fotoUrl && (
              <button
                type="button"
                onClick={() => setLightboxSrc(r.fotoUrl)}
                className="mb-3 block rounded-xl overflow-hidden img-outline"
              >
                <img
                  src={r.fotoUrl}
                  alt="Foto recensione"
                  loading="lazy"
                  decoding="async"
                  className="max-w-full sm:max-w-sm max-h-60 object-contain bg-[#F6F7F5]"
                />
              </button>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#ECEEEB]">
              <button
                type="button"
                onClick={() => vota(r.id, 'up', 'recensioni').catch(() => toast.error('Errore voto'))}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums btn-press ${
                  isUp ? 'bg-[#157A57] text-white' : 'bg-[#F6F7F5] text-[#525B66] hover:bg-[#ECEEEB]'
                }`}
              >
                <ThumbsUp size={13} strokeWidth={1.75} />
                {upCount}
              </button>
              <button
                type="button"
                onClick={() => vota(r.id, 'down', 'recensioni').catch(() => toast.error('Errore voto'))}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums btn-press ${
                  isDown ? 'bg-[#C8281D] text-white' : 'bg-[#F6F7F5] text-[#525B66] hover:bg-[#ECEEEB]'
                }`}
              >
                <ThumbsDown size={13} strokeWidth={1.75} />
                {downCount}
              </button>

              <button
                type="button"
                onClick={() =>
                  onReply({
                    recensioneId: r.id,
                    parentId: null,
                    replyToName: author.nome,
                  })
                }
                className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#133B5C] bg-[#E8F0F6] hover:bg-[#D7E5F0] btn-press"
              >
                <MessageSquare size={13} strokeWidth={1.75} />
                Rispondi
              </button>

              {canDelete && (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await confirm({
                      title: 'Eliminare questa recensione?',
                      tone: 'danger',
                      confirmLabel: 'Elimina',
                    });
                    if (ok) {
                      eliminaRecensione(r.id, r.libroId).catch(() => toast.error('Errore eliminazione'));
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#C8281D] bg-[#FDECEB] hover:bg-[#FAD6D3] btn-press"
                >
                  <Trash2 size={13} strokeWidth={1.75} />
                  Elimina
                </button>
              )}
            </div>

            <CommentTree recensioneId={r.id} parentId={null} onReply={onReply} />
          </article>
        );
      })}

      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[140] bg-black/85 flex items-center justify-center p-4 modal-backdrop"
          onClick={() => setLightboxSrc(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            aria-label="Chiudi immagine"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center"
          >
            <X size={20} />
          </button>
          <img
            src={lightboxSrc}
            alt="Anteprima"
            className="max-w-full max-h-[88dvh] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
