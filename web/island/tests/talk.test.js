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
const sayAll = kind => Object.values(TK.SAY_LINES).flatMap(s => s[kind].map(e => (Array.isArray(e) ? e[0] : e)));
const allLines = () => [   // 대본마다 앞 6칸(7번째 칸은 「언제」 조건)
  ...Object.entries(TK.TOPIC_LINES).flatMap(([tp, v]) => Object.values(v).flatMap(e => (tp === "bond" ? e.flat() : e).flatMap(r => r.slice(0, 6)))),
  ...sayAll("clue"), ...sayAll("rumor"), ...sayAll("back"),
];
// 모든 값이 있는 대화 자리(이야깃거리마다 꼭 필요한 값을 다 채움)
const FULL = { name: "구름빵", day: "2026-12-01", mode: "face", call: false, job: "목수", jobIcon: "🪚", friend: "바다", fav: "산책", home: "작은 집", inside: null,
  wish: "축제 하자!", weather: "비", fest: "봄꽃 축제", sick: "감기", doing: "벌목", night: false, morning: true, asleep: false };
const ctxFor = (topic, voice, stage = 1) => ({ ...FULL, voice, stage, night: topic === "night", morning: topic === "morning", weather: topic === "weather" || topic === "sick" ? FULL.weather : null });   // 맑은 날 말(햇살 · 아침 바다)은 비 오는 날엔 빠지므로 날씨는 그 얘기에서만

test("이야깃거리 13가지 × 성향 8가지가 다 있음(대본 여러 개) · 정 단계 마음은 하트 0~3 넷", () => {
  assert.equal(DISPS.length, 8); assert.equal(TK.TOPICS.length, 13);
  for (const tp of TK.TOPICS) for (const d of DISPS) {
    const e = TK.TOPIC_LINES[tp]?.[d]; assert.ok(e?.length, `${tp} ${d}`);
    for (const list of tp === "bond" ? e : [e]) { assert.ok(list.length >= 1, `${tp} ${d}`); for (const row of list) { assert.ok(row.length === 6 || row.length === 7, `${tp} ${d}`); for (const s of row.slice(0, 6)) assert.ok(typeof s === "string" && s.trim().length > 0, `${tp} ${d}`); } }
    if (tp === "bond") assert.equal(e.length, 4, d);
  }
  for (const d of DISPS) for (const t of [TK.CALL_HELLO, TK.BYE, TK.CLUE_BRIDGE, TK.RUMOR_BRIDGE, TK.BACK, TK.LIKES_REPLY]) assert.ok(t[d], d);
  for (const d of DISPS) for (const k of TK.SAY_KINDS) assert.ok(TK.SAY_LINES[d][k].length >= 1, `${d} ${k}`);
});

test("글 규칙: 가운뎃점·괄호 없음 · 아는 자리표시만", () => {
  const known = new Set(["job", "friend", "home", "doing", "weather", "fest", "sick", "cat", "wish", "fav", "inside"]);
  const extra = [...sayAll("hello"), ...sayAll("bye"), ...Object.values(TK.CHOICE).map(c => c.label).filter(Boolean), ...Object.values(TK.CLUE_SAY), TK.CLUE_KNOWN, TK.RUMOR_NONE];
  for (const s of [...allLines(), ...extra]) { assert.ok(!/[()·]/.test(s), `금지 글자: ${s}`); for (const k of TK.tokensOf(s)) assert.ok(known.has(k), `${k} in ${s}`); }
});

test("대화 흐름: 모든 이야깃거리 × 성향 × 대꾸에서 답하는 말과 마무리가 같은 이야깃거리 · 빈 값 없음", () => {
  let n = 0;
  for (const tp of TK.TOPICS) for (const d of DISPS) for (const stage of tp === "bond" ? [0, 1, 2, 3] : [1]) {
    const c = ctxFor(tp, d, stage), L = TK.topicLines(c, tp); assert.ok(L, `${tp} ${d}`); assert.equal(L.topic, tp);
    const open = TK.openLines(c, 1, tp); assert.ok(open.length >= 1); for (const l of open) { assert.equal(l.tag, tp, `${tp} ${d} 여는 말`); assert.ok(l.t && !l.t.includes("{") && !l.t.includes("|"), l.t); }
    const ch = TK.choicesFor(c, { c: 0, r: 0 }, new Set(), { topic: tp });
    assert.deepEqual(ch.map(x => x.id), ["warm", "play", "clue", "rumor"]);
    for (const o of ch.slice(0, 2)) { assert.equal(o.tag, tp); assert.ok(o.label && !o.label.includes("{") && o.label.length <= 16, `${tp} ${d} ${o.label}`); }
    for (const kind of ["warm", "play"]) {
      const r = TK.replyLines(c, kind, tp); assert.equal(r.topic, tp); assert.equal(r.liked, TK.LIKES_REPLY[d] === kind);
      assert.ok(r.lines.length >= 2 && r.lines.length <= 3, `${tp} ${d} ${kind} 답 ${r.lines.length}`);
      for (const l of r.lines) { assert.equal(l.tag, tp, `${tp} ${d} ${kind}`); assert.ok(l.t && l.t.trim() && !l.t.includes("{") && !l.t.includes("|"), `${tp} ${d} ${kind}: ${l.t}`); }
      assert.notEqual(r.lines[0].t, TK.replyLines(c, kind === "warm" ? "play" : "warm", tp).lines[0].t, "대꾸마다 다른 답");
      n++;
    }
    assert.equal(TK.backLine(c, tp).tag, tp);
    const bl = TK.backLines(c, tp); assert.equal(bl.length, 2); assert.ok(bl.every(l => l.tag === tp)); assert.equal(bl[1].t, open[open.length - 1].t, "돌아와서 여는 말을 다시");
  }
  assert.ok(n >= (TK.TOPICS.length - 1) * 8 * 2 + 4 * 8 * 2, `흐름 ${n}`);
});

