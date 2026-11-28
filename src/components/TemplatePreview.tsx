import type { CardStyle, WinCondition } from '../db/types';
import { formatNumber } from '../lib/format';
import { roughSeed } from '../lib/hash';
import { INK_STROKE, styleClasses } from '../lib/style';
import { RoughFrame } from './RoughFrame';

interface TemplatePreviewProps {
  name: string;
  winCondition: WinCondition;
  targetScore?: number;
  increments: number[];
  allowNegative: boolean;
  style: CardStyle;
}

const SAMPLE_PLAYERS = ['Ann', 'Ben', 'Cara'];

/**
 * A mini score card with sample players and numbers, drawn exactly as the
 * chosen rules and style would look (SPEC.md §3.2 live preview).
 */
export function TemplatePreview({
  name,
  winCondition,
  targetScore,
  increments,
  allowNegative,
  style,
}: TemplatePreviewProps) {
  // Scale the sample numbers to the card's increments, so Farkle-sized
  // games look like Farkle and Hearts-sized ones like Hearts.
  const scale = Math.max(1, Math.round(Math.max(1, ...increments) / 5));
  const rounds = [
    [15, 5, 10],
    [20, 25, 5],
    [10, allowNegative ? -5 : 0, 25],
  ].map((row) => row.map((v) => v * scale));
  const sums = SAMPLE_PLAYERS.map((_, p) => rounds.reduce((sum, row) => sum + row[p], 0));
  const best = winCondition === 'high' ? Math.max(...sums) : Math.min(...sums);
  const high = winCondition === 'high';

  return (
    <figure className={`template-preview card-sheet ${styleClasses(style)}`}>
      <RoughFrame seed={roughSeed('preview')} strokeWidth={INK_STROKE[style.ink]} inset={4} />
      <figcaption className="template-preview__head">
        <span className="template-preview__name">{name.trim() || 'Your game'}</span>
        <span className="template-preview__rule">
          {high ? '↑ high wins' : '↓ low wins'}
          {targetScore ? (
            <>
              {' · first to '}
              <span className="digits">{formatNumber(targetScore)}</span>
            </>
          ) : null}
        </span>
      </figcaption>
      <table className="template-preview__grid" aria-label="Sample scores">
        <thead>
          <tr>
            <th scope="col">Rd</th>
            {SAMPLE_PLAYERS.map((p) => (
              <th key={p} scope="col">
                {p}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rounds.map((row, r) => (
            <tr key={r}>
              <th scope="row" className="digits">
                {r + 1}
              </th>
              {row.map((v, p) => (
                <td key={p} className="digits">
                  {formatNumber(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Tot</th>
            {sums.map((sum, p) => (
              <td key={p} className={sum === best ? 'is-leader' : undefined}>
                <span className="digits">{formatNumber(sum)}</span>
                {sum === best ? (
                  <RoughFrame
                    seed={roughSeed(`preview-leader:${p}`)}
                    shape="ellipse"
                    strokeWidth={1.6}
                    roughness={1.5}
                    inset={1}
                    className="template-preview__ring"
                  />
                ) : null}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
      {increments.length > 0 ? (
        <div className="template-preview__chips" aria-label="Quick buttons">
          {increments.map((n) => (
            <span key={n} className="template-card__chip digits">
              ±{formatNumber(n)}
            </span>
          ))}
        </div>
      ) : null}
    </figure>
  );
}
