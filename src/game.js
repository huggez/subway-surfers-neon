/* Subway Surfers: Neon Edition — pseudo-3D endless runner (part 1: core & input) */
(function () {
  'use strict';
  const SS = window.SS, G = SS.GAME, Art = SS.Art;
  const C = SS.clamp, R = SS.rand;

  function hash01(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const laneX = l => (l - 1) * G.laneWidth;

  const TRAIN_SKINS = [
    { body: '#e63946', dark: '#6f1620', light: '#ff8a92', accent: '#ffd23f', glow: '#ffe08a' },
    { body: '#f4b400', dark: '#7d5900', light: '#ffe066', accent: '#1b1e36', glow: '#fff3b0' },
    { body: '#2ec4b6', dark: '#136a63', light: '#8ff5ec', accent: '#ff5d8f', glow: '#c8fffb' },
    { body: '#4d6bfe', dark: '#243a9c', light: '#9db0ff', accent: '#ffd23f', glow: '#c3d0ff' },
    { body: '#a855f7', dark: '#562287', light: '#d5a8ff', accent: '#4dd7ff', glow: '#e8d4ff' },
    { body: '#ff7a1a', dark: '#8f3d08', light: '#ffb26b', accent: '#fff4e0', glow: '#ffe2c4' }
  ];
  const BLD_PALETTES = [
    { base: '#1f1c4c', dark: '#131033', edge: '#ff4fd8' },
    { base: '#18264a', dark: '#0e1830', edge: '#22d3ee' },
    { base: '#2b1b50', dark: '#170e30', edge: '#c77dff' },
    { base: '#1b1f3d', dark: '#0e1127', edge: '#ffd23f' }
  ];
  const TRAIN_ROUTES = ['A1', 'B2', 'S7', 'M4', 'X9', 'C3'];

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.state = 'menu';
      this.pauseReason = null;
      this.anti = null;
      this.onRunEnd = null;
      this.onPauseKey = null;
      this.W = 1280; this.H = 720; this.dpr = 1;
      this.camDist = 6.5; this.camHeight = 4.2; this.horizon = 250;
      this.focal = 560; this.playerScale = 86; this.nearZ = -5.35;
      this.look = { char: SS.CHARACTERS[0], board: SS.BOARDS[0], trail: SS.TRAILS[0] };
      this.time = 0; this.worldOffset = 0; this.runId = 0;
      this.obstacles = []; this.coins = []; this.powerups = []; this.particles = []; this.popups = [];
      this.power = { magnet: 0, double: 0, shield: 0 };
      this.player = { lane: 1, x: 0, y: 0, vy: 0, jumping: false, rolling: false, rollT: 0, tilt: 0, invuln: 0, squash: 0 };
      this.runCoins = 0; this.score = 0; this.distance = 0; this.speed = 10; this.runT = 0;
      this.shake = 0; this.hurtFlash = 0; this.hintT = 0; this.trailAcc = 0;
      this.nextSpawnZ = 124; this.chunksSincePowerup = 0; this.crashed = false;
      this.runStats = { coins: 0, jumps: 0, rolls: 0, powerups: 0 };
      this.stars = []; this.skylineFar = null; this.skylineNear = null;
      this.resize();
      window.addEventListener('resize', () => this.resize());
      if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(canvas);
      this.bindInput();
      this.startAttract();
    }

    /* ---------- layout / scenery cache ---------- */
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(320, Math.round(rect.width || window.innerWidth || 1280));
      const h = Math.max(240, Math.round(rect.height || window.innerHeight || 720));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
      if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; }
      this.W = w; this.H = h; this.dpr = dpr;
      const ctx = this.ctx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.horizon = h * 0.35;
      this.focal = Math.min(h * 0.80, (w * 0.95 / 7.2) * this.camDist);
      this.playerScale = this.focal / this.camDist;
      this.nearZ = -this.camDist + 1.15;
      this.buildScenery();
    }

    buildScenery() {
      const W = this.W, H = this.H, hor = this.horizon;
      const rnd = mulberry32(20261226);
      const ctx = this.ctx;
      this.skyGrad = ctx.createLinearGradient(0, 0, 0, hor + 12);
      this.skyGrad.addColorStop(0, '#040714'); this.skyGrad.addColorStop(0.4, '#111140');
      this.skyGrad.addColorStop(0.72, '#3a1c6e'); this.skyGrad.addColorStop(0.9, '#a63d86'); this.skyGrad.addColorStop(1, '#ff7e5f');
      this.groundGrad = ctx.createLinearGradient(0, hor, 0, H);
      this.groundGrad.addColorStop(0, '#1c183e'); this.groundGrad.addColorStop(0.4, '#0e1026'); this.groundGrad.addColorStop(1, '#060713');
      this.railGrad = ctx.createLinearGradient(0, hor, 0, H);
      this.railGrad.addColorStop(0, '#5d688f'); this.railGrad.addColorStop(0.35, '#aab8e6'); this.railGrad.addColorStop(1, '#eef3ff');
      this.trackGrad = ctx.createLinearGradient(0, hor, 0, H);
      this.trackGrad.addColorStop(0, '#2a2b58'); this.trackGrad.addColorStop(0.35, '#191b38'); this.trackGrad.addColorStop(1, '#0b0d1e');
      this.sunR = Math.min(W, H) * 0.115;
      this.sunX = W * 0.5; this.sunY = hor - this.sunR * 0.08;
      this.sunGrad = ctx.createLinearGradient(0, this.sunY - this.sunR, 0, this.sunY + this.sunR);
      this.sunGrad.addColorStop(0, '#fff3a8'); this.sunGrad.addColorStop(0.45, '#ff7a5c'); this.sunGrad.addColorStop(1, '#b23ad9');
      this.stars = [];
      for (let i = 0; i < 120; i++) {
        this.stars.push({ x: rnd() * W, y: rnd() * hor * 0.82, r: 0.5 + rnd() * 1.5, ph: rnd() * 6.28, sp: 0.6 + rnd() * 2.2, big: rnd() > 0.93 });
      }
      const makeLayer = (span, minW, maxW, minH, maxH, count) => {
        const items = [];
        let x = 0;
        for (let i = 0; i < count; i++) {
          const w = minW + rnd() * (maxW - minW), h = minH + rnd() * (maxH - minH);
          const wins = [];
          const cols = Math.max(2, Math.floor(w / 13)), rows = Math.max(2, Math.floor(h / 14));
          for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
            if (rnd() > 0.42) wins.push({ x: 4 + c * ((w - 8) / cols), y: 6 + r * ((h - 8) / rows), w: Math.max(1.5, (w - 8) / cols * 0.45), h: Math.max(1.5, (h - 8) / rows * 0.42) });
          }
          items.push({ x, w, h, wins, antenna: rnd() > 0.72, tank: rnd() > 0.78 });
          x += w + 4 + rnd() * 14;
        }
        const scale = span / Math.max(1, x);
        for (const it of items) { it.x *= scale; it.w *= scale; for (const win of it.wins) { win.x *= scale; win.w *= scale; } }
        return { span, items };
      };
      this.skylineFar = makeLayer(W * 1.6, 26, 60, 28, 92, 26);
      this.skylineNear = makeLayer(W * 1.7, 42, 96, 46, 140, 20);
    }

    project(x, y, z) {
      const depth = z + this.camDist;
      if (depth <= 0.35) return null;
      const s = this.focal / depth;
      return { x: this.W * 0.5 + x * s, y: this.horizon + (this.camHeight - y) * s, s };
    }

    /* ---------- loadout / state ---------- */
    setLoadout(charId, boardId, trailId) {
      this.look = { char: SS.getChar(charId), board: SS.getBoard(boardId), trail: SS.getTrail(trailId) };
    }

    startAttract() {
      this.state = 'menu'; this.pauseReason = null; this.crashed = false;
      this.obstacles = []; this.coins = []; this.powerups = []; this.particles = []; this.popups = [];
      this.power = { magnet: 0, double: 0, shield: 0 };
      this.player = { lane: 1, x: 0, y: 0, vy: 0, jumping: false, rolling: false, rollT: 0, tilt: 0, invuln: 0, squash: 0 };
      this.speed = 10; this.worldOffset = 0; this.shake = 0; this.hurtFlash = 0; this.trailAcc = 0;
      this.runCoins = 0; this.score = 0; this.distance = 0; this.runT = 0;
      if (this.anti) this.anti.setState('menu');
      if (SS.sound) SS.sound.duck(false);
    }

    startRun() {
      if (this.anti && this.anti.banned) return false;
      this.runId++;
      this.state = 'playing'; this.pauseReason = null; this.crashed = false;
      this.obstacles = []; this.coins = []; this.powerups = []; this.particles = []; this.popups = [];
      this.power = { magnet: 0, double: 0, shield: 0 };
      this.player = { lane: 1, x: 0, y: 0, vy: 0, jumping: false, rolling: false, rollT: 0, tilt: 0, invuln: 0, squash: 0 };
      this.runCoins = 0; this.score = 0; this.distance = 0; this.speed = G.baseSpeed; this.runT = 0;
      this.nextSpawnZ = 122; this.chunksSincePowerup = 0; this.trailAcc = 0;
      this.shake = 0; this.hurtFlash = 0; this.hintT = 5.5; this.worldOffset = 0;
      this.runStats = { coins: 0, jumps: 0, rolls: 0, powerups: 0 };
      if (this.anti) this.anti.setState('running');
      if (SS.sound) SS.sound.duck(false);
      return true;
    }

    pause(reason) {
      if (this.state !== 'playing') return false;
      this.pauseReason = reason || 'user';
      this.state = 'paused';
      if (this.anti) this.anti.setState('paused');
      if (SS.sound) SS.sound.duck(true);
      return true;
    }

    resume() {
      if (this.state !== 'paused') return false;
      if (this.anti && this.anti.banned) return false;
      this.state = 'playing'; this.pauseReason = null;
      if (this.anti) this.anti.setState('running');
      if (SS.sound) { SS.sound.duck(false); SS.sound.unlock(); }
      return true;
    }

    toMenu() {
      this.startAttract();
    }

    finishRun(reason) {
      const result = {
        score: SS.rating(this.score), distance: Math.floor(this.distance), coins: this.runCoins,
        duration: Math.round(this.runT * 1000) / 1000,
        stats: Object.assign({}, this.runStats), reason, runId: this.runId
      };
      if (reason === 'quit') {
        this.startAttract();
        if (this.onRunEnd) this.onRunEnd(result);
        return result;
      }
      this.state = 'gameover'; this.pauseReason = null; this.crashed = true;
      const p = this.player;
      this.shake = 1; this.hurtFlash = 0.9; this.hintT = 0;
      if (SS.sound) { SS.sound.duck(false); SS.sound.sfx('crash'); }
      this.burst(p.x + 0.1, 1.1, 0.2, 34, this.look.char.hoodie, 'spark', 10);
      this.burst(p.x - 0.2, 1.3, 0.2, 18, this.look.board.glow, 'glow', 8);
      this.burst(p.x, 0.8, 0.2, 10, '#ffd23f', 'spark', 7);
      if (this.anti) this.anti.setState('gameover');
      if (this.onRunEnd) this.onRunEnd(result);
      return result;
    }

    getSnapshot() {
      if (this.state !== 'playing') return null;
      return {
        runId: this.runId, score: this.score, coins: this.runCoins, distance: this.distance,
        speed: this.speed, lane: this.player.lane, x: this.player.x, y: this.player.y,
        rolling: this.player.rolling, mult: this.power.double > 0 ? 2 : 1
      };
    }

    /* ---------- input ---------- */
    bindInput() {
      window.addEventListener('keydown', e => {
        if (this.state !== 'playing' || e.repeat) return;
        const t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
        switch (e.code) {
          case 'KeyA': case 'ArrowLeft': this.input('left'); break;
          case 'KeyD': case 'ArrowRight': this.input('right'); break;
          case 'KeyW': case 'ArrowUp': case 'Space': e.preventDefault(); this.input('jump'); break;
          case 'KeyS': case 'ArrowDown': e.preventDefault(); this.input('roll'); break;
          case 'KeyP': case 'Escape': e.preventDefault(); if (this.onPauseKey) this.onPauseKey(); break;
        }
      });
      // touch swipes on the canvas
      let ts = null;
      this.canvas.addEventListener('touchstart', e => {
        if (this.state !== 'playing' || !e.changedTouches.length) { ts = null; return; }
        const t = e.changedTouches[0]; ts = { x: t.clientX, y: t.clientY, id: t.identifier };
      }, { passive: true });
      this.canvas.addEventListener('touchend', e => {
        if (!ts) return;
        for (const t of e.changedTouches) {
          if (t.identifier !== ts.id) continue;
          const dx = t.clientX - ts.x, dy = t.clientY - ts.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) > 26) {
            if (Math.abs(dx) > Math.abs(dy)) this.input(dx > 0 ? 'right' : 'left');
            else this.input(dy > 0 ? 'roll' : 'jump');
          }
        }
        ts = null;
      }, { passive: true });
      this.canvas.addEventListener('touchmove', e => { if (this.state === 'playing' && e.cancelable) e.preventDefault(); }, { passive: false });
    }

    input(action) {
      if (this.state !== 'playing' || (this.anti && this.anti.banned)) return false;
      if (this.anti) this.anti.noteInput();
      const p = this.player;
      if (action === 'left' || action === 'right') {
        const d = action === 'left' ? -1 : 1;
        const nl = p.lane + d;
        if (nl < 0 || nl > 2) {
          if (this.anti) this.anti.report('OUT_OF_BOUNDS', 'Попытка выехать в несуществующую полосу ' + (nl + 3) + ' (всего полос 3).');
          return false;
        }
        p.lane = nl;
        if (SS.sound) SS.sound.sfx('lane');
        return true;
      }
      if (action === 'jump') {
        if (p.jumping) {
          if (this.anti) this.anti.report('AIR_JUMP', 'Повторный прыжок в воздухе на высоте ' + p.y.toFixed(2) + ' м. Джетпак?');
          return false;
        }
        if (p.rolling) {
          if (this.anti) this.anti.report('JUMP_ROLL', 'Прыжок прямо из подката. Резкая смена состояния — подозрительно.');
          p.rolling = false; p.rollT = 0;
        }
        p.jumping = true; p.vy = G.jumpVel; this.runStats.jumps++;
        if (SS.sound) SS.sound.sfx('jump');
        return true;
      }
      if (action === 'roll') {
        if (p.jumping || p.y > 0.05) {
          if (this.anti) this.anti.report('AIR_ROLL', 'Подкат в воздухе на высоте ' + p.y.toFixed(2) + ' м. Законы физики в замешательстве.');
          p.vy = Math.min(p.vy, -15); p.rolling = true; p.rollT = 0.55; this.runStats.rolls++;
          if (SS.sound) SS.sound.sfx('roll');
          return true;
        }
        if (p.rolling) {
          if (this.anti) this.anti.report('ROLL_SPAM', 'Повторный подкат, когда подкат уже активен.');
          p.rollT = G.rollTime;
          return false;
        }
        p.rolling = true; p.rollT = G.rollTime; this.runStats.rolls++;
        if (SS.sound) SS.sound.sfx('roll');
        return true;
      }
      return false;
    }

    /* ---------- simulation ---------- */
    tick(dt) {
      dt = Math.min(dt || 0.016, 0.035);
      this.time += dt;
      if (this.state === 'playing') {
        this.updatePlaying(dt);
        this.updateParticles(dt, this.speed);
        this.updatePopups(dt);
        if (this.state === 'playing') this.emitTrail(dt);
        this.shake = Math.max(0, this.shake - dt * 3.2);
        this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.2);
        this.hintT = Math.max(0, this.hintT - dt);
      } else if (this.state === 'menu') {
        this.updateAttract(dt);
        this.updateParticles(dt, this.speed);
        this.emitTrail(dt);
      } else if (this.state === 'gameover') {
        this.updateParticles(dt * 0.6, 0);
        this.updatePopups(dt * 0.6);
        this.shake = Math.max(0, this.shake - dt * 2.6);
        this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.8);
      }
    }

    updateAttract(dt) {
      this.speed = 10;
      this.worldOffset += this.speed * dt;
      const p = this.player;
      p.x += (0 - p.x) * Math.min(1, dt * 10);
      p.tilt = Math.sin(this.time * 1.1) * 0.025;
    }

    updatePlaying(dt) {
      const p = this.player;
      this.runT += dt;
      this.speed = G.baseSpeed + (G.maxSpeed - G.baseSpeed) * (1 - Math.exp(-this.distance / 620));
      const moved = this.speed * dt;
      this.distance += moved; this.worldOffset += moved;
      const mult = this.power.double > 0 ? 2 : 1;
      this.score += moved * 0.85 * mult;

      for (const k of ['magnet', 'double', 'shield']) {
        if (this.power[k] > 0) { this.power[k] -= dt; if (this.power[k] < 0) this.power[k] = 0; }
      }
      // lane movement
      const tx = laneX(p.lane);
      p.x += (tx - p.x) * Math.min(1, dt * G.laneSnap);
      if (Math.abs(tx - p.x) < 0.008) p.x = tx;
      p.tilt = C((tx - p.x) * 0.24, -0.24, 0.24);
      // jump
      if (p.jumping || p.y > 0) {
        p.vy -= G.gravity * dt;
        p.y += p.vy * dt;
        if (p.y <= 0) {
          p.y = 0; p.vy = 0;
          if (p.jumping && SS.sound) SS.sound.sfx('land');
          p.jumping = false; p.invuln = Math.max(p.invuln, 0.08);
        }
      }
      if (p.rolling) { p.rollT -= dt; if (p.rollT <= 0) { p.rolling = false; p.rollT = 0; } }
      if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

      // spawning
      this.nextSpawnZ -= moved;
      let guard = 0;
      while (this.nextSpawnZ <= G.spawnZ && guard++ < 4) this.spawnChunk(this.nextSpawnZ);

      // obstacles: move and collide
      for (const obs of this.obstacles) {
        if (obs.ghost) { obs.z -= moved; continue; }
        obs.z -= moved;
        if (obs.z > 135) continue;
        const zw = obs.kind === 'train' ? obs.len / 2 + 0.55 : 0.92;
        if (Math.abs(obs.z) > zw) continue;
        const xw = obs.kind === 'train' ? 1.02 : 1.08;
        if (Math.abs(p.x - obs.x) > xw) continue;
        let hit = false;
        if (obs.kind === 'low') hit = p.y < 0.95;
        else if (obs.kind === 'high') hit = (p.y + (p.rolling ? G.rollHeight : G.playerHeight)) > 1.2;
        else hit = true;
        if (hit && p.invuln <= 0) this.handleCollision(obs);
        if (this.state !== 'playing') return;
      }

      // coins: move, magnet, collect
      const magnetOn = this.power.magnet > 0;
      for (const c of this.coins) {
        if (c.taken) continue;
        c.z -= moved;
        if (c.z < -6 || c.z > 130) continue;
        if (magnetOn && c.z > -1.5 && c.z < 28 && Math.abs(c.x - p.x) < 3.35) {
          const pull = Math.min(1, dt * 7.5);
          c.x += (p.x - c.x) * pull;
          c.y += ((p.y + 0.88) - c.y) * pull;
        }
        if (Math.abs(c.z) < 1.35 && Math.abs(c.x - p.x) < 0.9 && Math.abs(c.y - (p.y + 0.88)) < 1.25) this.collectCoin(c);
      }
      // powerups
      for (const w of this.powerups) {
        if (w.taken) continue;
        w.z -= moved;
        if (w.z < -6) continue;
        if (Math.abs(w.z) < 1.3 && Math.abs(w.x - p.x) < 1.05 && Math.abs(w.y - (p.y + 0.95)) < 1.75) this.activatePowerup(w);
      }
      // cleanup
      this.obstacles = this.obstacles.filter(o => !o.shatter && o.z + (o.len || 0.9) / 2 > -17);
      this.coins = this.coins.filter(c => !c.taken && c.z > -6);
      this.powerups = this.powerups.filter(w => !w.taken && w.z > -6);
    }

    collectCoin(c) {
      c.taken = true;
      this.runCoins++; this.runStats.coins++;
      this.score += 10 * (this.power.double > 0 ? 2 : 1);
      if (SS.sound) SS.sound.sfx('coin');
      this.burst(c.x, c.y, Math.max(c.z, 0.15), 4, '#ffd23f', 'spark', 4);
    }

    activatePowerup(w) {
      w.taken = true;
      const kind = w.kind;
      this.power[kind] = G.powerDuration[kind] || 10;
      this.runStats.powerups++;
      const meta = { magnet: { label: 'МАГНИТ', color: '#ff5d8f' }, double: { label: '×2 ОЧКИ', color: '#ffd23f' }, shield: { label: 'ЩИТ', color: '#4dd7ff' } }[kind];
      this.addPopup(meta.label, meta.color, w.x, 2.35, 0, 1.05);
      if (SS.sound) { SS.sound.sfx('powerup'); if (kind === 'shield') SS.sound.sfx('shield'); }
      this.burst(this.player.x, 1.2, 0.2, 18, meta.color, 'glow', 6);
    }

    handleCollision(obs) {
      if (this.state !== 'playing') return;
      const p = this.player;
      if (p.invuln > 0) return;
      if (this.power.shield > 0) {
        this.power.shield = 0;
        p.invuln = 1.3;
        obs.ghost = true;
        obs.hit = true;
        if (obs.kind !== 'train') obs.shatter = true;
        this.shake = 0.85; this.hurtFlash = 0.55;
        if (SS.sound) SS.sound.sfx('shieldBreak');
        this.addPopup('ЩИТ РАЗБИТ', '#4dd7ff', p.x, 2.3, 0, 1.0);
        this.burst(p.x, 1.2, 0.6, 28, '#4dd7ff', 'spark', 9);
        return;
      }
      this.finishRun('crash');
    }

    emitTrail(dt) {
      const tr = this.look.trail;
      if (!tr || tr.type === 'none') return;
      const rate = tr.type === 'sparks' ? 54 : tr.type === 'bubbles' ? 22 : tr.type === 'matrix' ? 38 : 34;
      this.trailAcc += dt * rate;
      let guard = 0;
      while (this.trailAcc >= 1 && guard++ < 5) { this.trailAcc -= 1; this.spawnTrailParticle(tr); }
    }

    spawnTrailParticle(tr) {
      const p = this.player;
      const x = p.x + R(-0.38, 0.38), y = p.y + R(0.12, 0.34), z = -0.32 - R(0, 0.25);
      if (tr.type === 'sparks') {
        const life = R(0.4, 0.75);
        this.particles.push({ x, y, z, vx: R(-1.5, 1.5), vy: R(0.8, 2.4), vz: R(-0.6, -0.1), life, maxLife: life, color: Math.random() < 0.5 ? tr.c1 : tr.c2, size: R(0.055, 0.12), type: 'spark', grav: 3.4, drag: 0.8 });
      } else if (tr.type === 'bubbles') {
        const life = R(0.8, 1.4);
        this.particles.push({ x, y, z, vx: R(-0.55, 0.55), vy: R(0.35, 1.0), vz: R(-0.35, -0.1), life, maxLife: life, color: Math.random() < 0.5 ? tr.c1 : tr.c2, size: R(0.07, 0.17), type: 'bubble', grav: -0.45, drag: 0.55 });
      } else if (tr.type === 'rainbow') {
        const life = R(0.55, 0.9);
        this.particles.push({ x, y, z, vx: R(-0.55, 0.55), vy: R(0.25, 0.85), vz: R(-0.35, -0.1), life, maxLife: life, hue: (this.time * 260 + Math.random() * 120) % 360, size: R(0.08, 0.15), type: 'glow', grav: 0.5, drag: 0.7 });
      } else if (tr.type === 'matrix') {
        const life = R(0.55, 0.95);
        this.particles.push({ x, y, z, vx: R(-0.8, 0.8), vy: R(0.15, 0.7), vz: R(-0.4, -0.1), life, maxLife: life, color: Math.random() < 0.55 ? tr.c1 : '#d7ffe6', text: SS.pick(['0', '1', '7', '{', '}', '<', '>', '#', '$', 'Ж', '0', '1']), size: R(0.09, 0.16), type: 'text', grav: 0, drag: 0.7 });
      }
    }

    updateParticles(dt, worldSpeed) {
      const arr = this.particles;
      for (let i = arr.length - 1; i >= 0; i--) {
        const q = arr[i];
        q.life -= dt;
        if (q.life <= 0) { arr.splice(i, 1); continue; }
        q.x += q.vx * dt; q.y += q.vy * dt;
        q.z += (q.vz - worldSpeed * (q.drag == null ? 1 : q.drag)) * dt;
        if (q.grav) q.vy -= q.grav * dt;
        if (q.z < -5.6) arr.splice(i, 1);
      }
      if (arr.length > 460) arr.splice(0, arr.length - 460);
    }

    updatePopups(dt) {
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const q = this.popups[i];
        q.life -= dt; q.y += dt * 1.1;
        if (q.life <= 0) this.popups.splice(i, 1);
      }
    }

    addPopup(text, color, x, y, z, life) {
      this.popups.push({ text, color: color || '#ffffff', x: x || 0, y: y || 2, z: z || 0, life: life || 0.9, maxLife: life || 0.9 });
    }

    burst(x, y, z, count, color, type, speed) {
      for (let i = 0; i < count; i++) {
        const a = R(0, Math.PI * 2), sp = R((speed || 6) * 0.3, speed || 6);
        const life = R(0.35, 0.85);
        this.particles.push({
          x: x + R(-0.25, 0.25), y: y + R(-0.25, 0.25), z: z + R(-0.25, 0.25),
          vx: Math.cos(a) * sp, vy: Math.abs(Math.sin(a)) * sp * 1.1 + R(0.5, 2.5), vz: R(-0.8, 0.8),
          life, maxLife: life, color: Array.isArray(color) ? SS.pick(color) : color,
          size: R(0.06, 0.16), type: type || 'spark', grav: 6, drag: 1
        });
      }
    }

    /* ---------- world generation ---------- */
    addCoin(x, y, z) { this.coins.push({ x, y, z, phase: Math.random() * 6.28, taken: false }); }

    addCoinLine(lane, z0, z1, step, baseY, arc) {
      const dist = z1 - z0;
      const n = Math.max(1, Math.floor(dist / step + 0.001));
      for (let i = 0; i <= n; i++) {
        const t = i / n, z = z0 + dist * t;
        this.addCoin(laneX(lane), baseY + arc * Math.sin(Math.PI * t), z);
      }
    }

    addLow(lane, z) { this.obstacles.push({ kind: 'low', lane, x: laneX(lane), z, len: 0.9, ghost: false, shatter: false }); }
    addHigh(lane, z) { this.obstacles.push({ kind: 'high', lane, x: laneX(lane), z, len: 0.9, ghost: false, shatter: false }); }
    addTrain(lane, z, len) {
      this.obstacles.push({ kind: 'train', lane, x: laneX(lane), z, len, w: 1.86, h: 3.12, skin: SS.pick(TRAIN_SKINS), route: SS.pick(TRAIN_ROUTES), ghost: false, shatter: false, hit: false });
    }
    addPowerup(kind, lane, z) { this.powerups.push({ kind, lane, x: laneX(lane), y: 1.35, z, phase: Math.random() * 6.28, taken: false }); }

    spawnChunk(baseZ) {
      const lanes = SS.shuffle([0, 1, 2]);
      const diff = C((this.speed - G.baseSpeed) / (G.maxSpeed - G.baseSpeed), 0, 1);
      const canHard = this.runT > 6;
      const roll = Math.random();
      let span = 2, powerLane = null;

      if (roll < 0.10 && this.runT > 3) {
        // coin zigzag — no obstacles
        span = 12;
        const pattern = [0, 0, 0, 1, 1, 1, 2, 2, 2, 1, 1, 1];
        for (let i = 0; i < 12; i++) {
          const ln = lanes[pattern[i % pattern.length]];
          this.addCoin(laneX(ln), 0.95 + Math.sin(i * 0.8) * 0.14, baseZ + 1.5 + i * 1.05);
        }
        powerLane = lanes[1];
      } else if (roll < 0.29) {
        // single train + coins in free lane
        const len = SS.randInt(14, 20) + (canHard ? 2 : 0);
        this.addTrain(lanes[0], baseZ + len / 2, len);
        this.addCoinLine(lanes[1], baseZ + 2.6, baseZ + len - 2.2, 2.25, 1.0, 0);
        span = len;
      } else if (canHard && roll < 0.43) {
        // two trains, one free lane
        const len = SS.randInt(14, 19);
        this.addTrain(lanes[0], baseZ + len / 2, len);
        this.addTrain(lanes[1], baseZ + len / 2, len);
        this.addCoinLine(lanes[2], baseZ + 2.6, baseZ + len - 2.2, 2.2, 1.0, 0);
        span = len;
      } else if (roll < 0.61) {
        // low barriers with coin arcs
        const two = canHard && Math.random() < 0.5, count = two ? 2 : 1;
        for (let k = 0; k < count; k++) {
          const ln = lanes[k], z = baseZ + 2.4;
          this.addLow(ln, z);
          this.addCoinLine(ln, z - 4.0, z + 4.0, 1.0, 1.0, 1.45);
        }
        if (two) this.addCoin(laneX(lanes[2]), 1.0, baseZ + 2.4);
        span = 2;
      } else if (roll < 0.79) {
        // high barriers with coins under them
        const two = canHard && Math.random() < 0.45, count = two ? 2 : 1;
        for (let k = 0; k < count; k++) {
          const ln = lanes[k], z = baseZ + 2.4;
          this.addHigh(ln, z);
          this.addCoinLine(ln, z - 1.64, z + 1.64, 0.82, 0.55, 0);
        }
        span = 2;
      } else if (roll < 0.91) {
        // low + high + free lane with coins
        const z = baseZ + 2.4;
        this.addLow(lanes[0], z); this.addHigh(lanes[1], z);
        this.addCoinLine(lanes[2], z - 2.6, z + 2.6, 1.04, 1.0, 0);
        span = 2;
      } else {
        // train + barrier, one free lane
        const len = SS.randInt(15, 20), z = baseZ + len / 2;
        this.addTrain(lanes[0], z, len);
        if (Math.random() < 0.5) this.addLow(lanes[1], z); else this.addHigh(lanes[1], z);
        this.addCoinLine(lanes[2], baseZ + 3.0, baseZ + len - 3.0, 2.2, 1.0, 0);
        span = len;
      }

      this.chunksSincePowerup++;
      const gap = SS.lerp(16.5, 23.5, diff) + R(0, 2.5);
      if ((Math.random() < 0.17 || this.chunksSincePowerup >= 5) && this.runT > 6) {
        if (powerLane === null) powerLane = SS.pick([0, 1, 2]);
        const kind = SS.pick(['magnet', 'magnet', 'double', 'double', 'shield']);
        this.addPowerup(kind, powerLane, baseZ + span + 4.4);
        this.chunksSincePowerup = 0;
      }
      this.nextSpawnZ += span + gap;
    }

    /* ---------- rendering: world ---------- */
    render() {
      const ctx = this.ctx, W = this.W, H = this.H;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.save();
      if (this.shake > 0.005 && !(SS.save && SS.save.settings && SS.save.settings.shake === false)) {
        const k = this.shake;
        ctx.translate(Math.sin(this.time * 97) * k * W * 0.012, Math.cos(this.time * 83) * k * H * 0.015);
      }
      this.drawBackground(ctx);
      this.drawTrack(ctx);
      this.drawScenery(ctx);
      this.drawEntities(ctx);
      drawParticles(ctx, this);
      drawPopups(ctx, this);
      if (this.hurtFlash > 0.01) {
        const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.62);
        g.addColorStop(0, 'rgba(255,40,60,0)');
        g.addColorStop(1, 'rgba(255,30,60,' + Math.min(0.6, this.hurtFlash * 0.65).toFixed(3) + ')');
        ctx.fillStyle = g; ctx.fillRect(-W * 0.05, -H * 0.05, W * 1.1, H * 1.1);
      }
      ctx.restore();
    }

    drawBackground(ctx) {
      const W = this.W, H = this.H, hor = this.horizon, t = this.time;
      ctx.fillStyle = this.skyGrad; ctx.fillRect(0, 0, W, hor + 14);
      // stars
      for (const s of this.stars) {
        const a = 0.35 + 0.6 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
        ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
        if (s.big) {
          ctx.fillRect(s.x - s.r * 2.2, s.y - 0.5, s.r * 4.4, 1.1);
          ctx.fillRect(s.x - 0.5, s.y - s.r * 2.2, 1.1, s.r * 4.4);
        } else ctx.fillRect(s.x, s.y, s.r, s.r);
      }
      // far skyline sits behind the sun
      const drift = this.worldOffset * 1.15 + this.player.x * 9;
      this.drawSkyline(ctx, this.skylineFar, drift * 0.35, '#241b5c', 'rgba(255,190,130,0.5)');
      // sun halo + sun with retro stripes
      const glow = ctx.createRadialGradient(this.sunX, this.sunY, this.sunR * 0.3, this.sunX, this.sunY, this.sunR * 2.4);
      glow.addColorStop(0, 'rgba(255,150,110,0.42)'); glow.addColorStop(0.5, 'rgba(255,100,150,0.16)'); glow.addColorStop(1, 'rgba(255,100,150,0)');
      ctx.fillStyle = glow; ctx.fillRect(this.sunX - this.sunR * 2.4, this.sunY - this.sunR * 2.4, this.sunR * 4.8, this.sunR * 4.8);
      ctx.save();
      ctx.beginPath(); ctx.arc(this.sunX, this.sunY, this.sunR, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = this.sunGrad; ctx.fillRect(this.sunX - this.sunR, this.sunY - this.sunR, this.sunR * 2, this.sunR * 2);
      for (let i = 0; i < 6; i++) {
        const yy = this.sunY + this.sunR * (0.08 + i * 0.155);
        ctx.fillStyle = this.skyGrad;
        ctx.fillRect(this.sunX - this.sunR, yy, this.sunR * 2, this.sunR * (0.03 + i * 0.012));
      }
      ctx.restore();
      // horizon haze
      const hg = ctx.createLinearGradient(0, hor - 34, 0, hor + 54);
      hg.addColorStop(0, 'rgba(255,120,170,0)'); hg.addColorStop(0.38, 'rgba(255,120,170,0.34)'); hg.addColorStop(1, 'rgba(255,120,170,0)');
      ctx.fillStyle = hg; ctx.fillRect(0, hor - 34, W, 88);
      // near skyline (in front of the sun)
      this.drawSkyline(ctx, this.skylineNear, drift * 0.72, '#130f36', 'rgba(140,220,255,0.62)');
      // ground
      ctx.fillStyle = this.groundGrad; ctx.fillRect(0, hor, W, H - hor);
      const ref = ctx.createLinearGradient(0, hor, 0, hor + 115);
      ref.addColorStop(0, 'rgba(255,110,170,0.22)'); ref.addColorStop(1, 'rgba(255,110,170,0)');
      ctx.fillStyle = ref; ctx.fillRect(0, hor, W, 115);
    }

    drawSkyline(ctx, layer, offset, color, winColor) {
      if (!layer) return;
      const W = this.W, hor = this.horizon, span = layer.span;
      let start = -(((offset % span) + span) % span);
      for (let k = 0; k < 2; k++) {
        const ox = start + k * span;
        for (const b of layer.items) {
          const x = b.x + ox;
          if (x + b.w < -4 || x > W + 4) continue;
          const top = hor - b.h + 8;
          ctx.fillStyle = color; ctx.fillRect(x, top, b.w, b.h + 16);
          if (b.antenna) { ctx.fillRect(x + b.w * 0.5 - 1.5, top - 12, 3, 14); }
          if (b.tank) { ctx.fillRect(x + b.w * 0.2, top - 7, b.w * 0.22, 8); }
          ctx.fillStyle = winColor;
          for (const win of b.wins) ctx.fillRect(x + win.x, top + win.y, win.w, win.h);
        }
      }
    }

    drawTrack(ctx) {
      const W = this.W, H = this.H, nearZ = this.nearZ, farZ = 140;
      const pnl = this.project(-4.0, 0, nearZ), pnr = this.project(4.0, 0, nearZ);
      const pfl = this.project(-3.9, 0, farZ), pfr = this.project(3.9, 0, farZ);
      if (!pnl || !pnr || !pfl || !pfr) return;
      poly(ctx, [pfl, pfr, pnr, pnl]); ctx.fillStyle = this.trackGrad; ctx.fill();
      // sleepers
      const spacing = 2.35, off = ((this.worldOffset % spacing) + spacing) % spacing;
      for (let i = 0; i < 52; i++) {
        const z0 = i * spacing - off - 2.2, z1 = z0 + 0.5;
        if (z1 <= nearZ + 0.05) continue;
        if (z0 > 138) break;
        const za = Math.max(z0, nearZ + 0.03), zb = Math.max(z1, za + 0.04);
        const aL = this.project(-3.4, 0.01, za), aR = this.project(3.4, 0.01, za);
        const bL = this.project(-3.4, 0.01, zb), bR = this.project(3.4, 0.01, zb);
        if (!aL || !aR || !bL || !bR) continue;
        const alpha = C(1.08 - z0 / 128, 0.13, 0.85) * 0.82;
        ctx.fillStyle = 'rgba(108,116,178,' + alpha.toFixed(3) + ')';
        poly(ctx, [aL, aR, bR, bL]); ctx.fill();
      }
      // rails (glow + metal)
      for (const laneOff of [-G.laneWidth, 0, G.laneWidth]) {
        for (const rs of [-0.62, 0.62]) {
          const xr = laneOff + rs;
          for (const hw of [0.17, 0.055]) {
            const y = hw > 0.1 ? 0.02 : 0.035;
            const g1 = this.project(xr - hw, y, nearZ), g2 = this.project(xr + hw, y, nearZ);
            const g3 = this.project(xr + hw, y, farZ), g4 = this.project(xr - hw, y, farZ);
            if (!g1 || !g2 || !g3 || !g4) continue;
            poly(ctx, [g4, g3, g2, g1]);
            ctx.fillStyle = hw > 0.1 ? 'rgba(120,170,255,0.09)' : this.railGrad;
            ctx.fill();
          }
        }
      }
      // neon edges
      for (const side of [-1, 1]) {
        const xe = side * 3.82;
        const e1 = this.project(xe - 0.05, 0.045, nearZ), e2 = this.project(xe + 0.05, 0.045, nearZ);
        const e3 = this.project(xe + 0.05, 0.045, farZ), e4 = this.project(xe - 0.05, 0.045, farZ);
        if (!e1 || !e2 || !e3 || !e4) continue;
        poly(ctx, [e4, e3, e2, e1]);
        ctx.fillStyle = side < 0 ? 'rgba(34,211,238,0.85)' : 'rgba(255,79,216,0.85)';
        ctx.fill();
      }
    }
    drawScenery(ctx) {
      // buildings
      const bs = 13, bo = ((this.worldOffset % bs) + bs) % bs, bb = Math.floor(this.worldOffset / bs);
      for (let i = 6; i >= 0; i--) {
        const z = i * bs - bo + 7, idx = bb + i;
        for (const side of [-1, 1]) {
          const bi = idx * 2 + (side > 0 ? 1 : 0);
          const h1 = hash01(bi * 1.7 + 11.3), h2 = hash01(bi * 2.9 + 5.1), h3 = hash01(bi * 4.3 + 17.9), h4 = hash01(bi * 6.1 + 23.7), h5 = hash01(bi * 8.7 + 31.1);
          const w = 3.6 + h2 * 2.4, h = 4.8 + h3 * 8.2, d = 8.2 + h4 * 4.2;
          const x = side * (8.9 + h1 * 2.2), zc = z + (h5 - 0.5) * 2.6;
          if (zc + d / 2 < -this.camDist + 1.4) continue;
          this.drawBuilding(ctx, side, x, zc, w, h, d, bi);
        }
      }
      // lamps
      const ls = 17, lo = ((this.worldOffset % ls) + ls) % ls;
      for (let i = 6; i >= 0; i--) {
        const z = i * ls - lo + 5;
        for (const side of [-1, 1]) this.drawLamp(ctx, side, z);
      }
      // overhead gantries
      const gs = 44, go = ((this.worldOffset % gs) + gs) % gs;
      for (let i = 2; i >= 0; i--) this.drawGantry(ctx, i * gs - go + 16);
    }

    drawBuilding(ctx, side, x, z, w, h, d, bi) {
      const near = -this.camDist + 0.85;
      const origNear = z - d / 2, zN = Math.max(origNear, near), zF = z + d / 2;
      if (zF <= zN + 0.15) return;
      const pal = BLD_PALETTES[Math.floor(hash01(bi * 3.13 + 7.7) * BLD_PALETTES.length) % BLD_PALETTES.length];
      const xIn = side > 0 ? x - w / 2 : x + w / 2, xOut = side > 0 ? x + w / 2 : x - w / 2;
      const P = (xx, yy, zz) => this.project(xx, yy, zz);
      const nTL = P(xIn, h, zN), nBL = P(xIn, 0, zN), fTL = P(xIn, h, zF), fBL = P(xIn, 0, zF);
      if (!nTL || !nBL || !fTL || !fBL) return;
      // inner side wall
      poly(ctx, [nTL, fTL, fBL, nBL]); ctx.fillStyle = pal.dark; ctx.fill();
      // windows on the inner wall
      const floors = C(Math.floor((h - 1.0) / 1.9), 1, 5), cols = 3;
      const zStart = Math.max(origNear, -this.camDist + 1.05) + 0.5;
      const zSpan = Math.max(1.5, zF - zStart - 0.7), zLen = zSpan / cols;
      for (let f = 0; f < floors; f++) {
        for (let c = 0; c < cols; c++) {
          const y0 = 0.9 + f * 1.9, y1 = y0 + 0.85;
          const za = zStart + c * zLen, zb = za + zLen * 0.56;
          if (zb > zF - 0.15) continue;
          const p1 = P(xIn, y1, za), p2 = P(xIn, y1, zb), p3 = P(xIn, y0, zb), p4 = P(xIn, y0, za);
          if (!p1 || !p2 || !p3 || !p4) continue;
          const lit = hash01(bi * 13.7 + f * 3.3 + c * 7.1 + 2.9) > 0.4;
          ctx.fillStyle = lit ? (hash01(bi + f * 5.3 + c * 2.1) > 0.5 ? 'rgba(255,208,124,0.82)' : 'rgba(123,231,255,0.72)') : 'rgba(7,9,26,0.55)';
          poly(ctx, [p1, p2, p3, p4]); ctx.fill();
        }
      }
      // top face (only when camera is above the roof)
      if (h < this.camHeight - 0.25) {
        const nTO = P(xOut, h, zN), fTO = P(xOut, h, zF);
        if (nTO && fTO) { poly(ctx, [nTL, nTO, fTO, fTL]); ctx.fillStyle = pal.base; ctx.fill(); }
      }
      // near face
      if (origNear > -this.camDist + 0.95) {
        const a = P(xOut, h, origNear), b = P(xIn, h, origNear), c = P(xIn, 0, origNear), d2 = P(xOut, 0, origNear);
        if (a && b && c && d2) {
          poly(ctx, [a, b, c, d2]); ctx.fillStyle = pal.base; ctx.fill();
          ctx.strokeStyle = Art.rgba(pal.edge, 0.6); ctx.lineWidth = Math.max(1.2, this.focal * 0.004);
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          // neon vertical strip
          const sx = xIn + (side > 0 ? 0.35 : -0.35);
          const s0 = P(sx, h * 0.88, origNear), s1 = P(sx, h * 0.3, origNear);
          if (s0 && s1) { ctx.strokeStyle = Art.rgba(pal.edge, 0.75); ctx.lineWidth = Math.max(1.5, this.focal * 0.006); ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(s1.x, s1.y); ctx.stroke(); }
        }
      }
      // glowing roof edge on inner wall
      ctx.strokeStyle = Art.rgba(pal.edge, 0.55); ctx.lineWidth = Math.max(1.2, this.focal * 0.004);
      ctx.beginPath(); ctx.moveTo(nTL.x, nTL.y); ctx.lineTo(fTL.x, fTL.y); ctx.stroke();
    }

    drawLamp(ctx, side, z) {
      if (z < -this.camDist + 1.2) return;
      const x = side * 4.55, bx = side * 3.72;
      const base = this.project(x, 0, z), top = this.project(x, 4.6, z), head = this.project(bx, 4.6, z);
      if (!base || !top || !head) return;
      const sc = top.s;
      ctx.strokeStyle = '#333a68'; ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.4, 0.075 * sc);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.lineTo(head.x, head.y); ctx.stroke();
      const r = Math.min(this.W * 0.16, 0.62 * sc);
      const gg = ctx.createRadialGradient(head.x, head.y, 1, head.x, head.y, r);
      gg.addColorStop(0, 'rgba(255,214,150,0.55)'); gg.addColorStop(0.35, 'rgba(255,170,110,0.22)'); gg.addColorStop(1, 'rgba(255,150,100,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(head.x, head.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe2ae'; ctx.beginPath(); ctx.arc(head.x, head.y, Math.max(1.4, 0.1 * sc), 0, Math.PI * 2); ctx.fill();
    }

    drawGantry(ctx, z) {
      if (z < -this.camDist + 1.6) return;
      const xt = 4.12, hb = 5.3;
      const lb = this.project(-xt, 0, z), lt = this.project(-xt, hb, z), rt = this.project(xt, hb, z), rb = this.project(xt, 0, z);
      if (!lb || !lt || !rt || !rb) return;
      const sc = lt.s;
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#242a52'; ctx.lineWidth = Math.max(2, 0.17 * sc);
      ctx.beginPath(); ctx.moveTo(lb.x, lb.y); ctx.lineTo(lt.x, lt.y); ctx.moveTo(rb.x, rb.y); ctx.lineTo(rt.x, rt.y); ctx.stroke();
      // top beam
      ctx.strokeStyle = '#2e3566'; ctx.lineWidth = Math.max(2.5, 0.34 * sc);
      ctx.beginPath(); ctx.moveTo(lt.x, lt.y); ctx.lineTo(rt.x, rt.y); ctx.stroke();
      // neon lower strip + lights
      ctx.strokeStyle = 'rgba(255,79,216,0.85)'; ctx.lineWidth = Math.max(1.2, 0.055 * sc);
      ctx.beginPath(); ctx.moveTo(lt.x, lt.y + 0.12 * sc); ctx.lineTo(rt.x, rt.y + 0.12 * sc); ctx.stroke();
      ctx.strokeStyle = 'rgba(34,211,238,0.7)'; ctx.lineWidth = Math.max(1, 0.035 * sc);
      ctx.beginPath(); ctx.moveTo(lt.x, lt.y - 0.1 * sc); ctx.lineTo(rt.x, rt.y - 0.1 * sc); ctx.stroke();
    }
    drawEntities(ctx) {
      const list = [];
      for (const o of this.obstacles) { if (!o.shatter) list.push({ z: o.z, k: 0, o }); }
      for (const c of this.coins) { if (!c.taken) list.push({ z: c.z, k: 1, o: c }); }
      for (const w of this.powerups) { if (!w.taken) list.push({ z: w.z, k: 2, o: w }); }
      if (!this.crashed) list.push({ z: 0, k: 3, o: null });
      list.sort((a, b) => b.z - a.z);
      for (const e of list) {
        if (e.k === 0) {
          if (e.o.kind === 'train') drawTrain(ctx, this, e.o);
          else if (e.o.kind === 'low') drawLowBarrier(ctx, this, e.o);
          else drawHighBarrier(ctx, this, e.o);
        } else if (e.k === 1) drawCoin(ctx, this, e.o);
        else if (e.k === 2) drawPowerup(ctx, this, e.o);
        else this.drawPlayer(ctx);
      }
    }

    drawPlayer(ctx) {
      if (this.crashed) return;
      const p = this.player, u = this.playerScale;
      const g = this.project(p.x, 0, 0);
      if (!g) return;
      const py = g.y - p.y * u;
      const airF = C(p.y / 1.9, 0, 1);
      // shadow
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,' + (0.42 * (1 - airF * 0.6)).toFixed(3) + ')';
      ctx.beginPath(); ctx.ellipse(g.x, g.y + u * 0.04, u * (0.82 - airF * 0.32), u * (0.2 - airF * 0.07), 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // magnet rings
      if (this.power.magnet > 0) {
        ctx.save(); ctx.strokeStyle = 'rgba(255,93,143,0.55)'; ctx.lineWidth = Math.max(1.4, u * 0.022);
        for (let i = 0; i < 3; i++) {
          const ph = (this.time * 1.5 + i / 3) % 1, r = u * (0.7 + ph * 1.5);
          ctx.globalAlpha = (1 - ph) * 0.7;
          ctx.beginPath(); ctx.ellipse(g.x, py - u * 0.85, r, r * 0.46, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
      // double aura
      if (this.power.double > 0) {
        ctx.save();
        const gg = ctx.createRadialGradient(g.x, py - u * 0.9, u * 0.2, g.x, py - u * 0.9, u * 1.4);
        gg.addColorStop(0, 'rgba(255,210,63,0)'); gg.addColorStop(0.72, 'rgba(255,210,63,0.17)'); gg.addColorStop(1, 'rgba(255,210,63,0)');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(g.x, py - u * 0.9, u * 1.4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      // rider
      const blink = p.invuln > 0.09 && p.invuln < 1.32 ? (Math.floor(this.time * 22) % 2 === 0 ? 0.42 : 1) : 1;
      ctx.save(); if (blink < 1) ctx.globalAlpha = blink;
      const pose = { t: this.time, rolling: p.rolling, air: p.jumping ? C(p.y / 1.5, 0, 1) : 0, tilt: p.tilt };
      Art.drawRider(ctx, g.x, py, u, this.look, pose);
      ctx.restore();
      // shield bubble
      if (this.power.shield > 0) {
        const a = 0.58 + 0.24 * Math.sin(this.time * 6), r = u * 1.18;
        ctx.save();
        const gg = ctx.createRadialGradient(g.x, py - u * 0.95, r * 0.35, g.x, py - u * 0.95, r);
        gg.addColorStop(0, 'rgba(77,215,255,0.01)'); gg.addColorStop(0.74, 'rgba(77,215,255,0.1)');
        gg.addColorStop(0.95, 'rgba(120,235,255,' + (0.28 * a).toFixed(3) + ')'); gg.addColorStop(1, 'rgba(77,215,255,0.04)');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(g.x, py - u * 0.95, r * 0.95, r * 1.18, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(160,242,255,' + a.toFixed(3) + ')'; ctx.lineWidth = Math.max(1.6, u * 0.032); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(g.x, py - u * 0.95, r * 0.86, r * 1.08, 0, Math.PI * 1.08, Math.PI * 1.42);
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = Math.max(1.2, u * 0.022); ctx.stroke();
        ctx.restore();
      }
    }
  }

  SS.Game = Game;

  /* ---------- top-level drawing helpers ---------- */
  function poly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  }

  function boxPoints(game, x, y, z, w, h, d) {
    const near = -game.camDist + 0.62;
    const zF = z + d / 2;
    let zN = z - d / 2;
    if (zF <= near + 0.12) return null;
    if (zN < near + 0.02) zN = near + 0.02;
    if (zF <= zN + 0.05) return null;
    const P = (xx, yy, zz) => game.project(xx, yy, zz);
    const a = P(x - w / 2, y + h, zN), b = P(x + w / 2, y + h, zN), c = P(x + w / 2, y, zN), dd = P(x - w / 2, y, zN);
    const e = P(x - w / 2, y + h, zF), f = P(x + w / 2, y + h, zF), g = P(x + w / 2, y, zF), hh = P(x - w / 2, y, zF);
    if (!a || !b || !c || !dd || !e || !f || !g || !hh) return null;
    return { a, b, c, d: dd, e, f, g, h: hh, zN, zF, innerX: x > 0 ? x - w / 2 : x + w / 2 };
  }

  function drawBox(ctx, game, x, y, z, w, h, d, cols) {
    const q = boxPoints(game, x, y, z, w, h, d);
    if (!q) return null;
    // visible side face (the one facing the track center)
    if (x > 0.01) { poly(ctx, [q.a, q.e, q.h, q.d]); ctx.fillStyle = cols.side; ctx.fill(); }
    else if (x < -0.01) { poly(ctx, [q.b, q.f, q.g, q.c]); ctx.fillStyle = cols.side; ctx.fill(); }
    // top face
    if (y + h < game.camHeight - 0.05) { poly(ctx, [q.a, q.b, q.f, q.e]); ctx.fillStyle = cols.top; ctx.fill(); }
    // front face
    poly(ctx, [q.a, q.b, q.c, q.d]); ctx.fillStyle = cols.front; ctx.fill();
    ctx.strokeStyle = 'rgba(4,6,18,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    return q;
  }

  function drawTrain(ctx, game, o) {
    const x = o.x, z = o.z, len = o.len, w = 1.86, h = 3.12, sk = o.skin;
    const q = drawBox(ctx, game, x, 0, z, w, h, len, { front: sk.body, top: sk.light, side: sk.dark });
    if (!q) return;
    const zN = q.zN, zF = q.zF;
    // side windows and accent stripe
    if (Math.abs(x) > 0.01 && zF - zN > 0.5) {
      const ix = q.innerX;
      const sz0 = Math.max(zN, -game.camDist + 0.95);
      if (zF > sz0 + 0.25) {
        const a = game.project(ix, 0.99, sz0), b = game.project(ix, 0.99, zF), c = game.project(ix, 0.82, zF), d = game.project(ix, 0.82, sz0);
        if (a && b && c && d) { poly(ctx, [a, b, c, d]); ctx.fillStyle = Art.rgba(sk.accent, 0.85); ctx.fill(); }
      }
      const n = C(Math.floor((zF - zN) / 3.4), 2, 5);
      for (let k = 0; k < n; k++) {
        const za = zN + (zF - zN) * (0.06 + (k / n) * 0.88);
        const zb = za + (zF - zN) * 0.88 / n * 0.64;
        if (za < -game.camDist + 1.05) continue;
        const p1 = game.project(ix, 2.42, za), p2 = game.project(ix, 2.42, zb), p3 = game.project(ix, 1.4, zb), p4 = game.project(ix, 1.4, za);
        if (!p1 || !p2 || !p3 || !p4) continue;
        poly(ctx, [p1, p2, p3, p4]); ctx.fillStyle = 'rgba(11,18,45,0.92)'; ctx.fill();
        ctx.strokeStyle = Art.rgba(sk.light, 0.42); ctx.lineWidth = Math.max(1, p1.s * 0.028); ctx.stroke();
      }
    }
    // front face
    const fx = q.a.x, fy = q.a.y, fw = q.b.x - q.a.x, fh = q.d.y - q.a.y;
    if (fw < 5 || fh < 5) return;
    const fg = ctx.createLinearGradient(0, fy, 0, fy + fh);
    fg.addColorStop(0, sk.light); fg.addColorStop(0.3, sk.body); fg.addColorStop(1, sk.dark);
    ctx.fillStyle = fg; ctx.fillRect(fx, fy, fw, fh);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(fx, fy, fw, fh * 0.055);
    ctx.fillStyle = sk.accent; ctx.fillRect(fx, fy + fh * 0.6, fw, fh * 0.065);
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(fx, fy + fh * 0.665, fw, fh * 0.018);
    // windshield
    const wx = fx + fw * 0.13, wy = fy + fh * 0.145, ww = fw * 0.74, wh = fh * 0.27, wr = Math.min(fw, wh) * 0.12;
    Art.rr(ctx, wx, wy, ww, wh, wr);
    const wg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
    wg.addColorStop(0, '#0a1028'); wg.addColorStop(0.55, '#1a2c58'); wg.addColorStop(1, '#0a1028');
    ctx.fillStyle = wg; ctx.fill(); ctx.strokeStyle = Art.rgba('#bfe4ff', 0.5); ctx.lineWidth = Math.max(1, fw * 0.014); ctx.stroke();
    ctx.save(); Art.rr(ctx, wx, wy, ww, wh, wr); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.moveTo(wx + ww * 0.12, wy); ctx.lineTo(wx + ww * 0.3, wy); ctx.lineTo(wx + ww * 0.12, wy + wh); ctx.lineTo(wx - ww * 0.06, wy + wh); ctx.closePath(); ctx.fill();
    ctx.restore();
    // headlights
    const hy = fy + fh * 0.82, hr = Math.max(1.5, fw * 0.055);
    for (const hx of [fx + fw * 0.2, fx + fw * 0.8]) {
      const hg = ctx.createRadialGradient(hx, hy, hr * 0.3, hx, hy, hr * 3.2);
      hg.addColorStop(0, Art.rgba(sk.glow, 0.6)); hg.addColorStop(1, Art.rgba(sk.glow, 0));
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, hr * 3.2, 0, Math.PI * 2); ctx.fill();
      Art.circle(ctx, hx, hy, hr, '#fff7cf', '#8a6b1e', Math.max(1, hr * 0.25));
    }
    // route plate
    if (fw > 22) {
      const pw = fw * 0.34, ph = fh * 0.115, px = fx + fw / 2 - pw / 2, py2 = fy + fh * 0.74;
      Art.rr(ctx, px, py2, pw, ph, ph * 0.25);
      ctx.fillStyle = 'rgba(8,10,26,0.9)'; ctx.fill(); ctx.strokeStyle = Art.rgba(sk.accent, 0.75); ctx.lineWidth = Math.max(1, fw * 0.012); ctx.stroke();
      ctx.fillStyle = '#f4f7ff'; ctx.font = '900 ' + Math.max(6, ph * 0.78) + 'px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(o.route, fx + fw / 2, py2 + ph * 0.56);
    }
    ctx.fillStyle = sk.dark; ctx.fillRect(fx, fy + fh * 0.94, fw, fh * 0.06);
    ctx.strokeStyle = 'rgba(4,6,18,0.6)'; ctx.lineWidth = 1.5; ctx.strokeRect(fx, fy, fw, fh);
  }

  function drawLowBarrier(ctx, game, o) {
    const x = o.x, z = o.z;
    const legCols = { front: '#343a66', top: '#4a5288', side: '#1b2040' };
    drawBox(ctx, game, x - 0.58, 0, z, 0.15, 0.56, 0.24, legCols);
    drawBox(ctx, game, x + 0.58, 0, z, 0.15, 0.56, 0.24, legCols);
    const q = drawBox(ctx, game, x, 0.46, z, 1.68, 0.56, 0.3, { front: '#ffd23f', top: '#fff1a8', side: '#b97900' });
    if (!q) return;
    const fx = q.a.x, fy = q.a.y, fw = q.b.x - q.a.x, fh = q.d.y - q.a.y;
    if (fw < 4 || fh < 4) return;
    ctx.save(); poly(ctx, [q.a, q.b, q.c, q.d]); ctx.clip();
    const stripe = Math.max(5, fh * 0.42);
    ctx.fillStyle = '#1b1e36';
    for (let sx = fx - fh - fw; sx < fx + fw + fh; sx += stripe * 2) {
      ctx.beginPath(); ctx.moveTo(sx, fy + fh); ctx.lineTo(sx + stripe, fy + fh); ctx.lineTo(sx + stripe + fh, fy); ctx.lineTo(sx + fh, fy); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(fx, fy, fw, fh * 0.1);
    ctx.restore();
    ctx.strokeStyle = 'rgba(4,6,18,0.6)'; ctx.lineWidth = 1.5; ctx.strokeRect(fx, fy, fw, fh);
    if (fw > 18) {
      const on = Math.sin(game.time * 9 + x * 2) > 0;
      for (const lx of [fx + fw * 0.08, fx + fw * 0.92]) {
        const ly = fy + fh * 0.13, r = Math.max(1.4, fw * 0.045);
        if (on) {
          const gg = ctx.createRadialGradient(lx, ly, r * 0.5, lx, ly, r * 3);
          gg.addColorStop(0, 'rgba(255,80,80,0.55)'); gg.addColorStop(1, 'rgba(255,80,80,0)');
          ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(lx, ly, r * 3, 0, Math.PI * 2); ctx.fill();
        }
        Art.circle(ctx, lx, ly, r, on ? '#ff4d4d' : '#5a1b1b');
      }
    }
  }

  function drawHighBarrier(ctx, game, o) {
    const x = o.x, z = o.z;
    const postCols = { front: '#3b4375', top: '#59639e', side: '#22284c' };
    drawBox(ctx, game, x - 0.76, 0, z, 0.16, 2.74, 0.24, postCols);
    drawBox(ctx, game, x + 0.76, 0, z, 0.16, 2.74, 0.24, postCols);
    const q = drawBox(ctx, game, x, 1.22, z, 1.86, 1.42, 0.34, { front: '#ff3b30', top: '#ff9a90', side: '#84161b' });
    if (!q) return;
    const fx = q.a.x, fy = q.a.y, fw = q.b.x - q.a.x, fh = q.d.y - q.a.y;
    if (fw < 4 || fh < 4) return;
    ctx.save(); poly(ctx, [q.a, q.b, q.c, q.d]); ctx.clip();
    const stripe = Math.max(6, fh * 0.26);
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    for (let sx = fx - fh - fw; sx < fx + fw + fh; sx += stripe * 2) {
      ctx.beginPath(); ctx.moveTo(sx, fy + fh); ctx.lineTo(sx + stripe, fy + fh); ctx.lineTo(sx + stripe + fh, fy); ctx.lineTo(sx + fh, fy); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(fx, fy, fw, fh * 0.07);
    ctx.restore();
    ctx.strokeStyle = 'rgba(4,6,18,0.6)'; ctx.lineWidth = 1.5; ctx.strokeRect(fx, fy, fw, fh);
    // "roll under" sign
    if (fw > 36) {
      const lw = Math.min(fw * 0.78, fh * 2.2), lh = Math.min(fh * 0.3, lw * 0.34);
      const lx = fx + fw / 2 - lw / 2, ly = fy + fh * 0.52 - lh / 2;
      Art.rr(ctx, lx, ly, lw, lh, lh * 0.25);
      ctx.fillStyle = 'rgba(9,11,30,0.9)'; ctx.fill(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = Math.max(1.2, lh * 0.06); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '900 ' + Math.max(7, Math.min(lh * 0.58, lw / 5.3)) + 'px Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('▼ ПОДКАТ', fx + fw / 2, ly + lh * 0.55);
    }
    // warning lamps
    if (fw > 24) {
      const on = Math.sin(game.time * 11 + x) > 0;
      for (const lx of [fx + fw * 0.06, fx + fw * 0.94]) {
        const ly = fy + fh * 0.11, r = Math.max(1.4, fw * 0.035);
        if (on) {
          const gg = ctx.createRadialGradient(lx, ly, r * 0.5, lx, ly, r * 3.2);
          gg.addColorStop(0, 'rgba(255,80,80,0.65)'); gg.addColorStop(1, 'rgba(255,80,80,0)');
          ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(lx, ly, r * 3.2, 0, Math.PI * 2); ctx.fill();
        }
        Art.circle(ctx, lx, ly, r, on ? '#ff4d4d' : '#5a1b1b', '#260a0a', 1);
      }
    }
  }
  function drawCoin(ctx, game, c) {
    const p = game.project(c.x, c.y, c.z);
    if (!p) return;
    const r = Math.max(1.6, 0.27 * p.s), spin = Math.cos(game.time * 6 + c.phase);
    const sx = Math.max(0.24, Math.abs(spin));
    const gg = ctx.createRadialGradient(p.x, p.y, r * 0.3, p.x, p.y, r * 2.3);
    gg.addColorStop(0, 'rgba(255,210,63,0.32)'); gg.addColorStop(1, 'rgba(255,210,63,0)');
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(sx, 1);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    const cg = ctx.createLinearGradient(-r, -r, r, r);
    cg.addColorStop(0, '#fff6b0'); cg.addColorStop(0.5, '#ffd23f'); cg.addColorStop(1, '#f08c00');
    ctx.fillStyle = cg; ctx.fill(); ctx.lineWidth = Math.max(1, r * 0.16); ctx.strokeStyle = '#a85b06'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(1, r * 0.09); ctx.stroke();
    ctx.fillStyle = '#a85b06'; ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 === 0 ? r * 0.4 : r * 0.18;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawPowerup(ctx, game, w) {
    const bob = Math.sin(game.time * 3 + w.phase) * 0.16;
    const p = game.project(w.x, w.y + bob, w.z);
    if (!p) return;
    const r = Math.max(2, 0.5 * p.s);
    const cols = { magnet: ['#ff5d8f', '#7b2cbf'], double: ['#ffd23f', '#ff7a1a'], shield: ['#4dd7ff', '#3a0ca3'] }[w.kind] || ['#ffffff', '#888888'];
    const gnd = game.project(w.x, 0, w.z);
    if (gnd) {
      const lg = ctx.createLinearGradient(0, gnd.y, 0, p.y);
      lg.addColorStop(0, Art.rgba(cols[0], 0)); lg.addColorStop(1, Art.rgba(cols[0], 0.36));
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.moveTo(gnd.x - r * 0.55, gnd.y); ctx.lineTo(gnd.x + r * 0.55, gnd.y); ctx.lineTo(p.x + r * 0.28, p.y); ctx.lineTo(p.x - r * 0.28, p.y); ctx.closePath(); ctx.fill();
    }
    const gg = ctx.createRadialGradient(p.x, p.y, r * 0.4, p.x, p.y, r * 2.6);
    gg.addColorStop(0, Art.rgba(cols[0], 0.42)); gg.addColorStop(1, Art.rgba(cols[0], 0));
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(p.x, p.y);
    const og = ctx.createLinearGradient(-r, -r, r, r);
    og.addColorStop(0, cols[0]); og.addColorStop(1, cols[1]);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = og; ctx.fill();
    ctx.lineWidth = Math.max(1.2, r * 0.09); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = Math.max(1, r * 0.05); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.fillStyle = '#ffffff'; ctx.lineWidth = Math.max(1.4, r * 0.16); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (w.kind === 'magnet') {
      ctx.beginPath(); ctx.arc(0, r * 0.06, r * 0.36, 0, Math.PI, false); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.36, r * 0.06); ctx.lineTo(-r * 0.36, -r * 0.34); ctx.moveTo(r * 0.36, r * 0.06); ctx.lineTo(r * 0.36, -r * 0.34); ctx.stroke();
      ctx.fillStyle = '#ffe066'; ctx.fillRect(-r * 0.49, -r * 0.5, r * 0.26, r * 0.2); ctx.fillRect(r * 0.23, -r * 0.5, r * 0.26, r * 0.2);
    } else if (w.kind === 'double') {
      ctx.font = '900 ' + (r * 0.92) + 'px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('×2', 0, r * 0.07);
    } else {
      ctx.beginPath(); ctx.moveTo(0, -r * 0.48); ctx.lineTo(r * 0.36, -r * 0.3); ctx.lineTo(r * 0.36, r * 0.08);
      ctx.quadraticCurveTo(r * 0.34, r * 0.38, 0, r * 0.52); ctx.quadraticCurveTo(-r * 0.34, r * 0.38, -r * 0.36, r * 0.08); ctx.lineTo(-r * 0.36, -r * 0.3); ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.93)'; ctx.fill(); ctx.strokeStyle = cols[1]; ctx.lineWidth = Math.max(1, r * 0.09); ctx.stroke();
      ctx.strokeStyle = cols[1]; ctx.lineWidth = Math.max(1.2, r * 0.11);
      ctx.beginPath(); ctx.moveTo(-r * 0.15, r * 0.03); ctx.lineTo(-r * 0.03, r * 0.15); ctx.lineTo(r * 0.18, -r * 0.12); ctx.stroke();
    }
    ctx.restore();
  }

  function drawParticles(ctx, game) {
    for (const q of game.particles) {
      const pr = game.project(q.x, q.y, q.z);
      if (!pr) continue;
      const a = C(q.life / q.maxLife, 0, 1), r = Math.max(0.6, q.size * pr.s);
      ctx.save();
      if (q.type === 'spark') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * 0.32; ctx.fillStyle = q.color;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, r * 2.1, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = Math.min(1, a * 1.25);
        ctx.beginPath(); ctx.arc(pr.x, pr.y, r, 0, Math.PI * 2); ctx.fill();
      } else if (q.type === 'bubble') {
        ctx.globalAlpha = a * 0.9; ctx.strokeStyle = q.color; ctx.lineWidth = Math.max(1, r * 0.28);
        ctx.beginPath(); ctx.arc(pr.x, pr.y, r * 1.6, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = Art.rgba(q.color, 0.16); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(pr.x - r * 0.55, pr.y - r * 0.55, r * 0.34, 0, Math.PI * 2); ctx.fill();
      } else if (q.type === 'glow') {
        ctx.globalCompositeOperation = 'lighter';
        const gg = ctx.createRadialGradient(pr.x, pr.y, 0, pr.x, pr.y, r * 2.4);
        const glowCol = q.color || '#ffffff';
        const hasHue = q.hue != null;
        const hue = hasHue ? q.hue.toFixed(0) : null;
        gg.addColorStop(0, hasHue ? 'hsla(' + hue + ',100%,72%,' + (a * 0.85).toFixed(3) + ')' : Art.rgba(glowCol, a * 0.85));
        gg.addColorStop(1, hasHue ? 'hsla(' + hue + ',100%,60%,0)' : Art.rgba(glowCol, 0));
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(pr.x, pr.y, r * 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = a; ctx.fillStyle = hasHue ? 'hsl(' + hue + ',100%,68%)' : glowCol;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, r * 0.72, 0, Math.PI * 2); ctx.fill();
      } else if (q.type === 'text') {
        ctx.globalAlpha = a * 0.95; ctx.fillStyle = q.color;
        ctx.font = '900 ' + Math.max(7, r * 2.2) + 'px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(q.text, pr.x, pr.y);
      }
      ctx.restore();
    }
  }

  function drawPopups(ctx, game) {
    for (const q of game.popups) {
      const pr = game.project(q.x, q.y, q.z);
      if (!pr) continue;
      const a = C(q.life / q.maxLife, 0, 1), size = Math.max(13, 0.34 * pr.s);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.font = '900 ' + size + 'px "Arial Black", Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, size * 0.18); ctx.strokeStyle = 'rgba(5,7,22,0.85)';
      ctx.strokeText(q.text, pr.x, pr.y);
      ctx.fillStyle = q.color; ctx.fillText(q.text, pr.x, pr.y);
      ctx.restore();
    }
  }
})();
