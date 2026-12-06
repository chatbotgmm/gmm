// 💬 이야기(개편 R11, world/talk.js · World): 대사 수 · 글 규칙 · 진짜 상태로 채우기 · 하루 한 번 정 · 진짜 취향 단서 · 진짜 소문 · 저장(three.js 없이)
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as TK from "../src/world/talk.js";
import * as B from "../src/world/bond.js";
import { DISPS } from "../src/world/evolve.js";

const T0 = 1_800_000_000_000;
const village = () => { const w = World.create(7, seededRandom(33)); w.realNow = () => T0; w.setDay("2026-11-28"); return w; };
const allLines = () => [
  ...Object.values(TK.STAGE_LINES).flatMap(v => Object.values(v).flat()),
  ...Object.values(TK.SIT_LINES).flatMap(v => Object.values(v).flat()),
];

test("대사 수: 정 단계 × 성향 8 × 3 = 96, 상황 6 × 성향 8 × 2 = 96 · 성향 8가지 다 있음", () => {
  assert.equal(DISPS.length, 8);
  let st = 0; for (const d of DISPS) { assert.ok(TK.STAGE_LINES[d], d); for (const s of [0, 1, 2, 3]) { assert.ok(TK.STAGE_LINES[d][s]?.length >= 3, `${d} ${s}`); st += TK.STAGE_LINES[d][s].length; } }
  assert.ok(st >= 96, `단계 대사 ${st}`);
  let si = 0; for (const s of TK.SITUATIONS) for (const d of DISPS) { assert.ok(TK.SIT_LINES[s][d]?.length >= 2, `${s} ${d}`); si += TK.SIT_LINES[s][d].length; }
  assert.ok(si >= 96, `상황 대사 ${si}`);
  for (const d of DISPS) for (const t of [TK.CALL_HELLO, TK.BYE, TK.REPLY]) assert.ok(t[d], d);
});

test("글 규칙: 가운뎃점·괄호 없음 · 아는 자리표시만", () => {
  const known = new Set(["job", "friend", "home", "doing", "weather", "fest", "sick", "cat"]);
  const extra = [...Object.values(TK.CALL_HELLO), ...Object.values(TK.BYE), ...Object.values(TK.REPLY).flatMap(r => [r.like, r.ok]), ...Object.values(TK.CHOICE).map(c => c.label), ...Object.values(TK.CLUE_SAY), TK.CLUE_KNOWN, TK.RUMOR_NONE];
  for (const s of [...allLines(), ...extra]) { assert.ok(!/[()·]/.test(s), `금지 글자: ${s}`); for (const k of TK.tokensOf(s)) assert.ok(known.has(k.split(":")[0]), `${k} in ${s}`); }
});

test("채우기: 받침 따라 조사 · 값이 없으면 null(그 대사는 안 씀)", () => {
  assert.equal(TK.fill("{friend:이} 좋아", { friend: "바다" }), "바다가 좋아");
  assert.equal(TK.fill("{friend:이} 좋아", { friend: "구름빵" }), "구름빵이 좋아");
  assert.equal(TK.fill("{job} 하러 가", {}), null);
});

test("진짜 상태: 이름·일·단계가 실제 갈매미에서 · 열기 대사는 채워진 글만", () => {
  const w = village(), u = w.units[0];
  const c = TK.talkCtx(w, u, { day: w.petKey() });
  assert.equal(c.name, u.name); assert.equal(c.stage, B.bondStage(u.bond)); assert.equal(c.voice, TK.voiceOf(u));
  const ls = TK.openLines(c, 1); assert.ok(ls.length >= 1); for (const l of ls) assert.ok(typeof l.t === "string" && !l.t.includes("{"), l.t);
  u.bond = 40; const c2 = TK.talkCtx(w, u, { day: w.petKey() }); assert.equal(c2.stage, B.bondStage(40));
  const call = TK.openLines(TK.talkCtx(w, u, { mode: "call", day: w.petKey() }), 1); assert.ok(call.some(l => l.t === TK.CALL_HELLO[c.voice] || l.t.includes("여보세요") || l.nar), "전화는 여보세요로");
});

