/**
 * Discord message components (buttons, action rows)
 * All text in German - kindgerecht (kid-friendly)
 */

import { Chess, Square } from 'chess.js';
import { createGame } from '../engine/board';

/**
 * Discord button interface
 */
export interface DiscordButton {
  type: 2;
  style: 1 | 2 | 3 | 4 | 5;
  label: string;
  custom_id?: string;
  emoji?: { name: string; id?: string };
  disabled?: boolean;
  url?: string; // Only for style 5 (LINK)
}

/**
 * Discord action row interface
 */
export interface ActionRow {
  type: 1;
  components: DiscordButton[];
}

/**
 * Button styles
 */
export const ButtonStyle = {
  PRIMARY: 1,    // Blurple
  SECONDARY: 2,  // Grey
  SUCCESS: 3,    // Green
  DANGER: 4,     // Red
  LINK: 5,       // Grey with link icon
} as const;

/**
 * Chess piece Unicode symbols
 */
export const PIECE_EMOJIS: Record<string, string> = {
  K: '\u2654', // White King
  Q: '\u2655', // White Queen
  R: '\u2656', // White Rook
  B: '\u2657', // White Bishop
  N: '\u2658', // White Knight
  P: '\u2659', // White Pawn
  k: '\u265a', // Black King
  q: '\u265b', // Black Queen
  r: '\u265c', // Black Rook
  b: '\u265d', // Black Bishop
  n: '\u265e', // Black Knight
  p: '\u265f', // Black Pawn
};

/**
 * Piece names in German (kindgerecht - kid-friendly)
 */
export const PIECE_NAMES_DE: Record<string, string> = {
  K: 'Koenig',
  Q: 'Dame',
  R: 'Turm',
  B: 'Laeufer',
  N: 'Springer',
  P: 'Bauer',
  k: 'Koenig',
  q: 'Dame',
  r: 'Turm',
  b: 'Laeufer',
  n: 'Springer',
  p: 'Bauer',
};

/**
 * File letters for square formatting
 */
const FILE_NAMES: Record<string, string> = {
  a: 'A',
  b: 'B',
  c: 'C',
  d: 'D',
  e: 'E',
  f: 'F',
  g: 'G',
  h: 'H',
};

/**
 * Get piece at a specific square
 */
function getPieceAtSquare(chess: Chess, square: string): { type: string; color: 'w' | 'b' } | null {
  try {
    const piece = chess.get(square as Square);
    return piece || null;
  } catch {
    return null;
  }
}

/**
 * Get all squares with pieces that have legal moves for a given color
 * Returns an array of squares that have pieces which can legally move
 */
export function getMovablePieces(fen: string, color: 'white' | 'black'): string[] {
  const chess = createGame(fen);

  // Verify it's this color's turn
  const isWhiteTurn = chess.turn() === 'w';
  const isCorrectTurn = (color === 'white') === isWhiteTurn;

  if (!isCorrectTurn) {
    return [];
  }

  const movablePieces: Set<string> = new Set();
  const moves = chess.moves({ verbose: true });

  for (const move of moves) {
    movablePieces.add(move.from);
  }

  return Array.from(movablePieces).sort();
}

/**
 * Get legal destination squares for a piece on a given square
 * Returns an array of squares the piece can legally move to
 */
export function getLegalMovesForPiece(fen: string, square: string): string[] {
  const chess = createGame(fen);

  try {
    const moves = chess.moves({ square: square as Square, verbose: true });
    return moves.map(move => move.to);
  } catch {
    return [];
  }
}

/**
 * Format a square for human-readable display
 * Example: "e4" -> "E4"
 */
export function formatSquareLabel(square: string): string {
  if (square.length !== 2) return square.toUpperCase();

  const file = square[0].toLowerCase();
  const rank = square[1];

  return `${FILE_NAMES[file] || file.toUpperCase()}${rank}`;
}

/**
 * Check if a move is a pawn promotion
 */
