window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.ENEMIES_DATA = {
  ENEMIES: {
    // ===== ACT I: 沉沒暗渠 =====
    slime: {
      id: "slime",
      act: 1,
      name: "深淵黏液怪",
      image: "assets/enemy-slime.jpg",
      baseHp: 11,
      baseAtk: 4,
      armor: 0,
      lootMat: "herb",
      codex: "棲息在潮濕石縫的深淵凝膠生物，體內裹著朱紅色的魔晶碎片。弱點是正面偷襲與火焰。",
      intents: [
        { type: "attack", label: "酸液撲擊", mult: 1.0 },
        { type: "guard", label: "凝結外殼", mult: 0.55 },
        { type: "heavy", label: "腐蝕爆發", mult: 1.35 }
      ]
    },
    bat: {
      id: "bat",
      act: 1,
      name: "盲眼地穴蝠",
      image: "assets/enemy-bat.jpg",
      baseHp: 10,
      baseAtk: 5,
      armor: 0,
      lootMat: "crystal",
      codex: "靠回聲定位的翼手魔物，動作迅捷但身板脆弱。蓄力俯衝時用大背囊格擋可輕易反震。",
      intents: [
        { type: "attack", label: "掠影撕咬", mult: 1.0 },
        { type: "heavy", label: "俯衝利爪", mult: 1.3 }
      ]
    },
    leech: {
      id: "leech",
      act: 1,
      name: "暗渠腐蝕蛭",
      image: "assets/enemy-leech.jpg",
      baseHp: 13,
      baseAtk: 4,
      armor: 0,
      lootMat: "herb",
      codex: "潛伏於積水暗渠中的嗜血軟泥變種，攻擊會附帶些微麻痺毒液。",
      intents: [
        { type: "poison", label: "毒黏吸附", mult: 0.9 },
        { type: "attack", label: "甩尾鞭擊", mult: 1.05 }
      ]
    },

    // ===== ACT II: 鏽蝕機坊 =====
    sentinel: {
      id: "sentinel",
      act: 2,
      name: "骸骨哨兵",
      image: "assets/enemy-sentinel.jpg",
      baseHp: 18,
      baseAtk: 6,
      armor: 1,
      lootMat: "parts",
      codex: "古代機坊殘留的空殼守衛，身披 1 層薄甲。舉盾時普攻收益較低，適合等待其長戟重擊再舉包破招。",
      intents: [
        { type: "guard", label: "舉盾警戒", mult: 0.6 },
        { type: "heavy", label: "裂甲長戟", mult: 1.4 },
        { type: "attack", label: "橫掃刺擊", mult: 1.0 }
      ]
    },
    gearbug: {
      id: "gearbug",
      act: 2,
      name: "齒輪甲蟲",
      image: "assets/enemy-gearbug.jpg",
      baseHp: 16,
      baseAtk: 5,
      armor: 2,
      lootMat: "parts",
      codex: "外殼鑲嵌黃銅齒輪的機關昆蟲，擁有 2 層硬甲！火焰瓶、破招反擊或先手偷襲可有效擊穿裝甲。",
      intents: [
        { type: "guard", label: "縮殼轉輪", mult: 0.5 },
        { type: "attack", label: "鋸齒鉗擊", mult: 1.0 },
        { type: "heavy", label: "高速衝撞", mult: 1.35 }
      ]
    },
    clock_archer: {
      id: "clock_archer",
      act: 2,
      name: "發條暗箭偶",
      image: "assets/enemy-puppet.jpg",
      baseHp: 15,
      baseAtk: 6,
      armor: 1,
      lootMat: "oil",
      codex: "懸掛於機坊桁架的自動射擊傀儡，會在瞄準後射出高威力的連發箭矢。",
      intents: [
        { type: "attack", label: "短弩點射", mult: 1.0 },
        { type: "heavy", label: "穿甲齊射", mult: 1.4 }
      ]
    },

    // ===== ACT III: 孢光迴廊 =====
    spore_stalker: {
      id: "spore_stalker",
      act: 3,
      name: "發光孢子母株",
      image: "assets/enemy-spore.jpg",
      baseHp: 22,
      baseAtk: 6,
      armor: 0,
      lootMat: "herb",
      codex: "散發迷離螢光的步行菌魔，擅長噴吐致毒孢子。畏懼高溫火焰。",
      intents: [
        { type: "poison", label: "迷霧毒孢", mult: 0.9 },
        { type: "attack", label: "菌絲抽打", mult: 1.05 },
        { type: "heavy", label: "劇毒散播", mult: 1.35 }
      ]
    },
    mist_moth: {
      id: "mist_moth",
      act: 3,
      name: "迷霧幻翅蛾",
      image: "assets/enemy-moth.jpg",
      baseHp: 19,
      baseAtk: 7,
      armor: 0,
      lootMat: "crystal",
      codex: "振翅時會灑落干擾視覺的鱗粉，攻擊力偏高但耐力普通。",
      intents: [
        { type: "attack", label: "鱗粉掠襲", mult: 1.0 },
        { type: "poison", label: "幻覺孢塵", mult: 0.85 },
        { type: "heavy", label: "疾風俯衝", mult: 1.35 }
      ]
    },

    // ===== ACT IV: 封印書庫 =====
    golem: {
      id: "golem",
      act: 4,
      name: "書庫魔導傀儡",
      image: "assets/enemy-golem.jpg",
      baseHp: 28,
      baseAtk: 7,
      armor: 2,
      lootMat: "crystal",
      codex: "由古代捲軸與石碑拼組而成的守護魔像，護甲厚重，每兩回合便會詠唱強力的符文衝擊。",
      intents: [
        { type: "guard", label: "捲軸護壁", mult: 0.6 },
        { type: "attack", label: "符文震擊", mult: 1.0 },
        { type: "heavy", label: "封印落雷", mult: 1.45 }
      ]
    },
    stalker: {
      id: "stalker",
      act: 4,
      name: "深淵徘徊者",
      image: "assets/enemy-wanderer.jpg",
      baseHp: 26,
      baseAtk: 8,
      armor: 1,
      elite: true,
      lootMat: "oil",
      codex: "被深淵霧氣侵蝕的古代守衛菁英，連擊兇狠，先探查再發動偷襲極為關鍵。",
      intents: [
        { type: "attack", label: "寒刃斬擊", mult: 1.0 },
        { type: "heavy", label: "暗淵突刺", mult: 1.45 },
        { type: "guard", label: "黑鐵壁壘", mult: 0.55 }
      ]
    },

    // ===== ACT V: 裂隙豎井 =====
    hound: {
      id: "hound",
      act: 5,
      name: "裂隙暗影犬",
      image: "assets/enemy-hound.jpg",
      baseHp: 29,
      baseAtk: 9,
      armor: 1,
      lootMat: "crystal",
      codex: "從封印裂縫鑽出的黑霧獵犬，嗅覺極靈，擅長猛撲撕裂。善用隊友援護能迅速瓦解其攻勢。",
      intents: [
        { type: "attack", label: "影爪突襲", mult: 1.0 },
        { type: "heavy", label: "裂隙撲殺", mult: 1.45 },
        { type: "poison", label: "暗霧侵蝕", mult: 0.9 }
      ]
    },
    rift_guard: {
      id: "rift_guard",
      act: 5,
      name: "豎井黑曜衛士",
      image: "assets/enemy-obsidian.jpg",
      baseHp: 34,
      baseAtk: 8,
      armor: 3,
      elite: true,
      lootMat: "parts",
      codex: "鎮守豎井要道的重甲魔像，護甲高達 3 層，建議搭配格雷隊長《裂甲斬》或高爆火焰瓶破防。",
      intents: [
        { type: "guard", label: "黑曜防線", mult: 0.6 },
        { type: "heavy", label: "崩岩重鎚", mult: 1.5 },
        { type: "attack", label: "震盪橫掃", mult: 1.0 }
      ]
    },

    // ============================================================
    // 5 位章節 BOSS（各自擁有階段轉折與獨特戰術對應）
    // ============================================================
    boss_slimeking: {
      id: "boss_slimeking",
      act: 1,
      isBoss: true,
      elite: true,
      name: "暗渠巨顎黏液王",
      title: "第一章首領 · 蓄水斷井霸主",
      image: "assets/boss-slimeking.jpg",
      baseHp: 34,
      baseAtk: 6,
      armor: 1,
      lootMat: "crystal",
      codex: "吞噬了無數鏽鐵柵欄與魔晶的巨大黏液君王，攔住了通往諾亞藏身處的斷井。格擋它的巨顎重擊即可反震破防！",
      introLine: "「咕嚕嚕——！」漆黑巨顎般的巨大黏液體堵住了蓄水階梯，身後瓦礫傳來犬耳少年微弱的呼救！",
      phase2HpPct: 0.5,
      phase2Line: "黏液王核心劇烈閃爍，外殼碎裂並進入狂暴吞噬態勢！（護甲崩解，攻擊頻率提升）",
      intents: [
        { type: "attack", label: "酸潮拍擊", mult: 1.0 },
        { type: "heavy", label: "巨顎吞噬", mult: 1.45 },
        { type: "guard", label: "鐵柵凝殼", mult: 0.55 }
      ],
      phase2Intents: [
        { type: "heavy", label: "晶核爆裂咬", mult: 1.55 },
        { type: "poison", label: "酸霧噴濺", mult: 0.95 },
        { type: "attack", label: "狂亂重壓", mult: 1.1 }
      ]
    },

    boss_clockwork: {
      id: "boss_clockwork",
      act: 2,
      isBoss: true,
      elite: true,
      name: "發條重裝哨兵長",
      title: "第二章首領 · 鏽蝕機坊看守者",
      image: "assets/boss-clockwork.jpg",
      baseHp: 46,
      baseAtk: 7,
      armor: 2,
      lootMat: "parts",
      codex: "守護古代供能總閘的巨型發條騎士。二階段會進入蒸汽過熱，抓住重擊瞬間舉包格擋能讓它過載眩暈！",
      introLine: "沉重的齒輪咬合聲震動地面，巨型發條哨兵長橫舉裂甲長戟擋在供能階梯前！",
      phase2HpPct: 0.5,
      phase2Line: "「警告——鍋爐超壓！」哨兵長背部的蒸汽閥噴出白煙，發動連環過熱突刺！",
      intents: [
        { type: "guard", label: "重裝鐵壁", mult: 0.6 },
        { type: "attack", label: "齒輪橫掃", mult: 1.0 },
        { type: "heavy", label: "蒸汽裂地戟", mult: 1.5 }
      ],
      phase2Intents: [
        { type: "heavy", label: "過熱旋風斬", mult: 1.6 },
        { type: "attack", label: "連發汽鎚", mult: 1.15 },
        { type: "guard", label: "緊急散熱", mult: 0.4 }
      ]
    },

    boss_mycelium: {
      id: "boss_mycelium",
      act: 3,
      isBoss: true,
      elite: true,
      name: "菌潮女王・腐光母體",
      title: "第三章首領 · 孢光迴廊核心",
      image: "assets/boss-mycelium.jpg",
      baseHp: 56,
      baseAtk: 8,
      armor: 1,
      lootMat: "herb",
      codex: "盤據古代溫室數百年的巨型螢光菌王，能釋放毒霧並自我再生。火焰瓶與驅霧香囊能造成奇效！",
      introLine: "漫天螢光孢子如雨飄落，華麗而詭異的巨傘菌王從溫室深處緩緩展開菌幕！",
      phase2HpPct: 0.5,
      phase2Line: "菌潮女王張開朱紅菌褶，試圖汲取周圍孢子回復體力！快用火焰或猛攻打斷牠！",
      intents: [
        { type: "poison", label: "迷夢孢潮", mult: 0.95 },
        { type: "attack", label: "藤蔓絞殺", mult: 1.05 },
        { type: "heavy", label: "螢光崩落", mult: 1.45 }
      ],
      phase2Intents: [
        { type: "heal", label: "菌絲再生 (+7 HP)", mult: 0.7, healAmt: 7 },
        { type: "poison", label: "劇毒花雨", mult: 1.0 },
        { type: "heavy", label: "母體衝擊", mult: 1.5 }
      ]
    },

    boss_arbiter: {
      id: "boss_arbiter",
      act: 4,
      isBoss: true,
      elite: true,
      name: "書庫裁決者・雙刃幽鎧",
      title: "第四章首領 · 封印書庫守門人",
      image: "assets/boss-arbiter.jpg",
      baseHp: 66,
      baseAtk: 9,
      armor: 2,
      lootMat: "crystal",
      codex: "原為保護星輝提燈而設的自律聖鎧，如今已被深淵黑霧侵染。雙刃連斬威力驚人，善用格擋反震與藥水穩紮穩打。",
      introLine: "封印大門近在咫尺——門後隱約傳來格雷隊長的敲門聲！但雙刃幽鎧已拔出光刃攔在門前！",
      phase2HpPct: 0.48,
      phase2Line: "幽鎧周身符文飄帶高速飛旋！「——非持燈者，禁止越界！」",
      intents: [
        { type: "attack", label: "雙刃交叉斬", mult: 1.05 },
        { type: "guard", label: "書庫結界", mult: 0.6 },
        { type: "heavy", label: "裁決斷空斬", mult: 1.55 }
      ],
      phase2Intents: [
        { type: "heavy", label: "雙星連戮", mult: 1.65 },
        { type: "attack", label: "符文飛刃", mult: 1.15 },
        { type: "heavy", label: "封印審判", mult: 1.55 }
      ]
    },

    boss_weaver: {
      id: "boss_weaver",
      act: 5,
      isBoss: true,
      elite: true,
      isFinalBoss: true,
      name: "深淵織霧者・無光幻獸",
      title: "最終首領 · 吞噬歸途的古代災厄",
      image: "assets/boss-weaver.jpg",
      baseHp: 88,
      baseAtk: 10,
      armor: 2,
      lootMat: "crystal",
      codex: "以『迷失與恐懼』為食的古老幻獸。牠能用黑霧隱蔽下次意圖；唯有靠米婭的獸人直覺、星輝提燈與夥伴援護才能徹底貫穿迷霧！",
      introLine: "天光就在頭頂！然而漆黑如墨的無光霧幕從豎井深處湧上，六翼幻獸展開裂痕光環，企圖將整個小隊永遠留在地底！",
      phase2HpPct: 0.65,
      phase2Line: "【階段二 · 迷霧織網】織霧者釋放濃暗黑霧遮蔽了行動意圖！善用席恩《精準指引》或透視粉塵看破黑霧！",
      phase3HpPct: 0.32,
      phase3Line: "【最終階段 · 破曉突圍】豎井開始崩落，織霧者孤注一擲！小隊士氣全滿——大家把力量借給米婭！",
      intents: [
        { type: "attack", label: "黑霧鞭梢", mult: 1.0 },
        { type: "poison", label: "迷失低語", mult: 0.9 },
        { type: "heavy", label: "裂隙吞噬", mult: 1.45 }
      ],
      phase2Intents: [
        { type: "heavy", label: "暗幕奇襲", mult: 1.55, shrouded: true },
        { type: "guard", label: "霧繭護壁", mult: 0.65, shrouded: true },
        { type: "attack", label: "六翼割裂", mult: 1.15, shrouded: true }
      ],
      phase3Intents: [
        { type: "heavy", label: "永夜崩落", mult: 1.65 },
        { type: "attack", label: "絕望掃擊", mult: 1.2 },
        { type: "heavy", label: "深淵終曲", mult: 1.7 }
      ]
    }
  },

  // 各章節常規樓層敵人池
  ACT_POOLS: {
    1: [
      { id: "slime", w: 45 },
      { id: "bat", w: 35 },
      { id: "leech", w: 20 }
    ],
    2: [
      { id: "sentinel", w: 36 },
      { id: "gearbug", w: 36 },
      { id: "clock_archer", w: 28 }
    ],
    3: [
      { id: "spore_stalker", w: 42 },
      { id: "mist_moth", w: 36 },
      { id: "leech", w: 22 }
    ],
    4: [
      { id: "golem", w: 42 },
      { id: "stalker", w: 38 },
      { id: "sentinel", w: 20 }
    ],
    5: [
      { id: "hound", w: 44 },
      { id: "rift_guard", w: 32 },
      { id: "stalker", w: 24 }
    ]
  },

  // 第五章解鎖：小隊戰術援護技（消耗士氣 3 點，不佔負重）
  PARTY_ASSISTS: {
    captain: {
      id: "captain",
      name: "格雷 · 裂甲重斬",
      cost: 3,
      glyph: "斬",
      desc: "隊長衝鋒造成 14 傷害並徹底擊碎敵人全部護甲！",
      quote: "格雷：「米婭退後半步——這道鐵甲由我來劈開！」"
    },
    mage: {
      id: "mage",
      name: "芙蕾雅 · 星火掃蕩",
      cost: 3,
      glyph: "焰",
      desc: "法師釋放熾焰造成 11 傷害、破除迷霧並眩暈敵人 1 回合！",
      quote: "芙蕾雅：「這可比火焰瓶豪華多了，看我的星火術！」"
    },
    scout: {
      id: "scout",
      name: "席恩 · 精準指引",
      cost: 3,
      glyph: "眼",
      desc: "斥候標出弱點：米婭回復 8 HP、淨化中毒、看穿黑霧並下擊 +4 傷！",
      quote: "席恩：「看準牠呼吸停頓的半秒，米婭，交給妳收尾！」"
    }
  }
};
