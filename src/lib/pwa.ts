import { registerSW } from 'virtual:pwa-register';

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

/* ---------- Automatic updates ---------- */

let updateReady = false;
let applyUpdate: ((reload?: boolean) => Promise<void>) | null = null;

/**
 * Registers the service worker. When a new version is deployed, it's downloaded in the
 * background; we apply it (reload) only when the learner is on the home screen, never mid-lesson.
 */
export function initPwa() {
  applyUpdate = registerSW({
    immediate: true,
    onNeedRefresh() {
      updateReady = true;
      notify();
    },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      // Check for a new version whenever the app is opened / brought back, and every 30 min.
      const check = () => reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
      setInterval(check, 30 * 60 * 1000);
    },
  });
}

export const isUpdateReady = () => updateReady;
export function applyUpdateNow() {
  if (updateReady && applyUpdate) void applyUpdate(true);
}
