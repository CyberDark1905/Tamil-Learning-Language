// Validates lesson JSON: required fields, unique ids, and lists units awaiting native-speaker review.
import { readdirSync, readFileSync } from 'node:fs';
const dirs = ['units', 'script'].map((d) => new URL('../src/content/' + d + '/', import.meta.url));
const required = ['id', 'tamilRoman', 'tamilScript', 'english', 'pronunciation', 'variant', 'example'];
const seen = new Set();
let errors = 0;
for (const dir of dirs) for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const unit = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
  for (const c of unit.cards) {
    for (const k of required) if (!c[k]) { console.error(`✗ ${f} ${c.id ?? '?'}: missing ${k}`); errors++; }
    if (seen.has(c.id)) { console.error(`✗ duplicate id ${c.id}`); errors++; }
    seen.add(c.id);
    if (c.tamilScript && !/[஀-௿]/.test(c.tamilScript)) { console.error(`✗ ${c.id}: tamilScript has no Tamil letters`); errors++; }
  }
  const loan = unit.cards.filter((c) => c.alsoHeard).length;
  console.log(`${unit.reviewed ? '✓ reviewed' : '⚠ NOT reviewed by a native speaker'}  ${f}  (${unit.cards.length} cards, ${loan} with loanword notes)`);
}
console.log(errors ? `\n${errors} problem(s) found` : `\nAll ${seen.size} cards valid`);
process.exit(errors ? 1 : 0);
