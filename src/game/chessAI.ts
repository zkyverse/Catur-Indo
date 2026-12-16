import { Chess, type Move } from 'chess.js';
import type { AIDifficulty, PieceType } from './types';

const PIECE_CENTIPAWNS: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -22, -22, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 10, 10, 5, 0, -10],
  [-10, 5, 5, 10, 10, 5, 5, -10],
  [-10, 0, 10, 10, 10, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 5, 0, 0, 0, 0, 5, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 10, 10, 10, 10, 10, 10, 5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 5, 5, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_MID_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

const PST_MAP: Record<PieceType, number[][]> = {
  p: PAWN_PST,
  n: KNIGHT_PST,
  b: BISHOP_PST,
  r: ROOK_PST,
  q: QUEEN_PST,
  k: KING_MID_PST,
};

export interface AIProfile {
  id: AIDifficulty;
  name: string;
  rankTitle: string;
  trophies: number;
  depth: number;
  maxTimeMs: number;
  noiseCentipawns: number;
}

export const AI_PROFILES: Record<AIDifficulty, AIProfile> = {
  pemula: {
    id: 'pemula',
    name: 'Satria AI (Pemula)',
    rankTitle: 'Pion Perunggu',
    trophies: 120,
    depth: 1,
    maxTimeMs: 80,
    noiseCentipawns: 90,
  },
  menengah: {
    id: 'menengah',
    name: 'Ksatria AI (Menengah)',
    rankTitle: 'Kuda Perak',
    trophies: 380,
    depth: 2,
    maxTimeMs: 140,
    noiseCentipawns: 25,
  },
  mahir: {
    id: 'mahir',
    name: 'Patih AI (Mahir)',
    rankTitle: 'Benteng Emas',
    trophies: 760,
    depth: 3,
    maxTimeMs: 260,
    noiseCentipawns: 0,
  },
  grandmaster: {
    id: 'grandmaster',
    name: 'Maharaja AI (Master)',
    rankTitle: 'Ratu Safir',
    trophies: 1550,
    depth: 3,
    maxTimeMs: 360,
    noiseCentipawns: 0,
  },
};

export function evaluateBoard(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -99999 : 99999;
  }
  if (chess.isDraw()) {
    return 0;
  }

  let score = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      const type = cell.type as PieceType;
      const base = PIECE_CENTIPAWNS[type];
      const pstRow = cell.color === 'w' ? r : 7 - r;
      const positional = PST_MAP[type][pstRow][c];
      if (cell.color === 'w') {
        score += base + positional;
      } else {
        score -= base + positional;
      }
    }
  }
  return score;
}

function scoreMoveForOrdering(move: Move): number {
  let s = 0;
  if (move.captured) {
    const victim = PIECE_CENTIPAWNS[move.captured as PieceType];
    const attacker = PIECE_CENTIPAWNS[move.piece as PieceType];
    s += 10 * victim - attacker + 1000;
  }
  if (move.promotion) {
    s += PIECE_CENTIPAWNS[move.promotion as PieceType];
  }
  if (move.san.includes('+')) {
    s += 120;
  }
  if (move.flags.includes('k') || move.flags.includes('q')) {
    s += 80;
  }
  return s;
}

function orderMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => scoreMoveForOrdering(b) - scoreMoveForOrdering(a));
}

function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  maximizing: boolean,
  qDepth: number,
  deadline: number,
): number {
  if (performance.now() > deadline || qDepth <= 0) {
    return evaluateBoard(chess);
  }

  const standPat = evaluateBoard(chess);
  if (maximizing) {
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;
    const captures = orderMoves(
      (chess.moves({ verbose: true }) as Move[]).filter((m) => m.captured),
    );
    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, alpha, beta, false, qDepth - 1, deadline);
      chess.undo();
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (beta > standPat) beta = standPat;
    const captures = orderMoves(
      (chess.moves({ verbose: true }) as Move[]).filter((m) => m.captured),
    );
    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, alpha, beta, true, qDepth - 1, deadline);
      chess.undo();
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
    return beta;
  }
}

function alphabeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  useQuiescence: boolean,
  deadline: number,
): number {
  if (chess.isGameOver()) {
    return evaluateBoard(chess);
  }
  if (depth <= 0 || performance.now() > deadline) {
    return useQuiescence
      ? quiescence(chess, alpha, beta, maximizing, 2, deadline)
      : evaluateBoard(chess);
  }

  const moves = orderMoves(chess.moves({ verbose: true }) as Move[]);

  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = alphabeta(chess, depth - 1, alpha, beta, false, useQuiescence, deadline);
      chess.undo();
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = alphabeta(chess, depth - 1, alpha, beta, true, useQuiescence, deadline);
      chess.undo();
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function selectAIMove(
  fen: string,
  difficulty: AIDifficulty,
  rng: () => number = Math.random,
): { from: string; to: string; promotion?: string } | null {
  const chess = new Chess(fen);
  const moves = orderMoves(chess.moves({ verbose: true }) as Move[]);
  if (moves.length === 0) return null;

  const profile = AI_PROFILES[difficulty];
  const maximizing = chess.turn() === 'w';
  const deadline = performance.now() + profile.maxTimeMs;
  const useQuiescence = difficulty === 'mahir' || difficulty === 'grandmaster';

  let globalBestMove = moves[0];

  for (let currentDepth = 1; currentDepth <= profile.depth; currentDepth++) {
    let iterBestMove = moves[0];
    let iterBestScore = maximizing ? -Infinity : Infinity;
    let completed = true;

    for (const move of moves) {
      chess.move(move);
      let score = alphabeta(
        chess,
        currentDepth - 1,
        -Infinity,
        Infinity,
        !maximizing,
        useQuiescence,
        deadline,
      );
      chess.undo();

      if (profile.noiseCentipawns > 0 && currentDepth === profile.depth) {
        score += (rng() - 0.5) * 2 * profile.noiseCentipawns;
      }

      if (maximizing) {
        if (score > iterBestScore) {
          iterBestScore = score;
          iterBestMove = move;
        }
      } else {
        if (score < iterBestScore) {
          iterBestScore = score;
          iterBestMove = move;
        }
      }

      if (currentDepth > 1 && performance.now() > deadline) {
        completed = false;
        break;
      }
    }

    if (completed || currentDepth === 1) {
      globalBestMove = iterBestMove;
    }

    if (Math.abs(iterBestScore) >= 90000) {
      // Found forced checkmate, stop searching deeper
      break;
    }

    if (performance.now() > deadline) {
      break;
    }
  }

  return {
    from: globalBestMove.from,
    to: globalBestMove.to,
    promotion: globalBestMove.promotion,
  };
}

export function findBestHintMove(
  fen: string,
): { from: string; to: string; promotion?: string } | null {
  return selectAIMove(fen, 'mahir');
}
