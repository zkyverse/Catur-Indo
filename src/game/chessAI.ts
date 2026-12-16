import { Chess, type Move } from 'chess.js';
import type { AIDifficulty, PieceType } from './types';

const PIECE_CENTIPAWNS: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 335,
  r: 505,
  q: 925,
  k: 20000,
};

// Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [55, 55, 60, 68, 68, 60, 55, 55],
  [14, 18, 24, 34, 34, 24, 18, 14],
  [6, 8, 18, 32, 32, 18, 8, 6],
  [0, 4, 12, 28, 28, 10, 4, 0],
  [4, -2, -4, 8, 8, -4, -2, 4],
  [6, 10, 10, -24, -24, 10, 10, 6],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 4, 4, 0, -20, -40],
  [-30, 2, 14, 18, 18, 14, 2, -30],
  [-30, 6, 18, 24, 24, 18, 6, -30],
  [-30, 4, 18, 24, 24, 18, 4, -30],
  [-30, 6, 12, 14, 14, 12, 6, -30],
  [-40, -20, 0, 6, 6, 0, -20, -40],
  [-50, -35, -30, -30, -30, -30, -35, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 6, 8, 16, 16, 8, 6, -10],
  [-10, 2, 12, 16, 16, 12, 2, -10],
  [-10, 12, 10, 10, 10, 10, 12, -10],
  [-10, 8, 0, 0, 0, 0, 8, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 4, 4, 0, 0, 0],
  [12, 18, 18, 18, 18, 18, 18, 12],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 4, 10, 10, 4, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 6, 6, 6, 6, 0, -10],
  [-5, 0, 6, 8, 8, 6, 0, -5],
  [0, 0, 6, 8, 8, 6, 0, -5],
  [-10, 6, 6, 6, 6, 6, 0, -10],
  [-10, 0, 6, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_MID_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -24, -24, -20, -20, -10],
  [20, 22, 0, -8, -8, 0, 22, 20],
  [24, 38, 14, -6, 0, 10, 38, 24],
];

const KING_END_PST = [
  [-50, -30, -20, -20, -20, -20, -30, -50],
  [-30, -10, 10, 15, 15, 10, -10, -30],
  [-20, 10, 25, 32, 32, 25, 10, -20],
  [-20, 15, 32, 42, 42, 32, 15, -20],
  [-20, 15, 32, 42, 42, 32, 15, -20],
  [-20, 10, 25, 32, 32, 25, 10, -20],
  [-30, -10, 8, 12, 12, 8, -10, -30],
  [-50, -35, -25, -20, -20, -25, -35, -50],
];

const PST_MAP: Record<Exclude<PieceType, 'k'>, number[][]> = {
  p: PAWN_PST,
  n: KNIGHT_PST,
  b: BISHOP_PST,
  r: ROOK_PST,
  q: QUEEN_PST,
};

interface OpeningChoice {
  from: string;
  to: string;
  weight: number;
}

