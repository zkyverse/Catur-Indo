import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  Flag,
  Grid2x2,
  Handshake,
  Lightbulb,
  Pause,
  RefreshCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChessBoard3D } from './three/ChessBoard3D';
import { ClassicBoard2D } from './components/ClassicBoard2D';
import { chessAudio } from './audio/chessAudio';
import { AI_PROFILES, findBestHintMove } from './game/chessAI';
import { selectAIMoveAsync } from './game/aiClient';
import {
  computeCapturedMaterial,
  getGameOverDescription,
  getKingSquare,
  getLegalTargetsForSquare,
  isPromotionMove,
  moveResultToVisual,
} from './game/chessRules';
import { applyMatchOutcomeToProfile, getRankForTrophies } from './game/rankSystem';
import type {
  AIDifficulty,
  BoardViewMode,
  ExecutedMoveVisual,
  GameMode,
  GameShellState,
  LegalTargetInfo,
  MatchOutcomeSummary,
  MatchRecordData,
  OnlinePlayerInfo,
  PieceColor,
  PieceType,
  PlayerProfileData,
} from './game/types';
import {
  auth,
  ensureCloudProfile,
  fetchLeaderboard,
  fetchRecentMatches,
  saveCloudMatchProgression,
  signOutUser,
  subscribeAuth,
  updateCloudProfileDisplayName,
  updateCloudProfilePhoto,
} from './services/firebaseService';
import { multiplayerClient } from './services/multiplayerClient';
import { CreatorBadge, PieceGlyphSvg, PlayerAvatar } from './components/RankBadge';
import { TitleOverlay } from './components/TitleOverlay';
import { AuthModal } from './components/AuthModal';
import { ProfilePhotoModal } from './components/ProfilePhotoModal';
import {
  GameOverModal,
  OnlineLobbyModal,
  PauseModal,
  PromotionModal,
  RankLeaderboardModal,
} from './components/GameModals';

const GUEST_STORAGE_KEY = 'catur_nusantara_guest_profile_v1';
const HISTORY_STORAGE_KEY = 'catur_nusantara_guest_history_v1';
const BOARD_VIEW_STORAGE_KEY = 'catur_nusantara_board_view_v1';

function loadBoardView(): BoardViewMode {
  try {
    const saved = localStorage.getItem(BOARD_VIEW_STORAGE_KEY);
    if (saved === '2d' || saved === '3d') return saved;
  } catch {
    // ignore
  }
  return '3d';
}

function loadGuestProfile(): PlayerProfileData {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfileData>;
      const trophies = Math.max(0, Number(parsed.trophies ?? 0));
      const rank = getRankForTrophies(trophies);
      return {
        uid: parsed.uid || `guest_${Math.random().toString(36).slice(2, 10)}`,
        displayName: parsed.displayName || 'Pemain Tamu',
        trophies,
        bestTrophies: Math.max(trophies, Number(parsed.bestTrophies ?? trophies)),
        wins: Number(parsed.wins ?? 0),
        losses: Number(parsed.losses ?? 0),
        draws: Number(parsed.draws ?? 0),
        winStreak: Number(parsed.winStreak ?? 0),
        rankId: rank.id,
        rankTitle: rank.title,
        photoUrl: typeof parsed.photoUrl === 'string' ? parsed.photoUrl : undefined,
        isPublic: true,
      };
    }
  } catch {
    // ignore storage errors
  }
  const rank = getRankForTrophies(0);
  const fresh: PlayerProfileData = {
    uid: `guest_${Math.random().toString(36).slice(2, 10)}`,
    displayName: 'Pemain Tamu',
    trophies: 0,
    bestTrophies: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    winStreak: 0,
    rankId: rank.id,
    rankTitle: rank.title,
    isPublic: true,
  };
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // ignore
  }
  return fresh;
}

