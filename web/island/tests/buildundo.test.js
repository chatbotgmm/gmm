// 편의성 점검 8번(3묶음): 짓기 되돌리기 = 철거(값 없는 건설이라 환불 없음, 금고·장부는 놓기 전과 같음) · 철거 확인 글. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { undoBlock } from "../src/world/buildUndo.js";
import { buildUndoText, demolishAsk } from "../src/ui/buildUndoView.js";

const spotFor = (w, d) => {
  const c = w.center, v = w.bank.vault; w.bank.vault = 1e9;
  try { for (let r = 4; r < 60; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z + 6 + Math.sin(a) * r); if (w.check(d, x, z, 0).ok) return [x, z]; } return null; }
  finally { w.bank.vault = v; }
};
const place = (w, d) => { const s = spotFor(w, d); return w.placeBuilding(d, s[0], s[1], 0); };
function town(vault = 100) {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.instantBuild = true;
  for (const n of ["목수", "미니", "황금"]) w.addUnitByName(n);
  w.bank.vault = 1e6; assert.ok(place(w, "market").ok); w.instantBuild = false;
  Object.assign(w.bank, { vault, fees: 0, ledger: [], low: 0 });
  return w;
}
const money = w => ({ vault: w.bank.vault, fees: w.bank.fees, owed: w.bank.owed, refunds: w.bank.ledger.reduce((n, e) => n + e.refunds, 0), dayFees: w.bank.ledger.reduce((n, e) => n + e.fees, 0) });

test("되돌리기 규칙: 플레이어가 놓았고 망치질·재료 쓰기 전인 공사장만", () => {
  assert.equal(undoBlock(null), "이미 없어요");
  assert.match(undoBlock({ hits: 0 }), /되돌릴 수 없는 건물/, "불러온 건물·주문 공사·업그레이드는 undoable 없음");
  assert.match(undoBlock({ undoable: true, hits: 0 }, true), /다 지어져/);
  assert.match(undoBlock({ undoable: true, hits: 1 }), /공사가 시작돼서/);
  assert.match(undoBlock({ undoable: true, hits: 0, used: true }), /공사가 시작돼서/, "재료를 썼으면 안 됨");
  assert.equal(undoBlock({ undoable: true, hits: 0 }), "");
});

test("값 없는 건설: 놓을 때 금고에서 안 나가고, 바로 되돌려도 돌려줄 것 없이 금고·장부가 그대로", () => {
  const w = town(100), before = money(w);
  const r = place(w, "house"); assert.ok(r.ok); const b = r.building;
  assert.ok(b.bonus > 0, "예전 설계비만큼 웃돈 품삯 약속"); assert.equal(w.bank.vault, 100, "놓을 때 금고 그대로"); assert.equal(w.bank.ledger.at(-1)?.fees || 0, 0);
  const u = w.undoBuild(b.id);
  assert.ok(u.ok); assert.equal(u.refund, 0);
  assert.equal(w.buildings.has(b.id), false, "건물은 없어짐");
  assert.deepEqual(money(w), before, "금고·설계비 누계·밀린 품삯·장부 모두 놓기 전과 같음");
  assert.equal(w.undoBuild(b.id).ok, false, "한 번만");
});

test("금고가 바닥이어도 놓을 수 있고, 되돌려도 금고 그대로", () => {
  const w = town(0), b = place(w, "cottage").building; assert.ok(b);
  assert.equal(w.bank.vault, 0); assert.ok(w.undoBuild(b.id).ok); assert.equal(w.bank.vault, 0);
});

test("공사가 시작되면(망치질·재료) 되돌리기는 안 되고 금고도 그대로 · 다 지은 건물·불러온 건물도 안 됨", () => {
  const w = town(100), a = place(w, "house").building;
  a.hits = 1; const r = w.undoBuild(a.id); assert.equal(r.ok, false); assert.match(r.reason, /공사가 시작돼서/); assert.ok(w.buildings.has(a.id)); assert.equal(w.bank.vault, 100);
  const b = place(w, "house").building; b.used = true; assert.equal(w.undoBuild(b.id).ok, false);
  w.instantBuild = true; const c = place(w, "house").building; w.instantBuild = false; assert.equal(w.undoBuild(c.id).ok, false, "⚡ 바로 완공은 다 지은 것");
  const back = World.fromJSON(JSON.parse(JSON.stringify(w.serialize()))), site = [...back.buildings.values()].find(o => !back.isDone(o));
  assert.equal(back.undoBuild(site.id).ok, false, "불러온 공사장은 되돌리기 없음(🧹 철거는 됨)");
});

