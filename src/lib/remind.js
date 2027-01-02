// Promemoria a chi ha un libro: il messaggio lo manda la persona, con
// l'app che preferisce (WhatsApp, Instagram, Messaggi...).
import { toast } from 'sonner';
import { scadenzaLabel } from './utils';

export function reminderText(book, name, now = Date.now()) {
  const first = String(name || '').trim().split(/\s+/)[0];
  const due = scadenzaLabel(book.scadenza, now);
  const late = due.startsWith('scaduto');
  const url = `${window.location.origin}${window.location.pathname}?tab=prestiti`;
  const ask = late
    ? 'Quando puoi riportarlo? Se ti serve ancora, chiedi una proroga qui:'
    : 'Se ti serve più tempo, puoi chiedere una proroga qui:';
  return `Ciao${first ? ` ${first}` : ''}! Hai «${book.titolo}» della Libreria 2ALD${due ? `: ${late ? 'è ' : ''}${due}` : ''}. ${ask} ${url}`;
}

export async function sendReminder(book, name, now) {
  const text = reminderText(book, name, now);
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Messaggio copiato: incollalo dove vuoi');
  } catch {
    toast.info(text, { duration: 12000 });
  }
}
