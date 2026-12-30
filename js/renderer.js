window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.Renderer = (function () {
  const { CONFIG, ITEMS_DATA, ENEMIES_DATA, Save, Dungeon } = window.AbyssSweeper;
  // 長按會重繪格子。保留觸控狀態到下一次按下，避免放開時誤踩新格子。
  let heldPointer = null;
  let previousFocus = "";
  let revealCache = { gridRef: null, map: new Map() };

  const STAIRS_SVG = `
    <svg class="stairs-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="3" y="22" width="26" height="6" fill="#171D26"/>
      <rect x="8" y="16" width="21" height="6" fill="#C5935A"/>
      <rect x="13" y="10" width="16" height="6" fill="#171D26"/>
      <path d="M16 4 L23 11 H19 V16 H13 V11 H9 Z" fill="#E65A38"/>
    </svg>`;

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderTopProgress(floorIndex, victory) {
    const nav = document.getElementById("floor-progress");
    const curFloor = CONFIG.FLOORS[floorIndex] || CONFIG.FLOORS[0];
    const curAct = curFloor.act || 0;

    const parts = CONFIG.ACTS.map((act) => {
      let cls = "floor-pill";
      if (victory || act.id < curAct) cls += " cleared";
      else if (act.id === curAct) cls += " current";
      const label = act.id === 0
        ? "序"
        : act.id === curAct
          ? `${act.code}·${curFloor.code}`
          : act.code;
      return `<span class="${cls}" title="${escapeHtml(act.title)}">${label}</span>`;
    });
    parts.push(`<span class="floor-pill surface${victory ? " cleared" : ""}">地面</span>`);
    nav.innerHTML = parts.join(`<span class="floor-arrow">›</span>`);
  }

  function renderHeroPanel(state, weight, handlers) {
    const { hero, phase, armedItem, inventory, gear } = state;
    const floorCfg = CONFIG.FLOORS[state.floorIndex] || {};
    document.getElementById("hero-name").textContent = hero.name;
    document.getElementById("hero-title").textContent = hero.title;
    document.getElementById("hero-badge").textContent = hero.poisonTurns > 0 ? "中毒!" : hero.race;
    document.getElementById("hero-badge").classList.toggle("badge-poison", hero.poisonTurns > 0);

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
    const gearChips = gear.map((gid) => {
      const g = ITEMS_DATA.GEAR[gid];
      if (!g) return "";
      return `<span class="gear-chip${g.isKeyRelic ? " relic" : ""}" title="${escapeHtml(g.desc)}">${escapeHtml(g.name)}</span>`;
    });
    if (floorCfg.partyAssist) {
      gearChips.unshift(`<span class="gear-chip morale-chip" title="第五章小隊援護士氣（滿 3 點可於戰鬥呼喚隊友）">小隊士氣 ${state.morale || 0}/6</span>`);
    }
    gearRow.innerHTML = gearChips.join("");

    // Sniff range & max display
    const sniffRange = hero.sniffRange || 2;
    const sniffMetaSmall = document.querySelector("#tool-sniff .sniff-meta small");
    if (sniffMetaSmall) sniffMetaSmall.textContent = `窺探 ${sniffRange} 格內`;

    // Inventory list
    const armedHint = document.getElementById("armed-hint");
    armedHint.classList.toggle("hidden", !armedItem);

    const invList = document.getElementById("inventory-list");
    const notesOwned = (Save.loadArchive().notes || []).length;
    const journalBtnHtml = `
      <button type="button" class="item-btn item-journal" id="btn-open-journal" title="翻閱深淵行紀、章節目標、圖鑑與紙條（不佔負重）">
        <span class="item-icon ctx-journal">誌</span>
        <div class="item-info">
          <div class="item-name">深淵行紀 · 圖鑑</div>
          <div class="item-desc">目標 / 圖鑑 / 紙條 ${notesOwned}/24（點擊翻閱）</div>
        </div>
        <div class="item-meta">
          <span class="item-qty">${state.stats.steps}步</span>
          <span>重0</span>
        </div>
      </button>
    `;

    const tut = state.tutorialGuide || null;
    const entries = Object.entries(inventory).filter(([id, qty]) => qty > 0 && ITEMS_DATA.ITEMS[id]);
    const itemsHtml = entries.map(([id, qty]) => {
      const it = ITEMS_DATA.ITEMS[id];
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

    invList.innerHTML = journalBtnHtml + (itemsHtml || `<div class="inventory-empty">其他補給用完了……去尋找寶箱或在營地調合吧！</div>`);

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

  // 依實際可用空間排版，預留紙邊、標頭、格線與教學文字的高度。
  function fitBoard() {
    const vp = document.getElementById("board-viewport");
    const board = document.getElementById("dungeon-grid");
    const cols = Number(board.dataset.cols);
    const rows = Number(board.dataset.rows);
    if (!cols || !rows) return;
    const frame = board.parentElement;
    const paper = frame.parentElement;
    const tutorial = document.getElementById("tut-system-card");
    const style = getComputedStyle(vp);
    const paperStyle = getComputedStyle(paper);
    const frameStyle = getComputedStyle(frame);
    const px = v => parseFloat(v) || 0;
    const edges = (s, a, b) => px(s["padding" + a]) + px(s["padding" + b])
      + px(s["border" + a + "Width"]) + px(s["border" + b + "Width"]);
    const horizontal = paperStyle.flexDirection === "row";
    const header = paper.firstElementChild;
    const availableWidth = vp.clientWidth - edges(style, "Left", "Right")
      - edges(paperStyle, "Left", "Right") - 6
      - (horizontal ? header.offsetWidth + px(paperStyle.columnGap) : 0);
    let availableHeight = vp.clientHeight - edges(style, "Top", "Bottom")
      - edges(paperStyle, "Top", "Bottom") - 8
      - (horizontal ? 0 : header.offsetHeight + px(paperStyle.rowGap));
    if (tutorial.offsetHeight) {
      availableHeight -= tutorial.offsetHeight + px(getComputedStyle(tutorial).marginBottom);
    }
    const gap = px(getComputedStyle(board).columnGap);
    const byW = (availableWidth - edges(frameStyle, "Left", "Right") - (cols - 1) * gap) / cols;
    const byH = (availableHeight - edges(frameStyle, "Top", "Bottom") - (rows - 1) * gap) / rows;
    const fit = Math.max(22, Math.floor(Math.min(rows === 3 ? 84 : 76, byW, byH)));
    const zoom = document.getElementById("map-zoom");
    const zoomed = zoom.getAttribute("aria-pressed") === "true";
    zoom.textContent = zoomed ? "縮小" : "放大";
    const size = zoomed ? Math.max(48, Math.round(fit * 1.4)) : fit;
    board.style.setProperty("--tile-size", size + "px");
    frame.style.maxWidth = availableWidth + "px";
    frame.style.maxHeight = Math.max(90, availableHeight) + "px";
    board.classList.toggle("compact", size < 40);
    const player = board.querySelector(".tile-has-player");
    const focus = [player?.dataset.r, player?.dataset.c, size, availableWidth, availableHeight].join("/");
    if (player && focus !== previousFocus) {
      previousFocus = focus;
      frame.scrollLeft = player.offsetLeft - (frame.clientWidth - size) / 2;
      frame.scrollTop = player.offsetTop - (frame.clientHeight - size) / 2;
    }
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
    const locks = state.locks || {};
    const sniffRange = state.hero.sniffRange || 2;

    document.getElementById("floor-code").textContent = cfg.code;
    document.getElementById("floor-name").textContent = cfg.name;

    const extraBadges = [];
    if (locks.leversTotal > 0) {
      extraBadges.push(`<span class="cnt-gold">拉桿 ${locks.leversDone || 0}/${locks.leversTotal}</span>`);
    }
    if (locks.stelesTotal > 0) {
      extraBadges.push(`<span class="cnt-gold">石碑 ${locks.stelesDone || 0}/${locks.stelesTotal}</span>`);
    }
    if (counts.spores > 0) {
      extraBadges.push(`<span class="cnt-spore">孢子囊 ${counts.spores}</span>`);
    }
    if (counts.events > 0) {
      extraBadges.push(`<span class="cnt-event">事件 ${counts.events}</span>`);
    }

    document.getElementById("floor-counts").innerHTML = `
      <span class="cnt-red">魔物 ${counts.monsters}</span>
      <span class="cnt-blue">陷阱 ${counts.traps}</span>
      <span class="cnt-gold">寶箱 ${counts.chests}</span>
      ${extraBadges.join("")}
      ${cfg.tutorial ? "" : `<span class="cnt-surprise${(state.floorSurprises || 0) === 0 ? " perfect" : ""}">意外 ${state.floorSurprises || 0}</span>`}
    `;

    document.getElementById("tool-move").classList.toggle("active", mode === "move" && !sniffMode && !armedItem);
    document.getElementById("tool-flag").classList.toggle("active", mode === "flag" && !sniffMode && !armedItem);
    const tut = state.tutorialGuide || null;
    const sniffBtn = document.getElementById("tool-sniff");
    sniffBtn.classList.toggle("active", sniffMode);
    sniffBtn.classList.toggle("tut-highlight", !!(tut && tut.target && tut.target.type === "sniff-btn" && state.phase === "explore"));
    sniffBtn.disabled = sniffCharges <= 0 && !sniffMode;
    document.getElementById("sniff-count").textContent = String(sniffCharges);

    const quickSniff = document.getElementById("quick-sniff");
    quickSniff.disabled = sniffBtn.disabled || (cfg.tutorial && state.tutIntroStep < 3);
    quickSniff.classList.toggle("active", sniffMode);
    quickSniff.classList.toggle("tut-highlight", sniffBtn.classList.contains("tut-highlight"));
    quickSniff.textContent = "嗅探 " + sniffCharges;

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
    sheetEl.classList.toggle("lowered", shouldLowerMap);
    sheetEl.inert = shouldLowerMap;
    if (fpvCtrlEl) fpvCtrlEl.classList.toggle("hidden", !showFpvControls);

    const facingNames = ["北 N", "東 E", "南 S", "西 W"];
    const facingEl = document.getElementById("facing-readout");
    if (facingEl) facingEl.textContent = `朝向：${facingNames[((state.facing || 0) % 4 + 4) % 4]}`;

    const gridEl = document.getElementById("dungeon-grid");
    const rows = grid.length;
    const cols = grid[0].length;
    gridEl.dataset.cols = cols;
    gridEl.dataset.rows = rows;
    gridEl.style.gridTemplateColumns = "repeat(" + cols + ", var(--tile-size))";

    const targetingPebble = armedItem === "pebble";
    const fragments = [];
    if (revealCache.gridRef !== grid) {
      previousFocus = "";
      document.getElementById("map-zoom").setAttribute("aria-pressed", "false");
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

          if ((targetingPebble && dist <= CONFIG.PEBBLE_RANGE) || (sniffMode && dist <= sniffRange)) {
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
          if (t.content === "monster" && !t.cleared) inner = `<span class="peek-badge peek-monster">怪</span>`;
          else if (t.content === "trap" && !t.cleared) inner = `<span class="peek-badge peek-trap">陷</span>`;
          else if (t.content === "chest" && !t.cleared) inner = `<span class="peek-badge peek-chest">箱</span>`;
          else if (t.content === "event" && !t.cleared) inner = `<span class="peek-badge peek-event">!</span>`;
          else if (t.content === "lever" && !t.cleared) inner = `<span class="peek-badge peek-chest">閘</span>`;
          else if (t.content === "stele" && !t.cleared) inner = `<span class="peek-badge peek-event">碑</span>`;
          else if (t.content === "spore" && !t.cleared) inner = `<span class="peek-badge peek-spore">孢</span>`;
          else if (t.content === "stairs") inner = `<span class="peek-badge peek-stairs">梯</span>`;
          else inner = `<span class="peek-badge peek-safe">安</span>`;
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
          const zeroSafe = !t.sporeObscured && t.monsterCount === 0 && t.trapCount === 0 && !t.hasChestNearby && !t.hasLandmarkNearby;
          if (zeroSafe) classes.push("tile-safe-zero");
          if (t.sporeObscured) classes.push("tile-spore-fog");
          if (t.content === "stairs") classes.push("tile-stairs");
          if (t.content === "monster" && !t.cleared) classes.push("tile-active-enemy");
          if (t.content === "trap" && !t.cleared) classes.push("tile-sprung-trap");

          if (t.sporeObscured) {
            inner += `<span class="sense-obscured" title="受附近發光孢子干擾！清除孢子囊或用驅霧香囊還原">?</span>`;
          } else {
            if (t.monsterCount > 0) inner += `<span class="sense-monster">${t.monsterCount}</span>`;
            if (t.trapCount > 0) inner += `<span class="sense-trap">${t.trapCount}</span>`;
          }
          if (t.hasChestNearby) inner += `<span class="sense-chest">✦</span>`;
          if (t.hasLandmarkNearby) inner += `<span class="sense-landmark" title="附近有劇情事件／機關拉桿／石碑／孢子囊">◆</span>`;

          if (isPlayer) {
            classes.push("tile-has-player");
            const dirIdx = ((state.facing || 0) % 4 + 4) % 4;
            inner += `<span class="facing-arrow dir-${dirIdx}" aria-hidden="true"></span>`;
            inner += `<span class="player-token"><img src="${state.hero.portrait}" alt="${escapeHtml(state.hero.name)}" /></span>`;
          } else if (t.content === "stairs") {
            inner += `<span class="glyph-stairs">${STAIRS_SVG}</span>`;
            if (state.stairsLocked) {
              inner += `<span class="stairs-lock-tag" title="階梯已上鎖：需解開本層機關">鎖</span>`;
            } else if (t.bossId && !t.bossCleared) {
              inner += `<span class="stairs-boss-tag" title="章節首領鎮守於此">王</span>`;
            }
          } else if (t.content === "monster" && !t.cleared) {
            inner += `<span class="flag-badge flag-monster">怪</span>`;
          } else if (t.content === "trap" && !t.cleared) {
            inner += `<span class="flag-badge flag-trap">陷</span>`;
          } else if (t.content === "event" && !t.cleared) {
            inner += `<span class="flag-badge flag-event">!</span>`;
          } else if (t.content === "lever" && !t.cleared) {
            inner += `<span class="flag-badge flag-chest">閘</span>`;
          } else if (t.content === "stele" && !t.cleared) {
            inner += `<span class="flag-badge flag-event">碑</span>`;
          } else if (t.content === "spore" && !t.cleared) {
            inner += `<span class="flag-badge flag-spore">孢</span>`;
          } else if (t.cleared && t.content !== "empty") {
            const clearedLabelMap = { monster: "怪", trap: "陷", chest: "箱", event: "事", lever: "閘", stele: "碑", spore: "孢" };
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
    fitBoard();

    // 路線只經過已揭露的格子，不提前透露目的地的內容。
    const preview = [];
    function clearPath() {
      for (const step of preview) step.classList.remove("route-step", "route-goal");
      preview.length = 0;
    }
    gridEl.onpointerleave = clearPath;
    gridEl.onpointerover = e => {
      if (e.pointerType !== "mouse" || state.isWalking || mode !== "move" || armedItem || sniffMode) return;
      const tile = e.target.closest(".tile");
      if (tile && tile.contains(e.relatedTarget)) return;
      clearPath();
      if (!tile || !tile.dataset.r) return;
      const dest = { r: Number(tile.dataset.r), c: Number(tile.dataset.c) };
      const path = Dungeon.findPath(grid, playerPos, dest);
      if (!path?.length) return;
      for (const pos of path) {
        const step = gridEl.children[pos.r * cols + pos.c];
        step.classList.add(step === tile ? "route-goal" : "route-step");
        preview.push(step);
      }
    };

    gridEl.querySelectorAll(".tile[data-r]").forEach((el) => {
      const r = Number(el.dataset.r);
      const c = Number(el.dataset.c);
      let lpTimer = null;
      let startX = 0;
      let startY = 0;

      const clearLp = () => {
        if (lpTimer !== null) {
          clearTimeout(lpTimer);
          lpTimer = null;
        }
      };

      el.addEventListener("pointerdown", (e) => {
        heldPointer = null;
        if (e.pointerType === "mouse" || !e.isPrimary) return;
        startX = e.clientX;
        startY = e.clientY;
        clearLp();
        lpTimer = setTimeout(() => {
          lpTimer = null;
          if (!el.isConnected) return;
          heldPointer = e.pointerId;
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
        if (heldPointer !== null && e.detail !== 0) return;
        if (e.button !== 0) return;
        handlers.onTileClick(r, c);
      });
      el.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        if (heldPointer !== null || lpTimer !== null || e.pointerType === "touch") return;
        handlers.onTileRightClick(r, c);
      });
    });

    // Compass: senses stairs (or locked landmark when brass compass equipped)
    const compass = document.getElementById("stairs-compass");
    const stairsTile = state.grid[state.stairs.r][state.stairs.c];
    const distStairs = Math.abs(state.stairs.r - playerPos.r) + Math.abs(state.stairs.c - playerPos.c);
    const senseRange = state.hero.compassRange || 5;
    if (stairsTile.revealed || stairsTile.peeked || distStairs <= senseRange) {
      const dy = state.stairs.r - playerPos.r;
      const dx = state.stairs.c - playerPos.c;
      const dir = (dy < 0 ? "北" : dy > 0 ? "南" : "") + (dx < 0 ? "西" : dx > 0 ? "東" : "");
      const lockSuffix = state.stairsLocked ? "（尚鎖）" : (stairsTile.bossId && !stairsTile.bossCleared ? "（首領）" : "");
      compass.textContent = distStairs === 0 ? `正踩在階梯！${lockSuffix}` : `階梯方位：${dir || "腳下"}·${distStairs}格${lockSuffix}`;
      compass.classList.remove("hidden");
    } else {
      compass.classList.add("hidden");
    }
  }

  function renderSenseAndLog(state) {
    const t = state.grid[state.playerPos.r][state.playerPos.c];
    const senseCard = document.getElementById("current-sense-card");
    if (senseCard) {
      if (t.sporeObscured) {
        senseCard.innerHTML = `目前格感官：<strong style="color:#378D7B">受發光孢子干擾（?）</strong>！尋找並清除附近「孢」格或使用驅霧香囊即可恢復清晰感官。`;
      } else {
        const parts = [];
        if (t.monsterCount > 0) parts.push(`聞到 <strong style="color:var(--accent-red)">${t.monsterCount}</strong> 處魔物血腥氣`);
        if (t.trapCount > 0) parts.push(`聽到 <strong style="color:var(--accent-blue)">${t.trapCount}</strong> 處機括輕響`);
        if (t.hasChestNearby) parts.push(`察覺附近有 <strong style="color:#9E6E32">寶箱微光 ✦</strong>`);
        if (t.hasLandmarkNearby) parts.push(`感應到附近有 <strong style="color:#9E6E32">地標／事件 ◆</strong>`);
        senseCard.innerHTML = parts.length === 0
          ? `目前格感官：周圍八格寂靜無聲，暫時十分安全。`
          : `目前格感官：${parts.join("，")}。`;
      }
    }
  }

  function setStatus(text) {
    document.getElementById("status-banner").textContent = text;
  }

  function showCombatOverlay(combatState, hero, weightRatio, actions) {
    const ov = document.getElementById("event-overlay");
    const card = document.getElementById("event-card");
    card.dataset.kind = "combat";
    const { enemy, intent, ambush, riposteReady, partyAssistEnabled, morale, feedback, enemyHitFx, busy } = combatState;
    const hpPct = Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100));
    const fleePct = Math.min(100, Math.round(((weightRatio <= 0.5 ? 1.0 : weightRatio <= 1.0 ? 0.78 : 0.55) + (hero.fleeBonus || 0)) * 100));
    const estDmg = Math.max(1, hero.atk + (riposteReady ? (hero.riposteBonus || 3) : 0) - (intent.type === "guard" ? 1 : 0) - (riposteReady ? 0 : (enemy.armor || 0)));

    const supplies = Object.entries(actions.inventory).map(([id, qty]) => {
      const item = ITEMS_DATA.ITEMS[id];
      if (!qty || !item || !["any", "combat"].includes(item.context)) return "";
      return `<button type="button" data-supply="${id}" title="${escapeHtml(item.desc)}" ${busy ? "disabled" : ""}>${escapeHtml(item.name)} ×${qty}</button>`;
    }).join("");
    const assistsHtml = partyAssistEnabled ? `
      <div class="assist-bar">
        <div class="assist-head">
          <span>小隊戰術援護</span>
          <strong>士氣 ${morale} / 6（消耗 3）</strong>
        </div>
        <div class="assist-btns">
          ${Object.values(ENEMIES_DATA.PARTY_ASSISTS).map((a) => `
            <button type="button" class="assist-btn" data-assist-id="${a.id}" ${busy || morale < a.cost ? "disabled" : ""} title="${escapeHtml(a.desc)}">
              <span class="assist-glyph">${escapeHtml(a.glyph)}</span>
              <span>${escapeHtml(a.name)}</span>
            </button>
          `).join("")}
        </div>
      </div>
    ` : "";

    card.innerHTML = `
      <div class="event-head ${enemy.isBoss ? "head-boss" : "head-combat"}">
        <div>
          <div class="event-type-tag">${enemy.isBoss ? (enemy.title || "CHAPTER BOSS // 首領決戰") : "COMBAT // 遭遇魔物"}</div>
          <h3 class="event-title">${escapeHtml(enemy.name)}</h3>
        </div>
        <div class="combat-badges">
          ${enemy.isBoss ? `<span class="event-bonus-tag tag-gold">階段 ${enemy.phase}</span>` : ""}
          ${enemy.armor > 0 ? `<span class="event-bonus-tag tag-blue">護甲 ${enemy.armor}</span>` : ""}
          ${ambush ? `<span class="event-bonus-tag">${combatState.intelSource === "peek" ? "已偵破 · 偷襲!" : "先手偷襲!"}</span>` : combatState.misread ? `<span class="event-bonus-tag">誤判 · 敵搶攻!</span>` : `<span class="event-bonus-tag" style="background:var(--accent-blue)">回合 ${combatState.turn}</span>`}
        </div>
      </div>
      <div class="event-body">
        <div class="combat-health">米婭　HP ${hero.hp} / ${hero.maxHp}${hero.poisonTurns > 0 ? "　中毒" : ""}</div>
        <div class="combat-stage">
          <div class="enemy-art-box${enemyHitFx ? " hit" : ""}${enemy.isBoss ? " is-boss" : ""}">
            <img src="${enemy.image}" alt="${escapeHtml(enemy.name)}" />
            ${enemy.isBoss ? `<span class="enemy-elite-badge">首領</span>` : enemy.elite ? `<span class="enemy-elite-badge">強敵</span>` : ""}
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
            <div class="intent-box${intent.type === "stunned" ? " stunned" : intent.shrouded ? " shrouded" : intent.type === "heavy" ? " heavy" : ""}">
              下次意圖：${escapeHtml(intent.label)}${!intent.shrouded && intent.dmg > 0 ? ` (${intent.dmg}傷)` : ""}
            </div>
            ${riposteReady ? `<div class="riposte-pill">★ 破招蓄力就緒：下次揮擊無視護甲並大幅增傷！</div>` : ""}
            <div class="combat-feedback">${escapeHtml(feedback)}</div>
          </div>
        </div>
        ${assistsHtml}
        <div class="event-actions">
          <button type="button" class="action-btn primary" id="cb-attack" ${busy ? "disabled" : ""}>
            ${riposteReady ? "破招反擊！" : "揮擊"}
            <small>預估造成 ${estDmg} 傷害</small>
          </button>
          <button type="button" class="action-btn blue" id="cb-block" ${busy ? "disabled" : ""}>
            舉包格擋
            <small>減傷${Math.round(Math.min(85, (0.65 + (hero.blockBonus || 0)) * 100))}% · 反震${2 + (hero.counterBonus || 0)}${intent.type === "heavy" && !intent.shrouded ? "·可破招!" : ""}</small>
          </button>
          <button type="button" class="action-btn" id="cb-flee" ${busy || enemy.isBoss ? "disabled" : ""}>
            ${enemy.isBoss ? "無法撤退" : "嘗試撤退"}
            <small>${enemy.isBoss ? "首領封鎖階梯" : `成功率 ${fleePct}%`}</small>
          </button>
        </div>
        <div class="combat-supplies">${supplies}</div>
        <div class="combat-hint-note">敵人蓄力重擊時，舉包格擋可削弱護甲，並強化下一次揮擊。</div>
      </div>
    `;

    ov.classList.remove("hidden");
    card.querySelectorAll("[data-supply]").forEach(btn => {
      btn.onclick = () => actions.onUseItem(btn.dataset.supply);
    });
    card.querySelector("#cb-attack").addEventListener("click", actions.onAttack);
    card.querySelector("#cb-block").addEventListener("click", actions.onBlock);
    card.querySelector("#cb-flee").addEventListener("click", actions.onFlee);
    card.querySelectorAll("[data-assist-id]").forEach((btn) => {
      btn.addEventListener("click", () => actions.onAssist && actions.onAssist(btn.dataset.assistId));
    });
  }

  function showTrapOverlay(trapState, kitInfo, actions) {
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
            <span>金區：完美拆解 +石子與零件</span>
            <span>失敗傷害：${trapState.dmg}</span>
          </div>
        </div>
      `;
    } else if (trapState.mode === "sequence") {
      const dots = trapState.sequence.map((rIdx, i) => {
        const done = i < trapState.inputIdx;
        const hint = trapState.flagged && i === 0 && !done ? trapState.glyphs[rIdx] : (done ? "✓" : i + 1);
        return `<span class="seq-dot${done ? " done" : ""}">${hint}</span>`;
      }).join("");
      const btns = trapState.glyphs.map((g, i) => {
        const lit = trapState.activeRune === i;
        return `
          <button type="button" class="rune-btn${lit ? " lit" : ""}" data-rune-idx="${i}" ${trapState.showingSeq || trapState.resolved ? "disabled" : ""}>
            <span class="rune-num">${i + 1}</span>
            <span class="rune-glyph">${g}</span>
          </button>
        `;
      }).join("");

      miniHtml = `
        <div class="seq-stage">
          <div class="seq-status-row">
            <div class="seq-dots">${dots}</div>
            <span class="seq-hint">${trapState.showingSeq ? "請記住亮起的符文順序……" : "依序點擊符文（或按鍵 1–4）！"}</span>
            ${!trapState.showingSeq && !trapState.resolved && trapState.replaysLeft > 0 ? `<button type="button" class="btn-chip" id="trap-seq-replay">重看一次</button>` : ""}
          </div>
          <div class="rune-grid">${btns}</div>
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
            目標檢定：<strong>DC ${trapState.dc}</strong> · 修正：<strong>${trapState.bonus >= 0 ? "+" + trapState.bonus : trapState.bonus}</strong> · 失敗受 <strong>${trapState.dmg}</strong> 傷${trapState.trap.poison ? "（附毒）" : ""}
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
      const hasAnyKit = kitInfo && (kitInfo.hasMaster || kitInfo.hasBasic);
      const kitBtn = kitInfo && kitInfo.hasMaster
        ? `<button type="button" class="action-btn gold" id="trap-disarm-master">使用精密拆解鉗<small>100%解除 +回4血 +2零件</small></button>`
        : kitInfo && kitInfo.hasBasic
          ? `<button type="button" class="action-btn gold" id="trap-disarm">使用拆解工具<small>100% 完美解除</small></button>`
          : "";

      if (trapState.mode === "sequence") {
        actionsHtml = hasAnyKit ? `<div class="event-actions one-col">${kitBtn}</div>` : "";
      } else {
        actionsHtml = `
          <div class="event-actions ${hasAnyKit ? "two-col" : "one-col"}">
            <button type="button" class="action-btn primary" id="trap-trigger" ${trapState.rolling ? "disabled" : ""}>
              ${trapState.mode === "qte" ? "判定！ (Space)" : "擲骰判定 2D6 (Space)"}
              <small>${trapState.mode === "qte" ? "停在藍區或金區" : "投出不低於 DC 即可通過"}</small>
            </button>
            ${kitBtn}
          </div>
        `;
      }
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
        <div class="trap-desc-text">${escapeHtml(trapState.trap.desc)}</div>
        ${modsHtml ? `<div class="trap-mods">${modsHtml}</div>` : ""}
        ${miniHtml}
        ${actionsHtml}
      </div>
    `;

    ov.classList.remove("hidden");
    const trig = card.querySelector("#trap-trigger");
    if (trig) trig.addEventListener("click", actions.onTrigger);
    const dis = card.querySelector("#trap-disarm");
    if (dis) dis.addEventListener("click", () => actions.onDisarm(false));
    const disM = card.querySelector("#trap-disarm-master");
    if (disM) disM.addEventListener("click", () => actions.onDisarm(true));
    const conf = card.querySelector("#trap-confirm");
    if (conf) conf.addEventListener("click", actions.onConfirm);
    const rep = card.querySelector("#trap-seq-replay");
    if (rep) rep.addEventListener("click", actions.onReplay);
    card.querySelectorAll("[data-rune-idx]").forEach((btn) => {
      btn.addEventListener("click", () => actions.onPressRune(Number(btn.dataset.runeIdx)));
    });
  }

  function showChestOverlay(loot, noteTitle, noteText, matBonus, overweightAfter, onCollect) {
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
            <div class="loot-desc">${escapeHtml(loot.desc)}${matBonus ? ` · 附贈調合素材：${escapeHtml(matBonus)}` : ""}</div>
          </div>
        </div>
        ${overweightAfter ? `<div class="combat-feedback" style="border-left-color:var(--accent-red)">提醒：收下後背囊將超過負重上限，記得適時使用道具或在中繼營地寄放！</div>` : ""}
        <div class="party-note"><strong>${escapeHtml(noteTitle)}</strong>：${escapeHtml(noteText)}</div>
        <div class="event-actions one-col">
          <button type="button" class="action-btn gold" id="chest-ok">收入背囊</button>
        </div>
      </div>
    `;

    ov.classList.remove("hidden");
    card.querySelector("#chest-ok").addEventListener("click", onCollect);
  }

  function showStairsOverlay(floorCfg, nextCfg, opts) {
    const ov = document.getElementById("event-overlay");
    const card = document.getElementById("event-card");
    card.dataset.kind = "stairs";

    if (opts.lockedReason) {
      card.innerHTML = `
        <div class="event-head head-trap">
          <div>
            <div class="event-type-tag">${floorCfg.code} // 封印階梯（未解鎖）</div>
            <h3 class="event-title">厚重石閘封住了上行之路</h3>
          </div>
          <span class="event-bonus-tag tag-blue">上鎖中</span>
        </div>
        <div class="event-body">
          <div class="combat-feedback" style="border-left-color:var(--accent-blue)">${escapeHtml(opts.lockedReason)}</div>
          <div class="event-actions one-col">
            <button type="button" class="action-btn blue" id="stairs-stay">繼續探索迷宮</button>
          </div>
        </div>
      `;
      ov.classList.remove("hidden");
      card.querySelector("#stairs-stay").addEventListener("click", opts.onStay);
      return;
    }

    if (opts.boss) {
      card.innerHTML = `
        <div class="event-head head-boss">
          <div>
            <div class="event-type-tag">${escapeHtml(opts.boss.title || "CHAPTER BOSS")}</div>
            <h3 class="event-title">首領攔路：${escapeHtml(opts.boss.name)}</h3>
          </div>
          <span class="event-bonus-tag">${opts.bossWeakened ? "已洞察破綻！" : "強敵警戒"}</span>
        </div>
        <div class="event-body">
          <div class="fev-stage">
            <div class="fev-portrait"><img src="${escapeHtml(opts.boss.image)}" alt="${escapeHtml(opts.boss.name)}" /></div>
            <div class="fev-lines">
              <p class="fev-line">${escapeHtml(opts.boss.introLine)}</p>
              <p class="fev-line">${opts.bossWeakened ? "★ 你已在本層完成事前調查，首領開場護甲與體力將受到削弱！" : "提示：也可先留在這層補滿狀態、拆解陷阱或尋找事件點削弱首領。"}</p>
            </div>
          </div>
          <div class="event-actions two-col">
            <button type="button" class="action-btn primary" id="stairs-boss">迎戰首領！</button>
            <button type="button" class="action-btn" id="stairs-stay">先整理行囊</button>
          </div>
        </div>
      `;
      ov.classList.remove("hidden");
      card.querySelector("#stairs-boss").addEventListener("click", opts.onChallengeBoss);
      card.querySelector("#stairs-stay").addEventListener("click", opts.onStay);
      return;
    }

    const heading = floorCfg.campAfter
      ? `進入中繼營地 · 準備前往 ${nextCfg ? nextCfg.code : "下一章"}`
      : nextCfg
        ? `前往 ${nextCfg.code} · ${nextCfg.name}`
        : "踏上地面 · 重見天光！";
    const desc = floorCfg.campAfter
      ? "通往安全營地的石階已經暢通！你可以立刻前往營地休整、合成與存檔，或先留在本層搜刮剩餘寶箱。"
      : nextCfg
        ? "你找到了通往上一層的石階。你可以立刻向上攀登，也可以留在這一層繼續搜刮寶箱與劇情事件。"
        : "頭頂灑下溫暖的晨光！這一步就是十層深淵逃生的終點！";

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
          <button type="button" class="action-btn gold" id="stairs-go">${floorCfg.campAfter ? "前往中繼營地" : nextCfg ? "向上攀登" : "迎向天光！"}</button>
          <button type="button" class="action-btn" id="stairs-stay">繼續探索本層</button>
        </div>
      </div>
    `;

    ov.classList.remove("hidden");
    card.querySelector("#stairs-go").addEventListener("click", opts.onAscend);
    card.querySelector("#stairs-stay").addEventListener("click", opts.onStay);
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

  function hideEndModal() {
    document.getElementById("end-overlay").classList.add("hidden");
  }

  return {
    renderTopProgress,
    renderHeroPanel,
    flashPortrait,
    floatText,
    showFloorBanner,
    showSpeech,
    renderBoard,
    fitBoard,
    renderSenseAndLog,
    setStatus,
    showCombatOverlay,
    showTrapOverlay,
    showChestOverlay,
    showStairsOverlay,
    hideEventOverlay,
    showStorySlide,
    hideStoryOverlay,
    hideEndModal
  };
})();