test("공사 중 철거: 환불 없음, 이미 준 품삯은 갈매미 몫, 남은 웃돈은 그냥 사라진 약속(금고 그대로)", () => {
  const w = town(100), a = place(w, "house").building, u = w.units.find(o => o.job === "builder") || w.units[0];
  a.hits = Math.floor(a.need / 2); w.payWage(u, a, true); const v = w.bank.vault, c = u.coins;
  w.removeBuilding(a.id); assert.equal(w.bank.vault, v); assert.equal(u.coins, c);
});

test("글: 되돌린 알림 · 철거 확인(설계비 없음)", () => {
  assert.equal(buildUndoText({ name: "작은 집", n: 1 }), "↶ 작은 집을 되돌렸어요");
  assert.equal(buildUndoText({ name: "다리", n: 2, total: 3, fails: ["공사가 시작돼서 되돌릴 수 없어요"] }), "↶ 다리 2칸을 되돌렸어요. 1칸은 못 되돌렸어요: 공사가 시작돼서 되돌릴 수 없어요");
  assert.equal(buildUndoText({ n: 0, fails: ["다 지어져서 되돌릴 수 없어요"] }), "🚫 다 지어져서 되돌릴 수 없어요");
  const a = demolishAsk({ name: "카페", done: false });
  assert.equal(a.title, "🧹 카페를 철거할까요?"); assert.match(a.body, /이미 쓴 재료와 품삯은 돌아오지 않아요/); assert.doesNotMatch(a.body, /설계비/); assert.equal(a.ok, "🧹 철거");
  const h = demolishAsk({ name: "작은 집", done: true, owner: "미니", loan: 8 });
  assert.match(h.body, /되돌릴 수 없어요/); assert.match(h.body, /미니는 집을 잃어요\. 남은 빚 🪙8은 없어져요/);
  assert.match(undoBlock({ undoable: true, hits: 1 }), /🧹 철거는 할 수 있어요/);
});

test("되돌리기는 자동 맞춤(matchGround)으로 바뀐 건물 밑 바닥도 놓기 전으로 · 그 뒤 손으로 칠한 칸은 그대로", async () => {
  const { GroundType } = await import("../src/data/types.js");
  const w = town(1e5), s = spotFor(w, "house"), g = w.grid;
  for (let z = s[1] - 3; z < s[1] + 6; z++) for (let x = s[0] - 3; x < s[0] + 6; x++) if (g.inBounds(x, z) && !g.isWater(x, z) && !g.get(x, z).occupiedId) g.setGround(x, z, GroundType.Cobble);   // 둘레 = 돌길 광장
  const r = w.placeBuilding("house", s[0], s[1], 0); assert.ok(r.ok); const b = r.building;
  for (const [x, z] of b.cells) g.setGround(x, z, GroundType.Grass);            // 위에서 칸까지 칠했으니 건물 칸만 잔디로 되돌린 뒤 다시
  w.undoBuild(b.id);
  const r2 = w.placeBuilding("house", s[0], s[1], 0); assert.ok(r2.ok); const b2 = r2.building;
  assert.ok(b2.matched?.length, "둘레가 돌길이면 건물 밑 잔디도 돌길로 맞춤");
  assert.ok(b2.cells.every(([x, z]) => g.get(x, z).groundType === GroundType.Cobble));
  const [hx, hz] = b2.matched[0]; g.setGround(hx, hz, GroundType.WoodDeck);     // 그 뒤 한 칸은 손으로 데크
  assert.ok(w.undoBuild(b2.id).ok);
  for (const [x, z] of b2.cells) assert.equal(g.get(x, z).groundType, x === hx && z === hz ? GroundType.WoodDeck : GroundType.Grass);
});
