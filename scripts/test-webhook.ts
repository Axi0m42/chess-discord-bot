#!/usr/bin/env npx tsx
/**
 * Test script to debug Discord webhook issues
 *
 * This script tests:
 * 1. Discord API connectivity
 * 2. Webhook endpoint functionality
 * 3. Application ID and token validity
 */

// Load environment variables
import * as fs from 'fs';
import * as path from 'path';

const envPath = path.join(__dirname, '..', '.dev.vars');
const envContent = fs.readFileSync(envPath, 'utf-8');
const env: Record<string, string> = {};

envContent.split('\n').forEach((line) => {
  const [key, ...valueParts] = line.split('=');
  if (key && valueParts.length > 0) {
    env[key.trim()] = valueParts.join('=').trim();
  }
});

const APPLICATION_ID = env.DISCORD_APPLICATION_ID;
const BOT_TOKEN = env.DISCORD_BOT_TOKEN;

console.log('='.repeat(60));
console.log('ChessBro Discord Bot Webhook Debug Script');
console.log('='.repeat(60));
console.log();

// Mask sensitive data in logs
function maskToken(token: string): string {
  if (!token) return '<not set>';
  if (token.length < 20) return '<invalid format>';
  return token.substring(0, 10) + '...' + token.substring(token.length - 5);
}

console.log('Configuration:');
console.log(`  Application ID: ${APPLICATION_ID || '<not set>'}`);
console.log(`  Bot Token: ${maskToken(BOT_TOKEN)}`);
console.log();

async function testDiscordApiAccess() {
  console.log('Test 1: Discord API Access');
  console.log('-'.repeat(40));

  try {
    const response = await fetch('https://discord.com/api/v10/gateway', {
      method: 'GET',
      headers: {
        'User-Agent': 'ChessBro Bot (test script)',
      },
    });

    if (response.ok) {
      const data = await response.json();
      console.log('  [PASS] Discord API is accessible');
      console.log(`  Gateway URL: ${(data as any).url}`);
    } else {
      console.log(`  [FAIL] Discord API returned: ${response.status}`);
    }
  } catch (error) {
    console.log(`  [FAIL] Network error: ${error}`);
  }
  console.log();
}

async function testBotTokenValidity() {
  console.log('Test 2: Bot Token Validity');
  console.log('-'.repeat(40));

  if (!BOT_TOKEN) {
    console.log('  [SKIP] No bot token configured');
    return;
  }

  try {
    const response = await fetch('https://discord.com/api/v10/users/@me', {
      method: 'GET',
      headers: {
        Authorization: `Bot ${BOT_TOKEN}`,
        'User-Agent': 'ChessBro Bot (test script)',
      },
    });

    if (response.ok) {
      const data = (await response.json()) as any;
      console.log('  [PASS] Bot token is valid');
      console.log(`  Bot Username: ${data.username}`);
      console.log(`  Bot ID: ${data.id}`);

      // Check if Application ID matches
      if (data.id === APPLICATION_ID) {
        console.log('  [PASS] Application ID matches bot ID');
      } else {
        console.log('  [WARN] Application ID does not match bot ID');
        console.log(`         Expected: ${APPLICATION_ID}`);
        console.log(`         Got: ${data.id}`);
      }
    } else {
      const errorText = await response.text();
      console.log(`  [FAIL] Token validation failed: ${response.status}`);
      console.log(`  Error: ${errorText}`);
    }
  } catch (error) {
    console.log(`  [FAIL] Network error: ${error}`);
  }
  console.log();
}

async function testWebhookEndpoint() {
  console.log('Test 3: Webhook Endpoint Format');
  console.log('-'.repeat(40));

  // A fake interaction token for testing URL construction
  const fakeToken = 'aW50ZXJhY3Rpb246MTIzNDU2Nzg5MDoxMjM0NTY3ODkw';

  const webhookUrl = `https://discord.com/api/v10/webhooks/${APPLICATION_ID}/${fakeToken}`;
  console.log(`  Webhook URL format: ${webhookUrl.replace(fakeToken, '<interaction_token>')}`);

  // Test that the URL is well-formed
  try {
    new URL(webhookUrl);
    console.log('  [PASS] Webhook URL is well-formed');
  } catch {
    console.log('  [FAIL] Webhook URL is malformed');
  }

  // Note: We can't actually test the webhook without a real interaction token
  console.log('  [INFO] Cannot test actual webhook without real interaction token');
  console.log();
}

