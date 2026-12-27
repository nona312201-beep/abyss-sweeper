window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.Combat = (function () {
  const { CONFIG, Audio } = window.AbyssSweeper;

  let active = null;

  function makeEnemyInstance(templateId, floorIndex) {
    const tpl = CONFIG.ENEMIES[templateId] || CONFIG.ENEMIES.slime;
    const isTutorial = CONFIG.FLOORS[floorIndex] && CONFIG.FLOORS[floorIndex].tutorial;
    if (isTutorial) {
      return {
        id: tpl.id,
        name: tpl.name + "（幼体）",
        image: tpl.image,
        elite: false,
        maxHp: 7,
        hp: 7,
        atk: 3,
        intents: tpl.intents,
        intentIdx: 0,
        stunned: false
      };
    }
    const depth = Math.max(0, floorIndex - 1);
    const hpScale = depth * 4;
    const atkScale = depth;
    return {
      id: tpl.id,
      name: tpl.name,
      image: tpl.image,
      elite: !!tpl.elite,
      maxHp: tpl.baseHp + hpScale,
      hp: tpl.baseHp + hpScale,
      atk: tpl.baseAtk + atkScale,
      intents: tpl.intents,
      intentIdx: 0,
      stunned: false
    };
  }

  function currentIntent(enemy) {
    if (enemy.stunned) {
      return { type: "stunned", label: "眩晕无法行动", dmg: 0 };
    }
    const raw = enemy.intents[enemy.intentIdx % enemy.intents.length];
    return {
      type: raw.type,
      label: raw.label,
      dmg: Math.max(1, Math.round(enemy.atk * raw.mult))
    };
  }

  function start(ctx) {
    const { tile, floorIndex, hero, ambush, intelSource, misread, onUpdate, onResolve } = ctx;
    const enemy = makeEnemyInstance(tile.entityId, floorIndex);

    active = {
      tile,
      enemy,
      hero,
      turn: 1,
      ambush: !!ambush,
      intelSource: intelSource || null,
      misread: !!misread && !ambush,
      feedback: ambush
        ? `你提前${intelSource === "peek" ? "探出了" : intelSource === "known" ? "记住了" : "标出了"}「${enemy.name}」的踪迹！发动先手偷袭，白嫖一次挥击！`
        : `遭遇「${enemy.name}」！观察它的下次意图，也可直接点击左侧行李包使用道具。`,
      enemyHitFx: false,
      busy: false,
      onUpdate,
      onResolve
    };

    if (ambush) {
      const dmg = hero.atk;
      enemy.hp = Math.max(0, enemy.hp - dmg);
      enemy.stunned = true;
      active.enemyHitFx = true;
      active.feedback = `先手偷袭成功！对「${enemy.name}」造成 ${dmg} 点伤害，并使其首回合陷入眩晕！`;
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
      active.feedback = `你把这里误判成别的东西，被「${enemy.name}」抢先攻击，受到 ${dmg} 点伤害！`;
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
    const intent = currentIntent(enemy);

    let msg = extraNote ? extraNote + " " : "";
    let heroDamaged = false;

    if (intent.type === "stunned") {
      enemy.stunned = false;
      msg += `「${enemy.name}」仍在眩晕中，错过了反击时机！`;
    } else if (intent.type === "guard") {
      const dealt = playerBlocked ? Math.max(0, Math.floor(intent.dmg * 0.35)) : intent.dmg;
      if (playerBlocked) {
        const counter = 2;
        enemy.hp = Math.max(0, enemy.hp - counter);
        msg += `「${enemy.name}」警戒反击被你格挡（受 ${dealt} 伤），反震造成 ${counter} 伤害！`;
        Audio.block();
      } else {
        msg += `「${enemy.name}」${intent.label}，造成 ${dealt} 点伤害。`;
        Audio.hit();
      }
      if (dealt > 0) {
        hero.hp = Math.max(0, hero.hp - dealt);
        heroDamaged = true;
      }
    } else {
      const reducePct = 0.65 + (hero.blockBonus || 0);
      const dealt = playerBlocked
        ? Math.max(1, Math.round(intent.dmg * (1 - reducePct)))
        : intent.dmg;
      if (playerBlocked) {
        const counter = 2;
        enemy.hp = Math.max(0, enemy.hp - counter);
        msg += `举包格挡成功！伤害降至 ${dealt}，顺势撞退敌人造成 ${counter} 伤害！`;
        Audio.block();
      } else {
        msg += `「${enemy.name}」使出 ${intent.label}，对你造成 ${dealt} 点伤害！`;
        Audio.hit();
      }
      hero.hp = Math.max(0, hero.hp - dealt);
      heroDamaged = true;
    }

    enemy.intentIdx = (enemy.intentIdx + 1) % enemy.intents.length;
    active.turn++;
    active.feedback = msg;

    if (enemy.hp <= 0) {
      active.busy = true;
      active.onUpdate(heroDamaged ? "hit" : null);
      setTimeout(() => finish("win"), 360);
      return;
    }

    if (hero.hp <= 0) {
      active.busy = true;
      active.onUpdate("hit");
      setTimeout(() => finish("lose"), 380);
      return;
    }

    active.onUpdate(heroDamaged ? "hit" : null);
  }

  function attack() {
    if (!active || active.busy) return;
    const { enemy, hero } = active;
    const guardPenalty = currentIntent(enemy).type === "guard" ? 1 : 0;
    const dmg = Math.max(1, hero.atk - guardPenalty);
    enemy.hp = Math.max(0, enemy.hp - dmg);
    active.enemyHitFx = true;
    Audio.slash();

    if (enemy.hp <= 0) {
      active.feedback = `你奋力挥击造成 ${dmg} 点伤害，击败了「${enemy.name}」！`;
      active.busy = true;
      active.onUpdate();
      setTimeout(() => finish("win"), 380);
      return;
    }

    const note = guardPenalty > 0
      ? `你的挥击被格挡了 1 点，造成 ${dmg} 伤害。`
      : `你挥击「${enemy.name}」造成 ${dmg} 点伤害。`;
    runEnemyTurn(false, note);
  }

  function block() {
    if (!active || active.busy) return;
    runEnemyTurn(true, "你把大行李包横在胸前！");
  }

  function flee(weightRatio) {
    if (!active || active.busy) return;
    const chance = weightRatio <= 0.5 ? 1.0 : weightRatio <= 1.0 ? 0.78 : 0.55;
    if (Math.random() <= chance) {
      active.feedback = "趁敌人扑空的瞬间，你敏捷钻回上一格！";
      active.busy = true;
      active.onUpdate();
      Audio.step();
      setTimeout(() => finish("flee"), 280);
    } else {
      runEnemyTurn(false, "行李太重没能甩开！");
    }
  }

  function useItem(itemId) {
    if (!active || active.busy) return false;
    const { enemy } = active;
    if (itemId === "firebomb") {
      const dmg = 10;
      enemy.hp = Math.max(0, enemy.hp - dmg);
      enemy.stunned = true;
      active.enemyHitFx = true;
      Audio.fire();
      if (enemy.hp <= 0) {
        active.feedback = `队友的火焰瓶轰然炸裂！造成 ${dmg} 伤害，直接烧散了「${enemy.name}」！`;
        active.busy = true;
        active.onUpdate();
        setTimeout(() => finish("win"), 420);
      } else {
        active.feedback = `火焰瓶造成 ${dmg} 伤害，并将「${enemy.name}」炸晕 1 回合！`;
        active.onUpdate();
      }
      return true;
    }
    if (itemId === "smoke_bomb") {
      active.feedback = "烟雾弹炸开！你捂住口鼻顺利退回上一安全格！";
      active.busy = true;
      Audio.reveal();
      active.onUpdate();
      setTimeout(() => finish("flee"), 300);
      return true;
    }
    if (itemId === "potion") {
      runEnemyTurn(false, "你在间隙迅速灌下治疗药水！");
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
      intent: currentIntent(active.enemy),
      turn: active.turn,
      ambush: active.ambush,
      intelSource: active.intelSource,
      misread: active.misread,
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
    useItem,
    clearFx,
    canAct,
    getState,
    cancel
  };
})();
