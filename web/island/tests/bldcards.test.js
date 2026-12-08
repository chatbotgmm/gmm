// 역할이 없던 시설 카드(ui/bldView.js PLAIN_KIND): 저장고 · 카페 · 우체국 · 시장 · 낚시터 · 수족관 · 다리·선착장·계단
//  + 저장고 오늘 기록(world/granary.js): 맡김·사 먹음·나눠 받음 — 저장·불러오기, 날이 바뀌면 0부터
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS } from "../src/data/catalog.js";
import * as E from "../src/world/economy.js";
import * as GR from "../src/world/granary.js";
import { NEWS_DAY_SECS, newsDay } from "../src/world/news.js";
import * as V from "../src/ui/bldView.js";

const fresh = () => { const w = World.create(7, seededRandom(3), { wild: true }); w.summon(); return w; };
const placeNear = (w, defId, x0, z0, hits = 1e9) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, hits); if (q.ok) return q.building; } return null; };
const text = c => [c.title, c.sub, ...c.parts].join("\n");
const clean = c => { const t = text(c); assert.ok(!/undefined|NaN|\[object|null/.test(t), t); };
/** 사람이 읽는 글만(태그·속성 빼고): 가운뎃점·괄호 없음 */
const words = c => [c.title, c.sub, ...c.parts].join("\n").replace(/<[^>]*>/g, " ");
const plain = c => { const t = words(c); assert.ok(!/[·()]/.test(t), `가운뎃점·괄호 없음: ${t}`); };

test("다 지은 메뉴 건물은 장식과 풍차만 빼고 모두 카드 종류가 있음", () => {
  const w = { isDone: () => true }, miss = [];
  for (const d of Object.values(BUILDINGS)) { if (d.menu === false || d.deco || d.power) continue; if (!V.bldKindOf({ defId: d.id }, w)) miss.push(d.id); }
  assert.deepEqual(miss, []);
  for (const id of ["storehouse", "cafe", "post", "market", "dock", "aquarium", "bridge", "pier", "stairs"]) assert.ok(V.PLAIN_CARD[V.bldKindOf({ defId: id }, w)], id);
  assert.equal(V.bldKindOf({ defId: "bench" }, w), null); assert.equal(V.bldKindOf({ defId: "windmill" }, w), null);
  assert.equal(V.bldKindOf({ defId: "storehouse" }, { isDone: () => false }), "site");
});

test("저장고 오늘 기록: 맡김·사 먹음·나눠 받음을 세고, 저장했다 불러와도 남고, 날이 바뀌면 0부터", () => {
  const w = fresh(), u = w.units[0], sh = placeNear(w, "storehouse", u.x, u.z); assert.ok(sh);
  w.monOn = () => false;
  u.job = "farmer"; u.inv.food = 10; u.inv.fish = 0;
  const sold = w.stockFood(u); assert.ok(sold > 0);
  u.coins = 100; assert.equal(w.takeFood(u), "buy");
  u.coins = 0; u.full = 10; assert.equal(w.takeFood(u), "free");
  const d = newsDay(w.time); assert.deepEqual(GR.granaryToday(w.granaryLog, d), { stock: sold, buy: 1, free: 1 });
  const w2 = World.fromJSON(JSON.parse(JSON.stringify(w.serialize())), seededRandom(1));
  assert.deepEqual(GR.granaryToday(w2.granaryLog, newsDay(w2.time)), { stock: sold, buy: 1, free: 1 });
  w2.time += NEWS_DAY_SECS; assert.deepEqual(GR.granaryToday(w2.granaryLog, newsDay(w2.time)), { stock: 0, buy: 0, free: 0 }, "다음 날 보기는 0");
  const u2 = w2.units[0]; u2.coins = 100; w2.takeFood(u2);
  assert.deepEqual(GR.granaryToday(w2.granaryLog, newsDay(w2.time)), { stock: 0, buy: 1, free: 0 }, "다음 날 첫 기록은 0에서 다시");
  assert.deepEqual(GR.granaryLogFromSave(undefined), { day: 0, stock: 0, buy: 0, free: 0 }, "예전 저장");
});

test("저장고 카드: 음식 n / 80 크게 · 역할 한 줄 · 오늘 기록 · 버틸 수 있는 날은 실제 배고픔 상수로 셈", () => {
  const w = fresh(), u = w.units[0], sh = placeNear(w, "storehouse", u.x, u.z);
  w.granary = 40; const c = V.storeCardOf(sh, w); clean(c); plain(c);
  assert.match(c.parts[0], /40 \/ 80/); assert.ok(!text(c).includes(GR.GRANARY_ROLE), "역할 문단은 부제와 겹쳐 뺌(가독성 B)"); assert.equal(c.sub, "", "부제와 머리 문장 가운데 하나만");
  assert.doesNotMatch(c.parts[1], /오늘 맡긴 음식|오늘 사 먹음|오늘 나눠 받음/, "0인 줄은 숨김");
  const per = 0.25 * 600 * 1.25 * (w.hungerScale ?? 1) / E.FOOD_FULL; assert.ok(Math.abs(GR.winterMealsPerDay(w) - per) < 1e-9);
  const days = Math.floor(40 / (w.units.length * per) * 10) / 10; assert.equal(GR.winterDaysOf(w), days);
  assert.match(c.parts[1], new RegExp(`겨울에 버티는 날</span><b class="row-v">${days}일</b>`));
  w.granaryLog = { day: newsDay(w.time), stock: 2, buy: 1, free: 0 };
  const c2 = V.storeCardOf(sh, w); assert.match(c2.parts[1], /오늘 맡긴 음식<\/span><b class="row-v">2개/); assert.match(c2.parts[1], /오늘 사 먹음<\/span><b class="row-v">1번/); assert.doesNotMatch(c2.parts[1], /나눠 받음/);
  w.granary = 0; assert.match(V.storeCardOf(sh, w).parts[0], /비었어요/);
  assert.equal(GR.winterDaysOf({ units: [], granary: 5 }), null);
});

test("카페·우체국·시장·낚시터·수족관·길 카드: 글이 깨끗하고 실제 숫자만", () => {
  const w = fresh(), u = w.units[0];
  const cafe = placeNear(w, "cafe", u.x, u.z); u.insideBuildingId = cafe.id;
  let c = V.cafeCardOf(cafe, w); clean(c); plain(c); assert.match(c.parts[0], /1마리/); assert.match(c.parts[0], new RegExp(u.name));
  const post = placeNear(w, "post", u.x, u.z); w.wishDone = 4;
  c = V.postCardOf(post, w); clean(c); plain(c); assert.match(c.parts[0], new RegExp(`${w.wishes.length}개`)); assert.match(c.parts[0], /이룬 소원 4개/); assert.match(text(c), /data-app="wish"/);
  const mk = placeNear(w, "market", u.x, u.z);
  c = V.marketCardOf(mk, w); clean(c); plain(c); assert.match(c.parts[0], /오늘 산 재료/); assert.match(c.parts[0], /0개/); assert.match(text(c), /data-app="market"/);
  assert.match(text(c), /시장 당번 없음/); assert.match(text(c), /data-act="keeper"/); assert.doesNotMatch(text(c), /상인|다듬/);
  const aq = placeNear(w, "aquarium", u.x, u.z);
  c = V.aquariumCardOf(aq, w); clean(c); plain(c); assert.match(c.parts[0], /0 \/ \d+/); assert.match(text(c), /data-app="dex"/);
  for (const id of ["bridge", "pier", "stairs"]) { const b = { defId: id }, k = V.pathCardOf(b, w); clean(k); plain(k); assert.ok(k.parts[0].length > 20, id); }
});

test("낚시터 카드: 자리를 맡은 어부 이름과 따라가기 · 폭풍이면 못 낚는다고", () => {
  const w = fresh(), u = w.units[0];
  const s = { x: 0, z: 0, dir: [1, 0], claimed: null, dock: "d1" }; w.spots.push(s); const dock = { id: "d1", defId: "dock" };
  let c = V.dockCardOf(dock, w); clean(c); plain(c); assert.match(c.parts[0], /비었어요/);
  s.claimed = u.unitId; u.fishing = { x: 0, z: 0 }; c = V.dockCardOf(dock, w); clean(c);
  assert.match(c.parts[0], new RegExp(u.name)); assert.match(c.parts[0], /낚는 중/); assert.match(c.parts[1], /data-act="follow"/);
  w.weather.kind = "storm"; assert.match(V.dockCardOf(dock, w).parts[1], /폭풍/);
});
