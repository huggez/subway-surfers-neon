/* Subway Surfers: Neon Edition — boot, save integrity, main loop */
(function () {
  'use strict';
  const SS = window.SS;
  const $ = id => document.getElementById(id);
  const SALT = '|subway-surfers-neon|v1|';
  const SAVE_FIELDS = ['v', 'name', 'coins', 'best', 'runs', 'totalCoins', 'totalDistance', 'ownedChars', 'ownedBoards', 'ownedTrails', 'char', 'board', 'trail', 'settings', 'missions', 'stats', 'createdAt'];

  /* ---------- save checksum (FNV-1a + mixing pass) ---------- */
  function checksum(obj) {
    const s = JSON.stringify(obj) + SALT + SS.VERSION;
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    let h2 = 0x9e3779b9;
    for (let i = s.length - 1; i >= 0; i--) { h2 ^= s.charCodeAt(i); h2 = Math.imul(h2, 0x85ebca6b); h2 ^= h2 >>> 13; }
    return (h >>> 0).toString(36) + '.' + (h2 >>> 0).toString(36) + '.' + s.length.toString(36);
  }

  function num(v, d) { v = Number(v); return Number.isFinite(v) ? Math.max(0, v) : d; }

  function sanitizeMission(m) {
    if (!m || typeof m !== 'object') return null;
    const type = SS.MISSION_POOL.some(p => p.type === m.type) ? m.type : null;
    if (!type || typeof m.title !== 'string' || !Number.isFinite(Number(m.target)) || !Number.isFinite(Number(m.reward))) return null;
    const target = Math.max(1, Math.min(99999, Math.floor(Number(m.target))));
    return {
      id: String(m.id || ('m' + Math.random().toString(36).slice(2))).slice(0, 48),
      type, title: m.title.slice(0, 120), target,
      reward: Math.max(0, Math.min(99999, Math.floor(Number(m.reward)))),
      progress: Math.max(0, Math.min(target, Math.floor(num(m.progress, 0))))
    };
  }

  function sanitizeSave(raw) {
    const def = SS.defaultSave();
    const s = Object.assign({}, def, raw);
    s.v = 1;
    s.name = String(raw.name == null ? def.name : raw.name).trim().replace(/\s+/g, ' ').slice(0, 16) || def.name;
    for (const k of ['coins', 'best', 'runs', 'totalCoins', 'totalDistance']) s[k] = Math.floor(num(raw[k], def[k]));
    if (s.best === SS.FORBIDDEN_RATING) s.best = SS.FORBIDDEN_RATING + 1; // 1488 must never be a rating
    const owns = (arr, pool, extra) => {
      const set = new Set();
      if (Array.isArray(arr)) for (const id of arr) if (pool.some(p => p.id === id)) set.add(id);
      for (const e of extra) set.add(e);
      return Array.from(set);
    };
    s.ownedChars = owns(raw.ownedChars, SS.CHARACTERS, ['jake', 'trick']);
    s.ownedBoards = owns(raw.ownedBoards, SS.BOARDS, ['classic']);
    s.ownedTrails = owns(raw.ownedTrails, SS.TRAILS, []);
    s.char = s.ownedChars.includes(raw.char) ? raw.char : 'jake';
    s.board = s.ownedBoards.includes(raw.board) ? raw.board : 'classic';
    s.trail = s.ownedTrails.includes(raw.trail) ? raw.trail : 'none';
    const st = def.settings, rs = (raw.settings && typeof raw.settings === 'object') ? raw.settings : {};
    s.settings = {
      music: rs.music !== false, sfx: rs.sfx !== false,
      shake: rs.shake !== false, acToasts: rs.acToasts !== false
    };
    let missions = null;
    if (Array.isArray(raw.missions) && raw.missions.length === 3) {
      const mm = raw.missions.map(sanitizeMission);
      if (mm.every(Boolean)) missions = mm;
    }
    s.missions = missions || def.missions;
    const ra = (raw.stats && typeof raw.stats === 'object') ? raw.stats : {};
    s.stats = {
      bans: Math.floor(num(ra.bans, 0)),
      violations: Math.floor(num(ra.violations, 0)),
      maxSuspicion: Math.min(100, Math.floor(num(ra.maxSuspicion, 0)))
    };
    s.createdAt = num(raw.createdAt, def.createdAt);
    // canonical key order so the checksum is stable across reloads
    const out = {};
    for (const k of SAVE_FIELDS) out[k] = s[k];
    return out;
  }

  /* ---------- load / persist ---------- */
  function loadSave() {
    let raw = null;
    try { raw = localStorage.getItem(SS.SAVE_KEY); }
    catch (e) { return { save: SS.defaultSave(), tampered: false, fresh: true, storageBroken: true }; }
    if (!raw) return { save: SS.defaultSave(), tampered: false, fresh: true };
    try {
      const env = JSON.parse(raw);
      if (!env || typeof env !== 'object' || !env.data || typeof env.data !== 'object' || Array.isArray(env.data)) {
        return { save: SS.defaultSave(), tampered: true, fresh: false };
      }
      const ok = env.sum === checksum(env.data);
      const save = sanitizeSave(env.data);
      if (!ok) return { save, tampered: true, fresh: false };
      return { save, tampered: false, fresh: false };
    } catch (e) {
      return { save: SS.defaultSave(), tampered: true, fresh: false };
    }
  }

  function persist() {
    try {
      if (SS.anti && SS.save) SS.save.stats = SS.anti.serializeStats();
      const env = { data: SS.save, sum: checksum(SS.save) };
      localStorage.setItem(SS.SAVE_KEY, JSON.stringify(env));
      return true;
    } catch (e) { return false; }
  }

  function showBootError(msg) {
    const el = $('bootError');
    if (!el) { console.error(msg); return; }
    el.classList.remove('hidden');
    el.innerHTML = '<div class="boot-card"><h2>Игра не запустилась</h2><p>' + String(msg || 'Неизвестная ошибка').replace(/[<>&]/g, '') + '</p><small>Попробуй обновить страницу.</small></div>';
  }

  function boot() {
    if (!window.SS || !SS.Game || !SS.AntiCheat || !SS.Leaderboard || !SS.UI || !SS.Art) throw new Error('Не загрузились модули игры. Проверь, что папка src на месте.');
    if (window.__subwayBooted) return;
    window.__subwayBooted = true;

    SS.persist = persist;
    SS.checksum = checksum;

    const loaded = loadSave();
    SS.save = loaded.save;

    const anti = new SS.AntiCheat();
    SS.anti = anti;
    let game, ui;

    try {
      game = new SS.Game($('gameCanvas'));
    } catch (err) {
      game = new SS.Game(document.createElement('canvas'));
      console.error(err);
    }
    SS.game = game;
    game.anti = anti;
    game.setLoadout(SS.save.char, SS.save.board, SS.save.trail);

    ui = new SS.UI();
    SS.ui = ui;
    game.onRunEnd = result => ui.onRunEnd(result);
    game.onPauseKey = () => ui.handlePauseKey();
    ui.anti = anti;
    ui.game = game;

    anti.on('snapshot', () => game.getSnapshot());
    anti.on('autopause', () => ui.onAutoPause());
    anti.on('persist', () => persist());
    anti.on('violation', v => ui.onViolation(v));
    anti.on('change', () => ui.onAntiChange());
    anti.on('ban', b => ui.onBan(b));
    anti.on('unban', () => ui.onUnban());

    anti.init(SS.save.stats);
    anti.setState('menu');
    anti.suppress(1200); // boot grace so the initial window layout doesn't count as a resize

    // Leaderboard with its own hidden protection. Loading happens after the anti-cheat is ready,
    // so tampering is reported silently and the table is rebuilt clean.
    SS.Leaderboard.onViolation = (ruleId, detail) => anti.report(ruleId, detail);
    const lbLoaded = SS.Leaderboard.init();
    if (lbLoaded && lbLoaded.tampered) {
      anti.report('LB_STORAGE_TAMPER', lbLoaded.reason || 'Целостность таблицы лидеров нарушена.', 60);
    }

    if (loaded.fresh) persist();
    if (loaded.tampered) {
      anti.report('STORAGE_TAMPER', 'Контрольная сумма сохранения не совпала с эталоном. Кто-то трогал localStorage руками.', 55);
    }

    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      try {
        anti.update(dt);
        game.tick(dt);
        game.render();
        ui.tick(now);
      } catch (err) {
        console.error(err);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function start() {
    try { boot(); }
    catch (err) { console.error(err); showBootError(err && err.message ? err.message : String(err)); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