const OPENING_BOOK: Record<string, OpeningChoice[]> = {
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq': [
    { from: 'e2', to: 'e4', weight: 38 },
    { from: 'd2', to: 'd4', weight: 34 },
    { from: 'c2', to: 'c4', weight: 16 },
    { from: 'g1', to: 'f3', weight: 12 },
  ],
  // 1. e4
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq': [
    { from: 'c7', to: 'c5', weight: 34 },
    { from: 'e7', to: 'e5', weight: 28 },
    { from: 'e7', to: 'e6', weight: 18 },
    { from: 'c7', to: 'c6', weight: 14 },
    { from: 'd7', to: 'd5', weight: 6 },
  ],
  // 1. d4
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq': [
    { from: 'g8', to: 'f6', weight: 40 },
    { from: 'd7', to: 'd5', weight: 34 },
    { from: 'e7', to: 'e6', weight: 15 },
    { from: 'c7', to: 'c6', weight: 11 },
  ],
  // 1. c4
  'rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b KQkq': [
    { from: 'e7', to: 'e5', weight: 34 },
    { from: 'g8', to: 'f6', weight: 34 },
    { from: 'c7', to: 'c5', weight: 20 },
    { from: 'e7', to: 'e6', weight: 12 },
  ],
  // 1. Nf3
  'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq': [
    { from: 'd7', to: 'd5', weight: 38 },
    { from: 'g8', to: 'f6', weight: 34 },
    { from: 'c7', to: 'c5', weight: 28 },
  ],
  // 1. e4 e5 2. Nf3
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq': [
    { from: 'b8', to: 'c6', weight: 64 },
    { from: 'g8', to: 'f6', weight: 28 },
    { from: 'd7', to: 'd6', weight: 8 },
  ],
  // 1. e4 e5 2. Bc4
  'rnbqkbnr/pppp1ppp/8/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR b KQkq': [
    { from: 'g8', to: 'f6', weight: 52 },
    { from: 'f8', to: 'c5', weight: 34 },
    { from: 'b8', to: 'c6', weight: 14 },
  ],
  // 1. e4 e5 2. Nf3 Nc6 3. Bb5 (Ruy Lopez)
  'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq': [
    { from: 'a7', to: 'a6', weight: 58 },
    { from: 'g8', to: 'f6', weight: 30 },
    { from: 'f8', to: 'c5', weight: 12 },
  ],
  // 1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4
  'r1bqkbnr/1ppp1ppp/p1n5/4p3/B3P3/5N2/PPPP1PPP/RNBQK2R b KQkq': [
    { from: 'g8', to: 'f6', weight: 78 },
    { from: 'd7', to: 'd6', weight: 22 },
  ],
  // 1. e4 e5 2. Nf3 Nc6 3. Bc4 (Italian)
  'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq': [
    { from: 'f8', to: 'c5', weight: 52 },
    { from: 'g8', to: 'f6', weight: 48 },
  ],
  // 1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3
  'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R b KQkq': [
    { from: 'g8', to: 'f6', weight: 80 },
    { from: 'd7', to: 'd6', weight: 20 },
  ],
  // 1. e4 e5 2. Nf3 Nc6 3. d4 (Scotch)
  'r1bqkbnr/pppp1ppp/2n5/4p3/3PP3/5N2/PPP2PPP/RNBQKB1R b KQkq': [
    { from: 'e5', to: 'd4', weight: 92 },
    { from: 'd7', to: 'd6', weight: 8 },
  ],
  // 1. e4 c5 2. Nf3
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq': [
    { from: 'd7', to: 'd6', weight: 42 },
    { from: 'b8', to: 'c6', weight: 32 },
    { from: 'e7', to: 'e6', weight: 26 },
  ],
  // 1. e4 c5 2. Nf3 d6 3. d4
  'rnbqkbnr/pp2pppp/3p4/2p5/3PP3/5N2/PPP2PPP/RNBQKB1R b KQkq': [
    { from: 'c5', to: 'd4', weight: 100 },
  ],
  // 1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4
  'rnbqkbnr/pp2pppp/3p4/8/3NP3/8/PPP2PPP/RNBQKB1R b KQkq': [
    { from: 'g8', to: 'f6', weight: 88 },
    { from: 'b8', to: 'c6', weight: 12 },
  ],
  // 1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3
  'rnbqkb1r/pp2pppp/3p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R b KQkq': [
    { from: 'a7', to: 'a6', weight: 52 }, // Najdorf
    { from: 'g7', to: 'g6', weight: 28 }, // Dragon
    { from: 'e7', to: 'e6', weight: 20 }, // Scheveningen
  ],
  // 1. e4 c5 2. Nc3
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/2N5/PPPP1PPP/R1BQKBNR b KQkq': [
    { from: 'b8', to: 'c6', weight: 46 },
    { from: 'd7', to: 'd6', weight: 30 },
    { from: 'e7', to: 'e6', weight: 24 },
  ],
  // 1. e4 c5 2. c3
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/2P5/PP1P1PPP/RNBQKBNR b KQkq': [
    { from: 'g8', to: 'f6', weight: 52 },
    { from: 'd7', to: 'd5', weight: 48 },
  ],
  // 1. e4 e6 2. d4
  'rnbqkbnr/pppp1ppp/4p3/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq': [
    { from: 'd7', to: 'd5', weight: 90 },
    { from: 'c7', to: 'c5', weight: 10 },
  ],
  // 1. e4 c6 2. d4
  'rnbqkbnr/pp1ppppp/2p5/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq': [
    { from: 'd7', to: 'd5', weight: 90 },
    { from: 'g7', to: 'g6', weight: 10 },
  ],
  // 1. d4 d5 2. c4
  'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq': [
    { from: 'e7', to: 'e6', weight: 48 },
    { from: 'c7', to: 'c6', weight: 42 },
    { from: 'd5', to: 'c4', weight: 10 },
  ],
  // 1. d4 Nf6 2. c4
  'rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b KQkq': [
    { from: 'e7', to: 'e6', weight: 40 },
    { from: 'g7', to: 'g6', weight: 40 },
    { from: 'c7', to: 'c5', weight: 20 },
  ],
  // 1. d4 Nf6 2. c4 g6 3. Nc3
  'rnbqkb1r/pppppp1p/5np1/8/2PP4/2N5/PP2PPPP/R1BQKBNR b KQkq': [
    { from: 'f8', to: 'g7', weight: 65 }, // King's Indian
    { from: 'd7', to: 'd5', weight: 35 }, // Grunfeld
  ],
  // 1. d4 Nf6 2. Bf4 (London)
  'rnbqkb1r/pppppppp/5n2/8/3P1B2/8/PPP1PPPP/RN1QKBNR b KQkq': [
    { from: 'd7', to: 'd5', weight: 42 },
    { from: 'c7', to: 'c5', weight: 34 },
    { from: 'g7', to: 'g6', weight: 24 },
  ],
};

