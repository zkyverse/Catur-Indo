import { useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Globe,
  Play,
  RotateCcw,
  Search,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { RANK_TIERS, getRankForTrophies, getRankProgress } from '../game/rankSystem';
import type {
  MatchOutcomeSummary,
  MatchRecordData,
  PieceColor,
  PieceType,
  PlayerProfileData,
} from '../game/types';
import { CreatorBadge, PieceGlyphSvg, PlayerAvatar, RankBadgeSvg } from './RankBadge';

/* 1. Online Multiplayer Lobby Modal */
export function OnlineLobbyModal({
  isOpen,
  lobbyState,
  roomCode,
  errorMsg,
  onlineCount,
  playerName,
  onChangeName,
  onFindMatch,
  onCancelQueue,
  onCreateRoom,
  onJoinRoom,
  onClose,
}: {
  isOpen: boolean;
  lobbyState: 'idle' | 'searching' | 'waiting_room';
  roomCode: string;
  errorMsg: string;
  onlineCount: number;
  playerName: string;
  onChangeName: (name: string) => void;
  onFindMatch: () => void;
  onCancelQueue: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onClose: () => void;
}) {
  const [joinInput, setJoinInput] = useState('');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const copyCode = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 10, 15, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Lobby Multiplayer Online"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#38bdf8]/40 p-5 sm:p-6 shadow-2xl space-y-5"
        style={{ backgroundColor: '#131822' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-[#38bdf8]" />
            <h2 className="text-lg font-bold text-[#f8f1e4]">Multiplayer Online</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Lobby"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#94a3b8] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-[#1b2230] border border-white/10 text-[#cbd5e1]">
          <span className="inline-flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#34d399]" />
            Pemain Online: <strong className="tabular-nums text-white">{onlineCount}</strong>
          </span>
          <span className="text-[#f5c451] font-medium">Waktu 10+3 · Ranked</span>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="online-player-name" className="block text-xs font-medium text-[#cbd5e1]">
            Nama Tampilan
          </label>
          <input
            id="online-player-name"
            type="text"
            maxLength={32}
            value={playerName}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder="Masukkan nama Anda"
            className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0d1118] border border-white/15 text-sm text-white focus:outline-none focus:border-[#38bdf8]"
          />
        </div>

        {errorMsg && (
          <div className="text-xs text-[#fda4af] bg-[#4c0519] border border-[#fb7185]/40 rounded-lg px-3 py-2">
            {errorMsg}
          </div>
        )}

        {lobbyState === 'idle' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={onFindMatch}
              className="w-full min-h-[48px] rounded-xl bg-[#0284c7] hover:bg-[#0ea5e9] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>Cari Lawan Cepat</span>
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-white/10" />
              <span className="px-3 text-[11px] uppercase tracking-wider text-[#64748b]">
                Atau Main Bareng Teman
              </span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            <button
              type="button"
              onClick={onCreateRoom}
              className="w-full min-h-[44px] rounded-xl bg-[#1d2534] hover:bg-[#273145] border border-[#d4a652]/40 text-[#f5c451] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Swords className="w-4 h-4" />
              <span>Buat Room Privat</span>
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (joinInput.trim().length >= 4) onJoinRoom(joinInput.trim());
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                maxLength={8}
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                placeholder="Kode Room (mis. AB12CD)"
                aria-label="Kode Room"
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#0d1118] border border-white/15 text-sm uppercase tracking-widest text-white focus:outline-none focus:border-[#d4a652]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-[#d4a652] hover:bg-[#e5b864] text-[#11151d] font-bold text-sm cursor-pointer"
              >
                Gabung
              </button>
            </form>
          </div>
        )}

        {lobbyState === 'searching' && (
          <div className="rounded-xl bg-[#1a2230] border border-[#38bdf8]/40 p-5 text-center space-y-4">
            <p className="text-sm font-semibold text-[#e0f2fe]">
              Mencari lawan seimbang di server...
            </p>
            <p className="text-xs text-[#94a3b8]">
              Pertandingan akan dimulai otomatis saat pemain lain bergabung.
            </p>
            <button
              type="button"
              onClick={onCancelQueue}
              className="min-h-[44px] px-5 rounded-xl bg-[#334155] hover:bg-[#475569] text-white text-xs font-semibold cursor-pointer"
            >
              Batalkan Pencarian
            </button>
          </div>
        )}

        {lobbyState === 'waiting_room' && (
          <div className="rounded-xl bg-[#1a2230] border border-[#d4a652]/40 p-5 text-center space-y-4">
            <p className="text-xs text-[#cbd5e1]">
              Bagikan kode room ini ke teman Anda:
            </p>
            <div className="flex items-center justify-center gap-2">
              <span className="text-2xl font-black tracking-[0.25em] text-[#f5c451] bg-[#0d1118] px-4 py-2 rounded-xl border border-[#d4a652]/40 tabular-nums">
                {roomCode}
              </span>
              <button
                type="button"
                onClick={copyCode}
                aria-label="Salin Kode Room"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#273145] text-[#f4ead8] hover:text-[#f5c451] cursor-pointer"
              >
                {copied ? <Check className="w-5 h-5 text-[#34d399]" /> : <Copy className="w-5 h-5" />}
              </button>
            </div>
            <p className="text-xs text-[#94a3b8]">Menunggu lawan masuk ke room...</p>
            <button
              type="button"
              onClick={onCancelQueue}
              className="min-h-[44px] px-5 rounded-xl bg-[#334155] hover:bg-[#475569] text-white text-xs font-semibold cursor-pointer"
            >
              Tutup Room
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* 2. Rank Tiers & Global Leaderboard Modal */
export function RankLeaderboardModal({
  isOpen,
  profile,
  isSignedIn,
  leaderboard,
  matchHistory,
  loadingLeaderboard,
  onSignIn,
  onClose,
}: {
  isOpen: boolean;
  profile: PlayerProfileData;
  isSignedIn: boolean;
  leaderboard: PlayerProfileData[];
  matchHistory: MatchRecordData[];
  loadingLeaderboard: boolean;
  onSignIn: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'tiers' | 'leaderboard' | 'history'>('tiers');
  if (!isOpen) return null;

  const currentRank = getRankForTrophies(profile.trophies);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 10, 15, 0.8)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Tingkatan Rank dan Papan Peringkat"
    >
      <div
        className="w-full max-w-xl max-h-[86vh] flex flex-col rounded-2xl border border-[#d4a652]/40 shadow-2xl overflow-hidden"
        style={{ backgroundColor: '#131822' }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-[#f5c451]" />
            <h2 className="text-lg font-bold text-[#f8f1e4]">
              Sistem Rank, Title &amp; Peringkat
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Peringkat"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#94a3b8] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-3 bg-[#0e121a] border-b border-white/10">
          <button
            type="button"
            onClick={() => setTab('tiers')}
            className={`min-h-[40px] rounded-lg text-xs font-bold cursor-pointer ${
              tab === 'tiers'
                ? 'bg-[#d4a652] text-[#11151d]'
                : 'bg-[#1a202c] text-[#cbd5e1] hover:bg-[#242c3d]'
            }`}
          >
            Title Trofi
          </button>
          <button
            type="button"
            onClick={() => setTab('leaderboard')}
            className={`min-h-[40px] rounded-lg text-xs font-bold cursor-pointer ${
              tab === 'leaderboard'
                ? 'bg-[#d4a652] text-[#11151d]'
                : 'bg-[#1a202c] text-[#cbd5e1] hover:bg-[#242c3d]'
            }`}
          >
            Papan Peringkat
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`min-h-[40px] rounded-lg text-xs font-bold cursor-pointer ${
              tab === 'history'
                ? 'bg-[#d4a652] text-[#11151d]'
                : 'bg-[#1a202c] text-[#cbd5e1] hover:bg-[#242c3d]'
            }`}
          >
            Riwayat ({matchHistory.length})
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
          {tab === 'tiers' && (
            <>
              <div className="rounded-xl bg-[#1b2230] border border-[#d4a652]/30 p-3 text-xs text-[#cbd5e1] flex flex-wrap items-center justify-between gap-2">
                <span>Aturan Trofi (Khusus Online):</span>
                <span className="font-semibold text-[#34d399]">Menang +30 ~ +36</span>
                <span className="font-semibold text-[#fb7185]">Kalah -18 ~ -25</span>
                <span className="font-semibold text-[#94a3b8]">Seri +0 (Tetap)</span>
              </div>

              {RANK_TIERS.map((tier) => {
                const isCurrent = tier.id === currentRank.id;
                return (
                  <div
                    key={tier.id}
                    className={`flex items-center justify-between p-3 rounded-xl border ${
                      isCurrent
                        ? 'bg-[#1e2636] border-[#f5c451]'
                        : 'bg-[#171c27] border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <RankBadgeSvg rank={tier} size={40} />
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className="font-bold text-sm"
                            style={{ color: tier.primaryColor }}
                          >
                            {tier.title}
                          </span>
                          {isCurrent && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#d4a652] text-[#11151d]">
                              Rank Anda
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#94a3b8]">{tier.subtitle}</p>
                      </div>
                    </div>
                    <div className="text-right tabular-nums text-xs font-bold text-[#e2e8f0]">
                      {tier.maxTrophies !== null
                        ? `${tier.minTrophies} – ${tier.maxTrophies}`
                        : `${tier.minTrophies}+`}
                      <div className="text-[10px] font-normal text-[#94a3b8]">Trofi</div>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {tab === 'leaderboard' && (
            <>
              {!isSignedIn ? (
                <div className="rounded-xl bg-[#1a2230] border border-[#d4a652]/30 p-5 text-center space-y-3">
                  <Trophy className="w-8 h-8 text-[#f5c451] mx-auto" />
                  <p className="text-sm font-semibold text-white">
                    Masuk Akun untuk Papan Peringkat Global
                  </p>
                  <p className="text-xs text-[#94a3b8]">
                    Trofi Anda saat ini ({profile.trophies} Trofi · {profile.rankTitle}) tersimpan lokal. Masuk dengan Google atau Email agar peringkat Anda tampil di papan global.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="min-h-[44px] px-5 rounded-xl bg-[#d4a652] text-[#11151d] font-bold text-sm cursor-pointer"
                  >
                    Masuk / Daftar Akun
                  </button>
                </div>
              ) : loadingLeaderboard ? (
                <p className="text-center text-sm text-[#94a3b8] py-8">
                  Memuat papan peringkat...
                </p>
              ) : leaderboard.length === 0 ? (
                <p className="text-center text-sm text-[#94a3b8] py-8">
                  Belum ada data pemain di papan peringkat. Selesaikan 1 pertandingan!
                </p>
              ) : (
                leaderboard.map((p, idx) => {
                  const r = getRankForTrophies(p.trophies);
                  const isMe = p.uid === profile.uid;
                  return (
                    <div
                      key={p.uid}
                      className={`flex items-center justify-between p-3 rounded-xl border ${
                        isMe
                          ? 'bg-[#1e2636] border-[#f5c451]'
                          : 'bg-[#171c27] border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 text-center font-black text-sm tabular-nums text-[#f5c451]">
                          #{idx + 1}
                        </span>
                        <PlayerAvatar photoUrl={p.photoUrl} rank={r} size={36} alt={p.displayName} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-bold text-white truncate">
                              {p.displayName} {isMe ? '(Anda)' : ''}
                            </span>
                            {p.isCreator && <CreatorBadge compact />}
                          </div>
                          <div className="text-xs" style={{ color: r.primaryColor }}>
                            {r.title}
                          </div>
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="text-sm font-bold text-[#f5c451]">
                          {p.trophies} Trofi
                        </div>
                        <div className="text-[11px] text-[#94a3b8]">
                          {p.wins}M · {p.losses}K
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'history' && (
            <>
              {matchHistory.length === 0 ? (
                <p className="text-center text-sm text-[#94a3b8] py-8">
                  Belum ada riwayat pertandingan.
                </p>
              ) : (
                matchHistory.map((m) => (
                  <div
                    key={m.matchId}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#171c27] border border-white/10"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold uppercase px-1.5 py-0.5 rounded ${
                            m.result === 'win'
                              ? 'bg-[#064e3b] text-[#34d399]'
                              : m.result === 'loss'
                                ? 'bg-[#4c0519] text-[#fb7185]'
                                : 'bg-[#334155] text-[#cbd5e1]'
                          }`}
                        >
                          {m.result === 'win'
                            ? 'Menang'
                            : m.result === 'loss'
                              ? 'Kalah'
                              : 'Seri'}
                        </span>
                        <span className="text-sm font-semibold text-white">
                          vs {m.opponentName}
                        </span>
                      </div>
                      <p className="text-xs text-[#94a3b8] mt-0.5">
                        {m.mode === 'online' ? 'Online' : 'Mode AI'} · {m.reason} · {m.movesCount} langkah
                      </p>
                    </div>
                    <div
                      className={`text-sm font-black tabular-nums ${
                        m.trophyDelta > 0
                          ? 'text-[#34d399]'
                          : m.trophyDelta < 0
                            ? 'text-[#fb7185]'
                            : 'text-[#94a3b8]'
                      }`}
                    >
                      {m.trophyDelta > 0 ? `+${m.trophyDelta}` : m.trophyDelta} Trofi
                    </div>
                  </div>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* 3. Pawn Promotion Modal */
export function PromotionModal({
  color,
  onSelect,
  onCancel,
}: {
  color: PieceColor;
  onSelect: (piece: 'q' | 'r' | 'b' | 'n') => void;
  onCancel: () => void;
}) {
  const options: { type: 'q' | 'r' | 'b' | 'n'; label: string }[] = [
    { type: 'q', label: 'Ratu' },
    { type: 'r', label: 'Benteng' },
    { type: 'b', label: 'Menteri' },
    { type: 'n', label: 'Kuda' },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 10, 15, 0.75)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Pilih Promosi Pion"
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#d4a652]/50 p-5 shadow-2xl space-y-4 text-center"
        style={{ backgroundColor: '#131822' }}
      >
        <h3 className="text-base font-bold text-[#f5c451]">Promosi Pion</h3>
        <p className="text-xs text-[#cbd5e1]">
          Pilih bidak pengganti di baris akhir:
        </p>
        <div className="grid grid-cols-4 gap-2">
          {options.map((opt) => (
            <button
              key={opt.type}
              type="button"
              onClick={() => onSelect(opt.type)}
              className="min-h-[72px] rounded-xl bg-[#1d2534] hover:bg-[#2a354a] border border-[#d4a652]/40 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <PieceGlyphSvg type={opt.type as PieceType} color={color} size={32} />
              <span className="text-xs font-semibold text-white">{opt.label}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs text-[#94a3b8] hover:text-white underline cursor-pointer"
        >
          Batal
        </button>
      </div>
    </div>
  );
}

/* 4. Pause Modal */
export function PauseModal({
  isOnline,
  muted,
  onResume,
  onRestart,
  onToggleMute,
  onExitToTitle,
}: {
  isOnline: boolean;
  muted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onExitToTitle: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 10, 15, 0.75)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Permainan Dijeda"
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#d4a652]/45 p-6 shadow-2xl space-y-4 text-center"
        style={{ backgroundColor: '#131822' }}
      >
        <h2 className="text-xl font-extrabold text-[#f5c451]">Permainan Dijeda</h2>
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[46px] rounded-xl bg-[#d4a652] hover:bg-[#e5b864] text-[#11151d] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Lanjutkan</span>
          </button>

          {!isOnline && (
            <button
              type="button"
              onClick={onRestart}
              className="w-full min-h-[44px] rounded-xl bg-[#1d2534] hover:bg-[#273145] border border-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Ulangi Pertandingan</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            className="w-full min-h-[44px] rounded-xl bg-[#1d2534] hover:bg-[#273145] border border-white/15 text-[#cbd5e1] font-semibold text-sm cursor-pointer"
          >
            {muted ? 'Suara: Mati (Klik untuk Aktifkan)' : 'Suara: Aktif (Klik untuk Matikan)'}
          </button>

          <button
            type="button"
            onClick={onExitToTitle}
            className="w-full min-h-[44px] rounded-xl bg-[#2a171c] hover:bg-[#3f1d26] border border-[#fb7185]/35 text-[#fda4af] font-semibold text-sm cursor-pointer"
          >
            Keluar ke Menu Utama
          </button>
        </div>
      </div>
    </div>
  );
}

/* 5. Game Over / Victory / Defeat / Draw Modal */
export function GameOverModal({
  outcome,
  onPlayAgain,
  onBackToTitle,
}: {
  outcome: MatchOutcomeSummary;
  onPlayAgain: () => void;
  onBackToTitle: () => void;
}) {
  const progress = getRankProgress(outcome.trophiesAfter);
  const titleText =
    outcome.result === 'win'
      ? 'KEMENANGAN!'
      : outcome.result === 'loss'
        ? 'KALAH'
        : 'SERI (DRAW)';

  const titleColor =
    outcome.result === 'win'
      ? '#34d399'
      : outcome.result === 'loss'
        ? '#fb7185'
        : '#cbd5e1';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 10, 15, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Hasil Pertandingan"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#d4a652]/50 p-6 shadow-2xl space-y-5 text-center"
        style={{ backgroundColor: '#131822' }}
      >
        <div>
          <h2
            className="text-2xl font-black tracking-wide"
            style={{ color: titleColor }}
          >
            {titleText}
          </h2>
          <p className="text-sm text-[#e2e8f0] mt-1">{outcome.reason}</p>
          <p className="text-xs text-[#94a3b8] mt-0.5">
            vs {outcome.opponentName} · {outcome.movesCount} Langkah
          </p>
        </div>

        {/* Trophy Delta & Rank Title Card */}
        <div className="rounded-xl bg-[#1a202c] border border-[#d4a652]/30 p-4 space-y-3">
          <div className="flex items-center justify-center gap-4">
            <RankBadgeSvg rank={outcome.newRank} size={52} />
            <div className="text-left">
              <div className="text-xs uppercase tracking-wider text-[#94a3b8]">
                Rank &amp; Title
              </div>
              <div
                className="text-base font-extrabold"
                style={{ color: outcome.newRank.primaryColor }}
              >
                {outcome.newRank.title}
              </div>
              <div className="flex items-center gap-2 text-sm tabular-nums mt-0.5">
                <span className="font-bold text-[#f5c451]">
                  {outcome.trophiesAfter} Trofi
                </span>
                {outcome.mode === 'ai' ? (
                  <span className="font-semibold px-2 py-0.5 rounded text-[11px] bg-[#1e293b] text-[#94a3b8]">
                    Mode AI (Trofi Khusus Online)
                  </span>
                ) : (
                  <span
                    className={`font-black px-2 py-0.5 rounded text-xs ${
                      outcome.trophyDelta > 0
                        ? 'bg-[#064e3b] text-[#34d399]'
                        : outcome.trophyDelta < 0
                          ? 'bg-[#4c0519] text-[#fb7185]'
                          : 'bg-[#334155] text-[#cbd5e1]'
                    }`}
                  >
                    {outcome.trophyDelta > 0
                      ? `+${outcome.trophyDelta}`
                      : outcome.trophyDelta === 0
                        ? '+0 (Tetap)'
                        : outcome.trophyDelta}
                  </span>
                )}
              </div>
            </div>
          </div>

          {outcome.promoted && (
            <div className="text-xs font-bold text-[#fef08a] bg-[#78350f]/50 border border-[#f5c451]/40 rounded-lg py-1.5 px-3">
              Naik Peringkat ke {outcome.newRank.title}!
            </div>
          )}

          <div className="space-y-1">
            <div className="h-2 rounded-full bg-[#0d1017] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progress.percent}%`,
                  backgroundColor: outcome.newRank.primaryColor,
                }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-[#94a3b8] tabular-nums">
              <span>{progress.current.title}</span>
              <span>
                {progress.next
                  ? `${progress.remaining} trofi lagi ke ${progress.next.title}`
                  : 'Puncak Grandmaster'}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="min-h-[46px] rounded-xl bg-[#d4a652] hover:bg-[#e5b864] text-[#11151d] font-bold text-sm cursor-pointer"
          >
            {outcome.mode === 'online' ? 'Cari Lawan Lagi' : 'Main Lagi'}
          </button>
          <button
            type="button"
            onClick={onBackToTitle}
            className="min-h-[46px] rounded-xl bg-[#1d2534] hover:bg-[#273145] border border-white/15 text-white font-semibold text-sm cursor-pointer"
          >
            Menu Utama
          </button>
        </div>
      </div>
    </div>
  );
}
