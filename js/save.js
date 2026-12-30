window.AbyssSweeper = window.AbyssSweeper || {};

window.AbyssSweeper.Save = (function () {
  const RUN_KEY = "abyss_sweeper_run_v2";
  const FLOOR_CP_KEY = "abyss_sweeper_floor_cp_v2";
  const CAMP_CP_KEY = "abyss_sweeper_camp_cp_v2";
  const ARCHIVE_KEY = "abyss_sweeper_archive_v2";

  function cloneCleanState(st) {
    if (!st) return null;
    // Strip transient UI/runtime flags before serializing
    const copy = JSON.parse(JSON.stringify(st));
    copy.isWalking = false;
    copy.armedItem = null;
    copy.sniffMode = false;
    copy.tutorialGuide = null;
    if (copy.phase !== "camp" && copy.phase !== "victory") {
      copy.phase = "explore";
    }
    return copy;
  }

  function saveRun(st) {
    // 只儲存能直接恢復的狀態。中途離開遭遇時保留踏入前的進度。
    if (!st || !["explore", "camp"].includes(st.phase) || st.hero.hp <= 0) return false;
    try {
      const payload = {
        savedAt: Date.now(),
        state: cloneCleanState(st)
      };
      localStorage.setItem(RUN_KEY, JSON.stringify(payload));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadRun() {
    try {
      const raw = localStorage.getItem(RUN_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.state || !parsed.state.hero) return null;
      if (parsed.state.phase === "victory") return null;
      if (parsed.state.hero.hp <= 0) {
        const cp = loadFloorCheckpoint();
        if (!cp || cp.floorIndex !== parsed.state.floorIndex) return null;
        parsed.state = cp;
      }
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function clearRun() {
    try {
      localStorage.removeItem(RUN_KEY);
      localStorage.removeItem(FLOOR_CP_KEY);
      localStorage.removeItem(CAMP_CP_KEY);
    } catch (_) {}
  }

  function saveFloorCheckpoint(st) {
    if (!st) return;
    try {
      localStorage.setItem(FLOOR_CP_KEY, JSON.stringify({
        savedAt: Date.now(),
        state: cloneCleanState(st)
      }));
    } catch (_) {}
  }

  function loadFloorCheckpoint() {
    try {
      const raw = localStorage.getItem(FLOOR_CP_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.state ? parsed.state : null;
    } catch (_) {
      return null;
    }
  }

  function saveCampCheckpoint(st) {
    if (!st) return;
    try {
      localStorage.setItem(CAMP_CP_KEY, JSON.stringify({
        savedAt: Date.now(),
        state: cloneCleanState(st)
      }));
    } catch (_) {}
  }

  function loadCampCheckpoint() {
    try {
      const raw = localStorage.getItem(CAMP_CP_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.state ? parsed.state : null;
    } catch (_) {
      return null;
    }
  }

  // Persistent Cross-Run Archive (Codex, Notes, Endings, Best Rank)
  function defaultArchive() {
    return {
      enemies: {},
      traps: {},
      notes: [],
      endings: [],
      chaptersCleared: 0,
      chaptersEntered: 0,
      bestRank: null,
      clears: 0
    };
  }

  function loadArchive() {
    try {
      const raw = localStorage.getItem(ARCHIVE_KEY);
      if (!raw) return defaultArchive();
      return Object.assign(defaultArchive(), JSON.parse(raw));
    } catch (_) {
      return defaultArchive();
    }
  }

  function saveArchive(arc) {
    try {
      localStorage.setItem(ARCHIVE_KEY, JSON.stringify(arc));
    } catch (_) {}
  }

  function recordEnemy(id, killed) {
    const arc = loadArchive();
    if (!arc.enemies[id]) arc.enemies[id] = { seen: 0, killed: 0 };
    if (!killed) arc.enemies[id].seen++;
    if (killed) arc.enemies[id].killed++;
    saveArchive(arc);
  }

  function recordTrap(id, disarmed) {
    const arc = loadArchive();
    if (!arc.traps[id]) arc.traps[id] = { seen: 0, disarmed: 0 };
    if (!disarmed) arc.traps[id].seen++;
    if (disarmed) arc.traps[id].disarmed++;
    saveArchive(arc);
  }

  function recordNote(noteId) {
    const arc = loadArchive();
    if (!arc.notes.includes(noteId)) {
      arc.notes.push(noteId);
      saveArchive(arc);
    }
  }

  function recordChapter(act, cleared) {
    if (!act) return;
    const arc = loadArchive();
    if (arc.chaptersEntered >= act && (!cleared || arc.chaptersCleared >= act)) return;
    arc.chaptersEntered = Math.max(arc.chaptersEntered, act);
    arc.chaptersCleared = Math.max(arc.chaptersCleared, cleared ? act : act - 1);
    saveArchive(arc);
  }

  function recordEnding(endingId, rank) {
    const arc = loadArchive();
    if (!arc.endings.includes(endingId)) arc.endings.push(endingId);
    arc.clears++;
    const order = { S: 3, A: 2, B: 1 };
    if (!arc.bestRank || (order[rank] || 0) > (order[arc.bestRank] || 0)) {
      arc.bestRank = rank;
    }
    saveArchive(arc);
  }

  function formatDuration(sec) {
    const total = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  }

  return {
    saveRun,
    loadRun,
    clearRun,
    saveFloorCheckpoint,
    loadFloorCheckpoint,
    saveCampCheckpoint,
    loadCampCheckpoint,
    loadArchive,
    recordEnemy,
    recordTrap,
    recordNote,
    recordChapter,
    recordEnding,
    formatDuration
  };
})();
