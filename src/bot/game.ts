import { Chess } from 'chess.js';
import type { D1Database } from '@cloudflare/workers-types';
import type { Game, Player } from '../types';
import * as db from '../db/queries';
import * as board from '../engine/board';
import * as elo from '../engine/elo';
import { getBotMove } from '../engine/simple-bot';

/**
 * Start a new game for a player
 */
export async function startNewGame(
  database: D1Database,
  player: Player,
  channelId: string,
  preferredColor?: 'white' | 'black'
): Promise<{ game: Game; botMove: string | null; currentFen: string }> {
  // Check for existing active game in this channel
  const existingGame = await db.getActiveGame(database, player.discord_id, channelId);
  if (existingGame) {
    throw new Error('ALREADY_HAS_GAME');
  }

  // Determine player color (random if not specified)
  const playerColor = preferredColor ?? (Math.random() < 0.5 ? 'white' : 'black');

  // Select bot ELO based on player's skill level
  const botElo = elo.skillLevelToElo(player.skill_level);

  // Create new game
  const gameId = crypto.randomUUID();
  const game = await db.createGame(database, {
    id: gameId,
    discord_id: player.discord_id,
    channel_id: channelId,
    fen: board.STARTING_FEN,
    pgn: '',
    player_color: playerColor,
    bot_elo: botElo,
    status: 'active',
  });

  // If player is black, bot makes first move
  let botMove: string | null = null;
  let currentFen = board.STARTING_FEN;

  if (playerColor === 'black') {
    const result = await makeBotMove(database, game, player.skill_level);
    botMove = result.move;
    currentFen = result.newFen;
  }

  return { game, botMove, currentFen };
}

/**
 * Process a player's move
 */
export async function processPlayerMove(
  database: D1Database,
  game: Game,
  player: Player,
  moveInput: string
): Promise<{
  success: boolean;
  move?: string;
  botMove?: string;
  isGameOver: boolean;
  gameStatus?: ReturnType<typeof board.getGameStatus>;
  newElo?: number;
  currentFen?: string;
  error?: string;
  suggestions?: string[];
}> {
  const chess = board.createGame(game.fen);

  // Check if it's player's turn
  const isWhiteTurn = board.isWhiteToMove(chess);
  const isPlayerTurn = (game.player_color === 'white') === isWhiteTurn;

  if (!isPlayerTurn) {
    return { success: false, isGameOver: false, error: 'NOT_YOUR_TURN' };
  }

  // Try to make the move
  const move = board.makeMove(chess, moveInput);

  if (!move) {
    const suggestions = board.suggestMoves(chess, moveInput);
    return { success: false, isGameOver: false, error: 'INVALID_MOVE', suggestions };
  }

  // Get move number
  const moveNumber = board.getMoveNumber(chess);

  // Record move in history
  await db.addMoveToHistory(
    database,
    game.id,
    moveNumber,
    move,
    chess.fen(),
    true
  );

  // Update game state
  await db.updateGame(database, game.id, {
    fen: chess.fen(),
    pgn: board.getPgn(chess),
  });

  // Check game status after player move
  const status = board.getGameStatus(chess);

  if (status.isOver) {
    const result = await finishGame(database, game, player, chess, status);
    return {
      success: true,
      move,
      isGameOver: true,
      gameStatus: status,
      newElo: result.newElo,
      currentFen: chess.fen(),
    };
  }

  // Bot's turn
  const botResult = await makeBotMove(database, { ...game, fen: chess.fen() }, player.skill_level);

  // Check game status after bot move
  const botChess = board.createGame(botResult.newFen);
  const botStatus = board.getGameStatus(botChess);

  if (botStatus.isOver) {
    const result = await finishGame(database, game, player, botChess, botStatus);
    return {
      success: true,
      move,
      botMove: botResult.move,
      isGameOver: true,
      gameStatus: botStatus,
      newElo: result.newElo,
      currentFen: botResult.newFen,
    };
  }

  return {
    success: true,
    move,
    botMove: botResult.move,
    isGameOver: false,
    gameStatus: botStatus,
    currentFen: botResult.newFen,
  };
}

/**
 * Make a bot move
 */
async function makeBotMove(
  database: D1Database,
  game: Game,
  skillLevel: number
): Promise<{ move: string; newFen: string }> {
  const chess = board.createGame(game.fen);

  // Get bot move using skill level
  const botElo = elo.skillLevelToElo(skillLevel);
  const move = getBotMove(chess, botElo);

  // Make the move
  chess.move(move);
  const newFen = chess.fen();
  const moveNumber = board.getMoveNumber(chess);

  // Record in history
  await db.addMoveToHistory(
    database,
    game.id,
    moveNumber,
    move,
    newFen,
    false
  );

  // Update game
  await db.updateGame(database, game.id, {
    fen: newFen,
    pgn: board.getPgn(chess),
  });

  return { move, newFen };
}

/**
 * Finish a game and update ELO
 */
async function finishGame(
  database: D1Database,
  game: Game,
  player: Player,
  chess: Chess,
  status: ReturnType<typeof board.getGameStatus>
): Promise<{ newElo: number }> {
  let result: '1-0' | '0-1' | '1/2-1/2';
  let score: number;
  let resultType: 'win' | 'loss' | 'draw';

  if (status.isCheckmate) {
    const playerIsWhite = game.player_color === 'white';
    const whiteWon = status.winner === 'white';
    const playerWon = playerIsWhite === whiteWon;

    result = whiteWon ? '1-0' : '0-1';
    score = playerWon ? 1 : 0;
    resultType = playerWon ? 'win' : 'loss';
  } else {
    // Draw (stalemate, insufficient material, etc.)
    result = '1/2-1/2';
    score = 0.5;
    resultType = 'draw';
  }

  // Update game as finished
  await db.updateGame(database, game.id, {
    status: 'finished',
    result,
    pgn: board.getPgn(chess),
  });

  // Calculate new ELO
  const newElo = elo.calculateNewElo(player.estimated_elo, game.bot_elo, score);

  // Update player stats
  await db.updatePlayerElo(database, player.discord_id, newElo, resultType);

  return { newElo };
}

/**
 * Resign a game
 */
export async function resignGame(
  database: D1Database,
  game: Game,
  player: Player
): Promise<{ newElo: number }> {
  const chess = board.createGame(game.fen);

  // Player loses on resignation
  const result = game.player_color === 'white' ? '0-1' : '1-0';

  await db.updateGame(database, game.id, {
    status: 'finished',
    result,
    pgn: board.getPgn(chess),
  });

  // Calculate new ELO (loss)
  const newElo = elo.calculateNewElo(player.estimated_elo, game.bot_elo, 0);
  await db.updatePlayerElo(database, player.discord_id, newElo, 'loss');

  return { newElo };
}
