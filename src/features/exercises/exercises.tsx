import { useEffect, useMemo, useState } from 'react';
import type { ContentCard, Unit } from '../../content/types';
import { AudioButton, Button, CardFace, ExampleSentence, Notes, Pronunciation } from '../../components/ui';
import { clip, preload, speak } from '../../lib/tts';
import { useRate } from '../../lib/useRate';
import { Rating, type Grade } from '../../srs/fsrs';
import { distractors, shuffle } from '../session/buildSession';

type Done = (rating: Grade) => void;

function useAutoplay(card: ContentCard, when = true) {
  const rate = useRate();
  useEffect(() => {
    if (when) speak({ script: card.tamilScript, audio: clip.card(card), rate });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id, when]);
}

/** Shown after every answer: the full card with audio and how to pronounce it. */
function Feedback({ card, correct, onContinue }: { card: ContentCard; correct: boolean | null; onContinue: () => void }) {
  useAutoplay(card);
  return (
    <div className="animate-pop space-y-4">
      {correct !== null && (
        <p className={`rounded-lg px-3 py-2 font-semibold ${correct ? 'bg-leaf-soft text-leaf' : 'bg-kumkum-soft text-kumkum'}`}>
          {correct ? 'Sariyaa sonneenga! (Correct!)' : 'Not quite. Here is the answer:'}
        </p>
      )}
      <div className="flex items-start gap-3">
        <div className="flex-1"><CardFace card={card} /></div>
        <div className="flex flex-col gap-2"><AudioButton card={card} /><AudioButton card={card} slow /></div>
      </div>
      <Pronunciation card={card} />
      <ExampleSentence card={card} />
      <Notes card={card} />
      <Button onClick={onContinue} className="w-full">Continue</Button>
    </div>
  );
}

/* ---------- New word: listen → say it → meaning ---------- */
export function Intro({ card, onDone }: { card: ContentCard; onDone: () => void }) {
  const [said, setSaid] = useState(false);
  useAutoplay(card);
  return (
    <div className="space-y-5">
      <p className="text-sm font-semibold uppercase text-turmeric">{card.kind === 'letter' ? 'New letter' : 'New phrase'}</p>
      <div className="flex items-start gap-3">
        <div className="flex-1"><CardFace card={card} /></div>
        <div className="flex flex-col gap-2"><AudioButton card={card} size="lg" /><AudioButton card={card} slow /></div>
      </div>
      <Pronunciation card={card} />
      <ExampleSentence card={card} />
      <Notes card={card} />
      {!said ? (
        <div className="rounded-xl border-2 border-dashed border-line p-4 text-center">
          <p className="mb-3 text-muted">{card.kind === 'letter' ? 'Look at the shape, listen, and say the sound out loud 2–3 times.' : 'Listen, then say it out loud 2–3 times, copying the rhythm.'}</p>
          <Button onClick={() => setSaid(true)} className="w-full">I said it out loud</Button>
        </div>
      ) : (
        <Button onClick={onDone} className="w-full">Continue</Button>
      )}
    </div>
  );
}

/* ---------- Active recall: English → say Tamil → self-grade ---------- */
export function Recall({ card, onDone }: { card: ContentCard; onDone: Done }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <div className="space-y-5">
      {card.kind === 'letter' ? (
        <>
          <p className="text-sm font-semibold uppercase text-turmeric">Read it out loud</p>
          <p className="font-tamil text-6xl font-bold">{card.tamilScript}</p>
        </>
      ) : (
        <>
          <p className="text-sm font-semibold uppercase text-turmeric">Say it in Tamil</p>
          <p className="text-2xl font-bold">{card.english}</p>
        </>
      )}
      {!revealed ? (
        <>
          <p className="text-muted">Say your answer out loud first, then check.</p>
          <Button onClick={() => setRevealed(true)} className="w-full">Show answer</Button>
        </>
      ) : (
        <RecallAnswer card={card} onDone={onDone} />
      )}
    </div>
  );
}

