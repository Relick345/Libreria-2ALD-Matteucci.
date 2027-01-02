/** Genere del libro, se presente nei dati (campo `genere` o `categoria`). */
export const bookGenre = (b) => (b?.genere || b?.categoria || '').trim();

const GENRE_COLORS = ['#7C3AED', '#0EA5E9', '#F59E0B', '#10B981', '#E11D48', '#6366F1', '#D97706', '#0891B2'];

export const genreColor = (name) => {
  let hash = 0;
  for (const ch of String(name)) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return GENRE_COLORS[hash % GENRE_COLORS.length];
};
