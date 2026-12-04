import { useEffect, useState } from 'react';
import { db, getSettings, saveSettings, type Settings } from '../../db/db';
import { refreshTodayGoal } from '../../db/progress';
import { downloadReminder } from '../../lib/reminder';
import { speak } from '../../lib/tts';
import { ChevronLeft } from 'lucide-react';
import { Button, ICON } from '../../components/ui';

/** The stored speech rate that plays a recording at its natural pace. */
const NATURAL = 0.85;
const speedOf = (rate: number) => Math.round((rate / NATURAL) * 100) / 100;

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
    if (patch.dailyGoal !== undefined) await refreshTodayGoal();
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
          <ChevronLeft size={ICON.size} strokeWidth={ICON.strokeWidth} />
        </button>
        <h1 className="text-xl font-medium">Settings</h1>
      </div>

      <Section title="Daily goal">
        <div className="grid grid-cols-3 gap-2">
          {GOALS.map((g) => (
            <button key={g.xp} type="button" onClick={() => update({ dailyGoal: g.xp })}
              className={`rounded-[10px] p-3 text-left ring-1 transition-colors duration-150 ${s.dailyGoal === g.xp ? 'bg-leaf-soft ring-leaf' : 'bg-card ring-line hover:bg-raised'}`}>
              <p className="font-medium">{g.label}</p>
              <p className="text-xs text-muted">{g.xp} XP · {g.hint}</p>
            </button>
          ))}
        </div>
      </Section>

      <Section title="New phrases per day">
        <div className="grid grid-cols-3 gap-2">
          {[4, 6, 8].map((n) => (
            <button key={n} type="button" onClick={() => update({ newPerDay: n })}
              className={`rounded-[10px] p-3 font-medium ring-1 transition-colors duration-150 ${s.newPerDay === n ? 'bg-leaf-soft ring-leaf' : 'bg-card ring-line hover:bg-raised'}`}>
              {n}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Fewer is better for memory. New phrases add reviews on later days.</p>
      </Section>

      <Section title="Audio speed">
        {/* Shown as a playback multiplier: 1.00× is the recording's natural pace (stored internally as 0.85). */}
        <input type="range" min={0.7} max={1.3} step={0.05} value={speedOf(s.speechRate)} aria-label="Audio speed"
          onChange={(e) => update({ speechRate: Number(e.target.value) * NATURAL })} className="w-full accent-[var(--color-leaf)]" />
        <div className="flex justify-between text-xs text-muted"><span>Slower</span><span>Normal</span><span>Faster</span></div>
        <div className="mt-2 flex items-center justify-between text-sm text-ink-2">
          <span>{speedOf(s.speechRate).toFixed(2)}×{Math.abs(speedOf(s.speechRate) - 1) < 0.01 ? ' (normal)' : ''}</span>
          <button type="button" className="font-medium text-leaf" onClick={() => speak({ script: 'எப்படி இருக்கீங்க?', audio: 'u1-eppadi.mp3', rate: s.speechRate })}>Test voice</button>
        </div>
      </Section>

      <Section title="Daily reminder">
        <div className="flex items-center gap-3">
          <input type="time" value={s.reminderTime} onChange={(e) => update({ reminderTime: e.target.value })}
            className="min-h-12 rounded-[10px] bg-card px-3 ring-1 ring-line" />
          <Button variant="outline" onClick={() => downloadReminder(s.reminderTime)}>Add to my calendar</Button>
        </div>
        <p className="mt-2 text-xs text-muted">Downloads a daily repeating calendar event that pings you at this time (Malaysia time). The app also warns you on the home screen after this time if you haven't practised.</p>
      </Section>

      <p className="text-center text-xs text-muted">
        App version: {new Date(__BUILD_TIME__).toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'medium', timeStyle: 'short' })}
      </p>

      <Section title="Reset">
        <Button variant="outline" onClick={reset} className="w-full !text-kumkum">Reset all progress</Button>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-medium text-muted">{title}</h2>
      {children}
    </section>
  );
}
