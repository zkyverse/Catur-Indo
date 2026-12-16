import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import { WebSocketServer, WebSocket } from 'ws';
import { Chess } from 'chess.js';
import { getGameOverDescription, moveResultToVisual } from './src/game/chessRules.ts';
import type { PieceColor } from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const INITIAL_CLOCK_MS = 10 * 60 * 1000; // 10 minutes per player
const INCREMENT_MS = 3 * 1000; // +3s increment per move

interface PlayerConnection {
  ws: WebSocket;
  playerId: string;
  name: string;
  photoUrl?: string;
  trophies: number;
  rankId: string;
  rankTitle: string;
  isCreator: boolean;
  roomId: string | null;
}

interface RoomPlayer {
  playerId: string;
  name: string;
  photoUrl?: string;
  trophies: number;
  rankId: string;
  rankTitle: string;
  isCreator: boolean;
  color: PieceColor;
  ws: WebSocket | null;
  disconnectTimer: NodeJS.Timeout | null;
}

interface ChessRoom {
  roomId: string;
  isPrivate: boolean;
  chess: Chess;
  white: RoomPlayer | null;
  black: RoomPlayer | null;
  whiteTimeMs: number;
  blackTimeMs: number;
  lastTurnTimestamp: number;
  status: 'waiting' | 'active' | 'finished';
  drawOfferedBy: PieceColor | null;
  clockInterval: NodeJS.Timeout | null;
}

const clients = new Map<WebSocket, PlayerConnection>();
const queue: PlayerConnection[] = [];
const rooms = new Map<string, ChessRoom>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function sendJson(ws: WebSocket | null | undefined, payload: unknown): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: ChessRoom, payload: unknown): void {
  sendJson(room.white?.ws, payload);
  sendJson(room.black?.ws, payload);
}

function cleanupRoom(room: ChessRoom): void {
  if (room.clockInterval) {
    clearInterval(room.clockInterval);
    room.clockInterval = null;
  }
  if (room.white?.disconnectTimer) clearTimeout(room.white.disconnectTimer);
  if (room.black?.disconnectTimer) clearTimeout(room.black.disconnectTimer);
  rooms.delete(room.roomId);
}

function finishRoom(
  room: ChessRoom,
  winner: PieceColor | 'draw',
  reason: string,
): void {
  if (room.status === 'finished') return;
  room.status = 'finished';
  if (room.clockInterval) {
    clearInterval(room.clockInterval);
    room.clockInterval = null;
  }
  broadcastRoom(room, {
    type: 'game_over',
    roomId: room.roomId,
    winner,
    reason,
    fen: room.chess.fen(),
    movesCount: room.chess.history().length,
  });

  // Keep room metadata briefly, then clean up
  setTimeout(() => cleanupRoom(room), 30000);
}

function startRoomMatch(room: ChessRoom): void {
  room.status = 'active';
  room.lastTurnTimestamp = Date.now();
  room.whiteTimeMs = INITIAL_CLOCK_MS;
  room.blackTimeMs = INITIAL_CLOCK_MS;

  if (room.clockInterval) clearInterval(room.clockInterval);
  room.clockInterval = setInterval(() => {
    if (room.status !== 'active') return;
    const now = Date.now();
    const elapsed = now - room.lastTurnTimestamp;
    const turn = room.chess.turn() as PieceColor;
    const wRemaining = turn === 'w' ? Math.max(0, room.whiteTimeMs - elapsed) : room.whiteTimeMs;
    const bRemaining = turn === 'b' ? Math.max(0, room.blackTimeMs - elapsed) : room.blackTimeMs;

    if (wRemaining <= 0) {
      room.whiteTimeMs = 0;
      finishRoom(room, 'b', 'Waktu Habis (Putih)');
    } else if (bRemaining <= 0) {
      room.blackTimeMs = 0;
      finishRoom(room, 'w', 'Waktu Habis (Hitam)');
    }
  }, 500);

  const wInfo = room.white!;
  const bInfo = room.black!;

  sendJson(wInfo.ws, {
    type: 'match_started',
    roomId: room.roomId,
    yourColor: 'w',
    fen: room.chess.fen(),
    whiteTimeMs: room.whiteTimeMs,
    blackTimeMs: room.blackTimeMs,
    opponent: {
      id: bInfo.playerId,
      name: bInfo.name,
      photoUrl: bInfo.photoUrl,
      trophies: bInfo.trophies,
      rankId: bInfo.rankId,
      rankTitle: bInfo.rankTitle,
      isCreator: bInfo.isCreator,
      color: 'b',
    },
  });

  sendJson(bInfo.ws, {
    type: 'match_started',
    roomId: room.roomId,
    yourColor: 'b',
    fen: room.chess.fen(),
    whiteTimeMs: room.whiteTimeMs,
    blackTimeMs: room.blackTimeMs,
    opponent: {
      id: wInfo.playerId,
      name: wInfo.name,
      photoUrl: wInfo.photoUrl,
      trophies: wInfo.trophies,
      rankId: wInfo.rankId,
      rankTitle: wInfo.rankTitle,
      isCreator: wInfo.isCreator,
      color: 'w',
    },
  });
}

