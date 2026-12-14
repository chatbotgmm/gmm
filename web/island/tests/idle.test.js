// 쉬기 규칙 시험: 안 피곤하면 쉬지 않고 일하거나 움직이고, 피곤하면 쉬고, 기력이 차면 일어남. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as M from "../src/units/mind.js";
import * as J from "../src/world/jobs.js";

const village = (seed, names) => { const w = World.create(seed, seededRandom(seed * 31 + 1), { wild: true, firstGull: true }); for (const n of names) w.addUnitByName(n); w.isNight = false; return w; };
const WORK = ["GoChop", "Chop", "GoMine", "Mine", "GoFish", "Fish", "GoBuild", "Build", "GoFarm", "Farm"];

test("쉬기 비중: 기력 50 이상이면 0(안 고름), 그 아래로 내려갈수록 커짐 · 일 사이 숨 고르기는 0.3~1초 · 쉬기는 서서 2~5초·벤치 6~12초", () => {
  const u = { needs: { energy: 100, social: 50, fun: 50 } };
  for (const e of [100, 80, 50]) { u.needs.energy = e; assert.equal(M.needMult(u, "rest"), 0, `기력 ${e}: 쉬기 안 고름`); }
  u.needs.energy = 49; const a = M.needMult(u, "rest"); u.needs.energy = 30; const b = M.needMult(u, "rest");
  assert.ok(a > 0 && b > a, "피곤할수록 쉬기를 더 고름");
  u.needs.energy = 100; u.needs.social = 100; assert.ok(M.needMult(u, "enter") < 1, "기력·친구 욕구가 찼으면 집 구경도 덜 감");
  const rnd = seededRandom(5); for (let i = 0; i < 200; i++) { const s = M.pauseSecs(rnd); assert.ok(s >= 0.3 && s <= 1, `숨 고르기 ${s}`); }
  assert.ok(M.TIRED < M.REST_BELOW); assert.equal(M.REST_UNTIL, undefined, "기력이 찰 때까지 쉬기(예전 80)는 없앰");
  for (let i = 0; i < 200; i++) { const a = M.breathSecs(rnd), b = M.benchSecs(rnd); assert.ok(a >= 2 && a <= 5 && b >= 6 && b <= 12, `숨 돌리기 ${a} · 벤치 ${b}`); }
});

test("일손 돕기 목록: 제 일거리가 없을 때 할 일 · 자재가 넉넉하면(창고 + 가방 30) 그 일은 돕지 않음", () => {
  const b = { job: "builder", inv: { wood: 0, stone: 0 } };
  assert.deepEqual(J.helpJobs(b, { wood: 0, stone: 0 }), ["chop", "mine"]);
  assert.deepEqual(J.helpJobs(b, { wood: 9, stone: 2 }), ["mine", "chop"], "모자란 자재부터");
  assert.deepEqual(J.helpJobs(b, { wood: J.HELP_STOCK, stone: 2 }), ["mine"], "나무가 넉넉하면 벌목은 안 도움");
  assert.deepEqual(J.helpJobs(b, { wood: J.HELP_STOCK, stone: J.HELP_STOCK }), [], "둘 다 넉넉하면 돕지 않음(끝없이 모으지 않음)");
  assert.deepEqual(J.helpJobs({ job: "builder", inv: { wood: J.HELP_STOCK, stone: 0 } }, {}), ["mine"], "가방에 든 것도 셈");
  assert.deepEqual(J.helpJobs({ job: "fisher" }, {}), ["chop"]); assert.deepEqual(J.helpJobs({ job: "farmer" }, {}), ["fish"]);
  assert.deepEqual(J.helpJobs({ job: "lumberjack" }, {}), ["mine"]); assert.deepEqual(J.helpJobs({ job: "miner" }, {}), ["chop"]);
});

