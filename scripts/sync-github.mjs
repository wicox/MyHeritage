#!/usr/bin/env node
import { execSync } from 'node:child_process';

const run = (cmd) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
};

try {
  run('node scripts/validate-tree.mjs');
  run('node scripts/export-gedcom.mjs');
  run('npm run lint');
  run('npm run build');

  const status = execSync('git status --porcelain').toString().trim();
  if (!status) {
    console.log('\nRepozytorium jest aktualne — brak nowych zmian do synchronizacji.');
    process.exit(0);
  }

  const timestamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
  run('git add data/family-tree.json exports/rodzina.ged .github/ scripts/ src/');
  run(`git commit -m "chore(genealogia): synchronizacja drzewa (${timestamp})"`);
  run('git push');
  console.log('\nSynchronizacja zakończona! Workflow .github/workflows/deploy.yml rozpoczął automatyczną kompilację.');
} catch (error) {
  console.error('\nSynchronizacja przerwana:', error.message);
  process.exit(1);
}
