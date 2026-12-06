// 호감도 관리(bond.js · World): 좋아하지 않는 선물은 정이 깎이고, 오래 못 챙기면 정이 조금씩 옅어짐 — 순수 계산 · 월드 · 저장 · 선물 판 글(three.js 없이)
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as B from "../src/world/bond.js";
import * as ST from "../src/world/story.js";
import * as N from "../src/world/news.js";
import { giftPickHtml, gullPills, GIFT_TAG } from "../src/ui/gullView.js";
import { dreamTalk } from "../src/world/dreams.js";
import * as EV from "../src/world/evolve.js";

const H = 3600_000, D = 24 * H, T0 = 1_800_000_000_000;
/** 이름 = 모습인 시험 마을(황금: 반짝이는 것 ♥ · 그림자: 편지·차가운 것 ♥, 반짝이는 것 싫어함 · 불씨: 차가운 것·조개 싫어함) */
const village = (now = T0) => { const w = World.create(7, seededRandom(33)); let t = now; w.realNow = () => t; w.setDay("2026-11-28"); return { w, at: v => { t = v; }, now: () => t }; };
const named = (w, n) => w.units.find(u => u.name === n);

test("선물 반응(순수): 좋아함만 오르고 보통 -1 · 꺼림 -3 · 도장 배수는 오를 때만 · 왕관 쿠키는 누구나 · 목도리는 조금 오름", () => {
  assert.deepEqual(B.giftReaction("황금", "pearl"), { tier: 2, say: "최고야!", bond: 4, fun: 15, care: true });
  assert.deepEqual(B.giftReaction("기본", "pearl"), { tier: 1, say: "그냥 그래…", bond: -1, fun: 0, care: false });
  assert.deepEqual(B.giftReaction("그림자", "pearl"), { tier: 0, say: "음… 별로야", bond: -3, fun: -4, care: false });
  assert.equal(B.giftReaction("그림자", "goldLetter").bond, 4 * B.STAMP_GIFT_BOND, "좋아하는 도장 선물은 두 배");
  assert.equal(B.giftReaction("황금", "goldLetter").bond, -1, "취향이 아닌 도장 선물은 보통 그대로(두 배로 깎지 않음)");
  assert.equal(B.giftReaction("불씨", "snowGlobe").bond, -3, "꺼리는 도장 선물도 -3(두 배로 깎지 않음)");
  for (const f of ["기본", "그림자", "불씨", "미니"]) assert.deepEqual(B.giftReaction(f, "crownCookie"), { tier: 2, say: "최고야!", bond: 8, fun: 15, care: true }, `${f}: 왕관 쿠키는 누구나 좋아함`);
  for (const f of ["기본", "그림자", "불씨"]) assert.deepEqual(B.giftReaction(f, "knitScarf"), { tier: 1, say: "따뜻해, 고마워!", bond: 2, fun: 8, care: true }, `${f}: 목도리는 쓸모 있는 옷`);
  assert.equal(B.giftReaction("황금", "chair"), null, "가구는 선물이 아님");
  for (const t of B.GIFT_TIERS) assert.ok(!/[()·]/.test(t.say), `말풍선에 괄호·가운뎃점 없음: ${t.say}`);
  assert.ok(!/[()·]/.test(B.WARM_GIFT.say)); assert.ok(Object.values(B.GIFT_CAT_NAME).every(n => !n.includes("·")), "갈래 이름에 가운뎃점 없음");
});

