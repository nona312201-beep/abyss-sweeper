window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.STORY_DATA = {
  // ============================================================
  // 過場動畫（16:9 寬銀幕插畫演出）
  // ============================================================
  CUTSCENES: {
    prologue: [
      {
        image: "assets/story-intro.jpg",
        eyebrow: "PROLOGUE // 意外塌方",
        title: "墜入迷宮最深淵",
        text: "冒險者小隊深入古代迷宮時，地底突然傳來一聲沉悶巨響，腳下石橋應聲斷裂！走在隊尾、背負全隊行李的狐耳小行李員「米婭」腳下一空，緊抱著沉甸甸的大背囊直直墜入漆黑深淵。"
      },
      {
        image: "assets/story-intro.jpg",
        eyebrow: "PROLOGUE // 斷裂的呼喊",
        title: "漆黑中的回音",
        text: "「米婭——！抓緊背囊！我們會在上面找路接應妳！」格雷隊長與芙蕾雅的呼喊在碎石轟鳴中迅速遠去。四周很快只剩下冰冷的水滴聲與無邊無際的黑霧……",
        finishLabel: "醒過來 ›"
      }
    ],

    enter_act1: [
      {
        image: "assets/story-ascend.jpg",
        eyebrow: "ACT I // 沉沒暗渠（B10F → B09F）",
        title: "孤身一人的第一步",
        text: "爬出塌方通道，潮濕寬闊的古代暗渠在眼前展開。米婭握緊便攜迷宮圖，深吸一口氣——背囊裡還裝著隊友寄放的藥水與紙條。只要一步一步往上掃清黑霧，一定能回到大家身邊！",
        finishLabel: "踏入 B10F ›"
      }
    ],

    act1_rescue_noah: [
      {
        image: "assets/story-camp.svg",
        eyebrow: "ACT I CLEAR // 蓄水斷井的奇蹟",
        title: "另一名行李員",
        text: "隨著巨顎黏液王崩解，米婭連忙推開階梯旁的碎石——蜷縮在後方凹洞裡的，竟是一名背著破損大背囊的犬耳少年！「……真的有人來了？我以為這輩子都要困在這裡了……」"
      },
      {
        image: "assets/story-camp.svg",
        eyebrow: "CAMP I // 溫暖的喘息",
        title: "諾亞與深淵的秘密",
        text: "少年名叫諾亞，是前一支失蹤探險隊的見習行李員。雖然他扭傷腳踝無法硬拚，卻擅長整理負重與調合道具。兩人搭起暖黃營火，諾亞壓低聲音告訴米婭：「這座迷宮不是天然洞穴……而是一座古代『感官封印塔』。」",
        finishLabel: "進入中繼營地 ›"
      }
    ],

    enter_act2: [
      {
        image: "assets/story-ascend.jpg",
        eyebrow: "ACT II // 鏽蝕機坊（B08F → B07F）",
        title: "齒輪轉動的回響",
        text: "告別潮濕暗渠，上方空氣轉為乾燥溫熱，遠方傳來規律的金屬齒輪咬合聲。諾亞幫米婭把背囊重心重新調過一遍：「上面是機關鍛造層，階梯多半被鐵閘鎖住了，記得先找黃銅拉桿喔！」",
        finishLabel: "踏入 B08F ›"
      }
    ],

    act2_clear: [
      {
        image: "assets/story-radio.svg",
        eyebrow: "ACT II CLEAR // 供能重啟",
        title: "換我來救大家！",
        text: "隨著發條重裝哨兵長轟然倒地，整層機坊的供能管線亮起暖金光流！懷裡的回音傳聲貝立刻傳來芙蕾雅激動的聲音：「米婭！我們這邊的鐵閘鬆動了一半！妳真的做到了！」"
      },
      {
        image: "assets/story-camp.svg",
        eyebrow: "CAMP II // 新的決心",
        title: "不再只是小跟班",
        text: "「隊長，你們再撐一下，我會從下面把封印門徹底打開！」掛斷傳聲貝，米婭的狐耳堅定地豎了起來。身旁的諾亞笑著遞上一杯熱茶：「妳剛才的語氣，簡直像全隊的隊長一樣可靠呢。」",
        finishLabel: "進入中繼營地 ›"
      }
    ],

    enter_act3: [
      {
        image: "assets/story-ascend.jpg",
        eyebrow: "ACT III // 孢光迴廊（B06F → B05F）",
        title: "螢光與幻霧之間",
        text: "踏上 B06F，冰冷石牆竟被幽藍與朱紅色的發光菌絲覆蓋。奇異的甜香撲面而來——米婭連忙摀住鼻子：「糟糕，這種孢子會干擾我的嗅覺與聽覺！必須先找出發光孢子囊清掉才行！」",
        finishLabel: "踏入 B06F ›"
      }
    ],

    act3_clear: [
      {
        image: "assets/story-camp.svg",
        eyebrow: "ACT III CLEAR // 溫室淨化",
        title: "漫天散去的孢光",
        text: "菌潮女王化作漫天柔和的螢光塵埃消散，窒息的迷霧終於退去。米婭靠在石柱旁輕輕喘氣——一路上撿到的席恩記號與古代壁畫，已將深淵災厄『織霧者』的輪廓拼湊清晰。"
      },
      {
        image: "assets/story-camp.svg",
        eyebrow: "CAMP III // 營火下的真心",
        title: "兩個行李員的約定",
        text: "營火微亮，諾亞看著手中破損的舊隊徽沉默了許久：「上一次……我的隊伍就是在上面一層散掉的。」米婭拍了拍自己沉甸甸的背囊，輕聲微笑：「這次有我們兩個一起，一定會把大家都好好帶回家。」",
        finishLabel: "進入中繼營地 ›"
      }
    ],

    enter_act4: [
      {
        image: "assets/story-radio.svg",
        eyebrow: "ACT IV // 封印書庫（B04F → B03F）",
        title: "塵封的檔案與真相",
        text: "推開厚重石門，一座直通穹頂的地下古代書庫靜靜矗立。暖金色的捲軸光影在空氣中漂浮——上方 B03F 封印大門的另一側，就是格雷隊長、芙蕾雅與席恩被困的位置！",
        finishLabel: "踏入 B04F ›"
      }
    ],

    act4_reunion: [
      {
        image: "assets/story-reunion.svg",
        eyebrow: "ACT IV CLEAR // 封印開啟",
        title: "跨越八層的重逢",
        text: "雙刃幽鎧化作光點消散，巨大的書庫封印門在低沉的共鳴聲中緩緩向兩側滑開！門後，三個再熟悉不過的身影猛地衝了出來——「米婭！！」「真的平安無事太好了！」「小跟班，妳居然真的一路打上來了！」"
      },
      {
        image: "assets/story-camp.svg",
        eyebrow: "CAMP IV // 久違的五人營火",
        title: "暴風雨前的溫暖",
        text: "格雷忍不住拍著米婭的肩膀，芙蕾雅紅著眼眶塞來滿滿的藥水，席恩則笑著點頭向諾亞致意。然而就在眾人露出笑容的瞬間，整座豎井深處傳來一聲撕裂空氣的長鳴——封印徹底鬆動了！",
        finishLabel: "進入最終營地整備 ›"
      }
    ],

    enter_act5: [
      {
        image: "assets/story-reunion.svg",
        eyebrow: "ACT V // 裂隙豎井（B02F → B01F）",
        title: "「這一次，由妳走在最前面！」",
        text: "濃稠如墨的黑霧從裂縫倒灌而出，瞬間吞噬了所有人的視線！格雷收起往日的嘴硬，鄭重地退後半步，把火把與開路權交給米婭：「在這種黑霧裡，只有妳的耳朵和鼻子能找到歸途——米婭，請帶我們回家！」",
        finishLabel: "率領小隊踏入 B02F ›"
      }
    ],

    final_victory_true: [
      {
        image: "assets/story-radio.svg",
        eyebrow: "FINALE // 星輝破霧",
        title: "重新點亮的封印",
        text: "伴隨格雷的裂甲斬、芙蕾雅的星火與席恩的箭影，米婭高舉修復完畢的「星輝提燈」躍入黑霧核心！柔和卻無比堅定的金光瞬間驅散永夜，深淵織霧者在安寧的光流中化作微塵，重新歸於沉眠。"
      },
      {
        image: "assets/story-true-ending.svg",
        eyebrow: "TRUE ENDING // 破曉的領路人",
        title: "五個人的黎明山丘",
        text: "清晨微風拂過遺蹟出口的草坡，五個人肩並著肩沐浴在久違的晨光裡。格雷笑著摘下代表指揮權的金色羅盤徽章，別在米婭斗篷領口：「從今天起，妳不只是行李員——妳是我們冒險團的首席領路人。」諾亞也開心地舉起背囊：「那以後全隊行李，就由我們兩個一起分擔吧！」",
        finishLabel: "查看冒險結算 ›"
      }
    ],

    final_victory_normal: [
      {
        image: "assets/story-victory.jpg",
        eyebrow: "NORMAL ENDING // 重見天光",
        title: "一起回到地面",
        text: "在全隊齊心協力的一擊下，深淵織霧者終於被逼退回裂隙深處！眾人沿著最後一段石階衝出遺蹟拱門，溫暖刺眼的陽光瞬間灑滿全身！格雷、芙蕾雅與席恩笑著將米婭緊緊圍在中間——「說好一起出發，就要一起回家！」（提示：第四章若修復『星輝提燈』並解開諾亞的心結，可解鎖真結局！）",
        finishLabel: "查看冒險結算 ›"
      }
    ]
  },

  // ============================================================
  // 迷宮互動劇情事件格（`!` 琥珀標記，帶情緒轉折與選項分支）
  // ============================================================
  FLOOR_EVENTS: {
    ev_echo_shell: {
      id: "ev_echo_shell",
      title: "破碎的回音傳聲貝",
      tag: "ACT I · 意外訊號",
      speaker: "mage",
      pose: "sniff",
      image: "assets/npc-mage.jpg",
      lines: [
        "石磚縫隙裡躺著一枚刻著法師紋章的傳聲貝，正斷斷續續閃著微弱的朱紅光點。",
        "米婭剛湊近狐耳，一陣沙沙雜訊後突然爆出熟悉的焦急嗓音——",
        "「——滋滋——米婭？！聽得到嗎？！是我，芙蕾雅！我們沒有拋下妳，格雷正在找往下的通路——滋——千萬別逞強——」",
        "訊號戛然而止。原本有些發抖的指尖，此刻卻奇異地暖和了起來。"
      ],
      choices: [
        {
          label: "小心收進背囊最內層（獲得 1 份感應碎晶、回復 4 HP）",
          effect: { mat: { crystal: 1 }, heal: 4, flag: "hasRadio", noteId: "note_02" },
          result: "米婭把傳聲貝緊緊貼在心口：「太好了……大家真的都在上面等我！」"
        },
        {
          label: "試著對貝殼大喊報平安（士氣振奮：嗅探回滿 + 獲得探路石子×1）",
          effect: { fullSniff: true, item: { pebble: 1 }, flag: "hasRadio", noteId: "note_02" },
          result: "「我沒事——！我會帶著大家的行李爬上去的！」清亮的聲音在暗渠中久久迴盪。"
        }
      ]
    },

    ev_b10_mural: {
      id: "ev_b10_mural",
      title: "獸人古碑與乾糧箱",
      tag: "ACT I · 遺蹟線索",
      speaker: "mia",
      pose: "idle",
      image: "assets/hero-girl.jpg",
      lines: [
        "牆面石碑刻著一雙靈巧的獸人耳朵與三道符號：火紅之爪、冷藍之齒、暖金之星。",
        "碑文寫著：『盲目揮劍者墜於霧，靜聽萬物者見其途。』底下還靠著一只防潮乾糧鐵盒。"
      ],
      choices: [
        {
          label: "記下碑文並帶走乾糧（獲得行軍乾糧×1、微光藥草×1）",
          effect: { item: { ration: 1 }, mat: { herb: 1 }, noteId: "lore_01" },
          result: "「原來古人也是靠聽覺與嗅覺在這座迷宮探路的……」米婭把碑文抄進了《深淵行紀》。"
        }
      ]
    },

    ev_noah_cry: {
      id: "ev_noah_cry",
      title: "瓦礫堆後的敲擊聲",
      tag: "ACT I · 緊急轉折",
      speaker: "noah",
      pose: "sniff",
      image: "assets/hero-boy.jpg",
      lines: [
        "叩、叩、叩——不是機關的聲響，而是有節奏的三短三長求救敲擊！",
        "隔著一條塌陷水溝，傳來一個沙啞卻努力保持冷靜的少年聲音：「喂——外面是人類還是獸人？如果是活人，千萬別直接踩階梯那邊，有一隻超大黏液怪堵在那裡！」",
        "「我叫諾亞，也是冒險隊的行李員！幫我打跑牠，我包裡還有好多調合素材可以分享給妳！」"
      ],
      choices: [
        {
          label: "「撐住！我這就去解決黏液王！」（獲得隊友火焰瓶×1、了解 Boss 弱點）",
          effect: { item: { firebomb: 1 }, flag: "metNoahVoice", noteId: "lore_02" },
          result: "諾亞從縫隙滾出一瓶火油瓶：「牠舉起巨顎蓄力的時候很笨重，用背囊擋住就能反震碎甲！」"
        }
      ]
    },

    ev_radio_contact: {
      id: "ev_radio_contact",
      title: "傳聲貝接通・反轉的危機",
      tag: "ACT II · 關鍵轉折",
      speaker: "captain",
      pose: "fall",
      image: "assets/npc-captain.jpg",
      lines: [
        "爬上乾燥的齒輪迴廊後，懷裡的傳聲貝突然清脆響起！",
        "「米婭！太好了，訊號終於接通了！」格雷隊長爽朗的聲音讓米婭差點喜極而泣——",
        "但下一秒，背景傳來沉重的落石與鐵閘關閉聲！芙蕾雅急得快哭出來：「隊長別瞞著她了！剛才二次地震把 B03F 的防衛鐵閘鎖死了，我們三個被困在裡面，格雷肩膀還擦傷了……」",
        "格雷嘆了口氣，低聲道：「米婭，上面的供能管線斷了。只有 B07F 的機坊能重啟總閘……對不起，這次真的要拜託妳了。」"
      ],
      choices: [
        {
          label: "「交給我吧！這次換我來救大家！」（永久：ATK +1、嗅探回滿）",
          effect: { buffAtk: 1, fullSniff: true, flag: "radioReversal", noteId: "note_05" },
          result: "格雷在另一頭愣了兩秒，隨即大笑出聲：「哈哈！好！那我們就在 B03F 門後等我們的小救星！」"
        },
        {
          label: "「隊長要乖乖包紮喔！我一定會平安上去！」（永久：Max HP +3 並回復 6 HP）",
          effect: { buffMaxHp: 3, heal: 6, flag: "radioReversal", noteId: "note_05" },
          result: "芙蕾雅破涕為笑：「聽到了沒隊長，連米婭都這麼說了，快坐下讓我上藥！」"
        }
      ]
    },

    ev_clockwork_note: {
      id: "ev_clockwork_note",
      title: "機坊學徒的工具箱",
      tag: "ACT II · 輕鬆插曲",
      speaker: "mia",
      pose: "happy",
      image: "assets/hero-girl-happy.jpg",
      lines: [
        "一台生鏽的工作台上壓著張塗滿塗鴉的草圖，旁邊整齊排著拆解鉗與黃銅零件。",
        "草圖寫著：『如果蒸汽閥嘶嘶叫，千萬別慌張亂拍！看著亮起的符文順序慢慢點，比哄生氣的隊長還簡單。』"
      ],
      choices: [
        {
          label: "收下工具箱（獲得拆解工具×1、黃銅零件×2）",
          effect: { item: { disarm_kit: 1 }, mat: { parts: 2 }, noteId: "lore_04" },
          result: "米婭噗哧一笑：「這張字條真像芙蕾雅會寫的抱怨呢。」"
        }
      ]
    },

    ev_power_core: {
      id: "ev_power_core",
      title: "過載的蒸汽洩壓閥",
      tag: "ACT II · 戰術準備",
      speaker: "noah",
      pose: "sniff",
      image: "assets/npc-noah-happy.jpg",
      lines: [
        "傳聲貝傳來諾亞從下方營地送來的提醒：「米婭，前面就是供能主爐！看守它的發條哨兵長護甲很厚，但如果先把旁邊的洩壓管線切斷，就能削弱它的裝甲！」"
      ],
      choices: [
        {
          label: "小心切斷輔助閥（花費 3 HP 燙傷風險，換取 Boss 戰破防優勢＋精煉火油×2）",
          effect: { dmg: 3, bossWeaken: true, mat: { oil: 2 }, noteId: "lore_05" },
          result: "嘶——！滾燙蒸汽掠過袖口，但遠方傳來重型裝甲洩壓的沉響！本層 Boss 護甲已大幅削弱！"
        },
        {
          label: "安全回收旁邊的補給油罐（無傷，獲得高爆火焰瓶×1）",
          effect: { item: { hi_firebomb: 1 }, noteId: "lore_05" },
          result: "「不冒無謂的險，把火力留到決戰！」米婭穩妥地將高爆火焰瓶掛上背囊。"
        }
      ]
    },

    ev_sian_cache: {
      id: "ev_sian_cache",
      title: "席恩的垂降補給點",
      tag: "ACT III · 溫暖驚喜",
      speaker: "scout",
      pose: "happy",
      image: "assets/npc-scout.jpg",
      lines: [
        "一塊倒三角刻痕藏在發光藤蔓下——那是斥候席恩專屬的秘密標記！",
        "米婭撥開藤蔓，竟然翻出一捲防水布包，裡面放著一件輕盈的暗色披肩、兩包草茶，還有一張字跡俐落的短箋：",
        "『被困前我曾試著從通風井垂降下來找妳，可惜孢子層太濃折返了。聽芙蕾雅說妳把 B07F 的大鐵塊都掀了？不錯，這件備用披肩歸妳。別弄髒了，小跟班。——席恩』"
      ],
      choices: [
        {
          label: "披上暗影披肩並收下補給（獲得永久裝備『斥候暗影披肩』、解毒草茶×1）",
          effect: { gear: "sian_cloak", item: { antidote_tea: 1 }, noteId: "note_08" },
          result: "披肩上還帶著淡淡松木香。米婭把領口拉高了些，耳尖微微發熱：「謝謝你，席恩哥……」"
        }
      ]
    },

    ev_spore_diary: {
      id: "ev_spore_diary",
      title: "溫室花匠的最後一頁",
      tag: "ACT III · 世界觀拼圖",
      speaker: "system",
      pose: "idle",
      image: "assets/story-radio.svg",
      lines: [
        "一盞熄滅的提燈旁壓著泛黃的植物誌：『這些螢光菌原本是用來淨化封印塔空氣的溫和共生體。』",
        "『直到某天，來自更深處的黑霧滲入根系，它們開始散播讓人迷失方向的幻覺孢子……只要清除核心孢子囊，視野就會恢復澄明。』"
      ],
      choices: [
        {
          label: "採集純淨孢子與藥草（獲得驅霧香囊×1、微光藥草×2）",
          effect: { item: { mist_sachet: 1 }, mat: { herb: 2 }, noteId: "lore_07" },
          result: "米婭學會了分辨無害菌絲與致幻孢子的氣味，步伐變得更從容了。"
        }
      ]
    },

    ev_weaver_mural: {
      id: "ev_weaver_mural",
      title: "《無光織霧者》古壁畫",
      tag: "ACT III · 懸疑揭露",
      speaker: "system",
      pose: "sniff",
      image: "assets/boss-weaver.jpg",
      lines: [
        "高聳岩壁上描繪著一頭擁有六翼霧幕與破碎光環的奇異巨獸，無數迷路的旅人在霧中彼此走散。",
        "壁畫下方的銘文令人脊背發涼：『織霧者不食血肉，唯噬迷失與懷疑。當旅人不再信任同伴與雙眼，黑霧便永無止境。唯持星輝提燈與無畏之心者，可照破其幕。』"
      ],
      choices: [
        {
          label: "仔細記下弱點並強化心志（獲得感應碎晶×2、本層 Boss 破防優勢）",
          effect: { mat: { crystal: 2 }, bossWeaken: true, noteId: "lore_08" },
          result: "「原來如此……越害怕迷路，就越容易中招。只要相信自己的耳朵與夥伴，霧就騙不了我！」"
        }
      ]
    },

    ev_old_camp: {
      id: "ev_old_camp",
      title: "前探險隊的舊營地",
      tag: "ACT IV · 沉靜鋪陳",
      speaker: "noah",
      pose: "idle",
      image: "assets/hero-boy.jpg",
      lines: [
        "書庫外緣留著幾頂早已被灰塵覆蓋的帳篷。傳聲貝裡，諾亞的聲音忽然變得有些顫抖：",
        "「米婭……如果看到一面繡著北極星的藍布旗，那就是我原本的隊伍……那天有人偷偷從祭壇拆走了發光的提燈，結果整個地底開始劇烈搖晃，大家在黑霧裡全散了……」",
        "「我一直很自責，要是當時我拉住大家、或者沒有弄丟那枚提燈……」"
      ],
      choices: [
        {
          label: "「那不是你的錯，我們一起查清真相吧！」（獲得濃縮治療藥劑×1、微光藥草×1）",
          effect: { item: { hi_potion: 1 }, mat: { herb: 1 }, noteId: "lore_10" },
          result: "諾亞吸了吸鼻子，聲音重新振作起來：「嗯！謝謝妳，米婭。」"
        }
      ]
    },

    ev_noah_keepsake: {
      id: "ev_noah_keepsake",
      title: "前隊長的黃銅羅盤與遺信",
      tag: "ACT IV · 真結局關鍵抉擇",
      speaker: "noah",
      pose: "happy",
      image: "assets/npc-noah-happy.jpg",
      lines: [
        "在一座傾倒的書架後方，米婭發現一只繫著北極星布條的黃銅羅盤，以及一封折得整整齊齊、寫著『給諾亞』的信。",
        "信裡寫道：『傻小子，如果你看到這封信，代表你順利活下來了。偷動提燈的叛徒已經逃走，我用最後的力氣把破損的星輝提燈藏回 B03F 祭壇。別責怪自己，你已經是全大陸最盡責的小行李員了。』"
      ],
      choices: [
        {
          label: "透過傳聲貝一字不漏唸給諾亞聽，並帶走羅盤（解開諾亞心結！獲得永久裝備『古代黃銅羅盤』）",
          effect: { gear: "brass_compass", flag: "noahHealed", heal: 6, noteId: "lore_11" },
          result: "傳聲貝另一端安靜了足足五秒，隨後傳來諾亞帶著淚光卻無比釋懷的笑聲：「……隊長，我收到囉。米婭，謝謝妳把這封信找回來！」"
        }
      ]
    },

    ev_starlight_lantern: {
      id: "ev_starlight_lantern",
      title: "破損的「星輝提燈」祭壇",
      tag: "ACT IV · 真結局核心聖遺物",
      speaker: "mia",
      pose: "happy",
      image: "assets/story-radio.svg",
      lines: [
        "書庫深處的隱密石龕中，一盞形狀優雅的古代金銅提燈正散發著微弱卻溫暖的星光——這就是維繫整座深淵封印的核心「星輝提燈」！",
        "燈罩裂了一道細縫，只要注入一點感應碎晶或集中精神穩固符文，就能讓它重新煥發破霧之光！"
      ],
      choices: [
        {
          label: "細心修復並攜帶「星輝提燈」（解鎖真結局條件！獲得聖遺物：Max HP+8 / ATK+2 / 終局破霧）",
          effect: { gear: "starlight_lantern", flag: "lanternRepaired", noteId: "lore_12" },
          result: "溫暖的星光如水波般漫過米婭的斗篷與狐耳！這一刻，整座書庫的黑霧都彷彿畏懼地退後半步！"
        },
        {
          label: "保留體力只取走祭壇旁的補給（獲得濃縮藥劑×1、高爆火焰瓶×1）",
          effect: { item: { hi_potion: 1, hi_firebomb: 1 }, noteId: "lore_12" },
          result: "米婭決定先以眼前的突圍為重，收好補給準備迎戰書庫守門人。"
        }
      ]
    },

    ev_vanguard_vow: {
      id: "ev_vanguard_vow",
      title: "「這一次，由妳領路！」",
      tag: "ACT V · 角色成長高光",
      speaker: "captain",
      pose: "happy",
      image: "assets/npc-captain.jpg",
      lines: [
        "濃黑裂隙霧幾乎伸手不見五指。格雷隊長停下腳步，看著走在最前面、狐耳靈敏轉動並準確標出三個陷阱的米婭，忍不住露出驕傲的笑容。",
        "「還記得剛組隊時，妳總縮在後面說自己只是來背行李的嗎？」格雷笑著把自己的圓盾扣扣在米婭背囊上，「現在全隊的性命都交在妳的直覺上了，首席領路人！」",
        "芙蕾雅與席恩也笑著舉起法杖與短匕：「隨時叫我們，援護技已經準備好了！」"
      ],
      choices: [
        {
          label: "「嗯！大家跟緊我的腳步！」（獲得『格雷的圓盾扣』、小隊士氣全滿！）",
          effect: { gear: "captain_buckler", fullMorale: true, heal: 8, noteId: "note_11" },
          result: "【全隊士氣沸騰】格雷、芙蕾雅、席恩的戰術援護皆已就緒！"
        }
      ]
    },

    ev_final_supply: {
      id: "ev_final_supply",
      title: "崩落前的緊急整備箱",
      tag: "ACT V · 決戰補給",
      speaker: "mage",
      pose: "idle",
      image: "assets/npc-mage.jpg",
      lines: [
        "芙蕾雅把最後幾瓶壓箱底的高階魔藥全塞進米婭的背囊側袋，笑著眨眨眼：「既然妳現在負重能力練得這麼強，這些決戰存貨就拜託妳啦！」"
      ],
      choices: [
        {
          label: "收下芙蕾雅的壓箱補給（獲得濃縮藥劑×1、透視粉塵×1、高爆火焰瓶×1）",
          effect: { item: { hi_potion: 1, reveal_dust: 1, hi_firebomb: 1 }, noteId: "note_12" },
          result: "「包在我身上！絕對不會浪費一滴藥水！」"
        }
      ]
    },

    ev_final_echo: {
      id: "ev_final_echo",
      title: "天光灑落的最後門檻",
      tag: "ACT V · 終局前夕",
      speaker: "noah",
      pose: "happy",
      image: "assets/npc-noah-happy.jpg",
      lines: [
        "透過豎井頂端狹窄的裂口，一縷真正的金色晨光筆直落下，照在滿是灰塵的石階上。",
        "走在隊尾幫忙殿後扛物的諾亞笑著遞來最後一壺溫熱草茶：「就差最後一步了！把那頭愛搞霧的傢伙趕回去，然後我們一起去吃大餐！」"
      ],
      choices: [
        {
          label: "與大家擊掌，迎向最終決戰！（回復 12 HP、士氣全滿、嗅探回滿）",
          effect: { heal: 12, fullMorale: true, fullSniff: true, bossWeaken: true },
          result: "五隻手重疊在一起！米婭深吸一口氣，邁向最後的豎井階梯！"
        }
      ]
    }
  },

  // ============================================================
  // 4 座中繼營地對話（情緒舒緩＋角色羈絆＋輕鬆反差）
  // ============================================================
  CAMPS: {
    1: {
      id: 1,
      title: "營地 I · 蓄水井旁的暖火",
      subtitle: "第一章完成 · 與諾亞建立行李員中繼站",
      image: "assets/story-camp.svg",
      intro: "潮濕的暗渠終於被拋在腳下。諾亞用乾燥木箱搭起簡易工作台，提燈暖光照亮了兩人毛茸茸的耳朵。",
      talks: [
        {
          id: "c1_noah",
          speaker: "noah",
          label: "問諾亞關於「感官封印塔」的事",
          text: "諾亞一邊幫米婭擦拭藥水瓶一邊說：「這座地下塔在幾百年前是獸人探路者跟人類工匠合建的。他們故意留下能靠嗅覺、聽覺辨識的結構，就是為了讓『肯冷靜觀察的人』能平安通行，同時把只會蠻衝的魔物困在裡面。」",
          reward: { mat: { crystal: 1 }, log: "從諾亞處得知古代感官塔的由來（感應碎晶 +1）。" }
        },
        {
          id: "c1_luggage",
          speaker: "mia",
          label: "交換彼此「背行李的心酸史」（輕鬆閒聊）",
          text: "米婭嘆氣道：「每次法師姐姐買了一堆奇怪礦石就往我包裡塞，還說『米婭力氣大』……」諾亞立刻感同身受大笑：「對對對！我們前隊長也老是把備用靴子塞我包裡！對了，這條減壓背帶送妳，背重物會輕鬆很多喔！」",
          reward: { gear: "noah_harness", log: "與諾亞相談甚歡，獲得永久裝備「諾亞的減壓背帶」！" }
        }
      ]
    },
    2: {
      id: 2,
      title: "營地 II · 機坊暖爐休憩點",
      subtitle: "第二章完成 · 供能已重啟，準備挺進孢光溫室",
      image: "assets/story-camp.svg",
      intro: "機坊恢復運轉後，溫暖的排氣管成了天然暖爐。傳聲貝偶爾傳來上方芙蕾雅哼歌的聲音，氣氛輕鬆了許多。",
      talks: [
        {
          id: "c2_freya",
          speaker: "mage",
          label: "用傳聲貝跟芙蕾雅聊天",
          text: "「米婭～妳現在聽起來超有精神的嘛！」芙蕾雅笑嘻嘻地說，「對了，上面下一層是孢光溫室，空氣裡有會干擾感官數字的毒孢子！記得請諾亞幫妳配『驅霧香囊』和『解毒草茶』，我以前留下的一枚單片鏡也應該在附近寶箱裡喔！」",
          reward: { mat: { herb: 1, oil: 1 }, log: "聽取芙蕾雅對第三章孢光迴廊的提醒（微光藥草 +1、精煉火油 +1）。" }
        },
        {
          id: "c2_noah_ankle",
          speaker: "noah",
          label: "幫諾亞檢查腳踝傷勢",
          text: "諾亞不好意思地縮了縮腳：「已經消腫一半了！謝謝妳的藥水。等我們再往上兩層，我就能幫妳背一部分重物、陪妳一起走到出口了！」米婭幫他換上乾淨繃帶，心裡暖呼呼的。",
          reward: { heal: 6, log: "與諾亞互相照料，心神安定（HP +6）。" }
        }
      ]
    },
    3: {
      id: 3,
      title: "營地 III · 溫室高台的清風",
      subtitle: "第三章完成 · 即將踏入封印書庫與舊營地",
      image: "assets/story-camp.svg",
      intro: "淨化孢子後，微涼清風從上方書庫縫隙吹下。諾亞看著手中那塊北極星舊隊徽，神情比平時安靜。",
      talks: [
        {
          id: "c3_noah_past",
          speaker: "noah",
          label: "傾聽諾亞關於前探險隊的心事",
          text: "「米婭……上面 B04F 就是我們隊伍失散的地方。」諾亞低聲說，「那天地震太突然，隊長推了我一把讓我先躲進暗道，自己卻轉身衝回書庫……我一直不知道他後來怎麼樣了。」米婭輕輕握住他的手：「明天我們上去，我一定幫你找到答案。」",
          reward: { mat: { crystal: 1, herb: 1 }, log: "與諾亞約定在 B04F 尋找前隊長的線索（感應碎晶 +1、微光藥草 +1）。" }
        },
        {
          id: "c3_sian",
          speaker: "scout",
          label: "透過傳聲貝向席恩道謝",
          text: "席恩在傳聲貝另一頭沉默了一拍，淡淡笑道：「披肩合身就好。聽好，B03F 書庫有座需要三枚共鳴石碑才能開的門，另外……裡面似乎藏著一盞很重要的古代提燈。別只顧著急著救我們，多留意書庫角落。」",
          reward: { item: { reveal_dust: 1 }, log: "收到席恩的書庫情報，順手整理出 1 份透視粉塵。" }
        }
      ]
    },
    4: {
      id: 4,
      title: "營地 IV · 五人重逢的決戰前夜",
      subtitle: "第四章完成 · 全員會合，準備迎接最後兩層突圍！",
      image: "assets/story-reunion.svg",
      intro: "終於不再只有兩個人！格雷忙著燉熱湯、芙蕾雅把火焰瓶塞滿桌子、席恩仔細擦亮匕首，諾亞則開心地和新夥伴們打成一片。這是整趟深淵最溫暖的一刻。",
      talks: [
        {
          id: "c4_party_feast",
          speaker: "captain",
          label: "一起享用格雷隊長的「豪華行軍燉湯」",
          text: "「雖然賣相不怎樣，但夠熱！」格雷笑著幫每個人盛滿一大碗，「米婭，這一路辛苦妳了。換成我們任何一個人掉到 B10F，都未必能把整隊行李和一位新夥伴完好無缺地帶回來！」全場舉杯歡呼，米婭的尾巴忍不住開心地左右搖晃起來。",
          reward: { fullHp: true, fullSniff: true, log: "享用全員重逢燉湯！生命值與獸人嗅探完全恢復！" }
        },
        {
          id: "c4_tactics",
          speaker: "mage",
          label: "演練第五章「小隊戰術援護」",
          text: "芙蕾雅畫了張可愛的戰術草圖：「上面黑霧太濃，我們會緊跟妳身後！只要戰鬥與探索中累積滿 3 點『小隊士氣』，隨時呼喚我們——格雷負責破甲、我負責範圍火焰控場、席恩負責指引弱點與回血！」",
          reward: { mat: { oil: 1, parts: 1, crystal: 1 }, log: "完成小隊聯合作戰演練（獲得各類素材與滿滿信心！）。" }
        }
      ]
    }
  },

  // ============================================================
  // 24 篇可收集紙條與深淵殘頁（12 篇隊友紙條 + 12 篇古代殘頁）
  // ============================================================
  LORE_NOTES: [
    // 隊友紙條（12 篇）
    { id: "note_01", group: "party", title: "隊長的木盒便籤", text: "「別亂拆那個木盒，等我回來……好吧，如果是救命用，隨便拿！人平安比什麼都重要。」—— 格雷" },
    { id: "note_02", group: "party", title: "芙蕾雅的傳聲貝說明書", text: "「如果訊號沙沙響，輕輕敲兩下外殼就好！千萬別用力摔，那是我存了三個月零用錢買的！」—— 芙蕾雅" },
    { id: "note_03", group: "party", title: "席恩的探路筆記", text: "「深淵裡的獸人鼻子比魔法水晶還靈。紅數盯緊、藍數慢走，相信妳聞到的數字，比盲信眼睛可靠十倍。」—— 席恩" },
    { id: "note_04", group: "party", title: "牧師寄放的急救條", text: "「藥水放最外側的夾層了，受了傷先喝，行李再貴也比不上妳一根頭髮！」—— 隊伍後勤留" },
    { id: "note_05", group: "party", title: "格雷的急筆字條", text: "「B03F 鐵閘關太快了……米婭，如果妳真的爬到了機坊，記得先顧好自己，別硬扛重擊，大背囊其實很耐撞！」—— 格雷" },
    { id: "note_06", group: "party", title: "芙蕾雅的火焰瓶警語", text: "「火焰瓶搖晃太猛會炸，扔出去之後立刻摀住狐耳！對了，拿來烤穿甲蟲和發光蘑菇效果一級棒！」—— 芙蕾雅" },
    { id: "note_07", group: "party", title: "小隊徽章背面刻字", text: "『一起出發，就必須一起回到地面。』—— 五人組隊那晚刻下的約定。" },
    { id: "note_08", group: "party", title: "席恩的披肩短箋", text: "「這件備用披肩能幫妳藏住腳步聲，提前標出敵人時偷襲威力更猛。別弄丟了，小跟班。」—— 席恩" },
    { id: "note_09", group: "party", title: "諾亞的調合小本本", text: "「藥草配碎晶能濃縮藥效，零件配火油能做出高爆火焰瓶。原來整理行李也是一門很帥的學問對吧？」—— 諾亞" },
    { id: "note_10", group: "party", title: "格雷的乾糧袋留言", text: "「多吃兩口！背著全隊行李爬十層樓梯可不是輕鬆活兒，回去我請妳吃鎮上最貴的蜜汁烤肉！」—— 格雷" },
    { id: "note_11", group: "party", title: "領路人的新徽章草稿", text: "格雷偷偷畫在便籤背面的狐耳羅盤草圖，旁邊寫著『等回到地面就找鐵匠打一枚送給米婭』。" },
    { id: "note_12", group: "party", title: "芙蕾雅的決戰加油籤", text: "「等打完那團大黑霧，我們五個人一起去山頂看日出吧！不許缺席喔！」—— 芙蕾雅" },

    // 古代《深淵勘察錄》殘頁（12 篇）
    { id: "lore_01", group: "abyss", title: "殘頁 I · 感官塔之銘", text: "古代獸人先知與人類工匠共同築起十層倒塔，以聲響與氣味引導行者，並將災厄封鎖於最深處。" },
    { id: "lore_02", group: "abyss", title: "殘頁 II · 蓄水暗渠誌", text: "B10F 至 B09F 原為深淵排水系統，歷經百年無人維護，魔晶隨滲水沉積，孕育出吞噬鐵柵的巨型黏液王。" },
    { id: "lore_03", group: "abyss", title: "殘頁 III · 雙色刻度的智慧", text: "塔內磚石經過特殊共鳴鍛造：鮮血氣息與金屬機括會產生截然不同的微震，唯有靈敏獸耳能精準分辨其數。" },
    { id: "lore_04", group: "abyss", title: "殘頁 IV · 鏽蝕機坊日誌", text: "B08F 至 B07F 供應整座封印塔的閘門動力。為防入侵者破壞，每層皆設黃銅拉桿與高壓蒸汽保護閥。" },
    { id: "lore_05", group: "abyss", title: "殘頁 V · 發條哨兵長紀錄", text: "哨兵長原本是機坊最盡責的總工程自律騎士，但過熱核心無人替換，如今將所有靠近者皆視為破壞者。" },
    { id: "lore_06", group: "abyss", title: "殘頁 VI · 溫室共生契約", text: "古代植物學者在 B06F 培育螢光菌林，為地下看守者提供照明與藥草。如今菌母受黑霧浸染而失控。" },
    { id: "lore_07", group: "abyss", title: "殘頁 VII · 致幻孢子對策", text: "『若雙耳與鼻尖被紫霧所惑，莫慌，尋其發光母囊斬之，或以碎晶火油燻香驅霧。』" },
    { id: "lore_08", group: "abyss", title: "殘頁 VIII · 織霧者考據", text: "無光幻獸『深淵織霧者』誕生於迷失者的恐懼。它最畏懼的並非巨劍，而是彼此呼應的信任與不滅的星輝之光。" },
    { id: "lore_09", group: "abyss", title: "殘頁 IX · 書庫封印三碑", text: "封印書庫的厚重石門由三座共鳴石碑聯鎖，唯有逐一喚醒石碑，方能與塔頂豎井重新相連。" },
    { id: "lore_10", group: "abyss", title: "殘頁 X · 北極星探險隊紀錄", text: "半年前，『北極星』探險隊深入 B04F。隊中僱傭的寶物獵人私自拆走星輝提燈，引發整座深淵連鎖地震。" },
    { id: "lore_11", group: "abyss", title: "殘頁 XI · 前隊長的決斷", text: "北極星隊長追回破損的提燈並將它藏回 B03F 密室，臨別前只求年輕的行李員諾亞能平安逃離。" },
    { id: "lore_12", group: "abyss", title: "殘頁 XII · 星輝提燈頌詞", text: "『當燈火重燃、五心同途，永夜黑霧必將退散，行者終將踏上黎明之丘。』" }
  ]
};
