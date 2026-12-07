// Sprawdza zamkniętą kopertę w burgund.html: czy napisy i pieczęć nie nachodzą na siebie, na koronkę klapki
// ani nie wychodzą poza kopertę. Bez zależności: Chrome/Edge bez okna przez DevTools Protocol.
//
//   node design/mockups/tools/overlap-check.mjs              # plik burgund.html z dysku
//   node design/mockups/tools/overlap-check.mjs http://127.0.0.1:5500/design/mockups/burgund.html
//
// Dla każdego ekranu: stan zamknięty + klatki 200 / 400 / 600 ms otwierania (napisy z kryciem > 5 %).
// Pudełka tekstu = rzeczywisty atrament liter (canvas measureText wokół linii bazowej), pieczęć = zasięg wosku.
// Warunki: odstęp między każdą parą ≥ 8 px; wszystko ≥ 4 px od brzegów koperty; „Kochani / ANNA I TOMEK”
// wewnątrz trójkąta klapki ≥ 12 px od jej krawędzi; reszta napisów ≥ 44 px od krawędzi klapki (pas koronki).
// Ścieżkę do przeglądarki można podać w zmiennej CHROME. Kod wyjścia 1, gdy coś nie przechodzi.
import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const base = process.argv[2] || pathToFileURL(resolve(here, '../burgund.html')).href;
const VIEWPORTS = [[320, 568], [360, 640], [360, 740], [360, 780], [375, 667], [384, 740], [384, 832], [390, 844],
  [412, 891], [412, 915], [414, 896], [430, 932], [768, 1024], [1366, 768], [1920, 1080]];
const TIMES = [null, 200, 400, 600];
const MIN_GAP = 8, EDGE = 4, GREET_EDGE = 12, LACE = 44;

const browser = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((p) => existsSync(p));
if (!browser) { console.error('Nie znalazłem Chrome/Edge — podaj ścieżkę w zmiennej CHROME.'); process.exit(2); }
const port = 9800 + Math.floor(Math.random() * 150), profile = join(tmpdir(), 'overlap-check-' + port);
const proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl;
for (let i = 0; i < 100 && !wsUrl; i++) { try { wsUrl = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch {} if (!wsUrl) await sleep(150); }
const ws = new WebSocket(wsUrl); await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pending = new Map(), events = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id); } else events.forEach((f) => f(m)); });
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, (m) => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; };

// zbiera pudełka w stronie (współrzędne ekranu)
const COLLECT = `(() => {
  const G = window.__mock.G(), $ = (s) => document.querySelector(s), cv = document.createElement('canvas').getContext('2d');
  const opacity = (el) => { let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o; };
  function ink(name, el, straight) {
    const cs = getComputedStyle(el), keep = el.style.transform; if (straight) el.style.transform = 'none';   // „&” jest obrócone o 6° — mierzone prosto (+3 px zapasu)
    const r = document.createRange(); r.selectNodeContents(el); const rr = r.getBoundingClientRect(), lines = r.getClientRects().length;
    cv.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; cv.letterSpacing = cs.letterSpacing;
    const m = cv.measureText(el.textContent.trim()), baseY = rr.top + m.fontBoundingBoxAscent, pad = straight ? 3 : 0;
    if (straight) el.style.transform = keep;
    return { name, x0: rr.left - m.actualBoundingBoxLeft - pad, x1: rr.left + m.actualBoundingBoxRight + pad,
      y0: baseY - m.actualBoundingBoxAscent - pad, y1: baseY + m.actualBoundingBoxDescent + pad, o: opacity(el), lines };
  }
  const boxes = [ink('Kochani', $('#toText .s')), ink('ANNA I TOMEK', $('#toText .n')), ink('OTWÓRZ ZAPROSZENIE', $('#openBtn')),
    ink('LIST MIŁOSNY OD', $('#fromText .k')), ink('NATALIA', $('#fromText .nm:first-child')), ink('&', $('#fromText .amp'), true),
    ink('PIOTR', $('#fromText .nm:nth-child(3)')), ink('data', $('#fromText .d'))];
  const sw = $('#sWhole').getBoundingClientRect(), w = G.seal.wax;
  boxes.push({ name: 'pieczęć', seal: true, x0: sw.left + w[0] * sw.width, y0: sw.top + w[1] * sw.height, x1: sw.left + w[2] * sw.width, y1: sw.top + w[3] * sw.height, o: opacity($('#sWhole')) });
  const e = $('#eBack').getBoundingClientRect(), k = e.width / G.ew;
  return { boxes: boxes.filter((b) => b.o > 0.05), env: { x0: e.left, y0: e.top, x1: e.right, y1: e.bottom }, k, A: G.A, D: G.D, ew: G.ew, eh: G.eh };
})()`;

