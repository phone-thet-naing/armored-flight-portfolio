// Headless smoke test: boots the built site, checks title screen, flight input, warp + proximity cards.
// Usage: npm run build && npm run smoke   (CHROME_PATH env var overrides the browser path)
import { preview } from 'vite';
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const OUT = new URL('./out/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const server = await preview({ preview: { port: 4173, strictPort: false } });
const url = server.resolvedUrls.local[0];
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const failures = [];
const check = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`); if (!cond) failures.push(msg); };

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__portfolio, { timeout: 30000 });
  await page.evaluate(() => window.__portfolio.stop());
  const stepN = (n, dt = 1 / 30) => page.evaluate((n, dt) => { for (let i = 0; i < n; i++) window.__portfolio.step(dt); window.__portfolio.render(); }, n, dt);
  await stepN(30);
  await page.screenshot({ path: OUT + '01-title.jpg', type: 'jpeg', quality: 85 });
  check(await page.$eval('#title-screen h1', (e) => e.textContent.length > 0), 'title screen shows name');

  await page.click('#start-btn');
  await stepN(10);
  check(await page.evaluate(() => window.__portfolio.state.mode === 'flight'), 'Initialize Flight enters flight mode');
  check(await page.evaluate(() => window.__portfolio.state.activeLandmarkId === 'about'), 'spawn shows About card');
  await new Promise((r) => setTimeout(r, 1000));
  await stepN(5);
  await page.screenshot({ path: OUT + '02-spawn.jpg', type: 'jpeg', quality: 85 });

  // Lift off, then fly forward with W held
  await page.keyboard.down('Space');
  await stepN(30);
  await page.keyboard.up('Space');
  const z0 = await page.evaluate(() => window.__portfolio.player.position.z);
  await page.keyboard.down('KeyW');
  await stepN(45);
  await page.screenshot({ path: OUT + '03-flying.jpg', type: 'jpeg', quality: 85 });
  await page.keyboard.up('KeyW');
  const z1 = await page.evaluate(() => window.__portfolio.player.position.z);
  check(z1 < z0 - 10, `W flies forward (dz=${(z1 - z0).toFixed(1)})`);

  // Boost
  await page.keyboard.down('KeyC');
  await page.keyboard.down('KeyW');
  await stepN(45);
  const sp = await page.evaluate(() => window.__portfolio.player.velocity.length());
  await page.screenshot({ path: OUT + '04-boost.jpg', type: 'jpeg', quality: 85 });
  await page.keyboard.up('KeyW');
  await page.keyboard.up('KeyC');
  check(sp > 40, `boost speed ${sp.toFixed(1)} m/s`);

  // Ascend more
  const y0 = await page.evaluate(() => window.__portfolio.player.position.y);
  await page.keyboard.down('Space');
  await stepN(30);
  await page.keyboard.up('Space');
  const y1 = await page.evaluate(() => window.__portfolio.player.position.y);
  check(y1 > y0 + 5, `Space ascends (dy=${(y1 - y0).toFixed(1)})`);

  const expect = { about: 'about', experience: 'exp-0', skills: 'skills', projects: 'proj-0', contact: 'contact' };
  for (const [section, id] of Object.entries(expect)) {
    await page.evaluate((s) => window.__portfolio.warpTo(s), section);
    await stepN(80, 1 / 10);
    await stepN(20, 1 / 30);
    const active = await page.evaluate(() => window.__portfolio.state.activeLandmarkId);
    check(active === id, `warp ${section} → active ${active}`);
    await new Promise((r) => setTimeout(r, 600));
    await page.screenshot({ path: OUT + `05-warp-${section}.jpg`, type: 'jpeg', quality: 85 });
  }

  // Read More modal pauses
  await page.click('#card [data-action="more"]');
  check(await page.evaluate(() => window.__portfolio.state.paused), 'Read More pauses simulation');
  await page.screenshot({ path: OUT + '06-modal.jpg', type: 'jpeg', quality: 85 });
  await page.keyboard.press('Escape');
  check(await page.evaluate(() => !window.__portfolio.state.paused), 'Esc resumes');

  check(errors.length === 0, `no console errors ${errors.length ? JSON.stringify(errors.slice(0, 5)) : ''}`);
} finally {
  await browser.close();
  server.httpServer.close();
}
console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nAll checks passed');
process.exit(failures.length ? 1 : 0);
