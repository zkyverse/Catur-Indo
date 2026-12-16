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
