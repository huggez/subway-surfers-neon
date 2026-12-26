/* Subway Surfers: Neon Edition — data & balance */
(function () {
  'use strict';
  const SS = (window.SS = window.SS || {});

  SS.VERSION = '1.1.0';
  SS.SAVE_KEY = 'subway_surfers_save_v1';
  SS.LB_KEY = 'subway_surfers_leaders_v1';

  /* Rating (score) value that must never appear anywhere: 1488 is skipped. */
  SS.FORBIDDEN_RATING = 1488;
  SS.rating = function (score) {
    let v = Math.floor(Number(score) || 0);
    if (!(v > 0)) v = 0;
    if (v === SS.FORBIDDEN_RATING) v = SS.FORBIDDEN_RATING + 1;
    return v;
  };

  SS.GAME = {
    lanes: 3,
    laneWidth: 2.15,
    playerZ: 0,
    spawnZ: 108,
    despawnZ: -16,
    baseSpeed: 15.5,
    maxSpeed: 37,
    speedRamp: 0.012,
    jumpVel: 10.2,
    gravity: 27,
    rollTime: 0.72,
    playerHeight: 1.72,
    rollHeight: 0.85,
    laneSnap: 13.5,
    inputBuf: 0.14,
    coinValue: 1,
    magnetRadius: 3.2,
    powerDuration: { magnet: 11, double: 13, shield: 16 }
  };

  SS.RARITY = {
    common: { label: 'ОБЫЧНЫЙ', color: '#9fb0d0' },
    rare: { label: 'РЕДКИЙ', color: '#4dd7ff' },
    epic: { label: 'ЭПИЧЕСКИЙ', color: '#c77dff' },
    legendary: { label: 'ЛЕГЕНДАРНЫЙ', color: '#ffd23f' }
  };

  SS.CHARACTERS = [
    {
      id: 'jake', name: 'Джейк', price: 0, rarity: 'common',
      desc: 'Классика жанра: кепка, худи и ноль уважения к правилам дорожного движения.',
      style: 'cap', skin: '#f0bf96', hair: '#5b3720', hoodie: '#ff7a1a', hoodie2: '#ffd23f',
      pants: '#2c3e6b', shoes: '#f5f5f5', accent: '#ffd23f', glow: '#ff8a2a', eye: '#1b1b2b'
    },
    {
      id: 'trick', name: 'Трик', price: 0, rarity: 'common',
      desc: 'Шапка-бини, наушники и вечная уверенность, что успеет увернуться от любого поезда.',
      style: 'beanie', skin: '#d9a074', hair: '#2a1c14', hoodie: '#19b5a5', hoodie2: '#0e3b45',
      pants: '#1f2a44', shoes: '#ffd23f', accent: '#ff5d8f', glow: '#2de2e6', eye: '#16202b'
    },
    {
      id: 'fresh', name: 'Фреш', price: 350, rarity: 'rare',
      desc: 'Розовый визор, фиолетовое худи. Говорят, он родился уже на ховерборде.',
      style: 'visor', skin: '#f3c9a5', hair: '#7b2cbf', hoodie: '#ff4fa3', hoodie2: '#7b2cbf',
      pants: '#241634', shoes: '#4dd7ff', accent: '#4dd7ff', glow: '#ff4fa3', eye: '#1b1b2b'
    },
    {
      id: 'neon', name: 'Неон', price: 900, rarity: 'epic',
      desc: 'Чёрный костюм со светящимися вставками. Ночью выглядит как системная ошибка в лучшем смысле.',
      style: 'hood', skin: '#e8b98f', hair: '#101018', hoodie: '#13131f', hoodie2: '#00f5d4',
      pants: '#0d0d16', shoes: '#00f5d4', accent: '#00f5d4', glow: '#00f5d4', eye: '#c8fffb'
    },
    {
      id: 'pixel', name: 'Пиксель', price: 1450, rarity: 'epic',
      desc: 'Кибер-шлем и пиксельная аура. Выглядит так, будто сошёл с экрана старой аркады.',
      style: 'helmet', skin: '#e6b58c', hair: '#232323', hoodie: '#e8fff4', hoodie2: '#2bd67b',
      pants: '#1c2a25', shoes: '#ff4d6d', accent: '#2bd67b', glow: '#7dff9b', eye: '#0f1a14'
    },
    {
      id: 'golden', name: 'Золотой', price: 2800, rarity: 'legendary',
      desc: 'Корона, золото, сияние. Самый заметный персонаж во всей вселенной.',
      style: 'crown', skin: '#e9b88f', hair: '#3a2415', hoodie: '#ffcb2e', hoodie2: '#1b1408',
      pants: '#2a1e08', shoes: '#fff3b0', accent: '#ffe680', glow: '#ffd23f', eye: '#1b1408'
    }
  ];

  SS.BOARDS = [
    {
      id: 'classic', name: 'Классик', price: 0, rarity: 'common',
      desc: 'Надёжная доска в оранжево-белой раскраске. Проверена поездами и бабушками.',
      deck: '#ff7a1a', deck2: '#fff4e0', stripe: '#2b2d42', glow: '#ff9d4d', pattern: 'classic'
    },
    {
      id: 'flame', name: 'Пламя', price: 400, rarity: 'rare',
      desc: 'Говорят, разгоняется быстрее. На самом деле просто очень красиво горит.',
      deck: '#ff3b30', deck2: '#ffb703', stripe: '#2b0a0a', glow: '#ff6b1a', pattern: 'flames'
    },
    {
      id: 'frost', name: 'Мороз', price: 750, rarity: 'rare',
      desc: 'Ледяная доска с кристальным свечением. Остынь и не привлекай внимания.',
      deck: '#39c6ff', deck2: '#e8fbff', stripe: '#0b3a5c', glow: '#7be7ff', pattern: 'frost'
    },
    {
      id: 'toxic', name: 'Токсин', price: 1150, rarity: 'epic',
      desc: 'Кислотно-зелёные полосы и лёгкий радиоактивный вайб. Дозиметр пищит от восторга.',
      deck: '#1f2a16', deck2: '#9dff3c', stripe: '#c6ff00', glow: '#9dff3c', pattern: 'stripes'
    },
    {
      id: 'void', name: 'Пустота', price: 1900, rarity: 'legendary',
      desc: 'Доска из тёмной материи со звёздами. На ней буквально написано «пустота» мелкими буквами.',
      deck: '#241046', deck2: '#7b2cbf', stripe: '#ffd23f', glow: '#c77dff', pattern: 'stars'
    }
  ];

  SS.TRAILS = [
    { id: 'none', name: 'Без следа', price: 0, rarity: 'common', desc: 'Ничего. Скромно и незаметно.', type: 'none', c1: '#ffffff', c2: '#ffffff' },
    { id: 'sparks', name: 'Искры', price: 250, rarity: 'common', desc: 'Оранжевые искры из-под доски. Пожарная сигнализация уже едет.', type: 'sparks', c1: '#ffb703', c2: '#ff5400' },
    { id: 'bubbles', name: 'Пузыри', price: 550, rarity: 'rare', desc: 'Мыльные пузыри всех цветов. Поднимают настроение даже в сером метро.', type: 'bubbles', c1: '#7be7ff', c2: '#ff8fe0' },
    { id: 'rainbow', name: 'Радуга', price: 950, rarity: 'epic', desc: 'Семицветный шлейф. Каждый цвет — отдельный пункт в деле.', type: 'rainbow', c1: '#ff4d6d', c2: '#4dd7ff' },
    { id: 'matrix', name: 'Матрица', price: 1500, rarity: 'legendary', desc: 'Зелёные потоки кода. Для тех, кто любит хакерскую эстетику.', type: 'matrix', c1: '#39ff88', c2: '#0b6b3a' }
  ];

  /* Active silent detectors (never shown in the UI). `trap` marks honeypots. */
  SS.AC_RULES = [
    { id: 'TAB_SWITCH', name: 'Уход со вкладки', points: 30, desc: 'Сворачивание, переключение вкладки или приложения во время забега.' },
    { id: 'FOCUS_LOST', name: 'Потеря фокуса', points: 12, desc: 'Клик мимо окна и прочие попытки отвлечься.' },
    { id: 'WINDOW_RESIZE', name: 'Изменение окна', points: 15, desc: 'Ресайз окна — типичный след открытых инструментов.' },
    { id: 'DEVTOOLS_KEYS', name: 'Горячие клавиши разработчика', points: 28, desc: 'F12, Ctrl+Shift+I/J/C, Ctrl+U, Ctrl+S, Ctrl+P, PrintScreen.' },
    { id: 'DEVTOOLS_VIEWPORT', name: 'Аномалия вьюпорта', points: 26, desc: 'Размер окна не сходится с размером страницы.' },
    { id: 'CONTEXT_MENU', name: 'Правая кнопка мыши', points: 14, desc: 'Контекстное меню — попытка что-то посмотреть или сохранить.' },
    { id: 'COPY_ATTEMPT', name: 'Копирование и выделение', points: 16, desc: 'Ctrl+C/X/A, copy, cut, paste, выделение текста.' },
    { id: 'AUTOMATION', name: 'Автоматизация ввода', points: 26, desc: 'Слишком ровные интервалы между нажатиями — бот?' },
    { id: 'MACRO_SPAM', name: 'Микромакрос', points: 22, desc: 'Слишком много нажатий за секунду.' },
    { id: 'CLICK_BOT', name: 'Кликер', points: 20, desc: 'Подозрительно частые клики.' },
    { id: 'AIR_JUMP', name: 'Прыжок в воздухе', points: 12, desc: 'Повторный прыжок до приземления — джетпак?' },
    { id: 'AIR_ROLL', name: 'Подкат в воздухе', points: 10, desc: 'Подкат в прыжке нарушает законы физики.' },
    { id: 'ROLL_SPAM', name: 'Спам подката', points: 8, desc: 'Подкат, когда ты уже в подкате.' },
    { id: 'JUMP_ROLL', name: 'Прыжок из подката', points: 8, desc: 'Резкая смена состояния — подозрительно.' },
    { id: 'OUT_OF_BOUNDS', name: 'Выход за границы', points: 6, desc: 'Попытка уехать в несуществующую полосу.' },
    { id: 'TIME_WARP', name: 'Аномалия времени', points: 12, desc: 'Скачок кадра или системных часов — ускорение времени?' },
    { id: 'FPS_ANOMALY', name: 'Аномальная частота кадров', points: 15, desc: 'Свыше 300 FPS или экстремально низкий FPS.' },
    { id: 'COIN_INTEGRITY', name: 'Целостность монет', points: 60, desc: 'Количество монет не сходится с журналом транзакций.' },
    { id: 'SCORE_INTEGRITY', name: 'Целостность очков', points: 60, desc: 'Очки растут быстрее, чем позволяет физика.' },
    { id: 'MOTION_INTEGRITY', name: 'Целостность перемещения', points: 55, desc: 'Телепортация, рывок скорости или прыжок в неверную полосу.' },
    { id: 'NATIVE_HOOK', name: 'Перехват функций', points: 75, desc: 'Подмена requestAnimationFrame, Date.now, performance.now и других API.' },
    { id: 'HONEYPOT', name: 'Обращение к приманке', points: 60, desc: 'Попытка вызвать cheat, hack, godMode или другой «чит-объект».' },
    { id: 'FORBIDDEN_ACTION', name: 'Запрещённое действие', points: 100, desc: 'Нажатие кнопок из раздела «Запрещённые действия».' },
    { id: 'STORAGE_TAMPER', name: 'Подделка сохранения', points: 55, desc: 'Контрольная сумма сохранения не совпала.' },
    { id: 'CLOCK_SKEW', name: 'Манипуляция часами', points: 24, desc: 'Системное время пошло назад или резко вперёд.' },
    { id: 'SNEEZE_AUDIT', name: 'Внезапный чих', points: 6, desc: 'Плановый и внеплановый аудит: любой чих, вздох, моргание и тень подозрения.' },
    /* Leaderboard protection (hidden) */
    { id: 'LB_FORGERY', name: 'Подделка заявки в таблице лидеров', points: 70, desc: 'Результат забега не проходит проверку правдоподобия: очки, дистанция, монеты и время не сходятся с физикой игры.' },
    { id: 'LB_STORAGE_TAMPER', name: 'Подделка таблицы лидеров', points: 60, desc: 'Контрольная сумма таблицы или подпись записи не совпали — кто-то правил localStorage руками.' },
    { id: 'LB_FORBIDDEN_RATING', name: 'Запрещённое значение рейтинга', points: 45, desc: 'Попытка записать в таблицу лидеров рейтинг 1488. Это значение запрещено и пропускается.' }
  ];

  SS.SNEEZE_REPORTS = [
    { detail: 'Обнаружен чих (≈ 42 дБ). Подозрение на звуковой чит.', points: 5 },
    { detail: 'Игрок моргнул 17 раз за минуту. Слишком ровно для человека.', points: 4 },
    { detail: 'Слишком уверенный манёвр. Чувствуется помощь извне.', points: 5 },
    { detail: 'Пульс 71 уд/мин. Совпадает с BPM трека. Совпадение? Не думаем.', points: 4 },
    { detail: 'Тень подозрительно ровно лежит на рельсах.', points: 3 },
    { detail: 'Нажатие клавиши длилось 83 мс. Человек так не может.', points: 5 },
    { detail: 'Вдох был на 40 мс длиннее выдоха. Дыхательный чит.', points: 5 },
    { detail: 'Игрок посмотрел вправо раньше, чем туда поехал поезд. Экстрасенсорика.', points: 7 },
    { detail: 'Слишком долго не чихал. Подозрительная выдержка.', points: 4 },
    { detail: 'Курсор мыши двигался по плавной кривой. Похоже на скрипт.', points: 5 },
    { detail: 'Найден отпечаток пальца на клавише W. Несанкционированный доступ.', points: 4 },
    { detail: 'Частота кадров совпала с частотой дыхания. Резонансный чит.', points: 6 },
    { detail: 'В комнате слишком тихо. Возможно, отключён микрофон слежки.', points: 6 },
    { detail: 'Игрок чихнул во время подката. Чих-комбо — запрещённый приём.', points: 8 },
    { detail: 'Резкое движение бровью зафиксировано камерой (камера не установлена).', points: 6 },
    { detail: 'Слишком быстрое восстановление после чиха. Использован адреналин-хак.', points: 7 },
    { detail: 'Клавиатура ответила за 1 мс. Слишком быстро. Клавиатурный чит.', points: 5 },
    { detail: 'Игрок не мигнул на рекламном щите. Реклама не оплачена.', points: 4 },
    { detail: 'След ховерборда слишком прямой. Математически подозрительно.', points: 5 },
    { detail: 'В аудиофоне найден звук «хм». Возможно, читер хмыкнул.', points: 5 }
  ];

  SS.BAN_REASONS = [
    'Читерство в особо крупном размере',
    'Чих без разрешения',
    'Подозрительно ровное дыхание',
    'Использование ховерборда без морального права',
    'Слишком уверенная игра',
    'Попытка обмануть античит, который обмануть невозможно',
    'Нарушение закона о подозрительности',
    'Слишком быстрое нажатие клавиш',
    'Наличие тени подозрительной формы',
    'Игра без страха перед античитом'
  ];

  SS.MISSION_POOL = [
    { type: 'coins', titles: ['Собери {n} монет за один забег'], targets: [25, 40, 60], rewards: [70, 110, 165] },
    { type: 'distance', titles: ['Пробеги {n} метров за один забег'], targets: [400, 700, 1100], rewards: [80, 125, 190] },
    { type: 'jumps', titles: ['Соверши {n} прыжков за один забег'], targets: [8, 14, 22], rewards: [50, 80, 120] },
    { type: 'rolls', titles: ['Сделай {n} подкатов за один забег'], targets: [6, 10, 16], rewards: [50, 80, 115] },
    { type: 'powerups', titles: ['Собери {n} бонуса за один забег'], targets: [2, 3, 5], rewards: [60, 95, 145] }
  ];

  let missionSeq = 0;
  SS.rollMission = function (tierBias) {
    const pool = SS.MISSION_POOL;
    const p = pool[Math.floor(Math.random() * pool.length)];
    const tier = tierBias != null ? tierBias : Math.floor(Math.random() * p.targets.length);
    const target = p.targets[tier];
    return {
      id: 'm' + Date.now().toString(36) + '_' + (missionSeq++).toString(36) + Math.floor(Math.random() * 999),
      type: p.type,
      title: p.titles[0].replace('{n}', target),
      target,
      reward: p.rewards[tier],
      progress: 0
    };
  };

  SS.MISSION_LABELS = {
    coins: 'Монеты за забег',
    distance: 'Дистанция за забег',
    jumps: 'Прыжки за забег',
    rolls: 'Подкаты за забег',
    powerups: 'Бонусы за забег'
  };

  SS.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  SS.lerp = (a, b, t) => a + (b - a) * t;
  SS.rand = (a, b) => a + Math.random() * (b - a);
  SS.randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  SS.pick = arr => arr[Math.floor(Math.random() * arr.length)];
  SS.shuffle = arr => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  SS.formatNum = n => Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  SS.formatTime = sec => {
    sec = Math.max(0, Math.ceil(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  };
  SS.defaultSave = function () {
    return {
      v: 1,
      name: 'Игрок',
      coins: 0,
      best: 0,
      runs: 0,
      totalCoins: 0,
      totalDistance: 0,
      ownedChars: ['jake', 'trick'],
      ownedBoards: ['classic'],
      ownedTrails: ['none'],
      char: 'jake',
      board: 'classic',
      trail: 'none',
      settings: { music: true, sfx: true, shake: true, acToasts: true },
      missions: [SS.rollMission(0), SS.rollMission(1), SS.rollMission(1)],
      stats: { bans: 0, violations: 0, maxSuspicion: 0 },
      createdAt: Date.now()
    };
  };
  SS.getChar = id => SS.CHARACTERS.find(c => c.id === id) || SS.CHARACTERS[0];
  SS.getBoard = id => SS.BOARDS.find(b => b.id === id) || SS.BOARDS[0];
  SS.getTrail = id => SS.TRAILS.find(t => t.id === id) || SS.TRAILS[0];
})();
