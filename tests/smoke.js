/* Basic smoke test: load, menu, start run, steer, crash, gameover, shop, cheat-bait ban. */
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright-core');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL = process.env.GAME_URL || 'http://127.0.0.1:8765/';
const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  const seen = new Set();
  page.on('pageerror', e => { if (!seen.has(e.message)) { seen.add(e.message); errors.push('PAGEERROR: ' + e.message); console.log('PAGEERROR:', e.message); } });
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const key = m.text().split('\n')[0];
    if (!seen.has(key)) { seen.add(key); errors.push('CONSOLE: ' + m.text()); console.log('CONSOLE ERROR:', m.text()); }
  });

  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(SHOTS, '01-menu.png') });
  const info = await page.evaluate(() => ({
    state: SS.game.state, antiState: SS.anti.state, susp: SS.anti.suspicion, booted: !!window.__subwayBooted,
    save: { coins: SS.save.coins, char: SS.save.char, owned: SS.save.ownedChars, missions: SS.save.missions.length },
    bootErr: !document.getElementById('bootError').classList.contains('hidden') ? document.getElementById('bootError').textContent : null
  }));
  console.log('BOOT', JSON.stringify(info));

  // start run
  await page.click('#btnPlay');
  await page.waitForTimeout(1300);
  console.log('RUN', JSON.stringify(await page.evaluate(() => ({ state: SS.game.state, score: Math.floor(SS.game.score), dist: Math.floor(SS.game.distance), obs: SS.game.obstacles.length, coins: SS.game.coins.length, susp: SS.anti.suspicion }))));
  await page.screenshot({ path: path.join(SHOTS, '02-run.png') });

  // move & jump & roll
  await page.keyboard.press('KeyD');
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyW');
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyA');
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyS');
  await page.waitForTimeout(300);
  console.log('AFTER KEYS', JSON.stringify(await page.evaluate(() => ({ state: SS.game.state, lane: SS.game.player.lane, x: SS.game.player.x, susp: SS.anti.suspicion, viol: SS.anti.stats.violations }))));
  await page.screenshot({ path: path.join(SHOTS, '03-run-keys.png') });

  // survive as long as possible doing nothing until crash (max 40s)
  let res = null;
  for (let i = 0; i < 80; i++) {
    await page.waitForTimeout(500);
    res = await page.evaluate(() => ({ state: SS.game.state, score: Math.floor(SS.game.score), dist: Math.floor(SS.game.distance), banned: SS.anti.banned, susp: SS.anti.suspicion }));
    if (res.state === 'gameover' || res.banned) break;
  }
  console.log('END', JSON.stringify(res));
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(SHOTS, '04-gameover.png') });
  console.log('GAMEOVER VISIBLE', await page.evaluate(() => !document.getElementById('gameover').classList.contains('hidden')), 'BAN VISIBLE', await page.evaluate(() => !document.getElementById('ban').classList.contains('hidden')));

  console.log('ERRORS', errors.length, errors.slice(0, 10));
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
