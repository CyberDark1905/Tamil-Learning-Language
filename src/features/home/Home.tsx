import { useEffect, useState } from 'react';
import { curriculum, scriptCurriculum, units } from '../../content';
import { db, getSettings, saveSettings, type Settings } from '../../db/db';
import { getStreakInfo, introducedOn, loadProgressMap } from '../../db/progress';
import { InstallCard } from './InstallCard';
import { PathList, ScriptTrack, TodayCard } from './HomeSections';
import { addDays, dayKey, endOfDay, TZ } from '../../lib/day';
import { Button } from '../../components/ui';
import { WordViewer } from '../words/WordViewer';
import { dayLabel, loadBatches, type Batch } from '../words/WordBook';

interface HomeData {
  settings: Settings;
  streak: number;
  longest: number;
  todayXp: number;
  goalMet: boolean;
  due: number;
  newLeft: number;
  lettersLeft: number;
  introduced: Set<string>;
  week: { day: string; met: boolean; frozen: boolean }[];
  latest: Batch | null; // today's batch, or the most recent day's
  totalLearned: number;
  canLearnMore: boolean;
}

async function load(): Promise<HomeData> {
  const today = dayKey();
  const [settings, progress, day, info] = await Promise.all([getSettings(), loadProgressMap(), db.days.get(today), getStreakInfo(today)]);
  const eod = endOfDay(today);
  const due = [...progress.values()].filter((c) => new Date(c.due) <= eod).length;
  const counts = await introducedOn(today);
  const mainRemaining = curriculum.filter((c) => !progress.has(c.id)).length;
  const scriptRemaining = scriptCurriculum.filter((c) => !progress.has(c.id)).length;
  const newLeft = Math.min(mainRemaining, Math.max(0, settings.newPerDay - counts.main));
  const lettersLeft = settings.scriptTrack ? Math.min(scriptRemaining, Math.max(0, settings.scriptPerDay - counts.script)) : 0;
  const introduced = new Set(progress.keys());
  const batches = await loadBatches();
  const latest = batches[0] ?? null;
  const totalLearned = batches.reduce((n, b) => n + b.cards.length, 0);
  const canLearnMore = mainRemaining > 0 || (settings.scriptTrack && scriptRemaining > 0);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i - 6);
    return { day: d, met: info.goalDays.has(d), frozen: info.frozen.has(d) };
  });
  return {
    settings, streak: info.streak, longest: info.longest, todayXp: day?.xp ?? 0, goalMet: !!day?.goalMet,
    due, newLeft, lettersLeft, introduced, week, latest, totalLearned, canLearnMore,
  };
}

function nowHHMM() {
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
}

/** Today's words (or the latest lesson's), one card at a time, plus links to quiz and the word book. */
function YourWords({ batch, total, onRevise, onWordBook }: { batch: Batch | null; total: number; onRevise: (ids: string[]) => void; onWordBook: () => void }) {
  return (
    <section className="rounded-2xl bg-white p-5 ring-1 ring-line">
      <div className="mb-3 flex items-baseline justify-between">
        <p className="text-sm font-semibold uppercase text-turmeric">{!batch ? 'Your words' : batch.day === dayKey() ? "Today's words" : `Last lesson · ${dayLabel(batch.day)}`}</p>
        {batch && <p className="text-sm text-muted">{batch.cards.length} learned</p>}
      </div>
      {!batch ? (
        <p className="text-muted">Words you learn will appear here as cards you can flip through, and stay in your word book forever.</p>
      ) : (
        <>
          <WordViewer key={batch.day} cards={batch.cards} />
          <Button onClick={() => onRevise(batch.cards.map((c) => c.id))} variant="outline" className="mt-5 w-full">Quiz me on these</Button>
        </>
      )}
      {total > 0 && (
        <button type="button" onClick={onWordBook} className="mt-3 flex min-h-12 w-full items-center justify-between rounded-xl bg-leaf-soft px-4 font-semibold text-leaf">
          <span>Word book · all {total} words</span><span aria-hidden>→</span>
        </button>
      )}
    </section>
  );
}

