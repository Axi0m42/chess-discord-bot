# ChessBro Kids-Friendly UX Design

## Executive Summary

This document outlines a complete UX redesign for ChessBro Discord bot, transforming the current text-based algebraic notation system into a tap-friendly, visual interface suitable for children learning chess.

**Problem Statement**: Children need to type complex algebraic notation like `/move notation:Nf6` which creates friction and frustration.

**Solution**: A button-based, visual interaction system that guides children through each move with zero typing required.

---

## Design Principles

1. **Zero Typing Required** - All moves made through taps/clicks
2. **Visual Feedback** - Every action has clear, colorful responses
3. **Error Prevention** - Only show legal moves, no invalid states
4. **Encouraging Tone** - Positive reinforcement at every step
5. **Progressive Disclosure** - Simple start, reveal complexity gradually

---

## New Command Structure

### Simplified Commands

| Old Command | New Command | Change |
|-------------|-------------|--------|
| `/newgame` | `/play` | Shorter, friendlier |
| `/move notation:Nf6` | REMOVED | Replaced by button interface |
| `/board` | Keep | Still useful |
| `/stats` | `/me` | More personal |
| `/level` | Merged into `/me` | Reduce command count |
| `/skill` | `/difficulty` | Clearer naming |
| `/resign` | Button only | Prevent accidental use |
| NEW | `/help` | Always accessible |

---

## Core Interaction Flow

### Flow 1: Starting a New Game

```
User types: /play
           |
           v
+--------------------------------------------------+
|  CHESSBRO GAME START                              |
|  ================================================ |
|                                                   |
|  Hey [Name]! Ready to play chess?                |
|                                                   |
|  Pick your pieces:                               |
|                                                   |
|  [  WHITE PIECES  ]  [  BLACK PIECES  ]          |
|      (You go first)     (Bot goes first)          |
|                                                   |
|             [  SURPRISE ME!  ]                   |
|                                                   |
+--------------------------------------------------+
```

**Discord Components:**
```json
{
  "components": [
    {
      "type": 1,
      "components": [
        {
          "type": 2,
          "style": 1,
          "label": "White Pieces",
          "emoji": { "name": "white_large_square" },
          "custom_id": "newgame_white"
        },
        {
          "type": 2,
          "style": 5,
          "label": "Black Pieces",
          "emoji": { "name": "black_large_square" },
          "custom_id": "newgame_black"
        }
      ]
    },
    {
      "type": 1,
      "components": [
        {
          "type": 2,
          "style": 2,
          "label": "Surprise Me!",
          "emoji": { "name": "game_die" },
          "custom_id": "newgame_random"
        }
      ]
    }
  ]
}
```

---

### Flow 2: Making a Move (THE CORE INNOVATION)

#### Phase 1: Piece Selection

After viewing the board, children see a clear "Your Turn!" message with available pieces.

```
+--------------------------------------------------+
|  YOUR TURN!                                       |
|  ================================================ |
|                                                   |
|  [BOARD IMAGE with highlighted movable pieces]   |
|                                                   |
|  Tap the piece you want to move:                 |
|                                                   |
|  Row 1: [ Pawn a2 ] [ Pawn b2 ] [ Pawn c2 ] ...  |
|  Row 2: [ Pawn d2 ] [ Pawn e2 ] [ Pawn f2 ] ...  |
|  Row 3: [ Knight b1] [ Knight g1]                |
|                                                   |
|  [ Show More Pieces v ]                          |
|                                                   |
+--------------------------------------------------+
```

**Key Design Decisions:**
- Only show pieces that CAN move (have legal moves)
- Group by piece type for easier scanning
- Use emojis for piece icons
- Limit to 5 buttons per row (Discord max)
- "Show More" for positions with many movable pieces

