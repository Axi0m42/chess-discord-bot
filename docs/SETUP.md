# ChessBro Discord Bot - Developer Setup Guide

This guide walks you through setting up the ChessBro Discord Bot for local development.

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** v20.0.0 or higher
- **npm** v9.0.0 or higher
- **Wrangler CLI** (installed automatically via npm)
- **Git** for version control
- A **Discord Developer Account** at [discord.com/developers](https://discord.com/developers/applications)

Verify your Node.js installation:

```bash
node --version  # Should be v20.0.0 or higher
npm --version   # Should be v9.0.0 or higher
```

## Step 1: Clone and Install Dependencies

```bash
cd /Users/jhildburg/Documents/Development/chess-telegram-bot
npm install
```

This installs all required dependencies including:
- `chess.js` - Chess move validation and game logic
- `discord-interactions` - Discord interaction verification
- `wrangler` - Cloudflare Workers CLI

## Step 2: Create a Discord Application

1. Go to the [Discord Developer Portal](https://discord.com/developers/applications)
2. Click **"New Application"** and name it (e.g., "ChessBro Bot")
3. Navigate to the **"Bot"** section in the left sidebar
4. Click **"Add Bot"** if prompted
5. Copy and save the following values:

| Setting | Location | Description |
|---------|----------|-------------|
| Application ID | General Information | Your app's unique identifier |
| Public Key | General Information | Used to verify incoming requests |
| Bot Token | Bot > Reset Token | Secret token for API calls |

**Important:** Never commit your Bot Token to version control.

## Step 3: Configure Bot Permissions

In the Discord Developer Portal under your application:

1. Go to **"Bot"** section
2. Under **"Privileged Gateway Intents"**, enable:
   - None required (slash commands only)
3. Go to **"OAuth2" > "URL Generator"**
4. Select scopes: `bot`, `applications.commands`
5. Select bot permissions: `Send Messages`, `Embed Links`, `Use Slash Commands`
6. Copy the generated URL and use it to invite the bot to your test server

## Step 4: Environment Configuration

### Local Development with Wrangler

Create a `.dev.vars` file in the project root (this file is gitignored):

```bash
# .dev.vars - Local development secrets
DISCORD_PUBLIC_KEY=your_public_key_here
DISCORD_APPLICATION_ID=your_application_id_here
DISCORD_BOT_TOKEN=your_bot_token_here
```

Replace the placeholder values with your actual Discord credentials from Step 2.

### Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `DISCORD_PUBLIC_KEY` | Yes | Verifies incoming Discord requests |
| `DISCORD_APPLICATION_ID` | Yes | Your Discord application ID |
| `DISCORD_BOT_TOKEN` | Yes | Bot token for API authentication |
| `BOT_USERNAME` | No | Bot display name (default: "ChessBroBot") |
| `ALLOWED_CHANNEL_IDS` | No | Comma-separated channel IDs or "*" for all |

The `BOT_USERNAME` and `ALLOWED_CHANNEL_IDS` are configured in `wrangler.jsonc` under `vars`.

## Step 5: Initialize Local Database

The bot uses Cloudflare D1 (SQLite) for data storage. Create a local database:

```bash
# Create local D1 database
npx wrangler d1 create chess-bot-db --local

# Apply the schema
npx wrangler d1 execute chess-bot-db --local --file=src/db/schema.sql
```

## Step 6: Register Slash Commands

Register the bot's slash commands with Discord:

```bash
DISCORD_BOT_TOKEN=your_token DISCORD_APPLICATION_ID=your_app_id npm run register-commands
```

Or set environment variables first:

```bash
export DISCORD_BOT_TOKEN=your_token
export DISCORD_APPLICATION_ID=your_app_id
npm run register-commands
```

**Available Commands:**

| Command | Description |
|---------|-------------|
| `/newgame` | Start a new chess game (optional: choose color) |
| `/move <notation>` | Make a move in algebraic notation (e.g., e4, Nf3, O-O) |
| `/board` | Display the current board position |
| `/stats` | View your chess statistics |
| `/resign` | Resign the current game |
| `/level` | View your current ELO level |
| `/skill <1-20>` | Set the bot difficulty level |

**Note:** Global commands may take up to 1 hour to propagate. For instant updates during development, consider registering guild-specific commands.

## Step 7: Start Local Development Server

```bash
npm run dev
```

This starts a local Wrangler development server (typically at `http://localhost:8787`).

### Exposing Local Server for Discord

Discord requires a public HTTPS endpoint. Use one of these options:

**Option A: Cloudflare Tunnel (Recommended)**
```bash
# Install cloudflared
brew install cloudflared  # macOS
# or download from https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/install-and-setup/

# Create tunnel
cloudflared tunnel --url http://localhost:8787
```

**Option B: ngrok**
```bash
ngrok http 8787
```

Copy the generated HTTPS URL and set it in the Discord Developer Portal:
1. Go to your application
2. Navigate to **"General Information"**
3. Set **"Interactions Endpoint URL"** to: `https://your-tunnel-url.com`
4. Discord will verify the endpoint automatically

## Step 8: Verify Setup

1. Open Discord and navigate to your test server
2. Type `/` to see the bot's commands
3. Run `/newgame` to start a test game
4. Run `/board` to see the chess board

Check the local server logs for any errors.

## Development Scripts Reference

```bash
npm run dev              # Start local development server
npm run deploy           # Deploy to Cloudflare Workers (production)
npm run test             # Run test suite with Vitest
npm run cf-typegen       # Generate Cloudflare Workers types
npm run register-commands # Register Discord slash commands
```

## Troubleshooting

### "Invalid request signature" Error
- Verify `DISCORD_PUBLIC_KEY` matches your application's public key
- Ensure the Interactions Endpoint URL is correctly configured

### Commands Not Appearing
- Wait up to 1 hour for global command propagation
- Verify the bot has `applications.commands` scope
- Re-run `npm run register-commands`

### Database Errors
- Run schema initialization: `npx wrangler d1 execute chess-bot-db --local --file=src/db/schema.sql`
- Check that `.wrangler/` directory exists for local D1 storage

### Bot Not Responding
- Check Wrangler dev server is running
- Verify tunnel is active and URL is set in Discord
- Check server logs for errors

## Next Steps

- See [DEPLOYMENT.md](./DEPLOYMENT.md) for production deployment instructions
- Review `/src/discord/handlers.ts` to understand command handling
- Modify `/src/engine/simple-bot.ts` to adjust bot behavior
