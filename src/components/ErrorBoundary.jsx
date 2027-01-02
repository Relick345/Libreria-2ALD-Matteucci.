import React from 'react';

/** Un errore in una schermata non deve lasciare la pagina bianca. */
export class ErrorBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="min-h-[100svh] flex flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="font-display text-xl font-bold">Questa pagina non si è aperta</h1>
        <p className="text-sm text-[var(--ink-secondary)] max-w-sm">
          Controlla la connessione e ricarica. I tuoi prestiti e le tue recensioni sono al sicuro.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-2 px-5 min-h-[48px] rounded-2xl btn-brand text-sm font-semibold btn-press"
        >
          Ricarica
        </button>
      </div>
    );
  }
}
