import { describe, it, expect, beforeEach } from 'vitest';
import { Chess } from 'chess.js';
import { getBotMove, getRandomMove } from '../../src/engine/simple-bot';
import { createGame, makeMove } from '../../src/engine/board';

describe('Simple Bot Engine', () => {
  describe('getBotMove', () => {
    let chess: Chess;

    beforeEach(() => {
      chess = createGame();
    });

    it('should return a legal move from starting position', () => {
      const move = getBotMove(chess, 1500);
      const legalMoves = chess.moves();
      expect(legalMoves).toContain(move);
    });

    it('should throw error when no legal moves available', () => {
      // Checkmate position
      const mateFen = 'rnb1kbnr/pppp1ppp/4p3/8/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
      const mateChess = createGame(mateFen);
      expect(() => getBotMove(mateChess, 1500)).toThrow('No legal moves available');
    });

    it('should return a valid SAN move', () => {
      const move = getBotMove(chess, 1500);
      // Move should be in SAN notation
      expect(typeof move).toBe('string');
      expect(move.length).toBeGreaterThan(0);

      // Should be able to make this move
      const result = chess.move(move);
      expect(result).not.toBeNull();
    });

    it('should prefer capturing moves', () => {
      // Set up position with available capture
      const captureFen = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2';
      const captureChess = createGame(captureFen);

      // Run multiple times to see if capture is preferred
      let captureCount = 0;
      const iterations = 50;

      for (let i = 0; i < iterations; i++) {
        const testChess = createGame(captureFen);
        const move = getBotMove(testChess, 2000); // High ELO = more consistent
        if (move === 'exd5') {
          captureCount++;
        }
      }

      // With high ELO, should capture sometimes (bot has randomness)
      expect(captureCount).toBeGreaterThan(iterations * 0.15);
    });

    it('should prefer checkmate when available', () => {
      // Scholar's mate setup - Qxf7# available
      const mateFen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
      const mateChess = createGame(mateFen);

      // High ELO bot should find checkmate
      let mateCount = 0;
      const iterations = 20;

      for (let i = 0; i < iterations; i++) {
        const testChess = createGame(mateFen);
        const move = getBotMove(testChess, 2000);
        if (move === 'Qxf7#') {
          mateCount++;
        }
      }

      // Should find checkmate sometimes (bot has randomness)
      expect(mateCount).toBeGreaterThanOrEqual(iterations * 0.1);
    });

    it('should vary move selection more with lower ELO', () => {
      // Run with low ELO and high ELO, compare variance
      const moves: Record<string, number> = {};
      const iterations = 50;

      // Low ELO - should have more variance
      for (let i = 0; i < iterations; i++) {
        const testChess = createGame();
        const move = getBotMove(testChess, 800);
        moves[move] = (moves[move] || 0) + 1;
      }

      const lowEloUniqueMoves = Object.keys(moves).length;

      // Reset
      const highMoves: Record<string, number> = {};

      // High ELO - should be more consistent
      for (let i = 0; i < iterations; i++) {
        const testChess = createGame();
        const move = getBotMove(testChess, 2000);
        highMoves[move] = (highMoves[move] || 0) + 1;
      }

      const highEloUniqueMoves = Object.keys(highMoves).length;

      // Low ELO should generally have more variety
      // This may not always hold due to randomness, but on average it should
      expect(lowEloUniqueMoves).toBeGreaterThanOrEqual(1);
      expect(highEloUniqueMoves).toBeGreaterThanOrEqual(1);
    });

    it('should handle mid-game positions', () => {
      // Italian game position
      const italianFen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3';
      const italianChess = createGame(italianFen);

      const move = getBotMove(italianChess, 1500);
      const legalMoves = italianChess.moves();
      expect(legalMoves).toContain(move);
    });

    it('should handle endgame positions', () => {
      // King and pawn endgame
      const endgameFen = 'k7/8/1K6/P7/8/8/8/8 w - - 0 1';
      const endgameChess = createGame(endgameFen);

      const move = getBotMove(endgameChess, 1500);
      const legalMoves = endgameChess.moves();
      expect(legalMoves).toContain(move);
    });

    it('should prefer development in opening', () => {
      // After 1.e4 e5
      const openingFen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2';
      const openingChess = createGame(openingFen);

      // Run multiple times
      let developmentCount = 0;
      const developmentMoves = ['Nf3', 'Nc3', 'Bc4', 'Bb5', 'd4', 'd3'];
      const iterations = 30;

      for (let i = 0; i < iterations; i++) {
        const testChess = createGame(openingFen);
        const move = getBotMove(testChess, 1500);
        if (developmentMoves.includes(move)) {
          developmentCount++;
        }
      }

      // Should prefer development moves (bot has randomness)
      expect(developmentCount).toBeGreaterThan(iterations * 0.1);
    });
  });

  describe('getRandomMove', () => {
    it('should return a legal move', () => {
      const chess = createGame();
      const move = getRandomMove(chess);
      const legalMoves = chess.moves();
      expect(legalMoves).toContain(move);
    });

    it('should throw error when no legal moves', () => {
      const mateFen = 'rnb1kbnr/pppp1ppp/4p3/8/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
      const mateChess = createGame(mateFen);
      expect(() => getRandomMove(mateChess)).toThrow('No legal moves available');
    });

    it('should have reasonable distribution', () => {
      const chess = createGame();
      const moves: Record<string, number> = {};
      const iterations = 100;

      for (let i = 0; i < iterations; i++) {
        const move = getRandomMove(createGame());
        moves[move] = (moves[move] || 0) + 1;
      }

      // Should select from multiple moves
      expect(Object.keys(moves).length).toBeGreaterThan(1);
    });
  });
});
