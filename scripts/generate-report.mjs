#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const dataPath = path.resolve(process.cwd(), 'data/family-tree.json');
const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const people = data.people || [];

const livingCount = people.filter((p) => p.isLiving).length;
const deceasedCount = people.length - livingCount;
const generations = new Set(people.map((p) => p.generation)).size;
const sourcesCount = people.reduce((acc, p) => acc + (p.sources?.length || 0), 0);

const summary = [
  `## Raport Genealogiczny — ${data.treeName}`,
  '',
  '| Wskaźnik | Wartość |',
  '| --- | ---: |',
  `| Osoby w drzewie | ${people.length} |`,
  `| Pokolenia | ${generations} |`,
  `| Osoby żyjące | ${livingCount} |`,
  `| Przodkowie historyczni | ${deceasedCount} |`,
  `| Cytowane źródła i akty | ${sourcesCount + (data.attachedRecords?.length || 0)} |`,
  '',
  '### Wykaz najstarszych przodków',
  '',
  '| Imię i nazwisko | Urodzenie | Miejsce | Zawód |',
  '| --- | --- | --- | --- |',
  ...people
    .slice()
    .sort((a, b) => (a.generation ?? 0) - (b.generation ?? 0))
    .slice(0, 8)
    .map(
      (p) =>
        `| ${p.firstName} ${p.lastName}${p.maidenName ? ` (z d. ${p.maidenName})` : ''} | ${p.birthDate || '—'} | ${p.birthPlace || '—'} | ${p.occupation || '—'} |`
    )
].join('\n');

console.log(summary);

if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n', 'utf8');
}
