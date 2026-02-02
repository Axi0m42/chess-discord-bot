# ChessBro Button Interface - Implementation Guide

## Overview

This document provides technical implementation details for converting ChessBro from text-based commands to a button-based interface suitable for children.

---

## Discord Components Reference

### Button Styles

```typescript
const ButtonStyle = {
  PRIMARY: 1,    // Blurple (main actions)
  SECONDARY: 2,  // Grey (secondary actions)
  SUCCESS: 3,    // Green (positive actions like captures)
  DANGER: 4,     // Red (destructive actions like resign)
  LINK: 5,       // Grey with link icon (external URLs)
} as const;
```

### Component Types

```typescript
const ComponentType = {
  ACTION_ROW: 1,     // Container for buttons
  BUTTON: 2,         // Clickable button
  STRING_SELECT: 3,  // Dropdown menu (unused in this design)
  TEXT_INPUT: 4,     // Modal text input (unused)
  USER_SELECT: 5,    // User picker (unused)
  ROLE_SELECT: 6,    // Role picker (unused)
  MENTIONABLE_SELECT: 7,
  CHANNEL_SELECT: 8,
} as const;
```

---

## New Types

### File: src/types/components.ts

```typescript
/**
 * Discord button component
 */
export interface ButtonComponent {
  type: 2; // ComponentType.BUTTON
  style: 1 | 2 | 3 | 4 | 5;
  label?: string;
  emoji?: {
    name: string;
    id?: string;
    animated?: boolean;
  };
  custom_id?: string; // Required unless style is 5 (LINK)
  url?: string;       // Required if style is 5 (LINK)
  disabled?: boolean;
}

/**
 * Action row container
 */
export interface ActionRow {
  type: 1; // ComponentType.ACTION_ROW
  components: ButtonComponent[];
}

/**
 * Message with components
 */
export interface MessageWithComponents {
  content?: string;
  embeds?: DiscordEmbed[];
  components?: ActionRow[];
  flags?: number;
}

/**
 * Piece selection state
 */
export interface MoveState {
  gameId: string;
  selectedSquare: string | null;
  phase: 'select_piece' | 'select_destination' | 'select_promotion';
  promotionMove?: {
    from: string;
    to: string;
  };
}

/**
 * Square on the board
 */
export type Square =
  | 'a1' | 'a2' | 'a3' | 'a4' | 'a5' | 'a6' | 'a7' | 'a8'
  | 'b1' | 'b2' | 'b3' | 'b4' | 'b5' | 'b6' | 'b7' | 'b8'
  | 'c1' | 'c2' | 'c3' | 'c4' | 'c5' | 'c6' | 'c7' | 'c8'
  | 'd1' | 'd2' | 'd3' | 'd4' | 'd5' | 'd6' | 'd7' | 'd8'
  | 'e1' | 'e2' | 'e3' | 'e4' | 'e5' | 'e6' | 'e7' | 'e8'
  | 'f1' | 'f2' | 'f3' | 'f4' | 'f5' | 'f6' | 'f7' | 'f8'
  | 'g1' | 'g2' | 'g3' | 'g4' | 'g5' | 'g6' | 'g7' | 'g8'
  | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'h7' | 'h8';
```

---

## Component Builders

### File: src/discord/components.ts

