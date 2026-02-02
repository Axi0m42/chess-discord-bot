import { Chess } from 'chess.js';
import { getBotMove as getSimpleBotMove } from './simple-bot';

/**
 * Lichess Cloud Eval API integration
 * Provides strong move suggestions with skill-based selection
 */

// Rate limiting configuration
const RATE_LIMIT_DELAY_MS = 1000;
let lastRequestTime = 0;

/**
 * Lichess Cloud Eval API response structure
 */
interface CloudEvalResponse {
  fen: string;
  knodes: number;
  depth: number;
  pvs: PrincipalVariation[];
}

interface PrincipalVariation {
  moves: string; // Space-separated UCI moves
  cp?: number;   // Centipawn score (positive = white advantage)
  mate?: number; // Moves to mate (positive = white wins)
}

/**
 * Parsed move with evaluation
 */
interface EvaluatedMove {
  uci: string;  // UCI format (e2e4)
  san: string;  // SAN format (e4)
  score: number; // Normalized score (higher = better for side to move)
  isMate: boolean;
  mateIn?: number;
}

/**
 * Fetch cloud evaluation from Lichess API
 */
async function fetchCloudEval(fen: string): Promise<CloudEvalResponse | null> {
  // Respect rate limiting
  const now = Date.now();
  const timeSinceLastRequest = now - lastRequestTime;
  if (timeSinceLastRequest < RATE_LIMIT_DELAY_MS) {
    await new Promise(resolve => setTimeout(resolve, RATE_LIMIT_DELAY_MS - timeSinceLastRequest));
  }
  lastRequestTime = Date.now();

  try {
    const encodedFen = encodeURIComponent(fen);
    const url = `https://lichess.org/api/cloud-eval?fen=${encodedFen}&multiPv=3`;

    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
      },
    });

    if (response.status === 429) {
      // Rate limited - return null to use fallback
      console.warn('Lichess API rate limited');
      return null;
    }

    if (response.status === 404) {
      // Position not in cloud database
      return null;
    }

    if (!response.ok) {
      console.error(`Lichess API error: ${response.status}`);
      return null;
    }

    return await response.json() as CloudEvalResponse;
  } catch (error) {
    console.error('Lichess API request failed:', error);
    return null;
  }
}

/**
 * Convert UCI move to SAN using chess.js
 */
function uciToSan(chess: Chess, uci: string): string | null {
  try {
    // Parse UCI move (e.g., "e2e4" or "e7e8q" for promotion)
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;

    // Create a copy to test the move
    const testChess = new Chess(chess.fen());
    const move = testChess.move({ from, to, promotion });

    return move ? move.san : null;
  } catch {
    return null;
  }
}

/**
 * Parse cloud eval response into evaluated moves
 */
function parseCloudEval(chess: Chess, response: CloudEvalResponse): EvaluatedMove[] {
  const isWhiteTurn = chess.turn() === 'w';
  const moves: EvaluatedMove[] = [];

  for (const pv of response.pvs) {
    // Get first move from the principal variation
    const uciMoves = pv.moves.split(' ');
    if (uciMoves.length === 0) continue;

    const uci = uciMoves[0];
    const san = uciToSan(chess, uci);
    if (!san) continue;

    // Normalize score: positive = good for the side to move
    let score: number;
    let isMate = false;
    let mateIn: number | undefined;

    if (pv.mate !== undefined) {
      isMate = true;
      mateIn = Math.abs(pv.mate);
      // Mate scores: higher absolute value for closer mates
      // Positive mate = side to move wins, negative = loses
      score = pv.mate > 0
        ? 10000 - mateIn  // Winning mate
        : -10000 + mateIn; // Losing mate (being mated)
    } else if (pv.cp !== undefined) {
      // Convert centipawns to score from perspective of side to move
      score = isWhiteTurn ? pv.cp : -pv.cp;
    } else {
      score = 0;
    }

    moves.push({ uci, san, score, isMate, mateIn });
  }

  // Sort by score (best move first)
  moves.sort((a, b) => b.score - a.score);

  return moves;
}

/**
 * Skill level configuration
 * Maps skill levels 1-20 to move selection behavior
 */
interface SkillConfig {
  bestMoveWeight: number;    // Probability weight for best move
  secondMoveWeight: number;  // Probability weight for 2nd best
  thirdMoveWeight: number;   // Probability weight for 3rd best
  randomChance: number;      // Chance to pick completely random move
  blunderChance: number;     // Chance to make a significant blunder
}

/**
 * Get skill configuration for a given skill level
 */
