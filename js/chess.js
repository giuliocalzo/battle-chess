// Complete legal Chess engine for Battle Chess 1988
// Row 0 = Rank 8 (Black back rank), Row 7 = Rank 1 (White back rank)
// Col 0 = File 'a', Col 7 = File 'h'

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export const PIECE_NAMES = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

export const PIECE_VALUES = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

export function sqName(r, c) {
  return FILES[c] + RANKS[r];
}

export function opposite(color) {
  return color === 'w' ? 'b' : 'w';
}

export function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export class ChessGame {
  constructor() {
    this.reset();
  }

  reset() {
    this.board = Array.from({ length: 8 }, () => Array(8).fill(null));
    let nextId = 1;
    const mk = (color, type) => ({ color, type, id: `${color}_${type}_${nextId++}` });

    const backRank = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
    for (let c = 0; c < 8; c++) {
      this.board[0][c] = mk('b', backRank[c]);
      this.board[1][c] = mk('b', 'p');
      this.board[6][c] = mk('w', 'p');
      this.board[7][c] = mk('w', backRank[c]);
    }

    this.turn = 'w';
    this.castling = { wK: true, wQ: true, bK: true, bQ: true };
    this.enPassant = null; // { r, c }
    this.halfMoveClock = 0;
    this.fullMoveNumber = 1;
    this.history = [];
    this.captured = { w: [], b: [] }; // captured[color] = pieces captured BY color
    this.positionCounts = new Map();
    this._recordPosition();
    this._legalCache = null;
  }

  cloneBoard(board = this.board) {
    return board.map(row => row.map(cell => (cell ? { ...cell } : null)));
  }

  positionKey() {
    let s = '';
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = this.board[r][c];
        s += p ? (p.color === 'w' ? p.type.toUpperCase() : p.type) : '.';
      }
    }
    s += ` ${this.turn} `;
    s += (this.castling.wK ? 'K' : '') + (this.castling.wQ ? 'Q' : '') +
         (this.castling.bK ? 'k' : '') + (this.castling.bQ ? 'q' : '') || '-';
    s += ' ' + (this.enPassant ? sqName(this.enPassant.r, this.enPassant.c) : '-');
    return s;
  }

  _recordPosition() {
    const key = this.positionKey();
    this.positionCounts.set(key, (this.positionCounts.get(key) || 0) + 1);
  }

  _unrecordPosition() {
    const key = this.positionKey();
    const n = (this.positionCounts.get(key) || 1) - 1;
    if (n <= 0) this.positionCounts.delete(key);
    else this.positionCounts.set(key, n);
  }

  findKing(color, board = this.board) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.color === color && p.type === 'k') return { r, c };
      }
    }
    return null;
  }

  isSquareAttacked(r, c, byColor, board = this.board) {
    // Pawn attacks
    const pawnDir = byColor === 'w' ? 1 : -1; // attacker sits at r + pawnDir
    const pr = r + pawnDir;
    if (inBounds(pr, c - 1)) {
      const p = board[pr][c - 1];
      if (p && p.color === byColor && p.type === 'p') return true;
    }
    if (inBounds(pr, c + 1)) {
      const p = board[pr][c + 1];
      if (p && p.color === byColor && p.type === 'p') return true;
    }

    // Knight attacks
    const knOffsets = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (const [dr, dc] of knOffsets) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p && p.color === byColor && p.type === 'n') return true;
      }
    }

    // King attacks
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr, nc = c + dc;
        if (inBounds(nr, nc)) {
          const p = board[nr][nc];
          if (p && p.color === byColor && p.type === 'k') return true;
        }
      }
    }

    // Orthogonal sliders (Rook / Queen)
    const orth = [[-1,0],[1,0],[0,-1],[0,1]];
    for (const [dr, dc] of orth) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
          break;
        }
        nr += dr; nc += dc;
      }
    }

    // Diagonal sliders (Bishop / Queen)
    const diag = [[-1,-1],[-1,1],[1,-1],[1,1]];
    for (const [dr, dc] of diag) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
          break;
        }
        nr += dr; nc += dc;
      }
    }

    return false;
  }

  isInCheck(color = this.turn, board = this.board) {
    const k = this.findKing(color, board);
    if (!k) return false;
    return this.isSquareAttacked(k.r, k.c, opposite(color), board);
  }

  _pseudoMovesForSquare(r, c) {
    const piece = this.board[r][c];
    if (!piece) return [];
    const { color, type } = piece;
    const enemy = opposite(color);
    const moves = [];

    const add = (tr, tc, extra = {}) => {
      const target = this.board[tr][tc];
      moves.push({
        from: { r, c },
        to: { r: tr, c: tc },
        piece: { ...piece },
        captured: extra.enPassant ? { ...this.board[r][tc] } : (target ? { ...target } : null),
        ...extra,
      });
    };

    if (type === 'p') {
      const dir = color === 'w' ? -1 : 1;
      const startRow = color === 'w' ? 6 : 1;
      const promoRow = color === 'w' ? 0 : 7;

      const push = (tr, tc, extra = {}) => {
        if (tr === promoRow) {
          for (const promo of ['q', 'r', 'b', 'n']) {
            add(tr, tc, { ...extra, promotion: promo });
          }
        } else {
          add(tr, tc, extra);
        }
      };

      // Single push
      const r1 = r + dir;
      if (inBounds(r1, c) && !this.board[r1][c]) {
        push(r1, c);
        // Double push
        const r2 = r + 2 * dir;
        if (r === startRow && !this.board[r2][c]) {
          add(r2, c, { doublePush: true });
        }
      }

      // Captures & En Passant
      for (const dc of [-1, 1]) {
        const tc = c + dc;
        if (!inBounds(r1, tc)) continue;
        const target = this.board[r1][tc];
        if (target && target.color === enemy) {
          push(r1, tc);
        } else if (this.enPassant && this.enPassant.r === r1 && this.enPassant.c === tc) {
          const epPawn = this.board[r][tc];
          if (epPawn && epPawn.color === enemy && epPawn.type === 'p') {
            add(r1, tc, { enPassant: true, epCaptureSq: { r, c: tc } });
          }
        }
      }
    } else if (type === 'n') {
      const offsets = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
      for (const [dr, dc] of offsets) {
        const nr = r + dr, nc = c + dc;
        if (inBounds(nr, nc)) {
          const t = this.board[nr][nc];
          if (!t || t.color === enemy) add(nr, nc);
        }
      }
    } else if (type === 'b' || type === 'r' || type === 'q') {
      const dirs = [];
      if (type === 'b' || type === 'q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
      if (type === 'r' || type === 'q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
      for (const [dr, dc] of dirs) {
        let nr = r + dr, nc = c + dc;
        while (inBounds(nr, nc)) {
          const t = this.board[nr][nc];
          if (!t) {
            add(nr, nc);
          } else {
            if (t.color === enemy) add(nr, nc);
            break;
          }
          nr += dr; nc += dc;
        }
      }
    } else if (type === 'k') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (inBounds(nr, nc)) {
            const t = this.board[nr][nc];
            if (!t || t.color === enemy) add(nr, nc);
          }
        }
      }

      // Castling
      const homeRow = color === 'w' ? 7 : 0;
      if (r === homeRow && c === 4 && !this.isSquareAttacked(homeRow, 4, enemy)) {
        const canK = color === 'w' ? this.castling.wK : this.castling.bK;
        const canQ = color === 'w' ? this.castling.wQ : this.castling.bQ;

        if (canK && !this.board[homeRow][5] && !this.board[homeRow][6]) {
          const rook = this.board[homeRow][7];
          if (rook && rook.color === color && rook.type === 'r' &&
              !this.isSquareAttacked(homeRow, 5, enemy) &&
              !this.isSquareAttacked(homeRow, 6, enemy)) {
            add(homeRow, 6, { castle: 'K', rookFrom: { r: homeRow, c: 7 }, rookTo: { r: homeRow, c: 5 } });
          }
        }
        if (canQ && !this.board[homeRow][3] && !this.board[homeRow][2] && !this.board[homeRow][1]) {
          const rook = this.board[homeRow][0];
          if (rook && rook.color === color && rook.type === 'r' &&
              !this.isSquareAttacked(homeRow, 3, enemy) &&
              !this.isSquareAttacked(homeRow, 2, enemy)) {
            add(homeRow, 2, { castle: 'Q', rookFrom: { r: homeRow, c: 0 }, rookTo: { r: homeRow, c: 3 } });
          }
        }
      }
    }

    return moves;
  }

  _leavesKingInCheck(move) {
    const color = move.piece.color;
    // Fast in-place apply & revert on this.board
    const { from, to } = move;
    const savedFrom = this.board[from.r][from.c];
    const savedTo = this.board[to.r][to.c];
    let savedEp = null;
    let savedRook = null;

    this.board[from.r][from.c] = null;
    this.board[to.r][to.c] = move.promotion
      ? { ...savedFrom, type: move.promotion }
      : savedFrom;

    if (move.enPassant) {
      savedEp = this.board[move.epCaptureSq.r][move.epCaptureSq.c];
      this.board[move.epCaptureSq.r][move.epCaptureSq.c] = null;
    }
    if (move.castle) {
      savedRook = this.board[move.rookFrom.r][move.rookFrom.c];
      this.board[move.rookFrom.r][move.rookFrom.c] = null;
      this.board[move.rookTo.r][move.rookTo.c] = savedRook;
    }

    const inCheck = this.isInCheck(color);

    // Revert
    this.board[from.r][from.c] = savedFrom;
    this.board[to.r][to.c] = savedTo;
    if (move.enPassant) {
      this.board[move.epCaptureSq.r][move.epCaptureSq.c] = savedEp;
    }
    if (move.castle) {
      this.board[move.rookFrom.r][move.rookFrom.c] = savedRook;
      this.board[move.rookTo.r][move.rookTo.c] = null;
    }
    return inCheck;
  }

  getLegalMoves(color = this.turn) {
    if (color === this.turn && this._legalCache) return this._legalCache;
    const all = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = this.board[r][c];
        if (p && p.color === color) {
          for (const m of this._pseudoMovesForSquare(r, c)) {
            if (!this._leavesKingInCheck(m)) all.push(m);
          }
        }
      }
    }
    if (color === this.turn) this._legalCache = all;
    return all;
  }

  getLegalMovesFrom(r, c) {
    const p = this.board[r][c];
    if (!p || p.color !== this.turn) return [];
    return this.getLegalMoves(this.turn).filter(m => m.from.r === r && m.from.c === c);
  }

  _computeSAN(move, allLegal) {
    if (move.castle === 'K') return 'O-O';
    if (move.castle === 'Q') return 'O-O-O';

    let san = '';
    const { piece, from, to, captured, promotion } = move;
    if (piece.type !== 'p') {
      san += piece.type.toUpperCase();
      const ambiguous = allLegal.filter(
        m => m.piece.type === piece.type &&
             m.to.r === to.r && m.to.c === to.c &&
             (m.from.r !== from.r || m.from.c !== from.c)
      );
      if (ambiguous.length > 0) {
        const sameFile = ambiguous.some(m => m.from.c === from.c);
        const sameRank = ambiguous.some(m => m.from.r === from.r);
        if (!sameFile) san += FILES[from.c];
        else if (!sameRank) san += RANKS[from.r];
        else san += sqName(from.r, from.c);
      }
    } else if (captured) {
      san += FILES[from.c];
    }

    if (captured) san += 'x';
    san += sqName(to.r, to.c);
    if (promotion) san += '=' + promotion.toUpperCase();
    return san;
  }

  makeMove(move, { computeNotation = true } = {}) {
    const legalBefore = computeNotation ? this.getLegalMoves(this.turn) : null;
    const baseSan = computeNotation ? this._computeSAN(move, legalBefore) : '';

    const snapshot = {
      castling: { ...this.castling },
      enPassant: this.enPassant ? { ...this.enPassant } : null,
      halfMoveClock: this.halfMoveClock,
      fullMoveNumber: this.fullMoveNumber,
      turn: this.turn,
      movedPiece: { ...this.board[move.from.r][move.from.c] },
      capturedPiece: move.captured ? { ...move.captured } : null,
      move: { ...move },
      san: baseSan,
    };

    const moving = this.board[move.from.r][move.from.c];
    this.board[move.from.r][move.from.c] = null;

    if (move.enPassant) {
      this.board[move.epCaptureSq.r][move.epCaptureSq.c] = null;
    }

    if (move.castle) {
      const rook = this.board[move.rookFrom.r][move.rookFrom.c];
      this.board[move.rookFrom.r][move.rookFrom.c] = null;
      this.board[move.rookTo.r][move.rookTo.c] = rook;
    }

    this.board[move.to.r][move.to.c] = move.promotion
      ? { ...moving, type: move.promotion }
      : moving;

    // Update castling rights
    if (moving.type === 'k') {
      if (moving.color === 'w') { this.castling.wK = false; this.castling.wQ = false; }
      else { this.castling.bK = false; this.castling.bQ = false; }
    }
    if (moving.type === 'r') {
      if (move.from.r === 7 && move.from.c === 0) this.castling.wQ = false;
      if (move.from.r === 7 && move.from.c === 7) this.castling.wK = false;
      if (move.from.r === 0 && move.from.c === 0) this.castling.bQ = false;
      if (move.from.r === 0 && move.from.c === 7) this.castling.bK = false;
    }
    // If rook captured on its home square
    if (move.to.r === 7 && move.to.c === 0) this.castling.wQ = false;
    if (move.to.r === 7 && move.to.c === 7) this.castling.wK = false;
    if (move.to.r === 0 && move.to.c === 0) this.castling.bQ = false;
    if (move.to.r === 0 && move.to.c === 7) this.castling.bK = false;

    // En passant square
    if (move.doublePush) {
      this.enPassant = { r: (move.from.r + move.to.r) / 2, c: move.from.c };
    } else {
      this.enPassant = null;
    }

    // Half-move clock & full-move number
    if (moving.type === 'p' || move.captured) {
      this.halfMoveClock = 0;
    } else {
      this.halfMoveClock++;
    }
    if (this.turn === 'b') this.fullMoveNumber++;

    if (move.captured) {
      this.captured[moving.color].push({ ...move.captured });
    }

    this.turn = opposite(this.turn);
    this._legalCache = null;
    this._recordPosition();

    if (computeNotation) {
      const nextLegal = this.getLegalMoves(this.turn);
      const inCheck = this.isInCheck(this.turn);
      if (inCheck && nextLegal.length === 0) snapshot.san += '#';
      else if (inCheck) snapshot.san += '+';
    }

    this.history.push(snapshot);
    return snapshot;
  }

  undoMove() {
    if (this.history.length === 0) return null;
    this._unrecordPosition();
    const snap = this.history.pop();
    const { move, movedPiece, capturedPiece } = snap;

    this.turn = snap.turn;
    this.castling = { ...snap.castling };
    this.enPassant = snap.enPassant ? { ...snap.enPassant } : null;
    this.halfMoveClock = snap.halfMoveClock;
    this.fullMoveNumber = snap.fullMoveNumber;

    // Put moving piece back (restoring pre-promotion type)
    this.board[move.from.r][move.from.c] = { ...movedPiece };
    this.board[move.to.r][move.to.c] = null;

    if (move.enPassant) {
      this.board[move.epCaptureSq.r][move.epCaptureSq.c] = { ...capturedPiece };
    } else if (capturedPiece) {
      this.board[move.to.r][move.to.c] = { ...capturedPiece };
    }

    if (move.castle) {
      const rook = this.board[move.rookTo.r][move.rookTo.c];
      this.board[move.rookTo.r][move.rookTo.c] = null;
      this.board[move.rookFrom.r][move.rookFrom.c] = rook;
    }

    if (capturedPiece) {
      this.captured[movedPiece.color].pop();
    }

    this._legalCache = null;
    return snap;
  }

  isInsufficientMaterial() {
    const pieces = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = this.board[r][c];
        if (p && p.type !== 'k') pieces.push({ ...p, sqColor: (r + c) % 2 });
      }
    }
    if (pieces.length === 0) return true; // K vs K
    if (pieces.length === 1 && (pieces[0].type === 'n' || pieces[0].type === 'b')) return true;
    if (pieces.length === 2 &&
        pieces[0].type === 'b' && pieces[1].type === 'b' &&
        pieces[0].color !== pieces[1].color &&
        pieces[0].sqColor === pieces[1].sqColor) {
      return true;
    }
    return false;
  }

  getStatus() {
    const legal = this.getLegalMoves(this.turn);
    const inCheck = this.isInCheck(this.turn);
    if (legal.length === 0) {
      if (inCheck) {
        return { state: 'checkmate', winner: opposite(this.turn), message: `CHECKMATE! ${opposite(this.turn) === 'w' ? 'White' : 'Black'} wins!` };
      }
      return { state: 'stalemate', winner: null, message: 'STALEMATE! Draw.' };
    }
    if (this.halfMoveClock >= 100) {
      return { state: 'draw_50', winner: null, message: 'DRAW by 50-move rule.' };
    }
    if ((this.positionCounts.get(this.positionKey()) || 0) >= 3) {
      return { state: 'draw_repetition', winner: null, message: 'DRAW by threefold repetition.' };
    }
    if (this.isInsufficientMaterial()) {
      return { state: 'draw_insufficient', winner: null, message: 'DRAW by insufficient material.' };
    }
    if (inCheck) {
      return { state: 'check', winner: null, message: `${this.turn === 'w' ? 'White' : 'Black'} King is in CHECK!` };
    }
    return { state: 'playing', winner: null, message: `${this.turn === 'w' ? 'White' : 'Black'} to move` };
  }

  toPGN() {
    const parts = [];
    for (let i = 0; i < this.history.length; i++) {
      if (i % 2 === 0) parts.push(`${Math.floor(i / 2) + 1}.`);
      parts.push(this.history[i].san);
    }
    return parts.join(' ');
  }
}
