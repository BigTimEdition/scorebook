import { createHashRouter } from 'react-router';
import { NotebookLayout } from './components/NotebookLayout';
import { ErrorScreen } from './screens/ErrorScreen';
import { HomeScreen } from './screens/HomeScreen';
import { NotFoundScreen } from './screens/NotFoundScreen';

/** A blank notebook page, shown for a moment while a screen's code loads. */
function BlankPage() {
  return (
    <div className="notebook">
      <main className="notebook__page" />
    </div>
  );
}

// Hash routing (#/games/abc) works on GitHub Pages and offline without any
// server rewrites, and survives a reload from a home-screen icon.
//
// Home is in the main bundle; every other screen is its own chunk, loaded on
// first visit. The service worker precaches them all, so this costs nothing
// offline and makes the first screen appear sooner.
export const router = createHashRouter([
  {
    element: <NotebookLayout />,
    errorElement: <ErrorScreen />,
    HydrateFallback: BlankPage,
    children: [
      { path: '/', element: <HomeScreen /> },
      {
        path: '/templates/new',
        lazy: async () => ({ Component: (await import('./screens/BuilderScreen')).BuilderScreen }),
      },
      {
        path: '/templates/:templateId/edit',
        lazy: async () => ({ Component: (await import('./screens/BuilderScreen')).BuilderScreen }),
      },
      {
        path: '/play/:templateId',
        lazy: async () => ({ Component: (await import('./screens/PlayerPickerScreen')).PlayerPickerScreen }),
      },
      {
        path: '/games/:gameId',
        lazy: async () => ({ Component: (await import('./screens/GameScreen')).GameScreen }),
      },
      {
        path: '/games/:gameId/display',
        lazy: async () => ({ Component: (await import('./screens/DisplayScreen')).DisplayScreen }),
      },
      {
        path: '/history',
        lazy: async () => ({ Component: (await import('./screens/HistoryScreen')).HistoryScreen }),
      },
      {
        path: '/records',
        lazy: async () => ({ Component: (await import('./screens/RecordsScreen')).RecordsScreen }),
      },
      {
        path: '/settings',
        lazy: async () => ({ Component: (await import('./screens/SettingsScreen')).SettingsScreen }),
      },
      { path: '*', element: <NotFoundScreen /> },
    ],
  },
]);
