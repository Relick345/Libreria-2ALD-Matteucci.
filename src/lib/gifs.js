export const GIF_CATEGORIES = [
  { id: 'tutte', label: 'Tutte' },
  { id: 'libri', label: 'Libri' },
  { id: 'top', label: 'Top & Applausi' },
  { id: 'risate', label: 'Risate' },
  { id: 'shock', label: 'Shock & Wow' },
  { id: 'emozioni', label: 'Emozioni' },
  { id: 'no', label: 'No & Boh' },
  { id: 'gatti', label: 'Gatti' },
  { id: 'anime', label: 'Anime' },
];

const giphyThumb = (id) => `https://media.giphy.com/media/${id}/200w.gif`;

export const CURATED_GIFS = [
  // Libri & lettura
  { id: 'WoWm8YzFQJg5i', url: giphyThumb('WoWm8YzFQJg5i'), category: 'libri', tags: 'leggere libro lettura pagine veloce study book reading' },
  { id: '8dYmJ6Buo3lYY', url: giphyThumb('8dYmJ6Buo3lYY'), category: 'libri', tags: 'leggere libro veloce pagina studio bambina reading book' },
  { id: '26Ff6Lt9DuTHzCpdm', url: giphyThumb('26Ff6Lt9DuTHzCpdm'), category: 'libri', tags: 'libri biblioteca pila lettura reading books' },
  { id: 'IPbS5R4fSUl5S', url: giphyThumb('IPbS5R4fSUl5S'), category: 'libri', tags: 'studiare libro lettura appunti scuola study reading' },
  { id: 'BPJmthQ3YRwD6QqcVD', url: giphyThumb('BPJmthQ3YRwD6QqcVD'), category: 'libri', tags: 'brindisi cheers gatsby libro elegante film classe' },
  { id: '3oKIPnAiaMCws8nOsE', url: giphyThumb('3oKIPnAiaMCws8nOsE'), category: 'libri', tags: 'gatto scrivere appunti libro compiti matita cat writing' },
  { id: 'VbnUQpnihPSIgIXuZv', url: giphyThumb('VbnUQpnihPSIgIXuZv'), category: 'libri', tags: 'gatto occhiali leggere studio professore cat reading glasses' },

  // Top & Applausi
  { id: '3o7TKSjRrfIPjeiVyM', url: giphyThumb('3o7TKSjRrfIPjeiVyM'), category: 'top', tags: 'applausi bravo clap complimenti ottimo' },
  { id: 'l3q2XhfQ8oCkm1Ts4', url: giphyThumb('l3q2XhfQ8oCkm1Ts4'), category: 'top', tags: 'applausi standing ovation bravo spettacolo clap' },
  { id: '111ebonMs90YLu', url: giphyThumb('111ebonMs90YLu'), category: 'top', tags: 'pollici su ok approvo top perfetto thumbs up' },
  { id: 'nbvFVPiEiJH6JOGIok', url: giphyThumb('nbvFVPiEiJH6JOGIok'), category: 'top', tags: 'applausi bravo clap felice sorriso' },
  { id: 'Od0QRnzwRBYmDU3eEO', url: giphyThumb('Od0QRnzwRBYmDU3eEO'), category: 'top', tags: 'molto bene approvato pollice su nice borat thumbs up' },
  { id: '26u4cqiYI30juCOGY', url: giphyThumb('26u4cqiYI30juCOGY'), category: 'top', tags: 'trofeo vittoria numero uno primo classifica winner' },
  { id: '3o7abKhOpu0NwenH3O', url: giphyThumb('3o7abKhOpu0NwenH3O'), category: 'top', tags: 'festa evviva spongebob arcobaleno felice celebrate' },
  { id: 'l0MYt5jPR6QX5pnqM', url: giphyThumb('l0MYt5jPR6QX5pnqM'), category: 'top', tags: 'festa ballo dance party felice evviva' },
  { id: 'TdfyKrN7HGTIY', url: giphyThumb('TdfyKrN7HGTIY'), category: 'top', tags: 'felice sorriso spongebob gioia contento happy' },
  { id: 'xT5LMHxhOfscxPfIfm', url: giphyThumb('xT5LMHxhOfscxPfIfm'), category: 'top', tags: 'genio fuoco top bellissimo perfetto lit fire' },
  { id: '3o6UB3VhArvomJHtdK', url: giphyThumb('3o6UB3VhArvomJHtdK'), category: 'top', tags: 'yes si perfetto vittoria grande' },

  // Risate
  { id: '10JhviFuU2gWD6', url: giphyThumb('10JhviFuU2gWD6'), category: 'risate', tags: 'ridere lol divertente risata laugh funny' },
  { id: 'kC8N6DPOkbqWTxkNTe', url: giphyThumb('kC8N6DPOkbqWTxkNTe'), category: 'risate', tags: 'ridere risate meme divertente laugh lol' },
  { id: 'CoDp6NnSmItoY', url: giphyThumb('CoDp6NnSmItoY'), category: 'risate', tags: 'ridere lacrime lol scherzo laugh' },
  { id: 'ZqlvCTNHpqrio', url: giphyThumb('ZqlvCTNHpqrio'), category: 'risate', tags: 'ridere minion lol divertente funny' },
  { id: 'gj0QdZ9FgqGhOBNlFS', url: giphyThumb('gj0QdZ9FgqGhOBNlFS'), category: 'risate', tags: 'ridere divertente battuta sorriso lol' },
  { id: 'lszAB3TzFtRaU', url: giphyThumb('lszAB3TzFtRaU'), category: 'risate', tags: 'ridere scherno lol laugh office' },
  { id: 'JIX9t2j0ZTN9S', url: giphyThumb('JIX9t2j0ZTN9S'), category: 'risate', tags: 'gatto computer scrivere veloce tastiera divertente cat typing' },

  // Shock & Wow
  { id: 'xT0xeJpnrWC4XWblEk', url: giphyThumb('xT0xeJpnrWC4XWblEk'), category: 'shock', tags: 'mente esplosa mind blown genio shock incredibile wow' },
  { id: '26ufdipQqU2lhNA4g', url: giphyThumb('26ufdipQqU2lhNA4g'), category: 'shock', tags: 'mind blown scioccato universo finale trama shock' },
  { id: 'l0IypeKl9NJhPFMrK', url: giphyThumb('l0IypeKl9NJhPFMrK'), category: 'shock', tags: 'sorpreso shock wow incredibile colpo di scena' },
  { id: 'SACoDGYTvVNhZYNb5a', url: giphyThumb('SACoDGYTvVNhZYNb5a'), category: 'shock', tags: 'mente esplosa mind blown geniale wow' },
  { id: 'BzyTuYCmvSORqs1ABM', url: giphyThumb('BzyTuYCmvSORqs1ABM'), category: 'shock', tags: 'gatto shocked wow sorpreso occhi sbarrati cat' },

  // Emozioni
  { id: 'OPU6wzx8JrHna', url: giphyThumb('OPU6wzx8JrHna'), category: 'emozioni', tags: 'piangere triste lacrime finale commosso sad cry' },
  { id: 'd2lcHJTG5Tscg', url: giphyThumb('d2lcHJTG5Tscg'), category: 'emozioni', tags: 'piangere disperato triste dramma cry sad' },
  { id: 'L95W4wv8nnb9K', url: giphyThumb('L95W4wv8nnb9K'), category: 'emozioni', tags: 'triste pikachu piangere commosso cry sad' },
  { id: 'ISOckXUybVfQ4', url: giphyThumb('ISOckXUybVfQ4'), category: 'emozioni', tags: 'solo malinconia triste spongebob finestra sad' },
  { id: 'ROF8OQvDmxytW', url: giphyThumb('ROF8OQvDmxytW'), category: 'emozioni', tags: 'piangere commosso lacrime cuore emozioni cry' },

  // No & Boh
  { id: '3o7btPCcdNniyf0ArS', url: giphyThumb('3o7btPCcdNniyf0ArS'), category: 'no', tags: 'calcoli confuso pensare matematica boh math confused' },
  { id: 'WRQBXSCnEFJIuxktnw', url: giphyThumb('WRQBXSCnEFJIuxktnw'), category: 'no', tags: 'pensare confuso calcoli donna bionda math huh' },
  { id: 'TJawtKM6OCKkvwCIqX', url: giphyThumb('TJawtKM6OCKkvwCIqX'), category: 'no', tags: 'facepalm no basta delusione star trek picard' },
  { id: 'xiMUwBRn5RDLhzwO80', url: giphyThumb('xiMUwBRn5RDLhzwO80'), category: 'no', tags: 'no nope rifiuto mai bocciato' },
  { id: 'a5viI92PAF89q', url: giphyThumb('a5viI92PAF89q'), category: 'no', tags: 'pensare batman dubbio hmmm think' },
  { id: '3oEjI6SIIHBdRxXI40', url: giphyThumb('3oEjI6SIIHBdRxXI40'), category: 'no', tags: 'attesa caricamento noia aspettare loading waiting' },

  // Gatti
  { id: '13CoXDiaCcCoyk', url: giphyThumb('13CoXDiaCcCoyk'), category: 'gatti', tags: 'gatto wow occhi furbo ballo cat wiggle' },
  { id: 'mlvseq9yvZhba', url: giphyThumb('mlvseq9yvZhba'), category: 'gatti', tags: 'gatto rilassato chill salem unghie cat mood' },
  { id: 'cfuL5gqFDreXxkWQ4o', url: giphyThumb('cfuL5gqFDreXxkWQ4o'), category: 'gatti', tags: 'gatto cool occhiali da sole top stile cat' },
  { id: 'MDJ9IbxxvDUQM', url: giphyThumb('MDJ9IbxxvDUQM'), category: 'gatti', tags: 'gatto cuore amore affetto bacio carino love cat' },
  { id: 'GeimqsH0TLDt4tScGw', url: giphyThumb('GeimqsH0TLDt4tScGw'), category: 'gatti', tags: 'gatto vibing musica ritmo ballo festa cat vibing' },
];

