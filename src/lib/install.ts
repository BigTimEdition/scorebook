// "Install app" support. Chrome fires `beforeinstallprompt` once, early, when
// the app becomes installable; we keep it so Settings can offer an Install
// button later. Chrome's own menu item ("Add to Home screen" / "Install app")
// keeps working either way.
import { useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface InstallState {
  /** Running as an installed app (home-screen icon, no browser bar). */
  standalone: boolean;
  /** Chrome will show its install dialog if asked. */
  canInstall: boolean;
  /** Installed during this visit. */
  justInstalled: boolean;
}

let deferred: BeforeInstallPromptEvent | null = null;
let state: InstallState = { standalone: false, canInstall: false, justInstalled: false };
const listeners = new Set<() => void>();

function set(patch: Partial<InstallState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Call once at startup, before React renders, so the early event isn't missed. */
export function watchInstall() {
  state = { ...state, standalone: isStandalone() };
  window.addEventListener('beforeinstallprompt', (e) => {
    deferred = e as BeforeInstallPromptEvent;
    set({ canInstall: true });
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    set({ canInstall: false, justInstalled: true });
  });
}

/** Show Chrome's install dialog. Resolves true if the player accepted. */
export async function promptInstall(): Promise<boolean> {
  const event = deferred;
  if (!event) return false;
  // The event can only be used once.
  deferred = null;
  set({ canInstall: false });
  await event.prompt();
  const { outcome } = await event.userChoice;
  return outcome === 'accepted';
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, () => state);
}