test("옅어지기(순수): 돌본 뒤 60시간 지나면 1, 그 뒤 하루마다 1 · 한 번에 따라잡는 건 3까지 · 0 아래로는 안 감 · 시계가 없거나 뒤로 가도 안전", () => {
  const u = { bond: 10, careAt: T0, fadeN: 0 };
  assert.equal(B.fadeBond(u, T0 + 59 * H), 0); assert.equal(u.bond, 10, "60시간 안은 그대로(이틀에 한 번 들르면 12시간 안쪽으로 늦어도 안 줄어듦)");
  assert.equal(B.fadeBond(u, T0 + 60 * H), 1); assert.equal(u.bond, 9); assert.equal(u.fadeN, 1); assert.equal(B.missesYou(u), true);
  assert.equal(B.fadeBond(u, T0 + 83 * H), 0, "다음 하루가 차기 전엔 그대로"); assert.equal(B.fadeBond(u, T0 + 84 * H), 1); assert.equal(u.bond, 8);
  B.careBond(u, T0 + 85 * H); assert.equal(u.fadeN, 0); assert.equal(B.missesYou(u), false, "쓰다듬으면 멈춤"); assert.equal(B.fadeBond(u, T0 + 85 * H + 59 * H), 0);
  // 2주 만에 돌아옴: 3만 줄고 나머지는 없던 일(fadeN이 따라잡음) → 그다음부터는 하루 1
  const v = { bond: 30, careAt: T0, fadeN: 0 }, due14 = Math.floor((14 * D - 60 * H) / D) + 1;
  assert.equal(B.fadeDue(v, T0 + 14 * D), due14); assert.equal(due14, 12, "14일 = 60시간 뒤 첫 번 + 하루마다 = 12번 몫");
  assert.equal(B.fadeBond(v, T0 + 14 * D), B.FADE_CATCHUP_MAX); assert.equal(v.bond, 27); assert.equal(v.fadeN, 12);
  assert.equal(B.fadeBond(v, T0 + 15 * D), 1); assert.equal(v.bond, 26);
  // 0 아래로는 안 감 · 정이 없으면 보고 싶어하는 표시도 없음
  const z = { bond: 1, careAt: T0 }; assert.equal(B.fadeBond(z, T0 + 6 * D), 1); assert.equal(z.bond, 0); assert.equal(B.missesYou(z), false);
  // 예전 저장·새 갈매미(careAt 없음): 처음 볼 때 시계를 시작 → 갑자기 안 줄어듦
  const old = { bond: 20 }; assert.equal(B.fadeBond(old, T0), 0); assert.equal(old.careAt, T0); assert.equal(old.fadeN, 0); assert.equal(old.bond, 20);
  // 시계가 날 경계에서 조금 흔들림(앞 → 뒤 → 앞): 같은 날 몫을 두 번 깎지 않음
  const j = { bond: 10, careAt: T0, fadeN: 0 }; assert.equal(B.fadeBond(j, T0 + 60 * H + 1000), 1); assert.equal(B.fadeBond(j, T0 + 60 * H - 1000), 0); assert.equal(j.fadeN, 1);
  assert.equal(B.fadeBond(j, T0 + 60 * H + 1000), 0, "흔들려 돌아와도 다시 안 깎임"); assert.equal(j.bond, 9); assert.equal(B.fadeBond(j, T0 + 84 * H), 1, "다음 하루는 그대로");
  // 시계가 하루 넘게 뒤로(시계를 고침): fadeN을 지금에 맞추고 정은 안 돌려줌 · 다시 앞으로 가면 다시 셈(시계를 돌려도 이득 없음)
  const c = { bond: 10, careAt: T0, fadeN: 2 }; assert.equal(B.fadeBond(c, T0 + 30 * H), 0); assert.equal(c.fadeN, 0); assert.equal(c.bond, 10);
  assert.equal(B.fadeBond(c, T0 + 84 * H), 2); assert.equal(c.bond, 8);
  // 돌본 시각이 하루 넘게 미래(시계를 잘못 맞췄다 고침): 지금부터 다시 셈 — 몇 년씩 안 옅어지지 않게
  const f = { bond: 10, careAt: T0 + 400 * D }; assert.equal(B.fadeBond(f, T0), 0); assert.equal(f.careAt, T0); assert.equal(B.fadeBond(f, T0 + 60 * H), 1);
  // 결정적: 같은 입력이면 같은 결과(난수 없음)
  const a = { bond: 33, careAt: T0 }, b = { bond: 33, careAt: T0 }; for (const t of [T0 + 3 * D, T0 + 9 * D, T0 + 9.5 * D]) assert.equal(B.fadeBond(a, t), B.fadeBond(b, t)); assert.deepEqual(a, b);
  assert.equal(B.fadeBond(null, T0), 0); assert.equal(B.fadeBond({ bond: 5 }, NaN), 0);
});

