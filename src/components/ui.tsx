import { useState, type ReactNode } from 'react';
import { Volume2 } from 'lucide-react';
import type { ContentCard } from '../content/types';
import { clip, speak } from '../lib/tts';
import { NATURAL_RATE, SPEED_STEPS, speedOf, useRate, useSetRate } from '../lib/useRate';

/** Icons: lucide, one size and stroke everywhere. */
export const ICON = { size: 18, strokeWidth: 1.75 } as const;

export function Button({
  children, onClick, variant = 'primary', disabled, className = '',
}: { children: ReactNode; onClick?: () => void; variant?: 'primary' | 'ghost' | 'outline'; disabled?: boolean; className?: string }) {
  const styles = {
    primary: 'bg-leaf text-white hover:bg-leaf-ink disabled:bg-raised disabled:text-muted',
    outline: 'bg-card text-ink ring-1 ring-line hover:bg-raised',
    ghost: 'text-leaf hover:bg-leaf-soft',
  }[variant];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-h-12 rounded-[10px] px-5 py-3 font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98] ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

/** Section label: sentence case, quiet. */
export function Label({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`text-sm font-medium text-muted ${className}`}>{children}</p>;
}

export function AudioButton({ card, size = 'md', slow = false }: { card: { id?: string; tamilScript: string; audio?: string }; size?: 'md' | 'lg'; slow?: boolean }) {
  const rate = useRate();
  const dim = size === 'lg' ? 'h-14 w-14' : 'h-11 w-11';
  return (
    <button
      type="button"
      aria-label={slow ? 'Play slowly' : 'Play audio'}
      onClick={() => speak({ script: card.tamilScript, audio: clip.card(card), rate: slow ? rate * 0.7 : rate })}
      className={`${dim} grid shrink-0 place-items-center rounded-full bg-leaf-soft text-leaf transition-[background-color,color,transform] duration-150 ease-out hover:bg-leaf hover:text-white active:scale-95 active:bg-leaf active:text-white`}
    >
      {slow ? <span className="text-xs font-medium">0.7×</span> : <Volume2 size={size === 'lg' ? 24 : ICON.size} strokeWidth={ICON.strokeWidth} />}
    </button>
  );
}

/**
 * Shows the current audio speed (the same setting as in Settings). Tapping moves to the next
 * speed (0.7× → 1.0× → 1.3×), saves it, and plays the word at that speed.
 */
export function SpeedButton({ card }: { card: { id?: string; tamilScript: string; audio?: string } }) {
  const rate = useRate();
  const setRate = useSetRate();
  const speed = speedOf(rate);
  const label = `${Number.isInteger(speed) ? speed.toFixed(1) : String(speed)}×`; // 1.0×, 0.7×, 0.85×
  return (
    <button
      type="button"
      aria-label={`Audio speed ${label}. Tap to change`}
      onClick={() => {
        const next = SPEED_STEPS.find((s) => s > speed + 0.01) ?? SPEED_STEPS[0];
        const r = next * NATURAL_RATE;
        setRate(r);
        speak({ script: card.tamilScript, audio: clip.card(card), rate: r });
      }}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-raised text-ink-2 transition-[background-color,transform] duration-150 ease-out hover:bg-line active:scale-95"
    >
      <span className="text-xs font-medium tabular-nums">{label}</span>
    </button>
  );
}

/** Syllable/stress guide. */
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
    <div className="rounded-[10px] bg-turmeric-soft px-4 py-3 text-sm">
      <span className="text-ink-2">Say it </span>
      <span className="font-mono font-medium text-ink">{card.pronunciation}</span>
      {card.kind !== 'letter' && <p className="mt-1 text-xs text-muted">Capitals are stressed · aa, ee, oo are long · double letters are held</p>}
    </div>
  );
}

/** Tamil script size by length, so long phrases still sit well on a phone. */
function scriptSize(script: string) {
  const n = script.length;
  // Scales down on narrow phones so the word never pushes the speaker buttons out.
  if (n <= 10) return 'text-[clamp(30px,10vw,40px)]';
  if (n <= 18) return 'text-[clamp(24px,8vw,32px)]';
  return 'text-[clamp(22px,7vw,26px)]';
}

/** The word itself. The Tamil script is the page's one rich moment: large, in a serif drawn for Tamil. */
export function CardFace({ card, showEnglish = true }: { card: ContentCard; showEnglish?: boolean }) {
  if (card.kind === 'letter') {
    return (
      <div>
        <p className="font-tamil text-[clamp(56px,18vw,72px)] leading-[1.25] text-ink">{card.tamilScript}</p>
        <p className="mt-1 text-2xl font-medium">{card.tamilRoman}</p>
        {showEnglish && <p className="mt-1 text-ink-2">{card.english}</p>}
      </div>
    );
  }
  return (
    <div>
      <p className={`font-tamil ${scriptSize(card.tamilScript)} leading-[1.35] text-ink [overflow-wrap:anywhere]`}>{card.tamilScript}</p>
      <p className="mt-2 text-2xl font-medium leading-tight">{card.tamilRoman}</p>
      {showEnglish && <p className="mt-1 text-lg text-ink-2">{card.english}</p>}
    </div>
  );
}

/** The phrase used in a sentence: Tamil (with audio), meaning, and how it's used. */
export function ExampleSentence({ card }: { card: ContentCard }) {
  const ex = card.example;
  if (!ex) return null;
  return (
    <div className="rounded-2xl bg-card p-4 ring-1 ring-line">
      <Label className="mb-3">{card.kind === 'letter' ? 'In a word' : 'In a sentence'}</Label>
      <div className="flex items-start gap-3">
        <AudioButton card={{ tamilScript: ex.tamilScript, audio: clip.example(card.id) }} />
        <div className="min-w-0 flex-1">
          <p className="font-tamil text-xl leading-[1.45] text-ink">{ex.tamilScript}</p>
          <p className="mt-1 font-medium leading-snug">{ex.tamilRoman}</p>
          <p className="mt-1 text-ink-2">{ex.english}</p>
        </div>
      </div>
      <p className="mt-4 border-t border-line pt-3 text-sm text-ink-2">
        <span className="font-medium text-ink">How it's used </span>
        {ex.usage}
      </p>
    </div>
  );
}

export function Notes({ card }: { card: ContentCard }) {
  if (!card.notes && !card.alsoHeard) return null;
  return (
    <div className="space-y-2 text-sm text-ink-2">
      {card.notes && <p>{card.notes}</p>}
      {card.alsoHeard && (
        <p className="text-muted">
          Also heard in Malaysia: <span className="font-medium text-ink-2">{card.alsoHeard}</span> (loanword)
        </p>
      )}
    </div>
  );
}

/**
 * Signature detail: pulli dots. In Tamil, a pulli is both the dot on a consonant (க்) and the
 * grid of rice-flour dots a kolam is drawn around. Used only for the streak week and card position.
 */
export function PulliDots({ count, active, onSelect, label }: { count: number; active: number; onSelect?: (i: number) => void; label: (i: number) => string }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          aria-label={label(i)}
          aria-current={i === active}
          onClick={() => onSelect?.(i)}
          className="grid h-4 w-4 place-items-center"
        >
          <span
            className={`block h-2 w-2 rounded-full transition-[background-color,transform] duration-200 ease-out ${
              i === active ? 'scale-125 bg-leaf' : i < active ? 'bg-leaf/40' : 'bg-ink/20'
            }`}
          />
        </button>
      ))}
    </div>
  );
}
