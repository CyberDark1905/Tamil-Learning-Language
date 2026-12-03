import type { ContentCard, Unit } from './types';

// Every JSON file in ./units is a phrase unit and every file in ./script a script-track unit.
// Drop a new file in and it appears, ordered by `order`.
const phraseModules = import.meta.glob<Unit>('./units/*.json', { eager: true, import: 'default' });
const scriptModules = import.meta.glob<Unit>('./script/*.json', { eager: true, import: 'default' });

const byOrder = (a: Unit, b: Unit) => a.order - b.order;

/** Main spoken-Tamil path (A0 → A2). */
export const units: Unit[] = Object.values(phraseModules).sort(byOrder);
/** Optional "learn to read" track. */
export const scriptUnits: Unit[] = Object.values(scriptModules).sort(byOrder);

/** Main-path cards in order — new cards are introduced in exactly this order. */
export const curriculum: ContentCard[] = units.flatMap((u) => u.cards);
export const scriptCurriculum: ContentCard[] = scriptUnits.flatMap((u) => u.cards);

const byId = new Map([...curriculum, ...scriptCurriculum].map((c) => [c.id, c]));
export const getCard = (id: string) => byId.get(id);
export const isScriptCard = (id: string) => byId.get(id)?.kind === 'letter';
export const unitOfCard = (id: string) => [...units, ...scriptUnits].find((u) => u.cards.some((c) => c.id === id))!;

export type { ContentCard, Unit } from './types';
