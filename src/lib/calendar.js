// Scadenza del prestito nel calendario del telefono o del PC: il
// promemoria lo fa suonare il calendario, senza server ne' permessi.
import { toMillis } from './utils';

const pad = (n) => String(n).padStart(2, '0');
const dayStamp = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

function eventDays(scadenza) {
  const start = new Date(toMillis(scadenza));
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
  return { start: dayStamp(start), end: dayStamp(end) };
}

const eventTitle = (book) => `Restituire «${book.titolo}»`;
const eventText = (book) =>
  `${book.titolo}${book.autore ? ` di ${book.autore}` : ''}: ultimo giorno del prestito in Libreria 2ALD.`;

/** Link che apre Google Calendar con l'evento gia' compilato. */
export function googleCalendarUrl(book) {
  const { start, end } = eventDays(book.scadenza);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: eventTitle(book),
    dates: `${start}/${end}`,
    details: eventText(book),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

const escapeIcs = (s) => String(s).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');

/** RFC 5545: righe di massimo 75 byte, il resto va a capo con uno spazio. */
function foldLine(line) {
  const encoder = new TextEncoder();
  const out = [];
  let current = '';
  let size = 0;
  for (const ch of line) {
    const bytes = encoder.encode(ch).length;
    if (size + bytes > 74) {
      out.push(current);
      current = ' ';
      size = 1;
    }
    current += ch;
    size += bytes;
  }
  out.push(current);
  return out.join('\r\n');
}

/** Evento di un giorno intero con avviso alle 15 del giorno prima e alle 8 del giorno stesso. */
export function buildLoanIcs(book, now = new Date()) {
  const { start, end } = eventDays(book.scadenza);
  const title = escapeIcs(eventTitle(book));
  const alarm = (trigger) => [
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${title}`,
    `TRIGGER:${trigger}`,
    'END:VALARM',
  ];
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Libreria 2ALD//Prestiti//IT',
    'BEGIN:VEVENT',
    // Stesso libro = stesso UID: dopo una proroga l'evento si aggiorna.
    `UID:prestito-${book.id}@libreria-2ald`,
    `SEQUENCE:${Math.floor(now.getTime() / 60_000) % 2_000_000_000}`,
    `DTSTAMP:${now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${title}`,
    `DESCRIPTION:${escapeIcs(eventText(book))}`,
    'TRANSP:TRANSPARENT',
    ...alarm('-PT9H'),
    ...alarm('PT8H'),
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .map(foldLine)
    .join('\r\n')
    .concat('\r\n');
}

export function downloadLoanIcs(book) {
  const url = URL.createObjectURL(new Blob([buildLoanIcs(book)], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `restituire-${String(book.titolo).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-')}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
