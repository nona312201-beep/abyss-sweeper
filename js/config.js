window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.CONFIG = {
  PEBBLE_RANGE: 4,

  HEROES: {
    girl: {
      id: "girl",
      name: "米娅",
      title: "狐耳小行李员",
      race: "兽人族 · 狐",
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
      passive: "敏锐直觉：陷阱安全区 +20%，携带透视粉尘",
      kitSummary: "药水×2 · 石子×3 · 透视粉尘×1 · 烟雾弹×1",
      startItems: {
        potion: 2,
        pebble: 3,
        reveal_dust: 1,
        smoke_bomb: 1
      }
    }
  },

  FLOORS: [
    { code: "教学", name: "塌方通道", cols: 7, rows: 3, monsters: 1, traps: 1, chests: 1, wallRatio: 0, tutorial: true },
    { code: "B03F", name: "深渊暗渠", cols: 9, rows: 9, monsters: 5, traps: 5, chests: 4, wallRatio: 0.22 },
    { code: "B02F", name: "锈蚀机关层", cols: 10, rows: 9, monsters: 6, traps: 6, chests: 4, wallRatio: 0.23 },
    { code: "B01F", name: "遗迹竖井", cols: 10, rows: 9, monsters: 7, traps: 6, chests: 5, wallRatio: 0.24 }
  ],

  ENEMIES: {
    slime: {
      id: "slime",
      name: "深渊黏液怪",
      image: "assets/enemy-slime.jpg",
      baseHp: 11,
      baseAtk: 4,
      elite: false,
      intents: [
        { type: "attack", label: "酸液扑击", mult: 1.0 },
        { type: "guard", label: "凝结外壳", mult: 0.5 },
        { type: "heavy", label: "腐蚀爆发", mult: 1.35 }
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
        { type: "heavy", label: "俯冲利爪", mult: 1.3 }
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
        { type: "guard", label: "举盾警戒", mult: 0.6 },
        { type: "heavy", label: "裂甲长戟", mult: 1.45 },
        { type: "attack", label: "横扫刺击", mult: 1.0 }
      ]
    },
    stalker: {
      id: "stalker",
      name: "深渊徘徊者",
      image: "assets/enemy-sentinel.jpg",
      baseHp: 21,
      baseAtk: 6,
      elite: true,
      intents: [
        { type: "attack", label: "寒刃斩击", mult: 1.0 },
        { type: "heavy", label: "暗渊突刺", mult: 1.5 },
        { type: "guard", label: "黑铁壁垒", mult: 0.5 }
      ]
    }
  },

  TRAPS: {
    rocks: {
      id: "rocks",
      name: "落石机关",
      mode: "qte",
      baseDmg: 5,
      desc: "头顶石砖骤然松动，抓准时机翻滚避开落石！"
    },
    darts: {
      id: "darts",
      name: "暗箭墙壁",
      mode: "qte",
      baseDmg: 4,
      desc: "墙缝传出机括绷紧的轻响，看准间隙闪身躲箭！"
    },
    venom: {
      id: "venom",
      name: "毒雾喷口",
      mode: "dice",
      dc: 8,
      baseDmg: 5,
      desc: "紫灰毒气从地缝喷涌而出，进行 2D6 屏息抗性检定！"
    },
    snare: {
      id: "snare",
      name: "铁齿捕兽夹",
      mode: "dice",
      dc: 7,
      baseDmg: 4,
      desc: "藏在碎石下的锈铁齿夹突然合拢，掷骰判定能否敏捷挣脱！"
    }
  },

  ITEMS: {
    potion: {
      id: "potion",
      name: "治疗药水",
      glyph: "+",
      weight: 1,
      context: "any",
      desc: "回复 10 点生命值"
    },
    ration: {
      id: "ration",
      name: "行军干粮",
      glyph: "粮",
      weight: 1,
      context: "explore",
      desc: "回复 6 HP 并恢复 1 次嗅探"
    },
    pebble: {
      id: "pebble",
      name: "探路石子",
      glyph: "石",
      weight: 1,
      context: "explore",
      desc: "瞄准 4 格内 1 个迷雾格，安全窥探真相"
    },
    reveal_dust: {
      id: "reveal_dust",
      name: "透视粉尘",
      glyph: "粉",
      weight: 1,
      context: "explore",
      desc: "撒向周围 3×3，安全显现全部格"
    },
    firebomb: {
      id: "firebomb",
      name: "队友火焰瓶",
      glyph: "火",
      weight: 2,
      context: "combat",
      desc: "战斗中造成 10 伤害并眩晕 1 回合"
    },
    smoke_bomb: {
      id: "smoke_bomb",
      name: "烟雾弹",
      glyph: "烟",
      weight: 1,
      context: "combat",
      desc: "100% 撤退回上一安全格"
    },
    disarm_kit: {
      id: "disarm_kit",
      name: "拆解工具",
      glyph: "钳",
      weight: 1,
      context: "trap",
      desc: "陷阱判定中直接完美拆解"
    }
  },

  GEAR: {
    shortblade: {
      id: "shortblade",
      name: "队长备用短剑",
      weight: 1,
      desc: "攻击力 +2",
      apply(hero) { hero.atk += 2; }
    },
    reinforced_pack: {
      id: "reinforced_pack",
      name: "加固帆布包",
      weight: 0,
      desc: "负重上限 +4，格挡减伤提升",
      apply(hero) { hero.maxWeight += 4; hero.blockBonus = (hero.blockBonus || 0) + 0.1; }
    },
    swift_boots: {
      id: "swift_boots",
      name: "兽皮轻靴",
      weight: 0,
      desc: "陷阱安全区 +15%，掷骰 +1",
      apply(hero) { hero.qteBonusPct += 15; hero.diceBonus += 1; }
    },
    party_charm: {
      id: "party_charm",
      name: "冒险团护身符",
      weight: 0,
      desc: "最大生命 +6 并回复 6 HP",
      apply(hero) { hero.maxHp += 6; hero.hp = Math.min(hero.maxHp, hero.hp + 6); }
    }
  },

  PARTY_NOTES: [
    "队长纸条：「别乱拆那个木盒，等我回来……好吧，如果是救命用，随便拿！」",
    "法师便签：「火焰瓶摇晃太猛会炸，扔出去之后立刻捂住耳朵！」",
    "斥候记号：「深渊里的兽人鼻子比魔法水晶还灵，相信你闻到的数字。」",
    "牧师布条：「药水放最外侧的夹层了，受了伤先喝，行李比不上人命。」",
    "铁匠草图：「看到红标先下手偷袭，哨兵的转身慢得像生锈的门轴。」",
    "小队徽章背面刻着一行小字：「一起出发，就必须一起回到地面。」",
    "残缺地图：「往上数三层就能看见天光——我们在 B01F 上面等你。」",
    "厨师干粮袋：「多吃两口！背着五个人行李爬楼梯可不是轻松活儿。」"
  ]
};
