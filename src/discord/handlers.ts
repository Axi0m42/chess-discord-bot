import type { Env, Game } from '../types';
import * as db from '../db/queries';
import * as gameLogic from '../bot/game';
import * as embeds from './embeds';
import { DiscordEmbed, EmbedWithComponents } from './embeds';
import {
  ComponentType,
  parseCustomId as parseCustomIdCommands,
  updateMessageResponse,
  createActionRow,
  createButton,
  ButtonStyle,
  type ActionRow,
  type DiscordMessage,
} from './commands';
import { createGame } from '../engine/board';
import { parseCustomId } from './components';

/**
 * Discord interaction types
 */
const InteractionType = {
  PING: 1,
  APPLICATION_COMMAND: 2,
  MESSAGE_COMPONENT: 3,
  APPLICATION_COMMAND_AUTOCOMPLETE: 4,
  MODAL_SUBMIT: 5,
} as const;

/**
 * Discord interaction response types
 */
const InteractionResponseType = {
  PONG: 1,
  CHANNEL_MESSAGE_WITH_SOURCE: 4,
  DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE: 5,
  DEFERRED_UPDATE_MESSAGE: 6,
  UPDATE_MESSAGE: 7,
  APPLICATION_COMMAND_AUTOCOMPLETE_RESULT: 8,
  MODAL: 9,
} as const;

/**
 * Discord message flags
 */
const MessageFlags = {
  EPHEMERAL: 64,
} as const;

/**
 * Discord interaction request body
 */
interface DiscordInteraction {
  id: string;
  application_id: string;
  type: number;
  token: string;
  guild_id?: string;
  channel_id?: string;
  member?: {
    user: {
      id: string;
      username: string;
      global_name?: string;
    };
  };
  user?: {
    id: string;
    username: string;
    global_name?: string;
  };
  // For APPLICATION_COMMAND interactions
  data?: {
    id: string;
    name: string;
    options?: Array<{
      name: string;
      type: number;
      value: string | number | boolean;
    }>;
    // For MESSAGE_COMPONENT interactions
    component_type?: number;
    custom_id?: string;
    values?: string[];  // For select menus
  };
  // The original message (for MESSAGE_COMPONENT interactions)
  message?: DiscordMessage;
}

/**
 * Discord interaction response
 */
interface InteractionResponse {
  type: number;
  data?: {
    content?: string;
    embeds?: DiscordEmbed[];
    components?: ActionRow[];
    flags?: number;
  };
}

/**
 * Get allowed channel IDs from environment
 */
function getAllowedChannels(env: Env): string[] {
  const channelIds = env.ALLOWED_CHANNEL_IDS;
  if (!channelIds || typeof channelIds !== 'string') {
    return [];
  }
  return channelIds.split(',').map(id => id.trim()).filter(Boolean);
}

/**
 * Check if channel is allowed
 */
function isChannelAllowed(channelId: string | undefined, env: Env): boolean {
  const channelIds = env.ALLOWED_CHANNEL_IDS;
  // If ALLOWED_CHANNEL_IDS is empty, not set, or "*", allow all channels
  if (!channelIds || channelIds === '*' || channelIds.trim() === '') {
    return true;
  }
  const allowedChannels = channelIds.split(',').map(id => id.trim()).filter(Boolean);
  // If no valid channels after parsing, allow all
  if (allowedChannels.length === 0) {
    return true;
  }
  return channelId ? allowedChannels.includes(channelId) : false;
}

/**
 * Get user info from interaction
 */
function getUserFromInteraction(interaction: DiscordInteraction): {
  id: string;
  username: string;
  displayName: string;
} {
  const user = interaction.member?.user ?? interaction.user;
  if (!user) {
    throw new Error('No user found in interaction');
  }
  return {
    id: user.id,
    username: user.username,
    displayName: user.global_name ?? user.username,
  };
}

/**
 * Create JSON response
 */
function jsonResponse(data: InteractionResponse, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * Create ephemeral message response
 */
function ephemeralResponse(content: string): Response {
  return jsonResponse({
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      content,
      flags: MessageFlags.EPHEMERAL,
    },
  });
}

/**
 * Create embed response
 */
function embedResponse(embed: DiscordEmbed, ephemeral = false): Response {
  return jsonResponse({
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      embeds: [embed],
      flags: ephemeral ? MessageFlags.EPHEMERAL : undefined,
    },
  });
}

/**
 * Create deferred response (for slow operations)
 */
function deferredResponse(): Response {
  return jsonResponse({
    type: InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
  });
}

/**
 * Create embed response with components (buttons, select menus)
 */
function embedWithComponentsResponse(
  embed: DiscordEmbed,
  components: ActionRow[],
  ephemeral = false
): Response {
  return jsonResponse({
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      embeds: [embed],
      components,
      flags: ephemeral ? MessageFlags.EPHEMERAL : undefined,
    },
  });
}

/**
 * Create UPDATE_MESSAGE response to modify the original message
 * Used for MESSAGE_COMPONENT interactions (buttons, select menus)
 */
