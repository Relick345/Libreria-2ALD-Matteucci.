import React, { useState } from 'react';
import { Download, Eye, EyeOff, Share, ArrowRight } from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary';

export function AuthScreen({ pwa }) {
  const { login, register, resetPassword } = useLibrary();
  const [mode, setMode] = useState('login');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') {
        await register(nome, email, password);
      } else {
        await login(email, password);
      }
    } catch (err) {
      setError(err.message || 'Controlla i dati inseriti e riprova.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async () => {
    setError('');
    try {
      await resetPassword(email);
    } catch (err) {
      setError(err.message || "Inserisci un'email valida per recuperare la password.");
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center px-4 py-8 pt-safe pb-safe bg-[#F6F7F5]">
      <div className="w-full max-w-[420px]">
        <div className="surface-card p-6 sm:p-8">
          {/* Header editoriale */}
          <div className="flex items-center gap-3.5 mb-6">
            <img
              src="./icons/icon-192.png"
              alt="Libreria 2ALD"
              className="w-12 h-12 rounded-xl img-outline shrink-0"
            />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#14191F] leading-tight">
                Libreria 2ALD
              </h1>
              <p className="text-sm text-[#525B66]">
                {mode === 'login' ? 'Accedi al catalogo della classe' : 'Crea il tuo profilo lettore'}
              </p>
            </div>
          </div>

          {/* Segmented control Accedi / Registrati */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#ECEEEB] mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 rounded-lg text-sm font-semibold transition-colors btn-press ${
                mode === 'login'
                  ? 'bg-white text-[#14191F] shadow-xs'
                  : 'text-[#525B66] hover:text-[#14191F]'
              }`}
            >
              Accedi
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 rounded-lg text-sm font-semibold transition-colors btn-press ${
                mode === 'register'
                  ? 'bg-white text-[#14191F] shadow-xs'
                  : 'text-[#525B66] hover:text-[#14191F]'
              }`}
            >
              Registrati
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-nome" className="block text-xs font-semibold text-[#525B66] mb-1.5">
                  Nome e Cognome
                </label>
                <input
                  id="auth-nome"
                  type="text"
                  autoComplete="name"
                  placeholder="Es. Giulia Rossi"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#D4D8DD] bg-[#F6F7F5] px-3.5 py-2.5 text-base font-medium text-[#14191F] placeholder:text-[#7C8590] focus:bg-white focus:border-[#133B5C] outline-none transition-colors"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-[#525B66] mb-1.5">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="nome@esempio.it"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-xl border border-[#D4D8DD] bg-[#F6F7F5] px-3.5 py-2.5 text-base font-medium text-[#14191F] placeholder:text-[#7C8590] focus:bg-white focus:border-[#133B5C] outline-none transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="auth-password" className="text-xs font-semibold text-[#525B66]">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={handleForgot}
                    className="text-xs font-semibold text-[#133B5C] hover:underline underline-offset-2"
                  >
                    Password dimenticata?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder="Minimo 6 caratteri"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#D4D8DD] bg-[#F6F7F5] pl-3.5 pr-11 py-2.5 text-base font-medium text-[#14191F] placeholder:text-[#7C8590] focus:bg-white focus:border-[#133B5C] outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Nascondi password' : 'Mostra password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[#525B66] hover:text-[#14191F]"
                >
                  {showPwd ? <EyeOff size={18} strokeWidth={1.75} /> : <Eye size={18} strokeWidth={1.75} />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#FDECEB] text-[#C8281D] px-3.5 py-2.5 text-xs font-semibold leading-relaxed"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#133B5C] hover:bg-[#0E2E49] disabled:opacity-60 text-white font-semibold text-sm sm:text-base btn-press"
            >
              <span>
                {loading
                  ? 'Attendere...'
                  : mode === 'register'
                  ? 'Crea account'
                  : 'Accedi alla libreria'}
              </span>
              {!loading && <ArrowRight size={17} strokeWidth={2} />}
            </button>
          </form>
        </div>

        {/* Azione discreta installazione PWA su mobile/desktop */}
        {pwa?.canInstall && (
          <button
            type="button"
            onClick={pwa.triggerInstall}
            className="mt-4 w-full surface-card px-4 py-3 flex items-center justify-between text-left btn-press"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#E8F0F6] text-[#133B5C] flex items-center justify-center shrink-0">
                {pwa.isIOSSafari ? <Share size={17} strokeWidth={1.75} /> : <Download size={17} strokeWidth={1.75} />}
              </div>
              <div>
                <p className="text-sm font-semibold text-[#14191F]">Installa sul dispositivo</p>
                <p className="text-xs text-[#525B66]">
                  {pwa.isIOSSafari
                    ? 'Aggiungi alla schermata Home di iPhone'
                    : 'Usa Libreria 2ALD come app dedicata'}
                </p>
              </div>
            </div>
            <ArrowRight size={16} strokeWidth={1.75} className="text-[#7C8590]" />
          </button>
        )}
      </div>
    </div>
  );
}