test("월드 선물: 좋아함은 오르고 돌봄 · 보통·꺼림은 줄고 돌봄 아님 · 반응은 알게 된 취향으로 · 알림 글에 정이 간 쪽", () => {
  const { w, at } = village(), gold = named(w, "황금"), shadow = named(w, "그림자"), ev = [];
  w.on("gift", e => ev.push(N.newsFor("gift", e, w).text));
  Object.assign(w.items, { pearl: 3, shell: 2, crownCookie: 1 }); gold.bond = 10; shadow.bond = 10; gold.careAt = shadow.careAt = T0 - 50 * H;
  at(T0); let r = w.giveGift(gold, "pearl"); assert.equal(r.delta, 4); assert.equal(gold.bond, 14); assert.equal(gold.careAt, T0, "좋아하는 선물은 돌봄"); assert.deepEqual(gold.taste, { shiny: 2 });
  r = w.giveGift(gold, "shell"); assert.equal(r.tier, 1); assert.equal(r.delta, -1); assert.equal(gold.bond, 13); assert.equal(B.bondStage(gold.bond), 1, "14 → 13: 정든 사이에서 아는 사이로");
  assert.equal(gold.bondGifts, 2, "답례는 그대로(줄어도 안 빼앗음)"); assert.equal(gold.taste.sea, 1);
  r = w.giveGift(shadow, "pearl"); assert.equal(r.tier, 0); assert.equal(r.delta, -3); assert.equal(shadow.bond, 7); assert.equal(shadow.careAt, T0 - 50 * H, "꺼리는 선물은 돌봄이 아님");
  assert.equal(shadow.needs.fun >= 0, true);
  assert.match(ev[0], /"최고야!" 정이 들었어요$/); assert.match(ev[1], /"그냥 그래…" 하트가 하나 줄었어요$/); assert.match(ev[2], /"음… 별로야" 정이 조금 줄었어요$/);
  for (const t of ev) assert.ok(!/[()]/.test(t), "알림 글에 괄호 없음");
  // 줄었다가 다시 닿음: 답례 없이 bondBack 한 번
  const back = [], stages = []; w.on("bondBack", e => back.push([e.u.name, e.stage])); w.on("bondStage", e => stages.push(e.stage)); const bag = JSON.stringify(w.items);
  r = w.giveGift(gold, "crownCookie"); assert.equal(gold.bond, 21); assert.deepEqual(r.thanks, []); assert.deepEqual(stages, []); assert.deepEqual(back, [["황금", 2]]);
  assert.equal(JSON.stringify({ ...JSON.parse(bag), crownCookie: 0 }), JSON.stringify(w.items), "답례 물건이 또 들어오지 않음");
});

