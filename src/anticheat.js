/* Subway Surfers: Neon Edition — silent paranoid (parody) client-side anti-cheat.
   Works completely invisibly: no UI, no toasts, no reports. Violations only raise suspicion;
   at 100% a "connection lost" overlay blocks the game for the ban duration. */
(function () {
  'use strict';
  const SS = window.SS;
  const C = SS.clamp, R = SS.rand;

  const COOLDOWNS = {
    TAB_SWITCH: 2500, FOCUS_LOST: 3500, WINDOW_RESIZE: 2500, DEVTOOLS_KEYS: 1200, DEVTOOLS_VIEWPORT: 6000,
    CONTEXT_MENU: 1500, COPY_ATTEMPT: 1800, AUTOMATION: 6000, MACRO_SPAM: 2500, CLICK_BOT: 2500,
    AIR_JUMP: 600, AIR_ROLL: 800, ROLL_SPAM: 900, JUMP_ROLL: 900, OUT_OF_BOUNDS: 1100,
    TIME_WARP: 3000, FPS_ANOMALY: 8000, COIN_INTEGRITY: 2500, SCORE_INTEGRITY: 2500, MOTION_INTEGRITY: 2500,
    NATIVE_HOOK: 6000, HONEYPOT: 500, FORBIDDEN_ACTION: 0, STORAGE_TAMPER: 0, CLOCK_SKEW: 6000, SNEEZE_AUDIT: 1200,
    LB_FORGERY: 3000, LB_STORAGE_TAMPER: 0, LB_FORBIDDEN_RATING: 1000
  };

  const BAN_DURATIONS = [15, 25, 35, 50, 70, 95, 125, 160, 200, 240];
  const MOVE_CODES = ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];
  const HONEYPOTS = ['cheat', 'cheatMenu', 'hack', 'modMenu', 'freeCoins', 'infiniteCoins', 'godMode', 'autoClicker', 'aimbot', 'wallhack', 'speedHack', 'flyHack', '__cheat', '__hack', 'cheatEngine', 'Cheat', 'Hack', 'CHEAT_MENU'];
  const FORBIDDEN_COMBO = ['KeyI', 'KeyJ', 'KeyC', 'KeyK'];

  class AntiCheat {
    constructor() {
      this.rules = {};
      for (const r of SS.AC_RULES) this.rules[r.id] = r;
      this.suspicion = 0;
      this.banned = false;
      this.ban = null;
      this.state = 'menu';
      this.violations = [];
      this.sinceBan = [];
      this.lastReport = {};
      this.stats = { bans: 0, violations: 0, maxSuspicion: 0 };
      this.callbacks = {};
      this.graceUntil = 0;
      this.lastInputAt = 0;
      this.nextAudit = 0;
      this.nextIntegrity = 0;
      this.nextHookCheck = 0;
      this.nextViewport = 0;
      this.nextFpsCheck = 0;
      this.suppressAllUntil = 0;
      this.lastSnapshot = null;
      this.lastSnapshotAt = 0;
      this.natives = [];
      this.keyTimes = [];
      this.clickTimes = [];
      this.fps = { t0: 0, frames: 0, value: 60 };
      this.lastPerf = 0;
      this.lastClock = Date.now();
      this.timeWarpGuard = 0;
      this.resizeTimer = null;
      this.initialized = false;
      this._bind();
    }

    _bind() {
      const self = this;
      this.handlers = {
        keydown: e => self.onKeyDown(e),
        contextmenu: e => {
          e.preventDefault();
          if (self.banned) return;
          self.report('CONTEXT_MENU', 'Правая кнопка мыши. Что вы надеялись там увидеть?');
        },
        copy: e => self.onClipboard(e, 'copy'),
        cut: e => self.onClipboard(e, 'cut'),
        paste: e => self.onClipboard(e, 'paste'),
        selectstart: e => self.onClipboard(e, 'selectstart'),
        visibilitychange: () => self.onVisibility(),
        blur: () => {
          if (self.banned || document.hidden) return;
          if (self.state === 'running') self.report('FOCUS_LOST', 'Окно потеряло фокус. Попытка отвлечь античит.');
        },
        resize: () => {
          clearTimeout(self.resizeTimer);
          self.resizeTimer = setTimeout(() => self.onResize(), 450);
        },
        pointerdown: e => self.onPointerDown(e)
      };
    }

    init(stats) {
      if (stats) this.applyStats(stats);
      if (this.initialized) return;
      this.initialized = true;
      const h = this.handlers;
      window.addEventListener('keydown', h.keydown, true);
      window.addEventListener('contextmenu', h.contextmenu, true);
      window.addEventListener('copy', h.copy, true);
      window.addEventListener('cut', h.cut, true);
      window.addEventListener('paste', h.paste, true);
      document.addEventListener('selectstart', h.selectstart, true);
      document.addEventListener('visibilitychange', h.visibilitychange);
      window.addEventListener('blur', h.blur);
      window.addEventListener('resize', h.resize);
      window.addEventListener('pointerdown', h.pointerdown, true);
      this.installHoneypots();
      this.captureNatives();
      const now = performance.now();
      this.lastPerf = now;
      this.lastClock = Date.now();
      this.nextHookCheck = now + 2200;
      this.nextViewport = now + 1800;
    }

    on(evt, fn) { this.callbacks[evt] = fn; return this; }
    emit(evt, data) { if (typeof this.callbacks[evt] === 'function') this.callbacks[evt](data); }
    persist() { this.emit('persist'); }

    installHoneypots() {
      const self = this;
      for (const name of HONEYPOTS) {
        try {
          if (Object.prototype.hasOwnProperty.call(window, name)) continue;
          Object.defineProperty(window, name, {
            configurable: true,
            enumerable: false,
            get() {
              self.report('HONEYPOT', 'Обращение к запрещённому объекту window.' + name + '. Приманка сработала.');
              return undefined;
            }
          });
        } catch (e) { /* ignore */ }
      }
    }

    captureNatives() {
      const list = [
        [window, 'requestAnimationFrame', 'requestAnimationFrame'], [window, 'cancelAnimationFrame', 'cancelAnimationFrame'],
        [window, 'setTimeout', 'setTimeout'], [window, 'setInterval', 'setInterval'],
        [performance, 'now', 'performance.now'], [Date, 'now', 'Date.now'], [JSON, 'parse', 'JSON.parse'], [JSON, 'stringify', 'JSON.stringify'],
        [Storage.prototype, 'getItem', 'Storage.getItem'], [Storage.prototype, 'setItem', 'Storage.setItem'], [Storage.prototype, 'removeItem', 'Storage.removeItem'],
        [EventTarget.prototype, 'addEventListener', 'EventTarget.addEventListener'],
        [CanvasRenderingContext2D.prototype, 'fillRect', 'Canvas.fillRect'], [CanvasRenderingContext2D.prototype, 'drawImage', 'Canvas.drawImage']
      ];
      this.natives = [];
      for (const [obj, key, label] of list) {
        if (obj && typeof obj[key] === 'function') this.natives.push({ obj, key, label, fn: obj[key] });
      }
    }

    checkNatives(now) {
      for (const n of this.natives) {
        if (n.obj[n.key] !== n.fn) {
          this.report('NATIVE_HOOK', 'Функция ' + n.label + ' была перехвачена или подменена.');
          this.captureNatives();
          break;
        }
      }
    }

    setState(state) {
      if (this.banned && state !== 'banned') return;
      const prev = this.state;
      this.state = state;
      if (state === 'running' && prev !== 'running') {
        const now = performance.now();
        this.lastInputAt = now;
        this.lastSnapshot = null;
        this.graceUntil = now + 2600;
        this.nextAudit = now + R(7000, 11000);
        this.nextIntegrity = now + 1000;
        this.keyTimes = [];
        this.clickTimes = [];
      }
    }

    noteInput() {
      this.lastInputAt = performance.now();
    }

    suppress(ms) {
      this.suppressAllUntil = performance.now() + (ms || 1800);
    }

    /* Core report pipeline */
    report(ruleId, detail, pointsOverride) {
      if (this.banned) return null;
      const rule = this.rules[ruleId];
      if (!rule) return null;
      const now = performance.now();
      const cd = COOLDOWNS[ruleId] != null ? COOLDOWNS[ruleId] : 1000;
      if (this.lastReport[ruleId] && now - this.lastReport[ruleId] < cd) return null;
      this.lastReport[ruleId] = now;
      const points = pointsOverride != null ? pointsOverride : rule.points;
      this.suspicion = C(this.suspicion + points, 0, 100);
      this.stats.violations++;
      if (this.suspicion > this.stats.maxSuspicion) this.stats.maxSuspicion = this.suspicion;
      const entry = {
        key: ruleId, rule: rule.name, detail: detail || rule.desc, points,
        at: Date.now(), suspicion: Math.round(this.suspicion)
      };
      this.violations.unshift(entry);
      if (this.violations.length > 80) this.violations.length = 80;
      this.sinceBan.push(entry);
      if (this.sinceBan.length > 14) this.sinceBan.shift();
      this.emit('violation', entry);
      this.persist();
      if (this.suspicion >= 100) this.triggerBan(rule, detail);
      else this.emit('change');
      return entry;
    }

    triggerBan(rule, detail) {
      if (this.banned) return;
      this.banned = true;
      this.suspicion = 100;
      this.state = 'banned';
      this.stats.bans++;
      const idx = Math.min(this.stats.bans - 1, BAN_DURATIONS.length - 1);
      const reason = SS.pick(SS.BAN_REASONS);
      this.ban = {
        id: '#' + Math.random().toString(16).slice(2, 8).toUpperCase(),
        reason,
        triggerRule: rule ? rule.name : 'Подозрительная личность',
        triggerDetail: detail || '',
        duration: BAN_DURATIONS[idx],
        startedAt: Date.now(),
        endsAt: Date.now() + BAN_DURATIONS[idx] * 1000,
        appealUsed: false,
        list: this.sinceBan.slice(-8).reverse()
      };
      this.emit('ban', this.ban);
      this.persist();
      this.emit('change');
    }

    extendBan(seconds) {
      if (!this.ban) return;
      this.ban.duration += seconds;
      this.ban.endsAt += seconds * 1000;
    }

    acceptBan() {
      if (!this.banned) return;
      this.banned = false;
      this.ban = null;
      this.sinceBan = [];
      this.suspicion = 22;
      this.lastSnapshot = null;
      const now = performance.now();
      this.graceUntil = now + 3000;
      this.lastPerf = now;
      this.lastClock = Date.now();
      this.nextAudit = now + 8500;
      this.emit('unban');
      this.emit('change');
    }

    resetAll() {
      this.suspicion = 0;
      this.banned = false;
      this.ban = null;
      this.state = 'menu';
      this.violations = [];
      this.sinceBan = [];
      this.lastReport = {};
      this.stats = { bans: 0, violations: 0, maxSuspicion: 0 };
      this.lastSnapshot = null;
      this.emit('change');
    }

    applyStats(stats) {
      if (!stats) return;
      this.stats.bans = stats.bans || 0;
      this.stats.violations = stats.violations || 0;
      this.stats.maxSuspicion = stats.maxSuspicion || 0;
    }

    serializeStats() { return Object.assign({}, this.stats); }

    getStatus() {
      if (this.banned) return { label: 'ЗАБАНЕН', cls: 'ban', level: 5 };
      if (this.suspicion >= 80) return { label: 'КРИТИЧЕСКАЯ ЗОНА', cls: 'crit', level: 4 };
      if (this.suspicion >= 55) return { label: 'НА КОНТРОЛЕ', cls: 'warn', level: 3 };
      if (this.suspicion >= 25) return { label: 'ПОВЫШЕННОЕ ВНИМАНИЕ', cls: 'watch', level: 2 };
      return { label: 'НАБЛЮДЕНИЕ', cls: 'ok', level: 1 };
    }

    /* ---------- event handlers ---------- */
    isEditable(target) {
      if (!target) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    }

    onKeyDown(e) {
      const code = e.code, mod = e.ctrlKey || e.metaKey;
      const editable = this.isEditable(e.target);
      // Developer / save shortcuts
      if (code === 'F12') {
        e.preventDefault();
        this.report('DEVTOOLS_KEYS', 'Нажата клавиша F12. Инструменты разработчика под запретом.');
        return;
      }
      if (mod && e.shiftKey && FORBIDDEN_COMBO.includes(code)) {
        e.preventDefault();
        this.report('DEVTOOLS_KEYS', 'Нажата комбинация Ctrl+Shift+' + code.replace('Key', '') + '. Консоль — для читеров.');
        return;
      }
      if (mod && code === 'KeyU') {
        e.preventDefault();
        this.report('DEVTOOLS_KEYS', 'Ctrl+U — попытка посмотреть исходный код. Античит уже посмотрел.');
        return;
      }
      if (mod && (code === 'KeyS' || code === 'KeyP')) {
        e.preventDefault();
        this.report('DEVTOOLS_KEYS', (code === 'KeyS' ? 'Ctrl+S' : 'Ctrl+P') + ' — попытка сохранить или распечатать улики.');
        return;
      }
      if (code === 'PrintScreen') {
        this.report('DEVTOOLS_KEYS', 'PrintScreen. Скриншот игры — это копирование защищённых пикселей.');
        return;
      }
      if (mod && ['KeyC', 'KeyX', 'KeyA'].includes(code)) {
        if (editable) return;
        if (this.state === 'running' || this.state === 'paused') {
          e.preventDefault();
          this.report('COPY_ATTEMPT', 'Ctrl+' + code.replace('Key', '') + ' во время игры. Копирование контента?');
        }
        return;
      }
      // Movement pattern analysis
      if (this.state === 'running' && !e.repeat && MOVE_CODES.includes(code)) {
        const now = performance.now();
        this.noteInput();
        this.keyTimes.push(now);
        while (this.keyTimes.length && now - this.keyTimes[0] > 1600) this.keyTimes.shift();
        const inLastSecond = this.keyTimes.filter(t => now - t <= 1000);
        if (inLastSecond.length >= 9) {
          this.report('MACRO_SPAM', inLastSecond.length + ' нажатий за секунду. Микромакрос?', undefined);
          this.keyTimes = this.keyTimes.slice(-2);
        } else if (this.keyTimes.length >= 6) {
          const ts = this.keyTimes.slice(-6);
          const iv = [];
          for (let i = 1; i < ts.length; i++) iv.push(ts[i] - ts[i - 1]);
          const mean = iv.reduce((a, b) => a + b, 0) / iv.length;
          const dev = Math.sqrt(iv.reduce((a, b) => a + (b - mean) * (b - mean), 0) / iv.length);
          if (dev < 9 && mean > 35 && mean < 650) {
            this.report('AUTOMATION', 'Интервал между нажатиями ' + mean.toFixed(1) + ' мс ± ' + dev.toFixed(1) + ' мс. Слишком ровно для человека.');
            this.keyTimes = this.keyTimes.slice(-2);
          }
        }
      }
    }

    onClipboard(e, kind) {
      if (this.banned) return;
      if (this.isEditable(e.target) && (kind === 'paste' || kind === 'copy' || kind === 'cut')) return;
      if (this.state === 'running' || this.state === 'paused') {
        e.preventDefault();
        const names = { copy: 'Копирование', cut: 'Вырезание', paste: 'Вставка', selectstart: 'Выделение текста' };
        this.report('COPY_ATTEMPT', names[kind] + ' во время игры. Данные под защитой.');
      }
    }

    onVisibility() {
      if (this.banned || !document.hidden) return;
      if (this.state === 'running') {
        this.report('TAB_SWITCH', 'Вкладка свёрнута или переключена во время забега. Попытка скрыться от античита.');
        this.emit('autopause', 'hidden');
      } else if (this.state === 'paused') {
        const now = performance.now();
        if (!this._lastPausedHide || now - this._lastPausedHide > 3500) {
          this._lastPausedHide = now;
          this.report('TAB_SWITCH', 'Игрок отошёл от паузы. Проверяет, не смотрит ли античит.', 9);
        }
      }
    }

    onResize() {
      if (this.banned) return;
      const now = performance.now();
      if (now < this.suppressAllUntil || document.hidden) return;
      if (this.state !== 'running') return;
      const fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
      if (!fine) return;
      this.report('WINDOW_RESIZE', 'Размер окна изменён на ' + window.innerWidth + '×' + window.innerHeight + '. Ресайз без разрешения.');
    }

    onPointerDown(e) {
      if (this.state !== 'running' || this.banned) return;
      if (e.target && e.target.closest && e.target.closest('#mobileControls, #hud button')) return;
      const now = performance.now();
      this.clickTimes.push(now);
      while (this.clickTimes.length && now - this.clickTimes[0] > 1400) this.clickTimes.shift();
      if (this.clickTimes.length >= 8) {
        this.report('CLICK_BOT', ' ' + this.clickTimes.length + ' кликов за 1.4 секунды. Похоже на автокликер.');
        this.clickTimes = [];
      }
    }

    /* ---------- periodic checks (called from RAF loop) ---------- */
    update(dt) {
      const now = performance.now();
      const wall = Date.now();
      const rawDt = (now - this.lastPerf) / 1000;
      // FPS sample (always)
      if (this.fps.t0 === 0) { this.fps.t0 = now; this.fps.frames = 0; }
      this.fps.frames++;
      const fpsElapsed = (now - this.fps.t0) / 1000;
      if (fpsElapsed >= 1.5) {
        const fps = this.fps.frames / fpsElapsed;
        this.fps.value = fps;
        if (!this.banned && this.state === 'running' && now > this.graceUntil) {
          if (fps > 300) this.report('FPS_ANOMALY', 'Частота кадров ' + Math.round(fps) + ' FPS. Ускорение времени через requestAnimationFrame?');
          else if (fps < 11) this.report('FPS_ANOMALY', 'Частота кадров ' + Math.round(fps) + ' FPS. Замедление времени — тоже чит.', 10);
        }
        this.fps.t0 = now;
        this.fps.frames = 0;
      }
      if (this.banned) {
        this.lastPerf = now; this.lastClock = wall;
        return;
      }
      // Time warp: a single unusually long frame during a run
      if (this.state === 'running' && rawDt > 0.26 && rawDt < 2 && now > this.graceUntil) {
        this.report('TIME_WARP', 'Кадр длился ' + Math.round(rawDt * 1000) + ' мс. Скачок времени в середине забега.');
      }
      // Clock skew (wall clock vs monotonic clock)
      if (this.lastPerf > 0) {
        const dWall = wall - this.lastClock;
        const dPerf = now - this.lastPerf;
        if (Math.abs(dWall - dPerf) > 3500 && dPerf < 15000) {
          this.report('CLOCK_SKEW', 'Системные часы разошлись с монотонными на ' + Math.round(dWall - dPerf) + ' мс. Манипуляция временем?');
        }
      }
      this.lastPerf = now;
      this.lastClock = wall;

      // Graceful suspicion decay only while actively running
      if (this.state === 'running' && this.suspicion > 0) {
        const rate = this.suspicion >= 60 ? 0.9 : 1.35;
        this.suspicion = Math.max(0, this.suspicion - rate * Math.min(dt || 0, 0.1));
      }
      // Native hooks
      if (now >= this.nextHookCheck) {
        this.nextHookCheck = now + 2200;
        this.checkNatives(now);
      }
      // Devtools viewport heuristic
      if (now >= this.nextViewport) {
        this.nextViewport = now + 2800;
        if (this.state === 'running' && now > this.suppressAllUntil && now > this.graceUntil && !document.hidden) {
          const fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
          const ow = window.outerWidth, oh = window.outerHeight, iw = window.innerWidth, ih = window.innerHeight;
          if (fine && ow > 0 && oh > 0 && ((ow - iw) > 200 || (oh - ih) > 240)) {
            this.report('DEVTOOLS_VIEWPORT', 'Вьюпорт ' + iw + '×' + ih + ' против окна ' + ow + '×' + oh + '. Похоже, открыты инструменты разработчика.');
          }
        }
      }
      if (this.state === 'running' && now > this.graceUntil) {
        if (now >= this.nextIntegrity) {
          this.nextIntegrity = now + 1000;
          this.checkIntegrity(now);
        }
        if (now >= this.nextAudit) {
          const hot = this.suspicion >= 55;
          this.nextAudit = now + (this.banned ? 999999 : R(hot ? 6500 : 10500, hot ? 10500 : 18000));
          this.ambientAudit(now);
        }
        if (now - this.lastInputAt > 26000) {
          this.lastInputAt = now;
          this.report('SNEEZE_AUDIT', 'Игрок 26 секунд не подавал признаков жизни. Слишком спокойно. Подозрительно.', 4);
        }
      }
    }

    ambientAudit(now) {
      const r = SS.pick(SS.SNEEZE_REPORTS);
      this.report('SNEEZE_AUDIT', r.detail, r.points);
    }

    getSnapshot() {
      return this.callbacks.snapshot ? this.callbacks.snapshot() : null;
    }

    checkIntegrity(now) {
      const s = this.getSnapshot();
      if (!s) return;
      if (this.lastSnapshot && s.runId === this.lastSnapshot.runId) {
        const dtWall = C((now - this.lastSnapshotAt) / 1000, 0.5, 2.2);
        const prev = this.lastSnapshot;
        if (![0, 1, 2].includes(s.lane) || Math.abs(s.x) > SS.GAME.laneWidth * 1.35) {
          this.report('MOTION_INTEGRITY', 'Игрок обнаружен вне разрешённых полос (x=' + Number(s.x).toFixed(2) + ', полоса ' + s.lane + ').');
        }
        if (!Number.isFinite(s.distance) || s.distance < prev.distance - 2) {
          this.report('MOTION_INTEGRITY', 'Дистанция уменьшилась на ' + (prev.distance - s.distance).toFixed(1) + ' м. Телепортация назад?');
        } else if (s.distance - prev.distance > (s.speed + 12) * dtWall + 4) {
          this.report('MOTION_INTEGRITY', 'Пройдено ' + (s.distance - prev.distance).toFixed(1) + ' м за ' + dtWall.toFixed(2) + ' с. Рывок скорости?');
        }
        if (!Number.isFinite(s.speed) || s.speed < 0 || s.speed > SS.GAME.maxSpeed + 14) {
          this.report('MOTION_INTEGRITY', 'Скорость ' + Number(s.speed).toFixed(1) + ' ед/с выходит за пределы возможного.');
        }
        if (!Number.isInteger(s.coins) || s.coins < 0 || s.coins < prev.coins) {
          this.report('COIN_INTEGRITY', 'Журнал монет несогласован: было ' + prev.coins + ', стало ' + s.coins + '.');
        } else if (s.coins - prev.coins > 32) {
          this.report('COIN_INTEGRITY', 'Прирост монет ' + (s.coins - prev.coins) + ' за секунду. Так не бывает.');
        }
        const dScore = s.score - prev.score;
        const mult = Math.max(1, s.mult || 1);
        const maxScore = (s.speed * 2.4 + 25) * dtWall * mult + 80;
        if (!Number.isFinite(s.score) || dScore < -1) {
          this.report('SCORE_INTEGRITY', 'Очки уменьшились на ' + Math.abs(dScore).toFixed(0) + '. Откат счёта?');
        } else if (dScore > maxScore) {
          this.report('SCORE_INTEGRITY', 'Очки выросли на ' + Math.round(dScore) + ' за ' + dtWall.toFixed(2) + ' с (максимум честного прироста — ' + Math.round(maxScore) + ').');
        }
      }
      this.lastSnapshot = Object.assign({}, s);
      this.lastSnapshotAt = now;
    }

    /* manual scan from the Anti-Cheat report */
    runManualScan() {
      if (this.banned) return [];
      const now = performance.now();
      this.checkNatives(now);
      const fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
      const ow = window.outerWidth, oh = window.outerHeight, iw = window.innerWidth, ih = window.innerHeight;
      if (fine && ow > 0 && oh > 0 && ((ow - iw) > 200 || (oh - ih) > 240)) {
        this.report('DEVTOOLS_VIEWPORT', 'Повторное сканирование: вьюпорт ' + iw + '×' + ih + ' против окна ' + ow + '×' + oh + '.');
      }
      const r = SS.pick(SS.SNEEZE_REPORTS);
      this.report('SNEEZE_AUDIT', 'Внеплановая проверка: ' + r.detail, Math.max(3, r.points - 1));
      return this.violations;
    }
  }

  SS.AntiCheat = AntiCheat;
})();
