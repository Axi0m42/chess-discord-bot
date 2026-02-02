-- Discord Chess Bot Database Schema
-- Migrated from Telegram to Discord
-- NOTE: Old Telegram data should be dropped before applying this schema
-- Discord IDs (snowflakes) are stored as TEXT since they exceed JavaScript's safe integer range

-- Player profile
CREATE TABLE IF NOT EXISTS players (
  discord_id TEXT PRIMARY KEY,
  username TEXT,
  display_name TEXT,
  estimated_elo INTEGER DEFAULT 1100,
  skill_level INTEGER DEFAULT 10 CHECK(skill_level >= 1 AND skill_level <= 20),
  games_played INTEGER DEFAULT 0,
  wins INTEGER DEFAULT 0,
  losses INTEGER DEFAULT 0,
  draws INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  last_active TEXT DEFAULT (datetime('now'))
);

-- Active and completed games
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

-- Move history for analysis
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

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_games_discord_id ON games(discord_id);
CREATE INDEX IF NOT EXISTS idx_games_channel_id ON games(channel_id);
CREATE INDEX IF NOT EXISTS idx_games_status ON games(status);
CREATE INDEX IF NOT EXISTS idx_games_discord_channel ON games(discord_id, channel_id);
CREATE INDEX IF NOT EXISTS idx_game_history_game_id ON game_history(game_id);
CREATE INDEX IF NOT EXISTS idx_players_skill_level ON players(skill_level);
