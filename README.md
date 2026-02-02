# ChessBro Discord Bot

A Discord bot that lets you play chess against an AI opponent directly in Discord channels. Built on Cloudflare Workers with D1 database storage, the bot supports slash commands for game management, tracks player statistics and ELO ratings, and renders chess boards as visual embeds. Challenge the bot at adjustable difficulty levels (1-20) and improve your chess skills.

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment** - Create `.dev.vars` with your Discord credentials:
   ```
   DISCORD_PUBLIC_KEY=your_public_key
   DISCORD_APPLICATION_ID=your_app_id
   DISCORD_BOT_TOKEN=your_bot_token
   ```

3. **Initialize database**
   ```bash
   npx wrangler d1 execute chess-bot-db --local --file=src/db/schema.sql
   ```

4. **Register slash commands**
   ```bash
   DISCORD_BOT_TOKEN=your_token DISCORD_APPLICATION_ID=your_app_id npm run register-commands
   ```

5. **Start development server**
   ```bash
   npm run dev
   ```

## Features

- **Play chess via slash commands** - `/newgame`, `/move`, `/board`, `/resign`
- **Adjustable AI difficulty** - 20 skill levels from beginner to advanced
- **ELO rating system** - Track your progress with estimated ratings
- **Player statistics** - Wins, losses, draws, and games played
- **Visual board display** - Chess positions rendered as Discord embeds
- **Channel restrictions** - Optionally limit bot to specific channels
- **Serverless architecture** - Runs on Cloudflare Workers edge network

## Commands

| Command | Description |
|---------|-------------|
| `/newgame [color]` | Start a new game (optionally choose white/black) |
| `/move <notation>` | Make a move (e.g., e4, Nf3, O-O, exd5) |
| `/board` | Display current board position |
| `/stats` | View your win/loss record and games played |
| `/level` | Check your current ELO rating |
| `/skill <1-20>` | Set bot difficulty (20 = strongest) |
| `/resign` | Forfeit the current game |

## Documentation

- [Developer Setup Guide](./docs/SETUP.md) - Local development environment
- [Deployment Guide](./docs/DEPLOYMENT.md) - Production deployment to Cloudflare

## Tech Stack

- **Runtime:** Cloudflare Workers
- **Database:** Cloudflare D1 (SQLite)
- **Language:** TypeScript
- **Chess Engine:** chess.js
- **Testing:** Vitest

## Scripts

```bash
npm run dev              # Start local dev server
npm run deploy           # Deploy to Cloudflare Workers
npm run test             # Run tests
npm run register-commands # Register Discord slash commands
npm run cf-typegen       # Generate Cloudflare types
```

## License

MIT License - See LICENSE file for details.
