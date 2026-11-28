import { MissingNote } from '../components/StatusNote';

export function NotFoundScreen() {
  return (
    <div className="screen">
      <MissingNote what="page" />
    </div>
  );
}
