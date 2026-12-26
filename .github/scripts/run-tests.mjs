// Opens tests.html in headless Chrome and prints the results. No dependencies:
// it talks to Chrome over the DevTools protocol with Node's built-in WebSocket.
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2] || 'http://127.0.0.1:8765/tests.html';
const chrome = spawn(process.env.CHROME || 'google-chrome', [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=1280,900',
  '--remote-debugging-port=9333', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'vl-'))}`, 'about:blank',
], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try { target = (await (await fetch('http://127.0.0.1:9333/json/list')).json()).find(t => t.type === 'page'); } catch {}
}
if (!target) { console.error('Chrome did not start'); chrome.kill(); process.exit(1); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0;
const pending = new Map();
ws.addEventListener('message', e => {
  const msg = JSON.parse(e.data);
  if (pending.has(msg.id)) { pending.get(msg.id)(msg.result); pending.delete(msg.id); }
});
const call = (method, params = {}) => new Promise(r => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });

await call('Page.navigate', { url });
let results;
for (let i = 0; i < 120 && !results; i++) {
  await sleep(500);
  results = (await call('Runtime.evaluate', { expression: 'window.results', returnByValue: true }))?.result?.value;
}
ws.close();
chrome.kill();
if (!results) { console.error('Tests did not finish in 60 seconds'); process.exit(1); }
console.log(results);
process.exit(/^FAIL/m.test(results) ? 1 : 0);
