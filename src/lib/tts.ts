/**
 * Audio: plays a recorded clip if the card has one (public/audio/...), otherwise
 * uses the device's Tamil text-to-speech voice reading the Tamil script.
 * NOTE: TTS voices are Indian-accented — swap in Malaysian recordings over time.
 */
let tamilVoice: SpeechSynthesisVoice | null | undefined;

function findVoice(): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === 'undefined') return null;
  const voices = speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang === 'ta-MY') ??
    voices.find((v) => v.lang === 'ta-SG') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('ta')) ??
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

export function speak(opts: { script: string; audio?: string; rate?: number }) {
  if (opts.audio) {
    const a = new Audio(`/audio/${opts.audio}`);
    a.playbackRate = opts.rate && opts.rate < 1 ? opts.rate : 1;
    void a.play();
    return;
  }
  if (typeof speechSynthesis === 'undefined') return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(opts.script);
  if (tamilVoice === undefined) tamilVoice = findVoice();
  if (tamilVoice) u.voice = tamilVoice;
  u.lang = tamilVoice?.lang ?? 'ta-IN';
  u.rate = opts.rate ?? 0.85;
  speechSynthesis.speak(u);
}
