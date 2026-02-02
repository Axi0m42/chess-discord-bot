import { Chess } from 'chess.js';

// Starting position FEN
export const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/**
 * Create a new chess game instance
 */
export function createGame(fen: string = STARTING_FEN): Chess {
  return new Chess(fen);
}

/**
 * Validate and make a move
 * Returns the move in SAN notation if valid, null otherwise
 */
export function makeMove(chess: Chess, move: string): string | null {
  try {
    const result = chess.move(move);
    return result ? result.san : null;
  } catch {
    return null;
  }
}

/**
 * Get all legal moves for current position
 */
export function getLegalMoves(chess: Chess): string[] {
  return chess.moves();
}

/**
 * Check if it's a specific color's turn
 */
export function isWhiteToMove(chess: Chess): boolean {
  return chess.turn() === 'w';
}

/**
 * Get game status
 */
export function getGameStatus(chess: Chess): {
  isOver: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  isDraw: boolean;
  isCheck: boolean;
  winner: 'white' | 'black' | null;
} {
  const isCheckmate = chess.isCheckmate();
  const isStalemate = chess.isStalemate();
  const isDraw = chess.isDraw();
  const isCheck = chess.isCheck();
  const isOver = chess.isGameOver();

  let winner: 'white' | 'black' | null = null;
  if (isCheckmate) {
    // The player who just moved won
    winner = chess.turn() === 'w' ? 'black' : 'white';
  }

  return { isOver, isCheckmate, isStalemate, isDraw, isCheck, winner };
}

/**
 * Get move number (full moves, not half-moves)
 */
export function getMoveNumber(chess: Chess): number {
  return chess.moveNumber();
}

/**
 * Get PGN string
 */
export function getPgn(chess: Chess): string {
  return chess.pgn();
}

/**
 * Suggest similar legal moves when user makes typo
 */
export function suggestMoves(chess: Chess, invalidMove: string): string[] {
  const legalMoves = chess.moves();
  const normalized = invalidMove.toLowerCase().replace(/[^a-z0-9]/g, '');

  return legalMoves.filter(move => {
    const normalizedMove = move.toLowerCase().replace(/[^a-z0-9]/g, '');
    // Check if moves share similar characters
    return normalizedMove.includes(normalized.slice(0, 2)) ||
           normalized.includes(normalizedMove.slice(0, 2));
  }).slice(0, 3);
}
