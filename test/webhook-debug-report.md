# ChessBro Discord Bot Webhook Debug Report

## Summary

The bot's deferred response follow-up webhook is not arriving. This report analyzes the code and identifies potential issues.

## Environment

- **Application ID**: `1467538818918780948`
- **Webhook URL Pattern**: `https://discord.com/api/v10/webhooks/{app_id}/{interaction_token}`

## Database Status

Games ARE being created successfully:
```
Recent games found in database:
- 9a769939... (finished, 2026-02-01 21:00:43)
- 74eadb11... (finished, 2026-02-01 20:53:52)
- 738708c7... (finished, 2026-02-01 20:44:25)
- 8b19dd42... (finished, 2026-02-01 15:44:28)
```

This confirms that `processNewGame()` is executing and creating games.

## Code Flow Analysis

### 1. Request Flow

```
Discord -> POST /
  -> handleDiscordRequest(request, env, ctx)
    -> handleInteraction(interaction, env, ctx)
      -> handleNewGame(interaction, env, ctx)
        -> deferredResponse()  // Returns immediately
        -> ctx.waitUntil(processNewGame(...))  // Runs in background
          -> gameLogic.startNewGame(...)  // Creates game
          -> sendFollowUpWithComponents(...)  // Should send webhook
```

### 2. Deferred Response Implementation

**File**: `src/discord/handlers.ts`

```typescript
async function handleNewGame(
  interaction: DiscordInteraction,
  env: Env,
  ctx?: ExecutionContext
): Promise<Response> {
  // ...
  if (ctx) {
    console.log('Using ctx.waitUntil for background processing');
    ctx.waitUntil(processNewGame(interaction, env, user, channelId));
  } else {
    console.log('No ctx available, processing synchronously');
    await processNewGame(interaction, env, user, channelId);
  }

  return deferredResponse();  // Type 5 response
}
```

### 3. Webhook Implementation

**File**: `src/discord/handlers.ts` (lines 1252-1281)

```typescript
export async function sendFollowUpWithComponents(
  applicationId: string,
  interactionToken: string,
  embed: DiscordEmbed,
  components: ActionRow[],
  _botToken: string
): Promise<void> {
  const url = `https://discord.com/api/v10/webhooks/${applicationId}/${interactionToken}`;

  console.log('Sending follow-up to:', url);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      embeds: [embed],
      components,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Failed to send follow-up:', response.status, errorText);
  }
}
```

## Potential Issues Identified

### Issue 1: ExecutionContext Passing (LIKELY CULPRIT)

The `ctx` parameter is passed through the chain, but there's a version mismatch between the files:

**src/index.ts (line 7-8)**:
```typescript
// OLD VERSION - ctx was stored in globalThis
(globalThis as any).__executionContext = ctx;
```

**vs current version (line 29)**:
```typescript
// NEW VERSION - ctx is passed directly
return handleDiscordRequest(request, env, ctx);
```

**The file was updated but may not be redeployed**. The handlers.ts code expects `ctx` as a parameter, but there was an old pattern using `globalThis.__executionContext`.

### Issue 2: Interaction Token Expiration

Discord interaction tokens expire after 15 minutes. If the background process takes too long, the webhook will fail with a 404.

### Issue 3: No Response Validation

The webhook doesn't throw on error, it just logs:
```typescript
if (!response.ok) {
  console.error('Failed to send follow-up:', response.status, errorText);
}
```

This means errors are silently swallowed.

## Recommended Diagnostic Steps

### Step 1: Check Cloudflare Worker Logs

```bash
npx wrangler tail
```

Look for:
- "Using ctx.waitUntil for background processing"
- "Sending follow-up to: ..."
- "Failed to send follow-up: ..."
- Any JavaScript errors

### Step 2: Test with curl

After triggering /newgame, immediately try to send a test webhook (within 15 mins):

```bash
# Replace <token> with the actual interaction token from logs
curl -X POST \
  "https://discord.com/api/v10/webhooks/1467538818918780948/<token>" \
  -H "Content-Type: application/json" \
  -d '{"content":"Test","embeds":[]}'
```

Expected responses:
- 200/204: Token valid, webhook works
- 404: Token expired or invalid
- 401: Application ID wrong

### Step 3: Verify Deployment

```bash
npx wrangler deploy
```

Ensure the latest code is deployed.

## Test Script

A test script has been created at:
`/scripts/test-webhook.ts`

Run with:
```bash
npx tsx scripts/test-webhook.ts
```

This tests:
1. Discord API connectivity
2. Bot token validity
3. Application commands registration
4. Webhook URL construction

## Root Cause Hypothesis

**Most Likely**: The webhook request is failing silently. Since:
1. Games ARE being created in the database
2. The code logs "Sending follow-up to:" before the request
3. Errors are caught and logged but not thrown

The webhook fetch is likely returning an error (404, 401, etc.) that's being logged but not visible without checking Cloudflare Worker logs.

**Possible causes:**
1. The interaction token is malformed or expired by the time the webhook is called
2. The Application ID in .dev.vars doesn't match the deployed secrets
3. Network issues between Cloudflare Worker and Discord API

## Next Steps

1. **Run wrangler tail** to see actual error messages:
   ```bash
   npx wrangler tail
   ```

2. **Trigger /newgame** in Discord while monitoring logs

3. **Look for these log messages:**
   - "Using ctx.waitUntil for background processing" (confirms ctx is passed)
   - "Sending follow-up to: ..." (confirms webhook URL)
   - "Failed to send follow-up: X" (shows the actual error)
   - "Follow-up sent successfully" (confirms it worked)

4. **Check if Application ID matches** by running the test script:
   ```bash
   ./scripts/test-webhook-curl.sh
   ```

5. **Verify deployed secrets** match .dev.vars:
   ```bash
   npx wrangler secret list
   ```
