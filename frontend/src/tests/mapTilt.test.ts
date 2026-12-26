import { describe, expect, it } from 'vitest';
import { project, unproject } from '@/features/map/utils/tilt';

describe('tilted map', () => {
  it('draws the near (bottom) edge larger than the far (top) edge', () => {
    expect(project(100, 300, 700).x).toBeGreaterThan(100);
    expect(project(100, -300, 700).x).toBeLessThan(100);
  });

  it('keeps the center of the table in the center of the box', () => {
    const c = project(0, 0, 700);
    expect(c.x).toBeCloseTo(0);
    expect(c.y).toBeCloseTo(0);
  });

  it('unproject reverses project', () => {
    for (const [x, y] of [[0, 0], [250, 300], [-400, -350], [120, 900]]) {
      const s = project(x, y, 700);
      const p = unproject(s.x, s.y, 700);
      expect(p.x).toBeCloseTo(x);
      expect(p.y).toBeCloseTo(y);
    }
  });

  it('keeps points behind the camera below the view', () => {
    expect(project(0, 5000, 700).y).toBeGreaterThan(350);
  });
});
