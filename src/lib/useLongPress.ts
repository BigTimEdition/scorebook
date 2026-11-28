import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';

const DEFAULT_DELAY_MS = 500;
const MOVE_TOLERANCE_PX = 10;

/**
 * Long-press handlers to spread onto an element. Also fires on right-click /
 * the context-menu key, and swallows the click that follows a long-press so
 * the element's normal tap action doesn't run too.
 */
export function useLongPress(onLongPress: () => void, delay = DEFAULT_DELAY_MS) {
  const callback = useRef(onLongPress);
  const timer = useRef<number | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  /** A finger / mouse button is down on the element. */
  const pressing = useRef(false);
  /** This press already fired; swallow its click and any duplicate trigger. */
  const fired = useRef(false);

  useEffect(() => {
    callback.current = onLongPress;
  }, [onLongPress]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const stopTimer = () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    start.current = null;
  };

  const fire = () => {
    if (fired.current) return;
    fired.current = true;
    stopTimer();
    navigator.vibrate?.(12);
    callback.current();
  };

  /** The press is over: forget it once its click (if any) has been handled. */
  const release = () => {
    pressing.current = false;
    stopTimer();
    if (fired.current) window.setTimeout(() => (fired.current = false), 0);
  };

  return {
    onPointerDown: (e: PointerEvent) => {
      fired.current = false;
      pressing.current = true;
      if (e.button !== 0) return;
      start.current = { x: e.clientX, y: e.clientY };
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(fire, delay);
    },
    onPointerMove: (e: PointerEvent) => {
      if (!start.current) return;
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > MOVE_TOLERANCE_PX) {
        stopTimer();
      }
    },
    onPointerUp: release,
    onPointerLeave: release,
    onPointerCancel: release,
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      if (pressing.current) {
        fire(); // touch long-press or right-click: may race the timer, fire() dedupes
      } else {
        callback.current(); // keyboard context-menu key: no press to dedupe against
      }
    },
    onClickCapture: (e: MouseEvent) => {
      if (fired.current) {
        e.preventDefault();
        e.stopPropagation();
        fired.current = false;
      }
    },
  };
}
