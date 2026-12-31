window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.ITEMS_DATA = {
  ITEMS: {
    potion: {
      id: "potion",
      name: "治療藥水",
      glyph: "+",
      weight: 1,
      context: "any",
      desc: "回復 10 點生命值"
    },
    hi_potion: {
      id: "hi_potion",
      name: "濃縮治療藥劑",
      glyph: "＋",
      weight: 1,
      context: "any",
      desc: "諾亞精煉：回復 18 點生命值並解除中毒"
    },
    ration: {
      id: "ration",
      name: "行軍乾糧",
      glyph: "糧",
      weight: 1,
      context: "explore",
      desc: "回復 6 HP 並恢復 1 次獸人嗅探"
    },
    antidote_tea: {
      id: "antidote_tea",
      name: "解毒草茶",
      glyph: "茶",
      weight: 1,
      context: "any",
      desc: "回復 8 HP、立即解除中毒並恢復 1 次嗅探"
    },
    pebble: {
      id: "pebble",
      name: "探路石子",
      glyph: "石",
      weight: 1,
      context: "explore",
      desc: "瞄準 4 格內 1 個迷霧格，無視孢子安全窺探真相"
    },
    reveal_dust: {
      id: "reveal_dust",
      name: "透視粉塵",
      glyph: "粉",
      weight: 1,
      context: "any",
      desc: "探索時顯現周圍 3×3；戰鬥中可驅散 Boss 黑霧隱蔽"
    },
    mist_sachet: {
      id: "mist_sachet",
      name: "驅霧香囊",
      glyph: "香",
      weight: 1,
      context: "explore",
      desc: "淨化周圍 5×5 孢子干擾並安全窺探至多 3 個迷霧格"
    },
    firebomb: {
      id: "firebomb",
      name: "隊友火焰瓶",
      glyph: "火",
      weight: 2,
      context: "combat",
      desc: "戰鬥中造成 10 傷害、削弱護甲 1 層並眩暈 1 回合"
    },
    hi_firebomb: {
      id: "hi_firebomb",
      name: "高爆火焰瓶",
      glyph: "爆",
      weight: 2,
      context: "combat",
      desc: "戰鬥中造成 17 傷害、擊碎全部護甲並眩暈 1 回合"
    },
    smoke_bomb: {
      id: "smoke_bomb",
      name: "煙霧彈",
      glyph: "煙",
      weight: 1,
      context: "combat",
      desc: "100% 撤退回上一安全格（Boss 戰則改為減免本回合 70% 傷害）"
    },
    disarm_kit: {
      id: "disarm_kit",
      name: "拆解工具",
      glyph: "鉗",
      weight: 1,
      context: "trap",
      desc: "陷阱判定中直接 100% 完美解除"
    },
    master_kit: {
      id: "master_kit",
      name: "精密拆解鉗",
      glyph: "匠",
      weight: 1,
      context: "trap",
      desc: "100% 完美解除陷阱並額外回復 4 HP 與回收 2 份零件"
    }
  },

  MATERIALS: {
    herb:    { id: "herb",    name: "微光藥草", glyph: "草", desc: "用於調合濃縮藥劑與解毒草茶（不佔負重）" },
    crystal: { id: "crystal", name: "感應碎晶", glyph: "晶", desc: "用於調合透視粉塵與驅霧香囊（不佔負重）" },
    parts:   { id: "parts",   name: "黃銅零件", glyph: "件", desc: "用於打造拆解工具與高爆火焰瓶（不佔負重）" },
    oil:     { id: "oil",     name: "精煉火油", glyph: "油", desc: "用於調合火焰瓶與驅霧香囊（不佔負重）" }
  },

  RECIPES: [
    {
      id: "rec_hi_potion",
      outputId: "hi_potion",
      outputQty: 1,
      cost: { herb: 2, crystal: 1 },
      note: "諾亞的溫熱濃縮配方，輕巧又補得多！"
    },
    {
      id: "rec_antidote_tea",
      outputId: "antidote_tea",
      outputQty: 1,
      cost: { herb: 1, parts: 1 },
      note: "第三章孢光迴廊必備的清神熱茶。"
    },
    {
      id: "rec_mist_sachet",
      outputId: "mist_sachet",
      outputQty: 1,
      cost: { crystal: 1, oil: 1 },
      note: "驅散孢子干擾並一次透視周邊危機。"
    },
    {
      id: "rec_hi_firebomb",
      outputId: "hi_firebomb",
      outputQty: 1,
      cost: { oil: 2, parts: 1 },
      note: "改良芙蕾雅的配方，專門用來炸穿 Boss 硬甲！"
    },
    {
      id: "rec_master_kit",
      outputId: "master_kit",
      outputQty: 1,
      cost: { parts: 2 },
      note: "一鍵破解高難度符文陣與齒輪機關。"
    },
    {
      id: "rec_pebble_pack",
      outputId: "pebble",
      outputQty: 3,
      cost: { crystal: 1 },
      note: "將碎晶打磨成 3 顆高迴響探路石子。"
    },
    {
      id: "rec_reveal_dust",
      outputId: "reveal_dust",
      outputQty: 1,
      cost: { crystal: 2 },
      note: "研磨微光碎晶，緊急看穿周圍 3×3 迷霧。"
    }
  ],

  GEAR: {
    shortblade: {
      id: "shortblade",
      name: "隊長備用短劍",
      weight: 1,
      desc: "攻擊力 +2",
      apply(hero) { hero.atk += 2; }
    },
    reinforced_pack: {
      id: "reinforced_pack",
      name: "加固帆布包",
      weight: 0,
      desc: "負重上限 +4，格擋減傷率提高 10 個百分點",
      apply(hero) { hero.maxWeight += 4; hero.blockBonus = (hero.blockBonus || 0) + 0.1; }
    },
    swift_boots: {
      id: "swift_boots",
      name: "獸皮輕靴",
      weight: 0,
      desc: "時機條安全區加寬 15 個百分點，擲骰 +1",
      apply(hero) { hero.qteBonusPct += 15; hero.diceBonus += 1; }
    },
    party_charm: {
      id: "party_charm",
      name: "冒險團護身符",
      weight: 0,
      desc: "生命上限 +6，取得時回復 6 點生命",
      apply(hero) { hero.maxHp += 6; hero.hp = Math.min(hero.maxHp, hero.hp + 6); }
    },
    freya_lens: {
      id: "freya_lens",
      name: "芙蕾雅的單片鏡",
      weight: 0,
      desc: "探索時每揭開 6 格即可回復嗅探（原為 8 格）",
      apply(hero) { hero.sniffInterval = Math.min(hero.sniffInterval || 8, 6); }
    },
    sian_cloak: {
      id: "sian_cloak",
      name: "斥候暗影披肩",
      weight: 0,
      desc: "偷襲傷害 +3，撤退成功率提高 15 個百分點",
      apply(hero) { hero.ambushBonus = (hero.ambushBonus || 0) + 3; hero.fleeBonus = (hero.fleeBonus || 0) + 0.15; }
    },
    captain_buckler: {
      id: "captain_buckler",
      name: "格雷的圓盾扣",
      weight: 1,
      desc: "生命上限 +5，格擋反震傷害 +2，取得時回復 5 點生命",
      apply(hero) { hero.maxHp += 5; hero.hp = Math.min(hero.maxHp, hero.hp + 5); hero.counterBonus = (hero.counterBonus || 0) + 2; }
    },
    brass_compass: {
      id: "brass_compass",
      name: "古代黃銅羅盤",
      weight: 0,
      desc: "階梯感應距離從 5 格提高到 9 格，擲骰 +1",
      apply(hero) { hero.compassRange = 9; hero.diceBonus += 1; }
    },
    noah_harness: {
      id: "noah_harness",
      name: "諾亞的減壓背帶",
      weight: 0,
      desc: "負重上限 +4，攻擊力 +1",
      apply(hero) { hero.maxWeight += 4; hero.atk += 1; }
    },
    starlight_lantern: {
      id: "starlight_lantern",
      name: "星輝提燈（修復）",
      weight: 0,
      isKeyRelic: true,
      desc: "看穿最終首領的黑霧。生命上限 +8，攻擊力 +2，取得時回復 8 點生命",
      apply(hero) {
        hero.maxHp += 8;
        hero.hp = Math.min(hero.maxHp, hero.hp + 8);
        hero.atk += 2;
        hero.hasLantern = true;
      }
    }
  },

  // 營地勘察天賦樹（3 大路線 × 3 階，共 9 個節點）
  SKILLS: [
    // 狐耳直覺線
    {
      id: "sense_1",
      branch: "sense",
      branchName: "狐耳直覺",
      tier: 1,
      cost: 1,
      name: "敏銳耳廓",
      desc: "獸人嗅探最大充能 +1（提升至 3 次）",
      apply(state) { state.hero.maxSniff = (state.hero.maxSniff || 2) + 1; state.sniffCharges = state.hero.maxSniff; }
    },
    {
      id: "sense_2",
      branch: "sense",
      branchName: "狐耳直覺",
      tier: 2,
      cost: 1,
      req: "sense_1",
      name: "遠距嗅覺",
      desc: "獸人嗅探距離 +1（可達 3 格內迷霧格）",
      apply(state) { state.hero.sniffRange = (state.hero.sniffRange || 2) + 1; }
    },
    {
      id: "sense_3",
      branch: "sense",
      branchName: "狐耳直覺",
      tier: 3,
      cost: 2,
      req: "sense_2",
      name: "深淵心眼",
      desc: "每次進入新樓層自動安全窺探周圍 2 格迷霧，陷阱安全區 +10%",
      apply(state) { state.hero.autoScoutOnFloor = true; state.hero.qteBonusPct += 10; }
    },

    // 行李員體魄線
    {
      id: "porter_1",
      branch: "porter",
      branchName: "行李員體魄",
      tier: 1,
      cost: 1,
      name: "重心整理術",
      desc: "背囊負重上限 +3，最大生命 +4",
      apply(state) { state.hero.maxWeight += 3; state.hero.maxHp += 4; state.hero.hp += 4; }
    },
    {
      id: "porter_2",
      branch: "porter",
      branchName: "行李員體魄",
      tier: 2,
      cost: 1,
      req: "porter_1",
      name: "鐵壁大背囊",
      desc: "舉包格擋額外減傷 10%，且反震傷害 +2",
      apply(state) { state.hero.blockBonus = (state.hero.blockBonus || 0) + 0.1; state.hero.counterBonus = (state.hero.counterBonus || 0) + 2; }
    },
    {
      id: "porter_3",
      branch: "porter",
      branchName: "行李員體魄",
      tier: 3,
      cost: 2,
      req: "porter_2",
      name: "不屈行者",
      desc: "最大生命 +8，每場戰鬥勝利後回復 3 HP",
      apply(state) { state.hero.maxHp += 8; state.hero.hp += 8; state.hero.healOnWin = (state.hero.healOnWin || 0) + 3; }
    },

    // 戰術應變線
    {
      id: "tactics_1",
      branch: "tactics",
      branchName: "戰術應變",
      tier: 1,
      cost: 1,
      name: "精準伏擊",
      desc: "先手偷襲額外 +3 傷害，基礎攻擊力 +1",
      apply(state) { state.hero.ambushBonus = (state.hero.ambushBonus || 0) + 3; state.hero.atk += 1; }
    },
    {
      id: "tactics_2",
      branch: "tactics",
      branchName: "戰術應變",
      tier: 2,
      cost: 1,
      req: "tactics_1",
      name: "巧手拆機",
      desc: "完美拆解陷阱額外回復 2 HP 並多得 1 份素材；擲骰 +1",
      apply(state) { state.hero.perfectTrapHeal = (state.hero.perfectTrapHeal || 0) + 2; state.hero.diceBonus += 1; }
    },
    {
      id: "tactics_3",
      branch: "tactics",
      branchName: "戰術應變",
      tier: 3,
      cost: 2,
      req: "tactics_2",
      name: "首席領路人",
      desc: "基礎攻擊力 +2，破招反擊的蓄力加成提升至 +5 傷",
      apply(state) { state.hero.atk += 2; state.hero.riposteBonus = (state.hero.riposteBonus || 3) + 2; }
    }
  ]
};
