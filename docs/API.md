# ChessBro Discord Bot - API Documentation

## Discord Slash Commands

All commands are registered as Discord application commands and accessed via the `/` prefix.

### /newgame

Start a new chess game against the bot.

**Options:**

| Name | Type | Required | Description |
|------|------|----------|-------------|
| `color` | STRING | No | Choose your color: `white` or `black`. Random if not specified. |

**Response:** Embed with welcome message, board image, and bot's first move (if playing black).

**Error Cases:**
- Already has active game in channel: Shows warning to use `/resign` first
- Invalid channel: Shows channel restriction error (if whitelist configured)

**Example Usage:**
```
/newgame
/newgame color:white
/newgame color:black
```

---

### /move

Make a chess move in your active game.

**Options:**

| Name | Type | Required | Description |
|------|------|----------|-------------|
| `notation` | STRING | Yes | Move in algebraic notation (e.g., e4, Nf3, O-O, exd5) |

**Response:** Embed showing your move, bot's response move, and updated board.

**Error Cases:**
- No active game: Prompts to start with `/newgame`
- Not your turn: Message indicating bot is still processing
- Invalid move: Shows error with up to 3 similar legal move suggestions

**Supported Notation:**
- Pawn moves: `e4`, `d5`, `a3`
- Piece moves: `Nf3`, `Bb5`, `Qd1`
- Captures: `exd5`, `Nxe4`, `Bxf7`
- Castling: `O-O` (kingside), `O-O-O` (queenside)
- Promotion: `e8=Q`, `a1=R`
- Check/Checkmate: `Qh7+`, `Qf7#`

**Example Usage:**
```
/move notation:e4
/move notation:Nf3
/move notation:O-O
```

---

### /board

Display the current board position.

**Options:** None

**Response:** Embed with current board image, turn indicator, and check status.

**Error Cases:**
- No active game: Prompts to start with `/newgame`

---

### /stats

View your chess statistics.

**Options:** None

**Response:** Embed showing:
- Current ELO rating and level description
- Total games played
- Wins, losses, draws
- Win rate percentage with progress bar

---

### /resign

Resign the current game.

**Options:** None

**Response:** Confirmation of resignation with ELO change.

**Side Effects:**
- Game marked as finished with loss result
- Player ELO updated (loss against bot ELO)
- Player stats updated (loss count incremented)

**Error Cases:**
- No active game: Shows message that there's no game to resign

---

### /level

View your current ELO level and progression.

**Options:** None

**Response:** Embed showing:
- Current ELO rating
- Level description
- Current skill setting
- Points needed for next level

---

### /skill

Set the bot difficulty level.

**Options:**

| Name | Type | Required | Description |
|------|------|----------|-------------|
| `level` | INTEGER | Yes | Bot skill level from 1-20 (20 is strongest) |

**Response:** Confirmation of new skill level.

**Skill Level Mapping:**

| Level Range | Description | Approx. ELO |
|-------------|-------------|-------------|
| 1-3 | Beginner | 600-800 |
| 4-6 | Novice | 800-1100 |
| 7-9 | Intermediate | 1100-1400 |
| 10-12 | Advanced | 1400-1700 |
| 13-15 | Expert | 1700-2000 |
| 16-18 | Master | 2000-2300 |
| 19-20 | Grandmaster | 2300-2500 |

**Error Cases:**
- Invalid level: Must be integer between 1 and 20

---

### /help

Display help information and available commands.

**Options:** None

**Response:** Welcome embed with command list and usage instructions.

---

## Internal HTTP Endpoints

These endpoints are accessed directly via HTTP, not through Discord.

### GET /health (or GET /)

Health check endpoint for monitoring.

**Request:** No parameters required.

**Response:**
```json
{
  "status": "ok",
  "platform": "discord",
  "timestamp": "2026-01-28T12:00:00.000Z"
}
```

**HTTP Status:** 200 OK

---

### POST /init-db

Initialize the database schema. Run once during deployment.

**Request:** No body required.

**Response (Success):**
```json
{
  "success": true,
  "message": "Database schema initialized"
}
```

**Response (Error):**
```json
{
  "success": false,
  "error": "Error message describing the failure"
}
```

**HTTP Status:** 200 OK (success) or 500 Internal Server Error (failure)

**Tables Created:**
- `players`
- `games`
- `game_history`

**Indexes Created:**
- `idx_games_discord_id`
- `idx_games_channel_id`
- `idx_games_status`
- `idx_game_history_game_id`

---

## Lichess Cloud Eval API Integration