function updateMessageResponseLocal(
  embed?: DiscordEmbed,
  components?: ActionRow[],
  content?: string
): Response {
  return jsonResponse({
    type: InteractionResponseType.UPDATE_MESSAGE,
    data: {
      content,
      embeds: embed ? [embed] : undefined,
      components,
    },
  });
}

/**
 * Component interaction handler registry
 * Maps action names to their handler functions
 */
type ComponentHandler = (
  interaction: DiscordInteraction,
  params: string[],
  env: Env
) => Promise<Response>;

const componentHandlers: Record<string, ComponentHandler> = {
  // Piece selection - shows destination buttons
  'select_piece': handleSelectPiece,
  // Execute a move
  'move': handleMoveButton,
  // Show promotion options
  'select_promotion': handleSelectPromotion,
  // Execute promotion move
  'promote': handlePromote,
  // Go back to piece selection
  'back_to_pieces': handleBackToPieces,
  // Quick actions (board, resign, help)
  'action': handleAction,
  // Start move selection
  'start_move': handleStartMove,
  // Confirm/cancel resignation
  'confirm_resign': handleConfirmResign,
  // Castle move
  'castle': handleCastle,
};

// =============================================================================
// Component Handler Functions
// =============================================================================

/**
 * Handle piece selection button
 * Shows destination buttons for the selected piece
 */
async function handleSelectPiece(
  interaction: DiscordInteraction,
  params: string[],
  env: Env
): Promise<Response> {
  const [square] = params;
  if (!square) {
    return ephemeralResponse('Fehler: Kein Feld angegeben.');
  }

  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id;

  if (!channelId) {
    return ephemeralResponse('Fehler: Kanal nicht gefunden.');
  }

  const game = await db.getActiveGame(env.DB, user.id, channelId);
  if (!game) {
    return ephemeralResponse('Du hast keine aktive Partie. Starte mit /newgame!');
  }

  // Get piece info
  const chess = createGame(game.fen);
  const piece = chess.get(square as any);
  if (!piece) {
    return ephemeralResponse('Keine Figur auf diesem Feld.');
  }

  const pieceType = game.player_color === 'white'
    ? piece.type.toUpperCase()
    : piece.type.toLowerCase();

  const { embed, components } = embeds.createPieceSelectedEmbed(game, square, pieceType);

  return updateMessageResponseLocal(embed, components);
}

/**
 * Handle move button - execute the move
 */
async function handleMoveButton(
  interaction: DiscordInteraction,
  params: string[],
  env: Env
): Promise<Response> {
  const [fromSquare, toSquare] = params;
  if (!fromSquare || !toSquare) {
    return ephemeralResponse('Fehler: Unvollstaendige Zuginformation.');
  }

  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id;

  if (!channelId) {
    return ephemeralResponse('Fehler: Kanal nicht gefunden.');
  }

  const player = await db.getOrCreatePlayer(env.DB, user.id, user.username, user.displayName);
  const game = await db.getActiveGame(env.DB, user.id, channelId);

  if (!game) {
    return ephemeralResponse('Du hast keine aktive Partie. Starte mit /newgame!');
  }

  // Convert to UCI format for processing
  const moveInput = `${fromSquare}${toSquare}`;

  const result = await gameLogic.processPlayerMove(env.DB, game, player, moveInput);

  if (!result.success) {
    return ephemeralResponse(`Fehler: ${result.error === 'INVALID_MOVE' ? 'Ungueltiger Zug' : 'Nicht dein Zug'}`);
  }

  const currentFen = result.currentFen ?? game.fen;
  const gameWithCurrentFen: Game = { ...game, fen: currentFen };

  // Handle game over
  if (result.isGameOver && result.gameStatus) {
    const oldElo = player.estimated_elo;
    const newElo = result.newElo ?? oldElo;

    if (result.gameStatus.isCheckmate) {
      const playerWon = result.gameStatus.winner === game.player_color;
      if (playerWon) {
        const { embed, components } = embeds.createVictoryEmbedWithButtons(gameWithCurrentFen, user.displayName, oldElo, newElo);
        return updateMessageResponseLocal(embed, components);
      } else {
        const { embed, components } = embeds.createDefeatEmbedWithButtons(gameWithCurrentFen, user.displayName, oldElo, newElo);
        return updateMessageResponseLocal(embed, components);
      }
    }

    if (result.gameStatus.isStalemate) {
      const { embed, components } = embeds.createDrawEmbedWithButtons(gameWithCurrentFen, 'stalemate');
      return updateMessageResponseLocal(embed, components);
    }

    if (result.gameStatus.isDraw) {
      const { embed, components } = embeds.createDrawEmbedWithButtons(gameWithCurrentFen, 'insufficient');
      return updateMessageResponseLocal(embed, components);
    }
  }

  // Regular move with bot response
  if (result.botMove) {
    const { embed, components } = embeds.createBotMoveEmbedWithButtons(
      gameWithCurrentFen,
      result.move!,
      result.botMove,
      result.gameStatus?.isCheck ?? false
    );
    return updateMessageResponseLocal(embed, components);
  }

  // Just player move (shouldn't normally happen without bot response)
  const embed = embeds.createPlayerMoveEmbed(gameWithCurrentFen, result.move!);
  return updateMessageResponseLocal(embed, []);
}

