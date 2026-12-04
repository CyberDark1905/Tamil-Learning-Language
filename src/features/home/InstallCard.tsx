import { useEffect, useState } from 'react';
import { canPromptInstall, isInstalled, onInstallChange, platform, promptInstall } from '../../lib/pwa';
import { Button } from '../../components/ui';

const DISMISS_KEY = 'pesu-install-dismissed';

/** Shows how to put Pesu on the home screen, unless it's already installed. */
export function InstallCard() {
  const [, force] = useState(0);
  const [hidden, setHidden] = useState(() => isInstalled() || localStorage.getItem(DISMISS_KEY) === '1');
  useEffect(() => {
    const off = onInstallChange(() => force((n) => n + 1));
    return () => { off(); };
  }, []);
  if (hidden) return null;

  const p = platform();
  const isSafari = /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
  const dismiss = () => { localStorage.setItem(DISMISS_KEY, '1'); setHidden(true); };

  return (
    <section className="rounded-2xl bg-card p-5 ring-1 ring-line">
      <p className="font-medium">Put Pesu on your home screen</p>
      <p className="mt-1 text-sm text-ink-2">Opens like a normal app, works offline, and updates itself.</p>

      {canPromptInstall() ? (
        <Button onClick={() => promptInstall().then((ok) => ok && setHidden(true))} className="mt-3 w-full">Install app</Button>
      ) : p === 'ios' ? (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
          {!isSafari && <li><b className="font-medium text-ink">Open this page in Safari</b> (on older iPhones only Safari can add apps).</li>}
          <li>Tap the <b className="font-medium text-ink">Share</b> button (square with an arrow ↑) at the bottom of the screen.</li>
          <li>Scroll down and tap <b className="font-medium text-ink">Add to Home Screen</b>.</li>
          <li>Tap <b className="font-medium text-ink">Add</b> (top right).</li>
        </ol>
      ) : p === 'android' ? (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
          <li>Open this page in <b className="font-medium text-ink">Chrome</b>.</li>
          <li>Tap the <b className="font-medium text-ink">⋮</b> menu (top right).</li>
          <li>Tap <b className="font-medium text-ink">Add to Home screen</b> or <b className="font-medium text-ink">Install app</b>, then <b className="font-medium text-ink">Install</b>.</li>
          <li className="text-muted">Samsung Internet: tap ≡ menu → <b className="font-medium text-ink">Add page to</b> → <b className="font-medium text-ink">Home screen</b>.</li>
        </ol>
      ) : (
        <p className="mt-3 text-sm">On your phone, open <b className="font-medium text-ink">{location.host}</b>, then follow the steps shown there. In Chrome or Edge on a computer, use the install icon in the address bar.</p>
      )}
      <button type="button" onClick={dismiss} className="mt-4 text-sm font-medium text-muted underline underline-offset-4">Hide this</button>
    </section>
  );
}
