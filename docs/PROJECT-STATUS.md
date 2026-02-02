# Chess Discord Bot - Project Status

**Stand:** 2. Februar 2026
**Version:** v0.1.0-alpha
**Status:** ⚠️ **PAUSIERT** - Funktionsfähig aber mit Einschränkungen

---

## 🎯 Was funktioniert

### ✅ Implementiert und getestet

| Feature | Status | Notizen |
|---------|--------|---------|
| `/newgame` Command | ✅ Funktioniert | Startet neues Spiel mit Buttons |
| Figurenauswahl | ✅ Funktioniert | Buttons zeigen verfügbare Figuren |
| Züge ausführen | ✅ Funktioniert | UCI-Format, validiert durch chess.js |
| Bot-Gegenzüge | ✅ Funktioniert | Lichess API Integration |
| Spielbrett-Anzeige | ✅ Funktioniert | lichess.org/export/fen.gif |
| `/resign` Command | ✅ Funktioniert | Mit Bestätigungs-Dialog |
| D1 Database | ✅ Funktioniert | Spieler, Spiele, Move History |
| ELO System | ✅ Implementiert | Anpassung nach Spielen |

---

## 🐛 Behobene Probleme

### 1. Deferred Response Webhook Issue

**Problem:**
Nach `/newgame` blieb "ChessBro denkt nach..." stecken.

**Root Cause:**
- Verwendete `POST` zu `/webhooks/{app}/{token}`
- Korrekt ist `PATCH` zu `/webhooks/{app}/{token}/messages/@original`

**Lösung:**
```typescript
// src/discord/handlers.ts:1259
const url = `https://discord.com/api/v10/webhooks/${applicationId}/${interactionToken}/messages/@original`;
method: 'PATCH'
```

### 2. Invalid Discord Button Emojis

**Problem:**
Discord API lehnte alle Buttons ab: `COMPONENT_INVALID_EMOJI`

**Root Cause:**
Unicode Schach-Symbole (♔, ♕, ♖) sind Text-Zeichen, keine Discord Emojis.

**Lösung:**
Alle `emoji: { name: ... }` Properties entfernt, Symbole im Label-Text:
```typescript
// Vorher
{ label: "Springer A2", emoji: { name: '\u265e' } }

// Nachher
{ label: "♞ Springer A2" }
```

**Betroffene Dateien:**
- `src/discord/components.ts` - Alle Button-Komponenten

---

## ⚠️ Bekannte Einschränkungen

### Discord Platform Limitations

| Limitation | Impact | Workaround |
|------------|--------|------------|
| **3-Sekunden Timeout** | Gelegentlich "Interaktion fehlgeschlagen" | User muss erneut klicken |
| **Kein Server-Push** | Kann User nicht proaktiv benachrichtigen | - |
| **Type 7 Response** | Muss synchron in <3s antworten | Optimierung nötig |

### Performance Issues

**Timing-Analyse (Worst Case):**
```
Cold Start:         100-500ms
D1 Query:            50-200ms
Bot Calculation:    100-1000ms
Discord API:        100-300ms
------------------------
TOTAL:             350-2000ms
```

**Bei >3000ms:** Discord zeigt "Interaktion fehlgeschlagen"

**Beobachtung:**
Tritt intermittierend auf, vor allem bei:
- Cold Starts (erster Request nach Pause)
- Komplexen Stellungen (längere Bot-Berechnung)
- Netzwerk-Latenz

---

## 🏗️ Architektur

### Tech Stack

```
Discord Bot (Interactions API)
    ↓
Cloudflare Workers (TypeScript)
    ↓
├─ D1 Database (SQLite)
├─ Lichess API (Bot Moves)
└─ lichess.org (Board Images)
```

### Verzeichnisstruktur

```
src/
├── bot/              # Game logic
│   ├── game.ts       # Game state management
│   └── messages.ts   # Message templates
├── db/               # Database
│   └── queries.ts    # D1 queries
├── discord/          # Discord integration
│   ├── handlers.ts   # Interaction handlers
│   ├── commands.ts   # Slash command definitions
│   ├── components.ts # Button components
│   ├── embeds.ts     # Embed creators
│   └── verify.ts     # Signature verification
├── engine/           # Chess engine
│   ├── board.ts      # chess.js wrapper
│   ├── lichess.ts    # Lichess API client
│   └── simple-bot.ts # Fallback bot
├── types/            # TypeScript types
│   └── index.ts
└── index.ts          # Worker entry point
```

### Database Schema

```sql
-- Spieler
CREATE TABLE players (
  discord_id TEXT PRIMARY KEY,
  username TEXT,
  display_name TEXT,
  estimated_elo INTEGER DEFAULT 1100,
  games_played INTEGER DEFAULT 0,
  wins INTEGER DEFAULT 0,
  losses INTEGER DEFAULT 0,
  draws INTEGER DEFAULT 0
);