/**
 * Handle promotion selection button - show promotion piece options
 */
async function handleSelectPromotion(
  interaction: DiscordInteraction,
  params: string[],
  env: Env
): Promise<Response> {
  const [fromSquare, toSquare] = params;
  if (!fromSquare || !toSquare) {
    return ephemeralResponse('Fehler: Unvollstaendige Zuginformation.');
  }

  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id;

  if (!channelId) {
    return ephemeralResponse('Fehler: Kanal nicht gefunden.');
  }

  const game = await db.getActiveGame(env.DB, user.id, channelId);
  if (!game) {
    return ephemeralResponse('Du hast keine aktive Partie. Starte mit /newgame!');
  }

  const { embed, components } = embeds.createPromotionEmbed(game, fromSquare, toSquare);
  return updateMessageResponseLocal(embed, components);
}

/**
 * Handle promotion button - execute promotion move
 */
async function handlePromote(
  interaction: DiscordInteraction,
  params: string[],
  env: Env
): Promise<Response> {
  const [fromSquare, toSquare, promotionPiece] = params;
  if (!fromSquare || !toSquare || !promotionPiece) {
    return ephemeralResponse('Fehler: Unvollstaendige Umwandlungsinformation.');
  }

  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id;

  if (!channelId) {
    return ephemeralResponse('Fehler: Kanal nicht gefunden.');
  }

  const player = await db.getOrCreatePlayer(env.DB, user.id, user.username, user.displayName);
  const game = await db.getActiveGame(env.DB, user.id, channelId);

  if (!game) {
    return ephemeralResponse('Du hast keine aktive Partie. Starte mit /newgame!');
  }

  // Convert to promotion notation (e.g., e7e8q)
  const moveInput = `${fromSquare}${toSquare}${promotionPiece}`;

  const result = await gameLogic.processPlayerMove(env.DB, game, player, moveInput);

  if (!result.success) {
    return ephemeralResponse(`Fehler: ${result.error === 'INVALID_MOVE' ? 'Ungueltiger Zug' : 'Nicht dein Zug'}`);
  }

  const currentFen = result.currentFen ?? game.fen;
  const gameWithCurrentFen: Game = { ...game, fen: currentFen };

  // Handle game over (promotion often leads to checkmate)
  if (result.isGameOver && result.gameStatus) {
    const oldElo = player.estimated_elo;
    const newElo = result.newElo ?? oldElo;

    if (result.gameStatus.isCheckmate) {
      const playerWon = result.gameStatus.winner === game.player_color;
      if (playerWon) {
        const { embed, components } = embeds.createVictoryEmbedWithButtons(gameWithCurrentFen, user.displayName, oldElo, newElo);
        return updateMessageResponseLocal(embed, components);
      }
    }
  }

  // Regular move with bot response
  if (result.botMove) {
    const { embed, components } = embeds.createBotMoveEmbedWithButtons(
      gameWithCurrentFen,
      result.move!,
      result.botMove,
      result.gameStatus?.isCheck ?? false
    );
    return updateMessageResponseLocal(embed, components);
  }

  const embed = embeds.createPlayerMoveEmbed(gameWithCurrentFen, result.move!);
  return updateMessageResponseLocal(embed, []);
}

/**
 * Handle back to pieces button - return to piece selection
 */
async function handleBackToPieces(
  interaction: DiscordInteraction,
  params: string[],
  env: Env
): Promise<Response> {
  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id;

  if (!channelId) {
    return ephemeralResponse('Fehler: Kanal nicht gefunden.');
  }

  const game = await db.getActiveGame(env.DB, user.id, channelId);
  if (!game) {
    return ephemeralResponse('Du hast keine aktive Partie. Starte mit /newgame!');
  }

  const { embed, components } = embeds.createBoardEmbed(game, user.displayName, true, false, true);
  return updateMessageResponseLocal(embed, components);
}

/**
 * Handle action buttons (board, resign, help, newgame, stats)
 */