**Discord Components:**
```json
{
  "components": [
    {
      "type": 1,
      "components": [
        { "type": 2, "style": 1, "emoji": {"name": "white_circle"}, "label": "a2", "custom_id": "select_a2" },
        { "type": 2, "style": 1, "emoji": {"name": "white_circle"}, "label": "b2", "custom_id": "select_b2" },
        { "type": 2, "style": 1, "emoji": {"name": "white_circle"}, "label": "c2", "custom_id": "select_c2" },
        { "type": 2, "style": 1, "emoji": {"name": "white_circle"}, "label": "d2", "custom_id": "select_d2" },
        { "type": 2, "style": 1, "emoji": {"name": "white_circle"}, "label": "e2", "custom_id": "select_e2" }
      ]
    },
    {
      "type": 1,
      "components": [
        { "type": 2, "style": 1, "emoji": {"name": "white_circle"}, "label": "f2", "custom_id": "select_f2" },
        { "type": 2, "style": 1, "emoji": {"name": "white_circle"}, "label": "g2", "custom_id": "select_g2" },
        { "type": 2, "style": 1, "emoji": {"name": "white_circle"}, "label": "h2", "custom_id": "select_h2" },
        { "type": 2, "style": 3, "emoji": {"name": "horse"}, "label": "Knight b1", "custom_id": "select_b1" },
        { "type": 2, "style": 3, "emoji": {"name": "horse"}, "label": "Knight g1", "custom_id": "select_g1" }
      ]
    }
  ]
}
```

#### Phase 2: Destination Selection

After selecting a piece, show ONLY valid destination squares.

```
+--------------------------------------------------+
|  MOVE YOUR PAWN                                   |
|  ================================================ |
|                                                   |
|  [BOARD IMAGE with piece highlighted + arrows    |
|   showing possible moves]                         |
|                                                   |
|  Selected: Pawn on e2                            |
|  Where do you want to go?                        |
|                                                   |
|  [ e3 - One step ] [ e4 - Two steps! ]           |
|                                                   |
|  [ <- Pick different piece ]                     |
|                                                   |
+--------------------------------------------------+
```

**For pieces with captures:**
```
+--------------------------------------------------+
|  MOVE YOUR KNIGHT                                 |
|  ================================================ |
|                                                   |
|  [BOARD IMAGE with Knight and move options]      |
|                                                   |
|  Selected: Knight on f3                          |
|  Where do you want to go?                        |
|                                                   |
|  [ e5 ]  [ g5 ]  [ d4 ]  [ h4 ]                  |
|  [ CAPTURE d2! ]   <-- highlighted in red        |
|                                                   |
|  [ <- Pick different piece ]                     |
|                                                   |
+--------------------------------------------------+
```

**Discord Components for destination:**
```json
{
  "components": [
    {
      "type": 1,
      "components": [
        { "type": 2, "style": 1, "label": "e3", "custom_id": "move_e2e3" },
        { "type": 2, "style": 3, "label": "e4 (2 squares!)", "custom_id": "move_e2e4" }
      ]
    },
    {
      "type": 1,
      "components": [
        { "type": 2, "style": 2, "label": "Pick different piece", "custom_id": "cancel_selection" }
      ]
    }
  ]
}
```

---

### Flow 3: Special Moves

#### Castling

When castling is available, show it as a special option:

```
+--------------------------------------------------+
|  MOVE YOUR KING                                   |
|  ================================================ |
|                                                   |
|  [BOARD IMAGE]                                   |
|                                                   |
|  Special move available!                         |
|                                                   |
|  [ CASTLE KINGSIDE ]  King moves right,          |
|                        Rook jumps over!           |
|                                                   |
|  [ CASTLE QUEENSIDE ] King moves left,           |
|                        Rook jumps over!           |
|                                                   |
|  Or move normally:                               |
|  [ d1 ] [ d2 ] [ e2 ] [ f1 ] [ f2 ]              |
|                                                   |
+--------------------------------------------------+
```

**Button styling:**
- Castling buttons: Green (style 3) with castle emoji
- Labels explain what happens in simple terms
- Visual indicator on board showing castle path

#### Pawn Promotion

When a pawn reaches the end:

