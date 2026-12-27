window.AbyssSweeper = window.AbyssSweeper || {};

(function () {
  const { CONFIG, Audio, Dungeon, FPV, Combat, Traps, Renderer } = window.AbyssSweeper;

  let selectedHeroId = "girl";
  let state = null;
  let moveToken = 0;
  let storyQueue = null;
  let poseTimer = null;
  let lastHeroHp = null;
  let lastEnemyRef = null;
  let lastEnemyHp = 0;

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
    if (state.log.length > 40) state.log.pop();
  }

  function heroSay(text, tone, durationMs, sticky) {
    Renderer.showSpeech(text, tone, durationMs || 7500, !!sticky);
  }

  // Dynamic, non-locking single-corridor tutorial (7x3):
  // Mia's speech bubble = pure in-character thoughts/dialogue (no fourth-wall words!).
  // System card = clear rules & controls guidance.
  function computeTutorialGuide() {
    if (!state) return null;
    const cfg = CONFIG.FLOORS[state.floorIndex];
    if (!cfg || !cfg.tutorial) return null;

    // 3-beat natural wake-up sequence right after falling into the tunnel
    if (state.tutIntroStep === 0) {
      return {
        key: "intro-0",
        pose: "fall",
        target: null,
        tone: "combat",
        speech: "痛痛痛……不知道掉到迷宫哪一层了……大伙的声音都听不见了。",
        sysTag: "序幕 1 / 3",
        sysText: "米娅抱着沉重的团队行李摔落在昏暗的塌方通道里。",
        nextLabel: "拍拍灰站起来 ›",
        status: "点击「拍拍灰站起来」或按 Space 继续。"
      };
    }
    if (state.tutIntroStep === 1) {
      return {
        key: "intro-1",
        pose: "idle",
        target: null,
        tone: "normal",
        speech: "呼……拍拍身上的灰。还好这张迷宫图和队伍的行李都没丢，得想办法回到上层跟大家汇合！",
        sysTag: "序幕 2 / 3",
        sysText: "虽然前方通道被黑雾笼罩，但米娅随身带着便携地图与队友寄放的补给。",
        nextLabel: "继续 ›",
        status: "点击「继续」或按 Space。"
      };
    }
    if (state.tutIntroStep === 2) {
      return {
        key: "intro-2",
        pose: "sniff",
        target: null,
        tone: "stairs",
        speech: "好浓的黑雾……不过靠着地图，还有兽人敏锐的嗅觉与听觉，应该能分辨前面安不安全！",
        sysTag: "系统说明 · 感官提示",
        sysText: "已探索的格子会显示周围 8 格的情报：红数＝周围魔物数量，蓝数＝周围陷阱数量，金星 ✦＝相邻有宝箱。",
        nextLabel: "开始探索 ›",
        status: "点击「开始探索」或按 Space 正式行动。"
      };
    }

    const g = state.grid;
    const chestTile   = g[1][1];
    const safeMid1    = g[1][2];
    const trapTile    = g[1][3];
    const safeMid2    = g[1][4];
    const monsterTile = g[1][5];
    const stairsTile  = g[1][6];

    // Phase 1: Chest (1,1)
    if (!chestTile.cleared) {
      return {
        key: "corridor-chest",
        target: { type: "tile", r: 1, c: 1, label: "打开宝箱" },
        tone: "chest",
        speech: "咦？前面好像有什么东西微微发亮……是队友掉下来的物资吗？",
        sysTag: "系统提示 1 / 4 · 宝箱线索",
        sysText: "脚下出现金色星标「✦」，代表相邻格藏着宝箱。点击前方高亮格子前进并打开它！",
        status: "点击前方高亮格子前进，打开宝箱获得补给。"
      };
    }

    // Phase 2a: Step into (1,2) to reveal Blue 1
    if (!safeMid1.revealed && !trapTile.cleared) {
      return {
        key: "corridor-to-trap",
        target: { type: "tile", r: 1, c: 2, label: "继续前进" },
        tone: "normal",
        speech: "太好了，拿到补给心里踏实多了！继续往前探探路吧。",
        sysTag: "系统提示 2 / 4 · 探索前行",
        sysText: "已开启的宝箱格会留下灰字「箱」。点击前方格子前进（走路时地图会自动收起展示第一人称走廊）。",
        status: "点击前方格子继续前进。"
      };
    }

    // Phase 2b: Blue 1 visible -> Arm Beastkin Sniff
    if (!trapTile.cleared && !trapTile.peeked && !trapTile.revealed && !state.sniffMode) {
      return {
        key: "corridor-arm-sniff",
        pose: "sniff",
        target: { type: "sniff-btn" },
        tone: "trap",
        speech: "等等……前面传来咔哒咔哒的机括声，直接踩上去肯定会中招！",
        sysTag: "系统提示 2 / 4 · 陷阱与嗅探",
        sysText: "脚下「蓝色数字 1」表示附近有 1 处陷阱！点击左侧立绘下方的「兽人嗅探（Q）」，准备安全侦查前方。",
        status: "点击左侧「兽人嗅探（Q）」按钮。"
      };
    }

    // Phase 2c: Sniff armed -> Click trap tile (1,3)
    if (!trapTile.cleared && !trapTile.peeked && !trapTile.revealed && state.sniffMode) {
      return {
        key: "corridor-peek-trap",
        target: { type: "tile", r: 1, c: 3, label: "嗅探这格" },
        tone: "trap",
        speech: "集中精神……声音就是从前面那团黑雾里传出来的！",
        sysTag: "系统提示 2 / 4 · 安全窥探",
        sysText: "点击前方高亮的迷雾格，即可在不触发陷阱的情况下看穿里面的内容！",
        status: "点击前方「嗅探这格」安全探查。"
      };
    }

    // Phase 2d: Trap peeked -> Step onto (1,3) for widened QTE disarm
    if (!trapTile.cleared) {
      return {
        key: "corridor-disarm-trap",
        target: { type: "tile", r: 1, c: 3, label: "谨慎通过" },
        tone: "trap",
        speech: "果然藏着落石机关！既然已经摸清位置，抓准时机就能平安躲过去！",
        sysTag: "系统提示 2 / 4 · 谨慎拆解",
        sysText: "提前探出（或右键标记）的陷阱，踏入时「判定安全区」会大幅放宽！点击前方「陷」格进行闪避判定。",
        status: "点击前方「陷」格体验放宽后的陷阱判定。"
      };
    }

    // Phase 3a: Step into (1,4) to reveal Red 1
    if (!safeMid2.revealed && !monsterTile.cleared) {
      return {
        key: "corridor-to-monster",
        target: { type: "tile", r: 1, c: 4, label: "继续前进" },
        tone: "normal",
        speech: "呼——平安躲过去了！再往前看看通道通向哪里吧。",
        sysTag: "系统提示 3 / 4 · 继续深入",
        sysText: "处理完的陷阱会留下灰字「陷」方便回溯。点击前方格子继续前进！",
        status: "点击前方格子继续前进。"
      };
    }

    // Phase 3b: Red 1 visible -> Right-click flag monster (1,5) before ambushing
    if (!monsterTile.cleared && monsterTile.flag !== "monster" && !monsterTile.peeked && !monsterTile.revealed) {
      return {
        key: "corridor-flag-monster",
        pose: "combat",
        target: { type: "tile", r: 1, c: 5, label: "右键标怪" },
        tone: "combat",
        speech: "唔……好浓的黏液怪气味！前面黑雾里一定蹲着魔物……",
        sysTag: "系统提示 3 / 4 · 魔物与先手偷袭",
        sysText: "脚下「红色数字 1」表示附近有 1 只魔物！试试「右键点击」前方迷雾格标出「怪」（也可直接踏入战斗），提前标出可触发先手偷袭！",
        status: "右键点击前方迷雾格标出「怪」，或直接左键迎战。"
      };
    }

    // Phase 3c: Monster flagged/peeked -> Step onto (1,5) to ambush!
    if (!monsterTile.cleared) {
      return {
        key: "corridor-fight-monster",
        pose: "combat",
        target: { type: "tile", r: 1, c: 5, label: "先手偷袭" },
        tone: "combat",
        speech: "位置记牢了！趁它还没发现，先下手为强！",
        sysTag: "系统提示 3 / 4 · 发动偷袭",
        sysText: "已标出魔物位置！现在左键点击前方「怪」格踏入战斗，将获得先手挥击＋首回合眩晕敌人！",
        status: "左键点击前方「怪」格触发先手偷袭战斗。"
      };
    }

    // Phase 4: Climb upward stairs (1,6)
    if (!stairsTile.revealed || state.phase === "explore") {
      return {
        key: "corridor-stairs",
        pose: "happy",
        target: { type: "tile", r: 1, c: 6, label: "爬向上层" },
        tone: "stairs",
        speech: "呼……总算解决它了！前面有微风吹下来，一定是通往上层的石阶！",
        sysTag: "系统提示 4 / 4 · 离开教学通道",
        sysText: "点击前方格子踏上向上阶梯，正式踏入 B03F 开始三层逃生之旅！（上楼后生命与嗅探将自动回满）",
        status: "点击前方格子踏上阶梯，进入正式关卡 B03F！"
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

  function initRun(heroId) {
    stopWalk();
    Combat.cancel();
    Traps.cancel();
    Renderer.hideEventOverlay();
    Renderer.hideEndModal();

    const tpl = CONFIG.HEROES[heroId] || CONFIG.HEROES.girl;
    if (poseTimer !== null) {
      clearTimeout(poseTimer);
      poseTimer = null;
    }
    state = {
      phase: "explore", // explore | combat | trap | chest | stairs | victory | defeat
      heroPose: "fall", // starts fallen on the ground in the 3x3 tutorial pit!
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
      tutIntroStep: 0,
      tutorialGuide: null,
      stats: { steps: 0, kills: 0, disarms: 0, chests: 0 },
      log: []
    };

    loadFloor(0);
    lastHeroHp = state.hero.hp;
    lastEnemyRef = null;
    Audio.setBgm("explore");
    addLog(`${tpl.name} 跌落到昏暗的塌方通道中，准备寻路返回上层与队友汇合。`, "stairs");
    syncTutorialGuide(true);
    renderAll();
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

    // Automatically face an open corridor at floor spawn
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
        // Graduated from 3x3 tutorial pit into official B03F: full HP + full sniff charges!
        state.hero.hp = state.hero.maxHp;
        state.sniffCharges = 2;
        setHeroPose("happy", 2400);
        addLog(`爬出教学深坑，正式踏入 ${built.cfg.code}「${built.cfg.name}」！（生命与嗅探已回满）`, "stairs");
        heroSay(`爬上来了！这里是 ${built.cfg.code}，正式开始往上逃生！`, "stairs", 7500);
      } else {
        state.sniffCharges = Math.min(2, state.sniffCharges + 1);
        setHeroPose("happy", 2200);
        addLog(`攀升至 ${built.cfg.code}「${built.cfg.name}」！（嗅探充能 +1）`, "stairs");
        heroSay(`到了 ${built.cfg.code}，离地面更近一步了！`, "stairs", 7500);
      }
    }
    Renderer.setStatus(
      built.cfg.tutorial
        ? "塌方通道：点击「继续」或按 Space 听米娅整理思绪。"
        : `${built.cfg.code} ${built.cfg.name}：点击相邻或可达迷雾格前进，右键标记可获战术优势。`
    );
  }

  function recordRevealed(count) {
    if (count <= 0) return;
    state.revealProgress += count;
    while (state.revealProgress >= 8) {
      state.revealProgress -= 8;
      if (state.sniffCharges < 2) {
        state.sniffCharges++;
        addLog("敏锐直觉恢复：兽人嗅探充能 +1。", "normal");
        heroSay("嗅觉恢复了，可以再嗅探一次！", "trap", 3600);
      }
    }
  }

  function renderAll(fxType) {
    if (!state) return;
    syncTutorialGuide(false);
    const weight = calcWeight(state);
    Renderer.renderTopProgress(state.floorIndex, state.phase === "victory");
    Renderer.renderHeroPanel(state, weight, { onUseItem: handleUseItem });
    if (lastHeroHp !== null && state.hero.hp !== lastHeroHp) {
      const d = state.hero.hp - lastHeroHp;
      Renderer.floatText(document.getElementById("portrait-stage"), d > 0 ? `+${d}` : `${d}`, d > 0 ? "heal" : "dmg");
    }
    lastHeroHp = state.hero.hp;
    Renderer.renderBoard(state, {
      onTileClick: handleTileClick,
      onTileRightClick: handleTileRightClick
    });
    Renderer.renderSenseAndLog(state);
    FPV.syncState(state);
    if (fxType) Renderer.flashPortrait(fxType);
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
    if (cs.enemy !== lastEnemyRef) {
      lastEnemyRef = cs.enemy;
      lastEnemyHp = cs.enemy.maxHp;
    }
    if (cs.enemy.hp < lastEnemyHp) {
      Renderer.floatText(document.querySelector("#event-card .enemy-art-box"), `-${lastEnemyHp - cs.enemy.hp}`, "dmg");
    }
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
        const cur = Traps.getState();
        if (!cur || cur.resolved || cur.rolling) return;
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
      const knownByFlee = wasRevealed;
      const ambush = wasFlag === "monster" || knownByPeek || knownByFlee;
      const intelSource = knownByPeek ? "peek" : knownByFlee ? "known" : wasFlag === "monster" ? "flag" : null;
      const misread = !ambush && !isTutorial && !!wasFlag && wasFlag !== t.content;
      if (!ambush) state.floorSurprises++;
      Audio.setBgm("combat");
      const enemyName = CONFIG.ENEMIES[t.entityId].name;
      const intelNote = intelSource === "peek"
        ? "（已侦破 · 先手偷袭！）"
        : intelSource === "known"
          ? "（记得它的位置 · 先手偷袭！）"
          : intelSource === "flag"
            ? "（提前标记 · 先手偷袭！）"
            : misread
              ? "（标记判断错了 · 被抢先攻击！）"
              : "！";
      addLog(`遭遇「${enemyName}」${intelNote}`, "combat");
      heroSay(
        ambush
          ? `抓到你了，${enemyName}！先下手为强！`
          : misread
            ? `糟糕！标记判断错了……竟然是${enemyName}！`
            : `唔！前面窜出了${enemyName}！`,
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
            addLog(`击败「${res.enemy.name}」！周围魔物气息减少。`, "combat");
            if (state.stats.kills % 3 === 0) {
              state.hero.atk += 1;
              state.hero.maxHp += 2;
              state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + 2);
              addLog(`生存经验提升：攻击 +1，最大生命 +2！`, "stairs");
              heroSay("越来越顺手了！感觉变强了一些！", "stairs", 4200);
            } else {
              heroSay(`呼……总算解决了${res.enemy.name}！`, "combat", 3800);
            }
            state.phase = "explore";
            Audio.setBgm("explore");
            setHeroPose("happy", 2200);
            Renderer.setStatus(`击败了 ${res.enemy.name}，继续向上探索！`);
            renderAll("loot");
          } else if (res.outcome === "flee") {
            state.playerPos = { r: state.prevPos.r, c: state.prevPos.c };
            FPV.snapTo(state.playerPos, state.facing);
            addLog(`成功脱离战斗，退回安全格（魔物位置已暴露）。`, "normal");
            heroSay("先撤回来！至少知道它躲在哪了。", "normal", 3800);
            state.phase = "explore";
            Audio.setBgm("explore");
            setHeroPose("idle");
            Renderer.setStatus("已退回上一格，地图上已标出魔物位置。");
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
        ? (knownByPeek ? "（已侦破 · 判定放宽！）" : "（提前标记 · 判定放宽！）")
        : misread
          ? "（标记判断错了 · 判定收紧！）"
          : "！";
      addLog(`触发「${trapName}」${trapNote}`, "trap");
      heroSay(
        flagged
          ? `早就注意到这个${trapName}了，看我拆掉它！`
          : misread
            ? `糟糕！标记判断错了，竟然是${trapName}！`
            : `哇！踩到${trapName}了，快躲开！`,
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
            addLog(`完美拆解「${res.trap.name}」！回收 1 颗探路石子。`, "trap");
            heroSay("完美避开！还顺手捡了颗探路石子！", "trap", 4000);
          } else if (res.tier === "pass") {
            state.stats.disarms++;
            addLog(`成功避开「${res.trap.name}」。`, "trap");
            heroSay("呼……好险，平安躲过了！", "trap", 3600);
          } else {
            addLog(`「${res.trap.name}」造成 ${res.dmg} 点伤害！`, "combat");
            heroSay(`呜痛……被${res.trap.name}擦到了！`, "combat", 4000);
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
          Renderer.setStatus("机关已处理，继续探索迷宫。");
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
      const loot = rollLoot();
      const note = CONFIG.PARTY_NOTES[Math.floor(Math.random() * CONFIG.PARTY_NOTES.length)];
      const overAfter = calcWeight(state) + loot.weight > state.hero.maxWeight;
      renderAll("loot");

      Renderer.showChestOverlay(loot, note, overAfter, () => {
        Audio.item();
        if (loot.kind === "gear") {
          state.gear.push(loot.id);
          CONFIG.GEAR[loot.id].apply(state.hero);
          addLog(`装备了队友留下的「${loot.name}」！（${loot.desc}）`, "chest");
          heroSay(`是队友留下的「${loot.name}」，先借我用一下！`, "chest", 4500);
        } else {
          addItem(loot.id, loot.qty);
          addLog(`拾取宝箱物资：${loot.name} ×${loot.qty}。`, "chest");
          heroSay(`太好了！拿到「${loot.name}」×${loot.qty}！`, "chest", 4200);
        }
        t.cleared = true;
        t.flag = null;
        state.stats.chests++;
        Dungeon.recomputeHints(state.grid);
        const extra = safeFlood(t.r, t.c);
        recordRevealed(extra);
        Renderer.hideEventOverlay();
        state.phase = "explore";
        Renderer.setStatus(`获得了 ${loot.name}！`);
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
          ? "找到爬出深坑的石阶了！上去就正式开始逃生！"
          : nextCfg
            ? "找到向上的阶梯了！可以往上爬了！"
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
            addLog("完美侦察：本层零意外遭遇！回复 6 HP，获得 1 颗探路石子。", "stairs");
            heroSay("这一层全都看穿了！回复 6 HP，还捡了 1 颗探路石子！", "stairs", 4500);
          }
          if (nextCfg) {
            const nextIdx = state.floorIndex + 1;
            const transitionText = curCfg.tutorial
              ? `爬出塌方深坑，真正的古代迷宫【${nextCfg.code} · ${nextCfg.name}】在眼前展开！${state.hero.name}整理好行囊（体力与嗅探已回满），只要往上突破三层就能重返地面！`
              : nextIdx === 2
                ? `顺着潮湿石阶一路向上，金属齿轮摩擦的回响越来越近——前方就是【${nextCfg.code} · ${nextCfg.name}】。${state.hero.name}紧紧背好队友的行李，准备迎接更密集的机关！`
                : `穿过深暗的回廊，一丝带着地表青草气息的微风从头顶竖井吹落下来！前方就是最后一层【${nextCfg.code} · ${nextCfg.name}】——再爬上去就能与队友会合了！`;
            playStory(
              [{
                image: "assets/story-ascend.jpg",
                eyebrow: `INTERLUDE // ${curCfg.code} → ${nextCfg.code}`,
                title: curCfg.tutorial ? `正式启程：踏入 ${nextCfg.code} ${nextCfg.name}` : `向上攀登：前往 ${nextCfg.code} ${nextCfg.name}`,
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
            addLog("逃出深渊！成功与冒险者小队会合！", "stairs");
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
      return { kind: "gear", id: gid, name: g.name, desc: g.desc, glyph: "装", qty: 1, weight: g.weight };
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
    Renderer.setStatus("收起地图，正在向目标格前进……");
    renderAll();

    // Give the map sheet a crisp beat to dip down so the full 3D corridor opens up
    if (!state.mapLowered) {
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

    // Safe arrival: pause briefly so player sees the lifted black fog, then raise map back up!
    if (myToken === moveToken && state && state.phase === "explore") {
      if (!state.mapLowered) {
        await sleep(220);
      }
      if (myToken === moveToken && state && state.phase === "explore") {
        state.isWalking = false;
        const tutNow = computeTutorialGuide();
        Renderer.setStatus(
          tutNow
            ? tutNow.status
            : state.mapLowered
              ? "安全抵达当前格，可继续漫游或按 M 举起地图。"
              : "安全抵达，已重新展开便携迷宫图。"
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
    if (sourceLabel === "兽人嗅探") {
      Audio.sniff();
    } else {
      Audio.reveal();
    }
    const labelMap = {
      monster: "魔物！",
      trap: "机关陷阱！",
      chest: "宝箱！",
      stairs: "向上阶梯！",
      empty: "安全空地。"
    };
    addLog(`${sourceLabel}探查到：${labelMap[t.content] || "未知"}`, t.content === "chest" ? "chest" : t.content === "trap" ? "trap" : t.content === "monster" ? "combat" : "normal");
    const speechMap = {
      monster: sourceLabel === "探路石子" ? "石子砸到东西了……前面藏着怪物！" : "闻到血腥味了，那边藏着怪物！",
      trap:    sourceLabel === "探路石子" ? "咔哒一声！石子触发了机关声，那边是陷阱！" : "听到机括声响了，那边有机关陷阱！",
      chest:   "嗅到好东西的气味！那边有个宝箱！",
      stairs:  "有风从上面吹下来……那边是向上阶梯！",
      empty:   "嗯，那边安安静静的，可以放心走。"
    };
    const toneMap = { monster: "combat", trap: "trap", chest: "chest", stairs: "stairs", empty: "normal" };
    setHeroPose("sniff", 1800);
    heroSay(speechMap[t.content] || "好像探查到什么了。", toneMap[t.content] || "normal", 7500);
    if (t.content === "empty" && t.monsterCount === 0 && t.trapCount === 0) {
      t.revealed = true;
      t.peeked = false;
      const extra = Dungeon.floodRevealSafe(state.grid, r, c);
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

    // Armed pebble targeting
    if (state.armedItem === "pebble") {
      const dist = Math.abs(r - state.playerPos.r) + Math.abs(c - state.playerPos.c);
      if (t.revealed || t.peeked) {
        Renderer.setStatus("请选择尚未探索的迷雾格投掷探路石子。");
        return;
      }
      if (dist > CONFIG.PEBBLE_RANGE) {
        Renderer.setStatus(`探路石子最多只能扔到 ${CONFIG.PEBBLE_RANGE} 格内的迷雾格。`);
        return;
      }
      if (consumeItem("pebble")) {
        state.armedItem = null;
        peekTile(r, c, "探路石子");
        Renderer.setStatus("探路石子落定，已安全窥探目标格！");
        renderAll();
      }
      return;
    }

    // Beastkin sniff targeting
    if (state.sniffMode) {
      const dist = Math.abs(r - state.playerPos.r) + Math.abs(c - state.playerPos.c);
      if (t.revealed || t.peeked || dist > 2) {
        Renderer.setStatus("兽人嗅探只能用于距离 2 格内的迷雾格。");
        return;
      }
      if (state.sniffCharges > 0) {
        state.sniffCharges--;
        state.sniffMode = false;
        peekTile(r, c, "兽人嗅探");
        Renderer.setStatus("嗅探完成！不触发事件就得知了该格真相。");
        renderAll();
      }
      return;
    }

    // Flag mode via left-click
    if (state.mode === "flag" && !t.revealed && !t.peeked) {
      handleTileRightClick(r, c);
      return;
    }

    // Clicking stairs tile player already stands on re-opens confirmation
    if (r === state.playerPos.r && c === state.playerPos.c && t.content === "stairs") {
      arriveAtTile(r, c);
      return;
    }

    const path = Dungeon.findPath(state.grid, state.playerPos, { r, c });
    if (!path) {
      Renderer.setStatus("只能移动到与已探索区域相连的格子（墙壁不可通行）。");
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
      monster: "怪物（踏入可先手偷袭，标错将受惩罚）",
      trap: "陷阱（踏入放宽判定，标错将受惩罚）",
      chest: "宝箱（标错踏入怪/陷将受惩罚）",
      null: "已清除标记"
    };
    Renderer.setStatus(`标记更新：${names[String(next)]}`);
    renderAll();
  }

  function handleUseItem(itemId) {
    if (!state || !state.inventory[itemId]) return;
    const it = CONFIG.ITEMS[itemId];

    if (itemId === "potion") {
      if (state.phase === "combat" && !Combat.canAct()) return;
      if (state.hero.hp >= state.hero.maxHp) {
        Renderer.setStatus("生命值已满，无需饮用药水。");
        return;
      }
      consumeItem("potion");
      const heal = 10;
      state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + heal);
      Audio.heal();
      setHeroPose("happy", 1800);
      addLog(`饮用治疗药水，回复 ${heal} 点生命值。`, "normal");
      heroSay("咕噜咕噜……好多了，继续加油！", "chest", 3600);
      if (state.phase === "combat") {
        Combat.useItem("potion");
      } else {
        Renderer.setStatus(`生命值回复 +${heal}！`);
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
      addLog("享用行军干粮：回复 6 HP，兽人嗅探充能 +1。", "normal");
      heroSay("吃点干粮补补体力，鼻子也变灵了！", "chest", 3800);
      Renderer.setStatus("体力恢复！HP +6，嗅探 +1。");
      renderAll("heal");
      return;
    }

    if (itemId === "pebble" && state.phase === "explore") {
      state.sniffMode = false;
      state.armedItem = state.armedItem === "pebble" ? null : "pebble";
      if (state.armedItem && state.mapLowered) state.mapLowered = false;
      setHeroPose(state.armedItem ? "sniff" : "idle");
      Renderer.setStatus(state.armedItem ? `已拿起探路石子：点击 ${CONFIG.PEBBLE_RANGE} 格内任意迷雾格窥探真相（Esc 取消）。` : "已收回探路石子。");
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
          if (peekTile(nr, nc, "透视粉尘")) {
            count++;
            if (targetTile.content !== "empty") foundKinds.add(targetTile.content);
          }
        }
      }
      if (count === 0) {
        Renderer.setStatus("周围没有未探索的迷雾格，省下了透视粉尘。");
        heroSay("周围都看清了，省下这份粉尘吧。", "normal", 3200);
        return;
      }
      consumeItem("reveal_dust");
      if (foundKinds.has("monster") || foundKinds.has("trap")) {
        heroSay(`粉尘显形了！周围 ${count} 格藏着危险，小心！`, "combat", 4600);
      } else if (foundKinds.has("chest")) {
        heroSay(`粉尘亮起来了！周围 ${count} 格里有宝箱！`, "chest", 4600);
      } else {
        heroSay(`撒出透视粉尘，周围 ${count} 格都很安全！`, "trap", 4200);
      }
      Renderer.setStatus(`透视粉尘散开，安全显现了周围 ${count} 格！`);
      renderAll("loot");
      return;
    }

    if ((itemId === "firebomb" || itemId === "smoke_bomb") && state.phase === "combat") {
      if (!Combat.canAct()) return;
      if (consumeItem(itemId)) {
        heroSay(itemId === "firebomb" ? "借用一下法师姐姐的火焰瓶——接招！" : "烟雾弹！趁现在快溜！", "combat", 3800);
        Combat.useItem(itemId);
      }
      return;
    }

    if (itemId === "disarm_kit" && state.phase === "trap") {
      const ts = Traps.getState();
      if (!ts || ts.resolved || ts.rolling) return;
      if (consumeItem("disarm_kit")) {
        heroSay("用拆解工具卡住机括——搞定！", "trap", 3800);
        Traps.useDisarmKit();
      }
      return;
    }

    Renderer.setStatus(`「${it.name}」当前时机无法使用。`);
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
      Renderer.setStatus("前方是墙壁，无法前进。试试转向或查看地图！");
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
        ? "已收起地图：全屏第一人称视野（W前进 / A左转 / D右转 / M举起地图）。"
        : "已举起便携迷宫图：上方同步显示第一人称伪3D走廊。"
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
      initRun(selectedHeroId);
      playStory(
        [
          {
            image: "assets/story-intro.jpg",
            eyebrow: "PROLOGUE // 意外塌方",
            title: "坠入迷宫最深渊",
            text: `冒险者小队深入古代迷宫时石桥骤然崩裂！负责背负全队行李的${tpl.title}「${tpl.name}」脚下一空，紧抱着大背囊直直跌入漆黑深渊。`
          },
          {
            image: "assets/story-intro.jpg",
            eyebrow: "PROLOGUE // 失足坠落",
            title: "坠入深渊通道",
            text: `“坚持住！我们在上面找路接应——！” 队友的呼喊在石块轰鸣中渐渐远去，四周很快陷入一片漆黑与寂静……`,
            finishLabel: "醒过来 ›"
          }
        ],
        () => {
          state.tutIntroStep = 0;
          setHeroPose("fall");
          syncTutorialGuide(true);
          renderAll();
          Renderer.showFloorBanner(CONFIG.FLOORS[0].code, CONFIG.FLOORS[0].name);
        }
      );
    });

    document.getElementById("btn-story-next").addEventListener("click", advanceStory);
    document.getElementById("btn-story-skip").addEventListener("click", skipStory);
    document.getElementById("btn-tut-next").addEventListener("click", advanceTutIntro);
    document.getElementById("btn-tut-skip").addEventListener("click", skipTutIntro);

    document.getElementById("btn-bgm").addEventListener("click", (e) => {
      const on = Audio.toggleBgm();
      e.currentTarget.textContent = on ? "音乐: 开" : "音乐: 关";
    });

    document.getElementById("btn-sound").addEventListener("click", (e) => {
      const on = Audio.toggle();
      e.currentTarget.textContent = on ? "音效: 开" : "音效: 关";
    });

    document.getElementById("btn-help").addEventListener("click", () => {
      document.getElementById("help-overlay").classList.remove("hidden");
    });
    document.getElementById("btn-close-help").addEventListener("click", () => {
      document.getElementById("help-overlay").classList.add("hidden");
    });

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
      Renderer.setStatus("移动模式：点击迷雾格探索，右键可标记。");
      renderAll();
    });

    document.getElementById("tool-flag").addEventListener("click", () => {
      if (!state) return;
      state.mode = state.mode === "flag" ? "move" : "flag";
      state.armedItem = null;
      state.sniffMode = false;
      Renderer.setStatus(state.mode === "flag" ? "标记模式：左键迷雾格循环放置 怪 / 陷 / 箱 标记。" : "已切回移动模式。");
      renderAll();
    });

    document.getElementById("tool-sniff").addEventListener("click", () => {
      if (!state || state.phase !== "explore" || state.sniffCharges <= 0) return;
      state.armedItem = null;
      state.sniffMode = !state.sniffMode;
      if (state.sniffMode && state.mapLowered) state.mapLowered = false;
      setHeroPose(state.sniffMode ? "sniff" : "idle");
      Renderer.setStatus(state.sniffMode ? "兽人嗅探：点击距离 2 格内任意迷雾格窥探真相（Esc 取消）。" : "已取消嗅探。");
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
      if (!state) return;
      if (e.key === "Escape") {
        if (!document.getElementById("help-overlay").classList.contains("hidden")) {
          document.getElementById("help-overlay").classList.add("hidden");
          return;
        }
        if (state.armedItem || state.sniffMode) {
          state.armedItem = null;
          state.sniffMode = false;
          Renderer.setStatus("已取消瞄准。");
          renderAll();
        }
        return;
      }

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
  }

  document.addEventListener("DOMContentLoaded", wireUI);
})();
