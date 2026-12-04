/**
 * Audio playback, tuned for instant response:
 *  - Clips (public/audio/<name>.mp3) are fetched + decoded ahead of time (`preload`), so a tap
 *    plays straight from memory via the Web Audio API — no network or decoding wait.
 *  - The ~0.2s of silence the voice engine puts at the start of every clip is skipped.
 *  - Slow (0.7×) playback uses a normal <audio> element so the pitch stays natural.
 *  - If a clip is missing, falls back to the device's own Tamil text-to-speech.
 */

/* ---------- Device text-to-speech (fallback) ---------- */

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

/* ---------- Playback strategy ----------
 * Phones are strict about audio. The rules this follows:
 *  1. Every tap ALWAYS starts sound synchronously inside the tap, so the phone counts it as
 *     user-initiated. If the clip is already decoded and Web Audio is unlocked, it plays from
 *     memory (instant). Otherwise a plain <audio> element plays it (the reliable path).
 *  2. Each tap also unlocks Web Audio (resume + a 1-sample silent buffer, the iOS trick), so
 *     later taps can use the instant path.
 *  3. On iPhone the audio session is set to "playback" so the silent switch doesn't mute it.
 *     Older iPhones without that API always use the <audio> element (it ignores the switch).
 */

interface Decoded {
  buffer: AudioBuffer;
  start: number; // seconds of leading silence to skip
}

const isIOS =
  typeof navigator !== 'undefined' &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1));
const audioSession = typeof navigator !== 'undefined' ? (navigator as { audioSession?: { type: string } }).audioSession : undefined;
if (audioSession) {
  try {
    audioSession.type = 'playback';
  } catch {
    /* not allowed here */
  }
}
/** Web Audio is only trusted where the silent switch can't mute it. */
const webAudioAllowed = !isIOS || !!audioSession;

let ctx: AudioContext | null = null;
const getCtx = () => {
  if (!webAudioAllowed) return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) ctx = new AC();
  }
  return ctx;
};

/** Call inside a tap: wakes Web Audio up for later instant playback. */
function unlockWebAudio() {
  const c = getCtx();
  if (!c || c.state === 'running') return;
  void c.resume().catch(() => {});
  try {
    const s = c.createBufferSource();
    s.buffer = c.createBuffer(1, 1, 22050);
    s.connect(c.destination);
    s.start(0);
  } catch {
    /* ignore */
  }
}
if (typeof window !== 'undefined') {
  for (const ev of ['touchend', 'click', 'keydown'] as const) window.addEventListener(ev, unlockWebAudio, { capture: true, passive: true });
}

/* ---------- Decoded clip cache ---------- */

const MAX_CACHED = 120;
const pending = new Map<string, Promise<Decoded | null>>();
const ready = new Map<string, Decoded>(); // synchronous lookup for the instant path

/** Seconds of near-silence at the start (minus a little so the first consonant isn't clipped). */
function leadingSilence(buf: AudioBuffer): number {
  const data = buf.getChannelData(0);
  let i = 0;
  while (i < data.length && Math.abs(data[i]) < 0.015) i++;
  return i >= data.length ? 0 : Math.max(0, i / buf.sampleRate - 0.03);
}

function decode(c: AudioContext, ab: ArrayBuffer): Promise<AudioBuffer> {
  // Older Safari only supports the callback form.
  return new Promise((res, rej) => {
    const p = c.decodeAudioData(ab, res, rej);
    if (p && typeof p.then === 'function') p.then(res, rej);
  });
}

function load(name: string): Promise<Decoded | null> {
  const hit = pending.get(name);
  if (hit) return hit;
  const c = getCtx();
  const p: Promise<Decoded | null> = !c
    ? Promise.resolve(null)
    : fetch(`/audio/${name}`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((ab) => decode(c, ab))
        .then((buffer) => {
          const d = { buffer, start: leadingSilence(buffer) };
          ready.set(name, d);
          return d;
        })
        .catch(() => {
          pending.delete(name);
          return null;
        });
  pending.set(name, p);
  while (pending.size > MAX_CACHED) {
    const oldest = pending.keys().next().value!;
    pending.delete(oldest);
    ready.delete(oldest);
  }
  return p;
}

/** Fetch + decode clips in the background so they play instantly when tapped. */
export function preload(names: (string | undefined)[]) {
  if (!webAudioAllowed) return;
  for (const n of names) if (n) void load(n);
}

/* ---------- Playback ---------- */

let current: AudioBufferSourceNode | null = null;
let element: HTMLAudioElement | null = null;

function stopAll() {
  try {
    current?.stop();
  } catch {
    /* already stopped */
  }
  current = null;
  element?.pause();
  if (typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking) speechSynthesis.cancel();
}

/** The reliable path: a normal <audio> element, started synchronously. */
function playElement(name: string, script: string, speed: number, skip: number) {
  element ??= new Audio();
  const el = element;
  el.onerror = () => speakWithDevice(script, speed * 0.85);
  // "#t=" skips the leading silence without waiting for the file to load first.
  el.src = `/audio/${name}#t=${skip.toFixed(2)}`;
  // Keep the voice's natural pitch when slowed down or sped up.
  (el as HTMLAudioElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean }).preservesPitch = true;
  (el as HTMLAudioElement & { webkitPreservesPitch?: boolean }).webkitPreservesPitch = true;
  // iPhone Safari resets the speed to 1× when a new clip loads, so set it again once the
  // clip is loaded and once it is actually playing.
  const applySpeed = () => {
    if (el.playbackRate !== speed) el.playbackRate = speed;
  };
  el.defaultPlaybackRate = el.playbackRate = speed;
  el.onloadedmetadata = applySpeed;
  el.onplaying = applySpeed;
  el.play().catch((e: DOMException) => {
    if (e?.name !== 'NotAllowedError' && e?.name !== 'AbortError') speakWithDevice(script, speed * 0.85);
  });
}

export function speak(opts: { script: string; audio?: string; rate?: number }) {
  const rate = opts.rate ?? 0.85;
  const speed = Math.min(1.3, Math.max(0.5, rate / 0.85)); // 0.85 = the clip's natural pace
  stopAll();
  unlockWebAudio();
  if (!opts.audio) return speakWithDevice(opts.script, rate);

  const name = opts.audio;
  const d = ready.get(name);
  const c = ctx;
  if (d && c && c.state === 'running' && Math.abs(speed - 1) < 0.05) {
    const src = c.createBufferSource();
    src.buffer = d.buffer;
    src.connect(c.destination);
    src.start(0, d.start);
    current = src;
    return;
  }
  playElement(name, opts.script, speed, d?.start ?? 0.18);
  void load(name); // instant next time
}

/** Clip names: the phrase itself, its example sentence, and story lines. */
export const clip = {
  card: (c: { id?: string; audio?: string }) => c.audio ?? (c.id ? `${c.id}.mp3` : undefined),
  example: (cardId: string) => `${cardId}-ex.mp3`,
  story: (unitId: string, line: number) => `${unitId}-story-${line}.mp3`,
};
