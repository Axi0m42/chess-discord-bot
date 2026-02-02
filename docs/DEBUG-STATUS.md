# Discord Webhook Debug Status

**Stand:** 2026-02-01

## Problem
`/newgame` zeigt "ChessBro denkt nach..." aber das Spielbrett erscheint nie.

## Was funktioniert
- ✅ Deferred Response (Type 5) wird sofort gesendet
- ✅ Spiele werden in D1 Datenbank erstellt
- ✅ Background Processing via `ctx.waitUntil()` läuft
- ✅ TypeScript kompiliert fehlerfrei
- ✅ Deployment funktioniert

## Was getestet wurde
1. **POST zu `/webhooks/{app}/{token}`** - Fehlgeschlagen
2. **PATCH zu `/webhooks/{app}/{token}/messages/@original`** - Fehlgeschlagen (aktueller Stand)

## Nächste Debug-Schritte
1. **InteractionToken prüfen** - Wird der Token korrekt an `sendFollowUpWithComponents` weitergegeben?
2. **Discord API Response loggen** - Was antwortet Discord genau?
3. **Token-Ablauf prüfen** - Discord Tokens laufen nach 15 Minuten ab
4. **Timing in waitUntil()** - Kommt die Antwort rechtzeitig?
5. **Cloudflare Logs** - `npx wrangler tail` im Terminal

## Relevante Dateien
- `src/discord/handlers.ts` Zeilen 1231-1281 (`sendFollowUp`, `sendFollowUpWithComponents`)
- `src/discord/handlers.ts` - `handleNewGame()` Funktion

## Aktueller Code (nach Fix)
```typescript
// Zeile 1231 & 1259
const url = `https://discord.com/api/v10/webhooks/${applicationId}/${interactionToken}/messages/@original`;
method: 'PATCH'
```

## Deployment
- Worker URL: https://chess-discord-bot.chessbro.workers.dev
- Version: 0440da45-1cd5-4aa6-93d8-6c470c030d0a