function pickBookMove(
  chess: Chess,
  difficulty: AIDifficulty,
  rng: () => number,
): { from: string; to: string; promotion?: string } | null {
  const bookChance =
    difficulty === 'pemula'
      ? 0.3
      : difficulty === 'menengah'
        ? 0.85
        : 1.0;
  if (rng() > bookChance) return null;

  const fenKey = chess.fen().split(' ').slice(0, 3).join(' ');
  const choices = OPENING_BOOK[fenKey];
  if (!choices || choices.length === 0) return null;

  const legalMoves = chess.moves({ verbose: true }) as Move[];
  const available = choices.filter((c) =>
    legalMoves.some((m) => m.from === c.from && m.to === c.to),
  );
  if (available.length === 0) return null;

  const totalWeight = available.reduce((acc, item) => acc + item.weight, 0);
  let r = rng() * totalWeight;
  for (const item of available) {
    r -= item.weight;
    if (r <= 0) {
      return { from: item.from, to: item.to };
    }
  }
  return { from: available[0].from, to: available[0].to };
}

export interface AIProfile {
  id: AIDifficulty;
  name: string;
  rankTitle: string;
  trophies: number;
  depth: number;
  qDepth: number;
  maxTimeMs: number;
  noiseCentipawns: number;
  enableNmpLmr: boolean;
}

export const AI_PROFILES: Record<AIDifficulty, AIProfile> = {
  pemula: {
    id: 'pemula',
    name: 'Satria AI (Pemula)',
    rankTitle: 'Pion Perunggu',
    trophies: 120,
    depth: 1,
    qDepth: 0,
    maxTimeMs: 70,
    noiseCentipawns: 95,
    enableNmpLmr: false,
  },
  menengah: {
    id: 'menengah',
    name: 'Ksatria AI (Menengah)',
    rankTitle: 'Kuda Perak',
    trophies: 380,
    depth: 2,
    qDepth: 2,
    maxTimeMs: 180,
    noiseCentipawns: 20,
    enableNmpLmr: false,
  },
  mahir: {
    id: 'mahir',
    name: 'Patih AI (Mahir)',
    rankTitle: 'Benteng Emas',
    trophies: 760,
    depth: 4,
    qDepth: 3,
    maxTimeMs: 420,
    noiseCentipawns: 0,
    enableNmpLmr: true,
  },
  grandmaster: {
    id: 'grandmaster',
    name: 'Maharaja AI (Master)',
    rankTitle: 'Grandmaster Agung',
    trophies: 2850,
    depth: 7,
    qDepth: 5,
    maxTimeMs: 1250,
    noiseCentipawns: 0,
    enableNmpLmr: true,
  },
};

