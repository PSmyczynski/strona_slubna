// Test nachodzenia koperty (produkcja, src/envelope/): czy napisy i pieczęć nie nachodzą na siebie, na koronkę klapki
// ani nie wychodzą poza kopertę. Port design/mockups/tools/overlap-check.mjs. Bez zależności poza Vite (już w projekcie):
// Chrome/Edge bez okna przez DevTools Protocol; bez adresu sam uruchamia serwer deweloperski Vite.
//
//   npm run check:envelope                                 # serwer Vite uruchamiany przez skrypt
//   node tools/overlap-check.mjs http://127.0.0.1:5173/    # działający `npm run dev` (parametry podglądu tylko w DEV)
//
// Warianty: zaproszenie osobiste (?z=K7M2PQX, atrapa API), wejście ogólne, długie imiona (?greeting=…).
// Dla każdego ekranu: stan zamknięty + klatka 150 ms (nacisk na pieczęć). Od 180 ms cała koperta jedzie i maleje do kieszeni
// na stronie jedną wspólną transformacją — napisy nie ruszają się względem koperty, a progi w px nie pasują do pomniejszonej.
// Pudełka tekstu = rzeczywisty atrament liter (canvas measureText wokół linii bazowej), pieczęć = zasięg wosku.
// Na kopercie są tylko: powitanie (linia odręczna + wersaliki), pieczęć i „OTWÓRZ ZAPROSZENIE” (bez imion pary i daty).
// Warunki: odstęp między każdą parą ≥ 8 px; wszystko ≥ 4 px od brzegów koperty; napisy poza klapką i ≥ 44 px od jej
// krawędzi (pas koronki); napisy nie przecinają zagięć dolnej klapki (≥ 3 px od linii); bez łamania wierszy
// (wyjątek: bardzo długie imiona w powitaniu mogą świadomie zająć 2 wiersze).
// Ścieżkę do przeglądarki można podać w zmiennej CHROME. Kod wyjścia 1, gdy coś nie przechodzi. Node ≥ 22 (WebSocket).
import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
// telefony pionowo, tablet, komputer; do tego kwadrat ograniczony wysokością (telefon poziomo) i niskie okno laptopa
const VIEWPORTS = [[320, 568], [360, 640], [360, 740], [360, 780], [375, 667], [384, 740], [384, 832], [390, 844],
  [412, 891], [412, 915], [414, 896], [430, 932], [768, 1024], [1366, 768], [1920, 1080],
  [844, 390], [740, 360], [1366, 657], [1280, 600]];
const TIMES = [null, 150];
const ONLY = process.env.VARIANT;
const VARIANTS_ALL = [
  ['osobiste', 'z=K7M2PQX'],
  ['ogólne', ''],
  ['długie imiona', 'greeting=' + encodeURIComponent('Kochani Ciocia Basia i Wujek Zbyszek')],
];
const VARIANTS = ONLY ? VARIANTS_ALL.filter(([l]) => l.startsWith(ONLY)) : VARIANTS_ALL;
const MIN_GAP = 8, EDGE = 4, LACE = 44, SEAM = 3;

let server = null, base = process.argv[2];
if (!base) {
  const { createServer } = await import('vite');
  server = await createServer({ root: resolve(here, '..'), logLevel: 'error', server: { host: '127.0.0.1', port: 5290 } });
  await server.listen();
  base = server.resolvedUrls.local[0];
}
if (!base.endsWith('/')) base += '/';

const browser = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((p) => existsSync(p));
if (!browser) { console.error('Nie znalazłem Chrome/Edge — podaj ścieżkę w zmiennej CHROME.'); await server?.close(); process.exit(2); }
const port = 9800 + Math.floor(Math.random() * 150), profile = join(tmpdir(), 'overlap-check-' + port);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let proc = null, ws = null, seq = 0;
const pending = new Map(), events = [];
// Chrome i połączenie zakładane już wewnątrz try/finally (niżej) — błąd nigdy nie zostawia procesu ani profilu
async function connect() {
  proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  let wsUrl;
  for (let i = 0; i < 100 && !wsUrl; i++) { try { wsUrl = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch {} if (!wsUrl) await sleep(150); }
  if (!wsUrl) throw new Error('Chrome/Edge nie wystartował (brak DevTools Protocol)');
  ws = new WebSocket(wsUrl); await new Promise((r, rej) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', rej, { once: true }); });
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id); } else events.forEach((f) => f(m)); });
}
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, (m) => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; };

