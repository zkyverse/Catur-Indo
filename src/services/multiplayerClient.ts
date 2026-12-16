import type {
  ExecutedMoveVisual,
  OnlinePlayerInfo,
  PieceColor,
} from '../game/types';

export type MultiplayerServerEvent =
  | { type: 'connected'; onlinePlayers: number }
  | { type: 'queue_joined'; position: number }
  | { type: 'queue_left' }
  | { type: 'room_created'; roomId: string }
  | { type: 'room_error'; message: string }
  | {
      type: 'match_started';
      roomId: string;
      yourColor: PieceColor;
      fen: string;
      whiteTimeMs: number;
      blackTimeMs: number;
      opponent: OnlinePlayerInfo;
    }
  | {
      type: 'move_made';
      roomId: string;
      move: ExecutedMoveVisual;
      whiteTimeMs: number;
      blackTimeMs: number;
      movesCount: number;
    }
  | { type: 'move_rejected'; reason: string }
  | { type: 'draw_offered'; by: PieceColor }
  | { type: 'draw_declined' }
  | { type: 'opponent_disconnected' }
  | {
      type: 'game_over';
      roomId: string;
      winner: PieceColor | 'draw';
      reason: string;
      fen: string;
      movesCount: number;
    };

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<(event: MultiplayerServerEvent) => void>();
  private reconnectTimer: number | null = null;
  private lastIdentity: {
    playerId: string;
    name: string;
    photoUrl?: string;
    trophies: number;
    rankId: string;
    rankTitle: string;
    isCreator?: boolean;
  } | null = null;

  public connect(): void {
    if (typeof window === 'undefined') return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      if (this.lastIdentity) {
        this.send({ type: 'identify', ...this.lastIdentity });
      }
    };

    ws.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(String(evt.data)) as MultiplayerServerEvent;
        for (const cb of this.listeners) {
          cb(parsed);
        }
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onclose = () => {
      this.ws = null;
      if (this.listeners.size > 0 && this.reconnectTimer === null) {
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          this.connect();
        }, 2000);
      }
    };
  }

  public disconnect(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  public subscribe(cb: (event: MultiplayerServerEvent) => void): () => void {
    this.listeners.add(cb);
    this.connect();
    return () => {
      this.listeners.delete(cb);
    };
  }

  public identify(identity: {
    playerId: string;
    name: string;
    photoUrl?: string;
    trophies: number;
    rankId: string;
    rankTitle: string;
    isCreator?: boolean;
  }): void {
    this.lastIdentity = identity;
    this.send({ type: 'identify', ...identity });
  }

  public findMatch(): void {
    this.connect();
    this.send({ type: 'find_match' });
  }

  public cancelQueue(): void {
    this.send({ type: 'cancel_queue' });
  }

  public createRoom(): void {
    this.connect();
    this.send({ type: 'create_room' });
  }

  public joinRoom(roomId: string): void {
    this.connect();
    this.send({ type: 'join_room', roomId });
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
  }

  public sendMove(from: string, to: string, promotion?: string): void {
    this.send({ type: 'make_move', from, to, promotion });
  }

  public resign(): void {
    this.send({ type: 'resign' });
  }

  public offerDraw(): void {
    this.send({ type: 'offer_draw' });
  }

  public respondDraw(accept: boolean): void {
    this.send({ type: 'respond_draw', accept });
  }

  private send(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }
}

export const multiplayerClient = new MultiplayerClient();