test("월드 옅어지기: 켜 둔 동안 10초마다 따라잡고, 하트가 줄면 알림 하나 · 보고 싶은 말풍선은 5분에 한 번 · 별·이야기·답례는 그대로", () => {
  const { w, at } = village(), gold = named(w, "황금"), ev = [], miss = [];
  w.on("bondFade", e => ev.push(e.drop.map(x => [x.u.name, x.from, x.to]))); w.on("missYou", e => miss.push(e.u.name));
  for (const u of w.units) { u.insideBuildingId = null; u.bond = 0; u.careAt = null; }
  w.update(0.01); assert.ok(w.units.every(u => u.careAt === T0), "처음 볼 때 시계 시작");
  gold.bond = 14.5; gold.bondGifts = 2; gold.state = "Idle";
  at(T0 + 60 * H); w.update(0.01); assert.equal(gold.bond, 13.5); assert.deepEqual(ev, [[["황금", 2, 1]]]); assert.equal(gold.bondGifts, 2);
  at(T0 + 60 * H + 5000); w.update(0.01); assert.equal(gold.bond, 13.5, "10초 안에는 다시 안 봄");
  const said = miss.length; at(T0 + 60 * H + 4 * 60_000); w.update(0.01); assert.equal(miss.length, said, "5분 안에는 말풍선 한 번");
  at(T0 + 60 * H + 6 * 60_000); w.update(0.01); assert.equal(miss.length, said + 1); assert.equal(miss.at(-1), "황금"); assert.ok(B.MISS_SAYS.includes(gold.emoteText));
  // 난수를 안 씀: 같은 두 마을에서 옅어지기를 따라잡아도 마을 난수 순서가 같음
  const a = village(), b = village(); a.w.fadeAll(T0); b.w.fadeAll(T0); a.w.fadeAll(T0 + 20 * D);
  assert.equal(JSON.stringify([a.w.rnd(), a.w.wrnd()]), JSON.stringify([b.w.rnd(), b.w.wrnd()]));
});

test("다녀온 사이: 오래 비우면 한 번에 3까지만 줄고 편지에 한 줄 · 예전 저장(돌본 시각 없음)은 처음 열어도 안 줄어듦", () => {
  const { w, at } = village(); const gold = named(w, "황금"), shadow = named(w, "그림자");
  w.update(0.01); gold.bond = 30; shadow.bond = 12; gold.bondGifts = 3; shadow.bondGifts = 1;
  const j = JSON.parse(JSON.stringify(w.serialize(T0))); assert.equal(j.units.find(u => u.name === "황금").careAt, T0);
  // 2주 뒤에 열기
  const w2 = World.fromJSON(JSON.parse(JSON.stringify(j)), seededRandom(1)); w2.realNow = () => T0 + 14 * D;
  const r = w2.applyAway(14 * D, seededRandom(5), new Date(T0 + 14 * D)); const g2 = named(w2, "황금"), s2 = named(w2, "그림자");
  assert.equal(g2.bond, 27, "30 → 27(♥♥♥ → ♥♥, 2주 만이어도 3만)"); assert.equal(s2.bond, 9); assert.equal(g2.bondGifts, 3, "답례 수는 그대로 → 다시 28에 닿아도 답례를 또 주지 않음");
  assert.ok(r.missed.includes("황금") && r.missed.includes("그림자"));
  const L = N.awayLetter(r); assert.ok(L.lines.some(l => /보고 싶었대요/.test(l)), L.lines.join("\n")); assert.ok(L.lines.every(l => !/[()]/.test(l.replace(/^·.*$/, ""))));
  // 예전 저장: careAt·fadeN·taste가 없음 → 처음 열 때 시계 시작, 안 줄어듦, 편지 줄 없음
  const old = JSON.parse(JSON.stringify(j)); for (const u of old.units) { delete u.careAt; delete u.fadeN; delete u.taste; }
  const w3 = World.fromJSON(old, seededRandom(1)); w3.realNow = () => T0 + 30 * D; const g3 = named(w3, "황금");
  assert.equal(g3.careAt, null); assert.equal(g3.fadeN, 0); assert.deepEqual(g3.taste, {});
  const r3 = w3.applyAway(30 * D, seededRandom(5), new Date(T0 + 30 * D)); assert.equal(g3.bond, 30); assert.deepEqual(r3.missed, []); assert.equal(g3.careAt, T0 + 30 * D);
  assert.ok(!N.awayLetter(r3).lines.some(l => /보고 싶었대요/.test(l)));
});