export function Home({ onStart, onExtra, onRevise, onWordBook, onSettings, freezeUsed }: { onStart: () => void; onExtra: () => void; onRevise: (ids: string[]) => void; onWordBook: () => void; onSettings: () => void; freezeUsed: boolean }) {
  const [d, setD] = useState<HomeData | null>(null);
  useEffect(() => {
    load().then(setD);
  }, []);
  if (!d) return null;

  const pct = Math.min(1, d.todayXp / d.settings.dailyGoal);
  const work = d.due + d.newLeft + d.lettersLeft;
  const lateReminder = !d.goalMet && nowHHMM() >= d.settings.reminderTime;
  const dayName = (k: string) => new Date(`${k}T12:00:00+08:00`).toLocaleDateString('en', { weekday: 'narrow', timeZone: TZ });

  return (
    <div className="mx-auto max-w-lg space-y-5 px-5 pb-12 pt-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-leaf">Pesu <span className="font-tamil text-lg font-semibold text-muted">பேசு</span></h1>
          <p className="text-sm text-muted">Spoken Malaysian Tamil</p>
        </div>
        <button type="button" onClick={onSettings} aria-label="Settings" className="grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-line">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
        </button>
      </header>

      <InstallCard />

      {freezeUsed && (
        <p className="rounded-xl bg-turmeric-soft px-4 py-3 text-sm">You missed yesterday, so a streak freeze saved your streak. Don't miss today!</p>
      )}
      {lateReminder && work > 0 && (
        <p className="rounded-xl bg-kumkum-soft px-4 py-3 text-sm font-medium text-kumkum">
          It's past {d.settings.reminderTime}. Your {d.streak}-day streak ends at midnight. One short lesson keeps it alive.
        </p>
      )}

      {/* Streak + goal */}
      <section className="rounded-2xl bg-white p-5 ring-1 ring-line">
        <div className="flex items-center gap-5">
          <GoalRing pct={pct} xp={d.todayXp} goal={d.settings.dailyGoal} />
          <div className="flex-1">
            <p className="text-4xl font-extrabold">{d.streak}<span className="ml-1 text-base font-semibold text-muted">day streak</span></p>
            <p className="text-sm text-muted">Best: {d.longest} · Freezes: {d.settings.freezes}</p>
          </div>
        </div>
        <div className="mt-4 flex justify-between">
          {d.week.map((w) => (
            <div key={w.day} className="flex flex-col items-center gap-1">
              <span className={`grid h-8 w-8 place-items-center rounded-full text-xs font-bold ${w.met ? 'bg-leaf text-white' : w.frozen ? 'bg-turmeric-soft text-[#8a6300]' : 'bg-paper text-muted ring-1 ring-line'}`}>
                {w.met ? '✓' : w.frozen ? '–' : ''}
              </span>
              <span className="text-xs text-muted">{dayName(w.day)}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Today */}
      <TodayCard d={{ ...d, newPerDay: d.settings.newPerDay, scriptPerDay: d.settings.scriptPerDay, scriptTrack: d.settings.scriptTrack }} onStart={onStart} onExtra={onExtra} />

      <YourWords batch={d.latest} total={d.totalLearned} onRevise={onRevise} onWordBook={onWordBook} />

      <PathList title="Your path · speaking" list={units} introduced={d.introduced} />

      <ScriptTrack enabled={d.settings.scriptTrack} introduced={d.introduced} onEnable={async () => { await saveSettings({ scriptTrack: true }); load().then(setD); }} />

      <p className="text-center text-xs text-muted">Lesson content is awaiting review by a native Malaysian Tamil speaker.</p>
    </div>
  );
}

function GoalRing({ pct, xp, goal }: { pct: number; xp: number; goal: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-20 w-20 shrink-0" role="img" aria-label={`${xp} of ${goal} XP today`}>
      <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" stroke="var(--color-line)" strokeWidth="8" />
        <circle cx="40" cy="40" r={r} fill="none" stroke={pct >= 1 ? 'var(--color-leaf)' : 'var(--color-turmeric)'} strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} className="transition-all duration-500" />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center leading-tight">
        <div><p className="text-lg font-bold">{xp}</p><p className="text-[10px] text-muted">/ {goal} XP</p></div>
      </div>
    </div>
  );
}