async function handleAction(
  interaction: DiscordInteraction,
  params: string[],
  env: Env
): Promise<Response> {
  const [actionType] = params;
  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id;

  if (!channelId) {
    return ephemeralResponse('Fehler: Kanal nicht gefunden.');
  }

  switch (actionType) {
    case 'board': {
      const game = await db.getActiveGame(env.DB, user.id, channelId);
      if (!game) {
        return ephemeralResponse('Du hast keine aktive Partie. Starte mit /newgame!');
      }
      const fenParts = game.fen.split(' ');
      const activeColor = fenParts[1];
      const isPlayerTurn = (game.player_color === 'white' && activeColor === 'w') ||
                           (game.player_color === 'black' && activeColor === 'b');
      const { embed, components } = embeds.createBoardEmbed(game, user.displayName, isPlayerTurn, false, isPlayerTurn);
      return updateMessageResponseLocal(embed, components);
    }

    case 'resign': {
      const { embed, components } = embeds.createResignConfirmEmbed();
      return updateMessageResponseLocal(embed, components);
    }

    case 'help': {
      const embed = embeds.createWelcomeEmbed(user.displayName);
      return ephemeralResponse(
        `**Befehle:**\n` +
        `/newgame - Neue Partie\n` +
        `/move <zug> - Einen Zug machen\n` +
        `/board - Brett anzeigen\n` +
        `/stats - Deine Statistik\n` +
        `/resign - Aufgeben`
      );
    }

    case 'newgame': {
      // Check for existing game first
      const existingGame = await db.getActiveGame(env.DB, user.id, channelId);
      if (existingGame) {
        return ephemeralResponse('Du hast bereits eine laufende Partie! Nutze /resign um aufzugeben.');
      }

      const player = await db.getOrCreatePlayer(env.DB, user.id, user.username, user.displayName);
      const result = await gameLogic.startNewGame(env.DB, player, channelId);
      const gameWithCurrentFen: Game = { ...result.game, fen: result.currentFen };
      const { embed, components } = embeds.createGameStartEmbed(gameWithCurrentFen, user.displayName, result.botMove ?? undefined);
      return updateMessageResponseLocal(embed, components);
    }

    case 'stats': {
      const player = await db.getOrCreatePlayer(env.DB, user.id, user.username, user.displayName);
      const embed = embeds.createStatsEmbed(player);
      return ephemeralResponse(
        `**Deine Statistik**\n` +
        `ELO: ${player.estimated_elo}\n` +
        `Partien: ${player.games_played}\n` +
        `Siege: ${player.wins} | Niederlagen: ${player.losses} | Remis: ${player.draws}`
      );
    }

    default:
      return ephemeralResponse(`Unbekannte Aktion: ${actionType}`);
  }
}

/**
 * Handle start move button - show piece selection
 */
async function handleStartMove(
  interaction: DiscordInteraction,
  params: string[],
  env: Env
): Promise<Response> {
  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id;

  if (!channelId) {
    return ephemeralResponse('Fehler: Kanal nicht gefunden.');
  }

  const game = await db.getActiveGame(env.DB, user.id, channelId);
  if (!game) {
    return ephemeralResponse('Du hast keine aktive Partie. Starte mit /newgame!');
  }

  const { embed, components } = embeds.createBoardEmbed(game, user.displayName, true, false, true);
  return updateMessageResponseLocal(embed, components);
}

/**
 * Handle resign confirmation buttons
 */
async function handleConfirmResign(
  interaction: DiscordInteraction,
  params: string[],
  env: Env
): Promise<Response> {
  const [confirmation] = params;
  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id;

  if (!channelId) {
    return ephemeralResponse('Fehler: Kanal nicht gefunden.');
  }

  if (confirmation === 'yes') {
    const player = await db.getOrCreatePlayer(env.DB, user.id, user.username, user.displayName);
    const game = await db.getActiveGame(env.DB, user.id, channelId);

    if (!game) {
      return ephemeralResponse('Du hast keine aktive Partie.');
    }

    const oldElo = player.estimated_elo;
    const result = await gameLogic.resignGame(env.DB, game, player);
    const { embed, components } = embeds.createResignEmbedWithButtons(oldElo, result.newElo);
    return updateMessageResponseLocal(embed, components);
  } else {
    // Cancelled - return to board
    const game = await db.getActiveGame(env.DB, user.id, channelId);
    if (!game) {
      return ephemeralResponse('Du hast keine aktive Partie.');
    }
    const { embed, components } = embeds.createBoardEmbed(game, user.displayName, true, false, true);
    return updateMessageResponseLocal(embed, components);
  }
}

/**
 * Handle castle button - execute castling move
 */
async function handleCastle(
  interaction: DiscordInteraction,
  params: string[],
  env: Env
): Promise<Response> {
  const [fromSquare, toSquare] = params;
  if (!fromSquare || !toSquare) {
    return ephemeralResponse('Fehler: Unvollstaendige Rochadeninformation.');
  }

  // Castling is just a regular move, delegate to move handler
  return handleMoveButton(interaction, [fromSquare, toSquare], env);
}

/**
 * Handle MESSAGE_COMPONENT interactions (buttons, select menus)
 */
async function handleComponentInteraction(
  interaction: DiscordInteraction,
  env: Env
): Promise<Response> {
  const customId = interaction.data?.custom_id;

  if (!customId) {
    return ephemeralResponse('Fehler: Keine custom_id gefunden.');
  }

  // Check channel whitelist
  if (!isChannelAllowed(interaction.channel_id, env)) {
    return ephemeralResponse('Der Schach-Bot ist in diesem Kanal nicht verfuegbar.');
  }

  // Parse custom_id to extract action and parameters
  // Format: "action_param1_param2_..."
  const { action, params } = parseCustomId(customId);

  // Look up the handler for this action
  const handler = componentHandlers[action];

  if (handler) {
    try {
      return await handler(interaction, params, env);
    } catch (error) {
      console.error('Component handler error:', error);
      return ephemeralResponse('Fehler bei der Verarbeitung. Bitte versuche es nochmal.');
    }
  }

  // No handler found for this action
  console.warn(`No handler found for component action: ${action}`);
  return ephemeralResponse(`Unbekannte Aktion: ${action}`);
}

