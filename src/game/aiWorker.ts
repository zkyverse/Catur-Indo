import { selectAIMove } from './chessAI';
import type { AIDifficulty } from './types';

self.onmessage = (
  event: MessageEvent<{ id: number; fen: string; difficulty: AIDifficulty }>,
) => {
  const { id, fen, difficulty } = event.data;
  const move = selectAIMove(fen, difficulty);
  self.postMessage({ id, move });
};
