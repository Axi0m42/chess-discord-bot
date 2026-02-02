# ChessBro Discord Bot - Security Documentation

## Overview

This document describes the security architecture, privacy controls, and compliance considerations for the ChessBro Discord Bot. Given that this bot is designed for use by **children**, security and privacy are treated as first-class requirements throughout the system design.

**Target Audience**: System administrators, security auditors, and compliance officers.

---

## Table of Contents

1. [Channel Whitelist System](#1-channel-whitelist-system)
2. [Discord Ed25519 Signature Verification](#2-discord-ed25519-signature-verification)
3. [Data Privacy](#3-data-privacy)
4. [COPPA and GDPR Compliance](#4-coppa-and-gdpr-compliance)
5. [Secrets Management](#5-secrets-management)
6. [Threat Model and Mitigations](#6-threat-model-and-mitigations)
7. [Security Checklist](#7-security-checklist)

---

## 1. Channel Whitelist System

### Purpose

The channel whitelist is a critical child safety control that restricts bot interactions to pre-approved Discord channels only. This ensures children can only interact with the chess bot in supervised, moderated environments.

### Implementation

The whitelist is implemented via the `ALLOWED_CHANNEL_IDS` environment variable and enforced in `/src/discord/handlers.ts`:

```typescript
function getAllowedChannels(env: Env): string[] {
  const channelIds = env.ALLOWED_CHANNEL_IDS;
  if (!channelIds || typeof channelIds !== 'string') {
    return [];
  }
  return channelIds.split(',').map(id => id.trim()).filter(Boolean);
}

function isChannelAllowed(channelId: string | undefined, env: Env): boolean {
  const allowedChannels = getAllowedChannels(env);
  // If no channels are configured, allow all
  if (allowedChannels.length === 0) {
    return true;
  }
  return channelId ? allowedChannels.includes(channelId) : false;
}
```

### Configuration

Set the `ALLOWED_CHANNEL_IDS` secret in Cloudflare Workers:

```bash
# Single channel
wrangler secret put ALLOWED_CHANNEL_IDS
# Enter: 1234567890123456789

# Multiple channels (comma-separated)
wrangler secret put ALLOWED_CHANNEL_IDS
# Enter: 1234567890123456789,9876543210987654321,5555555555555555555
```

### Security Behavior

| Configuration | Behavior |
|--------------|----------|
| Empty or unset | **WARNING**: Allows all channels (not recommended for production) |
| `*` | Allows all channels (explicit wildcard) |
| `channel_id_1,channel_id_2` | Only allows listed channels |

### Enforcement

When a user attempts to use the bot in a non-whitelisted channel:

1. The request is rejected before any command processing
2. An ephemeral (private) error message is returned to the user
3. No game data is created or modified
4. The rejection is logged for audit purposes

### Recommendations for Child Safety

1. **Always configure explicit channel IDs** - Never deploy with an empty whitelist in production
2. **Use dedicated channels** - Create specific channels for the chess bot with appropriate moderation
3. **Enable Discord's content filtering** - Combine with Discord's built-in safety features
4. **Regular audits** - Periodically review which channels have bot access

---

## 2. Discord Ed25519 Signature Verification

### Security Model

All incoming Discord interaction requests are cryptographically verified using Ed25519 signatures before processing. This prevents:

- Request forgery attacks
- Replay attacks (via timestamp validation)
- Man-in-the-middle tampering

### Implementation

The verification is implemented in `/src/discord/verify.ts`:

```typescript
export async function verifyDiscordRequest(
  request: Request,
  publicKey: string
): Promise<{ isValid: boolean; body: unknown }> {
  const signature = request.headers.get('X-Signature-Ed25519');
  const timestamp = request.headers.get('X-Signature-Timestamp');

  if (!signature || !timestamp) {
    return { isValid: false, body: null };
  }

  const bodyText = await request.text();
  const isValid = await verifyKey(bodyText, signature, timestamp, publicKey);

  let body: unknown = null;
  if (isValid) {
    try {
      body = JSON.parse(bodyText);
    } catch {
      return { isValid: false, body: null };
    }
  }

  return { isValid, body };
}
```

### Verification Process

1. **Extract headers**: Read `X-Signature-Ed25519` and `X-Signature-Timestamp` headers
2. **Reject missing headers**: Immediately reject requests without both headers
3. **Verify signature**: Use Discord's public key to verify the Ed25519 signature over `timestamp + body`
4. **Validate timestamp**: Discord's library rejects requests older than 5 seconds (replay protection)
5. **Parse body**: Only parse JSON after signature verification succeeds

### Security Properties

| Property | Guarantee |
|----------|-----------|
| **Authenticity** | Requests are genuinely from Discord |
| **Integrity** | Request body has not been modified |
| **Freshness** | Requests are recent (within 5 seconds) |

### Key Management

The `DISCORD_PUBLIC_KEY` is obtained from the Discord Developer Portal and stored as a Cloudflare secret:

```bash
wrangler secret put DISCORD_PUBLIC_KEY
# Enter your application's public key from Discord Developer Portal
```

**Important**: The public key is safe to include in logs or error messages. Never expose the bot token.

---

## 3. Data Privacy

### Data Collected

The bot collects and stores only the minimum data necessary for gameplay functionality:

| Data Type | Field | Purpose | Retention |
|-----------|-------|---------|-----------|
| **User Identity** | `discord_id` | Unique player identification | Indefinite |
| **User Identity** | `username` | Display in game messages | Updated on each interaction |
| **User Identity** | `display_name` | Friendly name display | Updated on each interaction |
| **Game Statistics** | `estimated_elo` | Skill-based matchmaking | Indefinite |
| **Game Statistics** | `skill_level` | Bot difficulty setting | Indefinite |
| **Game Statistics** | `games_played`, `wins`, `losses`, `draws` | Player statistics | Indefinite |
| **Activity** | `created_at`, `last_active` | Account age and activity | Indefinite |
| **Game State** | `fen`, `pgn`, `status` | Current game position | Until game completion |
| **Game Moves** | `move`, `fen_after` | Move history | Until game completion |

### Data NOT Collected

The bot explicitly does **not** collect:

- Message content (other than commands)
- User avatars or profile information
- Server membership data
- Voice or video data
- Direct messages
- User location data
- Device information
- IP addresses (handled by Cloudflare, not stored by the application)

### Data Storage

All data is stored in Cloudflare D1 (SQLite):

- **Encryption at rest**: Provided by Cloudflare infrastructure
- **Encryption in transit**: All API calls use HTTPS/TLS
- **Geographic location**: Data resides in Cloudflare's edge network
- **Backups**: Managed by Cloudflare D1

### Data Flow

```
Discord User --> Discord API --> Cloudflare Worker --> D1 Database
                    |                   |
                    v                   v
             (Ed25519 verified)   (Channel whitelist checked)
```

### Data Access

- **Application**: Read/write access to D1 database via bound credentials
- **Cloudflare Dashboard**: Administrative access (requires account authentication)
- **Discord**: Discord retains interaction logs per their privacy policy

---

## 4. COPPA and GDPR Compliance

### Children's Online Privacy Protection Act (COPPA)

COPPA applies to online services directed at children under 13 in the United States.

#### Compliance Measures

| Requirement | Implementation |
|-------------|----------------|
| **Parental consent** | Delegated to Discord (users must be 13+ per Discord ToS, or have parental consent) |
| **Data minimization** | Only collect discord_id, username, and game data |
| **No behavioral advertising** | Bot does not serve ads or track behavior for advertising |
| **Secure data handling** | All data encrypted in transit and at rest |
| **Data deletion** | Implement `/deletedata` command (recommended) |

#### Recommendations

1. **Add data deletion command**: Allow users (or parents) to request deletion of all their data
2. **Privacy policy link**: Add a `/privacy` command linking to your privacy policy
3. **Age verification disclaimer**: Display age requirements in bot description

### General Data Protection Regulation (GDPR)

GDPR applies to processing of personal data of EU residents.

#### Lawful Basis

The lawful basis for processing is **legitimate interest** (Article 6(1)(f)):
- Users voluntarily initiate interactions with the bot
- Processing is limited to providing the requested chess game service
- Data collected is minimal and directly related to the service

#### Data Subject Rights

| Right | Implementation |
|-------|----------------|
| **Right to access** | Implement `/mydata` command to export user data |
| **Right to erasure** | Implement `/deletedata` command |
| **Right to rectification** | Username/display_name auto-update from Discord |
| **Right to portability** | Export data in JSON format via `/mydata` |
| **Right to object** | Users can stop using the bot at any time |

#### Recommended Commands to Implement

```typescript
// /mydata - Export all user data
// Returns: JSON with player record, game history, move history

// /deletedata - Delete all user data
// Deletes: Player record, all games, all moves
// Confirmation: Requires user to type "DELETE" to confirm
```

### Data Processing Agreement

If operating in the EU, ensure you have:
1. A Data Processing Agreement (DPA) with Cloudflare
2. A privacy policy accessible to users
3. Documentation of your data processing activities

---

## 5. Secrets Management

### Required Secrets

| Secret | Purpose | Sensitivity |
|--------|---------|-------------|
| `DISCORD_PUBLIC_KEY` | Verify Discord request signatures | Medium (public key) |
| `DISCORD_APPLICATION_ID` | Identify the Discord application | Low |
| `DISCORD_BOT_TOKEN` | Authenticate API calls to Discord | **CRITICAL** |
| `ALLOWED_CHANNEL_IDS` | Whitelist for child safety | Medium |
| `BOT_USERNAME` | Bot display name | Low |

### Storage in Cloudflare Workers

All secrets are stored using Cloudflare Workers secrets (encrypted environment variables):

```bash
# Set secrets (interactive, values not logged)
wrangler secret put DISCORD_PUBLIC_KEY
wrangler secret put DISCORD_APPLICATION_ID
wrangler secret put DISCORD_BOT_TOKEN
wrangler secret put ALLOWED_CHANNEL_IDS
wrangler secret put BOT_USERNAME

# List secrets (values not shown)
wrangler secret list

# Delete a secret
wrangler secret delete SECRET_NAME
```

### Security Properties

| Property | Cloudflare Workers Secrets |
|----------|---------------------------|
| **Encrypted at rest** | Yes |
| **Encrypted in transit** | Yes (TLS) |
| **Visible in dashboard** | No (write-only) |
| **Accessible in code** | Via `env` object only |
| **Audit logging** | Via Cloudflare audit logs |

### Secret Rotation

1. **Bot Token Rotation**:
   - Generate new token in Discord Developer Portal
   - Update via `wrangler secret put DISCORD_BOT_TOKEN`
   - Old token immediately invalidated by Discord

2. **Regular Rotation Schedule**:
   - Bot token: Every 90 days or after any suspected compromise
   - Review channel whitelist: Monthly

### Never Commit Secrets

Ensure `.dev.vars` (local development secrets) is in `.gitignore`:

```gitignore
# Local secrets
.dev.vars
```

---

## 6. Threat Model and Mitigations

### Threat Actors

| Actor | Motivation | Capability |
|-------|------------|------------|
| **Malicious users** | Abuse, harassment | Low-medium |
| **Script kiddies** | Defacement, disruption | Low |
| **Sophisticated attackers** | Data theft, service compromise | High |
| **Insider threat** | Data access, sabotage | Medium-high |

### Threats and Mitigations

#### T1: Request Forgery

| Aspect | Details |
|--------|---------|
| **Threat** | Attacker sends forged requests pretending to be Discord |
| **Impact** | Unauthorized command execution, data manipulation |
| **Mitigation** | Ed25519 signature verification on all requests |
| **Residual Risk** | Low - cryptographically secured |

#### T2: Replay Attacks

| Aspect | Details |
|--------|---------|
| **Threat** | Attacker captures and replays valid requests |
| **Impact** | Duplicate actions, state manipulation |
| **Mitigation** | Timestamp validation (5-second window) in signature verification |
| **Residual Risk** | Low - time-bounded |

#### T3: Unauthorized Channel Access

| Aspect | Details |
|--------|---------|
| **Threat** | Bot used in unsupervised channels with children |
| **Impact** | Exposure to inappropriate content, lack of moderation |
| **Mitigation** | Channel whitelist system (`ALLOWED_CHANNEL_IDS`) |
| **Residual Risk** | Low if properly configured; Medium if misconfigured |

#### T4: Data Breach

| Aspect | Details |
|--------|---------|
| **Threat** | Unauthorized access to player data |
| **Impact** | Exposure of Discord IDs, usernames, game history |
| **Mitigation** | Cloudflare encryption, minimal data collection, access controls |
| **Residual Risk** | Low - limited sensitive data, encrypted storage |

#### T5: Bot Token Compromise

| Aspect | Details |
|--------|---------|
| **Threat** | Attacker obtains the bot token |
| **Impact** | Full control of bot, impersonation, spam |
| **Mitigation** | Secrets management, no token in code, immediate rotation capability |
| **Residual Risk** | Medium - requires immediate response if detected |

#### T6: Denial of Service

| Aspect | Details |
|--------|---------|
| **Threat** | Overwhelming the bot with requests |
| **Impact** | Service unavailability |
| **Mitigation** | Discord rate limits, Cloudflare DDoS protection, edge deployment |
| **Residual Risk** | Low - multiple layers of protection |

#### T7: Injection Attacks

| Aspect | Details |
|--------|---------|
| **Threat** | SQL injection, command injection via user input |
| **Impact** | Data breach, unauthorized access |
| **Mitigation** | Parameterized queries (D1), input validation, no shell commands |
| **Residual Risk** | Low - no raw SQL, no shell execution |

#### T8: Child Safety Incidents

| Aspect | Details |
|--------|---------|
| **Threat** | Inappropriate interactions involving children |
| **Impact** | Harm to children, legal liability |
| **Mitigation** | Channel whitelist, no user-to-user messaging, no content storage |
| **Residual Risk** | Low - bot only handles chess moves, no arbitrary content |

### Attack Surface

```
                     Internet
                        |
                   [Cloudflare]
                    - DDoS protection
                    - TLS termination
                        |
                   [Worker]
                    - Signature verification
                    - Channel whitelist
                    - Input validation
                        |
                   [D1 Database]
                    - Encrypted at rest
                    - Parameterized queries
```

---

## 7. Security Checklist

### Pre-Deployment

- [ ] All secrets configured via `wrangler secret put`
- [ ] `ALLOWED_CHANNEL_IDS` set to specific channel IDs (not empty)
- [ ] `.dev.vars` is in `.gitignore`
- [ ] No secrets in source code or wrangler.toml
- [ ] Discord application public key verified correct

### Post-Deployment

- [ ] Verify signature verification working (test with invalid signature)
- [ ] Verify channel whitelist working (test from non-whitelisted channel)
- [ ] Review Cloudflare audit logs for anomalies
- [ ] Test all commands function correctly

### Ongoing

- [ ] Monthly review of whitelisted channels
- [ ] Quarterly rotation of bot token
- [ ] Monitor Discord Developer Portal for security advisories
- [ ] Review Cloudflare security recommendations
- [ ] Audit access to Cloudflare dashboard

### Incident Response

1. **Suspected token compromise**:
   - Immediately regenerate token in Discord Developer Portal
   - Update via `wrangler secret put DISCORD_BOT_TOKEN`
   - Review recent bot activity for anomalies

2. **Suspected data breach**:
   - Review Cloudflare audit logs
   - Assess scope of potentially exposed data
   - Notify affected users if required by law
   - Document incident and response

3. **Child safety concern**:
   - Immediately disable bot if necessary (`wrangler delete`)
   - Review channel whitelist configuration
   - Coordinate with Discord Trust & Safety if needed
   - Document and escalate appropriately

---

## Version History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-02-01 | Security Team | Initial documentation |

---

## References

- [Discord Developer Documentation - Security](https://discord.com/developers/docs/topics/security)
- [Cloudflare Workers Security](https://developers.cloudflare.com/workers/platform/security/)
- [COPPA Rule](https://www.ftc.gov/legal-library/browse/rules/childrens-online-privacy-protection-rule-coppa)
- [GDPR Official Text](https://gdpr-info.eu/)
- [Ed25519 Specification](https://ed25519.cr.yp.to/)
