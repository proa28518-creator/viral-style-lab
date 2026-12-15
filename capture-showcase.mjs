import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url'; import puppeteer from 'puppeteer-core';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(HERE, u === '/' ? 'showcase.html' : u);
  if (!file.startsWith(HERE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const outDir = path.join(HERE, 'renders'); fs.mkdirSync(outDir, { recursive: true });
const exe = ['/usr/bin/google-chrome','/usr/bin/chromium-browser','/usr/bin/chromium',process.env.CHROME_PATH].find(p => p && fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: exe, headless: true,
  args: ['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-gpu-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('[page]', m.text()); });
for (const s of ['a','b','c']) {
  await page.goto(`http://127.0.0.1:${port}/showcase.html?style=${s}`, { waitUntil: 'networkidle0', timeout: 90000 });
  await page.waitForFunction(() => window.__ready === true, { timeout: 60000 });
  await new Promise(r => setTimeout(r, 400));
  const url = await page.evaluate(() => { window.__setFrame(40); return document.querySelector('canvas').toDataURL('image/png'); });
  const dest = path.join(outDir, `style_${s}.png`);
  fs.writeFileSync(dest, Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', dest, fs.statSync(dest).size);
}
await browser.close(); server.close();