function isPromotionMove(chess: Chess, fromSquare: string, toSquare: string): boolean {
  const piece = getPieceAtSquare(chess, fromSquare);

  if (!piece || piece.type !== 'p') {
    return false;
  }

  // White pawn promoting (reaching rank 8)
  if (piece.color === 'w' && toSquare[1] === '8') {
    return true;
  }

  // Black pawn promoting (reaching rank 1)
  if (piece.color === 'b' && toSquare[1] === '1') {
    return true;
  }

  return false;
}

/**
 * Create piece selection buttons for all movable pieces
 * Shows buttons for each piece that can make a legal move
 */
export function createPieceSelectionButtons(
  fen: string,
  playerColor: 'white' | 'black'
): ActionRow[] {
  const chess = createGame(fen);
  const movableSquares = getMovablePieces(fen, playerColor);

  if (movableSquares.length === 0) {
    return [];
  }

  // Group pieces by type for organized display
  const pieceGroups: Map<string, string[]> = new Map();

  for (const square of movableSquares) {
    const piece = getPieceAtSquare(chess, square);
    if (piece) {
      const pieceKey = piece.type.toUpperCase();
      const group = pieceGroups.get(pieceKey) || [];
      group.push(square);
      pieceGroups.set(pieceKey, group);
    }
  }

  const rows: ActionRow[] = [];
  let currentRow: DiscordButton[] = [];

  // Order: King, Queen, Rook, Bishop, Knight, Pawn
  const pieceOrder = ['K', 'Q', 'R', 'B', 'N', 'P'];

  for (const pieceType of pieceOrder) {
    const squares = pieceGroups.get(pieceType);
    if (!squares) continue;

    for (const square of squares) {
      const piece = getPieceAtSquare(chess, square);
      if (!piece) continue;

      // Use correct emoji based on player color
      const pieceChar = playerColor === 'white' ? piece.type.toUpperCase() : piece.type.toLowerCase();
      const pieceSymbol = PIECE_EMOJIS[pieceChar];
      const pieceName = PIECE_NAMES_DE[pieceChar];

      // Note: Discord buttons don't accept Unicode chess symbols as emojis
      // We include the symbol in the label instead
      const button: DiscordButton = {
        type: 2,
        style: ButtonStyle.PRIMARY as 1 | 2 | 3 | 4 | 5,
        label: `${pieceSymbol} ${pieceName} ${formatSquareLabel(square)}`,
        custom_id: `select_piece:${square}`,
      };

      currentRow.push(button);

      // Discord allows max 5 buttons per row
      if (currentRow.length === 5) {
        rows.push({ type: 1, components: currentRow });
        currentRow = [];
      }
    }
  }

  // Add remaining buttons to a final row
  if (currentRow.length > 0) {
    rows.push({ type: 1, components: currentRow });
  }

  // Discord allows max 5 rows per message
  return rows.slice(0, 5);
}

/**
 * Create destination square buttons for a selected piece
 * Shows all legal destination squares for the piece
 */
