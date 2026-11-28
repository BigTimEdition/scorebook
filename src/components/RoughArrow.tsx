import { useMemo } from 'react';
import rough from 'roughjs';

const generator = rough.generator();

interface RoughArrowProps {
  direction: 'up' | 'down';
  /** Rough.js seed, so each arrow keeps its own wobble. */
  seed: number;
}

/** A small filled triangle drawn by Rough.js: the leaderboard's ▲ / ▼. Uses currentColor. */
export function RoughArrow({ direction, seed }: RoughArrowProps) {
  const paths = useMemo(() => {
    const points: [number, number][] =
      direction === 'up'
        ? [
            [6, 1.2],
            [11, 10.6],
            [1, 10.6],
          ]
        : [
            [1, 1.4],
            [11, 1.4],
            [6, 10.8],
          ];
    const drawable = generator.polygon(points, {
      seed,
      roughness: 0.7,
      strokeWidth: 1.1,
      fill: 'currentColor',
      fillStyle: 'solid',
      stroke: 'currentColor',
    });
    return generator.toPaths(drawable);
  }, [direction, seed]);

  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false" className="rough-arrow">
      {paths.map((p, i) => (
        <path key={i} d={p.d} stroke={p.stroke} strokeWidth={p.strokeWidth} fill={p.fill ?? 'none'} />
      ))}
    </svg>
  );
}