/**
 * Register a component handler
 * Use this to add handlers for specific button/select menu actions
 */
export function registerComponentHandler(
  action: string,
  handler: ComponentHandler
): void {
  componentHandlers[action] = handler;
}

/**
 * Main interaction handler
 */
export async function handleInteraction(
  interaction: DiscordInteraction,
  env: Env,
  ctx?: ExecutionContext
): Promise<Response> {
  // Handle PING (Discord verification)
  if (interaction.type === InteractionType.PING) {
    return jsonResponse({ type: InteractionResponseType.PONG });
  }

  // Handle MESSAGE_COMPONENT interactions (buttons, select menus)
  if (interaction.type === InteractionType.MESSAGE_COMPONENT) {
    return handleComponentInteraction(interaction, env);
  }

  // Only handle application commands
  if (interaction.type !== InteractionType.APPLICATION_COMMAND) {
    return ephemeralResponse('Unbekannter Interaktionstyp.');
  }

  // Check channel whitelist
  if (!isChannelAllowed(interaction.channel_id, env)) {
    return embedResponse(
      embeds.createErrorEmbed(
        'Falscher Kanal',
        'Der Schach-Bot ist in diesem Kanal nicht verfuegbar.\n\n' +
        'Bitte nutze den dafuer vorgesehenen Kanal!'
      ),
      true
    );
  }

  const commandName = interaction.data?.name;
  if (!commandName) {
    return ephemeralResponse('Kein Befehl gefunden.');
  }

  try {
    switch (commandName) {
      case 'newgame':
        return await handleNewGame(interaction, env, ctx);
      case 'move':
        return await handleMove(interaction, env);
      case 'board':
        return await handleBoard(interaction, env);
      case 'stats':
        return await handleStats(interaction, env);
      case 'resign':
        return await handleResign(interaction, env, ctx);
      case 'level':
        return await handleLevel(interaction, env);
      case 'skill':
        return await handleSkill(interaction, env);
      case 'help':
        return await handleHelp(interaction, env);
      default:
        return ephemeralResponse(`Unbekannter Befehl: ${commandName}`);
    }
  } catch (error) {
    console.error('Command error:', error);
    return embedResponse(
      embeds.createErrorEmbed(
        'Fehler',
        'Ups, da ist etwas schiefgegangen. Bitte versuche es nochmal!'
      ),
      true
    );
  }
}

/**
 * Handle /newgame command - Uses deferred response to avoid Discord 3-second timeout
 */
async function handleNewGame(
  interaction: DiscordInteraction,
  env: Env,
  ctx?: ExecutionContext
): Promise<Response> {
  console.log('=== HANDLE NEW GAME CALLED ===');
  console.log('ctx available:', !!ctx);
  console.log('interaction.token length:', interaction.token?.length || 'NULL');
  console.log('interaction.id:', interaction.id);

  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id;

  console.log('User:', user.displayName, '(', user.id, ')');
  console.log('Channel ID:', channelId);

  if (!channelId) {
    console.log('ERROR: No channel ID');
    return embedResponse(embeds.createErrorEmbed('Fehler', 'Kanal nicht gefunden.'), true);
  }

  // Process game creation in background using waitUntil
  if (ctx) {
    console.log('Starting background processing with ctx.waitUntil...');
    ctx.waitUntil(processNewGame(interaction, env, user, channelId));
    console.log('Background task scheduled');
  } else {
    console.log('WARNING: No ctx available, processing synchronously (may timeout!)');
    // Fallback: process synchronously if no ctx available
    await processNewGame(interaction, env, user, channelId);
  }

  // Return deferred response immediately (within 3 seconds)
  console.log('Returning deferred response (Type 5)...');
  return deferredResponse();
}

/**
 * Process new game creation in background and send result via webhook
 */
