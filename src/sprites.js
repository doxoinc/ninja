(function () {
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function drawMatrix(w, h, rows, palette) {
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  function flipH(canvas) {
    const c = makeCanvas(canvas.width, canvas.height);
    const ctx = c.getContext('2d');
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(canvas, 0, 0);
    return c;
  }

  function makeTinted(canvas, color) {
    const c = makeCanvas(canvas.width, canvas.height);
    const ctx = c.getContext('2d');
    ctx.drawImage(canvas, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, c.width, c.height);
    return c;
  }

  // --- Character generator (16x18) ---
  function buildNinjaSprite(colors, frame = 0) {
    // frame 0: idle/step A, frame 1: step B
    const legA = frame === 0 ? '....bb....bb....' : '...bb......bb...';
    const legB = frame === 0 ? '....ss....ss....' : '...ss......ss...';

    const rows = [
      '................',
      '.....oooooo.....',
      '....ohhhhhho....',
      '....ohhhhhho....',
      '....osssssso....',
      '....osweewso....', // eyes
      '.....oooooo.....',
      '....orrrrrro....', // scarf/collar
      '...oobbbbbbbo...',
      '..oobbbmmbbboo..',
      '..oosbbbbbbsoo..',
      '...oobbbbbboo...',
      '....obbbbbbo....',
      '....oobbbboo....',
      legA,
      legB,
      '................',
    ];

    const pal = {
      o: '#0c0d14',
      h: colors.hood,
      b: colors.body,
      m: colors.belt,
      s: colors.skin,
      e: colors.eye,
      w: '#ffffff',
      r: colors.scarf,
    };

    const right = drawMatrix(16, 17, rows, pal);
    const left = flipH(right);
    return {
      right,
      left,
      flashRight: makeTinted(right, '#ffffff'),
      flashLeft: makeTinted(left, '#ffffff'),
    };
  }

  function buildSamuraiSprite(frame = 0) {
    const legA = frame === 0 ? '....aa....aa....' : '...aa......aa...';
    const legB = frame === 0 ? '....oo....oo....' : '...oo......oo...';

    const rows = [
      '..g..........g..',
      '..gg.oooooo.gg..',
      '...gohhhhhhog...',
      '....ohhhhhho....',
      '....ommmmmmo....',
      '....omeeeemo....',
      '.....oooooo.....',
      '...oorrrrrroo...',
      '..ooaaaaaaaaao..',
      '.ooaaaggggaaaoo.',
      '.oosaaaaaaaaasoo',
      '..ooaaaaaaaaao..',
      '...ooaaaaaaao...',
      '....oaaaaaao....',
      legA,
      legB,
      '................',
    ];

    const pal = {
      o: '#09090e',
      g: '#f0b849',
      h: '#252130',
      m: '#191724',
      e: '#ff384c',
      r: '#9e2433',
      a: '#312b42',
      s: '#d8b49a',
    };

    const right = drawMatrix(16, 17, rows, pal);
    const left = flipH(right);
    return {
      right,
      left,
      flashRight: makeTinted(right, '#ffffff'),
      flashLeft: makeTinted(left, '#ffffff'),
    };
  }

  // --- Tiles (16x16) ---
  function buildStoneTile(variant) {
    const c = makeCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1b2030';
    ctx.fillRect(0, 0, 16, 16);

    // Subtle brick borders
    ctx.fillStyle = '#141824';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 8, 16, 1);
    ctx.fillRect(0, 0, 1, 8);
    ctx.fillRect(8, 8, 1, 8);

    // Highlights
    ctx.fillStyle = '#232a3d';
    ctx.fillRect(1, 1, 14, 1);
    ctx.fillRect(9, 9, 6, 1);
    ctx.fillRect(1, 9, 6, 1);

    if (variant === 1) {
      ctx.fillStyle = '#283630'; // moss
      ctx.fillRect(3, 3, 2, 2);
      ctx.fillRect(11, 12, 2, 1);
    } else if (variant === 2) {
      ctx.fillStyle = '#121520'; // crack
      ctx.fillRect(5, 4, 1, 2);
      ctx.fillRect(6, 6, 2, 1);
    }
    return c;
  }

  function buildWoodTile() {
    const c = makeCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#472f24';
    ctx.fillRect(0, 0, 16, 16);

    ctx.fillStyle = '#362219';
    ctx.fillRect(0, 3, 16, 1);
    ctx.fillRect(0, 7, 16, 1);
    ctx.fillRect(0, 11, 16, 1);
    ctx.fillRect(0, 15, 16, 1);

    ctx.fillStyle = '#593b2d';
    ctx.fillRect(2, 1, 10, 1);
    ctx.fillRect(5, 5, 9, 1);
    ctx.fillRect(1, 9, 11, 1);
    ctx.fillRect(6, 13, 8, 1);
    return c;
  }

  function buildGrassTile(variant) {
    const c = makeCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#182b27';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#213a33';
    if (variant === 0) {
      ctx.fillRect(3, 4, 1, 2);
      ctx.fillRect(10, 11, 1, 2);
    } else {
      ctx.fillRect(12, 3, 1, 2);
      ctx.fillRect(5, 12, 2, 1);
    }
    return c;
  }

  // --- 2.5D Wall Block (16w x 28h: top roof 14px + front wall 14px) ---
  function buildWallBlock() {
    const c = makeCanvas(16, 28);
    const ctx = c.getContext('2d');

    // Roof top (dark slate tiles)
    ctx.fillStyle = '#273047';
    ctx.fillRect(0, 0, 16, 14);
    ctx.fillStyle = '#34405e';
    for (let x = 0; x < 16; x += 4) {
      ctx.fillRect(x, 1, 3, 11);
    }
    ctx.fillStyle = '#1a2030';
    ctx.fillRect(0, 12, 16, 2); // roof eave shadow

    // Front vertical face (2.5D depth)
    ctx.fillStyle = '#d6cfc2';
    ctx.fillRect(0, 14, 16, 12);
    // Timber beams
    ctx.fillStyle = '#3b261d';
    ctx.fillRect(0, 14, 2, 14);
    ctx.fillRect(14, 14, 2, 14);
    ctx.fillRect(0, 26, 16, 2); // stone base
    ctx.fillStyle = '#4e566e';
    ctx.fillRect(0, 25, 16, 3);

    return c;
  }

  // --- Stone Lantern (14x24) ---
  function buildLantern() {
    const rows = [
      '.....oooo.....',
      '....oooooo....',
      '...oooooooo...',
      '..oooooooooo..',
      '...ooLLLLoo...',
      '...ooLWWLoo...',
      '...ooLWWLoo...',
      '...oooooooo...',
      '....oooooo....',
      '.....oooo.....',
      '.....oSSo.....',
      '.....oSSo.....',
      '.....oSSo.....',
      '....ooSSoo....',
      '...oooSSooo...',
      '..oooooooooo..',
    ];
    return drawMatrix(14, 16, rows, {
      o: '#3d4459',
      S: '#58627d',
      L: '#ff9e2c',
      W: '#fff2a6',
    });
  }

  // --- Sakura Tree (32x38) ---
  function buildSakuraTree() {
    const c = makeCanvas(32, 38);
    const ctx = c.getContext('2d');

    // Trunk
    ctx.fillStyle = '#2b1b18';
    ctx.fillRect(13, 20, 6, 17);
    ctx.fillStyle = '#452b25';
    ctx.fillRect(14, 20, 3, 16);
    // Roots
    ctx.fillStyle = '#2b1b18';
    ctx.fillRect(11, 35, 10, 3);

    // Canopy (layered pixel circles)
    const blobs = [
      { x: 16, y: 14, r: 11, col: '#9e3e5c' },
      { x: 10, y: 16, r: 7, col: '#b84b6d' },
      { x: 22, y: 15, r: 7, col: '#b84b6d' },
      { x: 16, y: 10, r: 9, col: '#e36b8e' },
      { x: 13, y: 8, r: 6, col: '#ff9ebb' },
      { x: 20, y: 11, r: 5, col: '#ff9ebb' },
      { x: 15, y: 6, r: 4, col: '#ffc7d9' },
    ];

    for (const b of blobs) {
      ctx.fillStyle = b.col;
      for (let dy = -b.r; dy <= b.r; dy++) {
        for (let dx = -b.r; dx <= b.r; dx++) {
          if (dx * dx + dy * dy <= b.r * b.r) {
            ctx.fillRect(b.x + dx, b.y + dy, 1, 1);
          }
        }
      }
    }
    return c;
  }

  // --- Shuriken (7x7) ---
  function buildShuriken() {
    const rows = [
      '...o...',
      '...w...',
      '..owo..',
      'oww.wwo',
      '..owo..',
      '...w...',
      '...o...',
    ];
    return drawMatrix(7, 7, rows, {
      o: '#7c88a6',
      w: '#e8eefc',
    });
  }

  // --- Onigiri (9x9) ---
  function buildOnigiri() {
    const rows = [
      '....o....',
      '...owo...',
      '..owwwo..',
      '.owwwwwo.',
      '.owwwwwo.',
      'owwnnnwwo',
      'owwnnnwwo',
      '.ooooooo.',
    ];
    return drawMatrix(9, 8, rows, {
      o: '#151722',
      w: '#f7f5f0',
      n: '#233b2e',
    });
  }

  // --- Scroll (9x9) ---
  function buildScroll() {
    const rows = [
      '..ggggg..',
      '.gpppppg.',
      '.gpprppg.',
      '.gpppppg.',
      '.gpprppg.',
      '.gpppppg.',
      '..ggggg..',
    ];
    return drawMatrix(9, 7, rows, {
      g: '#d9a441',
      p: '#f2e4c4',
      r: '#c93045',
    });
  }

  window.NinjaSprites = {
    player: [
      buildNinjaSprite({ hood: '#1e2742', body: '#27355c', belt: '#445a94', skin: '#e8c2a6', eye: '#70d6ff', scarf: '#e63946' }, 0),
      buildNinjaSprite({ hood: '#1e2742', body: '#27355c', belt: '#445a94', skin: '#e8c2a6', eye: '#70d6ff', scarf: '#e63946' }, 1),
    ],
    enemyMelee: [
      buildNinjaSprite({ hood: '#4f1822', body: '#73212f', belt: '#a33345', skin: '#e0b89c', eye: '#ffd166', scarf: '#2b0d13' }, 0),
      buildNinjaSprite({ hood: '#4f1822', body: '#73212f', belt: '#a33345', skin: '#e0b89c', eye: '#ffd166', scarf: '#2b0d13' }, 1),
    ],
    enemyRanged: [
      buildNinjaSprite({ hood: '#33204a', body: '#492d69', belt: '#7148a1', skin: '#d8e2dc', eye: '#c77dff', scarf: '#1f1230' }, 0),
      buildNinjaSprite({ hood: '#33204a', body: '#492d69', belt: '#7148a1', skin: '#d8e2dc', eye: '#c77dff', scarf: '#1f1230' }, 1),
    ],
    enemySamurai: [
      buildSamuraiSprite(0),
      buildSamuraiSprite(1),
    ],
    tiles: {
      stone: [buildStoneTile(0), buildStoneTile(1), buildStoneTile(2)],
      wood: buildWoodTile(),
      grass: [buildGrassTile(0), buildGrassTile(1)],
    },
    wall: buildWallBlock(),
    lantern: buildLantern(),
    sakura: buildSakuraTree(),
    shuriken: buildShuriken(),
    onigiri: buildOnigiri(),
    scroll: buildScroll(),
  };
})();
