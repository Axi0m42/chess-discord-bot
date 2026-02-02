# ChessBro Discord Bot - Architecture Documentation

## System Overview

ChessBro is a Discord bot that allows users to play chess against an adaptive AI opponent. The bot runs as a serverless application on Cloudflare Workers, using D1 (SQLite) for persistent storage.

```
+------------------+      +-----------------------+      +------------------+
|                  |      |                       |      |                  |
|  Discord Client  +----->+  Discord Gateway/API  +----->+  Cloudflare      |
|  (User)          |      |                       |      |  Workers         |
|                  |<-----+                       |<-----+  (chess-discord- |
+------------------+      +-----------------------+      |   bot)           |
                                                         +--------+---------+
                                                                  |
                          +------------------+                    |
                          |                  |                    |
                          |  chess.com       |<-------------------+
                          |  (Board Images)  |                    |
                          |                  |                    |
                          +------------------+                    |
                                                                  |
                          +------------------+                    |
                          |                  |                    |
                          |  Lichess Cloud   |<-------------------+
                          |  Eval API        |                    |
                          |  (Optional)      |                    |
                          +------------------+                    |
                                                                  |
                          +------------------+                    |
                          |                  |                    |
                          |  Cloudflare D1   |<-------------------+
                          |  (SQLite)        |
                          |                  |
                          +------------------+
```

## Component Architecture

```
src/
+-- index.ts                 # Main entry point, HTTP request routing
|
+-- discord/
|   +-- verify.ts            # Discord signature verification
|   +-- commands.ts          # Slash command definitions
|   +-- handlers.ts          # Interaction request handlers
|   +-- embeds.ts            # Discord embed message builders
|
+-- bot/
|   +-- game.ts              # Core game logic and coordination
|   +-- messages.ts          # Message templates (alternative format)
|
+-- engine/
|   +-- board.ts             # Chess board operations (chess.js wrapper)
|   +-- simple-bot.ts        # Heuristic-based move selection
|   +-- lichess.ts           # Lichess Cloud Eval API integration
|   +-- elo.ts               # ELO calculation and skill mapping
|
+-- db/
|   +-- queries.ts           # Database access layer (D1)
|
+-- types/
    +-- index.ts             # TypeScript type definitions
```

## Component Descriptions

### Entry Point (index.ts)