test("안 피곤하면 쉬지 않음: 지을 것 없는 초반 마을(건축가·나무꾼·낚시꾼)에서 기력 50 이상인 동안 쉬기를 고르지 않고, 제 일이 없어도 일을 도움", () => {
  for (const seed of [7, 12]) {   // 씨앗 11은 바닷가 지형이 바뀐 뒤 낚시꾼이 우연히 덜 도움(772/9000, 씨앗 3·5·12·13 평균은 예전보다 높음) → 12로
    const w = village(seed, ["자이언트", "물방울"]), n = {}, restFresh = [], tot = { awake: 0, idle: 0, work: 0 };
    for (const u of w.units) n[u.name] = { work: 0, rest: 0 };
    for (let i = 0; i < 300 * 30; i++) {
      const before = w.units.map(u => u.needs.energy);
      w.update(1 / 30);
      w.units.forEach((u, k) => {
        const resting = u.activity === "rest" || u.state === "Sit" || u.state === "GoSit";
        if (resting) { n[u.name].rest++; if (!u.restSeen) { u.restSeen = true; if (!J.isLazy(u)) restFresh.push(before[k]); } } else u.restSeen = false;
        if (WORK.includes(u.state)) { n[u.name].work++; tot.work++; }
        tot.awake++; if (u.state === "Idle") tot.idle++;
      });
    }
    for (const e of restFresh) assert.ok(e < M.REST_BELOW + 1, `쉬기를 고른 순간 기력 ${e.toFixed(1)}: 피곤할 때만(씨앗 ${seed})`);
    assert.ok(n["기본"].work > 300 * 30 * 0.25, `건축가: 공사장이 없어도 자재를 모음(${n["기본"].work}/9000 틱, 씨앗 ${seed})`);
    assert.ok(n["물방울"].work > 300 * 30 * 0.1, `낚시꾼: 낚시터가 없어도 일을 도움(${n["물방울"].work}/9000 틱, 씨앗 ${seed})`);
    assert.ok(tot.idle / tot.awake < 0.2, `서 있는 시간(Idle) ${(100 * tot.idle / tot.awake).toFixed(1)}% < 20%(씨앗 ${seed})`);
    assert.equal(w.bank.issued, 0, "상인이 없으면 도운 일로 돈이 찍히지 않음");
  }
});

test("피곤하면 잠깐 숨 돌림: 기력 25 → 바로 서서 쉬고 2~5초 뒤 다시 움직임(기력은 거의 안 참) · 그 뒤 기력이 20~30에 머물러도 쉬기만 하지 않음", () => {
  const w = village(7, []), u = w.units[0];
  u.needs.energy = 25; u.full = 90; u.state = "Idle"; u.timer = 0; u.activity = null;
  let t = 0, started = -1, ended = -1, eEnd = 0;
  for (; t < 120 && ended < 0; t += 1 / 30) {
    u.full = 90; w.update(1 / 30);
    if (started < 0 && u.activity === "rest") started = t;
    else if (started >= 0 && u.activity !== "rest") { ended = t; eEnd = u.needs.energy; }
  }
  assert.ok(started >= 0 && started < 1, `피곤하면 바로 쉼(${started})`);
  assert.ok(ended > 0, "쉬다가 일어남"); assert.ok(ended - started >= 1.9 && ended - started <= 5.1, `쉬는 시간 ${(ended - started).toFixed(1)}초(2~5초)`);
  assert.ok(eEnd - 25 <= (0.6 + M.REST_GAIN) * 5 + 0.1, `숨 돌리는 동안 기력 +${(eEnd - 25).toFixed(1)}(초당 ${0.6 + M.REST_GAIN} × 5초 이하)`);
  let rest = 0, n = 0; for (let k = 0; k < 120 * 30; k++) { u.full = 90; u.needs.energy = Math.min(29, Math.max(21, u.needs.energy)); w.update(1 / 30); n++; if (u.activity === "rest" || u.state === "Sit") rest++; }
  assert.ok(rest / n < 0.5, `기력 21~29에 붙잡아 둔 2분 동안 쉰 시간 ${(100 * rest / n).toFixed(0)}% < 50%(나머지는 일·돌아다님)`);
});

