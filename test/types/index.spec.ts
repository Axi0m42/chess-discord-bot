import { describe, it, expect } from 'vitest';
import { isChannelAllowed } from '../../src/types';

describe('Types - isChannelAllowed', () => {
  describe('wildcard behavior', () => {
    it('should return true when allowedChannels is "*"', () => {
      expect(isChannelAllowed('123456', '*')).toBe(true);
    });

    it('should return true when allowedChannels is empty string', () => {
      expect(isChannelAllowed('123456', '')).toBe(true);
    });
  });

  describe('specific channel matching', () => {
    it('should return true when channel is in allowed list', () => {
      expect(isChannelAllowed('123456', '123456')).toBe(true);
    });

    it('should return true when channel is in comma-separated list', () => {
      expect(isChannelAllowed('123456', '111111,123456,222222')).toBe(true);
    });

    it('should return false when channel is not in allowed list', () => {
      expect(isChannelAllowed('999999', '111111,222222,333333')).toBe(false);
    });

    it('should handle whitespace in comma-separated list', () => {
      expect(isChannelAllowed('123456', '111111, 123456, 222222')).toBe(true);
      expect(isChannelAllowed('123456', ' 123456 ')).toBe(true);
    });
  });

  describe('edge cases', () => {
    it('should return false when channelId is undefined', () => {
      expect(isChannelAllowed(undefined, '123456')).toBe(false);
    });

    it('should return false when channelId is undefined even with wildcard', () => {
      // Note: This behavior differs from handlers.ts implementation
      // The types/index.ts version returns false for undefined channelId even with wildcard
      expect(isChannelAllowed(undefined, '*')).toBe(false);
    });

    it('should handle single channel in list', () => {
      expect(isChannelAllowed('123456', '123456')).toBe(true);
      expect(isChannelAllowed('654321', '123456')).toBe(false);
    });

    it('should handle empty channelId string', () => {
      expect(isChannelAllowed('', '123456')).toBe(false);
    });
  });
});
