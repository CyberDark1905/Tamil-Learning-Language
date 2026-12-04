import { useState } from 'react';
import { scriptUnits } from '../../content';
import type { Unit } from '../../content/types';
import { Button, Label } from '../../components/ui';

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
  const minutes = Math.max(3, Math.round(d.due * 0.4 + d.newLeft * 1.6 + d.lettersLeft));

  return (
    <section className="rounded-2xl bg-card p-5 ring-1 ring-line">
      <Label>Today's lesson</Label>
      {work > 0 ? (
        <>
          <p className="mt-2 text-2xl font-medium leading-tight">{parts.join(' + ')}</p>
          <p className="mt-1 text-sm text-ink-2">About {minutes} minutes</p>
          <Button onClick={onStart} className="mt-5 w-full">{d.todayXp > 0 ? 'Continue' : 'Start'}</Button>
        </>
      ) : !confirming ? (
        <>
          <p className="mt-2 text-2xl font-medium leading-tight">Done for today</p>
          <p className="mt-1 text-sm text-ink-2">New phrases unlock tomorrow</p>
          {d.canLearnMore && (
            <Button variant="outline" onClick={() => setConfirming(true)} className="mt-5 w-full">Keep learning today</Button>
          )}
        </>
      ) : (
        <div className="animate-pop mt-2 space-y-3">
          <p className="text-2xl font-medium leading-tight">Learn another batch now?</p>
          <p className="text-sm text-ink-2">
            You'll get {d.newPerDay} more new phrases{d.scriptTrack ? ` and ${d.scriptPerDay} more letters` : ''}. Learning more in one day is
            fine. It just means more reviews over the next few days.
          </p>
          <div className="grid grid-cols-2 gap-2 pt-2">
            <Button variant="outline" onClick={() => setConfirming(false)}>Not now</Button>
            <Button onClick={onExtra}>Yes, continue</Button>
          </div>
        </div>
      )}
    </section>
  );
}

const STAGE_LABEL: Record<string, string> = { A0: 'A0 · Survival', A1: 'A1 · Daily life', A2: 'A2 · Conversation' };

/** Units grouped under their stage: one card per stage, hairline-divided rows. */
export function PathList({ title, list, introduced }: { title: string; list: Unit[]; introduced: Set<string> }) {
  const groups: { stage: string; units: Unit[] }[] = [];
  for (const u of list) {
    const last = groups[groups.length - 1];
    if (last && last.stage === u.stage) last.units.push(u);
    else groups.push({ stage: u.stage, units: [u] });
  }
  return (
    <section>
      <h2 className="font-medium">{title}</h2>
      {groups.map((g) => (
        <div key={g.stage} className="mt-4">
          {STAGE_LABEL[g.stage] && <Label className="mb-2">{STAGE_LABEL[g.stage]}</Label>}
          <div className="divide-y divide-line overflow-hidden rounded-2xl bg-card ring-1 ring-line">
            {g.units.map((u) => {
              const n = u.cards.filter((c) => introduced.has(c.id)).length;
              const started = n > 0;
              return (
                <div key={u.id} className="flex items-center gap-4 px-4 py-3">
                  <span className={`font-tamil grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg ${started ? 'bg-leaf-soft text-leaf' : 'bg-raised text-muted'}`}>
                    {u.titleTamil[0]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate ${started ? 'text-ink' : 'text-ink-2'}`}>{u.title}</p>
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-raised">
                      <div className="h-full origin-left rounded-full bg-leaf" style={{ transform: `scaleX(${n / u.cards.length})` }} />
                    </div>
                  </div>
                  <span className="w-12 text-right text-sm text-muted">{n}/{u.cards.length}</span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}

export function ScriptTrack({ enabled, introduced, onEnable }: { enabled: boolean; introduced: Set<string>; onEnable: () => void }) {
  if (!enabled) {
    return (
      <section className="rounded-2xl bg-card p-5 ring-1 ring-line">
        <p className="font-tamil text-[40px] leading-[1.3] text-leaf">அ ஆ இ</p>
        <p className="mt-2 font-medium">Learn to read Tamil script</p>
        <p className="mt-1 text-sm text-ink-2">
          Optional track: a few letters a day alongside your phrases, ending with reading words you already know. Best started after Unit 3.
        </p>
        <Button variant="outline" onClick={onEnable} className="mt-5 w-full">Start the script track</Button>
      </section>
    );
  }
  return <PathList title="Script track" list={scriptUnits} introduced={introduced} />;
}