```
+--------------------------------------------------+
|  PAWN PROMOTION!                                  |
|  ================================================ |
|                                                   |
|  [BOARD IMAGE with pawn at 8th rank]             |
|                                                   |
|  Your pawn made it to the end!                   |
|  Pick a new piece:                               |
|                                                   |
|  [ QUEEN ]  [ ROOK ]  [ BISHOP ]  [ KNIGHT ]    |
|    (Best!)   (Strong)  (Diagonal) (Jumpy!)       |
|                                                   |
|  Tip: Queens are usually the best choice!        |
|                                                   |
+--------------------------------------------------+
```

**Components:**
```json
{
  "components": [
    {
      "type": 1,
      "components": [
        { "type": 2, "style": 3, "emoji": {"name": "crown"}, "label": "Queen (Best!)", "custom_id": "promote_q" },
        { "type": 2, "style": 1, "emoji": {"name": "castle"}, "label": "Rook", "custom_id": "promote_r" },
        { "type": 2, "style": 1, "emoji": {"name": "diamond_shape_with_a_dot_inside"}, "label": "Bishop", "custom_id": "promote_b" },
        { "type": 2, "style": 1, "emoji": {"name": "horse"}, "label": "Knight", "custom_id": "promote_n" }
      ]
    }
  ]
}
```

---

### Flow 4: Game Status Messages

#### Check Warning

```
+--------------------------------------------------+
|  WATCH OUT! YOUR KING IS IN CHECK!               |
|  ================================================ |
|                                                   |
|  [BOARD IMAGE with King highlighted in red]     |
|                                                   |
|  You MUST protect your King!                     |
|                                                   |
|  Safe moves:                                     |
|  [ Block with Bishop d5 ]                        |
|  [ Move King to f1 ]                             |
|  [ Capture attacker with Qxe4 ]                  |
|                                                   |
+--------------------------------------------------+
```

**Key Features:**
- Only show moves that get out of check
- Clear explanation of what "check" means
- Urgent color scheme (yellow/orange)

#### Checkmate (Player Wins)

```
+--------------------------------------------------+
|  CHECKMATE! YOU WIN!                              |
|  ================================================ |
|                                                   |
|  [BOARD IMAGE - final position]                  |
|                                                   |
|  AMAZING JOB! You trapped the King!              |
|                                                   |
|  Your rating: 850 -> 875 (+25)                   |
|                                                   |
|  [ PLAY AGAIN! ]  [ See My Stats ]               |
|                                                   |
|  "Keep practicing and you'll be a grandmaster!"  |
|                                                   |
+--------------------------------------------------+
```

#### Checkmate (Bot Wins)

```
+--------------------------------------------------+
|  CHECKMATE - GAME OVER                            |
|  ================================================ |
|                                                   |
|  [BOARD IMAGE - final position]                  |
|                                                   |
|  Good try! The bot got your King this time.      |
|                                                   |
|  But you're learning with every game!            |
|  Your rating: 850 -> 835 (-15)                   |
|                                                   |
|  [ TRY AGAIN! ]  [ Make it Easier ]              |
|                                                   |
|  Tip: "Try to protect your King better!"         |
|                                                   |
+--------------------------------------------------+
```

---

## Board Visualization Enhancements

### Enhanced Board Image Generation

Current: Static board from chess.com

New: Custom board with overlays showing:
1. **Last move** - Highlighted squares (from/to)
2. **Possible moves** - Green dots on destination squares
3. **Check indicator** - Red glow around King
4. **Threatened pieces** - Orange outline

**Implementation Options:**

Option A: Use Lichess board API with annotations
```
https://lichess1.org/export/fen.gif?
  fen={fen}
  &lastMove={from}{to}
  &check={square}
```

Option B: Generate custom board images using sharp library
- More control over styling
- Can add kid-friendly themes
- Requires more development effort

Option C: Use chess.com dynamic board with custom styling
```
https://www.chess.com/dynboard?
  fen={fen}
  &board=green          // Kid-friendly green board
  &piece=neo            // Clean piece style
  &size=3               // Good size for Discord
  &coordinates=outside  // Show a-h, 1-8 labels
```

