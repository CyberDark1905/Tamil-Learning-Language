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

/* ---------- Decoded clip cache ---------- */

interface Decoded {
  buffer: AudioBuffer;
  start: number; // seconds of leading silence to skip
}

let ctx: AudioContext | null = null;
const getCtx = () => {
  if (!ctx && typeof AudioContext !== 'undefined') ctx = new AudioContext({ latencyHint: 'interactive' });
  return ctx;
};

// Phones only allow audio after a tap. Unlock on the very first touch anywhere, so later
// auto-play (new phrases, answers) and the first speaker tap are instant.
if (typeof window !== 'undefined') {
  const unlock = () => {
    const c = getCtx();
    if (c && c.state !== 'running') void c.resume();
  };
  window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  window.addEventListener('keydown', unlock, { capture: true, passive: true });
}

const MAX_CACHED = 120;
const cache = new Map<string, Promise<Decoded | null>>();

/** Index of the first audible sample, minus a few ms so the first consonant isn't clipped. */
function leadingSilence(buf: AudioBuffer): number {
  const data = buf.getChannelData(0);
  const threshold = 0.015;
  let i = 0;
  while (i < data.length && Math.abs(data[i]) < threshold) i++;
  if (i >= data.length) return 0;
  return Math.max(0, i / buf.sampleRate - 0.03);
}

function load(name: string): Promise<Decoded | null> {
  const hit = cache.get(name);
  if (hit) {
    // refresh LRU position
    cache.delete(name);
    cache.set(name, hit);
    return hit;
  }
  const c = getCtx();
  const p = !c
    ? Promise.resolve(null)
    : fetch(`/audio/${name}`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((ab) => c.decodeAudioData(ab))
        .then((buffer) => ({ buffer, start: leadingSilence(buffer) }))
        .catch(() => {
          cache.delete(name);
          return null;
        });
  cache.set(name, p);
  while (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
  return p;
}

/** Fetch + decode clips in the background so they play instantly when tapped. */
export function preload(names: (string | undefined)[]) {
  for (const n of names) if (n) void load(n);
}

/* ---------- Playback ---------- */

let current: AudioBufferSourceNode | null = null;
let slowPlayer: HTMLAudioElement | null = null;
let playToken = 0;

function stopAll() {
  try {
    current?.stop();
  } catch {
    /* already stopped */
  }
  current = null;
  slowPlayer?.pause();
  if (typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking) speechSynthesis.cancel();
}

function playSlow(name: string, script: string, speed: number, skip: number) {
  slowPlayer ??= new Audio();
  const p = slowPlayer;
  p.onerror = () => speakWithDevice(script, speed * 0.85);
  p.src = `/audio/${name}`;
  p.defaultPlaybackRate = p.playbackRate = speed;
  p.currentTime = skip;
  p.play().catch(() => {});
}

export function speak(opts: { script: string; audio?: string; rate?: number }) {
  const rate = opts.rate ?? 0.85;
  const speed = Math.min(1.3, Math.max(0.5, rate / 0.85)); // 0.85 = the clip's natural pace
  const token = ++playToken;
  stopAll();
  if (!opts.audio) return speakWithDevice(opts.script, rate);

  const c = getCtx();
  if (c && c.state !== 'running') void c.resume();

  const name = opts.audio;
  void load(name).then((d) => {
    if (token !== playToken) return; // a newer tap took over
    if (!d || !c) return speakWithDevice(opts.script, rate);
    if (Math.abs(speed - 1) > 0.05) return playSlow(name, opts.script, speed, d.start);
    const src = c.createBufferSource();
    src.buffer = d.buffer;
    src.connect(c.destination);
    src.start(0, d.start);
    current = src;
  });
}

/** Clip names: the phrase itself, its example sentence, and story lines. */
export const clip = {
  card: (c: { id?: string; audio?: string }) => c.audio ?? (c.id ? `${c.id}.mp3` : undefined),
  example: (cardId: string) => `${cardId}-ex.mp3`,
  story: (unitId: string, line: number) => `${unitId}-story-${line}.mp3`,
};