test("대꾸 글은 이야깃거리마다 다름(늘 같은 단추가 아님) · 성향 안에서 겹치지 않음", () => {
  for (const d of DISPS) {
    const seen = new Map();
    for (const tp of TK.TOPICS) for (const stage of tp === "bond" ? [0, 1, 2, 3] : [1]) {
      const L = TK.topicLines(ctxFor(tp, d, stage), tp), key = `${tp}${stage}`;
      for (const lab of [L.warm, L.play]) { assert.ok(!seen.has(lab), `${d}: 「${lab}」 ${seen.get(lab)} · ${key}`); seen.set(lab, key); }
      assert.notEqual(L.warm, L.play);
    }
  }
  const self = TK.topicLines(ctxFor("self", "night"), "self", 0); assert.equal(self.open[0], "…하암. 낮엔 좀 졸려."); assert.equal(self.warm, "푹 쉬어"); assert.equal(self.play, "에이, 잠꾸러기");
});

test("값이 없는 이야깃거리는 안 고름 · 받침 조사 · 밤 성향은 밤에 「낮엔 졸려」를 안 함", () => {
  const bare = { ...FULL, voice: "sea", stage: 0, job: null, friend: null, fav: null, home: null, wish: null, weather: null, fest: null, sick: null, doing: null, night: false, morning: false };
  assert.deepEqual(TK.topicsFor(bare), ["bond", "self"]); assert.equal(TK.topicLines(bare, "friend"), null);
  for (const n of [0, 1, 2, 3, 4, 5]) assert.ok(["bond", "self"].includes(TK.pickTopic(bare, n)));
  const L = TK.topicLines({ ...FULL, voice: "sea", stage: 1, friend: "구름빵" }, "friend"); assert.equal(L.open[0], "구름빵이랑 어제 물장구쳤어. 엄청 웃겼어.");
  assert.equal(TK.topicLines({ ...FULL, voice: "sea", stage: 1, friend: "바다" }, "friend").open[0], "바다랑 어제 물장구쳤어. 엄청 웃겼어.");
  assert.equal(TK.topicLines({ ...FULL, voice: "timid", stage: 1, weather: "폭풍" }, "weather").play, "에이, 그냥 폭풍이야");
  assert.equal(TK.topicLines({ ...FULL, voice: "timid", stage: 1, weather: "비" }, "weather").play, "에이, 그냥 비야");
  assert.ok(!TK.scriptsFor({ ...FULL, voice: "night", stage: 1, night: true }, "self").some(x => x.L.open.join(" ").includes("낮엔 좀 졸려")), "밤엔 「낮엔 졸려」 안 함");
  assert.ok(TK.topicsFor({ ...bare, voice: "night", night: true }).includes("night"));
});

test("이야깃거리 고르기: 날짜와 차례로만(같은 날 같은 차례면 같음) · 첫 이야기는 지금 일어나는 일 먼저", () => {
  const c = { ...FULL, voice: "big", stage: 2, morning: false };
  assert.equal(TK.pickTopic(c, 1), "sick", "아프면 첫마디는 아픈 얘기");
  for (const n of [1, 2, 3, 4]) assert.equal(TK.pickTopic(c, n), TK.pickTopic({ ...c }, n));
  const seen = new Set(); for (let n = 1; n < 40; n++) seen.add(TK.pickTopic({ ...c, day: `d${n}` }, n)); assert.ok(seen.size >= 5, `여러 이야깃거리 ${[...seen]}`);
});