export function evaluateBoard(chess: Chess, plyFromRoot: number = 0): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -95000 + plyFromRoot : 95000 - plyFromRoot;
  }
  if (chess.isDraw()) {
    return 0;
  }

  let score = 0;
  let nonPawnMaterial = 0;
  let wBishops = 0;
  let bBishops = 0;
  let wQueens = 0;
  let bQueens = 0;
  let wKingPos: { r: number; c: number } | null = null;
  let bKingPos: { r: number; c: number } | null = null;

  const wPawnFiles = [0, 0, 0, 0, 0, 0, 0, 0];
  const bPawnFiles = [0, 0, 0, 0, 0, 0, 0, 0];
  const wPawnMaxRank = [-1, -1, -1, -1, -1, -1, -1, -1];
  const bPawnMinRank = [99, 99, 99, 99, 99, 99, 99, 99];
  const rooks: { color: 'w' | 'b'; r: number; c: number }[] = [];

  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      const type = cell.type as PieceType;
      const base = PIECE_CENTIPAWNS[type];

      if (type === 'p') {
        const rankFromWhite = 7 - r;
        if (cell.color === 'w') {
          wPawnFiles[c]++;
          if (rankFromWhite > wPawnMaxRank[c]) wPawnMaxRank[c] = rankFromWhite;
        } else {
          bPawnFiles[c]++;
          if (rankFromWhite < bPawnMinRank[c]) bPawnMinRank[c] = rankFromWhite;
        }
      } else if (type !== 'k') {
        nonPawnMaterial += base;
        if (type === 'b') {
          if (cell.color === 'w') wBishops++;
          else bBishops++;
        } else if (type === 'r') {
          rooks.push({ color: cell.color, r, c });
        } else if (type === 'q') {
          if (cell.color === 'w') wQueens++;
          else bQueens++;
        }
      } else {
        if (cell.color === 'w') wKingPos = { r, c };
        else bKingPos = { r, c };
      }

      if (type !== 'k') {
        const pstRow = cell.color === 'w' ? r : 7 - r;
        const positional = PST_MAP[type][pstRow][c];
        if (cell.color === 'w') {
          score += base + positional;
        } else {
          score -= base + positional;
        }
      }
    }
  }

  // Endgame phase blend (0 = opening/middlegame, 1 = endgame)
  const endgamePhase = Math.max(0, Math.min(1, 1 - nonPawnMaterial / 3600));
  if (wKingPos) {
    const mid = KING_MID_PST[wKingPos.r][wKingPos.c];
    const end = KING_END_PST[wKingPos.r][wKingPos.c];
    score += Math.round(mid * (1 - endgamePhase) + end * endgamePhase);
    // King safety pawn shield in middlegame when opponent has a Queen
    if (bQueens > 0 && wKingPos.r === 7 && (wKingPos.c >= 5 || wKingPos.c <= 2)) {
      const startC = Math.max(0, wKingPos.c - 1);
      const endC = Math.min(7, wKingPos.c + 1);
      for (let sc = startC; sc <= endC; sc++) {
        const shield = board[6][sc];
        if (shield && shield.type === 'p' && shield.color === 'w') score += 16;
        else if (board[5][sc]?.type === 'p' && board[5][sc]?.color === 'w') score += 8;
        else score -= 14;
      }
    }
  }
  if (bKingPos) {
    const bRow = 7 - bKingPos.r;
    const mid = KING_MID_PST[bRow][bKingPos.c];
    const end = KING_END_PST[bRow][bKingPos.c];
    score -= Math.round(mid * (1 - endgamePhase) + end * endgamePhase);
    if (wQueens > 0 && bKingPos.r === 0 && (bKingPos.c >= 5 || bKingPos.c <= 2)) {
      const startC = Math.max(0, bKingPos.c - 1);
      const endC = Math.min(7, bKingPos.c + 1);
      for (let sc = startC; sc <= endC; sc++) {
        const shield = board[1][sc];
        if (shield && shield.type === 'p' && shield.color === 'b') score -= 16;
        else if (board[2][sc]?.type === 'p' && board[2][sc]?.color === 'b') score -= 8;
        else score += 14;
      }
    }
  }

  // Bishop pair bonus
  if (wBishops >= 2) score += 38;
  if (bBishops >= 2) score -= 38;

  // Pawn structure: doubled, isolated, and passed pawns
  for (let c = 0; c < 8; c++) {
    const wc = wPawnFiles[c];
    const bc = bPawnFiles[c];
    if (wc > 1) score -= (wc - 1) * 18;
    if (bc > 1) score += (bc - 1) * 18;

    const wLeft = c > 0 ? wPawnFiles[c - 1] : 0;
    const wRight = c < 7 ? wPawnFiles[c + 1] : 0;
    if (wc > 0 && wLeft === 0 && wRight === 0) score -= 14;

    const bLeft = c > 0 ? bPawnFiles[c - 1] : 0;
    const bRight = c < 7 ? bPawnFiles[c + 1] : 0;
    if (bc > 0 && bLeft === 0 && bRight === 0) score += 14;

    // Passed pawns
    if (wc > 0) {
      const rank = wPawnMaxRank[c];
      const blockedByBlack =
        bPawnMinRank[c] > rank ||
        (c > 0 && bPawnMinRank[c - 1] < 99 && bPawnMinRank[c - 1] > rank) ||
        (c < 7 && bPawnMinRank[c + 1] < 99 && bPawnMinRank[c + 1] > rank);
      if (!blockedByBlack) {
        score += 18 + rank * rank * 2;
      }
    }
    if (bc > 0) {
      const rank = bPawnMinRank[c];
      const blockedByWhite =
        wPawnMaxRank[c] < rank ||
        (c > 0 && wPawnMaxRank[c - 1] >= 0 && wPawnMaxRank[c - 1] < rank) ||
        (c < 7 && wPawnMaxRank[c + 1] >= 0 && wPawnMaxRank[c + 1] < rank);
      if (!blockedByWhite) {
        const advancement = 7 - rank;
        score -= 18 + advancement * advancement * 2;
      }
    }
  }

  // Rooks on open / semi-open files and 7th rank
  for (const rk of rooks) {
    const ownPawns = rk.color === 'w' ? wPawnFiles[rk.c] : bPawnFiles[rk.c];
    const oppPawns = rk.color === 'w' ? bPawnFiles[rk.c] : wPawnFiles[rk.c];
    let bonus = 0;
    if (ownPawns === 0 && oppPawns === 0) bonus += 26;
    else if (ownPawns === 0) bonus += 14;
    if ((rk.color === 'w' && rk.r === 1) || (rk.color === 'b' && rk.r === 6)) {
      bonus += 26;
    }
    score += rk.color === 'w' ? bonus : -bonus;
  }

  // Tempo bonus
  score += chess.turn() === 'w' ? 10 : -10;

  return score;
}