**Recommendation:** Start with Option C, migrate to Option B for full control.

---

## Emoji Reference for Pieces

Use consistent, recognizable emojis:

| Piece | White | Black | Alternative |
|-------|-------|-------|-------------|
| King | crown | crown (black) | Custom emoji |
| Queen | princess | black_heart | Custom emoji |
| Rook | castle | building_construction | Custom emoji |
| Bishop | church | kaaba | Custom emoji |
| Knight | horse | horse_racing | Custom emoji |
| Pawn | white_circle | black_circle | Custom emoji |

**Recommendation:** Create custom Discord emojis for cleaner presentation:
- `:w_king:` `:b_king:`
- `:w_queen:` `:b_queen:`
- `:w_rook:` `:b_rook:`
- etc.

---

## Progressive Disclosure Levels

### Level 1: Beginner (Default)

- Only 4 pieces shown at a time
- Extensive hints on every screen
- Move suggestions highlighted
- "Did you know?" tips after each move

### Level 2: Intermediate

- All movable pieces shown
- Minimal hints
- No move suggestions
- Faster interface

### Level 3: Advanced (Opt-in)

- Optional algebraic notation display
- Timer support
- Move history visible
- Analysis mode

**Unlock System:**
- Level 2 unlocks after 10 games
- Level 3 unlocks after 25 games
- Can manually switch via `/difficulty`

---

## Quick Actions Panel

Always-visible utility buttons after board display:

```
+--------------------------------------------------+
|  [BOARD IMAGE]                                   |
|                                                   |
|  Quick Actions:                                  |
|  [ Hint? ]  [ Undo? ]  [ Give Up ]  [ Rules ]   |
|                                                   |
+--------------------------------------------------+
```

### Hint Button

Shows the best move for current position:
```
+--------------------------------------------------+
|  HINT                                             |
|  ================================================ |
|                                                   |
|  Try moving your Knight to f3!                   |
|                                                   |
|  [ Show me on the board ]  [ Thanks! ]           |
|                                                   |
+--------------------------------------------------+
```

- Limited to 3 hints per game
- Shows count: "Hints left: 2"
- Costs points if used

### Undo Button

```
+--------------------------------------------------+
|  UNDO MOVE?                                       |
|  ================================================ |
|                                                   |
|  Want to take back your last move?               |
|  (You can only undo once per turn)               |
|                                                   |
|  [ Yes, undo it ]  [ No, keep playing ]          |
|                                                   |
+--------------------------------------------------+
```

- Only available immediately after player move
- Limited to 2 undos per game
- Not available in "challenge mode"

### Give Up Button

Requires confirmation to prevent accidents:

```
+--------------------------------------------------+
|  RESIGN GAME?                                     |
|  ================================================ |
|                                                   |
|  Are you sure you want to give up?               |
|  You'll lose this game, but that's okay!         |
|                                                   |
|  [ Yes, I give up ]  [ No, keep playing! ]       |
|                                                   |
+--------------------------------------------------+
```

---

## Stats Screen Redesign (`/me`)

```
+--------------------------------------------------+
|  YOUR CHESS JOURNEY                               |
|  ================================================ |
|                                                   |
|  [AVATAR] PlayerName                             |
|                                                   |
|  LEVEL: Brave Knight                             |
|  Rating: 875 ELO                                 |
|  [==========------] 75% to next level            |
|                                                   |
|  GAMES                                           |
|  Played: 42                                      |
|  Won: 28 (67%)                                   |
|  Lost: 12                                        |
|  Draws: 2                                        |
|                                                   |
|  ACHIEVEMENTS                                    |
|  [First Win] [10 Games] [Checkmate Master]       |
|                                                   |
|  [ Play a Game ]  [ Leaderboard ]                |
|                                                   |
+--------------------------------------------------+
```

### Level Titles (Kid-Friendly)

