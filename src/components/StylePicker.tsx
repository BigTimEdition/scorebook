import type { CardStyle } from '../db/types';
import { FONT_FAMILIES, FONT_OPTIONS, INK_COLORS, INK_OPTIONS, INK_STROKE, PAPER_OPTIONS } from '../lib/style';

interface StylePickerProps {
  value: CardStyle;
  onChange: (style: CardStyle) => void;
  /** Distinguishes the radio groups when more than one picker is on a page. */
  name?: string;
}

/** Paper, ink and font, each shown as a visual swatch (SPEC.md §3.2). */
export function StylePicker({ value, onChange, name = 'style' }: StylePickerProps) {
  return (
    <div className="style-picker">
      <fieldset className="swatch-group">
        <legend>Paper</legend>
        <div className="swatches">
          {PAPER_OPTIONS.map((o) => (
            <label key={o.value} className="swatch">
              <input
                type="radio"
                name={`${name}-paper`}
                className="visually-hidden"
                checked={value.paper === o.value}
                onChange={() => onChange({ ...value, paper: o.value })}
              />
              <span className={`swatch__sample swatch__sample--paper paper paper-${o.value}`} aria-hidden="true" />
              <span className="swatch__label">{o.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="swatch-group">
        <legend>Ink</legend>
        <div className="swatches">
          {INK_OPTIONS.map((o) => (
            <label key={o.value} className="swatch">
              <input
                type="radio"
                name={`${name}-ink`}
                className="visually-hidden"
                checked={value.ink === o.value}
                onChange={() => onChange({ ...value, ink: o.value })}
              />
              <span className="swatch__sample swatch__sample--ink" aria-hidden="true">
                <svg viewBox="0 0 48 32" focusable="false">
                  <path
                    d="M5 22C11 9 17 25 23 15s11-6 14 1 5 3 7-2"
                    fill="none"
                    stroke={INK_COLORS[o.value]}
                    strokeWidth={INK_STROKE[o.value] * 1.6}
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <span className="swatch__label">{o.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="swatch-group">
        <legend>Handwriting</legend>
        <div className="swatches">
          {FONT_OPTIONS.map((o) => (
            <label key={o.value} className="swatch">
              <input
                type="radio"
                name={`${name}-font`}
                className="visually-hidden"
                checked={value.font === o.value}
                onChange={() => onChange({ ...value, font: o.value })}
              />
              <span
                className={`swatch__sample swatch__sample--font font-${o.value}`}
                style={{ fontFamily: FONT_FAMILIES[o.value] }}
                aria-hidden="true"
              >
                Aa
              </span>
              <span className="swatch__label">{o.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
