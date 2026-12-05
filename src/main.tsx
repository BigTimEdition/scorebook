import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { ensureBuiltIns, requestPersistentStorage } from './db/actions';
import { watchInstall } from './lib/install';
import { router } from './router';
import './styles/fonts';
import './styles/global.css';
import './styles/notebook.css';
import './styles/paper.css';
import './styles/components.css';
import './styles/screens.css';
import './styles/picker.css';
import './styles/game.css';
import './styles/display.css';
import './styles/builder.css';
import './styles/library.css';
import './styles/motion.css';

watchInstall();
void requestPersistentStorage();
// New built-in cards and rule links for databases made by older versions.
void ensureBuiltIns().catch((error: unknown) => console.error('Updating the built-in cards failed', error));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
