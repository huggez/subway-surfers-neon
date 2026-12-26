/* Subway Surfers: Neon Edition — leaderboard with its own hidden protection.
   Rival entries are generated deterministically in code (never stored), player entries are stored in
   localStorage under SS.LB_KEY with a table checksum and a per-entry signature. Every submitted or
   loaded entry is checked against the game's physics, and the rating value 1488 is forbidden. */
(function () {
  'use strict';
  const SS = window.SS;

  const LB_SALT = '|subway-surfers-neon|leaders|v1|';
  const LB_VERSION = '1';
  const MAX_STORED = 50;
  const MAX_BOARD = 50;
  const LIMITS = { score: 5000000, distance: 10000000, coins: 1000000, duration: 300000 };

  const RIVAL_NAMES = [
    'Тень', 'Вихрь', 'Нео', 'Спарк', 'Комета', 'Гром', 'Феникс', 'Зевс', 'Кибер', 'Молния',
    'Турбо', 'Блэйз', 'Нова', 'Оникс', 'Фантом', 'Тайфун', 'Импульс', 'Космос', 'Атлас', 'Джет',
    'Рокет', 'Квант', 'Протон', 'Эхо', 'Мираж', 'Шторм', 'Кобра', 'Титан', 'Дрифт', 'Макс',
    'Лиса', 'Аякс', 'Рэй', 'Соня', 'Зум'
  ];

  /* ---------- hashing (FNV-1a + reverse mixing) ---------- */
  function hashStr(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    let h2 = 0x9e3779b9;
    for (let i = s.length - 1; i >= 0; i--) { h2 ^= s.charCodeAt(i); h2 = Math.imul(h2, 0x85ebca6b); h2 ^= h2 >>> 13; }
    return (h >>> 0).toString(36) + '.' + (h2 >>> 0).toString(36) + '.' + s.length.toString(36);
  }

  function sigOf(e) {
    return hashStr([e.id, e.name, e.score, e.distance, e.coins, e.duration, e.ts].join('|') + LB_SALT + LB_VERSION);
  }
  function checksumOf(entries) {
    return hashStr(JSON.stringify(entries) + LB_SALT + 'sum|' + LB_VERSION);
  }

  function cleanName(name) {
    return String(name == null ? '' : name)
      .replace(/[<>{}\\]/g, '')
      .replace(/[\u0000-\u001f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 16) || 'Игрок';
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function cmp(a, b) {
    if (b.score !== a.score) return b.score - a.score;
    if (b.distance !== a.distance) return b.distance - a.distance;
    if (a.ts !== b.ts) return a.ts - b.ts;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }

  /* ---------- deterministic rivals (generated in code, always "clean") ---------- */
  function buildRivals() {
    const rng = mulberry32(0x51a7e5);
    const baseTs = 1767225600000; // stable pseudo-timestamps so the order never changes between visits
    const out = [];
    for (let i = 0; i < RIVAL_NAMES.length; i++) {
      const target = Math.max(120, Math.round(400 * Math.pow(1.1105, i) * (0.93 + rng() * 0.14)));
      const avgSpeed = 23 + rng() * 11;        // 23..34 m/s
      const coinRate = 0.04 + rng() * 0.09;    // 0.04..0.13 coins per metre
      const mult = 1 + rng() * 0.38;           // average scoring multiplier from x2 power-ups
      const cMult = 1 + rng() * 0.45;
      const denom = 0.85 * mult + 10 * coinRate * cMult;
      const distance = Math.max(20, Math.round(target / denom));
      const coins = Math.round(distance * coinRate);
      const duration = Math.round((distance / avgSpeed) * 1000) / 1000;
      out.push({
        id: 'rival_' + i,
        name: RIVAL_NAMES[i],
        score: SS.rating(target),
        distance, coins, duration,
        ts: baseTs - i * 5400000 - Math.round(rng() * 3000000),
        bot: true
      });
    }
    return out;
  }

  class Leaderboard {
    constructor() {
      this.entries = [];      // player entries only (stored in localStorage)
      this.rivals = buildRivals();
      this.onViolation = null; // callback (ruleId, detail) => void — wired to the hidden anti-cheat
      this.loaded = false;
    }

    _violate(ruleId, detail) {
      if (typeof this.onViolation === 'function') {
        try { this.onViolation(ruleId, detail); } catch (e) { /* never break the game because of protection */ }
      }
    }

    /* ---------- loading / saving ---------- */
    init() {
      this.rivals = buildRivals();
      const res = this._load();
      this.loaded = true;
      if (res.tampered) { this.entries = []; this._save(); }
      return res;
    }

    _load() {
      let raw = null;
      try { raw = localStorage.getItem(SS.LB_KEY); }
      catch (e) { return { tampered: false, fresh: true, entries: 0 }; }
      if (!raw) return { tampered: false, fresh: true, entries: 0 };
      let env = null;
      try { env = JSON.parse(raw); }
      catch (e) { return { tampered: true, reason: 'Таблица лидеров не читается как JSON.' }; }
      if (!env || typeof env !== 'object' || !Array.isArray(env.entries) || typeof env.sum !== 'string') {
        return { tampered: true, reason: 'Структура таблицы лидеров повреждена.' };
      }
      if (env.sum !== checksumOf(env.entries)) {
        return { tampered: true, reason: 'Контрольная сумма таблицы лидеров не совпала.' };
      }
      const valid = [];
      let dropped = 0;
      for (const e of env.entries) {
        if (!e || typeof e !== 'object' || Array.isArray(e)) { dropped++; continue; }
        const clean = {
          id: String(e.id == null ? '' : e.id), name: typeof e.name === 'string' ? e.name : '',
          score: e.score, distance: e.distance, coins: e.coins, duration: e.duration, ts: e.ts,
          sig: typeof e.sig === 'string' ? e.sig : ''
        };
        const chk = this._check(clean);
        if (!chk.ok || clean.sig !== sigOf(clean)) { dropped++; continue; }
        valid.push(clean);
      }
      this.entries = valid.sort(cmp);
      if (dropped > 0) return { tampered: true, reason: 'Подпись или содержимое ' + dropped + ' записей таблицы лидеров не совпали.' };
      return { tampered: false, fresh: false, entries: valid.length };
    }

    _save() {
      try {
        const clean = this.entries.map(e => {
          const o = { id: e.id, name: e.name, score: e.score, distance: e.distance, coins: e.coins, duration: e.duration, ts: e.ts };
          o.sig = sigOf(o);
          return o;
        });
        this.entries = clean;
        localStorage.setItem(SS.LB_KEY, JSON.stringify({ entries: clean, sum: checksumOf(clean) }));
        return true;
      } catch (e) { return false; }
    }

    /* ---------- plausibility / integrity checks ---------- */
    _check(e) {
      const score = Number(e.score), distance = Number(e.distance), coins = Number(e.coins);
      const duration = Number(e.duration), ts = Number(e.ts);
      if (![score, distance, coins, duration, ts].every(Number.isFinite)) {
        return { ok: false, rule: 'LB_FORGERY', detail: 'Заявка содержит нечисловые значения очков, дистанции, монет или времени.' };
      }
      if (!Number.isInteger(score) || !Number.isInteger(distance) || !Number.isInteger(coins)) {
        return { ok: false, rule: 'LB_FORGERY', detail: 'Очки, дистанция и монеты должны быть целыми числами.' };
      }
      if (score === SS.FORBIDDEN_RATING) {
        return { ok: false, rule: 'LB_FORBIDDEN_RATING', detail: 'Попытка записать в таблицу лидеров рейтинг 1488. Это значение запрещено.' };
      }
      if (typeof e.name !== 'string' || !e.name.trim() || e.name.length > 16 || /[<>{}\u0000-\u001f]/.test(e.name)) {
        return { ok: false, rule: 'LB_FORGERY', detail: 'Недопустимое имя игрока в заявке.' };
      }
      if (score < 1 || distance < 1 || coins < 0 || !(duration >= 1) || !(ts > 0)) {
        return { ok: false, rule: 'LB_FORGERY', detail: 'Заявка содержит невозможные нулевые или отрицательные значения.' };
      }
      if (score > LIMITS.score || distance > LIMITS.distance || coins > LIMITS.coins || duration > LIMITS.duration) {
        return { ok: false, rule: 'LB_FORGERY', detail: 'Одно из значений заявки выходит за абсолютные лимиты игры.' };
      }
      // Scoring physics: 0.85 points per metre (x1..x2 for whole run) + 10 points per coin (x1..x2).
      const maxScore = 1.7 * (distance + 1) + 20 * coins + 10;
      const minScore = 0.75 * distance - 30;
      if (score > maxScore) {
        return { ok: false, rule: 'LB_FORGERY', detail: 'Очки (' + score + ') превышают физически возможный максимум для дистанции ' + distance + ' м и ' + coins + ' монет (' + Math.floor(maxScore) + ').' };
      }
      if (score < minScore) {
        return { ok: false, rule: 'LB_FORGERY', detail: 'Очки (' + score + ') неправдоподобно малы для дистанции ' + distance + ' м.' };
      }
      // Coin density: even magnet runs cannot collect more than ~1 coin per metre.
      if (coins > 1.5 * distance + 40) {
        return { ok: false, rule: 'LB_FORGERY', detail: 'Монет (' + coins + ') слишком много для дистанции ' + distance + ' м.' };
      }
      // Time vs speed: speed is always between 15.5 and 37 m/s.
      if (distance > 37.5 * duration + 2) {
        return { ok: false, rule: 'LB_FORGERY', detail: 'Дистанция ' + distance + ' м за ' + duration + ' с превышает максимальную скорость.' };
      }
      if (duration > (distance + 2) / 15 + 1) {
        return { ok: false, rule: 'LB_FORGERY', detail: 'Дистанция ' + distance + ' м за ' + duration + ' с не сходится с минимальной скоростью.' };
      }
      return { ok: true };
    }

    /* ---------- submission ---------- */
    submit(raw) {
      if (!raw || typeof raw !== 'object') return { accepted: false, reason: 'bad_request' };
      const entry = {
        id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        name: cleanName(raw.name),
        score: Math.floor(Number(raw.score) || 0),
        distance: Math.floor(Number(raw.distance) || 0),
        coins: Math.floor(Number(raw.coins) || 0),
        duration: Math.round((Number(raw.duration) || 0) * 1000) / 1000,
        ts: Date.now()
      };
      const chk = this._check(entry);
      if (!chk.ok) {
        this._violate(chk.rule || 'LB_FORGERY', chk.detail || 'Заявка не прошла проверку.');
        return { accepted: false, reason: chk.rule || 'LB_FORGERY', detail: chk.detail || '' };
      }
      entry.sig = sigOf(entry);
      this.entries.push(entry);
      this.entries.sort(cmp);
      if (this.entries.length > MAX_STORED) this.entries.length = MAX_STORED;
      this._save();
      return { accepted: true, entry, rank: this.rankOf(entry.id) };
    }

    /* ---------- read API for the UI ---------- */
    _all() {
      return this.rivals.concat(this.entries).sort(cmp);
    }

    rankOf(id) {
      const idx = this._all().findIndex(e => e.id === id);
      return idx < 0 ? null : idx + 1;
    }

    getBoard(limit) {
      const all = this._all().slice(0, limit || MAX_BOARD);
      return all.map((e, i) => ({
        rank: i + 1, id: e.id, name: e.name, score: e.score, distance: e.distance, coins: e.coins,
        bot: !!e.bot
      }));
    }

    /* Best player's placement across the whole table (even outside the top-50). */
    playerSummary() {
      const all = this._all();
      const idx = all.findIndex(e => !e.bot);
      if (idx < 0) return null;
      const e = all[idx];
      return { rank: idx + 1, total: all.length, name: e.name, score: e.score, distance: e.distance };
    }

    reset() {
      this.entries = [];
      this.rivals = buildRivals();
      this._save();
    }
  }

  SS.Leaderboard = new Leaderboard();
})();