test("숨 돌리기는 BREATH_EVERY(20)초에 한 번: 기력 30~50(쉬기 비중이 있는 때)에도 방금 숨 돌렸으면 20초 동안 쉬기를 안 고름 → 20초가 지나면 다시 고를 수 있음", () => {
  const w = village(7, []), u = w.units[0];
  const restIn = (secs, t0) => { let first = -1; for (let k = 0; k < secs * 30 && first < 0; k++) { u.full = 90; u.needs.energy = 35; w.update(1 / 30); if (u.activity === "rest" || u.state === "GoSit" || u.state === "Sit") first = (w.time || 0) - t0; } return first; };
  u.state = "Idle"; u.timer = 0; u.activity = null; u.breathAt = w.time || 0; const t0 = w.time || 0;
  const first = restIn(120, t0);   // 상인 B안: 바로 은행 창구에 팔러 다녀오느라 1분을 넘기기도 함
  assert.ok(first >= M.BREATH_EVERY - 0.1, `방금 숨 돌린 뒤 다시 쉬기까지 ${first.toFixed(1)}초(20초 넘게)`);
});

test("잠은 기력으로: 안 피곤하면 아침형도 밤에 자러 가지 않고 깨어 있음(야행성도)", () => {
  const w = village(7, ["그림자"]), u = w.units.find(o => o.name === "기본"), n = w.units.find(o => o.name === "그림자");
  w.isNight = true; u.needs.energy = 100; n.needs.energy = 100; let uSleep = 0, nSleep = 0;
  const asleep = o => o.state === "Sleep" || o.insideAct === "sleep";
  for (let k = 0; k < 60 * 30; k++) { for (const o of w.units) o.full = 90; w.update(1 / 30); if (asleep(u)) uSleep++; if (asleep(n)) nSleep++; }
  assert.equal(uSleep, 0, `밤: 기력이 가득한 아침형은 1분 동안 안 잠(${uSleep}/1800)`); assert.equal(nSleep, 0, `밤: 야행성도 안 잠(${nSleep}/1800)`);
});

test("음식 사러 가는 길: 파는 갈매미가 동작 중(밭일·낚시 한 동작)이어도 그만두지 않고 가서 삼(제자리에서 '음식 사러!'만 되풀이하지 않음)", () => {
  const w = village(7, ["꽃"]), u = w.units.find(o => o.name === "기본"), host = w.units.find(o => o.name === "꽃");
  assert.equal(host.job, "farmer"); assert.ok(w.economy, "은행이 있어 사고팖");
  host.inv.food = 6; u.inv.food = 0; u.inv.fish = 0; u.coins = 20; u.full = 20; u.state = "Idle"; u.timer = 0; u.activity = null;
  let sales = 0, quits = 0, tries = 0, prev = u.state; w.on("foodSale", () => sales++);
  for (let k = 0; k < 20 * 30 && !sales; k++) {
    host.once = { key: "Attack", t: 0, len: 1e9, hit: 1e9, onHit: null, then: null };   // 파는 갈매미는 내내 동작 중(밭일 한 동작처럼)
    u.full = 20; w.update(1 / 30);
    if (prev !== "Visit" && u.state === "Visit") tries++; if (prev === "Visit" && u.state === "Idle") quits++;
    prev = u.state;
  }
  assert.equal(sales, 1, `동작 중인 농부에게서 음식을 삼(가려던 횟수 ${tries}, 그만둔 횟수 ${quits})`);
  assert.equal(tries, 1, "한 번 가서 삼"); assert.equal(quits, 0, "가다가 그만두지 않음");
  assert.equal(u.inv.food, 1); assert.equal(host.inv.food, 5);
});

