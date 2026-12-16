export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PieceColor = 'w' | 'b';
export type AIDifficulty = 'pemula' | 'menengah' | 'mahir' | 'grandmaster';
export type GameMode = 'ai' | 'online';
export type BoardViewMode = '3d' | '2d';
export type GameShellState = 'title' | 'playing' | 'paused' | 'gameover';
export type MatchResultType = 'win' | 'loss' | 'draw';

export interface RankTier {
  id: string;
  title: string;
  subtitle: string;
  minTrophies: number;
  maxTrophies: number | null;
  primaryColor: string;
  accentColor: string;
  glowColor: string;
  tierIndex: number;
}

export interface PlayerProfileData {
  uid: string;
  displayName: string;
  photoUrl?: string;
  trophies: number;
  bestTrophies: number;
  wins: number;
  losses: number;
  draws: number;
  winStreak: number;
  rankId: string;
  rankTitle: string;
  isPublic: boolean;
  isCreator?: boolean;
}

export interface MatchRecordData {
  matchId: string;
  ownerId: string;
  mode: GameMode;
  opponentName: string;
  opponentRankTitle: string;
  playerColor: PieceColor;
  result: MatchResultType;
  reason: string;
  trophyDelta: number;
  trophiesAfter: number;
  movesCount: number;
  createdAtMs: number;
}

export interface LegalTargetInfo {
  to: string;
  from: string;
  isCapture: boolean;
  isEnPassant: boolean;
  isCastle: boolean;
  isPromotion: boolean;
  capturedPiece?: PieceType;
}

export interface ExecutedMoveVisual {
  from: string;
  to: string;
  piece: PieceType;
  color: PieceColor;
  captured?: PieceType;
  capturedSquare?: string;
  promotion?: PieceType;
  isCastle?: 'k' | 'q';
  isCheck: boolean;
  isCheckmate: boolean;
  san: string;
  fen: string;
}

export interface MatchOutcomeSummary {
  result: MatchResultType;
  reason: string;
  trophyDelta: number;
  trophiesBefore: number;
  trophiesAfter: number;
  previousRank: RankTier;
  newRank: RankTier;
  promoted: boolean;
  demoted: boolean;
  movesCount: number;
  opponentName: string;
  opponentRankTitle: string;
  mode: GameMode;
}

export interface OnlinePlayerInfo {
  id: string;
  name: string;
  photoUrl?: string;
  trophies: number;
  rankTitle: string;
  rankId: string;
  color: PieceColor;
  isCreator?: boolean;
}