function RecallAnswer({ card, onDone }: { card: ContentCard; onDone: Done }) {
  useAutoplay(card);
  const grades: { r: Grade; label: string; cls: string }[] = [
    { r: Rating.Again, label: 'Forgot', cls: 'border-kumkum text-kumkum' },
    { r: Rating.Hard, label: 'Hard', cls: 'border-turmeric text-[#8a6300]' },
    { r: Rating.Good, label: 'Got it', cls: 'border-leaf text-leaf' },
    { r: Rating.Easy, label: 'Easy', cls: 'border-leaf bg-leaf text-white' },
  ];
  return (
    <div className="animate-pop space-y-4">
      <div className="flex items-start gap-3">
        <div className="flex-1"><CardFace card={card} showEnglish={card.kind === 'letter'} /></div>
        <div className="flex flex-col gap-2"><AudioButton card={card} /><AudioButton card={card} slow /></div>
      </div>
      <Pronunciation card={card} />
      <ExampleSentence card={card} />
      <Notes card={card} />
      <p className="text-sm text-muted">How well did you remember it?</p>
      <div className="grid grid-cols-4 gap-2">
        {grades.map((g) => (
          <button key={g.r} type="button" onClick={() => onDone(g.r)} className={`min-h-12 rounded-xl border-2 px-1 text-sm font-semibold ${g.cls}`}>
            {g.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- Multiple choice (both directions) ---------- */
export function Choice({ card, pool, direction, onDone }: { card: ContentCard; pool: ContentCard[]; direction: 'en' | 'ta'; onDone: Done }) {
  const options = useMemo(() => shuffle([card, ...distractors(card, pool, 3)]), [card.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [picked, setPicked] = useState<string | null>(null);
  const rate = useRate();
  useEffect(() => preload(options.map((o) => clip.card(o))), [options]);
  useAutoplay(card, direction === 'en');
  const correct = picked === card.id;
  const letter = card.kind === 'letter';

  if (picked) return <Feedback card={card} correct={correct} onContinue={() => onDone(correct ? Rating.Good : Rating.Again)} />;

  return (
    <div className="space-y-5">
      <p className="text-sm font-semibold uppercase text-turmeric">{letter ? (direction === 'en' ? 'How does this sound?' : 'Which is the Tamil script?') : direction === 'en' ? 'What does this mean?' : 'Choose the Tamil'}</p>
      {direction === 'en' ? (
        <div className="flex items-center gap-3">
          <AudioButton card={card} size="lg" />
          {letter ? (
            <p className="font-tamil text-6xl font-bold">{card.tamilScript}</p>
          ) : (
            <div>
              <p className="text-2xl font-bold">{card.tamilRoman}</p>
              <p className="font-tamil text-muted">{card.tamilScript}</p>
            </div>
          )}
        </div>
      ) : (
        <div>
          <p className="text-2xl font-bold">{letter ? card.tamilRoman : card.english}</p>
          {letter && <p className="text-muted">{card.english}</p>}
        </div>
      )}
      <div className={letter && direction === 'ta' ? 'grid grid-cols-2 gap-2' : 'grid gap-2'}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => {
              if (direction === 'ta') speak({ script: o.tamilScript, audio: clip.card(o), rate });
              setPicked(o.id);
            }}
            className={`min-h-14 rounded-xl border-2 border-line bg-white px-4 py-3 text-lg transition-colors hover:border-leaf ${letter && direction === 'ta' ? 'font-tamil text-center text-3xl' : 'text-left'}`}
          >
            {letter ? (direction === 'en' ? o.tamilRoman : o.tamilScript) : direction === 'en' ? o.english : o.tamilRoman}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- Sentence builder ---------- */
const words = (s: string) => s.replace(/[?!.,]/g, '').trim().split(/\s+/);

export function Tiles({ card, pool, onDone }: { card: ContentCard; pool: ContentCard[]; onDone: Done }) {
  const tiles = useMemo(() => {
    const target = words(card.tamilRoman);
    const extra = distractors(card, pool, 6).flatMap((c) => words(c.tamilRoman)).filter((w) => !target.includes(w)).slice(0, 2);
    return shuffle([...target, ...extra]).map((w, i) => ({ w, i }));
  }, [card.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [chosen, setChosen] = useState<number[]>([]);
  const [checked, setChecked] = useState<boolean | null>(null);

  if (checked !== null) return <Feedback card={card} correct={checked} onContinue={() => onDone(checked ? Rating.Good : Rating.Again)} />;

  const answer = chosen.map((i) => tiles[i].w).join(' ');
  return (
    <div className="space-y-5">
      <p className="text-sm font-semibold uppercase text-turmeric">Build the sentence</p>
      <p className="text-2xl font-bold">{card.english}</p>
      <div className="flex min-h-16 flex-wrap gap-2 rounded-xl border-b-2 border-line p-2">
        {chosen.map((i) => (
          <button key={i} type="button" onClick={() => setChosen(chosen.filter((x) => x !== i))} className="rounded-lg bg-leaf px-3 py-2 font-semibold text-white">
            {tiles[i].w}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {tiles.map((t) => (
          <button
            key={t.i}
            type="button"
            disabled={chosen.includes(t.i)}
            onClick={() => setChosen([...chosen, t.i])}
            className="rounded-lg border-2 border-line bg-white px-3 py-2 font-semibold disabled:opacity-25"
          >
            {t.w}
          </button>
        ))}
      </div>
      <Button
        disabled={!chosen.length}
        onClick={() => setChecked(answer.toLowerCase() === words(card.tamilRoman).join(' ').toLowerCase())}
        className="w-full"
      >
        Check
      </Button>
    </div>
  );
}

/* ---------- Dialogue / story ---------- */
export function Story({ unit, onDone }: { unit: Unit; onDone: () => void }) {
  const [shown, setShown] = useState<Set<number>>(new Set());
  const story = unit.story!;
  return (
    <div className="space-y-4">
      <p className="text-sm font-semibold uppercase text-turmeric">Story · {unit.title}</p>
      <h2 className="text-2xl font-bold">{story.title}</h2>
      <p className="text-muted">{story.setting}</p>
      <p className="text-sm text-muted">Listen to each line. Try to understand it before tapping to see the English.</p>
      <ol className="space-y-3">
        {story.lines.map((l, i) => (
          <li key={i} className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-line">
            <div className="flex items-start gap-3">
              <AudioButton card={{ tamilScript: l.tamilScript, audio: clip.story(unit.id, i) }} />
              <div className="flex-1">
                <p className="text-xs font-semibold uppercase text-muted">{l.speaker}</p>
                <p className="text-lg font-semibold">{l.tamilRoman}</p>
                <p className="font-tamil text-sm text-muted">{l.tamilScript}</p>
                {shown.has(i) ? (
                  <p className="mt-1 text-leaf">{l.english}</p>
                ) : (
                  <button type="button" onClick={() => setShown(new Set(shown).add(i))} className="mt-1 text-sm text-leaf underline underline-offset-4">
                    Show English
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <Button onClick={onDone} className="w-full">Finish story</Button>
    </div>
  );
}
