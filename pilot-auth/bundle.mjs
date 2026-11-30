import { readFileSync, writeFileSync } from 'node:fs';

const modules = ['access', 'auth-page', 'metrics', 'pilot-page', 'supabase', 'worker'];
const script = modules.map(module => readFileSync(new URL('./' + module + '.mjs', import.meta.url), 'utf8')
  .replace(/^import .* from '\.\/.+';\r?\n/gm, '')
  .replace(/^export (?!default)/gm, '')).join('\n');

writeFileSync(new URL('../fin-rez-pilot-worker.mjs', import.meta.url), script);