interface SearchContext {
  deadline: number;
  nodes: number;
  aborted: boolean;
  qDepth: number;
  enableNmpLmr: boolean;
  killers: string[][];
  history: Map<string, number>;
  tt: Map<
    string,
    { depth: number; score: number; flag: 'exact' | 'lower' | 'upper'; bestSan?: string }
  >;
}

function getPositionKey(chess: Chess): string {
  const parts = chess.fen().split(' ');
  return `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]}`;
}

function scoreMoveForOrdering(
  move: Move,
  pvSan: string | undefined,
  killerPair: string[] | undefined,
  history: Map<string, number> | undefined,
): number {
  if (pvSan && move.san === pvSan) return 1000000;
  let s = 0;
  if (move.captured) {
    const victim = PIECE_CENTIPAWNS[move.captured as PieceType];
    const attacker = PIECE_CENTIPAWNS[move.piece as PieceType];
    s += 10 * victim - attacker + 100000;
  }
  if (move.promotion) {
    s += PIECE_CENTIPAWNS[move.promotion as PieceType] + 90000;
  }
  if (killerPair) {
    if (move.san === killerPair[0]) s += 55000;
    else if (move.san === killerPair[1]) s += 45000;
  }
  if (move.san.includes('+')) {
    s += 4000;
  }
  if (move.flags.includes('k') || move.flags.includes('q')) {
    s += 3200;
  }
  if (history) {
    s += history.get(`${move.from}${move.to}`) ?? 0;
  }
  const toFile = move.to.charCodeAt(0) - 97;
  const toRank = Number(move.to[1]) - 1;
  const centerBonus = 3 - Math.abs(3.5 - toFile) + (3 - Math.abs(3.5 - toRank));
  s += Math.round(centerBonus * 10);
  return s;
}

