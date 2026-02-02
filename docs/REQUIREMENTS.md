# ChessBro Discord Bot - Requirements Specification

## Overview

This document defines the functional and non-functional requirements for the ChessBro Discord Bot, a chess application designed for children. The bot runs on Cloudflare Workers with D1 database and provides an interactive chess experience through Discord slash commands.

---

## 1. Functional Requirements

### 1.1 Command: /newgame [color]

**Description:** Initiates a new chess game against the bot. Players can optionally specify their preferred color (white or black). If no color is provided, assignment is random.

| ID | Requirement | Priority | Description |
|----|-------------|----------|-------------|
| FR-1.1 | Game creation | Must | System creates a new game instance with unique identifier |
| FR-1.2 | Color selection | Must | Accept optional parameter: white, black, or random (default) |
| FR-1.3 | Single game limit | Must | Only one active game per user per channel allowed |
| FR-1.4 | Initial board display | Must | Show starting position after game creation |
| FR-1.5 | Bot first move | Must | If player chooses black, bot makes opening move automatically |

### 1.2 Command: /move <notation>

**Description:** Executes a chess move using standard algebraic notation. Supports pawn moves (e4), piece moves (Nf3), captures (exd5), castling (O-O, O-O-O), and promotions (e8=Q).

| ID | Requirement | Priority | Description |
|----|-------------|----------|-------------|
| FR-2.1 | Notation parsing | Must | Accept standard algebraic notation (SAN) |
| FR-2.2 | Move validation | Must | Validate move legality against current position |
| FR-2.3 | Board update | Must | Update and display board after valid move |
| FR-2.4 | Bot response | Must | Bot calculates and executes counter-move |
| FR-2.5 | Error feedback | Must | Provide helpful message for invalid moves |
| FR-2.6 | Game state detection | Must | Detect check, checkmate, stalemate, and draws |

### 1.3 Command: /board

**Description:** Displays the current board position as an embedded image. The board orientation matches the player's color perspective.

| ID | Requirement | Priority | Description |
|----|-------------|----------|-------------|
| FR-3.1 | Visual display | Must | Render board as embedded image |
| FR-3.2 | Player orientation | Must | Orient board from player's color perspective |
| FR-3.3 | Turn indicator | Must | Show whose turn it is to move |
| FR-3.4 | Check indicator | Should | Display check status when applicable |
| FR-3.5 | Move history | Should | Show last move made highlighted |

### 1.4 Command: /stats

**Description:** Shows the player's game statistics including wins, losses, draws, win rate percentage, and total games played.

| ID | Requirement | Priority | Description |
|----|-------------|----------|-------------|
| FR-4.1 | Win/loss/draw count | Must | Display total wins, losses, and draws |
| FR-4.2 | Total games | Must | Show total number of games played |
| FR-4.3 | Win rate | Must | Calculate and display win rate percentage |
| FR-4.4 | Visual presentation | Should | Use embedded format with progress indicators |
| FR-4.5 | Skill level display | Should | Show current bot difficulty setting |

### 1.5 Command: /resign

**Description:** Allows the player to resign the current game. The game ends, statistics are updated with a loss, and ELO is adjusted accordingly.

| ID | Requirement | Priority | Description |
|----|-------------|----------|-------------|
| FR-5.1 | Game termination | Must | End the current active game |
| FR-5.2 | Stats update | Must | Record result as a loss in player statistics |
| FR-5.3 | ELO adjustment | Must | Adjust player ELO rating appropriately |
| FR-5.4 | Confirmation | Must | Display confirmation message |
| FR-5.5 | Encouragement | Should | Show encouraging message to motivate continued play |

### 1.6 Command: /level

**Description:** Displays the player's current ELO rating level with a descriptive tier name and visual representation.

