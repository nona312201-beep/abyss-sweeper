window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.FPV = (function () {
  const FACING_VECS = [
    { dr: -1, dc: 0, angle: -Math.PI / 2, label: "北 N" },
    { dr: 0,  dc: 1, angle: 0,            label: "東 E" },
    { dr: 1,  dc: 0, angle: Math.PI / 2,  label: "南 S" },
    { dr: 0,  dc: -1,angle: Math.PI,      label: "西 W" }
  ];

  const BASE_PAL = {
    ink:       "#0A0D13",
    fogBlack:  "#05070B",
    red:       "#E65A38",
    blue:      "#46607A",
    gold:      "#C5935A",
    spore:     "#5AB8A4",
    cream:     "#ECE7E4"
  };

  let canvas = null;
  let ctx = null;
  let stateRef = null;
  let rafId = null;
  let resizeObs = null;
  let currentBiomeId = "sewer";
  let cssWidth = 640;
  let cssHeight = 480;

  const cam = {
    x: 0.5,
    y: 0.5,
    angle: -Math.PI / 2,
    bobY: 0,
    swayX: 0
  };

  let activeTween = null;
  let walkSign = 1;
  let dustMotes = [];
  let lastTs = 0;

  function getBiome() {
    const cfg = window.AbyssSweeper.CONFIG;
    if (cfg && cfg.BIOMES && cfg.BIOMES[currentBiomeId]) {
      return cfg.BIOMES[currentBiomeId];
    }
    return {
      ceilTop: "#090C12",
      ceilBot: "#161E2B",
      floorNear: "#DDD7D3",
      floorMid: "#B3A599",
      wallNS: [39, 51, 70],
      wallEW: [27, 36, 51],
      trimRGB: [70, 96, 122],
      moteColors: ["#C7B6A8", "#C5935A", "#E65A38"]
    };
  }

  function initDust() {
    const b = getBiome();
    const colors = b.moteColors || ["#C7B6A8", "#C5935A", "#E65A38"];
    dustMotes = Array.from({ length: 32 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 1.5 + Math.random() * 2.8,
      vy: -0.008 - Math.random() * 0.02,
      vx: (Math.random() - 0.5) * 0.01,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));
  }

  function setBiome(biomeId) {
    if (!biomeId || biomeId === currentBiomeId) return;
    currentBiomeId = biomeId;
    initDust();
  }

  function resize() {
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 3));
    const w = Math.max(200, Math.round(rect.width));
    const h = Math.max(200, Math.round(rect.height));
    cssWidth = w;
    cssHeight = h;
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      canvas.style.width = "100%";
      canvas.style.height = "100%";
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

  // 三張圖集依章節排列。只使用畫布繪製，直接開啟本機 HTML 也能載入。
  const atlases = {};
  // 同章兩層共用建材，用光源與牆面配置區別樓層。
  const floorLights = [
    "#ffb46b18", "#48a4ca20", "#3b62c526", "#ffb45b20", "#ff643324", "#55efbf1c",
    "#418a9a2b", "#ffbf6420", "#926aff29", "#ff623321", "#d0375b24"
  ];
  let materials = null;
  function getMaterials(act) {
    if (materials?.act === act) return materials;
    const tiles = {};
    for (const name of ["walls", "panels", "ground"]) {
      if (!atlases[name]) {
        atlases[name] = new Image();
        atlases[name].src = "assets/" + name + ".jpg";
      }
      const img = atlases[name];
      if (!img.complete || !img.naturalWidth) return null;
      const tile = document.createElement("canvas");
      tile.width = tile.height = 512;
      const x = (act % 3) * 512;
      const y = Math.floor(act / 3) * 512;
      tile.getContext("2d").drawImage(img, x + 2, y + 2, 508, 508, 0, 0, 512, 512);
      tiles[name] = tile;
    }
    const patch = document.createElement("canvas");
    patch.width = 1536;
    patch.height = 1152;
    const ground = patch.getContext("2d");
    ground.fillStyle = ground.createPattern(tiles.ground, "repeat");
    materials = { act, walls: tiles.walls, panels: tiles.panels, groundTile: tiles.ground, patch, ground };
    return materials;
  }

  // 將地面紋理轉到鏡頭座標，依每條掃描線與地平線的距離做透視投影。
  function drawGround(mat, w, h, horizon, dirX, dirY, fov) {
    const { patch, ground } = mat;
    const unit = 192;
    if (mat.x !== cam.x || mat.y !== cam.y || mat.angle !== cam.angle) {
      const k = unit / mat.groundTile.width;
      ground.setTransform(-dirY * k, -dirX * k, dirX * k, -dirY * k,
        patch.width / 2 + unit * (dirY * cam.x - dirX * cam.y),
        patch.height + unit * (dirX * cam.x + dirY * cam.y));
      ground.fillRect((cam.x - 8) * 512, (cam.y - 8) * 512, 8192, 8192);
      mat.x = cam.x;
      mat.y = cam.y;
      mat.angle = cam.angle;
    }
    const height = h * 0.49;
    const start = Math.ceil(height / 5.5);
    for (let row = start; row <= Math.max(horizon, h - horizon); row += 2) {
      const d = unit * height / row;
      const span = 2 * d * fov;
      const x = patch.width / 2 - span / 2 + cam.swayX * span / w;
      const y = patch.height - d;
      const strip = Math.max(1, d * 2 / (row + 2));
      ctx.drawImage(patch, x, y, span, strip, 0, Math.floor(horizon) + row, w, 2.2);
      ctx.drawImage(patch, x, y, span, strip, 0, Math.floor(horizon) - row - 2, w, 2.2);
    }
    const shade = ctx.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, "rgba(5,7,16,.65)");
    shade.addColorStop(.38, "#080c16");
    shade.addColorStop(.60, "#080c16");
    shade.addColorStop(1, "rgba(5,7,16,.08)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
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
    if (!canvas || !ctx || !stateRef || stateRef.phase === "combat") return;

    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    const nowSec = ts / 1000;

    stepTween(ts);
    resize();

    const w = cssWidth;
    const h = cssHeight;
    if (w < 10 || h < 10) return;

    const biome = getBiome();
    const idleBreath = activeTween ? 0 : Math.sin(nowSec * 1.6) * 1.4;
    const horizonY = h * 0.48 + cam.bobY + idleBreath;

    // 1. Ceiling & Floor Gradients per Biome
    const ceilGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    ceilGrad.addColorStop(0, biome.ceilTop);
    ceilGrad.addColorStop(1, biome.ceilBot);
    ctx.fillStyle = ceilGrad;
    ctx.fillRect(0, 0, w, Math.max(0, horizonY));

    const floorGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    floorGrad.addColorStop(0, "#141923");
    floorGrad.addColorStop(0.18, "#4A484C");
    floorGrad.addColorStop(0.55, biome.floorMid);
    floorGrad.addColorStop(1, biome.floorNear);
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    if (!stateRef || !stateRef.grid || stateRef.grid.length === 0) return;

    const grid = stateRef.grid;
    const rows = grid.length;
    const cols = grid[0].length;

    const dirX = Math.cos(cam.angle);
    const dirY = Math.sin(cam.angle);
    const fovScale = 0.68;
    const planeX = -dirY * fovScale;
    const planeY =  dirX * fovScale;

    const floor = window.AbyssSweeper.CONFIG.FLOORS[stateRef.floorIndex];
    const mat = getMaterials(floor.act);
    if (mat) drawGround(mat, w, h, horizonY, dirX, dirY, fovScale);

    // 牆面和光照沿射線取樣，未探查區域的物件仍由深度緩衝區遮蔽。
    const colStep = 2;
    const numCols = Math.ceil(w / colStep);
    const zBuffer = new Float32Array(numCols);
    const fogEntries = new Float32Array(numCols);
    ctx.imageSmoothingEnabled = false;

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

        if (fogDist < 0 && isUnexplored(cell)) {
          fogDist = Math.max(0.18, enteredDist);
        }
      }

      let perpDist = side === 0 ? (sideDistX - deltaDistX) : (sideDistY - deltaDistY);
      if (perpDist < 0.08) perpDist = 0.08;
      zBuffer[i] = perpDist;
      fogEntries[i] = fogDist;

      let wallX = side === 0 ? (cam.y + perpDist * rayDirY) : (cam.x + perpDist * rayDirX);
      wallX -= Math.floor(wallX);

      const lineH = Math.ceil((h * 0.98) / perpDist);
      const drawTop = Math.floor(horizonY - lineH * 0.5);
      const fog = fogDist > 0 ? (perpDist - fogDist) * 0.18 : 0;
      const seam = Math.max(0, 1 - Math.min(wallX, 1 - wallX) * 16);
      const shadow = Math.min(.96, .105 * perpDist + .14 * side + fog + seam * .16);
      if (mat) {
        const accent = (mapX * 7 + mapY * 11 + stateRef.floorIndex + side) % 3 === 0;
        const tex = accent ? mat.walls : mat.panels;
        const u = (side === 0 ? rayDirX < 0 : rayDirY > 0) ? 1 - wallX : wallX;
        ctx.drawImage(tex, Math.floor(u * 510), 0, 2, 512, screenX, drawTop, colStep + .4, lineH);
      } else {
        ctx.fillStyle = "rgb(" + (side === 1 ? biome.wallNS : biome.wallEW).join(",") + ")";
        ctx.fillRect(screenX, drawTop, colStep + .4, lineH);
      }
      ctx.fillStyle = "#060914";
      ctx.globalAlpha = shadow;
      ctx.fillRect(screenX, drawTop, colStep + .4, lineH);
      ctx.globalAlpha = 1;
    }
    ctx.imageSmoothingEnabled = true;
    const light = ctx.createRadialGradient(w / 2, horizonY, 0, w / 2, horizonY, Math.hypot(w, h) * .52);
    light.addColorStop(0, floorLights[stateRef.floorIndex] || "#ffb66212");
    light.addColorStop(.58, "rgba(8,9,16,.05)");
    light.addColorStop(1, "rgba(4,5,12,.63)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);

    // 3. Depth-Sorted 3D World Sprites
    const sprites = [];
    const stairsLocked = stateRef.stairsLocked;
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
        if (unexplored) continue;
        if (t.content === "stairs") {
          kind = stairsLocked ? "stairs_locked" : (t.bossId && !t.bossCleared ? "boss_gate" : "stairs");
        } else if (!t.cleared && t.content !== "empty") {
          kind = t.content; // monster | trap | chest | event | lever | spore | stele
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

      const clampedCol = Math.max(0, Math.min(numCols - 1, colIdx));
      if (transformY > zBuffer[clampedCol] + 0.12) continue;

      const fogAtCol = fogEntries[clampedCol];
      if (fogAtCol > 0 && transformY > fogAtCol + 0.15) continue;

      const rawSpH = (h * 0.98) / transformY;
      // Enforce minimum visible object height >= 38px and ~12% of canvas height so no tiny <32px objects appear
      const minObjH = Math.max(38, h * 0.12);
      const spH = Math.max(rawSpH, minObjH * 2.1);
      const floorY = horizonY + rawSpH * 0.5;
      const fade = Math.max(0.38, 1 - transformY / 6.5);

      drawSpriteGraphic(sp, screenX, floorY, spH, fade, nowSec);
    }

    // 4. Floating Biome Particles (ambient atmospheric motes)
    for (const m of dustMotes) {
      m.x = (m.x + m.vx * dt * 10 + 1) % 1;
      m.y = (m.y + m.vy * dt * 10 + 1) % 1;
      ctx.fillStyle = m.color;
      ctx.globalAlpha = 0.28;
      ctx.fillRect(m.x * w, m.y * h * 0.72, m.s, m.s);
    }
    ctx.globalAlpha = 1;

    // 舉起地圖時，朝向已顯示在紙面標頭。
    if (!stateRef.mapLowered && !stateRef.isWalking) return;
    const curTile = sampleGrid(grid, stateRef.playerPos.r, stateRef.playerPos.c);
    const fv = FACING_VECS[((stateRef.facing || 0) % 4 + 4) % 4];
    const compassFs = Math.max(15, Math.min(20, Math.round(h * 0.024)));
    const pillH = Math.max(36, compassFs + 18);
    const labelText = `${floor.name} · ${fv.label}`;
    ctx.font = `900 ${compassFs}px "PingFang TC", "Microsoft JhengHei", sans-serif`;
    const pillW = Math.max(200, Math.round(ctx.measureText(labelText).width + 36));
    const px = w * 0.5 - pillW / 2;
    const py = 12;
    ctx.fillStyle = "rgba(12, 16, 24, 0.92)";
    ctx.fillRect(px, py, pillW, pillH);
    ctx.strokeStyle = curTile.sporeObscured
      ? BASE_PAL.spore
      : curTile.monsterCount > 0 ? BASE_PAL.red : curTile.trapCount > 0 ? BASE_PAL.blue : "#C7B6A8";
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pillW, pillH);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(5, 7, 11, 0.92)";
    ctx.strokeText(labelText, w * 0.5, py + pillH / 2 + 0.5);
    ctx.fillStyle = BASE_PAL.cream;
    ctx.fillText(labelText, w * 0.5, py + pillH / 2 + 0.5);
  }

  const propNames = ["chest", "trap", "event", "lever", "stele", "spore", "stairs", "stairs_locked", "boss_gate"];
  const monsters = ["slime", "bat", "leech", "sentinel", "gearbug", "clock_archer",
    "spore_stalker", "mist_moth", "golem", "stalker", "hound", "rift_guard"];
  // 圖集各列的留白不同，用實際邊界取樣，避免相鄰翅膀或武器露出。
  const creatureX = [[0, 338, 741, 1070, 1448], [0, 361, 715, 1076, 1448], [0, 363, 719, 1068, 1448]];
  const creatureY = [0, 349, 703, 1086];
  const props = new Image();
  props.src = "assets/props.png";
  const creatures = new Image();
  creatures.src = "assets/creatures.png";

  // 戰鬥特寫和走廊共用魔物圖集與切格座標。
  function creatureFrame(id) {
    const index = monsters.indexOf(id);
    if (index < 0) return null;
    const col = index % 4;
    const row = Math.floor(index / 4);
    const x = creatureX[row][col];
    const y = creatureY[row];
    return { image: creatures, x, y, w: creatureX[row][col + 1] - x, h: creatureY[row + 1] - y };
  }

  function drawSpriteGraphic({ kind, tile }, cx, floorY, spH, fade, nowSec) {
    const enemy = kind === "monster";
    const atlas = enemy ? creatures : props;
    const index = enemy ? monsters.indexOf(tile.entityId) : propNames.indexOf(kind);

    const gate = !enemy && index >= 6;
    const airborne = ["mist_moth", "bat"].includes(tile.entityId);
    const size = spH * (gate ? .91 : enemy || kind === "stele" ? .62 : .48);
    const bob = Math.sin(nowSec * 3.4) * size * .025;
    const lift = airborne ? size * .38 + bob : kind === "event" ? size * .13 + bob : 0;
    const base = floorY - spH * .075;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = "rgba(4,6,10,.68)";
    ctx.beginPath();
    ctx.ellipse(cx, base, size * .43, size * .07, 0, 0, Math.PI * 2);
    ctx.fill();
    if (atlas.complete && atlas.naturalWidth && index >= 0) {
      const { x: sx, y: sy, w: sw, h: sh } = enemy ? creatureFrame(tile.entityId) :
        { x: index % 3 * 418, y: Math.floor(index / 3) * 418, w: 418, h: 418 };
      const width = size * sw / sh;
      ctx.drawImage(atlas, sx, sy, sw, sh,
        cx - width / 2, base - size * (enemy ? .97 : .91) - lift, width, size);
    } else {
      ctx.fillStyle = enemy ? BASE_PAL.red : BASE_PAL.gold;
      ctx.font = "bold " + Math.round(size / 2) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(enemy ? "怪" : gate ? "階" : "！", cx, base);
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
        duration: durationMs || 270,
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
      resize();
      if (resizeObs) resizeObs.disconnect();
      if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
        resizeObs = new ResizeObserver(() => resize());
        resizeObs.observe(canvas.parentElement);
      }
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(drawScene);
    },
    setBiome,
    creatureFrame,
    syncState(st) {
      stateRef = st;
      if (st && window.AbyssSweeper.CONFIG) {
        const floorCfg = window.AbyssSweeper.CONFIG.FLOORS[st.floorIndex];
        if (floorCfg && floorCfg.biome) setBiome(floorCfg.biome);
      }
    },
    snapTo,
    animateTurn,
    animateMove,
    cancelTween
  };
})();
