(function () {
  const GRID = 32;

  const TEMPLATES = {
    fire: {
      id: 'fire',
      char: '火',
      name: 'Огонь',
      color: '#ff6b4a',
      // Normalized 0..1 strokes
      strokes: [
        [[0.22, 0.34], [0.32, 0.50]],
        [[0.78, 0.32], [0.64, 0.48]],
        [[0.50, 0.14], [0.50, 0.52], [0.36, 0.72], [0.16, 0.88]],
        [[0.50, 0.54], [0.66, 0.72], [0.85, 0.88]],
      ],
    },
    lightning: {
      id: 'lightning',
      char: '电',
      name: 'Молния',
      color: '#5ce1e6',
      strokes: [
        // Left side of box
        [[0.24, 0.28], [0.24, 0.62]],
        // Top & right side of box
        [[0.24, 0.28], [0.76, 0.28], [0.76, 0.62]],
        // Middle bar
        [[0.24, 0.45], [0.76, 0.45]],
        // Bottom bar
        [[0.24, 0.62], [0.76, 0.62]],
        // Central vertical + bottom hook
        [[0.50, 0.12], [0.50, 0.82], [0.82, 0.82], [0.84, 0.70]],
      ],
    },
    shield: {
      id: 'shield',
      char: '山',
      name: 'Щит',
      color: '#ffd166',
      strokes: [
        // Center peak
        [[0.50, 0.15], [0.50, 0.82]],
        // Left peak + bottom base
        [[0.18, 0.36], [0.18, 0.82], [0.82, 0.82]],
        // Right peak
        [[0.82, 0.36], [0.82, 0.86]],
      ],
    },
    wind: {
      id: 'wind',
      char: '风',
      name: 'Ветер',
      color: '#80ed99',
      strokes: [
        // Left sweeping stroke
        [[0.26, 0.20], [0.24, 0.62], [0.14, 0.86]],
        // Top + right curve + hook
        [[0.26, 0.20], [0.76, 0.20], [0.74, 0.66], [0.86, 0.86], [0.88, 0.74]],
        // Inner X stroke 1
        [[0.62, 0.36], [0.36, 0.74]],
        // Inner X stroke 2
        [[0.38, 0.40], [0.62, 0.72]],
      ],
    },
  };

  function rasterizeStrokes(strokes, lineWidth) {
    const c = document.createElement('canvas');
    c.width = GRID;
    c.height = GRID;
    const ctx = c.getContext('2d');
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const st of strokes) {
      if (st.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(st[0][0] * (GRID - 6) + 3, st[0][1] * (GRID - 6) + 3);
      for (let i = 1; i < st.length; i++) {
        ctx.lineTo(st[i][0] * (GRID - 6) + 3, st[i][1] * (GRID - 6) + 3);
      }
      ctx.stroke();
    }

    const data = ctx.getImageData(0, 0, GRID, GRID).data;
    const mask = new Uint8Array(GRID * GRID);
    let count = 0;
    for (let i = 0; i < mask.length; i++) {
      if (data[i * 4 + 3] > 60) {
        mask[i] = 1;
        count++;
      }
    }
    return { mask, count };
  }

  // Precompute template masks. Templates go through the same normalization
  // as player input (bounding box -> square), otherwise a perfect drawing
  // would never score 100%.
  for (const key of Object.keys(TEMPLATES)) {
    const pts = TEMPLATES[key].strokes.map((st) => st.map(([x, y]) => ({ x: x * 200, y: y * 200 })));
    TEMPLATES[key].raster = rasterizeStrokes(normalizeUserStrokes(pts), 3.6);
  }

  function normalizeUserStrokes(rawStrokes) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    let totalPts = 0;
    for (const st of rawStrokes) {
      for (const pt of st) {
        totalPts++;
        if (pt.x < minX) minX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y > maxY) maxY = pt.y;
      }
    }
    if (totalPts < 4) return null;

    const w = Math.max(40, maxX - minX);
    const h = Math.max(40, maxY - minY);
    const size = Math.max(w, h);
    const ox = minX - (size - w) / 2;
    const oy = minY - (size - h) / 2;

    return rawStrokes.map((st) =>
      st.map((pt) => [(pt.x - ox) / size, (pt.y - oy) / size])
    );
  }

  function recognize(rawStrokes) {
    const norm = normalizeUserStrokes(rawStrokes);
    if (!norm) {
      return { id: null, accuracy: 0 };
    }
    const userRaster = rasterizeStrokes(norm, 3.8);
    if (userRaster.count < 12) {
      return { id: null, accuracy: 0 };
    }

    let bestId = null;
    let bestScore = 0;

    for (const key of Object.keys(TEMPLATES)) {
      const tmpl = TEMPLATES[key].raster;
      let overlap = 0;
      for (let i = 0; i < tmpl.mask.length; i++) {
        if (tmpl.mask[i] && userRaster.mask[i]) overlap++;
      }
      const precision = overlap / userRaster.count;
      const recall = overlap / tmpl.count;
      const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

      if (f1 > bestScore) {
        bestScore = f1;
        bestId = key;
      }
    }

    const accuracy = Math.min(100, Math.round(bestScore * 100));
    return {
      id: accuracy >= 42 ? bestId : null,
      bestGuess: bestId,
      accuracy,
    };
  }

  function drawGuide(ctx, width, height, kanjiId) {
    const tmpl = TEMPLATES[kanjiId];
    if (!tmpl) return;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.24)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const pad = 28;
    const w = width - pad * 2;
    const h = height - pad * 2;

    for (const st of tmpl.strokes) {
      ctx.beginPath();
      ctx.moveTo(pad + st[0][0] * w, pad + st[0][1] * h);
      for (let i = 1; i < st.length; i++) {
        ctx.lineTo(pad + st[i][0] * w, pad + st[i][1] * h);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  window.KanjiRecognizer = {
    TEMPLATES,
    recognize,
    drawGuide,
  };
})();
