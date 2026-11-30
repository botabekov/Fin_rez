import { readFileSync, writeFileSync } from 'node:fs';

const commit = process.argv[2];
if (!/^[a-f0-9]{40}$/.test(commit ?? '')) throw new Error('Pass the exact GitHub commit containing the application pages.');

const modules = ['access', 'auth-page', 'metrics', 'pilot-page', 'supabase', 'fifo', 'github-assets', 'admin', 'worker'];
const script = modules.map(module => readFileSync(new URL(`./${module}.mjs`, import.meta.url), 'utf8')
  .replace(/^import .* from '\.\/.+';\r?\n/gm, '')
  .replace(/^export (?!default)/gm, '')).join('\n')
  .replace('createGitHubAssets(env.FIN_REZ_ASSET_COMMIT)', `createGitHubAssets(${JSON.stringify(commit)})`);

writeFileSync(new URL('./deploy-app.mjs', import.meta.url), script);