function getSkillConfig(skillLevel: number): SkillConfig {
  // Clamp skill level to 1-20
  const level = Math.max(1, Math.min(20, skillLevel));

  if (level <= 5) {
    // Beginner: Often makes mistakes, sometimes random
    return {
      bestMoveWeight: 0.2 + (level - 1) * 0.05,    // 20-40%
      secondMoveWeight: 0.3 + (level - 1) * 0.02,  // 30-38%
      thirdMoveWeight: 0.3 - (level - 1) * 0.04,   // 30-14%
      randomChance: 0.25 - (level - 1) * 0.04,     // 25-9%
      blunderChance: 0.15 - (level - 1) * 0.025,   // 15-5%
    };
  } else if (level <= 10) {
    // Intermediate: Usually picks top 2 moves
    return {
      bestMoveWeight: 0.45 + (level - 6) * 0.06,   // 45-69%
      secondMoveWeight: 0.35 - (level - 6) * 0.04, // 35-19%
      thirdMoveWeight: 0.15 - (level - 6) * 0.02,  // 15-7%
      randomChance: 0.05 - (level - 6) * 0.008,    // 5-1%
      blunderChance: 0.05 - (level - 6) * 0.008,   // 5-1%
    };
  } else if (level <= 15) {
    // Advanced: Almost always picks best or 2nd best
    return {
      bestMoveWeight: 0.75 + (level - 11) * 0.04,  // 75-91%
      secondMoveWeight: 0.20 - (level - 11) * 0.03,// 20-8%
      thirdMoveWeight: 0.05 - (level - 11) * 0.01, // 5-1%
      randomChance: 0,
      blunderChance: 0.005 - (level - 11) * 0.001, // 0.5-0%
    };
  } else {
    // Expert/Master: Always picks best move
    return {
      bestMoveWeight: 0.95 + (level - 16) * 0.0125, // 95-100%
      secondMoveWeight: 0.05 - (level - 16) * 0.0125, // 5-0%
      thirdMoveWeight: 0,
      randomChance: 0,
      blunderChance: 0,
    };
  }
}

/**
 * Select a move based on skill level and evaluated moves
 */
function selectMoveBySkill(
  chess: Chess,
  moves: EvaluatedMove[],
  skillLevel: number
): string {
  const config = getSkillConfig(skillLevel);

  // Check for random move chance
  if (Math.random() < config.randomChance) {
    const legalMoves = chess.moves();
    return legalMoves[Math.floor(Math.random() * legalMoves.length)];
  }

  // Check for blunder (pick a significantly worse move)
  if (Math.random() < config.blunderChance && moves.length >= 2) {
    // Pick a random legal move that's not in the top 3
    const legalMoves = chess.moves();
    const topMovesSan = new Set(moves.slice(0, 3).map(m => m.san));
    const badMoves = legalMoves.filter(m => !topMovesSan.has(m));

    if (badMoves.length > 0) {
      return badMoves[Math.floor(Math.random() * badMoves.length)];
    }
  }

  // Weighted selection from top 3 moves
  if (moves.length === 0) {
    // Fallback to random if no moves parsed
    const legalMoves = chess.moves();
    return legalMoves[Math.floor(Math.random() * legalMoves.length)];
  }

  const totalWeight = config.bestMoveWeight +
    (moves.length > 1 ? config.secondMoveWeight : 0) +
    (moves.length > 2 ? config.thirdMoveWeight : 0);

  const random = Math.random() * totalWeight;

  if (random < config.bestMoveWeight) {
    return moves[0].san;
  } else if (moves.length > 1 && random < config.bestMoveWeight + config.secondMoveWeight) {
    return moves[1].san;
  } else if (moves.length > 2) {
    return moves[2].san;
  }

  return moves[0].san;
}

/**
 * Get bot move using Lichess Cloud Eval API with skill-based selection
 *
 * @param chess - Current chess position
 * @param skillLevel - Skill level 1-20 (affects move selection)
 * @returns Selected move in SAN format
 */
export async function getBotMoveFromLichess(
  chess: Chess,
  skillLevel: number
): Promise<string> {
  try {
    const fen = chess.fen();
    const response = await fetchCloudEval(fen);

    if (!response || response.pvs.length === 0) {
      // Fallback to simple bot
      console.log('Lichess API unavailable, using simple bot fallback');
      const targetElo = skillLevelToElo(skillLevel);
      return getSimpleBotMove(chess, targetElo);
    }

    const evaluatedMoves = parseCloudEval(chess, response);

    if (evaluatedMoves.length === 0) {
      // No valid moves parsed, fallback
      const targetElo = skillLevelToElo(skillLevel);
      return getSimpleBotMove(chess, targetElo);
    }

    return selectMoveBySkill(chess, evaluatedMoves, skillLevel);
  } catch (error) {
    console.error('Error getting Lichess move:', error);
    // Fallback to simple bot
    const targetElo = skillLevelToElo(skillLevel);
    return getSimpleBotMove(chess, targetElo);
  }
}

/**
 * Convert skill level (1-20) to approximate ELO rating
 * Used for fallback to simple bot and display purposes
 */
export function skillLevelToElo(skillLevel: number): number {
  // Clamp skill level to 1-20
  const level = Math.max(1, Math.min(20, skillLevel));

  // Linear interpolation from 600 (skill 1) to 2500 (skill 20)
  // Formula: ELO = 600 + (level - 1) * (2500 - 600) / 19
  // Simplified: ELO = 600 + (level - 1) * 100
  return Math.round(600 + (level - 1) * 100);
}

/**
 * Convert ELO rating to approximate skill level (1-20)
 */
export function eloToSkillLevel(elo: number): number {
  // Inverse of skillLevelToElo
  // level = (elo - 600) / 100 + 1
  const level = (elo - 600) / 100 + 1;
  return Math.max(1, Math.min(20, Math.round(level)));
}

/**
 * Get descriptive name for skill level
 */
export function getSkillLevelName(skillLevel: number): string {
  const level = Math.max(1, Math.min(20, skillLevel));

  if (level <= 3) return 'Beginner';
  if (level <= 6) return 'Novice';
  if (level <= 9) return 'Intermediate';
  if (level <= 12) return 'Advanced';
  if (level <= 15) return 'Expert';
  if (level <= 18) return 'Master';
  return 'Grandmaster';
}
