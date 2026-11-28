import { Outlet } from 'react-router';
import { UpdateNotice } from './UpdateNotice';

/** App shell: the notebook page every screen is drawn on (SPEC.md §4). */
export function NotebookLayout() {
  return (
    <div className="notebook">
      <div className="notebook__holes" aria-hidden="true">
        <span className="notebook__hole" />
        <span className="notebook__hole" />
        <span className="notebook__hole" />
      </div>
      <main className="notebook__page">
        <Outlet />
      </main>
      <UpdateNotice />
    </div>
  );
}
