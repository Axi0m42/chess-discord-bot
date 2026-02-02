# ChessBro Discord Bot - Deployment Guide

This guide covers deploying the ChessBro Discord Bot to Cloudflare Workers in production.

## Prerequisites

- Completed local development setup (see [SETUP.md](./SETUP.md))
- Cloudflare account at [dash.cloudflare.com](https://dash.cloudflare.com)
- Wrangler authenticated with Cloudflare

## Step 1: Authenticate Wrangler

```bash
npx wrangler login
```

This opens a browser window to authenticate with your Cloudflare account.

Verify authentication:

```bash
npx wrangler whoami
```

## Step 2: Create D1 Database

Create the production D1 database:

```bash
npx wrangler d1 create chess-bot-db
```

This outputs a database ID. Update `wrangler.jsonc` if the ID differs:

```jsonc
{
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "chess-bot-db",
      "database_id": "your-new-database-id"
    }
  ]
}
```

## Step 3: Initialize Database Schema

Apply the schema to your production database:

```bash
npx wrangler d1 execute chess-bot-db --remote --file=src/db/schema.sql
```

Verify the tables were created:

```bash
npx wrangler d1 execute chess-bot-db --remote --command="SELECT name FROM sqlite_master WHERE type='table';"
```

Expected output:
```
players
games
game_history
```

## Step 4: Configure Secrets

Set the required secrets in Cloudflare Workers:

```bash
# Discord Public Key (for request verification)
npx wrangler secret put DISCORD_PUBLIC_KEY
# Paste your public key when prompted

# Discord Application ID
npx wrangler secret put DISCORD_APPLICATION_ID
# Paste your application ID when prompted

# Discord Bot Token
npx wrangler secret put DISCORD_BOT_TOKEN
# Paste your bot token when prompted
```

**Important:** Never include secrets in `wrangler.jsonc` or commit them to version control.

### Verify Secrets

```bash
npx wrangler secret list
```

You should see:
```
DISCORD_PUBLIC_KEY
DISCORD_APPLICATION_ID
DISCORD_BOT_TOKEN
```

## Step 5: Deploy to Cloudflare Workers

Deploy the application:

```bash
npm run deploy
```

Or directly:

```bash
npx wrangler deploy
```

Successful deployment outputs:

```
Deployed chess-discord-bot
  https://chess-discord-bot.<your-subdomain>.workers.dev
```

Save this URL for the next step.

## Step 6: Configure Discord Webhook URL

1. Go to the [Discord Developer Portal](https://discord.com/developers/applications)
2. Select your application
3. Navigate to **"General Information"**
4. Set **"Interactions Endpoint URL"** to your Workers URL:
   ```
   https://chess-discord-bot.<your-subdomain>.workers.dev
   ```
5. Click **"Save Changes"**
6. Discord will verify the endpoint (sends a PING, expects PONG)

If verification fails:
- Check deployment succeeded
- Verify `DISCORD_PUBLIC_KEY` secret is correct
- Check Workers logs for errors

## Step 7: Register Production Commands

If you haven't already registered commands, do so now:

```bash
DISCORD_BOT_TOKEN=your_token DISCORD_APPLICATION_ID=your_app_id npm run register-commands
```

## Step 8: Verify Deployment

### Health Check

```bash
curl https://chess-discord-bot.<your-subdomain>.workers.dev/health
```

Expected response:
```json
{
  "status": "ok",
  "platform": "discord",
  "timestamp": "2026-01-28T12:00:00.000Z"
}
```

### Test in Discord

1. Invite the bot to a Discord server (if not already)
2. Run `/newgame` to start a game
3. Run `/board` to verify the board displays
4. Run `/move e4` to test move handling

## Production Configuration

### wrangler.jsonc Settings

```jsonc
{
  "name": "chess-discord-bot",
  "main": "src/index.ts",
  "compatibility_date": "2026-01-28",
  "observability": {
    "enabled": true
  },
  "vars": {
    "BOT_USERNAME": "ChessBroBot",
    "ALLOWED_CHANNEL_IDS": "*"
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "chess-bot-db",
      "database_id": "72654047-3ea2-44db-a5e3-1d9fdc2f2a2b"
    }
  ]
}
```

### Restricting to Specific Channels

To limit the bot to specific Discord channels, update `ALLOWED_CHANNEL_IDS`:

```jsonc
"vars": {
  "ALLOWED_CHANNEL_IDS": "123456789,987654321"
}
```

Use `"*"` to allow all channels.

## Monitoring and Logs

### View Real-time Logs

```bash
npx wrangler tail
```

This streams live logs from your deployed Worker.

### Cloudflare Dashboard

1. Go to [dash.cloudflare.com](https://dash.cloudflare.com)
2. Select **Workers & Pages**
3. Click on **chess-discord-bot**
4. View metrics, logs, and analytics

### Observability

The Worker has observability enabled in `wrangler.jsonc`. View detailed traces and metrics in the Cloudflare dashboard under **Analytics & Logs**.

## Database Management

### Query Production Data

```bash
# List all players
npx wrangler d1 execute chess-bot-db --remote --command="SELECT * FROM players LIMIT 10;"

# Count active games
npx wrangler d1 execute chess-bot-db --remote --command="SELECT COUNT(*) FROM games WHERE status='active';"

# View recent games
npx wrangler d1 execute chess-bot-db --remote --command="SELECT * FROM games ORDER BY started_at DESC LIMIT 5;"
```

### Backup Database

```bash
npx wrangler d1 export chess-bot-db --remote --output=backup.sql
```

### Database Schema Updates

For schema migrations, create a new SQL file and execute:

```bash
npx wrangler d1 execute chess-bot-db --remote --file=migrations/001_add_column.sql
```

## Updating the Bot

### Standard Deployment

```bash
git pull origin main
npm install
npm run deploy
```

### Zero-downtime Updates

Cloudflare Workers provides automatic zero-downtime deployments. New requests route to the updated Worker immediately after deployment completes.

## Production Checklist

Before going live, verify:

- [ ] D1 database created and schema applied
- [ ] All three secrets configured (`DISCORD_PUBLIC_KEY`, `DISCORD_APPLICATION_ID`, `DISCORD_BOT_TOKEN`)
- [ ] Interactions Endpoint URL set in Discord Developer Portal
- [ ] Discord verifies the endpoint successfully
- [ ] Slash commands registered
- [ ] Health endpoint responds correctly
- [ ] Test game works in Discord
- [ ] `ALLOWED_CHANNEL_IDS` configured appropriately
- [ ] Observability enabled for monitoring
- [ ] Bot invited to production server(s) with correct permissions

## Rollback

If issues occur after deployment, roll back to a previous version:

```bash
npx wrangler rollback
```

Or deploy a specific version from git:

```bash
git checkout <previous-commit>
npm run deploy
```

## Troubleshooting Production Issues

### 401 Unauthorized
- Verify `DISCORD_PUBLIC_KEY` matches the value in Discord Developer Portal
- Re-set the secret: `npx wrangler secret put DISCORD_PUBLIC_KEY`

### 500 Internal Server Error
- Check logs: `npx wrangler tail`
- Verify database connectivity
- Check for missing secrets

### Commands Not Working
- Re-register commands with production credentials
- Verify bot has correct permissions in the server
- Check `ALLOWED_CHANNEL_IDS` configuration

### Database Connection Issues
- Verify database ID in `wrangler.jsonc` is correct
- Re-run schema initialization
- Check D1 status in Cloudflare dashboard

## Cost Considerations

Cloudflare Workers pricing (as of 2026):
- **Free tier:** 100,000 requests/day
- **Paid plan:** $5/month for 10 million requests

D1 pricing:
- **Free tier:** 5 million rows read/day, 100,000 rows written/day
- **Paid:** $0.001 per million rows read, $1.00 per million rows written

For most Discord bot use cases, the free tier is sufficient.