test("저장 왕복: 돌본 시각·옅어진 번 수·알게 된 취향이 이어지고, 이상한 값은 버림", () => {
  const { w } = village(); const u = w.units[0]; u.careAt = T0 - 3 * D; u.fadeN = 2; u.taste = { sea: 2, ice: 0 };
  const j = JSON.parse(JSON.stringify(w.serialize(T0))), w2 = World.fromJSON(j, seededRandom(1)), u2 = w2.units[0];
  assert.equal(u2.careAt, u.careAt); assert.equal(u2.fadeN, 2); assert.deepEqual(u2.taste, { sea: 2, ice: 0 });
  const other = w.units[1]; other.careAt = null; other.fadeN = 0; other.taste = {};
  const k = w.serialize(T0).units[1]; assert.equal("careAt" in k || "fadeN" in k || "taste" in k, false, "없으면 저장하지 않음(저장이 커지지 않게)");
  j.units[0].careAt = "이상"; j.units[0].fadeN = -4; j.units[0].taste = { sea: 7, best: 2, nope: 1, ice: 1 };
  const u3 = World.fromJSON(j, seededRandom(1)).units[0]; assert.equal(u3.careAt, null); assert.equal(u3.fadeN, 0); assert.deepEqual(u3.taste, { ice: 1 });
});

test("한 번 닿은 것은 되돌리지 않음: 이야기 조각(retroActs)·빠른 변신·선물 판 취향은 닿아 본 단계(bondReached)로", () => {
  assert.equal(B.bondReached({ bond: 20, bondGifts: 3 }), 3); assert.equal(B.bondReached({ bond: 30, bondGifts: 0 }), 3); assert.equal(B.bondReached({ bond: 2, bondGifts: 9 }), 3); assert.equal(B.bondReached(null), 0);
  const s = ST.newStory(); s.chapter = 2;
  const acts = ST.retroActs(s, { units: [{ name: "황금", bond: 20, bondGifts: 3 }] }).map(a => a.grant);
  assert.ok(acts.includes("c2_secret1"), "♥♥♥에 닿았던 갈매미는 정이 옅어진 뒤 장이 열려도 첫째 비밀을 털어놓음"); assert.ok(acts.includes("c1_tale"));
  // 둘째 비밀(쓰다듬기)은 힌트 그대로 지금 ♥♥♥인 갈매미
  const s3 = ST.newStory(); s3.chapter = 3; s3.chDay[3] = 1;
  assert.deepEqual(ST.storyOnEvent(s3, "pet", { u: { name: "황금", bond: 27, bondGifts: 3 } }, { units: [] }, 5), []);
  assert.deepEqual(ST.storyOnEvent(s3, "pet", { u: { name: "황금", bond: 28, bondGifts: 3 } }, { units: [] }, 5).map(a => a.grant), ["c3_secret2"]);
  // 빠른 변신: 아는 사이에 닿았던 갈매미는 정이 옅어져도 빠른 길(3일 + 카운터 EVO_MIN_GROWTH)
  const { w } = village(); for (const o of w.units) o.disp = null;
  const e = w.addGullOfForm("기본", { disp: "sea" }), day = e.bornDay + EV.EVO_MIN_DAYS; e.growth = { sea: EV.EVO_MIN_GROWTH }; e.bond = 1;
  e.bondGifts = 0; assert.deepEqual(w.evoJudge(day), [], "아는 사이에 닿은 적 없으면 늦은 길");
  e.bondGifts = 1; assert.deepEqual(w.evoJudge(day), [e.unitId], "닿은 적 있으면 정이 1로 옅어져도 빠른 길");
  // 변신하면 알게 된 취향은 비움, 기본으로 남으면 정 +3(답례 규칙 그대로)
  const g = w.addGullOfForm("기본", { disp: "sea" }); g.taste = { sea: 2 }; g.bond = 3; const got = []; w.on("bondStage", e => got.push(e.stage));
  w.evolve(g, "기본"); assert.deepEqual(g.taste, {}); assert.equal(g.bond, 6); assert.deepEqual(got, [1], "기본으로 남아 정 +3으로 아는 사이 → 답례");
});