export function createDestinationButtons(
  fen: string,
  fromSquare: string
): ActionRow[] {
  const chess = createGame(fen);
  const destinations = getLegalMovesForPiece(fen, fromSquare);

  if (destinations.length === 0) {
    return [];
  }

  const rows: ActionRow[] = [];
  let currentRow: DiscordButton[] = [];

  // Sort destinations by file then rank for consistent ordering
  const sortedDestinations = destinations.sort((a, b) => {
    if (a[0] !== b[0]) return a[0].localeCompare(b[0]);
    return a[1].localeCompare(b[1]);
  });

  for (const dest of sortedDestinations) {
    const targetPiece = getPieceAtSquare(chess, dest);
    const isCapture = targetPiece !== null;
    const isPromotion = isPromotionMove(chess, fromSquare, dest);

    let label = formatSquareLabel(dest);
    let style: 1 | 2 | 3 | 4 | 5 = ButtonStyle.SECONDARY as 2;

    if (isCapture) {
      const targetChar = targetPiece.color === 'w'
        ? targetPiece.type.toUpperCase()
        : targetPiece.type.toLowerCase();
      const targetName = PIECE_NAMES_DE[targetChar];
      label = `${label} (${targetName})`;
      style = ButtonStyle.DANGER as 4; // Red for captures
    }

    if (isPromotion) {
      // Promotion moves go to a separate selection screen
      const button: DiscordButton = {
        type: 2,
        style: ButtonStyle.SUCCESS as 3,
        label: `${label} (Umwandlung)`,
        custom_id: `select_promotion:${fromSquare}:${dest}`,
      };
      currentRow.push(button);
    } else {
      const button: DiscordButton = {
        type: 2,
        style,
        label,
        custom_id: `move:${fromSquare}:${dest}`,
      };
      currentRow.push(button);
    }

    if (currentRow.length === 5) {
      rows.push({ type: 1, components: currentRow });
      currentRow = [];
    }
  }

  if (currentRow.length > 0) {
    rows.push({ type: 1, components: currentRow });
  }

  // Add a "back" button row to return to piece selection
  const backRow: ActionRow = {
    type: 1,
    components: [
      {
        type: 2,
        style: ButtonStyle.SECONDARY as 2,
        label: '← Zurueck',
        custom_id: 'back_to_pieces',
      },
    ],
  };

  // Ensure we don't exceed 5 rows including the back button
  const contentRows = rows.slice(0, 4);
  return [...contentRows, backRow];
}

/**
 * Create quick action buttons (Board, Resign, Help)
 * Note: Unicode chess symbols don't work as Discord button emojis,
 * so we use only standard emojis here
 */
export function createQuickActionButtons(): ActionRow {
  return {
    type: 1,
    components: [
      {
        type: 2,
        style: ButtonStyle.PRIMARY as 1,
        label: '♞ Brett',
        custom_id: 'action:board',
      },
      {
        type: 2,
        style: ButtonStyle.DANGER as 4,
        label: 'Aufgeben',
        custom_id: 'action:resign',
      },
      {
        type: 2,
        style: ButtonStyle.SECONDARY as 2,
        label: 'Hilfe',
        custom_id: 'action:help',
      },
    ],
  };
}

/**
 * Create promotion piece selection buttons
 * Shows Dame (Queen), Turm (Rook), Laeufer (Bishop), Springer (Knight)
 */
export function createPromotionButtons(
  fromSquare: string,
  toSquare: string
): ActionRow {
  return {
    type: 1,
    components: [
      {
        type: 2,
        style: ButtonStyle.PRIMARY as 1,
        label: `${PIECE_EMOJIS['Q']} Dame`,
        custom_id: `promote:${fromSquare}:${toSquare}:q`,
      },
      {
        type: 2,
        style: ButtonStyle.SECONDARY as 2,
        label: `${PIECE_EMOJIS['R']} Turm`,
        custom_id: `promote:${fromSquare}:${toSquare}:r`,
      },
      {
        type: 2,
        style: ButtonStyle.SECONDARY as 2,
        label: `${PIECE_EMOJIS['B']} Laeufer`,
        custom_id: `promote:${fromSquare}:${toSquare}:b`,
      },
      {
        type: 2,
        style: ButtonStyle.SECONDARY as 2,
        label: `${PIECE_EMOJIS['N']} Springer`,
        custom_id: `promote:${fromSquare}:${toSquare}:n`,
      },
    ],
  };
}

/**
 * Create resignation confirmation buttons
 * Ja, aufgeben (Yes, resign) and Nein, weiterspielen (No, continue playing)
 */
export function createConfirmResignButtons(): ActionRow {
  return {
    type: 1,
    components: [
      {
        type: 2,
        style: ButtonStyle.DANGER as 4,
        label: '✓ Ja, aufgeben',
        custom_id: 'confirm_resign:yes',
      },
      {
        type: 2,
        style: ButtonStyle.SUCCESS as 3,
        label: '✗ Nein, weiterspielen',
        custom_id: 'confirm_resign:no',
      },
    ],
  };
}

