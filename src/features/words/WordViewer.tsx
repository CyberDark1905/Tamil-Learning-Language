import { useEffect, useRef, useState } from 'react';
import type { ContentCard } from '../../content/types';
import { AudioButton, CardFace, ExampleSentence, Notes, Pronunciation } from '../../components/ui';
import { clip, preload } from '../../lib/tts';

function Arrow({ dir, disabled, onClick }: { dir: 'left' | 'right'; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === 'left' ? 'Previous word' : 'Next word'}
      className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-leaf text-white transition active:scale-90 disabled:bg-line disabled:text-muted"
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d={dir === 'left' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />
      </svg>
    </button>
  );
}

/**
 * Shows a set of learned words one at a time, like flashcards.
 * ← / → buttons, swipe, or keyboard arrows move between them.
 */
export function WordViewer({ cards, startAt = 0 }: { cards: ContentCard[]; startAt?: number }) {
  const [i, setI] = useState(Math.min(startAt, Math.max(0, cards.length - 1)));
  const touchX = useRef<number | null>(null);
  const card = cards[i];

  const go = (delta: number) => setI((n) => Math.max(0, Math.min(cards.length - 1, n + delta)));

  // Keep the clips for this card and its neighbours ready, so the speaker answers instantly.
  useEffect(() => {
    preload(cards.slice(Math.max(0, i - 1), i + 2).flatMap((c) => [clip.card(c), clip.example(c.id)]));
  }, [cards, i]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cards.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!card) return null;

  return (
    <div
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      {/* Arrows on top so they stay in the same place, whatever the card's length. */}
      <div className="mb-4 flex items-center gap-3">
        <Arrow dir="left" disabled={i === 0} onClick={() => go(-1)} />
        <div className="flex-1 text-center">
          <p className="font-semibold">{i + 1} / {cards.length}</p>
          {cards.length <= 12 && (
            <div className="mt-1 flex justify-center gap-1">
              {cards.map((c, n) => (
                <button key={c.id} type="button" aria-label={`Word ${n + 1}`} onClick={() => setI(n)}
                  className={`h-2 rounded-full transition-all ${n === i ? 'w-5 bg-leaf' : 'w-2 bg-line'}`} />
              ))}
            </div>
          )}
        </div>
        <Arrow dir="right" disabled={i === cards.length - 1} onClick={() => go(1)} />
      </div>
      <div key={card.id} className="animate-pop space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex-1"><CardFace card={card} /></div>
          <div className="flex flex-col gap-2"><AudioButton card={card} /><AudioButton card={card} slow /></div>
        </div>
        <Pronunciation card={card} />
        <ExampleSentence card={card} />
        <Notes card={card} />
      </div>

    </div>
  );
}