const SAFE_LIVE_ENDPOINTS = new Set([
  'clap',
  'thumbsup',
  'laugh',
  'happy',
  'smile',
  'dance',
  'shocked',
  'cry',
  'think',
  'facepalm',
  'confused',
  'shrug',
  'nod',
  'nope',
  'highfive',
  'wave',
  'bored',
  'yawn',
  'sleep',
  'sip',
  'salute',
  'tableflip',
  'stare',
  'wink',
  'smug',
]);

const CATEGORY_LIVE_ENDPOINTS = {
  tutte: ['clap', 'laugh', 'shocked', 'thumbsup'],
  libri: ['think', 'sip', 'sleep', 'nod'],
  top: ['clap', 'thumbsup', 'highfive', 'dance'],
  risate: ['laugh', 'smile', 'happy'],
  shock: ['shocked', 'stare', 'tableflip'],
  emozioni: ['cry', 'happy', 'smile'],
  no: ['nope', 'facepalm', 'confused', 'shrug'],
  gatti: ['happy', 'sleep', 'wink'],
  anime: ['clap', 'laugh', 'shocked', 'think', 'cry', 'thumbsup'],
};

const KEYWORD_LIVE_RULES = [
  { terms: ['applaus', 'bravo', 'clap', 'top', 'ovazione', 'voto', 'ottimo', 'perfetto'], endpoints: ['clap', 'thumbsup'] },
  { terms: ['rid', 'lol', 'divertent', 'scherz', 'buff', 'laugh', 'funny', 'umor'], endpoints: ['laugh', 'smile'] },
  { terms: ['shock', 'wow', 'incredib', 'sorpres', 'esplos', 'scena', 'spoiler'], endpoints: ['shocked', 'stare'] },
  { terms: ['piang', 'trist', 'lacrim', 'commoss', 'dramm', 'cry', 'sad'], endpoints: ['cry'] },
  { terms: ['no', 'nope', 'mai', 'basta', 'delus', 'facepalm', 'brutto', 'male'], endpoints: ['nope', 'facepalm'] },
  { terms: ['boh', 'confus', 'pens', 'dubbi', 'capito', 'perpless', 'think', 'hmm'], endpoints: ['confused', 'think', 'shrug'] },
  { terms: ['libr', 'legg', 'studi', 'scuol', 'tazz', 'te', 'caff', 'book', 'read'], endpoints: ['think', 'sip', 'nod'] },
  { terms: ['fest', 'ball', 'felic', 'evviva', 'gioia', 'dance', 'happy'], endpoints: ['dance', 'happy', 'highfive'] },
  { terms: ['noia', 'lento', 'sonno', 'dorm', 'sbadigl', 'bored', 'sleep'], endpoints: ['bored', 'yawn', 'sleep'] },
  { terms: ['ciao', 'salut', 'benvenut', 'wave', 'hello'], endpoints: ['wave', 'salute'] },
  { terms: ['rabbia', 'nervos', 'tavol', 'flip', 'angry'], endpoints: ['tableflip', 'facepalm'] },
];

