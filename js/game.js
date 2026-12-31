window.AbyssSweeper = window.AbyssSweeper || {};

(function () {
  const {
    CONFIG,
    ENEMIES_DATA,
    ITEMS_DATA,
    STORY_DATA,
    Save,
    Audio,
    Dungeon,
    FPV,
    Combat,
    Battle,
    Traps,
    Camp,
    Renderer,
    UIModals
  } = window.AbyssSweeper;

  const PREFS_KEY = "abyss_sweeper_prefs_v1";
  const prefs = loadPrefs();

  const selectedHeroId = "girl";
  const chapterFinales = {
    1: "act1_rescue_noah",
    2: "act2_clear",
    3: "act3_clear",
    4: "act4_reunion"
  };
  let state = null;
  let moveToken = 0;
  let fallDmgTimer = null;
  let storyQueue = null;
  let poseTimer = null;
  let playTimerId = null;
  let lastHeroHp = null;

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

  function startPlayClock() {
    if (playTimerId !== null) clearInterval(playTimerId);
    playTimerId = setInterval(() => {
      if (state && state.phase !== "victory" && state.phase !== "defeat") {
        const titleHidden = document.getElementById("title-overlay").classList.contains("hidden");
        if (titleHidden && !document.hidden && !document.querySelector("#settings-overlay:not(.hidden), #journal-overlay:not(.hidden), dialog[open]")) state.playSeconds = (state.playSeconds || 0) + 1;
      }
    }, 1000);
  }

  function refreshTitleContinue() {
    const saved = Save.loadRun()?.state;
    const floor = saved && CONFIG.FLOORS[saved.floorIndex];
    const currentAct = floor?.act || 0;
    Save.recordChapter(currentAct, saved?.phase === "camp");
    const contBtn = document.getElementById("btn-continue-game");
    contBtn.classList.toggle("hidden", !floor);
    if (floor) {
      const where = saved.phase === "camp" ? CONFIG.ACTS[currentAct].code + "營地" : floor.code + " " + floor.name;
      document.getElementById("continue-meta").textContent = where + " · " + Save.formatDuration(saved.playSeconds);
    }
    const route = document.getElementById("title-route");
    route.replaceChildren(...CONFIG.ACTS.slice(1).map(act => {
      const step = document.createElement("li");
      step.textContent = act.title;
      if (act.id === currentAct) step.setAttribute("aria-current", "step");
      if (act.id < currentAct) step.className = "visited";
      return step;
    }));
  }

  function setTitleVisible(visible) {
    document.getElementById("title-overlay").classList.toggle("hidden", !visible);
    document.querySelector(".topbar").inert = visible;
    document.querySelector(".workspace").inert = visible;
    window.scrollTo(0, 0);
    if (!visible) return;
    stopWalk();
    Audio.stopBgm();
    FPV.syncState(null);
    Renderer.showSpeech("");
    state = null;
    refreshTitleContinue();
  }

  function confirmAction(title, details, label, accept) {
    const dialog = document.getElementById("confirm-action");
    document.getElementById("confirm-title").textContent = title;
    document.getElementById("confirm-details").textContent = details;
    document.getElementById("confirm-accept").textContent = label;
    dialog.returnValue = "cancel";
    dialog.onclose = () => {
      if (dialog.returnValue === "accept") accept();
    };
    dialog.showModal();
  }

  function saveExploration() {
    if (state && state.phase === "explore" && !storyQueue && !state.isWalking) Save.saveRun(state);
  }

  function openSettings(tabName) {
    const ov = document.getElementById("settings-overlay");
    if (!ov) return;
    if (state) Renderer.renderSenseAndLog(state);
    else document.getElementById("current-sense-card").textContent = "進入迷宮後，這裡會顯示米婭在腳下這一格感應到的線索。";
    ov.querySelector(".setting-footer-actions").classList.toggle("hidden", !state);
    document.getElementById("btn-set-title").disabled = !state || state.phase !== "explore" || state.isWalking;
    applyPrefs();
    switchSettingsTab(tabName || "prefs");
    ov.classList.remove("hidden");
  }

  function closeSettings() {
    const ov = document.getElementById("settings-overlay");
    if (ov) ov.classList.add("hidden");
  }

  function switchSettingsTab(tab) {
    document.querySelectorAll("#settings-overlay [data-tab]").forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.getElementById("settings-tab-prefs").classList.toggle("hidden", tab !== "prefs");
    document.getElementById("settings-tab-guide").classList.toggle("hidden", tab !== "guide");
  }

  function openJournal(defaultTab) {
    Audio.flag();
    UIModals.renderJournalModal(state || Save.loadRun()?.state, defaultTab || (state ? "log" : "codex"), replayChapter);
    document.getElementById("journal-overlay").classList.remove("hidden");
  }

  function replayChapter(key, trigger) {
    if (storyQueue) return;
    const scenes = STORY_DATA.CUTSCENES;
    let slides;
    if (key === "normal_ending" || key === "true_ending") {
      if (!Save.loadArchive().endings.includes(key)) return;
      slides = key === "true_ending" ? scenes.final_victory_true : scenes.final_victory_normal;
    } else {
      const act = Number(key);
      const arc = Save.loadArchive();
      if (!act) slides = scenes.prologue;
      else {
        if (!arc.clears && act > arc.chaptersEntered) return;
        slides = scenes["enter_act" + act] || [];
        if (arc.clears || act <= arc.chaptersCleared) {
          slides = slides.concat(scenes[chapterFinales[act]] || []);
        }
      }
    }
    const journal = document.getElementById("journal-overlay");
    const story = document.getElementById("story-overlay");
    journal.inert = true;
    story.classList.add("replaying");
    const replay = slides.map((slide, i) => ({
      ...slide, finishLabel: i === slides.length - 1 ? "返回行紀" : "繼續 ›"
    }));
    playStory(replay, () => {
      story.classList.remove("replaying");
      journal.inert = false;
      trigger.focus({ preventScroll: true });
    });
    document.getElementById("btn-story-next").focus({ preventScroll: true });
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
    for (const [id, qty] of Object.entries(st.inventory || {})) {
      if (qty > 0 && ITEMS_DATA.ITEMS[id]) w += ITEMS_DATA.ITEMS[id].weight * qty;
    }
    for (const gid of st.gear || []) {
      if (ITEMS_DATA.GEAR[gid]) w += ITEMS_DATA.GEAR[gid].weight;
    }
    return w;
  }

  function addLog(text, tone) {
    if (!state) return;
    state.log.unshift({ text, tone: tone || "normal" });
    if (state.log.length > 80) state.log.pop();
  }

  function heroSay(text, tone, durationMs, sticky) {
    Renderer.showSpeech(text, tone, durationMs || 7500, !!sticky);
  }

  function addMaterial(matId, qty) {
    if (!state || !ITEMS_DATA.MATERIALS[matId]) return;
    state.materials = state.materials || {};
    state.materials[matId] = (state.materials[matId] || 0) + (qty || 1);
  }

  function addItem(id, qty) {
    if (!state || !ITEMS_DATA.ITEMS[id]) return;
    state.inventory[id] = (state.inventory[id] || 0) + (qty || 1);
  }

  function consumeItem(id) {
    if (!state || !state.inventory[id] || state.inventory[id] <= 0) return false;
    state.inventory[id]--;
    if (state.inventory[id] <= 0) delete state.inventory[id];
    return true;
  }

  function updateStairsLock() {
    if (!state) return;
    const locks = state.locks || {};
    const needLevers = (locks.leversTotal || 0) - (locks.leversDone || 0);
    const needSteles = (locks.stelesTotal || 0) - (locks.stelesDone || 0);
    state.stairsLocked = needLevers > 0 || needSteles > 0;
  }

  function gainMorale(amount) {
    if (!state) return;
    const cfg = CONFIG.FLOORS[state.floorIndex];
    if (!cfg || !cfg.partyAssist) return;
    state.morale = Math.min(6, (state.morale || 0) + (amount || 1));
  }

  function spendMorale(cost) {
    if (!state || (state.morale || 0) < cost) return false;
    state.morale -= cost;
    return true;
  }

  // Tutorial 7x3 narrative guide (unchanged smoothness!)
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
        sysText: "已探索格會顯示周圍 8 格情報：紅數＝魔物、藍數＝陷阱、金星 ✦＝寶箱、琥珀 ◆＝劇情或機關地標。",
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
        sysTag: "教學 1 / 5 · 寶箱線索",
        sysText: "腳下出現金色星標「✦」，代表相鄰格藏著寶箱。點擊前方高亮格子前進並打開它！",
        status: "點擊前方高亮格子前進，打開寶箱獲得補給。"
      };
    }

    if (chestTile.cleared && !state.tutHealed && state.hero.hp < state.hero.maxHp && (state.inventory.potion || 0) > 0 && !safeMid1.revealed) {
      return {
        key: "corridor-use-potion",
        pose: "idle",
        target: { type: "item", itemId: "potion", label: "點擊回復" },
        tone: "chest",
        speech: "太好了，是治療藥水！剛才摔下來身上還痛著呢，先喝一瓶回復體力吧！",
        sysTag: "教學 2 / 5 · 使用道具回復",
        sysText: "剛才墜落損失了 10 點生命值！點擊「團隊行李包」中高亮的「治療藥水」，即可立即回復 10 點 HP。",
        status: "點擊行李包中的「治療藥水」回復生命值。"
      };
    }

    if (!safeMid1.revealed && !trapTile.cleared) {
      return {
        key: "corridor-to-trap",
        target: { type: "tile", r: 1, c: 2, label: "繼續前進" },
        tone: "normal",
        speech: "呼——體力恢復了，感覺踏實多了！繼續往前探探路吧。",
        sysTag: "教學 3 / 5 · 探索前行",
        sysText: "已開啟的寶箱格會留下灰字「箱」。點擊前方格子前進。",
        status: "點擊前方格子繼續前進。"
      };
    }

    if (!trapTile.cleared && !trapTile.peeked && !trapTile.revealed && !state.sniffMode && !state.armedItem && state.sniffCharges > 0) {
      return {
        key: "corridor-arm-sniff",
        pose: "sniff",
        target: { type: "sniff-btn" },
        tone: "trap",
        speech: "等等……前面傳來喀噠喀噠的機括聲，直接踩上去肯定會中招！",
        sysTag: "教學 3 / 5 · 陷阱與嗅探",
        sysText: "腳下「藍色數字 1」表示附近有 1 處陷阱！點擊「獸人嗅探（Q）」，準備安全偵查前方。",
        status: "點擊「獸人嗅探（Q）」按鈕。"
      };
    }

    if (!trapTile.cleared && !trapTile.peeked && !trapTile.revealed && (state.sniffMode || state.armedItem || !state.sniffCharges)) {
      const aiming = state.sniffMode || state.armedItem;
      return {
        key: "corridor-peek-trap",
        target: { type: "tile", r: 1, c: 3, label: aiming ? "探查這格" : "前方有陷阱" },
        tone: "trap",
        speech: "集中精神……聲音就是從前面那團黑霧裡傳出來的！",
        sysTag: "教學 3 / 5 · 安全窺探",
        sysText: aiming ? "點擊前方高亮的迷霧格，即可在不觸發陷阱的情況下看穿裡面的內容！" : "嗅探次數已用完。右鍵或長按前方格子，選擇探路石子或透視粉塵。也可以直接踩入，挑戰陷阱判定。",
        status: aiming ? "點擊前方「探查這格」安全探查。" : "使用道具探查，或直接挑戰陷阱。"
      };
    }

    if (!trapTile.cleared) {
      return {
        key: "corridor-disarm-trap",
        target: { type: "tile", r: 1, c: 3, label: "謹慎通過" },
        tone: "trap",
        speech: "果然藏著落石機關！既然已經摸清位置，抓準時機就能平安躲過去！",
        sysTag: "教學 3 / 5 · 謹慎拆解",
        sysText: "提前探出陷阱，判定安全區就會放寬！點擊前方「陷」格通過。",
        status: "點擊前方「陷」格體驗放寬後的陷阱判定。"
      };
    }

    if (!safeMid2.revealed && !monsterTile.cleared) {
      return {
        key: "corridor-to-monster",
        target: { type: "tile", r: 1, c: 4, label: "繼續前進" },
        tone: "normal",
        speech: "呼——平安躲過去了！再往前看看通道通向哪裡吧。",
        sysTag: "教學 4 / 5 · 繼續深入",
        sysText: "處理完的陷阱會留下灰字「陷」。點擊前方格子繼續前進！",
        status: "點擊前方格子繼續前進。"
      };
    }

    if (!monsterTile.cleared && !monsterTile.peeked && !monsterTile.revealed) {
      return {
        key: "corridor-scout-monster",
        pose: "combat",
        target: { type: "tile", r: 1, c: 5, label: "探查魔物" },
        tone: "combat",
        speech: "唔……好濃的黏液怪氣味！前面黑霧裡一定蹲著魔物……",
        sysTag: "教學 4 / 5 · 魔物與先手偷襲",
        sysText: "紅色的 1 代表附近有一隻魔物。在前方格子按右鍵或長按，選「探路石子」或「獸人嗅探」，偵破後再踏入就能先手偷襲。",
        status: "右鍵或長按前方格子開啟探查選單。也可以省下道具，直接迎戰。"
      };
    }

    if (!monsterTile.cleared) {
      return {
        key: "corridor-fight-monster",
        pose: "combat",
        target: { type: "tile", r: 1, c: 5, label: "先手偷襲" },
        tone: "combat",
        speech: "位置記牢了！趁牠還沒發現，先下手為強！",
        sysTag: "教學 4 / 5 · 發動偷襲",
        sysText: "已偵破魔物！點擊前方「怪」格踏入戰鬥，將獲得先手揮擊＋首回合眩暈敵人！",
        status: "點擊前方「怪」格觸發先手偷襲戰鬥。"
      };
    }

    if (!stairsTile.revealed || state.phase === "explore") {
      return {
        key: "corridor-stairs",
        pose: "happy",
        target: { type: "tile", r: 1, c: 6, label: "爬向上層" },
        tone: "stairs",
        speech: "呼……總算解決牠了！前面有微風吹下來，一定是通往上層的石階！",
        sysTag: "教學 5 / 5 · 踏入十層深淵",
        sysText: "點擊前方格子踏上向上階梯，正式展開五章十層的深淵歸途！（上樓後體力與嗅探將自動回滿並存檔）",
        status: "點擊前方格子踏上階梯，進入第一章 B10F！"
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
      if (next.pose && !state.isWalking) setHeroPose(next.pose);
      Renderer.setStatus(next.status);
      if (!storyQueue) heroSay(next.speech, next.tone, 14000, true);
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
    UIModals.hideCampOverlay();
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
        counterBonus: 0,
        ambushBonus: 0,
        fleeBonus: 0,
        riposteBonus: 3,
        maxSniff: 2,
        sniffRange: 2,
        sniffInterval: 8,
        compassRange: 5,
        poisonTurns: 0,
        hasLantern: false,
        passive: tpl.passive
      },
      inventory: Object.assign({}, tpl.startItems),
      stash: {},
      materials: { herb: 1, crystal: 1, parts: 1, oil: 0 },
      gear: [],
      learnedSkills: [],
      skillPoints: 0,
      storyFlags: {},
      campTalksDone: [],
      pendingCampId: null,
      bossWeakenedOnFloor: false,
      morale: 0,
      playSeconds: 0,
      floorIndex: 0,
      grid: [],
      locks: {},
      stairsLocked: false,
      playerPos: { r: 0, c: 0 },
      prevPos: { r: 0, c: 0 },
      facing: 0,
      mapLowered: false,
      isWalking: false,
      stairs: { r: 0, c: 0 },
      armedItem: null,
      sniffMode: false,
      sniffCharges: 2,
      revealProgress: 0,
      floorSurprises: 0,
      fallDamaged: false,
      tutHealed: false,
      tutIntroStep: 0,
      tutorialGuide: null,
      stats: { steps: 0, kills: 0, disarms: 0, chests: 0, totalSurprises: 0 },
      log: []
    };

    loadFloor(0);
    lastHeroHp = state.hero.hp;
    Audio.setBgm("explore");
    addLog(`${tpl.name} 跌落到深淵塌方通道中，展開跨越五章十層的歸途。`, "stairs");
    syncTutorialGuide(true);
    renderAll();
    Save.saveRun(state);
    if (!opts || !opts.deferFallDamage) {
      triggerIntroFallDamage(240);
    }
  }

  function resumeFromState(savedState, isCampRestore) {
    stopWalk();
    Combat.cancel();
    Traps.cancel();
    Renderer.hideEventOverlay();
    Renderer.hideEndModal();
    Renderer.showSpeech("");
    UIModals.hideCampOverlay();
    closeJournal();

    state = JSON.parse(JSON.stringify(savedState));
    // 舊存檔只保留已實際偵查的情報。
    delete state.mode;
    for (const row of state.grid) for (const tile of row) delete tile.flag;
    state.prefs = prefs;
    state.isWalking = false;
    state.armedItem = null;
    state.sniffMode = false;
    lastHeroHp = state.hero.hp;
    updateStairsLock();

    const floorCfg = CONFIG.FLOORS[state.floorIndex] || CONFIG.FLOORS[0];
    Battle.preload(floorCfg);
    FPV.setBiome(floorCfg.biome);
    FPV.snapTo(state.playerPos, state.facing || 0);
    setTitleVisible(false);

    if (isCampRestore && state.pendingCampId) {
      enterCamp(state.pendingCampId, state.floorIndex + 1, true, true);
      return;
    }

    state.phase = "explore";
    Audio.setBgm("explore");
    setHeroPose("idle");
    Renderer.setStatus(`歡迎回到 ${floorCfg.code} ${floorCfg.name}：${floorCfg.objective}`);
    renderAll();
    if (floorCfg.tutorial && !state.fallDamaged) triggerIntroFallDamage(0);
    Renderer.showFloorBanner(floorCfg.code, floorCfg.name);
  }

  function loadFloor(floorIndex) {
    const built = Dungeon.generateFloor(floorIndex);
    state.floorIndex = floorIndex;
    state.grid = built.grid;
    state.locks = built.locks || {};
    state.playerPos = { r: built.start.r, c: built.start.c };
    state.prevPos = { r: built.start.r, c: built.start.c };
    state.stairs = built.stairs;
    state.armedItem = null;
    state.sniffMode = false;
    state.mapLowered = false;
    state.isWalking = false;
    state.floorSurprises = 0;
    state.bossWeakenedOnFloor = false;
    state.hero.poisonTurns = 0;
    state.phase = "explore";
    updateStairsLock();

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
    Battle.preload(built.cfg);
    FPV.setBiome(built.cfg.biome);
    FPV.snapTo(state.playerPos, state.facing);

    // Auto-scout skill ("深淵心眼")
    if (state.hero.autoScoutOnFloor && !built.cfg.tutorial) {
      let scouted = 0;
      for (const [dr, dc] of Dungeon.DIRS_8) {
        const nr = built.start.r + dr;
        const nc = built.start.c + dc;
        if (Dungeon.inBounds(state.grid, nr, nc)) {
          const nb = state.grid[nr][nc];
          if (!nb.isWall && !nb.revealed && !nb.peeked && scouted < 2) {
            nb.peeked = true;
            scouted++;
          }
        }
      }
    }

    if (floorIndex > 0) {
      const maxSniff = state.hero.maxSniff || 2;
      if (floorIndex === 1) {
        state.hero.hp = state.hero.maxHp;
        state.sniffCharges = maxSniff;
        setHeroPose("happy", 2400);
        addLog(`爬出塌方通道，正式踏入 ${built.cfg.code}「${built.cfg.name}」！（體力與嗅探全滿）`, "stairs");
        heroSay(`爬上來了！這裡是 ${built.cfg.code}，一步步往上回到大家身邊！`, "stairs", 7500);
      } else {
        state.sniffCharges = Math.min(maxSniff, state.sniffCharges + 1);
        if (built.cfg.partyAssist) state.morale = Math.max(state.morale || 0, 3);
        setHeroPose("happy", 2200);
        addLog(`攀升至 ${built.cfg.code}「${built.cfg.name}」！（目標：${built.cfg.objective}）`, "stairs");
        heroSay(`抵達 ${built.cfg.code}「${built.cfg.name}」，${built.cfg.partyAssist ? "大家跟緊我！" : "小心腳下！"}`, "stairs", 7500);
      }
      Save.recordChapter(built.cfg.act, false);
      Save.saveFloorCheckpoint(state);
      Save.saveRun(state);
    }

    Renderer.setStatus(
      built.cfg.tutorial
        ? "塌方通道：點擊「繼續」或按 Space 聽米婭整理思緒。"
        : `${built.cfg.code} ${built.cfg.name}：${built.cfg.objective}`
    );
  }

  function recordRevealed(count) {
    if (count <= 0) return;
    const interval = state.hero.sniffInterval || 8;
    const maxSniff = state.hero.maxSniff || 2;
    state.revealProgress += count;
    while (state.revealProgress >= interval) {
      state.revealProgress -= interval;
      if (state.sniffCharges < maxSniff) {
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
    const busy = state.isWalking || (state.phase === "combat" && !Combat.canAct());
    document.getElementById("btn-restart").disabled = busy;
    document.getElementById("btn-settings").disabled = busy;
    Renderer.renderTopProgress(state.floorIndex, state.phase === "victory");
    Renderer.renderHeroPanel(state, weight, {
      onUseItem: handleUseItem,
      onOpenJournal: () => openJournal("log")
    });
    Renderer.renderBoard(state, {
      onTileClick: handleTileClick,
      onTileRightClick: openScoutMenu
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
    if (fxType === "hit") setHeroPose("fall", 1100);
    else if (fxType === "heal") setHeroPose("happy", 1000);

    const weightRatio = calcWeight(state) / state.hero.maxWeight;
    Battle.show(cs, state, weightRatio, {
      onGear: () => Renderer.showGear(state),
      onSettings: () => openSettings("prefs"),
      onJournal: () => openJournal("log"),
      onRetry: () => document.getElementById("btn-restart").click(),
      onUseItem: handleUseItem,
      onAttack: () => Combat.attack(),
      onBlock: () => Combat.block(),
      onFlee: () => Combat.flee(weightRatio),
      onAssist: (assistId) => Combat.useAssist(assistId)
    });
    renderAll(fxType);
    Combat.clearFx();
  }

  function refreshTrapOverlay(fxType) {
    const ts = Traps.getState();
    if (!ts) return;
    if (fxType === "hit") setHeroPose("fall", 1800);
    else if (fxType === "loot") setHeroPose("happy", 1800);

    const kitInfo = {
      hasMaster: (state.inventory.master_kit || 0) > 0,
      hasBasic: (state.inventory.disarm_kit || 0) > 0
    };
    Renderer.showTrapOverlay(ts, kitInfo, {
      onTrigger: () => Traps.trigger(),
      onPressRune: (i) => Traps.pressRune(i),
      onReplay: () => Traps.replaySequence(),
      onDisarm: (isMaster) => {
        if (isMaster && consumeItem("master_kit")) Traps.useDisarmKit(true);
        else if (!isMaster && consumeItem("disarm_kit")) Traps.useDisarmKit(false);
      },
      onConfirm: () => Traps.confirmClose()
    });
    renderAll(fxType);
  }

  function retryFloor() {
    const cp = Save.loadFloorCheckpoint();
    if (cp && cp.floorIndex === state.floorIndex) {
      resumeFromState(cp, false);
      Save.saveRun(state);
    } else if (state.floorIndex === 0) {
      initRun(state.hero.id);
      Renderer.showFloorBanner(CONFIG.FLOORS[0].code, CONFIG.FLOORS[0].name);
    } else {
      window.alert("找不到本層起點的存檔，已保留目前進度。");
    }
  }

  function showDefeatScreen() {
    state.phase = "defeat";
    closeSettings();
    closeJournal();
    setHeroPose("fall");
    Audio.defeat();
    renderAll("hit");
    UIModals.showEndModal(false, state, {
      onRetryFloor: retryFloor,
      onRetryCamp: () => {
        const ccp = Save.loadCampCheckpoint();
        if (ccp) resumeFromState(ccp, true);
      },
      onRestartFull: () => {
        initRun(state.hero.id);
        Renderer.showFloorBanner(CONFIG.FLOORS[0].code, CONFIG.FLOORS[0].name);
      },
      onBackTitle: () => {
        Renderer.hideEndModal();
        setTitleVisible(true);
      }
    });
  }

  function startBossBattle(stairsTile, bossId) {
    stopWalk();
    state.phase = "combat";
    setHeroPose("combat");
    Audio.setBgm("boss");
    const floorCfg = CONFIG.FLOORS[state.floorIndex];
    const bossTpl = ENEMIES_DATA.ENEMIES[bossId];
    Save.recordEnemy(bossId, false);
    addLog(`【首領戰】迎戰「${bossTpl.name}」！`, "combat");
    heroSay(`為了大家……我絕對不會輸給妳，${bossTpl.name}！`, "combat", 5500);

    Combat.start({
      tile: stairsTile,
      enemyId: bossId,
      floorIndex: state.floorIndex,
      hero: state.hero,
      ambush: false,
      bossWeakened: !!state.bossWeakenedOnFloor,
      partyAssistEnabled: !!floorCfg.partyAssist,
      getMorale: () => state.morale || 0,
      spendMorale,
      gainMorale,
      onPhaseChange: (phaseNum, enemy) => {
        if (enemy.isFinalBoss && phaseNum === 3) {
          state.morale = 6;
          heroSay("大家都在我身後！小隊士氣全滿——一鼓作氣突破黑霧！", "stairs", 5500);
        }
      },
      onUpdate: refreshCombatOverlay,
      onResolve: (res) => {
        Renderer.hideEventOverlay();
        if (res.outcome === "win") {
          stairsTile.bossCleared = true;
          state.stats.kills++;
          Save.recordEnemy(bossId, true);
          addMaterial(res.enemy.lootMat || "crystal", 2);
          state.skillPoints = (state.skillPoints || 0) + 1;
          state.hero.maxHp += 2;
          state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + 4);
          addLog(`討伐首領「${res.enemy.name}」！獲得 1 枚勘察印記與調合素材！`, "stairs");
          Audio.setBgm("explore");
          setHeroPose("happy", 3000);

          // Final Boss -> Ending Cutscene & Report!
          if (res.enemy.isFinalBoss) {
            triggerFinalVictory();
            return;
          }

          // Regular Chapter Boss -> allow proceeding via stairs (or immediately offer Camp!)
          state.phase = "explore";
          Save.saveRun(state);
          renderAll("loot");
          heroSay(`贏了！！我們打倒了「${res.enemy.name}」！快往營地階梯走吧！`, "stairs", 6000);
          arriveAtTile(stairsTile.r, stairsTile.c);
        } else {
          showDefeatScreen();
        }
      }
    });
  }

  function triggerFinalVictory() {
    state.phase = "victory";
    setHeroPose("happy");
    Audio.victory();
    const flags = state.storyFlags || {};
    const isTrueEnd = !!(flags.lanternRepaired && flags.noahHealed);
    const rankInfo = UIModals.computeRank(state, isTrueEnd);
    Save.recordEnding(isTrueEnd ? "true_ending" : "normal_ending", rankInfo.rank);
    Save.clearRun();
    addLog(isTrueEnd ? "達成真結局《破曉的領路人》！" : "達成結局《重見天光》！", "stairs");
    renderAll("loot");

    const slides = isTrueEnd ? STORY_DATA.CUTSCENES.final_victory_true : STORY_DATA.CUTSCENES.final_victory_normal;
    playStory(slides, () => {
      UIModals.showEndModal(true, state, {
        trueEnding: isTrueEnd,
        onRestartFull: () => {
          Renderer.hideEndModal();
          initRun(selectedHeroId);
          Renderer.showFloorBanner(CONFIG.FLOORS[0].code, CONFIG.FLOORS[0].name);
        },
        onOpenArchive: () => openJournal("codex"),
        onBackTitle: () => {
          Renderer.hideEndModal();
          setTitleVisible(true);
        }
      });
    });
  }

  function enterCamp(campId, nextFloorIdx, skipIntroCutscene, restoring = false) {
    state.phase = "camp";
    state.pendingCampId = campId;
    Save.recordChapter(campId, true);
    if (!restoring) {
      state.hero.poisonTurns = 0;
      const restHeal = Math.max(8, Math.round(state.hero.maxHp * 0.5));
      state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + restHeal);
      state.sniffCharges = state.hero.maxSniff || 2;
    }
    Audio.setBgm("camp");

    // 回營地時保留已完成的整備，避免重複套用休息效果。
    Save.saveCampCheckpoint(state);
    Save.saveRun(state);
    renderAll("heal");

    const openCampUI = () => {
      UIModals.showCampOverlay(state, campId, {
        addLog,
        onStateMutated: () => {
          Save.saveCampCheckpoint(state);
          Save.saveRun(state);
          renderAll();
        },
        onDepart: () => {
          Audio.setBgm("explore");
          const enterCutsceneKey = `enter_act${campId + 1}`;
          const slides = STORY_DATA.CUTSCENES[enterCutsceneKey] || [];
          playStory(slides, () => {
            state.pendingCampId = null;
            loadFloor(nextFloorIdx);
            renderAll("heal");
            Renderer.showFloorBanner(CONFIG.FLOORS[nextFloorIdx].code, CONFIG.FLOORS[nextFloorIdx].name);
          });
        }
      });
    };

    if (skipIntroCutscene) {
      openCampUI();
      return;
    }

    const slides = STORY_DATA.CUTSCENES[chapterFinales[campId]] || [];
    playStory(slides, openCampUI);
  }

  function applyEventChoiceEffect(eff) {
    if (!eff) return;
    if (eff.mat) {
      for (const [k, v] of Object.entries(eff.mat)) addMaterial(k, v);
    }
    if (eff.item) {
      for (const [k, v] of Object.entries(eff.item)) addItem(k, v);
    }
    if (eff.gear && !state.gear.includes(eff.gear) && ITEMS_DATA.GEAR[eff.gear]) {
      state.gear.push(eff.gear);
      ITEMS_DATA.GEAR[eff.gear].apply(state.hero);
      addLog(`獲得永久裝備「${ITEMS_DATA.GEAR[eff.gear].name}」！（${ITEMS_DATA.GEAR[eff.gear].desc}）`, "chest");
    }
    if (eff.buffAtk) state.hero.atk += eff.buffAtk;
    if (eff.buffMaxHp) {
      state.hero.maxHp += eff.buffMaxHp;
      state.hero.hp += eff.buffMaxHp;
    }
    if (eff.heal) state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + eff.heal);
    if (eff.dmg) state.hero.hp = Math.max(1, state.hero.hp - eff.dmg);
    if (eff.fullSniff) state.sniffCharges = state.hero.maxSniff || 2;
    if (eff.fullMorale) state.morale = 6;
    if (eff.bossWeaken) {
      state.bossWeakenedOnFloor = true;
      addLog("洞察破綻！本層首領的護甲與體力已大幅削弱！", "stairs");
    }
    if (eff.flag) {
      state.storyFlags = state.storyFlags || {};
      state.storyFlags[eff.flag] = true;
    }
    if (eff.noteId) {
      Save.recordNote(eff.noteId);
    }
  }

  function arriveAtTile(r, c) {
    const t = state.grid[r][c];
    if (t.isWall) return;

    const wasRevealed = t.revealed;
    const wasPeeked = t.peeked;

    if (!(state.playerPos.r === r && state.playerPos.c === c)) {
      state.prevPos = { r: state.playerPos.r, c: state.playerPos.c };
      state.playerPos = { r, c };
      state.stats.steps++;
      if (state.stats.steps % 5 === 0) gainMorale(1);
    }

    if (!wasRevealed) {
      t.revealed = true;
      t.peeked = false;
      recordRevealed(1);
    }

    if (t.content === "empty" || t.cleared) {
      const extra = safeFlood(r, c);
      recordRevealed(extra);
      if (extra > 0) Audio.reveal();
      renderAll();
      return;
    }

    // 1. Story Event Landmark (`!`)
    if (t.content === "event") {
      stopWalk();
      state.phase = "event";
      const ev = STORY_DATA.FLOOR_EVENTS[t.entityId];
      if (!ev) {
        t.cleared = true;
        state.phase = "explore";
        renderAll();
        return;
      }
      Audio.radio();
      setHeroPose(ev.pose || "sniff");
      renderAll();
      UIModals.showFloorEvent(ev, (choice) => {
        applyEventChoiceEffect(choice.effect);
        t.cleared = true;
        Dungeon.recomputeHints(state.grid);
        const extra = safeFlood(t.r, t.c);
        recordRevealed(extra);
        addLog(`完成劇情事件「${ev.title}」。`, "stairs");
        heroSay(choice.result, "stairs", 6500);
        state.phase = "explore";
        setHeroPose("happy", 1800);
        Save.saveRun(state);
        renderAll("loot");
      });
      return;
    }

    // 2. Brass Lever (Act II / V Lock Mechanism)
    if (t.content === "lever") {
      stopWalk();
      t.cleared = true;
      state.locks.leversDone = (state.locks.leversDone || 0) + 1;
      updateStairsLock();
      addMaterial("parts", 1);
      Dungeon.recomputeHints(state.grid);
      const extra = safeFlood(t.r, t.c);
      recordRevealed(extra);
      Audio.lever();
      setHeroPose("happy", 2000);
      const unlocked = !state.stairsLocked;
      addLog(
        unlocked
          ? "拉下最後一座黃銅拉桿！遠方傳來厚重鐵閘升起的轟鳴，向上階梯已解鎖！"
          : `拉下黃銅拉桿（${state.locks.leversDone}/${state.locks.leversTotal}），回收 1 份黃銅零件！`,
        "stairs"
      );
      heroSay(unlocked ? "喀鏘——！階梯的鐵閘打開了！" : "拉下來了！再去尋找下一座拉桿吧！", "stairs", 5500);
      Save.saveRun(state);
      renderAll("loot");
      return;
    }

    // 3. Resonance Stele (Act IV / V Seal Mechanism)
    if (t.content === "stele") {
      stopWalk();
      t.cleared = true;
      state.locks.stelesDone = (state.locks.stelesDone || 0) + 1;
      updateStairsLock();
      addMaterial("crystal", 1);
      Dungeon.recomputeHints(state.grid);
      const extra = safeFlood(t.r, t.c);
      recordRevealed(extra);
      Audio.lever();
      setHeroPose("happy", 2000);
      const unlocked = !state.stairsLocked;
      if (unlocked && CONFIG.FLOORS[state.floorIndex].bossId) {
        state.bossWeakenedOnFloor = true;
      }
      addLog(
        unlocked
          ? "所有共鳴石碑已點亮！封印大門解除，且首領結界遭到削弱！"
          : `點亮共鳴石碑（${state.locks.stelesDone}/${state.locks.stelesTotal}），獲得感應碎晶 +1！`,
        "stairs"
      );
      heroSay(unlocked ? "石碑共鳴完成了！封印門已經解開！" : "溫暖的符文亮起來了，再找剩下的石碑！", "stairs", 5500);
      Save.saveRun(state);
      renderAll("loot");
      return;
    }

    // 4. Spore Pod (Act III / V Interference Node)
    if (t.content === "spore") {
      stopWalk();
      t.cleared = true;
      state.locks.sporesDone = (state.locks.sporesDone || 0) + 1;
      addMaterial("herb", 1);
      Dungeon.recomputeHints(state.grid);
      const extra = safeFlood(t.r, t.c);
      recordRevealed(extra);
      Audio.reveal();
      setHeroPose("happy", 1800);
      addLog("清除了發光孢子囊！周圍 3×3 區域的感官數字已恢復清晰，並採得微光藥草！", "trap");
      heroSay("呼——把孢子囊清掉了！周圍的感官數字又看清了！", "trap", 5000);
      Save.saveRun(state);
      renderAll("loot");
      return;
    }

    // 5. Monster Encounter
    if (t.content === "monster") {
      stopWalk();
      state.phase = "combat";
      setHeroPose("combat");
      const floorCfg = CONFIG.FLOORS[state.floorIndex];
      const ambush = !wasRevealed && wasPeeked;
      if (!ambush) {
        state.floorSurprises++;
        state.stats.totalSurprises = (state.stats.totalSurprises || 0) + 1;
      }
      Save.recordEnemy(t.entityId, false);
      Audio.setBgm("combat");
      const enemyName = (ENEMIES_DATA.ENEMIES[t.entityId] || ENEMIES_DATA.ENEMIES.slime).name;
      addLog(
        `遭遇「${enemyName}」${ambush ? "（先手偷襲！）" : "！"}`,
        "combat"
      );
      heroSay(
        ambush ? `抓到你了，${enemyName}！先下手為強！` : `唔！前面竄出了${enemyName}！`,
        "combat",
        4800
      );

      Combat.start({
        tile: t,
        floorIndex: state.floorIndex,
        hero: state.hero,
        ambush,
        partyAssistEnabled: !!floorCfg.partyAssist,
        getMorale: () => state.morale || 0,
        spendMorale,
        gainMorale,
        onUpdate: refreshCombatOverlay,
        onResolve: (res) => {
          Renderer.hideEventOverlay();
          if (res.outcome === "win") {
            res.tile.cleared = true;
            state.stats.kills++;
            Save.recordEnemy(res.enemy.id, true);
            addMaterial(res.enemy.lootMat || "crystal", 1);
            if (state.hero.healOnWin) {
              state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + state.hero.healOnWin);
            }
            Dungeon.recomputeHints(state.grid);
            const extra = safeFlood(res.tile.r, res.tile.c);
            recordRevealed(extra);
            addLog(`擊敗「${res.enemy.name}」！獲得 1 份調合素材。`, "combat");
            if (state.stats.kills % 4 === 0) {
              state.hero.atk += 1;
              state.hero.maxHp += 2;
              state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + 2);
              addLog("實戰成長：攻擊力 +1、最大生命 +2！", "stairs");
              heroSay("動作越來越熟練了！感覺變強了！", "stairs", 4200);
            } else {
              heroSay(`呼……總算解決了${res.enemy.name}！`, "combat", 3800);
            }
            state.phase = "explore";
            Audio.setBgm("explore");
            setHeroPose("happy", 2200);
            Renderer.setStatus(`擊敗了 ${res.enemy.name}，繼續探索！`);
            Save.saveRun(state);
            renderAll("loot");
          } else if (res.outcome === "flee") {
            state.playerPos = { r: state.prevPos.r, c: state.prevPos.c };
            FPV.snapTo(state.playerPos, state.facing);
            addLog("成功脫離戰鬥，退回安全格（魔物位置已暴露）。", "normal");
            heroSay("先撤回來！至少知道牠躲在哪了。", "normal", 3800);
            state.phase = "explore";
            Audio.setBgm("explore");
            setHeroPose("idle");
            renderAll();
          } else {
            showDefeatScreen();
          }
        }
      });
      return;
    }

    // 6. Trap Encounter
    if (t.content === "trap") {
      stopWalk();
      state.phase = "trap";
      const scouted = !wasRevealed && wasPeeked;
      if (!scouted) {
        state.floorSurprises++;
        state.stats.totalSurprises = (state.stats.totalSurprises || 0) + 1;
      }
      Save.recordTrap(t.entityId, false);
      const overweight = calcWeight(state) > state.hero.maxWeight;
      const trapName = (CONFIG.TRAPS[t.entityId] || CONFIG.TRAPS.rocks).name;
      addLog(`觸發「${trapName}」${scouted ? "（謹慎拆解！）" : "！"}`, "trap");
      heroSay(
        scouted ? `早就注意到這個${trapName}了，看我拆掉它！` : `哇！踩到${trapName}了，快躲開！`,
        "trap",
        4500
      );

      Traps.start({
        tile: t,
        floorIndex: state.floorIndex,
        hero: state.hero,
        scouted,
        overweight,
        onUpdate: refreshTrapOverlay,
        onResolve: (res) => {
          Renderer.hideEventOverlay();
          if (res.dmg > 0) state.hero.hp = Math.max(0, state.hero.hp - res.dmg);
          if (res.poisoned) state.hero.poisonTurns = Math.max(state.hero.poisonTurns || 0, 2);

          res.tile.cleared = true;
          Dungeon.recomputeHints(state.grid);

          if (res.tier === "perfect") {
            state.stats.disarms++;
            Save.recordTrap(res.trap.id, true);
            addItem("pebble", 1);
            addMaterial("parts", res.masterBonus ? 2 : 1);
            if (res.masterBonus) state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + 4);
            if (state.hero.perfectTrapHeal) {
              state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + state.hero.perfectTrapHeal);
              addMaterial("oil", 1);
            }
            gainMorale(1);
            addLog(`完美拆解「${res.trap.name}」！回收探路石子與零件。`, "trap");
            heroSay("完美避開！還順手拆了點零件和石子！", "trap", 4000);
          } else if (res.tier === "pass") {
            state.stats.disarms++;
            Save.recordTrap(res.trap.id, true);
            addLog(`成功避開「${res.trap.name}」。`, "trap");
            heroSay("呼……好險，平安躲過了！", "trap", 3600);
          } else {
            addLog(`「${res.trap.name}」造成 ${res.dmg} 點傷害！`, "combat");
            heroSay(`嗚痛……被${res.trap.name}擦到了！`, "combat", 4000);
          }

          if (state.hero.hp <= 0) {
            showDefeatScreen();
            return;
          }

          const extra = safeFlood(res.tile.r, res.tile.c);
          recordRevealed(extra);
          state.phase = "explore";
          Renderer.setStatus("機關已處理，繼續探索迷宮。");
          Save.saveRun(state);
          renderAll();
        }
      });
      return;
    }

    // 7. Chest Encounter
    if (t.content === "chest") {
      stopWalk();
      state.phase = "chest";
      setHeroPose("happy", 3200);
      Audio.chest();
      const isTutorial = !!(CONFIG.FLOORS[state.floorIndex] && CONFIG.FLOORS[state.floorIndex].tutorial);
      let loot;
      let noteObj;
      let matBonusLabel = "";

      if (isTutorial) {
        const it = ITEMS_DATA.ITEMS.potion;
        loot = { kind: "item", id: it.id, name: it.name, desc: it.desc, glyph: it.glyph, qty: 1, weight: it.weight };
        noteObj = STORY_DATA.LORE_NOTES.find(note => note.id === "note_04");
      } else {
        loot = rollLoot();
        noteObj = pickLoreNote();
        const matKeys = Object.keys(ITEMS_DATA.MATERIALS);
        const mKey = matKeys[Math.floor(Math.random() * matKeys.length)];
        addMaterial(mKey, 1);
        matBonusLabel = `${ITEMS_DATA.MATERIALS[mKey].name} ×1`;
      }

      const overAfter = calcWeight(state) + loot.weight > state.hero.maxWeight;
      renderAll("loot");

      Renderer.showChestOverlay(loot, noteObj.title, noteObj.text, matBonusLabel, overAfter, () => {
        Audio.item();
        Save.recordNote(noteObj.id);
        if (loot.kind === "gear") {
          state.gear.push(loot.id);
          ITEMS_DATA.GEAR[loot.id].apply(state.hero);
          addLog(`裝備了「${loot.name}」！（${loot.desc}）`, "chest");
          heroSay(`找到「${loot.name}」了！先借來用一下！`, "chest", 4500);
        } else {
          addItem(loot.id, loot.qty);
          addLog(`拾取寶箱物資：${loot.name} ×${loot.qty}。`, "chest");
          if (!isTutorial) heroSay(`太好了！拿到「${loot.name}」×${loot.qty}！`, "chest", 4200);
        }
        t.cleared = true;
        state.stats.chests++;
        Dungeon.recomputeHints(state.grid);
        const extra = safeFlood(t.r, t.c);
        recordRevealed(extra);
        Renderer.hideEventOverlay();
        state.phase = "explore";
        Renderer.setStatus(`獲得了 ${loot.name}！`);
        Save.saveRun(state);
        renderAll("loot");
      });
      return;
    }

    // 8. Stairs / Locked Gate / Chapter Boss Encounter
    if (t.content === "stairs") {
      stopWalk();
      state.phase = "stairs";
      const curCfg = CONFIG.FLOORS[state.floorIndex];
      const nextCfg = CONFIG.FLOORS[state.floorIndex + 1] || null;
      updateStairsLock();

      let lockedReason = null;
      if (state.stairsLocked) {
        const parts = [];
        const needL = (state.locks.leversTotal || 0) - (state.locks.leversDone || 0);
        const needS = (state.locks.stelesTotal || 0) - (state.locks.stelesDone || 0);
        if (needL > 0) parts.push(`拉下剩餘 ${needL} 座黃銅拉桿（閘）`);
        if (needS > 0) parts.push(`點亮剩餘 ${needS} 座共鳴石碑（碑）`);
        lockedReason = `通往上層的封印石閘尚未開啟！請先在本層迷宮中${parts.join("並")}。`;
      }

      const activeBoss = (!lockedReason && t.bossId && !t.bossCleared)
        ? ENEMIES_DATA.ENEMIES[t.bossId]
        : null;

      if (!lockedReason && !activeBoss) {
        setHeroPose("happy", 3400);
        Audio.stairs();
      } else if (activeBoss) {
        setHeroPose("combat");
        Audio.bossIntro();
      } else {
        Audio.flag();
      }
      renderAll();

      Renderer.showStairsOverlay(curCfg, nextCfg, {
        lockedReason,
        boss: activeBoss,
        bossWeakened: !!state.bossWeakenedOnFloor,
        onChallengeBoss: () => {
          Renderer.hideEventOverlay();
          startBossBattle(t, t.bossId);
        },
        onAscend: () => {
          Renderer.hideEventOverlay();
          if (!curCfg.tutorial) {
            state.skillPoints = (state.skillPoints || 0) + 1;
            addLog(`通關 ${curCfg.code}！獲得 1 枚勘察印記（可在中繼營地升級天賦）。`, "stairs");
            if (state.floorSurprises === 0) {
              state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + 6);
              state.skillPoints += 1;
              addItem("pebble", 1);
              addLog("★ 完美零意外偵察！額外回復 6 HP、+1 勘察印記、+1 探路石子！", "stairs");
              heroSay("這一層全都看穿了！感覺超棒的！", "stairs", 4500);
            }
          }

          if (curCfg.tutorial) {
            playStory(STORY_DATA.CUTSCENES.enter_act1, () => {
              loadFloor(1);
              renderAll("heal");
              Renderer.showFloorBanner(CONFIG.FLOORS[1].code, CONFIG.FLOORS[1].name);
            });
            return;
          }

          if (curCfg.campAfter && nextCfg) {
            enterCamp(curCfg.campAfter, state.floorIndex + 1, false);
            return;
          }

          if (nextCfg) {
            const nextIdx = state.floorIndex + 1;
            playStory(
              [{
                image: "assets/story-ascend.jpg",
                eyebrow: `ASCEND // ${curCfg.code} → ${nextCfg.code}`,
                title: `向上攀登：${nextCfg.code} ${nextCfg.name}`,
                text: `踏過 ${curCfg.code}「${curCfg.name}」的石階，米婭緊緊背好行囊繼續向上攀登——下一層目標：${nextCfg.objective}`,
                finishLabel: `踏入 ${nextCfg.code} ›`
              }],
              () => {
                loadFloor(nextIdx);
                renderAll("heal");
                Renderer.showFloorBanner(CONFIG.FLOORS[nextIdx].code, CONFIG.FLOORS[nextIdx].name);
              }
            );
          } else {
            triggerFinalVictory();
          }
        },
        onStay: () => {
          Renderer.hideEventOverlay();
          state.phase = "explore";
          renderAll();
        }
      });
    }
  }

  function pickLoreNote() {
    const owned = new Set(Save.loadArchive().notes || []);
    const uncollected = STORY_DATA.LORE_NOTES.filter((n) => !owned.has(n.id));
    if (uncollected.length > 0) {
      return uncollected[Math.floor(Math.random() * uncollected.length)];
    }
    return STORY_DATA.LORE_NOTES[Math.floor(Math.random() * STORY_DATA.LORE_NOTES.length)];
  }

  function rollLoot() {
    // Only non-story-exclusive gears roll in chests (starlight_lantern, sian_cloak, brass_compass, captain_buckler, noah_harness are narrative rewards!)
    const chestGearPool = ["shortblade", "reinforced_pack", "swift_boots", "party_charm", "freya_lens"];
    const missingGear = chestGearPool.filter((id) => !state.gear.includes(id));
    if (missingGear.length > 0 && Math.random() < 0.25) {
      const gid = missingGear[Math.floor(Math.random() * missingGear.length)];
      const g = ITEMS_DATA.GEAR[gid];
      return { kind: "gear", id: gid, name: g.name, desc: g.desc, glyph: "裝", qty: 1, weight: g.weight };
    }
    const act = (CONFIG.FLOORS[state.floorIndex] || {}).act || 1;
    const table = [
      { id: "potion", qty: 1, w: 20 },
      { id: "pebble", qty: 2, w: 18 },
      { id: "firebomb", qty: 1, w: 15 },
      { id: "disarm_kit", qty: 1, w: 14 },
      { id: "ration", qty: 1, w: 12 },
      { id: "reveal_dust", qty: 1, w: 8 },
      { id: "smoke_bomb", qty: 1, w: 6 },
      { id: "antidote_tea", qty: 1, w: act >= 3 ? 12 : 4 },
      { id: "mist_sachet", qty: 1, w: act >= 3 ? 10 : 0 },
      { id: "hi_potion", qty: 1, w: act >= 4 ? 10 : 3 }
    ].filter((r) => r.w > 0);
    const sum = table.reduce((a, b) => a + b.w, 0);
    let r = Math.random() * sum;
    let pick = table[0];
    for (const row of table) {
      r -= row.w;
      if (r <= 0) { pick = row; break; }
    }
    const it = ITEMS_DATA.ITEMS[pick.id];
    return { kind: "item", id: it.id, name: it.name, desc: it.desc, glyph: it.glyph, qty: pick.qty, weight: it.weight * pick.qty };
  }

  async function walkPath(path, keepFacing) {
    if (!path || path.length === 0 || !state || state.phase !== "explore") return;
    if (state.isWalking) return;

    const myToken = ++moveToken;
    if (state.heroPose === "fall") setHeroPose("idle");
    saveExploration();
    state.isWalking = true;
    Renderer.setStatus(prefs.autoLowerMap ? "收起地圖，正在向目標格前進……" : "正在向目標格前進……");
    renderAll();

    if (!state.mapLowered && prefs.autoLowerMap) {
      await sleep(120);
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
      await FPV.animateMove(from, to, 250);
      if (myToken !== moveToken || !state || state.phase !== "explore") return;

      arriveAtTile(to.r, to.c);
      if (state.phase !== "explore") return;
    }

    if (myToken === moveToken && state && state.phase === "explore") {
      if (!state.mapLowered && prefs.autoLowerMap) {
        await sleep(190);
      }
      if (myToken === moveToken && state && state.phase === "explore") {
        state.isWalking = false;
        saveExploration();
        const tutNow = computeTutorialGuide();
        Renderer.setStatus(
          tutNow
            ? tutNow.status
            : state.mapLowered
              ? "安全抵達目前格，可繼續漫遊或按 M 舉起地圖。"
              : `${CONFIG.FLOORS[state.floorIndex].code}：${CONFIG.FLOORS[state.floorIndex].objective}`
        );
        renderAll();
      }
    }
  }

  function peekTile(r, c, sourceLabel) {
    const t = state.grid[r][c];
    if (t.isWall || t.revealed || t.peeked) return false;
    t.peeked = true;
    if (sourceLabel === "獸人嗅探") Audio.sniff();
    else Audio.reveal();

    const labelMap = {
      monster: "魔物！",
      trap: "機關陷阱！",
      chest: "寶箱！",
      event: "劇情事件點！",
      lever: "黃銅拉桿！",
      stele: "共鳴石碑！",
      spore: "發光孢子囊！",
      stairs: "向上階梯！",
      empty: "安全空地。"
    };
    addLog(`${sourceLabel}探查到：${labelMap[t.content] || "未知"}`, t.content === "chest" ? "chest" : t.content === "trap" ? "trap" : t.content === "monster" ? "combat" : "normal");
    setHeroPose("sniff", 1800);
    heroSay(`探查結果：前面是${labelMap[t.content] || "未知目標"}`, t.content === "monster" ? "combat" : t.content === "trap" ? "trap" : "chest", 6500);

    if (t.content === "empty" && t.monsterCount === 0 && t.trapCount === 0 && !t.sporeObscured) {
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
        saveExploration();
      }
      return;
    }

    if (state.sniffMode) {
      const range = state.hero.sniffRange || 2;
      const dist = Math.abs(r - state.playerPos.r) + Math.abs(c - state.playerPos.c);
      if (t.revealed || t.peeked || dist > range) {
        Renderer.setStatus(`獸人嗅探只能用於距離 ${range} 格內的迷霧格。`);
        return;
      }
      if (state.sniffCharges > 0) {
        state.sniffCharges--;
        state.sniffMode = false;
        peekTile(r, c, "獸人嗅探");
        Renderer.setStatus("嗅探完成！不觸發事件就得知了該格真相。");
        renderAll();
        saveExploration();
      }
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

  function openScoutMenu(r, c) {
    const menu = document.getElementById("scout-menu");
    if (!state || state.phase !== "explore" || state.isWalking || storyQueue || menu.open) return;
    if (CONFIG.FLOORS[state.floorIndex].tutorial && state.tutIntroStep < 3) {
      Renderer.setStatus("請先完成或跳過序幕，再開始探查。");
      return;
    }
    const tile = state.grid[r]?.[c];
    const anchor = tile
      ? document.querySelector('.tile[data-r="' + r + '"][data-c="' + c + '"]')
      : document.getElementById("tool-actions");
    if (!anchor || tile?.isWall) return;
    const { r: row, c: col } = state.playerPos;
    const distance = tile ? Math.abs(r - row) + Math.abs(c - col) : null;
    const known = tile && (tile.revealed || tile.peeked);
    const { nearby, obscured } = Dungeon.scoutArea(state.grid, state.playerPos);
    const range = state.hero.sniffRange || 2;
    const single = limit => known ? "這格已探查" : distance > limit ? "超出範圍" : "";
    const options = [
      ["sniff", "嗅", "獸人嗅探", range + " 格內單一目標", state.sniffCharges, single(range)],
      ["pebble", "石", "探路石子", CONFIG.PEBBLE_RANGE + " 格內單一目標", state.inventory.pebble, single(CONFIG.PEBBLE_RANGE)],
      ["reveal_dust", "粉", "透視粉塵", "米婭周圍 8 格", state.inventory.reveal_dust, nearby.length ? "" : "附近沒有迷霧"]
    ];
    if (state.inventory.mist_sachet) {
      options.push(["mist_sachet", "香", "驅霧香囊", "淨化 5 × 5 格，近身探查最多 3 格", state.inventory.mist_sachet, nearby.length || obscured.length ? "" : "附近沒有迷霧"]);
    }
    document.getElementById("scout-target").textContent = tile
      ? "第 " + (r + 1) + " 列 · 第 " + (c + 1) + " 欄　距離 " + distance + " 格"
      : "選擇探查方式，單格道具需再點選目標";
    const list = document.getElementById("scout-options");
    list.replaceChildren();
    for (const [id, glyph, label, detail, count, reason] of options) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.scout = id;
      button.disabled = !count || !!reason;
      const hint = !count ? "已用完" : reason || detail;
      button.innerHTML = `<b>${glyph}</b><span>${label}<small>${hint}</small></span><strong>×${count || 0}</strong>`;
      button.onclick = () => {
        if (!menu.open || state.phase !== "explore" || state.isWalking) return;
        menu.close();
        state.sniffMode = false;
        state.armedItem = null;
        if (tile && (id === "sniff" || id === "pebble")) {
          state.sniffMode = id === "sniff";
          state.armedItem = id === "pebble" ? id : null;
          handleTileClick(r, c);
        } else if (id === "sniff") {
          document.getElementById("tool-sniff").click();
        } else {
          handleUseItem(id);
        }
      };
      list.append(button);
    }
    if (tile) anchor.classList.add("scout-targeted");
    const rect = anchor.getBoundingClientRect();
    menu.showModal();
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    let x = rect.right + 10;
    let y = rect.top - 16;
    if (x + width + 8 > innerWidth) {
      x = rect.left - width - 10;
      if (x < 8) {
        x = rect.left + (rect.width - width) / 2;
        y = innerHeight - rect.bottom >= height + 18 || innerHeight - rect.bottom > rect.top
          ? rect.bottom + 10 : rect.top - height - 10;
      }
    }
    menu.style.left = Math.max(8, Math.min(x, innerWidth - width - 8)) + "px";
    menu.style.top = Math.max(8, Math.min(y, innerHeight - height - 8)) + "px";
    (list.querySelector("button:enabled") || document.getElementById("scout-close")).focus({ preventScroll: true });
    Audio.flag();
  }

  function handleUseItem(itemId) {
    if (!state || !state.inventory[itemId]) return;
    const it = ITEMS_DATA.ITEMS[itemId];
    if (!it) return;

    if (itemId === "potion" || itemId === "hi_potion" || itemId === "antidote_tea") {
      if (state.phase === "combat" && !Combat.canAct()) return;
      const needCure = state.hero.poisonTurns > 0 && itemId !== "potion";
      if (state.hero.hp >= state.hero.maxHp && !needCure && itemId !== "antidote_tea") {
        Renderer.setStatus("生命值已滿，無需飲用藥水。");
        return;
      }
      consumeItem(itemId);
      const heal = itemId === "hi_potion" ? 18 : itemId === "antidote_tea" ? 8 : 10;
      state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + heal);
      if (itemId === "hi_potion" || itemId === "antidote_tea") state.hero.poisonTurns = 0;
      if (itemId === "antidote_tea") state.sniffCharges = Math.min(state.hero.maxSniff || 2, state.sniffCharges + 1);
      state.tutHealed = true;
      Audio.heal();
      setHeroPose("happy", 1800);
      addLog(`飲用${it.name}，回復 ${heal} 點生命值${itemId !== "potion" ? "並淨化狀態" : ""}。`, "normal");
      heroSay("咕嚕咕嚕……好多了，精神回來了！", "chest", 4200);
      if (state.phase === "combat") {
        Combat.useItem(itemId);
      } else {
        Renderer.setStatus(`使用了 ${it.name}！HP +${heal}`);
        renderAll("heal");
      }
      return;
    }

    if (itemId === "ration" && state.phase === "explore") {
      consumeItem("ration");
      state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + 6);
      state.sniffCharges = Math.min(state.hero.maxSniff || 2, state.sniffCharges + 1);
      Audio.heal();
      setHeroPose("happy", 1800);
      addLog("享用行軍乾糧：回復 6 HP，獸人嗅探充能 +1。", "normal");
      heroSay("吃點乾糧補補體力，鼻子也變靈了！", "chest", 3800);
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

    if (itemId === "reveal_dust") {
      if (state.phase === "combat") {
        if (!Combat.canAct()) return;
        if (consumeItem("reveal_dust")) Combat.useItem("reveal_dust");
        return;
      }
      if (state.phase === "explore") {
        const { nearby } = Dungeon.scoutArea(state.grid, state.playerPos);
        let count = 0;
        for (const tile of nearby) {
          if (peekTile(tile.r, tile.c, "透視粉塵")) count++;
        }
        if (count === 0) {
          Renderer.setStatus("周圍沒有未探索的迷霧格，省下了透視粉塵。");
          return;
        }
        consumeItem("reveal_dust");
        Renderer.setStatus(`透視粉塵散開，安全顯現了周圍 ${count} 格！`);
        renderAll("loot");
        saveExploration();
        return;
      }
    }

    if (itemId === "mist_sachet" && state.phase === "explore") {
      const { nearby, obscured } = Dungeon.scoutArea(state.grid, state.playerPos);
      if (!nearby.length && !obscured.length) {
        Renderer.setStatus("附近沒有可淨化或探查的迷霧，省下了驅霧香囊。");
        return;
      }
      if (!consumeItem("mist_sachet")) return;
      const purified = obscured.length;
      for (const tile of obscured) tile.purified = true;
      let peeked = 0;
      for (const tile of nearby) {
        if (peekTile(tile.r, tile.c, "驅霧香囊") && ++peeked === 3) break;
      }
      Dungeon.recomputeHints(state.grid);
      Audio.reveal();
      setHeroPose("happy", 1800);
      addLog(`點燃驅霧香囊：淨化 ${purified} 格孢子迷霧並窺探 ${peeked} 格！`, "trap");
      heroSay("清香散開了！孢子迷霧退散，視野變清晰了！", "trap", 5000);
      renderAll("loot");
      saveExploration();
      return;
    }

    if ((itemId === "firebomb" || itemId === "hi_firebomb" || itemId === "smoke_bomb") && state.phase === "combat") {
      if (!Combat.canAct()) return;
      if (consumeItem(itemId)) {
        heroSay(itemId === "smoke_bomb" ? "煙霧彈掩護！" : "火焰瓶——接招！", "combat", 3800);
        Combat.useItem(itemId);
      }
      return;
    }

    if ((itemId === "disarm_kit" || itemId === "master_kit") && state.phase === "trap") {
      const ts = Traps.getState();
      if (!ts || ts.resolved || ts.rolling) return;
      if (consumeItem(itemId)) {
        heroSay("用拆解工具卡住機括——搞定！", "trap", 3800);
        Traps.useDisarmKit(itemId === "master_kit");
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
      "assets/story-ascend.jpg",
      "assets/story-defeat.jpg",
      ...Object.values(STORY_DATA.CUTSCENES).flat().map(slide => slide.image),
      ...Object.values(CONFIG.CHARACTERS).map(sp => sp.face).filter(Boolean),
      "assets/face-happy.jpg", "assets/face-sniff.jpg", "assets/face-combat.jpg", "assets/face-fall.jpg"
    ]);
    for (const h of Object.values(CONFIG.HEROES)) {
      if (h.portrait) urls.add(h.portrait);
      for (const p of Object.values(h.poses || {})) if (p) urls.add(p);
    }
    for (const e of Object.values(ENEMIES_DATA.ENEMIES)) {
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
    startPlayClock();
    FPV.init(document.getElementById("fpv-canvas"));
    document.getElementById("btn-title-settings").addEventListener("click", () => openSettings("prefs"));
    refreshTitleContinue();

    const contBtn = document.getElementById("btn-continue-game");
    if (contBtn) {
      contBtn.addEventListener("click", () => {
        const saved = Save.loadRun();
        if (saved && saved.state) {
          Audio.stairs();
          resumeFromState(saved.state, saved.state.phase === "camp");
        }
      });
    }

    const arcBtn = document.getElementById("btn-title-archive");
    if (arcBtn) {
      arcBtn.addEventListener("click", () => openJournal("codex"));
    }

    function startAdventure() {
      setTitleVisible(false);
      Audio.stairs();
      Save.clearRun();
      initRun(selectedHeroId, { deferFallDamage: true });
      playStory(STORY_DATA.CUTSCENES.prologue, () => {
        state.tutIntroStep = 0;
        setHeroPose("fall");
        syncTutorialGuide(true);
        renderAll();
        Renderer.showFloorBanner(CONFIG.FLOORS[0].code, CONFIG.FLOORS[0].name);
        triggerIntroFallDamage(260);
      });
    }

    document.getElementById("btn-start-game").addEventListener("click", () => {
      if (!Save.loadRun()) return startAdventure();
      confirmAction("開始新冒險？", "目前的冒險進度與營地存檔將被覆蓋。已收集的圖鑑、紙條與結局都會保留。", "開始新冒險", startAdventure);
    });

    document.getElementById("btn-story-next").addEventListener("click", advanceStory);
    document.getElementById("btn-story-skip").addEventListener("click", skipStory);
    document.getElementById("btn-tut-next").addEventListener("click", advanceTutIntro);
    document.getElementById("btn-tut-skip").addEventListener("click", skipTutIntro);

    // Settings Modal Wiring
    document.getElementById("map-zoom").addEventListener("click", e => {
      const button = e.currentTarget;
      button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
      Renderer.fitBoard();
    });
    document.getElementById("map-guide").addEventListener("click", () => openSettings("guide"));
    document.getElementById("btn-settings").addEventListener("click", () => openSettings("prefs"));
    document.getElementById("btn-close-settings").addEventListener("click", closeSettings);
    document.querySelectorAll("#settings-overlay [data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchSettingsTab(btn.dataset.tab));
    });

    document.getElementById("set-bgm-toggle").addEventListener("click", () => { prefs.bgmOn = !prefs.bgmOn; applyPrefs(); });
    document.getElementById("set-sfx-toggle").addEventListener("click", () => { prefs.sfxOn = !prefs.sfxOn; applyPrefs(); });
    document.getElementById("btn-test-sfx").addEventListener("click", () => Audio.sniff());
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
    document.getElementById("set-breath-toggle").addEventListener("click", () => { prefs.mapBreath = !prefs.mapBreath; applyPrefs(); });
    document.getElementById("set-autolower-toggle").addEventListener("click", () => {
      prefs.autoLowerMap = !prefs.autoLowerMap;
      applyPrefs();
      if (state) renderAll();
    });
    document.getElementById("btn-set-restart").addEventListener("click", () => {
      if (!state) return;
      confirmAction("從序章重新開始？", "將清除這次冒險的進度與營地存檔。圖鑑、紙條與結局都會保留。", "重新開始", () => {
        closeSettings();
        startAdventure();
      });
    });
    document.getElementById("btn-set-title").addEventListener("click", () => {
      if (!state || state.phase !== "explore" || state.isWalking) return;
      if (!Save.saveRun(state)) {
        window.alert("無法儲存進度，請確認瀏覽器允許使用本機儲存空間。");
        return;
      }
      closeSettings();
      setTitleVisible(true);
    });

    document.getElementById("btn-close-journal").addEventListener("click", closeJournal);

    document.getElementById("btn-restart").addEventListener("click", () => {
      if (!state || state.isWalking) return;
      const floor = CONFIG.FLOORS[state.floorIndex];
      confirmAction("重試本層？", "將回到「" + floor.name + "」的起點，本層取得的物品與探索進度會重設。", "重試本層", retryFloor);
    });

    document.getElementById("tool-move").addEventListener("click", () => {
      if (!state || state.phase !== "explore") return;
      state.armedItem = null;
      state.sniffMode = false;
      Renderer.setStatus("點擊迷霧格探索，右鍵或長按可探查。");
      renderAll();
    });

    document.getElementById("tool-actions").addEventListener("click", () => openScoutMenu());
    const scoutMenu = document.getElementById("scout-menu");
    // 長按放開後，瀏覽器可能將同一指標的 click 送到新出現的選單或背景。
    let pressedInMenu = false;
    scoutMenu.addEventListener("pointerdown", () => { pressedInMenu = true; });
    scoutMenu.addEventListener("click", e => {
      if (!pressedInMenu && e.detail > 0) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      pressedInMenu = false;
    }, true);
    document.getElementById("scout-close").onclick = () => scoutMenu.close();
    scoutMenu.addEventListener("close", () => {
      pressedInMenu = false;
      document.querySelector(".scout-targeted")?.classList.remove("scout-targeted");
    });
    scoutMenu.addEventListener("click", e => {
      if (e.target !== scoutMenu) return;
      const box = scoutMenu.getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) scoutMenu.close();
    });
    scoutMenu.addEventListener("contextmenu", e => e.preventDefault());
    window.addEventListener("resize", () => { if (scoutMenu.open) scoutMenu.close(); });

    document.getElementById("tool-sniff").addEventListener("click", () => {
      if (!state || state.phase !== "explore" || state.sniffCharges <= 0) return;
      if (CONFIG.FLOORS[state.floorIndex].tutorial && state.tutIntroStep < 3) return;
      state.armedItem = null;
      state.sniffMode = !state.sniffMode;
      if (state.sniffMode && state.mapLowered) state.mapLowered = false;
      setHeroPose(state.sniffMode ? "sniff" : "idle");
      const range = state.hero.sniffRange || 2;
      Renderer.setStatus(state.sniffMode ? `獸人嗅探：點擊距離 ${range} 格內任意迷霧格窺探真相（Esc 取消）。` : "已取消嗅探。");
      renderAll();
    });

    document.getElementById("quick-sniff").addEventListener("click", () => {
      document.getElementById("tool-sniff").click();
    });
    document.getElementById("tool-map-toggle").addEventListener("click", toggleMapLowered);
    document.getElementById("fpv-raise-map").addEventListener("click", toggleMapLowered);
    document.getElementById("fpv-turn-left").addEventListener("click", () => turnFacing(-1));
    document.getElementById("fpv-turn-right").addEventListener("click", () => turnFacing(1));
    document.getElementById("fpv-step-fwd").addEventListener("click", () => stepForward(1));

    window.addEventListener("keydown", (e) => {
      if (document.querySelector("dialog[open]") || e.ctrlKey || e.altKey || e.metaKey) return;
      if (Battle.isTrayOpen() && e.key === "Escape") {
        e.preventDefault();
        Battle.closeTray();
        return;
      }
      if (storyQueue) {
        if (e.repeat) { e.preventDefault(); return; }
        if (e.key === "Enter" && e.target.id === "btn-story-skip") return;
        if (e.code === "Space" || e.key === "Enter") { e.preventDefault(); advanceStory(); }
        else if (e.key === "Escape") { e.preventDefault(); skipStory(); }
        return;
      }
      if (e.key === "Escape") {
        if (!document.getElementById("settings-overlay").classList.contains("hidden")) { closeSettings(); return; }
        if (!document.getElementById("journal-overlay").classList.contains("hidden")) { closeJournal(); return; }
        if (state && state.phase === "explore" && state.floorIndex === 0 && state.tutIntroStep < 3) {
          skipTutIntro();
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
        if (e.code === "Space" || e.key === "Enter") { e.preventDefault(); advanceTutIntro(); }
        return;
      }
      const k = e.key.toLowerCase();
      if (k === "m") { e.preventDefault(); toggleMapLowered(); return; }
      if (k === "f") { openScoutMenu(); return; }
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

    const observer = new ResizeObserver(() => {
      if (state) Renderer.fitBoard();
    });
    observer.observe(document.getElementById("board-viewport"));
    observer.observe(document.getElementById("tut-system-card"));
    window.addEventListener("pagehide", saveExploration);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) saveExploration();
    });
  }

  // Expose safe debug/QA helpers for verification without polluting globals
  window.AbyssSweeper._debug = {
    getState: () => state,
    jumpToFloor: (idx) => {
      if (!state) return;
      if (idx >= 0 && idx < CONFIG.FLOORS.length) {
        loadFloor(idx);
        renderAll();
      }
    },
    openCamp: (campId) => {
      if (!state) return;
      enterCamp(campId || 1, Math.min(CONFIG.FLOORS.length - 1, state.floorIndex + 1), true);
    },
    triggerBoss: (bossId) => {
      if (!state) return;
      const st = state.grid[state.stairs.r][state.stairs.c];
      st.bossId = bossId || CONFIG.FLOORS[state.floorIndex].bossId || "boss_slimeking";
      st.bossCleared = false;
      startBossBattle(st, st.bossId);
    }
  };

  document.addEventListener("DOMContentLoaded", wireUI);
})();
