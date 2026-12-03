import { useEffect, useState } from 'react';
import { curriculum, scriptCurriculum, units } from '../../content';
import type { ContentCard } from '../../content/types';
import { db, getSettings, saveSettings, type Settings } from '../../db/db';
import { getStreakInfo, introducedOn, loadProgressMap } from '../../db/progress';
import { InstallCard } from './InstallCard';
import { PathList, ScriptTrack, TodayCard } from './HomeSections';
import { addDays, dayKey, endOfDay, TZ } from '../../lib/day';
import { hasTamilVoice } from '../../lib/tts';
import { AudioButton, Button, ExampleSentence } from '../../components/ui';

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
  learnedToday: ContentCard[];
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
  const todayIds = new Set(counts.ids);
  const learnedToday = [...curriculum, ...scriptCurriculum].filter((c) => todayIds.has(c.id));
  const canLearnMore = mainRemaining > 0 || (settings.scriptTrack && scriptRemaining > 0);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i - 6);
    return { day: d, met: info.goalDays.has(d), frozen: info.frozen.has(d) };
  });
  return {
    settings, streak: info.streak, longest: info.longest, todayXp: day?.xp ?? 0, goalMet: !!day?.goalMet,
    due, newLeft, lettersLeft, introduced, week, learnedToday, canLearnMore,
  };
}

function nowHHMM() {
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
}

/** Everything learned today, each with its example sentence, plus a same-day revision quiz. */
function LearnedToday({ cards, onRevise }: { cards: ContentCard[]; onRevise: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section className="rounded-2xl bg-white p-5 ring-1 ring-line">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-semibold uppercase text-turmeric">Learned today</p>
        {cards.length > 0 && <p className="text-sm text-muted">{cards.length} learned</p>}
      </div>
      {cards.length === 0 ? (
        <p className="mt-2 text-muted">Phrases you learn today will appear here, with example sentences, so you can revise them again before bed.</p>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-line">
            {cards.map((c) => (
              <li key={c.id} className="py-3">
                <div className="flex items-start gap-3">
                  <AudioButton card={c} />
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-bold leading-tight">{c.tamilRoman}</p>
                    <p className="text-sm text-muted">{c.english} · <span className="font-mono">{c.pronunciation}</span></p>
                    {c.example && (
                      <button type="button" onClick={() => setOpen(open === c.id ? null : c.id)} className="mt-1 text-left text-sm">
                        <span className="italic">{c.example.tamilRoman}</span>
                        <span className="text-leaf"> — {c.example.english}</span>
                        <span className="ml-1 text-xs font-semibold text-leaf underline underline-offset-2">{open === c.id ? 'less' : 'how it\'s used'}</span>
                      </button>
                    )}
                  </div>
                </div>
                {open === c.id && <div className="mt-2"><ExampleSentence card={c} /></div>}
              </li>
            ))}
          </ul>
          <Button onClick={onRevise} variant="outline" className="mt-3 w-full">Revise today's phrases</Button>
        </>
      )}
    </section>
  );
}

export function Home({ onStart, onExtra, onRevise, onSettings, freezeUsed }: { onStart: () => void; onExtra: () => void; onRevise: () => void; onSettings: () => void; freezeUsed: boolean }) {
  const [d, setD] = useState<HomeData | null>(null);
  const [voiceOk, setVoiceOk] = useState(true);
  useEffect(() => {
    load().then(setD);
    const t = setTimeout(() => setVoiceOk(hasTamilVoice()), 800);
    return () => clearTimeout(t);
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

      <LearnedToday cards={d.learnedToday} onRevise={onRevise} />

      <PathList title="Your path · speaking" list={units} introduced={d.introduced} />

      <ScriptTrack enabled={d.settings.scriptTrack} introduced={d.introduced} onEnable={async () => { await saveSettings({ scriptTrack: true }); load().then(setD); }} />

      {!voiceOk && (
        <p className="rounded-xl bg-turmeric-soft px-4 py-3 text-sm">
          No Tamil voice found on this device, so audio may be silent or wrong. On Windows: Settings → Time &amp; language → Language → add Tamil (with speech). On Android: install “Speech Services by Google” and download Tamil.
        </p>
      )}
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