```typescript
import { Chess, Square, PieceSymbol } from 'chess.js';
import type { ActionRow, ButtonComponent } from '../types/components';

const ButtonStyle = {
  PRIMARY: 1,
  SECONDARY: 2,
  SUCCESS: 3,
  DANGER: 4,
} as const;

/**
 * Piece display names (German, kid-friendly)
 */
const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'Bauer',
  n: 'Springer',
  b: 'Laeufer',
  r: 'Turm',
  q: 'Dame',
  k: 'Koenig',
};

/**
 * Piece emojis for buttons
 */
const PIECE_EMOJIS: Record<PieceSymbol, string> = {
  p: 'white_circle',  // or custom emoji
  n: 'horse',
  b: 'diamond_shape_with_a_dot_inside',
  r: 'bricks',
  q: 'crown',
  k: 'chess_pawn', // Discord doesn't have a king, use custom
};

/**
 * Get all squares with pieces that can move
 */
export function getMovablePieces(chess: Chess): Square[] {
  const moves = chess.moves({ verbose: true });
  const fromSquares = new Set<Square>();

  for (const move of moves) {
    fromSquares.add(move.from as Square);
  }

  return Array.from(fromSquares);
}

/**
 * Get all possible destinations for a piece on a given square
 */
export function getDestinations(chess: Chess, from: Square): {
  square: Square;
  isCapture: boolean;
  isCastle: boolean;
  isPromotion: boolean;
  san: string;
}[] {
  const moves = chess.moves({ square: from, verbose: true });

  return moves.map(move => ({
    square: move.to as Square,
    isCapture: !!move.captured,
    isCastle: move.flags.includes('k') || move.flags.includes('q'),
    isPromotion: !!move.promotion,
    san: move.san,
  }));
}

/**
 * Build piece selection buttons (Phase 1)
 */
export function buildPieceSelectionButtons(
  chess: Chess,
  maxButtons: number = 20
): ActionRow[] {
  const movablePieces = getMovablePieces(chess);
  const board = chess.board();
  const rows: ActionRow[] = [];
  let currentRow: ButtonComponent[] = [];

  // Group pieces by type for better organization
  const pieceGroups: Map<PieceSymbol, Square[]> = new Map();

  for (const square of movablePieces) {
    const file = square.charCodeAt(0) - 97; // a=0, b=1, etc.
    const rank = parseInt(square[1]) - 1;    // 1=0, 2=1, etc.
    const piece = board[7 - rank][file];

    if (piece) {
      const existing = pieceGroups.get(piece.type) || [];
      existing.push(square);
      pieceGroups.set(piece.type, existing);
    }
  }

  // Order: Pawns, Knights, Bishops, Rooks, Queens, King
  const pieceOrder: PieceSymbol[] = ['p', 'n', 'b', 'r', 'q', 'k'];
  let buttonCount = 0;

  for (const pieceType of pieceOrder) {
    const squares = pieceGroups.get(pieceType) || [];

    for (const square of squares) {
      if (buttonCount >= maxButtons) break;

      const button: ButtonComponent = {
        type: 2,
        style: pieceType === 'p' ? ButtonStyle.PRIMARY : ButtonStyle.SECONDARY,
        label: `${PIECE_NAMES[pieceType]} ${square.toUpperCase()}`,
        emoji: { name: PIECE_EMOJIS[pieceType] },
        custom_id: `select_${square}`,
      };

      currentRow.push(button);
      buttonCount++;

      // Max 5 buttons per row
      if (currentRow.length === 5) {
        rows.push({ type: 1, components: currentRow });
        currentRow = [];
      }
    }

    if (buttonCount >= maxButtons) break;
  }

  // Add remaining buttons
  if (currentRow.length > 0) {
    rows.push({ type: 1, components: currentRow });
  }

  // Add "show more" if needed
  if (movablePieces.length > maxButtons) {
    rows.push({
      type: 1,
      components: [{
        type: 2,
        style: ButtonStyle.SECONDARY,
        label: `Mehr anzeigen (${movablePieces.length - maxButtons} weitere)`,
        custom_id: 'show_more_pieces',
      }],
    });
  }

  return rows;
}

/**
 * Build destination selection buttons (Phase 2)
 */
export function buildDestinationButtons(
  chess: Chess,
  fromSquare: Square
): ActionRow[] {
  const destinations = getDestinations(chess, fromSquare);
  const rows: ActionRow[] = [];
  let currentRow: ButtonComponent[] = [];

  // Sort: captures first, then regular moves
  destinations.sort((a, b) => {
    if (a.isCapture && !b.isCapture) return -1;
    if (!a.isCapture && b.isCapture) return 1;
    return 0;
  });

  for (const dest of destinations) {
    let label = dest.square.toUpperCase();
    let style = ButtonStyle.PRIMARY;

    if (dest.isCapture) {
      label = `Schlagen ${dest.square.toUpperCase()}!`;
      style = ButtonStyle.DANGER;
    } else if (dest.isCastle) {
      label = dest.san === 'O-O' ? 'Kleine Rochade' : 'Grosse Rochade';
      style = ButtonStyle.SUCCESS;
    }

    const button: ButtonComponent = {
      type: 2,
      style,
      label,
      custom_id: dest.isPromotion
        ? `promote_${fromSquare}${dest.square}` // Will need promotion selection
        : `move_${fromSquare}${dest.square}`,
    };

    currentRow.push(button);

    if (currentRow.length === 5) {
      rows.push({ type: 1, components: currentRow });
      currentRow = [];
    }
  }

  if (currentRow.length > 0) {
    rows.push({ type: 1, components: currentRow });
  }

  // Add cancel button
  rows.push({
    type: 1,
    components: [{
      type: 2,
      style: ButtonStyle.SECONDARY,
      label: 'Andere Figur waehlen',
      emoji: { name: 'arrow_left' },
      custom_id: 'cancel_selection',
    }],
  });

  return rows;
}

/**
 * Build promotion selection buttons
 */
export function buildPromotionButtons(
  fromSquare: Square,
  toSquare: Square
): ActionRow[] {
  const pieces: Array<{ type: string; name: string; emoji: string }> = [
    { type: 'q', name: 'Dame (Beste!)', emoji: 'crown' },
    { type: 'r', name: 'Turm', emoji: 'bricks' },
    { type: 'b', name: 'Laeufer', emoji: 'diamond_shape_with_a_dot_inside' },
    { type: 'n', name: 'Springer', emoji: 'horse' },
  ];

  const buttons: ButtonComponent[] = pieces.map(piece => ({
    type: 2,
    style: piece.type === 'q' ? ButtonStyle.SUCCESS : ButtonStyle.PRIMARY,
    label: piece.name,
    emoji: { name: piece.emoji },
    custom_id: `move_${fromSquare}${toSquare}_${piece.type}`,
  }));

  return [{ type: 1, components: buttons }];
}

/**
 * Build new game buttons
 */
export function buildNewGameButtons(): ActionRow[] {
  return [
    {
      type: 1,
      components: [
        {
          type: 2,
          style: ButtonStyle.PRIMARY,
          label: 'Weisse Figuren',
          emoji: { name: 'white_large_square' },
          custom_id: 'newgame_white',
        },
        {
          type: 2,
          style: ButtonStyle.SECONDARY,
          label: 'Schwarze Figuren',
          emoji: { name: 'black_large_square' },
          custom_id: 'newgame_black',
        },
      ],
    },
    {
      type: 1,
      components: [
        {
          type: 2,
          style: ButtonStyle.SECONDARY,
          label: 'Ueberrasch mich!',
          emoji: { name: 'game_die' },
          custom_id: 'newgame_random',
        },
      ],
    },
  ];
}

/**
 * Build game action buttons (always visible)
 */
export function buildGameActionButtons(
  hintsRemaining: number = 3,
  canUndo: boolean = false
): ActionRow[] {
  return [
    {
      type: 1,
      components: [
        {
          type: 2,
          style: ButtonStyle.SECONDARY,
          label: `Hinweis (${hintsRemaining})`,
          emoji: { name: 'bulb' },
          custom_id: 'hint_request',
          disabled: hintsRemaining === 0,
        },
        {
          type: 2,
          style: ButtonStyle.SECONDARY,
          label: 'Rueckgaengig',
          emoji: { name: 'arrow_left' },
          custom_id: 'undo_request',
          disabled: !canUndo,
        },
        {
          type: 2,
          style: ButtonStyle.DANGER,
          label: 'Aufgeben',
          emoji: { name: 'flag_white' },
          custom_id: 'resign_request',
        },
      ],
    },
  ];
}

/**
 * Build post-game buttons
 */
export function buildPostGameButtons(): ActionRow[] {
  return [
    {
      type: 1,
      components: [
        {
          type: 2,
          style: ButtonStyle.SUCCESS,
          label: 'Nochmal spielen!',
          emoji: { name: 'repeat' },
          custom_id: 'play_again',
        },
        {
          type: 2,
          style: ButtonStyle.SECONDARY,
          label: 'Meine Statistik',
          emoji: { name: 'bar_chart' },
          custom_id: 'view_stats',
        },
      ],
    },
  ];
}

/**
 * Build confirm/cancel buttons
 */
export function buildConfirmButtons(
  action: 'resign' | 'undo'
): ActionRow[] {
  return [
    {
      type: 1,
      components: [
        {
          type: 2,
          style: ButtonStyle.DANGER,
          label: action === 'resign' ? 'Ja, aufgeben' : 'Ja, rueckgaengig',
          custom_id: `${action}_confirm`,
        },
        {
          type: 2,
          style: ButtonStyle.SECONDARY,
          label: 'Nein, weiterspielen!',
          custom_id: `${action}_cancel`,
        },
      ],
    },
  ];
}
```

