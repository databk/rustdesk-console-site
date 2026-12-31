import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { compatible } from './releases.mjs';
const result = spawnSync(process.execPath, ['scripts/releases.mjs'], { stdio: 'inherit' });
if (result.status !== 0) {
  const { backend, web, pair } = JSON.parse(readFileSync('src/data/releases.json', 'utf8'));
  if (!backend.assets.length || !web.assets.length || pair !== compatible(backend, web))
    throw Error('No valid local release snapshot');
  console.warn('Release refresh failed. Using saved releases:', backend.tag, web.tag);
}
