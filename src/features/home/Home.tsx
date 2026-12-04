import { useEffect, useState } from 'react';
import { curriculum, scriptCurriculum, units } from '../../content';
import { db, getSettings, saveSettings, type Settings } from '../../db/db';
import { getStreakInfo, introducedOn, loadProgressMap } from '../../db/progress';
import { InstallCard } from './InstallCard';
import { PathList, ScriptTrack, TodayCard } from './HomeSections';
import { addDays, dayKey, endOfDay, TZ } from '../../lib/day';
import { ChevronRight, Settings as SettingsIcon } from 'lucide-react';
import { Button, ICON } from '../../components/ui';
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
    <section className="rounded-2xl bg-card p-5 ring-1 ring-line">
      <div className="mb-4 flex items-baseline justify-between">
        <p className="font-medium">{!batch ? 'Your words' : batch.day === dayKey() ? "Today's words" : `Last lesson · ${dayLabel(batch.day)}`}</p>
        {batch && <p className="text-sm text-muted">{batch.cards.length} learned</p>}
      </div>
      {!batch ? (
        <p className="text-ink-2">Words you learn will appear here as cards you can flip through, and stay in your word book forever.</p>
      ) : (
        <>
          <WordViewer key={batch.day} cards={batch.cards} />
          <Button onClick={() => onRevise(batch.cards.map((c) => c.id))} variant="outline" className="mt-5 w-full">Quiz me on these</Button>
        </>
      )}
      {total > 0 && (
        <button type="button" onClick={onWordBook} className="mt-2 flex min-h-12 w-full items-center justify-between rounded-[10px] px-4 font-medium text-leaf transition-colors duration-150 hover:bg-leaf-soft">
          <span>Word book · all {total} words</span><ChevronRight size={ICON.size} strokeWidth={ICON.strokeWidth} aria-hidden />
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
          <h1 className="flex items-baseline gap-2 text-xl font-semibold text-ink">Pesu <span className="font-tamil text-lg font-normal text-leaf">பேசு</span></h1>
          <p className="text-sm text-muted">Spoken Malaysian Tamil</p>
        </div>
        <button type="button" onClick={onSettings} aria-label="Settings" className="grid h-11 w-11 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-raised">
          <SettingsIcon size={20} strokeWidth={ICON.strokeWidth} />
        </button>
      </header>

      <InstallCard />

      {freezeUsed && (
        <p className="rounded-[10px] bg-raised px-4 py-3 text-sm text-ink-2">You missed yesterday, so a streak freeze kept your streak going. A lesson today keeps it alive.</p>
      )}
      {lateReminder && work > 0 && (
        <p className="rounded-[10px] bg-kumkum-soft px-4 py-3 text-sm font-medium text-kumkum">
          It's past {d.settings.reminderTime}. Your {d.streak}-day streak ends at midnight. One short lesson keeps it alive.
        </p>
      )}

      {/* Streak + goal */}
      <section className="rounded-2xl bg-card p-5 ring-1 ring-line">
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <p className="flex items-baseline gap-2"><span className="text-[40px] font-medium leading-none">{d.streak}</span><span className="text-ink-2">day streak</span></p>
            <p className="mt-2 text-sm text-muted">Best {d.longest} · {d.settings.freezes} {d.settings.freezes === 1 ? 'freeze' : 'freezes'}</p>
          </div>
          <GoalRing pct={pct} xp={d.todayXp} goal={d.settings.dailyGoal} />
        </div>
        <KolamWeek week={d.week} dayName={dayName} />
      </section>

      {/* Today */}
      <TodayCard d={{ ...d, newPerDay: d.settings.newPerDay, scriptPerDay: d.settings.scriptPerDay, scriptTrack: d.settings.scriptTrack }} onStart={onStart} onExtra={onExtra} />

      <YourWords batch={d.latest} total={d.totalLearned} onRevise={onRevise} onWordBook={onWordBook} />

      <PathList title="Your path" list={units} introduced={d.introduced} />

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
        <circle cx="40" cy="40" r={r} fill="none" stroke="var(--color-raised)" strokeWidth="6" />
        <circle cx="40" cy="40" r={r} fill="none" stroke="var(--color-leaf)" strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset 500ms var(--ease-out)' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center leading-tight">
        <div><p className="text-lg font-medium">{xp}</p><p className="text-[11px] text-muted">of {goal} XP</p></div>
      </div>
    </div>
  );
}

/**
 * Signature: the week as kolam pulli. Each day is a rice-flour dot; days you practised are
 * filled with leaf green, and consecutive days are joined by a kolam line that weaves
 * over and under, the way a kolam is drawn around its dots.
 */
function KolamWeek({ week, dayName }: { week: { day: string; met: boolean; frozen: boolean }[]; dayName: (k: string) => string }) {
  const step = 44;
  const x = (i: number) => 22 + i * step;
  const kept = (i: number) => week[i].met || week[i].frozen;
  return (
    <svg viewBox={`0 0 ${step * week.length} 52`} className="mt-5 w-full" role="img" aria-label={`Practised ${week.filter((w) => w.met).length} of the last 7 days`}>
      {week.slice(0, -1).map((_, i) => {
        if (!kept(i) || !kept(i + 1)) return null;
        const y = i % 2 === 0 ? 34 : 2; // weave under, then over
        return (
          <path key={'l' + i} d={`M ${x(i) + 8} 18 C ${x(i) + 18} ${y}, ${x(i + 1) - 18} ${y}, ${x(i + 1) - 8} 18`}
            fill="none" stroke="var(--color-leaf)" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
        );
      })}
      {week.map((w, i) => {
        const today = i === week.length - 1;
        return (
          <g key={w.day}>
            {w.met ? (
              <circle cx={x(i)} cy={18} r={6} fill="var(--color-leaf)" />
            ) : w.frozen ? (
              <circle cx={x(i)} cy={18} r={5} fill="none" stroke="var(--color-leaf)" strokeWidth="1.5" />
            ) : (
              <circle cx={x(i)} cy={18} r={2.5} fill="var(--color-ink)" opacity="0.22" />
            )}
            {today && !w.met && <circle cx={x(i)} cy={18} r={8} fill="none" stroke="var(--color-leaf)" strokeWidth="1.5" strokeDasharray="2 3" />}
            <text x={x(i)} y={48} textAnchor="middle" fontSize="12" fill={today ? 'var(--color-ink)' : 'var(--color-muted)'} fontWeight={today ? 500 : 400}>
              {dayName(w.day)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