function normalizeSearch(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function resolveLiveEndpoints(category = 'tutte', query = '') {
  const qNorm = normalizeSearch(query);
  if (qNorm) {
    const matched = [];
    for (const rule of KEYWORD_LIVE_RULES) {
      if (rule.terms.some((t) => qNorm.includes(t))) {
        for (const ep of rule.endpoints) {
          if (SAFE_LIVE_ENDPOINTS.has(ep) && !matched.includes(ep)) {
            matched.push(ep);
          }
        }
      }
    }
    if (matched.length > 0) return matched.slice(0, 3);
  }
  const catList = CATEGORY_LIVE_ENDPOINTS[category] || CATEGORY_LIVE_ENDPOINTS.tutte;
  return catList.filter((ep) => SAFE_LIVE_ENDPOINTS.has(ep));
}

export async function fetchLiveReactionGifs(endpoints, amountPerEndpoint = 4, signal) {
  const safeEps = (endpoints || []).filter((ep) => SAFE_LIVE_ENDPOINTS.has(ep));
  if (safeEps.length === 0) return [];

  const responses = await Promise.all(
    safeEps.map(async (ep) => {
      try {
        const res = await fetch(`https://nekos.best/api/v2/${ep}?amount=${amountPerEndpoint}`, { signal });
        if (!res.ok) return [];
        const data = await res.json();
        return (data.results || [])
          .filter((item) => item?.url && /^https:\/\//i.test(item.url))
          .map((item, idx) => ({
            id: `nb-${ep}-${idx}-${item.url.slice(-12)}`,
            url: item.url,
            category: ep,
            source: 'live',
          }));
      } catch (err) {
        if (err.name === 'AbortError') throw err;
        return [];
      }
    })
  );

  // Interleave endpoints so results show variety across reactions
  const interleaved = [];
  const maxLen = Math.max(0, ...responses.map((arr) => arr.length));
  for (let i = 0; i < maxLen; i += 1) {
    for (const list of responses) {
      if (list[i]) interleaved.push(list[i]);
    }
  }
  return interleaved;
}

export async function searchGifs({ query = '', category = 'tutte', includeLive = true, signal } = {}) {
  const qNorm = normalizeSearch(query);
  const tokens = qNorm ? qNorm.split(/\s+/).filter(Boolean) : [];

  let curated = [];
  if (category !== 'anime') {
    curated = CURATED_GIFS.filter((g) => {
      if (!qNorm && category !== 'tutte' && g.category !== category) return false;
      if (tokens.length === 0) return true;
      const haystack = `${g.category} ${g.tags}`;
      return tokens.every((t) => haystack.includes(t));
    }).map((g) => ({
      id: `cur-${g.id}`,
      url: g.url,
      category: g.category,
      source: 'curated',
    }));
  }

  let live = [];
  const shouldFetchLive = includeLive && (category !== 'gatti' || tokens.length > 0);
  if (shouldFetchLive) {
    const endpoints = resolveLiveEndpoints(category, query);
    const perEndpoint = category === 'anime' ? 4 : tokens.length > 0 ? 4 : 3;
    live = await fetchLiveReactionGifs(endpoints, perEndpoint, signal);
  }

  const seen = new Set();
  const merged = [];
  for (const item of [...curated, ...live]) {
    if (!item?.url || seen.has(item.url)) continue;
    seen.add(item.url);
    merged.push(item);
  }
  return merged;
}

export async function fetchMoreLiveGifs({ query = '', category = 'tutte', signal } = {}) {
  const baseEndpoints = resolveLiveEndpoints(category, query);
  const chosen = baseEndpoints.length > 0 ? baseEndpoints.slice(0, 3) : ['clap', 'laugh', 'shocked'];
  const items = await fetchLiveReactionGifs(chosen, 4, signal);
  const seen = new Set();
  return items.filter((item) => {
    if (!item?.url || seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
}

const TRUSTED_GIF_HOSTS = ['giphy.com', 'tenor.com', 'nekos.best', 'otakugifs.xyz', 'wikimedia.org'];

export function isValidGifUrl(raw) {
  if (!raw) return false;
  try {
    const parsed = new URL(String(raw).trim());
    if (parsed.protocol !== 'https:') return false;
    const pathLower = parsed.pathname.toLowerCase();
    const hostLower = parsed.hostname.toLowerCase();
    if (/\.(gif|webp)$/i.test(pathLower)) return true;
    return TRUSTED_GIF_HOSTS.some((h) => hostLower === h || hostLower.endsWith(`.${h}`));
  } catch {
    return false;
  }
}