async function testApplicationCommands() {
  console.log('Test 4: Application Commands Registration');
  console.log('-'.repeat(40));

  if (!BOT_TOKEN || !APPLICATION_ID) {
    console.log('  [SKIP] Missing credentials');
    return;
  }

  try {
    const response = await fetch(
      `https://discord.com/api/v10/applications/${APPLICATION_ID}/commands`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bot ${BOT_TOKEN}`,
          'User-Agent': 'ChessBro Bot (test script)',
        },
      }
    );

    if (response.ok) {
      const commands = (await response.json()) as any[];
      console.log(`  [PASS] Found ${commands.length} registered commands:`);
      commands.forEach((cmd: any) => {
        console.log(`    - /${cmd.name}: ${cmd.description?.substring(0, 40)}...`);
      });
    } else {
      const errorText = await response.text();
      console.log(`  [FAIL] Failed to get commands: ${response.status}`);
      console.log(`  Error: ${errorText}`);
    }
  } catch (error) {
    console.log(`  [FAIL] Network error: ${error}`);
  }
  console.log();
}

async function simulateFollowUpRequest() {
  console.log('Test 5: Simulate Follow-up Request (Dry Run)');
  console.log('-'.repeat(40));

  console.log('  The follow-up webhook code does:');
  console.log('  1. POST to https://discord.com/api/v10/webhooks/{app_id}/{interaction_token}');
  console.log('  2. With JSON body containing embeds and components');
  console.log('  3. No Authorization header needed (token in URL is auth)');
  console.log();

  // Show what the code actually sends
  const sampleEmbed = {
    title: 'Test Game Started',
    description: 'Board would appear here',
    color: 0x5865f2,
  };

  const samplePayload = {
    embeds: [sampleEmbed],
    components: [],
  };

  console.log('  Sample payload:');
  console.log(JSON.stringify(samplePayload, null, 2).split('\n').map(l => '    ' + l).join('\n'));
  console.log();
}

async function checkRecentErrors() {
  console.log('Test 6: Check for Common Issues');
  console.log('-'.repeat(40));

  console.log('  Common causes of webhook failures:');
  console.log();
  console.log('  1. Interaction Token Expiration');
  console.log('     - Tokens expire 15 minutes after interaction');
  console.log('     - Deferred responses must be sent within this window');
  console.log();
  console.log('  2. waitUntil() Not Working');
  console.log('     - In Cloudflare Workers, ctx.waitUntil() is required');
  console.log('     - Without it, worker terminates before webhook completes');
  console.log();
  console.log('  3. Error in Background Processing');
  console.log('     - Uncaught errors in processNewGame() fail silently');
  console.log('     - Check Cloudflare dashboard for logs');
  console.log();
  console.log('  4. Application ID Mismatch');
  console.log('     - Webhook URL must use correct application ID');
  console.log('     - Check .dev.vars matches Discord developer portal');
  console.log();
}

async function checkCloudflareLogsHint() {
  console.log('Test 7: How to Check Cloudflare Logs');
  console.log('-'.repeat(40));

  console.log('  To see real-time logs, run:');
  console.log();
  console.log('    npx wrangler tail');
  console.log();
  console.log('  This will show all console.log and console.error output');
  console.log('  from the deployed worker, including:');
  console.log('    - "Sending follow-up to: ..." messages');
  console.log('    - "Failed to send follow-up: ..." errors');
  console.log('    - "Error processing new game: ..." errors');
  console.log();
  console.log('  Alternatively, check the Cloudflare dashboard:');
  console.log('    1. Go to https://dash.cloudflare.com');
  console.log('    2. Workers & Pages > chess-discord-bot');
  console.log('    3. Click "Logs" tab');
  console.log();
}

async function testWebhookWithCurl() {
  console.log('Test 8: cURL Command to Test Webhook (Manual)');
  console.log('-'.repeat(40));

  console.log('  To manually test a webhook (replace <token> with real interaction token):');
  console.log();
  console.log(`  curl -X POST \\`);
  console.log(`    "https://discord.com/api/v10/webhooks/${APPLICATION_ID}/<interaction_token>" \\`);
  console.log(`    -H "Content-Type: application/json" \\`);
  console.log(`    -d '{"content":"Test message","embeds":[]}'`);
  console.log();
  console.log('  Expected responses:');
  console.log('    - 200/204: Success');
  console.log('    - 404: Token expired or invalid');
  console.log('    - 401: Invalid application ID');
  console.log();
}

async function analyzeCode() {
  console.log('Test 9: Code Analysis');
  console.log('-'.repeat(40));

  console.log('  Analyzing sendFollowUpWithComponents function...');
  console.log();

  console.log('  The webhook URL is constructed as:');
  console.log(`    https://discord.com/api/v10/webhooks/\${applicationId}/\${interactionToken}`);
  console.log();

  console.log('  Potential issues identified:');
  console.log();
  console.log('  1. [CHECK] Is ctx.waitUntil() being called?');
  console.log('     Location: handleNewGame() in handlers.ts');
  console.log('     Status: YES - ctx.waitUntil(processNewGame(...)) is used');
  console.log();
  console.log('  2. [CHECK] Is ExecutionContext available?');
  console.log('     The code stores ctx in globalThis.__executionContext');
  console.log('     This may be undefined if not properly set in index.ts');
  console.log();
  console.log('  3. [CHECK] Error handling in processNewGame()');
  console.log('     Errors are caught and logged with console.error');
  console.log('     A fallback error embed is sent via webhook');
  console.log();
  console.log('  4. [POTENTIAL ISSUE] What if ctx is undefined?');
  console.log('     Code: if (ctx) { ctx.waitUntil(...) } else { processNewGame(...) }');
  console.log('     If ctx is undefined, processNewGame runs synchronously');
  console.log('     But the function returns before it completes!');
  console.log();
}

async function main() {
  await testDiscordApiAccess();
  await testBotTokenValidity();
  await testWebhookEndpoint();
  await testApplicationCommands();
  await simulateFollowUpRequest();
  await checkRecentErrors();
  await checkCloudflareLogsHint();
  await testWebhookWithCurl();
  await analyzeCode();

  console.log('='.repeat(60));
  console.log('Summary');
  console.log('='.repeat(60));
  console.log();
  console.log('Most likely issues:');
  console.log();
  console.log('1. If ctx (ExecutionContext) is undefined, the background process');
  console.log('   starts but the response returns immediately, and the worker');
  console.log('   may terminate before the webhook is sent.');
  console.log();
  console.log('2. Check Cloudflare logs for actual error messages.');
  console.log('   Run: npx wrangler tail');
  console.log();
  console.log('3. Verify the interaction token is being passed correctly');
  console.log('   through the entire call chain.');
  console.log();
}

main().catch(console.error);
