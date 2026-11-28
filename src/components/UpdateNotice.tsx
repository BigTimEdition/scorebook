import { useLocation } from 'react-router';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { ReloadIcon } from './Icons';
import { Toast } from './Toast';

const HOUR = 60 * 60 * 1000;

/** Screens where a reload would interrupt play. Notices wait until you leave them. */
function isPlaying(pathname: string): boolean {
  return pathname.startsWith('/games/') || pathname.startsWith('/play/');
}

/**
 * Registers the service worker and tells the player about it:
 * once when the app first becomes available offline, and whenever a new
 * version has downloaded. A new version only takes over when they tap Reload,
 * so an update never lands in the middle of a game.
 */
export function UpdateNotice() {
  const { pathname } = useLocation();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      // An installed app can stay open for days; look for updates now and then.
      window.setInterval(() => {
        if (navigator.onLine && registration.installing === null) void registration.update();
      }, HOUR);
    },
  });

  if (isPlaying(pathname)) return null;

  if (needRefresh) {
    return (
      <Toast
        message="A new version of Scorebook is ready."
        actionLabel="Reload"
        actionIcon={<ReloadIcon />}
        onAction={() => void updateServiceWorker(true)}
        dismissLabel="Later"
        onDismiss={() => setNeedRefresh(false)}
        durationMs={null}
        placement="bottom"
      />
    );
  }

  if (offlineReady) {
    return (
      <Toast
        message="Scorebook is saved on this device and now works offline."
        onDismiss={() => setOfflineReady(false)}
        durationMs={7000}
        placement="bottom"
      />
    );
  }

  return null;
}
