/* Subway Surfers: Neon Edition — UI core: menus, HUD, run flow, leaderboard, toasts.
   No visible anti-cheat: a blocked player only sees a neutral "connection lost" overlay. */
(function () {
  'use strict';
  const SS = window.SS, Art = SS.Art;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MODAL_IDS = ['shop', 'pause', 'gameover', 'ban', 'leaderboard', 'settings', 'how'];
  const ESC_ORDER = ['ban', 'settings', 'leaderboard', 'shop', 'how', 'gameover', 'pause'];

  class UI {
    constructor() {
      this.game = SS.game; this.anti = SS.anti; this.sound = SS.sound;
      this.banCtx = null; this.banAppealUsed = false; this.acPausedRun = false;
      this.gameOverTimer = null; this.lastResult = null; this.lastPrev = 0; this._c = {};
      this.tab = 'characters'; this.preview = { tab: 'characters', id: SS.save.char };
      this.bind();
      this.showHud(false);
      this.showMenu(true);
      this.syncSettingsUI();
      this.updateHud(true);
    }

    /* ---------- event binding ---------- */
    bind() {
      $('btnPlay').addEventListener('click', () => this.startGame());
      $('btnCustomize').addEventListener('click', () => this.openShop('characters'));
      $('btnHow').addEventListener('click', () => this.openModal('how'));
      $('btnSettings').addEventListener('click', () => this.openSettings());
      $('btnLeaderboard').addEventListener('click', () => this.openLeaderboard());
      $('btnFullscreen').addEventListener('click', () => this.toggleFullscreen());
      $('btnPause').addEventListener('click', () => this.pauseGame('user'));
      $('btnResume').addEventListener('click', () => this.resumeGame());
      $('btnRestart').addEventListener('click', () => this.restartRun());
      $('btnToMenu').addEventListener('click', () => this.quitToMenu());
      $('btnAgain').addEventListener('click', () => this.playAgain());
      $('btnGoMenu').addEventListener('click', () => this.goMenu());
      $('btnBanAppeal').addEventListener('click', () => this.appealBan());
      $('btnBanAccept').addEventListener('click', () => this.acceptBanWait());
      document.querySelectorAll('[data-close]').forEach(btn => btn.addEventListener('click', () => this.closeModal(btn.getAttribute('data-close'))));
      for (const id of ['shop', 'settings', 'how', 'leaderboard']) {
        $(id).addEventListener('mousedown', e => { if (e.target === $(id)) this.closeModal(id); });
      }
      // player name
      const nameInput = $('playerName');
      const commitName = () => {
        let v = nameInput.value.trim().replace(/\s+/g, ' ').slice(0, 16);
        if (!v) v = 'Игрок';
        if (v !== SS.save.name) {
          SS.save.name = v; SS.persist();
          this.toast('Имя изменено: ' + v + '. Новые результаты попадут в таблицу лидеров с этим именем.', 'info');
        }
        nameInput.value = v; nameInput.blur(); this.refreshMenu();
      };
      nameInput.addEventListener('change', commitName);
      nameInput.addEventListener('keydown', e => { if (e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); commitName(); } });
      // keyboard shortcuts outside of gameplay
      window.addEventListener('keydown', e => this.onGlobalKey(e));
      // mobile buttons
      document.querySelectorAll('#mobileControls button').forEach(btn => {
        btn.addEventListener('pointerdown', e => { e.preventDefault(); this.game.input(btn.getAttribute('data-act')); });
      });
      if (this.bindPanels) this.bindPanels();
    }

    onGlobalKey(e) {
      const g = this.game;
      const t = e.target;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      if (e.code === 'Escape') {
        if (g.state === 'playing') return; // handled by the game
        const top = this.topModal();
        if (!top || top === 'ban' || top === 'gameover') return;
        e.preventDefault();
        this.closeModal(top);
        return;
      }
      if (typing) return;
      if ((e.code === 'Enter' || e.code === 'Space') && g.state === 'menu' && !this.topModal()) {
        e.preventDefault();
        this.startGame();
      }
    }

    /* ---------- modal helpers ---------- */
    openModal(id) {
      const el = $(id); if (!el) return;
      el.classList.remove('hidden');
      const card = el.querySelector('.modal-card, .ban-card');
      if (card) { card.style.animation = 'none'; void card.offsetWidth; card.style.animation = ''; }
    }
    hideModal(id) { const el = $(id); if (el) el.classList.add('hidden'); }
    topModal() {
      for (const id of ESC_ORDER) { const el = $(id); if (el && !el.classList.contains('hidden')) return id; }
      return null;
    }
    hideAllModals() { for (const id of MODAL_IDS) this.hideModal(id); }
    closeModal(id) {
      if (id === 'ban') return;
      this.hideModal(id);
      if (id === 'pause') {
        if (this.game.state === 'paused' && !this.anti.banned && this.game.pauseReason !== 'ban') this.resumeGame();
      } else if (id === 'shop' || id === 'settings' || id === 'how' || id === 'leaderboard') {
        this.refreshMenu();
      }
    }

    /* ---------- screens ---------- */
    showMenu(initial) {
      this.hideAllModals();
      this.showHud(false);
      const m = $('menu');
      m.classList.remove('hidden');
      if (!initial) { m.classList.remove('menu-enter'); void m.offsetWidth; m.classList.add('menu-enter'); }
      document.body.classList.remove('in-game', 'banned');
      this.acPausedRun = false;
      this.refreshMenu();
    }
    showHud(on) {
      $('hud').classList.toggle('hidden', !on);
      document.body.classList.toggle('in-game', !!on);
      if (on) { this._c = {}; this.updateHud(true); }
    }

    /* ---------- toasts ---------- */
    toast(text, type, duration) {
      if (SS.save && SS.save.settings && SS.save.settings.acToasts === false) return; // "notifications" toggle
      const box = $('toasts');
      const el = document.createElement('div');
      el.className = 'toast ' + (type || 'info');
      const ico = { info: 'ℹ', success: '✓', error: '✕', warn: '⚠' }[type || 'info'] || 'ℹ';
      el.innerHTML = '<span class="toast-ico">' + ico + '</span><span class="toast-text">' + esc(text) + '</span>';
      box.appendChild(el);
      this.trimToasts(box, 4);
      setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 280); }, duration || 3000);
    }
    trimToasts(box, max) { while (box.children.length > max) box.removeChild(box.firstChild); }

    /* ---------- menu / HUD refresh ---------- */
    refreshMenu() {
      const s = SS.save, a = this.anti;
      $('menuCoins').textContent = SS.formatNum(s.coins);
      $('shopCoins').textContent = SS.formatNum(s.coins);
      $('statBest').textContent = SS.formatNum(SS.rating(s.best));
      $('statRuns').textContent = SS.formatNum(s.runs);
      $('statCoins').textContent = SS.formatNum(s.totalCoins);
      const ni = $('playerName'); if (document.activeElement !== ni) ni.value = s.name;
      this.renderLoadout();
      this.renderMissions();
      this.syncSettingsUI();
    }

    renderLoadout() {
      const s = SS.save;
      const c = SS.getChar(s.char), b = SS.getBoard(s.board), t = SS.getTrail(s.trail);
      const el = $('menuLoadout'); if (!el) return;
      el.innerHTML =
        '<span class="loadout-chip"><i>🧍</i>' + esc(c.name) + '</span>' +
        '<span class="loadout-chip"><i>🛹</i>' + esc(b.name) + '</span>' +
        '<span class="loadout-chip"><i>✨</i>' + esc(t.name) + '</span>' +
        '<button class="loadout-edit" id="btnLoadoutEdit">изменить</button>';
      const btn = $('btnLoadoutEdit'); if (btn) btn.addEventListener('click', () => this.openShop(this.tab || 'characters'));
    }

    updateHud(force) {
      const g = this.game, p = g.power, c = this._c;
      const score = SS.rating(g.score); // rating 1488 is skipped: 1487 -> 1489
      if (force || c.score !== score) { c.score = score; $('scoreVal').textContent = SS.formatNum(score); }
      const dist = Math.floor(g.distance);
      if (force || c.dist !== dist) { c.dist = dist; $('distVal').textContent = dist + ' м'; }
      const mult = p.double > 0 ? 'x2' : 'x1';
      if (force || c.mult !== mult) { c.mult = mult; $('multVal').textContent = mult; $('multVal').classList.toggle('x2', mult === 'x2'); }
      if (force || c.coins !== g.runCoins) { c.coins = g.runCoins; $('runCoins').textContent = g.runCoins; }
      const pk = Math.ceil(p.magnet) + '|' + Math.ceil(p.double) + '|' + Math.ceil(p.shield);
      if (force || c.pk !== pk) {
        c.pk = pk;
        let html = '';
        if (p.magnet > 0) html += '<div class="power-chip magnet"><span>🧲</span><b>Магнит</b><i>' + Math.ceil(p.magnet) + ' с</i></div>';
        if (p.double > 0) html += '<div class="power-chip double"><span>×2</span><b>Очки</b><i>' + Math.ceil(p.double) + ' с</i></div>';
        if (p.shield > 0) html += '<div class="power-chip shield"><span>🛡</span><b>Щит</b><i>' + Math.ceil(p.shield) + ' с</i></div>';
        $('powerups').innerHTML = html;
      }
      const hintOn = g.state === 'playing' && g.hintT > 0;
      if (force || c.hint !== hintOn) { c.hint = hintOn; $('hint').classList.toggle('hidden', !hintOn); }
    }

    tick(now) {
      if (this.anti.banned) this.updateBanTimer();
      else if (this.showingBan) this.updateBanTimer();
      if (now - this.lastPrev > 32) {
        this.lastPrev = now;
        const t = now / 1000;
        if (!$('menu').classList.contains('hidden')) Art.drawPreview($('menuAvatar'), 'rider', this.game.look, t);
        if (!$('shop').classList.contains('hidden') && $('shopPreview')) {
          Art.drawPreview($('shopPreview'), this.previewMode(), this.previewLook(), t);
          const sel = $('shopGrid').querySelector('.shop-item.selected canvas');
          if (sel) Art.drawPreview(sel, this.previewMode(), this.previewLook(), t, { scale: 0.78, offsetX: 0 });
        }
      }
      if (!$('hud').classList.contains('hidden')) this.updateHud(false);
    }

    /* The anti-cheat is invisible: these hooks intentionally show nothing. */
    onAntiChange() { /* silence: no suspicion meters, no toasts, no reports */ }
    onViolation() { /* silence: violations are logged internally only */ }

    /* ---------- run flow ---------- */
    startGame() {
      if (this.game.state === 'playing' || this.anti.banned) return;
      clearTimeout(this.gameOverTimer);
      this.hideAllModals();
      this.acPausedRun = false;
      const s = SS.save;
      this.game.setLoadout(s.char, s.board, s.trail);
      if (!this.game.startRun()) return;
      $('menu').classList.add('hidden');
      document.body.classList.remove('banned');
      this.showHud(true);
      if (SS.sound) { SS.sound.unlock(); if (s.settings.music) SS.sound.startMusic(); SS.sound.sfx('whoosh'); }
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    }

    pauseGame(reason, opts) {
      if (this.game.state !== 'playing' || this.anti.banned) return;
      if (!this.game.pause(reason || 'user')) return;
      if (opts && opts.silent) { this.acPausedRun = (reason === 'ac'); return; }
      this.acPausedRun = false;
      if (SS.sound) SS.sound.sfx('click');
      this.renderPauseStats();
      this.openModal('pause');
    }

    resumeGame(fromBan) {
      if (this.anti.banned) return;
      if (!fromBan) { if (this.game.state !== 'paused') return; if (!this.game.resume()) return; }
      this.hideModal('pause');
      this.showHud(true);
      this.acPausedRun = false;
      if (SS.sound) { SS.sound.duck(false); SS.sound.sfx('click'); }
    }

    handlePauseKey() { if (this.game.state === 'playing') this.pauseGame('user'); }

    onAutoPause() {
      if (this.game.state !== 'playing') return;
      if (this.anti.banned) { this.game.pause('ban'); return; }
      if (this.game.pause('hidden')) { this.renderPauseStats(); this.openModal('pause'); }
    }

    restartRun() {
      if (this.anti.banned) return;
      if (this.game.state !== 'paused') return;
      this.hideModal('pause');
      if (SS.sound) SS.sound.sfx('click');
      this.game.finishRun('quit');
      this.startGame();
    }

    quitToMenu() {
      if (this.anti.banned) return;
      if (this.game.state === 'paused') {
        this.hideModal('pause');
        if (SS.sound) SS.sound.sfx('click');
        this.game.finishRun('quit');
      } else {
        this.goMenu();
      }
    }

    playAgain() {
      if (this.anti.banned) return;
      clearTimeout(this.gameOverTimer);
      this.hideModal('gameover');
      if (SS.sound) SS.sound.sfx('click');
      this.startGame();
    }

    goMenu() {
      if (this.anti.banned) return;
      clearTimeout(this.gameOverTimer);
      this.hideModal('gameover');
      if (SS.sound) SS.sound.sfx('click');
      this.game.toMenu();
      this.showMenu();
    }

    onRunEnd(result) {
      clearTimeout(this.gameOverTimer);
      const s = SS.save;
      s.runs++; s.totalDistance += result.distance;
      s.coins += result.coins; s.totalCoins += result.coins;
      if (result.score > s.best) { s.best = result.score; result.newBest = true; } else result.newBest = false;
      if (s.best === SS.FORBIDDEN_RATING) { s.best = SS.FORBIDDEN_RATING + 1; result.newBest = true; }
      const valMap = { coins: result.stats.coins, distance: result.distance, jumps: result.stats.jumps, rolls: result.stats.rolls, powerups: result.stats.powerups };
      for (const m of s.missions) {
        const v = valMap[m.type] || 0;
        if (v > m.progress) m.progress = Math.min(m.target, v);
      }
      s.stats = this.anti.serializeStats();
      SS.persist();
      // Finished runs (not "quit") are sent to the leaderboard. Its hidden protection
      // validates the entry against the game physics and rejects forged data.
      if (result.reason !== 'quit' && SS.Leaderboard) {
        const lbRes = SS.Leaderboard.submit({
          name: s.name, score: result.score, distance: result.distance,
          coins: result.coins, duration: result.duration
        });
        result.lb = lbRes;
      }
      this.lastResult = result;
      if (result.reason === 'quit') {
        this.showMenu();
        return;
      }
      // crash: let the explosion play for a moment, then show the results
      this.gameOverTimer = setTimeout(() => {
        this.showHud(false);
        this.renderGameover(result);
        this.openModal('gameover');
      }, 420);
    }

    /* ---------- "connection lost" overlay (the hidden block screen) ---------- */
    onBan(ban) {
      clearTimeout(this.gameOverTimer);
      const g = this.game, a = this.anti;
      const st = g.state;
      if (st === 'playing') g.pause('ban');
      this.banCtx = { state: st, pauseReason: g.pauseReason, acPausedRun: this.acPausedRun };
      this.hideAllModals();
      this.showingBan = true;
      this.banAppealUsed = false;
      $('banId').textContent = ban.id;
      const note = $('banNote');
      if (note) note.textContent = 'Соединение нестабильно. Не закрывай вкладку — прогресс сохранится.';
      const ap = $('btnBanAppeal'); ap.disabled = false; ap.textContent = 'Подключиться заново';
      this.openModal('ban');
      document.body.classList.add('banned');
      if (SS.sound) { SS.sound.duck(true); SS.sound.sfx('ban'); }
      this.updateBanTimer();
      this.updateHud(true);
    }

    updateBanTimer() {
      const a = this.anti, ban = a.ban;
      if (!a.banned || !ban) return;
      const left = Math.max(0, (ban.endsAt - Date.now()) / 1000);
      $('banTimer').textContent = SS.formatTime(left);
      $('banProgress').style.width = Math.min(100, (1 - left / Math.max(1, ban.duration)) * 100).toFixed(1) + '%';
      if (left <= 0.001) a.acceptBan();
    }

    appealBan() {
      const a = this.anti, ban = a.ban;
      if (!a.banned || !ban) return;
      if (this.banAppealUsed) return;
      this.banAppealUsed = true;
      a.extendBan(6);
      if (ban) ban.appealUsed = true;
      const ap = $('btnBanAppeal'); ap.disabled = true; ap.textContent = 'Повторная попытка через 6 с';
      const note = $('banNote');
      if (note) note.textContent = 'Сервер не ответил. Повторное подключение запланировано.';
      if (SS.sound) SS.sound.sfx('error');
      this.updateBanTimer();
    }

    acceptBanWait() {
      const a = this.anti, ban = a.ban;
      if (!a.banned || !ban) return;
      const left = Math.max(0, Math.ceil((ban.endsAt - Date.now()) / 1000));
      const note = $('banNote');
      if (note) note.textContent = 'Соединение всё ещё недоступно. Повтор через ' + left + ' с.';
      if (SS.sound) SS.sound.sfx('click');
      const card = document.querySelector('.ban-card');
      if (card) { card.style.animation = 'none'; void card.offsetWidth; card.style.animation = 'banShake .35s'; }
    }

    onUnban() {
      this.showingBan = false;
      document.body.classList.remove('banned');
      this.hideModal('ban');
      const ctx = this.banCtx; this.banCtx = null;
      const g = this.game, a = this.anti;
      if (SS.sound) { SS.sound.sfx('unban'); SS.sound.duck(false); }
      if (ctx && ctx.state === 'playing') {
        if (g.resume()) {
          this.hideModal('pause'); this.showHud(true); this.acPausedRun = false;
          this.toast('Соединение восстановлено. Можно продолжать.', 'success');
        } else this.showMenu();
      } else if (ctx && ctx.state === 'paused') {
        if (g.state === 'paused') {
          a.setState('paused');
          if (ctx.acPausedRun) {
            this.acPausedRun = false;
            if (g.resume()) { this.hideModal('pause'); this.showHud(true); }
            else this.showMenu();
          } else { this.renderPauseStats(); this.openModal('pause'); }
        } else this.showMenu();
      } else if (ctx && ctx.state === 'gameover') {
        a.setState('gameover');
        if (this.lastResult) { this.showHud(false); this.renderGameover(this.lastResult); this.openModal('gameover'); }
        else this.showMenu();
      } else {
        a.setState('menu');
        this.showMenu();
      }
      this.refreshMenu();
      this.updateHud(true);
    }

    /* ---------- shop / customization ---------- */
    bindPanels() {
      const tabs = $('shopTabs');
      if (tabs) tabs.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => this.setTab(btn.getAttribute('data-tab'))));
      const action = $('shopAction');
      if (action) action.addEventListener('click', () => this.onShopAction());
      const ml = $('missionsList');
      if (ml) ml.addEventListener('click', e => { const b = e.target.closest('[data-claim]'); if (b) this.claimMission(b.getAttribute('data-claim')); });
      const bindToggle = (id, key, after) => {
        const el = $(id); if (!el) return;
        el.addEventListener('change', () => {
          SS.save.settings[key] = el.checked; SS.persist();
          if (after) after(el.checked);
        });
      };
      bindToggle('optMusic', 'music', on => {
        this.sound.setMusicEnabled(on);
        if (on) { this.sound.unlock(); this.sound.startMusic(); }
      });
      bindToggle('optSfx', 'sfx', on => { this.sound.setSfxEnabled(on); if (on) this.sound.sfx('click'); });
      bindToggle('optShake', 'shake');
      bindToggle('optToasts', 'acToasts', on => { if (on) this.toast('Всплывающие уведомления включены.', 'info'); });
      const reset = $('btnReset');
      if (reset) reset.addEventListener('click', () => this.resetProgress());
      document.addEventListener('fullscreenchange', () => this.onFullscreenChange());
      document.addEventListener('pointerdown', () => { if (SS.save && SS.save.settings.music) { this.sound.unlock(); this.sound.startMusic(); } }, { once: true, capture: true });
    }

    tabMeta(tab) {
      const map = {
        characters: { list: SS.CHARACTERS, ownedKey: 'ownedChars', equipKey: 'char', mode: 'rider', empty: 'персонажей' },
        boards: { list: SS.BOARDS, ownedKey: 'ownedBoards', equipKey: 'board', mode: 'rider', empty: 'ховербордов' },
        trails: { list: SS.TRAILS, ownedKey: 'ownedTrails', equipKey: 'trail', mode: 'trail', empty: 'следов' }
      };
      return map[tab] || map.characters;
    }

    openShop(tab) {
      if (this.anti.banned) return;
      this.tab = this.tabMeta(tab) ? tab : 'characters';
      if (!['characters', 'boards', 'trails'].includes(tab)) this.tab = 'characters';
      const meta = this.tabMeta(this.tab);
      this.preview = { tab: this.tab, id: SS.save[meta.equipKey] };
      this.renderShop();
      this.openModal('shop');
      if (SS.sound) SS.sound.sfx('click');
    }

    setTab(tab) {
      if (!tab || tab === this.tab) return;
      this.tab = tab;
      const meta = this.tabMeta(tab);
      this.preview = { tab, id: SS.save[meta.equipKey] };
      this.renderShop();
      if (SS.sound) SS.sound.sfx('click');
    }

    previewLook() {
      const s = SS.save, meta = this.tabMeta(this.tab);
      const look = { char: SS.getChar(s.char), board: SS.getBoard(s.board), trail: SS.getTrail(s.trail) };
      if (this.preview && this.preview.tab === this.tab) {
        const item = meta.list.find(x => x.id === this.preview.id);
        if (item) {
          if (this.tab === 'characters') look.char = item;
          else if (this.tab === 'boards') look.board = item;
          else look.trail = item;
        }
      }
      return look;
    }

    previewMode() { return this.tab === 'trails' ? 'trail' : 'rider'; }

    renderShop() {
      const meta = this.tabMeta(this.tab);
      $('shopTabs').querySelectorAll('button').forEach(b => b.classList.toggle('active', b.getAttribute('data-tab') === this.tab));
      $('shopCoins').textContent = SS.formatNum(SS.save.coins);
      const item = meta.list.find(x => x.id === (this.preview && this.preview.id));
      if (!item) { this.preview = { tab: this.tab, id: SS.save[meta.equipKey] }; }
      this.renderShopGrid();
      this.renderShopPreview();
    }

    renderShopGrid() {
      const meta = this.tabMeta(this.tab), s = SS.save, grid = $('shopGrid');
      grid.innerHTML = '';
      for (const item of meta.list) {
        const owned = s[meta.ownedKey].includes(item.id);
        const equipped = s[meta.equipKey] === item.id;
        const selected = this.preview && this.preview.id === item.id;
        const rar = SS.RARITY[item.rarity] || SS.RARITY.common;
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'shop-item' + (owned ? ' owned' : ' locked') + (equipped ? ' equipped' : '') + (selected ? ' selected' : '');
        card.setAttribute('data-id', item.id);
        card.style.setProperty('--rar', rar.color);
        card.innerHTML =
          '<div class="shop-item-art"><canvas width="360" height="250"></canvas>' +
          (equipped ? '<span class="item-flag equipped-flag">ЭКИПИРОВАНО</span>' : owned ? '<span class="item-flag owned-flag">КУПЛЕНО</span>' : '<span class="item-flag price-flag">' + SS.formatNum(item.price) + '<span class="coin-ico mini"></span></span>') +
          '</div>' +
          '<div class="shop-item-info"><b>' + esc(item.name) + '</b><span class="shop-item-rarity" style="color:' + rar.color + '">' + rar.label + '</span></div>';
        card.addEventListener('click', () => this.selectShopItem(item.id));
        grid.appendChild(card);
        const look = this.lookForItem(meta, item);
        Art.drawPreview(card.querySelector('canvas'), meta.mode, look, 0, { scale: 0.78, offsetX: 0 });
      }
      // keep the selected card visible
      const sel = grid.querySelector('.shop-item.selected');
      if (sel && sel.scrollIntoView && grid.children.length > 3 && grid.offsetParent) {
        try { sel.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { /* ignore */ }
      }
    }

    lookForItem(meta, item) {
      const s = SS.save;
      const look = { char: SS.getChar(s.char), board: SS.getBoard(s.board), trail: SS.getTrail(s.trail) };
      if (this.tab === 'characters') look.char = item;
      else if (this.tab === 'boards') look.board = item;
      else look.trail = item;
      return look;
    }

    selectShopItem(id) {
      if (this.preview && this.preview.id === id) return;
      this.preview = { tab: this.tab, id };
      $('shopGrid').querySelectorAll('.shop-item').forEach(el => el.classList.toggle('selected', el.getAttribute('data-id') === id));
      this.renderShopPreview();
      if (SS.sound) SS.sound.sfx('click');
    }

    renderShopPreview() {
      const meta = this.tabMeta(this.tab), s = SS.save;
      const item = meta.list.find(x => x.id === (this.preview && this.preview.id)) || meta.list[0];
      const rar = SS.RARITY[item.rarity] || SS.RARITY.common;
      const owned = s[meta.ownedKey].includes(item.id);
      const equipped = s[meta.equipKey] === item.id;
      const rarEl = $('shopPreviewRarity');
      rarEl.textContent = rar.label + (this.tab === 'trails' && item.type === 'none' ? '' : '');
      rarEl.style.color = rar.color;
      rarEl.style.borderColor = rar.color;
      $('shopPreviewName').textContent = item.name;
      $('shopPreviewDesc').textContent = item.desc;
      const btn = $('shopAction');
      btn.classList.remove('owned-btn', 'locked-btn');
      if (equipped) {
        btn.textContent = 'Экипировано ✓'; btn.disabled = true;
      } else if (owned) {
        btn.textContent = 'Экипировать'; btn.disabled = false; btn.classList.add('owned-btn');
      } else if (s.coins >= item.price) {
        btn.textContent = 'Купить за ' + SS.formatNum(item.price) + ' монет'; btn.disabled = false;
      } else {
        btn.textContent = 'Не хватает ' + SS.formatNum(item.price - s.coins) + ' монет'; btn.disabled = true; btn.classList.add('locked-btn');
      }
      Art.drawPreview($('shopPreview'), this.previewMode(), this.previewLook(), performance.now() / 1000);
    }

    onShopAction() {
      const meta = this.tabMeta(this.tab), s = SS.save, id = this.preview && this.preview.id;
      const item = meta.list.find(x => x.id === id);
      if (!item) return;
      const owned = s[meta.ownedKey].includes(item.id);
      if (!owned) {
        if (s.coins < item.price) {
          if (SS.sound) SS.sound.sfx('error');
          this.toast('Не хватает ' + SS.formatNum(item.price - s.coins) + ' монет. Иди побегай.', 'warn');
          return;
        }
        s.coins -= item.price;
        s[meta.ownedKey].push(item.id);
        s[meta.equipKey] = item.id;
        SS.persist();
        if (SS.sound) SS.sound.sfx('buy');
        this.toast('Куплено: ' + item.name + '. Отличный выбор!', 'success');
      } else if (s[meta.equipKey] !== item.id) {
        s[meta.equipKey] = item.id;
        SS.persist();
        if (SS.sound) SS.sound.sfx('equip');
        this.toast('Экипировано: ' + item.name + '.', 'success');
      } else {
        return;
      }
      this.applyLoadout();
      this.renderShop();
      this.refreshMenu();
    }

    applyLoadout() {
      const s = SS.save;
      this.game.setLoadout(s.char, s.board, s.trail);
      if (!$('menu').classList.contains('hidden')) this.refreshMenu();
    }

    /* ---------- missions ---------- */
    renderMissions() {
      const s = SS.save, box = $('missionsList');
      if (!box) return;
      let done = 0;
      let html = '';
      s.missions.forEach(m => {
        const complete = m.progress >= m.target;
        if (complete) done++;
        const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
        html += '<div class="mission' + (complete ? ' complete' : '') + '">' +
          '<div class="mission-top"><span class="mission-title">' + esc(m.title) + '</span><span class="mission-progress">' + Math.min(m.progress, m.target) + ' / ' + m.target + '</span></div>' +
          '<div class="mission-bar"><i style="width:' + pct + '%"></i></div>' +
          '<div class="mission-foot"><span class="mission-reward">Награда: <b>+' + m.reward + ' монет</b></span>' +
          (complete ? '<button class="mission-claim" data-claim="' + esc(m.id) + '">Забрать награду</button>' : '<span class="mission-wait">выполняется…</span>') +
          '</div></div>';
      });
      box.innerHTML = html;
      const d = $('missionsDone'); if (d) d.textContent = done + ' / ' + s.missions.length;
    }

    claimMission(id) {
      const s = SS.save, idx = s.missions.findIndex(m => m.id === id);
      if (idx < 0) return;
      const m = s.missions[idx];
      if (m.progress < m.target) return;
      s.coins += m.reward; s.totalCoins += m.reward;
      const tier = Math.min(2, Math.floor((s.runs || 0) / 5));
      s.missions[idx] = SS.rollMission(tier);
      SS.persist();
      if (SS.sound) SS.sound.sfx('mission');
      this.toast('Награда получена: +' + m.reward + ' монет. Новое задание уже ждёт.', 'success');
      this.refreshMenu();
    }

    /* ---------- pause / game over ---------- */
    renderPauseStats() {
      const g = this.game;
      $('pauseStats').innerHTML =
        '<div><span>Очки</span><b>' + SS.formatNum(SS.rating(g.score)) + '</b></div>' +
        '<div><span>Дистанция</span><b>' + Math.floor(g.distance) + ' м</b></div>' +
        '<div><span>Монеты</span><b>' + g.runCoins + '</b></div>';
    }

    renderGameover(result) {
      const s = SS.save;
      const badge = $('goBadge');
      badge.textContent = result.newBest ? 'НОВЫЙ РЕКОРД' : 'ЗАБЕГ ОКОНЧЕН';
      badge.classList.toggle('gold', !!result.newBest);
      badge.classList.toggle('red', !result.newBest);
      const subs = [
        'Поезд оказался быстрее. В следующий раз — левее.',
        'Барьер на месте. Попробуй прыжок или подкат.',
        'Почти получилось! Ещё один забег — и рекорд твой.',
        'Столкновение. Ничего страшного, рельсы ждут снова.'
      ];
      const titles = ['Ой, поезд!', 'Ай, барьер!', 'Почти получилось', 'Забег окончен'];
      const k = Math.max(0, (result.runId || 1) - 1) % subs.length;
      $('goTitle').textContent = result.newBest ? 'Новый рекорд!' : titles[k];
      $('goSub').textContent = subs[k];
      $('goScore').textContent = SS.formatNum(SS.rating(result.score));
      $('goDist').textContent = result.distance + ' м';
      $('goCoins').textContent = '+' + result.coins;
      $('goBest').textContent = SS.formatNum(SS.rating(s.best));
      const lb = $('goLb');
      if (lb) {
        const res = result.lb;
        if (res && res.accepted) {
          lb.classList.remove('hidden');
          lb.innerHTML = '🏆 Место в таблице лидеров: <b>#' + res.rank + '</b>';
        } else {
          lb.classList.add('hidden');
          lb.innerHTML = '';
        }
      }
      $('goMissions').innerHTML = s.missions.map(m => {
        const done = m.progress >= m.target;
        return '<div class="go-mission' + (done ? ' done' : '') + '"><span>' + (done ? '✓' : '•') + ' ' + esc(m.title) + '</span><b>' + Math.min(m.progress, m.target) + ' / ' + m.target + '</b></div>';
      }).join('');
    }

    /* ---------- leaderboard (with hidden entry protection) ---------- */
    openLeaderboard() {
      if (this.anti.banned) return;
      this.renderLeaderboard();
      this.openModal('leaderboard');
      if (SS.sound) SS.sound.sfx('click');
    }

    renderLeaderboard() {
      const body = $('lbBody');
      if (!body || !SS.Leaderboard) return;
      const s = SS.save;
      const board = SS.Leaderboard.getBoard(50);
      const ownId = (this.lastResult && this.lastResult.lb && this.lastResult.lb.accepted) ? this.lastResult.lb.entry.id : null;
      let rows = '';
      for (const e of board) {
        const score = SS.rating(e.score); // extra safety: 1488 can never be rendered as a rating
        const mine = ownId && e.id === ownId;
        const me = !e.bot && e.name === s.name;
        rows += '<tr class="' + (mine ? 'lb-mine' : me ? 'lb-me' : '') + '">' +
          '<td class="lb-rank">' + (e.rank === 1 ? '🥇' : e.rank === 2 ? '🥈' : e.rank === 3 ? '🥉' : e.rank) + '</td>' +
          '<td class="lb-name">' + esc(e.name) + (e.bot ? '' : ' <i class="lb-you">вы</i>') + '</td>' +
          '<td class="lb-score">' + SS.formatNum(score) + '</td>' +
          '<td>' + SS.formatNum(e.distance) + ' м</td>' +
          '<td>' + SS.formatNum(e.coins) + '</td>' +
          '</tr>';
      }
      body.innerHTML = rows || '<tr><td colspan="5" class="lb-empty">Пока пусто. Сыграй забег — и появишься в таблице.</td></tr>';
      const summary = $('lbSummary');
      if (summary) {
        const best = SS.Leaderboard.playerSummary();
        if (best) {
          summary.innerHTML = 'Ваш лучший результат: <b>' + SS.formatNum(SS.rating(best.score)) + '</b> очков · <b>' + esc(best.name) + '</b> · место <b>#' + best.rank + '</b> из ' + best.total;
        } else {
          summary.innerHTML = 'Заверши забег, чтобы попасть в таблицу лидеров. Рейтинг считается по очкам.';
        }
      }
    }

    /* ---------- settings / fullscreen / reset ---------- */
    openSettings() {
      if (this.anti.banned) return;
      this.syncSettingsUI();
      this.openModal('settings');
      if (SS.sound) SS.sound.sfx('click');
    }

    syncSettingsUI() {
      const st = (SS.save && SS.save.settings) || {};
      const set = (id, v) => { const el = $(id); if (el && el.checked !== !!v) el.checked = !!v; };
      set('optMusic', st.music !== false); set('optSfx', st.sfx !== false);
      set('optShake', st.shake !== false); set('optToasts', st.acToasts !== false);
      if (this.sound) { this.sound.setMusicEnabled(st.music !== false); this.sound.setSfxEnabled(st.sfx !== false); }
    }

    toggleFullscreen() {
      const el = document.documentElement;
      if (document.fullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        return;
      }
      if (!el.requestFullscreen) { this.toast('Полноэкранный режим недоступен в этом браузере.', 'warn'); return; }
      this.anti.suppress(2500);
      el.requestFullscreen().catch(() => {
        this.toast('Браузер не разрешил полноэкранный режим.', 'warn');
      });
    }

    onFullscreenChange() {
      this.anti.suppress(2000);
      const b = $('btnFullscreen');
      if (b) { b.title = document.fullscreenElement ? 'Выйти из полного экрана' : 'Во весь экран'; }
    }

    resetProgress() {
      clearTimeout(this.gameOverTimer);
      SS.save = SS.defaultSave();
      SS.persist();
      this.anti.resetAll();
      if (SS.Leaderboard) SS.Leaderboard.reset();
      this.game.toMenu();
      this.game.setLoadout(SS.save.char, SS.save.board, SS.save.trail);
      this.tab = 'characters';
      this.preview = { tab: 'characters', id: SS.save.char };
      this.banCtx = null; this.banAppealUsed = false; this.showingBan = false;
      this.lastResult = null;
      this.showMenu();
      this.syncSettingsUI();
      this.toast('Прогресс сброшен: монеты, покупки, рекорды и таблица лидеров обнулены.', 'info');
    }
  }

  SS.UI = UI;
  SS.uiEsc = esc;
})();
