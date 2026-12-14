#!/usr/bin/env node
// Automated verification for Battle Chess 1988 Chess Engine & AI

import assert from 'node:assert/strict';
import { ChessGame } from '../js/chess.js';
import { chooseAIMove } from '../js/ai.js';

function perft(game, depth) {
  if (depth === 0) return 1;
  const moves = game.getLegalMoves(game.turn);
  if (depth === 1) return moves.length;
  let nodes = 0;
  for (const m of moves) {
    game.makeMove(m, { computeNotation: false });
    nodes += perft(game, depth - 1);
    game.undoMove();
  }
  return nodes;
}

// 1. Standard Chess Perft depths 1, 2, 3 (must match exact canonical chess numbers: 20, 400, 8902)
const g = new ChessGame();
assert.equal(perft(g, 1), 20, 'Perft(1) must be 20');
assert.equal(perft(g, 2), 400, 'Perft(2) must be 400');
assert.equal(perft(g, 3), 8902, 'Perft(3) must be 8902');
assert.equal(g.history.length, 0, 'Board history cleanly restored after perft');
console.log('✓ Perft(1..3) exact match: 20, 400, 8902');

// 2. Fool's Mate checkmate + SAN notation test
const g2 = new ChessGame();
const play = (fr, fc, tr, tc) => {
  const m = g2.getLegalMovesFrom(fr, fc).find(x => x.to.r === tr && x.to.c === tc);
  assert.ok(m, `Expected legal move (${fr},${fc})->(${tr},${tc})`);
  return g2.makeMove(m);
};
play(6, 5, 5, 5); // f3
play(1, 4, 3, 4); // e5
play(6, 6, 4, 6); // g4
const mateSnap = play(0, 3, 4, 7); // Qh4#
assert.equal(mateSnap.san, 'Qh4#', 'Expected Qh4# SAN');
assert.equal(g2.getStatus().state, 'checkmate', 'Expected checkmate');
assert.equal(g2.getStatus().winner, 'b', 'Black wins Fool\'s Mate');
g2.undoMove();
assert.equal(g2.getStatus().state, 'playing', 'Undo restores playing state');
console.log('✓ Checkmate, SAN notation & Undo verified');

// 3. En Passant test
const g3 = new ChessGame();
const mv = (game, fr, fc, tr, tc) => {
  const m = game.getLegalMovesFrom(fr, fc).find(x => x.to.r === tr && x.to.c === tc);
  assert.ok(m, `Move (${fr},${fc})->(${tr},${tc}) not legal`);
  return game.makeMove(m);
};
mv(g3, 6, 4, 4, 4); // e4
mv(g3, 1, 0, 2, 0); // a6
mv(g3, 4, 4, 3, 4); // e5
mv(g3, 1, 3, 3, 3); // d5 (double push)
const ep = g3.getLegalMovesFrom(3, 4).find(m => m.enPassant && m.to.r === 2 && m.to.c === 3);
assert.ok(ep, 'En passant capture must be legal');
g3.makeMove(ep);
assert.equal(g3.board[3][3], null, 'Captured en passant pawn removed');
assert.equal(g3.board[2][3]?.type, 'p', 'Capturing pawn landed on d6');
g3.undoMove();
assert.equal(g3.board[3][3]?.color, 'b', 'Undo restores en passant pawn');
console.log('✓ En passant capture & undo verified');

// 4. Castling test
const g4 = new ChessGame();
mv(g4, 6, 4, 4, 4); // e4
mv(g4, 1, 4, 3, 4); // e5
mv(g4, 7, 6, 5, 5); // Nf3
mv(g4, 0, 1, 2, 2); // Nc6
mv(g4, 7, 5, 4, 2); // Bc4
mv(g4, 0, 6, 2, 5); // Nf6
const castleK = g4.getLegalMovesFrom(7, 4).find(m => m.castle === 'K');
assert.ok(castleK, 'Kingside castling must be legal');
const cSnap = g4.makeMove(castleK);
assert.equal(cSnap.san, 'O-O', 'Castling SAN must be O-O');
assert.equal(g4.board[7][6]?.type, 'k');
assert.equal(g4.board[7][5]?.type, 'r');
g4.undoMove();
assert.equal(g4.board[7][4]?.type, 'k');
assert.equal(g4.board[7][7]?.type, 'r');
console.log('✓ Kingside castling & undo verified');

// 5. AI move generation across all 3 difficulties
const g5 = new ChessGame();
for (const lvl of ['squire', 'knight', 'grandmaster']) {
  const m = chooseAIMove(g5, lvl);
  assert.ok(m, `AI (${lvl}) must return a legal move`);
  g5.makeMove(m);
}
console.log('✓ AI engine verified on squire, knight, and grandmaster levels');
console.log('ALL TESTS PASSED!');
