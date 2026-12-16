import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  RANK_TIERS,
  applyMatchOutcomeToProfile,
  calculateTrophyDelta,
  getRankForTrophies,
  getRankProgress,
  isCreatorEmail,
} from './rankSystem';
import {
  computeCapturedMaterial,
  coordsToSquare,
  getGameOverDescription,
  getLegalTargetsForSquare,
  isPromotionMove,
  squareToCoords,
} from './chessRules';
import { evaluateBoard, selectAIMove } from './chessAI';
import type { PlayerProfileData } from './types';

test('rankSystem assigns correct title per trophy threshold', () => {
  assert.equal(getRankForTrophies(0).title, 'Pion Perunggu');
  assert.equal(getRankForTrophies(199).title, 'Pion Perunggu');
  assert.equal(getRankForTrophies(200).title, 'Kuda Perak');
  assert.equal(getRankForTrophies(500).title, 'Benteng Emas');
  assert.equal(getRankForTrophies(900).title, 'Menteri Zamrud');
  assert.equal(getRankForTrophies(1400).title, 'Ratu Safir');
  assert.equal(getRankForTrophies(2000).title, 'Raja Berlian');
  assert.equal(getRankForTrophies(2800).title, 'Grandmaster Agung');
  assert.equal(RANK_TIERS.length, 7);
});

test('trophy deltas: win +30ish, loss drops (clamped >= 0), draw stays 0', () => {
  const winDelta = calculateTrophyDelta('win', 100, 100, 0);
  assert.ok(winDelta >= 30 && winDelta <= 36, `Expected +30..+36, got ${winDelta}`);

  const upsetWin = calculateTrophyDelta('win', 100, 700, 3);
  assert.ok(upsetWin >= 33 && upsetWin <= 36, `Expected upset bonus, got ${upsetWin}`);

  const lossDelta = calculateTrophyDelta('loss', 100, 100, 2);
  assert.ok(lossDelta < 0 && lossDelta >= -25, `Expected negative loss delta, got ${lossDelta}`);

  const zeroFloorLoss = calculateTrophyDelta('loss', 10, 100, 0);
  assert.equal(zeroFloorLoss, -10);

  const drawDelta = calculateTrophyDelta('draw', 450, 450, 2);
  assert.equal(drawDelta, 0);
});

test('applyMatchOutcomeToProfile promotes rank when crossing threshold', () => {
  const profile: PlayerProfileData = {
    uid: 'u1',
    displayName: 'Pemain',
    trophies: 185,
    bestTrophies: 185,
    wins: 6,
    losses: 1,
    draws: 0,
    winStreak: 2,
    rankId: 'pion-perunggu',
    rankTitle: 'Pion Perunggu',
    isPublic: true,
  };
  const aiPractice = applyMatchOutcomeToProfile(profile, 'win', 800, 'ai');
  assert.equal(aiPractice.trophyDelta, 0);
  assert.equal(aiPractice.updatedProfile.trophies, 185);
  assert.equal(aiPractice.promoted, false);

  const outcome = applyMatchOutcomeToProfile(profile, 'win', 200, 'online');
  assert.equal(outcome.promoted, true);
  assert.equal(outcome.newRank.title, 'Kuda Perak');
  assert.ok(outcome.updatedProfile.trophies >= 215);

  const progress = getRankProgress(outcome.updatedProfile.trophies);
  assert.equal(progress.current.title, 'Kuda Perak');
  assert.equal(progress.next?.title, 'Benteng Emas');
});

test('chessRules coordinate helpers & legal moves work accurately', () => {
  assert.deepEqual(squareToCoords('e4'), { file: 4, rank: 3 });
  assert.equal(coordsToSquare(4, 3), 'e4');

  const chess = new Chess();
  const pawnTargets = getLegalTargetsForSquare(chess, 'e2');
  assert.deepEqual(
    pawnTargets.map((t) => t.to).sort(),
    ['e3', 'e4'],
  );

  // Fool's mate checkmate detection
  chess.move('f3');
  chess.move('e5');
  chess.move('g4');
  chess.move('Qh4');
  const status = getGameOverDescription(chess);
  assert.equal(status.isOver, true);
  assert.equal(status.winner, 'b');
  assert.equal(status.reason, 'Skakmat!');
});

