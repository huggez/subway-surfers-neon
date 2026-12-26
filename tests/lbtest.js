/* Leaderboard + rating tests:
   - seeded rivals are plausible and never have rating 1488
   - valid runs are accepted, forged runs are rejected and reported to the hidden anti-cheat
   - rating 1488 is rejected by the leaderboard, mapped to 1489 in HUD/pause/gameover/save, never rendered
   - tampering with the leaderboard storage is detected, reported and the table is rebuilt clean */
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
  await page.waitForTimeout(1200);

  // ---- 1. seeded rivals
  const boot = await page.evaluate(() => {
    const lb = SS.Leaderboard;
    const all = lb._all();
    return {
      has: !!(lb && SS.rating && SS.rating(1488) === 1489 && SS.FORBIDDEN_RATING === 1488),
      rivals: lb.rivals.length, all: all.length,
      bad: lb.rivals.filter(e => !lb._check(e).ok).map(e => [e.name, lb._check(e)]),
      has1488: all.some(e => e.score === 1488),
      text1488: /1488|1\s488/.test(document.getElementById('lbBody').innerText) // modal not rendered yet -> empty
    };
  });
  ok('rating helper skips 1488 (1488 -> 1489)', boot.has);
  ok('35 seeded rivals, all pass plausibility, none has 1488', boot.rivals === 35 && boot.all === 35 && boot.bad.length === 0 && !boot.has1488, boot);

  const ratingCases = await page.evaluate(() => [1486.99, 1487, 1487.99, 1488, 1488.0, 1488.99, 1489, 0, -1, 100000].map(v => SS.rating(v)));
  ok('SS.rating maps exactly 1488 -> 1489 and floors the rest', JSON.stringify(ratingCases) === JSON.stringify([1486, 1487, 1487, 1489, 1489, 1489, 1489, 0, 0, 100000]), ratingCases);

  // ---- 2. valid player run
  const good = await page.evaluate(() => SS.Leaderboard.submit({ name: 'Тест', score: 1780, distance: 1200, coins: 80, duration: 55 }));
  const afterGood = await page.evaluate(() => ({ entries: SS.Leaderboard.entries.length, all: SS.Leaderboard._all().length, summary: SS.Leaderboard.playerSummary(), top: SS.Leaderboard.getBoard(50).length }));
  ok('plausible player run is accepted and ranked', good.accepted && good.rank > 0 && afterGood.entries === 1 && afterGood.all === 36 && afterGood.summary && afterGood.summary.score === 1780, { good, afterGood });

  // ---- 3. forged entries: impossible score / impossible physics / bad name
  const badBefore = await page.evaluate(() => SS.anti.stats.violations);
  const forged = await page.evaluate(() => {
    const lb = SS.Leaderboard;
    const r1 = lb.submit({ name: 'Хакер', score: 999999, distance: 100, coins: 1, duration: 10 });
    const r2 = lb.submit({ name: 'Хакер2', score: 500, distance: 5000, coins: 0, duration: 20 });
    const r3 = lb.submit({ name: 'Хакер3', score: 700, distance: 500, coins: 0, duration: 5 }); // 100 m/s
    return {
      r1, r2, r3, entries: lb.entries.length,
      names: lb._all().map(e => e.name),
      viol: SS.anti.violations.slice(0, 6).map(v => v.key),
      forgeryCount: SS.anti.violations.filter(v => v.key === 'LB_FORGERY').length
    };
  });
  const badAfter = await page.evaluate(() => SS.anti.stats.violations);
  ok('forged entries are rejected (score too big, score too small, too fast) and reported', !forged.r1.accepted && forged.r1.reason === 'LB_FORGERY' && !forged.r2.accepted && !forged.r3.accepted && forged.entries === 1 && !forged.names.includes('Хакер') && forged.forgeryCount >= 1 && badAfter > badBefore, forged);

  // ---- 4. forbidden rating 1488 is rejected by the leaderboard protection
  const forb = await page.evaluate(() => {
    const lb = SS.Leaderboard, a = SS.anti;
    a.suspicion = 0; // test harness: isolate the rule check from the previous forgery reports
    const before = a.stats.violations, susp = a.suspicion;
    const res = lb.submit({ name: 'Тест', score: 1488, distance: 1500, coins: 0, duration: 80 });
    return {
      res, entries: lb.entries.length, has1488: lb._all().some(e => e.score === 1488),
      forbViol: a.violations.some(v => v.key === 'LB_FORBIDDEN_RATING'),
      lastRule: a.violations[0] ? a.violations[0].key : null,
      delta: a.stats.violations - before, suspBefore: susp, suspAfter: a.suspicion, banned: a.banned
    };
  });
  ok('submitting rating 1488 is rejected with LB_FORBIDDEN_RATING and raises suspicion', !forb.res.accepted && forb.res.reason === 'LB_FORBIDDEN_RATING' && forb.entries === 1 && !forb.has1488 && forb.forbViol && forb.delta >= 1 && forb.suspAfter > forb.suspBefore && !forb.banned, forb);

  // forged entry with a checksum-valid envelope? simulate raw storage tamper below

  // ---- 5. storage tamper: edit an entry in localStorage -> detected, reported, table rebuilt clean
  await page.evaluate(() => {
    const env = JSON.parse(localStorage.getItem(SS.LB_KEY));
    env.entries[0].score = 424242;
    localStorage.setItem(SS.LB_KEY, JSON.stringify(env));
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1300);
  const tamp = await page.evaluate(() => ({
    tamper: SS.anti.violations.some(v => v.key === 'LB_STORAGE_TAMPER'),
    entries: SS.Leaderboard.entries.length,
    all: SS.Leaderboard._all().length,
    has424242: SS.Leaderboard._all().some(e => e.score === 424242),
    susp: Math.round(SS.anti.suspicion), banVis: !document.getElementById('ban').classList.contains('hidden')
  }));
  ok('tampered leaderboard entry is detected (LB_STORAGE_TAMPER) and cleared', tamp.tamper && tamp.entries === 0 && tamp.all === 35 && !tamp.has424242 && !tamp.banVis, tamp);

  // ---- 6. checksum-only tamper
  await page.evaluate(() => {
    const env = JSON.parse(localStorage.getItem(SS.LB_KEY));
    env.sum = env.sum + 'x';
    localStorage.setItem(SS.LB_KEY, JSON.stringify(env));
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1300);
  const tamp2 = await page.evaluate(() => ({ tamper: SS.anti.violations.some(v => v.key === 'LB_STORAGE_TAMPER'), entries: SS.Leaderboard.entries.length, all: SS.Leaderboard._all().length }));
  ok('tampered table checksum is detected and table rebuilt clean', tamp2.tamper && tamp2.entries === 0 && tamp2.all === 35, tamp2);

  // ---- 7. live HUD / pause stats never show 1488
  await page.click('#btnPlay');
  await page.waitForTimeout(700);
  const hudVals = await page.evaluate(() => {
    const set = v => { SS.game.score = v; SS.ui.updateHud(true); return document.getElementById('scoreVal').textContent; };
    const out = {};
    out.s1487 = set(1487.2);
    out.s1487b = set(1487.99);
    out.s1488 = set(1488.0);
    out.s1488b = set(1488.99);
    out.s1489 = set(1489.0);
    SS.game.score = 1488.0; SS.ui.renderPauseStats();
    out.pause = document.getElementById('pauseStats').innerText;
    out.bad = Object.values(out).some(t => /1488|1\s488/.test(t));
    return out;
  });
  ok('HUD and pause stats skip 1488 (1487 -> 1489)', hudVals.s1487 === '1 487' && hudVals.s1487b === '1 487' && hudVals.s1488 === '1 489' && hudVals.s1488b === '1 489' && hudVals.s1489 === '1 489' && !hudVals.bad && hudVals.pause.includes('1 489'), hudVals);

  // ---- 8. finished run with internal score 1488 -> final rating 1489, accepted into leaderboard
  const runRes = await page.evaluate(() => {
    const g = SS.game, a = SS.anti;
    const forbBefore = a.violations.filter(v => v.key === 'LB_FORBIDDEN_RATING').length;
    g.score = 1488; g.distance = 1800; g.runT = 85; g.runCoins = 10;
    const r = g.finishRun('crash');
    return {
      score: r.score, duration: r.duration, lb: r.lb ? { accepted: r.lb.accepted, rank: r.lb.rank, reason: r.lb.reason || null, eid: r.lb.entry ? r.lb.entry.id : null } : null,
      forbBefore, forbAfter: a.violations.filter(v => v.key === 'LB_FORBIDDEN_RATING').length,
      entries: SS.Leaderboard.entries.length,
      ownScore: SS.Leaderboard.entries.length ? SS.Leaderboard.entries[0].score : null,
      ownDuration: SS.Leaderboard.entries.length ? SS.Leaderboard.entries[0].duration : null
    };
  });
  ok('finished run with score 1488 gets rating 1489 and enters leaderboard (not flagged)', runRes.score === 1489 && runRes.lb && runRes.lb.accepted && runRes.lb.rank > 0 && runRes.forbAfter === runRes.forbBefore && runRes.entries === 1 && runRes.ownScore === 1489, runRes);
  await page.waitForTimeout(750);
  const go = await page.evaluate(() => ({
    vis: !document.getElementById('gameover').classList.contains('hidden'),
    score: document.getElementById('goScore').textContent,
    lbVis: !document.getElementById('goLb').classList.contains('hidden'),
    lbText: document.getElementById('goLb').textContent,
    text: document.getElementById('gameover').innerText,
    bad: /1488|1\s488/.test(document.getElementById('gameover').innerText),
    forb: /античит|подозр|нарушен|забан|апелляц|читер|приманк/i.test(document.getElementById('gameover').innerText)
  }));
  ok('gameover shows 1 489, leaderboard rank, and no 1488 / anti-cheat wording', go.vis && go.score === '1 489' && go.lbVis && /#\d+/.test(go.lbText) && !go.bad && !go.forb, go);
  await shot(page, '50-lb-gameover.png');

  await page.click('#btnGoMenu');
  await page.waitForTimeout(500);
  const menuBest = await page.evaluate(() => ({ best: SS.save.best, statBest: document.getElementById('statBest').textContent }));
  ok('saved best is 1489 and shown as 1 489 in the menu', menuBest.best === 1489 && menuBest.statBest === '1 489', menuBest);

  // leaderboard modal shows player's entry with "вы" and never 1488
  await page.click('#btnLeaderboard');
  await page.waitForTimeout(450);
  const lbUI = await page.evaluate(() => ({
    vis: !document.getElementById('leaderboard').classList.contains('hidden'),
    rows: document.querySelectorAll('#lbBody tr').length,
    mine: document.querySelectorAll('#lbBody .lb-you').length,
    mineRow: document.querySelector('#lbBody tr.lb-mine') ? document.querySelector('#lbBody tr.lb-mine').innerText : '',
    summary: document.getElementById('lbSummary').textContent,
    bad: /1488|1\s488/.test(document.getElementById('leaderboard').innerText),
    forb: /античит|подозр|нарушен|забан|апелляц|читер|приманк/i.test(document.getElementById('leaderboard').innerText),
    hasOwnScore: Array.from(document.querySelectorAll('#lbBody .lb-score')).some(td => td.textContent === '1 489')
  }));
  ok('leaderboard modal lists player run, highlights it, no 1488 / anti-cheat wording', lbUI.vis && lbUI.rows === 36 && lbUI.mine === 1 && lbUI.hasOwnScore && /1 489/.test(lbUI.summary) && !lbUI.bad && !lbUI.forb, lbUI);
  await shot(page, '51-leaderboard-player.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // ---- 9. save with best = 1488 is corrected on load (and leaderboard survives reload)
  await page.evaluate(() => { SS.save.best = 1488; SS.persist(); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1300);
  const fixed = await page.evaluate(() => ({
    best: SS.save.best, statBest: document.getElementById('statBest').textContent,
    tamp: SS.anti.violations.some(v => v.key === 'STORAGE_TAMPER'),
    lbEntries: SS.Leaderboard.entries.length, lbScore: SS.Leaderboard.entries.length ? SS.Leaderboard.entries[0].score : null,
    lbTamper: SS.anti.violations.some(v => v.key === 'LB_STORAGE_TAMPER')
  }));
  ok('saved best 1488 is corrected to 1489 on load; leaderboard entry survives reload', fixed.best === 1489 && fixed.statBest === '1 489' && !fixed.tamp && fixed.lbEntries === 1 && fixed.lbScore === 1489 && !fixed.lbTamper, fixed);
  await shot(page, '52-menu-after-reload.png');

  // ---- 10. bot/rival entries: no 1488 anywhere in rendered table
  await page.click('#btnLeaderboard');
  await page.waitForTimeout(450);
  const tableBad = await page.evaluate(() => /1488|1\s488/.test(document.getElementById('leaderboard').innerText));
  ok('rendered leaderboard never contains 1488', !tableBad);

  ok('no console/page errors', errors.length === 0, errors.slice(0, 3));
  console.log('SUMMARY', results.filter(r => r.startsWith('PASS')).length + ' passed, ' + results.filter(r => r.startsWith('FAIL')).length + ' failed');
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
