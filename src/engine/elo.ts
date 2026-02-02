// ELO calculation following standard FIDE-like formulas
// K-factor of 32 for new/casual players

const K_FACTOR = 32;

/**
 * Calculate expected score for player A against player B
 */
export function expectedScore(playerElo: number, opponentElo: number): number {
  return 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
}

/**
 * Calculate new ELO after a game
 * @param currentElo Current player ELO
 * @param opponentElo Opponent (bot) ELO
 * @param score Actual score: 1 for win, 0.5 for draw, 0 for loss
 */
export function calculateNewElo(
  currentElo: number,
  opponentElo: number,
  score: number
): number {
  const expected = expectedScore(currentElo, opponentElo);
  const newElo = currentElo + K_FACTOR * (score - expected);

  // Minimum ELO is 100, maximum is 3000
  return Math.max(100, Math.min(3000, Math.round(newElo)));
}

/**
 * Available Maia model ELO levels
 */
export const MAIA_LEVELS = [1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900] as const;

/**
 * Select appropriate bot ELO based on player level
 * Adds slight variance for variety
 */
export function selectBotElo(playerElo: number): number {
  // Find closest Maia level
  let closest: number = MAIA_LEVELS[0];
  let minDiff = Math.abs(playerElo - closest);

  for (const level of MAIA_LEVELS) {
    const diff = Math.abs(playerElo - level);
    if (diff < minDiff) {
      minDiff = diff;
      closest = level;
    }
  }

  // Add variance of ±50 ELO for variety
  const variance = Math.floor(Math.random() * 100) - 50;
  const targetElo = closest + variance;

  // Clamp to valid range
  return Math.max(MAIA_LEVELS[0], Math.min(MAIA_LEVELS[MAIA_LEVELS.length - 1], targetElo));
}

/**
 * Get friendly level description
 */
export function getEloDescription(elo: number): string {
  if (elo < 1000) return 'Anfänger';
  if (elo < 1200) return 'Einsteiger';
  if (elo < 1400) return 'Fortgeschrittener Anfänger';
  if (elo < 1600) return 'Klubspieler';
  if (elo < 1800) return 'Starker Klubspieler';
  if (elo < 2000) return 'Experte';
  if (elo < 2200) return 'Meisterkandidat';
  return 'Meister';
}

/**
 * Skill level range: 1-20
 * Maps to approximately 600-2500 ELO
 */
export const MIN_SKILL_LEVEL = 1;
export const MAX_SKILL_LEVEL = 20;
export const MIN_SKILL_ELO = 600;
export const MAX_SKILL_ELO = 2500;

/**
 * Convert skill level (1-20) to approximate ELO rating
 *
 * Mapping:
 * - Skill 1  = ~600 ELO  (Complete beginner)
 * - Skill 5  = ~1000 ELO (Casual player)
 * - Skill 10 = ~1500 ELO (Intermediate club player)
 * - Skill 15 = ~2000 ELO (Expert)
 * - Skill 20 = ~2500 ELO (Grandmaster level)
 */
export function skillLevelToElo(skillLevel: number): number {
  // Clamp skill level to valid range
  const level = Math.max(MIN_SKILL_LEVEL, Math.min(MAX_SKILL_LEVEL, skillLevel));

  // Linear interpolation
  const eloRange = MAX_SKILL_ELO - MIN_SKILL_ELO;
  const levelRange = MAX_SKILL_LEVEL - MIN_SKILL_LEVEL;

  return Math.round(MIN_SKILL_ELO + ((level - MIN_SKILL_LEVEL) / levelRange) * eloRange);
}

/**
 * Convert ELO rating to approximate skill level (1-20)
 */
export function eloToSkillLevel(elo: number): number {
  // Clamp ELO to valid range
  const clampedElo = Math.max(MIN_SKILL_ELO, Math.min(MAX_SKILL_ELO, elo));

  const eloRange = MAX_SKILL_ELO - MIN_SKILL_ELO;
  const levelRange = MAX_SKILL_LEVEL - MIN_SKILL_LEVEL;

  const level = MIN_SKILL_LEVEL + ((clampedElo - MIN_SKILL_ELO) / eloRange) * levelRange;

  return Math.max(MIN_SKILL_LEVEL, Math.min(MAX_SKILL_LEVEL, Math.round(level)));
}

/**
 * Get descriptive name for skill level
 */
export function getSkillLevelDescription(skillLevel: number): string {
  const level = Math.max(MIN_SKILL_LEVEL, Math.min(MAX_SKILL_LEVEL, skillLevel));

  if (level <= 3) return 'Beginner';
  if (level <= 6) return 'Novice';
  if (level <= 9) return 'Intermediate';
  if (level <= 12) return 'Advanced';
  if (level <= 15) return 'Expert';
  if (level <= 18) return 'Master';
  return 'Grandmaster';
}

/**
 * Select appropriate skill level based on player's ELO
 * Adds slight variance for game variety
 */
export function selectBotSkillLevel(playerElo: number): number {
  const baseSkill = eloToSkillLevel(playerElo);

  // Add variance of +/- 1 skill level for variety
  const variance = Math.floor(Math.random() * 3) - 1; // -1, 0, or 1

  return Math.max(MIN_SKILL_LEVEL, Math.min(MAX_SKILL_LEVEL, baseSkill + variance));
}