function orderMoves(
  moves: Move[],
  pvSan?: string,
  killerPair?: string[],
  history?: Map<string, number>,
): Move[] {
  return moves.sort(
    (a, b) =>
      scoreMoveForOrdering(b, pvSan, killerPair, history) -
      scoreMoveForOrdering(a, pvSan, killerPair, history),
  );
}

function checkAbort(ctx: SearchContext): boolean {
  ctx.nodes++;
  if ((ctx.nodes & 63) === 0 && performance.now() > ctx.deadline) {
    ctx.aborted = true;
  }
  return ctx.aborted;
}

function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  maximizing: boolean,
  qDepth: number,
  ply: number,
  ctx: SearchContext,
): number {
  if (checkAbort(ctx) || qDepth <= 0) {
    return evaluateBoard(chess, ply);
  }
  if (chess.isGameOver()) {
    return evaluateBoard(chess, ply);
  }

  const standPat = evaluateBoard(chess, ply);
  if (maximizing) {
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;
    const captures = orderMoves(
      (chess.moves({ verbose: true }) as Move[]).filter(
        (m) => m.captured || m.promotion,
      ),
    );
    for (const move of captures) {
      const gain =
        (move.captured ? PIECE_CENTIPAWNS[move.captured as PieceType] : 0) +
        (move.promotion ? PIECE_CENTIPAWNS[move.promotion as PieceType] : 0);
      if (standPat + gain + 200 < alpha) continue;

      chess.move(move);
      const score = quiescence(chess, alpha, beta, false, qDepth - 1, ply + 1, ctx);
      chess.undo();
      if (ctx.aborted) return alpha;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (beta > standPat) beta = standPat;
    const captures = orderMoves(
      (chess.moves({ verbose: true }) as Move[]).filter(
        (m) => m.captured || m.promotion,
      ),
    );
    for (const move of captures) {
      const gain =
        (move.captured ? PIECE_CENTIPAWNS[move.captured as PieceType] : 0) +
        (move.promotion ? PIECE_CENTIPAWNS[move.promotion as PieceType] : 0);
      if (standPat - gain - 200 > beta) continue;

      chess.move(move);
      const score = quiescence(chess, alpha, beta, true, qDepth - 1, ply + 1, ctx);
      chess.undo();
      if (ctx.aborted) return beta;
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
    return beta;
  }
}

/**
 * Null-move FEN helper: swaps side to move & clears en passant when safe.
 */
function makeNullMoveFen(fen: string): string | null {
  const parts = fen.split(' ');
  if (parts.length < 4) return null;
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-';
  return parts.join(' ');
}

function alphabeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  ply: number,
  allowNullMove: boolean,
  ctx: SearchContext,
): number {
  if (checkAbort(ctx)) {
    return evaluateBoard(chess, ply);
  }
  if (chess.isGameOver()) {
    return evaluateBoard(chess, ply);
  }

  const origAlpha = alpha;
  const origBeta = beta;
  const ttKey = getPositionKey(chess);
  const ttHit = ctx.tt.get(ttKey);
  if (ttHit && ttHit.depth >= depth) {
    if (ttHit.flag === 'exact') return ttHit.score;
    if (ttHit.flag === 'lower') alpha = Math.max(alpha, ttHit.score);
    else if (ttHit.flag === 'upper') beta = Math.min(beta, ttHit.score);
    if (alpha >= beta) return ttHit.score;
  }

  const inCheck = chess.inCheck();
  const effectiveDepth = inCheck && depth === 0 ? 1 : depth;

  if (effectiveDepth <= 0) {
    return ctx.qDepth > 0
      ? quiescence(chess, alpha, beta, maximizing, ctx.qDepth, ply, ctx)
      : evaluateBoard(chess, ply);
  }

  // Null-Move Pruning (NMP) to reach deep tactical depth (6-7+ plies)
  if (ctx.enableNmpLmr && allowNullMove && !inCheck && effectiveDepth >= 3) {
    const nullFen = makeNullMoveFen(chess.fen());
    if (nullFen) {
      try {
        const nullChess = new Chess(nullFen);
        const R = effectiveDepth >= 6 ? 3 : 2;
        const nullScore = alphabeta(
          nullChess,
          Math.max(0, effectiveDepth - 1 - R),
          maximizing ? beta - 1 : alpha,
          maximizing ? beta : alpha + 1,
          !maximizing,
          ply + 1,
          false,
          ctx,
        );
        if (ctx.aborted) return evaluateBoard(chess, ply);
        if (maximizing && nullScore >= beta) return beta;
        if (!maximizing && nullScore <= alpha) return alpha;
      } catch {
        // Skip null move if FEN invalid
      }
    }
  }

  const moves = orderMoves(
    chess.moves({ verbose: true }) as Move[],
    ttHit?.bestSan,
    ctx.killers[ply],
    ctx.history,
  );
  if (moves.length === 0) {
    return evaluateBoard(chess, ply);
  }

  let bestSan: string | undefined;

  if (maximizing) {
    let best = -Infinity;
    for (let idx = 0; idx < moves.length; idx++) {
      const move = moves[idx];
      chess.move(move);

      let val: number;
      const isQuiet =
        !move.captured && !move.promotion && !move.san.includes('+');
      // Late Move Reduction (LMR) for quiet late moves
      if (
        ctx.enableNmpLmr &&
        effectiveDepth >= 3 &&
        idx >= 4 &&
        isQuiet &&
        !inCheck
      ) {
        const reduction = idx >= 10 ? 2 : 1;
        val = alphabeta(
          chess,
          Math.max(0, effectiveDepth - 1 - reduction),
          alpha,
          alpha + 1,
          false,
          ply + 1,
          true,
          ctx,
        );
        if (!ctx.aborted && val > alpha) {
          val = alphabeta(
            chess,
            effectiveDepth - 1,
            alpha,
            beta,
            false,
            ply + 1,
            true,
            ctx,
          );
        }
      } else {
        val = alphabeta(
          chess,
          effectiveDepth - 1,
          alpha,
          beta,
          false,
          ply + 1,
          true,
          ctx,
        );
      }

      chess.undo();
      if (ctx.aborted) return best === -Infinity ? evaluateBoard(chess, ply) : best;

      if (val > best) {
        best = val;
        bestSan = move.san;
      }
      if (val > alpha) alpha = val;
      if (beta <= alpha) {
        if (!move.captured && ply < ctx.killers.length) {
          const kp = ctx.killers[ply];
          if (kp[0] !== move.san) {
            kp[1] = kp[0];
            kp[0] = move.san;
          }
          const hKey = `${move.from}${move.to}`;
          ctx.history.set(
            hKey,
            Math.min(20000, (ctx.history.get(hKey) ?? 0) + effectiveDepth * effectiveDepth * 4),
          );
        }
        break;
      }
    }
    if (ctx.tt.size < 60000) {
      const flag: 'exact' | 'lower' | 'upper' =
        best <= origAlpha ? 'upper' : best >= origBeta ? 'lower' : 'exact';
      ctx.tt.set(ttKey, { depth: effectiveDepth, score: best, flag, bestSan });
    }
    return best;
  } else {
    let best = Infinity;
    for (let idx = 0; idx < moves.length; idx++) {
      const move = moves[idx];
      chess.move(move);

      let val: number;
      const isQuiet =
        !move.captured && !move.promotion && !move.san.includes('+');
      if (
        ctx.enableNmpLmr &&
        effectiveDepth >= 3 &&
        idx >= 4 &&
        isQuiet &&
        !inCheck
      ) {
        const reduction = idx >= 10 ? 2 : 1;
        val = alphabeta(
          chess,
          Math.max(0, effectiveDepth - 1 - reduction),
          beta - 1,
          beta,
          true,
          ply + 1,
          true,
          ctx,
        );
        if (!ctx.aborted && val < beta) {
          val = alphabeta(
            chess,
            effectiveDepth - 1,
            alpha,
            beta,
            true,
            ply + 1,
            true,
            ctx,
          );
        }
      } else {
        val = alphabeta(
          chess,
          effectiveDepth - 1,
          alpha,
          beta,
          true,
          ply + 1,
          true,
          ctx,
        );
      }

      chess.undo();
      if (ctx.aborted) return best === Infinity ? evaluateBoard(chess, ply) : best;

      if (val < best) {
        best = val;
        bestSan = move.san;
      }
      if (val < beta) beta = val;
      if (beta <= alpha) {
        if (!move.captured && ply < ctx.killers.length) {
          const kp = ctx.killers[ply];
          if (kp[0] !== move.san) {
            kp[1] = kp[0];
            kp[0] = move.san;
          }
          const hKey = `${move.from}${move.to}`;
          ctx.history.set(
            hKey,
            Math.min(20000, (ctx.history.get(hKey) ?? 0) + effectiveDepth * effectiveDepth * 4),
          );
        }
        break;
      }
    }
    if (ctx.tt.size < 60000) {
      const flag: 'exact' | 'lower' | 'upper' =
        best <= origAlpha ? 'upper' : best >= origBeta ? 'lower' : 'exact';
      ctx.tt.set(ttKey, { depth: effectiveDepth, score: best, flag, bestSan });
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
  const rawMoves = chess.moves({ verbose: true }) as Move[];
  if (rawMoves.length === 0) return null;

  const bookMove = pickBookMove(chess, difficulty, rng);
  if (bookMove) {
    return bookMove;
  }

  const profile = AI_PROFILES[difficulty];
  const maximizing = chess.turn() === 'w';
  const deadline = performance.now() + profile.maxTimeMs;

  const ctx: SearchContext = {
    deadline,
    nodes: 0,
    aborted: false,
    qDepth: profile.qDepth,
    enableNmpLmr: profile.enableNmpLmr,
    killers: Array.from({ length: 24 }, () => ['', '']),
    history: new Map(),
    tt: new Map(),
  };

  let moves = orderMoves(rawMoves);
  let globalBestMove = moves[0];

  for (let currentDepth = 1; currentDepth <= profile.depth; currentDepth++) {
    ctx.aborted = false;
    moves = orderMoves(moves, globalBestMove.san, undefined, ctx.history);

    let iterBestMove = moves[0];
    let iterBestScore = maximizing ? -Infinity : Infinity;
    let alpha = -Infinity;
    let beta = Infinity;

    for (const move of moves) {
      chess.move(move);
      let score = alphabeta(
        chess,
        currentDepth - 1,
        alpha,
        beta,
        !maximizing,
        1,
        true,
        ctx,
      );
      chess.undo();

      if (ctx.aborted && currentDepth > 1) {
        break;
      }

      if (profile.noiseCentipawns > 0 && currentDepth === profile.depth) {
        score += (rng() - 0.5) * 2 * profile.noiseCentipawns;
      }

      if (maximizing) {
        if (score > iterBestScore) {
          iterBestScore = score;
          iterBestMove = move;
        }
        if (score > alpha) alpha = score;
      } else {
        if (score < iterBestScore) {
          iterBestScore = score;
          iterBestMove = move;
        }
        if (score < beta) beta = score;
      }
    }

    if (!ctx.aborted || currentDepth === 1) {
      globalBestMove = iterBestMove;
    }

    if (ctx.aborted || Math.abs(iterBestScore) >= 90000 || performance.now() > deadline) {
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