test('chessRules detects promotion and captured material', () => {
  const chess = new Chess('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  assert.equal(isPromotionMove(chess, 'a7', 'a8'), true);
  const material = computeCapturedMaterial(chess);
  assert.equal(material.advantageWhite, 1);
  assert.ok(material.capturedByWhite.includes('q'));
});

test('chessAI selects mate-in-1 and evaluates material properly', () => {
  const mateFen = '6k1/5ppp/8/8/8/5Q2/5PPP/6K1 w - - 0 1';
  const chess = new Chess(mateFen);
  const evalBefore = evaluateBoard(chess);
  assert.ok(evalBefore > 500);

  // Back-rank mate in 1: White Re8#
  const mateInOne = '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1';
  const move = selectAIMove(mateInOne, 'mahir', () => 0.5);
  assert.ok(move !== null);
  const testChess = new Chess(mateInOne);
  testChess.move(move);
  assert.equal(testChess.isCheckmate(), true);
});

test('isCreatorEmail strictly recognizes creator Gmail case-insensitively', () => {
  assert.equal(isCreatorEmail('pandurizky377@gmail.com'), true);
  assert.equal(isCreatorEmail(' PanduRizky377@gmail.com '), true);
  assert.equal(isCreatorEmail('other@gmail.com'), false);
  assert.equal(isCreatorEmail(null), false);
});

test('chessAI plays varied classical openings instead of static knight template', () => {
  const afterE4 = new Chess();
  afterE4.move('e4');
  const fen = afterE4.fen();

  const replyLow = selectAIMove(fen, 'grandmaster', () => 0.1);
  const replyMid = selectAIMove(fen, 'grandmaster', () => 0.45);
  const replyHigh = selectAIMove(fen, 'grandmaster', () => 0.7);

  assert.ok(replyLow && replyMid && replyHigh);
  assert.equal(replyLow.to, 'c5');
  assert.equal(replyMid.to, 'e5');
  assert.equal(replyHigh.to, 'e6');
});

test('Master AI (grandmaster) finds mate-in-2 combination', () => {
  // Mate in 2 for White: 1. Qxf7+ Kxf7 (or Kh8) -> 1. Qxf7+ Kh8 2. Qf8# / 1... Kxf7 (defended by Bc4 -> checkmate!)
  // Simpler forced mate-in-2: White Qa6, Rc1, Black Ka8, pawns a7/b7 -> 1. Qc6! bxc6 2. Rxc6 (no, let's use classic Legal/Anastasia/back-rank mate in 2)
  // Classic mate in 2: Black King g8, pawns f7/g7/h7 blocked? No: 1. Qg6+ Kh8 2. Qg7# with White Pawn on f6 (protected? Wait: White Queen g3, White Pawn f6, White King g1, Black King g8, Black Rook a8, Black pawns a7,b7,h7 -> 1. Qg7# is mate-in-1! Make it 1. Qh4 then 2. Qh7# or 1. Qa8+ Re8 2. Rxe8#)
  // White: Qa4, Re1, Kg1; Black: Kg8, Re8, pawns f7,g7,h7 -> 1. Rxe8# is mate in 1.
  // Forced mate-in-2: White Qa4, Re1, Rd1, Kg1; Black Kg8, Re8, Rf8, pawns f7,g7,h7 -> 1. Qxe8 Rxe8 2. Rxe8# !
  const mateInTwoFen = '4rrk1/5ppp/8/8/Q7/8/5PPP/3RR1K1 w - - 0 1';
  const mv = selectAIMove(mateInTwoFen, 'grandmaster', () => 0.5);
  assert.ok(mv !== null);
  assert.equal(mv.to, 'e8');

  const sim = new Chess(mateInTwoFen);
  sim.move(mv);
  // Black must recapture on e8
  sim.move('Rxe8');
  const matingMove = selectAIMove(sim.fen(), 'grandmaster', () => 0.5);
  assert.ok(matingMove !== null);
  sim.move(matingMove);
  assert.equal(sim.isCheckmate(), true);
});

test('Master AI (grandmaster) captures hanging queen and wins tactical material', () => {
  // White Queen on d5 is completely undefended; Black to move must take it (Nxd5 or Qxd5)
  const hangingQueenFen = 'r1bqk2r/pppp1ppp/2n2n2/3Q4/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 5';
  const mv = selectAIMove(hangingQueenFen, 'grandmaster', () => 0.5);
  assert.ok(mv !== null);
  assert.equal(mv.to, 'd5');
});
