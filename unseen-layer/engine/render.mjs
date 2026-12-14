// Unseen Layer renderer: loads engine/index.html in headless Chromium and captures frames deterministically.
//   node engine/render.mjs <episode-slug> <production-dir> stills 0.5,3,7.2 <out_dir>
//   node engine/render.mjs <episode-slug> <production-dir> video <out.mp4> [fps=30] [from] [to]
// Serves the repo root on loopback so the page can load three.js and fonts from kit/.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }                       // global (cloud image)
catch { ({ chromium } = require('../../kit/node_modules/playwright')); } // kit copy

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [ep, prodArg, mode, a, b, c, d] = process.argv.slice(2);
const prod = path.relative(ROOT, path.resolve(prodArg));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let p;
  try { p = path.resolve(ROOT, '.' + path.posix.normalize('/' + decodeURIComponent(req.url.split('?')[0]))); } catch { res.writeHead(400); res.end(); return; }
  if (p.includes('\0') || !p.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.readFile(p, (e, buf) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); res.end(buf); });
}).listen(0, '127.0.0.1');
await new Promise(r => server.listening ? r() : server.once('listening', r));
const port = server.address().port;

let exe;
try { exe = execSync('ls -d /opt/pw-browsers/chromium-*/chrome-linux*/chrome 2>/dev/null | sort -V | tail -1').toString().trim() || undefined; } catch {}
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
let pageErrors = 0;
page.on('console', m => { if (m.type() === 'error') { pageErrors++; console.log('[page]', m.text()); } });
page.on('pageerror', e => { pageErrors++; console.log('[pageerror]', e.message); });
await page.goto(`http://127.0.0.1:${port}/unseen-layer/engine/index.html?ep=${encodeURIComponent(ep)}&prod=${encodeURIComponent(prod)}`);
await page.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
const shot = () => page.screenshot({ type: 'png' });

if (mode === 'stills') {
  fs.mkdirSync(b, { recursive: true });
  for (const t of a.split(',').map(Number)) {
    await page.evaluate(t => window.renderAt(t), t);
    fs.writeFileSync(path.join(b, `t_${t.toFixed(2).padStart(6, '0')}.png`), await shot());
  }
  console.log(`stills: ${a.split(',').length} -> ${b}`);
} else {
  const fps = Number(b || 30), dur = await page.evaluate(() => window.DURATION);
  const from = Number(c || 0), to = Math.min(Number(d || dur), dur);
  const n0 = Math.round(from * fps), n1 = Math.round(to * fps);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(fps), a], { stdio: ['pipe', 'inherit', 'inherit'] });
  const T0 = Date.now();
  for (let n = n0; n < n1; n++) {
    await page.evaluate(t => window.renderAt(t), n / fps);
    const buf = await shot();
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if ((n - n0) % 90 === 0) console.log(`frame ${n}/${n1}  ${((Date.now() - T0) / (n - n0 + 1)).toFixed(0)} ms/frame`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  console.log(`video: ${n1 - n0} frames in ${((Date.now() - T0) / 1000).toFixed(0)} s -> ${a}`);
}
console.log(`page errors: ${pageErrors}`);
await browser.close();
server.close();
process.exit(pageErrors ? 2 : 0);
