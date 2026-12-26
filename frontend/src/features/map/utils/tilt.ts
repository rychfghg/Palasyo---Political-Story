/**
 * The desk map lies on a table tilted away from the viewer. These functions repeat the browser's
 * 3D math (`perspective` + `rotateX`), so we know where a point on the table appears on screen.
 * All points are in px from the center of the map box.
 */
export const TILT = 34; // degrees
export const PERSPECTIVE = 1500; // distance from the camera, px
export const ORIGIN_Y = 40; // height of the vanishing point, % from the top of the box

const SIN = Math.sin((TILT * Math.PI) / 180);
export const COS = Math.cos((TILT * Math.PI) / 180);
const originY = (h: number) => (ORIGIN_Y / 100 - 0.5) * h;

/** Where a point on the table appears on screen, in a box `h` px tall. The near (bottom) edge looks larger. */
export function project(px: number, py: number, h: number) {
  const oy = originY(h);
  // Points level with or behind the camera are kept just in front of it, so they stay below the view.
  const f = PERSPECTIVE / Math.max(PERSPECTIVE * 0.05, PERSPECTIVE - py * SIN);
  return { x: px * f, y: oy + (py * COS - oy) * f };
}

/** The point on the table under a point on screen: the reverse of `project`. */
export function unproject(sx: number, sy: number, h: number) {
  const py = (PERSPECTIVE * sy) / (PERSPECTIVE * COS + (sy - originY(h)) * SIN);
  return { x: (sx * (PERSPECTIVE - py * SIN)) / PERSPECTIVE, y: py };
}
