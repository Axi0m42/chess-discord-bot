# Claude Code Briefing: Adaptiver Schach-Telegram-Bot "MaiaChess"

## Projektübersicht

Erstelle einen Telegram-Bot, mit dem ein Kind selbstständig Schach spielen kann. Der Bot passt sich automatisch an das Spielniveau des Kindes an und spielt dabei "menschenähnlich" – also nicht wie ein Computer, der absichtlich Fehler macht, sondern wie ein echter menschlicher Spieler des entsprechenden Levels.

## Kernfeatures

### Must-Have (MVP)
1. **Telegram-Bot-Interface** - Spieler sendet Züge in algebraischer Notation (z.B. "e4", "Nf3")
2. **Schachbrett-Visualisierung** - Nach jedem Zug wird ein Bild des aktuellen Bretts gesendet
3. **Adaptive Schwierigkeit** - Bot startet bei ELO 1100 und passt sich basierend auf Spielergebnissen an
4. **Menschenähnliches Spielen** - Integration der Maia Chess Engine (trainiert auf echten menschlichen Partien)
5. **Spieler-Profil** - Speichert ELO-Schätzung und Spielhistorie pro Telegram-User

### Nice-to-Have (Phase 2)
- Spielanalyse nach Partieende ("Du hast hier einen Springer übersehen")
- Eröffnungsvorschläge basierend auf Spielerniveau
- Tägliche Schachpuzzles
- Statistiken und Fortschrittstracking

## Technologie-Stack (Cloudflare-basiert)

### Frontend/Bot-Handler
- **Cloudflare Workers** (TypeScript) - Webhook-Handler für Telegram Bot API
- **grammY Framework** - Telegram Bot Framework mit native Cloudflare Workers Support

### Backend/Engine
- **Cloudflare Workers** - API-Endpoints für Spiellogik
- **chess.js** - JavaScript-Bibliothek für Schachlogik und Zugvalidierung
- **Maia Chess Integration** - Für menschenähnliche Züge (siehe Architektur-Entscheidungen)

### Datenbank
- **Cloudflare D1** (SQLite) - Spielerprofile, laufende Partien, Spielhistorie

### Assets/Storage
- **Cloudflare R2** - Schachbrett-Bilder (generiert oder gecacht)

### Schachbrett-Rendering
- **chessboard-image** oder **chess-image-generator** (npm) - SVG/PNG-Generierung
- Alternative: Vorgerenderte Sprites + dynamische Komposition

## Architektur-Entscheidungen

### Maia Chess Integration

Maia ist eine KI, die auf Millionen echter menschlicher Schachpartien trainiert wurde. Sie spielt nicht "optimal" wie Stockfish, sondern macht die Züge, die ein Mensch mit dem entsprechenden ELO-Rating tatsächlich machen würde.

**Option A: Client-Side ONNX (Empfohlen für MVP)**
- Maia bietet ONNX-Modelle, die im Browser/Node.js laufen
- Verwende `onnxruntime-web` oder `onnxruntime-node`
- Modelle: maia_kdd_1100 bis maia_kdd_1900 (9 Stufen)
- Vorteil: Kein externer Server nötig, alles in Cloudflare Workers
- Quelle: https://github.com/CSSLab/maia-platform-frontend (MaiaEngineContext)

**Option B: Maia-2 API (Falls verfügbar)**
- Maia-2 ist ein einzelnes Modell, das sich dynamisch an jedes Level anpasst
- Benötigt GPU-Server (nicht direkt in Workers möglich)
- Alternative: Eigener Server mit Cloudflare Workers als Proxy

**Option C: Stockfish-Fallback**
- Falls Maia-Integration zu komplex: Stockfish mit skill-level Parameter
- Weniger "menschlich", aber einfacher zu implementieren
- UCI-Befehl: `setoption name Skill Level value X` (0-20)

