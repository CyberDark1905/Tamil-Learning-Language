import { useEffect, useState } from 'react';
import { curriculum, getCard, scriptCurriculum } from '../../content';
import type { ContentCard } from '../../content/types';
import { learnedBatches } from '../../db/progress';
import { addDays, dayKey, TZ } from '../../lib/day';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, ICON, Label } from '../../components/ui';
import { WordViewer } from './WordViewer';

export interface Batch {
  day: string;
  cards: ContentCard[];
}

export async function loadBatches(): Promise<Batch[]> {
  const batches = await learnedBatches([...curriculum, ...scriptCurriculum]);
  return batches.map((b) => ({ day: b.day, cards: b.ids.map((id) => getCard(id)!).filter(Boolean) }));
}

export function dayLabel(day: string) {
  const today = dayKey();
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  return new Date(`${day}T12:00:00+08:00`).toLocaleDateString('en-MY', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' });
}

const BackIcon = () => <ChevronLeft size={ICON.size} strokeWidth={ICON.strokeWidth} />;

/**
 * Every word and phrase ever learned, kept permanently, grouped by the day it was learned.
 * Open any day (or everything) to flip through the cards one by one, or quiz yourself on it.
 */
export function WordBook({ onBack, onRevise }: { onBack: () => void; onRevise: (ids: string[]) => void }) {
  const [batches, setBatches] = useState<Batch[] | null>(null);
  const [open, setOpen] = useState<{ title: string; cards: ContentCard[] } | null>(null);
  useEffect(() => { loadBatches().then(setBatches); }, []);
  if (!batches) return null;

  const all = batches.flatMap((b) => b.cards).sort((a, b) => order(a) - order(b));

  if (open) {
    return (
      <div className="mx-auto max-w-lg px-5 pb-12 pt-6">
        <div className="mb-5 flex items-center gap-3">
          <button type="button" onClick={() => setOpen(null)} aria-label="Back to word book" className="grid h-10 w-10 place-items-center rounded-full text-ink-2 transition-colors duration-150 hover:bg-raised"><BackIcon /></button>
          <h1 className="flex-1 text-xl font-medium">{open.title}</h1>
        </div>
        <WordViewer cards={open.cards} />
        <Button variant="outline" onClick={() => onRevise(open.cards.map((c) => c.id))} className="mt-6 w-full">Quiz me on these</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-5 px-5 pb-12 pt-6">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onBack} aria-label="Back" className="grid h-10 w-10 place-items-center rounded-full text-ink-2 transition-colors duration-150 hover:bg-raised"><BackIcon /></button>
        <div>
          <h1 className="text-xl font-medium">Word book</h1>
          <p className="text-sm text-muted">Everything you've learned, kept forever.</p>
        </div>
      </div>

      {all.length === 0 ? (
        <p className="rounded-2xl bg-card p-5 text-ink-2 ring-1 ring-line">Finish your first lesson and your words will be saved here.</p>
      ) : (
        <>
          <button type="button" onClick={() => setOpen({ title: `All words (${all.length})`, cards: all })}
            className="flex w-full items-center justify-between rounded-2xl bg-card p-5 text-left ring-1 ring-line transition-colors duration-150 hover:bg-raised">
            <div>
              <p className="text-lg font-medium">All words</p>
              <p className="text-sm text-ink-2">{all.length} learned, in lesson order</p>
            </div>
            <ChevronRight size={ICON.size} strokeWidth={ICON.strokeWidth} className="text-muted" />
          </button>

          <section className="space-y-2">
            <Label>By day</Label>
            {batches.map((b) => (
              <div key={b.day} className="rounded-2xl bg-card p-4 ring-1 ring-line">
                <div className="flex items-baseline justify-between">
                  <p className="font-medium">{dayLabel(b.day)}</p>
                  <p className="text-sm text-muted">{b.cards.length} learned</p>
                </div>
                <p className="mt-1 truncate text-sm text-ink-2">{b.cards.map((c) => c.tamilRoman).join(' · ')}</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button onClick={() => setOpen({ title: `${dayLabel(b.day)} (${b.cards.length})`, cards: b.cards })} className="!min-h-10 !py-2 text-sm">View cards</Button>
                  <Button variant="outline" onClick={() => onRevise(b.cards.map((c) => c.id))} className="!min-h-10 !py-2 text-sm">Quiz me</Button>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}

const pos = new Map([...curriculum, ...scriptCurriculum].map((c, i) => [c.id, i]));
const order = (c: ContentCard) => pos.get(c.id) ?? 0;
