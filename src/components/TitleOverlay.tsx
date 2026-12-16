import { useState, type FormEvent } from 'react';
import {
  Bot,
  Box,
  Camera,
  Check,
  Globe,
  Grid2x2,
  LogIn,
  LogOut,
  MailWarning,
  Pencil,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AI_PROFILES } from '../game/chessAI';
import { getRankProgress } from '../game/rankSystem';
import type { AIDifficulty, BoardViewMode, PlayerProfileData } from '../game/types';
import { CreatorBadge, PlayerAvatar } from './RankBadge';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  profile: PlayerProfileData;
  isSignedIn: boolean;
  pendingVerifyEmail: string | null;
  authLoading: boolean;
  difficulty: AIDifficulty;
  boardView: BoardViewMode;
  muted: boolean;
  onSelectDifficulty: (diff: AIDifficulty) => void;
  onChangeBoardView: (mode: BoardViewMode) => void;
  onStartAI: () => void;
  onOpenOnlineLobby: () => void;
  onOpenRankModal: () => void;
  onOpenProfileModal: () => void;
  onToggleMute: () => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  onSaveNickname: (name: string) => Promise<void> | void;
}

const DIFFICULTIES: { id: AIDifficulty; label: string }[] = [
  { id: 'pemula', label: 'Pemula' },
  { id: 'menengah', label: 'Menengah' },
  { id: 'mahir', label: 'Mahir' },
  { id: 'grandmaster', label: 'Master' },
];

