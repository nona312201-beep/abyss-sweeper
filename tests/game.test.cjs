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

test("透視粉塵只探查身旁八格，香囊可淨化兩格內的孢子", () => {
  const grid = Array.from({ length: 7 }, (_, r) =>
    Array.from({ length: 7 }, (_, c) => ({ r, c, content: "empty" })));
  const origin = { r: 3, c: 3 };
  assert.equal(Dungeon.scoutArea(grid, origin).nearby.length, 8);
  grid[2][2].isWall = true;
  grid[3][4].peeked = true;
  grid[4][4].revealed = true;
  grid[1][1].sporeObscured = true;
  grid[0][3].sporeObscured = true;
  const { nearby, obscured } = Dungeon.scoutArea(grid, origin);
  assert.equal(nearby.length, 5);
  assert.deepEqual(obscured, [grid[1][1]]);
  assert.equal(Dungeon.scoutArea(grid, { r: 0, c: 0 }).nearby.length, 3);
});

test("序章的探查範圍會排除牆、已偵破的格子與玩家所在格", () => {
  const { grid, start } = Dungeon.generateFloor(0);
  assert.deepEqual(Dungeon.scoutArea(grid, start).nearby, [grid[1][1]]);
  grid[1][1].peeked = true;
  assert.deepEqual(Dungeon.scoutArea(grid, start).nearby, []);
  assert.ok(grid.flat().every(tile => !("flag" in tile)));
});

test("所有章節、對話、魔物與迷宮圖集都有本機素材", () => {
  const { statSync } = require("node:fs");
  const { resolve } = require("node:path");
  function check(file) {
    assert.ok(file && statSync(resolve(__dirname, "..", file)).size > 0, file);
  }
  const enemies = Object.values(ENEMIES_DATA.ENEMIES);
  assert.equal(new Set(enemies.map(e => e.image)).size, enemies.length);
  for (const e of enemies) check(e.image);
  for (const slide of Object.values(STORY_DATA.CUTSCENES).flat()) check(slide.image);
  for (const camp of Object.values(STORY_DATA.CAMPS)) check(camp.image);
  for (const ev of Object.values(STORY_DATA.FLOOR_EVENTS)) {
    if (ev.speaker === "system") check(ev.image);
    else check(CONFIG.CHARACTERS[ev.speaker].face);
  }
  for (const pose of ["idle", "sniff", "happy", "combat", "fall"]) check("assets/face-" + pose + ".jpg");
  for (const file of ["walls.jpg", "panels.jpg", "ground.jpg", "props.png", "creatures.png"]) check("assets/" + file);
});

test("序章與五章都有戰場背景，每位首領都有去背戰鬥圖", () => {
  const { readFileSync } = require("node:fs");
  const { resolve } = require("node:path");
  const asset = name => readFileSync(resolve(__dirname, "../assets", name));
  for (const act of new Set(CONFIG.FLOORS.map(floor => floor.act))) {
    const scene = asset("arena-" + act + ".jpg");
    assert.equal(scene.readUInt16BE(0), 0xffd8);
  }
  const bosses = Object.values(ENEMIES_DATA.ENEMIES).filter(e => e.isBoss);
  assert.equal(bosses.length, 5);
  for (const boss of bosses) {
    const png = asset("battle-" + boss.id.slice(5) + ".png");
    assert.equal(png.readUInt32BE(0), 0x89504e47);
    assert.ok(png.readUInt32BE(16) >= 600 && png.readUInt32BE(20) >= 600);
    assert.equal(png[25], 6, boss.name + " 需要透明色版");
  }
});
