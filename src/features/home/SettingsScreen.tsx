import { useEffect, useState } from 'react';
import { db, getSettings, saveSettings, type Settings } from '../../db/db';
import { downloadReminder } from '../../lib/reminder';
import { speak } from '../../lib/tts';
import { Button } from '../../components/ui';

const GOALS = [
  { xp: 30, label: 'Casual', hint: '~5 min' },
  { xp: 60, label: 'Regular', hint: '~10–15 min' },
  { xp: 100, label: 'Serious', hint: '~20 min' },
];

export function SettingsScreen({ onBack, onChange }: { onBack: () => void; onChange: (s: Settings) => void }) {
  const [s, setS] = useState<Settings | null>(null);
  useEffect(() => { getSettings().then(setS); }, []);
  if (!s) return null;

  const update = async (patch: Partial<Settings>) => {
    await saveSettings(patch);
    const next = { ...s, ...patch };
    setS(next);
    onChange(next);
  };

  const reset = async () => {
    if (!confirm('Delete ALL your progress, streak and history on this device? This cannot be undone.')) return;
    await Promise.all([db.progress.clear(), db.logs.clear(), db.days.clear(), db.settings.clear()]);
    onBack();
  };

  return (
    <div className="mx-auto max-w-lg space-y-6 px-5 pb-12 pt-6">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onBack} aria-label="Back" className="grid h-10 w-10 place-items-center rounded-full hover:bg-line">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
        <h1 className="text-xl font-bold">Settings</h1>
      </div>

      <Section title="Daily goal">
        <div className="grid grid-cols-3 gap-2">
          {GOALS.map((g) => (
            <button key={g.xp} type="button" onClick={() => update({ dailyGoal: g.xp })}
              className={`rounded-xl border-2 p-3 text-left ${s.dailyGoal === g.xp ? 'border-leaf bg-leaf-soft' : 'border-line bg-white'}`}>
              <p className="font-semibold">{g.label}</p>
              <p className="text-xs text-muted">{g.xp} XP · {g.hint}</p>
            </button>
          ))}
        </div>
      </Section>

      <Section title="New phrases per day">
        <div className="grid grid-cols-3 gap-2">
          {[4, 6, 8].map((n) => (
            <button key={n} type="button" onClick={() => update({ newPerDay: n })}
              className={`rounded-xl border-2 p-3 font-semibold ${s.newPerDay === n ? 'border-leaf bg-leaf-soft' : 'border-line bg-white'}`}>
              {n}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Fewer is better for memory. New phrases add reviews on later days.</p>
      </Section>

      <Section title="Audio speed">
        <input type="range" min={0.5} max={1.1} step={0.05} value={s.speechRate}
          onChange={(e) => update({ speechRate: Number(e.target.value) })} className="w-full accent-[var(--color-leaf)]" />
        <div className="flex items-center justify-between text-sm text-muted">
          <span>{s.speechRate.toFixed(2)}×</span>
          <button type="button" className="font-semibold text-leaf" onClick={() => speak({ script: 'எப்படி இருக்கீங்க?', audio: 'u1-eppadi.mp3', rate: s.speechRate })}>Test voice</button>
        </div>
      </Section>

      <Section title="Daily reminder">
        <div className="flex items-center gap-3">
          <input type="time" value={s.reminderTime} onChange={(e) => update({ reminderTime: e.target.value })}
            className="min-h-12 rounded-xl border-2 border-line bg-white px-3" />
          <Button variant="outline" onClick={() => downloadReminder(s.reminderTime)}>Add to my calendar</Button>
        </div>
        <p className="mt-2 text-xs text-muted">Downloads a daily repeating calendar event that pings you at this time (Malaysia time). The app also warns you on the home screen after this time if you haven't practised.</p>
      </Section>

      <p className="text-center text-xs text-muted">
        App version: {new Date(__BUILD_TIME__).toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'medium', timeStyle: 'short' })}
      </p>

      <Section title="Danger zone">
        <Button variant="outline" onClick={reset} className="w-full !border-kumkum !text-kumkum">Reset all progress</Button>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold uppercase text-muted">{title}</h2>
      {children}
    </section>
  );
}
