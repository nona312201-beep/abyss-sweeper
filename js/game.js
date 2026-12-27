window.AbyssSweeper = window.AbyssSweeper || {};

(function () {
  const { CONFIG, Audio, Dungeon, FPV, Combat, Traps, Renderer } = window.AbyssSweeper;

  const PREFS_KEY = "abyss_sweeper_prefs_v1";
  const prefs = loadPrefs();

  let selectedHeroId = "girl";
  let state = null;
  let moveToken = 0;
  let fallDmgTimer = null;
  let storyQueue = null;
  let poseTimer = null;
  let lastHeroHp = null;
  let lastEnemyRef = null;
  let lastEnemyHp = null;

  function loadPrefs() {
    const def = {
      bgmOn: true,
      sfxOn: true,
      bgmVol: 100,
      sfxVol: 100,
      mapBreath: true,
      autoLowerMap: true
    };
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) return Object.assign(def, JSON.parse(raw));
    } catch (_) {}
    return def;
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch (_) {}
  }

  function applyPrefs() {
    Audio.setBgmEnabled(prefs.bgmOn);
    Audio.setSfxEnabled(prefs.sfxOn);
    Audio.setBgmVolume(prefs.bgmVol / 100);
    Audio.setSfxVolume(prefs.sfxVol / 100);
    document.body.classList.toggle("no-map-breath", !prefs.mapBreath);

    const bgmBtn = document.getElementById("set-bgm-toggle");
    if (bgmBtn) bgmBtn.textContent = prefs.bgmOn ? "開啟" : "關閉";
    const sfxBtn = document.getElementById("set-sfx-toggle");
    if (sfxBtn) sfxBtn.textContent = prefs.sfxOn ? "開啟" : "關閉";
    const breathBtn = document.getElementById("set-breath-toggle");
    if (breathBtn) breathBtn.textContent = prefs.mapBreath ? "開啟" : "關閉";
    const autoBtn = document.getElementById("set-autolower-toggle");
    if (autoBtn) autoBtn.textContent = prefs.autoLowerMap ? "開啟" : "關閉";

    const bgmSlider = document.getElementById("set-bgm-vol");
    if (bgmSlider) bgmSlider.value = String(prefs.bgmVol);
    const bgmPct = document.getElementById("set-bgm-pct");
    if (bgmPct) bgmPct.textContent = `${prefs.bgmVol}%`;

    const sfxSlider = document.getElementById("set-sfx-vol");
    if (sfxSlider) sfxSlider.value = String(prefs.sfxVol);
    const sfxPct = document.getElementById("set-sfx-pct");
    if (sfxPct) sfxPct.textContent = `${prefs.sfxVol}%`;

    if (state) state.prefs = prefs;
    savePrefs();
  }

  function openSettings(tabName) {
    const ov = document.getElementById("settings-overlay");
    if (!ov) return;
    if (state) Renderer.renderSenseAndLog(state);
    applyPrefs();
    switchSettingsTab(tabName || "prefs");
    ov.classList.remove("hidden");
  }

  function closeSettings() {
    const ov = document.getElementById("settings-overlay");
    if (ov) ov.classList.add("hidden");
  }

  function switchSettingsTab(tab) {
    document.querySelectorAll(".settings-tab").forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.getElementById("settings-tab-prefs").classList.toggle("hidden", tab !== "prefs");
    document.getElementById("settings-tab-guide").classList.toggle("hidden", tab !== "guide");
  }

  function openJournal() {
    if (state) Renderer.renderSenseAndLog(state);
    Audio.flag();
    document.getElementById("journal-overlay").classList.remove("hidden");
  }

  function closeJournal() {
    document.getElementById("journal-overlay").classList.add("hidden");
  }

  function setHeroPose(pose, revertMs) {
    if (!state) return;
    if (poseTimer !== null) {
      clearTimeout(poseTimer);
      poseTimer = null;
    }
    state.heroPose = pose || "idle";
    if (revertMs && revertMs > 0) {
      poseTimer = setTimeout(() => {
        poseTimer = null;
        if (!state) return;
        state.heroPose = state.phase === "combat"
          ? "combat"
          : (state.sniffMode || state.armedItem === "pebble")
            ? "sniff"
            : "idle";
        renderAll();
      }, revertMs);
    }
  }

  function playStory(slides, onDone) {
    if (!slides || slides.length === 0) {
      if (onDone) onDone();
      return;
    }
    storyQueue = { slides, idx: 0, onDone };
    Renderer.showStorySlide(slides[0], 0, slides.length);
  }

  function advanceStory() {
    if (!storyQueue) return;
    Audio.flag();
    storyQueue.idx++;
    if (storyQueue.idx >= storyQueue.slides.length) {
      const done = storyQueue.onDone;
      storyQueue = null;
      Renderer.hideStoryOverlay();
      if (done) done();
    } else {
      Renderer.showStorySlide(storyQueue.slides[storyQueue.idx], storyQueue.idx, storyQueue.slides.length);
    }
  }

  function skipStory() {
    if (!storyQueue) return;
    Audio.flag();
    const done = storyQueue.onDone;
    storyQueue = null;
    Renderer.hideStoryOverlay();
    if (done) done();
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function calcWeight(st) {
    let w = 0;
    for (const [id, qty] of Object.entries(st.inventory)) {
      if (qty > 0 && CONFIG.ITEMS[id]) w += CONFIG.ITEMS[id].weight * qty;
    }
    for (const gid of st.gear) {
      if (CONFIG.GEAR[gid]) w += CONFIG.GEAR[gid].weight;
    }
    return w;
  }

  function addLog(text, tone) {
    state.log.unshift({ text, tone: tone || "normal" });
    if (state.log.length > 50) state.log.pop();
  }

  function heroSay(text, tone, durationMs, sticky) {
    Renderer.showSpeech(text, tone, durationMs || 7500, !!sticky);
  }

  // Dynamic, non-locking single-corridor tutorial (7x3):
  // Mia's speech bubble = pure in-character thoughts/dialogue.
  // System card = clear rules & controls guidance.
  function computeTutorialGuide() {
    if (!state) return null;
    const cfg = CONFIG.FLOORS[state.floorIndex];
    if (!cfg || !cfg.tutorial) return null;

    if (state.tutIntroStep === 0) {
      return {
        key: "intro-0",
        pose: "fall",
        target: null,
        tone: "combat",
        speech: "痛痛痛……重重摔了一跤……不知道掉到迷宮哪一層了，大夥的聲音都聽不見了。",
        sysTag: "序幕 1 / 3",
        sysText: "米婭抱著沉重的團隊行李摔落在昏暗的塌方通道裡，受到了 10 點墜落傷害！",
        nextLabel: "拍拍灰站起來 ›",
        status: "點擊「拍拍灰站起來」或按 Space 繼續。"
      };
    }
    if (state.tutIntroStep === 1) {
      return {
        key: "intro-1",
        pose: "idle",
        target: null,
        tone: "normal",
        speech: "呼……拍拍身上的灰。還好這張迷宮圖和隊伍的行李都沒丟，得想辦法回到上層跟大家會合！",
        sysTag: "序幕 2 / 3",
        sysText: "雖然前方通道被黑霧籠罩，但米婭隨身帶著便攜地圖與隊友寄放的補給。",
        nextLabel: "繼續 ›",
        status: "點擊「繼續」或按 Space。"
      };
    }
    if (state.tutIntroStep === 2) {
      return {
        key: "intro-2",
        pose: "sniff",
        target: null,
        tone: "stairs",
        speech: "好濃的黑霧……不過靠著地圖，還有獸人敏銳的嗅覺與聽覺，應該能分辨前面安不安全！",
        sysTag: "系統說明 · 感官提示",
        sysText: "已探索的格子會顯示周圍 8 格的情報：紅數＝周圍魔物數量，藍數＝周圍陷阱數量，金星 ✦＝相鄰有寶箱（可隨時點頂欄「⚙ 設定」複習）。",
        nextLabel: "開始探索 ›",
        status: "點擊「開始探索」或按 Space 正式行動。"
      };
    }

    const g = state.grid;
    const chestTile   = g[1][1];
    const safeMid1    = g[1][2];
    const trapTile    = g[1][3];
    const safeMid2    = g[1][4];
    const monsterTile = g[1][5];
    const stairsTile  = g[1][6];

    if (!chestTile.cleared) {
      return {
        key: "corridor-chest",
        target: { type: "tile", r: 1, c: 1, label: "打開寶箱" },
        tone: "chest",
        speech: "咦？前面好像有什麼東西微微發亮……是隊友掉下來的物資嗎？",
        sysTag: "系統提示 1 / 5 · 寶箱線索",
        sysText: "腳下出現金色星標「✦」，代表相鄰格藏著寶箱。點擊前方高亮格子前進並打開它！",
        status: "點擊前方高亮格子前進，打開寶箱獲得補給。"
      };
    }

    if (
      chestTile.cleared &&
      !state.tutHealed &&
      state.hero.hp < state.hero.maxHp &&
      (state.inventory.potion || 0) > 0 &&
      !safeMid1.revealed
    ) {
      return {
        key: "corridor-use-potion",
        pose: "idle",
        target: { type: "item", itemId: "potion", label: "點擊回復" },
        tone: "chest",
        speech: "太好了，是治療藥水！剛才摔下來身上還痛著呢，先喝一瓶回復體力吧！",
        sysTag: "系統提示 2 / 5 · 使用道具回復",
        sysText: "剛才墜落損失了 10 點生命值！點擊左側「團隊行李包」中高亮的「治療藥水」，即可立即回復 10 點 HP。",
        status: "點擊左側行李包中的「治療藥水」回復生命值。"
      };
    }

    if (!safeMid1.revealed && !trapTile.cleared) {
      return {
        key: "corridor-to-trap",
        target: { type: "tile", r: 1, c: 2, label: "繼續前進" },
        tone: "normal",
        speech: "呼——體力恢復了，感覺踏實多了！繼續往前探探路吧。",
        sysTag: "系統提示 3 / 5 · 探索前行",
        sysText: "已開啟的寶箱格會留下灰字「箱」。點擊前方格子前進（走路時地圖會自動收起展示第一人稱走廊）。",
        status: "點擊前方格子繼續前進。"
      };
    }

    if (!trapTile.cleared && !trapTile.peeked && !trapTile.revealed && !state.sniffMode) {
      return {
        key: "corridor-arm-sniff",
        pose: "sniff",
        target: { type: "sniff-btn" },
        tone: "trap",
        speech: "等等……前面傳來喀噠喀噠的機括聲，直接踩上去肯定會中招！",
        sysTag: "系統提示 3 / 5 · 陷阱與嗅探",
        sysText: "腳下「藍色數字 1」表示附近有 1 處陷阱！點擊左側立繪下方的「獸人嗅探（Q）」，準備安全偵查前方。",
        status: "點擊左側「獸人嗅探（Q）」按鈕。"
      };
    }

    if (!trapTile.cleared && !trapTile.peeked && !trapTile.revealed && state.sniffMode) {
      return {
        key: "corridor-peek-trap",
        target: { type: "tile", r: 1, c: 3, label: "嗅探這格" },
        tone: "trap",
        speech: "集中精神……聲音就是從前面那團黑霧裡傳出來的！",
        sysTag: "系統提示 3 / 5 · 安全窺探",
        sysText: "點擊前方高亮的迷霧格，即可在不觸發陷阱的情況下看穿裡面的內容！",
        status: "點擊前方「嗅探這格」安全探查。"
      };
    }

    if (!trapTile.cleared) {
      return {
        key: "corridor-disarm-trap",
        target: { type: "tile", r: 1, c: 3, label: "謹慎通過" },
        tone: "trap",
        speech: "果然藏著落石機關！既然已經摸清位置，抓準時機就能平安躲過去！",
        sysTag: "系統提示 3 / 5 · 謹慎拆解",
        sysText: "提前探出（或右鍵標記）的陷阱，踏入時「判定安全區」會大幅放寬！點擊前方「陷」格進行閃避判定。",
        status: "點擊前方「陷」格體驗放寬後的陷阱判定。"
      };
    }

    if (!safeMid2.revealed && !monsterTile.cleared) {
      return {
        key: "corridor-to-monster",
        target: { type: "tile", r: 1, c: 4, label: "繼續前進" },
        tone: "normal",
        speech: "呼——平安躲過去了！再往前看看通道通向哪裡吧。",
        sysTag: "系統提示 4 / 5 · 繼續深入",
        sysText: "處理完的陷阱會留下灰字「陷」方便回溯。點擊前方格子繼續前進！",
        status: "點擊前方格子繼續前進。"
      };
    }

    if (!monsterTile.cleared && monsterTile.flag !== "monster" && !monsterTile.peeked && !monsterTile.revealed) {
      return {
        key: "corridor-flag-monster",
        pose: "combat",
        target: { type: "tile", r: 1, c: 5, label: "右鍵標怪" },
        tone: "combat",
        speech: "唔……好濃的黏液怪氣味！前面黑霧裡一定蹲著魔物……",
        sysTag: "系統提示 4 / 5 · 魔物與先手偷襲",
        sysText: "腳下「紅色數字 1」表示附近有 1 隻魔物！試試「右鍵點擊」前方迷霧格標出「怪」（也可直接踏入戰鬥），提前標出可觸發先手偷襲！",
        status: "右鍵點擊前方迷霧格標出「怪」，或直接左鍵迎戰。"
      };
    }

    if (!monsterTile.cleared) {
      return {
        key: "corridor-fight-monster",
        pose: "combat",
        target: { type: "tile", r: 1, c: 5, label: "先手偷襲" },
        tone: "combat",
        speech: "位置記牢了！趁牠還沒發現，先下手為強！",
        sysTag: "系統提示 4 / 5 · 發動偷襲",
        sysText: "已標出魔物位置！現在左鍵點擊前方「怪」格踏入戰鬥，將獲得先手揮擊＋首回合眩暈敵人！",
        status: "左鍵點擊前方「怪」格觸發先手偷襲戰鬥。"
      };
    }

    if (!stairsTile.revealed || state.phase === "explore") {
      return {
        key: "corridor-stairs",
        pose: "happy",
        target: { type: "tile", r: 1, c: 6, label: "爬向上層" },
        tone: "stairs",
        speech: "呼……總算解決牠了！前面有微風吹下來，一定是通往上層的石階！",
        sysTag: "系統提示 5 / 5 · 離開教學通道",
        sysText: "點擊前方格子踏上向上階梯，正式踏入 B03F 開始三層逃生之旅！（上樓後生命與嗅探將自動回滿）",
        status: "點擊前方格子踏上階梯，進入正式關卡 B03F！"
      };
    }

    return null;
  }

  function syncTutorialGuide(forceSpeak) {
    if (!state) return;
    const prevKey = state.tutorialGuide ? state.tutorialGuide.key : null;
    const next = computeTutorialGuide();
    state.tutorialGuide = next;
    if (!next) return;
    if (state.phase === "explore" && (forceSpeak || next.key !== prevKey)) {
      if (next.pose && !state.isWalking) {
        setHeroPose(next.pose);
      }
      Renderer.setStatus(next.status);
      if (!storyQueue) {
        heroSay(next.speech, next.tone, 14000, true);
      }
    }
  }

  function advanceTutIntro() {
    if (!state || state.tutIntroStep >= 3) return;
    Audio.flag();
    state.tutIntroStep++;
    syncTutorialGuide(true);
    renderAll();
  }

  function skipTutIntro() {
    if (!state || state.tutIntroStep >= 3) return;
    Audio.flag();
    state.tutIntroStep = 3;
    setHeroPose("idle");
    syncTutorialGuide(true);
    renderAll();
  }

  function safeFlood(r, c) {
    const cfg = CONFIG.FLOORS[state.floorIndex];
    if (cfg && cfg.tutorial) return 0;
    return Dungeon.floodRevealSafe(state.grid, r, c);
  }

  function addItem(id, qty) {
    state.inventory[id] = (state.inventory[id] || 0) + (qty || 1);
  }

  function consumeItem(id) {
    if (!state.inventory[id] || state.inventory[id] <= 0) return false;
    state.inventory[id]--;
    if (state.inventory[id] <= 0) delete state.inventory[id];
    return true;
  }

  function stopWalk() {
    moveToken++;
    FPV.cancelTween();
    if (state) state.isWalking = false;
  }

  function triggerIntroFallDamage(delayMs) {
    if (fallDmgTimer !== null) {
      clearTimeout(fallDmgTimer);
      fallDmgTimer = null;
    }
    const targetRunState = state;
    if (!targetRunState || targetRunState.fallDamaged) return;
    fallDmgTimer = setTimeout(() => {
      fallDmgTimer = null;
      if (!state || state !== targetRunState || state.fallDamaged) return;
      state.fallDamaged = true;
      const dmg = 10;
      state.hero.hp = Math.max(1, state.hero.hp - dmg);
      setHeroPose("fall", state.tutIntroStep > 0 ? 900 : undefined);
      Audio.hit();
      addLog(`從石橋重摔落底，受到 ${dmg} 點墜落傷害！（目前 HP ${state.hero.hp} / ${state.hero.maxHp}）`, "combat");
      renderAll("hit");
    }, typeof delayMs === "number" ? delayMs : 220);
  }

  function initRun(heroId, opts) {
    stopWalk();
    if (fallDmgTimer !== null) {
      clearTimeout(fallDmgTimer);
      fallDmgTimer = null;
    }
    Combat.cancel();
    Traps.cancel();
    Renderer.hideEventOverlay();
    Renderer.hideEndModal();
    closeJournal();

    const tpl = CONFIG.HEROES[heroId] || CONFIG.HEROES.girl;
    if (poseTimer !== null) {
      clearTimeout(poseTimer);
      poseTimer = null;
    }
    state = {
      phase: "explore",
      heroPose: "fall",
      prefs,
      hero: {
        id: tpl.id,
        name: tpl.name,
        title: tpl.title,
        race: tpl.race,
        portrait: tpl.portrait,
        poses: tpl.poses || { idle: tpl.portrait },
        maxHp: tpl.maxHp,
        hp: tpl.maxHp,
        atk: tpl.atk,
        maxWeight: tpl.maxWeight,
        qteBonusPct: tpl.qteBonusPct,
        diceBonus: tpl.diceBonus,
        blockBonus: 0,
        passive: tpl.passive
      },
      inventory: Object.assign({}, tpl.startItems),
      gear: [],
      floorIndex: 0,
      grid: [],
      playerPos: { r: 0, c: 0 },
      prevPos: { r: 0, c: 0 },
      facing: 0,
      mapLowered: false,
      isWalking: false,
      stairs: { r: 0, c: 0 },
      mode: "move",
      armedItem: null,
      sniffMode: false,
      sniffCharges: 2,
      revealProgress: 0,
      floorSurprises: 0,
      fallDamaged: false,
      tutHealed: false,
      tutIntroStep: 0,
      tutorialGuide: null,
      stats: { steps: 0, kills: 0, disarms: 0, chests: 0 },
      log: []
    };

    loadFloor(0);
    lastHeroHp = state.hero.hp;
    lastEnemyRef = null;
    Audio.setBgm("explore");
    addLog(`${tpl.name} 跌落到昏暗的塌方通道中，準備尋路返回上層與隊友會合。`, "stairs");
    syncTutorialGuide(true);
    renderAll();
    if (!opts || !opts.deferFallDamage) {
      triggerIntroFallDamage(240);
    }
  }

  function loadFloor(floorIndex) {
    const built = Dungeon.generateFloor(floorIndex);
    state.floorIndex = floorIndex;
    state.grid = built.grid;
    state.playerPos = { r: built.start.r, c: built.start.c };
    state.prevPos = { r: built.start.r, c: built.start.c };
    state.stairs = built.stairs;
    state.armedItem = null;
    state.sniffMode = false;
    state.mapLowered = false;
    state.isWalking = false;
    state.floorSurprises = 0;
    state.phase = "explore";

    state.facing = 0;
    for (let dir = 0; dir < 4; dir++) {
      const fv = FPV.FACING_VECS[dir];
      const nr = built.start.r + fv.dr;
      const nc = built.start.c + fv.dc;
      if (Dungeon.inBounds(built.grid, nr, nc) && !built.grid[nr][nc].isWall) {
        state.facing = dir;
        break;
      }
    }
    FPV.snapTo(state.playerPos, state.facing);
    if (floorIndex > 0) {
      if (floorIndex === 1) {
        state.hero.hp = state.hero.maxHp;
        state.sniffCharges = 2;
        setHeroPose("happy", 2400);
        addLog(`爬出教學通道，正式踏入 ${built.cfg.code}「${built.cfg.name}」！（生命與嗅探已回滿）`, "stairs");
        heroSay(`爬上來了！這裡是 ${built.cfg.code}，正式開始往上逃生！`, "stairs", 7500);
      } else {
        state.sniffCharges = Math.min(2, state.sniffCharges + 1);
        setHeroPose("happy", 2200);
        addLog(`攀升至 ${built.cfg.code}「${built.cfg.name}」！（嗅探充能 +1）`, "stairs");
        heroSay(`到了 ${built.cfg.code}，離地面更近一步了！`, "stairs", 7500);
      }
    }
    Renderer.setStatus(
      built.cfg.tutorial
        ? "塌方通道：點擊「繼續」或按 Space 聽米婭整理思緒。"
        : `${built.cfg.code} ${built.cfg.name}：點擊相鄰或可達迷霧格前進，右鍵標記可獲戰術優勢。`
    );
  }

  function recordRevealed(count) {
    if (count <= 0) return;
    state.revealProgress += count;
    while (state.revealProgress >= 8) {
      state.revealProgress -= 8;
      if (state.sniffCharges < 2) {
        state.sniffCharges++;
        addLog("敏銳直覺恢復：獸人嗅探充能 +1。", "normal");
        heroSay("嗅覺恢復了，可以再嗅探一次！", "trap", 3600);
      }
    }
  }

  function renderAll(fxType) {
    if (!state) return;
    syncTutorialGuide(false);
    const weight = calcWeight(state);
    Renderer.renderTopProgress(state.floorIndex, state.phase === "victory");
    Renderer.renderHeroPanel(state, weight, {
      onUseItem: handleUseItem,
      onOpenJournal: openJournal
    });
    Renderer.renderBoard(state, {
      onTileClick: handleTileClick,
      onTileRightClick: handleTileRightClick
    });
    Renderer.renderSenseAndLog(state);
    FPV.syncState(state);
    if (fxType) Renderer.flashPortrait(fxType);
    if (lastHeroHp !== null && state.hero.hp !== lastHeroHp) {
      const diff = state.hero.hp - lastHeroHp;
      const stage = document.getElementById("portrait-stage");
      Renderer.floatText(stage, diff > 0 ? `+${diff}` : `${diff}`, diff > 0 ? "heal" : "dmg");
    }
    lastHeroHp = state.hero.hp;
  }

  function refreshCombatOverlay(fxType) {
    const cs = Combat.getState();
    if (!cs) return;
    if (fxType === "hit") {
      setHeroPose("fall", 1100);
    } else if (fxType === "heal") {
      setHeroPose("happy", 1000);
    }
    const weightRatio = calcWeight(state) / state.hero.maxWeight;
    Renderer.showCombatOverlay(cs, state.hero, weightRatio, {
      onAttack: () => Combat.attack(),
      onBlock: () => Combat.block(),
      onFlee: () => Combat.flee(weightRatio)
    });
    const prevHp = lastEnemyRef === cs.enemy ? lastEnemyHp : cs.enemy.maxHp;
    if (cs.enemy.hp < prevHp) {
      const box = document.querySelector("#event-card .enemy-art-box");
      Renderer.floatText(box, `-${prevHp - cs.enemy.hp}`, "enemy-dmg");
    }
    lastEnemyRef = cs.enemy;
    lastEnemyHp = cs.enemy.hp;
    renderAll(fxType);
    Combat.clearFx();
  }

  function refreshTrapOverlay(fxType) {
    const ts = Traps.getState();
    if (!ts) return;
    if (fxType === "hit") {
      setHeroPose("fall", 1800);
    } else if (fxType === "loot") {
      setHeroPose("happy", 1800);
    }
    const hasDisarm = (state.inventory.disarm_kit || 0) > 0;
    Renderer.showTrapOverlay(ts, hasDisarm, {
      onTrigger: () => Traps.trigger(),
      onDisarm: () => {
        if (consumeItem("disarm_kit")) {
          Traps.useDisarmKit();
        }
      },
      onConfirm: () => Traps.confirmClose()
    });
    renderAll(fxType);
  }

  function arriveAtTile(r, c) {
    const t = state.grid[r][c];
    if (t.isWall) return;

    const wasFlag = t.flag;
    const wasRevealed = t.revealed;
    const wasPeeked = t.peeked;

    if (!(state.playerPos.r === r && state.playerPos.c === c)) {
      state.prevPos = { r: state.playerPos.r, c: state.playerPos.c };
      state.playerPos = { r, c };
      state.stats.steps++;
    }

    if (!wasRevealed) {
      t.revealed = true;
      t.peeked = false;
      t.flag = null;
      recordRevealed(1);
    }

    if (t.content === "empty" || t.cleared) {
      const extra = safeFlood(r, c);
      recordRevealed(extra);
      if (extra > 0) Audio.reveal();
      renderAll();
      return;
    }

    if (t.content === "monster") {
      stopWalk();
      state.phase = "combat";
      setHeroPose("combat");
      const isTutorial = !!(CONFIG.FLOORS[state.floorIndex] && CONFIG.FLOORS[state.floorIndex].tutorial);
      const knownByPeek = !wasRevealed && wasPeeked;
      const ambush = wasFlag === "monster" || knownByPeek;
      const intelSource = knownByPeek ? "peek" : wasFlag === "monster" ? "flag" : null;
      const misread = !ambush && !isTutorial && !!wasFlag && wasFlag !== t.content;
      if (!ambush) state.floorSurprises++;
      Audio.setBgm("combat");
      const enemyName = CONFIG.ENEMIES[t.entityId].name;
      const combatNote = ambush
        ? (knownByPeek ? "（已偵破 · 先手偷襲！）" : "（提前標記 · 先手偷襲！）")
        : misread
          ? "（標記判斷錯了 · 敵人搶攻！）"
          : "！";
      addLog(`遭遇「${enemyName}」${combatNote}`, "combat");
      heroSay(
        ambush
          ? `抓到你了，${enemyName}！先下手為強！`
          : misread
            ? `糟糕！標記判斷錯了……竟然是${enemyName}！`
            : `唔！前面竄出了${enemyName}！`,
        "combat",
        4800
      );
      Combat.start({
        tile: t,
        floorIndex: state.floorIndex,
        hero: state.hero,
        ambush,
        intelSource,
        misread,
        onUpdate: refreshCombatOverlay,
        onResolve: (res) => {
          Renderer.hideEventOverlay();
          if (res.outcome === "win") {
            res.tile.cleared = true;
            res.tile.flag = null;
            state.stats.kills++;
            Dungeon.recomputeHints(state.grid);
            const extra = safeFlood(res.tile.r, res.tile.c);
            recordRevealed(extra);
            addLog(`擊敗「${res.enemy.name}」！周圍魔物氣息減少。`, "combat");
            if (state.stats.kills % 3 === 0) {
              state.hero.atk += 1;
              state.hero.maxHp += 2;
              state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + 2);
              addLog("生存經驗提升：攻擊 +1，最大生命 +2！", "stairs");
              heroSay("越來越順手了！感覺變強了一些！", "stairs", 4200);
            } else {
              heroSay(`呼……總算解決了${res.enemy.name}！`, "combat", 3800);
            }
            state.phase = "explore";
            Audio.setBgm("explore");
            setHeroPose("happy", 2200);
            Renderer.setStatus(`擊敗了 ${res.enemy.name}，繼續向上探索！`);
            renderAll("loot");
          } else if (res.outcome === "flee") {
            state.playerPos = { r: state.prevPos.r, c: state.prevPos.c };
            FPV.snapTo(state.playerPos, state.facing);
            addLog("成功脫離戰鬥，退回安全格（魔物位置已暴露）。", "normal");
            heroSay("先撤回來！至少知道牠躲在哪了。", "normal", 3800);
            state.phase = "explore";
            Audio.setBgm("explore");
            setHeroPose("idle");
            Renderer.setStatus("已退回上一格，地圖上已標出魔物位置。");
            renderAll();
          } else {
            state.phase = "defeat";
            setHeroPose("fall");
            Audio.defeat();
            renderAll("hit");
            Renderer.showEndModal(false, state);
          }
        }
      });
      return;
    }

    if (t.content === "trap") {
      stopWalk();
      state.phase = "trap";
      const isTutorial = !!(CONFIG.FLOORS[state.floorIndex] && CONFIG.FLOORS[state.floorIndex].tutorial);
      const knownByPeek = !wasRevealed && wasPeeked;
      const flagged = wasFlag === "trap" || knownByPeek;
      const intelSource = knownByPeek ? "peek" : wasFlag === "trap" ? "flag" : null;
      const misread = !flagged && !isTutorial && !!wasFlag && wasFlag !== t.content;
      if (!flagged) state.floorSurprises++;
      const overweight = calcWeight(state) > state.hero.maxWeight;
      const trapName = CONFIG.TRAPS[t.entityId].name;
      const trapNote = flagged
        ? (knownByPeek ? "（已偵破 · 判定放寬！）" : "（提前標記 · 判定放寬！）")
        : misread
          ? "（標記判斷錯了 · 判定收緊！）"
          : "！";
      addLog(`觸發「${trapName}」${trapNote}`, "trap");
      heroSay(
        flagged
          ? `早就注意到這個${trapName}了，看我拆掉它！`
          : misread
            ? `糟糕！標記判斷錯了，竟然是${trapName}！`
            : `哇！踩到${trapName}了，快躲開！`,
        "trap",
        4500
      );
      Traps.start({
        tile: t,
        floorIndex: state.floorIndex,
        hero: state.hero,
        flagged,
        intelSource,
        misread,
        overweight,
        onUpdate: refreshTrapOverlay,
        onResolve: (res) => {
          Renderer.hideEventOverlay();
          if (res.dmg > 0) {
            state.hero.hp = Math.max(0, state.hero.hp - res.dmg);
          }
          res.tile.cleared = true;
          res.tile.flag = null;
          Dungeon.recomputeHints(state.grid);

          if (res.tier === "perfect") {
            state.stats.disarms++;
            addItem("pebble", 1);
            addLog(`完美拆解「${res.trap.name}」！回收 1 顆探路石子。`, "trap");
            heroSay("完美避開！還順手撿了顆探路石子！", "trap", 4000);
          } else if (res.tier === "pass") {
            state.stats.disarms++;
            addLog(`成功避開「${res.trap.name}」。`, "trap");
            heroSay("呼……好險，平安躲過了！", "trap", 3600);
          } else {
            addLog(`「${res.trap.name}」造成 ${res.dmg} 點傷害！`, "combat");
            heroSay(`嗚痛……被${res.trap.name}擦到了！`, "combat", 4000);
          }

          if (state.hero.hp <= 0) {
            state.phase = "defeat";
            setHeroPose("fall");
            Audio.defeat();
            renderAll("hit");
            Renderer.showEndModal(false, state);
            return;
          }

          const extra = safeFlood(res.tile.r, res.tile.c);
          recordRevealed(extra);
          state.phase = "explore";
          Renderer.setStatus("機關已處理，繼續探索迷宮。");
          renderAll();
        }
      });
      return;
    }

    if (t.content === "chest") {
      stopWalk();
      state.phase = "chest";
      setHeroPose("happy", 3200);
      Audio.chest();
      const isTutorial = !!(CONFIG.FLOORS[state.floorIndex] && CONFIG.FLOORS[state.floorIndex].tutorial);
      let loot;
      let note;
      if (isTutorial) {
        const it = CONFIG.ITEMS.potion;
        loot = { kind: "item", id: it.id, name: it.name, desc: it.desc, glyph: it.glyph, qty: 1, weight: it.weight };
        note = "「萬一摔傷了千萬別硬撐！把這瓶治療藥水先喝下去恢復體力再走！」—— 牧師姐姐的叮囑";
      } else {
        loot = rollLoot();
        note = CONFIG.PARTY_NOTES[Math.floor(Math.random() * CONFIG.PARTY_NOTES.length)];
      }
      const overAfter = calcWeight(state) + loot.weight > state.hero.maxWeight;
      renderAll("loot");

      Renderer.showChestOverlay(loot, note, overAfter, () => {
        Audio.item();
        if (loot.kind === "gear") {
          state.gear.push(loot.id);
          CONFIG.GEAR[loot.id].apply(state.hero);
          addLog(`裝備了隊友留下的「${loot.name}」！（${loot.desc}）`, "chest");
          heroSay(`是隊友留下的「${loot.name}」，先借我用一下！`, "chest", 4500);
        } else {
          addItem(loot.id, loot.qty);
          addLog(`拾取寶箱物資：${loot.name} ×${loot.qty}。`, "chest");
          if (!isTutorial) {
            heroSay(`太好了！拿到「${loot.name}」×${loot.qty}！`, "chest", 4200);
          }
        }
        t.cleared = true;
        t.flag = null;
        state.stats.chests++;
        Dungeon.recomputeHints(state.grid);
        const extra = safeFlood(t.r, t.c);
        recordRevealed(extra);
        Renderer.hideEventOverlay();
        state.phase = "explore";
        Renderer.setStatus(`獲得了 ${loot.name}！`);
        renderAll("loot");
      });
      return;
    }

    if (t.content === "stairs") {
      stopWalk();
      state.phase = "stairs";
      setHeroPose("happy", 3400);
      const curCfg = CONFIG.FLOORS[state.floorIndex];
      const nextCfg = CONFIG.FLOORS[state.floorIndex + 1] || null;
      Audio.stairs();
      heroSay(
        curCfg.tutorial
          ? "找到爬出通道的石階了！上去就正式開始逃生！"
          : nextCfg
            ? "找到向上的階梯了！可以往上爬了！"
            : "上面有光！那就是回地面的出口！",
        "stairs",
        7500
      );
      renderAll();

      Renderer.showStairsOverlay(
        curCfg,
        nextCfg,
        () => {
          Renderer.hideEventOverlay();
          if (!curCfg.tutorial && state.floorSurprises === 0) {
            state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + 6);
            addItem("pebble", 1);
            addLog("完美偵察：本層零意外遭遇！回復 6 HP，獲得 1 顆探路石子。", "stairs");
            heroSay("這一層全都看穿了！回復 6 HP，還撿了 1 顆探路石子！", "stairs", 4500);
          }
          if (nextCfg) {
            const nextIdx = state.floorIndex + 1;
            const transitionText = curCfg.tutorial
              ? `爬出塌方通道，真正的古代迷宮【${nextCfg.code} · ${nextCfg.name}】在眼前展開！${state.hero.name}整理好行囊（體力與嗅探已回滿），只要往上突破三層就能重返地面！`
              : nextIdx === 2
                ? `順著潮濕石階一路向上，金屬齒輪摩擦的回響越來越近——前方就是【${nextCfg.code} · ${nextCfg.name}】。${state.hero.name}緊緊背好隊友的行李，準備迎接更密集的機關！`
                : `穿過深暗的迴廊，一絲帶著地表青草氣息的微風從頭頂豎井吹落下來！前方就是最後一層【${nextCfg.code} · ${nextCfg.name}】——再爬上去就能與隊友會合了！`;
            playStory(
              [{
                image: "assets/story-ascend.jpg",
                eyebrow: `INTERLUDE // ${curCfg.code} → ${nextCfg.code}`,
                title: curCfg.tutorial ? `正式啟程：踏入 ${nextCfg.code} ${nextCfg.name}` : `向上攀登：前往 ${nextCfg.code} ${nextCfg.name}`,
                text: transitionText,
                finishLabel: `踏入 ${nextCfg.code} ›`
              }],
              () => {
                loadFloor(nextIdx);
                renderAll("heal");
                Renderer.showFloorBanner(CONFIG.FLOORS[nextIdx].code, CONFIG.FLOORS[nextIdx].name);
              }
            );
          } else {
            state.phase = "victory";
            setHeroPose("happy");
            Audio.victory();
            addLog("逃出深淵！成功與冒險者小隊會合！", "stairs");
            renderAll("loot");
            Renderer.showEndModal(true, state);
          }
        },
        () => {
          Renderer.hideEventOverlay();
          state.phase = "explore";
          renderAll();
        }
      );
    }
  }

  function rollLoot() {
    const missingGear = Object.keys(CONFIG.GEAR).filter((id) => !state.gear.includes(id));
    if (missingGear.length > 0 && Math.random() < 0.28) {
      const gid = missingGear[Math.floor(Math.random() * missingGear.length)];
      const g = CONFIG.GEAR[gid];
      return { kind: "gear", id: gid, name: g.name, desc: g.desc, glyph: "裝", qty: 1, weight: g.weight };
    }
    const table = [
      { id: "potion", qty: 1, w: 22 },
      { id: "pebble", qty: 2, w: 20 },
      { id: "firebomb", qty: 1, w: 16 },
      { id: "disarm_kit", qty: 1, w: 16 },
      { id: "ration", qty: 1, w: 12 },
      { id: "reveal_dust", qty: 1, w: 8 },
      { id: "smoke_bomb", qty: 1, w: 6 }
    ];
    const sum = table.reduce((a, b) => a + b.w, 0);
    let r = Math.random() * sum;
    let pick = table[0];
    for (const row of table) {
      r -= row.w;
      if (r <= 0) { pick = row; break; }
    }
    const it = CONFIG.ITEMS[pick.id];
    return { kind: "item", id: it.id, name: it.name, desc: it.desc, glyph: it.glyph, qty: pick.qty, weight: it.weight * pick.qty };
  }

  async function walkPath(path, keepFacing) {
    if (!path || path.length === 0 || !state || state.phase !== "explore") return;
    if (state.isWalking) return;

    const myToken = ++moveToken;
    if (state.heroPose === "fall") setHeroPose("idle");
    state.isWalking = true;
    Renderer.setStatus(prefs.autoLowerMap ? "收起地圖，正在向目標格前進……" : "正在向目標格前進……");
    renderAll();

    if (!state.mapLowered && prefs.autoLowerMap) {
      await sleep(130);
      if (myToken !== moveToken || !state || state.phase !== "explore") return;
    }

    for (let i = 0; i < path.length; i++) {
      if (myToken !== moveToken || !state || state.phase !== "explore") return;
      const from = { r: state.playerPos.r, c: state.playerPos.c };
      const to = path[i];
      const dr = to.r - from.r;
      const dc = to.c - from.c;

      if (!keepFacing) {
        let nextFacing = state.facing;
        if (dr < 0) nextFacing = 0;
        else if (dc > 0) nextFacing = 1;
        else if (dr > 0) nextFacing = 2;
        else if (dc < 0) nextFacing = 3;

        if (nextFacing !== state.facing) {
          state.facing = nextFacing;
          renderAll();
          await FPV.animateTurn(nextFacing);
          if (myToken !== moveToken || !state || state.phase !== "explore") return;
        }
      }

      Audio.step();
      await FPV.animateMove(from, to, 270);
      if (myToken !== moveToken || !state || state.phase !== "explore") return;

      arriveAtTile(to.r, to.c);
      if (state.phase !== "explore") return;
    }

    if (myToken === moveToken && state && state.phase === "explore") {
      if (!state.mapLowered && prefs.autoLowerMap) {
        await sleep(220);
      }
      if (myToken === moveToken && state && state.phase === "explore") {
        state.isWalking = false;
        const tutNow = computeTutorialGuide();
        Renderer.setStatus(
          tutNow
            ? tutNow.status
            : state.mapLowered
              ? "安全抵達目前格，可繼續漫遊或按 M 舉起地圖。"
              : "安全抵達，已重新展開便攜迷宮圖。"
        );
        renderAll();
      }
    }
  }

  function peekTile(r, c, sourceLabel) {
    const t = state.grid[r][c];
    if (t.isWall || t.revealed || t.peeked) return false;
    t.peeked = true;
    if (t.content === "monster" || t.content === "trap" || t.content === "chest") {
      t.flag = t.content;
    } else {
      t.flag = null;
    }
    if (sourceLabel === "獸人嗅探") {
      Audio.sniff();
    } else {
      Audio.reveal();
    }
    const labelMap = {
      monster: "魔物！",
      trap: "機關陷阱！",
      chest: "寶箱！",
      stairs: "向上階梯！",
      empty: "安全空地。"
    };
    addLog(`${sourceLabel}探查到：${labelMap[t.content] || "未知"}`, t.content === "chest" ? "chest" : t.content === "trap" ? "trap" : t.content === "monster" ? "combat" : "normal");
    const speechMap = {
      monster: sourceLabel === "探路石子" ? "石子砸到東西了……前面藏著魔物！" : "聞到血腥味了，那邊藏著魔物！",
      trap:    sourceLabel === "探路石子" ? "喀噠一聲！石子觸發了機關聲，那邊是陷阱！" : "聽到機括聲響了，那邊有機關陷阱！",
      chest:   "嗅到好東西的氣味！那邊有個寶箱！",
      stairs:  "有風從上面吹下來……那邊是向上階梯！",
      empty:   "嗯，那邊安安靜靜的，可以放心走。"
    };
    const toneMap = { monster: "combat", trap: "trap", chest: "chest", stairs: "stairs", empty: "normal" };
    setHeroPose("sniff", 1800);
    heroSay(speechMap[t.content] || "好像探查到什麼了。", toneMap[t.content] || "normal", 7500);
    if (t.content === "empty" && t.monsterCount === 0 && t.trapCount === 0) {
      t.revealed = true;
      t.peeked = false;
      const extra = safeFlood(r, c);
      recordRevealed(extra + 1);
    }
    return true;
  }

  function handleTileClick(r, c) {
    if (!state || state.phase !== "explore" || state.isWalking) return;
    if (CONFIG.FLOORS[state.floorIndex].tutorial && state.tutIntroStep < 3) {
      advanceTutIntro();
      return;
    }
    const t = state.grid[r][c];
    if (t.isWall) return;

    if (state.armedItem === "pebble") {
      const dist = Math.abs(r - state.playerPos.r) + Math.abs(c - state.playerPos.c);
      if (t.revealed || t.peeked) {
        Renderer.setStatus("請選擇尚未探索的迷霧格投擲探路石子。");
        return;
      }
      if (dist > CONFIG.PEBBLE_RANGE) {
        Renderer.setStatus(`探路石子最多只能扔到 ${CONFIG.PEBBLE_RANGE} 格內的迷霧格。`);
        return;
      }
      if (consumeItem("pebble")) {
        state.armedItem = null;
        peekTile(r, c, "探路石子");
        Renderer.setStatus("探路石子落定，已安全窺探目標格！");
        renderAll();
      }
      return;
    }

    if (state.sniffMode) {
      const dist = Math.abs(r - state.playerPos.r) + Math.abs(c - state.playerPos.c);
      if (t.revealed || t.peeked || dist > 2) {
        Renderer.setStatus("獸人嗅探只能用於距離 2 格內的迷霧格。");
        return;
      }
      if (state.sniffCharges > 0) {
        state.sniffCharges--;
        state.sniffMode = false;
        peekTile(r, c, "獸人嗅探");
        Renderer.setStatus("嗅探完成！不觸發事件就得知了該格真相。");
        renderAll();
      }
      return;
    }

    if (state.mode === "flag" && !t.revealed && !t.peeked) {
      handleTileRightClick(r, c);
      return;
    }

    if (r === state.playerPos.r && c === state.playerPos.c && t.content === "stairs") {
      arriveAtTile(r, c);
      return;
    }

    const path = Dungeon.findPath(state.grid, state.playerPos, { r, c });
    if (!path) {
      Renderer.setStatus("只能移動到與已探索區域相連的格子（牆壁不可通行）。");
      return;
    }
    walkPath(path);
  }

  function handleTileRightClick(r, c) {
    if (!state || state.phase !== "explore") return;
    const t = state.grid[r][c];
    if (t.isWall || t.revealed || t.peeked) return;
    const cycle = [null, "monster", "trap", "chest"];
    const next = cycle[(cycle.indexOf(t.flag) + 1) % cycle.length];
    t.flag = next;
    Audio.flag();
    const names = {
      monster: "魔物（踏入可先手偷襲，標錯將受懲罰）",
      trap: "陷阱（踏入放寬判定，標錯將受懲罰）",
      chest: "寶箱（標錯踏入怪/陷將受懲罰）",
      null: "已清除標記"
    };
    Renderer.setStatus(`標記更新：${names[String(next)]}`);
    renderAll();
  }

  function handleUseItem(itemId) {
    if (!state || !state.inventory[itemId]) return;
    const it = CONFIG.ITEMS[itemId];

    if (itemId === "potion") {
      if (state.phase === "combat" && !Combat.canAct()) return;
      if (state.hero.hp >= state.hero.maxHp) {
        Renderer.setStatus("生命值已滿，無需飲用藥水。");
        return;
      }
      consumeItem("potion");
      const heal = 10;
      state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + heal);
      state.tutHealed = true;
      Audio.heal();
      setHeroPose("happy", 1800);
      addLog(`飲用治療藥水，回復 ${heal} 點生命值。`, "normal");
      heroSay("咕嚕咕嚕……好多了，傷口不痛了！繼續加油！", "chest", 4200);
      if (state.phase === "combat") {
        Combat.useItem("potion");
      } else {
        Renderer.setStatus(`生命值回復 +${heal}！`);
        renderAll("heal");
      }
      return;
    }

    if (itemId === "ration" && state.phase === "explore") {
      consumeItem("ration");
      state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + 6);
      state.sniffCharges = Math.min(2, state.sniffCharges + 1);
      Audio.heal();
      setHeroPose("happy", 1800);
      addLog("享用行軍乾糧：回復 6 HP，獸人嗅探充能 +1。", "normal");
      heroSay("吃點乾糧補補體力，鼻子也變靈了！", "chest", 3800);
      Renderer.setStatus("體力恢復！HP +6，嗅探 +1。");
      renderAll("heal");
      return;
    }

    if (itemId === "pebble" && state.phase === "explore") {
      state.sniffMode = false;
      state.armedItem = state.armedItem === "pebble" ? null : "pebble";
      if (state.armedItem && state.mapLowered) state.mapLowered = false;
      setHeroPose(state.armedItem ? "sniff" : "idle");
      Renderer.setStatus(state.armedItem ? `已拿起探路石子：點擊 ${CONFIG.PEBBLE_RANGE} 格內任意迷霧格窺探真相（Esc 取消）。` : "已收回探路石子。");
      renderAll();
      return;
    }

    if (itemId === "reveal_dust" && state.phase === "explore") {
      let count = 0;
      let foundKinds = new Set();
      for (const [dr, dc] of Dungeon.DIRS_8) {
        const nr = state.playerPos.r + dr;
        const nc = state.playerPos.c + dc;
        if (Dungeon.inBounds(state.grid, nr, nc)) {
          const targetTile = state.grid[nr][nc];
          if (peekTile(nr, nc, "透視粉塵")) {
            count++;
            if (targetTile.content !== "empty") foundKinds.add(targetTile.content);
          }
        }
      }
      if (count === 0) {
        Renderer.setStatus("周圍沒有未探索的迷霧格，省下了透視粉塵。");
        heroSay("周圍都看清了，省下這份粉塵吧。", "normal", 3200);
        return;
      }
      consumeItem("reveal_dust");
      if (foundKinds.has("monster") || foundKinds.has("trap")) {
        heroSay(`粉塵顯形了！周圍 ${count} 格藏著危險，小心！`, "combat", 4600);
      } else if (foundKinds.has("chest")) {
        heroSay(`粉塵亮起來了！周圍 ${count} 格裡有寶箱！`, "chest", 4600);
      } else {
        heroSay(`撒出透視粉塵，周圍 ${count} 格都很安全！`, "trap", 4200);
      }
      Renderer.setStatus(`透視粉塵散開，安全顯現了周圍 ${count} 格！`);
      renderAll("loot");
      return;
    }

    if ((itemId === "firebomb" || itemId === "smoke_bomb") && state.phase === "combat") {
      if (!Combat.canAct()) return;
      if (consumeItem(itemId)) {
        heroSay(itemId === "firebomb" ? "借用一下法師姐姐的火焰瓶——接招！" : "煙霧彈！趁現在快溜！", "combat", 3800);
        Combat.useItem(itemId);
      }
      return;
    }

    if (itemId === "disarm_kit" && state.phase === "trap") {
      const ts = Traps.getState();
      if (!ts || ts.resolved || ts.rolling) return;
      if (consumeItem("disarm_kit")) {
        heroSay("用拆解工具卡住機括——搞定！", "trap", 3800);
        Traps.useDisarmKit();
      }
      return;
    }

    Renderer.setStatus(`「${it.name}」目前時機無法使用。`);
  }

  async function moveByDelta(dr, dc) {
    if (!state || state.phase !== "explore" || state.isWalking) return;
    const nr = state.playerPos.r + dr;
    const nc = state.playerPos.c + dc;
    let targetFacing = state.facing;
    if (dr < 0) targetFacing = 0;
    else if (dc > 0) targetFacing = 1;
    else if (dr > 0) targetFacing = 2;
    else if (dc < 0) targetFacing = 3;

    if (!Dungeon.inBounds(state.grid, nr, nc) || state.grid[nr][nc].isWall) {
      if (targetFacing !== state.facing) {
        const myToken = ++moveToken;
        state.isWalking = true;
        state.facing = targetFacing;
        renderAll();
        await FPV.animateTurn(targetFacing);
        if (myToken === moveToken && state && state.phase === "explore") {
          state.isWalking = false;
          renderAll();
        }
      }
      return;
    }
    walkPath([{ r: nr, c: nc }], false);
  }

  async function turnFacing(delta) {
    if (!state || state.phase !== "explore" || state.isWalking) return;
    const myToken = ++moveToken;
    if (state.heroPose === "fall") setHeroPose("idle");
    state.isWalking = true;
    state.facing = (state.facing + delta + 4) % 4;
    Audio.flag();
    renderAll();
    await FPV.animateTurn(state.facing);
    if (myToken === moveToken && state && state.phase === "explore") {
      state.isWalking = false;
      renderAll();
    }
  }

  function stepForward(sign) {
    if (!state || state.phase !== "explore" || state.isWalking) return;
    const fv = FPV.FACING_VECS[state.facing];
    const nr = state.playerPos.r + fv.dr * sign;
    const nc = state.playerPos.c + fv.dc * sign;
    if (!Dungeon.inBounds(state.grid, nr, nc) || state.grid[nr][nc].isWall) {
      Renderer.setStatus("前方是牆壁，無法前進。試試轉向或查看地圖！");
      return;
    }
    walkPath([{ r: nr, c: nc }], sign < 0);
  }

  function toggleMapLowered() {
    if (!state || state.phase !== "explore") return;
    state.mapLowered = !state.mapLowered;
    Audio.flag();
    Renderer.setStatus(
      state.mapLowered
        ? "已收起地圖：全螢幕第一人稱視野（W前進 / A左轉 / D右轉 / M舉起地圖）。"
        : "已舉起便攜迷宮圖：底層同步顯示第一人稱偽3D走廊。"
    );
    renderAll();
  }

  function preloadImages() {
    const urls = new Set([
      "assets/story-intro.jpg",
      "assets/story-ascend.jpg",
      "assets/story-victory.jpg",
      "assets/story-defeat.jpg"
    ]);
    for (const h of Object.values(CONFIG.HEROES)) {
      if (h.portrait) urls.add(h.portrait);
      for (const p of Object.values(h.poses || {})) {
        if (p) urls.add(p);
      }
    }
    for (const e of Object.values(CONFIG.ENEMIES)) {
      if (e.image) urls.add(e.image);
    }
    for (const src of urls) {
      const im = new Image();
      im.src = src;
    }
  }

  function wireUI() {
    preloadImages();
    applyPrefs();
    FPV.init(document.getElementById("fpv-canvas"));
    const selectHero = (id) => {
      selectedHeroId = id;
      Renderer.renderHeroSelect(selectedHeroId, selectHero);
    };
    Renderer.renderHeroSelect(selectedHeroId, selectHero);

    document.getElementById("btn-start-game").addEventListener("click", () => {
      document.getElementById("title-overlay").classList.add("hidden");
      Audio.stairs();
      const tpl = CONFIG.HEROES[selectedHeroId] || CONFIG.HEROES.girl;
      initRun(selectedHeroId, { deferFallDamage: true });
      playStory(
        [
          {
            image: "assets/story-intro.jpg",
            eyebrow: "PROLOGUE // 意外塌方",
            title: "墜入迷宮最深淵",
            text: `冒險者小隊深入古代迷宮時石橋驟然崩裂！負責背負全隊行李的${tpl.title}「${tpl.name}」腳下一空，緊抱著大背囊直直跌入漆黑深淵。`
          },
          {
            image: "assets/story-intro.jpg",
            eyebrow: "PROLOGUE // 失足墜落",
            title: "墜入深淵通道",
            text: "「堅持住！我們在上面找路接應——！」隊友的呼喊在石塊轟鳴中漸漸遠去，四周很快陷入一片漆黑與寂靜……",
            finishLabel: "醒過來 ›"
          }
        ],
        () => {
          state.tutIntroStep = 0;
          setHeroPose("fall");
          syncTutorialGuide(true);
          renderAll();
          Renderer.showFloorBanner(CONFIG.FLOORS[0].code, CONFIG.FLOORS[0].name);
          triggerIntroFallDamage(260);
        }
      );
    });

    document.getElementById("btn-story-next").addEventListener("click", advanceStory);
    document.getElementById("btn-story-skip").addEventListener("click", skipStory);
    document.getElementById("btn-tut-next").addEventListener("click", advanceTutIntro);
    document.getElementById("btn-tut-skip").addEventListener("click", skipTutIntro);

    // Settings Modal Wiring
    document.getElementById("btn-settings").addEventListener("click", () => openSettings("prefs"));
    document.getElementById("btn-close-settings").addEventListener("click", closeSettings);
    document.querySelectorAll(".settings-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchSettingsTab(btn.dataset.tab));
    });

    document.getElementById("set-bgm-toggle").addEventListener("click", () => {
      prefs.bgmOn = !prefs.bgmOn;
      applyPrefs();
    });
    document.getElementById("set-sfx-toggle").addEventListener("click", () => {
      prefs.sfxOn = !prefs.sfxOn;
      applyPrefs();
    });
    document.getElementById("btn-test-sfx").addEventListener("click", () => {
      Audio.sniff();
    });
    document.getElementById("set-bgm-vol").addEventListener("input", (e) => {
      prefs.bgmVol = Number(e.target.value);
      if (prefs.bgmVol > 0 && !prefs.bgmOn) prefs.bgmOn = true;
      applyPrefs();
    });
    document.getElementById("set-sfx-vol").addEventListener("input", (e) => {
      prefs.sfxVol = Number(e.target.value);
      if (prefs.sfxVol > 0 && !prefs.sfxOn) prefs.sfxOn = true;
      applyPrefs();
    });
    document.getElementById("set-breath-toggle").addEventListener("click", () => {
      prefs.mapBreath = !prefs.mapBreath;
      applyPrefs();
    });
    document.getElementById("set-autolower-toggle").addEventListener("click", () => {
      prefs.autoLowerMap = !prefs.autoLowerMap;
      applyPrefs();
      if (state) renderAll();
    });
    document.getElementById("btn-set-restart").addEventListener("click", () => {
      closeSettings();
      if (!state) return;
      initRun(state.hero.id);
      Renderer.showFloorBanner(CONFIG.FLOORS[0].code, CONFIG.FLOORS[0].name);
    });
    document.getElementById("btn-set-title").addEventListener("click", () => {
      closeSettings();
      closeJournal();
      document.getElementById("title-overlay").classList.remove("hidden");
    });

    // Journal Modal Wiring
    document.getElementById("btn-close-journal").addEventListener("click", closeJournal);

    document.getElementById("btn-restart").addEventListener("click", () => {
      if (!state) return;
      initRun(state.hero.id);
      Renderer.showFloorBanner(CONFIG.FLOORS[0].code, CONFIG.FLOORS[0].name);
    });

    document.getElementById("btn-end-restart").addEventListener("click", () => {
      initRun(state ? state.hero.id : selectedHeroId);
      Renderer.showFloorBanner(CONFIG.FLOORS[0].code, CONFIG.FLOORS[0].name);
    });
    document.getElementById("btn-end-select").addEventListener("click", () => {
      Renderer.hideEndModal();
      document.getElementById("title-overlay").classList.remove("hidden");
    });

    document.getElementById("tool-move").addEventListener("click", () => {
      if (!state) return;
      state.mode = "move";
      state.armedItem = null;
      state.sniffMode = false;
      Renderer.setStatus("移動模式：點擊迷霧格探索，右鍵可標記。");
      renderAll();
    });

    document.getElementById("tool-flag").addEventListener("click", () => {
      if (!state) return;
      state.mode = state.mode === "flag" ? "move" : "flag";
      state.armedItem = null;
      state.sniffMode = false;
      Renderer.setStatus(state.mode === "flag" ? "標記模式：左鍵迷霧格循環放置 怪 / 陷 / 箱 標記。" : "已切回移動模式。");
      renderAll();
    });

    document.getElementById("tool-sniff").addEventListener("click", () => {
      if (!state || state.phase !== "explore" || state.sniffCharges <= 0) return;
      if (CONFIG.FLOORS[state.floorIndex].tutorial && state.tutIntroStep < 3) return;
      state.armedItem = null;
      state.sniffMode = !state.sniffMode;
      if (state.sniffMode && state.mapLowered) state.mapLowered = false;
      setHeroPose(state.sniffMode ? "sniff" : "idle");
      Renderer.setStatus(state.sniffMode ? "獸人嗅探：點擊距離 2 格內任意迷霧格窺探真相（Esc 取消）。" : "已取消嗅探。");
      renderAll();
    });

    document.getElementById("tool-map-toggle").addEventListener("click", toggleMapLowered);
    document.getElementById("fpv-raise-map").addEventListener("click", toggleMapLowered);
    document.getElementById("fpv-turn-left").addEventListener("click", () => turnFacing(-1));
    document.getElementById("fpv-turn-right").addEventListener("click", () => turnFacing(1));
    document.getElementById("fpv-step-fwd").addEventListener("click", () => stepForward(1));

    window.addEventListener("keydown", (e) => {
      if (storyQueue) {
        if (e.code === "Space" || e.key === "Enter") {
          e.preventDefault();
          advanceStory();
        } else if (e.key === "Escape") {
          e.preventDefault();
          skipStory();
        }
        return;
      }
      if (e.key === "Escape") {
        if (!document.getElementById("settings-overlay").classList.contains("hidden")) {
          closeSettings();
          return;
        }
        if (!document.getElementById("journal-overlay").classList.contains("hidden")) {
          closeJournal();
          return;
        }
        if (state && (state.armedItem || state.sniffMode)) {
          state.armedItem = null;
          state.sniffMode = false;
          setHeroPose("idle");
          Renderer.setStatus("已取消瞄準。");
          renderAll();
        }
        return;
      }
      if (!state) return;
      if (!document.getElementById("settings-overlay").classList.contains("hidden")) return;
      if (!document.getElementById("journal-overlay").classList.contains("hidden")) return;

      if (state.phase !== "explore") return;
      if (CONFIG.FLOORS[state.floorIndex].tutorial && state.tutIntroStep < 3) {
        if (e.code === "Space" || e.key === "Enter") {
          e.preventDefault();
          advanceTutIntro();
        } else if (e.key === "Escape") {
          e.preventDefault();
          skipTutIntro();
        }
        return;
      }
      const k = e.key.toLowerCase();
      if (k === "m") { e.preventDefault(); toggleMapLowered(); return; }
      if (k === "f") { document.getElementById("tool-flag").click(); return; }
      if (k === "q") { document.getElementById("tool-sniff").click(); return; }

      if (state.mapLowered) {
        if (k === "w" || e.key === "ArrowUp") { e.preventDefault(); stepForward(1); }
        else if (k === "s" || e.key === "ArrowDown") { e.preventDefault(); stepForward(-1); }
        else if (k === "a" || e.key === "ArrowLeft") { e.preventDefault(); turnFacing(-1); }
        else if (k === "d" || e.key === "ArrowRight") { e.preventDefault(); turnFacing(1); }
      } else {
        if (k === "w" || e.key === "ArrowUp") { e.preventDefault(); moveByDelta(-1, 0); }
        else if (k === "s" || e.key === "ArrowDown") { e.preventDefault(); moveByDelta(1, 0); }
        else if (k === "a" || e.key === "ArrowLeft") { e.preventDefault(); moveByDelta(0, -1); }
        else if (k === "d" || e.key === "ArrowRight") { e.preventDefault(); moveByDelta(0, 1); }
      }
    });

    window.addEventListener("resize", () => {
      if (state) renderAll();
    });
    window.addEventListener("orientationchange", () => {
      setTimeout(() => { if (state) renderAll(); }, 250);
    });
  }

  document.addEventListener("DOMContentLoaded", wireUI);
})();