---

## Handler Updates

### File: src/discord/handlers.ts (additions)

```typescript
import * as components from './components';
import type { ActionRow } from '../types/components';

/**
 * Handle component interactions (button clicks)
 */
export async function handleComponentInteraction(
  interaction: DiscordInteraction,
  env: Env
): Promise<Response> {
  const customId = interaction.data?.custom_id;
  if (!customId) {
    return ephemeralResponse('Unknown interaction');
  }

  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id;

  if (!channelId) {
    return ephemeralResponse('Channel not found');
  }

  // Route to appropriate handler based on custom_id pattern
  if (customId.startsWith('newgame_')) {
    return handleNewGameButton(interaction, env, customId);
  }

  if (customId.startsWith('select_')) {
    return handlePieceSelection(interaction, env, customId);
  }

  if (customId.startsWith('move_')) {
    return handleMoveExecution(interaction, env, customId);
  }

  if (customId.startsWith('promote_')) {
    return handlePromotionStart(interaction, env, customId);
  }

  if (customId === 'cancel_selection') {
    return handleCancelSelection(interaction, env);
  }

  if (customId === 'hint_request') {
    return handleHintRequest(interaction, env);
  }

  if (customId === 'undo_request') {
    return handleUndoRequest(interaction, env);
  }

  if (customId.startsWith('undo_')) {
    return handleUndoConfirm(interaction, env, customId);
  }

  if (customId === 'resign_request') {
    return handleResignRequest(interaction, env);
  }

  if (customId.startsWith('resign_')) {
    return handleResignConfirm(interaction, env, customId);
  }

  if (customId === 'play_again') {
    return handlePlayAgain(interaction, env);
  }

  if (customId === 'view_stats') {
    return handleViewStats(interaction, env);
  }

  return ephemeralResponse('Unknown button interaction');
}

/**
 * Handle new game button click
 */
async function handleNewGameButton(
  interaction: DiscordInteraction,
  env: Env,
  customId: string
): Promise<Response> {
  const color = customId.replace('newgame_', '');
  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id!;

  // Get or create player
  const player = await db.getOrCreatePlayer(
    env.DB,
    user.id,
    user.username,
    user.displayName
  );

  // Check for existing game
  const existingGame = await db.getActiveGame(env.DB, user.id, channelId);
  if (existingGame) {
    return updateMessageResponse(
      embeds.createAlreadyHasGameEmbed(),
      []
    );
  }

  // Determine color
  let preferredColor: 'white' | 'black' | undefined;
  if (color === 'white') preferredColor = 'white';
  else if (color === 'black') preferredColor = 'black';
  // 'random' leaves it undefined

  // Start game
  const result = await gameLogic.startNewGame(env.DB, player, channelId, preferredColor);
  const gameWithCurrentFen: Game = { ...result.game, fen: result.currentFen };

  // Build response with piece selection buttons
  const chess = board.createGame(result.currentFen);
  const pieceButtons = components.buildPieceSelectionButtons(chess);
  const actionButtons = components.buildGameActionButtons();

  return updateMessageResponse(
    embeds.createGameStartEmbed(gameWithCurrentFen, user.displayName, result.botMove ?? undefined),
    [...pieceButtons, ...actionButtons]
  );
}

/**
 * Handle piece selection
 */
async function handlePieceSelection(
  interaction: DiscordInteraction,
  env: Env,
  customId: string
): Promise<Response> {
  const square = customId.replace('select_', '');
  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id!;

  // Get game
  const game = await db.getActiveGame(env.DB, user.id, channelId);
  if (!game) {
    return ephemeralResponse('Kein aktives Spiel gefunden.');
  }

  const chess = board.createGame(game.fen);

  // Build destination buttons for selected piece
  const destButtons = components.buildDestinationButtons(chess, square as any);

  // Get piece info for message
  const file = square.charCodeAt(0) - 97;
  const rank = parseInt(square[1]) - 1;
  const boardState = chess.board();
  const piece = boardState[7 - rank][file];
  const pieceName = piece ? components.PIECE_NAMES[piece.type] : 'Figur';

  return updateMessageResponse(
    {
      title: `${pieceName} auf ${square.toUpperCase()} gewaehlt`,
      description: 'Wohin soll die Figur ziehen?',
      color: embeds.COLORS.INFO,
      image: { url: embeds.getBoardImageUrl(game.fen, game.player_color) },
    },
    destButtons
  );
}

/**
 * Handle move execution
 */
async function handleMoveExecution(
  interaction: DiscordInteraction,
  env: Env,
  customId: string
): Promise<Response> {
  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id!;

  // Parse move from custom_id
  // Format: move_e2e4 or move_e7e8_q (with promotion)
  const movePart = customId.replace('move_', '');
  const parts = movePart.split('_');
  const from = parts[0].substring(0, 2);
  const to = parts[0].substring(2, 4);
  const promotion = parts[1]; // undefined if no promotion

  // Get player and game
  const player = await db.getOrCreatePlayer(
    env.DB,
    user.id,
    user.username,
    user.displayName
  );

  const game = await db.getActiveGame(env.DB, user.id, channelId);
  if (!game) {
    return ephemeralResponse('Kein aktives Spiel gefunden.');
  }

  // Build the move string
  let moveInput = `${from}${to}`;
  if (promotion) {
    moveInput += promotion;
  }

  // Process the move
  const result = await gameLogic.processPlayerMove(env.DB, game, player, moveInput);

  if (!result.success) {
    // This shouldn't happen with button interface, but handle it
    return ephemeralResponse('Ungueltiger Zug. Bitte versuch es nochmal.');
  }

  const currentFen = result.currentFen ?? game.fen;
  const gameWithCurrentFen: Game = { ...game, fen: currentFen };
  const chess = board.createGame(currentFen);

  // Handle game over
  if (result.isGameOver && result.gameStatus) {
    const oldElo = player.estimated_elo;
    const newElo = result.newElo ?? oldElo;
    const postGameButtons = components.buildPostGameButtons();

    if (result.gameStatus.isCheckmate) {
      const playerWon = result.gameStatus.winner === game.player_color;
      if (playerWon) {
        return updateMessageResponse(
          embeds.createVictoryEmbed(gameWithCurrentFen, user.displayName, oldElo, newElo),
          postGameButtons
        );
      } else {
        return updateMessageResponse(
          embeds.createDefeatEmbed(gameWithCurrentFen, user.displayName, oldElo, newElo),
          postGameButtons
        );
      }
    }

    if (result.gameStatus.isStalemate || result.gameStatus.isDraw) {
      return updateMessageResponse(
        embeds.createDrawEmbed(gameWithCurrentFen, 'stalemate'),
        postGameButtons
      );
    }
  }

  // Regular move - show piece selection for next move
  const pieceButtons = components.buildPieceSelectionButtons(chess);
  const actionButtons = components.buildGameActionButtons();

  return updateMessageResponse(
    embeds.createBotMoveEmbed(
      gameWithCurrentFen,
      result.move!,
      result.botMove || '',
      result.gameStatus?.isCheck ?? false
    ),
    [...pieceButtons, ...actionButtons]
  );
}

/**
 * Handle promotion piece selection display
 */
async function handlePromotionStart(
  interaction: DiscordInteraction,
  env: Env,
  customId: string
): Promise<Response> {
  // Format: promote_e7e8
  const movePart = customId.replace('promote_', '');
  const from = movePart.substring(0, 2);
  const to = movePart.substring(2, 4);

  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id!;

  const game = await db.getActiveGame(env.DB, user.id, channelId);
  if (!game) {
    return ephemeralResponse('Kein aktives Spiel gefunden.');
  }

  const promotionButtons = components.buildPromotionButtons(from as any, to as any);

  return updateMessageResponse(
    {
      title: 'Bauer-Umwandlung!',
      description: 'Dein Bauer hat das Ende erreicht! Waehle eine neue Figur:',
      color: embeds.COLORS.SUCCESS,
      image: { url: embeds.getBoardImageUrl(game.fen, game.player_color) },
      footer: { text: 'Tipp: Die Dame ist meistens die beste Wahl!' },
    },
    promotionButtons
  );
}

/**
 * Handle cancel selection
 */
async function handleCancelSelection(
  interaction: DiscordInteraction,
  env: Env
): Promise<Response> {
  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id!;

  const game = await db.getActiveGame(env.DB, user.id, channelId);
  if (!game) {
    return ephemeralResponse('Kein aktives Spiel gefunden.');
  }

  const chess = board.createGame(game.fen);
  const pieceButtons = components.buildPieceSelectionButtons(chess);
  const actionButtons = components.buildGameActionButtons();

  return updateMessageResponse(
    embeds.createBoardEmbed(game, user.displayName, true, false),
    [...pieceButtons, ...actionButtons]
  );
}

/**
 * Handle resign request
 */
async function handleResignRequest(
  interaction: DiscordInteraction,
  env: Env
): Promise<Response> {
  const confirmButtons = components.buildConfirmButtons('resign');

  return updateMessageResponse(
    {
      title: 'Aufgeben?',
      description: 'Bist du sicher, dass du aufgeben moechtest?\n\nDas ist okay - manchmal ist es besser, neu anzufangen!',
      color: embeds.COLORS.WARNING,
    },
    confirmButtons
  );
}

/**
 * Handle resign confirmation
 */
async function handleResignConfirm(
  interaction: DiscordInteraction,
  env: Env,
  customId: string
): Promise<Response> {
  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id!;

  if (customId === 'resign_cancel') {
    // Go back to game
    return handleCancelSelection(interaction, env);
  }

  // Resign confirmed
  const player = await db.getOrCreatePlayer(
    env.DB,
    user.id,
    user.username,
    user.displayName
  );

  const game = await db.getActiveGame(env.DB, user.id, channelId);
  if (!game) {
    return ephemeralResponse('Kein aktives Spiel gefunden.');
  }

  const oldElo = player.estimated_elo;
  const result = await gameLogic.resignGame(env.DB, game, player);
  const postGameButtons = components.buildPostGameButtons();

  return updateMessageResponse(
    embeds.createResignEmbed(oldElo, result.newElo),
    postGameButtons
  );
}

/**
 * Handle play again button
 */
async function handlePlayAgain(
  interaction: DiscordInteraction,
  env: Env
): Promise<Response> {
  const user = getUserFromInteraction(interaction);
  const newGameButtons = components.buildNewGameButtons();

  return updateMessageResponse(
    {
      title: `Bereit fuer eine neue Partie, ${user.displayName}?`,
      description: 'Waehle deine Farbe:',
      color: embeds.COLORS.INFO,
    },
    newGameButtons
  );
}

/**
 * Create an UPDATE_MESSAGE response (for button interactions)
 */
function updateMessageResponse(
  embed: DiscordEmbed,
  componentsArray: ActionRow[]
): Response {
  return jsonResponse({
    type: InteractionResponseType.UPDATE_MESSAGE,
    data: {
      embeds: [embed],
      components: componentsArray,
    },
  });
}
```