| ID | Requirement | Priority | Description |
|----|-------------|----------|-------------|
| FR-6.1 | ELO display | Must | Show current estimated ELO rating |
| FR-6.2 | Level tier | Must | Display descriptive tier name (Beginner, Intermediate, etc.) |
| FR-6.3 | Progress indicator | Should | Show progress toward next tier |
| FR-6.4 | Rating history | Could | Display recent rating changes |

### 1.7 Command: /skill <1-20>

**Description:** Sets the bot's difficulty level from 1 (easiest) to 20 (hardest). This setting persists across sessions.

| ID | Requirement | Priority | Description |
|----|-------------|----------|-------------|
| FR-7.1 | Level range | Must | Accept integer values from 1 to 20 |
| FR-7.2 | Validation | Must | Reject values outside valid range with error message |
| FR-7.3 | Persistence | Must | Save setting to database for future games |
| FR-7.4 | Confirmation | Must | Display confirmation with new skill level |
| FR-7.5 | Description | Should | Show difficulty description for selected level |

### 1.8 Command: /help

**Description:** Displays a help message listing all available commands with their descriptions and usage examples.

| ID | Requirement | Priority | Description |
|----|-------------|----------|-------------|
| FR-8.1 | Command list | Must | List all 8 available commands |
| FR-8.2 | Descriptions | Must | Provide brief description for each command |
| FR-8.3 | Usage examples | Should | Include example usage for commands with parameters |
| FR-8.4 | Notation guide | Should | Include basic algebraic notation reference |

---

## 2. Non-Functional Requirements

### 2.1 Performance

| ID | Requirement | Target | Description |
|----|-------------|--------|-------------|
| NFR-1.1 | Response time | < 100ms | All commands must respond within 100 milliseconds |
| NFR-1.2 | Cold start | < 500ms | Worker cold start must complete within 500ms |
| NFR-1.3 | Bot move calculation | < 2s | Bot move generation including API calls within 2 seconds |
| NFR-1.4 | Database queries | < 50ms | Individual D1 queries must complete within 50ms |
| NFR-1.5 | Concurrent games | 1000+ | Support at least 1000 simultaneous active games |

### 2.2 Security

| ID | Requirement | Implementation | Description |
|----|-------------|----------------|-------------|
| NFR-2.1 | Request validation | Ed25519 signature | Verify all Discord requests using Ed25519 signatures |
| NFR-2.2 | Input sanitization | Strict validation | Validate all user inputs, especially move notation |
| NFR-2.3 | Secrets management | Cloudflare Secrets | Store API keys and tokens in Cloudflare Secrets |
| NFR-2.4 | SQL injection prevention | Prepared statements | Use parameterized queries for all database operations |
| NFR-2.5 | Rate limiting | Discord rate limits | Respect Discord API rate limits |

### 2.3 Availability

| ID | Requirement | Target | Description |
|----|-------------|--------|-------------|
| NFR-3.1 | Uptime | 99.9% | Service availability target of 99.9% |
| NFR-3.2 | Data durability | 99.99% | No loss of game state or player statistics |
| NFR-3.3 | Graceful degradation | Required | Continue operation if Lichess API unavailable |
| NFR-3.4 | Error recovery | Automatic | Automatic recovery from transient failures |
| NFR-3.5 | Global availability | Edge deployment | Deploy to Cloudflare edge for worldwide access |

### 2.4 Scalability

| ID | Requirement | Target | Description |
|----|-------------|--------|-------------|
| NFR-4.1 | Horizontal scaling | Automatic | Cloudflare Workers auto-scale based on demand |
| NFR-4.2 | Database scaling | D1 limits | Operate within Cloudflare D1 free tier (500MB) |
| NFR-4.3 | Cost efficiency | Free tier | Remain within Cloudflare free tier limits |

### 2.5 Usability

| ID | Requirement | Target | Description |
|----|-------------|--------|-------------|
| NFR-5.1 | Language | English | All messages in English |
| NFR-5.2 | Child-friendly | Required | Age-appropriate language and encouragement |
| NFR-5.3 | Error messages | Helpful | Non-technical, actionable error messages |
| NFR-5.4 | Discoverability | Slash commands | Full slash command autocomplete support |

