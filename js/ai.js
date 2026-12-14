// Battle Chess 1988 AI Engine
// Minimax + Alpha-Beta Pruning + Quiescence Search + Piece-Square Tables + MVV-LVA Ordering

import { PIECE_VALUES, opposite } from './chess.js';

// Piece-Square Tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
const PST = {
  p: [
    [ 0,  0,  0,  0,  0,  0,  0,  0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [ 5,  5, 10, 25, 25, 10,  5,  5],
    [ 0,  0,  0, 20, 20,  0,  0,  0],
    [ 5, -5,-10,  0,  0,-10, -5,  5],
    [ 5, 10, 10,-20,-20, 10, 10,  5],
    [ 0,  0,  0,  0,  0,  0,  0,  0],
  ],
  n: [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,  0,  0,  0,  0,-20,-40],
    [-30,  0, 10, 15, 15, 10,  0,-30],
    [-30,  5, 15, 20, 20, 15,  5,-30],
    [-30,  0, 15, 20, 20, 15,  0,-30],
    [-30,  5, 10, 15, 15, 10,  5,-30],
    [-40,-20,  0,  5,  5,  0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50],
  ],
  b: [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5, 10, 10,  5,  0,-10],
    [-10,  5,  5, 10, 10,  5,  5,-10],
    [-10,  0, 10, 10, 10, 10,  0,-10],
    [-10, 10, 10, 10, 10, 10, 10,-10],
    [-10,  5,  0,  0,  0,  0,  5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20],
  ],
  r: [
    [ 0,  0,  0,  0,  0,  0,  0,  0],
    [ 5, 10, 10, 10, 10, 10, 10,  5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [ 0,  0,  0,  5,  5,  0,  0,  0],
  ],
  q: [
    [-20,-10,-10, -5, -5,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5,  5,  5,  5,  0,-10],
    [ -5,  0,  5,  5,  5,  5,  0, -5],
    [  0,  0,  5,  5,  5,  5,  0, -5],
    [-10,  5,  5,  5,  5,  5,  0,-10],
    [-10,  0,  5,  0,  0,  0,  0,-10],
    [-20,-10,-10, -5, -5,-10,-10,-20],
  ],
  k: [
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [ 20, 20,  0,  0,  0,  0, 20, 20],
    [ 20, 30, 10,  0,  0, 10, 30, 20],
  ],
};

function evaluate(game) {
  let score = 0;
  const board = game.board;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const val = PIECE_VALUES[p.type];
      const pstRow = p.color === 'w' ? r : 7 - r;
      const posBonus = PST[p.type][pstRow][c];
      if (p.color === 'w') score += val + posBonus;
      else score -= val + posBonus;
    }
  }
  return score;
}

function scoreMove(move) {
  let s = 0;
  if (move.captured) {
    s += 10 * PIECE_VALUES[move.captured.type] - PIECE_VALUES[move.piece.type];
  }
  if (move.promotion) {
    s += PIECE_VALUES[move.promotion];
  }
  if (move.castle) {
    s += 60;
  }
  return s;
}

export const AI_LEVELS = {
  squire: { label: 'Squire (Easy)', depth: 2, randomness: 45, quiescence: false },
  knight: { label: 'Knight (Classic 1988)', depth: 3, randomness: 14, quiescence: true },
  grandmaster: { label: 'Grandmaster (Hard)', depth: 4, randomness: 3, quiescence: true },
};

export function chooseAIMove(game, levelKey = 'knight') {
  const cfg = AI_LEVELS[levelKey] || AI_LEVELS.knight;
  const color = game.turn;
  const maximizing = color === 'w';
  const moves = game.getLegalMoves(color);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  moves.sort((a, b) => scoreMove(b) - scoreMove(a));

  const startTime = performance.now();
  const timeBudgetMs = levelKey === 'grandmaster' ? 1400 : 650;
  let nodes = 0;

  function quiesce(alpha, beta, isMax, qDepth) {
    nodes++;
    const standPat = evaluate(game);
    if (qDepth <= 0) return standPat;

    if (isMax) {
      if (standPat >= beta) return beta;
      if (standPat > alpha) alpha = standPat;
    } else {
      if (standPat <= alpha) return alpha;
      if (standPat < beta) beta = standPat;
    }

    const captures = game.getLegalMoves(game.turn).filter(m => m.captured || m.promotion);
    captures.sort((a, b) => scoreMove(b) - scoreMove(a));

    for (const m of captures) {
      game.makeMove(m, { computeNotation: false });
      const score = quiesce(alpha, beta, !isMax, qDepth - 1);
      game.undoMove();
      if (isMax) {
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      } else {
        if (score <= alpha) return alpha;
        if (score < beta) beta = score;
      }
    }
    return isMax ? alpha : beta;
  }

  function alphaBeta(depth, alpha, beta, isMax) {
    nodes++;
    if ((nodes & 1023) === 0 && performance.now() - startTime > timeBudgetMs) {
      return evaluate(game);
    }

    const legal = game.getLegalMoves(game.turn);
    if (legal.length === 0) {
      if (game.isInCheck(game.turn)) {
        // Mate score prefers quicker mates
        return isMax ? -100000 - depth * 100 : 100000 + depth * 100;
      }
      return 0; // stalemate
    }

    if ((game.positionCounts.get(game.positionKey()) || 0) >= 3 || game.halfMoveClock >= 100) {
      return 0;
    }

    if (depth === 0) {
      return cfg.quiescence ? quiesce(alpha, beta, isMax, 3) : evaluate(game);
    }

    legal.sort((a, b) => scoreMove(b) - scoreMove(a));

    if (isMax) {
      let best = -Infinity;
      for (const m of legal) {
        game.makeMove(m, { computeNotation: false });
        const val = alphaBeta(depth - 1, alpha, beta, false);
        game.undoMove();
        if (val > best) best = val;
        if (val > alpha) alpha = val;
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (const m of legal) {
        game.makeMove(m, { computeNotation: false });
        const val = alphaBeta(depth - 1, alpha, beta, true);
        game.undoMove();
        if (val < best) best = val;
        if (val < beta) beta = val;
        if (beta <= alpha) break;
      }
      return best;
    }
  }

  let bestScore = maximizing ? -Infinity : Infinity;
  let scored = [];

  for (const m of moves) {
    game.makeMove(m, { computeNotation: false });
    const score = alphaBeta(cfg.depth - 1, -Infinity, Infinity, !maximizing);
    game.undoMove();

    const jitter = (Math.random() - 0.5) * 2 * cfg.randomness;
    const noisy = score + jitter;
    scored.push({ move: m, score, noisy });

    if (maximizing ? noisy > bestScore : noisy < bestScore) {
      bestScore = noisy;
    }
  }

  scored.sort((a, b) => (maximizing ? b.noisy - a.noisy : a.noisy - b.noisy));
  return scored[0].move;
}
