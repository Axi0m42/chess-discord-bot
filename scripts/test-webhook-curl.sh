#!/bin/bash
#
# Test script to debug Discord webhook issues for ChessBro Bot
#
# Usage: ./scripts/test-webhook-curl.sh
#

set -e

# Load environment variables
if [ -f ".dev.vars" ]; then
    export $(grep -v '^#' .dev.vars | xargs)
fi

echo "=============================================="
echo "ChessBro Discord Bot Webhook Debug"
echo "=============================================="
echo

# Check required variables
if [ -z "$DISCORD_APPLICATION_ID" ]; then
    echo "ERROR: DISCORD_APPLICATION_ID not set"
    exit 1
fi

if [ -z "$DISCORD_BOT_TOKEN" ]; then
    echo "ERROR: DISCORD_BOT_TOKEN not set"
    exit 1
fi

echo "Configuration:"
echo "  Application ID: $DISCORD_APPLICATION_ID"
echo "  Bot Token: ${DISCORD_BOT_TOKEN:0:20}..."
echo

# Test 1: Discord API Access
echo "Test 1: Discord API Access"
echo "--------------------------------------"
GATEWAY_RESPONSE=$(curl -s "https://discord.com/api/v10/gateway")
if echo "$GATEWAY_RESPONSE" | grep -q "url"; then
    echo "  [PASS] Discord API is accessible"
else
    echo "  [FAIL] Discord API not accessible"
    echo "  Response: $GATEWAY_RESPONSE"
fi
echo

# Test 2: Bot Token Validity
echo "Test 2: Bot Token Validity"
echo "--------------------------------------"
BOT_INFO=$(curl -s -H "Authorization: Bot $DISCORD_BOT_TOKEN" \
    "https://discord.com/api/v10/users/@me")
if echo "$BOT_INFO" | grep -q "username"; then
    BOT_USERNAME=$(echo "$BOT_INFO" | grep -o '"username":"[^"]*"' | cut -d'"' -f4)
    BOT_ID=$(echo "$BOT_INFO" | grep -o '"id":"[^"]*"' | cut -d'"' -f4)
    echo "  [PASS] Bot token is valid"
    echo "  Bot Username: $BOT_USERNAME"
    echo "  Bot ID: $BOT_ID"

    if [ "$BOT_ID" = "$DISCORD_APPLICATION_ID" ]; then
        echo "  [PASS] Application ID matches bot ID"
    else
        echo "  [WARN] Application ID MISMATCH!"
        echo "         Expected: $DISCORD_APPLICATION_ID"
        echo "         Got: $BOT_ID"
    fi
else
    echo "  [FAIL] Bot token invalid"
    echo "  Response: $BOT_INFO"
fi
echo

# Test 3: List Registered Commands
echo "Test 3: Registered Commands"
echo "--------------------------------------"
COMMANDS=$(curl -s -H "Authorization: Bot $DISCORD_BOT_TOKEN" \
    "https://discord.com/api/v10/applications/$DISCORD_APPLICATION_ID/commands")
COMMAND_COUNT=$(echo "$COMMANDS" | grep -o '"name"' | wc -l)
echo "  Found $COMMAND_COUNT registered commands"
echo "$COMMANDS" | grep -o '"name":"[^"]*"' | head -10 | while read -r cmd; do
    echo "    - ${cmd#*:}"
done
echo

# Test 4: Check Recent D1 Database Games
echo "Test 4: Recent Games in Database"
echo "--------------------------------------"
echo "  Run: npx wrangler d1 execute chess-bot-db --remote --command \"SELECT id, status, started_at FROM games ORDER BY started_at DESC LIMIT 5\""
echo

# Test 5: Webhook URL Format
echo "Test 5: Webhook URL Format"
echo "--------------------------------------"
echo "  Webhook URL: https://discord.com/api/v10/webhooks/$DISCORD_APPLICATION_ID/<interaction_token>"
echo
echo "  To test a webhook manually (within 15 min of interaction):"
echo "  curl -X POST \\"
echo "    \"https://discord.com/api/v10/webhooks/$DISCORD_APPLICATION_ID/<interaction_token>\" \\"
echo "    -H \"Content-Type: application/json\" \\"
echo "    -d '{\"content\":\"Test message\"}'"
echo

# Test 6: Check Worker Logs
echo "Test 6: Live Worker Logs"
echo "--------------------------------------"
echo "  Run: npx wrangler tail"
echo
echo "  Look for these log messages:"
echo "    - 'Using ctx.waitUntil for background processing'"
echo "    - 'Sending follow-up to: ...'"
echo "    - 'Follow-up sent successfully'"
echo "    - 'Failed to send follow-up: ...'"
echo

echo "=============================================="
echo "Diagnosis Complete"
echo "=============================================="
echo
echo "If bot ID matches application ID and API access works,"
echo "the issue is likely in the worker execution."
echo
echo "Next steps:"
echo "1. Run 'npx wrangler tail' in one terminal"
echo "2. Trigger /newgame in Discord"
echo "3. Watch for log messages"
echo "4. Look for error messages in the logs"
echo
