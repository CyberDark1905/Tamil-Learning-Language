import { useEffect, useState } from 'react';
import { getSettings, saveSettings } from './db/db';
import { applyFreezeIfNeeded } from './db/progress';
import { initVoices } from './lib/tts';
import { applyUpdateNow, isUpdateReady, onInstallChange } from './lib/pwa';
import { RateContext } from './lib/useRate';
import { Home } from './features/home/Home';
import { SettingsScreen } from './features/home/SettingsScreen';
import { Session } from './features/session/Session';
import { WordBook } from './features/words/WordBook';

type View = 'home' | 'session' | 'extra' | 'revise' | 'words' | 'settings';

export default function App() {
  const [view, setView] = useState<View>('home');
  const [rate, setRate] = useState(0.85);
  const [freezeUsed, setFreezeUsed] = useState(false);
  const [homeKey, setHomeKey] = useState(0);
  const [reviseIds, setReviseIds] = useState<string[]>([]);
  const [reviseFrom, setReviseFrom] = useState<View>('home');
  const revise = (ids: string[], from: View) => { setReviseIds(ids); setReviseFrom(from); setView('revise'); };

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
    <RateContext.Provider value={{ rate, setRate: (r: number) => { setRate(r); void saveSettings({ speechRate: r }); } }}>
      {view === 'home' && <Home key={homeKey} freezeUsed={freezeUsed} onStart={() => setView('session')} onExtra={() => setView('extra')} onRevise={(ids) => revise(ids, 'home')} onWordBook={() => setView('words')} onSettings={() => setView('settings')} />}
      {view === 'session' && <Session onExit={goHome} />}
      {view === 'extra' && <Session mode="extra" onExit={goHome} />}
      {view === 'revise' && <Session mode="revise" cardIds={reviseIds} exitLabel={reviseFrom === 'words' ? 'Back to word book' : 'Back home'} onExit={() => (reviseFrom === 'words' ? setView('words') : goHome())} />}
      {view === 'words' && <WordBook onBack={goHome} onRevise={(ids) => revise(ids, 'words')} />}
      {view === 'settings' && <SettingsScreen onBack={goHome} onChange={(s) => setRate(s.speechRate)} />}
    </RateContext.Provider>
  );
}
