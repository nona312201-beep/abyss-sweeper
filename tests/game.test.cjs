// 使用記憶體模擬瀏覽器，測試不會碰到玩家的存檔。
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

const storage = new Map();
global.window = {};
global.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key)
};
for (const name of ["config", "data-enemies", "data-story", "dungeon", "save"]) {
  require("../js/" + name + ".js");
}
const { CONFIG, ENEMIES_DATA, STORY_DATA, Dungeon, Save } = window.AbyssSweeper;
beforeEach(() => storage.clear());

test("戰敗、事件及戰鬥途中不覆寫上一份可用進度", () => {
  const run = { phase: "explore", hero: { hp: 12 }, floorIndex: 1 };
  assert.equal(Save.saveRun(run), true);
  for (const phase of ["defeat", "victory", "combat", "chest", "event", "trap", "stairs"]) {
    assert.equal(Save.saveRun({ ...run, phase }), false);
  }
  run.hero.hp = 0;
  assert.equal(Save.saveRun(run), false);
  assert.equal(Save.loadRun().state.hero.hp, 12);
});

test("樓層起點保留原始迷宮，讀取後的變更不回寫起點", () => {
  const { grid } = Dungeon.generateFloor(3);
  Save.saveFloorCheckpoint({ grid, floorIndex: 3, phase: "explore", hero: { hp: 20 } });
  const cp = Save.loadFloorCheckpoint();
  assert.deepEqual(cp.grid, grid);
  cp.grid[0][0].content = "test";
  assert.deepEqual(Save.loadFloorCheckpoint().grid, grid);
});

test("舊版零生命存檔只能回復同一層的起點", () => {
  const state = { floorIndex: 4, phase: "explore", hero: { hp: 0 } };
  storage.set("abyss_sweeper_run_v2", JSON.stringify({ state }));
  Save.saveFloorCheckpoint({ ...state, floorIndex: 3, hero: { hp: 8 } });
  assert.equal(Save.loadRun(), null);
  Save.saveFloorCheckpoint({ ...state, hero: { hp: 13 } });
  assert.equal(Save.loadRun().state.hero.hp, 13);
});

test("回顧、圖鑑和結局在開始新冒險後仍保留", () => {
  Save.recordChapter(3, false);
  Save.recordChapter(1, true);
  assert.equal(Save.loadArchive().chaptersCleared, 2);
  Save.recordChapter(3, true);
  Save.recordEnemy("slime", false);
  Save.recordEnemy("slime", true);
  Save.recordTrap("rocks", false);
  Save.recordTrap("rocks", true);
  Save.recordEnding("normal_ending", "A");
  Save.recordEnding("normal_ending", "B");
  Save.clearRun();
  const arc = Save.loadArchive();
  assert.equal(arc.chaptersEntered, 3);
  assert.equal(arc.chaptersCleared, 3);
  assert.deepEqual(arc.enemies.slime, { seen: 1, killed: 1 });
  assert.deepEqual(arc.traps.rocks, { seen: 1, disarmed: 1 });
  assert.deepEqual(arc.endings, ["normal_ending"]);
  assert.equal(arc.bestRank, "A");
  assert.equal(arc.clears, 2);
});

test("所有樓層的階梯與機關皆可步行抵達，事件與敵人的資料完整", () => {
  CONFIG.FLOORS.forEach((cfg, index) => {
    for (let i = 0; i < 10; i++) {
      const { grid, start, stairs } = Dungeon.generateFloor(index);
      const counts = Dungeon.countRemaining(grid);
      assert.equal(counts.levers, cfg.levers || 0);
      assert.equal(counts.steles, cfg.steles || 0);
      assert.equal(counts.events, cfg.events?.length || 0);
      assert.equal(grid[stairs.r][stairs.c].content, "stairs");
      const reachable = new Set([grid[start.r][start.c]]);
      for (const tile of reachable) {
        for (const [dr, dc] of Dungeon.DIRS_4) {
          const next = grid[tile.r + dr]?.[tile.c + dc];
          if (next && !next.isWall) reachable.add(next);
        }
      }
      for (const tile of grid.flat()) {
        if (!tile.isWall) assert.ok(reachable.has(tile), cfg.code);
        if (tile.content === "monster") assert.ok(ENEMIES_DATA.ENEMIES[tile.entityId]);
        if (tile.content === "trap") assert.ok(CONFIG.TRAPS[tile.entityId]);
        if (tile.content === "event") assert.ok(STORY_DATA.FLOOR_EVENTS[tile.entityId]);
        if (tile.bossId) assert.ok(ENEMIES_DATA.ENEMIES[tile.bossId]);
      }
    }
  });
});
