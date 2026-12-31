window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.CONFIG = {
  VERSION: "full-1.0",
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
      maxHp: 26,
      atk: 5,
      maxWeight: 11,
      qteBonusPct: 20,
      diceBonus: 0,
      passive: "敏銳直覺：陷阱安全區 +20%，擅長感官掃雷與背囊調度",
      kitSummary: "藥水×2 · 石子×3 · 透視粉塵×1 · 煙霧彈×1",
      startItems: {
        potion: 2,
        pebble: 3,
        reveal_dust: 1,
        smoke_bomb: 1
      }
    }
  },

  CHARACTERS: {
    mia: {
      id: "mia",
      name: "米婭",
      role: "狐耳小行李員",
      face: "assets/face-idle.jpg",
      portrait: "assets/hero-girl.jpg",
      accent: "#E65A38"
    },
    noah: {
      id: "noah",
      name: "諾亞",
      role: "犬耳見習行李員",
      face: "assets/face-noah.jpg",
      portrait: "assets/hero-boy.jpg",
      happyPortrait: "assets/npc-noah-happy.jpg",
      accent: "#C5935A"
    },
    captain: {
      id: "captain",
      name: "格雷隊長",
      role: "重甲戰士 · 隊長",
      face: "assets/face-captain.jpg",
      portrait: "assets/npc-captain.jpg",
      accent: "#46607A"
    },
    mage: {
      id: "mage",
      name: "芙蕾雅",
      role: "紅斗篷見習法師",
      face: "assets/face-mage.jpg",
      portrait: "assets/npc-mage.jpg",
      accent: "#E65A38"
    },
    scout: {
      id: "scout",
      name: "席恩",
      role: "暗披風資深斥候",
      face: "assets/face-scout.jpg",
      portrait: "assets/npc-scout.jpg",
      accent: "#46607A"
    },
    system: {
      id: "system",
      name: "深淵紀錄",
      role: "古代遺蹟",
      portrait: "assets/story-radio.jpg",
      accent: "#C5935A"
    }
  },

  ACTS: [
    { id: 0, code: "序章", title: "塌方深坑", subtitle: "墜落與甦醒", biome: "sewer" },
    { id: 1, code: "第一章", title: "沉沒暗渠", subtitle: "孤身求生與同伴", biome: "sewer" },
    { id: 2, code: "第二章", title: "鏽蝕機坊", subtitle: "反轉的救援", biome: "clockwork" },
    { id: 3, code: "第三章", title: "孢光迴廊", subtitle: "迷霧中的雙眼", biome: "spore" },
    { id: 4, code: "第四章", title: "封印書庫", subtitle: "提燈的真相與重逢", biome: "archive" },
    { id: 5, code: "第五章", title: "裂隙豎井", subtitle: "破曉的領路人", biome: "rift" }
  ],

  BIOMES: {
    sewer: {
      id: "sewer",
      name: "沉沒暗渠",
      ceilTop: "#090C12",
      ceilBot: "#161E2B",
      floorNear: "#DDD7D3",
      floorMid: "#B3A599",
      wallNS: [39, 51, 70],
      wallEW: [27, 36, 51],
      trimRGB: [70, 96, 122],
      moteColors: ["#C7B6A8", "#C5935A", "#E65A38"]
    },
    clockwork: {
      id: "clockwork",
      name: "鏽蝕機坊",
      ceilTop: "#110E0D",
      ceilBot: "#241E1C",
      floorNear: "#DED5CC",
      floorMid: "#AE9A88",
      wallNS: [54, 48, 44],
      wallEW: [38, 33, 31],
      trimRGB: [197, 147, 90],
      moteColors: ["#E65A38", "#C5935A", "#C7B6A8"]
    },
    spore: {
      id: "spore",
      name: "孢光迴廊",
      ceilTop: "#081214",
      ceilBot: "#14272B",
      floorNear: "#D7DBD6",
      floorMid: "#8FA39E",
      wallNS: [32, 54, 56],
      wallEW: [22, 39, 41],
      trimRGB: [98, 168, 152],
      moteColors: ["#77C7B2", "#E65A38", "#C5935A"]
    },
    archive: {
      id: "archive",
      name: "封印書庫",
      ceilTop: "#0D0C18",
      ceilBot: "#1F1D34",
      floorNear: "#E2DCD5",
      floorMid: "#B5A89C",
      wallNS: [44, 41, 66],
      wallEW: [30, 28, 48],
      trimRGB: [197, 147, 90],
      moteColors: ["#ECE7E4", "#C5935A", "#7A89B8"]
    },
    rift: {
      id: "rift",
      name: "裂隙豎井",
      ceilTop: "#120B0D",
      ceilBot: "#29181B",
      floorNear: "#DFD6CE",
      floorMid: "#A8938B",
      wallNS: [52, 34, 38],
      wallEW: [34, 22, 26],
      trimRGB: [230, 90, 56],
      moteColors: ["#E65A38", "#C5935A", "#F4EFEC"]
    }
  },

  FLOORS: [
    {
      code: "教學",
      name: "塌方通道",
      act: 0,
      biome: "sewer",
      cols: 7,
      rows: 3,
      monsters: 1,
      traps: 1,
      chests: 1,
      wallRatio: 0,
      tutorial: true,
      objective: "熟悉感官數字、嗅探與道具探查，爬出塌方通道。"
    },
    {
      code: "B10F",
      name: "沉沒暗渠",
      act: 1,
      biome: "sewer",
      cols: 9,
      rows: 9,
      monsters: 5,
      traps: 5,
      chests: 4,
      wallRatio: 0.22,
      events: ["ev_echo_shell", "ev_b10_mural"],
      objective: "穿越沉沒暗渠，調查微弱的傳聲信號並尋找上層階梯。"
    },
    {
      code: "B09F",
      name: "蓄水斷井",
      act: 1,
      biome: "sewer",
      cols: 10,
      rows: 9,
      monsters: 6,
      traps: 5,
      chests: 4,
      wallRatio: 0.22,
      bossId: "boss_slimeking",
      events: ["ev_noah_cry"],
      campAfter: 1,
      objective: "循著呼救聲尋找倖存者，擊敗盤踞斷井的黏液王！"
    },
    {
      code: "B08F",
      name: "齒輪迴廊",
      act: 2,
      biome: "clockwork",
      cols: 10,
      rows: 9,
      monsters: 6,
      traps: 6,
      chests: 4,
      wallRatio: 0.23,
      levers: 1,
      events: ["ev_radio_contact", "ev_clockwork_note"],
      objective: "找出並拉下黃銅拉桿解開鐵閘，透過傳聲貝聯繫上方隊友。"
    },
    {
      code: "B07F",
      name: "鏽蝕機坊",
      act: 2,
      biome: "clockwork",
      cols: 10,
      rows: 10,
      monsters: 7,
      traps: 6,
      chests: 5,
      wallRatio: 0.23,
      levers: 2,
      bossId: "boss_clockwork",
      events: ["ev_power_core"],
      campAfter: 2,
      objective: "拉下 2 處供能拉桿並擊敗發條哨兵長，為被困的小隊重啟閘門！"
    },
    {
      code: "B06F",
      name: "螢光溫室",
      act: 3,
      biome: "spore",
      cols: 10,
      rows: 10,
      monsters: 7,
      traps: 6,
      chests: 5,
      wallRatio: 0.23,
      spores: 1,
      events: ["ev_sian_cache", "ev_spore_diary"],
      objective: "清除干擾感官的發光孢子囊，循著席恩留下的斥候記號前進。"
    },
    {
      code: "B05F",
      name: "孢光迴廊",
      act: 3,
      biome: "spore",
      cols: 11,
      rows: 10,
      monsters: 8,
      traps: 7,
      chests: 5,
      wallRatio: 0.24,
      spores: 2,
      bossId: "boss_mycelium",
      events: ["ev_weaver_mural"],
      campAfter: 3,
      objective: "驅散兩處孢子干擾區，淨化溫室核心的菌潮女王！"
    },
    {
      code: "B04F",
      name: "舊營地遺址",
      act: 4,
      biome: "archive",
      cols: 11,
      rows: 10,
      monsters: 8,
      traps: 7,
      chests: 5,
      wallRatio: 0.24,
      steles: 2,
      events: ["ev_old_camp", "ev_noah_keepsake"],
      objective: "啟動 2 座共鳴石碑，並在舊營地調查諾亞前探險隊的真相。"
    },
    {
      code: "B03F",
      name: "封印書庫",
      act: 4,
      biome: "archive",
      cols: 11,
      rows: 10,
      monsters: 8,
      traps: 7,
      chests: 5,
      wallRatio: 0.24,
      steles: 3,
      bossId: "boss_arbiter",
      events: ["ev_starlight_lantern"],
      campAfter: 4,
      objective: "點亮 3 座共鳴石碑、探尋星輝提燈線索，擊敗書庫裁決者與隊友會合！"
    },
    {
      code: "B02F",
      name: "崩落迴廊",
      act: 5,
      biome: "rift",
      cols: 11,
      rows: 10,
      monsters: 9,
      traps: 8,
      chests: 5,
      wallRatio: 0.23,
      levers: 1,
      spores: 1,
      partyAssist: true,
      events: ["ev_vanguard_vow", "ev_final_supply"],
      objective: "由米婭擔任領路人！借重小隊援護突破崩落迴廊，直奔最後一層！"
    },
    {
      code: "B01F",
      name: "遺蹟豎井",
      act: 5,
      biome: "rift",
      cols: 12,
      rows: 10,
      monsters: 9,
      traps: 8,
      chests: 6,
      wallRatio: 0.23,
      steles: 2,
      bossId: "boss_weaver",
      partyAssist: true,
      events: ["ev_final_echo"],
      objective: "點亮最後的封印石碑，迎戰「深淵織霧者」，帶所有人重返天光！"
    }
  ],

  TRAPS: {
    rocks: {
      id: "rocks",
      name: "落石機關",
      mode: "qte",
      baseDmg: 4,
      minAct: 0,
      desc: "頭頂石磚驟然鬆動，抓準時機翻滾避開落石！",
      codex: "暗渠最常見的重力壓板機關，石磚鬆動前會發出低沉碎石滾動聲。"
    },
    darts: {
      id: "darts",
      name: "暗箭牆壁",
      mode: "qte",
      baseDmg: 4,
      minAct: 1,
      desc: "牆縫傳出機括繃緊的輕響，看準間隙閃身躲箭！",
      codex: "藏於牆磚孔洞的彈簧箭匣，提前探查能預判發射方向。"
    },
    venom: {
      id: "venom",
      name: "毒霧噴口",
      mode: "dice",
      dc: 7,
      baseDmg: 4,
      poison: true,
      minAct: 1,
      desc: "紫灰毒氣從地縫噴湧而出，進行 2D6 屏息抗性檢定！",
      codex: "地底沼氣與毒液混合的噴孔，不慎吸入會感到頭暈乏力。"
    },
    snare: {
      id: "snare",
      name: "鐵齒捕獸夾",
      mode: "dice",
      dc: 7,
      baseDmg: 4,
      minAct: 1,
      desc: "藏在碎石下的鏽鐵齒夾突然合攏，擲骰判定能否敏捷掙脫！",
      codex: "昔日探險者或防衛機關埋下的鐵夾，超重時更難抽腿。"
    },
    steam_valve: {
      id: "steam_valve",
      name: "高壓蒸汽閥",
      mode: "sequence",
      seqLen: 3,
      baseDmg: 5,
      minAct: 2,
      desc: "炙熱蒸汽管線失壓嘶鳴！記住亮起順序，依序關閉洩壓符文閥！",
      codex: "鏽蝕機坊的壓力保護閥，依序釋壓即可安全通行並回收零件。"
    },
    gear_press: {
      id: "gear_press",
      name: "齒輪軋壓板",
      mode: "qte",
      speedMult: 1.15,
      baseDmg: 5,
      minAct: 2,
      desc: "兩側巨齒輪猛然合攏！抓住狹窄空隙側身穿過！",
      codex: "速度較快的機械軋板，建議先嗅探或投擲石子以大幅放寬安全區。"
    },
    spore_pod: {
      id: "spore_pod",
      name: "爆裂孢子囊",
      mode: "dice",
      dc: 8,
      baseDmg: 5,
      poison: true,
      minAct: 3,
      desc: "腳邊膨脹的螢光菌囊驟然炸裂！擲骰屏息避開毒孢子！",
      codex: "孢光迴廊特有的陷阱植物，失敗會陷入持續中毒狀態。"
    },
    seal_beam: {
      id: "seal_beam",
      name: "封印符文陣",
      mode: "sequence",
      seqLen: 4,
      baseDmg: 6,
      minAct: 4,
      desc: "古代防衛符文陣啟動！依序按下共鳴節點解除能量束！",
      codex: "封印書庫與裂隙豎井的高階防禦陣列，提前偵破會縮減 1 步序列。"
    }
  }
};
