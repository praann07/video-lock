import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const base = 'http://127.0.0.1:8765';
const out = 'out'; mkdirSync(out, { recursive: true });
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-color-profile=srgb',
  '--remote-debugging-port=9333', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'vl-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let target;
for (let i = 0; i < 150 && !target; i++) { await sleep(200); try { target = (await (await fetch('http://127.0.0.1:9333/json/list')).json()).find(t => t.type === 'page'); } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); } });
const call = (method, params = {}) => new Promise(r => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = expression => call('Runtime.evaluate', { expression, awaitPromise: true });
async function shot(name, clip, scale = 1) {
  const r = await call('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
  writeFileSync(join(out, name), Buffer.from(r.data, 'base64'));
}
await call('Page.enable');
// Player scenes
await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
const scene = async (cap, sub, steps) => {
  await call('Page.navigate', { url: `${base}/shots/player.html` }); await sleep(1500);
  await run(`document.getElementById('cap').textContent = ${JSON.stringify(cap)}; document.getElementById('sub').textContent = ${JSON.stringify(sub)}; ${steps}`);
  await sleep(800);
};
await scene('Video players dim the picture', 'A dark shade and pop-ups cover what you came to watch.', '');
await shot('1-before.png');
await scene('Press Alt+V for a clear picture', 'The shade and pop-ups are gone. The controls still work.', 'lockOn()');
await shot('2-after.png');
await scene('Hide the progress line too', 'Your choice, in the toolbar popup.', 'lockOn(); hideLine()');
await shot('3-noline.png');
// Popup
const stub = `window.chrome = { tabs: { query: async () => [{ id: 1 }], sendMessage: async () => ({ on: true }) },
  storage: { sync: { get: async d => ({ ...d, showLine: false }), set: async () => {} } } };`;
await call('Page.addScriptToEvaluateOnNewDocument', { source: stub });
for (const mode of ['dark', 'light']) {
  await call('Emulation.setDeviceMetricsOverride', { width: 320, height: 600, deviceScaleFactor: 2, mobile: false });
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: mode }] });
  await call('Page.navigate', { url: `${base}/video-lock/popup.html` }); await sleep(1200);
  const h = (await run('document.body.getBoundingClientRect().height')).result.value;
  await shot(`popup-${mode}.png`, { x: 0, y: 0, width: 320, height: Math.ceil(h) });
}
ws.close(); chrome.kill(); process.exit(0);
