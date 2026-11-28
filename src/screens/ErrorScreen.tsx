import { useRouteError } from 'react-router';
import { ScribbleUnderline } from '../components/ScribbleUnderline';

/**
 * Shown instead of a screen that crashed. Scores are saved as they're typed,
 * so reloading is safe; the details are there for a bug report.
 */
export function ErrorScreen() {
  const error = useRouteError();
  const message = error instanceof Error ? error.message : String(error ?? 'Unknown error');
  console.error('Screen crashed', error);

  return (
    <div className="notebook">
      <main className="notebook__page">
        <div className="screen error-screen">
          <h1 className="error-screen__title">
            Oops, a page got torn out
            <ScribbleUnderline />
          </h1>
          <p>Something went wrong on this screen. Your scores are saved, so reloading is safe.</p>
          <div className="screen-actions">
            <button type="button" className="sketch-btn sketch-btn--primary" onClick={() => location.reload()}>
              <span className="sketch-btn__label">Reload</span>
            </button>
            <a className="sketch-btn" href="#/" onClick={() => setTimeout(() => location.reload(), 0)}>
              <span className="sketch-btn__label">Go Home</span>
            </a>
          </div>
          <details className="error-screen__details">
            <summary>Details</summary>
            <pre>{message}</pre>
          </details>
        </div>
      </main>
    </div>
  );
}
