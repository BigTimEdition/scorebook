import { BackIcon } from './Icons';
import { SketchLink } from './SketchButton';

export function LoadingNote() {
  return (
    <p className="status-note" role="status">
      Flipping pages…
    </p>
  );
}

export function MissingNote({ what }: { what: string }) {
  return (
    <div className="status-note">
      <p>Couldn't find that {what}. It may have been deleted.</p>
      <SketchLink to="/">
        <BackIcon /> Home
      </SketchLink>
    </div>
  );
}
