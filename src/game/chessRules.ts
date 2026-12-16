import { Chess, type Move, type Square } from 'chess.js';
import type { ExecutedMoveVisual, LegalTargetInfo, PieceColor, PieceType } from './types';

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

export const PIECE_NAMES_ID: Record<PieceType, string> = {
  p: 'Pion',
  n: 'Kuda',
  b: 'Menteri',
  r: 'Benteng',
  q: 'Ratu',
  k: 'Raja',
};

export const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export function squareToCoords(square: string): { file: number; rank: number } {
  const file = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rank = RANKS.indexOf(square[1] as (typeof RANKS)[number]);
  return { file, rank };
}

export function coordsToSquare(file: number, rank: number): string {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return '';
  return `${FILES[file]}${RANKS[rank]}`;
}

export function getLegalTargetsForSquare(
  chess: Chess,
  fromSquare: string,
): LegalTargetInfo[] {
  const moves = chess.moves({
    square: fromSquare as Square,
    verbose: true,
  }) as Move[];

  // Deduplicate promotion targets (4 promotion variants share same destination)
  const byDest = new Map<string, LegalTargetInfo>();
  for (const m of moves) {
    if (!byDest.has(m.to)) {
      byDest.set(m.to, {
        from: m.from,
        to: m.to,
        isCapture: Boolean(m.captured),
        isEnPassant: m.flags.includes('e'),
        isCastle: m.flags.includes('k') || m.flags.includes('q'),
        isPromotion: Boolean(m.promotion),
        capturedPiece: m.captured as PieceType | undefined,
      });
    }
  }
  return Array.from(byDest.values());
}

export function isPromotionMove(chess: Chess, from: string, to: string): boolean {
  const moves = chess.moves({ square: from as Square, verbose: true }) as Move[];
  return moves.some((m) => m.to === to && Boolean(m.promotion));
}

export function moveResultToVisual(move: Move, chessAfter: Chess): ExecutedMoveVisual {
  let capturedSquare: string | undefined;
  if (move.captured) {
    if (move.flags.includes('e')) {
      // En passant captured pawn sits on same file as `to`, same rank as `from`
      capturedSquare = `${move.to[0]}${move.from[1]}`;
    } else {
      capturedSquare = move.to;
    }
  }

  let isCastle: 'k' | 'q' | undefined;
  if (move.flags.includes('k')) isCastle = 'k';
  else if (move.flags.includes('q')) isCastle = 'q';

  return {
    from: move.from,
    to: move.to,
    piece: move.piece as PieceType,
    color: move.color as PieceColor,
    captured: move.captured as PieceType | undefined,
    capturedSquare,
    promotion: move.promotion as PieceType | undefined,
    isCastle,
    isCheck: chessAfter.inCheck(),
    isCheckmate: chessAfter.isCheckmate(),
    san: move.san,
    fen: chessAfter.fen(),
  };
}

export function getGameOverDescription(chess: Chess): {
  isOver: boolean;
  winner: PieceColor | 'draw' | null;
  reason: string;
} {
  if (!chess.isGameOver()) {
    return { isOver: false, winner: null, reason: '' };
  }

  if (chess.isCheckmate()) {
    const winner: PieceColor = chess.turn() === 'w' ? 'b' : 'w';
    return { isOver: true, winner, reason: 'Skakmat!' };
  }

  if (chess.isStalemate()) {
    return { isOver: true, winner: 'draw', reason: 'Seri — Pat (Stalemate)' };
  }

  if (chess.isThreefoldRepetition()) {
    return { isOver: true, winner: 'draw', reason: 'Seri — Pengulangan 3 Kali' };
  }

  if (chess.isInsufficientMaterial()) {
    return { isOver: true, winner: 'draw', reason: 'Seri — Materi Tidak Cukup' };
  }

  return { isOver: true, winner: 'draw', reason: 'Seri — Aturan 50 Langkah' };
}

export function computeCapturedMaterial(chess: Chess): {
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  advantageWhite: number;
} {
  const initialCounts: Record<PieceColor, Record<PieceType, number>> = {
    w: { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 },
    b: { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 },
  };
  const currentCounts: Record<PieceColor, Record<PieceType, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  };

  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell) {
        currentCounts[cell.color][cell.type]++;
      }
    }
  }

  const order: PieceType[] = ['q', 'r', 'b', 'n', 'p'];
  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];

  for (const t of order) {
    const missingBlack = Math.max(0, initialCounts.b[t] - currentCounts.b[t]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(t);

    const missingWhite = Math.max(0, initialCounts.w[t] - currentCounts.w[t]);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(t);
  }

  let scoreWhite = 0;
  let scoreBlack = 0;
  for (const t of order) {
    scoreWhite += currentCounts.w[t] * PIECE_VALUES[t];
    scoreBlack += currentCounts.b[t] * PIECE_VALUES[t];
  }

  return {
    capturedByWhite,
    capturedByBlack,
    advantageWhite: scoreWhite - scoreBlack,
  };
}

export function getKingSquare(chess: Chess, color: PieceColor): string | null {
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell && cell.type === 'k' && cell.color === color) {
        return cell.square;
      }
    }
  }
  return null;
}
