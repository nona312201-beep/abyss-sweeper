window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.Traps = (function () {
  const { CONFIG, Audio } = window.AbyssSweeper;

  let active = null;
  let rafId = null;
  let keyHandler = null;
  let lastTs = 0;

  function cleanupListeners() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (keyHandler) {
      window.removeEventListener("keydown", keyHandler);
      keyHandler = null;
    }
  }

  function start(ctx) {
    cleanupListeners();
    const { tile, floorIndex, hero, flagged, intelSource, misread, overweight, onUpdate, onResolve } = ctx;
    const isMisread = !!misread && !flagged;
    const tpl = CONFIG.TRAPS[tile.entityId] || CONFIG.TRAPS.rocks;
    const isTutorial = CONFIG.FLOORS[floorIndex] && CONFIG.FLOORS[floorIndex].tutorial;
    const depth = Math.max(0, floorIndex - 1);
    const dmg = isTutorial ? 3 : tpl.baseDmg + depth;

    const mods = [];
    if (flagged) {
      mods.push({
        label: intelSource === "peek" ? "提前探出陷阱：判定大幅放寬" : "提前標記陷阱：判定大幅放寬",
        good: true
      });
    }
    if (isMisread) {
      mods.push({ label: "誤判標記：慌亂中判定收緊", good: false });
    }
    if (hero.qteBonusPct > 0 && tpl.mode === "qte") {
      mods.push({ label: `角色/裝備安全區 +${hero.qteBonusPct}%`, good: true });
    }
    if (hero.diceBonus > 0 && tpl.mode === "dice") {
      mods.push({ label: `裝備擲骰 +${hero.diceBonus}`, good: true });
    }
    if (overweight) {
      mods.push({ label: "背囊超重：閃避變窄 / 擲骰 -1", good: false });
    }

    if (!flagged) {
      Audio.encounter();
    }

    if (tpl.mode === "qte") {
      const safeWidth = Math.max(16, Math.min(72, 26 + (flagged ? 22 : 0) + (hero.qteBonusPct || 0) - (overweight ? 8 : 0) - (isMisread ? 10 : 0)));
      const perfectWidth = Math.min(12, Math.max(8, Math.round(safeWidth * 0.28)));
      const safeStart = Math.round(14 + Math.random() * (86 - 14 - safeWidth));
      const perfectStart = safeStart + Math.round((safeWidth - perfectWidth) / 2);

      active = {
        mode: "qte",
        tile,
        trap: tpl,
        dmg,
        flagged: !!flagged,
        misread: isMisread,
        intelSource: intelSource || null,
        overweight: !!overweight,
        mods,
        pos: 0,
        dir: 1,
        speed: isTutorial ? 74 : (92 + depth * 10),
        safeStart,
        safeWidth,
        perfectStart,
        perfectWidth,
        resolved: false,
        resultText: "",
        resultTier: null,
        onUpdate,
        onResolve
      };

      lastTs = 0;
      const step = (ts) => {
        if (!active || active.resolved) return;
        if (!lastTs) lastTs = ts;
        const dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        active.pos += active.dir * active.speed * dt;
        if (active.pos >= 100) {
          active.pos = 100;
          active.dir = -1;
        } else if (active.pos <= 0) {
          active.pos = 0;
          active.dir = 1;
        }
        const cursorEl = document.getElementById("qte-cursor");
        if (cursorEl) cursorEl.style.left = active.pos.toFixed(1) + "%";
        rafId = requestAnimationFrame(step);
      };
      rafId = requestAnimationFrame(step);
    } else {
      const bonus = (hero.diceBonus || 0) - (overweight ? 1 : 0);
      const dc = Math.max(5, tpl.dc + (depth >= 2 ? 1 : 0) - (flagged ? 2 : 0) + (isMisread ? 1 : 0));
      active = {
        mode: "dice",
        tile,
        trap: tpl,
        dmg,
        flagged: !!flagged,
        misread: isMisread,
        intelSource: intelSource || null,
        overweight: !!overweight,
        mods,
        dc,
        bonus,
        die1: "?",
        die2: "?",
        rolling: false,
        resolved: false,
        resultText: "",
        resultTier: null,
        onUpdate,
        onResolve
      };
    }

    keyHandler = (e) => {
      if (e.code === "Space") {
        e.preventDefault();
        trigger();
      }
    };
    window.addEventListener("keydown", keyHandler);

    onUpdate();
    return active;
  }

  function trigger() {
    if (!active || active.resolved) return;
    if (active.mode === "qte") {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      const p = active.pos;
      const inPerfect = p >= active.perfectStart && p <= active.perfectStart + active.perfectWidth;
      const inSafe = p >= active.safeStart && p <= active.safeStart + active.safeWidth;

      if (inPerfect) {
        resolveWith("perfect", "完美閃避！毫髮無損，還順手撿起 1 顆探路石子。");
      } else if (inSafe) {
        resolveWith("pass", "險險避開機關！未受傷害，陷阱已安全失效。");
      } else {
        resolveWith("fail", `差了一點！被「${active.trap.name}」擊中，受到 ${active.dmg} 點傷害。`);
      }
    } else if (active.mode === "dice" && !active.rolling) {
      active.rolling = true;
      Audio.dice();
      active.onUpdate();

      let ticks = 0;
      const timer = setInterval(() => {
        if (!active || active.resolved) {
          clearInterval(timer);
          return;
        }
        ticks++;
        active.die1 = Math.floor(Math.random() * 6) + 1;
        active.die2 = Math.floor(Math.random() * 6) + 1;
        const d1 = document.getElementById("die-face-1");
        const d2 = document.getElementById("die-face-2");
        if (d1) d1.textContent = String(active.die1);
        if (d2) d2.textContent = String(active.die2);

        if (ticks >= 7) {
          clearInterval(timer);
          active.rolling = false;
          const total = active.die1 + active.die2 + active.bonus;
          if (active.die1 + active.die2 >= 11 || total >= active.dc + 3) {
            resolveWith("perfect", `大成功！（${active.die1}+${active.die2}${active.bonus >= 0 ? "+" + active.bonus : active.bonus}=${total} ≥ DC ${active.dc}）完美拆解並回收 1 顆探路石子！`);
          } else if (total >= active.dc) {
            resolveWith("pass", `檢定通過！（${active.die1}+${active.die2}${active.bonus >= 0 ? "+" + active.bonus : active.bonus}=${total} ≥ DC ${active.dc}）安全脫困。`);
          } else {
            resolveWith("fail", `檢定失敗！（${active.die1}+${active.die2}${active.bonus >= 0 ? "+" + active.bonus : active.bonus}=${total} < DC ${active.dc}）受到 ${active.dmg} 點傷害。`);
          }
        }
      }, 60);
    }
  }

  function useDisarmKit() {
    if (!active || active.resolved) return false;
    cleanupListeners();
    resolveWith("perfect", "使用拆解工具直接卡死機括！完美解除陷阱並回收 1 顆探路石子。");
    return true;
  }

  function resolveWith(tier, text) {
    if (!active) return;
    cleanupListeners();
    active.resolved = true;
    active.resultTier = tier;
    active.resultText = text;
    if (tier === "fail") {
      Audio.qteFail();
    } else {
      Audio.qteSuccess();
    }
    active.onUpdate(tier === "fail" ? "hit" : "loot");
  }

  function confirmClose() {
    if (!active || !active.resolved) return;
    const cb = active.onResolve;
    const payload = {
      tier: active.resultTier,
      dmg: active.resultTier === "fail" ? active.dmg : 0,
      tile: active.tile,
      trap: active.trap
    };
    active = null;
    cleanupListeners();
    cb(payload);
  }

  function getState() {
    return active;
  }

  function cancel() {
    active = null;
    cleanupListeners();
  }

  return {
    start,
    trigger,
    useDisarmKit,
    confirmClose,
    getState,
    cancel
  };
})();
