// Controllo ?demo=1 isolato in un modulo minuscolo: App.jsx lo importa
// sempre, mentre il provider demo (dati finti) e' caricato lazy solo
// in modalita' demo, fuori dal chunk principale.
export function isDemoMode() {
  try {
    return new URLSearchParams(window.location.search).get('demo') === '1';
  } catch {
    return false;
  }
}