async function processNewGame(
  interaction: DiscordInteraction,
  env: Env,
  user: { id: string; username: string; displayName: string },
  channelId: string
): Promise<void> {
  console.log('=== PROCESS NEW GAME START ===');
  console.log('User ID:', user.id);
  console.log('Channel ID:', channelId);
  console.log('Interaction token exists:', !!interaction.token);
  console.log('App ID from env:', env.DISCORD_APPLICATION_ID);

  try {
    // Get or create player
    console.log('[1/5] Getting or creating player...');
    const player = await db.getOrCreatePlayer(
      env.DB,
      user.id,
      user.username,
      user.displayName
    );
    console.log('[1/5] Player ready:', player.discord_id);

    // Check for existing game
    console.log('[2/5] Checking for existing game...');
    const existingGame = await db.getActiveGame(env.DB, user.id, channelId);
    if (existingGame) {
      console.log('[2/5] Existing game found, sending notice...');
      await sendFollowUpWithComponents(
        env.DISCORD_APPLICATION_ID,
        interaction.token,
        embeds.createAlreadyHasGameEmbed(),
        [],
        env.DISCORD_BOT_TOKEN
      );
      console.log('=== PROCESS NEW GAME END (existing game) ===');
      return;
    }
    console.log('[2/5] No existing game');

    // Parse color preference from options
    console.log('[3/5] Parsing color preference...');
    let preferredColor: 'white' | 'black' | undefined;
    const colorOption = interaction.data?.options?.find(o => o.name === 'color');
    if (colorOption) {
      const colorValue = String(colorOption.value).toLowerCase();
      if (colorValue === 'weiss' || colorValue === 'white') {
        preferredColor = 'white';
      } else if (colorValue === 'schwarz' || colorValue === 'black') {
        preferredColor = 'black';
      }
    }
    console.log('[3/5] Color preference:', preferredColor || 'random');

    // Start new game
    console.log('[4/5] Starting new game...');
    const result = await gameLogic.startNewGame(env.DB, player, channelId, preferredColor);
    console.log('[4/5] Game created:', result.game.id);

    // Create game object with current FEN (after bot's first move if black)
    const gameWithCurrentFen: Game = { ...result.game, fen: result.currentFen };

    const { embed, components } = embeds.createGameStartEmbed(
      gameWithCurrentFen,
      user.displayName,
      result.botMove ?? undefined
    );
    console.log('[5/5] Embed created, sending follow-up...');

    // Send the game board via webhook
    await sendFollowUpWithComponents(
      env.DISCORD_APPLICATION_ID,
      interaction.token,
      embed,
      components || [],
      env.DISCORD_BOT_TOKEN
    );
    console.log('=== PROCESS NEW GAME SUCCESS ===');
  } catch (error) {
    console.error('=== PROCESS NEW GAME ERROR ===');
    console.error('Error type:', error instanceof Error ? error.constructor.name : typeof error);
    console.error('Error message:', error instanceof Error ? error.message : String(error));
    console.error('Error stack:', error instanceof Error ? error.stack : 'no stack');

    try {
      console.log('Attempting to send error message to user...');
      await sendFollowUpWithComponents(
        env.DISCORD_APPLICATION_ID,
        interaction.token,
        embeds.createErrorEmbed('Fehler', 'Ups, da ist etwas schiefgegangen. Bitte versuche es nochmal!'),
        [],
        env.DISCORD_BOT_TOKEN
      );
      console.log('Error message sent to user');
    } catch (followUpError) {
      console.error('FATAL: Could not send error message:', followUpError);
    }
  }
}

/**
 * Handle /move command
 */
async function handleMove(
  interaction: DiscordInteraction,
  env: Env
): Promise<Response> {
  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id;

  if (!channelId) {
    return embedResponse(embeds.createErrorEmbed('Fehler', 'Kanal nicht gefunden.'), true);
  }

  // Get player and game
  const player = await db.getOrCreatePlayer(
    env.DB,
    user.id,
    user.username,
    user.displayName
  );

  const game = await db.getActiveGame(env.DB, user.id, channelId);
  if (!game) {
    return embedResponse(embeds.createNoGameEmbed(), true);
  }

  // Get move from options
  const moveOption = interaction.data?.options?.find(o => o.name === 'notation');
  if (!moveOption) {
    return embedResponse(
      embeds.createErrorEmbed('Fehler', 'Bitte gib einen Zug an! Beispiel: `/move e4`'),
      true
    );
  }

  const moveInput = String(moveOption.value).trim();

  // Process the move
  const result = await gameLogic.processPlayerMove(env.DB, game, player, moveInput);

  if (!result.success) {
    if (result.error === 'NOT_YOUR_TURN') {
      return embedResponse(
        embeds.createErrorEmbed('Nicht dein Zug', 'Warte noch - der Bot denkt nach!'),
        true
      );
    }
    if (result.error === 'INVALID_MOVE') {
      return embedResponse(
        embeds.createInvalidMoveEmbed(moveInput, result.suggestions ?? []),
        true
      );
    }
    return embedResponse(
      embeds.createErrorEmbed('Fehler', 'Der Zug konnte nicht ausgefuehrt werden.'),
      true
    );
  }

  // Create a game object with the current FEN for embeds
  const currentFen = result.currentFen ?? game.fen;
  const gameWithCurrentFen: Game = { ...game, fen: currentFen };

  // Handle game over
  if (result.isGameOver && result.gameStatus) {
    const oldElo = player.estimated_elo;
    const newElo = result.newElo ?? oldElo;

    if (result.gameStatus.isCheckmate) {
      const playerWon = result.gameStatus.winner === game.player_color;
      if (playerWon) {
        return embedResponse(embeds.createVictoryEmbed(gameWithCurrentFen, user.displayName, oldElo, newElo));
      } else {
        return embedResponse(embeds.createDefeatEmbed(gameWithCurrentFen, user.displayName, oldElo, newElo));
      }
    }

    if (result.gameStatus.isStalemate) {
      return embedResponse(embeds.createDrawEmbed(gameWithCurrentFen, 'stalemate'));
    }

    if (result.gameStatus.isDraw) {
      return embedResponse(embeds.createDrawEmbed(gameWithCurrentFen, 'insufficient'));
    }
  }

  // Regular move response
  if (result.botMove) {
    return embedResponse(
      embeds.createBotMoveEmbed(
        gameWithCurrentFen,
        result.move!,
        result.botMove,
        result.gameStatus?.isCheck ?? false
      )
    );
  }

  return embedResponse(embeds.createPlayerMoveEmbed(gameWithCurrentFen, result.move!));
}

