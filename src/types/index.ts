import type { D1Database } from '@cloudflare/workers-types';

export interface Env {
  DB: D1Database;
  DISCORD_PUBLIC_KEY: string;
  DISCORD_APPLICATION_ID: string;
  DISCORD_BOT_TOKEN: string;
  ALLOWED_CHANNEL_IDS: string;
  BOT_USERNAME: string;
}

export interface Player {
  discord_id: string;
  username: string | null;
  display_name: string | null;
  estimated_elo: number;
  skill_level: number;
  games_played: number;
  wins: number;
  losses: number;
  draws: number;
  created_at: string;
  last_active: string;
}

export interface Game {
  id: string;
  discord_id: string;
  channel_id: string;
  fen: string;
  pgn: string;
  player_color: 'white' | 'black';
  bot_elo: number;
  status: 'active' | 'finished' | 'abandoned';
  result: string | null;
  started_at: string;
  last_move_at: string;
}

export interface GameMove {
  id: number;
  game_id: string;
  move_number: number;
  move: string;
  fen_after: string;
  is_player_move: boolean;
  created_at: string;
}

export type GameResult = '1-0' | '0-1' | '1/2-1/2';

export interface BotContext {
  env: Env;
  player: Player;
  activeGame: Game | null;
}

/**
 * Check if a channel is allowed for bot interactions
 */
export function isChannelAllowed(channelId: string | undefined, allowedChannels: string): boolean {
  if (!channelId) {
    return false;
  }

  // If ALLOWED_CHANNEL_IDS is empty or "*", allow all channels
  if (!allowedChannels || allowedChannels === '*') {
    return true;
  }

  // Parse comma-separated list of channel IDs
  const allowedList = allowedChannels.split(',').map((id) => id.trim());
  return allowedList.includes(channelId);
}
