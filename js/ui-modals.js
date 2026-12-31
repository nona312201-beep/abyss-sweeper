window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.UIModals = (function () {
  const { CONFIG, ENEMIES_DATA, ITEMS_DATA, STORY_DATA, Save, Camp, Audio } = window.AbyssSweeper;

  let activeCampTab = "talk";
  let activeCampSpeech = null;
  let activeJournalTab = "log";

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function calcWeight(st) {
    let w = 0;
    for (const [id, qty] of Object.entries(st.inventory || {})) {
      if (qty > 0 && ITEMS_DATA.ITEMS[id]) w += ITEMS_DATA.ITEMS[id].weight * qty;
    }
    for (const gid of st.gear || []) {
      if (ITEMS_DATA.GEAR[gid]) w += ITEMS_DATA.GEAR[gid].weight;
    }
    return w;
  }

  // ============================================================
  // 1. 迷宮劇情事件格彈窗（支援多段落＋對話抉擇）
  // ============================================================
  function showFloorEvent(ev, onChoice) {
    const ov = document.getElementById("event-overlay");
    const card = document.getElementById("event-card");
    card.dataset.kind = "story-event";
    const sp = CONFIG.CHARACTERS[ev.speaker] || CONFIG.CHARACTERS.mia;

    const portrait = sp.id === "mia" && ev.pose
      ? "assets/face-" + ev.pose + ".jpg"
      : sp.face || ev.image || sp.portrait;

    function renderInitial() {
      const linesHtml = ev.lines.map((l) => `<p class="fev-line">${esc(l)}</p>`).join("");
      const choicesHtml = ev.choices.map((ch, idx) =>
        `<button type="button" class="action-btn ${idx === 0 ? "gold" : "blue"} fev-choice-btn" data-idx="${idx}">${esc(ch.label)}</button>`
      ).join("");

      card.innerHTML = `
        <div class="event-head head-stairs">
          <div>
            <div class="event-type-tag">${esc(ev.tag || "STORY EVENT")}</div>
            <h3 class="event-title">${esc(ev.title)}</h3>
          </div>
          <span class="event-bonus-tag tag-gold">${esc(sp.name)}</span>
        </div>
        <div class="event-body">
          <div class="fev-stage">
            <div class="fev-portrait">
              <img src="${esc(portrait)}" alt="${esc(sp.name)}" />
            </div>
            <div class="fev-lines">${linesHtml}</div>
          </div>
          <div class="fev-choices">${choicesHtml}</div>
        </div>
      `;
      ov.classList.remove("hidden");

      card.querySelectorAll(".fev-choice-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.idx);
          const ch = ev.choices[idx];
          Audio.item();
          renderResult(ch);
        });
      });
    }

    function renderResult(ch) {
      card.innerHTML = `
        <div class="event-head head-stairs">
          <div>
            <div class="event-type-tag">${esc(ev.tag || "STORY EVENT")} · 完成</div>
            <h3 class="event-title">${esc(ev.title)}</h3>
          </div>
          <span class="event-bonus-tag tag-gold">事件收錄</span>
        </div>
        <div class="event-body">
          <div class="combat-feedback" style="border-left-color:var(--accent-gold)">${esc(ch.result)}</div>
          <div class="event-actions one-col">
            <button type="button" class="action-btn gold" id="fev-done">收下並繼續探索</button>
          </div>
        </div>
      `;
      card.querySelector("#fev-done").addEventListener("click", () => {
        ov.classList.add("hidden");
        if (onChoice) onChoice(ch);
      });
    }

    renderInitial();
  }

  // ============================================================
  // 2. 中繼營地彈窗（營火對話 / 諾亞合成 / 儲物箱 / 勘察天賦樹）
  // ============================================================
  function showCampOverlay(state, campId, callbacks) {
    const ov = document.getElementById("camp-overlay");
    if (!ov) return;
    const campCfg = Camp.getCampConfig(campId);
    activeCampTab = "talk";
    let speaker = null;
    activeCampSpeech = campCfg.intro;

    function render() {
      const wt = calcWeight(state);
      const over = wt > state.hero.maxWeight;
      const mats = state.materials || {};
      const matStrip = Object.values(ITEMS_DATA.MATERIALS).map((m) =>
        `<span class="camp-mat-pill" title="${esc(m.desc)}"><strong>${esc(m.glyph)}</strong> ${esc(m.name)} ×${mats[m.id] || 0}</span>`
      ).join("");

      let paneHtml = "";

      if (activeCampTab === "talk") {
        const done = state.campTalksDone || [];
        const talkBtns = campCfg.talks.map((t) => {
          const isDone = done.includes(t.id);
          const sp = CONFIG.CHARACTERS[t.speaker] || CONFIG.CHARACTERS.noah;
          return `
            <button type="button" class="camp-talk-btn${isDone ? " done" : ""}" data-talk-id="${t.id}">
              <img class="camp-talk-ava" src="${esc(sp.face)}" alt="${esc(sp.name)}" />
              <div class="camp-talk-meta">
                <strong>${esc(t.label)}</strong>
                <small>${isDone ? "已完成對話（可再次回顧）" : "點擊傾聽並獲得營地小禮"}</small>
              </div>
              <span class="mini-tag">${isDone ? "已讀" : "未讀"}</span>
            </button>
          `;
        }).join("");

        paneHtml = `
          <div class="camp-dialogue-box">${speaker ? `<img src="${esc(speaker.id === "mia" ? "assets/face-happy.jpg" : speaker.face)}" alt="${esc(speaker.name)}" />` : ""}<span>${esc(activeCampSpeech)}</span></div>
          <div class="camp-talk-list">${talkBtns}</div>
        `;
      } else if (activeCampTab === "craft") {
        const cards = ITEMS_DATA.RECIPES.map((rec) => {
          const outItem = ITEMS_DATA.ITEMS[rec.outputId];
          const ok = Camp.canCraft(state, rec);
          const costStr = Object.entries(rec.cost).map(([mId, qty]) => {
            const m = ITEMS_DATA.MATERIALS[mId];
            const have = mats[mId] || 0;
            const cls = have >= qty ? "ok" : "lack";
            return `<span class="cost-chip ${cls}">${esc(m.name)} ${have}/${qty}</span>`;
          }).join("");
          return `
            <div class="camp-recipe-card">
              <div class="recipe-head">
                <span class="item-icon ctx-${outItem.context}">${esc(outItem.glyph)}</span>
                <div>
                  <strong>${esc(outItem.name)}${rec.outputQty > 1 ? ` ×${rec.outputQty}` : ""}</strong>
                  <small>${esc(outItem.desc)}（重${outItem.weight}）</small>
                </div>
              </div>
              <div class="recipe-note">${esc(rec.note)}</div>
              <div class="recipe-foot">
                <div class="recipe-costs">${costStr}</div>
                <button type="button" class="btn-chip ${ok ? "btn-chip-gold" : ""}" data-craft-id="${rec.id}" ${ok ? "" : "disabled"}>調合</button>
              </div>
            </div>
          `;
        }).join("");
        paneHtml = `<div class="camp-grid-2">${cards}</div>`;
      } else if (activeCampTab === "stash") {
        const bagEntries = Object.entries(state.inventory || {}).filter(([, q]) => q > 0);
        const stashEntries = Object.entries(state.stash || {}).filter(([, q]) => q > 0);
        const bagHtml = bagEntries.map(([id, qty]) => {
          const it = ITEMS_DATA.ITEMS[id];
          if (!it) return "";
          return `
            <div class="stash-row">
              <span><strong>${esc(it.name)}</strong> ×${qty} <small>(重${it.weight})</small></span>
              <button type="button" class="btn-chip" data-stash-put="${id}">寄放 ›</button>
            </div>
          `;
        }).join("") || `<div class="stash-empty">背囊目前沒有可寄放道具。</div>`;

        const boxHtml = stashEntries.map(([id, qty]) => {
          const it = ITEMS_DATA.ITEMS[id];
          if (!it) return "";
          return `
            <div class="stash-row">
              <span><strong>${esc(it.name)}</strong> ×${qty} <small>(重${it.weight})</small></span>
              <button type="button" class="btn-chip btn-chip-gold" data-stash-take="${id}">‹ 取出</button>
            </div>
          `;
        }).join("") || `<div class="stash-empty">營地儲物箱目前是空的。把暫時用不到的重物放這裡可減輕負重！</div>`;

        paneHtml = `
          <div class="stash-split">
            <div class="stash-col">
              <h4>隨身背囊（目前負重 ${wt} / ${state.hero.maxWeight}${over ? " · 超重！" : ""}）</h4>
              ${bagHtml}
            </div>
            <div class="stash-col">
              <h4>營地寄放箱（各營地互通 · 不計負重）</h4>
              ${boxHtml}
            </div>
          </div>
        `;
      } else if (activeCampTab === "skills") {
        const branches = [
          { id: "sense", title: "狐耳直覺線", sub: "嗅探與預知" },
          { id: "porter", title: "行李員體魄線", sub: "負重與鐵壁" },
          { id: "tactics", title: "戰術應變線", sub: "偷襲與拆解" }
        ];
        const learned = state.learnedSkills || [];
        const colsHtml = branches.map((br) => {
          const nodes = ITEMS_DATA.SKILLS.filter((s) => s.branch === br.id).map((sk) => {
            const isLearned = learned.includes(sk.id);
            const can = Camp.canLearnSkill(state, sk);
            const locked = sk.req && !learned.includes(sk.req);
            return `
              <div class="skill-node${isLearned ? " learned" : can ? " available" : " locked"}">
                <div class="skill-node-head">
                  <strong>${esc(sk.name)}</strong>
                  <span class="mini-tag">${isLearned ? "已習得" : `印記 ${sk.cost}`}</span>
                </div>
                <p>${esc(sk.desc)}</p>
                ${isLearned ? "" : `<button type="button" class="btn-chip ${can ? "btn-chip-gold" : ""}" data-skill-id="${sk.id}" ${can ? "" : "disabled"}>${locked ? "需先習得前置" : "學習天賦"}</button>`}
              </div>
            `;
          }).join("");
          return `
            <div class="skill-branch">
              <h4>${br.title} <small>${br.sub}</small></h4>
              ${nodes}
            </div>
          `;
        }).join("");
        paneHtml = `
          <div class="skill-points-bar">可用勘察印記：<strong>${state.skillPoints || 0}</strong>（每層通關與完美零意外偵察皆會獲得印記）</div>
          <div class="skill-grid-3">${colsHtml}</div>
        `;
      }

      ov.innerHTML = `
        <div class="modal-card camp-card">
          <div class="camp-hero-banner">
            <img src="${esc(campCfg.image)}" alt="${esc(campCfg.title)}" class="camp-banner-img" />
            <div class="camp-banner-overlay">
              <div>
                <div class="camp-eyebrow">SAFE HAVEN // 中繼營地 · 已自動存檔</div>
                <h2 class="camp-title">${esc(campCfg.title)}</h2>
                <div class="camp-sub">${esc(campCfg.subtitle)}</div>
              </div>
              <div class="camp-status-pills">
                <span>HP <strong>${state.hero.hp}/${state.hero.maxHp}</strong></span>
                <span class="${over ? "warn" : ""}">負重 <strong>${wt}/${state.hero.maxWeight}</strong></span>
                <span>勘察印記 <strong>${state.skillPoints || 0}</strong></span>
              </div>
            </div>
          </div>

          <div class="camp-mats-bar">${matStrip}</div>

          <div class="settings-tabs camp-tabs">
            <button type="button" class="settings-tab${activeCampTab === "talk" ? " active" : ""}" data-camp-tab="talk">營火對話</button>
            <button type="button" class="settings-tab${activeCampTab === "craft" ? " active" : ""}" data-camp-tab="craft">諾亞調合台</button>
            <button type="button" class="settings-tab${activeCampTab === "stash" ? " active" : ""}" data-camp-tab="stash">行李寄放箱</button>
            <button type="button" class="settings-tab${activeCampTab === "skills" ? " active" : ""}" data-camp-tab="skills">勘察天賦 (${state.skillPoints || 0})</button>
          </div>

          <div class="modal-body camp-body">${paneHtml}</div>

          <div class="camp-footer">
            <span class="camp-foot-tip">營地休整已回復體力與嗅探，並寫入安全檢查點存檔。</span>
            <button type="button" class="btn-primary-large camp-depart-btn" id="btn-camp-depart">整裝出發 · 前往下一章 ›</button>
          </div>
        </div>
      `;

      ov.classList.remove("hidden");

      ov.querySelectorAll("[data-camp-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          Audio.flag();
          activeCampTab = btn.dataset.campTab;
          render();
        });
      });

      ov.querySelectorAll("[data-talk-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const tid = btn.dataset.talkId;
          const talk = campCfg.talks.find((x) => x.id === tid);
          if (!talk) return;
          Audio.radio();
          speaker = CONFIG.CHARACTERS[talk.speaker];
          activeCampSpeech = talk.text;
          state.campTalksDone = state.campTalksDone || [];
          if (!state.campTalksDone.includes(tid)) {
            state.campTalksDone.push(tid);
            Camp.applyTalkReward(state, talk, callbacks);
            if (callbacks.onStateMutated) callbacks.onStateMutated();
          }
          render();
        });
      });

      ov.querySelectorAll("[data-craft-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const out = Camp.craft(state, btn.dataset.craftId);
          if (out) {
            if (callbacks.addLog) callbacks.addLog(`在營地調合出「${out.name}」！`, "chest");
            if (callbacks.onStateMutated) callbacks.onStateMutated();
            render();
          }
        });
      });

      ov.querySelectorAll("[data-stash-put]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (Camp.stashItem(state, btn.dataset.stashPut)) {
            if (callbacks.onStateMutated) callbacks.onStateMutated();
            render();
          }
        });
      });

      ov.querySelectorAll("[data-stash-take]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (Camp.unstashItem(state, btn.dataset.stashTake)) {
            if (callbacks.onStateMutated) callbacks.onStateMutated();
            render();
          }
        });
      });

      ov.querySelectorAll("[data-skill-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sk = Camp.learnSkill(state, btn.dataset.skillId);
          if (sk) {
            if (callbacks.addLog) callbacks.addLog(`習得勘察天賦「${sk.name}」：${sk.desc}`, "stairs");
            if (callbacks.onStateMutated) callbacks.onStateMutated();
            render();
          }
        });
      });

      ov.querySelector("#btn-camp-depart").addEventListener("click", () => {
        ov.classList.add("hidden");
        if (callbacks.onDepart) callbacks.onDepart();
      });
    }

    render();
  }

  function hideCampOverlay() {
    const ov = document.getElementById("camp-overlay");
    if (ov) ov.classList.add("hidden");
  }

  // ============================================================
  // 3. 四分頁「深淵行紀」手冊（足跡 / 旅途章回 / 圖鑑 / 24 篇紙條殘頁）
  // ============================================================
  function renderJournalModal(state, defaultTab, onReplay) {
    if (defaultTab) activeJournalTab = defaultTab;
    const body = document.getElementById("journal-dynamic-body");
    const stepEl = document.getElementById("step-count");
    if (!body) return;

    const arc = Save.loadArchive();
    body.scrollTop = 0;
    if (stepEl) {
      stepEl.textContent = state
        ? `${state.stats.steps} 步 · ${Save.formatDuration(state.playSeconds || 0)}`
        : `檔案室 · 通關 ${arc.clears} 次`;
    }

    document.querySelectorAll("[data-journal-tab]").forEach((btn) => {
      const on = btn.dataset.journalTab === activeJournalTab;
      btn.classList.toggle("active", on);
      btn.onclick = () => {
        Audio.flag();
        activeJournalTab = btn.dataset.journalTab;
        renderJournalModal(state, null, onReplay);
      };
    });

    if (activeJournalTab === "log") {
      if (!state) {
        body.innerHTML = `<div class="journal-intro">目前尚未進入迷宮。可切換分頁查看跨周目保存的圖鑑與紙條收藏！</div>`;
        return;
      }
      const logs = state.log.map((e) =>
        `<div class="log-entry tone-${e.tone || "normal"}">${esc(e.text)}</div>`
      ).join("");
      body.innerHTML = `
        <div class="journal-intro">米婭隨身記錄的深淵探索足跡（常駐物品 · 不佔負重）。</div>
        <div class="field-log journal-log">${logs || `<div class="log-entry">尚無紀錄。</div>`}</div>
      `;
      return;
    }

    if (activeJournalTab === "story") {
      const floorCfg = state ? CONFIG.FLOORS[state.floorIndex] : null;
      const curAct = floorCfg ? floorCfg.act : 0;
      const flags = (state && state.storyFlags) || {};
      const replayButton = (id, label) =>
        `<button type="button" class="btn-chip replay-btn" data-replay="${id}">${esc(label)}</button>`;
      const actsHtml = CONFIG.ACTS.map(a => {
        const unlocked = !!arc.clears || a.id <= arc.chaptersEntered;
        const current = floorCfg && curAct === a.id && state.phase !== "victory";
        const cls = current ? "cur" : unlocked ? "done" : "locked";
        return `
          <div class="story-act-row ${cls}">
            <span class="mini-tag">${esc(a.code)}</span>
            <div>
              <strong>${esc(a.title)}</strong>
              <small>${unlocked ? esc(a.subtitle) : "尚未抵達"}</small>
            </div>
            ${unlocked ? replayButton(a.id, "回顧") : ""}
          </div>
        `;
      }).join("");
      const endings = [["normal_ending", "重見天光"], ["true_ending", "破曉的領路人"]]
        .map(([key, title]) => arc.endings.includes(key) ? replayButton(key, title) : "").join("");
      body.innerHTML = `
        ${floorCfg && state.phase !== "victory" ? `
          <div class="journal-objective-box"><strong>目前目標　</strong>${esc(state.phase === "camp" ? "在營地整備，出發前往下一章。" : floorCfg.objective)}</div>
          <div class="story-flags-row">
            <span class="flag-pill ${flags.hasRadio ? "on" : ""}">回音傳聲貝　${flags.hasRadio ? "已取得" : "未尋獲"}</span>
            <span class="flag-pill ${flags.noahHealed ? "on" : ""}">諾亞的心結　${flags.noahHealed ? "已解開" : "未解開"}</span>
            <span class="flag-pill ${flags.lanternRepaired ? "on" : ""}">星輝提燈　${flags.lanternRepaired ? "已修復" : "未修復"}</span>
          </div>` : ""}
        <div class="story-act-list">${actsHtml}</div>
        <h4 class="codex-section-title">結局回顧　${arc.endings.length} / 2</h4>
        <div class="journal-intro">通關 ${arc.clears} 次　最高評級 ${esc(arc.bestRank || "—")}</div>
        <div class="ending-replays">${endings}</div>
      `;
      body.querySelectorAll("[data-replay]").forEach(btn => {
        btn.onclick = () => onReplay(btn.dataset.replay, btn);
      });
      return;
    }

    if (activeJournalTab === "codex") {
      const enemyCards = Object.values(ENEMIES_DATA.ENEMIES).map((en) => {
        const rec = arc.enemies[en.id];
        const seen = !!(rec && rec.seen > 0);
        return `
          <div class="codex-card${seen ? "" : " unknown"}${en.isBoss ? " is-boss" : ""}">
            <div class="codex-img-box">
              ${seen ? `<img src="${esc(en.image)}" alt="${esc(en.name)}" />` : `<span class="codex-q">?</span>`}
            </div>
            <div class="codex-info">
              <div class="codex-head">
                <strong>${seen ? esc(en.name) : "未知魔物"}</strong>
                <span class="mini-tag">${en.isBoss ? "首領" : `Act ${en.act}`}</span>
              </div>
              <p>${seen ? esc(en.codex) : "在深淵遭遇後解鎖詳細生態與弱點紀錄。"}</p>
              ${seen ? `<small>HP ${en.baseHp} · 攻 ${en.baseAtk}${en.armor ? ` · 甲 ${en.armor}` : ""} · 討伐 ${rec.killed || 0} 次</small>` : ""}
            </div>
          </div>
        `;
      }).join("");

      const trapCards = Object.values(CONFIG.TRAPS).map((tr) => {
        const rec = arc.traps[tr.id];
        const seen = !!(rec && rec.seen > 0);
        const modeLabel = tr.mode === "qte" ? "時機條" : tr.mode === "sequence" ? "符文拆線" : "2D6 檢定";
        return `
          <div class="codex-trap-card${seen ? "" : " unknown"}">
            <strong>${seen ? esc(tr.name) : "未知機關"}</strong>
            <span class="mini-tag">${seen ? modeLabel : "???"}</span>
            <p>${seen ? esc(tr.codex || tr.desc) : "遭遇或拆解此機關後解鎖。"}</p>
            ${seen ? `<small>成功拆解 ${rec.disarmed || 0} 次</small>` : ""}
          </div>
        `;
      }).join("");

      body.innerHTML = `
        <h4 class="codex-section-title">深淵魔物與首領（已遇 ${Object.keys(arc.enemies).length} / ${Object.keys(ENEMIES_DATA.ENEMIES).length}）</h4>
        <div class="codex-grid">${enemyCards}</div>
        <h4 class="codex-section-title">古代機關檔案（已遇 ${Object.keys(arc.traps).length} / ${Object.keys(CONFIG.TRAPS).length}）</h4>
        <div class="codex-trap-grid">${trapCards}</div>
      `;
      return;
    }

    if (activeJournalTab === "notes") {
      const owned = new Set(arc.notes || []);
      const partyNotes = STORY_DATA.LORE_NOTES.filter((n) => n.group === "party");
      const abyssNotes = STORY_DATA.LORE_NOTES.filter((n) => n.group === "abyss");
      const renderList = (arr) => arr.map((n) => {
        const has = owned.has(n.id);
        return `
          <div class="note-card${has ? "" : " locked"}">
            <strong>${has ? esc(n.title) : "？？？［尚未收集］"}</strong>
            <p>${has ? esc(n.text) : "探索深淵寶箱與事件點可補完此篇紀錄。"}</p>
          </div>
        `;
      }).join("");

      body.innerHTML = `
        <div class="journal-intro">已收集紙條與古代殘頁：<strong>${owned.size} / ${STORY_DATA.LORE_NOTES.length}</strong>（跨周目永久保留）</div>
        <h4 class="codex-section-title">小隊遺留紙條（12 篇）</h4>
        <div class="notes-grid">${renderList(partyNotes)}</div>
        <h4 class="codex-section-title">古代《深淵勘察錄》殘頁（12 篇）</h4>
        <div class="notes-grid">${renderList(abyssNotes)}</div>
      `;
    }
  }

  // ============================================================
  // 4. 結局與戰敗視窗（多結局評級 / 友善重試本層與回營地）
  // ============================================================
  function computeRank(state, isTrueEnd) {
    const surprises = state.stats.totalSurprises || 0;
    const notesCount = (Save.loadArchive().notes || []).length;
    if (isTrueEnd && surprises <= 4 && notesCount >= 10) return { rank: "S", title: "首席傳奇領路人" };
    if (isTrueEnd || surprises <= 8) return { rank: "A", title: "敏銳的深淵探路者" };
    return { rank: "B", title: "不屈的行李員英雄" };
  }

  function showEndModal(victory, state, opts) {
    const ov = document.getElementById("end-overlay");
    const isTrueEnd = !!(victory && opts && opts.trueEnding);
    const imgSrc = victory
      ? (isTrueEnd ? "assets/story-true-ending.jpg" : "assets/story-victory.jpg")
      : "assets/story-defeat.jpg";

    document.getElementById("end-img").setAttribute("src", imgSrc);
    document.getElementById("end-eyebrow").textContent = victory
      ? (isTrueEnd ? "TRUE ENDING // 破曉的領路人" : "NORMAL ENDING // 重見天光")
      : "SIGNAL LOST // 暫時力竭";

    const rankInfo = victory ? computeRank(state, isTrueEnd) : null;
    document.getElementById("end-title").textContent = victory
      ? (isTrueEnd ? `${state.hero.name} 與夥伴迎向黎明！［評級 ${rankInfo.rank}］` : `${state.hero.name} 重返地面！［評級 ${rankInfo.rank}］`)
      : `${state.hero.name} 在 ${CONFIG.FLOORS[state.floorIndex].code} 力竭倒下了……`;

    document.getElementById("end-desc").textContent = victory
      ? (isTrueEnd
          ? `稱號【${rankInfo.title}】——你不僅修復了星輝提燈、解開了諾亞的心結，更以感官與智慧帶領全隊五人突破十層深淵！`
          : `稱號【${rankInfo.title}】——背負著沉甸甸的羈絆與行李，你帶領小隊突破深淵重見天光！（若於第四章修復星輝提燈並找回諾亞前隊長遺信，可解鎖真結局！）`)
      : `不用擔心整趟進度遺失！你可以直接從「${CONFIG.FLOORS[state.floorIndex].code} 起點」重試，或退回上一座營地重新調合道具與調整負重。`;

    document.getElementById("end-stats").innerHTML = `
      <div class="end-stat-box"><strong>${CONFIG.FLOORS[state.floorIndex].code}</strong><span>抵達樓層</span></div>
      <div class="end-stat-box"><strong>${Save.formatDuration(state.playSeconds || 0)}</strong><span>冒險耗時</span></div>
      <div class="end-stat-box"><strong>${state.stats.kills}</strong><span>討伐魔物</span></div>
      <div class="end-stat-box"><strong>${state.stats.disarms}</strong><span>解除陷阱</span></div>
    `;

    const actionsEl = document.getElementById("end-actions");
    const hasFloorCp = !!Save.loadFloorCheckpoint();
    const hasCampCp = !!Save.loadCampCheckpoint();

    if (victory) {
      actionsEl.innerHTML = `
        <button id="btn-end-new" class="btn-primary-large" type="button">開啟新冒險</button>
        <button id="btn-end-archive" class="btn-chip" type="button">翻閱行紀圖鑑</button>
        <button id="btn-end-select" class="btn-chip" type="button">返回標題</button>
      `;
      actionsEl.querySelector("#btn-end-new").addEventListener("click", opts.onRestartFull);
      actionsEl.querySelector("#btn-end-archive").addEventListener("click", opts.onOpenArchive);
      actionsEl.querySelector("#btn-end-select").addEventListener("click", opts.onBackTitle);
    } else {
      actionsEl.innerHTML = `
        ${hasFloorCp ? `<button id="btn-retry-floor" class="btn-primary-large" type="button">重試本層起點</button>` : `<button id="btn-end-new" class="btn-primary-large" type="button">重新開始</button>`}
        ${hasCampCp ? `<button id="btn-retry-camp" class="btn-chip btn-chip-gold" type="button">退回上一營地整備</button>` : ""}
        <button id="btn-end-select" class="btn-chip" type="button">返回標題</button>
      `;
      const rf = actionsEl.querySelector("#btn-retry-floor");
      if (rf) rf.addEventListener("click", opts.onRetryFloor);
      const rn = actionsEl.querySelector("#btn-end-new");
      if (rn) rn.addEventListener("click", opts.onRestartFull);
      const rc = actionsEl.querySelector("#btn-retry-camp");
      if (rc) rc.addEventListener("click", opts.onRetryCamp);
      actionsEl.querySelector("#btn-end-select").addEventListener("click", opts.onBackTitle);
    }

    ov.classList.remove("hidden");
  }

  return {
    showFloorEvent,
    showCampOverlay,
    hideCampOverlay,
    renderJournalModal,
    showEndModal,
    computeRank
  };
})();
