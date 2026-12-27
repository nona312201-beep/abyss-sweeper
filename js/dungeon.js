window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.Dungeon = (function () {
  const { CONFIG } = window.AbyssSweeper;
  const DIRS_4 = [
    [-1, 0], [1, 0], [0, -1], [0, 1]
  ];
  const DIRS_8 = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1]
  ];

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
      content: "empty", // empty | monster | trap | chest | stairs
      cleared: false,
      flag: null,       // null | monster | trap | chest
      monsterCount: 0,
      trapCount: 0,
      hasChestNearby: false,
      entityId: null    // specific enemy or trap template id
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

  function pickEnemyId(floorIndex) {
    const depth = Math.max(0, floorIndex - 1);
    const roll = Math.random();
    if (depth === 0) {
      return roll < 0.55 ? "slime" : "bat";
    }
    if (depth === 1) {
      if (roll < 0.22) return "slime";
      if (roll < 0.6) return "bat";
      return "sentinel";
    }
    if (roll < 0.2) return "bat";
    if (roll < 0.65) return "sentinel";
    return "stalker";
  }

  function pickTrapId() {
    const keys = Object.keys(CONFIG.TRAPS);
    return keys[randInt(0, keys.length - 1)];
  }

  function buildCandidateLayout(cfg) {
    const { rows, cols, wallRatio } = cfg;
    const grid = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => makeTile(r, c, false))
    );

    const startR = rows - 1;
    const startC = 0;

    // Sprinkle architectural pillars & wall chunks so dungeon forms loops & forks
    const targetWalls = Math.floor(rows * cols * wallRatio);
    let placed = 0;
    let attempts = 0;
    while (placed < targetWalls && attempts < targetWalls * 12) {
      attempts++;
      const r = randInt(0, rows - 1);
      const c = randInt(0, cols - 1);
      // Keep starting pocket open
      if (r >= startR - 1 && c <= startC + 1) continue;
      if (grid[r][c].isWall) continue;

      // Avoid huge solid 2x2 blocks that feel clunky
      grid[r][c].isWall = true;
      placed++;

      // Occasionally extend by 1 orthogonal wall to form crisp corridor segments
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

    // Ensure at least 2 orthogonal neighbors of start are floor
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
            // Convert isolated pockets into solid walls
            grid[r][c].isWall = true;
          }
        }
      }
    }

    const minStairsDist = Math.max(7, Math.floor((rows + cols) * 0.45));
    const ok = reachableCount >= Math.floor(rows * cols * 0.65) &&
               reachableCount / Math.max(1, totalFloors) >= 0.8 &&
               farthest.d >= minStairsDist;

    return { ok, grid, dist, start: { r: startR, c: startC }, farthest };
  }

  function recomputeHints(grid) {
    const rows = grid.length;
    const cols = grid[0].length;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = grid[r][c];
        if (t.isWall) continue;
        let m = 0;
        let tr = 0;
        let ch = false;
        for (const [dr, dc] of DIRS_8) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(grid, nr, nc)) continue;
          const nb = grid[nr][nc];
          if (nb.isWall || nb.cleared) continue;
          if (nb.content === "monster") m++;
          else if (nb.content === "trap") tr++;
          else if (nb.content === "chest") ch = true;
        }
        t.monsterCount = m;
        t.trapCount = tr;
        t.hasChestNearby = ch;
      }
    }
  }

  function buildTutorialFloor(cfg) {
    // Deterministic 7x3 linear single-corridor tutorial:
    // Row 0: walls
    // Row 1: (1,0) start -> (1,1) chest -> (1,2) safe -> (1,3) trap -> (1,4) safe -> (1,5) slime -> (1,6) stairs
    // Row 2: walls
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
      cfg
    };
  }

  function generateFloor(floorIndex) {
    const cfg = CONFIG.FLOORS[floorIndex];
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

    // Pick stairs from top farthest reachable tiles for variety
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

    // Guaranteed safe foothold around start so turn 1 always yields useful clues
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
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = grid[r][c];
        if (t.isWall || t.content === "stairs") continue;
        if (safeZone.has(`${r},${c}`)) continue;
        pool.push(t);
      }
    }

    const shuffled = shuffle(pool);
    let idx = 0;

    for (let i = 0; i < cfg.monsters && idx < shuffled.length; i++, idx++) {
      const t = shuffled[idx];
      t.content = "monster";
      t.entityId = pickEnemyId(floorIndex);
    }
    for (let i = 0; i < cfg.traps && idx < shuffled.length; i++, idx++) {
      const t = shuffled[idx];
      t.content = "trap";
      t.entityId = pickTrapId();
    }
    for (let i = 0; i < cfg.chests && idx < shuffled.length; i++, idx++) {
      const t = shuffled[idx];
      t.content = "chest";
    }

    recomputeHints(grid);

    // Reveal start tile and flood-fill any guaranteed zero-danger adjacent tiles
    grid[start.r][start.c].revealed = true;
    floodRevealSafe(grid, start.r, start.c);

    return {
      grid,
      start,
      stairs: { r: stairsTile.r, c: stairsTile.c },
      cfg
    };
  }

  // Minesweeper flood-fill: reveal orthogonal/adjacent empty safe floor tiles without auto-triggering hazards/chests
  function floodRevealSafe(grid, sr, sc) {
    let newlyRevealed = 0;
    const startTile = grid[sr][sc];
    if (startTile.monsterCount > 0 || startTile.trapCount > 0) return newlyRevealed;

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
          nb.flag = null;
          newlyRevealed++;
        }

        if (nb.monsterCount === 0 && nb.trapCount === 0) {
          q.push([nr, nc]);
        }
      }
    }
    return newlyRevealed;
  }

  function isPassableRevealed(t) {
    return !t.isWall && t.revealed && !((t.content === "monster" || t.content === "trap") && !t.cleared);
  }

  // Determine whether a fog tile can be stepped into (orthogonally adjacent to any passable revealed floor tile)
  function isReachableFog(grid, r, c) {
    if (!inBounds(grid, r, c) || grid[r][c].isWall || grid[r][c].revealed) return false;
    return DIRS_4.some(([dr, dc]) => {
      const nr = r + dr;
      const nc = c + dc;
      return inBounds(grid, nr, nc) && isPassableRevealed(grid[nr][nc]);
    });
  }

  // BFS across revealed floor tiles (target tile may be a reachable fog tile)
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
        // Can only traverse revealed passable tiles (plus the final goal tile if it's reachable fog or an active hazard)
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

  function countRemaining(grid) {
    let monsters = 0;
    let traps = 0;
    let chests = 0;
    for (const row of grid) {
      for (const t of row) {
        if (t.isWall || t.cleared) continue;
        if (t.content === "monster") monsters++;
        else if (t.content === "trap") traps++;
        else if (t.content === "chest") chests++;
      }
    }
    return { monsters, traps, chests };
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
    countRemaining
  };
})();