export function TitleOverlay({
  profile,
  isSignedIn,
  pendingVerifyEmail,
  authLoading,
  difficulty,
  boardView,
  muted,
  onSelectDifficulty,
  onChangeBoardView,
  onStartAI,
  onOpenOnlineLobby,
  onOpenRankModal,
  onOpenProfileModal,
  onToggleMute,
  onOpenAuthModal,
  onSignOut,
  onSaveNickname,
}: TitleOverlayProps) {
  const rankProgress = getRankProgress(profile.trophies);
  const aiMeta = AI_PROFILES[difficulty];
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profile.displayName);
  const [savingName, setSavingName] = useState(false);

  const submitNickname = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = draftName.trim().slice(0, 24);
    if (cleaned.length < 2) return;
    setSavingName(true);
    try {
      await onSaveNickname(cleaned);
      setEditingName(false);
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3.5 sm:p-7">
      {/* Top Bar: Account & Sound */}
      <div className="flex items-start justify-between gap-2">
        <div
          className="pointer-events-auto flex items-center gap-2.5 px-2.5 sm:px-3.5 py-2 rounded-xl border border-[#f5c451]/45 shadow-[0_10px_28px_rgba(0,0,0,0.65)] min-w-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(20, 27, 46, 0.95) 0%, rgba(10, 14, 24, 0.96) 100%)',
          }}
        >
          <button
            type="button"
            onClick={onOpenProfileModal}
            aria-label="Ubah Foto Profil"
            title="Ubah Foto Profil"
            className="relative group shrink-0 cursor-pointer rounded-full focus:outline-none"
          >
            <PlayerAvatar
              photoUrl={profile.photoUrl}
              rank={rankProgress.current}
              size={38}
              alt={profile.displayName}
            />
            <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#151d2e] border border-[#fbbf24]/80 flex items-center justify-center text-[#fde68a] group-hover:scale-110 transition-transform">
              <Camera className="w-2.5 h-2.5" />
            </span>
          </button>
          <div className="min-w-0">
            {editingName ? (
              <form onSubmit={submitNickname} className="flex items-center gap-1">
                <input
                  type="text"
                  maxLength={24}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  aria-label="Nickname Baru"
                  autoFocus
                  className="w-28 sm:w-40 px-2 py-1 rounded-lg bg-[#0d1118] border border-[#f5c451] text-xs font-semibold text-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={savingName || draftName.trim().length < 2}
                  aria-label="Simpan Nickname"
                  className="w-7 h-7 rounded-lg bg-[#34d399] text-[#0d1017] flex items-center justify-center cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(profile.displayName);
                    setEditingName(false);
                  }}
                  aria-label="Batal Ubah Nickname"
                  className="w-7 h-7 rounded-lg bg-[#273145] text-[#cbd5e1] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-xs sm:text-sm text-[#fff6e5] truncate max-w-[95px] sm:max-w-[180px]">
                  {profile.displayName}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(profile.displayName);
                    setEditingName(true);
                  }}
                  aria-label="Ubah Nickname"
                  title="Ubah Nickname"
                  className="w-6 h-6 rounded-md bg-white/5 hover:bg-[#f5c451]/25 text-[#94a3b8] hover:text-[#fde68a] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <span
                  className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded whitespace-nowrap border border-white/10"
                  style={{
                    color: rankProgress.current.primaryColor,
                    backgroundColor: 'rgba(255,255,255,0.07)',
                  }}
                >
                  {rankProgress.current.title}
                </span>
                {profile.isCreator && <CreatorBadge />}
              </div>
            )}
            <div className="flex items-center gap-2 mt-0.5 text-[11px] sm:text-xs text-[#cbd5e1] tabular-nums whitespace-nowrap">
              <span className="inline-flex items-center gap-1 text-[#fbbf24] font-bold">
                <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                {profile.trophies} Trofi
              </span>
              <span className="text-[#64748b]">|</span>
              <span>
                {profile.wins}M · {profile.losses}K · {profile.draws}S
              </span>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <PWAInstallButton />
          {!authLoading &&
            (pendingVerifyEmail ? (
              <button
                type="button"
                onClick={onOpenAuthModal}
                aria-label="Verifikasi Email Gmail"
                className="min-h-[42px] px-2.5 sm:px-3 py-2 rounded-xl border border-[#f59e0b]/70 text-xs font-semibold text-[#fef08a] hover:bg-[#f59e0b]/20 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-lg"
                style={{ backgroundColor: 'rgba(69, 26, 3, 0.94)' }}
              >
                <MailWarning className="w-4 h-4 text-[#fbbf24]" />
                <span className="hidden sm:inline">Verifikasi Gmail</span>
                <span className="sm:hidden">Verifikasi</span>
              </button>
            ) : isSignedIn ? (
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Keluar Akun"
                className="min-h-[42px] px-2.5 sm:px-3 py-2 rounded-xl border border-[#f5c451]/35 text-xs font-semibold text-[#e2e8f0] hover:border-[#f5c451] hover:text-[#fde68a] transition-colors flex items-center gap-1.5 cursor-pointer shadow-lg"
                style={{ backgroundColor: 'rgba(14, 19, 32, 0.94)' }}
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuthModal}
                aria-label="Masuk atau Buat Akun untuk Sinkronisasi Rank"
                className="min-h-[42px] px-2.5 sm:px-3.5 py-2 rounded-xl border border-[#f5c451]/60 text-xs font-bold text-[#fde68a] hover:bg-[#f5c451]/15 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-lg"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(24, 33, 56, 0.95) 0%, rgba(13, 18, 30, 0.96) 100%)',
                }}
              >
                <LogIn className="w-4 h-4 text-[#fbbf24]" />
                <span className="hidden sm:inline">Masuk / Daftar</span>
                <span className="sm:hidden">Masuk</span>
              </button>
            ))}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Aktifkan Suara' : 'Matikan Suara'}
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl border border-[#f5c451]/40 text-[#f4ead8] hover:border-[#f5c451] transition-colors cursor-pointer shadow-lg"
            style={{ backgroundColor: 'rgba(14, 19, 32, 0.94)' }}
          >
            {muted ? <VolumeX className="w-5 h-5 text-[#94a3b8]" /> : <Volume2 className="w-5 h-5 text-[#fbbf24]" />}
          </button>
        </div>
      </div>

      {/* Left-Side Royal Obsidian & Luminous Gold Menu Panel */}
      <div className="my-auto max-w-[405px] w-full pointer-events-auto">
        <div
          className="relative overflow-hidden rounded-2xl border border-[#f5c451]/55 p-4 sm:p-5.5 shadow-[0_24px_65px_rgba(0,0,0,0.88)] space-y-3.5 sm:space-y-4"
          style={{
            background:
              'linear-gradient(155deg, rgba(21, 29, 48, 0.96) 0%, rgba(12, 17, 29, 0.96) 55%, rgba(8, 11, 20, 0.97) 100%)',
          }}
        >
          {/* Top Golden Shimmer Rim */}
          <div
            className="absolute inset-x-0 top-0 h-[2px]"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, #fbbf24 35%, #fef08a 50%, #fbbf24 65%, transparent 100%)',
            }}
          />

          {/* Crest & Title Lockup */}
          <div className="flex items-center gap-3.5">
            <div className="relative shrink-0 w-13 h-13 sm:w-14 sm:h-14 rounded-xl p-[2px] shadow-[0_0_22px_rgba(245,196,81,0.38)] bg-gradient-to-br from-[#fde68a] via-[#d97706] to-[#92400e]">
              <img
                src="/pwa-192x192.png"
                alt="Logo Catur Nusantara"
                className="w-full h-full rounded-[10px] object-cover bg-[#0b0f19]"
              />
            </div>
            <div>
              <h1 className="text-xl sm:text-[25px] font-black tracking-tight leading-tight">
                <span className="text-[#fff8eb]">CATUR NUSANTARA </span>
                <span
                  className="bg-clip-text text-transparent"
                  style={{
                    backgroundImage: 'linear-gradient(135deg, #fef08a 0%, #f59e0b 60%, #d97706 100%)',
                  }}
                >
                  3D
                </span>
              </h1>
              <p className="text-[11px] sm:text-xs text-[#cbd5e1] mt-0.5 font-medium">
                Arena Turnamen 3D &amp; 2D Klasik · AI Master &amp; Online
              </p>
            </div>
          </div>

          {/* Rank Progress Strip */}
          <div
            className="rounded-xl border border-[#f5c451]/25 p-2.5 sm:p-3 space-y-1.5"
            style={{
              background: 'linear-gradient(135deg, rgba(28, 38, 61, 0.85) 0%, rgba(16, 22, 36, 0.9) 100%)',
            }}
          >
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-semibold text-[#e2e8f0]">
                Title: <span className="font-bold" style={{ color: rankProgress.current.primaryColor }}>{rankProgress.current.title}</span>
              </span>
              <span className="text-[#cbd5e1] tabular-nums text-right font-medium">
                {rankProgress.next
                  ? `${rankProgress.remaining} trofi ke ${rankProgress.next.title}`
                  : 'Rank Tertinggi'}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#090d16] border border-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${rankProgress.percent}%`,
                  background: `linear-gradient(90deg, ${rankProgress.current.primaryColor}, #fde68a)`,
                }}
              />
            </div>
          </div>

          {/* Board View Style Picker (3D Arena vs 2D Klasik) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold uppercase tracking-wider text-[#94a3b8]">
                Tampilan Papan
              </span>
              <span className="text-[#38bdf8] font-semibold">
                {boardView === '3d' ? 'Arena 3D Penuh' : 'Papan Klasik 2D Halus'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeBoardView('3d')}
                aria-pressed={boardView === '3d'}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                  boardView === '3d'
                    ? 'bg-gradient-to-r from-[#0284c7] to-[#2563eb] text-white border-[#7dd3fc] shadow-[0_4px_14px_rgba(56,189,248,0.35)]'
                    : 'bg-[#151d2e] text-[#cbd5e1] border-white/10 hover:border-[#38bdf8]/50'
                }`}
              >
                <Box className="w-4 h-4" />
                <span>3D Arena</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeBoardView('2d')}
                aria-pressed={boardView === '2d'}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                  boardView === '2d'
                    ? 'bg-gradient-to-r from-[#d97706] to-[#f59e0b] text-[#0d1017] border-[#fde68a] shadow-[0_4px_14px_rgba(245,158,11,0.38)]'
                    : 'bg-[#151d2e] text-[#cbd5e1] border-white/10 hover:border-[#f5c451]/50'
                }`}
              >
                <Grid2x2 className="w-4 h-4" />
                <span>2D Klasik</span>
              </button>
            </div>
          </div>

          {/* AI Difficulty Picker */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#cbd5e1]">
              <span className="font-bold uppercase tracking-wider text-[11px] text-[#94a3b8]">
                Tingkat AI
              </span>
              <span className="text-[#fbbf24] font-semibold">
                {aiMeta.rankTitle}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {DIFFICULTIES.map((d) => {
                const active = difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onSelectDifficulty(d.id)}
                    className={`min-h-[38px] rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      active
                        ? 'bg-gradient-to-b from-[#fde68a] to-[#d97706] text-[#11151d] border-[#fef08a] shadow-[0_3px_12px_rgba(245,158,11,0.4)]'
                        : 'bg-[#151d2e] text-[#cbd5e1] border-white/10 hover:border-[#f5c451]/50 hover:text-white'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary CTAs */}
          <div className="space-y-2.5 pt-0.5">
            <button
              type="button"
              data-start="true"
              onClick={onStartAI}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl font-extrabold text-sm tracking-wide text-[#0f141e] flex items-center justify-center gap-2 transition-transform active:scale-[0.99] cursor-pointer shadow-[0_8px_24px_rgba(245,158,11,0.4)] border border-[#fef08a]/70"
              style={{
                background: 'linear-gradient(135deg, #fde68a 0%, #f59e0b 52%, #d97706 100%)',
              }}
            >
              <Bot className="w-5 h-5" />
              <span>Main Mode AI</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenOnlineLobby}
                className="min-h-[46px] px-3 py-2.5 rounded-xl border border-[#38bdf8]/55 text-[#f0f9ff] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_6px_18px_rgba(14,165,233,0.22)] hover:border-[#7dd3fc]"
                style={{
                  background: 'linear-gradient(135deg, #0c4a6e 0%, #0369a1 55%, #1d4ed8 100%)',
                }}
              >
                <Globe className="w-4 h-4 text-[#7dd3fc]" />
                <span>Online</span>
              </button>

              <button
                type="button"
                onClick={onOpenRankModal}
                className="min-h-[46px] px-3 py-2.5 rounded-xl border border-[#f5c451]/50 text-[#fef3c7] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer hover:border-[#fde68a]"
                style={{
                  background: 'linear-gradient(135deg, #292014 0%, #1c2233 100%)',
                }}
              >
                <Trophy className="w-4 h-4 text-[#fbbf24]" />
                <span>Rank &amp; Title</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Flat Borderless Footer: Controls & Studio Credit */}
      <div className="text-center space-y-0.5">
        <div
          className="text-[11px] sm:text-xs text-[#e2e8f0] tracking-wide"
          style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
        >
          Klik Bidak · Seret Putar Kamera · Scroll / Cubit Zoom · Enter Mulai · Esc Jeda
        </div>
        <div
          className="text-[10px] sm:text-[11px] text-[#f8fafc] tracking-wide font-semibold"
          style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
        >
          ©2026 Pandu Rizky Prasistyo · Partner: Fitranda Maulana
        </div>
        <div
          className="text-[10px] sm:text-[11px] text-[#fbbf24] tracking-wider font-bold"
          style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
        >
          Zkyverse Studio
        </div>
      </div>
    </div>
  );
}
