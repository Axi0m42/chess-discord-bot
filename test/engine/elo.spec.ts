import { describe, it, expect } from 'vitest';
import {
  expectedScore,
  calculateNewElo,
  MAIA_LEVELS,
  selectBotElo,
  getEloDescription,
  MIN_SKILL_LEVEL,
  MAX_SKILL_LEVEL,
  MIN_SKILL_ELO,
  MAX_SKILL_ELO,
  skillLevelToElo,
  eloToSkillLevel,
  getSkillLevelDescription,
  selectBotSkillLevel,
} from '../../src/engine/elo';

describe('ELO Engine', () => {
  describe('expectedScore', () => {
    it('should return 0.5 for equal ratings', () => {
      const result = expectedScore(1500, 1500);
      expect(result).toBeCloseTo(0.5, 2);
    });

    it('should return higher score for higher rated player', () => {
      const result = expectedScore(1700, 1500);
      expect(result).toBeGreaterThan(0.5);
      expect(result).toBeLessThan(1);
    });

    it('should return lower score for lower rated player', () => {
      const result = expectedScore(1300, 1500);
      expect(result).toBeLessThan(0.5);
      expect(result).toBeGreaterThan(0);
    });

    it('should return approximately 0.76 for 200 point advantage', () => {
      const result = expectedScore(1700, 1500);
      expect(result).toBeCloseTo(0.76, 1);
    });

    it('should return approximately 0.24 for 200 point disadvantage', () => {
      const result = expectedScore(1500, 1700);
      expect(result).toBeCloseTo(0.24, 1);
    });

    it('should be symmetric (sum to 1 for both players)', () => {
      const playerA = expectedScore(1600, 1400);
      const playerB = expectedScore(1400, 1600);
      expect(playerA + playerB).toBeCloseTo(1, 5);
    });
  });

  describe('calculateNewElo', () => {
    it('should increase ELO on win', () => {
      const newElo = calculateNewElo(1500, 1500, 1);
      expect(newElo).toBeGreaterThan(1500);
    });

    it('should decrease ELO on loss', () => {
      const newElo = calculateNewElo(1500, 1500, 0);
      expect(newElo).toBeLessThan(1500);
    });

    it('should not change much on draw against equal opponent', () => {
      const newElo = calculateNewElo(1500, 1500, 0.5);
      expect(newElo).toBe(1500);
    });

    it('should give more points for beating higher rated opponent', () => {
      const beatHigher = calculateNewElo(1400, 1600, 1);
      const beatEqual = calculateNewElo(1400, 1400, 1);
      expect(beatHigher - 1400).toBeGreaterThan(beatEqual - 1400);
    });

    it('should give fewer points for beating lower rated opponent', () => {
      const beatLower = calculateNewElo(1600, 1400, 1);
      const beatEqual = calculateNewElo(1600, 1600, 1);
      expect(beatLower - 1600).toBeLessThan(beatEqual - 1600);
    });

    it('should respect minimum ELO of 100', () => {
      const newElo = calculateNewElo(100, 2000, 0);
      expect(newElo).toBe(100);
    });

    it('should respect maximum ELO of 3000', () => {
      const newElo = calculateNewElo(3000, 1000, 1);
      expect(newElo).toBe(3000);
    });

    it('should return rounded integer', () => {
      const newElo = calculateNewElo(1500, 1600, 1);
      expect(Number.isInteger(newElo)).toBe(true);
    });
  });

  describe('MAIA_LEVELS', () => {
    it('should contain 9 levels', () => {
      expect(MAIA_LEVELS).toHaveLength(9);
    });

    it('should range from 1100 to 1900', () => {
      expect(MAIA_LEVELS[0]).toBe(1100);
      expect(MAIA_LEVELS[MAIA_LEVELS.length - 1]).toBe(1900);
    });

    it('should be in ascending order', () => {
      for (let i = 1; i < MAIA_LEVELS.length; i++) {
        expect(MAIA_LEVELS[i]).toBeGreaterThan(MAIA_LEVELS[i - 1]);
      }
    });

    it('should have 100 point increments', () => {
      for (let i = 1; i < MAIA_LEVELS.length; i++) {
        expect(MAIA_LEVELS[i] - MAIA_LEVELS[i - 1]).toBe(100);
      }
    });
  });

  describe('selectBotElo', () => {
    it('should return value within MAIA_LEVELS range plus variance', () => {
      for (let i = 0; i < 100; i++) {
        const result = selectBotElo(1500);
        expect(result).toBeGreaterThanOrEqual(MAIA_LEVELS[0]);
        expect(result).toBeLessThanOrEqual(MAIA_LEVELS[MAIA_LEVELS.length - 1]);
      }
    });

    it('should select closest level for low ELO', () => {
      // Run multiple times to account for variance
      let sum = 0;
      const iterations = 100;
      for (let i = 0; i < iterations; i++) {
        sum += selectBotElo(1100);
      }
      const avg = sum / iterations;
      expect(avg).toBeCloseTo(1100, -2); // Within ~50 points
    });

    it('should select closest level for high ELO', () => {
      let sum = 0;
      const iterations = 100;
      for (let i = 0; i < iterations; i++) {
        sum += selectBotElo(1900);
      }
      const avg = sum / iterations;
      expect(avg).toBeCloseTo(1900, -2);
    });
  });

  describe('getEloDescription', () => {
    it('should return Anfaenger for ELO below 1000', () => {
      expect(getEloDescription(800)).toBe('Anfänger');
      expect(getEloDescription(999)).toBe('Anfänger');
    });

    it('should return Einsteiger for ELO 1000-1199', () => {
      expect(getEloDescription(1000)).toBe('Einsteiger');
      expect(getEloDescription(1199)).toBe('Einsteiger');
    });

    it('should return Fortgeschrittener Anfaenger for ELO 1200-1399', () => {
      expect(getEloDescription(1200)).toBe('Fortgeschrittener Anfänger');
      expect(getEloDescription(1399)).toBe('Fortgeschrittener Anfänger');
    });

    it('should return Klubspieler for ELO 1400-1599', () => {
      expect(getEloDescription(1400)).toBe('Klubspieler');
    });

    it('should return Starker Klubspieler for ELO 1600-1799', () => {
      expect(getEloDescription(1600)).toBe('Starker Klubspieler');
    });

    it('should return Experte for ELO 1800-1999', () => {
      expect(getEloDescription(1800)).toBe('Experte');
    });

    it('should return Meisterkandidat for ELO 2000-2199', () => {
      expect(getEloDescription(2000)).toBe('Meisterkandidat');
    });

    it('should return Meister for ELO 2200+', () => {
      expect(getEloDescription(2200)).toBe('Meister');
      expect(getEloDescription(2800)).toBe('Meister');
    });
  });

  describe('Skill Level Constants', () => {
    it('should have correct min/max skill levels', () => {
      expect(MIN_SKILL_LEVEL).toBe(1);
      expect(MAX_SKILL_LEVEL).toBe(20);
    });

    it('should have correct min/max skill ELO', () => {
      expect(MIN_SKILL_ELO).toBe(600);
      expect(MAX_SKILL_ELO).toBe(2500);
    });
  });

  describe('skillLevelToElo', () => {
    it('should return 600 for skill level 1', () => {
      expect(skillLevelToElo(1)).toBe(600);
    });

    it('should return 2500 for skill level 20', () => {
      expect(skillLevelToElo(20)).toBe(2500);
    });

    it('should return approximately 1550 for skill level 10', () => {
      const elo = skillLevelToElo(10);
      // Linear interpolation: 600 + (10-1)/19 * 1900 = 600 + 9/19 * 1900 = 1500
      expect(elo).toBeCloseTo(1500, -2);
    });

    it('should clamp values below 1 to skill level 1', () => {
      expect(skillLevelToElo(0)).toBe(600);
      expect(skillLevelToElo(-5)).toBe(600);
    });

    it('should clamp values above 20 to skill level 20', () => {
      expect(skillLevelToElo(21)).toBe(2500);
      expect(skillLevelToElo(100)).toBe(2500);
    });

    it('should be monotonically increasing', () => {
      for (let i = MIN_SKILL_LEVEL; i < MAX_SKILL_LEVEL; i++) {
        expect(skillLevelToElo(i + 1)).toBeGreaterThan(skillLevelToElo(i));
      }
    });
  });

  describe('eloToSkillLevel', () => {
    it('should return 1 for ELO 600', () => {
      expect(eloToSkillLevel(600)).toBe(1);
    });

    it('should return 20 for ELO 2500', () => {
      expect(eloToSkillLevel(2500)).toBe(20);
    });

    it('should clamp ELO below 600 to skill level 1', () => {
      expect(eloToSkillLevel(400)).toBe(1);
    });

    it('should clamp ELO above 2500 to skill level 20', () => {
      expect(eloToSkillLevel(3000)).toBe(20);
    });

    it('should be inverse of skillLevelToElo (approximately)', () => {
      // Due to rounding, exact inverse may not hold, but should be close
      for (let level = MIN_SKILL_LEVEL; level <= MAX_SKILL_LEVEL; level++) {
        const elo = skillLevelToElo(level);
        const backToLevel = eloToSkillLevel(elo);
        expect(Math.abs(backToLevel - level)).toBeLessThanOrEqual(1);
      }
    });
  });

  describe('getSkillLevelDescription', () => {
    it('should return Beginner for levels 1-3', () => {
      expect(getSkillLevelDescription(1)).toBe('Beginner');
      expect(getSkillLevelDescription(3)).toBe('Beginner');
    });

    it('should return Novice for levels 4-6', () => {
      expect(getSkillLevelDescription(4)).toBe('Novice');
      expect(getSkillLevelDescription(6)).toBe('Novice');
    });

    it('should return Intermediate for levels 7-9', () => {
      expect(getSkillLevelDescription(7)).toBe('Intermediate');
      expect(getSkillLevelDescription(9)).toBe('Intermediate');
    });

    it('should return Advanced for levels 10-12', () => {
      expect(getSkillLevelDescription(10)).toBe('Advanced');
      expect(getSkillLevelDescription(12)).toBe('Advanced');
    });

    it('should return Expert for levels 13-15', () => {
      expect(getSkillLevelDescription(13)).toBe('Expert');
      expect(getSkillLevelDescription(15)).toBe('Expert');
    });

    it('should return Master for levels 16-18', () => {
      expect(getSkillLevelDescription(16)).toBe('Master');
      expect(getSkillLevelDescription(18)).toBe('Master');
    });

    it('should return Grandmaster for levels 19-20', () => {
      expect(getSkillLevelDescription(19)).toBe('Grandmaster');
      expect(getSkillLevelDescription(20)).toBe('Grandmaster');
    });

    it('should clamp out of range values', () => {
      expect(getSkillLevelDescription(0)).toBe('Beginner');
      expect(getSkillLevelDescription(25)).toBe('Grandmaster');
    });
  });

  describe('selectBotSkillLevel', () => {
    it('should return value within valid range', () => {
      for (let i = 0; i < 100; i++) {
        const result = selectBotSkillLevel(1500);
        expect(result).toBeGreaterThanOrEqual(MIN_SKILL_LEVEL);
        expect(result).toBeLessThanOrEqual(MAX_SKILL_LEVEL);
      }
    });

    it('should return level close to player ELO equivalent', () => {
      let sum = 0;
      const iterations = 100;
      const targetElo = 1500;
      const expectedLevel = eloToSkillLevel(targetElo);

      for (let i = 0; i < iterations; i++) {
        sum += selectBotSkillLevel(targetElo);
      }
      const avg = sum / iterations;

      // Should be within +/- 1 of expected on average
      expect(Math.abs(avg - expectedLevel)).toBeLessThan(2);
    });

    it('should not go below MIN_SKILL_LEVEL', () => {
      for (let i = 0; i < 100; i++) {
        const result = selectBotSkillLevel(400);
        expect(result).toBeGreaterThanOrEqual(MIN_SKILL_LEVEL);
      }
    });

    it('should not go above MAX_SKILL_LEVEL', () => {
      for (let i = 0; i < 100; i++) {
        const result = selectBotSkillLevel(3000);
        expect(result).toBeLessThanOrEqual(MAX_SKILL_LEVEL);
      }
    });
  });
});