test("진짜 값 전부로 채워도 빈 글·남은 자리표시 없음(직업 · 하는 일 · 날씨 · 축제 · 집 · 좋아하는 일)", async () => {
  const { JOBS, BUILDINGS } = await import("../src/data/catalog.js"), { WEATHER } = await import("../src/world/season.js"), { ACTIVITY_NAME } = await import("../src/units/mind.js"), { FESTIVALS } = await import("../src/world/festival.js");
  const vals = { job: Object.values(JOBS).map(j => j.name), doing: ["벌목", "채광", "낚시", "공사", "장사", "밭일", "물주기", "마당 고르기"], weather: ["rain", "storm", "snow"].map(k => WEATHER[k].name),
    fest: Object.values(FESTIVALS).map(f => f.name), home: Object.values(BUILDINGS).filter(b => b.house).map(b => b.name), fav: Object.values(ACTIVITY_NAME), friend: ["바다", "구름빵"] };
  for (const [k, list] of Object.entries(vals)) for (const x of list) for (const tp of TK.TOPICS) for (const d of DISPS) {
    if (k === "weather" && tp !== "weather") continue;                     // 날씨 값은 날씨 얘기에서(맑은 날 말은 비 오는 날 빠짐)
    const L = TK.topicLines({ ...ctxFor(tp, d), [k]: x }, tp); assert.ok(L, `${tp} ${d} ${k}=${x}`);
    for (const s of [...L.open, L.warm, L.play, ...L.W, ...L.P, L.end]) assert.ok(s.trim() && !/[{}|]/.test(s) && !s.includes("undefined"), `${tp} ${d}: ${s}`);
  }
  const w = village(); for (const u of w.units) { const c = TK.talkCtx(w, u, { day: w.petKey() }); for (let n = 1; n <= 4; n++) { const tp = TK.pickTopic(c, n); assert.ok(TK.topicsFor(c).includes(tp)); for (const l of TK.openLines(c, n, tp)) assert.ok(l.t && !l.t.includes("{"), l.t); } }
});

test("🎁·👂 대답은 이어 주는 말로 시작", () => {
  const c = ctxFor("self", "shiny");
  const cl = TK.clueLines(c, { cat: "food", tier: 2, name: "먹을 것" }); assert.ok(TK.SAY_LINES.shiny.clue.includes(cl[0].t), cl[0].t); assert.equal(cl[1].t, "나 먹을 것을 정말 좋아해."); assert.ok(cl.every(l => l.tag === "clue"));
  assert.deepEqual(TK.clueLines(c, null).map(l => l.t), [TK.CLUE_KNOWN]);
  const rl = TK.rumorLines(c, { t: "바다가 감기에 걸렸대.", key: "x" }); assert.ok(TK.SAY_LINES.shiny.rumor.includes(rl[0].t), rl[0].t); assert.equal(rl[1].t, "바다가 감기에 걸렸대.");
  assert.deepEqual(TK.rumorLines(c, null).map(l => l.t), [TK.RUMOR_NONE]);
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
  const ch = TK.choicesFor(c, w.talkFlags(u), new Set(), { topic: TK.pickTopic(c, 1) }); assert.ok(ch.length >= 2 && ch.length <= 4); assert.deepEqual(ch.map(x => x.id), ["warm", "play", "clue", "rumor"]);
  assert.deepEqual(TK.choicesFor(c, w.talkFlags(u), new Set(["bond", "clue"])).map(x => x.id), ["rumor", "bye"], "대꾸 뒤엔 남은 것과 또 봐");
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

test("맑은 날 말은 밤이나 비 눈 폭풍엔 안 함 · 무서운 소리 말은 눈엔 안 맞으므로 없음", () => {
  const base = { ...FULL, stage: 1, weather: null, night: false, morning: true };
  for (const w of ["비", "눈", "폭풍"]) {
    const has = (d, tp, re) => TK.scriptsFor({ ...base, voice: d, weather: w }, tp).some(x => re.test([...x.L.open, ...x.L.W, ...x.L.P, x.L.end].join(" ")));
    assert.ok(!has("easy", "self", /햇살 좋다/) && !has("shiny", "self", /햇빛에 비친/), `맑은 날 성향 말 ${w}`);
    assert.ok(!has("sea", "morning", /바다가 제일 맑아/) && !has("shiny", "morning", /햇빛이 반짝/) && !has("green", "morning", /이슬/), `맑은 아침 말 ${w}`);
    for (const d of DISPS) { const L = TK.topicLines({ ...base, voice: d, weather: w }, "weather"); for (const s of [...L.open, ...L.W, ...L.P, L.end]) assert.ok(!/소리가 좀 무서워|무지개|쾅/.test(s), `${d} ${w}: ${s}`); }
  }
  assert.ok(!TK.scriptsFor({ ...base, voice: "easy", night: true, morning: false }, "self").some(x => x.L.open.join(" ").includes("햇살")));
  assert.ok(TK.topicLines({ ...base, voice: "easy" }, "self"));
});
