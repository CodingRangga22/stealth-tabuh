// Renders the game's own screenshot scenes in headless Chrome over the DevTools protocol (Node stdlib only).
//   node tools/shoot.mjs shots                 -> screenshots/*.jpg from shots.json (1280x800 JPEG, <= 215 KB, for dossier headroom)
//   node tools/shoot.mjs page "<query>" <out>  -> one ad-hoc frame of game/index.html<query> (PNG or JPEG by extension)
//   node tools/shoot.mjs sheet <out.png>       -> judge-style contact sheet (cover 768x480 + small row)
//   node tools/shoot.mjs small <out.png>       -> every screenshot at 300 px wide, stacked
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.css': 'text/css' };

function serve() {
  return new Promise((ok) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url, 'http://x');
      let file = resolve(join(root, decodeURIComponent(url.pathname)));
      if (!file.startsWith(root + sep)) return res.writeHead(403).end();
      if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
      if (!existsSync(file)) return res.writeHead(404).end();
      res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => ok(server));
  });
}

async function launch() {
  const port = 9300 + Math.floor((process.pid % 500));
  const profile = join(tmpdir(), `tabuh-chrome-${process.pid}`);
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--window-size=1280,800', '--hide-scrollbars', '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 100; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return { proc, ws: page.webSocketDebuggerUrl };
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  proc.kill();
  throw new Error('chrome did not start');
}

function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const waiting = new Map();
  const logs = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && waiting.has(msg.id)) {
      waiting.get(msg.id)(msg);
      waiting.delete(msg.id);
    } else if (msg.method === 'Runtime.exceptionThrown') logs.push(`EXCEPTION ${msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text}`);
    else if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) logs.push(`console.${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description).join(' ')}`);
  };
  const send = (method, params = {}) => new Promise((ok, fail) => {
    id += 1;
    waiting.set(id, (msg) => (msg.error ? fail(new Error(`${method}: ${msg.error.message}`)) : ok(msg.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  return new Promise((ok) => {
    ws.onopen = () => ok({ send, logs, close: () => ws.close() });
  });
}

async function capture(page, url, width, height, format, quality, maxBytes) {
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await page.send('Page.navigate', { url });
  const started = Date.now();
  for (;;) {
    const r = await page.send('Runtime.evaluate', { expression: 'window.__shotReady === true ? (window.__shotNote || "ready") : ""', returnByValue: true });
    if (r.result.value) {
      if (r.result.value !== 'ready') console.log(`  note: ${r.result.value}`);
      break;
    }
    if (Date.now() - started > 60000) throw new Error(`timed out: ${url}`);
    await new Promise((r2) => setTimeout(r2, 100));
  }
  // Label hygiene: the game lays out map labels so none overlaps another; a shot that still has an overlap fails.
  const lr = await page.send('Runtime.evaluate', { expression: 'JSON.stringify(window.__labelReport)', returnByValue: true });
  const report = lr.result.value ? JSON.parse(lr.result.value) : null;
  if (report) {
    console.log(`  labels: ${report.shown} shown, ${report.dropped} dropped, ${report.overlaps} overlapping`);
    if (report.overlaps > 0) throw new Error(`label overlap (${(report.clashes ?? []).join(", ")}) in ${url}`);
    console.log(`  names: furthest ${report.maxNameNudge ?? 0} px from their actor`);
    if ((report.maxNameNudge ?? 0) > 24) throw new Error(`name label more than 24 px from its actor in ${url}`);
    console.log(`  actors cut by the frame edge: ${report.actorsCut ?? 0}`);
    if (report.actorsCut > 0) throw new Error(`actor cut by the frame edge in ${url}`);
    console.log(`  actors on cover: ${report.actorsOnCover ?? 0} ${(report.onCoverNames ?? []).join(" ")}`);
    if (report.actorsOnCover > 0) throw new Error(`actor standing on cover in ${url}`);
    console.log(`  panel overlaps: ${report.hudOverlaps ?? 0}`);
    if (report.hudOverlaps > 0) throw new Error(`panel overlap in ${url}`);
  }
  let q = quality;
  for (;;) {
    const shot = await page.send('Page.captureScreenshot', { format, ...(format === 'jpeg' ? { quality: q } : {}), clip: { x: 0, y: 0, width, height, scale: 1 } });
    const bytes = Buffer.from(shot.data, 'base64');
    if (!maxBytes || bytes.length <= maxBytes || q <= 50) return { bytes, quality: q };
    q -= 4;
  }
}

async function main() {
  const [mode, a, b] = process.argv.slice(2);
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const chrome = await launch();
  const page = await cdp(chrome.ws);
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  try {
    if (mode === 'shots') {
      const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
      mkdirSync(join(root, 'screenshots'), { recursive: true });
      for (const f of readdirSync(join(root, 'screenshots'))) if (!shots.some((s) => s.name === f)) console.log(`  (stale file in screenshots/: ${f})`);
      for (const s of shots) {
        const t0 = Date.now();
        const { bytes, quality } = await capture(page, `${base}/game/index.html${s.query}`, 1280, 800, 'jpeg', 88, 215000);
        writeFileSync(join(root, 'screenshots', s.name), bytes);
        console.log(`${s.name}: ${bytes.length} bytes, q${quality}, ${Date.now() - t0}ms`);
      }
    } else if (mode === 'page') {
      const fmt = b.endsWith('.png') ? 'png' : 'jpeg';
      const { bytes } = await capture(page, `${base}/game/index.html${a}`, 1280, 800, fmt, 90, 0);
      writeFileSync(b, bytes);
      console.log(`${b}: ${bytes.length} bytes`);
    } else if (mode === 'sheet' || mode === 'small') {
      const names = readdirSync(join(root, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
      const q = encodeURIComponent(JSON.stringify(names));
      const size = mode === 'sheet' ? [768, 480 + 200] : [300, names.length * 196];
      const { bytes } = await capture(page, `${base}/tools/contact.html?mode=${mode}&files=${q}`, size[0], size[1], 'png', 0, 0);
      writeFileSync(a, bytes);
      console.log(`${a}: ${bytes.length} bytes`);
    } else throw new Error('usage: shots | page <query> <out> | sheet <out.png> | small <out.png>');
    if (page.logs.length) console.log(page.logs.join('\n'));
  } finally {
    page.close();
    chrome.proc.kill();
    server.close();
  }
}

await main();