---

## Main Handler Update

### File: src/discord/handlers.ts (main handler modification)

```typescript
/**
 * Main interaction handler - updated to handle components
 */
export async function handleInteraction(
  interaction: DiscordInteraction,
  env: Env
): Promise<Response> {
  // Handle PING (Discord verification)
  if (interaction.type === InteractionType.PING) {
    return jsonResponse({ type: InteractionResponseType.PONG });
  }

  // Handle button/component interactions
  if (interaction.type === InteractionType.MESSAGE_COMPONENT) {
    return handleComponentInteraction(interaction, env);
  }

  // Handle application commands (slash commands)
  if (interaction.type !== InteractionType.APPLICATION_COMMAND) {
    return ephemeralResponse('Unknown interaction type.');
  }

  // ... rest of existing command handling
}
```

---

## New Slash Commands

### File: src/discord/commands.ts (additions)

```typescript
// Add new kid-friendly commands
export const COMMANDS = [
  // Simplified new game command
  {
    name: 'play',
    description: 'Start a new chess game!',
  },

  // Keep existing commands but mark /move as deprecated
  {
    name: 'move',
    description: '[Legacy] Make a move with notation. Use buttons instead!',
    options: [
      {
        name: 'notation',
        description: 'Your move (e.g., e4, Nf3)',
        type: ApplicationCommandOptionType.STRING,
        required: true,
      },
    ],
  },

  // ... other existing commands

  // New combined stats command
  {
    name: 'me',
    description: 'See your chess stats and level',
  },

  // Clearer difficulty command
  {
    name: 'difficulty',
    description: 'Change how hard the bot plays',
    options: [
      {
        name: 'level',
        description: 'Difficulty (1=Easy, 10=Medium, 20=Hard)',
        type: ApplicationCommandOptionType.INTEGER,
        required: true,
        min_value: 1,
        max_value: 20,
      },
    ],
  },
];
```