test("고르기 2~4개 · 대꾸는 하루 한 번만 정이 오름(좋아하는 쪽 0.5, 아니면 0.25) · 쓰다듬기 몫은 그대로", () => {
  const w = village(), u = w.units[1], c = TK.talkCtx(w, u, { day: w.petKey() });
  const ch = TK.choicesFor(c, w.talkFlags(u)); assert.ok(ch.length >= 2 && ch.length <= 4); assert.deepEqual(ch.map(x => x.id), ["warm", "play", "clue", "rumor"]);
  const liked = TK.LIKES_REPLY[c.voice], b0 = u.bond, left0 = B.petBondsLeft ? B.petBondsLeft(u, w.petKey()) : null;
  w.talkBegin(u); const r = w.talkReply(u, liked); assert.equal(r.bond, true); assert.equal(r.amt, TK.TALK_BOND_LIKED); assert.ok(Math.abs(u.bond - b0 - 0.5) < 1e-9);
  const r2 = w.talkReply(u, liked === "warm" ? "play" : "warm"); assert.equal(r2.bond, false); assert.ok(Math.abs(u.bond - b0 - 0.5) < 1e-9, "두 번째는 안 오름");
  if (left0 != null) assert.equal(B.petBondsLeft(u, w.petKey()), left0, "쓰다듬기 몫 그대로");
  const v = w.units[2], cv = TK.talkCtx(w, v, {}), other = TK.LIKES_REPLY[cv.voice] === "warm" ? "play" : "warm", bv = v.bond;
  assert.equal(w.talkReply(v, other).amt, TK.TALK_BOND); assert.ok(Math.abs(v.bond - bv - 0.25) < 1e-9);
  assert.equal(w.talkReply(v, "nope"), null);
  w.setDay("2026-11-29"); assert.equal(w.talkReply(u, liked).bond, true, "다음 날 다시");
});

test("취향 단서: 진짜 반응(giftTier) · 알게 된 취향에 적힘 · 하루 한 번", () => {
  const w = village(), u = w.units[0];
  const r = w.talkClue(u); assert.equal(r.done, false);
  if (r.clue) { assert.equal(u.taste?.[r.clue.cat], r.clue.tier, "learnTaste로 적힘"); assert.ok(!/[()·]/.test(TK.clueLine(TK.talkCtx(w, u, {}), r.clue))); }
  assert.equal(w.talkClue(u).done, true, "오늘은 이미 들음");
  // 계속 들으면 결국 다 알게 됨(날마다 하나)
  for (let i = 0; i < 20; i++) { w.setDay(`2026-12-${String(i + 1).padStart(2, "0")}`); w.talkClue(u); }
  assert.equal(TK.pickClue(u), null, "다 알면 더 없음");
});

test("소문: 실제 마을의 일(아픈 갈매미 이름이 진짜) · 하루 한 번", () => {
  const w = village(), [u, o] = w.units;
  o.sick = { kind: Object.keys({ cold: 1 })[0], at: 0 };
  const facts = TK.rumorFacts(w, u); assert.ok(facts.some(f => f.key === `sick:${o.unitId}` && f.t.includes(o.name)));
  for (const f of facts) assert.ok(!/[()·]/.test(f.t), f.t);
  const r = w.talkRumor(u); assert.equal(r.done, false); assert.ok(r.fact && facts.some(f => f.key === r.fact.key));
  assert.equal(w.talkRumor(u).done, true);
});

test("저장: 작은 하루 표시만 · 예전 저장도 읽힘", () => {
  const w = village(), u = w.units[0]; w.talkBegin(u); w.talkReply(u, "warm");
  const j = JSON.parse(JSON.stringify(w.serialize(T0))), su = j.units.find(x => x.id === u.unitId);
  assert.deepEqual(Object.keys(su.talk).sort(), ["b", "c", "d", "n", "r"]); assert.equal(su.talk.b, 1);
  const w2 = World.fromJSON(j, seededRandom(1)); const u2 = w2.units.find(x => x.unitId === u.unitId); assert.equal(u2.talk.b, 1);
  delete su.talk; const w3 = World.fromJSON(j, seededRandom(1)); assert.equal(w3.units.find(x => x.unitId === u.unitId).talk, null);
  assert.equal(TK.talkFromSave({ d: 3 }), null); assert.deepEqual(TK.talkFromSave({ d: "x", b: 5, n: 500 }), { d: "x", b: 1, c: 0, r: 0, n: 99 });
});
