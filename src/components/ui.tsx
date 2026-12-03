import { useState, type ReactNode } from 'react';
import type { ContentCard } from '../content/types';
import { clip, speak } from '../lib/tts';
import { useRate } from '../lib/useRate';

export function Button({
  children, onClick, variant = 'primary', disabled, className = '',
}: { children: ReactNode; onClick?: () => void; variant?: 'primary' | 'ghost' | 'outline'; disabled?: boolean; className?: string }) {
  const styles = {
    primary: 'bg-leaf text-white hover:bg-[#0c4129] disabled:bg-line disabled:text-muted',
    outline: 'border-2 border-line bg-white text-ink hover:border-leaf',
    ghost: 'text-leaf hover:bg-leaf-soft',
  }[variant];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-h-12 rounded-xl px-5 py-3 font-semibold transition-colors ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function SpeakerIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M11 5 6 9H2v6h4l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
    </svg>
  );
}

export function AudioButton({ card, size = 'md', slow = false }: { card: { id?: string; tamilScript: string; audio?: string }; size?: 'md' | 'lg'; slow?: boolean }) {
  const rate = useRate();
  const dim = size === 'lg' ? 'h-16 w-16' : 'h-11 w-11';
  return (
    <button
      type="button"
      aria-label={slow ? 'Play slowly' : 'Play audio'}
      onClick={() => speak({ script: card.tamilScript, audio: clip.card(card), rate: slow ? rate * 0.7 : rate })}
      className={`${dim} grid shrink-0 place-items-center rounded-full bg-leaf-soft text-leaf transition hover:bg-leaf hover:text-white active:scale-90 active:bg-leaf active:text-white`}
    >
      {slow ? <span className="text-xs font-bold">0.7×</span> : <SpeakerIcon className={size === 'lg' ? 'h-7 w-7' : 'h-5 w-5'} />}
    </button>
  );
}

/** Syllable/stress guide. Hidden behind a tap while answering; always open on answers. */
export function Pronunciation({ card, hiddenByDefault = false }: { card: ContentCard; hiddenByDefault?: boolean }) {
  const [open, setOpen] = useState(!hiddenByDefault);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-medium text-leaf underline underline-offset-4">
        Show how to say it
      </button>
    );
  }
  return (
    <div className="rounded-lg bg-turmeric-soft px-3 py-2 text-sm">
      <span className="text-muted">Say it: </span>
      <span className="font-mono font-semibold tracking-wide">{card.pronunciation}</span>
      {card.kind !== 'letter' && <p className="mt-1 text-xs text-muted">CAPITALS = stressed syllable · aa/ee/oo = long vowel · double letters = hold the sound</p>}
    </div>
  );
}

export function CardFace({ card, showEnglish = true }: { card: ContentCard; showEnglish?: boolean }) {
  if (card.kind === 'letter') {
    return (
      <div className="space-y-1">
        <p className="font-tamil text-6xl font-bold leading-tight">{card.tamilScript}</p>
        <p className="text-2xl font-bold">{card.tamilRoman}</p>
        {showEnglish && <p className="text-lg">{card.english}</p>}
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <p className="text-3xl font-bold leading-tight">{card.tamilRoman}</p>
      <p className="font-tamil text-lg text-muted">{card.tamilScript}</p>
      {showEnglish && <p className="pt-1 text-lg">{card.english}</p>}
    </div>
  );
}

/** The phrase used in a sentence: Tamil (with audio), meaning, and how it's used. */
export function ExampleSentence({ card }: { card: ContentCard }) {
  const ex = card.example;
  if (!ex) return null;
  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-line">
      <p className="mb-2 text-xs font-semibold uppercase text-muted">{card.kind === 'letter' ? 'In a word' : 'In a sentence'}</p>
      <div className="flex items-start gap-3">
        <AudioButton card={{ tamilScript: ex.tamilScript, audio: clip.example(card.id) }} />
        <div className="flex-1 space-y-0.5">
          <p className="text-lg font-semibold leading-snug">{ex.tamilRoman}</p>
          <p className="font-tamil text-sm text-muted">{ex.tamilScript}</p>
          <p className="text-leaf">"{ex.english}"</p>
        </div>
      </div>
      <p className="mt-2 border-t border-line pt-2 text-sm text-ink/80">
        <span className="font-semibold">How it's used: </span>
        {ex.usage}
      </p>
    </div>
  );
}

export function Notes({ card }: { card: ContentCard }) {
  if (!card.notes && !card.alsoHeard) return null;
  return (
    <div className="space-y-2 text-sm">
      {card.notes && <p className="border-l-4 border-turmeric pl-3 text-ink/80">{card.notes}</p>}
      {card.alsoHeard && (
        <p className="text-muted">
          You'll also hear in Malaysia: <span className="font-semibold italic">{card.alsoHeard}</span> (loanword)
        </p>
      )}
    </div>
  );
}
