// Serves the current page as release A, then a changed copy as release B after POST /test/publish.
// Run: node tests/update-server.mjs [port]
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, readFileSync } from 'node:fs';
import { extname, normalize } from 'node:path';

const root = new URL('../public/', import.meta.url);
const TAG = /(<meta name="finance-release" content=")[^"]*/;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const pageA = readFileSync(new URL('index.html', root), 'utf8');
const releaseA = JSON.parse(readFileSync(new URL('version.json', root)));
const changed = pageA.replace('<title>Household Finance Dashboard</title>', '<title>Household Finance Dashboard, release B</title>');
const versionB = createHash('sha256').update(changed).digest('hex').slice(0, 12);
const pageB = changed.replace(TAG, '$1' + versionB);
let published = false;

createServer((req, res) => {
  const send = (code, type, body) => {
    // The same caching rule Cloudflare applies to static files.
    res.writeHead(code, { 'content-type': type, 'cache-control': 'public, max-age=0, must-revalidate' });
    res.end(body);
  };
  const path = normalize(new URL(req.url, 'http://x').pathname);
  if (req.method === 'POST' && path === '/test/publish') { published = true; return send(200, 'text/plain', versionB); }
  if (path === '/' || path === '/index.html') return send(200, 'text/html; charset=utf-8', published ? pageB : pageA);
  if (path === '/version.json') return send(200, 'application/json', JSON.stringify(published ? { version: versionB, released: new Date().toISOString() } : releaseA));
  readFile(new URL('.' + path, root), (err, data) => err ? send(404, 'text/plain', 'Not found') : send(200, TYPES[extname(path)] || 'application/octet-stream', data));
}).listen(Number(process.argv[2] || 8788), () => console.log('ready'));