/**
 * Create a disabled button (for display purposes)
 */
export function createDisabledButton(label: string): DiscordButton {
  return {
    type: 2,
    style: ButtonStyle.SECONDARY as 2,
    label,
    custom_id: 'disabled',
    disabled: true,
  };
}

/**
 * Parse a button custom_id to extract action and parameters
 * Example: "move:e2:e4" -> { action: "move", params: ["e2", "e4"] }
 */
export function parseCustomId(customId: string): {
  action: string;
  params: string[];
} {
  const parts = customId.split(':');
  return {
    action: parts[0],
    params: parts.slice(1),
  };
}

/**
 * Create game controls row (used during game)
 */
export function createGameControlsRow(isPlayerTurn: boolean = true): ActionRow {
  const components: DiscordButton[] = [];

  if (isPlayerTurn) {
    components.push({
      type: 2,
      style: ButtonStyle.SUCCESS as 3,
      label: '♞ Zug machen',
      custom_id: 'start_move',
    });
  }

  components.push(
    {
      type: 2,
      style: ButtonStyle.PRIMARY as 1,
      label: 'Brett anzeigen',
      custom_id: 'action:board',
    },
    {
      type: 2,
      style: ButtonStyle.SECONDARY as 2,
      label: 'Aufgeben',
      custom_id: 'action:resign',
    }
  );

  return {
    type: 1,
    components,
  };
}

/**
 * Create "waiting for bot" message row
 */
export function createWaitingRow(): ActionRow {
  return {
    type: 1,
    components: [
      {
        type: 2,
        style: ButtonStyle.SECONDARY as 2,
        label: '⏳ Der Bot denkt nach...',
        custom_id: 'waiting',
        disabled: true,
      },
    ],
  };
}

/**
 * Create new game buttons (shown after game ends)
 */
export function createNewGameButtons(): ActionRow {
  return {
    type: 1,
    components: [
      {
        type: 2,
        style: ButtonStyle.SUCCESS as 3,
        label: '♞ Neue Partie',
        custom_id: 'action:newgame',
      },
      {
        type: 2,
        style: ButtonStyle.SECONDARY as 2,
        label: 'Statistik',
        custom_id: 'action:stats',
      },
    ],
  };
}

/**
 * Get castling buttons if available in current position
 */
export function getCastlingButtons(fen: string, playerColor: 'white' | 'black'): DiscordButton[] {
  const chess = createGame(fen);
  const buttons: DiscordButton[] = [];

  // Verify it's this player's turn
  const isWhiteTurn = chess.turn() === 'w';
  const isCorrectTurn = (playerColor === 'white') === isWhiteTurn;

  if (!isCorrectTurn) {
    return [];
  }

  const moves = chess.moves({ verbose: true });
  const castlingMoves = moves.filter(m => m.flags.includes('k') || m.flags.includes('q'));

  for (const move of castlingMoves) {
    if (move.flags.includes('k')) {
      // Kingside castling (O-O)
      buttons.push({
        type: 2,
        style: ButtonStyle.SUCCESS as 3,
        label: '🏰 Kurze Rochade',
        custom_id: `castle:${move.from}:${move.to}`,
      });
    } else if (move.flags.includes('q')) {
      // Queenside castling (O-O-O)
      buttons.push({
        type: 2,
        style: ButtonStyle.SUCCESS as 3,
        label: '🏰 Lange Rochade',
        custom_id: `castle:${move.from}:${move.to}`,
      });
    }
  }

  return buttons;
}

/**
 * Create move method selection buttons
 */
export function createMoveMethodButtons(): ActionRow {
  return {
    type: 1,
    components: [
      {
        type: 2,
        style: ButtonStyle.PRIMARY as 1,
        label: 'Mit Buttons spielen',
        custom_id: 'method:buttons',
      },
      {
        type: 2,
        style: ButtonStyle.SECONDARY as 2,
        label: 'Mit Text spielen',
        custom_id: 'method:text',
      },
    ],
  };
}
