// 건설 확인창·갤러리 카드의 품삯·금고(ui/buildView.js, 순수 — DOM 없이 HTML 글만 봄). 값 없는 건설: 놓기는 금고와 상관없이 됨, 모자라면 경고만
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS } from "../src/data/catalog.js";
import { checkPlacement } from "../src/world/placement.js";
import { planInfo, bridgeInfo, planHtml, cardMeta, WAGE_WARN } from "../src/ui/buildView.js";

const fresh = () => { const w = World.create(7, seededRandom(3), { wild: true }); w.summon(); w.summon(); return w; };   // 목수(첫 갈매미) + 건축가(구제로 둘째) · 집 1채
const spotFor = (w, d) => { const c = w.center;
  for (let r = 4; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(c.x + 6 + Math.cos(a) * r), z = Math.floor(c.z + 9 + Math.sin(a) * r);
    if (checkPlacement(w.grid, BUILDINGS[d], x, z, 0, w.units).ok) return [x, z]; }
  return null; };

test("확인창: 금고 60에서 작은 집 → 값 없음, 품삯 줄과 금고 줄, 지을 수 있음", () => {
  const w = fresh(); w.bank.vault = 60; const [x, z] = spotFor(w, "house"), r = w.check("house", x, z, 0);
  assert.ok(r.ok, r.reason); assert.equal(r.fee, undefined, "설계비 없음"); assert.equal(r.bonus, 10, "예전 설계비만큼 웃돈");
  const info = planInfo(w, "house", r), wage = w.siteWageFor("house");
  assert.equal(wage, w.baseWagesLeft(3 * (BUILDINGS.house.work ?? 4)) + 10); assert.deepEqual([info.wage, info.vault, info.ok], [wage, 60, true]);
  const html = planHtml(info);
  assert.match(html, /^<div class="cf-main"><b>작은 집<\/b><\/div><div class="cf-rows">/, "제목 한 줄 + 숫자 줄(B+C)");
  assert.ok(html.includes(`<span>👷 품삯</span><i aria-hidden="true"></i><b>🪙${wage}</b>`)); assert.ok(html.includes(`<span>🏦 금고</span><i aria-hidden="true"></i><b>🪙60</b>`));
  assert.doesNotMatch(html, /착공 불가|설계비|·|\(/); assert.equal(info.short, wage > 60);
  assert.match(html, /재료 (<span class="cf-mat( short)?">[^<0-9]+\d+\/\d+<\/span> ?)+ 있음/, "재료는 「🪵4/56 있음」(드는 수 / 창고에 있는 수)");
  assert.match(html, /🔨 건축가/); assert.match(html, /다 지으면 🪙\d+에 팔려요/);
});

test("확인창: 금고가 모자라도 지을 수 있고, 짧은 경고 한 줄", () => {
  const w = fresh(); w.bank.vault = 5; const [x, z] = spotFor(w, "cottage"), r = w.check("cottage", x, z, 0);
  assert.equal(r.ok, true, r.reason); const info = planInfo(w, "cottage", r);
  assert.equal(info.short, true); const html = planHtml(info);
  assert.doesNotMatch(html, /착공 불가/); assert.ok(html.includes(`<div class="cf-warn">${WAGE_WARN}</div>`));
  w.bank.vault = 5000; assert.ok(!planHtml(planInfo(w, "cottage", r)).includes(WAGE_WARN), "금고가 넉넉하면 경고 없음");
  // 짓는 중 공사 품삯도 셈: 금고가 이번 공사만은 되지만 짓는 중 공사까지는 안 되면 경고
  const [hx, hz] = spotFor(w, "house"); assert.ok(w.placeBuilding("house", hx, hz, 0).ok);
  w.bank.vault = w.siteWageFor("cottage") + 1; assert.equal(planInfo(w, "cottage", r).short, true);
  const bad = planInfo(w, "house", { ok: false, reason: "물 위에는 지을 수 없어요" });
  assert.match(planHtml(bad), /착공 불가<\/b> 물 위에는 지을 수 없어요/, "자리 까닭은 그대로"); assert.ok(!planHtml(bad).includes(WAGE_WARN));
});

test("다리 줄: 칸마다 품삯, 금고와 상관없이 다 놓임", () => {
  const w = fresh(), per = w.siteWageFor("bridge"); assert.ok(per > 0);
  w.bank.vault = 0; let b = bridgeInfo(w, 5, 5);
  assert.deepEqual([b.n, b.wage, b.ok, b.short], [5, per * 5, true, true]); assert.match(planHtml(b), /🌉 다리 5칸/);
  w.bank.vault = 50; b = bridgeInfo(w, 0, 0); assert.equal(b.ok, false); assert.match(planHtml(b), /놓을 수 있는 물 칸이 없어요/);
});

test("갤러리 카드: 메뉴 건물 모두 품삯 = world.siteWageFor, 금고가 모자라면 short(주황 숫자)", () => {
  const w = fresh(), defs = Object.values(BUILDINGS).filter(d => d.menu !== false);
  assert.ok(defs.length >= 20);
  for (const d of defs) { const m = cardMeta(w, d); assert.equal(m.wage, w.siteWageFor(d.id), d.id); assert.ok(m.html.includes(`👷🪙${m.wage}`), d.id); assert.equal(m.short, w.wageShort(m.wage), d.id); assert.doesNotMatch(m.text, /·/, d.id); }
  w.bank.vault = 1; assert.equal(cardMeta(w, BUILDINGS.cottage).short, true); assert.match(cardMeta(w, BUILDINGS.cottage).html, /wage-short/);
  const old = World.create(7, seededRandom(3), {}); if (!old.economy) assert.doesNotMatch(cardMeta(old, BUILDINGS.house).html, /🪙/);
});
