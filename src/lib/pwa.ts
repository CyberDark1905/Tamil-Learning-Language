

/* ---------- Install ("Add to Home screen") ---------- */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let installEvent: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

// Chrome/Edge/Samsung on Android fire this when the app can be installed. It can fire
// before React mounts, so capture it at module load.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e as BeforeInstallPromptEvent;
  notify();
});
window.addEventListener('appinstalled', () => {
  installEvent = null;
  notify();
});

export const onInstallChange = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const canPromptInstall = () => !!installEvent;
export async function promptInstall() {
  if (!installEvent) return false;
  await installEvent.prompt();
  const { outcome } = await installEvent.userChoice;
  installEvent = null;
  notify();
  return outcome === 'accepted';
}

/** True when running as the installed app (from the home screen). */
export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

export function platform(): 'ios' | 'android' | 'desktop' {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

/* ---------- Automatic updates ----------
 * Talks to the service worker directly (no helper library) so every case is covered:
 * a new version that finished downloading earlier (already "waiting" when the app opens),
 * one that downloads while the app is open, and checks each time the app is brought back.
 * The new version is applied (page reload) only while the learner is on the home screen.
 */

let registration: ServiceWorkerRegistration | null = null;
let updateReady = false;
let reloading = false;

function markReady() {
  if (registration?.waiting && navigator.serviceWorker.controller) {
    updateReady = true;
    notify();
  }
}

export function initPwa() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });

  navigator.serviceWorker
    .register('/sw.js', { scope: '/', updateViaCache: 'none' })
    .then((reg) => {
      registration = reg;
      markReady(); // a version that was already downloaded before this launch
      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        sw?.addEventListener('statechange', () => sw.state === 'installed' && markReady());
      });
      const check = () => reg.update().then(markReady).catch(() => {});
      check();
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
      setInterval(check, 30 * 60 * 1000);
    })
    .catch(() => {});
}

export const isUpdateReady = () => updateReady;
export function applyUpdateNow() {
  const waiting = registration?.waiting;
  if (!updateReady || !waiting) return;
  updateReady = false;
  waiting.postMessage({ type: 'SKIP_WAITING' }); // the new worker takes over → controllerchange → reload
}
