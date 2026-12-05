import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { DoodleStroke } from '../db/types';
import { prefersReducedMotion } from '../lib/motion';
import { SketchButton } from './SketchButton';

interface DoodlePadProps {
  strokes: DoodleStroke[];
  /** Drawing now (the pen is out). Otherwise the doodle is just shown. */
  editing: boolean;
  onAddStroke: (stroke: DoodleStroke) => void;
  onUndo: () => void;
  onClear: () => void;
  onDone: () => void;
}

const MIN_HEIGHT = 240;
/** Points closer than this (in widths) are skipped: smaller data, same line. */
const MIN_STEP = 0.004;
/** Room around ink that pokes outside the pad, so its line isn't cut. */
const EDGE = 0.01;

const round = (n: number) => Math.round(n * 1000) / 1000;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The area to show: the pad's own shape (1 wide, `ratio` tall), grown to take
 * in any ink outside it. A doodle drawn on a tall phone screen then shrinks to
 * fit a wide one (the phone turned sideways, or the tablet) instead of being
 * cut off at the bottom.
 */
function frameFor(strokes: DoodleStroke[], ratio: number): Frame {
  let minX = 0;
  let minY = 0;
  let maxX = 1;
  let maxY = ratio;
  for (const s of strokes) {
    for (let i = 0; i + 1 < s.length; i += 2) {
      minX = Math.min(minX, s[i]);
      maxX = Math.max(maxX, s[i]);
      minY = Math.min(minY, s[i + 1]);
      maxY = Math.max(maxY, s[i + 1]);
    }
  }
  // Pad only the sides the ink actually went past.
  if (minX < 0) minX -= EDGE;
  if (minY < 0) minY -= EDGE;
  if (maxX > 1) maxX += EDGE;
  if (maxY > ratio) maxY += EDGE;
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/** A smooth path through the points (quadratic curves via the midpoints). */
function pathOf(p: DoodleStroke): string {
  if (p.length < 4) return `M${p[0]} ${p[1]}l0.0001 0`;
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) {
    d += `Q${p[i]} ${p[i + 1]} ${round((p[i] + p[i + 2]) / 2)} ${round((p[i + 1] + p[i + 3]) / 2)}`;
  }
  return `${d}L${p[p.length - 2]} ${p[p.length - 1]}`;
}

/**
 * Free drawing in pen under the leaderboard (an easter egg: tap Ada's name).
 * Points are stored divided by the pad's width, so the doodle keeps its
 * shape when the screen rotates or another device opens the game.
 */
export function DoodlePad({ strokes, editing, onAddStroke, onUndo, onClear, onDone }: DoodlePadProps) {
  const wrapRef = useRef<HTMLElement>(null);
  const padRef = useRef<HTMLDivElement>(null);
  const inkRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: MIN_HEIGHT });
  const [current, setCurrent] = useState<DoodleStroke | null>(null);
  const currentRef = useRef<DoodleStroke | null>(null);
  const pointerRef = useRef<number | null>(null);
  const visible = editing || strokes.length > 0;

  // Fill the rest of the screen below the leaderboard (at least MIN_HEIGHT).
  // Measured from the top of the section, not the pad, so the pad keeps the
  // same shape whether or not the toolbar is showing above it.
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const pad = padRef.current;
    if (!wrap || !pad) return;
    const measure = () => {
      const top = wrap.getBoundingClientRect().top + window.scrollY;
      const w = pad.getBoundingClientRect().width;
      const h = Math.max(MIN_HEIGHT, Math.floor(window.innerHeight - top - 16));
      setSize((s) => (s.w === w && s.h === h ? s : { w, h }));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  });

  // Bring the pad into view when the pen comes out.
  useEffect(() => {
    if (!editing) return;
    wrapRef.current?.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [editing]);

  const ratio = size.w > 0 ? size.h / size.w : 1;
  const frame = useMemo(() => frameFor(strokes, ratio), [strokes, ratio]);
  // Pixels per unit: the whole frame fits the pad, centred side to side.
  const scale = size.w > 0 ? Math.min(size.w / frame.w, size.h / frame.h) : 0;

  if (!visible) return null;

  /** Screen point → doodle units, kept inside the frame so the view never jumps mid-drawing. */
  const pointAt = (x: number, y: number): [number, number] => {
    const rect = inkRef.current!.getBoundingClientRect();
    const perPx = frame.w / rect.width;
    return [
      round(clamp(frame.x + (x - rect.left) * perPx, frame.x, frame.x + frame.w)),
      round(clamp(frame.y + (y - rect.top) * perPx, frame.y, frame.y + frame.h)),
    ];
  };

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!editing || pointerRef.current !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerRef.current = e.pointerId;
    currentRef.current = pointAt(e.clientX, e.clientY);
    setCurrent(currentRef.current);
  };

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerRef.current || !currentRef.current) return;
    // Coalesced events give a smoother line on fast strokes.
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
    const samples = events.length ? events : [e.nativeEvent];
    let stroke = currentRef.current;
    for (const sample of samples) {
      const [x, y] = pointAt(sample.clientX, sample.clientY);
      const lx = stroke[stroke.length - 2];
      const ly = stroke[stroke.length - 1];
      if (Math.hypot(x - lx, y - ly) >= MIN_STEP) stroke = [...stroke, x, y];
    }
    if (stroke !== currentRef.current) {
      currentRef.current = stroke;
      setCurrent(stroke);
    }
  };

  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerRef.current) return;
    const stroke = currentRef.current;
    pointerRef.current = null;
    currentRef.current = null;
    setCurrent(null);
    if (stroke && stroke.length >= 2) onAddStroke(stroke);
  };

  return (
    <section ref={wrapRef} className={editing ? 'doodle is-editing' : 'doodle'} aria-label="Doodle">
      {editing ? (
        <div className="doodle__tools" role="toolbar" aria-label="Doodle tools">
          <span className="doodle__hint">Draw below</span>
          <SketchButton seedKey="doodle-undo" disabled={strokes.length === 0} onClick={onUndo}>
            Undo
          </SketchButton>
          <SketchButton seedKey="doodle-clear" disabled={strokes.length === 0} onClick={onClear}>
            Clear
          </SketchButton>
          <SketchButton seedKey="doodle-done" variant="primary" onClick={onDone}>
            Done
          </SketchButton>
        </div>
      ) : null}
      <div
        ref={padRef}
        className="doodle__pad"
        style={{ height: size.h }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <svg
          ref={inkRef}
          className="doodle__ink"
          style={scale > 0 ? { width: frame.w * scale, height: frame.h * scale } : undefined}
          viewBox={`${frame.x} ${frame.y} ${frame.w} ${frame.h}`}
          preserveAspectRatio="xMidYMin meet"
          role="img"
          aria-label={strokes.length ? 'A doodle' : 'Empty doodle'}
        >
          {strokes.map((stroke, i) => (
            <path key={i} d={pathOf(stroke)} />
          ))}
          {current ? <path d={pathOf(current)} /> : null}
        </svg>
      </div>
    </section>
  );
}
