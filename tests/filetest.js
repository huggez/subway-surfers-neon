/* Verify the game also boots and runs from file:// (double-click on index.html) */
const path = require('path');
const { chromium } = require('playwright-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const fileUrl = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/').replace(/ /g, '%20').replace(/:/g, ':');
(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--mute-audio'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().split('\n')[0]); });
  await page.goto(fileUrl, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const boot = await page.evaluate(() => ({ state: SS.game.state, booted: !!window.__subwayBooted, bootErr: !document.getElementById('bootError').classList.contains('hidden'), name: SS.save.name, coins: SS.save.coins }));
  await page.click('#btnPlay');
  await page.waitForTimeout(1500);
  const run = await page.evaluate(() => ({ state: SS.game.state, score: Math.floor(SS.game.score), dist: Math.floor(SS.game.distance) }));
  await page.evaluate(() => { SS.save.coins = 777; SS.persist(); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const persist = await page.evaluate(() => ({ coins: SS.save.coins, tamper: SS.anti.violations.some(v => v.key === 'STORAGE_TAMPER'), state: SS.game.state }));
  console.log('FILE URL', fileUrl);
  console.log('BOOT', JSON.stringify(boot));
  console.log('RUN', JSON.stringify(run));
  console.log('PERSIST', JSON.stringify(persist));
  console.log('ERRORS', JSON.stringify(errs.slice(0, 5)));
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