-- Spiele
CREATE TABLE games (
  id TEXT PRIMARY KEY,
  discord_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  fen TEXT NOT NULL,
  pgn TEXT DEFAULT '',
  player_color TEXT CHECK(player_color IN ('white', 'black')),
  bot_elo INTEGER NOT NULL,
  status TEXT CHECK(status IN ('active', 'finished', 'abandoned')),
  result TEXT,
  started_at TEXT DEFAULT (datetime('now')),
  last_move_at TEXT DEFAULT (datetime('now'))
);

-- Zug-Historie
CREATE TABLE game_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_id TEXT NOT NULL,
  move_number INTEGER NOT NULL,
  move TEXT NOT NULL,
  fen_after TEXT NOT NULL,
  is_player_move INTEGER NOT NULL
);
```

---

## 🔄 Git Status

### Letzter Commit

```
Version: v0.1.0-alpha
Branch: main
Date: 2026-02-02
```

### Geänderte Dateien

```
src/discord/handlers.ts    # Fixed deferred response + logging
src/discord/components.ts  # Removed invalid emoji properties
docs/PROJECT-STATUS.md     # This file
docs/DEBUG-STATUS.md       # Debug history
```

---

## 🚀 Next Steps (wenn Fortsetzung gewünscht)

### Kurzfristig (Performance)

1. **Database Optimierung**
   - Connection pooling
   - Query-Caching
   - Composite indices

2. **Bot-Engine Optimierung**
   - Lokaler WASM Stockfish statt Lichess API
   - Move calculation caching
   - Opening book

3. **Cold Start Reduktion**
   - Keep-alive Ping
   - Lazy loading
   - Kleinere Bundle-Size

### Langfristig (Features)

1. **Spielmodi**
   - Zeitkontrolle (Blitz, Rapid)
   - Rated/Unrated
   - Custom Bot-Level

2. **Social Features**
   - Leaderboard
   - Match History
   - Achievements

3. **Platform Migration?**
   - Telegram Bot (10-30s timeout statt 3s)
   - Web App (unbegrenzt, WebSocket)
   - Hybrid (Discord + Web)

---

## 📊 Deployment

### Cloudflare Worker

```bash
# Deploy
npm run deploy

# Logs
npx wrangler tail --format pretty

# Secrets
npx wrangler secret put DISCORD_BOT_TOKEN
npx wrangler secret put DISCORD_PUBLIC_KEY
npx wrangler secret put DISCORD_APPLICATION_ID
```

### Discord Bot Setup

```bash
# Register commands
npm run register-commands
```

**Bot URL:**
`https://chess-discord-bot.chessbro.workers.dev`

**Discord Application ID:**
`1467538818918780948`

---

## 🤔 Überlegungen

### Pro Discord
- ✅ Große User-Base
- ✅ Einfache Distribution (Bot-Link)
- ✅ Keine separate App nötig

### Contra Discord
- ❌ 3-Sekunden Timeout zu strikt
- ❌ Keine Echtzeit-Updates
- ❌ Komplexe Optimierung nötig

### Alternative: Telegram
- ✅ 10-30s Timeout (entspannter)
- ✅ Bessere Bot-API
- ✅ Inline-Buttons ohne Timeout-Stress
- ❌ Kleinere User-Base

### Alternative: Web App
- ✅ Volle Kontrolle
- ✅ WebSocket für Echtzeit
- ✅ Keine Platform-Limits
- ❌ Mehr Entwicklungsaufwand
- ❌ Separate Hosting nötig

---

## 📝 Lessons Learned

1. **Discord Emojis ≠ Unicode Symbols**
   Button emojis müssen echte Discord Emojis sein, nicht Unicode-Text.

2. **Deferred Responses**
   Type 5 (DEFERRED) erfordert PATCH zu `/messages/@original`, nicht POST.

3. **3-Sekunden-Limit ist hart**
   Discord hat null Toleranz für langsame Responses bei Button-Interaktionen.

4. **Cloudflare Workers Cold Start**
   Unvermeidbar, muss in Performance-Budget einkalkuliert werden.

5. **Platform-Choice wichtig**
   Für interaktive Games ist Telegram besser geeignet als Discord.

---

## 📚 Nützliche Links

- [Discord Interactions API](https://discord.com/developers/docs/interactions/receiving-and-responding)
- [Cloudflare Workers Docs](https://developers.cloudflare.com/workers/)
- [D1 Database Docs](https://developers.cloudflare.com/d1/)
- [Lichess API](https://lichess.org/api)
- [chess.js Library](https://github.com/jhlywa/chess.js)

---

## 📞 Support

Bei Fragen oder Fortsetzung des Projekts:
- GitHub Issues
- Code ist dokumentiert und wartbar
- Tests vorhanden (vitest)

---

**Projekt pausiert am 2. Februar 2026.**
**Grundfunktionalität vorhanden, aber Discord-Limitierungen machen Production-Einsatz fragwürdig.**
