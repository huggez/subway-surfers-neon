/* Flow test: ban during a run -> unban restores run; how-to modal; gameover buttons; restart via button; */
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL = process.env.GAME_URL || 'http://127.0.0.1:8765/';
const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (name, cond, extra) => { const line = (cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''); results.push(line); console.log(line); };
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name) });

(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [], seen = new Set();
  page.on('pageerror', e => { if (!seen.has(e.message)) { seen.add(e.message); errors.push('PAGEERROR: ' + e.message); console.log('PAGEERROR:', e.message, e.stack); } });
  page.on('console', m => { if (m.type() !== 'error') return; const k = m.text().split('\n')[0]; if (!seen.has(k)) { seen.add(k); errors.push('CONSOLE: ' + m.text()); console.log('CONSOLE ERROR:', m.text()); } });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1000);

  // how-to modal from menu
  await page.click('#btnHow');
  await page.waitForTimeout(350);
  ok('how-to opens', await page.evaluate(() => !document.getElementById('how').classList.contains('hidden')));
  await shot(page, '40-howto.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  ok('Escape closes how-to', await page.evaluate(() => document.getElementById('how').classList.contains('hidden') && SS.game.state === 'menu'));

  // start run, then report a violation during the run -> ban; the run must survive and resume after unban
  await page.click('#btnPlay');
  await page.waitForTimeout(900);
  await page.keyboard.press('KeyD');
  await page.waitForTimeout(200);
  await page.evaluate(() => { SS.anti.report('FORBIDDEN_ACTION', 'тестовый вызов бана в забеге', 100); });
  await page.waitForTimeout(500);
  const banned = await page.evaluate(() => ({ banned: SS.anti.banned, banVis: !document.getElementById('ban').classList.contains('hidden'), hudVis: !document.getElementById('hud').classList.contains('hidden'), state: SS.game.state, anti: SS.anti.state, pauseVis: !document.getElementById('pause').classList.contains('hidden') }));
  const banText = await page.evaluate(() => document.getElementById('ban').innerText);
  ok('in-run violation bans & hides HUD', banned.banned && banned.banVis && banned.anti === 'banned', banned);
  ok('in-run block overlay shows neutral connection text', /связь потеряна/i.test(banText) && !/античит|подозр|нарушен|забан|апелляц|читер|приманк/i.test(banText), banText.slice(0, 120));
  await shot(page, '41-ban-ingame.png');
  const distBefore = await page.evaluate(() => SS.game.distance);
  await page.waitForTimeout(600);
  const distFrozen = await page.evaluate(() => SS.game.distance);
  ok('game frozen while banned', Math.abs(distFrozen - distBefore) < 0.01, { distBefore, distFrozen });
  await page.evaluate(() => { SS.anti.ban.endsAt = Date.now() - 200; });
  await page.waitForTimeout(800);
  const unbanned = await page.evaluate(() => ({ banned: SS.anti.banned, banVis: !document.getElementById('ban').classList.contains('hidden'), hudVis: !document.getElementById('hud').classList.contains('hidden'), state: SS.game.state, anti: SS.anti.state, pauseVis: !document.getElementById('pause').classList.contains('hidden'), dist: SS.game.distance }));
  ok('unban restores the running game', !unbanned.banned && !unbanned.banVis && unbanned.hudVis && unbanned.state === 'playing' && unbanned.anti === 'running' && unbanned.dist > distFrozen, unbanned);
  await shot(page, '42-after-unban-ingame.png');

  // let the run crash -> gameover modal
  let go = null;
  for (let i = 0; i < 90; i++) {
    await page.waitForTimeout(500);
    go = await page.evaluate(() => ({ gs: SS.game.state, vis: !document.getElementById('gameover').classList.contains('hidden'), pauseVis: !document.getElementById('pause').classList.contains('hidden'), hudVis: !document.getElementById('hud').classList.contains('hidden') }));
    if (go.gs === 'gameover' && go.vis) break;
    if (go.gs === 'banned' || await page.evaluate(() => SS.anti.banned)) { console.log('BANNED during run?!', await page.evaluate(() => SS.anti.ban.reason)); break; }
    // dodge a little to prolong the run: switch lane if something is close
    const lane = await page.evaluate(() => { const g = SS.game, p = g.player; let best = null; for (const o of g.obstacles) { if (o.z > 6 && o.z < 30 && Math.abs(o.lane - p.lane) < 0.6) { best = o; break; } } if (best) { const l = [0, 1, 2].find(l => l !== p.lane && !g.obstacles.some(o => Math.abs(o.lane - l) < 0.6 && o.z > 4 && o.z < 30)); if (l != null) { window.__dodge = (window.__dodge || 0) + 1; return l; } } return null; });
    if (lane != null) { await page.keyboard.press(lane < 1 ? 'KeyA' : 'KeyD'); }
  }
  ok('gameover modal appears after crash', go && go.gs === 'gameover' && go.vis, go);
  const goInfo = await page.evaluate(() => ({ title: document.getElementById('goTitle').textContent, sub: document.getElementById('goSub').textContent, score: document.getElementById('goScore').textContent, dist: document.getElementById('goDist').textContent, coins: document.getElementById('goCoins').textContent, best: document.getElementById('goBest').textContent, missions: document.querySelectorAll('#goMissions .go-mission').length, runs: SS.save.runs, totalCoins: SS.save.totalCoins, saveCoins: SS.save.coins, dodge: window.__dodge || 0, lbVis: !document.getElementById('goLb').classList.contains('hidden'), lbText: document.getElementById('goLb').textContent, lbRank: SS.ui.lastResult && SS.ui.lastResult.lb ? SS.ui.lastResult.lb.rank : null, lbAccepted: !!(SS.ui.lastResult && SS.ui.lastResult.lb && SS.ui.lastResult.lb.accepted), lbEntries: SS.Leaderboard.entries.length, goText: document.getElementById('gameover').innerText }));
  console.log('GAMEOVER INFO', JSON.stringify(Object.assign({}, goInfo, { goText: undefined })));
  ok('gameover summary filled & save updated', goInfo.score.length > 0 && goInfo.coins.length > 0 && goInfo.runs >= 1 && goInfo.missions >= 0, { score: goInfo.score, coins: goInfo.coins, runs: goInfo.runs, missions: goInfo.missions });
  ok('finished run is accepted by leaderboard and rank is shown', goInfo.lbAccepted && goInfo.lbVis && /#\d+/.test(goInfo.lbText) && goInfo.lbEntries === 1, { accepted: goInfo.lbAccepted, rank: goInfo.lbRank, text: goInfo.lbText });
  ok('gameover texts have no anti-cheat wording and no 1488', !/античит|подозр|нарушен|забан|апелляц|читер|приманк/i.test(goInfo.goText) && !/1488|1\s488/.test(goInfo.goText), goInfo.goText.slice(0, 140));
  await page.waitForTimeout(350);
  await shot(page, '43-gameover.png');

  // play again
  await page.click('#btnAgain');
  await page.waitForTimeout(900);
  ok('Play again starts a new run', await page.evaluate(() => SS.game.state === 'playing' && document.getElementById('gameover').classList.contains('hidden') && SS.game.distance < 60), await page.evaluate(() => ({ state: SS.game.state, dist: SS.game.distance })));

  // pause -> quit to menu
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(300);
  await page.click('#btnToMenu');
  await page.waitForTimeout(500);
  ok('Quit to menu returns to menu', await page.evaluate(() => SS.game.state === 'menu' && !document.getElementById('menu').classList.contains('hidden') && document.getElementById('pause').classList.contains('hidden') && document.getElementById('hud').classList.contains('hidden') && SS.anti.state === 'menu'), await page.evaluate(() => ({ state: SS.game.state, anti: SS.anti.state })));

  // settings: reset progress
  await page.click('#btnSettings');
  await page.waitForTimeout(350);
  await page.click('#btnReset');
  await page.waitForTimeout(600);
  const reset = await page.evaluate(() => ({ coins: SS.save.coins, runs: SS.save.runs, char: SS.save.char, best: SS.save.best, settingsVis: !document.getElementById('settings').classList.contains('hidden'), menuVis: !document.getElementById('menu').classList.contains('hidden'), antiState: SS.anti.state, susp: Math.round(SS.anti.suspicion), lbEntries: SS.Leaderboard.entries.length, lbAll: SS.Leaderboard._all().length }));
  ok('reset progress resets save, leaderboard and returns to menu', reset.coins === 0 && reset.runs === 0 && reset.char === 'jake' && reset.best === 0 && reset.menuVis && reset.lbEntries === 0 && reset.lbAll === 35, reset);
  await shot(page, '44-after-reset.png');
  await page.click('#btnLeaderboard');
  await page.waitForTimeout(400);
  const lbAfterReset = await page.evaluate(() => ({ vis: !document.getElementById('leaderboard').classList.contains('hidden'), rows: document.querySelectorAll('#lbBody tr').length, own: document.querySelectorAll('#lbBody .lb-you').length, summary: document.getElementById('lbSummary').textContent }));
  ok('leaderboard after reset shows only seeded rivals', lbAfterReset.vis && lbAfterReset.rows === 35 && lbAfterReset.own === 0 && /Заверши забег/.test(lbAfterReset.summary), lbAfterReset);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // shop insufficient funds: locked action button state
  await page.click('#btnCustomize');
  await page.waitForTimeout(500);
  await page.click('#shopGrid .shop-item[data-id="golden"]');
  await page.waitForTimeout(350);
  const locked = await page.evaluate(() => ({ text: document.getElementById('shopAction').textContent, disabled: document.getElementById('shopAction').disabled }));
  ok('unaffordable item disables buy button', locked.disabled === true && locked.text.includes('Не хватает'), locked);
  await shot(page, '45-shop-locked.png');

  ok('no console/page errors', errors.length === 0, errors.slice(0, 3));
  console.log('SUMMARY', results.filter(r => r.startsWith('PASS')).length + ' passed, ' + results.filter(r => r.startsWith('FAIL')).length + ' failed');
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