---

## 3. User Stories

### US-1: Starting a New Game

**As a** young chess player,
**I want** to start a new chess game against the bot,
**So that** I can practice and improve my chess skills in a fun environment.

### US-2: Making Chess Moves

**As a** player in an active game,
**I want** to make moves using standard chess notation,
**So that** I can play the game naturally while learning proper notation.

### US-3: Viewing the Board

**As a** player thinking about my next move,
**I want** to see the current board position clearly,
**So that** I can analyze the position and plan my strategy.

### US-4: Tracking My Statistics

**As a** player who wants to improve,
**I want** to view my win/loss record and performance statistics,
**So that** I can track my progress over time.

### US-5: Resigning a Game

**As a** player in a difficult position,
**I want** to resign the current game gracefully,
**So that** I can start fresh with a new game.

### US-6: Checking My Level

**As a** competitive player,
**I want** to see my current ELO rating and skill level,
**So that** I understand my chess ability and can set improvement goals.

### US-7: Adjusting Bot Difficulty

**As a** player seeking appropriate challenge,
**I want** to adjust how difficult the bot plays,
**So that** I can have games that match my current skill level.

### US-8: Learning the Commands

**As a** new user of the bot,
**I want** to see all available commands and how to use them,
**So that** I can quickly learn how to interact with the bot.

---

## 4. Acceptance Criteria

### 4.1 /newgame [color]

| Criteria ID | Scenario | Expected Result | Status |
|-------------|----------|-----------------|--------|
| AC-1.1 | User runs `/newgame` without parameters | Game created with random color assignment | Pending |
| AC-1.2 | User runs `/newgame white` | Game created with user playing white | Pending |
| AC-1.3 | User runs `/newgame black` | Game created with user playing black, bot moves first | Pending |
| AC-1.4 | User runs `/newgame` with active game | Error message indicating existing game | Pending |
| AC-1.5 | Game creation successful | Initial board position displayed in embed | Pending |
| AC-1.6 | Response time | Command responds within 100ms | Pending |

### 4.2 /move <notation>

| Criteria ID | Scenario | Expected Result | Status |
|-------------|----------|-----------------|--------|
| AC-2.1 | Valid pawn move (e4) | Move executed, board updated, bot responds | Pending |
| AC-2.2 | Valid piece move (Nf3) | Move executed, board updated, bot responds | Pending |
| AC-2.3 | Valid castling (O-O) | Castling executed if legal | Pending |
| AC-2.4 | Valid capture (exd5) | Capture executed, board updated | Pending |
| AC-2.5 | Invalid move notation | Helpful error message with notation guide | Pending |
| AC-2.6 | Illegal move attempt | Error explaining why move is illegal | Pending |
| AC-2.7 | Move results in checkmate | Game ends, winner announced, stats updated | Pending |
| AC-2.8 | Move results in stalemate | Game ends as draw, stats updated | Pending |
| AC-2.9 | No active game | Error message suggesting /newgame | Pending |
| AC-2.10 | Response time | Command responds within 100ms (bot move < 2s) | Pending |

### 4.3 /board

| Criteria ID | Scenario | Expected Result | Status |
|-------------|----------|-----------------|--------|
| AC-3.1 | Active game exists | Current board position displayed as image | Pending |
| AC-3.2 | Player is white | Board shown from white's perspective | Pending |
| AC-3.3 | Player is black | Board shown from black's perspective | Pending |
| AC-3.4 | King is in check | Check indicator displayed | Pending |
| AC-3.5 | No active game | Error message suggesting /newgame | Pending |
| AC-3.6 | Response time | Command responds within 100ms | Pending |

### 4.4 /stats

