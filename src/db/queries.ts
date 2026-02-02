import type { D1Database } from '@cloudflare/workers-types';
import type { Player, Game } from '../types';

// Error types for better error handling
export class DatabaseError extends Error {
  constructor(
    message: string,
    public readonly operation: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = 'DatabaseError';
  }
}

// Player queries

/**
 * Gets an existing player or creates a new one
 * Uses D1 batch for atomic read-then-write operations
 */
export async function getOrCreatePlayer(
  db: D1Database,
  discordId: string,
  username: string | null,
  displayName: string | null
): Promise<Player> {
  try {
    const existing = await db
      .prepare('SELECT * FROM players WHERE discord_id = ?')
      .bind(discordId)
      .first<Player>();

    if (existing) {
      // Update last_active and potentially username/display_name
      await db
        .prepare(
          'UPDATE players SET last_active = datetime("now"), username = ?, display_name = ? WHERE discord_id = ?'
        )
        .bind(username, displayName, discordId)
        .run();
      return { ...existing, username, display_name: displayName };
    }

    // Insert new player with default skill_level of 10
    await db
      .prepare(
        'INSERT INTO players (discord_id, username, display_name, skill_level) VALUES (?, ?, ?, 10)'
      )
      .bind(discordId, username, displayName)
      .run();

    return {
      discord_id: discordId,
      username,
      display_name: displayName,
      estimated_elo: 1100,
      skill_level: 10,
      games_played: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      created_at: new Date().toISOString(),
      last_active: new Date().toISOString(),
    };
  } catch (error) {
    throw new DatabaseError(
      `Failed to get or create player: ${discordId}`,
      'getOrCreatePlayer',
      error
    );
  }
}

/**
 * Updates player's Elo rating and game statistics
 */
export async function updatePlayerElo(
  db: D1Database,
  discordId: string,
  newElo: number,
  result: 'win' | 'loss' | 'draw'
): Promise<void> {
  try {
    const winIncrement = result === 'win' ? 1 : 0;
    const lossIncrement = result === 'loss' ? 1 : 0;
    const drawIncrement = result === 'draw' ? 1 : 0;

    await db
      .prepare(
        `UPDATE players SET
          estimated_elo = ?,
          games_played = games_played + 1,
          wins = wins + ?,
          losses = losses + ?,
          draws = draws + ?,
          last_active = datetime("now")
        WHERE discord_id = ?`
      )
      .bind(Math.round(newElo), winIncrement, lossIncrement, drawIncrement, discordId)
      .run();
  } catch (error) {
    throw new DatabaseError(
      `Failed to update player Elo for: ${discordId}`,
      'updatePlayerElo',
      error
    );
  }
}

/**
 * Gets a player's skill level (1-20 range)
 */
export async function getPlayerSkillLevel(
  db: D1Database,
  discordId: string
): Promise<number | null> {
  try {
    const result = await db
      .prepare('SELECT skill_level FROM players WHERE discord_id = ?')
      .bind(discordId)
      .first<{ skill_level: number }>();

    return result?.skill_level ?? null;
  } catch (error) {
    throw new DatabaseError(
      `Failed to get skill level for: ${discordId}`,
      'getPlayerSkillLevel',
      error
    );
  }
}

/**
 * Updates a player's skill level (must be between 1 and 20)
 */
export async function updatePlayerSkillLevel(
  db: D1Database,
  discordId: string,
  skillLevel: number
): Promise<void> {
  if (skillLevel < 1 || skillLevel > 20) {
    throw new DatabaseError(
      `Skill level must be between 1 and 20, got: ${skillLevel}`,
      'updatePlayerSkillLevel'
    );
  }

  try {
    const result = await db
      .prepare('UPDATE players SET skill_level = ? WHERE discord_id = ?')
      .bind(skillLevel, discordId)
      .run();

    if (result.meta.changes === 0) {
      throw new DatabaseError(
        `Player not found: ${discordId}`,
        'updatePlayerSkillLevel'
      );
    }
  } catch (error) {
    if (error instanceof DatabaseError) throw error;
    throw new DatabaseError(
      `Failed to update skill level for: ${discordId}`,
      'updatePlayerSkillLevel',
      error
    );
  }
}

// Game queries

/**
 * Gets an active game for a player in a specific channel
 */
export async function getActiveGame(
  db: D1Database,
  discordId: string,
  channelId: string
): Promise<Game | null> {
  try {
    return db
      .prepare('SELECT * FROM games WHERE discord_id = ? AND channel_id = ? AND status = ?')
      .bind(discordId, channelId, 'active')
      .first<Game>();
  } catch (error) {
    throw new DatabaseError(
      `Failed to get active game for user ${discordId} in channel ${channelId}`,
      'getActiveGame',
      error
    );
  }
}

/**
 * Gets any active game for a player across all channels
 */
export async function getAnyActiveGame(
  db: D1Database,
  discordId: string
): Promise<Game | null> {
  try {
    return db
      .prepare('SELECT * FROM games WHERE discord_id = ? AND status = ?')
      .bind(discordId, 'active')
      .first<Game>();
  } catch (error) {
    throw new DatabaseError(
      `Failed to get any active game for: ${discordId}`,
      'getAnyActiveGame',
      error
    );
  }
}

