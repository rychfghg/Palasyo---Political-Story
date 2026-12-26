import { describe, expect, it } from 'vitest';
import { arrowFor, pinIsVisible } from '@/features/map/utils/arrows';

const size = { w: 1600, h: 840 };
const bar = { right: 1000, bottom: 110 };

describe('arrows to matters that are out of sight', () => {
  it('shows no arrow for a pin in the open', () => {
    expect(pinIsVisible({ x: 800, y: 600 }, size, bar)).toBe(true);
    expect(pinIsVisible({ x: 1300, y: 110 }, size, bar)).toBe(true); // beside the bar
  });

  it('counts a pin behind the bar or off the map as hidden', () => {
    expect(pinIsVisible({ x: 500, y: 130 }, size, bar)).toBe(false);
    expect(pinIsVisible({ x: 1300, y: 20 }, size, bar)).toBe(false);
    expect(pinIsVisible({ x: -50, y: 400 }, size, bar)).toBe(false);
    expect(pinIsVisible({ x: 800, y: 900 }, size, bar)).toBe(false);
  });

  it('keeps every arrow on the map, below the bar and clear of the zoom buttons', () => {
    for (let a = 0; a < 360; a += 5) {
      const p = { x: 800 + 3000 * Math.cos((a * Math.PI) / 180), y: 420 + 3000 * Math.sin((a * Math.PI) / 180) };
      const spot = arrowFor(p, size, bar);
      expect(spot.x).toBeGreaterThanOrEqual(33);
      expect(spot.x).toBeLessThanOrEqual(size.w - 33);
      expect(spot.y).toBeGreaterThan(bar.bottom + 23);
      expect(spot.y).toBeLessThanOrEqual(size.h - 33);
      if (spot.x > size.w - 74) expect(spot.y).toBeGreaterThanOrEqual(196);
    }
  });
});
