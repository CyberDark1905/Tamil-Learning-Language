import { useEffect, useState } from 'react';
import { getSettings } from './db/db';
import { applyFreezeIfNeeded } from './db/progress';
import { initVoices } from './lib/tts';
import { applyUpdateNow, isUpdateReady, onInstallChange } from './lib/pwa';
import { RateContext } from './lib/useRate';
import { Home } from './features/home/Home';
import { SettingsScreen } from './features/home/SettingsScreen';
import { Session } from './features/session/Session';

type View = 'home' | 'session' | 'extra' | 'revise' | 'settings';

export default function App() {
  const [view, setView] = useState<View>('home');
  const [rate, setRate] = useState(0.85);
  const [freezeUsed, setFreezeUsed] = useState(false);
  const [homeKey, setHomeKey] = useState(0);

  useEffect(() => {
    initVoices();
    getSettings().then((s) => setRate(s.speechRate));
    applyFreezeIfNeeded().then((used) => {
      setFreezeUsed(used);
      setHomeKey((k) => k + 1);
    });
  }, []);

  // A new version was deployed: apply it (reload) only while on the home screen, never mid-lesson.
  useEffect(() => {
    const tryUpdate = () => { if (view === 'home' && isUpdateReady()) applyUpdateNow(); };
    tryUpdate();
    const off = onInstallChange(tryUpdate);
    return () => { off(); };
  }, [view]);

  const goHome = () => {
    setHomeKey((k) => k + 1); // reload stats
    setView('home');
  };

  return (
    <RateContext.Provider value={rate}>
      {view === 'home' && <Home key={homeKey} freezeUsed={freezeUsed} onStart={() => setView('session')} onExtra={() => setView('extra')} onRevise={() => setView('revise')} onSettings={() => setView('settings')} />}
      {view === 'session' && <Session onExit={goHome} />}
      {view === 'extra' && <Session mode="extra" onExit={goHome} />}
      {view === 'revise' && <Session mode="revise" onExit={goHome} />}
      {view === 'settings' && <SettingsScreen onBack={goHome} onChange={(s) => setRate(s.speechRate)} />}
    </RateContext.Provider>
  );
}
