window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.Renderer = (function () {
  const { CONFIG, Dungeon } = window.AbyssSweeper;
  let revealCache = { gridRef: null, map: new Map() };

  const STAIRS_SVG = `
    <svg class="stairs-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="3" y="22" width="26" height="6" fill="#171D26"/>
      <rect x="8" y="16" width="21" height="6" fill="#C5935A"/>
      <rect x="13" y="10" width="16" height="6" fill="#171D26"/>
      <path d="M16 4 L23 11 H19 V16 H13 V11 H9 Z" fill="#E65A38"/>
    </svg>`;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderTopProgress(floorIndex, victory) {
    const nav = document.getElementById("floor-progress");
    const parts = CONFIG.FLOORS.map((f, idx) => {
      let cls = "floor-pill";
      if (victory || idx < floorIndex) cls += " cleared";
      else if (idx === floorIndex) cls += " current";
      return `<span class="${cls}">${f.code}</span>`;
    });
    parts.push(`<span class="floor-pill surface${victory ? " cleared" : ""}">地面</span>`);
    nav.innerHTML = parts.join(`<span class="floor-arrow">›</span>`);
  }

  function renderHeroSelect(selectedId, onPick) {
    const container = document.getElementById("hero-select-grid");
    container.innerHTML = Object.values(CONFIG.HEROES).map((h) => {
      const sel = h.id === selectedId ? " selected" : "";
      return `
        <button type="button" class="hero-select-card${sel}" data-hero-id="${h.id}">
          <div class="hero-select-art">
            <img src="${h.portrait}" alt="${escapeHtml(h.name)}" />
          </div>
          <div class="hero-select-info">
            <div>
              <div class="hero-select-name">
                <span>${escapeHtml(h.name)}</span>
                <span class="select-pill">DEMO 主角</span>
              </div>
              <div class="hero-select-role">${escapeHtml(h.race)} · ${escapeHtml(h.title)}</div>
            </div>
            <div class="hero-select-passive">${escapeHtml(h.passive)}</div>
            <div>
              <div class="hero-select-stats">
                <span>HP ${h.maxHp}</span>
                <span>ATK ${h.atk}</span>
                <span>負重 ${h.maxWeight}</span>
              </div>
              <div class="hero-select-kit">初始行李：${escapeHtml(h.kitSummary)}</div>
            </div>
          </div>
        </button>
      `;
    }).join("");

    container.querySelectorAll(".hero-select-card").forEach((btn) => {
      btn.addEventListener("click", () => onPick(btn.dataset.heroId));
    });
  }

  function renderHeroPanel(state, weight, handlers) {
    const { hero, phase, armedItem, inventory, gear } = state;
    document.getElementById("hero-name").textContent = hero.name;
    document.getElementById("hero-title").textContent = hero.title;
    document.getElementById("hero-badge").textContent = hero.race;
    const img = document.getElementById("hero-portrait-img");
    const desiredSrc = (hero.poses && hero.poses[state.heroPose]) || hero.portrait;
    if (img.getAttribute("src") !== desiredSrc) {
      img.setAttribute("src", desiredSrc);
      img.classList.remove("pose-swap");
      void img.offsetWidth;
      img.classList.add("pose-swap");
    }
    const passiveEl = document.getElementById("hero-passive-tag");
    if (passiveEl) passiveEl.setAttribute("title", hero.passive);

    const hpPct = Math.max(0, Math.min(100, (hero.hp / hero.maxHp) * 100));
    document.getElementById("hp-text").textContent = `${hero.hp} / ${hero.maxHp}`;
    document.getElementById("hp-fill").style.width = `${hpPct}%`;
    const hpGhost = document.getElementById("hp-ghost");
    if (hpGhost) hpGhost.style.width = `${hpPct}%`;
    const portraitStage = document.getElementById("portrait-stage");
    if (portraitStage) portraitStage.classList.toggle("low-hp", hero.hp > 0 && hpPct <= 30);

    const over = weight > hero.maxWeight;
    const wtPct = Math.max(0, Math.min(100, (weight / hero.maxWeight) * 100));
    document.getElementById("weight-text").textContent = over ? `${weight} / ${hero.maxWeight} (超重!)` : `${weight} / ${hero.maxWeight}`;
    const wtFill = document.getElementById("weight-fill");
    wtFill.style.width = `${wtPct}%`;
    wtFill.classList.toggle("overweight", over);

    document.getElementById("stat-atk").textContent = hero.atk;
    document.getElementById("stat-kills").textContent = state.stats.kills;
    document.getElementById("stat-disarms").textContent = state.stats.disarms;

    const gearRow = document.getElementById("gear-row");
    gearRow.innerHTML = gear.map((gid) => {
      const g = CONFIG.GEAR[gid];
      return `<span class="gear-chip" title="${escapeHtml(g.desc)}">${escapeHtml(g.name)}</span>`;
    }).join("");

    // Inventory list (always includes Weight-0 permanent item: 深淵行紀)
    const armedHint = document.getElementById("armed-hint");
    armedHint.classList.toggle("hidden", !armedItem);

    const invList = document.getElementById("inventory-list");
    const journalBtnHtml = `
      <button type="button" class="item-btn item-journal" id="btn-open-journal" title="翻閱冒險紀錄（不佔負重）">
        <span class="item-icon ctx-journal">誌</span>
        <div class="item-info">
          <div class="item-name">深淵行紀</div>
          <div class="item-desc">翻閱探索紀錄與足跡（點擊展開）</div>
        </div>
        <div class="item-meta">
          <span class="item-qty">${state.stats.steps}步</span>
          <span>重0</span>
        </div>
      </button>
    `;

    const tut = state.tutorialGuide || null;
    const entries = Object.entries(inventory).filter(([, qty]) => qty > 0);
    const itemsHtml = entries.map(([id, qty]) => {
      const it = CONFIG.ITEMS[id];
      const usable =
        it.context === "any" ||
        (phase === "explore" && it.context === "explore") ||
        (phase === "combat" && it.context === "combat") ||
        (phase === "trap" && it.context === "trap");
      const isArmed = armedItem === id;
      const isTutItem = !!(
        tut &&
        tut.target &&
        tut.target.type === "item" &&
        tut.target.itemId === id &&
        phase === "explore"
      );
      const pingHtml = isTutItem
        ? `<span class="tut-item-ping">${escapeHtml(tut.target.label || "點擊使用")}</span>`
        : "";
      return `
        <button type="button" class="item-btn${isArmed ? " armed" : ""}${isTutItem ? " tut-highlight" : ""}" data-item-id="${id}" ${usable ? "" : "disabled"}>
          <span class="item-icon ctx-${it.context}">${escapeHtml(it.glyph)}</span>
          <div class="item-info">
            <div class="item-name">${escapeHtml(it.name)}${pingHtml}</div>
            <div class="item-desc">${escapeHtml(it.desc)}</div>
          </div>
          <div class="item-meta">
            <span class="item-qty">×${qty}</span>
            <span>重${it.weight}</span>
          </div>
        </button>
      `;
    }).join("");

    invList.innerHTML = journalBtnHtml + (itemsHtml || `<div class="inventory-empty">其他補給用完了……去尋找寶箱吧！</div>`);

    const jBtn = document.getElementById("btn-open-journal");
    if (jBtn && handlers.onOpenJournal) {
      jBtn.addEventListener("click", handlers.onOpenJournal);
    }

    invList.querySelectorAll(".item-btn[data-item-id]").forEach((btn) => {
      btn.addEventListener("click", () => handlers.onUseItem(btn.dataset.itemId));
    });
  }

  function flashPortrait(type) {
    if (!type) return;
    const stage = document.getElementById("portrait-stage");
    const cls = `fx-${type}`;
    stage.classList.remove("fx-hit", "fx-heal", "fx-loot");
    void stage.offsetWidth;
    stage.classList.add(cls);
    const hpText = document.getElementById("hp-text");
    if (hpText) hpText.classList.remove("hp-hit-pop");
    if (type === "hit") {
      if (hpText) {
        void hpText.offsetWidth;
        hpText.classList.add("hp-hit-pop");
      }
      const boardHit = document.getElementById("board-hit-fx");
      if (boardHit) {
        boardHit.classList.remove("fx-on");
        void boardHit.offsetWidth;
        boardHit.classList.add("fx-on");
      }
      const evOv = document.getElementById("event-overlay");
      const evCard = document.getElementById("event-card");
      if (evOv && evCard && !evOv.classList.contains("hidden")) {
        evCard.classList.remove("card-hit");
        void evCard.offsetWidth;
        evCard.classList.add("card-hit");
      }
    }
  }

  function floatText(targetEl, text, kind) {
    if (!targetEl) return;
    const span = document.createElement("span");
    span.className = `float-num float-${kind}`;
    span.textContent = text;
    span.style.setProperty("--dx", `${Math.round(Math.random() * 36) - 18}px`);
    targetEl.appendChild(span);
    const cleanup = () => span.remove();
    span.addEventListener("animationend", cleanup, { once: true });
    setTimeout(cleanup, 1400);
  }

  function showFloorBanner(code, name) {
    const vp = document.getElementById("board-viewport");
    if (!vp) return;
    const prev = vp.querySelector(".floor-banner");
    if (prev) prev.remove();
    const banner = document.createElement("div");
    banner.className = "floor-banner";
    banner.innerHTML = `<span class="floor-banner-code">${escapeHtml(code)}</span><span class="floor-banner-name">${escapeHtml(name)}</span>`;
    vp.appendChild(banner);
    const cleanup = () => banner.remove();
    banner.addEventListener("animationend", cleanup, { once: true });
    setTimeout(cleanup, 2400);
  }

  function computeTileSize(grid) {
    const vp = document.getElementById("board-viewport");
    const cols = grid[0].length;
    const rows = grid.length;
    const compact = window.matchMedia("(orientation: landscape) and (max-height: 540px)").matches;
    const availW = compact ? Math.max(160, vp.clientWidth - 40) : Math.max(280, vp.clientWidth - 96);
    const availH = compact ? Math.max(140, vp.clientHeight - 44) : Math.max(250, vp.clientHeight - 92);
    const byW = Math.floor((availW - (cols - 1) * 2) / cols);
    const byH = Math.floor((availH - (rows - 1) * 2) / rows);
    const maxCap = cols <= 7 && rows <= 4 ? 68 : 54;
    const minCap = compact ? 20 : 32;
    return Math.max(minCap, Math.min(maxCap, Math.min(byW, byH)));
  }

  let speechTimer = null;

  function showSpeech(text, tone, durationMs, sticky) {
    const el = document.getElementById("hero-speech");
    const txt = document.getElementById("hero-speech-text");
    if (!el || !txt) return;
    if (speechTimer !== null) {
      clearTimeout(speechTimer);
      speechTimer = null;
    }
    if (!text) {
      el.classList.remove("visible");
      return;
    }
    txt.textContent = text;
    el.className = `hero-speech tone-${tone || "normal"}`;
    void el.offsetWidth;
    requestAnimationFrame(() => {
      el.classList.add("visible");
    });
    if (!sticky) {
      speechTimer = setTimeout(() => {
        el.classList.remove("visible");
        speechTimer = null;
      }, durationMs || 7500);
    }
  }

  function renderBoard(state, handlers) {
    const { grid, playerPos, floorIndex, mode, armedItem, sniffMode, sniffCharges } = state;
    const cfg = CONFIG.FLOORS[floorIndex];
    const counts = Dungeon.countRemaining(grid);

    document.getElementById("floor-code").textContent = cfg.code;
    document.getElementById("floor-name").textContent = cfg.name;
    document.getElementById("floor-counts").innerHTML = `
      <span class="cnt-red">剩餘魔物 ${counts.monsters}</span>
      <span class="cnt-blue">陷阱 ${counts.traps}</span>
      <span class="cnt-gold">寶箱 ${counts.chests}</span>
      ${cfg.tutorial ? "" : `<span class="cnt-surprise${(state.floorSurprises || 0) === 0 ? " perfect" : ""}">意外遭遇 ${state.floorSurprises || 0}</span>`}
    `;

    // Tools
    document.getElementById("tool-move").classList.toggle("active", mode === "move" && !sniffMode && !armedItem);
    document.getElementById("tool-flag").classList.toggle("active", mode === "flag" && !sniffMode && !armedItem);
    const tut = state.tutorialGuide || null;
    const sniffBtn = document.getElementById("tool-sniff");
    sniffBtn.classList.toggle("active", sniffMode);
    sniffBtn.classList.toggle("tut-highlight", !!(tut && tut.target && tut.target.type === "sniff-btn" && state.phase === "explore"));
    sniffBtn.disabled = sniffCharges <= 0 && !sniffMode;
    document.getElementById("sniff-count").textContent = String(sniffCharges);

    // Render dedicated System Guide Card (separate from Mia's speech bubble)
    const sysCard = document.getElementById("tut-system-card");
    if (sysCard) {
      const showSys = !!(tut && tut.sysText && state.phase === "explore" && !state.isWalking && !state.mapLowered);
      sysCard.classList.toggle("hidden", !showSys);
      if (showSys) {
        document.getElementById("tut-sys-tag").textContent = tut.sysTag || "系統提示";
        document.getElementById("tut-sys-text").textContent = tut.sysText;
        const actEl = document.getElementById("tut-sys-actions");
        if (tut.nextLabel) {
          actEl.classList.remove("hidden");
          document.getElementById("btn-tut-next").textContent = tut.nextLabel;
        } else {
          actEl.classList.add("hidden");
        }
      }
    }

    const mapToggleBtn = document.getElementById("tool-map-toggle");
    if (mapToggleBtn) {
      mapToggleBtn.classList.toggle("active", !!state.mapLowered);
      mapToggleBtn.innerHTML = state.mapLowered
        ? `舉起地圖 <span class="kbd">M</span>`
        : `收起地圖 <span class="kbd">M</span>`;
    }

    const autoLower = !state.prefs || state.prefs.autoLowerMap !== false;
    const shouldLowerMap = !!state.mapLowered || (autoLower && !!state.isWalking) || state.phase !== "explore";
    const showFpvControls = !!state.mapLowered && !state.isWalking && state.phase === "explore";
    const sheetEl = document.getElementById("held-map-sheet");
    const fpvCtrlEl = document.getElementById("fpv-controls");
    if (sheetEl) sheetEl.classList.toggle("lowered", shouldLowerMap);
    if (fpvCtrlEl) fpvCtrlEl.classList.toggle("hidden", !showFpvControls);

    const facingNames = ["北 N", "東 E", "南 S", "西 W"];
    const facingEl = document.getElementById("facing-readout");
    if (facingEl) facingEl.textContent = `朝向：${facingNames[((state.facing || 0) % 4 + 4) % 4]}`;

    const gridEl = document.getElementById("dungeon-grid");
    const rows = grid.length;
    const cols = grid[0].length;
    const tileSize = computeTileSize(grid);
    gridEl.style.setProperty("--tile-size", `${tileSize}px`);
    gridEl.style.gridTemplateColumns = `repeat(${cols}, ${tileSize}px)`;

    const targetingPebble = armedItem === "pebble";
    const fragments = [];
    if (revealCache.gridRef !== grid) {
      revealCache.gridRef = grid;
      revealCache.map = new Map();
    }
    const now = performance.now();

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = grid[r][c];
        if (t.isWall) {
          fragments.push(`<div class="tile tile-wall" aria-label="牆"></div>`);
          continue;
        }

        const isPlayer = playerPos.r === r && playerPos.c === c;
        const dist = Math.abs(r - playerPos.r) + Math.abs(c - playerPos.c);
        const classes = ["tile"];
        let inner = "";
        let styleAttr = "";

        if (!t.revealed && !t.peeked) {
          classes.push("tile-fog");
          const reachable = Dungeon.isReachableFog(grid, r, c);
          if (reachable && !targetingPebble && !sniffMode) classes.push("reachable");

          if ((targetingPebble && dist <= CONFIG.PEBBLE_RANGE) || (sniffMode && dist <= 2)) {
            classes.push("targetable");
          }

          if (t.flag === "monster") {
            inner = `<span class="flag-badge flag-monster" title="標記：魔物">怪</span>`;
          } else if (t.flag === "trap") {
            inner = `<span class="flag-badge flag-trap" title="標記：陷阱">陷</span>`;
          } else if (t.flag === "chest") {
            inner = `<span class="flag-badge flag-chest" title="標記：寶箱">箱</span>`;
          }
        } else if (!t.revealed && t.peeked) {
          classes.push("tile-revealed", "tile-peeked");
          const key = `${r},${c}`;
          if (!revealCache.map.has(key)) {
            revealCache.map.set(key, { t: now, delay: Math.min(360, dist * 45) });
          }
          const e = revealCache.map.get(key);
          const elapsed = now - e.t;
          if (elapsed < e.delay + 320) {
            classes.push("tile-just-revealed");
            styleAttr = ` style="--reveal-delay:${Math.round(e.delay - elapsed)}ms"`;
          }
          if (t.content === "monster" && !t.cleared) inner = `<span class="peek-badge peek-monster" title="已偵破魔物：踏入自動觸發先手偷襲">怪</span>`;
          else if (t.content === "trap" && !t.cleared) inner = `<span class="peek-badge peek-trap" title="已偵破陷阱：踏入自動放寬判定">陷</span>`;
          else if (t.content === "chest" && !t.cleared) inner = `<span class="peek-badge peek-chest" title="已偵破寶箱">箱</span>`;
          else if (t.content === "stairs") inner = `<span class="peek-badge peek-stairs" title="向上階梯">梯</span>`;
          else inner = `<span class="peek-badge peek-safe" title="安全空地">安</span>`;
        } else {
          classes.push("tile-revealed");
          const key = `${r},${c}`;
          if (!revealCache.map.has(key)) {
            revealCache.map.set(key, { t: now, delay: Math.min(360, dist * 45) });
          }
          const e = revealCache.map.get(key);
          const elapsed = now - e.t;
          if (elapsed < e.delay + 320) {
            classes.push("tile-just-revealed");
            styleAttr = ` style="--reveal-delay:${Math.round(e.delay - elapsed)}ms"`;
          }
          const zeroSafe = t.monsterCount === 0 && t.trapCount === 0 && !t.hasChestNearby;
          if (zeroSafe) classes.push("tile-safe-zero");
          if (t.content === "stairs") classes.push("tile-stairs");
          if (t.content === "monster" && !t.cleared) classes.push("tile-active-enemy");
          if (t.content === "trap" && !t.cleared) classes.push("tile-sprung-trap");

          if (t.monsterCount > 0) {
            inner += `<span class="sense-monster">${t.monsterCount}</span>`;
          }
          if (t.trapCount > 0) {
            inner += `<span class="sense-trap">${t.trapCount}</span>`;
          }
          if (t.hasChestNearby) {
            inner += `<span class="sense-chest">✦</span>`;
          }

          if (isPlayer) {
            classes.push("tile-has-player");
            const dirIdx = ((state.facing || 0) % 4 + 4) % 4;
            inner += `<span class="facing-arrow dir-${dirIdx}" aria-hidden="true"></span>`;
            inner += `<span class="player-token"><img src="${state.hero.portrait}" alt="${escapeHtml(state.hero.name)}" /></span>`;
          } else if (t.content === "stairs") {
            inner += `<span class="glyph-stairs">${STAIRS_SVG}</span>`;
          } else if (t.content === "monster" && !t.cleared) {
            inner += `<span class="flag-badge flag-monster">怪</span>`;
          } else if (t.content === "trap" && !t.cleared) {
            inner += `<span class="flag-badge flag-trap">陷</span>`;
          } else if (t.cleared && t.content !== "empty") {
            const clearedLabelMap = { monster: "怪", trap: "陷", chest: "箱" };
            const lbl = clearedLabelMap[t.content];
            if (lbl) {
              inner += `<span class="tile-cleared-label" title="此處原本是「${lbl}」（已處理）">${lbl}</span>`;
            }
          }
        }

        const isTutTile = !!(
          tut &&
          tut.target &&
          tut.target.type === "tile" &&
          tut.target.r === r &&
          tut.target.c === c &&
          state.phase === "explore"
        );
        if (isTutTile) {
          classes.push("tut-highlight");
          inner += `<span class="tut-ping">${escapeHtml(tut.target.label || "點這裡")}</span>`;
        }

        fragments.push(
          `<div class="${classes.join(" ")}" data-r="${r}" data-c="${c}" role="gridcell"${styleAttr}>${inner}</div>`
        );
      }
    }

    gridEl.innerHTML = fragments.join("");

    gridEl.querySelectorAll(".tile[data-r]").forEach((el) => {
      const r = Number(el.dataset.r);
      const c = Number(el.dataset.c);
      let lpTimer = null;
      let lpFired = false;
      let startX = 0;
      let startY = 0;

      const clearLp = () => {
        if (lpTimer !== null) {
          clearTimeout(lpTimer);
          lpTimer = null;
        }
      };

      el.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse") return;
        lpFired = false;
        startX = e.clientX;
        startY = e.clientY;
        clearLp();
        lpTimer = setTimeout(() => {
          lpFired = true;
          lpTimer = null;
          if (navigator.vibrate) navigator.vibrate(15);
          handlers.onTileRightClick(r, c);
        }, 420);
      });
      el.addEventListener("pointermove", (e) => {
        if (lpTimer === null) return;
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 8) clearLp();
      });
      el.addEventListener("pointerup", clearLp);
      el.addEventListener("pointercancel", clearLp);
      el.addEventListener("pointerleave", clearLp);

      el.addEventListener("click", (e) => {
        if (lpFired) {
          lpFired = false;
          return;
        }
        if (e.button !== 0) return;
        handlers.onTileClick(r, c);
      });
      el.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        if (lpFired || lpTimer !== null) {
          clearLp();
          return;
        }
        handlers.onTileRightClick(r, c);
      });
    });

    // Stairs compass hint when within range or revealed
    const compass = document.getElementById("stairs-compass");
    const stairsTile = state.grid[state.stairs.r][state.stairs.c];
    const distStairs = Math.abs(state.stairs.r - playerPos.r) + Math.abs(state.stairs.c - playerPos.c);
    if (stairsTile.revealed || stairsTile.peeked || distStairs <= 4) {
      const dy = state.stairs.r - playerPos.r;
      const dx = state.stairs.c - playerPos.c;
      const dir =
        (dy < 0 ? "北" : dy > 0 ? "南" : "") +
        (dx < 0 ? "西" : dx > 0 ? "東" : "");
      compass.textContent = distStairs === 0 ? "正踩在向上階梯！" : `階梯方位：${dir || "腳下"} · 約${distStairs}格`;
      compass.classList.remove("hidden");
    } else {
      compass.classList.add("hidden");
    }
  }

  function renderSenseAndLog(state) {
    const t = state.grid[state.playerPos.r][state.playerPos.c];
    const senseCard = document.getElementById("current-sense-card");
    if (senseCard) {
      const parts = [];
      if (t.monsterCount > 0) parts.push(`聞到 <strong style="color:var(--accent-red)">${t.monsterCount}</strong> 處魔物血腥氣`);
      if (t.trapCount > 0) parts.push(`聽到 <strong style="color:var(--accent-blue)">${t.trapCount}</strong> 處機括輕響`);
      if (t.hasChestNearby) parts.push(`察覺附近有 <strong style="color:#9E6E32">寶箱微光 ✦</strong>`);

      if (parts.length === 0) {
        senseCard.innerHTML = `目前格感官：周圍八格寂靜無聲，暫時十分安全。`;
      } else {
        senseCard.innerHTML = `目前格感官：${parts.join("，")}。`;
      }
    }

    const stepEl = document.getElementById("step-count");
    if (stepEl) stepEl.textContent = `${state.stats.steps} 步`;
    const logEl = document.getElementById("field-log");
    if (logEl) {
      logEl.innerHTML = state.log.map((entry) =>
        `<div class="log-entry tone-${entry.tone || "normal"}">${escapeHtml(entry.text)}</div>`
      ).join("");
    }
  }

  function setStatus(text) {
    document.getElementById("status-banner").textContent = text;
  }

  function showCombatOverlay(combatState, hero, weightRatio, actions) {
    const ov = document.getElementById("event-overlay");
    const card = document.getElementById("event-card");
    card.dataset.kind = "combat";
    const { enemy, intent, ambush, feedback, enemyHitFx, busy } = combatState;
    const hpPct = Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100));
    const fleePct = weightRatio <= 0.5 ? 100 : weightRatio <= 1.0 ? 78 : 55;

    card.innerHTML = `
      <div class="event-head head-combat">
        <div>
          <div class="event-type-tag">COMBAT // 遭遇魔物</div>
          <h3 class="event-title">${escapeHtml(enemy.name)}</h3>
        </div>
        ${ambush ? `<span class="event-bonus-tag">${combatState.intelSource === "peek" ? "已偵破 · 先手偷襲!" : "先手偷襲!"}</span>` : combatState.misread ? `<span class="event-bonus-tag">誤判 · 敵人搶攻!</span>` : `<span class="event-bonus-tag" style="background:var(--accent-blue)">回合 ${combatState.turn}</span>`}
      </div>
      <div class="event-body">
        <div class="combat-stage">
          <div class="enemy-art-box${enemyHitFx ? " hit" : ""}">
            <img src="${enemy.image}" alt="${escapeHtml(enemy.name)}" />
            ${enemy.elite ? `<span class="enemy-elite-badge">強敵</span>` : ""}
          </div>
          <div class="enemy-stats">
            <div class="meter">
              <div class="meter-label">
                <span>敵人 HP</span>
                <strong>${enemy.hp} / ${enemy.maxHp}</strong>
              </div>
              <div class="meter-track">
                <div class="meter-fill meter-hp" style="width:${hpPct}%"></div>
              </div>
            </div>
            <div class="intent-box${intent.type === "stunned" ? " stunned" : ""}">
              下次意圖：${escapeHtml(intent.label)}${intent.dmg > 0 ? ` (${intent.dmg}傷)` : ""}
            </div>
            <div class="combat-feedback">${escapeHtml(feedback)}</div>
          </div>
        </div>
        <div class="event-actions">
          <button type="button" class="action-btn primary" id="cb-attack" ${busy ? "disabled" : ""}>
            揮擊
            <small>造成約 ${Math.max(1, hero.atk - (intent.type === "guard" ? 1 : 0))} 傷害</small>
          </button>
          <button type="button" class="action-btn blue" id="cb-block" ${busy ? "disabled" : ""}>
            舉包格擋
            <small>減傷${Math.round((0.65 + (hero.blockBonus || 0)) * 100)}% + 反震2</small>
          </button>
          <button type="button" class="action-btn" id="cb-flee" ${busy ? "disabled" : ""}>
            嘗試撤退
            <small>成功率 ${fleePct}%</small>
          </button>
        </div>
        <div class="combat-hint-note">提示：可直接點擊左側行李包裡的火焰瓶、煙霧彈或治療藥水！</div>
      </div>
    `;

    ov.classList.remove("hidden");
    card.querySelector("#cb-attack").addEventListener("click", actions.onAttack);
    card.querySelector("#cb-block").addEventListener("click", actions.onBlock);
    card.querySelector("#cb-flee").addEventListener("click", actions.onFlee);
  }

  function showTrapOverlay(trapState, hasDisarmKit, actions) {
    const ov = document.getElementById("event-overlay");
    const card = document.getElementById("event-card");
    card.dataset.kind = "trap";
    const modsHtml = trapState.mods.map((m) =>
      `<span class="mod-pill ${m.good ? "good" : "bad"}">${escapeHtml(m.label)}</span>`
    ).join("");

    let miniHtml = "";
    if (trapState.mode === "qte") {
      miniHtml = `
        <div class="qte-wrapper">
          <div class="qte-track">
            <div class="qte-safe" style="left:${trapState.safeStart}%;width:${trapState.safeWidth}%"></div>
            <div class="qte-perfect" style="left:${trapState.perfectStart}%;width:${trapState.perfectWidth}%"></div>
            <div id="qte-cursor" class="qte-cursor" style="left:${trapState.pos.toFixed(1)}%"></div>
          </div>
          <div class="qte-legend">
            <span>藍區：安全避開</span>
            <span>金區：完美拆解 +1探路石子</span>
            <span>失敗傷害：${trapState.dmg}</span>
          </div>
        </div>
      `;
    } else {
      miniHtml = `
        <div class="dice-stage">
          <div class="dice-pair">
            <div id="die-face-1" class="die-face${trapState.rolling ? " rolling" : ""}">${trapState.die1}</div>
            <div id="die-face-2" class="die-face${trapState.rolling ? " rolling" : ""}">${trapState.die2}</div>
          </div>
          <div class="dice-math">
            目標檢定：<strong>DC ${trapState.dc}</strong> · 修正：<strong>${trapState.bonus >= 0 ? "+" + trapState.bonus : trapState.bonus}</strong> · 失敗受 <strong>${trapState.dmg}</strong> 傷
          </div>
        </div>
      `;
    }

    let actionsHtml = "";
    if (trapState.resolved) {
      actionsHtml = `
        <div class="combat-feedback trap-result result-${trapState.resultTier}" style="border-left-color:${trapState.resultTier === "fail" ? "var(--accent-red)" : "var(--accent-gold)"}">${escapeHtml(trapState.resultText)}</div>
        <div class="event-actions one-col">
          <button type="button" class="action-btn gold" id="trap-confirm">繼續探索</button>
        </div>
      `;
    } else {
      actionsHtml = `
        <div class="event-actions ${hasDisarmKit ? "two-col" : "one-col"}">
          <button type="button" class="action-btn primary" id="trap-trigger" ${trapState.rolling ? "disabled" : ""}>
            ${trapState.mode === "qte" ? "判定！ (Space)" : "擲骰判定 2D6 (Space)"}
            <small>${trapState.mode === "qte" ? "停在藍區或金區" : "投出不低於 DC 即可通過"}</small>
          </button>
          ${hasDisarmKit ? `
          <button type="button" class="action-btn gold" id="trap-disarm">
            使用拆解工具
            <small>100% 完美解除</small>
          </button>` : ""}
        </div>
      `;
    }

    card.innerHTML = `
      <div class="event-head head-trap">
        <div>
          <div class="event-type-tag">TRAP JUDGEMENT // 機關判定</div>
          <h3 class="event-title">${escapeHtml(trapState.trap.name)}</h3>
        </div>
        ${trapState.flagged ? `<span class="event-bonus-tag tag-blue">${trapState.intelSource === "peek" ? "已偵破 · 謹慎拆解!" : "提前標記 · 謹慎拆解!"}</span>` : trapState.misread ? `<span class="event-bonus-tag">誤判觸發 · 判定收緊!</span>` : `<span class="event-bonus-tag">意外觸發</span>`}
      </div>
      <div class="event-body">
        <div style="font-size:12.5px;line-height:1.45">${escapeHtml(trapState.trap.desc)}</div>
        ${modsHtml ? `<div class="trap-mods">${modsHtml}</div>` : ""}
        ${miniHtml}
        ${actionsHtml}
      </div>
    `;

    ov.classList.remove("hidden");
    const trig = card.querySelector("#trap-trigger");
    if (trig) trig.addEventListener("click", actions.onTrigger);
    const dis = card.querySelector("#trap-disarm");
    if (dis) dis.addEventListener("click", actions.onDisarm);
    const conf = card.querySelector("#trap-confirm");
    if (conf) conf.addEventListener("click", actions.onConfirm);
  }

  function showChestOverlay(loot, note, overweightAfter, onCollect) {
    const ov = document.getElementById("event-overlay");
    const card = document.getElementById("event-card");
    card.dataset.kind = "chest";

    card.innerHTML = `
      <div class="event-head head-chest">
        <div>
          <div class="event-type-tag">CHEST FOUND // 隊友遺落補給</div>
          <h3 class="event-title">打開了深淵寶箱</h3>
        </div>
        <span class="event-bonus-tag tag-gold">${loot.kind === "gear" ? "永久裝備" : "補給道具"}</span>
      </div>
      <div class="event-body">
        <div class="loot-box">
          <div class="loot-emblem">${escapeHtml(loot.glyph)}</div>
          <div>
            <div class="loot-title">${escapeHtml(loot.name)}${loot.qty > 1 ? ` ×${loot.qty}` : ""}</div>
            <div class="loot-desc">${escapeHtml(loot.desc)}</div>
          </div>
        </div>
        ${overweightAfter ? `<div class="combat-feedback" style="border-left-color:var(--accent-red)">提醒：收下後背囊將超過負重上限，記得適時消耗道具減輕負擔！</div>` : ""}
        <div class="party-note">${escapeHtml(note)}</div>
        <div class="event-actions one-col">
          <button type="button" class="action-btn gold" id="chest-ok">收入背囊</button>
        </div>
      </div>
    `;

    ov.classList.remove("hidden");
    card.querySelector("#chest-ok").addEventListener("click", onCollect);
  }

  function showStairsOverlay(floorCfg, nextCfg, onAscend, onStay) {
    const ov = document.getElementById("event-overlay");
    const card = document.getElementById("event-card");
    card.dataset.kind = "stairs";
    const heading = nextCfg ? `前往 ${nextCfg.code} · ${nextCfg.name}` : "踏上地面 · 重見天光！";
    const desc = nextCfg
      ? "你找到了通往上一層的石階。你可以立刻向上攀登，也可以留在這一層繼續搜刮寶箱。"
      : "上方傳來微弱的陽光與隊友的呼喊！這一步就是逃出深淵的終點！";

    card.innerHTML = `
      <div class="event-head head-stairs">
        <div>
          <div class="event-type-tag">${floorCfg.code} // 向上階梯</div>
          <h3 class="event-title">${escapeHtml(heading)}</h3>
        </div>
        <span class="event-bonus-tag tag-gold">出口</span>
      </div>
      <div class="event-body">
        <div class="combat-feedback" style="border-left-color:var(--accent-gold)">${escapeHtml(desc)}</div>
        <div class="event-actions two-col">
          <button type="button" class="action-btn gold" id="stairs-go">${nextCfg ? "向上攀登" : "逃出深淵！"}</button>
          <button type="button" class="action-btn" id="stairs-stay">繼續探索本層</button>
        </div>
      </div>
    `;

    ov.classList.remove("hidden");
    card.querySelector("#stairs-go").addEventListener("click", onAscend);
    card.querySelector("#stairs-stay").addEventListener("click", onStay);
  }

  function hideEventOverlay() {
    document.getElementById("event-overlay").classList.add("hidden");
  }

  function showStorySlide(slide, index, total) {
    const ov = document.getElementById("story-overlay");
    document.getElementById("story-img").setAttribute("src", slide.image);
    document.getElementById("story-eyebrow").textContent = slide.eyebrow;
    document.getElementById("story-title").textContent = slide.title;
    document.getElementById("story-text").textContent = slide.text;
    document.getElementById("story-step-pill").textContent = `${index + 1} / ${total}`;
    document.getElementById("btn-story-next").textContent = index + 1 >= total ? (slide.finishLabel || "進入迷宮 ›") : "繼續 ›";
    ov.classList.remove("hidden");
    const cardEl = ov.querySelector(".story-card");
    if (cardEl) {
      cardEl.classList.remove("slide-in");
      void cardEl.offsetWidth;
      cardEl.classList.add("slide-in");
    }
  }

  function hideStoryOverlay() {
    document.getElementById("story-overlay").classList.add("hidden");
  }

  function showEndModal(victory, state) {
    const ov = document.getElementById("end-overlay");
    document.getElementById("end-img").setAttribute("src", victory ? "assets/story-victory.jpg" : "assets/story-defeat.jpg");
    document.getElementById("end-eyebrow").textContent = victory ? "ESCAPE COMPLETE // 逃生成功" : "SIGNAL LOST // 倒在深淵";
    document.getElementById("end-title").textContent = victory ? `${state.hero.name} 重返地面！` : `${state.hero.name} 力竭倒下了……`;
    document.getElementById("end-desc").textContent = victory
      ? `背著沉甸甸的團隊行李，${state.hero.name} 憑著獸人的直覺與智慧從最深淵一路突圍而出！隊友們衝上來接住了你。`
      : `在 ${CONFIG.FLOORS[state.floorIndex].code}「${CONFIG.FLOORS[state.floorIndex].name}」失去了意識。下一次記得多用右鍵標記和探路道具！`;

    document.getElementById("end-stats").innerHTML = `
      <div class="end-stat-box"><strong>${CONFIG.FLOORS[state.floorIndex].code}</strong><span>抵達樓層</span></div>
      <div class="end-stat-box"><strong>${state.stats.kills}</strong><span>討伐魔物</span></div>
      <div class="end-stat-box"><strong>${state.stats.disarms}</strong><span>解除陷阱</span></div>
      <div class="end-stat-box"><strong>${state.stats.chests}</strong><span>開啟寶箱</span></div>
    `;
    ov.classList.remove("hidden");
  }

  function hideEndModal() {
    document.getElementById("end-overlay").classList.add("hidden");
  }

  return {
    renderTopProgress,
    renderHeroSelect,
    renderHeroPanel,
    flashPortrait,
    floatText,
    showFloorBanner,
    showSpeech,
    renderBoard,
    renderSenseAndLog,
    setStatus,
    showCombatOverlay,
    showTrapOverlay,
    showChestOverlay,
    showStairsOverlay,
    hideEventOverlay,
    showStorySlide,
    hideStoryOverlay,
    showEndModal,
    hideEndModal
  };
})();
