import type { ReactNode } from 'react';
import { ScribbleUnderline } from './ScribbleUnderline';

interface ScreenHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Top-left slot, usually a back button. */
  left?: ReactNode;
  /** Top-right slot, usually one action. */
  right?: ReactNode;
  /** One short row at every width, for screens that need the vertical space (Game Card). */
  compact?: boolean;
}

/** Standard screen header: [left] Title-with-scribble [right]. */
export function ScreenHeader({ title, subtitle, left, right, compact = false }: ScreenHeaderProps) {
  return (
    <header className={compact ? 'screen-header screen-header--compact' : 'screen-header'}>
      <div className="screen-header__side screen-header__side--left">{left}</div>
      <div className="screen-header__title">
        <h1>
          <span className="screen-header__text">{title}</span>
          <ScribbleUnderline />
        </h1>
        {subtitle ? <p className="screen-header__subtitle">{subtitle}</p> : null}
      </div>
      <div className="screen-header__side screen-header__side--right">{right}</div>
    </header>
  );
}
