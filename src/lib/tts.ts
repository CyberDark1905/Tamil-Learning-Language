/**
 * Audio: plays the recorded Malaysian Tamil clip (public/audio/<name>.mp3) when there is one.
 * If a clip is missing or can't play, falls back to the device's own Tamil text-to-speech.
 */
let tamilVoice: SpeechSynthesisVoice | null | undefined;

function findVoice(): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === 'undefined') return null;
  const voices = speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang === 'ta-MY') ??
    voices.find((v) => v.lang === 'ta-SG') ??
    voices.find((v) => v.lang.toLowerCase().replace('_', '-').startsWith('ta')) ??
    null
  );
}

export function initVoices(onChange?: () => void) {
  if (typeof speechSynthesis === 'undefined') return;
  tamilVoice = findVoice();
  speechSynthesis.onvoiceschanged = () => {
    tamilVoice = findVoice();
    onChange?.();
  };
}

export function hasTamilVoice(): boolean {
  if (tamilVoice === undefined) tamilVoice = findVoice();
  return !!tamilVoice;
}

function speakWithDevice(script: string, rate: number) {
  if (typeof speechSynthesis === 'undefined') return;
  if (speechSynthesis.speaking) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(script);
  if (tamilVoice === undefined) tamilVoice = findVoice();
  if (tamilVoice) u.voice = tamilVoice;
  u.lang = tamilVoice?.lang ?? 'ta-IN';
  u.rate = rate;
  speechSynthesis.speak(u);
}

// One shared player: once a tap has started it, phones (iOS especially) let it play again
// later without another tap, which is what makes auto-play of new phrases work.
let player: HTMLAudioElement | null = null;

export function speak(opts: { script: string; audio?: string; rate?: number }) {
  const rate = opts.rate ?? 0.85;
  if (!opts.audio || typeof Audio === 'undefined') return speakWithDevice(opts.script, rate);

  player ??= new Audio();
  const p = player;
  p.pause();
  p.onerror = () => speakWithDevice(opts.script, rate);
  p.src = `/audio/${opts.audio}`;
  // 0.85 (the default speed setting) = clip's natural pace; the 0.7× button and the speed slider scale it.
  // Set both: some browsers reset playbackRate to defaultPlaybackRate when a new clip loads.
  p.defaultPlaybackRate = p.playbackRate = Math.min(1.3, Math.max(0.5, rate / 0.85));
  p.play().catch((e: DOMException) => {
    // Autoplay blocked (no tap yet) is fine — the speaker button still works.
    if (e?.name !== 'NotAllowedError' && e?.name !== 'AbortError') speakWithDevice(opts.script, rate);
  });
}

/** Clip names: the phrase itself, its example sentence, and story lines. */
export const clip = {
  card: (c: { id?: string; audio?: string }) => c.audio ?? (c.id ? `${c.id}.mp3` : undefined),
  example: (cardId: string) => `${cardId}-ex.mp3`,
  story: (unitId: string, line: number) => `${unitId}-story-${line}.mp3`,
};
