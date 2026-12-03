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
    <section className="rounded-2xl border-2 border-dashed border-leaf/40 bg-white p-5">
      <p className="font-bold">Put Pesu on your home screen</p>
      <p className="text-sm text-muted">Opens like a normal app, works offline, and updates itself.</p>

      {canPromptInstall() ? (
        <Button onClick={() => promptInstall().then((ok) => ok && setHidden(true))} className="mt-3 w-full">Install app</Button>
      ) : p === 'ios' ? (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
          {!isSafari && <li><b>Open this page in Safari</b> (on older iPhones only Safari can add apps).</li>}
          <li>Tap the <b>Share</b> button (square with an arrow ↑) at the bottom of the screen.</li>
          <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
          <li>Tap <b>Add</b> (top right).</li>
        </ol>
      ) : p === 'android' ? (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
          <li>Open this page in <b>Chrome</b>.</li>
          <li>Tap the <b>⋮</b> menu (top right).</li>
          <li>Tap <b>Add to Home screen</b> or <b>Install app</b>, then <b>Install</b>.</li>
          <li className="text-muted">Samsung Internet: tap ≡ menu → <b>Add page to</b> → <b>Home screen</b>.</li>
        </ol>
      ) : (
        <p className="mt-3 text-sm">On your phone, open <b>{location.host}</b>, then follow the steps shown there. In Chrome or Edge on a computer, use the install icon in the address bar.</p>
      )}
      <button type="button" onClick={dismiss} className="mt-3 text-sm font-medium text-muted underline underline-offset-4">Hide this</button>
    </section>
  );
}
