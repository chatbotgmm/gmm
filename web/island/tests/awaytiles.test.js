// 💌 다녀온 사이 편지 그림 타일(ui/awayTiles.js): 한 일마다 큰 그림 + 짧은 말 · 중요도 차례 · 8개 상한(+N) · 누르면 가는 곳 · 실제 applyAway 결과로도
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as T from "../src/ui/awayTiles.js";

const H = 3600000, NOON = new Date("2026-11-28T13:00:00");
const len = s => [...String(s)].length;
// 사용자가 받은 편지와 같은 꼴(금고 +49 · 바다 유리 · 은행 앞 부표 · 비밀 수첩 · 밭 6칸 · 배 손님 3 · 소원 2)
const sample = () => ({ ms: 86 * 60000, hours: 86 / 60, ripened: 6, catches: [], built: [], money: { tax: 49 }, gifts: [{ k: "seaglass", name: "바다 유리", pocket: false }],
  waiter: { id: "u1", who: "부표", say: "💭 🍞 부탁이 있어…" }, story: ["🗝️ 새 쪽"], missed: [], left: [], worry: [] });
const ctx = (extra = {}) => ({ badgeOf: id => ({ u1: "🔨", u2: "🎣", u3: "🌾" })[id] || "", uidOf: n => ({ 부표: "u1", 도도: "u2", 보리: "u3" })[n] ?? null,
  at: { plot: { x: 3, z: 4 }, door: { x: 10, z: 11 }, dock: { x: 20, z: 21 } },
  wishes: [{ uid: "u1", who: "부표", icon: "🍞" }, { uid: "u2", who: "도도", icon: "☕" }, { uid: "u3", who: "보리", icon: "🌼" }], came: [{ name: "모래" }, { name: "파도" }, { name: "구름" }], ...extra });

test("사용자 편지 꼴: 글 13줄 → 타일 8개, 큰 글자는 짧게, 맨 위는 「💌 1시간 26분」", () => {
  const L = T.awayLetterOf(sample(), ctx());
  assert.equal(L.title, "💌 1시간 26분"); assert.equal(L.sub, "");
  assert.deepEqual(L.tiles.map(t => t.key), ["waiter", "money", "plot", "boat", "gift", "wish:u2", "wish:u3", "story"]);
  assert.equal(L.more.length, 0);
  for (const t of L.tiles) { assert.ok(len(t.big) <= 6, `${t.key} 큰 글자 ${t.big}`); assert.ok(len(t.small) <= 6, `${t.key} 작은 글자 ${t.small}`); assert.ok(t.label, "읽기 프로그램용 문장"); }
  const by = k => L.tiles.find(t => t.key === k);
  assert.deepEqual([by("money").icon, by("money").big, by("money").small], ["🪙", "+49", "금고"]);
  assert.deepEqual([by("plot").big, by("plot").go], ["×6", { x: 3, z: 4 }]);
  assert.equal(by("boat").big, "🐦🐦🐦"); assert.deepEqual(by("boat").go, { x: 20, z: 21 });
  assert.deepEqual([by("gift").big, by("gift").small, by("gift").go], ["바다 유리", "문 앞", { x: 10, z: 11 }]);
  assert.deepEqual(by("story").go, { app: "story" }); assert.deepEqual(by("money").go, { app: "bank" });
});

test("갈매미가 하는 말은 얼굴 + 이름표 + 💭그림 하나 · 기다리는 갈매미의 소원은 한 번만", () => {
  const L = T.awayLetterOf(sample(), ctx()), w = L.tiles[0];
  assert.deepEqual(w.gull, { face: "🐦", name: "부표", bubble: "💭🍞", badge: "🔨" }); assert.deepEqual(w.go, { u: "u1" });
  assert.equal(L.tiles.filter(t => t.go?.u === "u1").length, 1, "부표 소원 타일은 따로 안 만듦");
  const d = L.tiles.find(t => t.key === "wish:u2"); assert.deepEqual(d.gull, { face: "🐦", name: "도도", bubble: "💭☕", badge: "🎣" }); assert.deepEqual(d.go, { u: "u2" });
  const built = T.awayTiles({ ...sample(), waiter: { id: "u3", who: "보리", say: "작은 집 다 지었어! 보러 와 ♪" } }, ctx({ wishes: [] }));
  assert.equal(built[0].gull.bubble, "🔨");
  const hi = T.awayTiles({ ...sample(), waiter: { id: "u3", who: "보리", say: "어서 와! 기다렸어" } }, ctx({ wishes: [] }));
  assert.equal(hi[0].gull.bubble, "♥");
  // 얼굴은 늘 🐦: 밭 🌾·물고기 🎣·공사 🔨 타일 그림과 겹치지 않게(직업은 배지로만)
  const plain = new Set(L.tiles.filter(t => !t.gull).map(t => t.icon));
  for (const t of L.tiles.filter(t => t.gull)) { assert.equal(t.icon, "🐦"); assert.ok(!plain.has(t.gull.face)); }
});

test("📮 우체국이 없으면 소원은 자물쇠 타일 하나 · 기다리는 갈매미는 그대로", () => {
  const t = T.awayTiles(sample(), ctx({ post: false }));
  assert.equal(t[0].key, "waiter"); assert.ok(!t.some(x => x.key.startsWith("wish:")));
  const p = t.find(x => x.key === "post"); assert.deepEqual([p.icon, p.big, p.small, p.go], ["📮", "🔒", "💭×2", null]);
  assert.ok(!T.awayTiles(sample(), ctx({ post: false, wishes: [{ uid: "u1", who: "부표", icon: "🍞" }] })).some(x => x.key === "post"), "기다리는 갈매미 소원뿐이면 자물쇠 없음");
  assert.ok(!T.awayTiles(sample(), ctx()).some(x => x.key === "post"), "우체국이 있으면(기본) 소원 타일");
});