// czeka, aż koperta będzie w żądanym stanie (zamknięta / zatrzymana klatka), czcionki i obrazy gotowe.
// Bez zdjęć strony z loading="lazy" (sekcje pod pierwszym ekranem): pod kopertą nigdy się nie ładują,
// a decode() takiego obrazu czekałby w nieskończoność; kopertę i jej kartę tworzą wyłącznie obrazy ładowane od razu.
const WAIT = (want) => `new Promise((res, rej) => { const t0 = Date.now(); (function poll() {
  const e = window.__envelope; if (e && e.state() === '${want}')
    return document.fonts.ready.then(() => Promise.all([...document.images].filter((i) => i.loading !== 'lazy').map((i) => i.decode().catch(() => 0))))
      .then(() => requestAnimationFrame(() => requestAnimationFrame(res)));
  if (Date.now() - t0 > 10000) return rej('koperta nie osiągnęła stanu ${want}: ' + (e && e.state()));
  setTimeout(poll, 40); })(); })`;

// zbiera pudełka w stronie (współrzędne ekranu)
const COLLECT = `(() => {
  const env = window.__envelope, G = env.geometry(), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const cv = document.createElement('canvas').getContext('2d');
  const opacity = (el) => { let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o; };
  function ink(name, el, allowWrap) {
    if (!el || el.hidden || !el.textContent.trim()) return null;
    const cs = getComputedStyle(el);
    const r = document.createRange(); r.selectNodeContents(el); const rr = r.getBoundingClientRect();
    const lines = new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size;
    let text = el.textContent.trim(); if (cs.textTransform === 'uppercase') text = text.toLocaleUpperCase('pl');
    cv.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; cv.letterSpacing = cs.letterSpacing;
    const m = cv.measureText(text), baseY = rr.top + m.fontBoundingBoxAscent;
    // świadomie złamane powitanie: pudełko = obrys wierszy (zachowawczo — najszerszy wiersz na wysokości dolnego)
    if (lines > 1 && allowWrap) return { name, x0: rr.left, x1: rr.right, y0: rr.top, y1: rr.bottom, o: opacity(el), lines: 1, wrapped: lines };
    return { name, x0: rr.left - m.actualBoundingBoxLeft, x1: rr.left + m.actualBoundingBoxRight,
      y0: baseY - m.actualBoundingBoxAscent, y1: baseY + m.actualBoundingBoxDescent, o: opacity(el), lines };
  }
  const boxes = [ink('Kochani', $('.env-to__script')), ink('POWITANIE', $('.env-to__caps'), true),
    ink('OTWÓRZ ZAPROSZENIE', $('.env-hint'))].filter(Boolean);
  // na kopercie nie może być nic więcej (imiona pary, data, „List miłosny od” — usunięte decyzją pary)
  const extra = $$('.env-txt').map((n) => n.textContent.trim()).filter((t) => /List miłosny|Natalia|Piotr|20\d\d/i.test(t));
  const sw = $('.env-seal__whole').getBoundingClientRect(), w = env.seal.wax;
  boxes.push({ name: 'pieczęć', seal: true, x0: sw.left + w[0] * sw.width, y0: sw.top + w[1] * sw.height, x1: sw.left + w[2] * sw.width, y1: sw.top + w[3] * sw.height, o: opacity($('.env-seal__whole')) });
  const e = $('.env-back').getBoundingClientRect(), k = e.width / G.ew;
  const wrapped = boxes.find((b) => b.wrapped)?.wrapped || 1;
  return { boxes: boxes.filter((b) => b.o > 0.05), env: { x0: e.left, y0: e.top, x1: e.right, y1: e.bottom }, k, A: G.A, apex: G.apex, D: G.D, ew: G.ew, eh: G.eh, wrapped, extra,
    caps: getComputedStyle($('.env-to__caps')).fontSize };
})()`;

