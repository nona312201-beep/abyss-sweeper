window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.Camp = (function () {
  const { ITEMS_DATA, STORY_DATA, Audio } = window.AbyssSweeper;

  function canCraft(state, recipe) {
    if (!state || !recipe) return false;
    const mats = state.materials || {};
    for (const [mId, need] of Object.entries(recipe.cost)) {
      if ((mats[mId] || 0) < need) return false;
    }
    return true;
  }

  function craft(state, recipeId) {
    const rec = ITEMS_DATA.RECIPES.find((r) => r.id === recipeId);
    if (!rec || !canCraft(state, rec)) return null;
    for (const [mId, need] of Object.entries(rec.cost)) {
      state.materials[mId] = Math.max(0, (state.materials[mId] || 0) - need);
    }
    state.inventory[rec.outputId] = (state.inventory[rec.outputId] || 0) + (rec.outputQty || 1);
    Audio.craft();
    return ITEMS_DATA.ITEMS[rec.outputId];
  }

  function stashItem(state, itemId) {
    if (!state || !state.inventory[itemId] || state.inventory[itemId] <= 0) return false;
    state.inventory[itemId]--;
    if (state.inventory[itemId] <= 0) delete state.inventory[itemId];
    state.stash = state.stash || {};
    state.stash[itemId] = (state.stash[itemId] || 0) + 1;
    Audio.flag();
    return true;
  }

  function unstashItem(state, itemId) {
    if (!state || !state.stash || !state.stash[itemId] || state.stash[itemId] <= 0) return false;
    state.stash[itemId]--;
    if (state.stash[itemId] <= 0) delete state.stash[itemId];
    state.inventory[itemId] = (state.inventory[itemId] || 0) + 1;
    Audio.item();
    return true;
  }

  function canLearnSkill(state, skill) {
    if (!state || !skill) return false;
    const learned = state.learnedSkills || [];
    if (learned.includes(skill.id)) return false;
    if (skill.req && !learned.includes(skill.req)) return false;
    return (state.skillPoints || 0) >= skill.cost;
  }

  function learnSkill(state, skillId) {
    const sk = ITEMS_DATA.SKILLS.find((s) => s.id === skillId);
    if (!sk || !canLearnSkill(state, sk)) return null;
    state.skillPoints -= sk.cost;
    state.learnedSkills = state.learnedSkills || [];
    state.learnedSkills.push(sk.id);
    sk.apply(state);
    Audio.craft();
    return sk;
  }

  function getCampConfig(campId) {
    return STORY_DATA.CAMPS[campId] || STORY_DATA.CAMPS[1];
  }

  function applyTalkReward(state, talk, helpers) {
    if (!talk || !talk.reward) return;
    const rw = talk.reward;
    if (rw.mat) {
      state.materials = state.materials || {};
      for (const [k, v] of Object.entries(rw.mat)) {
        state.materials[k] = (state.materials[k] || 0) + v;
      }
    }
    if (rw.item) {
      for (const [k, v] of Object.entries(rw.item)) {
        state.inventory[k] = (state.inventory[k] || 0) + v;
      }
    }
    if (rw.gear && !state.gear.includes(rw.gear) && ITEMS_DATA.GEAR[rw.gear]) {
      state.gear.push(rw.gear);
      ITEMS_DATA.GEAR[rw.gear].apply(state.hero);
    }
    if (rw.heal) {
      state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + rw.heal);
    }
    if (rw.fullHp) {
      state.hero.hp = state.hero.maxHp;
      state.hero.poisonTurns = 0;
    }
    if (rw.fullSniff) {
      state.sniffCharges = state.hero.maxSniff || 2;
    }
    if (rw.log && helpers && helpers.addLog) {
      helpers.addLog(rw.log, "stairs");
    }
  }

  return {
    canCraft,
    craft,
    stashItem,
    unstashItem,
    canLearnSkill,
    learnSkill,
    getCampConfig,
    applyTalkReward
  };
})();