/**
 * Handle /board command
 */
async function handleBoard(
  interaction: DiscordInteraction,
  env: Env
): Promise<Response> {
  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id;

  if (!channelId) {
    return embedResponse(embeds.createErrorEmbed('Fehler', 'Kanal nicht gefunden.'), true);
  }

  const player = await db.getOrCreatePlayer(
    env.DB,
    user.id,
    user.username,
    user.displayName
  );

  const game = await db.getActiveGame(env.DB, user.id, channelId);
  if (!game) {
    return embedResponse(embeds.createNoGameEmbed(), true);
  }

  // Determine if it's player's turn
  const fenParts = game.fen.split(' ');
  const activeColor = fenParts[1];
  const isPlayerTurn = (game.player_color === 'white' && activeColor === 'w') ||
                       (game.player_color === 'black' && activeColor === 'b');

  // Check for check status (simple check - look for + in recent moves)
  const isCheck = false; // Would need to calculate from position

  // Show move buttons when it's player's turn
  const { embed, components } = embeds.createBoardEmbed(game, user.displayName, isPlayerTurn, isCheck, isPlayerTurn);

  if (components && components.length > 0) {
    return embedWithComponentsResponse(embed, components);
  }
  return embedResponse(embed);
}

/**
 * Handle /stats command
 */
async function handleStats(
  interaction: DiscordInteraction,
  env: Env
): Promise<Response> {
  const user = getUserFromInteraction(interaction);

  const player = await db.getOrCreatePlayer(
    env.DB,
    user.id,
    user.username,
    user.displayName
  );

  return embedResponse(embeds.createStatsEmbed(player));
}

/**
 * Handle /resign command - Uses deferred response to avoid timeout
 */
async function handleResign(
  interaction: DiscordInteraction,
  env: Env,
  ctx?: ExecutionContext
): Promise<Response> {
  const user = getUserFromInteraction(interaction);
  const channelId = interaction.channel_id;

  if (!channelId) {
    return embedResponse(embeds.createErrorEmbed('Fehler', 'Kanal nicht gefunden.'), true);
  }

  // Process resign in background
  if (ctx) {
    console.log('Using ctx.waitUntil for resign');
    ctx.waitUntil(processResign(interaction, env, user, channelId));
  } else {
    console.log('No ctx available for resign');
    await processResign(interaction, env, user, channelId);
  }

  return deferredResponse();
}

/**
 * Process resign in background and send result via webhook
 */
async function processResign(
  interaction: DiscordInteraction,
  env: Env,
  user: { id: string; username: string; displayName: string },
  channelId: string
): Promise<void> {
  try {
    const player = await db.getOrCreatePlayer(
      env.DB,
      user.id,
      user.username,
      user.displayName
    );

    const game = await db.getActiveGame(env.DB, user.id, channelId);
    if (!game) {
      await sendFollowUpWithComponents(
        env.DISCORD_APPLICATION_ID,
        interaction.token,
        embeds.createNoGameEmbed(),
        [],
        env.DISCORD_BOT_TOKEN
      );
      return;
    }

    const oldElo = player.estimated_elo;
    const result = await gameLogic.resignGame(env.DB, game, player);

    await sendFollowUpWithComponents(
      env.DISCORD_APPLICATION_ID,
      interaction.token,
      embeds.createResignEmbed(oldElo, result.newElo),
      [],
      env.DISCORD_BOT_TOKEN
    );
  } catch (error) {
    console.error('Error processing resign:', error);
    await sendFollowUpWithComponents(
      env.DISCORD_APPLICATION_ID,
      interaction.token,
      embeds.createErrorEmbed('Fehler', 'Aufgeben fehlgeschlagen.'),
      [],
      env.DISCORD_BOT_TOKEN
    );
  }
}

/**
 * Handle /level command
 */
async function handleLevel(
  interaction: DiscordInteraction,
  env: Env
): Promise<Response> {
  const user = getUserFromInteraction(interaction);

  const player = await db.getOrCreatePlayer(
    env.DB,
    user.id,
    user.username,
    user.displayName
  );

  return embedResponse(embeds.createLevelEmbed(player));
}

/**
 * Handle /skill command
 */
