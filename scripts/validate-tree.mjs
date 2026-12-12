#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const targetPath = process.argv[2]
  ? path.resolve(process.cwd(), process.argv[2])
  : path.resolve(process.cwd(), 'data/family-tree.json');

if (!fs.existsSync(targetPath)) {
  console.error(`BŁĄD: Nie znaleziono pliku JSON: ${targetPath}`);
  process.exit(1);
}

let raw;
try {
  raw = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
} catch (err) {
  console.error(`BŁĄD PARSOWANIA JSON: ${err.message}`);
  process.exit(1);
}

const errors = [];
const warnings = [];

if (!raw.treeName || typeof raw.treeName !== 'string') {
  errors.push('Brak poprawnego pola "treeName".');
}

if (!Array.isArray(raw.people) || raw.people.length === 0) {
  errors.push('Tablica "people" musi zawierać co najmniej jedną osobę.');
}

const peopleMap = new Map();
for (const person of raw.people || []) {
  if (!person.id) {
    errors.push('Wykryto osobę bez identyfikatora "id".');
    continue;
  }
  if (peopleMap.has(person.id)) {
    errors.push(`Duplikat identyfikatora osoby: ${person.id}`);
  }
  peopleMap.set(person.id, person);
  if (!person.firstName || !person.lastName) {
    errors.push(`Osoba ${person.id} nie ma pełnego imienia lub nazwiska.`);
  }
  if (person.gender !== 'M' && person.gender !== 'F') {
    errors.push(`Osoba ${person.id} ma nieprawidłową płeć "${person.gender}".`);
  }
}

const extractYear = (d) => {
  if (!d) return null;
  const m = String(d).match(/^(\d{4})/);
  return m ? Number(m[1]) : null;
};

for (const person of raw.people || []) {
  const birthYear = extractYear(person.birthDate);
  const deathYear = extractYear(person.deathDate);

  if (birthYear && deathYear && deathYear < birthYear) {
    errors.push(
      `Błąd chronologii dla ${person.firstName} ${person.lastName}: rok zgonu (${deathYear}) wcześniejszy niż rok urodzenia (${birthYear}).`
    );
  }

  for (const pid of person.parentIds || []) {
    if (!peopleMap.has(pid)) {
      errors.push(`Osoba ${person.id} wskazuje na nieistniejącego rodzica: ${pid}`);
    } else if (pid === person.id) {
      errors.push(`Osoba ${person.id} nie może być własnym rodzicem.`);
    } else {
      const parent = peopleMap.get(pid);
      const pBirth = extractYear(parent.birthDate);
      if (pBirth && birthYear && birthYear - pBirth < 12) {
        warnings.push(
          `Ostrzeżenie wiekowe: ${person.firstName} ${person.lastName} (${birthYear}) vs rodzic ${parent.firstName} (${pBirth}).`
        );
      }
    }
  }

  for (const sid of person.spouseIds || []) {
    if (!peopleMap.has(sid)) {
      errors.push(`Osoba ${person.id} wskazuje na nieistniejącego małżonka: ${sid}`);
    }
  }
}

console.log('=== Walidacja Drzewa Genealogicznego (MyHeritage PL) ===');
console.log(`Plik: ${targetPath}`);
console.log(`Drzewo: ${raw.treeName}`);
console.log(`Liczba osób: ${raw.people?.length ?? 0}`);
console.log(`Liczba załączonych aktów: ${raw.attachedRecords?.length ?? 0}`);

if (warnings.length > 0) {
  console.log('\nOstrzeżenia:');
  warnings.forEach((w) => console.log(`  - ${w}`));
}

if (errors.length > 0) {
  console.error('\nWykryto błędy spójności:');
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}

console.log('\nSUKCES: Wszystkie relacje, daty i identyfikatory JSON są spójne.');
