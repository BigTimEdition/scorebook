import { useLayoutEffect, useRef, useState } from 'react';
import rough from 'roughjs';
import { prefersReducedMotion } from '../lib/motion';

export interface RoughFrameProps {
  /** Rough.js seed. Same seed gives the same wobble. Change it to redraw. */
  seed: number;
  shape?: 'rect' | 'ellipse';
  strokeWidth?: number;
  roughness?: number;
  bowing?: number;
  /** Distance in px from the parent's edge to the drawn line. */
  inset?: number;
  /** Solid fill color (a literal color, not a CSS variable). */
  fill?: string;
  className?: string;
  /** Animate the pen drawing the outline the first time it appears. */
  drawIn?: boolean;
}

const DRAW_MS = 320;

/** Make each stroke of a freshly drawn shape appear as if a pen is drawing it. */
function animateStrokes(node: SVGElement) {
  node.querySelectorAll('path').forEach((path, i) => {
    path.setAttribute('pathLength', '1');
    path.style.strokeDasharray = '1';
    path.style.strokeDashoffset = '1';
    const animation = path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
      duration: DRAW_MS,
      // Rough.js draws each line twice; the second pass follows the first.
      delay: i * (DRAW_MS * 0.45),
      easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
      fill: 'forwards',
    });
    animation.onfinish = () => {
      path.style.strokeDasharray = '';
      path.style.strokeDashoffset = '';
      path.removeAttribute('pathLength');
      animation.cancel();
    };
  });
}

interface Size {
  w: number;
  h: number;
}

/**
 * A hand-drawn outline that fills its parent element.
 * The parent must be `position: relative` (or otherwise positioned).
 * Strokes use `currentColor`, so set `color` on the parent to change ink.
 */
export function RoughFrame({
  seed,
  shape = 'rect',
  strokeWidth = 1.5,
  roughness = 1.2,
  bowing = 1,
  inset = 2,
  fill,
  className,
  drawIn = false,
}: RoughFrameProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  const drawnOnce = useRef(false);

  // Track the parent's layout size. offsetWidth/Height ignore CSS transforms,
  // so a tilted card is measured at its true size.
  useLayoutEffect(() => {
    const parent = svgRef.current?.parentElement;
    if (!parent) return;
    const measure = () => {
      const w = parent.offsetWidth;
      const h = parent.offsetHeight;
      setSize((prev) => (prev && prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg || !size || size.w <= inset * 2 || size.h <= inset * 2) return;
    svg.replaceChildren();
    const rc = rough.svg(svg);
    const options = {
      seed,
      stroke: 'currentColor',
      strokeWidth,
      roughness,
      bowing,
      ...(fill ? { fill, fillStyle: 'solid' } : {}),
    };
    const w = size.w - inset * 2;
    const h = size.h - inset * 2;
    const node =
      shape === 'ellipse'
        ? rc.ellipse(size.w / 2, size.h / 2, w, h, options)
        : rc.rectangle(inset, inset, w, h, options);
    svg.appendChild(node);
    // Only the first appearance is animated; resizes and wobbles redraw instantly.
    if (drawIn && !drawnOnce.current && !prefersReducedMotion()) animateStrokes(node);
    drawnOnce.current = true;
  }, [size, seed, shape, strokeWidth, roughness, bowing, inset, fill, drawIn]);

  return (
    <svg
      ref={svgRef}
      className={className ? `rough-frame ${className}` : 'rough-frame'}
      width={size?.w ?? 0}
      height={size?.h ?? 0}
      aria-hidden="true"
      focusable="false"
    />
  );
}