async function handleSkill(
  interaction: DiscordInteraction,
  env: Env
): Promise<Response> {
  const user = getUserFromInteraction(interaction);

  // Get skill level from options
  const skillOption = interaction.data?.options?.find(o => o.name === 'level');
  if (!skillOption) {
    return embedResponse(
      embeds.createErrorEmbed(
        'Fehler',
        'Bitte gib eine Skill-Stufe an (1-20).\n\nBeispiel: `/skill level:10`'
      ),
      true
    );
  }

  const skillLevel = Number(skillOption.value);
  if (isNaN(skillLevel) || skillLevel < 1 || skillLevel > 20) {
    return embedResponse(
      embeds.createErrorEmbed(
        'Ungueltige Stufe',
        'Die Skill-Stufe muss zwischen 1 und 20 liegen.'
      ),
      true
    );
  }

  // Update player skill level
  await db.updatePlayerSkillLevel(env.DB, user.id, skillLevel);

  const player = await db.getOrCreatePlayer(
    env.DB,
    user.id,
    user.username,
    user.displayName
  );

  return embedResponse({
    title: '\u2699\ufe0f Skill-Stufe angepasst',
    description:
      `Deine neue Skill-Stufe: **${skillLevel}/20**\n\n` +
      `Der Bot wird sich an dein Niveau anpassen!`,
    color: embeds.COLORS.SUCCESS,
  });
}

/**
 * Handle /help command
 */
async function handleHelp(
  interaction: DiscordInteraction,
  env: Env
): Promise<Response> {
  const user = getUserFromInteraction(interaction);

  return embedResponse(embeds.createWelcomeEmbed(user.displayName));
}

/**
 * Follow-up message for deferred responses
 * Use this when you need to respond after a deferred response
 */
export async function sendFollowUp(
  applicationId: string,
  interactionToken: string,
  embed: DiscordEmbed,
  _botToken: string  // Not needed for webhook - interaction token is the auth
): Promise<void> {
  const url = `https://discord.com/api/v10/webhooks/${applicationId}/${interactionToken}/messages/@original`;

  const response = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      embeds: [embed],
    }),
  });

  if (!response.ok) {
    console.error('Failed to send follow-up:', response.status, await response.text());
  }
}

/**
 * Follow-up message with components for deferred responses
 * Use this when you need to respond with buttons after a deferred response
 */
export async function sendFollowUpWithComponents(
  applicationId: string,
  interactionToken: string,
  embed: DiscordEmbed,
  components: ActionRow[],
  _botToken: string  // Not needed for webhook - interaction token is the auth
): Promise<void> {
  const url = `https://discord.com/api/v10/webhooks/${applicationId}/${interactionToken}/messages/@original`;

  // Enhanced logging for debugging
  console.log('=== FOLLOW-UP DEBUG START ===');
  console.log('Application ID:', applicationId);
  console.log('Token length:', interactionToken?.length || 'NULL');
  console.log('Token prefix:', interactionToken?.slice(0, 30) || 'NULL');
  console.log('Full URL:', url);
  console.log('Method: PATCH');
  console.log('Embed title:', embed?.title || 'no title');
  console.log('Components count:', components?.length || 0);

  const body = JSON.stringify({
    embeds: [embed],
    components,
  });
  console.log('Body length:', body.length);
  console.log('Body preview:', body.slice(0, 300));

  try {
    const response = await fetch(url, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body,
    });

    console.log('Response status:', response.status);
    console.log('Response ok:', response.ok);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('=== DISCORD API ERROR ===');
      console.error('Status:', response.status);
      console.error('Error body:', errorText);
      console.error('=== END ERROR ===');
      // Re-throw so caller knows it failed
      throw new Error(`Discord API error: ${response.status} - ${errorText}`);
    } else {
      const successText = await response.text();
      console.log('Success response:', successText.slice(0, 200));
      console.log('=== FOLLOW-UP SUCCESS ===');
    }
  } catch (error) {
    console.error('=== FETCH EXCEPTION ===');
    console.error('Error:', error);
    throw error;
  }
}

// =============================================================================
// Example Component Handlers (uncomment and modify as needed)
// =============================================================================

/**
 * Example: Handle a "confirm_resign" button
 * custom_id format: "confirm_resign_gameId"
 */
// componentHandlers['confirm'] = async (interaction, params, env) => {
//   const [subAction, gameId] = params;
//   if (subAction === 'resign' && gameId) {
//     // Handle resign confirmation
//     return updateMessageResponseLocal(
//       embeds.createSuccessEmbed('Aufgegeben', 'Das Spiel wurde beendet.'),
//       [] // Remove buttons
//     );
//   }
//   return ephemeralResponse('Unbekannte Bestaetigung.');
// };

/**
 * Example: Handle a "cancel" button
 * custom_id format: "cancel_action"
 */
// componentHandlers['cancel'] = async (interaction, params, env) => {
//   return updateMessageResponseLocal(
//     embeds.createInfoEmbed('Abgebrochen', 'Aktion wurde abgebrochen.'),
//     [] // Remove buttons
//   );
// };

// =============================================================================
// Exports for use in other modules
// =============================================================================

export {
  embedWithComponentsResponse,
  updateMessageResponseLocal as updateMessageResponse,
  embedResponse,
  ephemeralResponse,
  jsonResponse,
  getUserFromInteraction,
  isChannelAllowed,
  getAllowedChannels,
};
