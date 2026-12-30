window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.Traps = (function () {
  const { CONFIG, Audio } = window.AbyssSweeper;

  let active = null;
  let rafId = null;
  let keyHandler = null;
  let seqTimers = [];
  let lastTs = 0;

  const RUNE_GLYPHS = ["◈", "△", "◇", "✦"];

  function cleanupListeners(keepKeyboard = false) {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (keyHandler && !keepKeyboard) {
      window.removeEventListener("keydown", keyHandler);
      keyHandler = null;
    }
    for (const tid of seqTimers) clearTimeout(tid);
    seqTimers = [];
  }

  function playSequencePlayback() {
    if (!active || active.mode !== "sequence" || active.resolved) return;
    for (const tid of seqTimers) clearTimeout(tid);
    seqTimers = [];
    active.showingSeq = true;
    active.activeRune = -1;
    active.onUpdate();

    const stepMs = active.overweight ? 420 : (active.flagged ? 620 : 520);
    active.sequence.forEach((runeIdx, i) => {
      const tOn = setTimeout(() => {
        if (!active || active.resolved) return;
        active.activeRune = runeIdx;
        Audio.rune(runeIdx);
        active.onUpdate();
      }, 320 + i * stepMs);
      const tOff = setTimeout(() => {
        if (!active || active.resolved) return;
        active.activeRune = -1;
        active.onUpdate();
      }, 320 + i * stepMs + Math.round(stepMs * 0.65));
      seqTimers.push(tOn, tOff);
    });

    const tEnd = setTimeout(() => {
      if (!active || active.resolved) return;
      active.showingSeq = false;
      active.activeRune = -1;
      active.onUpdate();
    }, 360 + active.sequence.length * stepMs);
    seqTimers.push(tEnd);
  }

  function start(ctx) {
    cleanupListeners();
    const { tile, floorIndex, hero, flagged, intelSource, misread, overweight, onUpdate, onResolve } = ctx;
    const isMisread = !!misread && !flagged;
    const tpl = CONFIG.TRAPS[tile.entityId] || CONFIG.TRAPS.rocks;
    const floorCfg = CONFIG.FLOORS[floorIndex] || {};
    const isTutorial = !!floorCfg.tutorial;
    const act = floorCfg.act || 1;
    const dmg = isTutorial ? 3 : tpl.baseDmg + Math.max(0, act - 1);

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
      mods.push({ label: `裝備/天賦擲骰 +${hero.diceBonus}`, good: true });
    }
    if (tpl.mode === "sequence" && flagged) {
      mods.push({ label: "提前偵破：拆線步驟縮減且提示首碼", good: true });
    }
    if (overweight) {
      mods.push({ label: "背囊超重：判定收緊 / 節奏加快", good: false });
    }

    if (!flagged) {
      Audio.encounter();
    }

    if (tpl.mode === "qte") {
      const safeWidth = Math.max(16, Math.min(74, 26 + (flagged ? 22 : 0) + (hero.qteBonusPct || 0) - (overweight ? 8 : 0) - (isMisread ? 10 : 0)));
      const perfectWidth = Math.min(13, Math.max(8, Math.round(safeWidth * 0.28)));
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
        speed: isTutorial ? 74 : Math.round((88 + act * 7) * (tpl.speedMult || 1)),
        safeStart,
        safeWidth,
        perfectStart,
        perfectWidth,
        resolved: false,
        masterBonus: false,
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
    } else if (tpl.mode === "sequence") {
      const baseLen = tpl.seqLen || 3;
      const seqLen = Math.max(2, baseLen - (flagged ? 1 : 0) + (isMisread ? 1 : 0));
      const sequence = [];
      for (let i = 0; i < seqLen; i++) {
        let pick = Math.floor(Math.random() * 4);
        if (i > 0 && pick === sequence[i - 1]) pick = (pick + 1 + Math.floor(Math.random() * 3)) % 4;
        sequence.push(pick);
      }
      active = {
        mode: "sequence",
        tile,
        trap: tpl,
        dmg,
        flagged: !!flagged,
        misread: isMisread,
        intelSource: intelSource || null,
        overweight: !!overweight,
        mods,
        glyphs: RUNE_GLYPHS,
        sequence,
        inputIdx: 0,
        showingSeq: true,
        activeRune: -1,
        replaysLeft: 1,
        resolved: false,
        masterBonus: false,
        resultText: "",
        resultTier: null,
        onUpdate,
        onResolve
      };
      playSequencePlayback();
    } else {
      const bonus = (hero.diceBonus || 0) - (overweight ? 1 : 0);
      const dc = Math.max(5, (tpl.dc || 7) + (act >= 4 ? 1 : 0) - (flagged ? 2 : 0) + (isMisread ? 1 : 0));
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
        masterBonus: false,
        resultText: "",
        resultTier: null,
        onUpdate,
        onResolve
      };
    }

    keyHandler = (e) => {
      if (!active || e.repeat || document.querySelector("dialog[open], .modal-overlay:not(.hidden)")) return;
      if (active.resolved) {
        if (e.code === "Space" || e.key === "Enter") {
          e.preventDefault();
          confirmClose();
        }
        return;
      }
      if (active.mode === "sequence") {
        if (e.key >= "1" && e.key <= "4") {
          e.preventDefault();
          pressRune(Number(e.key) - 1);
        }
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        trigger();
      }
    };
    window.addEventListener("keydown", keyHandler);

    onUpdate();
    return active;
  }

  function pressRune(idx) {
    if (!active || active.mode !== "sequence" || active.resolved || active.showingSeq) return;
    Audio.rune(idx);
    const expected = active.sequence[active.inputIdx];
    if (idx === expected) {
      active.inputIdx++;
      if (active.inputIdx >= active.sequence.length) {
        resolveWith(
          active.flagged || active.replaysLeft > 0 ? "perfect" : "pass",
          "符文順序完全正確！機關核心安靜停擺，還回收了 1 顆探路石子與零件！"
        );
      } else {
        active.onUpdate();
      }
    } else {
      resolveWith("fail", `符文節點接錯了！「${active.trap.name}」失控噴發，受到 ${active.dmg} 點傷害。`);
    }
  }

  function replaySequence() {
    if (!active || active.mode !== "sequence" || active.resolved || active.showingSeq || active.replaysLeft <= 0) return;
    active.replaysLeft--;
    active.inputIdx = 0;
    playSequencePlayback();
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
        resolveWith("perfect", "完美閃避！毫髮無損，還順手撿起 1 顆探路石子與零件。");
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
            const pNote = active.trap.poison ? "並吸入了少許毒霧（中毒）！" : "。";
            resolveWith("fail", `檢定失敗！（${active.die1}+${active.die2}${active.bonus >= 0 ? "+" + active.bonus : active.bonus}=${total} < DC ${active.dc}）受到 ${active.dmg} 點傷害${pNote}`);
          }
        }
      }, 60);
    }
  }

  function useDisarmKit(isMaster) {
    if (!active || active.resolved) return false;
    active.masterBonus = !!isMaster;
    resolveWith(
      "perfect",
      isMaster
        ? "精密拆解鉗完美解除機關！回復 4 HP 並額外拆下 2 份黃銅零件！"
        : "使用拆解工具直接卡死機括！完美解除陷阱並回收 1 顆探路石子。"
    );
    return true;
  }

  function resolveWith(tier, text) {
    if (!active) return;
    // 判定結束後保留鍵盤監聽，讓玩家能按空白鍵確認結果。
    cleanupListeners(true);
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
      poisoned: active.resultTier === "fail" && !!active.trap.poison,
      masterBonus: !!active.masterBonus,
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
    pressRune,
    replaySequence,
    useDisarmKit,
    confirmClose,
    getState,
    cancel
  };
})();
