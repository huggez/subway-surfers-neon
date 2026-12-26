/* UI flow test: shop, missions, settings, hidden anti-cheat, neutral "connection lost" overlay,
   leaderboard UI, pause, persistence, tamper detection, mobile. */
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright-core');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL = process.env.GAME_URL || 'http://127.0.0.1:8765/';
const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); console.log(results[results.length - 1]); };
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name) });

/* Words that must never be visible to a player (the anti-cheat stays, but silently). */
const FORBIDDEN_VISIBLE = /античит|anti-?cheat|подозр|нарушен|забан|апелляц|читер|приманк|чит-?меню|\bчиты\b|\bчитом\b/i;
const forbiddenIn = text => { const m = String(text).match(FORBIDDEN_VISIBLE); return m ? m[0] : null; };

function attachErrors(page, errors, seen) {
  page.on('pageerror', e => { if (!seen.has(e.message)) { seen.add(e.message); errors.push('PAGEERROR: ' + e.message); console.log('PAGEERROR:', e.message); } });
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const key = m.text().split('\n')[0];
    if (!seen.has(key)) { seen.add(key); errors.push('CONSOLE: ' + m.text()); console.log('CONSOLE ERROR:', m.text()); }
  });
}

(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [], seen = new Set();
  attachErrors(page, errors, seen);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1200);

  // ---- 0. no visible anti-cheat: DOM ids, title, meta, visible menu text
  const clean0 = await page.evaluate(() => ({
    title: document.title,
    desc: (document.querySelector('meta[name="description"]') || {}).content || '',
    removed: ['hudAc', 'btnHudAc', 'btnAcModal', 'acModal', 'btnPauseAc', 'btnCheatMenu', 'btnFreeCoins', 'menuTrust', 'menuTrustBar', 'menuAcStats', 'banReason', 'banList'].filter(id => document.getElementById(id)),
    text: document.body.innerText,
    antiAlive: !!(window.SS && SS.anti && SS.anti.rules && SS.anti.rules.HONEYPOT)
  }));
  const bad0 = forbiddenIn(clean0.title + '\n' + clean0.desc + '\n' + clean0.text);
  ok('visible anti-cheat mentions removed from menu/title/meta', clean0.removed.length === 0 && !bad0 && clean0.antiAlive, { removed: clean0.removed, bad: bad0 });
  ok('menu rebranded to Neon Edition', /Neon Edition/i.test(clean0.title) && !/anti/i.test(clean0.title + clean0.desc));

  // ---- 1. give coins, open shop
  await page.evaluate(() => { SS.save.coins = 5000; SS.persist(); SS.ui.refreshMenu(); });
  await page.click('#btnCustomize');
  await page.waitForTimeout(700);
  ok('shop opens', await page.evaluate(() => !document.getElementById('shop').classList.contains('hidden') && document.querySelectorAll('#shopGrid .shop-item').length === 6));
  const shopBad = forbiddenIn(await page.evaluate(() => document.getElementById('shop').innerText));
  ok('shop has no visible anti-cheat wording', !shopBad, shopBad);
  await shot(page, '10-shop.png');

  // select & buy 'fresh'
  await page.click('#shopGrid .shop-item[data-id="fresh"]');
  await page.waitForTimeout(350);
  ok('shop select updates preview', await page.evaluate(() => document.getElementById('shopPreviewName').textContent === 'Фреш'));
  await shot(page, '11-shop-selected.png');
  ok('action button shows price', await page.evaluate(() => document.getElementById('shopAction').textContent.includes('350')));
  await page.click('#shopAction');
  await page.waitForTimeout(300);
  ok('buy fresh', await page.evaluate(() => SS.save.ownedChars.includes('fresh') && SS.save.char === 'fresh' && SS.save.coins === 4650), await page.evaluate(() => ({ coins: SS.save.coins, char: SS.save.char })));
  ok('action disabled after buy', await page.evaluate(() => document.getElementById('shopAction').disabled === true));

  // boards tab
  await page.click('#shopTabs button[data-tab="boards"]');
  await page.waitForTimeout(400);
  ok('boards tab shows 5 items', await page.evaluate(() => document.querySelectorAll('#shopGrid .shop-item').length === 5));
  await page.click('#shopGrid .shop-item[data-id="flame"]');
  await page.waitForTimeout(200);
  await page.click('#shopAction');
  await page.waitForTimeout(300);
  // trails tab
  await page.click('#shopTabs button[data-tab="trails"]');
  await page.waitForTimeout(400);
  ok('trails tab shows 5 items', await page.evaluate(() => document.querySelectorAll('#shopGrid .shop-item').length === 5));
  await page.click('#shopGrid .shop-item[data-id="sparks"]');
  await page.waitForTimeout(300);
  await page.click('#shopAction');
  await page.waitForTimeout(300);
  ok('bought board+trail', await page.evaluate(() => SS.save.board === 'flame' && SS.save.trail === 'sparks' && SS.save.coins === 4650 - 400 - 250), await page.evaluate(() => ({ coins: SS.save.coins, board: SS.save.board, trail: SS.save.trail })));
  await shot(page, '12-shop-trails.png');
  await page.click('#shop .modal-head [data-close="shop"]');
  await page.waitForTimeout(400);
  ok('shop closed & loadout updated', await page.evaluate(() => document.getElementById('shop').classList.contains('hidden') && document.getElementById('menuLoadout').textContent.includes('Фреш') && document.getElementById('menuLoadout').textContent.includes('Пламя') && document.getElementById('menuLoadout').textContent.includes('Искры')));
  await shot(page, '13-menu-after-shop.png');

  // ---- 2. player name rename
  await page.fill('#playerName', 'Спидстер');
  await page.press('#playerName', 'Enter');
  await page.waitForTimeout(200);
  ok('rename persists', await page.evaluate(() => SS.save.name === 'Спидстер' && document.getElementById('playerName').value === 'Спидстер'));

  // ---- 3. mission claim
  const claim = await page.evaluate(() => {
    const m = SS.save.missions[0]; m.progress = m.target; SS.persist(); SS.ui.refreshMenu();
    return { id: m.id, reward: m.reward, coins: SS.save.coins };
  });
  await page.waitForTimeout(150);
  await page.click(`[data-claim="${claim.id}"]`);
  await page.waitForTimeout(300);
  const afterClaim = await page.evaluate(() => ({ coins: SS.save.coins, missions: SS.save.missions.map(m => ({ id: m.id, progress: m.progress })), done: document.getElementById('missionsDone').textContent }));
  ok('mission claim adds reward & rolls new mission', afterClaim.coins === claim.coins + claim.reward && !afterClaim.missions.some(m => m.id === claim.id), afterClaim);

  // ---- 4. settings (only normal game settings, no cheat-bait buttons)
  await page.click('#btnSettings');
  await page.waitForTimeout(400);
  await shot(page, '14-settings.png');
  const setBad = forbiddenIn(await page.evaluate(() => document.getElementById('settings').innerText));
  ok('settings have no visible anti-cheat wording or bait buttons', !setBad && await page.evaluate(() => !document.getElementById('btnCheatMenu') && !document.getElementById('btnFreeCoins')), setBad);
  await page.click('label.toggle-row:has(#optShake)');
  await page.waitForTimeout(150);
  ok('shake toggle saved', await page.evaluate(() => SS.save.settings.shake === false));
  await page.click('label.toggle-row:has(#optMusic)');
  await page.waitForTimeout(150);
  ok('music toggle saved', await page.evaluate(() => SS.save.settings.music === false));
  await page.click('label.toggle-row:has(#optMusic)');
  await page.click('label.toggle-row:has(#optShake)');
  // notifications toggle really works and has neutral text
  await page.click('label.toggle-row:has(#optToasts)');
  await page.waitForTimeout(150);
  const offToast = await page.evaluate(() => ({ off: SS.save.settings.acToasts === false, before: document.querySelectorAll('#toasts .toast').length }));
  await page.evaluate(() => { SS.ui.toast('Проверка', 'info'); });
  const noToast = await page.evaluate(() => document.querySelectorAll('#toasts .toast').length);
  await page.click('label.toggle-row:has(#optToasts)');
  await page.waitForTimeout(150);
  ok('notifications toggle disables toasts', offToast.off && noToast === offToast.before && await page.evaluate(() => SS.save.settings.acToasts === true), { offToast, noToast });
  await page.click('#settings .settings-foot [data-close="settings"]');
  await page.waitForTimeout(300);

  // ---- 5. leaderboard modal (seeded rivals, clean texts)
  await page.click('#btnLeaderboard');
  await page.waitForTimeout(450);
  const lb1 = await page.evaluate(() => ({
    vis: !document.getElementById('leaderboard').classList.contains('hidden'),
    rows: document.querySelectorAll('#lbBody tr').length,
    first: document.querySelector('#lbBody tr .lb-name') ? document.querySelector('#lbBody tr .lb-name').textContent.trim() : '',
    hasOwnFlag: !!document.querySelector('#lbBody .lb-you'),
    summary: document.getElementById('lbSummary').textContent,
    text: document.getElementById('leaderboard').innerText,
    bad1488: /1488|1\s488/.test(document.getElementById('leaderboard').innerText)
  }));
  const lbBad = forbiddenIn(lb1.text);
  ok('leaderboard opens with seeded rivals and no 1488', lb1.vis && lb1.rows === 35 && !lb1.hasOwnFlag && !lb1.bad1488 && lb1.summary.length > 10, lb1);
  ok('leaderboard has no visible anti-cheat wording', !lbBad, lbBad);
  await shot(page, '18-leaderboard.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  ok('Escape closes leaderboard', await page.evaluate(() => document.getElementById('leaderboard').classList.contains('hidden') && SS.game.state === 'menu'));

  // ---- 6. hidden ban -> neutral "connection lost" overlay -> retry (+6s) -> auto unban
  await page.evaluate(() => { SS.anti.report('FORBIDDEN_ACTION', 'тест скрытой блокировки', 100); });
  await page.waitForTimeout(500);
  const ban = await page.evaluate(() => ({
    banned: SS.anti.banned, vis: !document.getElementById('ban').classList.contains('hidden'),
    id: document.getElementById('banId').textContent, timer: document.getElementById('banTimer').textContent,
    title: document.getElementById('banTitle').textContent, btn: document.getElementById('btnBanAppeal').textContent,
    bodyBanned: document.body.classList.contains('banned'), bannedState: SS.anti.state,
    text: document.getElementById('ban').innerText,
    oldNodes: !!document.getElementById('banReason') || !!document.getElementById('banList') || !!document.getElementById('banCount'),
    toastAc: false
  }));
  const banBad = forbiddenIn(ban.text);
  ok('hidden block shows neutral connection-lost overlay', ban.banned && ban.vis && ban.bodyBanned && ban.bannedState === 'banned' && !ban.oldNodes && ban.timer.length === 5, ban);
  ok('block overlay has no visible anti-cheat wording', !banBad && !/апелляц|нарушен|причин|жалоб/i.test(ban.text), { bad: banBad, title: ban.title });
  await shot(page, '15-ban.png');
  await page.click('#btnBanAppeal');
  await page.waitForTimeout(500);
  const ban2 = await page.evaluate(() => ({ timer: document.getElementById('banTimer').textContent, dur: SS.anti.ban.duration, used: SS.anti.ban.appealUsed, btn: document.getElementById('btnBanAppeal').textContent, disabled: document.getElementById('btnBanAppeal').disabled, note: document.getElementById('banNote').textContent }));
  ok('retry extends the block by 6s and disables the button', ban2.used && ban2.dur === 21 && ban2.disabled, ban2);
  await shot(page, '16-ban-retry.png');
  // wait it out by moving endsAt into the past
  await page.evaluate(() => { SS.anti.ban.endsAt = Date.now() - 300; });
  await page.waitForTimeout(700);
  const unban = await page.evaluate(() => ({ banned: SS.anti.banned, vis: !document.getElementById('ban').classList.contains('hidden'), state: SS.anti.state, susp: Math.round(SS.anti.suspicion), menuVis: !document.getElementById('menu').classList.contains('hidden'), bodyBanned: document.body.classList.contains('banned') }));
  ok('unblock returns to menu silently', !unban.banned && !unban.vis && unban.menuVis && !unban.bodyBanned, unban);
  await shot(page, '17-after-unban.png');

  // ---- 7. run: pause, stats, resume, restart
  await page.click('#btnPlay');
  await page.waitForTimeout(1200);
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(350);
  const pauseInfo = await page.evaluate(() => ({
    paused: SS.game.state === 'paused' && !document.getElementById('pause').classList.contains('hidden') && SS.anti.state === 'paused',
    cells: document.querySelectorAll('#pauseStats > div').length,
    text: document.getElementById('pause').innerText
  }));
  ok('P pauses and opens pause modal with 3 stats', pauseInfo.paused && pauseInfo.cells === 3 && !/подозр/i.test(pauseInfo.text), pauseInfo);
  await shot(page, '19-pause.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);
  ok('Escape resumes from pause', await page.evaluate(() => SS.game.state === 'playing' && document.getElementById('pause').classList.contains('hidden') && SS.anti.state === 'running'));
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(250);
  await page.click('#btnRestart');
  await page.waitForTimeout(500);
  ok('restart starts fresh run', await page.evaluate(() => SS.game.state === 'playing' && SS.game.distance < 40), await page.evaluate(() => ({ state: SS.game.state, dist: Math.floor(SS.game.distance) })));

  // ---- 8. persistence across reload
  const beforeReload = await page.evaluate(() => ({ coins: SS.save.coins, char: SS.save.char, board: SS.save.board, trail: SS.save.trail, name: SS.save.name, viol: SS.anti.stats.violations }));
  await page.evaluate(() => { if (SS.game.state === 'playing') { SS.game.pause('user'); } });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1300);
  const afterReload = await page.evaluate(() => ({ coins: SS.save.coins, char: SS.save.char, board: SS.save.board, trail: SS.save.trail, name: SS.save.name, viol: SS.anti.stats.violations, susp: Math.round(SS.anti.suspicion), tamper: SS.anti.violations.some(v => v.key === 'STORAGE_TAMPER'), state: SS.anti.state, gameState: SS.game.state }));
  ok('save survives reload (checksum ok)', afterReload.coins === beforeReload.coins && afterReload.char === 'fresh' && afterReload.board === 'flame' && afterReload.trail === 'sparks' && afterReload.name === 'Спидстер' && !afterReload.tamper && afterReload.gameState === 'menu', afterReload);
  await shot(page, '20-reload.png');

  // ---- 9. tamper detection stays silent (no toast, no overlay, no AC wording)
  await page.evaluate(() => {
    const env = JSON.parse(localStorage.getItem(SS.SAVE_KEY));
    env.data.coins = 999999;
    localStorage.setItem(SS.SAVE_KEY, JSON.stringify(env));
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1300);
  const tamp = await page.evaluate(() => ({
    tamper: SS.anti.violations.some(v => v.key === 'STORAGE_TAMPER'), susp: Math.round(SS.anti.suspicion), coins: SS.save.coins,
    toasts: document.querySelectorAll('#toasts .toast').length, banVis: !document.getElementById('ban').classList.contains('hidden'),
    menuVis: !document.getElementById('menu').classList.contains('hidden')
  }));
  ok('tampered save triggers STORAGE_TAMPER silently', tamp.tamper && tamp.coins === 999999 && tamp.toasts === 0 && !tamp.banVis && tamp.menuVis, tamp);
  await shot(page, '21-tamper.png');

  console.log('ERRORS', errors.length, errors.slice(0, 5));
  console.log('SUMMARY', results.filter(r => r.startsWith('PASS')).length + ' passed, ' + results.filter(r => r.startsWith('FAIL')).length + ' failed');

  // ---- 10. mobile viewport
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mp = await mctx.newPage();
  const merrors = [], mseen = new Set();
  attachErrors(mp, merrors, mseen);
  await mp.goto(URL, { waitUntil: 'load' });
  await mp.waitForTimeout(1200);
  await shot(mp, '30-mobile-menu.png');
  await mp.tap('#btnLeaderboard');
  await mp.waitForTimeout(450);
  const mlb = await mp.evaluate(() => ({ vis: !document.getElementById('leaderboard').classList.contains('hidden'), rows: document.querySelectorAll('#lbBody tr').length, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  ok('mobile leaderboard opens without horizontal overflow', mlb.vis && mlb.rows === 35 && mlb.sw <= mlb.iw + 1, mlb);
  await shot(mp, '30b-mobile-leaderboard.png');
  await mp.tap('#leaderboard .lb-foot [data-close="leaderboard"]');
  await mp.waitForTimeout(350);
  await mp.tap('#btnPlay');
  await mp.waitForTimeout(1500);
  const mrun = await mp.evaluate(() => ({ state: SS.game.state, controls: getComputedStyle(document.getElementById('mobileControls')).display, score: Math.floor(SS.game.score), sw: document.documentElement.scrollWidth, iw: window.innerWidth, sh: document.documentElement.scrollHeight, ih: window.innerHeight }));
  ok('mobile run + controls visible', mrun.state === 'playing' && mrun.controls === 'flex', mrun);
  await shot(mp, '31-mobile-run.png');
  await mp.tap('#mobileControls button[data-act="right"]');
  await mp.waitForTimeout(300);
  await mp.tap('#mobileControls button[data-act="jump"]');
  await mp.waitForTimeout(250);
  const m2 = await mp.evaluate(() => ({ lane: SS.game.player.lane, jumping: SS.game.player.jumping, susp: SS.anti.suspicion }));
  ok('mobile buttons control the rider', m2.lane === 2 && m2.jumping === true, m2);
  await shot(mp, '32-mobile-run2.png');
  console.log('MOBILE ERRORS', merrors.length, merrors.slice(0, 3));

  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