| ELO Range | Title | Badge Emoji |
|-----------|-------|-------------|
| 0-599 | Little Pawn | pawn emoji |
| 600-799 | Brave Knight | horse emoji |
| 800-999 | Clever Bishop | bishop emoji |
| 1000-1199 | Mighty Rook | castle emoji |
| 1200-1399 | Royal Queen | crown emoji |
| 1400-1599 | Chess Champion | trophy emoji |
| 1600+ | Grandmaster | star emoji |

---

## Error Handling

### No Active Game

```
+--------------------------------------------------+
|  NO GAME FOUND                                    |
|  ================================================ |
|                                                   |
|  You don't have a game going right now.          |
|                                                   |
|  [ Start a New Game! ]                           |
|                                                   |
+--------------------------------------------------+
```

### Interaction Timeout (15 min Discord limit)

```
+--------------------------------------------------+
|  BUTTON EXPIRED                                   |
|  ================================================ |
|                                                   |
|  These buttons are too old!                      |
|  Don't worry, your game is saved.                |
|                                                   |
|  [ Show My Game ]                                |
|                                                   |
+--------------------------------------------------+
```

### Rate Limiting

```
+--------------------------------------------------+
|  SLOW DOWN!                                       |
|  ================================================ |
|                                                   |
|  You're clicking too fast!                       |
|  Take a breath and try again in 3 seconds.       |
|                                                   |
+--------------------------------------------------+
```

---

## Implementation Architecture

### New Interaction Types to Handle

```typescript
// New custom_id patterns to handle:

// Game Start
"newgame_white" | "newgame_black" | "newgame_random"

// Piece Selection
"select_{square}"  // e.g., "select_e2", "select_b1"

// Move Execution
"move_{from}{to}"  // e.g., "move_e2e4", "move_g1f3"
"move_{from}{to}_{promotion}"  // e.g., "move_e7e8_q"

// Special Moves
"castle_kingside" | "castle_queenside"

// UI Navigation
"cancel_selection"
"show_more_pieces"
"show_board"

// Game Actions
"hint_request"
"undo_request"
"undo_confirm"
"resign_request"
"resign_confirm"

// Post-Game
"play_again"
"view_stats"
"change_difficulty"
```

### State Management

Store selection state in the interaction custom_id to avoid database lookups:

```typescript
// Encode state in custom_id
// Format: "action_fromSquare_toSquare_flags"

// Example: User selected piece on e2
custom_id: "dest_e2"

// Example: User promoting pawn from e7 to e8
custom_id: "promote_e7e8_q"
```

### Database Changes

Add session state table for in-progress moves:

```sql
CREATE TABLE IF NOT EXISTS move_sessions (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  selected_square TEXT,  -- Current piece selection
  created_at INTEGER DEFAULT (unixepoch()),
  expires_at INTEGER,    -- 15 min timeout (Discord limit)
  FOREIGN KEY (game_id) REFERENCES games(id)
);
```

---

## Message Component Limits (Discord)

Important Discord constraints to respect:

- Max 5 action rows per message
- Max 5 buttons per action row
- Max 25 total components per message
- Button labels: max 80 characters
- Custom ID: max 100 characters
- Interactions expire after 15 minutes

### Pagination Strategy

When more than 20 pieces can move (rare but possible):

1. Show first 15 pieces across 3 rows
2. Add "Show more..." button
3. Clicking replaces message with next page
4. "Go back" button on subsequent pages

---

## Mobile Optimization

Discord mobile considerations:

1. **Large tap targets** - Buttons should be easily tappable
2. **Minimal scrolling** - Most important info at top
3. **Landscape friendly** - Board image scales well
4. **Fast loading** - Keep images optimized

---

## Accessibility Notes

1. **Color alone never conveys meaning** - Add icons/text
2. **Clear button labels** - Not just squares, describe the action
3. **Screen reader friendly** - Embed descriptions are readable
4. **Sufficient contrast** - Follow Discord's design system

---

## Testing Plan

### User Testing (with actual kids)

