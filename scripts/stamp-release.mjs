// Gives the web app a release number that installed apps compare against version.json.
// The number is a hash of the page, so it changes only when the page does.
// `wrangler deploy` runs this first (see wrangler.toml). `--check` only verifies.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const at = path => new URL('../' + path, import.meta.url);
const TAG = /<meta name="finance-release" content="([^"]*)">/;
const page = readFileSync(at('public/index.html'), 'utf8');
if (!TAG.test(page)) throw new Error('public/index.html has no finance-release tag, so apps cannot detect updates.');

const version = createHash('sha256').update(page.replace(TAG, '')).digest('hex').slice(0, 12);
const file = at('public/version.json');
const saved = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const stamped = page.replace(TAG, `<meta name="finance-release" content="${version}">`);
const current = saved.version === version && stamped === page && readFileSync(at('index.html'), 'utf8') === page;

if (process.argv.includes('--check')) {
  if (!current) {
    console.error('The release number is out of date. Run: node scripts/stamp-release.mjs');
    process.exit(1);
  }
} else if (!current) {
  writeFileSync(at('public/index.html'), stamped);
  writeFileSync(at('index.html'), stamped);
  const released = saved.version === version ? saved.released : new Date().toISOString();
  writeFileSync(file, JSON.stringify({ version, released }, null, 2) + '\n');
}
console.log('Household Finance release ' + version);