// geometria: odległość punktu od odcinka, strona trójkąta
const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const cross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const inTri = (p, [a, b, c]) => { const d1 = cross(a, b, p), d2 = cross(b, c, p), d3 = cross(c, a, p); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
const perimeter = (b) => { const pts = []; for (let x = b.x0; x <= b.x1; x += 3) pts.push([x, b.y0], [x, b.y1]); for (let y = b.y0; y <= b.y1; y += 3) pts.push([b.x0, y], [b.x1, y]); return pts; };

function check(d) {
  const bad = [], { env, k } = d, cx = (env.x0 + env.x1) / 2, tip = [cx, env.y0 + d.A * k], L = [env.x0, env.y0], R = [env.x1, env.y0];
  // zagięcia dolnej klapki: od dolnych rogów do czubka (pod pieczęcią)
  const apex = [cx, env.y0 + d.apex * k], BL = [env.x0, env.y1], BR = [env.x1, env.y1];
  let minGap = Infinity, minSeam = Infinity;
  if (d.extra.length) bad.push(`na kopercie zbędny tekst: ${d.extra.join(' / ')}`);
  for (const b of d.boxes) {
    if (b.lines > 1) bad.push(`${b.name}: łamie się na ${b.lines} wiersze`);
    if (!b.seal && (b.x0 < env.x0 + EDGE || b.x1 > env.x1 - EDGE || b.y0 < env.y0 + EDGE || b.y1 > env.y1 - EDGE)) bad.push(`${b.name}: poza kopertą`);
    if (b.seal) continue;
    const pts = perimeter(b), side = new Set();
    for (const p of pts) {
      if (inTri(p, [L, R, tip])) { bad.push(`${b.name}: na klapce`); break; }
      const de = Math.min(segDist(p, L, tip), segDist(p, R, tip));
      if (de < LACE * k) { bad.push(`${b.name}: na koronce (${de.toFixed(1)} px od krawędzi)`); break; }
    }
    let onSeam = false;
    for (const p of pts) {
      const ds = Math.min(segDist(p, BL, apex), segDist(p, BR, apex));
      minSeam = Math.min(minSeam, ds / k);
      side.add(inTri(p, [BL, BR, apex]));
      if (!onSeam && ds < SEAM * k) { bad.push(`${b.name}: na zagięciu dolnej klapki (${ds.toFixed(1)} px)`); onSeam = true; }
    }
    if (side.size > 1 && !onSeam) bad.push(`${b.name}: przecina zagięcie dolnej klapki`);
  }
  for (let i = 0; i < d.boxes.length; i++) for (let j = i + 1; j < d.boxes.length; j++) {
    const a = d.boxes[i], b = d.boxes[j], gap = Math.max(b.x0 - a.x1, a.x0 - b.x1, b.y0 - a.y1, a.y0 - b.y1);
    minGap = Math.min(minGap, gap);
    if (gap < MIN_GAP) bad.push(`${a.name} ↔ ${b.name}: odstęp ${gap.toFixed(1)} px`);
  }
  return { bad, minGap, minSeam };
}

let failed = 0; const rows = []; const t0 = Date.now();
try {
  await connect();
  await send('Page.enable'); await send('Runtime.enable');
  for (const [label, query] of VARIANTS) {
    for (const [w, h] of VIEWPORTS) {
      const mobile = w < 600, cells = [];
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile });
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
      let info;
      for (const t of TIMES) {
        const params = [query, t == null ? '' : `motion=full&freeze=${t}`].filter(Boolean).join('&');
        // Vite przy pierwszym wejściu potrafi przeładować stronę (optymalizacja zależności) — wtedy jeszcze raz
        let d;
        for (let attempt = 1; ; attempt++) {
          try {
            const done = new Promise((r) => { const f = (m) => { if (m.method === 'Page.loadEventFired') { events.splice(events.indexOf(f), 1); r(); } }; events.push(f); });
            await send('Page.navigate', { url: base + (params ? '?' + params : '') }); await done;
            await evaluate(WAIT(t == null ? 'closed' : 'frozen'));
            d = await evaluate(COLLECT);
            break;
          } catch (e) {
            if (attempt >= 3) throw e;
            await sleep(500);
          }
        }
        const r = check(d);
        if (t == null) info = d;
        cells.push(r.bad.length ? 'BŁĄD' : `ok ${r.minGap.toFixed(0)}/${r.minSeam.toFixed(0)}`);
        if (r.bad.length) { failed++; console.log(`✗ ${label} ${w}×${h} ${t == null ? 'zamknięta' : t + ' ms'}:\n   ` + r.bad.join('\n   ')); }
      }
      const extra = label === 'długie imiona' ? ` | ${info.caps}${info.wrapped > 1 ? `, ${info.wrapped} wiersze` : ''}` : '';
      rows.push(`| ${label} | ${w}×${h} | ${info.ew}×${info.eh} (${(info.ew / info.eh).toFixed(2)}) | ${info.D} | ${cells.join(' | ')} |${extra}`);
    }
  }
} finally {
  try { ws?.close(); } catch {}
  proc?.kill();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
  await server?.close();
}
console.log('\n| wariant | ekran | koperta (szer.×wys., proporcja) | pieczęć D | zamknięta | 200 ms | 400 ms | 600 ms |\n|---|---|---|---|---|---|---|---|\n' + rows.join('\n'));
console.log(`\n(„ok a/b”: a = najmniejszy odstęp między dwoma elementami w px, wymagane ≥ ${MIN_GAP}; b = najmniejsza odległość napisu od zagięcia dolnej klapki w px koperty, wymagane ≥ ${SEAM}; długie imiona: rozmiar wersalików powitania)`);
console.log(`czas: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
console.log(failed ? `\nNIE PRZESZŁO: ${failed} przypadków` : '\nWszystko przeszło.');
process.exit(failed ? 1 : 0);
