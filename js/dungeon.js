window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.Dungeon = (function () {
  const DIRS_4 = [
    [-1, 0], [1, 0], [0, -1], [0, 1]
  ];
  const DIRS_8 = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1]
  ];

  function getConfig() { return window.AbyssSweeper.CONFIG; }
  function getEnemiesData() { return window.AbyssSweeper.ENEMIES_DATA; }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function inBounds(grid, r, c) {
    return r >= 0 && r < grid.length && c >= 0 && c < grid[0].length;
  }

  function makeTile(r, c, isWall) {
    return {
      r,
      c,
      isWall: !!isWall,
      revealed: false,
      peeked: false,
      content: "empty", // empty | monster | trap | chest | stairs | event | lever | spore | stele
      cleared: false,
      monsterCount: 0,
      trapCount: 0,
      hasChestNearby: false,
      hasLandmarkNearby: false,
      sporeObscured: false,
      purified: false,
      entityId: null,
      bossId: null,
      bossCleared: false
    };
  }

  function bfsDistances(grid, sr, sc) {
    const rows = grid.length;
    const cols = grid[0].length;
    const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
    if (grid[sr][sc].isWall) return dist;
    dist[sr][sc] = 0;
    const q = [[sr, sc]];
    let head = 0;
    while (head < q.length) {
      const [r, c] = q[head++];
      for (const [dr, dc] of DIRS_4) {
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(grid, nr, nc) && !grid[nr][nc].isWall && dist[nr][nc] === -1) {
          dist[nr][nc] = dist[r][c] + 1;
          q.push([nr, nc]);
        }
      }
    }
    return dist;
  }

  function pickEnemyId(act) {
    const pool = (getEnemiesData().ACT_POOLS[act]) || getEnemiesData().ACT_POOLS[1];
    const sum = pool.reduce((a, b) => a + b.w, 0);
    let r = Math.random() * sum;
    for (const row of pool) {
      r -= row.w;
      if (r <= 0) return row.id;
    }
    return pool[0].id;
  }

  function pickTrapId(act) {
    const traps = getConfig().TRAPS;
    const eligible = Object.values(traps).filter((t) => (t.minAct || 0) <= act);
    if (eligible.length === 0) return "rocks";
    // Slightly favor traps newly unlocked in current act for fresh flavor
    const weighted = [];
    for (const t of eligible) {
      const w = t.minAct === act ? 3 : 2;
      for (let i = 0; i < w; i++) weighted.push(t.id);
    }
    return weighted[randInt(0, weighted.length - 1)];
  }

  function buildCandidateLayout(cfg) {
    const { rows, cols, wallRatio } = cfg;
    const grid = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => makeTile(r, c, false))
    );

    const startR = rows - 1;
    const startC = 0;

    const targetWalls = Math.floor(rows * cols * wallRatio);
    let placed = 0;
    let attempts = 0;
    while (placed < targetWalls && attempts < targetWalls * 12) {
      attempts++;
      const r = randInt(0, rows - 1);
      const c = randInt(0, cols - 1);
      if (r >= startR - 1 && c <= startC + 1) continue;
      if (grid[r][c].isWall) continue;

      grid[r][c].isWall = true;
      placed++;

      if (placed < targetWalls && Math.random() < 0.42) {
        const [dr, dc] = DIRS_4[randInt(0, 3)];
        const nr = r + dr;
        const nc = c + dc;
        if (
          inBounds(grid, nr, nc) &&
          !(nr >= startR - 1 && nc <= startC + 1) &&
          !grid[nr][nc].isWall
        ) {
          grid[nr][nc].isWall = true;
          placed++;
        }
      }
    }

    grid[startR][startC].isWall = false;
    grid[startR - 1][startC].isWall = false;
    grid[startR][startC + 1].isWall = false;

    const dist = bfsDistances(grid, startR, startC);
    let reachableCount = 0;
    let totalFloors = 0;
    let farthest = { r: startR, c: startC, d: 0 };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!grid[r][c].isWall) {
          totalFloors++;
          if (dist[r][c] >= 0) {
            reachableCount++;
            if (dist[r][c] > farthest.d) {
              farthest = { r, c, d: dist[r][c] };
            }
          } else {
            grid[r][c].isWall = true;
          }
        }
      }
    }

    const minStairsDist = Math.max(7, Math.floor((rows + cols) * 0.45));
    const ok = reachableCount >= Math.floor(rows * cols * 0.64) &&
               reachableCount / Math.max(1, totalFloors) >= 0.8 &&
               farthest.d >= minStairsDist;

    return { ok, grid, dist, start: { r: startR, c: startC }, farthest };
  }

  function recomputeHints(grid) {
    const rows = grid.length;
    const cols = grid[0].length;

    // Collect active spore pod positions
    const activeSpores = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = grid[r][c];
        if (!t.isWall && t.content === "spore" && !t.cleared) {
          activeSpores.push([r, c]);
        }
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = grid[r][c];
        if (t.isWall) continue;
        let m = 0;
        let tr = 0;
        let ch = false;
        let lm = false;

        for (const [dr, dc] of DIRS_8) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(grid, nr, nc)) continue;
          const nb = grid[nr][nc];
          if (nb.isWall || nb.cleared) continue;
          if (nb.content === "monster") m++;
          else if (nb.content === "trap") tr++;
          else if (nb.content === "chest") ch = true;
          else if (nb.content === "event" || nb.content === "lever" || nb.content === "stele" || nb.content === "spore") {
            lm = true;
          }
        }
        t.monsterCount = m;
        t.trapCount = tr;
        t.hasChestNearby = ch;
        t.hasLandmarkNearby = lm;

        // Check if within 3x3 aura of any active spore pod (unless purified by mist sachet)
        if (t.purified) {
          t.sporeObscured = false;
        } else {
          let obscured = false;
          for (const [sr, sc] of activeSpores) {
            if (Math.abs(r - sr) <= 1 && Math.abs(c - sc) <= 1 && !(r === sr && c === sc)) {
              obscured = true;
              break;
            }
          }
          t.sporeObscured = obscured;
        }
      }
    }
  }

  function buildTutorialFloor(cfg) {
    const grid = Array.from({ length: 3 }, (_, r) =>
      Array.from({ length: 7 }, (_, c) => makeTile(r, c, r !== 1))
    );

    grid[1][1].content = "chest";
    grid[1][3].content = "trap";
    grid[1][3].entityId = "rocks";
    grid[1][5].content = "monster";
    grid[1][5].entityId = "slime";
    grid[1][6].content = "stairs";

    recomputeHints(grid);
    grid[1][0].revealed = true;

    return {
      grid,
      start: { r: 1, c: 0 },
      stairs: { r: 1, c: 6 },
      cfg,
      locks: { leversTotal: 0, leversDone: 0, stelesTotal: 0, stelesDone: 0, sporesTotal: 0, sporesDone: 0 }
    };
  }

  function generateFloor(floorIndex) {
    const cfg = getConfig().FLOORS[floorIndex];
    if (cfg.tutorial) {
      return buildTutorialFloor(cfg);
    }

    let candidate = null;
    for (let tries = 0; tries < 40; tries++) {
      const res = buildCandidateLayout(cfg);
      if (res.ok) {
        candidate = res;
        break;
      }
      candidate = res;
    }

    const { grid, dist, start, farthest } = candidate;
    const rows = grid.length;
    const cols = grid[0].length;

    const farCandidates = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!grid[r][c].isWall && dist[r][c] >= Math.max(6, farthest.d - 2)) {
          farCandidates.push(grid[r][c]);
        }
      }
    }
    const stairsTile = farCandidates.length > 0
      ? farCandidates[randInt(0, farCandidates.length - 1)]
      : grid[farthest.r][farthest.c];
    stairsTile.content = "stairs";
    if (cfg.bossId) {
      stairsTile.bossId = cfg.bossId;
      stairsTile.bossCleared = false;
    }

    const safeZone = new Set();
    safeZone.add(`${start.r},${start.c}`);
    for (const [dr, dc] of DIRS_4) {
      const nr = start.r + dr;
      const nc = start.c + dc;
      if (inBounds(grid, nr, nc) && !grid[nr][nc].isWall) {
        safeZone.add(`${nr},${nc}`);
      }
    }

    const pool = [];
    const midPool = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = grid[r][c];
        if (t.isWall || t.content === "stairs") continue;
        if (safeZone.has(`${r},${c}`)) continue;
        pool.push(t);
        if (dist[r][c] >= 3 && dist[r][c] <= Math.max(5, farthest.d - 1)) {
          midPool.push(t);
        }
      }
    }

    const used = new Set();
    function takeFrom(list) {
      const sh = shuffle(list);
      for (const t of sh) {
        const k = `${t.r},${t.c}`;
        if (!used.has(k)) {
          used.add(k);
          return t;
        }
      }
      return null;
    }

    // 1. Place Story Events (prefer mid-distance so player reliably encounters narrative!)
    const eventList = cfg.events || [];
    for (const evId of eventList) {
      const t = takeFrom(midPool) || takeFrom(pool);
      if (t) {
        t.content = "event";
        t.entityId = evId;
      }
    }

    // 2. Place Act Mechanics: Levers, Steles, Spore Pods
    const leversTotal = cfg.levers || 0;
    for (let i = 0; i < leversTotal; i++) {
      const t = takeFrom(midPool) || takeFrom(pool);
      if (t) t.content = "lever";
    }

    const stelesTotal = cfg.steles || 0;
    for (let i = 0; i < stelesTotal; i++) {
      const t = takeFrom(pool);
      if (t) t.content = "stele";
    }

    const sporesTotal = cfg.spores || 0;
    for (let i = 0; i < sporesTotal; i++) {
      const t = takeFrom(midPool) || takeFrom(pool);
      if (t) t.content = "spore";
    }

    // 3. Place Monsters, Traps, Chests
    for (let i = 0; i < cfg.monsters; i++) {
      const t = takeFrom(pool);
      if (!t) break;
      t.content = "monster";
      t.entityId = pickEnemyId(cfg.act);
    }

    for (let i = 0; i < cfg.traps; i++) {
      const t = takeFrom(pool);
      if (!t) break;
      t.content = "trap";
      t.entityId = pickTrapId(cfg.act);
    }

    for (let i = 0; i < cfg.chests; i++) {
      const t = takeFrom(pool);
      if (!t) break;
      t.content = "chest";
    }

    recomputeHints(grid);

    grid[start.r][start.c].revealed = true;
    floodRevealSafe(grid, start.r, start.c);

    return {
      grid,
      start,
      stairs: { r: stairsTile.r, c: stairsTile.c },
      cfg,
      locks: {
        leversTotal,
        leversDone: 0,
        stelesTotal,
        stelesDone: 0,
        sporesTotal,
        sporesDone: 0
      }
    };
  }

  function floodRevealSafe(grid, sr, sc) {
    let newlyRevealed = 0;
    const startTile = grid[sr][sc];
    if (startTile.monsterCount > 0 || startTile.trapCount > 0 || startTile.sporeObscured) return newlyRevealed;

    const q = [[sr, sc]];
    const visited = new Set([`${sr},${sc}`]);

    while (q.length > 0) {
      const [r, c] = q.shift();
      for (const [dr, dc] of DIRS_8) {
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(grid, nr, nc)) continue;
        const key = `${nr},${nc}`;
        if (visited.has(key)) continue;
        visited.add(key);

        const nb = grid[nr][nc];
        if (nb.isWall) continue;
        if (nb.content !== "empty" && !nb.cleared) continue;

        if (!nb.revealed) {
          nb.revealed = true;
          nb.peeked = false;
          newlyRevealed++;
        }

        if (nb.monsterCount === 0 && nb.trapCount === 0 && !nb.sporeObscured) {
          q.push([nr, nc]);
        }
      }
    }
    return newlyRevealed;
  }

  function isPassableRevealed(t) {
    return !t.isWall && t.revealed && !((t.content === "monster" || t.content === "trap") && !t.cleared);
  }

  function isReachableFog(grid, r, c) {
    if (!inBounds(grid, r, c) || grid[r][c].isWall || grid[r][c].revealed) return false;
    return DIRS_4.some(([dr, dc]) => {
      const nr = r + dr;
      const nc = c + dc;
      return inBounds(grid, nr, nc) && isPassableRevealed(grid[nr][nc]);
    });
  }

  function findPath(grid, from, to) {
    if (from.r === to.r && from.c === to.c) return [];
    if (!inBounds(grid, to.r, to.c) || grid[to.r][to.c].isWall) return null;
    if (!grid[to.r][to.c].revealed && !isReachableFog(grid, to.r, to.c)) return null;

    const rows = grid.length;
    const cols = grid[0].length;
    const parent = Array.from({ length: rows }, () => Array(cols).fill(null));
    const seen = Array.from({ length: rows }, () => Array(cols).fill(false));
    const q = [[from.r, from.c]];
    seen[from.r][from.c] = true;

    while (q.length > 0) {
      const [r, c] = q.shift();
      for (const [dr, dc] of DIRS_4) {
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(grid, nr, nc) || seen[nr][nc] || grid[nr][nc].isWall) continue;
        const isGoal = nr === to.r && nc === to.c;
        if (!grid[nr][nc].revealed && !isGoal) continue;
        if (!isGoal && !isPassableRevealed(grid[nr][nc])) continue;
        seen[nr][nc] = true;
        parent[nr][nc] = [r, c];
        if (isGoal) {
          const path = [];
          let cur = [nr, nc];
          while (!(cur[0] === from.r && cur[1] === from.c)) {
            path.push({ r: cur[0], c: cur[1] });
            cur = parent[cur[0]][cur[1]];
          }
          path.reverse();
          return path;
        }
        q.push([nr, nc]);
      }
    }
    return null;
  }

  // 選單與實際使用共用範圍，避免以右鍵點選的遠處格子為中心。
  function scoutArea(grid, { r, c }) {
    const nearby = [];
    const obscured = [];
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const tile = grid[r + dr]?.[c + dc];
        if (!tile || tile.isWall) continue;
        if (tile.sporeObscured) obscured.push(tile);
        if (Math.max(Math.abs(dr), Math.abs(dc)) === 1 && !tile.revealed && !tile.peeked) {
          nearby.push(tile);
        }
      }
    }
    return { nearby, obscured };
  }

  function countRemaining(grid) {
    let monsters = 0;
    let traps = 0;
    let chests = 0;
    let levers = 0;
    let steles = 0;
    let spores = 0;
    let events = 0;
    for (const row of grid) {
      for (const t of row) {
        if (t.isWall || t.cleared) continue;
        if (t.content === "monster") monsters++;
        else if (t.content === "trap") traps++;
        else if (t.content === "chest") chests++;
        else if (t.content === "lever") levers++;
        else if (t.content === "stele") steles++;
        else if (t.content === "spore") spores++;
        else if (t.content === "event") events++;
      }
    }
    return { monsters, traps, chests, levers, steles, spores, events };
  }

  return {
    DIRS_4,
    DIRS_8,
    inBounds,
    generateFloor,
    recomputeHints,
    floodRevealSafe,
    isReachableFog,
    findPath,
    scoutArea,
    countRemaining
  };
})();
