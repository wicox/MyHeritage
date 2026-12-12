#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const inputPath = process.argv[2]
  ? path.resolve(process.cwd(), process.argv[2])
  : path.resolve(process.cwd(), 'data/family-tree.json');
const outputDir = path.resolve(process.cwd(), 'exports');
const outputPath = path.join(outputDir, 'rodzina.ged');

const data = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
const people = data.people || [];
const idMap = new Map();
people.forEach((p, idx) => idMap.set(p.id, `@I${idx + 1}@`));

const lines = [
  '0 HEAD',
  '1 SOUR MYHERITAGE_PL_GITHUB',
  '2 NAME MyHeritage PL Genealogy Platform',
  '2 VERS 1.0.0',
  '1 SUBM @SUBM1@',
  '1 GEDC',
  '2 VERS 5.5.1',
  '2 FORM LINEAGE-LINKED',
  '1 CHAR UTF-8',
  '0 @SUBM1@ SUBM',
  `1 NAME ${data.treeName || 'Kronika Rodzinna'}`
];

const familyPairs = new Map();

for (const person of people) {
  const indiId = idMap.get(person.id);
  lines.push(`0 ${indiId} INDI`);
  lines.push(`1 NAME ${person.firstName} /${person.maidenName || person.lastName}/`);
  lines.push(`2 GIVN ${person.firstName}`);
  lines.push(`2 SURN ${person.maidenName || person.lastName}`);
  lines.push(`1 SEX ${person.gender === 'F' ? 'F' : 'M'}`);

  if (person.birthDate || person.birthPlace) {
    lines.push('1 BIRT');
    if (person.birthDate) lines.push(`2 DATE ${person.birthDate}`);
    if (person.birthPlace) lines.push(`2 PLAC ${person.birthPlace}`);
  }

  if (!person.isLiving && (person.deathDate || person.deathPlace)) {
    lines.push('1 DEAT');
    if (person.deathDate) lines.push(`2 DATE ${person.deathDate}`);
    if (person.deathPlace) lines.push(`2 PLAC ${person.deathPlace}`);
  }

  if (person.occupation) {
    lines.push(`1 OCCU ${person.occupation}`);
  }

  if (person.biography) {
    lines.push(`1 NOTE ${person.biography.replace(/\r?\n/g, ' ')}`);
  }

  if (Array.isArray(person.parentIds) && person.parentIds.length > 0) {
    const sorted = [...person.parentIds].sort().join('|');
    if (!familyPairs.has(sorted)) {
      familyPairs.set(sorted, {
        parents: [...person.parentIds].sort(),
        children: []
      });
    }
    familyPairs.get(sorted).children.push(person.id);
  }

  for (const spouseId of person.spouseIds || []) {
    const pairKey = [person.id, spouseId].sort().join('|');
    if (!familyPairs.has(pairKey)) {
      familyPairs.set(pairKey, {
        parents: [person.id, spouseId].sort(),
        children: []
      });
    }
  }
}

let famCounter = 1;
for (const fam of familyPairs.values()) {
  const famId = `@F${famCounter++}@`;
  lines.push(`0 ${famId} FAM`);
  for (const pid of fam.parents) {
    const parent = people.find((p) => p.id === pid);
    const ref = idMap.get(pid);
    if (!parent || !ref) continue;
    lines.push(`1 ${parent.gender === 'F' ? 'WIFE' : 'HUSB'} ${ref}`);
  }
  for (const cid of fam.children) {
    const ref = idMap.get(cid);
    if (ref) lines.push(`1 CHIL ${ref}`);
  }
}

lines.push('0 TRLR');

fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(outputPath, lines.join('\n') + '\n', 'utf8');
console.log(`Wygenerowano plik GEDCOM 5.5.1: ${outputPath} (${people.length} osób, ${familyPairs.size} rodzin).`);
