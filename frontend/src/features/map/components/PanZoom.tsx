import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { arrowFor, pinIsVisible } from '../utils/arrows';
import { COS, ORIGIN_Y, PERSPECTIVE, project, TILT, unproject } from '../utils/tilt';

const MIN = 0.5;
const MAX = 6;

export interface PanTarget {
  id: string;
  x: number;
  y: number;
  color: string;
  icon?: string;
  label: string;
}

/**
 * Lets the player drag the map around and zoom with the mouse wheel, a pinch, or the buttons.
 * A drag never counts as a click, so pins only open when tapped without moving.
 * Matters outside the view, or behind the bar in `cover`, get an arrow on the edge of the map; clicking it glides there.
 * The child is a square 1000×1000-unit map as wide as this box, centered in it.
 */
export function PanZoom({ children, targets = [], onTarget, cover }: { children: ReactNode; targets?: PanTarget[]; onTarget?: (id: string) => void; cover?: RefObject<HTMLElement | null> }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 1000, h: 600 });
  // The part of the top-left corner hidden by the bar that floats over the map.
  const [bar, setBar] = useState({ right: 0, bottom: 0 });
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [glide, setGlide] = useState(false);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<number | null>(null);

  // The starting view shows the whole archipelago, top to bottom.
  const home = (w = size.w, h = size.h) => {
    // The largest zoom at which the whole tilted archipelago (its 1000×1000 square) fits on screen.
    let k = 1.2;
    for (; k > 0.2; k *= 0.96) {
      const half = (w * k) / 2;
      const top = project(-half, -half, h), bottom = project(half, half, h);
      if (-top.y < h * 0.47 && bottom.y < h * 0.47 && bottom.x < w * 0.49) break;
    }
    return { x: 0, y: 0, k };
  };
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const top = cover?.current;
    const measure = () => {
      setSize({ w: el.clientWidth, h: el.clientHeight });
      if (!top) return;
      const a = el.getBoundingClientRect(), b = top.getBoundingClientRect();
      setBar({ right: b.right - a.left, bottom: b.bottom - a.top });
    };
    measure();
    setView(home(el.clientWidth, el.clientHeight));
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (top) ro.observe(top);
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const unit = size.w / 1000;
  // Where a map point (in units) appears on screen, relative to the box's top-left corner.
  const toScreen = (ux: number, uy: number) => {
    const p = project(view.x + view.k * (ux - 500) * unit, view.y + view.k * (uy - 500) * unit, size.h);
    return { x: size.w / 2 + p.x, y: size.h / 2 + p.y };
  };
  const goTo = (ux: number, uy: number) => {
    setGlide(true);
    setView((v) => { const k = Math.max(v.k, 1.6); return { k, x: -k * (ux - 500) * unit, y: -k * (uy - 500) * unit }; });
    setTimeout(() => setGlide(false), 600);
  };
  const zoomAt = (k: number, cx = 0, cy = 0) =>
    setView((v) => {
      const nk = Math.min(MAX, Math.max(MIN, k));
      return { k: nk, x: cx - ((cx - v.x) * nk) / v.k, y: cy - ((cy - v.y) * nk) / v.k };
    });
  const fromCenter = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    // The spot on the table under the cursor, so zooming keeps it in place.
    const p = unproject(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, r.height);
    return [p.x, p.y] as const;
  };

  // Arrows for matters out of sight, pinned to the border in the direction of the matter.
  const arrows = targets.flatMap((t) => {
    const p = toScreen(t.x, t.y);
    return pinIsVisible(p, size, bar) ? [] : [{ t, ...arrowFor(p, size, bar) }];
  });

  return (
    <div
      ref={box}
      className="panzoom"
      style={{ perspective: PERSPECTIVE, perspectiveOrigin: `50% ${ORIGIN_Y}%` }}
      onWheel={(e) => {
        const [cx, cy] = fromCenter(e);
        zoomAt(view.k * (e.deltaY < 0 ? 1.15 : 1 / 1.15), cx, cy);
      }}
      onPointerDown={(e) => {
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
      }}
      onPointerMove={(e) => {
        if (!pointers.current.has(e.pointerId)) return;
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.current.size === 2) {
          const [a, b] = [...pointers.current.values()];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (pinch.current) zoomAt(view.k * (d / pinch.current));
          pinch.current = d;
          if (drag.current) drag.current.moved = true;
          return;
        }
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.moved && Math.hypot(dx, dy) < 6) return;
        if (!d.moved) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        d.moved = true;
        // Vertical drags move further across the tilted table.
        setView((v) => ({ ...v, x: d.vx + dx, y: d.vy + dy / COS }));
      }}
      onPointerUp={(e) => {
        pointers.current.delete(e.pointerId);
        if (pointers.current.size < 2) pinch.current = null;
        // Swallow the click that ends a drag, so dragging never opens a pin.
        const moved = drag.current?.moved;
        drag.current = null;
        if (moved) {
          const stop = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
          window.addEventListener('click', stop, { capture: true, once: true });
          setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
        }
      }}
      onPointerCancel={(e) => { pointers.current.delete(e.pointerId); drag.current = null; pinch.current = null; }}
    >
      <div
        className={`panzoom__layer ${glide ? 'is-gliding' : ''} ${view.k < 1.4 ? 'is-far' : ''}`}
        style={{ transform: `rotateX(${TILT}deg) translate(${view.x}px, ${view.y}px) scale(${view.k})`, '--inv': 1 / view.k, '--tilt-fix': 1 / COS } as CSSProperties}
      >
        {children}
      </div>

      {arrows.map(({ t, x, y, angle }) => (
        <button
          key={t.id}
          className="panzoom__arrow"
          style={{ left: x, top: y, '--c': t.color } as CSSProperties}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => goTo(t.x, t.y)}
          title={`Go to: ${t.label}`}
          aria-label={`Go to: ${t.label}`}
        >
          <i style={{ transform: `rotate(${angle}deg)` }} aria-hidden><b /></i>
          <svg viewBox="0 0 24 24" aria-hidden><path d={t.icon ?? 'M12 3v11M12 18h.01'} /></svg>
        </button>
      ))}

      <div className="panzoom__controls" onPointerDown={(e) => e.stopPropagation()}>
        <button onClick={() => zoomAt(view.k * 1.3)} aria-label="Zoom in">＋</button>
        <button onClick={() => zoomAt(view.k / 1.3)} aria-label="Zoom out">−</button>
        <button onClick={() => { setGlide(true); setView(home()); setTimeout(() => setGlide(false), 600); }} aria-label="Show the whole map" title="Whole map">⟲</button>
      </div>
      {onTarget && null}
    </div>
  );
}
