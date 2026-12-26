/** Screen math for the desk map: which pins can be clicked, and where the arrow to a hidden pin goes. */
interface Point { x: number; y: number }
interface Size { w: number; h: number }
/** The area hidden by the bar in the top-left corner, measured from the map's own corner. */
export interface Cover { right: number; bottom: number }

const EDGE = 34; // how far from the border an arrow sits, px
const CONTROLS = { width: 74, bottom: 196 }; // the zoom buttons in the top-right corner, plus half an arrow
const HEAD = 21 * 1.5; // from a pin's tip to the middle of its head, in map units

/** True when the head of the pin whose tip is at `p` is in the open, not off the map or behind the bar. */
export function pinIsVisible(p: Point, size: Size, bar: Cover): boolean {
  const head = p.y - (HEAD * size.w) / 1000;
  const top = p.x < bar.right + 10 ? bar.bottom + 10 : 10;
  return p.x > 10 && p.x < size.w - 10 && head > top && p.y < size.h - 10;
}

/** The spot on the border, in the direction of `p`, where its arrow is not covered by anything. */
export function arrowFor(p: Point, size: Size, bar: Cover): Point & { angle: number } {
  const cx = size.w / 2, cy = size.h / 2, dx = p.x - cx, dy = p.y - cy;
  const s = Math.min((cx - EDGE) / Math.abs(dx || 1e-6), (cy - EDGE) / Math.abs(dy || 1e-6));
  const x = cx + dx * s;
  let top = bar.bottom + EDGE;
  if (x > size.w - CONTROLS.width) top = Math.max(top, CONTROLS.bottom);
  const y = Math.max(cy + dy * s, top);
  return { x, y, angle: (Math.atan2(p.y - y, p.x - x) * 180) / Math.PI };
}