### Empfehlung für MVP
Starte mit **Option A** (ONNX in Workers). Falls die Modellgröße für Workers zu groß ist (Workers haben 128MB Limit), nutze **Cloudflare Durable Objects** zum Caching des Modells oder wechsle zu einem externen Inference-Endpoint.

## Datenbankschema (D1)

```sql
-- Spieler-Profil
CREATE TABLE players (
  telegram_id INTEGER PRIMARY KEY,
  username TEXT,
  estimated_elo INTEGER DEFAULT 1100,
  games_played INTEGER DEFAULT 0,
  wins INTEGER DEFAULT 0,
  losses INTEGER DEFAULT 0,
  draws INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_active DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Laufende Partien
CREATE TABLE games (
  id TEXT PRIMARY KEY, -- UUID
  telegram_id INTEGER REFERENCES players(telegram_id),
  fen TEXT NOT NULL, -- Aktuelle Brettstellung
  pgn TEXT, -- Vollständige Zughistorie
  player_color TEXT CHECK(player_color IN ('white', 'black')),
  bot_elo INTEGER, -- ELO des Bots für diese Partie
  status TEXT CHECK(status IN ('active', 'finished', 'abandoned')),
  result TEXT, -- '1-0', '0-1', '1/2-1/2', NULL
  started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_move_at DATETIME
);

-- Spielhistorie (für Analyse)
CREATE TABLE game_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_id TEXT REFERENCES games(id),
  move_number INTEGER,
  move TEXT, -- SAN notation
  fen_after TEXT,
  player_time_ms INTEGER, -- Wie lange hat der Spieler überlegt
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## Telegram Bot Commands

```
/start - Begrüßung und Kurzanleitung
/newgame - Startet eine neue Partie (Bot wählt zufällig Farbe)
/newgame white - Neue Partie, Spieler spielt Weiß
/newgame black - Neue Partie, Spieler spielt Schwarz
/resign - Aufgeben
/draw - Remis anbieten
/board - Zeigt aktuelles Brett
/hint - Zeigt einen Zugvorschlag (optional)
/stats - Zeigt persönliche Statistiken
/level - Zeigt aktuelles geschätztes Spielniveau
```

## Zug-Eingabe

Der Bot akzeptiert Züge in Standard Algebraischer Notation (SAN):
- Bauernzüge: `e4`, `d5`, `exd5`
- Figurenzüge: `Nf3`, `Bb5`, `Qd1`
- Rochade: `O-O` (kurz), `O-O-O` (lang)
- Schach/Matt: `Qh7+`, `Qh7#`
- Mehrdeutige Züge: `Nbd2`, `R1e1`

**Fehlerbehandlung:**
- Ungültiger Zug → "Das ist kein gültiger Zug. Meintest du vielleicht X?"
- Unklarer Zug → "Welcher Springer? Nbd2 oder Nfd2?"

## Adaptiver Algorithmus

### ELO-Anpassung nach Partie
```
K-Faktor: 32 (Standard für neue Spieler)

Nach Gewinn gegen Bot mit ELO B:
  neues_elo = altes_elo + K * (1 - erwartetes_ergebnis)
  
Nach Verlust:
  neues_elo = altes_elo + K * (0 - erwartetes_ergebnis)

erwartetes_ergebnis = 1 / (1 + 10^((B - altes_elo) / 400))
```

### Bot-ELO-Auswahl
- Wähle Maia-Modell basierend auf Spieler-ELO
- Füge leichte Varianz hinzu (±50-100 ELO) für Abwechslung
- Verfügbare Maia-Modelle: 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900

## Projektstruktur

```
chess-telegram-bot/
├── src/
│   ├── index.ts              # Worker Entry Point
│   ├── bot/
│   │   ├── commands.ts       # Telegram Command Handler
│   │   ├── game.ts           # Spiellogik
│   │   └── messages.ts       # Nachrichtenformatierung
│   ├── engine/
│   │   ├── maia.ts           # Maia Engine Wrapper
│   │   ├── elo.ts            # ELO-Berechnung
│   │   └── board.ts          # Brettstellung und Validierung
│   ├── db/
│   │   ├── schema.sql        # D1 Schema
│   │   └── queries.ts        # Datenbankabfragen
│   ├── rendering/
│   │   └── board-image.ts    # Schachbrett-Bildgenerierung
│   └── types/
│       └── index.ts          # TypeScript Types
├── wrangler.toml             # Cloudflare Workers Config
├── package.json
└── tsconfig.json
```