| Criteria ID | Scenario | Expected Result | Status |
|-------------|----------|-----------------|--------|
| AC-4.1 | User has played games | Statistics displayed (W/L/D, total, win rate) | Pending |
| AC-4.2 | User has no games | Zero statistics with encouraging message | Pending |
| AC-4.3 | Win rate calculation | Accurate percentage displayed | Pending |
| AC-4.4 | Visual formatting | Embedded message with clear layout | Pending |
| AC-4.5 | Response time | Command responds within 100ms | Pending |

### 4.5 /resign

| Criteria ID | Scenario | Expected Result | Status |
|-------------|----------|-----------------|--------|
| AC-5.1 | Active game exists | Game ends, loss recorded | Pending |
| AC-5.2 | Statistics update | Loss added to player record | Pending |
| AC-5.3 | ELO adjustment | Player ELO decreased appropriately | Pending |
| AC-5.4 | Confirmation message | Friendly confirmation with encouragement | Pending |
| AC-5.5 | No active game | Error message indicating no game to resign | Pending |
| AC-5.6 | Response time | Command responds within 100ms | Pending |

### 4.6 /level

| Criteria ID | Scenario | Expected Result | Status |
|-------------|----------|-----------------|--------|
| AC-6.1 | User has ELO rating | ELO value and tier name displayed | Pending |
| AC-6.2 | New user | Default ELO (e.g., 1200) displayed | Pending |
| AC-6.3 | Tier classification | Appropriate tier (Beginner/Intermediate/etc.) | Pending |
| AC-6.4 | Visual presentation | Embedded message with progress indicator | Pending |
| AC-6.5 | Response time | Command responds within 100ms | Pending |

### 4.7 /skill <1-20>

| Criteria ID | Scenario | Expected Result | Status |
|-------------|----------|-----------------|--------|
| AC-7.1 | Valid level (e.g., /skill 10) | Skill level saved, confirmation shown | Pending |
| AC-7.2 | Level 1 selected | Easiest difficulty confirmed | Pending |
| AC-7.3 | Level 20 selected | Hardest difficulty confirmed | Pending |
| AC-7.4 | Invalid level (0 or 21) | Error with valid range reminder | Pending |
| AC-7.5 | Non-numeric input | Error requesting valid number | Pending |
| AC-7.6 | Persistence check | Skill level retained after session | Pending |
| AC-7.7 | Response time | Command responds within 100ms | Pending |

### 4.8 /help

| Criteria ID | Scenario | Expected Result | Status |
|-------------|----------|-----------------|--------|
| AC-8.1 | Command executed | All 8 commands listed with descriptions | Pending |
| AC-8.2 | Usage examples | Examples provided for parameterized commands | Pending |
| AC-8.3 | Notation reference | Basic algebraic notation guide included | Pending |
| AC-8.4 | Formatting | Clear, readable embedded message | Pending |
| AC-8.5 | Response time | Command responds within 100ms | Pending |

---

## 5. Technical Constraints

### 5.1 Runtime Environment
- **Platform:** Cloudflare Workers (V8 isolate)
- **CPU Limit:** 10ms soft limit, 30s wall clock maximum
- **Memory:** No persistent memory between requests
- **Dependencies:** Pure JavaScript (no native modules)

### 5.2 Database
- **Type:** Cloudflare D1 (SQLite-compatible)
- **Storage:** 500MB free tier limit
- **Queries:** Must use prepared statements

### 5.3 External APIs
- **Lichess Cloud Eval:** For bot move suggestions
- **Timeout:** 5-second maximum with fallback
- **Fallback:** Simple evaluation when API unavailable

---

## 6. Compliance Requirements

| Requirement | Description |
|-------------|-------------|
| COPPA Compliance | No collection of PII beyond Discord user ID |
| Discord ToS | Full compliance with Discord Terms of Service |
| Data Retention | Game data retained for statistics only |
| Child Safety | Age-appropriate content and interactions |

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-01 | ChessBro Team | Initial requirements specification |