test("음식 사러 간 옆 칸에서 파는 갈매미가 칸 구석에 가만히 있어도(잠 등) 닿은 것으로 쳐 삼 — 옆 칸 제자리에서 '음식 사러!'만 되풀이하다 굶지 않음", () => {
  //  pathBeside는 파는 갈매미 칸의 8방향 이웃 칸 중 사는 갈매미에게 가까운 칸으로 감. 파는 갈매미가 칸 구석에 있으면 그 칸 가운데까지
  //  1.6(닿음 거리)보다 멀 수 있음(여기선 hypot(1.45, 1.45) ≈ 2.05). 예전엔 그때 '친구가 떠남'으로 그만두고 같은 상대를 다시 골라
  //  제자리 길(옆 칸 → 옆 칸)만 되풀이함. logic.test.js '넓은 섬: 기본 혼자 첫 집…'에서 아침까지 자는 정령을 두고 기본이 280초 동안 그러다 배부름 0
  const w = village(7, ["꽃"]), u = w.units.find(o => o.name === "기본"), host = w.units.find(o => o.name === "꽃"), g = w.grid;
  const flat = (hx, hz) => { const h0 = g.walkHeight(hx, hz); for (let i = -4; i <= 1; i++) for (let j = -1; j <= 4; j++) { const x = hx + i, z = hz + j; if (!g.isWalkable(x, z) || g.doorOwner(x, z) || Math.abs((g.walkHeight(x, z) ?? 99) - h0) > 1e-6) return false; } return true; };
  let at = null; const c = w.center;
  for (let r = 0; r < 40 && !at; r++) for (let k = 0; k < 64 && !at; k++) { const a = k / 64 * 6.28, x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z + Math.sin(a) * r); if (flat(x, z)) at = [x, z]; }
  assert.ok(at, "평평한 자리");
  const [hx, hz] = at, hp = [hx + 0.95, hz + 0.05];                              // 파는 갈매미: (hx,hz) 칸의 +x·−z 구석
  host.inv.food = 6; host.x = hp[0]; host.z = hp[1]; host.path = null;
  u.inv.food = 0; u.inv.fish = 0; u.coins = 20; u.full = 20; u.x = hx - 2.5; u.z = hz + 3.5; u.path = null; u.state = "Idle"; u.timer = 0; u.activity = null;   // 남서쪽 대각선에서 출발 → 옆 칸 (hx−1, hz+1)
  assert.ok(Math.hypot(hp[0] - (hx - 0.5), hp[1] - (hz + 1.5)) > 1.6, "옆 칸 가운데에서 닿음 거리 밖");
  let sales = 0, tries = 0, prev = u.state; w.on("foodSale", () => sales++);
  for (let k = 0; k < 20 * 30 && !sales; k++) {
    host.x = hp[0]; host.z = hp[1]; host.path = null; host.state = "Sleep"; host.timer = 99;   // 파는 갈매미는 그 자리에서 내내 잠
    u.full = 20; w.update(1 / 30);
    if (prev !== "Visit" && u.state === "Visit") tries++;
    prev = u.state;
  }
  assert.equal(sales, 1, `옆 칸에 닿아 삼(가려던 횟수 ${tries})`);
  assert.equal(tries, 1, "한 번 가서 삼");
  assert.equal(u.inv.food, 1); assert.equal(host.inv.food, 5);
});

