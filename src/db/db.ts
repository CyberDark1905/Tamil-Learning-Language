import Dexie, { type EntityTable } from 'dexie';
import type { Card } from '../srs/fsrs';

export interface Progress {
  cardId: string;
  srs: Card;
  introducedOn: string; // day key
}

export interface ReviewLog {
  id?: number;
  cardId: string;
  rating: number;
  at: Date;
}

export interface DayRecord {
  date: string; // day key
  xp: number;
  newLearned: number;
  reviews: number;
  goalMet: boolean;
}

export interface Settings {
  key: 'main';
  dailyGoal: number; // XP
  newPerDay: number;
  reminderTime: string; // HH:MM
  storiesRead: string[]; // unit ids
  freezes: number;
  frozenDays: string[];
  lastFreezeGrant: string; // day key
  speechRate: number;
  reported: string[]; // card ids flagged "sounds wrong"
  scriptTrack: boolean; // learning to read Tamil script
  scriptPerDay: number;
}

export const DEFAULT_SETTINGS: Settings = {
  key: 'main',
  dailyGoal: 60,
  newPerDay: 6,
  reminderTime: '20:00',
  storiesRead: [],
  freezes: 0,
  frozenDays: [],
  lastFreezeGrant: '',
  speechRate: 0.85,
  reported: [],
  scriptTrack: false,
  scriptPerDay: 4,
};

export const db = new Dexie('pesu') as Dexie & {
  progress: EntityTable<Progress, 'cardId'>;
  logs: EntityTable<ReviewLog, 'id'>;
  days: EntityTable<DayRecord, 'date'>;
  settings: EntityTable<Settings, 'key'>;
};

db.version(1).stores({
  progress: 'cardId, introducedOn',
  logs: '++id, cardId, at',
  days: 'date',
  settings: 'key',
});

export async function getSettings(): Promise<Settings> {
  const s = await db.settings.get('main');
  return { ...DEFAULT_SETTINGS, ...s };
}

export async function saveSettings(patch: Partial<Settings>) {
  const s = await getSettings();
  await db.settings.put({ ...s, ...patch, key: 'main' });
}
