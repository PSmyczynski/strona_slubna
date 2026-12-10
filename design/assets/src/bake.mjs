// Wypala zasoby makiety (pieczęć, połówki, okruchy, koronka klapki) do design/assets/.
// Bez zależności: uruchamia Chrome/Edge bez okna i rozmawia z nim przez DevTools Protocol.
//
//   node design/assets/src/bake.mjs                 # domyślnie N & P
//   node design/assets/src/bake.mjs "l=A&r=B&seed=3" # inne inicjały / inny kształt wosku
//
// Ścieżkę do przeglądarki można podać w zmiennej CHROME.
import { spawn } from 'node:child_process';
import { writeFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '..');
const query = process.argv[2] ? '?' + process.argv[2].replace(/^\?/, '') : '';
const candidates = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'
].filter(Boolean);
const browser = candidates.find((p) => existsSync(p));
if (!browser) { console.error('Nie znalazłem Chrome/Edge — podaj ścieżkę w zmiennej CHROME.'); process.exit(1); }

const port = 9400 + Math.floor(Math.random() * 400);
const profile = join(tmpdir(), 'seal-bake-' + port);
const proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--force-color-profile=srgb', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let wsUrl;
for (let i = 0; i < 100 && !wsUrl; i++) {
  try { wsUrl = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch {}
  if (!wsUrl) await sleep(150);
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pending = new Map(); const events = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id); } else events.forEach((f) => f(m)); });
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, (m) => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id, method, params })); });
const loaded = () => new Promise((r) => { const f = (m) => { if (m.method === 'Page.loadEventFired') { events.splice(events.indexOf(f), 1); r(); } }; events.push(f); });

async function bake(page, globalName) {
  const done = loaded();
  await send('Page.navigate', { url: pathToFileURL(join(here, page)).href + query });
  await done;
  const expr = `new Promise((res, rej) => { const t = setInterval(() => { if (window.${globalName}) { clearInterval(t); res(window.${globalName}.files); } if (window.${globalName}Error) { clearInterval(t); rej(window.${globalName}Error); } }, 200); })`;
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(page + ': ' + JSON.stringify(r.exceptionDetails.exception?.value || r.exceptionDetails.text));
  for (const [name, url] of Object.entries(r.result.value)) {
    const buf = Buffer.from(url.split(',')[1], 'base64');
    writeFileSync(join(outDir, name), buf);
    console.log('zapisano', join('design/assets', name), (buf.length / 1024).toFixed(0) + ' KB');
  }
}

try {
  await send('Page.enable');
  await bake('seal-generator.html', '__seal');
  await bake('lace-generator.html', '__lace');
} finally {
  ws.close(); proc.kill(); await sleep(400);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
