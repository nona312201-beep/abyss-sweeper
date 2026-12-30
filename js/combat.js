window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.Combat = (function () {
  const { CONFIG, ENEMIES_DATA, Audio } = window.AbyssSweeper;

  let active = null;

  function makeEnemyInstance(templateId, floorIndex, bossWeakened) {
    const tpl = ENEMIES_DATA.ENEMIES[templateId] || ENEMIES_DATA.ENEMIES.slime;
    const floorCfg = CONFIG.FLOORS[floorIndex] || {};
    const isTutorial = !!floorCfg.tutorial;

    if (isTutorial) {
      return {
        id: tpl.id,
        name: tpl.name + "（幼體）",
        title: "",
        image: tpl.image,
        elite: false,
        isBoss: false,
        isFinalBoss: false,
        maxHp: 7,
        hp: 7,
        atk: 3,
        armor: 0,
        maxArmor: 0,
        lootMat: tpl.lootMat || "herb",
        phase: 1,
        intents: tpl.intents,
        phase2Intents: null,
        phase3Intents: null,
        intentIdx: 0,
        stunned: false,
        shroudBroken: false
      };
    }

    const isBoss = !!tpl.isBoss;
    const hpBonus = isBoss ? 0 : Math.max(0, (floorIndex - 1) % 2) * 2;
    let maxHp = tpl.baseHp + hpBonus;
    let armor = tpl.armor || 0;

    if (isBoss && bossWeakened) {
      maxHp = Math.max(12, Math.round(maxHp * 0.86));
      armor = Math.max(0, armor - 1);
    }

    return {
      id: tpl.id,
      name: tpl.name,
      title: tpl.title || "",
      image: tpl.image,
      elite: !!tpl.elite,
      isBoss,
      isFinalBoss: !!tpl.isFinalBoss,
      maxHp,
      hp: maxHp,
      atk: tpl.baseAtk,
      armor,
      maxArmor: armor,
      lootMat: tpl.lootMat || "crystal",
      phase: 1,
      phase2HpPct: tpl.phase2HpPct || 0,
      phase3HpPct: tpl.phase3HpPct || 0,
      phase2Line: tpl.phase2Line || "",
      phase3Line: tpl.phase3Line || "",
      introLine: tpl.introLine || "",
      intents: tpl.intents,
      phase2Intents: tpl.phase2Intents || null,
      phase3Intents: tpl.phase3Intents || null,
      intentIdx: 0,
      stunned: false,
      shroudBroken: false
    };
  }

  function activeIntents(enemy) {
    if (enemy.phase === 3 && enemy.phase3Intents) return enemy.phase3Intents;
    if (enemy.phase === 2 && enemy.phase2Intents) return enemy.phase2Intents;
    return enemy.intents;
  }

  function currentIntent(enemy, hero) {
    if (enemy.stunned) {
      return { type: "stunned", label: "眩暈無法行動", dmg: 0, shrouded: false };
    }
    const list = activeIntents(enemy);
    const raw = list[enemy.intentIdx % list.length];
    const hidden = !!raw.shrouded && !enemy.shroudBroken && !(hero && hero.hasLantern);
    return {
      type: raw.type,
      label: hidden ? "？？？【黑霧隱蔽】" : raw.label,
      realLabel: raw.label,
      dmg: Math.max(1, Math.round(enemy.atk * raw.mult)),
      healAmt: raw.healAmt || 0,
      shrouded: hidden
    };
  }

  function checkBossPhases() {
    if (!active || !active.enemy.isBoss) return "";
    const e = active.enemy;
    const ratio = e.hp / e.maxHp;
    if (e.phase === 1 && e.phase2HpPct > 0 && ratio <= e.phase2HpPct && e.hp > 0) {
      e.phase = 2;
      e.intentIdx = 0;
      if (e.id === "boss_slimeking") e.armor = 0;
      Audio.bossIntro();
      if (active.onPhaseChange) active.onPhaseChange(2, e);
      return " " + e.phase2Line;
    }
    if (e.phase === 2 && e.phase3HpPct > 0 && ratio <= e.phase3HpPct && e.hp > 0) {
      e.phase = 3;
      e.intentIdx = 0;
      e.shroudBroken = true;
      Audio.assist();
      if (active.onPhaseChange) active.onPhaseChange(3, e);
      return " " + e.phase3Line;
    }
    return "";
  }

  function start(ctx) {
    const {
      tile,
      enemyId,
      floorIndex,
      hero,
      ambush,
      intelSource,
      misread,
      bossWeakened,
      partyAssistEnabled,
      getMorale,
      spendMorale,
      gainMorale,
      onPhaseChange,
      onUpdate,
      onResolve
    } = ctx;

    const enemy = makeEnemyInstance(enemyId || tile.entityId, floorIndex, bossWeakened);

    active = {
      tile,
      enemy,
      hero,
      turn: 1,
      ambush: !!ambush && !enemy.isBoss,
      intelSource: intelSource || null,
      misread: !!misread && !ambush && !enemy.isBoss,
      bossWeakened: !!bossWeakened && enemy.isBoss,
      partyAssistEnabled: !!partyAssistEnabled,
      getMorale: getMorale || (() => 0),
      spendMorale: spendMorale || (() => false),
      gainMorale: gainMorale || (() => {}),
      onPhaseChange: onPhaseChange || null,
      riposteReady: false,
      smokeVeil: false,
      feedback: enemy.isBoss
        ? (enemy.introLine + (bossWeakened ? " 【洞察破綻生效：首領護甲與體力已受削弱！】" : ""))
        : `遭遇「${enemy.name}」！觀察它的下次意圖，蓄力重擊時舉包格擋可觸發反擊破招！`,
      enemyHitFx: false,
      busy: false,
      onUpdate,
      onResolve
    };

    if (enemy.isBoss) {
      Audio.bossIntro();
      if (enemy.isFinalBoss && hero.hasLantern) {
        active.feedback += " 【星輝提燈照亮戰場：黑霧無法隱蔽織霧者的意圖！】";
      }
      onUpdate();
      return active;
    }

    if (active.ambush) {
      const dmg = hero.atk + (hero.ambushBonus || 0);
      enemy.hp = Math.max(0, enemy.hp - dmg);
      enemy.stunned = true;
      if (enemy.armor > 0) enemy.armor = Math.max(0, enemy.armor - 1);
      active.enemyHitFx = true;
      active.feedback = `先手偷襲成功！無視護甲造成 ${dmg} 點傷害，並使「${enemy.name}」首回合陷入眩暈！`;
      Audio.slash();
      if (enemy.hp <= 0) {
        active.busy = true;
        active.onUpdate();
        setTimeout(() => finish("win"), 420);
        return active;
      }
    } else if (active.misread) {
      const dmg = Math.max(1, enemy.atk);
      hero.hp = Math.max(0, hero.hp - dmg);
      active.feedback = `你把這裡誤判成別的東西，被「${enemy.name}」搶先攻擊，受到 ${dmg} 點傷害！`;
      Audio.hit();
      if (hero.hp <= 0) {
        active.busy = true;
        active.onUpdate("hit");
        setTimeout(() => finish("lose"), 400);
        return active;
      }
      active.onUpdate("hit");
      return active;
    } else {
      Audio.encounter();
    }

    onUpdate();
    return active;
  }

  function clearFx() {
    if (!active) return;
    active.enemyHitFx = false;
  }

  function runEnemyTurn(playerBlocked, extraNote) {
    if (!active) return;
    const { enemy, hero } = active;
    const intent = currentIntent(enemy, hero);

    let msg = extraNote ? extraNote + " " : "";
    let heroDamaged = false;

    if (intent.type === "stunned") {
      enemy.stunned = false;
      msg += `「${enemy.name}」仍在眩暈中，錯過了反擊時機！`;
    } else if (intent.type === "heal") {
      const healed = Math.min(enemy.maxHp - enemy.hp, intent.healAmt || 7);
      enemy.hp += healed;
      const dealt = playerBlocked ? Math.max(0, Math.floor(intent.dmg * 0.35)) : intent.dmg;
      if (dealt > 0) {
        hero.hp = Math.max(0, hero.hp - dealt);
        heroDamaged = true;
      }
      Audio.hit();
      msg += `「${enemy.name}」施展 ${intent.realLabel}，回復 ${healed} HP 並造成 ${dealt} 傷害！`;
    } else if (intent.type === "guard") {
      const reducePct = active.smokeVeil ? 0.7 : (0.65 + (hero.blockBonus || 0));
      const dealt = (playerBlocked || active.smokeVeil) ? Math.max(0, Math.floor(intent.dmg * (1 - reducePct))) : intent.dmg;
      if (playerBlocked) {
        const counter = 2 + (hero.counterBonus || 0);
        enemy.hp = Math.max(0, enemy.hp - counter);
        msg += `舉包格擋成功（受 ${dealt} 傷），反震造成 ${counter} 傷害！`;
        Audio.block();
      } else {
        msg += `「${enemy.name}」${intent.realLabel}，造成 ${dealt} 點傷害。`;
        Audio.hit();
      }
      if (dealt > 0) {
        hero.hp = Math.max(0, hero.hp - dealt);
        heroDamaged = true;
      }
    } else {
      const reducePct = active.smokeVeil
        ? 0.72
        : Math.min(0.85, 0.65 + (hero.blockBonus || 0));
      const dealt = (playerBlocked || active.smokeVeil)
        ? Math.max(1, Math.round(intent.dmg * (1 - reducePct)))
        : intent.dmg;

      if (playerBlocked) {
        const counter = 2 + (hero.counterBonus || 0);
        enemy.hp = Math.max(0, enemy.hp - counter);
        active.gainMorale(1);
        if (intent.type === "heavy") {
          active.riposteReady = true;
          if (enemy.armor > 0) enemy.armor = Math.max(0, enemy.armor - 1);
          if (enemy.id === "boss_clockwork" && enemy.phase === 2) {
            enemy.stunned = true;
            msg += `完美格擋過熱重擊（受 ${dealt} 傷）！哨兵長強制過載眩暈，反震 ${counter} 傷且獲得【破招蓄力】！`;
          } else {
            msg += `完美擋下蓄力重擊（受 ${dealt} 傷）！反震 ${counter} 傷、削弱護甲，並獲得【破招蓄力】！`;
          }
        } else {
          msg += `舉包格擋成功！傷害降至 ${dealt}，反震造成 ${counter} 傷害！`;
        }
        Audio.block();
      } else {
        msg += `「${enemy.name}」使出 ${intent.realLabel}，造成 ${dealt} 點傷害！`;
        if (intent.type === "poison") {
          hero.poisonTurns = Math.max(hero.poisonTurns || 0, 2);
          msg += " （陷入中毒！）";
        }
        Audio.hit();
      }
      hero.hp = Math.max(0, hero.hp - dealt);
      heroDamaged = true;
    }

    active.smokeVeil = false;

    // Poison tick at end of turn
    if (hero.hp > 0 && (hero.poisonTurns || 0) > 0) {
      hero.poisonTurns--;
      const pDmg = 2;
      hero.hp = Math.max(0, hero.hp - pDmg);
      heroDamaged = true;
      msg += ` 【毒霧侵蝕 -${pDmg} HP】`;
    }

    const list = activeIntents(enemy);
    enemy.intentIdx = (enemy.intentIdx + 1) % list.length;
    active.turn++;
    msg += checkBossPhases();
    active.feedback = msg;

    if (enemy.hp <= 0) {
      active.busy = true;
      active.onUpdate(heroDamaged ? "hit" : null);
      setTimeout(() => finish("win"), 380);
      return;
    }

    if (hero.hp <= 0) {
      active.busy = true;
      active.onUpdate("hit");
      setTimeout(() => finish("lose"), 400);
      return;
    }

    active.onUpdate(heroDamaged ? "hit" : null);
  }

  function attack() {
    if (!active || active.busy) return;
    const { enemy, hero } = active;
    const intent = currentIntent(enemy, hero);
    const guardPenalty = intent.type === "guard" ? 1 : 0;
    const riposteBonus = active.riposteReady ? (hero.riposteBonus || 3) : 0;
    const armorPenalty = active.riposteReady ? 0 : (enemy.armor || 0);
    const dmg = Math.max(1, hero.atk + riposteBonus - guardPenalty - armorPenalty);

    const usedRiposte = active.riposteReady;
    active.riposteReady = false;
    enemy.hp = Math.max(0, enemy.hp - dmg);
    active.enemyHitFx = true;
    active.gainMorale(1);
    Audio.slash();

    if (enemy.hp <= 0) {
      active.feedback = `你奮力揮擊造成 ${dmg} 點傷害，擊敗了「${enemy.name}」！`;
      active.busy = true;
      active.onUpdate();
      setTimeout(() => finish("win"), 420);
      return;
    }

    const phaseNote = checkBossPhases();
    let note = usedRiposte
      ? `【破招反擊！】穿透護甲造成 ${dmg} 點重創！`
      : armorPenalty > 0
        ? `你揮擊造成 ${dmg} 傷害（被護甲抵擋 ${armorPenalty}）。`
        : guardPenalty > 0
          ? `你的揮擊被格擋 1 點，造成 ${dmg} 傷害。`
          : `你揮擊「${enemy.name}」造成 ${dmg} 點傷害。`;
    note += phaseNote;
    runEnemyTurn(false, note);
  }

  function block() {
    if (!active || active.busy) return;
    runEnemyTurn(true, "你將大行李包穩穩橫在身前！");
  }

  function flee(weightRatio) {
    if (!active || active.busy) return;
    if (active.enemy.isBoss) {
      active.feedback = "首領堵住了整座階梯，無法撤退！觀察意圖迎戰或善用道具吧！";
      active.onUpdate();
      return;
    }
    const base = weightRatio <= 0.5 ? 1.0 : weightRatio <= 1.0 ? 0.78 : 0.55;
    const chance = Math.min(1.0, base + (active.hero.fleeBonus || 0));
    if (Math.random() <= chance) {
      active.feedback = "趁敵人撲空的瞬間，你敏捷鑽回上一格！";
      active.busy = true;
      active.onUpdate();
      Audio.step();
      setTimeout(() => finish("flee"), 280);
    } else {
      runEnemyTurn(false, "行李太重沒能甩開！");
    }
  }

  function useAssist(assistId) {
    if (!active || active.busy || !active.partyAssistEnabled) return false;
    const assist = ENEMIES_DATA.PARTY_ASSISTS[assistId];
    if (!assist) return false;
    if (!active.spendMorale(assist.cost)) return false;

    const { enemy, hero } = active;
    Audio.assist();

    if (assistId === "captain") {
      const dmg = 14;
      enemy.armor = 0;
      enemy.hp = Math.max(0, enemy.hp - dmg);
      active.enemyHitFx = true;
      const phaseNote = checkBossPhases();
      active.feedback = `${assist.quote} 造成 ${dmg} 傷害並徹底擊碎全部護甲！${phaseNote}`;
      if (enemy.hp <= 0) {
        active.busy = true;
        active.onUpdate();
        setTimeout(() => finish("win"), 440);
        return true;
      }
      active.onUpdate();
      return true;
    }

    if (assistId === "mage") {
      const dmg = 11;
      enemy.hp = Math.max(0, enemy.hp - dmg);
      enemy.stunned = true;
      enemy.shroudBroken = true;
      active.enemyHitFx = true;
      const phaseNote = checkBossPhases();
      active.feedback = `${assist.quote} 熾焰造成 ${dmg} 傷害、驅散黑霧並眩暈敵人！${phaseNote}`;
      if (enemy.hp <= 0) {
        active.busy = true;
        active.onUpdate();
        setTimeout(() => finish("win"), 440);
        return true;
      }
      active.onUpdate();
      return true;
    }

    if (assistId === "scout") {
      hero.hp = Math.min(hero.maxHp, hero.hp + 8);
      hero.poisonTurns = 0;
      enemy.shroudBroken = true;
      active.riposteReady = true;
      active.feedback = `${assist.quote} 回復 8 HP、淨化中毒、看破黑霧並獲得【破招蓄力】！`;
      active.onUpdate("heal");
      return true;
    }
    return false;
  }

  function useItem(itemId) {
    if (!active || active.busy) return false;
    const { enemy, hero } = active;

    if (itemId === "firebomb" || itemId === "hi_firebomb") {
      const isHi = itemId === "hi_firebomb";
      const dmg = isHi ? 17 : 10;
      enemy.hp = Math.max(0, enemy.hp - dmg);
      enemy.stunned = true;
      enemy.armor = isHi ? 0 : Math.max(0, (enemy.armor || 0) - 1);
      active.enemyHitFx = true;
      Audio.fire();
      if (enemy.hp <= 0) {
        active.feedback = `${isHi ? "高爆火焰瓶" : "火焰瓶"}轟然炸裂！造成 ${dmg} 傷害，直接擊潰「${enemy.name}」！`;
        active.busy = true;
        active.onUpdate();
        setTimeout(() => finish("win"), 420);
      } else {
        const phaseNote = checkBossPhases();
        active.feedback = `${isHi ? "高爆火焰瓶" : "火焰瓶"}造成 ${dmg} 傷害、削弱護甲並將「${enemy.name}」炸暈 1 回合！${phaseNote}`;
        active.onUpdate();
      }
      return true;
    }

    if (itemId === "reveal_dust") {
      enemy.shroudBroken = true;
      active.riposteReady = true;
      Audio.reveal();
      active.feedback = "撒出透視粉塵！驅散黑霧隱蔽，看清弱點並獲得【破招蓄力】！";
      active.onUpdate("loot");
      return true;
    }

    if (itemId === "smoke_bomb") {
      if (enemy.isBoss) {
        active.smokeVeil = true;
        Audio.reveal();
        runEnemyTurn(false, "在首領戰拋出煙霧彈掩護身形（本回合減傷 72%）！");
        return true;
      }
      active.feedback = "煙霧彈炸開！你摀住口鼻順利退回上一安全格！";
      active.busy = true;
      Audio.reveal();
      active.onUpdate();
      setTimeout(() => finish("flee"), 300);
      return true;
    }

    if (itemId === "potion" || itemId === "hi_potion" || itemId === "antidote_tea") {
      runEnemyTurn(false, `你在間隙迅速飲用${itemId === "hi_potion" ? "濃縮藥劑" : itemId === "antidote_tea" ? "解毒草茶" : "治療藥水"}！`);
      return true;
    }
    return false;
  }

  function finish(outcome) {
    if (!active) return;
    const cb = active.onResolve;
    const payload = { outcome, tile: active.tile, enemy: active.enemy };
    active = null;
    cb(payload);
  }

  function getState() {
    if (!active) return null;
    return {
      enemy: active.enemy,
      intent: currentIntent(active.enemy, active.hero),
      turn: active.turn,
      ambush: active.ambush,
      intelSource: active.intelSource,
      misread: active.misread,
      riposteReady: active.riposteReady,
      partyAssistEnabled: active.partyAssistEnabled,
      morale: active.getMorale(),
      feedback: active.feedback,
      enemyHitFx: active.enemyHitFx,
      busy: active.busy
    };
  }

  function canAct() {
    return !!active && !active.busy;
  }

  function cancel() {
    active = null;
  }

  return {
    start,
    attack,
    block,
    flee,
    useAssist,
    useItem,
    clearFx,
    canAct,
    getState,
    cancel
  };
})();