function loadGuestHistory(): MatchRecordData[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as MatchRecordData[];
  } catch {
    // ignore
  }
  return [];
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export default function App() {
  // Auth & Profile
  const [guestProfile, setGuestProfile] = useState<PlayerProfileData>(loadGuestProfile);
  const [cloudProfile, setCloudProfile] = useState<PlayerProfileData | null>(null);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [guestHistory, setGuestHistory] = useState<MatchRecordData[]>(loadGuestHistory);
  const [cloudHistory, setCloudHistory] = useState<MatchRecordData[]>([]);
  const [leaderboard, setLeaderboard] = useState<PlayerProfileData[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);

  const activeProfile = cloudProfile || guestProfile;
  const activeHistory = isSignedIn ? cloudHistory : guestHistory;

  // Game Shell & Mode State
  const [shellState, setShellState] = useState<GameShellState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'playing';
    }
    return 'title';
  });
  const [gameMode, setGameMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<AIDifficulty>('menengah');
  const [boardView, setBoardView] = useState<BoardViewMode>(loadBoardView);
  const [playerColor, setPlayerColor] = useState<PieceColor>('w');
  const [boardFlipped, setBoardFlipped] = useState(false);
  const [cameraResetSignal, setCameraResetSignal] = useState(0);
  const [muted, setMuted] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  // Chess Engine State
  const chessRef = useRef<Chess>(new Chess());
  const [fen, setFen] = useState<string>(() => chessRef.current.fen());
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [legalTargets, setLegalTargets] = useState<LegalTargetInfo[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [lastExecutedMove, setLastExecutedMove] = useState<ExecutedMoveVisual | null>(null);
  const [hintMove, setHintMove] = useState<{ from: string; to: string } | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string>('');

  // Clocks (10m)
  const [whiteTimeMs, setWhiteTimeMs] = useState(10 * 60 * 1000);
  const [blackTimeMs, setBlackTimeMs] = useState(10 * 60 * 1000);

  // Modals
  const [showOnlineLobby, setShowOnlineLobby] = useState(false);
  const [showRankModal, setShowRankModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState<string | null>(null);
  const [matchOutcome, setMatchOutcome] = useState<MatchOutcomeSummary | null>(null);

  // Online Multiplayer State
  const [onlineCount, setOnlineCount] = useState(1);
  const [lobbyState, setLobbyState] = useState<'idle' | 'searching' | 'waiting_room'>('idle');
  const [roomCode, setRoomCode] = useState('');
  const [lobbyError, setLobbyError] = useState('');
  const [onlineOpponent, setOnlineOpponent] = useState<OnlinePlayerInfo | null>(null);
  const [drawOfferedFromOpp, setDrawOfferedFromOpp] = useState(false);

  const aiTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const aiNextColorRef = useRef<PieceColor>(Math.random() < 0.5 ? 'w' : 'b');
  const gameEndedRef = useRef(false);

  // Sync body dataset state for Game Shell & Verification
  useEffect(() => {
    document.body.dataset.state = shellState;
  }, [shellState]);

  // Persist guest profile locally
  useEffect(() => {
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(guestProfile));
    } catch {
      // ignore
    }
  }, [guestProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(guestHistory.slice(0, 20)));
    } catch {
      // ignore
    }
  }, [guestHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(BOARD_VIEW_STORAGE_KEY, boardView);
    } catch {
      // ignore
    }
  }, [boardView]);

  // Firebase Auth Subscription (only unlock cloud profile after email verification)
  useEffect(() => {
    const unsub = subscribeAuth(async (user) => {
      if (user) {
        if (!user.emailVerified) {
          setIsSignedIn(false);
          setPendingVerifyEmail(user.email || 'Email Anda');
          setCloudProfile(null);
          setCloudHistory([]);
          setShowAuthModal(true);
        } else {
          setPendingVerifyEmail(null);
          setIsSignedIn(true);
          try {
            const prof = await ensureCloudProfile(user);
            setCloudProfile(prof);
            const hist = await fetchRecentMatches(user.uid);
            setCloudHistory(hist);
          } catch (err) {
            console.error('Failed loading cloud profile:', err);
          }
        }
      } else {
        setPendingVerifyEmail(null);
        setIsSignedIn(false);
        setCloudProfile(null);
        setCloudHistory([]);
      }
      setAuthLoading(false);
    });
    return unsub;
  }, []);

  // Identify player to WebSocket server whenever profile updates
  useEffect(() => {
    multiplayerClient.identify({
      playerId: activeProfile.uid,
      name: activeProfile.displayName,
      trophies: activeProfile.trophies,
      rankId: activeProfile.rankId,
      rankTitle: activeProfile.rankTitle,
      isCreator: Boolean(activeProfile.isCreator),
      photoUrl: activeProfile.photoUrl,
    });
  }, [
    activeProfile.uid,
    activeProfile.displayName,
    activeProfile.trophies,
    activeProfile.rankId,
    activeProfile.rankTitle,
    activeProfile.isCreator,
    activeProfile.photoUrl,
  ]);

  // Finalize match outcome & update Trophy / Rank Title
  const finalizeMatch = useCallback(
    async (winner: PieceColor | 'draw', reason: string) => {
      if (gameEndedRef.current) return;
      gameEndedRef.current = true;
      setAiThinking(false);
      setPendingPromotion(null);
      setDrawOfferedFromOpp(false);

      const myColor = playerColor;
      const result =
        winner === 'draw' ? 'draw' : winner === myColor ? 'win' : 'loss';

      const oppName =
        gameMode === 'online' && onlineOpponent
          ? onlineOpponent.name
          : AI_PROFILES[difficulty].name;
      const oppRankTitle =
        gameMode === 'online' && onlineOpponent
          ? onlineOpponent.rankTitle
          : AI_PROFILES[difficulty].rankTitle;
      const oppTrophies =
        gameMode === 'online' && onlineOpponent
          ? onlineOpponent.trophies
          : AI_PROFILES[difficulty].trophies;

      const movesCount = chessRef.current.history().length;
      const outcome = applyMatchOutcomeToProfile(
        activeProfile,
        result,
        oppTrophies,
        gameMode,
      );

      chessAudio.playGameOver(result);

      const matchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const record: MatchRecordData = {
        matchId,
        ownerId: activeProfile.uid,
        mode: gameMode,
        opponentName: oppName,
        opponentRankTitle: oppRankTitle,
        playerColor: myColor,
        result,
        reason,
        trophyDelta: outcome.trophyDelta,
        trophiesAfter: outcome.updatedProfile.trophies,
        movesCount,
        createdAtMs: Date.now(),
      };

      if (isSignedIn && cloudProfile) {
        setCloudProfile(outcome.updatedProfile);
        setCloudHistory((prev) => [record, ...prev].slice(0, 15));
        if (gameMode === 'online') {
          saveCloudMatchProgression(outcome.updatedProfile, record).catch((e) =>
            console.error('Cloud progression save failed:', e),
          );
        }
      } else {
        setGuestProfile(outcome.updatedProfile);
        setGuestHistory((prev) => [record, ...prev].slice(0, 20));
      }

      setMatchOutcome({
        result,
        reason,
        trophyDelta: outcome.trophyDelta,
        trophiesBefore: activeProfile.trophies,
        trophiesAfter: outcome.updatedProfile.trophies,
        previousRank: outcome.previousRank,
        newRank: outcome.newRank,
        promoted: outcome.promoted,
        demoted: outcome.demoted,
        movesCount,
        opponentName: oppName,
        opponentRankTitle: oppRankTitle,
        mode: gameMode,
      });
      setShellState('gameover');
    },
    [
      activeProfile,
      cloudProfile,
      difficulty,
      gameMode,
      isSignedIn,
      onlineOpponent,
      playerColor,
    ],
  );

  const finalizeMatchRef = useRef(finalizeMatch);
  finalizeMatchRef.current = finalizeMatch;

  // Apply a move (from local player, AI, or WebSocket server) and trigger audio + 3D animation
  const applyVisualAndAudioForMove = useCallback(
    (visual: ExecutedMoveVisual) => {
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = null;
      }
      if (visual.captured) {
        chessAudio.playCapture(visual.piece, visual.captured);
      } else {
        chessAudio.playMove(visual.piece, visual.isCastle);
      }

      if (visual.isCheck && !visual.isCheckmate) {
        setTimeout(() => chessAudio.playCheck(), 120);
        setStatusBanner('SKAK!');
      } else {
        setStatusBanner('');
      }

      setLastMove({ from: visual.from, to: visual.to });
      setLastExecutedMove(visual);
      setFen(visual.fen);
      setSelectedSquare(null);
      setLegalTargets([]);
      setHintMove(null);
    },
    [],
  );

  // Start AI Game (alternates White/Black starting color automatically)
  const startAIMatch = useCallback(
    (chosenDifficulty: AIDifficulty = difficulty, fromUserGesture: boolean = true) => {
      if (fromUserGesture) {
        chessAudio.unlock();
      }
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      gameEndedRef.current = false;

      const chosenColor: PieceColor = fromUserGesture ? aiNextColorRef.current : 'w';
      if (fromUserGesture) {
        aiNextColorRef.current = chosenColor === 'w' ? 'b' : 'w';
      }

      const fresh = new Chess();
      chessRef.current = fresh;
      setGameMode('ai');
      setDifficulty(chosenDifficulty);
      setPlayerColor(chosenColor);
      setBoardFlipped(chosenColor === 'b');
      setFen(fresh.fen());
      setSelectedSquare(null);
      setLegalTargets([]);
      setLastMove(null);
      setLastExecutedMove(null);
      setHintMove(null);
      setPendingPromotion(null);
      setMatchOutcome(null);
      setAiThinking(false);
      setStatusBanner(
        chosenColor === 'w'
          ? 'Anda Main Putih (Jalan Dulu)'
          : 'Anda Main Hitam (AI Jalan Dulu)',
      );
      bannerTimerRef.current = window.setTimeout(() => {
        setStatusBanner('');
        bannerTimerRef.current = null;
      }, 2600);
      setWhiteTimeMs(10 * 60 * 1000);
      setBlackTimeMs(10 * 60 * 1000);
      setShowOnlineLobby(false);
      setShowRankModal(false);
      setCameraResetSignal((c) => c + 1);
      setShellState('playing');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [difficulty],
  );

  // Subscribe to Multiplayer WebSocket Events
  useEffect(() => {
    const unsub = multiplayerClient.subscribe((evt) => {
      switch (evt.type) {
        case 'connected':
          setOnlineCount(evt.onlinePlayers);
          break;
        case 'queue_joined':
          setLobbyState('searching');
          setLobbyError('');
          break;
        case 'queue_left':
          setLobbyState('idle');
          break;
        case 'room_created':
          setRoomCode(evt.roomId);
          setLobbyState('waiting_room');
          setLobbyError('');
          break;
        case 'room_error':
          setLobbyError(evt.message);
          break;
        case 'match_started': {
          chessAudio.unlock();
          if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
          gameEndedRef.current = false;
          const fresh = new Chess(evt.fen);
          chessRef.current = fresh;
          setGameMode('online');
          setPlayerColor(evt.yourColor);
          setBoardFlipped(evt.yourColor === 'b');
          setOnlineOpponent(evt.opponent);
          setFen(evt.fen);
          setWhiteTimeMs(evt.whiteTimeMs);
          setBlackTimeMs(evt.blackTimeMs);
          setSelectedSquare(null);
          setLegalTargets([]);
          setLastMove(null);
          setLastExecutedMove(null);
          setHintMove(null);
          setPendingPromotion(null);
          setDrawOfferedFromOpp(false);
          setMatchOutcome(null);
          setStatusBanner('');
          setShowOnlineLobby(false);
          setLobbyState('idle');
          setRoomCode('');
          setCameraResetSignal((c) => c + 1);
          setShellState('playing');
          break;
        }
        case 'move_made': {
          const c = chessRef.current;
          try {
            // Sync local chess instance cleanly
            c.load(evt.move.fen);
          } catch {
            // ignore
          }
          setWhiteTimeMs(evt.whiteTimeMs);
          setBlackTimeMs(evt.blackTimeMs);
          setDrawOfferedFromOpp(false);
          applyVisualAndAudioForMove(evt.move);
          break;
        }
        case 'move_rejected':
          setStatusBanner(evt.reason);
          break;
        case 'draw_offered':
          setDrawOfferedFromOpp(true);
          break;
        case 'draw_declined':
          setStatusBanner('Tawaran seri ditolak.');
          break;
        case 'opponent_disconnected':
          setStatusBanner('Koneksi lawan terputus, menunggu 10 dtk...');
          break;
        case 'game_over':
          void finalizeMatchRef.current(evt.winner, evt.reason);
          break;
      }
    });
    return unsub;
  }, [applyVisualAndAudioForMove]);

  // Execute AI Move asynchronously via Web Worker so 3D/2D animations stay 60fps
  useEffect(() => {
    if (
      shellState !== 'playing' ||
      gameMode !== 'ai' ||
      gameEndedRef.current ||
      chessRef.current.turn() === playerColor
    ) {
      return;
    }

    let cancelled = false;
    setAiThinking(true);
    const minWaitMs =
      difficulty === 'pemula'
        ? 750
        : difficulty === 'menengah'
          ? 850
          : difficulty === 'mahir'
            ? 750
            : 650;
    const targetReadyAt = performance.now() + minWaitMs + Math.random() * 250;
    const targetFen = chessRef.current.fen();

    void selectAIMoveAsync(targetFen, difficulty).then((aiChoice) => {
      if (cancelled || gameEndedRef.current) return;
      const remaining = Math.max(0, targetReadyAt - performance.now());

      aiTimerRef.current = window.setTimeout(() => {
        if (cancelled || gameEndedRef.current) return;
        const c = chessRef.current;
        if (c.fen() !== targetFen) {
          setAiThinking(false);
          return;
        }
        setAiThinking(false);
        if (!aiChoice) return;

        const move = c.move({
          from: aiChoice.from,
          to: aiChoice.to,
          promotion: (aiChoice.promotion as 'q' | 'r' | 'b' | 'n') || 'q',
        });
        const visual = moveResultToVisual(move, c);
        applyVisualAndAudioForMove(visual);

        const over = getGameOverDescription(c);
        if (over.isOver && over.winner) {
          setTimeout(() => {
            void finalizeMatchRef.current(over.winner!, over.reason);
          }, 520);
        }
      }, remaining);
    });

    return () => {
      cancelled = true;
      if (aiTimerRef.current) {
        clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, [fen, shellState, gameMode, playerColor, difficulty, applyVisualAndAudioForMove]);

  // Live Clock Tick (both AI and Online)
  useEffect(() => {
    if (shellState !== 'playing' || gameEndedRef.current) return;
    const interval = window.setInterval(() => {
      const turn = chessRef.current.turn() as PieceColor;
      if (turn === 'w') {
        setWhiteTimeMs((prev) => {
          const next = Math.max(0, prev - 250);
          if (next === 0 && gameMode === 'ai' && !gameEndedRef.current) {
            void finalizeMatchRef.current('b', 'Waktu Putih Habis');
          }
          return next;
        });
      } else {
        setBlackTimeMs((prev) => {
          const next = Math.max(0, prev - 250);
          if (next === 0 && gameMode === 'ai' && !gameEndedRef.current) {
            void finalizeMatchRef.current('w', 'Waktu Hitam Habis');
          }
          return next;
        });
      }
    }, 250);
    return () => clearInterval(interval);
  }, [shellState, gameMode]);

  // Autostart support (?autostart=1)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      startAIMatch('menengah', false);
    }
  }, [startAIMatch]);

  // Execute Local Player Move
  const executePlayerMove = useCallback(
    (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => {
      const c = chessRef.current;
      if (c.turn() !== playerColor || gameEndedRef.current) return;

      if (gameMode === 'online') {
        // Optimistic validation via local chess.js, then send authoritative move to server
        try {
          const test = new Chess(c.fen());
          test.move({ from, to, promotion });
          multiplayerClient.sendMove(from, to, promotion);
          setSelectedSquare(null);
          setLegalTargets([]);
        } catch {
          setSelectedSquare(null);
          setLegalTargets([]);
        }
        return;
      }

      try {
        const move = c.move({ from, to, promotion });
        const visual = moveResultToVisual(move, c);
        applyVisualAndAudioForMove(visual);

        const over = getGameOverDescription(c);
        if (over.isOver && over.winner) {
          setTimeout(() => {
            void finalizeMatchRef.current(over.winner!, over.reason);
          }, 520);
        }
      } catch {
        setSelectedSquare(null);
        setLegalTargets([]);
      }
    },
    [playerColor, gameMode, applyVisualAndAudioForMove],
  );

  // Handle Square Click on 3D Board
  const handleSquareClick = useCallback(
    (square: string) => {
      chessAudio.unlock();
      if (shellState !== 'playing' || gameEndedRef.current || pendingPromotion) {
        return;
      }
      const c = chessRef.current;
      if (c.turn() !== playerColor) return;

      // If clicking a legal destination for currently selected piece
      const targetMatch = legalTargets.find((t) => t.to === square);
      if (selectedSquare && targetMatch) {
        if (isPromotionMove(c, selectedSquare, square)) {
          setPendingPromotion({ from: selectedSquare, to: square });
          return;
        }
        executePlayerMove(selectedSquare, square);
        return;
      }

      // Otherwise check if clicking one of our own pieces
      const piece = c.get(square as Square);
      if (piece && piece.color === playerColor) {
        if (selectedSquare === square) {
          setSelectedSquare(null);
          setLegalTargets([]);
          return;
        }
        const targets = getLegalTargetsForSquare(c, square);
        setSelectedSquare(square);
        setLegalTargets(targets);
        chessAudio.playSelect(piece.type as PieceType);
      } else {
        setSelectedSquare(null);
        setLegalTargets([]);
      }
    },
    [
      shellState,
      pendingPromotion,
      playerColor,
      legalTargets,
      selectedSquare,
      executePlayerMove,
    ],
  );

  // Keyboard shortcuts (Enter/Space on Title, Esc/P Pause, M Mute, F Flip)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (
        shellState === 'title' &&
        !showOnlineLobby &&
        !showRankModal &&
        !showProfileModal &&
        !showAuthModal
      ) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startAIMatch();
          return;
        }
      }

      if (e.key === 'm' || e.key === 'M') {
        setMuted((prev) => {
          const next = !prev;
          chessAudio.setMuted(next);
          return next;
        });
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (shellState === 'playing') {
          setShellState('paused');
        } else if (shellState === 'paused') {
          setShellState('playing');
        }
      }

      if ((e.key === 'f' || e.key === 'F') && shellState === 'playing') {
        setBoardFlipped((f) => !f);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    shellState,
    showOnlineLobby,
    showRankModal,
    showProfileModal,
    showAuthModal,
    startAIMatch,
  ]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      chessAudio.setMuted(next);
      return next;
    });
  }, []);

  const handleSaveNickname = useCallback(
    async (rawName: string) => {
      const clean = rawName.trim().slice(0, 24);
      if (clean.length < 2) return;
      if (isSignedIn && cloudProfile) {
        const saved = await updateCloudProfileDisplayName(cloudProfile.uid, clean);
        setCloudProfile((prev) => (prev ? { ...prev, displayName: saved } : prev));
      } else {
        setGuestProfile((prev) => ({ ...prev, displayName: clean }));
      }
    },
    [isSignedIn, cloudProfile],
  );

  const handleSaveProfile = useCallback(
    async (updates: { displayName?: string; photoUrl?: string }) => {
      const cleanName =
        typeof updates.displayName === 'string'
          ? updates.displayName.trim().slice(0, 24)
          : undefined;
      const nextPhoto =
        updates.photoUrl !== undefined
          ? updates.photoUrl.trim() || undefined
          : undefined;

      if (isSignedIn && cloudProfile) {
        let savedName = cloudProfile.displayName;
        let savedPhoto = cloudProfile.photoUrl;
        if (cleanName && cleanName.length >= 2 && cleanName !== cloudProfile.displayName) {
          savedName = await updateCloudProfileDisplayName(cloudProfile.uid, cleanName);
        }
        if (updates.photoUrl !== undefined && nextPhoto !== cloudProfile.photoUrl) {
          savedPhoto =
            (await updateCloudProfilePhoto(cloudProfile.uid, nextPhoto || '')) ||
            undefined;
        }
        setCloudProfile((prev) =>
          prev ? { ...prev, displayName: savedName, photoUrl: savedPhoto } : prev,
        );
      } else {
        setGuestProfile((prev) => ({
          ...prev,
          ...(cleanName && cleanName.length >= 2 ? { displayName: cleanName } : {}),
          ...(updates.photoUrl !== undefined ? { photoUrl: nextPhoto } : {}),
        }));
      }
    },
    [isSignedIn, cloudProfile],
  );

  const handleOpenRankModal = useCallback(async () => {
    setShowRankModal(true);
    if (isSignedIn) {
      setLoadingLeaderboard(true);
      try {
        const list = await fetchLeaderboard();
        setLeaderboard(list);
      } catch (e) {
        console.error('Failed loading leaderboard:', e);
      } finally {
        setLoadingLeaderboard(false);
      }
    }
  }, [isSignedIn]);

  const handleHint = useCallback(() => {
    if (shellState !== 'playing' || gameMode !== 'ai') return;
    if (chessRef.current.turn() !== playerColor) return;
    const hint = findBestHintMove(chessRef.current.fen());
    if (hint) {
      setHintMove({ from: hint.from, to: hint.to });
      setStatusBanner(`Saran: ${hint.from.toUpperCase()} → ${hint.to.toUpperCase()}`);
    }
  }, [shellState, gameMode, playerColor]);

  const handleResign = useCallback(() => {
    if (shellState !== 'playing' || gameEndedRef.current) return;
    if (gameMode === 'online') {
      multiplayerClient.resign();
    } else {
      void finalizeMatch(
        playerColor === 'w' ? 'b' : 'w',
        'Pemain Menyerah',
      );
    }
  }, [shellState, gameMode, playerColor, finalizeMatch]);

  const handleExitToTitle = useCallback(() => {
    if (gameMode === 'online') {
      multiplayerClient.leaveRoom();
    }
    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    if (bannerTimerRef.current) {
      clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    gameEndedRef.current = false;
    const fresh = new Chess();
    chessRef.current = fresh;
    setFen(fresh.fen());
    setSelectedSquare(null);
    setLegalTargets([]);
    setLastMove(null);
    setLastExecutedMove(null);
    setHintMove(null);
    setMatchOutcome(null);
    setPendingPromotion(null);
    setShellState('title');
  }, [gameMode]);

  // Derived board readouts
  const chessSnapshot = useMemo(() => new Chess(fen), [fen]);
  const turn = chessSnapshot.turn() as PieceColor;
  const checkedKingSquare = useMemo(() => {
    if (!chessSnapshot.inCheck()) return null;
    return getKingSquare(chessSnapshot, turn);
  }, [chessSnapshot, turn]);

  const capturedInfo = useMemo(
    () => computeCapturedMaterial(chessSnapshot),
    [chessSnapshot],
  );

  const playerRank = getRankForTrophies(activeProfile.trophies);
  const opponentMeta = useMemo(() => {
    if (gameMode === 'online' && onlineOpponent) {
      return {
        name: onlineOpponent.name,
        trophies: onlineOpponent.trophies,
        rank: getRankForTrophies(onlineOpponent.trophies),
        isCreator: Boolean(onlineOpponent.isCreator),
        photoUrl: onlineOpponent.photoUrl,
      };
    }
    const ai = AI_PROFILES[difficulty];
    return {
      name: ai.name,
      trophies: ai.trophies,
      rank: getRankForTrophies(ai.trophies),
      isCreator: false,
      photoUrl: undefined as string | undefined,
    };
  }, [gameMode, onlineOpponent, difficulty]);

  const playerClock = playerColor === 'w' ? whiteTimeMs : blackTimeMs;
  const oppClock = playerColor === 'w' ? blackTimeMs : whiteTimeMs;
  const playerCaptured =
    playerColor === 'w' ? capturedInfo.capturedByWhite : capturedInfo.capturedByBlack;
  const oppCaptured =
    playerColor === 'w' ? capturedInfo.capturedByBlack : capturedInfo.capturedByWhite;
  const playerAdvantage =
    playerColor === 'w' ? capturedInfo.advantageWhite : -capturedInfo.advantageWhite;

  const show2DBoard = shellState !== 'title' && boardView === '2d';

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0a0e18]">
      {/* Board Renderer: 3D WebGL Arena OR Classic 2D Board */}
      {!show2DBoard ? (
        <ChessBoard3D
          fen={fen}
          selectedSquare={selectedSquare}
          legalTargets={legalTargets}
          lastMove={lastMove}
          lastExecutedMove={lastExecutedMove}
          hintMove={hintMove}
          checkedKingSquare={checkedKingSquare}
          playerColor={playerColor}
          boardFlipped={boardFlipped}
          shellState={shellState}
          cameraResetSignal={cameraResetSignal}
          onSquareClick={handleSquareClick}
        />
      ) : (
        <ClassicBoard2D
          fen={fen}
          selectedSquare={selectedSquare}
          legalTargets={legalTargets}
          lastMove={lastMove}
          lastExecutedMove={lastExecutedMove}
          hintMove={hintMove}
          checkedKingSquare={checkedKingSquare}
          boardFlipped={boardFlipped}
          onSquareClick={handleSquareClick}
        />
      )}

      {/* Title Screen Shell */}
      {shellState === 'title' && (
        <TitleOverlay
          profile={activeProfile}
          isSignedIn={isSignedIn}
          pendingVerifyEmail={pendingVerifyEmail}
          authLoading={authLoading}
          difficulty={difficulty}
          boardView={boardView}
          muted={muted}
          onSelectDifficulty={setDifficulty}
          onChangeBoardView={setBoardView}
          onStartAI={() => startAIMatch(difficulty)}
          onOpenOnlineLobby={() => {
            setLobbyError('');
            setShowOnlineLobby(true);
          }}
          onOpenRankModal={handleOpenRankModal}
          onOpenProfileModal={() => setShowProfileModal(true)}
          onToggleMute={handleToggleMute}
          onOpenAuthModal={() => setShowAuthModal(true)}
          onSignOut={() => {
            signOutUser().catch((e) => console.error('Sign out failed:', e));
          }}
          onSaveNickname={handleSaveNickname}
        />
      )}

      {/* Playing HUD (>= 85% clear viewport, pointer-events: none wrapper, no backdrop-blur) */}
      {shellState === 'playing' && (
        <div
          className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4"
          data-turn={turn}
        >
          {/* Top Perimeter Cluster: Opponent & Player Match Strip */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-start justify-between gap-1.5 sm:gap-2 max-w-5xl w-full mx-auto">
            {/* Opponent Card */}
            <div
              className={`pointer-events-auto flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl border transition-colors min-w-0 ${
                turn !== playerColor
                  ? 'border-[#fbbf24] shadow-[0_0_20px_rgba(245,196,81,0.3)]'
                  : 'border-[#f5c451]/25'
              }`}
              style={{
                background:
                  'linear-gradient(135deg, rgba(20, 27, 46, 0.94) 0%, rgba(10, 14, 24, 0.95) 100%)',
              }}
            >
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <PlayerAvatar
                  photoUrl={opponentMeta.photoUrl}
                  rank={opponentMeta.rank}
                  size={30}
                  alt={opponentMeta.name}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-[11px] sm:text-sm font-bold text-white truncate max-w-[75px] sm:max-w-[160px]">
                      {opponentMeta.name}
                    </span>
                    {opponentMeta.isCreator && <CreatorBadge compact />}
                    {aiThinking && (
                      <span className="text-[10px] font-bold text-[#f5c451] animate-pulse shrink-0">
                        Berpikir...
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-[#94a3b8] truncate">
                    <span style={{ color: opponentMeta.rank.primaryColor }}>
                      {opponentMeta.rank.title}
                    </span>
                    {oppCaptured.length > 0 && (
                      <span className="hidden sm:inline-flex items-center gap-0.5 ml-1">
                        {oppCaptured.slice(0, 6).map((pt, i) => (
                          <PieceGlyphSvg
                            key={i}
                            type={pt}
                            color={playerColor}
                            size={13}
                          />
                        ))}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div
                className={`px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg font-mono text-[11px] sm:text-sm font-bold tabular-nums shrink-0 ${
                  turn !== playerColor
                    ? 'bg-[#d4a652] text-[#11151d]'
                    : 'bg-[#0d1017] text-[#94a3b8]'
                }`}
              >
                {formatClock(oppClock)}
              </div>
            </div>

            {/* Center Status Badge (Skak / Turn) */}
            <div
              className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#f5c451]/45 text-xs font-bold tracking-wide shadow-lg"
              style={{
                background:
                  'linear-gradient(135deg, rgba(20, 27, 46, 0.94) 0%, rgba(10, 14, 24, 0.95) 100%)',
              }}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-[#d4a652]"
                style={{
                  backgroundColor: turn === 'w' ? '#f4ead8' : '#1e222a',
                }}
              />
              <span className="text-[#f4ead8]">
                {statusBanner
                  ? statusBanner
                  : turn === playerColor
                    ? 'Giliran Anda'
                    : 'Giliran Lawan'}
              </span>
            </div>

            {/* Player Card */}
            <div
              className={`pointer-events-auto flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl border transition-colors min-w-0 ${
                turn === playerColor
                  ? 'border-[#34d399] shadow-[0_0_20px_rgba(52,211,153,0.28)]'
                  : 'border-[#f5c451]/25'
              }`}
              style={{
                background:
                  'linear-gradient(135deg, rgba(20, 27, 46, 0.94) 0%, rgba(10, 14, 24, 0.95) 100%)',
              }}
            >
              <div
                className={`px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg font-mono text-[11px] sm:text-sm font-bold tabular-nums shrink-0 ${
                  turn === playerColor
                    ? 'bg-[#34d399] text-[#0d1017]'
                    : 'bg-[#0d1017] text-[#94a3b8]'
                }`}
              >
                {formatClock(playerClock)}
              </div>
              <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1 justify-end">
                <div className="min-w-0 text-right flex-1">
                  <div className="flex items-center justify-end gap-1 flex-wrap">
                    {activeProfile.isCreator && <CreatorBadge compact />}
                    <span className="text-[11px] sm:text-sm font-bold text-white truncate">
                      {activeProfile.displayName}
                    </span>
                    {playerAdvantage > 0 && (
                      <span className="text-[10px] sm:text-[11px] font-bold text-[#34d399] tabular-nums shrink-0">
                        +{playerAdvantage}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-end gap-1 text-[9.5px] sm:text-[11px] text-[#cbd5e1] tabular-nums min-w-0">
                    {playerCaptured.length > 0 && (
                      <span className="hidden sm:inline-flex items-center gap-0.5 mr-1">
                        {playerCaptured.slice(0, 6).map((pt, i) => (
                          <PieceGlyphSvg
                            key={i}
                            type={pt}
                            color={playerColor === 'w' ? 'b' : 'w'}
                            size={13}
                          />
                        ))}
                      </span>
                    )}
                    <span
                      className="truncate"
                      style={{ color: playerRank.primaryColor }}
                    >
                      {playerRank.title}
                    </span>
                    <span className="text-[#f5c451] font-bold shrink-0">
                      · {activeProfile.trophies}
                    </span>
                  </div>
                </div>
                <PlayerAvatar
                  photoUrl={activeProfile.photoUrl}
                  rank={playerRank}
                  size={28}
                  alt={activeProfile.displayName}
                />
              </div>
            </div>
          </div>

          {/* Mobile Turn / Check Pill */}
          {statusBanner && (
            <div
              className="sm:hidden mx-auto px-3 py-1 rounded-lg border border-[#fb7185]/60 text-xs font-extrabold text-[#fda4af]"
              style={{ backgroundColor: 'rgba(30, 14, 20, 0.92)' }}
            >
              {statusBanner}
            </div>
          )}

          {/* Draw Offer Banner (Online) */}
          {drawOfferedFromOpp && (
            <div
              className="pointer-events-auto mx-auto flex items-center gap-3 px-4 py-2.5 rounded-xl border border-[#38bdf8]/50 shadow-xl"
              style={{ backgroundColor: 'rgba(17, 21, 29, 0.95)' }}
            >
              <span className="text-xs font-semibold text-white">
                Lawan menawarkan Seri (Draw)
              </span>
              <button
                type="button"
                onClick={() => {
                  multiplayerClient.respondDraw(true);
                  setDrawOfferedFromOpp(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#34d399] text-[#0d1017] text-xs font-bold cursor-pointer"
              >
                Terima
              </button>
              <button
                type="button"
                onClick={() => {
                  multiplayerClient.respondDraw(false);
                  setDrawOfferedFromOpp(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#334155] text-white text-xs font-bold cursor-pointer"
              >
                Tolak
              </button>
            </div>
          )}

          {/* Unified Collapsible Bottom Control Dock */}
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={() => setDockCollapsed((v) => !v)}
              aria-label={dockCollapsed ? 'Tampilkan Kontrol' : 'Sembunyikan Kontrol'}
              className="pointer-events-auto mb-1 px-3 py-1 rounded-t-lg border border-b-0 border-[#d4a652]/30 text-[11px] font-semibold text-[#cbd5e1] hover:text-[#f5c451] flex items-center gap-1 cursor-pointer"
              style={{ backgroundColor: 'rgba(17, 21, 29, 0.90)' }}
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Kontrol</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Sembunyikan</span>
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div
                className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-2.5 py-2 rounded-2xl border border-[#f5c451]/45 shadow-[0_14px_40px_rgba(0,0,0,0.8)] max-w-[96vw]"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(20, 27, 46, 0.95) 0%, rgba(10, 14, 24, 0.96) 100%)',
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    setBoardView((prev) => (prev === '3d' ? '2d' : '3d'))
                  }
                  aria-label={
                    boardView === '3d'
                      ? 'Ubah ke Tampilan 2D Klasik'
                      : 'Ubah ke Tampilan 3D Arena'
                  }
                  className={`min-h-[40px] px-2.5 sm:px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border transition-colors ${
                    boardView === '2d'
                      ? 'bg-[#d97706]/25 border-[#fbbf24]/70 text-[#fde68a]'
                      : 'bg-[#151e30] hover:bg-[#1e2a42] border-[#38bdf8]/45 text-[#bae6fd]'
                  }`}
                >
                  {boardView === '3d' ? (
                    <>
                      <Grid2x2 className="w-4 h-4 text-[#fbbf24]" />
                      <span>2D Klasik</span>
                    </>
                  ) : (
                    <>
                      <Box className="w-4 h-4 text-[#38bdf8]" />
                      <span>3D Arena</span>
                    </>
                  )}
                </button>

                {boardView === '3d' && (
                  <button
                    type="button"
                    onClick={() => setCameraResetSignal((c) => c + 1)}
                    aria-label="Reset Kamera"
                    className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#192236] hover:bg-[#23304b] border border-white/10 text-xs font-semibold text-[#e2e8f0] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[#fbbf24]" />
                    <span className="hidden sm:inline">Kamera</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setBoardFlipped((f) => !f)}
                  aria-label="Putar Papan"
                  className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#192236] hover:bg-[#23304b] border border-white/10 text-xs font-semibold text-[#e2e8f0] flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4 text-[#38bdf8]" />
                  <span className="hidden sm:inline">Putar</span>
                </button>

                {gameMode === 'ai' && (
                  <button
                    type="button"
                    onClick={handleHint}
                    aria-label="Saran Langkah"
                    className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#1b2230] hover:bg-[#263044] text-xs font-semibold text-[#e2e8f0] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Lightbulb className="w-4 h-4 text-[#fbbf24]" />
                    <span className="hidden sm:inline">Saran</span>
                  </button>
                )}

                {gameMode === 'online' && (
                  <button
                    type="button"
                    onClick={() => {
                      multiplayerClient.offerDraw();
                      setStatusBanner('Tawaran seri dikirim...');
                    }}
                    aria-label="Tawar Seri"
                    className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#1b2230] hover:bg-[#263044] text-xs font-semibold text-[#e2e8f0] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Handshake className="w-4 h-4 text-[#34d399]" />
                    <span className="hidden sm:inline">Seri</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={muted ? 'Aktifkan Suara' : 'Matikan Suara'}
                  className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-[#1b2230] hover:bg-[#263044] text-xs font-semibold text-[#e2e8f0] flex items-center justify-center cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4 text-[#94a3b8]" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#f5c451]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleResign}
                  aria-label="Menyerah"
                  className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#2a171c] hover:bg-[#3f1d26] text-xs font-semibold text-[#fda4af] flex items-center gap-1.5 cursor-pointer"
                >
                  <Flag className="w-4 h-4" />
                  <span className="hidden sm:inline">Menyerah</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShellState('paused')}
                  aria-label="Jeda Permainan"
                  className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-[#1b2230] hover:bg-[#263044] text-xs font-semibold text-[#e2e8f0] flex items-center justify-center cursor-pointer"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Online Multiplayer Lobby Modal */}
      <OnlineLobbyModal
        isOpen={showOnlineLobby}
        lobbyState={lobbyState}
        roomCode={roomCode}
        errorMsg={lobbyError}
        onlineCount={onlineCount}
        playerName={activeProfile.displayName}
        onChangeName={(name) => {
          if (!isSignedIn) {
            setGuestProfile((p) => ({ ...p, displayName: name }));
          }
        }}
        onFindMatch={() => {
          chessAudio.unlock();
          multiplayerClient.findMatch();
        }}
        onCancelQueue={() => {
          multiplayerClient.cancelQueue();
          multiplayerClient.leaveRoom();
          setLobbyState('idle');
          setRoomCode('');
        }}
        onCreateRoom={() => {
          chessAudio.unlock();
          multiplayerClient.createRoom();
        }}
        onJoinRoom={(code) => {
          chessAudio.unlock();
          multiplayerClient.joinRoom(code);
        }}
        onClose={() => {
          multiplayerClient.cancelQueue();
          if (lobbyState === 'waiting_room') multiplayerClient.leaveRoom();
          setLobbyState('idle');
          setRoomCode('');
          setShowOnlineLobby(false);
        }}
      />

      {/* Rank Tiers, Leaderboard & History Modal */}
      <RankLeaderboardModal
        isOpen={showRankModal}
        profile={activeProfile}
        isSignedIn={isSignedIn}
        leaderboard={leaderboard}
        matchHistory={activeHistory}
        loadingLeaderboard={loadingLeaderboard}
        onSignIn={() => {
          setShowRankModal(false);
          setShowAuthModal(true);
        }}
        onClose={() => setShowRankModal(false)}
      />

      {/* Account Login / Register / Email Verification Modal */}
      <AuthModal
        isOpen={showAuthModal}
        pendingVerifyEmail={pendingVerifyEmail}
        onVerificationComplete={async () => {
          const user = auth.currentUser;
          if (user && user.emailVerified) {
            setPendingVerifyEmail(null);
            setIsSignedIn(true);
            const prof = await ensureCloudProfile(user);
            setCloudProfile(prof);
            const hist = await fetchRecentMatches(user.uid);
            setCloudHistory(hist);
          }
        }}
        onSignOut={() => {
          signOutUser().catch((e) => console.error('Sign out failed:', e));
          setShowAuthModal(false);
        }}
        onClose={() => setShowAuthModal(false)}
      />

      {/* Profile Photo & Nickname Customization Modal */}
      {showProfileModal && (
        <ProfilePhotoModal
          isOpen={showProfileModal}
          profile={activeProfile}
          onSaveProfile={handleSaveProfile}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {/* Pawn Promotion Modal */}
      {pendingPromotion && (
        <PromotionModal
          color={playerColor}
          onSelect={(piece) => {
            const { from, to } = pendingPromotion;
            setPendingPromotion(null);
            executePlayerMove(from, to, piece);
          }}
          onCancel={() => {
            setPendingPromotion(null);
            setSelectedSquare(null);
            setLegalTargets([]);
          }}
        />
      )}

      {/* Pause Modal */}
      {shellState === 'paused' && (
        <PauseModal
          isOnline={gameMode === 'online'}
          muted={muted}
          onResume={() => setShellState('playing')}
          onRestart={() => startAIMatch(difficulty)}
          onToggleMute={handleToggleMute}
          onExitToTitle={handleExitToTitle}
        />
      )}

      {/* Game Over Modal */}
      {shellState === 'gameover' && matchOutcome && (
        <GameOverModal
          outcome={matchOutcome}
          onPlayAgain={() => {
            if (matchOutcome.mode === 'online') {
              handleExitToTitle();
              setShowOnlineLobby(true);
            } else {
              startAIMatch(difficulty);
            }
          }}
          onBackToTitle={handleExitToTitle}
        />
      )}
    </main>
  );
}