---

## Enhanced Board Image URL

### File: src/discord/embeds.ts (enhancement)

```typescript
/**
 * Generate board URL with visual highlights
 *
 * @param fen - Current position
 * @param orientation - 'white' or 'black'
 * @param lastMove - Last move squares (e.g., 'e2e4')
 * @param selectedSquare - Currently selected piece square
 * @param highlightSquares - Squares to highlight (possible moves)
 */
export function getBoardImageUrl(
  fen: string,
  orientation: 'white' | 'black' = 'white',
  lastMove?: string,
  selectedSquare?: string,
  highlightSquares?: string[]
): string {
  const encodedFen = encodeURIComponent(fen);

  // Base URL with chess.com
  let url = `https://www.chess.com/dynboard?fen=${encodedFen}&board=green&piece=neo&size=3&coordinates=outside`;

  // Add orientation
  if (orientation === 'black') {
    url += '&flip=true';
  }

  // For highlighted squares, we'd need a custom solution
  // chess.com doesn't support arbitrary highlighting
  // Consider: Lichess API or custom image generation

  return url;
}

/**
 * Alternative: Lichess board with move highlighting
 */
export function getLichessBoardUrl(
  fen: string,
  orientation: 'white' | 'black' = 'white',
  lastMove?: string
): string {
  const encodedFen = encodeURIComponent(fen);

  let url = `https://lichess1.org/export/fen.gif?fen=${encodedFen}`;

  if (orientation === 'black') {
    url += '&color=black';
  }

  if (lastMove) {
    // Lichess format: 'e2e4' for last move highlighting
    url += `&lastMove=${lastMove}`;
  }

  return url;
}
```

---

## Database Schema Addition

### File: src/db/schema.sql (addition)

```sql
-- Track hints and undo usage per game
ALTER TABLE games ADD COLUMN hints_used INTEGER DEFAULT 0;
ALTER TABLE games ADD COLUMN undo_used INTEGER DEFAULT 0;
ALTER TABLE games ADD COLUMN last_player_move TEXT;
ALTER TABLE games ADD COLUMN last_player_fen TEXT;

