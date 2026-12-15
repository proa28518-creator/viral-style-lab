// Capture stills with headless Chromium on GitHub Actions (SwiftShader WebGL).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(HERE, u === '/' ? 'index.html' : u);
  if (!file.startsWith(HERE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const args = process.argv.slice(2);
const framesArg = args.find((a) => a.startsWith('--frames='));
const frames = framesArg ? framesArg.slice(9).split(',').map(Number) : [10, 40, 85];
const outDir = path.join(HERE, 'renders');
fs.mkdirSync(outDir, { recursive: true });

const candidates = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium'].filter(Boolean);
let executablePath = candidates.find((p) => fs.existsSync(p));
if (!executablePath) throw new Error('No Chromium/Chrome found: ' + candidates.join(', '));

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader',
         '--use-gl=angle', '--use-angle=swiftshader', '--disable-gpu-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[page]', m.text()); });
await page.goto(`http://127.0.0.1:${port}/index.html?frame=0`, { waitUntil: 'networkidle0', timeout: 60000 });
await page.waitForFunction(() => window.__ready === true, { timeout: 30000 });
await new Promise((r) => setTimeout(r, 600));

for (const f of frames) {
  const dataUrl = await page.evaluate((fr) => {
    window.__setFrame(fr);
    return document.querySelector('canvas').toDataURL('image/png');
  }, f);
  const dest = path.join(outDir, `still_${String(f).padStart(3, '0')}.png`);
  fs.writeFileSync(dest, Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log('wrote', dest, fs.statSync(dest).size, 'bytes');
}
await browser.close();
server.close();