test("선물 여럿이면 첫 물건 그림 + ×N, 읽기 문장은 같은 이름을 묶음 · 큰 돈·큰 품삯도 6자 안", () => {
  const g = T.awayTiles({ ms: H, catches: [], gifts: [{ k: "icicle", name: "고드름" }, { k: "icicle", name: "고드름" }, { k: "goby", name: "웅덩이 망둥어" }] }, {})[0];
  assert.deepEqual([g.icon, g.big, g.small], ["🧊", "×3", "문 앞"]); assert.equal(g.label, "선물: 고드름 2개, 웅덩이 망둥어");
  assert.equal(T.awayTiles({ ms: H, catches: [], gifts: [{ name: "모르는 것" }] }, {})[0].icon, "🎁");
  const m = T.awayTiles({ ms: H, catches: [], money: { tax: 12345, wages: 340 } }, {})[0];
  assert.deepEqual([m.big, m.small], ["+1.2만", "🔨−340"]);
  for (const [tax, wages] of [[99999, 99999], [5, 123456], [0, 70000]]) { const x = T.awayTiles({ ms: H, catches: [], money: { tax, wages } }, {})[0];
    assert.ok(len(x.big) <= 6 && len(x.small) <= 6, `${x.big} / ${x.small}`); }
  assert.equal(T.coin(123456), "12만"); assert.equal(T.coin(10000), "1만"); assert.equal(T.coin(9999), "9999");
});

test("많으면 앞 7개 + 「+N」 · 차례는 기다림·떠남 먼저", () => {
  const r = { ...sample(), worry: [{ name: "도도" }], left: [{ name: "솜이", text: "솜이가 떠났어요" }], buildStop: true, built: [{ id: 5, name: "작은 집", done: true, from: 40, to: 100 }],
    catches: [{ who: "도도", fish: { name: "고등어", rarity: "rare" } }], missed: ["보리", "도도"] };
  const all = T.awayTiles(r, ctx({ left: [{ g: { name: "모래" } }], mail: { name: "파도" } }));
  assert.deepEqual(all.slice(0, 4).map(t => t.key), ["waiter", "worry", "left", "money"]);
  assert.ok(all.length > T.TILE_CAP);
  const L = T.awayLetterOf(r, ctx({ left: [{ g: { name: "모래" } }], mail: { name: "파도" } }));
  assert.equal(L.tiles.length, T.TILE_CAP - 1); assert.equal(L.tiles.length + L.more.length, all.length);
  assert.deepEqual(all.find(t => t.key === "worry").go, { u: "u2" }); assert.deepEqual(all.find(t => t.key === "built").go, { b: 5 });
  assert.equal(all.find(t => t.key === "built").small, "완성!"); assert.equal(all.find(t => t.key === "fish").small, "귀한 것!");
  assert.deepEqual(all.find(t => t.key === "stop").go, { app: "bank" }); assert.deepEqual(all.find(t => t.key === "mail").go, { thread: "news" });
  for (const t of all) { assert.ok(len(t.big) <= 6 && len(t.small) <= 6, `${t.key}: ${t.big} / ${t.small}`); }
});

test("돈: 품삯만 나갔으면 −, 둘 다면 작은 줄에 품삯 · 선물이 주머니면 배낭 · 아무 일 없으면 「조용」 · 8시간 넘으면 ⏳", () => {
  const m = T.awayTiles({ ms: H, hours: 1, catches: [], money: { wages: 12 } }, {});
  assert.deepEqual([m[0].big, m[0].small], ["−12", "품삯"]);
  const b = T.awayTiles({ ms: H, hours: 1, catches: [], money: { tax: 30, wages: 12 } }, {});
  assert.deepEqual([b[0].big, b[0].small], ["+30", "🔨−12"]);
  const p = T.awayTiles({ ms: H, hours: 1, catches: [], gifts: [{ name: "도토리", pocket: true }, { name: "조개", pocket: true }] }, {});
  assert.deepEqual([p[0].big, p[0].small, p[0].go], ["×2", "주머니", { app: "bag" }]);
  const q = T.awayLetterOf({ ms: 20 * H, hours: 8, catches: [] }, {});
  assert.deepEqual(q.tiles.map(t => [t.key, t.go]), [["calm", null]]); assert.match(q.sub, /⏳ 8시간/);
  assert.equal(T.awayTiles(null).length, 1, "보고가 없어도 깨지지 않음");
});

test("실제 applyAway 결과 + awayCtxOf: 타일이 나오고 가는 곳이 월드에 있는 것", () => {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.setSeason("autumn");
  const r = w.applyAway(5 * H, seededRandom(5), NOON); assert.ok(r);
  const c = T.awayCtxOf(w, { jobIcon: () => "🔨" }), L = T.awayLetterOf(r, c);
  assert.ok(L.tiles.length >= 1 && L.tiles.length <= T.TILE_CAP);
  for (const t of L.tiles) if (t.go?.u != null) assert.ok(w.units.some(u => u.unitId === t.go.u));
  assert.deepEqual(c.at.door, w.doorSpot()); assert.equal(c.badgeOf(w.units[0].unitId), "🔨"); assert.equal(c.uidOf(w.units[0].name), w.units[0].unitId);
  if (r.gifts.some(g => !g.pocket)) assert.deepEqual(L.tiles.find(t => t.key === "gift").go, w.doorSpot());
});