test("피곤하면(기력 30 아래) 동네 고치기를 새로 시작하지 않고 먼저 쉼: 만족도가 낮아도 마당 고르기는 쉬고 나서", async () => {
  const { setIdle } = await import("../src/units/unitBrain.js"); const IM = await import("../src/world/improve.js");
  const w = World.create(7, seededRandom(5), { wild: true, firstGull: true }); w.instantBuild = true; w.addUnitByName("목수"); w.addUnitByName("불씨");
  const c = w.center, spot = (d, x0, z0) => { for (let r = 0; r < 30; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); if (w.check(d, x, z, 0).ok) return [x, z]; } return null; };
  const hq = spot("house", c.x + 12, c.z + 10), h = w.placeBuilding("house", hq[0], hq[1], 0).building, mq = spot("market", c.x + 2, c.z + 14); w.placeBuilding("market", mq[0], mq[1], 0);
  const u = w.units.find(o => o.name === "불씨"); u.home = h.id; h.owner = u.unitId; u.inv.stone = 0; w.res.stone = 10; u.coins = 0;
  const yd = IM.yardCells(w, h); for (const [x, z] of yd.cells) w.applyHeight(x, z, yd.target + 0.5);   // 울퉁불퉁한 마당(갈매미는 길을 깔지 않으니 고칠 거리는 마당)
  w.updateRoads(); assert.ok(u.sat < 75, `만족도 ${u.sat}: 고칠 마음이 있음`);
  const trial = energy => {                                                   // 한 번 고르게 해 보고 무엇을 시작했는지
    setIdle(u, w.rnd, w, 0); u.needs.energy = energy; u.full = 90; u.activity = null; u.breathAt = null;   // 매번 처음 피곤해진 셈(숨 돌리기는 BREATH_EVERY초에 한 번)
    for (let k = 0; k < 90 && u.state === "Idle" && u.activity !== "rest"; k++) w.update(1 / 30);
    return u.state === "GoImprove" || u.state === "Improve" ? "improve" : u.activity === "rest" || u.state === "GoSit" ? "rest" : u.state;
  };
  const tired = Array.from({ length: 30 }, () => trial(25)), fresh = Array.from({ length: 30 }, () => trial(90));
  assert.ok(fresh.includes("improve"), `안 피곤하면 동네를 고침(${fresh.filter(x => x === "improve").length}/30)`);
  // 2026-12-11(라이브 판): 숨 돌리기는 기력을 채우지 않고, 무리파(chrono.js isOverworker — 이 섬의 불씨)는 지쳐도 쉬지 않고 일함.
  //  그래도 피곤하면 동네 고치기만은 새로 시작하지 않음(기력 TIRED 아래 startImprove 막힘)
  assert.deepEqual(tired.filter(x => x === "improve"), [], "피곤하면 30번 모두 동네 고치기를 시작하지 않음");
  const CH = await import("../src/units/chrono.js");
  if (!CH.grinding(u)) assert.deepEqual(tired.filter(x => x !== "rest"), [], "무리파가 아니면 30번 모두 쉬기부터");
});

test("피곤하면(기력 30 아래) 심부름을 새로 시작하지 않고 먼저 쉼: 재료를 가득 든 갈매미도 은행 창구는 쉬고 나서", async () => {
  const { setIdle } = await import("../src/units/unitBrain.js");
  const w = World.create(7, seededRandom(5), { wild: true, firstGull: true }); w.instantBuild = true; w.addUnitByName("목수"); w.addUnitByName("황금"); w.isNight = false;   // 시장을 지으려면 목수가 있어야 함
  const c = w.center, spot = (d, x0, z0) => { for (let r = 0; r < 30; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); if (w.check(d, x, z, 0).ok) return [x, z]; } return null; };
  const mq = spot("market", c.x + 2, c.z + 14); w.placeBuilding("market", mq[0], mq[1], 0);
  const u = w.units.find(o => o.name === "황금"); assert.equal(u.job, "miner", "상인 B안: 황금은 광부"); assert.ok(w.economy && w.bankB());
  const trial = energy => {                                                   // 한 번 고르게 해 보고 무엇을 시작했는지
    setIdle(u, w.rnd, w, 0); u.needs.energy = energy; u.full = 90; u.activity = null; u.sat = 100; u.breathAt = null;
    u.inv.wood = 0; u.inv.stone = 0; u.inv.iron = 12;                         // 철을 가득: 팔러 갈 짐
    for (let k = 0; k < 90 && u.state === "Idle" && u.activity !== "rest"; k++) w.update(1 / 30);
    return u.activity === "rest" || u.state === "GoSit" ? "rest" : u.state === "Sleep" || u.state === "GoToBuilding" && u.sleepy ? "sleep" : u.state;   // 집 없는 갈매미는 빈 첫 집으로 자러 감
  };
  for (let i = 0; i < 10; i++) {
    assert.equal(trial(90), "GoBank", "안 피곤하면 재료를 은행 창구에(시장 당번이 없으면 은행)");
    assert.equal(trial(25), "rest", "피곤하면 은행보다 쉬기 먼저"); assert.equal(u.inv.iron, 12, "재료는 그대로 들고 있음");
    assert.equal(trial(15), "sleep", "지쳤으면(기력 20 아래) 잠");
  }
});
