import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { roughSeed } from '../lib/hash';
import { RoughFrame } from './RoughFrame';

interface SketchOwnProps {
  /** Stable key for the initial wobble. Defaults to the label text. */
  seedKey?: string;
  shape?: 'rect' | 'ellipse';
  /** 'primary' gets a highlighter swipe, 'danger' is red ink, 'plain' is outline only. */
  variant?: 'plain' | 'primary' | 'danger';
  /** Icon-only round button. */
  round?: boolean;
  children: ReactNode;
}

function useWobble(seedKey: string) {
  const [seed, setSeed] = useState(() => roughSeed(seedKey));
  // Redraw with a new seed on press, for a hand-drawn wobble (SPEC.md §4).
  const wobble = () => setSeed((s) => (s % 2_147_483_646) + 1);
  return { seed, wobble };
}

function classesFor(variant: SketchOwnProps['variant'], round: boolean, extra?: string) {
  return ['sketch-btn', `sketch-btn--${variant ?? 'plain'}`, round && 'sketch-btn--round', extra]
    .filter(Boolean)
    .join(' ');
}

function labelKey(children: ReactNode, seedKey?: string) {
  return seedKey ?? (typeof children === 'string' ? children : 'button');
}

type SketchButtonProps = SketchOwnProps & ButtonHTMLAttributes<HTMLButtonElement>;

export function SketchButton({
  seedKey,
  shape,
  variant,
  round = false,
  className,
  children,
  onPointerDown,
  type = 'button',
  ...rest
}: SketchButtonProps) {
  const { seed, wobble } = useWobble(labelKey(children, seedKey));
  return (
    <button
      type={type}
      className={classesFor(variant, round, className)}
      onPointerDown={(e) => {
        wobble();
        onPointerDown?.(e);
      }}
      {...rest}
    >
      <RoughFrame seed={seed} shape={shape ?? (round ? 'ellipse' : 'rect')} />
      <span className="sketch-btn__label">{children}</span>
    </button>
  );
}

type SketchLinkProps = SketchOwnProps & LinkProps;

export function SketchLink({
  seedKey,
  shape,
  variant,
  round = false,
  className,
  children,
  onPointerDown,
  ...rest
}: SketchLinkProps) {
  const { seed, wobble } = useWobble(labelKey(children, seedKey));
  return (
    <Link
      className={classesFor(variant, round, className)}
      onPointerDown={(e) => {
        wobble();
        onPointerDown?.(e);
      }}
      {...rest}
    >
      <RoughFrame seed={seed} shape={shape ?? (round ? 'ellipse' : 'rect')} />
      <span className="sketch-btn__label">{children}</span>
    </Link>
  );
}
