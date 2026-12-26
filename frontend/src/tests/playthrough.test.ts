import { describe, expect, it } from 'vitest';
import { playTerm, randomPlayer } from './helpers/play';

// Random choices usually end the presidency early. The full six years are covered by fullTerm.*.test.ts.
describe('playthrough with random choices', () => {
  for (const difficulty of ['easy', 'normal', 'hard'] as const) {
    it(`plays a ${difficulty} term without crashing or broken text`, () => {
      const res = playTerm(difficulty, randomPlayer(difficulty.length * 7919));
      expect(res.decisions).toBeGreaterThan(50);
      expect(Number.isFinite(res.approval)).toBe(true);
      expect(res.bad).toEqual([]);
      console.log(`${difficulty}: ${res.decisions} decisions, ${res.lapsed} lapsed, month ${res.month}, approval ${Math.round(res.approval)}%${res.over ? `, ended: ${res.over}` : ''}`);
    });
  }
});
