import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { GripIcon } from './Icons';

interface ReorderListProps<T> {
  items: T[];
  keyOf: (item: T) => string;
  /** Spoken name of an item, for the handle's label. */
  labelOf: (item: T) => string;
  onMove: (from: number, to: number) => void;
  /** Render one row. Put `handle` where the drag handle should go. */
  renderItem: (item: T, index: number, handle: ReactNode) => ReactNode;
  className?: string;
}

interface DragState {
  index: number;
  pointerId: number;
  startY: number;
  dy: number;
  /** Row height plus gap: how far one slot is. */
  step: number;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

/**
 * A vertical list reordered by dragging each row's handle (touch, pen or
 * mouse), or with the arrow keys when a handle has focus.
 * Rows should all be the same height.
 */
export function ReorderList<T>({
  items,
  keyOf,
  labelOf,
  onMove,
  renderItem,
  className,
}: ReorderListProps<T>) {
  const listRef = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  // One frame with transitions off after a drop, so rows don't animate from
  // their old offsets once they're re-ordered in the DOM.
  const [settling, setSettling] = useState(false);
  const [focusKey, setFocusKey] = useState<string | null>(null);

  useEffect(() => {
    if (!settling) return;
    const frame = requestAnimationFrame(() => setSettling(false));
    return () => cancelAnimationFrame(frame);
  }, [settling]);

  // Keep focus on a handle after a keyboard move (the row moved in the DOM).
  useEffect(() => {
    if (!focusKey) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-handle-key="${CSS.escape(focusKey)}"]`)
      ?.focus();
    setFocusKey(null);
  }, [focusKey, items]);

  const target = drag ? clamp(drag.index + Math.round(drag.dy / drag.step), 0, items.length - 1) : -1;

  const startDrag = (index: number) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || !listRef.current) return;
    const row = e.currentTarget.closest('li');
    if (!row) return;
    const gap = Number.parseFloat(getComputedStyle(listRef.current).rowGap) || 0;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ index, pointerId: e.pointerId, startY: e.clientY, dy: 0, step: row.offsetHeight + gap });
  };

  const moveDrag = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    setDrag({ ...drag, dy: e.clientY - drag.startY });
  };

  const endDrag = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (target !== drag.index) onMove(drag.index, target);
    setDrag(null);
    setSettling(true);
  };

  const cancelDrag = () => {
    setDrag(null);
    setSettling(true);
  };

  const onHandleKey = (index: number, key: string) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const to = e.key === 'ArrowUp' ? index - 1 : e.key === 'ArrowDown' ? index + 1 : null;
    if (to === null || to < 0 || to >= items.length) return;
    e.preventDefault();
    onMove(index, to);
    setFocusKey(key);
  };

  const classes = ['reorder-list', drag && 'is-dragging', settling && 'is-settling', className]
    .filter(Boolean)
    .join(' ');

  return (
    <>
    <ol ref={listRef} className={classes}>
      {items.map((item, i) => {
        const key = keyOf(item);
        let offset = 0;
        if (drag) {
          if (i === drag.index) offset = drag.dy;
          else if (drag.index < i && i <= target) offset = -drag.step;
          else if (target <= i && i < drag.index) offset = drag.step;
        }
        const handle = (
          <button
            type="button"
            className="reorder-handle"
            data-handle-key={key}
            aria-label={`Move ${labelOf(item)}, position ${i + 1} of ${items.length}`}
            aria-describedby="reorder-help"
            onPointerDown={startDrag(i)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={cancelDrag}
            onLostPointerCapture={(e) => {
              if (drag && e.pointerId === drag.pointerId) cancelDrag();
            }}
            onKeyDown={onHandleKey(i, key)}
          >
            <GripIcon />
          </button>
        );
        return (
          <li
            key={key}
            className={drag?.index === i ? 'reorder-item is-lifted' : 'reorder-item'}
            style={offset ? { transform: `translateY(${offset}px)` } : undefined}
          >
            {renderItem(item, i, handle)}
          </li>
        );
      })}
    </ol>
    <span id="reorder-help" className="visually-hidden">
      Drag to reorder, or use the up and down arrow keys.
    </span>
    </>
  );
}