test("선물 판: 모르면 「잘 모르겠어요」 + 경고 한 줄, 건네 본 갈래·꿈에서 들은 것은 미리 알려 줌, 하트 하나에 닿으면 모두 · 좋아함 먼저 싫어함 마지막", () => {
  const { w } = village(); const shadow = named(w, "그림자"); shadow.bond = 0; shadow.bondGifts = 0; shadow.taste = {};
  Object.assign(w.items, { pearl: 1, shell: 1, postcard: 1, knitScarf: 1, crownCookie: 1 });
  const tags = h => [...h.matchAll(/data-gift="([^"]+)" data-x="([^"]+)">[^<]*<small>([^<]+)<\/small>/g)].map(m => [m[1], m[2], m[3]]);
  let h = giftPickHtml(shadow, w);
  assert.match(h, /❔ 취향 아직 몰라요/); assert.match(h, /💔 안 좋아하는 건 정 ↓/);
  assert.deepEqual(tags(h), [["crownCookie", "2", "좋아해요, 정 ×2"], ["knitScarf", "warm", GIFT_TAG.warm], ["pearl", "u", "잘 모르겠어요"], ["shell", "u", "잘 모르겠어요"], ["postcard", "u", "잘 모르겠어요"]]);
  w.giveGift(shadow, "pearl"); h = giftPickHtml(shadow, w); assert.equal(shadow.bond, 0); w.items.pearl = 1; h = giftPickHtml(shadow, w);
  assert.deepEqual(tags(h).at(-1), ["pearl", "0", "싫어해요"], "건네 본 갈래는 반응을 기억하고 맨 뒤로");
  shadow.bondGifts = 1; h = giftPickHtml(shadow, w);
  assert.match(h, /data-tone="ok">♥ 편지와 책갈피, 차가운 것</); assert.match(h, /👎 반짝이는 것</); assert.match(h, /💔 그 밖은 정 조금 ↓/);
  assert.deepEqual(tags(h).map(t => t[0] + ":" + t[2]), ["postcard:좋아해요", "crownCookie:좋아해요, 정 ×2", `knitScarf:${GIFT_TAG.warm}`, "shell:그냥 그래요", "pearl:싫어해요"], "같은 반응끼리는 주머니 순서");
  assert.ok(!/undefined|null/.test(h)); assert.ok(!/[()]/.test(h.replace(/<[^>]+>/g, "")), "판 글에 괄호 없음");
  // 꿈에서 들은 좋아하는 것도 앎(하트 전)
  const g = w.addGullOfForm("기본", { disp: "sea" }); g.bond = 0; g.bondGifts = 0; g.taste = {}; g.insideBuildingId = null;
  let liked = null; for (let n = 1; n < 12 && !liked; n += 2) liked = dreamTalk(w, g, n).like; assert.ok(liked, "둘째 방울은 좋아하는 것을 먼저");
  assert.deepEqual(g.taste, { sea: 2 }); assert.equal(B.giftKnown(g, "shell"), 2); assert.equal(B.giftKnown(g, "pearl"), null);
});

test("카드 알약: 정이 옅어지는 중이면 「보고 싶어해요」, 쓰다듬으면 사라짐", () => {
  const { w, at } = village(); const u = named(w, "황금"); u.insideBuildingId = null; u.state = "Idle"; u.needs.fun = 80; u.full = 80; u.sick = null; u.wageOwed = 0;
  u.bond = 10; u.careAt = T0 - 61 * H; u.fadeN = 0; w.fadeAll(T0);
  assert.equal(u.bond, 9); assert.ok(gullPills(u, w, 9).some(p => p.key === "miss" && p.text === "💭 보고 싶어해요"));
  at(T0 + 1000); u.petAt = 0; assert.equal(w.pet(u).ok, true); assert.ok(!gullPills(u, w, 9).some(p => p.key === "miss"));
});