1. **Age 6-8**: Can they start a game unassisted?
2. **Age 9-11**: Can they complete a full game?
3. **Age 12+**: Do they find it too "kiddy"?

### Metrics to Track

- Time to first move
- Moves requiring hints
- Games completed vs abandoned
- Return player rate
- Error message frequency

---

## Rollout Strategy

### Phase 1: Beta (Invite-only)
- Test with small group of families
- Gather feedback
- Fix critical issues

### Phase 2: Opt-in
- Keep old `/move` command working
- New players get button interface
- Existing players can switch via `/settings`

### Phase 3: Default
- Button interface becomes default
- `/move` command deprecated with warning
- Full transition after 30 days

---

## Appendix A: Custom ID Reference

```typescript
// Complete custom_id patterns

const CUSTOM_ID_PATTERNS = {
  // New Game Flow
  newGameWhite: 'newgame_white',
  newGameBlack: 'newgame_black',
  newGameRandom: 'newgame_random',

  // Piece Selection
  selectSquare: (sq: string) => `select_${sq}`,

  // Move Execution
  makeMove: (from: string, to: string) => `move_${from}${to}`,
  makeMoveWithPromo: (from: string, to: string, promo: string) =>
    `move_${from}${to}_${promo}`,

  // Castling
  castleKingside: 'castle_k',
  castleQueenside: 'castle_q',

  // Navigation
  cancelSelection: 'cancel_sel',
  showMorePieces: 'more_pieces',
  showBoard: 'show_board',
  goBack: 'go_back',

  // Game Actions
  requestHint: 'hint',
  requestUndo: 'undo',
  confirmUndo: 'undo_yes',
  cancelUndo: 'undo_no',
  requestResign: 'resign',
  confirmResign: 'resign_yes',
  cancelResign: 'resign_no',

  // Post-Game
  playAgain: 'play_again',
  viewStats: 'view_stats',
  changeDifficulty: 'difficulty',
};
```

---

## Appendix B: Message Templates (German)

```typescript
const MESSAGES_DE = {
  yourTurn: 'Du bist dran! Waehle eine Figur:',
  selectDestination: 'Wohin soll dein {piece} ziehen?',
  checkWarning: 'Achtung! Dein Koenig steht im Schach!',
  moveComplete: 'Gut gemacht! Dein Zug: {move}',
  botThinking: 'Ich ueberlege...',
  botMoved: 'Mein Zug: {move}',

  promotion: {
    title: 'Bauer-Umwandlung!',
    description: 'Dein Bauer hat das Ende erreicht! Waehle eine neue Figur:',
    tip: 'Tipp: Die Dame ist meistens die beste Wahl!',
  },

  gameOver: {
    youWin: 'Schachmatt! Du hast gewonnen!',
    youLose: 'Schachmatt! Diesmal habe ich gewonnen.',
    draw: 'Unentschieden! Gutes Spiel!',
  },

  hints: {
    remaining: 'Hinweise uebrig: {count}',
    suggestion: 'Versuch es mit: {move}',
    noHints: 'Keine Hinweise mehr uebrig!',
  },

  errors: {
    noGame: 'Du hast gerade kein Spiel. Starte eines mit /play!',
    expired: 'Diese Buttons sind abgelaufen. Druecke /board fuer neue.',
    tooFast: 'Nicht so schnell! Warte kurz...',
  },
};
```

---

## Summary

This redesign transforms ChessBro from a text-command chess bot into an accessible, visual, tap-based experience perfect for children. By leveraging Discord's button components, we eliminate the friction of algebraic notation while maintaining the full functionality of chess.

Key improvements:
1. **Zero typing** - 100% button-based moves
2. **Visual guidance** - Clear board with highlighted options
3. **Error prevention** - Only show legal moves
4. **Kid-friendly language** - Simple, encouraging messages
5. **Progressive complexity** - Grows with the player

The implementation requires:
- New message component handlers
- Enhanced board visualization
- Session state management
- Phased rollout strategy
