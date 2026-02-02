import { verifyDiscordRequest } from './discord/verify';
import { handleInteraction } from './discord/handlers';
import type { Env } from './types';

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Health check endpoint (GET only)
    if ((url.pathname === '/health' || url.pathname === '/') && request.method === 'GET') {
      return new Response(
        JSON.stringify({
          status: 'ok',
          platform: 'discord',
          timestamp: new Date().toISOString(),
        }),
        {
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    // Initialize database schema (run once)
    if (url.pathname === '/init-db' && request.method === 'POST') {
      return handleInitDb(env);
    }

    // Discord interaction endpoint - pass ctx for waitUntil
    if (request.method === 'POST') {
      return handleDiscordRequest(request, env, ctx);
    }

    return new Response('Not found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;

/**
 * Handle Discord interaction requests
 */
async function handleDiscordRequest(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  // Verify the request signature
  const { isValid, body } = await verifyDiscordRequest(request, env.DISCORD_PUBLIC_KEY);

  if (!isValid) {
    return new Response('Invalid request signature', { status: 401 });
  }

  // Pass to the interaction handler with ctx for waitUntil
  return handleInteraction(body as Parameters<typeof handleInteraction>[0], env, ctx);
}

/**
 * Initialize database schema
 */
async function handleInitDb(env: Env): Promise<Response> {
  try {
    const schema = `
      CREATE TABLE IF NOT EXISTS players (
        discord_id TEXT PRIMARY KEY,
        username TEXT,
        display_name TEXT,
        estimated_elo INTEGER DEFAULT 1100,
        skill_level INTEGER DEFAULT 10,
        games_played INTEGER DEFAULT 0,
        wins INTEGER DEFAULT 0,
        losses INTEGER DEFAULT 0,
        draws INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        last_active TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS games (
        id TEXT PRIMARY KEY,
        discord_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        fen TEXT NOT NULL,
        pgn TEXT DEFAULT '',
        player_color TEXT CHECK(player_color IN ('white', 'black')) NOT NULL,
        bot_elo INTEGER NOT NULL,
        status TEXT CHECK(status IN ('active', 'finished', 'abandoned')) DEFAULT 'active',
        result TEXT,
        started_at TEXT DEFAULT (datetime('now')),
        last_move_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (discord_id) REFERENCES players(discord_id)
      );

      CREATE TABLE IF NOT EXISTS game_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        game_id TEXT NOT NULL,
        move_number INTEGER NOT NULL,
        move TEXT NOT NULL,
        fen_after TEXT NOT NULL,
        is_player_move INTEGER NOT NULL,
        created_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (game_id) REFERENCES games(id)
      );

      CREATE INDEX IF NOT EXISTS idx_games_discord_id ON games(discord_id);
      CREATE INDEX IF NOT EXISTS idx_games_channel_id ON games(channel_id);
      CREATE INDEX IF NOT EXISTS idx_games_status ON games(status);
      CREATE INDEX IF NOT EXISTS idx_game_history_game_id ON game_history(game_id);
    `;

    // Execute each statement separately
    const statements = schema.split(';').filter((s) => s.trim());
    for (const statement of statements) {
      await env.DB.exec(statement);
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Database schema initialized',
      }),
      {
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        success: false,
        error: String(error),
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
