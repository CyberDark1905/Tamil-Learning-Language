import { useState } from 'react';
import { scriptUnits } from '../../content';
import type { Unit } from '../../content/types';
import { Button } from '../../components/ui';

export interface TodaySummary {
  due: number;
  newLeft: number;
  lettersLeft: number;
  todayXp: number;
  canLearnMore: boolean;
  newPerDay: number;
  scriptPerDay: number;
  scriptTrack: boolean;
}

/** Today's lesson. When it's done, offers another batch, but asks first. */
export function TodayCard({ d, onStart, onExtra }: { d: TodaySummary; onStart: () => void; onExtra: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const work = d.due + d.newLeft + d.lettersLeft;
  const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;
  const parts = [
    d.due > 0 && plural(d.due, 'review'),
    d.newLeft > 0 && plural(d.newLeft, 'new phrase'),
    d.lettersLeft > 0 && plural(d.lettersLeft, 'letter'),
  ].filter(Boolean);

  return (
    <section className="rounded-2xl bg-leaf p-5 text-white">
      <p className="text-sm font-semibold uppercase opacity-80">Today's lesson</p>
      {work > 0 ? (
        <>
          <p className="mt-1 text-xl font-bold">{parts.join(' + ')}</p>
          <p className="text-sm opacity-80">About {Math.max(3, Math.round(d.due * 0.4 + d.newLeft * 1.6 + d.lettersLeft))} minutes</p>
          <button type="button" onClick={onStart} className="mt-4 min-h-12 w-full rounded-xl bg-turmeric px-5 py-3 font-bold text-ink hover:bg-[#f0b311]">
            {d.todayXp > 0 ? 'Continue' : 'Start'}
          </button>
        </>
      ) : !confirming ? (
        <>
          <p className="mt-1 text-lg">All done today. Arumai! New phrases unlock tomorrow.</p>
          {d.canLearnMore && (
            <button type="button" onClick={() => setConfirming(true)} className="mt-4 min-h-12 w-full rounded-xl border-2 border-white/60 px-5 py-3 font-bold hover:bg-white/10">
              Keep learning today
            </button>
          )}
        </>
      ) : (
        <div className="animate-pop mt-2 space-y-3">
          <p className="text-lg font-bold">Learn another batch now?</p>
          <p className="text-sm opacity-90">
            You'll get {d.newPerDay} more new phrases{d.scriptTrack ? ` and ${d.scriptPerDay} more letters` : ''}. Learning more in one day is
            fine. It just means more reviews over the next few days.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setConfirming(false)} className="min-h-12 rounded-xl border-2 border-white/60 font-semibold hover:bg-white/10">
              Not now
            </button>
            <button type="button" onClick={onExtra} className="min-h-12 rounded-xl bg-turmeric font-bold text-ink hover:bg-[#f0b311]">
              Yes, continue
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

const STAGE_LABEL: Record<string, string> = { A0: 'A0 · Survival', A1: 'A1 · Daily life', A2: 'A2 · Conversation' };

export function PathList({ title, list, introduced }: { title: string; list: Unit[]; introduced: Set<string> }) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold uppercase text-muted">{title}</h2>
      {list.map((u, i) => {
        const n = u.cards.filter((c) => introduced.has(c.id)).length;
        const showStage = STAGE_LABEL[u.stage] && (i === 0 || list[i - 1].stage !== u.stage);
        return (
          <div key={u.id}>
            {showStage && <p className="pb-1 pt-2 text-xs font-bold text-turmeric">{STAGE_LABEL[u.stage]}</p>}
            <div className={`flex items-center gap-4 rounded-xl bg-white p-4 ring-1 ring-line ${n > 0 ? '' : 'opacity-60'}`}>
              <span className="font-tamil grid h-12 w-12 shrink-0 place-items-center rounded-full bg-leaf-soft text-lg font-bold text-leaf">{u.titleTamil[0]}</span>
              <div className="flex-1">
                <p className="font-semibold">{u.title}</p>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-line">
                  <div className="h-full bg-leaf" style={{ width: `${(n / u.cards.length) * 100}%` }} />
                </div>
              </div>
              <span className="text-sm text-muted">{n}/{u.cards.length}</span>
            </div>
          </div>
        );
      })}
    </section>
  );
}

export function ScriptTrack({ enabled, introduced, onEnable }: { enabled: boolean; introduced: Set<string>; onEnable: () => void }) {
  if (!enabled) {
    return (
      <section className="rounded-2xl bg-turmeric-soft p-5">
        <p className="font-tamil text-3xl font-bold text-leaf">அ ஆ இ</p>
        <p className="mt-1 font-bold">Learn to read Tamil script</p>
        <p className="text-sm text-ink/80">
          Optional track: a few letters a day alongside your phrases, ending with reading words you already know. Best started after Unit 3.
        </p>
        <Button onClick={onEnable} className="mt-3 w-full">Start the script track</Button>
      </section>
    );
  }
  return <PathList title="Script track · reading" list={scriptUnits} introduced={introduced} />;
}
