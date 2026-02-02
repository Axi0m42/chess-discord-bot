/**
 * Discord signature verification for interactions
 *
 * Re-exports the verifyKey function from discord-interactions
 * and provides a utility function for Cloudflare Workers
 */

import { verifyKey } from 'discord-interactions';

export { verifyKey };

/**
 * Verify a Discord interaction request in a Cloudflare Worker
 *
 * @param request - The incoming request
 * @param publicKey - The Discord application's public key
 * @returns Object with verification result and parsed body
 */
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