-- Or if creating fresh:
CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  discord_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  fen TEXT NOT NULL,
  pgn TEXT DEFAULT '',
  player_color TEXT NOT NULL CHECK (player_color IN ('white', 'black')),
  bot_elo INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'finished', 'abandoned')),
  result TEXT CHECK (result IN ('1-0', '0-1', '1/2-1/2')),
  hints_used INTEGER DEFAULT 0,
  undo_used INTEGER DEFAULT 0,
  last_player_move TEXT,
  last_player_fen TEXT,
  created_at INTEGER DEFAULT (unixepoch()),
  updated_at INTEGER DEFAULT (unixepoch()),
  FOREIGN KEY (discord_id) REFERENCES players(discord_id)
);
```

---

## Testing Checklist

### Unit Tests

- [ ] `getMovablePieces()` returns correct squares
- [ ] `getDestinations()` returns all legal moves
- [ ] `buildPieceSelectionButtons()` respects Discord limits
- [ ] `buildDestinationButtons()` handles castling correctly
- [ ] `buildPromotionButtons()` has all 4 options
- [ ] Custom ID parsing is correct

### Integration Tests

- [ ] New game flow with color selection
- [ ] Piece selection updates message
- [ ] Move execution works correctly
- [ ] Promotion flow works
- [ ] Castling works (both sides)
- [ ] Check detection shows warning
- [ ] Checkmate ends game properly
- [ ] Resign confirmation works
- [ ] Play again starts new game

### E2E Tests

- [ ] Complete game from start to checkmate
- [ ] All buttons are clickable on mobile
- [ ] Messages update correctly
- [ ] No race conditions with fast clicking
- [ ] Timeout handling works

---

## Migration Plan

### Phase 1: Add Components (Week 1)

1. Deploy new component handlers alongside existing
2. `/play` command shows buttons
3. `/move` still works as fallback
4. Track usage metrics

### Phase 2: Default to Buttons (Week 2)

1. New games automatically use buttons
2. Add migration notice for `/move` users
3. Monitor error rates

### Phase 3: Deprecate Text (Week 4)

1. `/move` shows deprecation warning
2. Add "learn notation" toggle for advanced users
3. Document changes

### Phase 4: Remove Legacy (Week 8)

1. Remove `/move` command
2. Clean up legacy code
3. Final documentation update