## Wrangler.toml (Cloudflare Config)

```toml
name = "chess-telegram-bot"
main = "src/index.ts"
compatibility_date = "2024-01-01"

[vars]
BOT_USERNAME = "MaiaChessBot"

[[d1_databases]]
binding = "DB"
database_name = "chess-bot-db"
database_id = "<wird bei `wrangler d1 create` generiert>"

[[r2_buckets]]
binding = "ASSETS"
bucket_name = "chess-assets"

# Secrets (via `wrangler secret put`):
# - TELEGRAM_BOT_TOKEN
# - TELEGRAM_WEBHOOK_SECRET
```

## Setup-Schritte

1. **Telegram Bot erstellen**
   - Nachricht an @BotFather: `/newbot`
   - Bot-Namen wählen (z.B. "MaiaChess Bot")
   - Token speichern

2. **Cloudflare Setup**
   ```bash
   npm create cloudflare@latest chess-telegram-bot
   cd chess-telegram-bot
   wrangler d1 create chess-bot-db
   wrangler r2 bucket create chess-assets
   wrangler secret put TELEGRAM_BOT_TOKEN
   ```

3. **Dependencies installieren**
   ```bash
   npm install grammy chess.js onnxruntime-web
   npm install -D @cloudflare/workers-types
   ```

4. **Webhook registrieren**
   Nach Deploy: `https://your-worker.workers.dev/webhook/register`

## Wichtige Hinweise für die Implementierung

### Cloudflare Workers Limitierungen
- **CPU Time**: 50ms (Free), 30s (Paid) - Maia-Inference muss schnell sein!
- **Memory**: 128MB - ONNX-Modelle könnten eng werden
- **Subrequest Limit**: 50 (Free), 1000 (Paid) pro Request

### Fallback-Strategie
Falls ONNX in Workers nicht performant genug ist:
1. Nutze einen externen Inference-Service (z.B. Hugging Face Inference API)
2. Oder deploye Maia auf einem eigenen Server und rufe von Workers aus auf
3. Oder nutze Stockfish mit skill-level als MVP

### Kindgerechte UX
- Freundliche, ermutigende Nachrichten
- Emojis verwenden (♟️♚♛)
- Nach Niederlagen: "Gut gespielt! Möchtest du es nochmal versuchen?"
- Fortschritts-Feedback: "Du wirst immer besser! Dein Level ist jetzt 1250."

## Referenzen

- Maia Chess GitHub: https://github.com/CSSLab/maia-chess
- Maia-2 Paper: https://openreview.net/forum?id=XWlkhRn14K
- Maia Platform Frontend: https://github.com/CSSLab/maia-platform-frontend
- grammY Cloudflare Guide: https://grammy.dev/hosting/cloudflare-workers-nodejs
- chess.js: https://github.com/jhlywa/chess.js
- Cloudflare Workers Telegram Template: https://github.com/cvzi/telegram-bot-cloudflare

## Erste Schritte für Claude Code

1. Projekt mit `npm create cloudflare@latest` initialisieren
2. D1-Datenbank und Schema erstellen
3. Basis-Bot mit grammY aufsetzen (echo-test)
4. chess.js für Spiellogik integrieren
5. Schachbrett-Rendering implementieren
6. Maia-Engine einbinden (ONNX oder Fallback)
7. ELO-System und Datenbank-Persistenz
8. Testen und deployen

---

*Dieses Briefing wurde erstellt für die Entwicklung eines kindgerechten, adaptiven Schach-Bots mit Cloudflare-Stack und menschenähnlicher KI.*
