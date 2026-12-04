import { useEffect, useState } from 'react';
import { curriculum, getCard, isScriptCard, scriptCurriculum, units } from '../../content';
import { db, getSettings } from '../../db/db';
import { introducedOn, loadProgressMap, markStoryRead, recordAnswer } from '../../db/progress';
import { dayKey, endOfDay } from '../../lib/day';
import { Rating, type Grade } from '../../srs/fsrs';
import { X } from 'lucide-react';
import { Button, ICON } from '../../components/ui';
import { clip, preload } from '../../lib/tts';
import { Choice, Intro, Recall, Story, Tiles } from '../exercises/exercises';
import { buildRevision, buildSession, type SessionItem } from './buildSession';

/** daily = normal lesson; extra = another batch of new items today (user confirmed); revise = quiz on chosen learned items (default: today's). */
export type SessionMode = 'daily' | 'extra' | 'revise';

export function Session({ onExit, mode = 'daily', cardIds, exitLabel = 'Back home' }: { onExit: () => void; mode?: SessionMode; cardIds?: string[]; exitLabel?: string }) {
  const revise = mode === 'revise';
  const extra = mode === 'extra';
  const [queue, setQueue] = useState<SessionItem[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [stats, setStats] = useState({ right: 0, wrong: 0, learned: 0, startXp: 0 });
  const [retried, setRetried] = useState<Set<string>>(new Set());
  const [endXp, setEndXp] = useState(0);

  useEffect(() => {
    (async () => {
      const today = dayKey();
      const counts = await introducedOn(today);
      if (revise) {
        const ids = new Set(cardIds ?? counts.ids);
        setQueue(buildRevision([...curriculum, ...scriptCurriculum].filter((c) => ids.has(c.id))));
        return;
      }
      const [progress, settings, day] = await Promise.all([loadProgressMap(), getSettings(), db.days.get(today)]);
      setQueue(
        buildSession({
          curriculum, units, progress,
          dueBy: endOfDay(today),
          // "extra" = the learner chose to keep going: give a fresh daily allowance.
          newToday: extra ? 0 : counts.main,
          newPerDay: settings.newPerDay,
          storiesRead: settings.storiesRead,
          scriptTrack: settings.scriptTrack
            ? { cards: scriptCurriculum, newToday: extra ? 0 : counts.script, perDay: settings.scriptPerDay }
            : undefined,
        }),
      );
      setStats((s) => ({ ...s, startXp: day?.xp ?? 0 }));
    })();
  }, []);

  // Decode the clips for the next few screens ahead of time, so every tap plays instantly.
  useEffect(() => {
    if (!queue) return;
    const names: (string | undefined)[] = [];
    for (const it of queue.slice(idx, idx + 8)) {
      if (it.type === 'story') {
        const u = units.find((x) => x.id === it.unitId);
        u?.story?.lines.forEach((_, i) => names.push(clip.story(u.id, i)));
      } else {
        names.push(clip.card({ id: it.cardId, audio: getCard(it.cardId)?.audio }), clip.example(it.cardId));
      }
    }
    preload(names);
  }, [queue, idx]);

  const done = queue !== null && idx >= queue.length;
  useEffect(() => {
    if (done) db.days.get(dayKey()).then((d) => setEndXp(d?.xp ?? 0));
  }, [done]);

  if (!queue) return null;

  if (queue.length === 0) {
    return (
      <Shell onExit={onExit} progress={1}>
        <div className="space-y-4 py-10 text-center">
          <h2 className="text-[28px] font-medium">Done for today</h2>
          <p className="text-ink-2">No reviews are due and today's new phrases are learned. Rest helps memory, so come back tomorrow.</p>
          <Button onClick={onExit} className="w-full">{exitLabel}</Button>
        </div>
      </Shell>
    );
  }

  const next = () => setIdx((i) => i + 1);

  const answer = async (item: Extract<SessionItem, { type: 'exercise' }>, rating: Grade) => {
    if (!revise) await recordAnswer(item.cardId, rating, item.isNew);
    const right = rating >= Rating.Good;
    setStats((s) => ({ ...s, right: s.right + (right ? 1 : 0), wrong: s.wrong + (right ? 0 : 1), learned: s.learned + (item.isNew ? 1 : 0) }));
    // Missed items come back once at the end of the session as a production exercise.
    if (rating === Rating.Again && !retried.has(item.cardId)) {
      setRetried(new Set(retried).add(item.cardId));
      setQueue([...queue, { type: 'exercise', cardId: item.cardId, kind: 'recall', isNew: false }]);
    }
    next();
  };

  if (done) {
    return (
      <Shell onExit={onExit} progress={1}>
        <div className="animate-pop space-y-6 py-6 text-center">
          <p className="font-tamil text-[56px] leading-[1.3] text-leaf">அருமை</p>
          <h2 className="text-[28px] font-medium leading-tight">{revise ? 'Practice done' : 'Arumai, well done'}</h2>
          <div className="flex justify-center gap-2">
            {!revise && <Stat label="XP earned" value={`+${endXp - stats.startXp}`} />}
            {!revise && <Stat label="New phrases" value={stats.learned} />}
            <Stat label="Correct" value={`${stats.right}/${stats.right + stats.wrong}`} />
          </div>
          <p className="text-ink-2">{revise ? "Extra practice like this helps words stick. Your review schedule isn't changed by it." : "Your next reviews are scheduled. Come back tomorrow to keep your streak going."}</p>
          <Button onClick={onExit} className="w-full">{exitLabel}</Button>
        </div>
      </Shell>
    );
  }

  const item = queue[idx];
  const itemId = (item as { cardId?: string }).cardId ?? '';
  const track = isScriptCard(itemId) ? scriptCurriculum : curriculum;
  const pool = track.slice(0, Math.max(12, track.findIndex((c) => c.id === itemId) + 6));

  let body: React.ReactNode;
  if (item.type === 'story') {
    const unit = units.find((u) => u.id === item.unitId)!;
    body = <Story unit={unit} onDone={async () => { await markStoryRead(unit.id); next(); }} />;
  } else {
    const card = getCard(item.cardId)!;
    if (item.type === 'intro') body = <Intro card={card} onDone={next} />;
    else if (item.kind === 'recall') body = <Recall card={card} onDone={(r) => answer(item, r)} />;
    else if (item.kind === 'tiles') body = <Tiles card={card} pool={pool} onDone={(r) => answer(item, r)} />;
    else body = <Choice card={card} pool={pool} direction={item.kind === 'choiceEn' ? 'en' : 'ta'} onDone={(r) => answer(item, r)} />;
  }

  return (
    <Shell onExit={onExit} progress={idx / queue.length}>
      <div key={idx} className="animate-pop">{body}</div>
    </Shell>
  );
}

function Shell({ children, onExit, progress }: { children: React.ReactNode; onExit: () => void; progress: number }) {
  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col px-5 pb-10 pt-4">
      <div className="mb-6 flex items-center gap-3">
        <button type="button" onClick={onExit} aria-label="Close lesson" className="grid h-10 w-10 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-raised">
          <X size={ICON.size} strokeWidth={ICON.strokeWidth} />
        </button>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-raised">
          <div className="h-full origin-left rounded-full bg-leaf transition-transform duration-300 ease-out" style={{ transform: `scaleX(${progress})` }} />
        </div>
      </div>
      {children}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-24 flex-1 rounded-2xl bg-card px-3 py-4 ring-1 ring-line">
      <p className="text-[28px] font-medium leading-none">{value}</p>
      <p className="mt-2 text-xs text-muted">{label}</p>
    </div>
  );
}
