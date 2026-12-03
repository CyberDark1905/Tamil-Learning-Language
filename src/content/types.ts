export type Variant = 'my' | 'formal' | 'in';

export interface ContentCard {
  id: string;
  /** 'letter' = script-track card: the Tamil script is the prompt, the sound is the answer. */
  kind?: 'phrase' | 'letter';
  /** Romanised spoken Malaysian Tamil — what the learner reads first. */
  tamilRoman: string;
  /** Tamil script — also what text-to-speech reads aloud. */
  tamilScript: string;
  english: string;
  /** Syllable/stress guide, e.g. "SAAP-tee-n-ga-laa?" */
  pronunciation: string;
  /** Optional recorded clip in /public/audio — replaces TTS when present. */
  audio?: string;
  variant: Variant;
  /** Loanword alternative you may hear in Malaysia (shown as a side note only). */
  alsoHeard?: string;
  notes?: string;
  tags?: string[];
  /** The word/phrase used in a real sentence, with meaning and when to use it. */
  example?: Example;
}

export interface Example {
  tamilRoman: string;
  tamilScript: string;
  english: string;
  /** Plain-English note on how / when the phrase is used in this sentence. */
  usage: string;
}

export interface StoryLine {
  speaker: string;
  tamilRoman: string;
  tamilScript: string;
  english: string;
}

export interface Unit {
  id: string;
  order: number;
  title: string;
  titleTamil: string;
  stage: 'A0' | 'A1' | 'A2' | 'Script';
  description: string;
  reviewed: boolean;
  cards: ContentCard[];
  story?: { title: string; setting: string; lines: StoryLine[] };
}
