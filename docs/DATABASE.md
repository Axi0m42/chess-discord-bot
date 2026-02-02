# Database Documentation

## ChessBro Discord Bot - Cloudflare D1 Database

This document provides comprehensive documentation for the ChessBro Discord Bot database schema, including entity relationships, query patterns, and Cloudflare D1-specific considerations.

---

## Table of Contents

1. [Entity Relationship Diagram](#entity-relationship-diagram)
2. [Schema Documentation](#schema-documentation)
3. [Index Documentation](#index-documentation)
4. [Query Patterns](#query-patterns)
5. [Data Retention Policy](#data-retention-policy)
6. [D1-Specific Considerations](#d1-specific-considerations)
7. [FEN Format Reference](#fen-format-reference)
8. [Migration Notes](#migration-notes)

---

## Entity Relationship Diagram

```
+---------------------------+
|         players           |
+---------------------------+
| PK discord_id      TEXT   |<---------+
|    username        TEXT   |          |
|    display_name    TEXT   |          |
|    estimated_elo   INT    |          |
|    skill_level     INT    |          |
|    games_played    INT    |          |
|    wins            INT    |          |
|    losses          INT    |          |
|    draws           INT    |          |
|    created_at      TEXT   |          |
|    last_active     TEXT   |          |
+---------------------------+          |
             |                         |
             | 1:N                     |
             v                         |
+---------------------------+          |
|          games            |          |
+---------------------------+          |
| PK id              TEXT   |<----+    |
| FK discord_id      TEXT   |-----+----+
|    channel_id      TEXT   |     |
|    fen             TEXT   |     |
|    pgn             TEXT   |     |
|    player_color    TEXT   |     |
|    bot_elo         INT    |     |
|    status          TEXT   |     |
|    result          TEXT   |     |
|    started_at      TEXT   |     |
|    last_move_at    TEXT   |     |
+---------------------------+     |
             |                    |
             | 1:N                |
             v                    |
+---------------------------+     |
|      game_history         |     |
+---------------------------+     |
| PK id              INT AI |     |
| FK game_id         TEXT   |-----+
|    move_number     INT    |
|    move            TEXT   |
|    fen_after       TEXT   |
|    is_player_move  INT    |
|    created_at      TEXT   |
+---------------------------+

Legend:
  PK = Primary Key
  FK = Foreign Key
  AI = AUTOINCREMENT
  INT = INTEGER
```

### Relationship Summary

| Parent | Child | Cardinality | Foreign Key | Description |
|--------|-------|-------------|-------------|-------------|
| players | games | 1:N | games.discord_id | One player can have many games |
| games | game_history | 1:N | game_history.game_id | One game contains many moves |

### Data Flow

```
Player Registration          Game Lifecycle              Move Recording
       |                           |                           |
       v                           v                           v
+-------------+            +---------------+           +----------------+
| Create/Get  |            | Create Game   |           | Add to History |
| Player      |----------->| (active)      |---------->| (per move)     |
+-------------+            +---------------+           +----------------+
                                  |                           |
                                  v                           v
                           +---------------+           +----------------+
                           | Update FEN/PGN|           | Update Game    |
                           | (each move)   |           | last_move_at   |
                           +---------------+           +----------------+
                                  |
                                  v
                           +---------------+
                           | Finish Game   |
                           | + Update Stats|
                           +---------------+
```

---

## Schema Documentation

### players

Stores Discord user profiles with chess statistics and skill configuration.

| Column | Type | Constraints | Default | Description |
|--------|------|-------------|---------|-------------|
| `discord_id` | TEXT | PRIMARY KEY | - | Discord snowflake ID (stored as TEXT to avoid JavaScript integer overflow) |
| `username` | TEXT | - | NULL | Discord username (e.g., "player123") |
| `display_name` | TEXT | - | NULL | Discord display name / nickname |
| `estimated_elo` | INTEGER | - | 1100 | Calculated Elo rating based on game results |
| `skill_level` | INTEGER | CHECK(1-20) | 10 | Maia bot difficulty level (1=beginner, 20=expert) |
| `games_played` | INTEGER | - | 0 | Total number of completed games |
| `wins` | INTEGER | - | 0 | Total wins against the bot |
| `losses` | INTEGER | - | 0 | Total losses against the bot |
| `draws` | INTEGER | - | 0 | Total draws against the bot |
| `created_at` | TEXT | - | datetime('now') | ISO 8601 timestamp of account creation |
| `last_active` | TEXT | - | datetime('now') | ISO 8601 timestamp of last activity |

**Design Notes:**

1. **Discord ID as TEXT**: Discord snowflake IDs are 64-bit integers that exceed JavaScript's `Number.MAX_SAFE_INTEGER` (2^53 - 1). Example:
   - Max Safe Integer: `9,007,199,254,740,991`
   - Discord Snowflake: `1,234,567,890,123,456,789`

2. **Skill Level Range**: The CHECK constraint (1-20) maps to Maia model variants:
   - 1-5: Beginner (ELO ~1100-1300)
   - 6-10: Intermediate (ELO ~1300-1500)
   - 11-15: Advanced (ELO ~1500-1700)
   - 16-20: Expert (ELO ~1700-1900)

3. **Statistics Invariant**: `wins + losses + draws = games_played`

---

### games

Stores chess game state including board position, move history, and game outcome.

| Column | Type | Constraints | Default | Description |
|--------|------|-------------|---------|-------------|
| `id` | TEXT | PRIMARY KEY | - | Unique game identifier (UUID v4) |
| `discord_id` | TEXT | NOT NULL, FOREIGN KEY | - | Reference to the player's Discord ID |
| `channel_id` | TEXT | NOT NULL | - | Discord channel where the game is being played |
| `fen` | TEXT | NOT NULL | - | Current board position in FEN notation |
| `pgn` | TEXT | - | '' | Portable Game Notation move history |
| `player_color` | TEXT | CHECK(white/black), NOT NULL | - | Color assigned to the human player |
| `bot_elo` | INTEGER | NOT NULL | - | Maia bot's Elo rating for this game |
| `status` | TEXT | CHECK(active/finished/abandoned) | 'active' | Current game lifecycle state |
| `result` | TEXT | - | NULL | Game outcome (e.g., "1-0", "0-1", "1/2-1/2") |
| `started_at` | TEXT | - | datetime('now') | ISO 8601 timestamp of game creation |
| `last_move_at` | TEXT | - | datetime('now') | ISO 8601 timestamp of most recent move |

**Status State Machine:**

```
              +--------+
              | active |
              +---+----+
                  |
       +----------+----------+
       |                     |
       v                     v
+----------+          +-----------+
| finished |          | abandoned |
+----------+          +-----------+
```

**Status Transitions:**
- `active` -> `finished`: Game ends via checkmate, stalemate, or resignation
- `active` -> `abandoned`: Player resigns mid-game or timeout

**Result Values:**
| Value | Meaning |
|-------|---------|
| `1-0` | White wins |
| `0-1` | Black wins |
| `1/2-1/2` | Draw |
| NULL | Game not yet finished |

**Design Constraint:** One active game per player per channel. Enforced at the application level.

---

### game_history

Stores individual moves for game replay and analysis.

| Column | Type | Constraints | Default | Description |
|--------|------|-------------|---------|-------------|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | - | Auto-incrementing move record ID |
| `game_id` | TEXT | NOT NULL, FOREIGN KEY | - | Reference to the parent game |
| `move_number` | INTEGER | NOT NULL | - | Sequential move number (1, 2, 3...) |
| `move` | TEXT | NOT NULL | - | Move in Standard Algebraic Notation (e.g., "e4", "Nf3") |
| `fen_after` | TEXT | NOT NULL | - | Board position after this move |
| `is_player_move` | INTEGER | NOT NULL | - | Boolean: 1 if human move, 0 if bot move |
| `created_at` | TEXT | - | datetime('now') | ISO 8601 timestamp of move execution |

**Design Notes:**

1. **Boolean Representation**: SQLite lacks a native BOOLEAN type; `is_player_move` uses INTEGER (0/1)

2. **Typical Record Count**: A standard game generates 40-80 move records (20-40 full moves)

3. **Reconstruction**: `fen_after` enables board state reconstruction at any point in the game

4. **Move Notation Examples**:
   - Pawn: `e4`, `d5`, `exd5`
   - Knight: `Nf3`, `Nc6`, `Nxe5`
   - Castling: `O-O` (kingside), `O-O-O` (queenside)
   - Check: `Qd7+`
   - Checkmate: `Qxf7#`

---

## Index Documentation

### Index Overview

| Index Name | Table | Column(s) | Type | Purpose |
|------------|-------|-----------|------|---------|
| `idx_games_discord_id` | games | discord_id | B-tree | Player game lookup |
| `idx_games_channel_id` | games | channel_id | B-tree | Channel game lookup |
| `idx_games_status` | games | status | B-tree | Status filtering |
| `idx_games_discord_channel` | games | (discord_id, channel_id) | Composite B-tree | Active game lookup |
| `idx_game_history_game_id` | game_history | game_id | B-tree | Move history retrieval |
| `idx_players_skill_level` | players | skill_level | B-tree | Skill analytics |

### Detailed Index Analysis

#### idx_games_discord_id

```sql
CREATE INDEX idx_games_discord_id ON games(discord_id);
```

**Purpose:** Fast lookup of all games for a specific player.

**Optimizes Queries:**
```sql
SELECT * FROM games WHERE discord_id = ?;
SELECT COUNT(*) FROM games WHERE discord_id = ?;
```

**Use Case:** `getAnyActiveGame()` - Finding if a player has any active game across all channels.

---

#### idx_games_channel_id

```sql
CREATE INDEX idx_games_channel_id ON games(channel_id);
```

**Purpose:** Find all games in a specific Discord channel.

**Optimizes Queries:**
```sql
SELECT * FROM games WHERE channel_id = ?;
```

**Use Case:** Channel moderation, listing active games in a server channel.

---

#### idx_games_status

```sql
CREATE INDEX idx_games_status ON games(status);
```

**Purpose:** Filter games by lifecycle state.

**Optimizes Queries:**
```sql
SELECT * FROM games WHERE status = 'active';
SELECT COUNT(*) FROM games WHERE status = 'finished';
```

**Use Case:** Cleanup operations, analytics on game completion rates.

**Selectivity Note:** With only 3 possible values (active/finished/abandoned), this index has low cardinality. It is most effective when combined with other conditions.

---

#### idx_games_discord_channel (Composite Index)

```sql
CREATE INDEX idx_games_discord_channel ON games(discord_id, channel_id);
```

**Purpose:** The most frequently used query pattern - finding a player's game in a specific channel.

**Optimizes Queries:**
```sql
SELECT * FROM games
WHERE discord_id = ? AND channel_id = ? AND status = 'active';
```

**Use Case:** `getActiveGame()` - Called before every move command to retrieve current game state.

**Why Composite:** A composite index on (discord_id, channel_id) is more efficient than using two separate indexes because:
1. Single index lookup instead of index intersection
2. Covers the most common access pattern
3. Can also satisfy queries on just `discord_id` (leftmost prefix)

---

#### idx_game_history_game_id

```sql
CREATE INDEX idx_game_history_game_id ON game_history(game_id);
```

**Purpose:** Retrieve all moves for a specific game.

**Optimizes Queries:**
```sql
SELECT * FROM game_history WHERE game_id = ? ORDER BY move_number;
```

**Use Case:** Game replay, move analysis, PGN generation.

---

#### idx_players_skill_level

```sql
CREATE INDEX idx_players_skill_level ON players(skill_level);
```

**Purpose:** Group players by difficulty preference for analytics.

**Optimizes Queries:**
```sql
SELECT skill_level, COUNT(*) FROM players GROUP BY skill_level;
SELECT * FROM players WHERE skill_level = ?;
```

**Use Case:** Analytics on skill distribution, finding players at similar levels.

---

## Query Patterns

### 1. Get or Create Player

Retrieves an existing player or creates a new one with default settings.

```sql
-- Step 1: Check for existing player
SELECT * FROM players WHERE discord_id = ?;

-- Step 2a: If exists, update activity
UPDATE players
SET last_active = datetime("now"),
    username = ?,
    display_name = ?
WHERE discord_id = ?;

-- Step 2b: If not exists, create new player
INSERT INTO players (discord_id, username, display_name, skill_level)
VALUES (?, ?, ?, 10);
```

**Performance:** O(1) with primary key lookup.

**Called From:** Every user interaction to ensure profile exists.

---

### 2. Find Active Game in Channel

Locates a player's active game in a specific channel.

```sql
SELECT * FROM games
WHERE discord_id = ?
  AND channel_id = ?
  AND status = 'active';
```

**Performance:** O(1) using `idx_games_discord_channel` composite index.

**Called From:** Before processing any move command.

---

### 3. Find Any Active Game (Cross-Channel)

Checks if a player has an active game in any channel.

```sql
SELECT * FROM games
WHERE discord_id = ?
  AND status = 'active';
```

**Performance:** O(1) using `idx_games_discord_id` index.

**Called From:** Pre-flight check before creating a new game.

---

### 4. Create New Game

Initializes a new chess game with the starting position.

```sql
INSERT INTO games (
    id, discord_id, channel_id, fen, pgn,
    player_color, bot_elo, status
)
VALUES (
    ?,  -- UUID generated in application
    ?,  -- Discord ID
    ?,  -- Channel ID
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',  -- Starting FEN
    '',  -- Empty PGN
    ?,  -- 'white' or 'black'
    ?,  -- Bot ELO based on skill_level
    'active'
);
```

**Performance:** O(1) insert.

**Called From:** `/play` command after verifying no active game exists.

---

### 5. Record Move and Update Game State

Stores a move in history and updates the game's current position.

```sql
-- Add move to history
INSERT INTO game_history (
    game_id, move_number, move, fen_after, is_player_move
)
VALUES (?, ?, ?, ?, ?);

-- Update game state
UPDATE games
SET fen = ?,
    pgn = ?,
    last_move_at = datetime("now")
WHERE id = ?;
```

**Performance:** O(1) for both operations.

**Called From:** After each move (player or bot).

---

### 6. Finish Game with Statistics (Atomic Batch)

Completes a game and updates player statistics atomically using D1 batch.

```sql
-- D1 Batch Operation (executes atomically)
-- Statement 1: Update game status
UPDATE games
SET status = 'finished',
    result = ?,
    last_move_at = datetime("now")
WHERE id = ?;

-- Statement 2: Update player statistics
UPDATE players
SET estimated_elo = ?,
    games_played = games_played + 1,
    wins = wins + ?,
    losses = losses + ?,
    draws = draws + ?,
    last_active = datetime("now")
WHERE discord_id = ?;
```

**TypeScript Implementation:**
```typescript
await db.batch([
    db.prepare('UPDATE games SET status = ?, result = ?, last_move_at = datetime("now") WHERE id = ?')
      .bind('finished', gameResult, gameId),
    db.prepare('UPDATE players SET estimated_elo = ?, games_played = games_played + 1, wins = wins + ?, losses = losses + ?, draws = draws + ?, last_active = datetime("now") WHERE discord_id = ?')
      .bind(newElo, winIncrement, lossIncrement, drawIncrement, discordId),
]);
```

**Performance:** O(1) for both operations, executed atomically.

**Called From:** Game completion (checkmate, resignation, draw).

---

### 7. Get Player Statistics

Retrieves full player profile with game statistics.

```sql
SELECT
    discord_id,
    username,
    display_name,
    estimated_elo,
    skill_level,
    games_played,
    wins,
    losses,
    draws,
    created_at,
    last_active
FROM players
WHERE discord_id = ?;
```

**Performance:** O(1) with primary key lookup.

**Called From:** `/stats` command.

---

### 8. Update Player Skill Level

Modifies the bot difficulty setting for a player.

```sql
UPDATE players
SET skill_level = ?
WHERE discord_id = ?;
```

**Validation:** Application ensures `skill_level` is between 1 and 20.

**Performance:** O(1) with primary key lookup.

**Called From:** `/difficulty` command.

---

### 9. Abandon All Active Games

Cleanup operation for player reset or moderation.

```sql
UPDATE games
SET status = 'abandoned',
    last_move_at = datetime("now")
WHERE discord_id = ?
  AND status = 'active';
```

**Performance:** O(n) where n = number of active games for the player (typically 0-1).

**Called From:** `/resign` command or admin cleanup.

---

### 10. Get Game Move History

Retrieves all moves for a game in order.

```sql
SELECT
    move_number,
    move,
    fen_after,
    is_player_move,
    created_at
FROM game_history
WHERE game_id = ?
ORDER BY id ASC;
```

**Performance:** O(m) where m = number of moves in the game.

**Called From:** Game replay, analysis, or PGN export.

---

## Data Retention Policy

### Recommended Retention Periods

| Data Type | Retention Period | Rationale |
|-----------|------------------|-----------|
| Player Profiles | Indefinite | Required for persistent statistics and preferences |
| Active Games | Until completion | Game state must persist for continuity |
| Finished Games | 90 days | Enables historical analysis and replay |
| Abandoned Games | 30 days | Low value; cleanup promptly |
| Game History (moves) | Same as parent game | Tied to game lifecycle |
| Inactive Players (0 games) | 1 year | Remove dormant accounts |

### Cleanup Queries

Run these via Cloudflare Workers Cron Triggers:

```sql
-- 1. Delete move history for old abandoned games (30 days)
DELETE FROM game_history
WHERE game_id IN (
    SELECT id FROM games
    WHERE status = 'abandoned'
      AND last_move_at < datetime('now', '-30 days')
);

-- 2. Delete abandoned games (30 days)
DELETE FROM games
WHERE status = 'abandoned'
  AND last_move_at < datetime('now', '-30 days');

-- 3. Delete move history for old finished games (90 days)
DELETE FROM game_history
WHERE game_id IN (
    SELECT id FROM games
    WHERE status = 'finished'
      AND last_move_at < datetime('now', '-90 days')
);

-- 4. Delete old finished games (90 days)
DELETE FROM games
WHERE status = 'finished'
  AND last_move_at < datetime('now', '-90 days');

-- 5. Remove inactive players with no games (1 year)
DELETE FROM players
WHERE last_active < datetime('now', '-1 year')
  AND games_played = 0;
```

### Implementation Recommendations

1. **Batch Processing**: Process deletions in batches of 100-500 rows to avoid transaction timeouts
2. **Off-Peak Execution**: Schedule cleanup during low-traffic hours
3. **Archival**: Consider archiving to Cloudflare R2 before deletion for compliance
4. **Monitoring**: Log deletion counts for capacity planning

---

## D1-Specific Considerations

### SQLite Type Limitations

| Limitation | Impact | Mitigation |
|------------|--------|------------|
| No native BOOLEAN | Cannot use TRUE/FALSE | Use INTEGER 0/1 for `is_player_move` |
| No DATETIME type | No native date arithmetic | Use TEXT with ISO 8601 format |
| No AUTO_INCREMENT on TEXT | Cannot auto-generate UUIDs | Generate UUIDs in application (crypto.randomUUID()) |
| Single-writer model | Concurrent writes queue | D1 handles automatically; batch for atomicity |
| No stored procedures | Cannot encapsulate logic | Implement in application layer |

### Discord ID Precision

Discord snowflake IDs are 64-bit integers. JavaScript's safe integer limit:

```
Number.MAX_SAFE_INTEGER: 9,007,199,254,740,991 (2^53 - 1)
Typical Discord ID:      1,234,567,890,123,456,789 (exceeds safe range)
```

**Solution:** Store Discord IDs as TEXT to preserve full precision.

```typescript
// Correct
const discordId: string = interaction.user.id;

// Incorrect (loses precision)
const discordId: number = parseInt(interaction.user.id);
```

### Batch Operations

D1 supports atomic batch execution for multi-statement transactions:

```typescript
const results = await db.batch([
    db.prepare('UPDATE games SET status = ? WHERE id = ?').bind('finished', gameId),
    db.prepare('UPDATE players SET wins = wins + 1 WHERE discord_id = ?').bind(discordId),
]);
// Both succeed or both fail
```

**Batch Limits:**
- Maximum 100 statements per batch
- All statements share a single transaction
- Total execution time must be under 30 seconds

### Parameterized Queries (SQL Injection Prevention)

Always use parameter binding:

```typescript
// CORRECT: Parameterized query
db.prepare('SELECT * FROM players WHERE discord_id = ?').bind(discordId);

// INCORRECT: String interpolation (vulnerable to injection)
db.prepare(`SELECT * FROM players WHERE discord_id = '${discordId}'`);
```

### Connection Management

D1 manages connections automatically:
- No connection pooling configuration required
- No explicit connection close needed
- Each Worker invocation gets a fresh connection
- Automatic retry on transient failures

### Read Replica Routing

D1 automatically routes queries to the nearest replica:
- Read operations go to nearest replica (global low latency)
- Write operations go to primary (consistency)
- Eventual consistency window: typically <100ms

### Resource Limits

| Resource | Limit |
|----------|-------|
| Database size | 10 GB |
| Row size | 10 MB |
| Query result size | 10 MB |
| Batch statements | 100 |
| Query execution time | 30 seconds |
| Rows returned per query | 100,000 |

### Timestamp Handling

SQLite/D1 uses `datetime('now')` for current UTC time:

```sql
-- Insert with current timestamp
INSERT INTO players (discord_id, created_at)
VALUES (?, datetime('now'));

-- Query recent activity
SELECT * FROM players
WHERE last_active > datetime('now', '-7 days');

-- Date arithmetic
SELECT * FROM games
WHERE started_at > datetime('now', '-30 days');
```

### Error Handling Patterns

```typescript
try {
    await db.prepare('INSERT INTO players (discord_id) VALUES (?)').bind(id).run();
} catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
        // Handle duplicate key - player already exists
    } else if (error.message.includes('CHECK constraint failed')) {
        // Handle invalid data - e.g., skill_level out of range
    } else if (error.message.includes('FOREIGN KEY constraint failed')) {
        // Handle referential integrity violation
    } else {
        // Unknown error - log and rethrow
        throw new DatabaseError('Unexpected database error', 'insert', error);
    }
}
```

---

## FEN Format Reference

FEN (Forsyth-Edwards Notation) encodes complete board state in a single string:

```
rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1
|                                             | |    |  | |
|                                             | |    |  | +-- Full move number
|                                             | |    |  +---- Half-move clock (50-move rule)
|                                             | |    +------- En passant target square
|                                             | +------------ Castling availability
|                                             +-------------- Active color (w/b)
+----------------------------------------------------------- Board position (rank 8 to 1)
```

### Field Breakdown

| Field | Example | Description |
|-------|---------|-------------|
| Piece placement | `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR` | Ranks 8-1, `/` separates ranks |
| Active color | `w` or `b` | Whose turn to move |
| Castling | `KQkq` | K=white kingside, Q=white queenside, k/q=black |
| En passant | `e3` or `-` | Target square for en passant capture |
| Half-move clock | `0` | Moves since pawn move or capture (50-move rule) |
| Full move | `1` | Increments after Black's move |

### Starting Position

```
rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1
```

### Piece Notation

| Symbol | Piece |
|--------|-------|
| K/k | King |
| Q/q | Queen |
| R/r | Rook |
| B/b | Bishop |
| N/n | Knight |
| P/p | Pawn |

Uppercase = White, Lowercase = Black

---

## Migration Notes

### Telegram to Discord Migration

This schema was migrated from a Telegram bot. Key changes:

| Original (Telegram) | New (Discord) | Change Description |
|---------------------|---------------|-------------------|
| `telegram_id` | `discord_id` | Renamed; both stored as TEXT |
| `chat_id` | `channel_id` | Renamed; enables per-channel game isolation |
| - | `skill_level` | New column for bot difficulty preference |
| - | `display_name` | New column for Discord global/display names |

### Applying Schema

```bash
# Local development
npx wrangler d1 execute chess-bot-db --local --file=src/db/schema.sql

# Production deployment
npx wrangler d1 execute chess-bot-db --remote --file=src/db/schema.sql
```

### Pre-Migration Cleanup

Before applying the new schema, drop existing Telegram data:

```sql
DROP TABLE IF EXISTS game_history;
DROP TABLE IF EXISTS games;
DROP TABLE IF EXISTS players;
```

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2024 | Initial Discord migration, D1 schema implementation |

---

## Quick Reference

### Common Operations

| Operation | Query Pattern |
|-----------|---------------|
| Player lookup | `SELECT * FROM players WHERE discord_id = ?` |
| Active game check | `SELECT * FROM games WHERE discord_id = ? AND channel_id = ? AND status = 'active'` |
| Record move | `INSERT INTO game_history (game_id, move_number, move, fen_after, is_player_move) VALUES (?, ?, ?, ?, ?)` |
| Update game | `UPDATE games SET fen = ?, pgn = ?, last_move_at = datetime("now") WHERE id = ?` |
| Get stats | `SELECT wins, losses, draws, estimated_elo FROM players WHERE discord_id = ?` |

### Index Usage Guide

| Query Type | Recommended Index |
|------------|-------------------|
| Find player's active game in channel | `idx_games_discord_channel` |
| Find any active game for player | `idx_games_discord_id` |
| List all games in channel | `idx_games_channel_id` |
| Find active games for cleanup | `idx_games_status` |
| Load game move history | `idx_game_history_game_id` |
