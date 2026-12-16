import { selectAIMove } from './chessAI';
import type { AIDifficulty } from './types';

let workerInstance: Worker | null = null;
let workerFailed = false;
let reqIdSeq = 1;

function getWorker(): Worker | null {
  if (workerFailed || typeof Worker === 'undefined') return null;
  if (!workerInstance) {
    try {
      workerInstance = new Worker(
        new URL('./aiWorker.ts', import.meta.url),
        { type: 'module' },
      );
    } catch {
      workerFailed = true;
      return null;
    }
  }
  return workerInstance;
}

export function selectAIMoveAsync(
  fen: string,
  difficulty: AIDifficulty,
): Promise<{ from: string; to: string; promotion?: string } | null> {
  const worker = getWorker();
  if (!worker) {
    return Promise.resolve(selectAIMove(fen, difficulty));
  }

  return new Promise((resolve) => {
    const reqId = reqIdSeq++;
    const timeout = window.setTimeout(() => {
      cleanup();
      resolve(selectAIMove(fen, difficulty));
    }, 2200);

    const onMessage = (
      e: MessageEvent<{
        id: number;
        move: { from: string; to: string; promotion?: string } | null;
      }>,
    ) => {
      if (e.data?.id !== reqId) return;
      cleanup();
      resolve(e.data.move);
    };

    const onError = () => {
      cleanup();
      workerFailed = true;
      workerInstance = null;
      resolve(selectAIMove(fen, difficulty));
    };

    const cleanup = () => {
      window.clearTimeout(timeout);
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
    };

    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    worker.postMessage({ id: reqId, fen, difficulty });
  });
}
