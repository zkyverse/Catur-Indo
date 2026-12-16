import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  formatFirebaseAuthError,
  refreshCurrentUser,
  registerWithEmailAccount,
  resendVerificationEmail,
  sendResetPasswordEmail,
  signInWithEmailAccount,
  signInWithGoogle,
} from '../services/firebaseService';

export type AuthModalMode = 'login' | 'register' | 'reset';

interface AuthModalProps {
  isOpen: boolean;
  pendingVerifyEmail: string | null;
  onVerificationComplete: () => Promise<void>;
  onSignOut: () => void;
  onClose: () => void;
}

export function AuthModal({
  isOpen,
  pendingVerifyEmail,
  onVerificationComplete,
  onSignOut,
  onClose,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>('login');
  const [nicknameId, setNicknameId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      await signInWithGoogle();
      onClose();
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (mode === 'reset') {
      if (!email.trim()) {
        setErrorMsg('Masukkan alamat email Gmail akun Anda.');
        return;
      }
      setBusy(true);
      try {
        await sendResetPasswordEmail(email);
        setInfoMsg(
          'Link ubah password sudah dikirim ke Gmail Anda. Cek kotak masuk atau folder Spam.',
        );
      } catch (err) {
        setErrorMsg(formatFirebaseAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'register') {
      if (nicknameId.trim().length < 2) {
        setErrorMsg('ID / Nickname minimal 2 karakter.');
        return;
      }
      if (!email.trim() || password.length < 6) {
        setErrorMsg('Masukkan email Gmail yang valid dan password minimal 6 karakter.');
        return;
      }
      setBusy(true);
      try {
        await registerWithEmailAccount(nicknameId, email, password);
        setInfoMsg(
          'Akun dibuat! Link verifikasi telah dikirim ke Gmail Anda.',
        );
      } catch (err) {
        setErrorMsg(formatFirebaseAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    // Login mode
    if (!email.trim() || !password) {
      setErrorMsg('Masukkan email Gmail dan password Anda.');
      return;
    }
    setBusy(true);
    try {
      const user = await signInWithEmailAccount(email, password);
      if (user.emailVerified) {
        onClose();
      }
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      const refreshed = await refreshCurrentUser();
      if (refreshed?.emailVerified) {
        await onVerificationComplete();
        onClose();
      } else {
        setErrorMsg(
          'Email belum terverifikasi. Klik link yang dikirim ke Gmail Anda lalu coba lagi.',
        );
      }
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      await resendVerificationEmail();
      setInfoMsg('Link verifikasi baru telah dikirim ke Gmail Anda.');
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 10, 15, 0.82)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Akun dan Login"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#d4a652]/45 p-5 sm:p-6 shadow-2xl space-y-4"
        style={{ backgroundColor: '#131822' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#f5c451]" />
            <h2 className="text-lg font-bold text-[#f8f1e4]">
              {pendingVerifyEmail
                ? 'Verifikasi Gmail'
                : mode === 'register'
                  ? 'Buat Akun Baru'
                  : mode === 'reset'
                    ? 'Ubah / Reset Password'
                    : 'Masuk Akun'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Jendela Akun"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#94a3b8] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="text-xs text-[#fda4af] bg-[#4c0519] border border-[#fb7185]/40 rounded-xl px-3.5 py-2.5 leading-relaxed">
            {errorMsg}
          </div>
        )}

        {infoMsg && (
          <div className="text-xs text-[#6ee7b7] bg-[#064e3b] border border-[#34d399]/40 rounded-xl px-3.5 py-2.5 leading-relaxed">
            {infoMsg}
          </div>
        )}

        {pendingVerifyEmail ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#1a2230] border border-[#d4a652]/30 p-4 space-y-2 text-xs text-[#cbd5e1] leading-relaxed">
              <div className="flex items-center gap-2 text-[#f5c451] font-bold text-sm">
                <Mail className="w-4 h-4 shrink-0" />
                <span>Cek Kotak Masuk Gmail Anda</span>
              </div>
              <p>
                Kami telah mengirim link verifikasi ke{' '}
                <strong className="text-white">{pendingVerifyEmail}</strong>. Klik link tersebut untuk mengaktifkan sinkronisasi Rank &amp; Trofi Online Anda.
              </p>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleCheckVerified}
              className="w-full min-h-[46px] rounded-xl bg-[#d4a652] hover:bg-[#e5b864] text-[#11151d] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{busy ? 'Memeriksa...' : 'Sudah Verifikasi · Lanjutkan'}</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleResend}
                className="min-h-[42px] rounded-xl bg-[#1d2534] hover:bg-[#273145] border border-white/15 text-xs font-semibold text-[#e2e8f0] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Kirim Ulang</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onSignOut}
                className="min-h-[42px] rounded-xl bg-[#2a171c] hover:bg-[#3f1d26] border border-[#fb7185]/35 text-xs font-semibold text-[#fda4af] cursor-pointer disabled:opacity-60"
              >
                Ganti Akun
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Mode Switch Tabs */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0d1118] border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`min-h-[38px] rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  mode === 'login'
                    ? 'bg-[#d4a652] text-[#11151d]'
                    : 'text-[#cbd5e1] hover:text-white'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`min-h-[38px] rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  mode === 'register'
                    ? 'bg-[#d4a652] text-[#11151d]'
                    : 'text-[#cbd5e1] hover:text-white'
                }`}
              >
                Daftar Baru
              </button>
            </div>

            {mode !== 'reset' && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleLogin}
                  className="w-full min-h-[44px] rounded-xl bg-[#1d2534] hover:bg-[#273145] border border-[#d4a652]/40 text-[#f8f1e4] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <LogIn className="w-4 h-4 text-[#f5c451]" />
                  <span>Masuk Cepat dengan Google</span>
                </button>

                <div className="relative flex items-center py-0.5">
                  <div className="flex-grow border-t border-white/10" />
                  <span className="px-3 text-[11px] uppercase tracking-wider text-[#64748b]">
                    atau pakai Email Gmail
                  </span>
                  <div className="flex-grow border-t border-white/10" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'register' && (
                <div className="space-y-1">
                  <label
                    htmlFor="auth-nickname-id"
                    className="block text-xs font-medium text-[#cbd5e1]"
                  >
                    ID / Nickname Pemain
                  </label>
                  <input
                    id="auth-nickname-id"
                    type="text"
                    maxLength={24}
                    value={nicknameId}
                    onChange={(e) => setNicknameId(e.target.value)}
                    placeholder="Contoh: PanduGrandmaster"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0d1118] border border-white/15 text-sm text-white focus:outline-none focus:border-[#d4a652]"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label
                  htmlFor="auth-email-input"
                  className="block text-xs font-medium text-[#cbd5e1]"
                >
                  Email Gmail
                </label>
                <input
                  id="auth-email-input"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@gmail.com"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0d1118] border border-white/15 text-sm text-white focus:outline-none focus:border-[#d4a652]"
                />
              </div>

              {mode !== 'reset' && (
                <div className="space-y-1">
                  <label
                    htmlFor="auth-password-input"
                    className="block text-xs font-medium text-[#cbd5e1]"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password-input"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={
                        mode === 'register' ? 'new-password' : 'current-password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full min-h-[42px] pl-3 pr-11 rounded-xl bg-[#0d1118] border border-white/15 text-sm text-white focus:outline-none focus:border-[#d4a652]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword ? 'Sembunyikan Password' : 'Lihat Password'
                      }
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#94a3b8] hover:text-white cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[46px] rounded-xl bg-[#d4a652] hover:bg-[#e5b864] text-[#11151d] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
              >
                {mode === 'register' ? (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>{busy ? 'Mendaftar...' : 'Buat Akun & Kirim Verifikasi'}</span>
                  </>
                ) : mode === 'reset' ? (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>{busy ? 'Mengirim...' : 'Kirim Link Ubah Password'}</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>{busy ? 'Masuk...' : 'Masuk ke Akun'}</span>
                  </>
                )}
              </button>
            </form>

            <div className="flex items-center justify-between text-xs pt-1">
              {mode === 'reset' ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="text-[#f5c451] hover:underline cursor-pointer"
                >
                  ← Kembali ke Masuk
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="text-[#94a3b8] hover:text-[#f5c451] hover:underline cursor-pointer"
                >
                  Lupa / Ubah Password via Gmail?
                </button>
              )}
              <span className="text-[11px] text-[#64748b]">Verifikasi via Gmail</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
