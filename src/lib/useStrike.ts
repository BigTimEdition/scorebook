import { useCallback, useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from './motion';

/** How long the "crossed out" moment lasts before the item really goes. */
export const STRIKE_MS = 340;

/**
 * Crossed-out effect for deletions (SPEC.md §4): an item is struck through
 * in red pen for a moment before it disappears. With reduced motion the
 * deletion happens at once.
 *
 *   const { isStriking, strike } = useStrike();
 *   strike(id, () => deleteIt(id));
 *   <li className={isStriking(id) ? 'is-striking' : undefined}>
 */
export function useStrike() {
  const [striking, setStriking] = useState<ReadonlySet<string>>(() => new Set());
  const timers = useRef(new Set<number>());

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => window.clearTimeout(t));
  }, []);

  const strike = useCallback((id: string, then: () => void | Promise<void>) => {
    if (prefersReducedMotion()) {
      void then();
      return;
    }
    setStriking((s) => new Set(s).add(id));
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      void Promise.resolve(then()).finally(() =>
        setStriking((s) => {
          const next = new Set(s);
          next.delete(id);
          return next;
        }),
      );
    }, STRIKE_MS);
    timers.current.add(timer);
  }, []);

  const isStriking = useCallback((id: string) => striking.has(id), [striking]);
  return { strike, isStriking };
}
