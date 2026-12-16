import { useState, type FormEvent } from 'react';
import {
  Bot,
  Check,
  Globe,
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
import type { AIDifficulty, PlayerProfileData } from '../game/types';
import { CreatorBadge, GameTitleCrestSvg, RankBadgeSvg } from './RankBadge';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  profile: PlayerProfileData;
  isSignedIn: boolean;
  pendingVerifyEmail: string | null;
  authLoading: boolean;
  difficulty: AIDifficulty;
  muted: boolean;
  onSelectDifficulty: (diff: AIDifficulty) => void;
  onStartAI: () => void;
  onOpenOnlineLobby: () => void;
  onOpenRankModal: () => void;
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
  muted,
  onSelectDifficulty,
  onStartAI,
  onOpenOnlineLobby,
  onOpenRankModal,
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
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-8">
      {/* Top Bar: Account & Sound */}
      <div className="flex items-start justify-between gap-2">
        <div
          className="pointer-events-auto flex items-center gap-2.5 px-2.5 sm:px-3.5 py-2 rounded-xl border border-[#d4a652]/35 shadow-lg min-w-0"
          style={{ backgroundColor: 'rgba(17, 21, 29, 0.92)' }}
        >
          <RankBadgeSvg rank={rankProgress.current} size={34} />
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
                  className="w-28 sm:w-40 px-2 py-1 rounded-lg bg-[#0d1118] border border-[#d4a652] text-xs font-semibold text-white focus:outline-none"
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
                <span className="font-semibold text-xs sm:text-sm text-[#f4ead8] truncate max-w-[95px] sm:max-w-[180px]">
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
                  className="w-6 h-6 rounded-md bg-white/5 hover:bg-[#d4a652]/20 text-[#94a3b8] hover:text-[#f5c451] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <span
                  className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded whitespace-nowrap"
                  style={{
                    color: rankProgress.current.primaryColor,
                    backgroundColor: 'rgba(255,255,255,0.06)',
                  }}
                >
                  {rankProgress.current.title}
                </span>
                {profile.isCreator && <CreatorBadge />}
              </div>
            )}
            <div className="flex items-center gap-2 mt-0.5 text-[11px] sm:text-xs text-[#cbd5e1] tabular-nums whitespace-nowrap">
              <span className="inline-flex items-center gap-1 text-[#f5c451] font-bold">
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
                className="min-h-[42px] px-2.5 sm:px-3 py-2 rounded-xl border border-[#f59e0b]/60 text-xs font-semibold text-[#fef08a] hover:bg-[#f59e0b]/15 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'rgba(69, 26, 3, 0.9)' }}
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
                className="min-h-[42px] px-2.5 sm:px-3 py-2 rounded-xl border border-[#d4a652]/30 text-xs font-medium text-[#e2e8f0] hover:border-[#d4a652] hover:text-[#f5c451] transition-colors flex items-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: 'rgba(17, 21, 29, 0.92)' }}
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuthModal}
                aria-label="Masuk atau Buat Akun untuk Sinkronisasi Rank"
                className="min-h-[42px] px-2.5 sm:px-3.5 py-2 rounded-xl border border-[#d4a652]/45 text-xs font-semibold text-[#f5c451] hover:bg-[#d4a652]/15 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'rgba(17, 21, 29, 0.92)' }}
              >
                <LogIn className="w-4 h-4" />
                <span className="hidden sm:inline">Masuk / Daftar</span>
                <span className="sm:hidden">Masuk</span>
              </button>
            ))}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Aktifkan Suara' : 'Matikan Suara'}
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl border border-[#d4a652]/30 text-[#f4ead8] hover:border-[#d4a652] transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(17, 21, 29, 0.92)' }}
          >
            {muted ? <VolumeX className="w-5 h-5 text-[#94a3b8]" /> : <Volume2 className="w-5 h-5 text-[#f5c451]" />}
          </button>
        </div>
      </div>

      {/* Left-Side Title & Mode Panel (leaves right/center 3D chess board open) */}
      <div className="my-auto max-w-[390px] w-full pointer-events-auto">
        <div
          className="rounded-2xl border border-[#d4a652]/40 p-5 sm:p-6 shadow-2xl space-y-4 sm:space-y-5"
          style={{ backgroundColor: 'rgba(15, 19, 27, 0.91)' }}
        >
          {/* Bespoke Inline SVG Title Lockup */}
          <div className="flex items-center gap-3.5">
            <GameTitleCrestSvg />
            <div>
              <h1 className="text-xl sm:text-[26px] font-extrabold tracking-tight text-[#f8f1e4] leading-tight">
                CATUR NUSANTARA <span className="text-[#f5c451]">3D</span>
              </h1>
              <p className="text-xs text-[#b8c4d4] mt-1">
                Arena Catur 3D · Mode AI &amp; Multiplayer Online
              </p>
            </div>
          </div>

          {/* Rank Progress Strip */}
          <div className="rounded-xl bg-[#1a202c] border border-white/10 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-semibold text-[#e2e8f0]">
                Title: <span style={{ color: rankProgress.current.primaryColor }}>{rankProgress.current.title}</span>
              </span>
              <span className="text-[#94a3b8] tabular-nums text-right">
                {rankProgress.next
                  ? `${rankProgress.remaining} trofi ke ${rankProgress.next.title}`
                  : 'Rank Tertinggi'}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#0d1017] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${rankProgress.percent}%`,
                  backgroundColor: rankProgress.current.primaryColor,
                }}
              />
            </div>
          </div>

          {/* AI Difficulty Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#cbd5e1]">
              <span className="font-semibold uppercase tracking-wider text-[11px] text-[#94a3b8]">
                Tingkat AI
              </span>
              <span className="text-[#f5c451] font-medium">
                Latihan · {aiMeta.rankTitle}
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
                    className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                      active
                        ? 'bg-[#d4a652] text-[#11151d] border-[#f5c451]'
                        : 'bg-[#1a202c] text-[#cbd5e1] border-white/10 hover:border-[#d4a652]/50'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary CTAs (<= 3 menu actions) */}
          <div className="space-y-2.5">
            <button
              type="button"
              data-start="true"
              onClick={onStartAI}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#d4a652] hover:bg-[#e5b864] text-[#11151d] font-bold text-sm tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-md"
            >
              <Bot className="w-5 h-5" />
              <span>Main Mode AI</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenOnlineLobby}
                className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#1c2331] hover:bg-[#252e40] border border-[#38bdf8]/40 text-[#e0f2fe] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Globe className="w-4 h-4 text-[#38bdf8]" />
                <span>Online</span>
              </button>

              <button
                type="button"
                onClick={onOpenRankModal}
                className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#1c2331] hover:bg-[#252e40] border border-[#d4a652]/40 text-[#fef3c7] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Trophy className="w-4 h-4 text-[#f5c451]" />
                <span>Rank &amp; Title</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Flat Borderless Footer: Controls & Studio Credit */}
      <div className="text-center space-y-1">
        <div
          className="text-[11px] sm:text-xs text-[#cbd5e1] tracking-wide"
          style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
        >
          Klik Bidak · Seret Putar Kamera · Scroll / Cubit Zoom · Enter Mulai · Esc Jeda
        </div>
        <div
          className="text-[10px] sm:text-[11px] text-[#94a3b8] tracking-wide font-medium"
          style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
        >
          ©2026 Pandu Rizky Prasistyo · zkyverse studio
        </div>
      </div>
    </div>
  );
}
