window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.CONFIG = {
  PEBBLE_RANGE: 4,

  HEROES: {
    girl: {
      id: "girl",
      name: "米婭",
      title: "狐耳小行李員",
      race: "獸人族 · 狐",
      portrait: "assets/hero-girl.jpg",
      poses: {
        idle:   "assets/hero-girl.jpg",
        fall:   "assets/hero-girl-fall.jpg",
        happy:  "assets/hero-girl-happy.jpg",
        sniff:  "assets/hero-girl-sniff.jpg",
        combat: "assets/hero-girl-combat.jpg"
      },
      maxHp: 24,
      atk: 5,
      maxWeight: 10,
      qteBonusPct: 20,
      diceBonus: 0,
      passive: "敏銳直覺：陷阱安全區 +20%，攜帶透視粉塵",
      kitSummary: "藥水×2 · 石子×3 · 透視粉塵×1 · 煙霧彈×1",
      startItems: {
        potion: 2,
        pebble: 3,
        reveal_dust: 1,
        smoke_bomb: 1
      }
    }
  },

  FLOORS: [
    { code: "教學", name: "塌方通道", cols: 7, rows: 3, monsters: 1, traps: 1, chests: 1, wallRatio: 0, tutorial: true },
    { code: "B03F", name: "深淵暗渠", cols: 9, rows: 9, monsters: 5, traps: 5, chests: 4, wallRatio: 0.22 },
    { code: "B02F", name: "鏽蝕機關層", cols: 10, rows: 9, monsters: 6, traps: 6, chests: 4, wallRatio: 0.23 },
    { code: "B01F", name: "遺蹟豎井", cols: 10, rows: 9, monsters: 7, traps: 6, chests: 5, wallRatio: 0.24 }
  ],

  ENEMIES: {
    slime: {
      id: "slime",
      name: "深淵黏液怪",
      image: "assets/enemy-slime.jpg",
      baseHp: 11,
      baseAtk: 4,
      elite: false,
      intents: [
        { type: "attack", label: "酸液撲擊", mult: 1.0 },
        { type: "guard", label: "凝結外殼", mult: 0.5 },
        { type: "heavy", label: "腐蝕爆發", mult: 1.35 }
      ]
    },
    bat: {
      id: "bat",
      name: "盲眼地穴蝠",
      image: "assets/enemy-bat.jpg",
      baseHp: 9,
      baseAtk: 5,
      elite: false,
      intents: [
        { type: "attack", label: "掠影撕咬", mult: 1.0 },
        { type: "heavy", label: "俯衝利爪", mult: 1.3 }
      ]
    },
    sentinel: {
      id: "sentinel",
      name: "骸骨哨兵",
      image: "assets/enemy-sentinel.jpg",
      baseHp: 16,
      baseAtk: 5,
      elite: false,
      intents: [
        { type: "guard", label: "舉盾警戒", mult: 0.6 },
        { type: "heavy", label: "裂甲長戟", mult: 1.45 },
        { type: "attack", label: "橫掃刺擊", mult: 1.0 }
      ]
    },
    stalker: {
      id: "stalker",
      name: "深淵徘徊者",
      image: "assets/enemy-sentinel.jpg",
      baseHp: 21,
      baseAtk: 6,
      elite: true,
      intents: [
        { type: "attack", label: "寒刃斬擊", mult: 1.0 },
        { type: "heavy", label: "暗淵突刺", mult: 1.5 },
        { type: "guard", label: "黑鐵壁壘", mult: 0.5 }
      ]
    }
  },

  TRAPS: {
    rocks: {
      id: "rocks",
      name: "落石機關",
      mode: "qte",
      baseDmg: 5,
      desc: "頭頂石磚驟然鬆動，抓準時機翻滾避開落石！"
    },
    darts: {
      id: "darts",
      name: "暗箭牆壁",
      mode: "qte",
      baseDmg: 4,
      desc: "牆縫傳出機括繃緊的輕響，看準間隙閃身躲箭！"
    },
    venom: {
      id: "venom",
      name: "毒霧噴口",
      mode: "dice",
      dc: 8,
      baseDmg: 5,
      desc: "紫灰毒氣從地縫噴湧而出，進行 2D6 屏息抗性檢定！"
    },
    snare: {
      id: "snare",
      name: "鐵齒捕獸夾",
      mode: "dice",
      dc: 7,
      baseDmg: 4,
      desc: "藏在碎石下的鏽鐵齒夾突然合攏，擲骰判定能否敏捷掙脫！"
    }
  },

  ITEMS: {
    potion: {
      id: "potion",
      name: "治療藥水",
      glyph: "+",
      weight: 1,
      context: "any",
      desc: "回復 10 點生命值"
    },
    ration: {
      id: "ration",
      name: "行軍乾糧",
      glyph: "糧",
      weight: 1,
      context: "explore",
      desc: "回復 6 HP 並恢復 1 次嗅探"
    },
    pebble: {
      id: "pebble",
      name: "探路石子",
      glyph: "石",
      weight: 1,
      context: "explore",
      desc: "瞄準 4 格內 1 個迷霧格，安全窺探真相"
    },
    reveal_dust: {
      id: "reveal_dust",
      name: "透視粉塵",
      glyph: "粉",
      weight: 1,
      context: "explore",
      desc: "撒向周圍 3×3，安全顯現全部格"
    },
    firebomb: {
      id: "firebomb",
      name: "隊友火焰瓶",
      glyph: "火",
      weight: 2,
      context: "combat",
      desc: "戰鬥中造成 10 傷害並眩暈 1 回合"
    },
    smoke_bomb: {
      id: "smoke_bomb",
      name: "煙霧彈",
      glyph: "煙",
      weight: 1,
      context: "combat",
      desc: "100% 撤退回上一安全格"
    },
    disarm_kit: {
      id: "disarm_kit",
      name: "拆解工具",
      glyph: "鉗",
      weight: 1,
      context: "trap",
      desc: "陷阱判定中直接完美拆解"
    }
  },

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
      desc: "負重上限 +4，格擋減傷提升",
      apply(hero) { hero.maxWeight += 4; hero.blockBonus = (hero.blockBonus || 0) + 0.1; }
    },
    swift_boots: {
      id: "swift_boots",
      name: "獸皮輕靴",
      weight: 0,
      desc: "陷阱安全區 +15%，擲骰 +1",
      apply(hero) { hero.qteBonusPct += 15; hero.diceBonus += 1; }
    },
    party_charm: {
      id: "party_charm",
      name: "冒險團護身符",
      weight: 0,
      desc: "最大生命 +6 並回復 6 HP",
      apply(hero) { hero.maxHp += 6; hero.hp = Math.min(hero.maxHp, hero.hp + 6); }
    }
  },

  PARTY_NOTES: [
    "隊長紙條：「別亂拆那個木盒，等我回來……好吧，如果是救命用，隨便拿！」",
    "法師便籤：「火焰瓶搖晃太猛會炸，扔出去之後立刻摀住耳朵！」",
    "斥候記號：「深淵裡的獸人鼻子比魔法水晶還靈，相信你聞到的數字。」",
    "牧師布條：「藥水放最外側的夾層了，受了傷先喝，行李比不上人命。」",
    "鐵匠草圖：「看到紅標先下手偷襲，哨兵的轉身慢得像生鏽的門軸。」",
    "小隊徽章背面刻著一行小字：「一起出發，就必須一起回到地面。」",
    "殘缺地圖：「往上數三層就能看見天光——我們在 B01F 上面等你。」",
    "廚師乾糧袋：「多吃兩口！背著五個人行李爬樓梯可不是輕鬆活兒。」"
  ]
};
