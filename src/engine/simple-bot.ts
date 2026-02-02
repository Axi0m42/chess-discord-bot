import { Chess } from 'chess.js';

/**
 * Simple bot engine for MVP
 * Uses basic move selection with preference for captures and center control
 *
 * TODO: Replace with Maia ONNX or Stockfish WASM for better play
 */

interface MoveScore {
  move: string;
  score: number;
}

// Piece values for simple evaluation
const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

/**
 * Get best move for current position
 * Simple heuristic-based selection (not actual engine strength)
 */
export function getBotMove(chess: Chess, targetElo: number): string {
  const moves = chess.moves({ verbose: true });

  if (moves.length === 0) {
    throw new Error('No legal moves available');
  }

  // Score each move
  const scoredMoves: MoveScore[] = moves.map(move => ({
    move: move.san,
    score: evaluateMove(chess, move, targetElo),
  }));

  // Sort by score (descending)
  scoredMoves.sort((a, b) => b.score - a.score);

  // Add randomness based on target ELO
  // Lower ELO = more randomness, higher ELO = more consistent
  const randomFactor = Math.max(0, (2000 - targetElo) / 1000);
  const topN = Math.max(1, Math.floor(scoredMoves.length * (0.1 + randomFactor * 0.3)));

  const candidates = scoredMoves.slice(0, topN);
  const selected = candidates[Math.floor(Math.random() * candidates.length)];

  return selected.move;
}

/**
 * Evaluate a move with simple heuristics
 */
function evaluateMove(
  chess: Chess,
  move: ReturnType<Chess['moves']>[0] extends string ? never : ReturnType<Chess['moves']>[0],
  targetElo: number
): number {
  let score = 0;

  // Captures are generally good
  if (move.captured) {
    score += PIECE_VALUES[move.captured] * 10;

    // MVV-LVA: capturing high value with low value is better
    const attackerValue = PIECE_VALUES[move.piece] || 1;
    score += (10 - attackerValue);
  }

  // Promotions are very good
  if (move.promotion) {
    score += PIECE_VALUES[move.promotion] * 10;
  }

  // Check is good
  if (move.san.includes('+')) {
    score += 5;
  }

  // Checkmate is best
  if (move.san.includes('#')) {
    score += 1000;
  }

  // Center control bonus
  const centerSquares = ['d4', 'd5', 'e4', 'e5'];
  if (centerSquares.includes(move.to)) {
    score += 2;
  }

  // Development bonus (moving pieces off back rank)
  const backRank = chess.turn() === 'w' ? '1' : '8';
  if (move.from.endsWith(backRank) && !move.to.endsWith(backRank)) {
    score += 1;
  }

  // Castling is usually good
  if (move.san === 'O-O' || move.san === 'O-O-O') {
    score += 3;
  }

  // Add small random factor
  score += Math.random() * 2;

  return score;
}

/**
 * For MVP: Simple random move from legal moves
 * Use this as ultimate fallback
 */
export function getRandomMove(chess: Chess): string {
  const moves = chess.moves();
  if (moves.length === 0) {
    throw new Error('No legal moves available');
  }
  return moves[Math.floor(Math.random() * moves.length)];
}
