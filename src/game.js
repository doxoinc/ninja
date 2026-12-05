(function () {
  const S = window.NinjaSprites;
  const Audio = window.NinjaAudio;
  const KanjiRecognizer = window.KanjiRecognizer;

  const qiFill = document.getElementById('qi-fill');
  const xpFill = document.getElementById('xp-fill');
  const lvlNumEl = document.getElementById('lvl-num');
  const shieldBadge = document.getElementById('shield-badge');
  const shieldValEl = document.getElementById('shield-val');
  const passivesBar = document.getElementById('passives-bar');
  const screenLevelUp = document.getElementById('screen-levelup');
  const draftCardsEl = document.getElementById('draft-cards');
  const draftHeadingEl = document.getElementById('draft-heading');
  const btnReroll = document.getElementById('btn-reroll');
  const dangerEl = document.getElementById('danger-vignette');
  const gameWrapper = document.getElementById('game-wrapper');
  const sealOverlay = document.getElementById('seal-overlay');
  const sealTitleEl = document.getElementById('seal-title');
  const sealCanvas = document.getElementById('seal-canvas');
  const sealCtx = sealCanvas.getContext('2d');
  const sealFill = document.getElementById('seal-autocast-fill');
  const sealHintBtns = document.querySelectorAll('.hint-btn');

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // UI elements
  const hud = document.getElementById('hud');
  const hpFill = document.getElementById('hp-fill');
  const hpText = document.getElementById('hp-text');
  const shurikenCountEl = document.getElementById('shuriken-count');
  const dashStatusEl = document.getElementById('dash-status');
  const waveNumEl = document.getElementById('wave-num');
  const scoreValEl = document.getElementById('score-val');
  const comboBox = document.getElementById('combo-box');
  const comboValEl = document.getElementById('combo-val');

  const screenStart = document.getElementById('screen-start');
  const screenPause = document.getElementById('screen-pause');
  const screenGameOver = document.getElementById('screen-gameover');

  const bestScoreStart = document.getElementById('best-score-start');
  const finalWaveEl = document.getElementById('final-wave');
  const finalScoreEl = document.getElementById('final-score');
  const finalBestEl = document.getElementById('final-best');

  const touchControls = document.getElementById('touch-controls');
  const joystickZone = document.getElementById('joystick-zone');
  const joystickKnob = document.getElementById('joystick-knob');

  // Constants
  const TILE = 16;
  const MAP_W = 36;
  const MAP_H = 24;
  const WORLD_W = MAP_W * TILE;
  const WORLD_H = MAP_H * TILE;
  const PIXEL_SCALE = 3;

  // Game State
  let state = 'start'; // 'start' | 'playing' | 'paused' | 'gameover'
  let bestScore = Number(localStorage.getItem('kage_best_score') || 0);
  bestScoreStart.textContent = bestScore;

  const keys = {};
  const mouse = { x: 0, y: 0, worldX: 0, worldY: 0, active: false };
  const touchMove = { dx: 0, dy: 0, active: false };
  const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  let camera = { x: WORLD_W / 2, y: WORLD_H / 2, shake: 0 };
  let wave = 1;
  let score = 0;
  let combo = 0;
  let comboTimer = 0;
  let waveBannerTimer = 0;
  let waveSpawnQueue = [];
  let spawnCooldown = 0;

  // Seal (kanji) & skills
  const SEAL_TIME = 3.0;     // seconds before auto-cast
  const SLOW_MO = 0.2;       // time scale while drawing
  const SEAL_TITLE = 'НАРИСУЙ ИЕРОГЛИФ (ЗАМЕДЛЕНИЕ)';
  const QI_MAX = 100;
  const QI_REGEN = 10;       // per second
  const SKILL_COST = 30;
  const SKILL_CD = 1.2;
  const SKILL_LABEL = { fire: 'ОГОНЬ', lightning: 'МОЛНИЯ', shield: 'ЩИТ', wind: 'ВЕТЕР' };
  const SKILL_COLOR = { fire: '#ff6b4a', lightning: '#5ce1e6', shield: '#ffd166', wind: '#80ed99' };
  let seal = { strokes: [], current: null, timer: 0, guideId: null };
  let vfx = [];

  // Level-up upgrades (passives)
  const UPGRADES = [
    { icon: '刀', title: 'Закалка катаны', desc: 'Урон ударов +50%', apply: (p) => { p.dmgBonus += 0.5; } },
    { icon: '心', title: 'Крепкое тело', desc: '+1 макс. HP и лечение', apply: (p) => { p.maxHp += 1; p.hp = Math.min(p.maxHp, p.hp + 1); } },
    { icon: '气', title: 'Поток Ци', desc: 'Восстановление Ци +4/с', apply: (p) => { p.qiRegen += 4; } },
    { icon: '速', title: 'Лёгкий шаг', desc: 'Скорость +12', apply: (p) => { p.speed += 12; } },
    { icon: '手', title: 'Связка сюрикенов', desc: '+2 сюрикена', apply: (p) => { p.maxShurikens += 2; p.shurikens += 2; } },
    { icon: '印', title: 'Мастер печатей', desc: 'Печать стоит на 8 Ци меньше', apply: (p) => { p.skillCost = Math.max(10, p.skillCost - 8); } },
    { icon: '盾', title: 'Священный щит', desc: 'Сразу +4 щита', apply: (p) => { p.shield += 4; } },
    { icon: '血', title: 'Жажда крови', desc: 'Каждое 5-е убийство лечит 1 HP (стакается)', apply: (p) => { p.bloodthirst += 1; } },
    { icon: '疾', title: 'Быстрый рывок', desc: 'Перезарядка рывка −25%', apply: (p) => { p.dashMult *= 0.75; } },
  ];

  // Wave-reward techniques: fire on their own cooldown (auto-battle)
  const AUTO_RANGE = 34; // katana auto-strikes enemies this close
  const ABILITIES = [
    { id: 'whirl', icon: '旋', title: 'Вихрь катаны', cd: 5, desc: 'Круговой удар по врагам вокруг (каждые 5 с)',
      fire(lv) {
        const R = 36 + lv * 6;
        const dmg = (1 + lv * 0.5) * player.dmgBonus;
        let hit = false;
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          const d = Math.hypot(e.x - player.x, e.y - player.y) || 1;
          if (d <= R + e.r) {
            damageEnemy(e, j, dmg, (e.x - player.x) / d, (e.y - player.y) / d);
            hit = true;
          }
        }
        spawnSparks(player.x, player.y - 6, '#a8e6ff', 14);
        camera.shake = Math.max(camera.shake, 3);
        return hit;
      } },
    { id: 'volley', icon: '散', title: 'Веер сюрикенов', cd: 4, desc: 'Залп сюрикенов по ближайшим врагам (каждые 4 с)',
      fire(lv) {
        const targets = nearestEnemies(2 + lv);
        if (!targets.length) return false;
        for (const e of targets) {
          const ang = Math.atan2(e.y - player.y, e.x - player.x);
          projectiles.push({
            x: player.x + Math.cos(ang) * 8,
            y: player.y - 6 + Math.sin(ang) * 8,
            vx: Math.cos(ang) * 230,
            vy: Math.sin(ang) * 230,
            rot: 0,
            fromPlayer: true,
            life: 1.2,
          });
        }
        Audio.shuriken();
        return true;
      } },
    { id: 'thunder', icon: '雷', title: 'Громовой удар', cd: 6, desc: 'Молния бьёт по ближайшему врагу (каждые 6 с)',
      fire(lv) {
        const [target] = nearestEnemies(1);
        if (!target) return false;
        player.aimAngle = Math.atan2(target.y - player.y, target.x - player.x);
        castSkill('lightning', 0.5 + 0.1 * lv, 100, false);
        return true;
      } },
    { id: 'blaze', icon: '焰', title: 'Пламя додзё', cd: 8, desc: 'Огненный взрыв рядом с ниндзя (каждые 8 с)',
      fire(lv) {
        if (!nearestEnemies(1, 120).length) return false;
        castSkill('fire', 0.4 + 0.12 * lv, 100, false);
        return true;
      } },
    { id: 'ward', icon: '守', title: 'Оберег', cd: 10, desc: 'Добавляет щит каждые 10 с',
      fire(lv) {
        player.shield += 1 + lv;
        updateHUD();
        return true;
      } },
  ];
  const ABILITY_BY_ID = Object.fromEntries(ABILITIES.map((a) => [a.id, a]));

  let player = null;
  let enemies = [];
  let projectiles = [];
  let pickups = [];
  let particles = [];
  let slashes = [];
  let afterimages = [];
  let petals = [];

  // Map data
  const tileGrid = [];
  const obstacles = []; // walls, lanterns, sakura

  function buildWorld() {
    tileGrid.length = 0;
    obstacles.length = 0;

    for (let y = 0; y < MAP_H; y++) {
      const row = [];
      for (let x = 0; x < MAP_W; x++) {
        // Outer grass border
        if (x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1) {
          row.push({ type: 'grass', v: (x + y) % 2 });
        } else if (x >= 12 && x <= 23 && y >= 8 && y <= 15) {
          // Central wooden dojo platform
          row.push({ type: 'wood', v: 0 });
        } else {
          // Stone courtyard
          const h = (x * 7 + y * 13) % 11;
          row.push({ type: 'stone', v: h === 0 ? 1 : h === 5 ? 2 : 0 });
        }
      }
      tileGrid.push(row);
    }

    // Perimeter 2.5D walls (with openings on left/right/top/bottom for visual flair, blocked by invisible bounds)
    for (let x = 1; x < MAP_W - 1; x++) {
      if (x >= 16 && x <= 19) continue; // North/South gate
      obstacles.push({ kind: 'wall', x: x * TILE, y: 1 * TILE, w: 16, h: 12 });
      obstacles.push({ kind: 'wall', x: x * TILE, y: (MAP_H - 2) * TILE, w: 16, h: 12 });
    }
    for (let y = 2; y < MAP_H - 2; y++) {
      if (y >= 10 && y <= 13) continue; // West/East gate
      obstacles.push({ kind: 'wall', x: 1 * TILE, y: y * TILE, w: 16, h: 12 });
      obstacles.push({ kind: 'wall', x: (MAP_W - 2) * TILE, y: y * TILE, w: 16, h: 12 });
    }

    // Interior cover pillars (walls)
    const pillars = [
      [9, 6], [26, 6],
      [9, 17], [26, 17],
    ];
    for (const [px, py] of pillars) {
      obstacles.push({ kind: 'wall', x: px * TILE, y: py * TILE, w: 16, h: 12 });
    }

    // 4 Stone Lanterns around the dojo platform
    const lanterns = [
      [11, 7], [24, 7],
      [11, 16], [24, 16],
    ];
    for (const [lx, ly] of lanterns) {
      obstacles.push({ kind: 'lantern', x: lx * TILE + 1, y: ly * TILE, w: 12, h: 10 });
    }

    // 4 Sakura trees in courtyard corners
    const trees = [
      [5, 4], [30, 4],
      [5, 19], [30, 19],
    ];
    for (const [tx, ty] of trees) {
      obstacles.push({ kind: 'sakura', x: tx * TILE, y: ty * TILE, w: 14, h: 10 });
    }
  }

  function initPetals() {
    petals = [];
    for (let i = 0; i < 35; i++) {
      petals.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        vx: -8 - Math.random() * 10,
        vy: 10 + Math.random() * 12,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function createPlayer() {
    const startX = WORLD_W / 2;
    const startY = WORLD_H / 2;
    const scarf = [];
    for (let i = 0; i < 6; i++) {
      scarf.push({ x: startX, y: startY - 8 });
    }
    return {
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      r: 5,
      hp: 5,
      maxHp: 5,
      speed: 92,
      facing: 1, // 1 right, -1 left
      aimAngle: 0,
      animTime: 0,
      attackCd: 0,
      attackCombo: 0,
      shurikens: 5,
      maxShurikens: 8,
      shurikenRegen: 0,
      dashCd: 0,
      dashMult: 1,
      dashTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      invuln: 0,
      flash: 0,
      scarf,
      qi: QI_MAX,
      qiRegen: QI_REGEN,
      skillCost: SKILL_COST,
      skillCd: 0,
      shield: 0,
      xp: 0,
      level: 1,
      dmgBonus: 1,
      picks: [],
      kills: 0,
      bloodthirst: 0, // HP healed every 5th kill
      rerolls: 2,     // draft reroll charges per run
      abilities: {}, // id -> { lv, t }
    };
  }

  function resetGame() {
    buildWorld();
    initPetals();
    player = createPlayer();
    enemies = [];
    projectiles = [];
    pickups = [];
    particles = [];
    slashes = [];
    afterimages = [];
    vfx = [];
    seal = { strokes: [], current: null, timer: 0, guideId: null };
    sealOverlay.classList.add('hidden');
    screenLevelUp.classList.add('hidden');
    currentDraft = null;
    renderPicks();

    wave = 1;
    score = 0;
    combo = 0;
    comboTimer = 0;
    camera.x = player.x;
    camera.y = player.y;
    camera.shake = 0;

    startWave(1);
    updateHUD();
  }

  function startWave(w) {
    wave = w;
    waveBannerTimer = 2.0;
    waveSpawnQueue = [];

    const total = 4 + w * 2;
    for (let i = 0; i < total; i++) {
      let type = 'melee';
      if (w >= 2 && i % 3 === 1) type = 'ranged';
      if (w >= 3 && i % 5 === 4) type = 'samurai';
      waveSpawnQueue.push(type);
    }
    spawnCooldown = 0.4;
    updateHUD();
  }

  function spawnEnemy(type) {
    // Spawn near gates or courtyard edges
    const spots = [
      [WORLD_W / 2, 3 * TILE],
      [WORLD_W / 2, (MAP_H - 3) * TILE],
      [3 * TILE, WORLD_H / 2],
      [(MAP_W - 3) * TILE, WORLD_H / 2],
      [5 * TILE, 5 * TILE],
      [(MAP_W - 5) * TILE, 5 * TILE],
      [5 * TILE, (MAP_H - 5) * TILE],
      [(MAP_W - 5) * TILE, (MAP_H - 5) * TILE],
    ];
    // Pick spot away from player
    let bestSpot = spots[Math.floor(Math.random() * spots.length)];
    for (let tries = 0; tries < 5; tries++) {
      const s = spots[Math.floor(Math.random() * spots.length)];
      if (Math.hypot(s[0] - player.x, s[1] - player.y) > 90) {
        bestSpot = s;
        break;
      }
    }

    const x = bestSpot[0] + (Math.random() - 0.5) * 16;
    const y = bestSpot[1] + (Math.random() - 0.5) * 16;

    // Smoke puff on spawn
    spawnSmoke(x, y - 4, 8, '#6a7499');

    const base = {
      x,
      y,
      vx: 0,
      vy: 0,
      r: 5,
      type,
      facing: 1,
      animTime: Math.random() * 2,
      flash: 0,
      state: 'chase',
      stateTimer: 0,
      attackCd: 0.6 + Math.random() * 0.6,
      telegraph: 0,
    };

    if (type === 'melee') {
      enemies.push({ ...base, hp: 2, maxHp: 2, speed: 56 + Math.min(20, wave * 2), scoreVal: 100 });
    } else if (type === 'ranged') {
      enemies.push({ ...base, hp: 2, maxHp: 2, speed: 46, scoreVal: 140 });
    } else {
      enemies.push({ ...base, hp: 5 + Math.floor(wave / 2), maxHp: 5 + Math.floor(wave / 2), speed: 42, r: 6, scoreVal: 260 });
    }
  }

  // --- Helpers ---
  function spawnSmoke(x, y, count, color = '#cfd8ec') {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 10 + Math.random() * 28;
      particles.push({
        x,
        y,
        z: 2 + Math.random() * 4,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 10 + Math.random() * 15,
        life: 0.25 + Math.random() * 0.25,
        maxLife: 0.5,
        size: 2 + Math.floor(Math.random() * 2),
        color,
      });
    }
  }

  function spawnSparks(x, y, color, count = 7) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 35 + Math.random() * 65;
      particles.push({
        x,
        y,
        z: 5,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 20 + Math.random() * 30,
        life: 0.18 + Math.random() * 0.18,
        maxLife: 0.36,
        size: 1.5,
        color,
      });
    }
  }

  function resolveCollisions(ent) {
    // Keep inside courtyard bounds
    const pad = TILE * 1.4;
    if (ent.x < pad) ent.x = pad;
    if (ent.x > WORLD_W - pad) ent.x = WORLD_W - pad;
    if (ent.y < pad) ent.y = pad;
    if (ent.y > WORLD_H - pad) ent.y = WORLD_H - pad;

    // Collide with obstacles
    for (const ob of obstacles) {
      const rx = ob.x;
      const ry = ob.y;
      const rw = ob.w;
      const rh = ob.h;

      const closestX = Math.max(rx, Math.min(ent.x, rx + rw));
      const closestY = Math.max(ry, Math.min(ent.y, ry + rh));
      const dx = ent.x - closestX;
      const dy = ent.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < ent.r * ent.r) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = ent.r - dist;
        ent.x += (dx / dist) * overlap;
        ent.y += (dy / dist) * overlap;
      }
    }
  }

  // --- Player Actions ---
  function nearestEnemies(count, maxDist = Infinity) {
    return enemies
      .map((e) => ({ e, d: Math.hypot(e.x - player.x, e.y - player.y) }))
      .filter((o) => o.d <= maxDist)
      .sort((a, b) => a.d - b.d)
      .slice(0, count)
      .map((o) => o.e);
  }

  function performAttack(angleOverride) {
    if (state !== 'playing' || player.attackCd > 0) return;

    player.attackCd = 0.24;
    player.attackCombo = (player.attackCombo + 1) % 3;
    const angle = angleOverride ?? player.aimAngle;
    player.facing = Math.cos(angle) >= 0 ? 1 : -1;

    // Small forward lunge
    player.vx += Math.cos(angle) * 65;
    player.vy += Math.sin(angle) * 65;

    Audio.slash();

    slashes.push({
      x: player.x + Math.cos(angle) * 10,
      y: player.y - 5 + Math.sin(angle) * 10,
      angle,
      life: 0.14,
      maxLife: 0.14,
      flip: player.attackCombo % 2 === 1,
      color: player.attackCombo === 2 ? '#ffd166' : '#a8e6ff',
    });

    // Hit detection in arc
    const reach = 26;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const dx = e.x - player.x;
      const dy = e.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= reach + e.r) {
        let diff = Math.atan2(dy, dx) - angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= 1.25 || dist < 11) {
          damageEnemy(e, i, (player.attackCombo === 2 ? 2 : 1) * player.dmgBonus, Math.cos(angle), Math.sin(angle));
        }
      }
    }
  }

  function performShuriken() {
    if (state !== 'playing' || player.shurikens <= 0) return;
    player.shurikens--;
    const angle = player.aimAngle;
    player.facing = Math.cos(angle) >= 0 ? 1 : -1;
    Audio.shuriken();

    projectiles.push({
      x: player.x + Math.cos(angle) * 8,
      y: player.y - 6 + Math.sin(angle) * 8,
      vx: Math.cos(angle) * 230,
      vy: Math.sin(angle) * 230,
      rot: 0,
      fromPlayer: true,
      life: 1.4,
    });
    updateHUD();
  }

  function performDash() {
    if (state !== 'playing' || player.dashCd > 0 || player.dashTimer > 0) return;
    let dx = 0;
    let dy = 0;
    if (keys['KeyW'] || keys['ArrowUp']) dy -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) dy += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) dx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) dx += 1;
    if (touchMove.active) {
      dx = touchMove.dx;
      dy = touchMove.dy;
    }

    if (dx === 0 && dy === 0) {
      dx = Math.cos(player.aimAngle);
      dy = Math.sin(player.aimAngle);
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }

    player.dashDirX = dx;
    player.dashDirY = dy;
    player.dashTimer = 0.16;
    player.dashCd = 1.1 * player.dashMult;
    player.invuln = Math.max(player.invuln, 0.24);
    Audio.dash();
    spawnSmoke(player.x, player.y - 4, 7, '#8da4d0');
    updateHUD();
  }

  function damageEnemy(e, index, dmg, kx, ky) {
    e.hp -= dmg;
    e.flash = 0.12;
    e.vx += kx * 110;
    e.vy += ky * 110;
    camera.shake = Math.max(camera.shake, 2.5);
    Audio.hit();
    spawnSparks(e.x, e.y - 6, '#ff6b7d', 8);

    if (e.hp <= 0) {
      enemies.splice(index, 1);
      combo++;
      comboTimer = 2.8;
      player.kills++;
      if (player.bloodthirst > 0 && player.kills % 5 === 0 && player.hp < player.maxHp) {
        const heal = Math.min(player.bloodthirst, player.maxHp - player.hp);
        player.hp += heal;
        addText(player.x, player.y - 16, `+${heal} HP`, '#6ee7b7');
      }
      const gained = e.scoreVal * Math.min(5, 1 + Math.floor(combo / 3));
      score += gained;
      spawnSmoke(e.x, e.y - 5, 10, '#ff8fa3');
      gainXp(e.type === 'samurai' ? 4 : e.type === 'ranged' ? 2 : 1);

      // Drop chance
      const roll = Math.random();
      if (roll < 0.22) {
        pickups.push({ kind: 'onigiri', x: e.x, y: e.y, bob: 0, life: 14 });
      } else if (roll < 0.42) {
        pickups.push({ kind: 'scroll', x: e.x, y: e.y, bob: 0, life: 14 });
      }
      updateHUD();
    }
  }

  function damagePlayer(dmg, kx, ky) {
    if (player.invuln > 0) return;
    if (player.shield > 0) {
      const absorbed = Math.min(player.shield, dmg);
      player.shield -= absorbed;
      dmg -= absorbed;
      spawnSparks(player.x, player.y - 6, '#70d6ff', 8);
      if (dmg <= 0) {
        player.invuln = 0.6;
        updateHUD();
        return;
      }
    }
    player.hp -= dmg;
    player.invuln = 0.9;
    player.flash = 0.18;
    player.vx += kx * 120;
    player.vy += ky * 120;
    combo = 0;
    comboTimer = 0;
    camera.shake = 5;
    Audio.playerHurt();
    spawnSparks(player.x, player.y - 6, '#ff384c', 10);
    updateHUD();

    if (player.hp <= 0) {
      triggerGameOver();
    }
  }

  function triggerGameOver() {
    state = 'gameover';
    seal.current = null;
    sealOverlay.classList.add('hidden');
    Audio.gameOver();
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem('kage_best_score', String(bestScore));
    }
    finalWaveEl.textContent = wave;
    finalScoreEl.textContent = score;
    finalBestEl.textContent = bestScore;
    bestScoreStart.textContent = bestScore;
    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    screenGameOver.classList.remove('hidden');
  }

  function updateHUD() {
    if (!player) return;
    const pct = Math.max(0, (player.hp / player.maxHp) * 100);
    hpFill.style.width = `${pct}%`;
    hpText.textContent = `${Math.max(0, player.hp)}/${player.maxHp}`;
    shurikenCountEl.textContent = player.shurikens;
    waveNumEl.textContent = wave;
    scoreValEl.textContent = score;
    qiFill.style.width = `${(player.qi / QI_MAX) * 100}%`;
    xpFill.style.width = `${(player.xp / xpNeeded(player.level)) * 100}%`;
    lvlNumEl.textContent = player.level;
    shieldBadge.classList.toggle('hidden', player.shield <= 0);
    shieldValEl.textContent = Math.round(player.shield);

    if (player.dashCd <= 0) {
      dashStatusEl.textContent = 'ГОТОВ';
      dashStatusEl.classList.remove('cooldown');
    } else {
      dashStatusEl.textContent = `${player.dashCd.toFixed(1)}с`;
      dashStatusEl.classList.add('cooldown');
    }

    dangerEl.classList.toggle('on', state === 'playing' && player.hp > 0 && player.hp <= 2);

    if (combo >= 2) {
      comboBox.classList.remove('hidden');
      comboValEl.textContent = combo;
    } else {
      comboBox.classList.add('hidden');
    }
  }

  // --- Progression ---
  function xpNeeded(lvl) {
    return 5 + lvl * 3;
  }

  function gainXp(n) {
    player.xp += n;
    const need = xpNeeded(player.level);
    if (player.xp >= need) {
      player.xp -= need;
      player.level++;
      openLevelUp();
    }
  }

  function openLevelUp() {
    gameWrapper.classList.remove('lvl-flash');
    void gameWrapper.offsetWidth; // restart the CSS flash
    gameWrapper.classList.add('lvl-flash');
    openDraft({
      kind: 'passive',
      title: '修行 • НОВЫЙ УРОВЕНЬ',
      heading: 'ВЫБЕРИ УСИЛЕНИЕ',
      makeOptions: () => shuffle(UPGRADES).slice(0, 3).map((u) => ({
        icon: u.icon,
        title: u.title,
        desc: u.desc,
        tag: 'ПАССИВ',
        pick: () => { u.apply(player); player.picks.push(u); },
      })),
    });
  }

  function abilityOptions() {
    const opts = [];
    for (const def of ABILITIES) {
      const owned = player.abilities[def.id];
      if (owned && owned.lv >= 3) continue;
      opts.push({
        icon: def.icon,
        title: owned ? `${def.title} · ур. ${owned.lv + 1}` : def.title,
        desc: owned ? 'Чаще срабатывает и бьёт сильнее' : def.desc,
        tag: owned ? 'УЛУЧШЕНИЕ' : 'НОВАЯ',
        pick: () => {
          if (owned) owned.lv++;
          else player.abilities[def.id] = { lv: 1, t: def.cd };
        },
      });
    }
    return shuffle(opts).slice(0, 3);
  }

  // Draft currently on screen: { kind, makeOptions, onDone, options }
  let currentDraft = null;

  function shuffle(arr) {
    return arr.slice().sort(() => Math.random() - 0.5);
  }

  // Pause-and-choose panel: used after each wave and on level-up
  function openDraft({ kind, title, heading, makeOptions, onDone }) {
    const options = makeOptions();
    if (!options.length) {
      if (onDone) onDone();
      return;
    }
    state = 'levelup';
    Audio.levelUp();
    screenLevelUp.querySelector('.title-katakana').textContent = title;
    draftHeadingEl.textContent = heading;
    currentDraft = { kind, makeOptions, onDone, options };
    renderDraftCards();
    screenLevelUp.classList.remove('hidden');
  }

  function renderDraftCards() {
    const { kind, options } = currentDraft;
    draftCardsEl.innerHTML = '';
    options.forEach((opt, i) => {
      const card = document.createElement('div');
      card.className = 'draft-card';
      card.innerHTML = `
        <span class="draft-card-key">${i + 1}</span>
        <span class="draft-card-tag"></span>
        <span class="draft-card-icon"></span>
        <span class="draft-card-title"></span>
        <span class="draft-card-desc"></span>`;
      const tagEl = card.querySelector('.draft-card-tag');
      tagEl.classList.add(kind === 'passive' ? 'tag-passive' : 'tag-active');
      tagEl.textContent = opt.tag;
      card.querySelector('.draft-card-icon').textContent = opt.icon;
      card.querySelector('.draft-card-title').textContent = opt.title;
      card.querySelector('.draft-card-desc').textContent = opt.desc;
      card.addEventListener('click', () => pickDraft(i));
      draftCardsEl.appendChild(card);
    });
    btnReroll.textContent = `ПЕРЕБРОСИТЬ (${player.rerolls}) · R`;
    btnReroll.disabled = player.rerolls <= 0;
  }

  function pickDraft(i) {
    if (!currentDraft || !currentDraft.options[i]) return;
    const { options, onDone } = currentDraft;
    currentDraft = null;
    options[i].pick();
    screenLevelUp.classList.add('hidden');
    renderPicks();
    state = 'playing';
    updateHUD();
    if (onDone) onDone();
  }

  function rerollDraft() {
    if (!currentDraft || player.rerolls <= 0) return;
    player.rerolls--;
    currentDraft.options = currentDraft.makeOptions();
    renderDraftCards();
  }

  btnReroll.addEventListener('click', rerollDraft);

  function renderPicks() {
    passivesBar.innerHTML = '';
    for (const u of player.picks || []) {
      const pill = document.createElement('span');
      pill.className = 'passive-pill';
      pill.textContent = u.title;
      passivesBar.appendChild(pill);
    }
    for (const def of ABILITIES) {
      const a = player.abilities[def.id];
      if (!a) continue;
      const pill = document.createElement('span');
      pill.className = 'passive-pill ability-pill';
      pill.textContent = `${def.icon} ${def.title} ${a.lv}`;
      passivesBar.appendChild(pill);
    }
    passivesBar.classList.toggle('hidden', passivesBar.childElementCount === 0);
  }

  // --- Seal (kanji drawing) ---
  function openSeal() {
    if (state !== 'playing') return;
    Audio.init();
    state = 'seal';
    seal = { strokes: [], current: null, timer: SEAL_TIME, guideId: null };
    sealTitleEl.textContent = SEAL_TITLE;
    sealHintBtns.forEach((b) => b.classList.remove('active'));
    sealOverlay.classList.remove('hidden');
    drawSeal();
  }

  function closeSeal() {
    seal.current = null;
    if (state === 'seal') state = 'playing';
    sealOverlay.classList.add('hidden');
  }

  function sealPoint(e) {
    const r = sealCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * sealCanvas.width) / r.width,
      y: ((e.clientY - r.top) * sealCanvas.height) / r.height,
    };
  }

  function drawSeal() {
    const W = sealCanvas.width;
    const H = sealCanvas.height;
    sealCtx.fillStyle = '#0e111c';
    sealCtx.fillRect(0, 0, W, H);
    if (seal.guideId) KanjiRecognizer.drawGuide(sealCtx, W, H, seal.guideId);
    sealCtx.strokeStyle = '#f4f1ea';
    sealCtx.fillStyle = '#f4f1ea';
    sealCtx.lineWidth = 7;
    sealCtx.lineCap = 'round';
    sealCtx.lineJoin = 'round';
    for (const st of seal.strokes) {
      if (st.length === 1) {
        sealCtx.fillRect(st[0].x - 3, st[0].y - 3, 6, 6);
        continue;
      }
      sealCtx.beginPath();
      sealCtx.moveTo(st[0].x, st[0].y);
      for (let i = 1; i < st.length; i++) sealCtx.lineTo(st[i].x, st[i].y);
      sealCtx.stroke();
    }
  }

  function castSeal() {
    if (state !== 'seal') return;
    const strokes = seal.strokes.filter((s) => s.length > 0);
    if (strokes.length === 0) {
      closeSeal();
      return;
    }

    // Can't cast: keep the drawing open and show why
    if (player.skillCd > 0 || player.qi < player.skillCost) {
      Audio.sealFail();
      sealTitleEl.textContent = player.skillCd > 0 ? 'ПЕЧАТЬ ОСТЫВАЕТ' : 'НЕДОСТАТОЧНО ЦИ';
      seal.timer = SEAL_TIME;
      return;
    }

    const res = KanjiRecognizer.recognize(strokes);
    closeSeal();

    let kind;
    let power;
    let mutated = false;
    if (res.id) {
      // Accurate match: 42% accuracy -> 40% power, 90%+ -> full power
      kind = res.id;
      power = 0.4 + 0.6 * Math.min(1, Math.max(0, (res.accuracy - 42) / 48));
    } else {
      // Bad drawing: the seal mutates into a random other element, weak
      mutated = true;
      const others = Object.keys(KanjiRecognizer.TEMPLATES).filter((k) => k !== res.bestGuess);
      kind = others[Math.floor(Math.random() * others.length)];
      power = 0.35;
    }

    player.qi -= player.skillCost;
    player.skillCd = SKILL_CD;
    castSkill(kind, power, res.accuracy, mutated);
  }

  // --- Skills ---
  function addText(x, y, text, color) {
    vfx.push({ type: 'text', x, y, text, color, life: 1.1, maxLife: 1.1 });
  }

  function hurtEnemy(e, dmg, kx, ky) {
    const idx = enemies.indexOf(e);
    if (idx >= 0 && dmg > 0) damageEnemy(e, idx, dmg, kx, ky);
  }

  function enemiesWithin(x, y, r) {
    return enemies.filter((e) => Math.hypot(e.x - x, e.y - y) <= r + e.r);
  }

  function castSkill(kind, power, acc, mutated) {
    const color = SKILL_COLOR[kind];
    addText(player.x, player.y - 22, `${SKILL_LABEL[kind]} ${mutated ? 'ИСКАЖЕНО' : acc + '%'}`, color);
    camera.shake = Math.max(camera.shake, 2 + 3 * power);
    const dmg = power * player.dmgBonus;

    if (kind === 'fire') {
      Audio.sealFire();
      const R = 24 + 16 * power;
      const ax = player.x + Math.cos(player.aimAngle) * 40;
      const ay = player.y + Math.sin(player.aimAngle) * 40;
      vfx.push({ type: 'ring', x: ax, y: ay, r: R, life: 0.45, maxLife: 0.45, color });
      for (const e of enemiesWithin(ax, ay, R)) {
        const ang = Math.atan2(e.y - ay, e.x - ax);
        hurtEnemy(e, 2 * dmg, Math.cos(ang), Math.sin(ang));
      }
    } else if (kind === 'lightning') {
      Audio.sealLightning();
      const chains = 2 + Math.round(3 * power);
      const hit = new Set();
      let lx = player.x;
      let ly = player.y;
      for (let i = 0; i < chains; i++) {
        let best = null;
        let bestD = 120;
        for (const e of enemies) {
          if (hit.has(e)) continue;
          const d = Math.hypot(e.x - lx, e.y - ly);
          if (d < bestD) {
            bestD = d;
            best = e;
          }
        }
        if (!best) break;
        hit.add(best);
        vfx.push({
          type: 'bolt',
          pts: [{ x: lx, y: ly }, { x: best.x, y: best.y - 6 }],
          life: 0.25,
          maxLife: 0.25,
          color,
        });
        const ang = Math.atan2(best.y - ly, best.x - lx);
        hurtEnemy(best, 1.5 * dmg, Math.cos(ang), Math.sin(ang));
        lx = best.x;
        ly = best.y - 6;
      }
    } else if (kind === 'shield') {
      Audio.sealShield();
      player.shield = Math.min(12, player.shield + Math.round(3 + 5 * power));
      vfx.push({ type: 'ring', x: player.x, y: player.y - 4, r: 12, life: 0.4, maxLife: 0.4, color });
    } else if (kind === 'wind') {
      Audio.sealWind();
      const R = 60 + 40 * power;
      vfx.push({ type: 'ring', x: player.x, y: player.y, r: R, life: 0.4, maxLife: 0.4, color });
      for (const e of enemiesWithin(player.x, player.y, R)) {
        const dist = Math.hypot(e.x - player.x, e.y - player.y) || 1;
        const kx = (e.x - player.x) / dist;
        const ky = (e.y - player.y) / dist;
        e.vx += kx * 260 * power;
        e.vy += ky * 260 * power;
        if (power >= 0.7) hurtEnemy(e, 1, kx, ky);
      }
      // Blow away enemy shuriken inside the gust
      projectiles = projectiles.filter(
        (p) => p.fromPlayer || Math.hypot(p.x - player.x, p.y - player.y) > R
      );
    }
    updateHUD();
  }

  // --- Update Loop ---
  function update(dt) {
    if (state !== 'playing' && state !== 'seal') return;

    if (waveBannerTimer > 0) waveBannerTimer -= dt;
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        combo = 0;
        updateHUD();
      }
    }

    // Spawn wave enemies
    if (waveSpawnQueue.length > 0) {
      spawnCooldown -= dt;
      if (spawnCooldown <= 0 && enemies.length < 12) {
        const nextType = waveSpawnQueue.shift();
        spawnEnemy(nextType);
        spawnCooldown = Math.max(0.45, 1.3 - wave * 0.08);
      }
    } else if (enemies.length === 0 && state === 'playing') {
      Audio.waveClear();
      const clearedWave = wave;
      openDraft({
        kind: 'ability',
        title: `ВОЛНА ${clearedWave} ПРОЙДЕНА`,
        heading: 'ВЫБЕРИ ТЕХНИКУ',
        makeOptions: abilityOptions,
        onDone: () => {
          player.rerolls = Math.min(4, player.rerolls + 1); // +1 reroll per cleared wave
          startWave(clearedWave + 1);
        },
      });
    }

    // Player timers
    if (player.attackCd > 0) player.attackCd -= dt;
    // Auto-attack: katana strikes the nearest enemy in reach
    if (state === 'playing' && player.attackCd <= 0) {
      const [target] = nearestEnemies(1, AUTO_RANGE);
      if (target) performAttack(Math.atan2(target.y - player.y, target.x - player.x));
    }
    // Wave techniques
    for (const id in player.abilities) {
      const a = player.abilities[id];
      const def = ABILITY_BY_ID[id];
      a.t -= dt;
      if (a.t <= 0 && state === 'playing' && def.fire(a.lv)) {
        a.t = def.cd * Math.max(0.6, 1 - 0.1 * (a.lv - 1));
      }
    }
    if (player.invuln > 0) player.invuln -= dt;
    if (player.flash > 0) player.flash -= dt;
    if (player.dashCd > 0) {
      player.dashCd = Math.max(0, player.dashCd - dt);
    }
    if (player.skillCd > 0) player.skillCd = Math.max(0, player.skillCd - dt);
    player.qi = Math.min(QI_MAX, player.qi + player.qiRegen * dt);
    for (const v of vfx) v.life -= dt;
    vfx = vfx.filter((v) => v.life > 0);
    updateHUD();

    // Passive shuriken regen
    if (player.shurikens < player.maxShurikens) {
      player.shurikenRegen += dt;
      if (player.shurikenRegen >= 4.0) {
        player.shurikenRegen = 0;
        player.shurikens++;
        updateHUD();
      }
    }

    // Movement
    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      player.x += player.dashDirX * 290 * dt;
      player.y += player.dashDirY * 290 * dt;
      afterimages.push({
        x: player.x,
        y: player.y,
        facing: player.facing,
        life: 0.16,
      });
    } else {
      let mx = 0;
      let my = 0;
      if (keys['KeyW'] || keys['ArrowUp']) my -= 1;
      if (keys['KeyS'] || keys['ArrowDown']) my += 1;
      if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
      if (touchMove.active) {
        mx = touchMove.dx;
        my = touchMove.dy;
      }

      const len = Math.hypot(mx, my);
      if (len > 0.05) {
        mx /= len;
        my /= len;
        player.x += mx * player.speed * dt;
        player.y += my * player.speed * dt;
        player.animTime += dt * 9;
        if (!mouse.active) {
          player.aimAngle = Math.atan2(my, mx);
          player.facing = mx >= 0 ? 1 : -1;
        }
      } else {
        player.animTime = 0;
      }
    }

    // Knockback friction
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.vx *= Math.pow(0.001, dt);
    player.vy *= Math.pow(0.001, dt);

    resolveCollisions(player);

    // Update aim towards mouse if mouse was moved
    if (mouse.active && !isTouchDevice) {
      const viewW = canvas.width / PIXEL_SCALE;
      const viewH = canvas.height / PIXEL_SCALE;
      const worldX = camera.x - viewW / 2 + mouse.x / PIXEL_SCALE;
      const worldY = camera.y - viewH / 2 + mouse.y / PIXEL_SCALE;
      player.aimAngle = Math.atan2(worldY - (player.y - 6), worldX - player.x);
      player.facing = Math.cos(player.aimAngle) >= 0 ? 1 : -1;
    }

    // Scarf physics
    player.scarf[0].x = player.x - player.facing * 2;
    player.scarf[0].y = player.y - 9;
    for (let i = 1; i < player.scarf.length; i++) {
      const prev = player.scarf[i - 1];
      const cur = player.scarf[i];
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const dist = Math.hypot(dx, dy) || 1;
      const targetDist = 2.4;
      if (dist > targetDist) {
        cur.x = prev.x + (dx / dist) * targetDist;
        cur.y = prev.y + (dy / dist) * targetDist;
      }
      cur.y += 10 * dt; // slight gravity
    }

    // Enemies AI
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.flash > 0) e.flash -= dt;
      if (e.attackCd > 0) e.attackCd -= dt;

      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      e.facing = dx >= 0 ? 1 : -1;

      if (e.telegraph > 0) {
        e.telegraph -= dt;
        if (e.telegraph <= 0) {
          // Execute attack
          if (e.type === 'ranged') {
            const ang = Math.atan2(dy, dx);
            projectiles.push({
              x: e.x,
              y: e.y - 6,
              vx: Math.cos(ang) * 145,
              vy: Math.sin(ang) * 145,
              rot: 0,
              fromPlayer: false,
              life: 2.2,
            });
          } else {
            // Melee lunge
            const ang = Math.atan2(dy, dx);
            e.vx += Math.cos(ang) * (e.type === 'samurai' ? 170 : 120);
            e.vy += Math.sin(ang) * (e.type === 'samurai' ? 170 : 120);
            slashes.push({
              x: e.x + Math.cos(ang) * 9,
              y: e.y - 5 + Math.sin(ang) * 9,
              angle: ang,
              life: 0.14,
              maxLife: 0.14,
              flip: false,
              color: '#ff4d63',
            });
            if (dist < 22) {
              damagePlayer(1, Math.cos(ang), Math.sin(ang));
            }
          }
          e.attackCd = e.type === 'samurai' ? 1.3 : 1.1;
        }
      } else {
        let moveX = 0;
        let moveY = 0;
        if (e.type === 'ranged') {
          if (dist > 110) {
            moveX = dx / dist;
            moveY = dy / dist;
          } else if (dist < 65) {
            moveX = -(dx / dist);
            moveY = -(dy / dist);
          }
          if (e.attackCd <= 0 && dist < 160) {
            e.telegraph = 0.35;
          }
        } else {
          if (dist > 14) {
            moveX = dx / dist;
            moveY = dy / dist;
          }
          if (e.attackCd <= 0 && dist < (e.type === 'samurai' ? 28 : 22)) {
            e.telegraph = e.type === 'samurai' ? 0.42 : 0.32;
          }
        }

        if (moveX !== 0 || moveY !== 0) {
          e.x += moveX * e.speed * dt;
          e.y += moveY * e.speed * dt;
          e.animTime += dt * 7;
        }
      }

      // Soft separation between enemies
      for (let j = i - 1; j >= 0; j--) {
        const o = enemies[j];
        const sdx = e.x - o.x;
        const sdy = e.y - o.y;
        const sdist = Math.hypot(sdx, sdy);
        if (sdist > 0 && sdist < 11) {
          const push = (11 - sdist) * 0.5;
          e.x += (sdx / sdist) * push;
          e.y += (sdy / sdist) * push;
          o.x -= (sdx / sdist) * push;
          o.y -= (sdy / sdist) * push;
        }
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vx *= Math.pow(0.001, dt);
      e.vy *= Math.pow(0.001, dt);
      resolveCollisions(e);
    }

    // Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += dt * 18;
      p.life -= dt;

      let hitWall = false;
      for (const ob of obstacles) {
        if (p.x >= ob.x && p.x <= ob.x + ob.w && p.y >= ob.y - 4 && p.y <= ob.y + ob.h) {
          hitWall = true;
          break;
        }
      }

      if (hitWall || p.life <= 0) {
        spawnSparks(p.x, p.y, '#c7d0f0', 4);
        projectiles.splice(i, 1);
        continue;
      }

      if (p.fromPlayer) {
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (Math.hypot(p.x - e.x, p.y - (e.y - 5)) < e.r + 4) {
            const len = Math.hypot(p.vx, p.vy) || 1;
            damageEnemy(e, j, 1, p.vx / len, p.vy / len);
            projectiles.splice(i, 1);
            break;
          }
        }
      } else {
        if (Math.hypot(p.x - player.x, p.y - (player.y - 5)) < player.r + 4) {
          const len = Math.hypot(p.vx, p.vy) || 1;
          damagePlayer(1, p.vx / len, p.vy / len);
          projectiles.splice(i, 1);
        }
      }
    }

    // Pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const pk = pickups[i];
      pk.bob += dt * 4;
      pk.life -= dt;
      if (pk.life <= 0) {
        pickups.splice(i, 1);
        continue;
      }
      if (Math.hypot(pk.x - player.x, pk.y - player.y) < 13) {
        Audio.pickup();
        if (pk.kind === 'onigiri') {
          player.hp = Math.min(player.maxHp, player.hp + 1);
          spawnSparks(pk.x, pk.y - 4, '#6ee7b7', 6);
        } else {
          player.shurikens = Math.min(player.maxShurikens, player.shurikens + 3);
          score += 50;
          spawnSparks(pk.x, pk.y - 4, '#ffd166', 6);
        }
        updateHUD();
        pickups.splice(i, 1);
      }
    }

    // Slashes & Afterimages
    for (let i = slashes.length - 1; i >= 0; i--) {
      slashes[i].life -= dt;
      if (slashes[i].life <= 0) slashes.splice(i, 1);
    }
    for (let i = afterimages.length - 1; i >= 0; i--) {
      afterimages[i].life -= dt;
      if (afterimages[i].life <= 0) afterimages.splice(i, 1);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z = Math.max(0, pt.z + pt.vz * dt);
      pt.vz -= 90 * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    // Petals
    for (const pt of petals) {
      pt.phase += dt * 2;
      pt.x += (pt.vx + Math.sin(pt.phase) * 6) * dt;
      pt.y += pt.vy * dt;
      if (pt.x < 0) pt.x = WORLD_W;
      if (pt.y > WORLD_H) {
        pt.y = 0;
        pt.x = Math.random() * WORLD_W;
      }
    }

    // Camera follow + shake
    camera.x += (player.x - camera.x) * Math.min(1, dt * 8);
    camera.y += (player.y - camera.y) * Math.min(1, dt * 8);
    if (camera.shake > 0) {
      camera.shake = Math.max(0, camera.shake - dt * 22);
    }
  }

  // --- Render Loop (2.5D Y-sorted) ---
  function render() {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0b0d16';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const viewW = canvas.width / PIXEL_SCALE;
    const viewH = canvas.height / PIXEL_SCALE;

    const shakeX = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake * 2 : 0;
    const shakeY = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake * 2 : 0;

    const camX = Math.round(camera.x - viewW / 2 + shakeX);
    const camY = Math.round(camera.y - viewH / 2 + shakeY);

    ctx.save();
    ctx.scale(PIXEL_SCALE, PIXEL_SCALE);
    ctx.translate(-camX, -camY);

    // 1. Draw Ground Tiles
    const startCol = Math.max(0, Math.floor(camX / TILE) - 1);
    const endCol = Math.min(MAP_W - 1, Math.ceil((camX + viewW) / TILE) + 1);
    const startRow = Math.max(0, Math.floor(camY / TILE) - 1);
    const endRow = Math.min(MAP_H - 1, Math.ceil((camY + viewH) / TILE) + 1);

    for (let y = startRow; y <= endRow; y++) {
      for (let x = startCol; x <= endCol; x++) {
        const t = tileGrid[y][x];
        let img = S.tiles.stone[0];
        if (t.type === 'stone') img = S.tiles.stone[t.v];
        else if (t.type === 'wood') img = S.tiles.wood;
        else if (t.type === 'grass') img = S.tiles.grass[t.v];
        ctx.drawImage(img, x * TILE, y * TILE);
      }
    }

    // 2. Draw Shadows on ground
    ctx.fillStyle = 'rgba(5, 6, 12, 0.42)';
    for (const ob of obstacles) {
      if (ob.kind === 'sakura') {
        ctx.beginPath();
        ctx.ellipse(ob.x + 7, ob.y + 8, 12, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (ob.kind === 'lantern') {
        ctx.beginPath();
        ctx.ellipse(ob.x + 6, ob.y + 8, 7, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (ob.kind === 'wall') {
        ctx.fillRect(ob.x + 2, ob.y + ob.h, ob.w, 3);
      }
    }

    if (player) {
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + 1, 5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const e of enemies) {
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 1, e.r, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Collect all 2.5D renderables and Y-sort by footY
    const drawables = [];

    for (const ob of obstacles) {
      if (ob.kind === 'wall') {
        drawables.push({
          y: ob.y + ob.h,
          draw: () => ctx.drawImage(S.wall, ob.x, ob.y - 16),
        });
      } else if (ob.kind === 'lantern') {
        drawables.push({
          y: ob.y + ob.h,
          draw: () => {
            ctx.drawImage(S.lantern, ob.x - 1, ob.y - 7);
            // Warm glow
            const flicker = 0.14 + Math.sin(performance.now() * 0.01 + ob.x) * 0.03;
            ctx.fillStyle = `rgba(255, 175, 65, ${flicker})`;
            ctx.beginPath();
            ctx.arc(ob.x + 6, ob.y, 20, 0, Math.PI * 2);
            ctx.fill();
          },
        });
      } else if (ob.kind === 'sakura') {
        drawables.push({
          y: ob.y + ob.h,
          draw: () => ctx.drawImage(S.sakura, ob.x - 9, ob.y - 28),
        });
      }
    }

    for (const pk of pickups) {
      drawables.push({
        y: pk.y,
        draw: () => {
          const img = pk.kind === 'onigiri' ? S.onigiri : S.scroll;
          const by = Math.sin(pk.bob) * 2;
          ctx.drawImage(img, Math.round(pk.x - img.width / 2), Math.round(pk.y - img.height + by));
        },
      });
    }

    for (const af of afterimages) {
      drawables.push({
        y: af.y - 0.1,
        draw: () => {
          ctx.globalAlpha = (af.life / 0.16) * 0.45;
          const spr = af.facing >= 0 ? S.player[0].flashRight : S.player[0].flashLeft;
          ctx.drawImage(spr, Math.round(af.x - 8), Math.round(af.y - 15));
          ctx.globalAlpha = 1;
        },
      });
    }

    if (player) {
      drawables.push({
        y: player.y,
        draw: () => {
          // Blink when invulnerable
          if (player.invuln > 0 && Math.floor(player.invuln * 20) % 2 === 0 && player.flash <= 0) {
            ctx.globalAlpha = 0.5;
          }
          // Scarf trail
          ctx.strokeStyle = '#e63946';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(player.scarf[0].x, player.scarf[0].y);
          for (let i = 1; i < player.scarf.length; i++) {
            ctx.lineTo(player.scarf[i].x, player.scarf[i].y);
          }
          ctx.stroke();

          const frame = Math.floor(player.animTime) % 2;
          const set = S.player[frame];
          const img = player.flash > 0
            ? (player.facing >= 0 ? set.flashRight : set.flashLeft)
            : (player.facing >= 0 ? set.right : set.left);
          ctx.drawImage(img, Math.round(player.x - 8), Math.round(player.y - 15));
          ctx.globalAlpha = 1;
        },
      });
    }

    for (const e of enemies) {
      drawables.push({
        y: e.y,
        draw: () => {
          const frame = Math.floor(e.animTime) % 2;
          const bank = e.type === 'melee' ? S.enemyMelee : e.type === 'ranged' ? S.enemyRanged : S.enemySamurai;
          const set = bank[frame];
          const isFlash = e.flash > 0 || (e.telegraph > 0 && Math.floor(e.telegraph * 24) % 2 === 0);
          const img = isFlash
            ? (e.facing >= 0 ? set.flashRight : set.flashLeft)
            : (e.facing >= 0 ? set.right : set.left);
          ctx.drawImage(img, Math.round(e.x - 8), Math.round(e.y - 15));

          // Mini HP bar if damaged
          if (e.hp < e.maxHp) {
            const bw = 12;
            ctx.fillStyle = '#150d12';
            ctx.fillRect(Math.round(e.x - bw / 2), Math.round(e.y - 19), bw, 2);
            ctx.fillStyle = '#ff4d63';
            ctx.fillRect(Math.round(e.x - bw / 2), Math.round(e.y - 19), Math.round((e.hp / e.maxHp) * bw), 2);
          }
        },
      });
    }

    for (const p of projectiles) {
      drawables.push({
        y: p.y + 4,
        draw: () => {
          ctx.save();
          ctx.translate(Math.round(p.x), Math.round(p.y));
          ctx.rotate(p.rot);
          ctx.drawImage(S.shuriken, -3.5, -3.5);
          ctx.restore();
        },
      });
    }

    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) {
      d.draw();
    }

    // 4. Slashes (above characters)
    for (const sl of slashes) {
      const t = sl.life / sl.maxLife;
      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.rotate(sl.angle);
      ctx.strokeStyle = sl.color;
      ctx.globalAlpha = t;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 14, -1.05, 1.05);
      ctx.stroke();
      ctx.restore();
    }

    // 4b. Skill visual effects
    for (const v of vfx) {
      const t = Math.max(0, v.life / v.maxLife);
      ctx.globalAlpha = t;
      if (v.type === 'ring') {
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.r * (1.15 - 0.15 * t), 0, Math.PI * 2);
        ctx.stroke();
      } else if (v.type === 'bolt') {
        const [a, b] = v.pts;
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        const segs = 5;
        for (let i = 1; i < segs; i++) {
          const f = i / segs;
          ctx.lineTo(a.x + (b.x - a.x) * f + (i % 2 ? 3 : -3), a.y + (b.y - a.y) * f);
        }
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else if (v.type === 'text') {
        ctx.fillStyle = v.color;
        ctx.font = '7px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(v.text, v.x, v.y - (1 - t) * 12);
      }
    }
    ctx.globalAlpha = 1;

    // 5. Particles & Falling Sakura Petals
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y - pt.z), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#ff9ebb';
    for (const pt of petals) {
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 2, 1);
    }

    ctx.restore();

    // 6. Wave Banner
    if (state === 'playing' && waveBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, waveBannerTimer);
      ctx.fillStyle = 'rgba(10, 12, 22, 0.7)';
      ctx.fillRect(0, canvas.height * 0.25 - 26, canvas.width, 52);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 26px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`ВОЛНА ${wave}`, canvas.width / 2, canvas.height * 0.25);
      ctx.restore();
    }
  }

  // --- Loop & Resize ---
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  let lastTime = performance.now();
  function loop(now) {
    const real = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (state === 'seal') {
      // Auto-cast timer runs in real time, world runs slowed down
      seal.timer -= real;
      sealFill.style.width = `${Math.max(0, seal.timer / SEAL_TIME) * 100}%`;
      if (seal.timer <= 0) castSeal();
    }
    update(state === 'seal' ? real * SLOW_MO : real);
    render();
    requestAnimationFrame(loop);
  }

  // --- Input Handlers ---
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (state === 'levelup' && currentDraft) {
      if (/^Digit[1-9]$/.test(e.code)) pickDraft(Number(e.code.slice(5)) - 1);
      else if (e.code === 'KeyR') rerollDraft();
      return;
    }
    if (state === 'seal') {
      if (e.code === 'Escape') closeSeal();
      return;
    }
    if (state === 'playing') {
      if (e.code === 'Space') {
        e.preventDefault();
        performAttack();
      } else if (e.code === 'KeyE') {
        performShuriken();
      } else if (e.code === 'KeyF') {
        openSeal();
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyQ') {
        performDash();
      } else if (e.code === 'Escape') {
        togglePause();
      }
    } else if (state === 'paused' && e.code === 'Escape') {
      togglePause();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
    mouse.active = true;
  });

  canvas.addEventListener('mousedown', (e) => {
    Audio.init();
    if (state !== 'playing') return;
    if (e.button === 0) performAttack();
    else if (e.button === 2) performShuriken();
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Touch Joystick
  let joyId = null;
  joystickZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    Audio.init();
    const t = e.changedTouches[0];
    joyId = t.identifier;
    updateJoystick(t);
  });

  joystickZone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) updateJoystick(t);
    }
  });

  function resetJoystick(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) {
        joyId = null;
        touchMove.active = false;
        touchMove.dx = 0;
        touchMove.dy = 0;
        joystickKnob.style.transform = 'translate(0px, 0px)';
      }
    }
  }
  joystickZone.addEventListener('touchend', resetJoystick);
  joystickZone.addEventListener('touchcancel', resetJoystick);

  function updateJoystick(t) {
    const rect = joystickZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = t.clientX - cx;
    let dy = t.clientY - cy;
    const maxR = 38;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    if (dist > 6) {
      touchMove.active = true;
      touchMove.dx = dx / maxR;
      touchMove.dy = dy / maxR;
    } else {
      touchMove.active = false;
    }
  }

  document.getElementById('touch-attack').addEventListener('touchstart', (e) => {
    e.preventDefault();
    Audio.init();
    performAttack();
  });
  document.getElementById('touch-shuriken').addEventListener('touchstart', (e) => {
    e.preventDefault();
    Audio.init();
    performShuriken();
  });
  document.getElementById('touch-dash').addEventListener('touchstart', (e) => {
    e.preventDefault();
    Audio.init();
    performDash();
  });

  // Seal canvas input
  sealCanvas.addEventListener('pointerdown', (e) => {
    if (state !== 'seal') return;
    sealCanvas.setPointerCapture(e.pointerId);
    seal.current = [sealPoint(e)];
    seal.strokes.push(seal.current);
    seal.timer = SEAL_TIME;
    sealTitleEl.textContent = SEAL_TITLE;
    drawSeal();
  });
  sealCanvas.addEventListener('pointermove', (e) => {
    if (!seal.current) return;
    seal.current.push(sealPoint(e));
    drawSeal();
  });
  const endStroke = () => {
    seal.current = null;
  };
  sealCanvas.addEventListener('pointerup', endStroke);
  sealCanvas.addEventListener('pointercancel', endStroke);

  sealHintBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.kanji;
      seal.guideId = seal.guideId === id ? null : id;
      sealHintBtns.forEach((b) => b.classList.toggle('active', b.dataset.kanji === seal.guideId));
      drawSeal();
    });
  });
  document.getElementById('btn-seal-clear').addEventListener('click', () => {
    seal.strokes = [];
    seal.current = null;
    drawSeal();
  });
  document.getElementById('btn-seal-cast').addEventListener('click', castSeal);
  document.getElementById('btn-seal-cancel').addEventListener('click', closeSeal);
  document.getElementById('touch-seal').addEventListener('touchstart', (e) => {
    e.preventDefault();
    Audio.init();
    openSeal();
  });

  // UI Buttons
  function startGame() {
    Audio.init();
    resetGame();
    state = 'playing';
    screenStart.classList.add('hidden');
    screenPause.classList.add('hidden');
    screenGameOver.classList.add('hidden');
    hud.classList.remove('hidden');
    if (isTouchDevice) {
      touchControls.classList.remove('hidden');
    }
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      screenPause.classList.remove('hidden');
    } else if (state === 'paused') {
      state = 'playing';
      screenPause.classList.add('hidden');
    }
  }

  document.getElementById('btn-start').addEventListener('click', startGame);
  document.getElementById('btn-restart').addEventListener('click', startGame);
  document.getElementById('btn-restart-pause').addEventListener('click', startGame);
  document.getElementById('btn-resume').addEventListener('click', togglePause);
  document.getElementById('btn-pause').addEventListener('click', togglePause);
  document.getElementById('btn-mute').addEventListener('click', (e) => {
    const muted = Audio.toggleMute();
    e.target.textContent = muted ? '🔇' : '🔊';
  });

  // Initialize background world for start screen
  buildWorld();
  initPetals();
  player = createPlayer();
  requestAnimationFrame(loop);
})();