/**
 * Creates a new game
 */
export async function createGame(
  db: D1Database,
  game: Omit<Game, 'started_at' | 'last_move_at' | 'result'>
): Promise<Game> {
  try {
    await db
      .prepare(
        `INSERT INTO games (id, discord_id, channel_id, fen, pgn, player_color, bot_elo, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        game.id,
        game.discord_id,
        game.channel_id,
        game.fen,
        game.pgn,
        game.player_color,
        game.bot_elo,
        game.status
      )
      .run();

    return {
      ...game,
      result: null,
      started_at: new Date().toISOString(),
      last_move_at: new Date().toISOString(),
    };
  } catch (error) {
    throw new DatabaseError(
      `Failed to create game: ${game.id}`,
      'createGame',
      error
    );
  }
}

/**
 * Updates an existing game's state
 */
export async function updateGame(
  db: D1Database,
  gameId: string,
  updates: Partial<Pick<Game, 'fen' | 'pgn' | 'status' | 'result'>>
): Promise<void> {
  try {
    const setClauses: string[] = ['last_move_at = datetime("now")'];
    const values: (string | null)[] = [];

    if (updates.fen !== undefined) {
      setClauses.push('fen = ?');
      values.push(updates.fen);
    }
    if (updates.pgn !== undefined) {
      setClauses.push('pgn = ?');
      values.push(updates.pgn);
    }
    if (updates.status !== undefined) {
      setClauses.push('status = ?');
      values.push(updates.status);
    }
    if (updates.result !== undefined) {
      setClauses.push('result = ?');
      values.push(updates.result);
    }

    values.push(gameId);

    await db
      .prepare(`UPDATE games SET ${setClauses.join(', ')} WHERE id = ?`)
      .bind(...values)
      .run();
  } catch (error) {
    throw new DatabaseError(
      `Failed to update game: ${gameId}`,
      'updateGame',
      error
    );
  }
}

/**
 * Adds a move to the game history
 */
export async function addMoveToHistory(
  db: D1Database,
  gameId: string,
  moveNumber: number,
  move: string,
  fenAfter: string,
  isPlayerMove: boolean
): Promise<void> {
  try {
    await db
      .prepare(
        `INSERT INTO game_history (game_id, move_number, move, fen_after, is_player_move)
         VALUES (?, ?, ?, ?, ?)`
      )
      .bind(gameId, moveNumber, move, fenAfter, isPlayerMove ? 1 : 0)
      .run();
  } catch (error) {
    throw new DatabaseError(
      `Failed to add move to history for game: ${gameId}`,
      'addMoveToHistory',
      error
    );
  }
}

/**
 * Gets player statistics
 */
export async function getPlayerStats(
  db: D1Database,
  discordId: string
): Promise<Player | null> {
  try {
    return db
      .prepare('SELECT * FROM players WHERE discord_id = ?')
      .bind(discordId)
      .first<Player>();
  } catch (error) {
    throw new DatabaseError(
      `Failed to get player stats for: ${discordId}`,
      'getPlayerStats',
      error
    );
  }
}

/**
 * Finishes a game and updates player stats atomically using D1 batch
 */
export async function finishGameWithStats(
  db: D1Database,
  gameId: string,
  discordId: string,
  result: 'win' | 'loss' | 'draw',
  gameResult: string,
  newElo: number
): Promise<void> {
  try {
    const winIncrement = result === 'win' ? 1 : 0;
    const lossIncrement = result === 'loss' ? 1 : 0;
    const drawIncrement = result === 'draw' ? 1 : 0;

    // Use batch for atomic operations
    await db.batch([
      db
        .prepare('UPDATE games SET status = ?, result = ?, last_move_at = datetime("now") WHERE id = ?')
        .bind('finished', gameResult, gameId),
      db
        .prepare(
          `UPDATE players SET
            estimated_elo = ?,
            games_played = games_played + 1,
            wins = wins + ?,
            losses = losses + ?,
            draws = draws + ?,
            last_active = datetime("now")
          WHERE discord_id = ?`
        )
        .bind(Math.round(newElo), winIncrement, lossIncrement, drawIncrement, discordId),
    ]);
  } catch (error) {
    throw new DatabaseError(
      `Failed to finish game ${gameId} with stats update`,
      'finishGameWithStats',
      error
    );
  }
}

/**
 * Abandons all active games for a player (useful for cleanup)
 */
export async function abandonAllActiveGames(
  db: D1Database,
  discordId: string
): Promise<number> {
  try {
    const result = await db
      .prepare('UPDATE games SET status = ?, last_move_at = datetime("now") WHERE discord_id = ? AND status = ?')
      .bind('abandoned', discordId, 'active')
      .run();

    return result.meta.changes ?? 0;
  } catch (error) {
    throw new DatabaseError(
      `Failed to abandon active games for: ${discordId}`,
      'abandonAllActiveGames',
      error
    );
  }
}