function removeFromQueue(conn: PlayerConnection): void {
  const idx = queue.indexOf(conn);
  if (idx !== -1) queue.splice(idx, 1);
}

function tryMatchmake(): void {
  while (queue.length >= 2) {
    const p1 = queue.shift()!;
    const p2 = queue.shift()!;
    if (
      p1.ws.readyState !== WebSocket.OPEN ||
      p2.ws.readyState !== WebSocket.OPEN ||
      p1.playerId === p2.playerId
    ) {
      if (p1.ws.readyState === WebSocket.OPEN) queue.unshift(p1);
      if (p2.ws.readyState === WebSocket.OPEN && p1.playerId !== p2.playerId) {
        queue.unshift(p2);
      }
      if (queue.length < 2) break;
      continue;
    }

    const roomId = generateRoomCode();
    const p1IsWhite = Math.random() < 0.5;
    const whiteConn = p1IsWhite ? p1 : p2;
    const blackConn = p1IsWhite ? p2 : p1;

    const room: ChessRoom = {
      roomId,
      isPrivate: false,
      chess: new Chess(),
      white: {
        playerId: whiteConn.playerId,
        name: whiteConn.name,
        photoUrl: whiteConn.photoUrl,
        trophies: whiteConn.trophies,
        rankId: whiteConn.rankId,
        rankTitle: whiteConn.rankTitle,
        isCreator: whiteConn.isCreator,
        color: 'w',
        ws: whiteConn.ws,
        disconnectTimer: null,
      },
      black: {
        playerId: blackConn.playerId,
        name: blackConn.name,
        photoUrl: blackConn.photoUrl,
        trophies: blackConn.trophies,
        rankId: blackConn.rankId,
        rankTitle: blackConn.rankTitle,
        isCreator: blackConn.isCreator,
        color: 'b',
        ws: blackConn.ws,
        disconnectTimer: null,
      },
      whiteTimeMs: INITIAL_CLOCK_MS,
      blackTimeMs: INITIAL_CLOCK_MS,
      lastTurnTimestamp: Date.now(),
      status: 'waiting',
      drawOfferedBy: null,
      clockInterval: null,
    };
    whiteConn.roomId = roomId;
    blackConn.roomId = roomId;
    rooms.set(roomId, room);
    startRoomMatch(room);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      onlinePlayers: clients.size,
      activeRooms: rooms.size,
      queueSize: queue.length,
    });
  });

  app.get('/api/download-source', async (_req, res) => {
    try {
      const zip = new JSZip();
      const rootDir = __dirname;

      const allowlistedFiles = [
        'index.html',
        'package.json',
        'bun.lock',
        'package-lock.json',
        'tsconfig.json',
        'vite.config.ts',
        'server.ts',
        'metadata.json',
        'firebase-applet-config.json',
        'firebase-blueprint.json',
        'firestore.rules',
        'eslint.config.mjs',
        'security_spec.md',
        '.env.example',
        '.gitignore',
      ];

      for (const relFile of allowlistedFiles) {
        const absFile = path.join(rootDir, relFile);
        if (fs.existsSync(absFile) && fs.statSync(absFile).isFile()) {
          zip.file(relFile, fs.readFileSync(absFile));
        }
      }

      const addDirRecursively = (relDir: string) => {
        const absDir = path.join(rootDir, relDir);
        if (!fs.existsSync(absDir) || !fs.statSync(absDir).isDirectory()) return;
        const entries = fs.readdirSync(absDir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name.startsWith('.DS_Store') || entry.name.endsWith('.log')) continue;
          const nextRel = path.posix.join(relDir.replace(/\\/g, '/'), entry.name);
          if (nextRel === 'public/assets/aistudio') continue;
          const nextAbs = path.join(absDir, entry.name);
          if (entry.isDirectory()) {
            addDirRecursively(nextRel);
          } else if (entry.isFile()) {
            zip.file(nextRel, fs.readFileSync(nextAbs));
          }
        }
      };

      addDirRecursively('src');
      addDirRecursively('public');

      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="catur-nusantara-3d-github.zip"',
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(buffer);
    } catch (error) {
      console.error('Failed building source archive:', error);
      res.status(500).json({ error: 'Gagal membuat arsip ZIP proyek.' });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const conn: PlayerConnection = {
      ws,
      playerId: `guest_${Math.random().toString(36).slice(2, 10)}`,
      name: 'Pemain Tamu',
      trophies: 0,
      rankId: 'pion-perunggu',
      rankTitle: 'Pion Perunggu',
      isCreator: false,
      roomId: null,
    };
    clients.set(ws, conn);

    sendJson(ws, {
      type: 'connected',
      onlinePlayers: clients.size,
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'identify') {
        if (typeof msg.playerId === 'string' && msg.playerId.trim()) {
          conn.playerId = msg.playerId.slice(0, 64);
        }
        if (typeof msg.name === 'string' && msg.name.trim()) {
          conn.name = msg.name.trim().slice(0, 32);
        }
        if (typeof msg.trophies === 'number' && Number.isFinite(msg.trophies)) {
          conn.trophies = Math.max(0, Math.round(msg.trophies));
        }
        if (typeof msg.rankId === 'string') conn.rankId = msg.rankId.slice(0, 32);
        if (typeof msg.rankTitle === 'string') conn.rankTitle = msg.rankTitle.slice(0, 48);
        if (typeof msg.isCreator === 'boolean') conn.isCreator = msg.isCreator;
        if (typeof msg.photoUrl === 'string') {
          const p = msg.photoUrl.trim();
          conn.photoUrl = p.length <= 20000 ? p : undefined;
        }
        return;
      }

      if (type === 'find_match') {
        removeFromQueue(conn);
        if (!queue.includes(conn)) {
          queue.push(conn);
        }
        sendJson(ws, { type: 'queue_joined', position: queue.length });
        tryMatchmake();
        return;
      }

      if (type === 'cancel_queue') {
        removeFromQueue(conn);
        sendJson(ws, { type: 'queue_left' });
        return;
      }

      if (type === 'create_room') {
        removeFromQueue(conn);
        const roomId = generateRoomCode();
        const room: ChessRoom = {
          roomId,
          isPrivate: true,
          chess: new Chess(),
          white: {
            playerId: conn.playerId,
            name: conn.name,
            photoUrl: conn.photoUrl,
            trophies: conn.trophies,
            rankId: conn.rankId,
            rankTitle: conn.rankTitle,
            isCreator: conn.isCreator,
            color: 'w',
            ws,
            disconnectTimer: null,
          },
          black: null,
          whiteTimeMs: INITIAL_CLOCK_MS,
          blackTimeMs: INITIAL_CLOCK_MS,
          lastTurnTimestamp: Date.now(),
          status: 'waiting',
          drawOfferedBy: null,
          clockInterval: null,
        };
        conn.roomId = roomId;
        rooms.set(roomId, room);
        sendJson(ws, { type: 'room_created', roomId });
        return;
      }

      if (type === 'join_room') {
        removeFromQueue(conn);
        const code = String(msg.roomId || '')
          .trim()
          .toUpperCase();
        const room = rooms.get(code);
        if (!room || room.status !== 'waiting' || room.black !== null || !room.white) {
          sendJson(ws, {
            type: 'room_error',
            message: 'Kode room tidak ditemukan atau sudah penuh.',
          });
          return;
        }
        if (room.white.playerId === conn.playerId) {
          sendJson(ws, {
            type: 'room_error',
            message: 'Tidak bisa bergabung ke room sendiri.',
          });
          return;
        }
        const hostPlayer = room.white;
        const guestPlayer: RoomPlayer = {
          playerId: conn.playerId,
          name: conn.name,
          photoUrl: conn.photoUrl,
          trophies: conn.trophies,
          rankId: conn.rankId,
          rankTitle: conn.rankTitle,
          isCreator: conn.isCreator,
          color: 'b',
          ws,
          disconnectTimer: null,
        };
        if (Math.random() < 0.5) {
          hostPlayer.color = 'b';
          guestPlayer.color = 'w';
          room.white = guestPlayer;
          room.black = hostPlayer;
        } else {
          room.black = guestPlayer;
        }
        conn.roomId = room.roomId;
        startRoomMatch(room);
        return;
      }

      if (type === 'leave_room') {
        const room = conn.roomId ? rooms.get(conn.roomId) : undefined;
        conn.roomId = null;
        if (!room) return;
        if (room.status === 'waiting') {
          cleanupRoom(room);
        } else if (room.status === 'active') {
          const leaverColor: PieceColor | null =
            room.white?.ws === ws ? 'w' : room.black?.ws === ws ? 'b' : null;
          if (leaverColor) {
            finishRoom(
              room,
              leaverColor === 'w' ? 'b' : 'w',
              'Lawan Meninggalkan Pertandingan',
            );
          }
        }
        return;
      }

      if (type === 'make_move') {
        const room = conn.roomId ? rooms.get(conn.roomId) : undefined;
        if (!room || room.status !== 'active') return;

        const playerColor: PieceColor | null =
          room.white?.ws === ws ? 'w' : room.black?.ws === ws ? 'b' : null;
        if (!playerColor || room.chess.turn() !== playerColor) {
          sendJson(ws, { type: 'move_rejected', reason: 'Bukan giliran Anda.' });
          return;
        }

        const from = String(msg.from || '');
        const to = String(msg.to || '');
        const promotion = typeof msg.promotion === 'string' ? msg.promotion : undefined;

        try {
          const now = Date.now();
          const elapsed = now - room.lastTurnTimestamp;
          const move = room.chess.move({ from, to, promotion });

          if (playerColor === 'w') {
            room.whiteTimeMs = Math.max(0, room.whiteTimeMs - elapsed) + INCREMENT_MS;
          } else {
            room.blackTimeMs = Math.max(0, room.blackTimeMs - elapsed) + INCREMENT_MS;
          }
          room.lastTurnTimestamp = now;
          room.drawOfferedBy = null;

          const visual = moveResultToVisual(move, room.chess);
          const over = getGameOverDescription(room.chess);

          broadcastRoom(room, {
            type: 'move_made',
            roomId: room.roomId,
            move: visual,
            whiteTimeMs: room.whiteTimeMs,
            blackTimeMs: room.blackTimeMs,
            movesCount: room.chess.history().length,
          });

          if (over.isOver && over.winner) {
            finishRoom(room, over.winner, over.reason);
          }
        } catch {
          sendJson(ws, { type: 'move_rejected', reason: 'Langkah tidak sah.' });
        }
        return;
      }

      if (type === 'resign') {
        const room = conn.roomId ? rooms.get(conn.roomId) : undefined;
        if (!room || room.status !== 'active') return;
        const playerColor: PieceColor | null =
          room.white?.ws === ws ? 'w' : room.black?.ws === ws ? 'b' : null;
        if (!playerColor) return;
        finishRoom(
          room,
          playerColor === 'w' ? 'b' : 'w',
          playerColor === 'w' ? 'Putih Menyerah' : 'Hitam Menyerah',
        );
        return;
      }

      if (type === 'offer_draw') {
        const room = conn.roomId ? rooms.get(conn.roomId) : undefined;
        if (!room || room.status !== 'active') return;
        const playerColor: PieceColor | null =
          room.white?.ws === ws ? 'w' : room.black?.ws === ws ? 'b' : null;
        if (!playerColor) return;
        room.drawOfferedBy = playerColor;
        const target = playerColor === 'w' ? room.black?.ws : room.white?.ws;
        sendJson(target, { type: 'draw_offered', by: playerColor });
        return;
      }

      if (type === 'respond_draw') {
        const room = conn.roomId ? rooms.get(conn.roomId) : undefined;
        if (!room || room.status !== 'active' || !room.drawOfferedBy) return;
        const accept = Boolean(msg.accept);
        if (accept) {
          finishRoom(room, 'draw', 'Seri — Kesepakatan Bersama');
        } else {
          const target =
            room.drawOfferedBy === 'w' ? room.white?.ws : room.black?.ws;
          room.drawOfferedBy = null;
          sendJson(target, { type: 'draw_declined' });
        }
        return;
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
      removeFromQueue(conn);

      if (conn.roomId) {
        const room = rooms.get(conn.roomId);
        if (room) {
          if (room.status === 'waiting') {
            cleanupRoom(room);
          } else if (room.status === 'active') {
            const leaver =
              room.white?.ws === ws
                ? room.white
                : room.black?.ws === ws
                  ? room.black
                  : null;
            if (leaver) {
              leaver.ws = null;
              const oppWs =
                leaver.color === 'w' ? room.black?.ws : room.white?.ws;
              sendJson(oppWs, { type: 'opponent_disconnected' });
              leaver.disconnectTimer = setTimeout(() => {
                if (room.status === 'active' && !leaver.ws) {
                  finishRoom(
                    room,
                    leaver.color === 'w' ? 'b' : 'w',
                    'Lawan Terputus',
                  );
                }
              }, 10000);
            }
          }
        }
      }
    });
  });

  const isProduction =
    process.env.NODE_ENV === 'production' ||
    Boolean(
      process.env.RAILWAY_ENVIRONMENT ||
        process.env.RAILWAY_PUBLIC_DOMAIN ||
        process.env.RENDER ||
        process.env.FLY_APP_NAME,
    );

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Catur Nusantara 3D server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
