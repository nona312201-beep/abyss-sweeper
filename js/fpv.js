window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.FPV = (function () {
  // Facing indices: 0 = North (-r), 1 = East (+c), 2 = South (+r), 3 = West (-c)
  // Angles in standard 2D (x = col, y = row): East=0, South=PI/2, West=PI, North=-PI/2
  const FACING_VECS = [
    { dr: -1, dc: 0, angle: -Math.PI / 2, label: "北 N" },
    { dr: 0,  dc: 1, angle: 0,            label: "東 E" },
    { dr: 1,  dc: 0, angle: Math.PI / 2,  label: "南 S" },
    { dr: 0,  dc: -1,angle: Math.PI,      label: "西 W" }
  ];

  // Graphic Flat-Cel Palette
  const PAL = {
    ink:       "#0A0D13",
    fogBlack:  "#05070B",
    ceilTop:   "#090C12",
    ceilBot:   "#161E2B",
    floorNear: "#DDD7D3",
    floorMid:  "#B3A599",
    floorFar:  "#232833",
    wallNS:    [39, 51, 70],   // #273346
    wallEW:    [27, 36, 51],   // #1B2433
    trimRGB:   [70, 96, 122],  // #46607A
    red:       "#E65A38",
    blue:      "#46607A",
    gold:      "#C5935A",
    cream:     "#ECE7E4"
  };

  let canvas = null;
  let ctx = null;
  let stateRef = null;
  let rafId = null;

  // Continuous 3D Camera State (x = col + 0.5, y = row + 0.5)
  const cam = {
    x: 0.5,
    y: 0.5,
    angle: -Math.PI / 2,
    bobY: 0,
    swayX: 0
  };

  // Active smooth transition tween (turn or walk)
  let activeTween = null;
  let walkSign = 1;
  let dustMotes = [];
  let lastTs = 0;

  function initDust() {
    dustMotes = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 1.5 + Math.random() * 2.5,
      vy: -0.01 - Math.random() * 0.018,
      vx: (Math.random() - 0.5) * 0.008,
      color: Math.random() < 0.18 ? PAL.red : Math.random() < 0.42 ? PAL.gold : "#C7B6A8"
    }));
  }

  function resize() {
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(200, parent.clientWidth);
    const h = Math.max(200, parent.clientHeight);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function shortestAngleDiff(from, to) {
    return normalizeAngle(to - from);
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeInOutQuad(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function rgbMix(rgb, targetRgb, f) {
    const k = Math.max(0, Math.min(1, f));
    const r = Math.round(rgb[0] + (targetRgb[0] - rgb[0]) * k);
    const g = Math.round(rgb[1] + (targetRgb[1] - rgb[1]) * k);
    const b = Math.round(rgb[2] + (targetRgb[2] - rgb[2]) * k);
    return `rgb(${r},${g},${b})`;
  }

  function isUnexplored(tile) {
    return tile && !tile.isWall && !tile.revealed && !tile.peeked;
  }

  function sampleGrid(grid, r, c) {
    if (!grid || r < 0 || r >= grid.length || c < 0 || c >= grid[0].length) {
      return { isWall: true, oob: true };
    }
    return grid[r][c];
  }

  function stepTween(now) {
    if (!activeTween) {
      cam.bobY *= 0.82;
      cam.swayX *= 0.82;
      return;
    }

    const elapsed = now - activeTween.startTime;
    const rawT = Math.min(1, elapsed / activeTween.duration);

    if (activeTween.kind === "turn") {
      const e = easeInOutCubic(rawT);
      cam.angle = normalizeAngle(activeTween.fromAngle + activeTween.deltaAngle * e);
      cam.bobY = Math.sin(rawT * Math.PI) * 2.5;
      cam.swayX = 0;
    } else if (activeTween.kind === "move") {
      const e = easeInOutQuad(rawT);
      cam.x = activeTween.fromX + (activeTween.toX - activeTween.fromX) * e;
      cam.y = activeTween.fromY + (activeTween.toY - activeTween.fromY) * e;
      // Rhythmic walking head-bob + lateral step sway
      cam.bobY = Math.sin(rawT * Math.PI) * 11;
      cam.swayX = Math.sin(rawT * Math.PI) * 7 * activeTween.sign;
    }

    if (rawT >= 1) {
      if (activeTween.kind === "turn") {
        cam.angle = normalizeAngle(activeTween.toAngle);
      } else if (activeTween.kind === "move") {
        cam.x = activeTween.toX;
        cam.y = activeTween.toY;
      }
      cam.bobY = 0;
      cam.swayX = 0;
      const done = activeTween.resolve;
      activeTween = null;
      if (done) done();
    }
  }

  function drawScene(ts) {
    rafId = requestAnimationFrame(drawScene);
    if (!canvas || !ctx) return;

    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    const nowSec = ts / 1000;

    stepTween(ts);
    resize();

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w < 10 || h < 10) return;

    const idleBreath = activeTween ? 0 : Math.sin(nowSec * 1.6) * 1.4;
    const horizonY = h * 0.48 + cam.bobY + idleBreath;

    // 1. Ceiling & Floor Base Gradients
    const ceilGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    ceilGrad.addColorStop(0, PAL.ceilTop);
    ceilGrad.addColorStop(1, PAL.ceilBot);
    ctx.fillStyle = ceilGrad;
    ctx.fillRect(0, 0, w, Math.max(0, horizonY));

    const floorGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    floorGrad.addColorStop(0, "#141923");
    floorGrad.addColorStop(0.18, "#4A484C");
    floorGrad.addColorStop(0.55, PAL.floorMid);
    floorGrad.addColorStop(1, PAL.floorNear);
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    if (!stateRef || !stateRef.grid || stateRef.grid.length === 0) return;

    const grid = stateRef.grid;
    const rows = grid.length;
    const cols = grid[0].length;

    // Camera direction & plane vectors (FOV ~68 deg)
    const dirX = Math.cos(cam.angle);
    const dirY = Math.sin(cam.angle);
    const fovScale = 0.68;
    const planeX = -dirY * fovScale;
    const planeY =  dirX * fovScale;

    // Subtle horizontal stone floor depth lines (moves smoothly as cam moves!)
    const posPhase = (cam.x * dirX + cam.y * dirY);
    const fracPhase = posPhase - Math.floor(posPhase);
    ctx.strokeStyle = "rgba(23, 29, 38, 0.28)";
    ctx.lineWidth = 1.25;
    for (let k = 0; k < 7; k++) {
      const dist = (k + (1 - fracPhase)) + 0.15;
      if (dist <= 0.25) continue;
      const sy = horizonY + (h * 0.52) / dist;
      if (sy > horizonY + 2 && sy < h) {
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(w, sy);
        ctx.stroke();
      }
    }

    // 2. Column Raycasting (DDA) with Unexplored Black-Fog Tracking
    const colStep = 2; // 2px crisp graphic columns (~320 rays -> super smooth 60fps)
    const numCols = Math.ceil(w / colStep);
    const zBuffer = new Float32Array(numCols);
    const fogEntries = new Float32Array(numCols);

    const FOG_RGB = [5, 7, 11]; // Pitch-dark abyssal black fog (#05070B)

    for (let i = 0; i < numCols; i++) {
      const screenX = i * colStep;
      const camScreenX = (2 * ((screenX + cam.swayX) / w)) - 1;
      const rayDirX = dirX + planeX * camScreenX;
      const rayDirY = dirY + planeY * camScreenX;

      let mapX = Math.floor(cam.x);
      let mapY = Math.floor(cam.y);

      const deltaDistX = rayDirX === 0 ? 1e12 : Math.abs(1 / rayDirX);
      const deltaDistY = rayDirY === 0 ? 1e12 : Math.abs(1 / rayDirY);

      let stepX = 0, stepY = 0;
      let sideDistX = 0, sideDistY = 0;

      if (rayDirX < 0) {
        stepX = -1;
        sideDistX = (cam.x - mapX) * deltaDistX;
      } else {
        stepX = 1;
        sideDistX = (mapX + 1.0 - cam.x) * deltaDistX;
      }

      if (rayDirY < 0) {
        stepY = -1;
        sideDistY = (cam.y - mapY) * deltaDistY;
      } else {
        stepY = 1;
        sideDistY = (mapY + 1.0 - cam.y) * deltaDistY;
      }

      let hit = false;
      let side = 0;
      let fogDist = -1;
      let steps = 0;

      while (!hit && steps < 18) {
        steps++;
        let enteredDist = 0;
        if (sideDistX < sideDistY) {
          enteredDist = sideDistX;
          sideDistX += deltaDistX;
          mapX += stepX;
          side = 0;
        } else {
          enteredDist = sideDistY;
          sideDistY += deltaDistY;
          mapY += stepY;
          side = 1;
        }

        if (mapY < 0 || mapY >= rows || mapX < 0 || mapX >= cols) {
          hit = true;
          break;
        }

        const cell = grid[mapY][mapX];
        if (cell.isWall) {
          hit = true;
          break;
        }

        // First unexplored non-wall tile along this ray triggers heavy black fog!
        if (fogDist < 0 && isUnexplored(cell)) {
          fogDist = Math.max(0.18, enteredDist);
        }
      }

      let perpDist = side === 0 ? (sideDistX - deltaDistX) : (sideDistY - deltaDistY);
      if (perpDist < 0.08) perpDist = 0.08;
      zBuffer[i] = perpDist;
      fogEntries[i] = fogDist;

      // Exact wall UV coordinate (0..1) for crisp flat-cel architectural seams
      let wallX = side === 0 ? (cam.y + perpDist * rayDirY) : (cam.x + perpDist * rayDirX);
      wallX -= Math.floor(wallX);

      const lineH = Math.round((h * 0.98) / perpDist);
      const drawTop = horizonY - lineH * 0.5;
      const drawBot = horizonY + lineH * 0.5;

      // Distance darkening + deep black-fog occlusion if behind unexplored darkness
      const distDark = Math.min(0.84, perpDist / 5.4);
      const inBlackFog = fogDist > 0 && perpDist >= fogDist;
      const fogDark = inBlackFog ? Math.min(0.96, 0.72 + (perpDist - fogDist) * 0.22) : distDark;

      const baseRGB = side === 1 ? PAL.wallNS : PAL.wallEW;
      const isPillarSeam = wallX < 0.035 || wallX > 0.965;
      const isMidPanel = Math.abs(wallX - 0.5) < 0.012;

      // Main wall body
      ctx.fillStyle = isPillarSeam
        ? rgbMix([11, 15, 22], FOG_RGB, fogDark)
        : isMidPanel
          ? rgbMix([18, 24, 35], FOG_RGB, fogDark)
          : rgbMix(baseRGB, FOG_RGB, fogDark);
      ctx.fillRect(screenX, drawTop, colStep + 0.4, lineH);

      // Architectural cornice (top 11%) & baseboard (bottom 11%)
      if (lineH > 16) {
        const capH = Math.max(2, lineH * 0.11);
        ctx.fillStyle = rgbMix([12, 16, 24], FOG_RGB, Math.min(0.98, fogDark + 0.15));
        ctx.fillRect(screenX, drawTop, colStep + 0.4, capH);
        ctx.fillRect(screenX, drawBot - capH, colStep + 0.4, capH);

        // Signature slate-blue architectural stripe near top
        if (!inBlackFog) {
          ctx.fillStyle = rgbMix(PAL.trimRGB, FOG_RGB, distDark);
          ctx.fillRect(screenX, drawTop + lineH * 0.15, colStep + 0.4, Math.max(1.5, lineH * 0.045));
        }
      }

      // If this ray crossed into an UNEXPLORED tile before hitting the wall,
      // paint a dramatic pitch-black abyssal fog wall right at `fogDist`!
      if (fogDist > 0) {
        const fogLineH = (h * 0.98) / fogDist;
        const fogTop = horizonY - fogLineH * 0.5;
        const fogBot = horizonY + fogLineH * 0.5;
        const wave = Math.sin(nowSec * 1.9 + screenX * 0.035) * (fogLineH * 0.035);
        const spill = Math.min(36, fogLineH * 0.14);

        // Thick pitch-black mist curtain shrouding the unexplored corridor + dark floor spill
        const mistGrad = ctx.createLinearGradient(0, fogTop - spill * 0.4, 0, fogBot + spill);
        mistGrad.addColorStop(0, "rgba(4, 6, 10, 0.95)");
        mistGrad.addColorStop(0.45, "rgba(5, 7, 11, 0.98)");
        mistGrad.addColorStop(0.84, "rgba(5, 7, 11, 0.96)");
        mistGrad.addColorStop(1, "rgba(5, 7, 11, 0)");
        ctx.fillStyle = mistGrad;
        ctx.fillRect(screenX, fogTop - wave - spill * 0.3, colStep + 0.4, fogLineH + wave + spill * 1.3);

        // Subtle dark slate mist wisps drifting inside the black fog
        if ((i % 3) === 0) {
          const wispY = horizonY + Math.sin(nowSec * 1.3 + i * 0.22) * (fogLineH * 0.24);
          ctx.fillStyle = "rgba(42, 56, 78, 0.2)";
          ctx.fillRect(screenX, wispY, colStep + 1, Math.max(5, fogLineH * 0.09));
        }
      }
    }

    // 3. Depth-Sorted 3D World Sprites (Stairs / Chest / Trap / Monster / Flagged Fog Markers)
    const sprites = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = grid[r][c];
        if (t.isWall) continue;
        const dx = (c + 0.5) - cam.x;
        const dy = (r + 0.5) - cam.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 0.09 || distSq > 36) continue;

        const unexplored = isUnexplored(t);
        let kind = null;
        if (unexplored) {
          if (t.flag) kind = `flag_${t.flag}`;
        } else if (t.content === "stairs") {
          kind = "stairs";
        } else if (!t.cleared && t.content !== "empty") {
          kind = t.content; // monster | trap | chest
        }

        if (kind) {
          sprites.push({ r, c, dx, dy, distSq, kind, tile: t });
        }
      }
    }

    sprites.sort((a, b) => b.distSq - a.distSq);

    const invDet = 1.0 / (planeX * dirY - dirX * planeY);

    for (const sp of sprites) {
      const transformX = invDet * (dirY * sp.dx - dirX * sp.dy);
      const transformY = invDet * (-planeY * sp.dx + planeX * sp.dy);
      if (transformY <= 0.22) continue;

      const screenX = (w / 2) * (1 + transformX / transformY) - cam.swayX;
      const colIdx = Math.floor(screenX / colStep);
      if (colIdx < -20 || colIdx >= numCols + 20) continue;

      // Center-column occlusion check against walls
      const clampedCol = Math.max(0, Math.min(numCols - 1, colIdx));
      if (transformY > zBuffer[clampedCol] + 0.12) continue;

      // If behind black fog (and not a flag sitting on the front edge of fog), hide it!
      const fogAtCol = fogEntries[clampedCol];
      if (!sp.kind.startsWith("flag_") && fogAtCol > 0 && transformY > fogAtCol + 0.15) continue;

      const spH = (h * 0.98) / transformY;
      const floorY = horizonY + spH * 0.5;
      const ceilY  = horizonY - spH * 0.5;
      const fade = Math.max(0.25, 1 - transformY / 6.0);

      drawSpriteGraphic(sp.kind, screenX, ceilY, floorY, spH, fade, nowSec);
    }

    // 4. Floating Abyssal Dust Motes
    for (const m of dustMotes) {
      m.x = (m.x + m.vx * dt * 10 + 1) % 1;
      m.y = (m.y + m.vy * dt * 10 + 1) % 1;
      ctx.fillStyle = m.color;
      ctx.globalAlpha = 0.3;
      ctx.fillRect(m.x * w, m.y * h * 0.72, m.s, m.s);
    }
    ctx.globalAlpha = 1;

    // 5. Crisp Top Editorial Compass Strip (smoothly shows current facing)
    const curTile = sampleGrid(grid, stateRef.playerPos.r, stateRef.playerPos.c);
    const fv = FACING_VECS[((stateRef.facing || 0) % 4 + 4) % 4];
    const pillW = 138;
    const pillH = 24;
    const px = w * 0.5 - pillW / 2;
    const py = 10;
    ctx.fillStyle = "rgba(12, 16, 24, 0.88)";
    ctx.fillRect(px, py, pillW, pillH);
    ctx.strokeStyle = curTile.monsterCount > 0 ? PAL.red : curTile.trapCount > 0 ? PAL.blue : "#C7B6A8";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px, py, pillW, pillH);
    ctx.fillStyle = PAL.cream;
    ctx.font = "800 11px ui-monospace, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`第一人稱視野 · ${fv.label}`, w * 0.5, py + pillH / 2 + 0.5);
  }

  function drawSpriteGraphic(kind, cx, ceilY, floorY, spH, fade, nowSec) {
    ctx.save();
    ctx.globalAlpha = fade;

    if (kind === "stairs") {
      // Golden upward light shaft + stone steps
      const shaftW = spH * 0.55;
      ctx.fillStyle = "rgba(197, 147, 90, 0.28)";
      ctx.beginPath();
      ctx.moveTo(cx - shaftW * 0.3, ceilY);
      ctx.lineTo(cx + shaftW * 0.3, ceilY);
      ctx.lineTo(cx + shaftW * 0.65, floorY);
      ctx.lineTo(cx - shaftW * 0.65, floorY);
      ctx.closePath();
      ctx.fill();

      for (let s = 0; s < 4; s++) {
        const sw = spH * (0.48 - s * 0.08);
        const sh = spH * 0.085;
        const sy = floorY - sh * (s + 1);
        ctx.fillStyle = s % 2 === 0 ? PAL.gold : "#E0D4C9";
        ctx.fillRect(cx - sw / 2, sy, sw, sh);
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx - sw / 2, sy, sw, sh);
      }
    } else if (kind === "chest") {
      const cw = spH * 0.32;
      const ch = spH * 0.22;
      const x0 = cx - cw / 2;
      const y0 = floorY - ch;
      ctx.fillStyle = PAL.gold;
      ctx.fillRect(x0, y0, cw, ch);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(x0, y0 + ch * 0.34, cw, ch * 0.14);
      ctx.fillStyle = PAL.red;
      ctx.fillRect(cx - cw * 0.11, y0 + ch * 0.28, cw * 0.22, ch * 0.28);
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(x0, y0, cw, ch);
    } else if (kind === "trap") {
      const tw = spH * 0.42;
      const th = spH * 0.09;
      ctx.fillStyle = PAL.blue;
      ctx.beginPath();
      ctx.moveTo(cx - tw * 0.5, floorY);
      ctx.lineTo(cx - tw * 0.34, floorY - th);
      ctx.lineTo(cx + tw * 0.34, floorY - th);
      ctx.lineTo(cx + tw * 0.5, floorY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = PAL.cream;
      for (let i = -1; i <= 1; i++) {
        const sx = cx + i * tw * 0.2;
        ctx.beginPath();
        ctx.moveTo(sx - tw * 0.06, floorY - th * 0.6);
        ctx.lineTo(sx, floorY - th * 2.2);
        ctx.lineTo(sx + tw * 0.06, floorY - th * 0.6);
        ctx.closePath();
        ctx.fill();
      }
    } else if (kind === "monster") {
      const bob = Math.sin(nowSec * 4.2) * (spH * 0.02);
      const mw = spH * 0.4;
      const mh = spH * 0.52;
      const my = floorY - mh + bob;

      ctx.fillStyle = "#121720";
      ctx.beginPath();
      ctx.moveTo(cx, my);
      ctx.lineTo(cx + mw * 0.48, my + mh * 0.28);
      ctx.lineTo(cx + mw * 0.36, floorY);
      ctx.lineTo(cx - mw * 0.36, floorY);
      ctx.lineTo(cx - mw * 0.48, my + mh * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PAL.blue;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Glowing vermilion eyes
      ctx.fillStyle = PAL.red;
      const eyeY = my + mh * 0.34;
      const eyeH = mh * 0.09;
      ctx.beginPath();
      ctx.moveTo(cx - mw * 0.24, eyeY);
      ctx.lineTo(cx - mw * 0.04, eyeY + eyeH);
      ctx.lineTo(cx - mw * 0.22, eyeY + eyeH * 1.15);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx + mw * 0.24, eyeY);
      ctx.lineTo(cx + mw * 0.04, eyeY + eyeH);
      ctx.lineTo(cx + mw * 0.22, eyeY + eyeH * 1.15);
      ctx.closePath();
      ctx.fill();
    } else if (kind.startsWith("flag_")) {
      const flagType = kind.slice(5);
      const sz = Math.max(18, Math.min(48, spH * 0.24));
      const fy = floorY - spH * 0.44 + Math.sin(nowSec * 3.2) * 3;
      ctx.globalAlpha = Math.min(1, fade + 0.25);
      ctx.fillStyle = flagType === "monster" ? PAL.red : flagType === "trap" ? PAL.blue : PAL.gold;
      ctx.fillRect(cx - sz / 2, fy - sz / 2, sz, sz);
      ctx.strokeStyle = "#FFF";
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - sz / 2, fy - sz / 2, sz, sz);
      ctx.fillStyle = flagType === "chest" ? PAL.ink : "#FFF";
      ctx.font = `900 ${Math.round(sz * 0.56)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(flagType === "monster" ? "怪" : flagType === "trap" ? "陷" : "箱", cx, fy + 1);
    }

    ctx.restore();
  }

  function cancelTween() {
    if (activeTween && activeTween.resolve) {
      const done = activeTween.resolve;
      activeTween = null;
      done();
    } else {
      activeTween = null;
    }
  }

  function snapTo(pos, facing) {
    cancelTween();
    cam.x = pos.c + 0.5;
    cam.y = pos.r + 0.5;
    const f = FACING_VECS[((facing || 0) % 4 + 4) % 4];
    cam.angle = f.angle;
    cam.bobY = 0;
    cam.swayX = 0;
  }

  function animateTurn(targetFacing, durationMs) {
    return new Promise((resolve) => {
      cancelTween();
      const targetAngle = FACING_VECS[((targetFacing || 0) % 4 + 4) % 4].angle;
      const diff = shortestAngleDiff(cam.angle, targetAngle);
      if (Math.abs(diff) < 0.02) {
        cam.angle = targetAngle;
        resolve();
        return;
      }
      const dur = durationMs || (Math.abs(diff) > 2.2 ? 320 : 230);
      activeTween = {
        kind: "turn",
        startTime: performance.now(),
        duration: dur,
        fromAngle: cam.angle,
        toAngle: targetAngle,
        deltaAngle: diff,
        resolve
      };
    });
  }

  function animateMove(fromPos, toPos, durationMs) {
    return new Promise((resolve) => {
      cancelTween();
      walkSign *= -1;
      activeTween = {
        kind: "move",
        startTime: performance.now(),
        duration: durationMs || 280,
        fromX: fromPos.c + 0.5,
        fromY: fromPos.r + 0.5,
        toX: toPos.c + 0.5,
        toY: toPos.r + 0.5,
        sign: walkSign,
        resolve
      };
    });
  }

  return {
    FACING_VECS,
    init(canvasEl) {
      canvas = canvasEl;
      if (!canvas) return;
      ctx = canvas.getContext("2d");
      initDust();
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(drawScene);
    },
    syncState(st) {
      stateRef = st;
    },
    snapTo,
    animateTurn,
    animateMove,
    cancelTween
  };
})();
