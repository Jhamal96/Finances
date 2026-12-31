// Installs the built APK on a connected emulator, publishes a new release, and updates from inside the app.
// Needs: an emulator, and an APK built with -PfinanceTestUrl=http://localhost:8788/
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const APP = 'org.ajdapp.householdfinance.updatetest';
const ACTIVITY = APP + '/org.ajdapp.householdfinance.MainActivity';
const URL_ = 'http://localhost:8788/';
const sleep = ms => new Promise(done => setTimeout(done, ms));
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 5e7 }).trim();
mkdirSync('update-test', { recursive: true });
const shot = name => writeFileSync(`update-test/${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 5e7 }));

// A debug build exposes its WebView to developer tools, so read the page there.
async function run(expression) {
  const pid = adb('shell', 'pidof', APP);
  adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + pid);
  const pages = await (await fetch('http://127.0.0.1:9333/json')).json();
  const target = pages.find(page => page.url.startsWith(URL_));
  if (!target) throw new Error('The app has not opened the page yet');
  const socket = new WebSocket(target.webSocketDebuggerUrl.replace(/\/\/[^/]*/, '//127.0.0.1:9333'));
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  try {
    return await new Promise((done, fail) => {
      const timer = setTimeout(() => fail(new Error('No answer from the page')), 8000);
      socket.onmessage = event => {
        clearTimeout(timer);
        const { result } = JSON.parse(event.data);
        if (result?.exceptionDetails) fail(new Error(JSON.stringify(result.exceptionDetails)));
        else done(result.result.value);
      };
      socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true } }));
    });
  } finally { socket.close(); }
}
async function until(what, expression, seconds = 60) {
  let last;
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(1000)) {
    try { last = await run(expression); if (last) return last; } catch (err) { last = err.message; }
  }
  shot('failure');
  throw new Error(`Timed out: ${what}. Last answer: ${last}`);
}
const RELEASE = `document.querySelector('meta[name="finance-release"]')?.content`;
const PROMPT = `!!document.getElementById('financeUpdate') && !document.getElementById('financeUpdate').hidden`;

const server = spawn('node', ['tests/update-server.mjs', '8788'], { stdio: 'inherit' });
try {
  await sleep(1000);
  adb('reverse', 'tcp:8788', 'tcp:8788');
  adb('install', '-r', process.argv[2]);
  adb('shell', 'am', 'start', '-n', ACTIVITY);
  const before = await until('first launch', RELEASE);
  await sleep(6000);
  assert.equal(await run(PROMPT), false, 'prompted without a new release');
  await run(`localStorage.setItem('update_test_entry','kept')`);
  shot('1-before');
  const installed = adb('shell', 'dumpsys', 'package', APP).match(/lastUpdateTime=.*/)[0];

  adb('shell', 'input', 'keyevent', 'KEYCODE_HOME');
  const next = await (await fetch(URL_ + 'test/publish', { method: 'POST' })).text();
  assert.notEqual(next, before);
  await sleep(61000); // The app checks at most once a minute.
  adb('shell', 'am', 'start', '-n', ACTIVITY);
  await until('update prompt after returning to the app', PROMPT);
  assert.equal(await run(RELEASE), before, 'reloaded without being asked');
  await sleep(1000);
  shot('2-prompt');

  // Tap the real button on the screen.
  const point = JSON.parse(await run(`(()=>{const b=document.getElementById('financeUpdateNow').getBoundingClientRect();
    return JSON.stringify({x:(b.x+b.width/2)*devicePixelRatio,y:(b.y+b.height/2)*devicePixelRatio})})()`));
  const layout = adb('exec-out', 'uiautomator', 'dump', '/dev/tty').match(/class="android\.webkit\.WebView"[^>]*bounds="\[(\d+),(\d+)\]/);
  assert(layout, 'WebView not found on screen');
  adb('shell', 'input', 'tap', String(Math.round(point.x + +layout[1])), String(Math.round(point.y + +layout[2])));
  await until('new release on screen', `${RELEASE} === ${JSON.stringify(next)}`);
  assert.match(await run('document.title'), /release B/);
  assert.equal(await run(`localStorage.getItem('update_test_entry')`), 'kept');
  await sleep(6000);
  assert.equal(await run(PROMPT), false, 'prompted again after updating');
  shot('3-after');
  assert.equal(adb('shell', 'dumpsys', 'package', APP).match(/lastUpdateTime=.*/)[0], installed, 'the APK was reinstalled');

  adb('shell', 'am', 'force-stop', APP);
  adb('shell', 'am', 'start', '-n', ACTIVITY);
  await until('new release after a restart', `${RELEASE} === ${JSON.stringify(next)}`);
  console.log(`Updated ${before} to ${next} in the installed APK. Entry kept, no reinstall.`);
} finally { server.kill(); }
