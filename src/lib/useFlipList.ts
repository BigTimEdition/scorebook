import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { prefersReducedMotion } from './motion';

const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

/**
 * Animate list rows sliding to their new places when the order changes
 * (FLIP: remember where each row was, measure where it is now, animate the
 * difference). Mark each row with `data-flip-key`.
 *
 * Only a change in `orderKey` animates; a resize or rotation just re-measures.
 */
export function useFlipList(
  containerRef: RefObject<HTMLElement | null>,
  orderKey: string,
  durationMs = 250,
) {
  const positions = useRef(new Map<string, number>());
  const lastOrder = useRef<string | null>(null);

  const measure = () => {
    const container = containerRef.current;
    const next = new Map<string, number>();
    container?.querySelectorAll<HTMLElement>('[data-flip-key]').forEach((el) => {
      next.set(el.dataset.flipKey ?? '', el.offsetTop);
    });
    return { container, next };
  };

  useLayoutEffect(() => {
    const { container, next } = measure();
    if (!container) return;
    const reordered = lastOrder.current !== null && lastOrder.current !== orderKey;
    const reduceMotion = prefersReducedMotion();

    if (reordered && !reduceMotion) {
      container.querySelectorAll<HTMLElement>('[data-flip-key]').forEach((el) => {
        const key = el.dataset.flipKey ?? '';
        const before = positions.current.get(key);
        const after = next.get(key);
        if (before === undefined || after === undefined || before === after) return;
        el.animate(
          [{ transform: `translateY(${before - after}px)` }, { transform: 'translateY(0)' }],
          { duration: durationMs, easing: EASE },
        );
      });
    }
    positions.current = next;
    lastOrder.current = orderKey;
  });

  // Rotation / resize moves rows without a re-render: keep positions fresh.
  useEffect(() => {
    const onResize = () => {
      positions.current = measure().next;
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []); // measure() only reads the ref, so subscribing once is enough
}