The bot optionally integrates with the Lichess Cloud Evaluation API for stronger move suggestions.

### Endpoint

```
GET https://lichess.org/api/cloud-eval?fen={fen}&multiPv=3
```

### Request Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `fen` | String | URL-encoded FEN position |
| `multiPv` | Integer | Number of principal variations (set to 3) |

### Response Format

```json
{
  "fen": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
  "knodes": 13683,
  "depth": 36,
  "pvs": [
    {
      "moves": "c7c5 g1f3 d7d6",
      "cp": 50
    },
    {
      "moves": "e7e5 g1f3 b8c6",
      "cp": 44
    },
    {
      "moves": "c7c6 d2d4 d7d5",
      "cp": 42
    }
  ]
}
```

### Response Fields

| Field | Type | Description |
|-------|------|-------------|
| `fen` | String | Position evaluated |
| `knodes` | Integer | Thousands of nodes searched |
| `depth` | Integer | Search depth |
| `pvs` | Array | Principal variations |
| `pvs[].moves` | String | Space-separated UCI moves |
| `pvs[].cp` | Integer | Centipawn evaluation (positive = white advantage) |
| `pvs[].mate` | Integer | Moves to mate (positive = white wins, negative = black wins) |

### Error Handling

| Status | Meaning | Bot Behavior |
|--------|---------|--------------|
| 200 | Success | Use cloud evaluation |
| 404 | Position not in database | Fall back to simple-bot |
| 429 | Rate limited | Fall back to simple-bot |
| 5xx | Server error | Fall back to simple-bot |

### Rate Limiting

- Maximum 1 request per second
- Implemented via timestamp tracking in `lichess.ts`
- Automatic delay if requests are too frequent

---

## Discord Interaction Webhook

Discord sends all interactions to the configured webhook URL.

### Request Headers

| Header | Description |
|--------|-------------|
| `X-Signature-Ed25519` | Request signature |
| `X-Signature-Timestamp` | Unix timestamp of signature |
| `Content-Type` | `application/json` |

### Request Body (Application Command)

```json
{
  "id": "interaction_id",
  "application_id": "app_id",
  "type": 2,
  "token": "interaction_token",
  "guild_id": "server_id",
  "channel_id": "channel_id",
  "member": {
    "user": {
      "id": "user_id",
      "username": "username",
      "global_name": "Display Name"
    }
  },
  "data": {
    "id": "command_id",
    "name": "move",
    "options": [
      {
        "name": "notation",
        "type": 3,
        "value": "e4"
      }
    ]
  }
}
```

### Response Format

**Standard Message Response:**
```json
{
  "type": 4,
  "data": {
    "embeds": [{
      "title": "Title",
      "description": "Message content",
      "color": 5763719,
      "image": {
        "url": "https://chess.com/dynboard?..."
      },
      "footer": {
        "text": "Footer text"
      }
    }],
    "flags": 64
  }
}
```

**Response Types:**

| Type | Value | Usage |
|------|-------|-------|
| PONG | 1 | Response to PING verification |
| CHANNEL_MESSAGE_WITH_SOURCE | 4 | Normal response visible to all |

**Flags:**

| Flag | Value | Effect |
|------|-------|--------|
| EPHEMERAL | 64 | Message only visible to command user |

---

## Response Embeds

### Embed Structure

```typescript
interface DiscordEmbed {
  title?: string;
  description?: string;
  color?: number;
  image?: {
    url: string;
  };
  thumbnail?: {
    url: string;
  };
  footer?: {
    text: string;
    icon_url?: string;
  };
  fields?: Array<{
    name: string;
    value: string;
    inline?: boolean;
  }>;
  timestamp?: string;
}
```

### Color Codes

| Name | Hex | Decimal | Usage |
|------|-----|---------|-------|
| SUCCESS | #57F287 | 5763719 | Game start, victories |
| ERROR | #ED4245 | 15548997 | Errors, invalid moves, defeats |
| INFO | #5865F2 | 5793266 | Board display, stats |
| WARNING | #FEE75C | 16760156 | Warnings, check, resign |
| GOLD | #F1C40F | 15844367 | Victory celebrations |

### Board Image URL Format

```
https://www.chess.com/dynboard?fen={fen}&board=green&piece=neo&size=3[&flip=true]
```

| Parameter | Value | Description |
|-----------|-------|-------------|
| `fen` | URL-encoded | Current position in FEN |
| `board` | `green` | Kid-friendly green board |
| `piece` | `neo` | Modern piece style |
| `size` | `3` | Medium resolution |
| `flip` | `true` | Optional: flip for black perspective |
