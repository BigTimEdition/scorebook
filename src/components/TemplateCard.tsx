import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import type { Template } from '../db/types';
import { formatNumber } from '../lib/format';
import { roughSeed, stableChance, stableTilt } from '../lib/hash';
import { INK_STROKE, styleClasses } from '../lib/style';
import { useLongPress } from '../lib/useLongPress';
import { MoreIcon } from './Icons';
import { RoughFrame } from './RoughFrame';

interface TemplateCardProps {
  template: Template;
  /** Open the Edit / Duplicate / Delete menu (long-press or the ⋮ button). */
  onMenu: (template: Template) => void;
  /** Being crossed out just before it's deleted. */
  striking?: boolean;
}

/**
 * A template on the Home grid, drawn on its own paper style.
 * Tap starts a new game; long-press (or ⋮) opens the card menu.
 */
export function TemplateCard({ template, onMenu, striking = false }: TemplateCardProps) {
  const tilt = stableTilt(template.id);
  const taped = stableChance(template.id, 0.35);
  const high = template.winCondition === 'high';
  const longPress = useLongPress(() => onMenu(template));

  return (
    <div
      className={`template-card card-sheet ${styleClasses(template.style)}${striking ? ' is-striking' : ''}`}
      style={{ '--tilt': `${tilt}deg` } as CSSProperties}
    >
      <RoughFrame seed={roughSeed(template.id)} strokeWidth={INK_STROKE[template.style.ink]} inset={5} />
      {taped ? <span className="tape" aria-hidden="true" /> : null}
      <Link
        to={`/play/${template.id}`}
        className="template-card__link"
        draggable={false}
        aria-label={`Start a new ${template.name} game`}
        {...longPress}
      >
        <span className="template-card__name">{template.name}</span>
        <span className="template-card__meta">
          <span className="template-card__rule">
            <span aria-hidden="true">{high ? '↑' : '↓'}</span> {high ? 'high wins' : 'low wins'}
          </span>
          {template.targetScore ? (
            <span className="template-card__target">
              first to <span className="digits">{formatNumber(template.targetScore)}</span>
            </span>
          ) : null}
        </span>
        <span className="template-card__chips" aria-hidden="true">
          {template.increments.map((n) => (
            <span key={n} className="template-card__chip">
              ±{n}
            </span>
          ))}
        </span>
      </Link>
      <button
        type="button"
        className="template-card__more"
        aria-label={`Options for ${template.name}`}
        onClick={() => onMenu(template)}
      >
        <MoreIcon />
      </button>
    </div>
  );
}

/** The first card on Home: opens the template builder. */
export function BuildCardTile() {
  return (
    <Link
      to="/templates/new"
      className="template-card template-card--build card-sheet paper paper-blank ink-blue-pen font-patrick-hand"
      style={{ '--tilt': '-0.8deg' } as CSSProperties}
    >
      <RoughFrame seed={roughSeed('build-a-card')} strokeWidth={1.8} inset={5} />
      <span className="template-card__plus" aria-hidden="true">
        +
      </span>
      <span className="template-card__name">Build a Card</span>
      <span className="template-card__meta">Your own rules and style</span>
    </Link>
  );
}