The main worker entry point handles three types of HTTP requests:

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/` or `/health` | GET | Health check, returns system status |
| `/init-db` | POST | Initialize database schema (one-time setup) |
| `/*` (default) | POST | Discord interaction webhook endpoint |

All Discord interactions are routed through the POST handler after signature verification.

### Discord Layer

**verify.ts**
- Verifies incoming requests using Ed25519 signature validation
- Uses the `discord-interactions` library for cryptographic verification
- Validates `X-Signature-Ed25519` and `X-Signature-Timestamp` headers

**commands.ts**
- Defines all slash commands registered with Discord
- Exports command metadata for registration scripts
- Provides helper functions for parsing interaction data

**handlers.ts**
- Main interaction router that dispatches to command handlers
- Implements channel whitelist checking for child safety
- Handles all 8 slash commands: `newgame`, `move`, `board`, `stats`, `resign`, `level`, `skill`, `help`

**embeds.ts**
- Builds rich Discord embed messages with consistent styling
- Generates board image URLs using chess.com's dynamic board service
- Defines color scheme and message formatting

### Bot Logic Layer

**game.ts**
- Orchestrates game flow between player and bot
- Coordinates database updates, move validation, and bot responses
- Handles game state transitions (start, move, end, resign)

**messages.ts**
- Alternative message templates in English (embeds.ts uses German)
- Provides Lichess board image URL generation

### Chess Engine Layer

**board.ts**
- Thin wrapper around chess.js library
- Provides game creation, move validation, and state queries
- Implements move suggestion for invalid move feedback

**simple-bot.ts**
- Heuristic-based move selection for bot responses
- Evaluates moves based on captures, center control, development
- Adds controlled randomness based on target ELO

**lichess.ts**
- Integrates with Lichess Cloud Eval API for stronger move suggestions
- Implements skill-based move selection (top-N move weighting)
- Falls back to simple-bot when API is unavailable
- Includes rate limiting (1 request/second)

**elo.ts**
- Standard ELO calculation (K-factor 32)
- Skill level to ELO mapping (1-20 maps to 600-2500 ELO)
- Provides ELO descriptions for player feedback

### Data Access Layer

**queries.ts**
- All database operations using Cloudflare D1
- Implements atomic batch operations for data consistency
- Custom `DatabaseError` class for error handling

## Data Flow

### New Game Flow

```
User: /newgame [color]
        |
        v
+------------------+     +------------------+     +------------------+
| handlers.ts      |---->| game.ts          |---->| queries.ts       |
| handleNewGame()  |     | startNewGame()   |     | getOrCreatePlayer|
+------------------+     +------------------+     | createGame()     |
        |                        |                +------------------+
        |                        v
        |                +------------------+
        |                | simple-bot.ts    | (if player is black)
        |                | getBotMove()     |
        |                +------------------+
        v
+------------------+
| embeds.ts        |
| createGameStart  |
| Embed()          |
+------------------+
        |
        v
Discord Response (embed with board image)
```

### Player Move Flow

```
User: /move e4
        |
        v
+------------------+     +------------------+     +------------------+
| handlers.ts      |---->| game.ts          |---->| board.ts         |
| handleMove()     |     | processPlayer    |     | makeMove()       |
+------------------+     | Move()           |     +------------------+
                         +------------------+
                                 |
          +----------------------+----------------------+
          |                      |                      |
          v                      v                      v
    Invalid Move           Game Continues          Game Over
          |                      |                      |
          v                      v                      v
    Return error          Bot makes move         Update stats
    with suggestions      Update game state      Calculate new ELO
```

## Technology Stack

| Component | Technology | Purpose |
|-----------|------------|---------|
| Runtime | Cloudflare Workers | Serverless edge compute |
| Database | Cloudflare D1 (SQLite) | Persistent storage |
| Language | TypeScript | Type-safe development |
| Chess Logic | chess.js | Move validation, game rules |
| Discord SDK | discord-interactions | Signature verification |
| Board Images | chess.com dynboard | Visual board rendering |
| Move Analysis | Lichess Cloud Eval API | Optional stronger play |

## Cloudflare Workers Architecture

### Worker Configuration

The worker is configured via `wrangler.jsonc`:

```json
{
  "name": "chess-discord-bot",
  "main": "src/index.ts",
  "compatibility_date": "2026-01-28",
  "d1_databases": [{
    "binding": "DB",
    "database_name": "chess-bot-db"
  }]
}
```

### Environment Bindings

| Binding | Type | Description |
|---------|------|-------------|
| `DB` | D1Database | SQLite database for game state |
| `DISCORD_PUBLIC_KEY` | Secret | Discord app public key for verification |
| `DISCORD_APPLICATION_ID` | Secret | Discord application ID |
| `DISCORD_BOT_TOKEN` | Secret | Bot token for follow-up messages |
| `ALLOWED_CHANNEL_IDS` | Variable | Comma-separated channel whitelist |
| `BOT_USERNAME` | Variable | Bot display name |

### Request Lifecycle

1. Cloudflare receives HTTPS request at worker URL
2. Worker validates request signature against Discord public key
3. If valid, request body is parsed as Discord interaction
4. Interaction type determines response:
   - PING: Return PONG (Discord health check)
   - APPLICATION_COMMAND: Route to command handler
5. Handler queries/updates D1 database as needed
6. Response returned as JSON (Discord embed format)

### Scalability Characteristics

- **Stateless**: All state persisted in D1, workers are ephemeral
- **Edge-deployed**: Runs close to users globally
- **Auto-scaling**: Cloudflare handles concurrency automatically
- **Cold starts**: Minimal (TypeScript compiled, small bundle)

## Discord Interaction Flow

```
Discord Server
      |
      | (1) User types /command
      v
Discord Gateway
      |
      | (2) POST to registered webhook URL
      v
Cloudflare Worker
      |
      | (3) Verify signature
      | (4) Parse interaction
      | (5) Execute command logic
      | (6) Return response
      v
Discord Gateway
      |
      | (7) Display response to user
      v
Discord Server
```

### Interaction Types Handled

| Type | Value | Handler |
|------|-------|---------|
| PING | 1 | Return PONG (verification) |
| APPLICATION_COMMAND | 2 | Route to command handler |
| MESSAGE_COMPONENT | 3 | Not implemented |
| AUTOCOMPLETE | 4 | Not implemented |
| MODAL_SUBMIT | 5 | Not implemented |

### Response Types Used

| Type | Value | Usage |
|------|-------|-------|
| PONG | 1 | Discord verification |
| CHANNEL_MESSAGE_WITH_SOURCE | 4 | Standard command response |
| DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE | 5 | For slow operations |

## External Dependencies

### chess.js

Used for all chess logic:
- Move validation and generation
- Game state detection (check, checkmate, stalemate, draw)
- FEN and PGN handling
- Legal move enumeration

### discord-interactions

Provides Ed25519 signature verification via `verifyKey()` function.

### chess.com Dynamic Board

Board images are generated using chess.com's public service:
```
https://www.chess.com/dynboard?fen={fen}&board=green&piece=neo&size=3
```

Parameters:
- `fen`: URL-encoded FEN string
- `board`: Board style (green for kid-friendly)
- `piece`: Piece style (neo for modern look)
- `size`: Image size (3 = medium resolution)
- `flip`: Optional, flip board for black perspective

### Lichess Cloud Eval API (Optional)

When available, provides position evaluation:
```
https://lichess.org/api/cloud-eval?fen={fen}&multiPv=3
```

Rate limited to 1 request/second. Falls back to simple-bot on failure.
