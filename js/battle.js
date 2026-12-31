window.AbyssSweeper.Battle = (function () {
  const { CONFIG, ENEMIES_DATA, ITEMS_DATA, FPV } = window.AbyssSweeper;
  const el = id => document.getElementById(id);
  const root = el("battle");
  const tray = el("battle-tray");
  const actor = root.querySelector(".battle-actor");
  const field = root.querySelector(".battle-field");
  const deck = root.querySelector(".battle-console");
  const hud = root.querySelector(".battle-hud");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let previous = null;
  let action = null;
  let returnFocus = null;
  let openingButton = null;
  let art = null;

  function picture(src) {
    const image = new Image();
    image.src = src;
    return image;
  }

  function preload(floor) {
    if (art?.act === floor.act && art.bossId === floor.bossId) return;
    art = {
      act: floor.act, bossId: floor.bossId,
      scene: picture("assets/arena-" + floor.act + ".jpg"),
      boss: floor.bossId && picture("assets/battle-" + floor.bossId.slice(5) + ".png")
    };
  }

  async function drawEnemy(enemy) {
    const canvas = el("battle-enemy");
    canvas.width = 1;
    const frame = FPV.creatureFrame(enemy.id);
    let image = frame?.image || (art.bossId === enemy.id ? art.boss :
      picture("assets/battle-" + enemy.id.slice(5) + ".png"));
    let crop = frame;
    try {
      await image.decode();
    } catch {
      image = picture(enemy.image);
      crop = null;
      await image.decode();
    }
    if (previous?.enemy !== enemy) return;
    const { x, y, w, h } = crop || { x: 0, y: 0, w: image.naturalWidth, h: image.naturalHeight };
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(image, x, y, w, h, 0, 0, w, h);
  }

  function isTrayOpen() {
    return !tray.classList.contains("hidden");
  }

  function closeTray() {
    if (!isTrayOpen()) return;
    tray.classList.add("hidden");
    deck.inert = hud.inert = false;
    openingButton.setAttribute("aria-expanded", "false");
    openingButton.focus({ preventScroll: true });
  }

  el("battle-back").onclick = closeTray;
  tray.onclick = e => { if (e.target === tray) closeTray(); };

  function openTray(button, title, rows) {
    openingButton = button;
    button.setAttribute("aria-expanded", "true");
    el("battle-tray-title").textContent = title;
    const list = el("battle-options");
    list.replaceChildren();
    for (const row of rows) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.disabled = !!row.disabled;
      if (row.id) btn.dataset[row.portrait ? "assistId" : "supply"] = row.id;
      if (row.portrait) {
        const portrait = picture(row.portrait);
        portrait.alt = "";
        btn.append(portrait);
      }
      const main = document.createElement("span");
      const label = document.createElement("b");
      label.textContent = row.label;
      main.append(label);
      if (row.detail) {
        const detail = document.createElement("small");
        detail.textContent = row.detail;
        main.append(detail);
      }
      btn.append(main);
      btn.onclick = () => {
        closeTray();
        action = row.id || null;
        row.use();
      };
      list.append(btn);
    }
    deck.inert = hud.inert = true;
    tray.classList.remove("hidden");
    list.scrollTop = 0;
    (list.querySelector("button:enabled") || el("battle-back")).focus({ preventScroll: true });
  }

  function hide() {
    if (!previous) return;
    previous = null;
    action = null;
    closeTray();
    root.classList.add("hidden");
    document.querySelector(".workspace").inert = false;
    document.querySelector(".topbar").inert = false;
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
    root.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
    root.querySelectorAll(".float-num, .battle-impact").forEach(node => node.remove());
    el("battle-options").replaceChildren();
  }

  function meter(who, hp, max) {
    const bar = el("battle-" + who + "-bar");
    bar.style.setProperty("--hp", Math.max(0, Math.min(100, 100 * hp / max)) + "%");
    el("battle-" + who + "-hp").textContent = "HP  " + hp + " / " + max;
  }

  function motion(node, frames, duration, delay = 0) {
    if (reduced.matches) return;
    node.animate(frames, { duration, delay, easing: "ease-out" });
  }

  // 只在命中瞬間建立光效，回合結束或切換畫面時可直接清除。
  function impact(action, counterReady) {
    if (reduced.matches) return;
    const fire = ["mage", "firebomb", "hi_firebomb"].includes(action);
    const guard = action === "block";
    const heal = ["potion", "hi_potion", "antidote_tea", "scout"].includes(action);
    const dust = action === "reveal_dust";
    const strong = counterReady || action === "captain";
    const color = guard ? "#72dcff" : fire ? "#ff7e28" : heal ? "#6affce" : "#ffdc81";
    const origin = document.createElement("div");
    origin.className = "battle-impact";
    origin.style.setProperty("--glow", color);
    if (guard) origin.classList.add("guard");
    if (fire) origin.classList.add("fire");
    if (heal) origin.classList.add("heal");
    actor.append(origin);
    const lifetime = fire || strong || dust ? 620 : 420;
    const pulse = origin.animate([
      { opacity: 0, scale: ".5" },
      { opacity: 1, scale: "1", offset: .22 },
      { opacity: .92, scale: "1.08", offset: .5 },
      { opacity: 0, scale: "1.28" }
    ], { duration: lifetime, fill: "forwards" });
    pulse.onfinish = pulse.oncancel = () => origin.remove();

    const count = fire || strong || dust ? 24 : 12;
    for (let i = 0; i < count; i++) {
      const spark = document.createElement("i");
      const angle = Math.PI * 2 * i / count;
      const radius = 55 + Math.random() * (strong || fire ? 150 : 80);
      const dx = Math.cos(angle) * radius;
      const dy = Math.sin(angle) * radius - (heal || fire ? 54 : 0);
      if (heal || dust) spark.className = "star";
      origin.append(spark);
      spark.animate([
        { transform: "scale(.1)", opacity: 0 },
        { transform: `translate(${dx * .45}%, ${dy * .45}%) rotate(${angle}rad)`, opacity: 1, offset: .2 },
        { transform: `translate(${dx}%, ${dy}%) rotate(${angle}rad) scale(.3)`, opacity: 0 }
      ], { duration: lifetime * (.65 + Math.random() * .35), fill: "forwards" });
    }
    if (guard || fire || heal || dust) return;
    for (const direction of strong ? [-1, 1] : [-1]) {
      const slash = document.createElement("div");
      slash.className = "battle-slash";
      origin.append(slash);
      const tilt = "rotate(" + direction * 35 + "deg) ";
      motion(slash, [
        { transform: tilt + "scaleX(0)", opacity: 0 },
        { transform: tilt + "scaleX(1)", opacity: 1, offset: .35 },
        { transform: tilt + "scaleX(1.15)", opacity: 0 }], 235, direction > 0 ? 65 : 0);
    }
  }

  function effects(cs, hero, fresh) {
    const { enemy, enemyHitFx } = cs;
    const lost = (fresh ? enemy.maxHp : previous.hp) - enemy.hp;
    const change = fresh ? 0 : hero.hp - previous.heroHp;
    const shocked = !fresh && previous.phase !== enemy.phase;
    if (shocked) {
      motion(el("battle-phase"), [
        { color: "#fff", transform: "scale(1.35)" }, { color: "#ffda99", transform: "scale(1)" }
      ], 600);
    }
    const fx = root.querySelector(".battle-flare");
    if (lost > 0 || enemyHitFx) {
      motion(actor, [{ transform: "translateX(0)" }, { transform: "translateX(2.5%)", filter: "brightness(2)" },
        { transform: "translateX(-1%)" }, { transform: "translateX(0)" }], 270);
    }
    if (action || enemyHitFx) impact(action, previous?.ready);
    action = null;
    const flash = (color, delay) => motion(fx, [
      { boxShadow: "inset 0 0 0 transparent" },
      { boxShadow: "inset 0 0 12vmin " + color, offset: .24 },
      { boxShadow: "inset 0 0 0 transparent" }], 330, delay);
    if (shocked) flash("#f9b54d", 0);
    if (change < 0) {
      flash("#ed452e", 145);
      motion(field, [{ transform: "scale(1)" }, { transform: "scale(1.045) translateY(4px)" },
        { transform: "scale(1)" }], 250, 145);
    } else if (change > 0) flash("#58e7ba", 0);
    // 快速連續下指令時，只留最近一次結算的數字。
    root.querySelectorAll(".float-num").forEach(node => node.remove());
    if (lost) window.AbyssSweeper.Renderer.floatText(actor, lost > 0 ? "−" + lost : "+" + -lost, lost > 0 ? "enemy-dmg" : "heal");
    if (change) window.AbyssSweeper.Renderer.floatText(el("battle-hero"), change < 0 ? "−" + -change : "+" + change, change < 0 ? "dmg" : "heal");
    if (enemy.hp === 0) motion(actor, [{ opacity: 1 }, { opacity: 0 }], 350, 60);
  }

  function command(id, label, detail, disabled, use) {
    const btn = el("cb-" + id);
    btn.querySelector("b").textContent = label;
    btn.querySelector("small").textContent = detail;
    btn.disabled = disabled;
    btn.onclick = () => {
      if (id === "attack" || id === "block") action = id;
      use(btn);
    };
    return btn;
  }

  function suppliesFor(inventory, enemy, hero, actions) {
    return Object.entries(inventory).flatMap(([id, count]) => {
      const item = ITEMS_DATA.ITEMS[id];
      if (!count || !["any", "combat"].includes(item?.context)) return [];
      const full = hero.hp >= hero.maxHp && (id === "potion" || (id === "hi_potion" && !hero.poisonTurns));
      const descriptions = {
        reveal_dust: "驅散黑霧，立刻獲得破招反擊。",
        smoke_bomb: enemy.isBoss ? "掩護米婭，減輕本回合受到的傷害。" : "立即安全撤退。"
      };
      return [{
        id, label: item.name + " × " + count, disabled: full,
        detail: full ? "生命值已滿" : descriptions[id] || item.desc,
        use: () => actions.onUseItem(id)
      }];
    });
  }

  function show(cs, state, weightRatio, actions) {
    const { hero } = state;
    const { enemy, intent, ambush, busy, riposteReady, partyAssistEnabled, morale } = cs;
    const floor = CONFIG.FLOORS[state.floorIndex];
    const fresh = previous?.enemy !== enemy;
    if (fresh) {
      preload(floor);
      returnFocus = document.activeElement;
      document.querySelector(".topbar").inert = true;
      document.querySelector(".workspace").inert = true;
      document.getElementById("event-overlay").classList.add("hidden");
      root.classList.remove("hidden");
      for (const bar of root.querySelectorAll(".battle-meter")) {
        bar.style.setProperty("--hp", "100%");
        bar.getAnimations({ subtree: true }).forEach(animation => animation.finish());
      }
      root.dataset.rank = enemy.isFinalBoss ? "final" : enemy.isBoss ? "boss" : "normal";
      root.dataset.flying = String(["bat", "mist_moth", "boss_mycelium", "boss_weaver"].includes(enemy.id));
      root.querySelector(".battle-backdrop").style.backgroundImage = 'url("' + art.scene.src + '")';
      el("battle-name").textContent = enemy.name;
      el("battle-location").textContent = floor.code + " · " + floor.name;
      const bar = el("battle-enemy-bar");
      bar.querySelectorAll("em").forEach(tick => tick.remove());
      for (const threshold of [enemy.phase2HpPct, enemy.phase3HpPct]) {
        if (!threshold) continue;
        const tick = document.createElement("em");
        tick.style.left = threshold * 100 + "%";
        bar.append(tick);
      }
      drawEnemy(enemy);
    }
    const heavy = !intent.shrouded && intent.type === "heavy";
    const kind = intent.shrouded ? "hidden" : intent.type;
    root.dataset.intent = kind;
    root.classList.toggle("battle-critical", hero.hp <= .3 * hero.maxHp);
    root.classList.toggle("battle-ready", riposteReady);
    const [rank, title] = enemy.title.split(" · ");
    el("battle-rank").textContent = enemy.isBoss ? rank : ambush ? "先手偷襲" : enemy.elite ? "強敵出沒" : "遭遇魔物";
    el("battle-rank").dataset.title = title ? " · " + title : "";
    el("battle-phase").textContent = enemy.isBoss ? "階段 " + enemy.phase : "";
    el("battle-round").textContent = "第 " + cs.turn + " 回合";
    el("battle-armor").textContent = enemy.armor ? "護甲 " + enemy.armor : "";
    meter("enemy", enemy.hp, enemy.maxHp);
    meter("hero", hero.hp, hero.maxHp);
    el("battle-condition").textContent = [hero.poisonTurns > 0 && "中毒", riposteReady && "反擊就緒"].filter(Boolean).join(" · ");
    root.querySelector("#battle-hero img").src = "assets/face-" +
      (hero.hp <= .3 * hero.maxHp ? "fall" : enemy.hp === 0 ? "happy" : "combat") + ".jpg";
    el("battle-prediction").textContent = intent.shrouded || !intent.dmg ? "" : intent.dmg + " 傷害";
    el("battle-intent-name").textContent = intent.shrouded ? "黑霧隱蔽" : intent.label;
    el("battle-advice").textContent = ({
      heavy: "重擊！格擋可破甲並蓄力",
      stunned: "敵人本回合無法反擊",
      hidden: "可用透視粉塵看破黑霧",
      poison: "格擋可避免中毒",
      guard: "防守姿態，揮擊傷害降低",
      heal: "攻擊時回復 " + (intent.healAmt || 7) + " 點生命"
    })[kind] || "可格擋並反震傷害";
    const report = root.querySelector(".battle-report");
    report.textContent = cs.feedback;
    report.scrollTop = 0;

    const fleePct = Math.min(100, Math.round(((weightRatio <= .5 ? 1 : weightRatio <= 1 ? .78 : .55) + (hero.fleeBonus || 0)) * 100));
    const power = hero.atk + (riposteReady ? (hero.riposteBonus || 3) : -(enemy.armor || 0));
    const estimate = Math.max(1, power - (kind === "guard" ? 1 : 0));
    const supplies = suppliesFor(state.inventory, enemy, hero, actions);
    command("attack", riposteReady ? "破招反擊" : "揮擊", intent.shrouded ? "傷害未知" : "預估 " + estimate + " 傷", busy, actions.onAttack);
    const reduction = kind === "heal" ? 65 : Math.min(85, Math.round(65 + (hero.blockBonus || 0) * 100));
    const block = command("block", "舉包格擋", heavy ? "可破招" : "減傷 " + reduction + "%", busy, actions.onBlock);
    block.title = "格擋重擊可削弱護甲並強化下一擊。一般格擋反震 " + (2 + (hero.counterBonus || 0)) + " 點傷害。";
    command("pack", "道具", supplies.length + " 種", busy || !supplies.length, btn =>
      openTray(btn, "戰鬥道具", supplies));
    command("party", "援護", "士氣 " + morale + "/6", busy, btn =>
      openTray(btn, "小隊援護 · 每次 3 點士氣", Object.values(ENEMIES_DATA.PARTY_ASSISTS).map(a => ({
        id: a.id, label: a.name, detail: a.desc, portrait: CONFIG.CHARACTERS[a.id].face,
        disabled: morale < a.cost, use: () => actions.onAssist(a.id)
      })))).hidden = !partyAssistEnabled;
    command("flee", "撤退", enemy.isBoss ? "已封鎖" : "成功 " + fleePct + "%", busy || enemy.isBoss, actions.onFlee);
    el("battle-hero").onclick = actions.onGear;
    el("battle-menu").onclick = () => openTray(el("battle-menu"), "戰鬥選單", [
      { label: "裝備效果", use: actions.onGear },
      { label: "深淵行紀", use: actions.onJournal },
      { label: "遊戲設定", use: actions.onSettings },
      { label: "重試本層", use: actions.onRetry }
    ]);
    el("battle-menu").disabled = el("battle-hero").disabled = busy;
    effects(cs, hero, fresh);
    previous = { enemy, hp: enemy.hp, phase: enemy.phase, heroHp: hero.hp, ready: riposteReady };
    if (fresh) el("cb-attack").focus({ preventScroll: true });
  }

  return { show, hide, preload, isTrayOpen, closeTray };
})();