// geometria: odległość punktu od odcinka, strona trójkąta
const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const cross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const inTri = (p, [a, b, c]) => { const d1 = cross(a, b, p), d2 = cross(b, c, p), d3 = cross(c, a, p); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
const perimeter = (b) => { const pts = []; for (let x = b.x0; x <= b.x1; x += 3) pts.push([x, b.y0], [x, b.y1]); for (let y = b.y0; y <= b.y1; y += 3) pts.push([b.x0, y], [b.x1, y]); return pts; };

function check(d) {
  const bad = [], { env, k } = d, tip = [(env.x0 + env.x1) / 2, env.y0 + d.A * k], L = [env.x0, env.y0], R = [env.x1, env.y0];
  let minGap = Infinity;
  for (const b of d.boxes) {
    if (b.lines > 1) bad.push(`${b.name}: łamie się na ${b.lines} wiersze`);
    if (!b.seal && (b.x0 < env.x0 + EDGE || b.x1 > env.x1 - EDGE || b.y0 < env.y0 + EDGE || b.y1 > env.y1 - EDGE)) bad.push(`${b.name}: poza kopertą`);
    const greet = b.name === 'Kochani' || b.name === 'ANNA I TOMEK';
    for (const p of perimeter(b)) {
      const de = Math.min(segDist(p, L, tip), segDist(p, R, tip)), inside = inTri(p, [L, R, tip]);
      if (greet && (!inside || de < GREET_EDGE * k)) { bad.push(`${b.name}: przy krawędzi klapki (${de.toFixed(1)} px)`); break; }
      if (!greet && !b.seal && !inside && de < LACE * k) { bad.push(`${b.name}: na koronce (${de.toFixed(1)} px od krawędzi)`); break; }
    }
  }
  for (let i = 0; i < d.boxes.length; i++) for (let j = i + 1; j < d.boxes.length; j++) {
    const a = d.boxes[i], b = d.boxes[j], gap = Math.max(b.x0 - a.x1, a.x0 - b.x1, b.y0 - a.y1, a.y0 - b.y1);
    minGap = Math.min(minGap, gap);
    if (gap < MIN_GAP) bad.push(`${a.name} ↔ ${b.name}: odstęp ${gap.toFixed(1)} px`);
  }
  return { bad, minGap };
}

let failed = 0; const rows = [];
try {
  await send('Page.enable'); await send('Runtime.enable');
  for (const [w, h] of VIEWPORTS) {
    const mobile = w < 600, cells = [];
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile });
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    let info;
    for (const t of TIMES) {
      const done = new Promise((r) => { const f = (m) => { if (m.method === 'Page.loadEventFired') { events.splice(events.indexOf(f), 1); r(); } }; events.push(f); });
      await send('Page.navigate', { url: base + (t == null ? '' : `?motion=full&freeze=${t}`) }); await done;
      await evaluate('document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))');
      const d = await evaluate(COLLECT), r = check(d);
      if (t == null) info = d;
      cells.push(r.bad.length ? 'BŁĄD' : `ok ${r.minGap.toFixed(0)}`);
      if (r.bad.length) { failed++; console.log(`✗ ${w}×${h} ${t == null ? 'zamknięta' : t + ' ms'}:\n   ` + r.bad.join('\n   ')); }
    }
    rows.push(`| ${w}×${h} | ${info.ew}×${info.eh} (${(info.ew / info.eh).toFixed(2)}) | ${info.D} | ${cells.join(' | ')} |`);
  }
} finally { ws.close(); proc.kill(); await sleep(300); try { rmSync(profile, { recursive: true, force: true }); } catch {} }
console.log('\n| ekran | koperta (szer.×wys., proporcja) | pieczęć D | zamknięta | 200 ms | 400 ms | 600 ms |\n|---|---|---|---|---|---|---|\n' + rows.join('\n'));
console.log(`\n(liczba przy „ok” = najmniejszy odstęp między dwoma elementami w px; wymagane ≥ ${MIN_GAP})`);
console.log(failed ? `\nNIE PRZESZŁO: ${failed} przypadków` : '\nWszystko przeszło.');
process.exit(failed ? 1 : 0);
