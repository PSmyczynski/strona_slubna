// Obraz podglądu linku i ikony strony (zrzuty z Chrome/Edge bez okna przez DevTools Protocol, jak overlap-check.mjs):
//   public/og.jpg                1200×630 — zamknięta koperta z wejścia ogólnego (bez przycisku „Pomiń”);
//                                pokazuje się w Messengerze, WhatsAppie, SMS-ie i na Facebooku po wklejeniu linku
//   public/favicon-48.png        48×48   — pieczęć na oliwkowym tle (karta przeglądarki)
//   public/apple-touch-icon.png  180×180 — to samo, większe (skrót na ekranie głównym iPhone’a)
//
//   npm run make:share                                  # serwer Vite uruchamiany przez skrypt
//   node tools/make-share-images.mjs http://127.0.0.1:5173/
//
// Uruchomcie ponownie po zmianie koperty, pieczęci albo tła. Ścieżkę do przeglądarki można podać w zmiennej CHROME.
import { spawn } from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, '..', 'public');

let server = null, base = process.argv[2];
if (!base) {
  const { createServer } = await import('vite');
  server = await createServer({ root: resolve(here, '..'), logLevel: 'error', server: { host: '127.0.0.1', port: 5291 } });
  await server.listen();
  base = server.resolvedUrls.local[0];
}
if (!base.endsWith('/')) base += '/';

const browser = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((p) => existsSync(p));
if (!browser) { console.error('Nie znalazłem Chrome/Edge — podaj ścieżkę w zmiennej CHROME.'); await server?.close(); process.exit(2); }
const port = 9950 + Math.floor(Math.random() * 40), profile = join(tmpdir(), 'share-images-' + port);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let proc = null, ws = null, seq = 0;
const pending = new Map(), events = [];

async function connect() {
  proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  let wsUrl;
  for (let i = 0; i < 100 && !wsUrl; i++) { try { wsUrl = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch {} if (!wsUrl) await sleep(150); }
  if (!wsUrl) throw new Error('Chrome/Edge nie wystartował (brak DevTools Protocol)');
  ws = new WebSocket(wsUrl); await new Promise((r, rej) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', rej, { once: true }); });
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id); } else events.forEach((f) => f(m)); });
}
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, (m) => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; };
const navigate = async (url) => {
  const done = new Promise((r) => { const f = (m) => { if (m.method === 'Page.loadEventFired') { events.splice(events.indexOf(f), 1); r(); } }; events.push(f); });
  await send('Page.navigate', { url }); await done;
};
const shot = async (file, format, w, h) => {
  const { data } = await send('Page.captureScreenshot', { format, ...(format === 'jpeg' ? { quality: 86 } : {}), clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
  writeFileSync(join(out, file), Buffer.from(data, 'base64'));
  console.log(`✓ public/${file} (${w}×${h})`);
};

// zamknięta koperta, czcionki i obrazy (poza leniwymi pod kopertą) gotowe — jak w overlap-check.mjs
const ENVELOPE_READY = `new Promise((res, rej) => { const t0 = Date.now(); (function poll() {
  const e = window.__envelope; if (e && e.state() === 'closed')
    return document.fonts.ready.then(() => Promise.all([...document.images].filter((i) => i.loading !== 'lazy').map((i) => i.decode().catch(() => 0))))
      .then(() => requestAnimationFrame(() => requestAnimationFrame(res)));
  if (Date.now() - t0 > 10000) return rej('koperta się nie pokazała: ' + (e && e.state()));
  setTimeout(poll, 40); })(); })`;

// ikona: pieczęć (seal.webp ma tylko kilka % marginesu) na oliwkowym tle z tokenów strony
const ICON_PAGE = (size) => `(() => {
  document.documentElement.innerHTML = '<head><style>html,body{margin:0;background:#2B2D1E}' +
    '.i{width:${size}px;height:${size}px;background:radial-gradient(70% 70% at 45% 40%,#7d8058,#676a45 55%,#4a4d31);' +
    'display:grid;place-items:center;overflow:hidden}.i img{width:${Math.round(size * 0.94)}px;height:auto;display:block}</style></head>' +
    '<body><div class="i"><img src="${base}img/envelope/seal.webp" alt=""></div></body>';
  return document.querySelector('img').decode().then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
})()`;

try {
  await connect();
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  for (let attempt = 1; ; attempt++) {
    try { await navigate(base); await evaluate(ENVELOPE_READY); break; }
    catch (e) { if (attempt >= 3) throw e; await sleep(500); } // Vite przy pierwszym wejściu potrafi przeładować stronę
  }
  // bez „Pomiń” i bez zarezerwowanego miejsca na pasek przewijania (scrollbar-gutter: stable z base.css)
  await evaluate(`document.querySelectorAll('.env-skip').forEach((b) => b.style.visibility = 'hidden'); document.documentElement.style.scrollbarGutter = 'auto'`);
  await shot('og.jpg', 'jpeg', 1200, 630);

  for (const [file, size] of [['apple-touch-icon.png', 180], ['favicon-48.png', 48]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: size, height: size, deviceScaleFactor: 1, mobile: false });
    await navigate(`${base}robots.txt`); // ta sama domena co obrazy, bez skryptów strony
    await evaluate(ICON_PAGE(size));
    await shot(file, 'png', size, size);
  }
} finally {
  try { ws?.close(); } catch {}
  proc?.kill();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
  await server?.close();
}
