// 💬 대사 데이터(data/talkLines) 검사 + 대본 여러 개 고르기(같은 갈매미 최근 40번 안 되풀이 · 오늘 다른 갈매미가 쓴 대본은 뒤로 · 최근 이야깃거리 둘 피하기)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as TK from "../src/world/talk.js";
import { VOICE_LINES } from "../src/data/talkLines/index.js";
import { DISPS } from "../src/world/evolve.js";

const FULL = { name: "구름빵", id: "g1", day: "2026-12-01", mode: "face", call: false, job: "목수", jobId: "carpenter", jobIcon: "🪚", friend: "바다", fav: "산책", home: "작은 집", inside: null,
  wish: "축제 하자!", weather: null, fest: null, sick: null, doing: null, night: false, morning: false, asleep: false, voice: "sea", stage: 1 };
const clone = o => JSON.parse(JSON.stringify(o));

test("대사 데이터 검사: 모든 대본이 규칙에 맞음(6칸 · 아는 값 · 길이 · 대꾸 둘이 다름 · 빈 글 없음)", () => {
  const bad = TK.validateTalkData(); assert.deepEqual(bad, [], bad.slice(0, 20).join("\n"));
  for (const d of DISPS) assert.ok(VOICE_LINES[d]?.TOPIC && VOICE_LINES[d]?.SAY, d);
});

test("대사 검사가 잘못된 대본을 잡음", () => {
  const ok = ["여는 말이야.", "좋아해", "에이, 장난", "답이야.", "장난 답이야.", "또 와."];
  const bad = (row, at = "self") => { const d = clone(VOICE_LINES); d.sea.TOPIC[at].push(row); return TK.validateTalkData(d); };
  assert.deepEqual(bad([...ok]), []);
  assert.ok(bad(ok.slice(0, 5)).some(s => s.includes("칸")), "칸 수");
  assert.ok(bad(["{pet} 안녕.", ...ok.slice(1)]).some(s => s.includes("모르는 값")), "모르는 값");
  assert.ok(bad(["{job:가} 안녕.", ...ok.slice(1)]).some(s => s.includes("모르는 조사")), "모르는 조사");
  assert.ok(bad([ok[0], "같아", "같아", ...ok.slice(3)]).some(s => s.includes("대꾸 둘이 같음")), "같은 대꾸");
  assert.ok(bad([ok[0], "이건 아주아주 길고 긴 대꾸 단추 글이야", ...ok.slice(2)]).some(s => s.includes("자 >")), "길이");
  assert.ok(bad([ok[0], " ", ...ok.slice(2)]).some(s => s.includes("빈 글")), "빈 글");
  assert.ok(bad(["응, 그래서 말이야.", ...ok.slice(1)]).some(s => s.includes("대답처럼")), "대답 같은 여는 말");
  assert.ok(bad([ok[0], "좋아|해", ...ok.slice(2)]).some(s => s.includes("| 를 못 씀")), "단추에 |");
  assert.ok(bad(["하나.|둘.|셋.", ...ok.slice(1)]).some(s => s.includes("2줄까지")), "세 줄");
  assert.ok(bad([...ok, "sunny"]).some(s => s.includes("모르는 조건")), "모르는 조건");
  assert.deepEqual(bad([...ok, "day clear !in job:fisher"]), []);
  assert.ok(bad(["(괄호) 안녕.", ...ok.slice(1)]).some(s => s.includes("괄호")), "괄호");
  const d = clone(VOICE_LINES); d.sea.TOPIC.self.push([...d.sea.TOPIC.self[0]]); assert.ok(TK.validateTalkData(d).some(s => s.includes("여는 말이")), "같은 여는 말");
  const e = clone(VOICE_LINES); e.sea.TOPIC.bond[0] = [["{friend} 안녕.", ...ok.slice(1)]]; assert.ok(TK.validateTalkData(e).some(s => s.includes("기댈 곳")), "정 단계 기댈 곳");
  const f = clone(VOICE_LINES); f.sea.SAY.bye = [["밤이네, 잘 자.", "night"]]; assert.ok(TK.validateTalkData(f).some(s => s.includes("늘 쓸 수 있는 한마디")), "한마디 기댈 곳");
});

test("언제 조건: 날씨 · 밤낮 · 안팎 · 전화 · 직업", () => {
  const c = { ...FULL };
  assert.ok(TK.whenOk(c, "day clear out face")); assert.ok(!TK.whenOk(c, "night")); assert.ok(TK.whenOk(c, "!night")); assert.ok(TK.whenOk(c, "job:carpenter")); assert.ok(!TK.whenOk(c, "job:fisher"));
  assert.ok(TK.whenOk({ ...c, weather: "눈" }, "wet snow")); assert.ok(!TK.whenOk({ ...c, weather: "눈" }, "rain")); assert.ok(TK.whenOk({ ...c, weather: "비", wk: "rain" }, "rain"));
  assert.ok(TK.whenOk({ ...c, inside: "카페" }, "in")); assert.ok(!TK.whenOk({ ...c, inside: "카페" }, "out")); assert.ok(TK.whenOk({ ...c, call: true }, "call")); assert.ok(!TK.whenOk({ ...c, call: true }, "face"));
  assert.ok(!TK.whenOk(c, "nonsense"));
});

// 대본을 여러 개로 늘려 고르기를 봄(이 파일 안에서만, 테스트마다 따로 프로세스)
const extra = (tp, k) => [`바다 얘기 ${tp} ${k}번이야.`, `좋아 ${k}`, `에이 ${k}`, `응 ${k}.`, `히히 ${k}.`, `또 와 ${k}.`];
const grow = (tp, voice, n) => { const list = TK.TOPIC_LINES[tp][voice], before = list.length; for (let k = 0; k < n; k++) list.push(extra(tp, k)); return () => list.splice(before); };

test("대본 고르기: 같은 갈매미는 최근 대본(쓸 수 있는 것을 다 쓰기 전엔)을 다시 안 씀 · 날짜 · 갈매미 · 차례가 같으면 같은 대본", () => {
  const undo = [grow("self", "sea", 9), grow("bond", "sea", 0)];
  try {
    const c0 = { ...FULL }, mem = { s: [], t: [] }, seq = [];
    for (let n = 1; n <= 30; n++) { const c = { ...c0, day: `d${Math.floor(n / 4)}` }, v = TK.pickScript(c, "self", n, mem); assert.ok(v >= 0);
      const k = TK.scriptKey(c, "self", v), win = Math.min(TK.TALK_RECENT, TK.scriptsFor(c, "self").length - 1); assert.ok(!mem.s.slice(-win).includes(k), `되풀이 ${n}: ${k} in ${mem.s.slice(-win)}`); mem.s = [...mem.s.filter(x => x !== k), k].slice(-TK.TALK_RECENT); seq.push(v); }
    assert.ok(new Set(seq).size >= 8, `여러 대본 ${seq}`);
    assert.equal(TK.pickScript(c0, "self", 3, { s: [], t: [] }), TK.pickScript({ ...c0 }, "self", 3, { s: [], t: [] }), "같은 입력이면 같은 대본");
    // 대본이 기억보다 적으면 가장 오래전에 쓴 것
    const few = { ...c0, voice: "night" }, n0 = TK.scriptsFor(few, "self").length; assert.ok(n0 >= 1);
    const memAll = { s: TK.scriptsFor(few, "self").map(x => TK.scriptKey(few, "self", x.i)), t: [] };
    assert.equal(TK.pickScript(few, "self", 1, memAll), TK.scriptsFor(few, "self")[0].i);
  } finally { undo.forEach(f => f()); }
});

test("대본 고르기: 오늘 다른 갈매미가 쓴 대본은 뒤로 · planTalk가 고른 대본으로 대꾸와 답이 이어짐", () => {
  const undo = grow("self", "sea", 5);
  try {
    const w = { units: [] }, ua = { unitId: "a" }, ub = { unitId: "b" }, bare = { ...FULL, job: null, jobId: null, friend: null, fav: null, home: null, wish: null };
    const ca = { ...bare, id: "a", name: "가" }, cb = { ...bare, id: "b", name: "나" };
    const used = new Set();
    for (let n = 1; n <= 3; n++) for (const [u, c0] of [[ua, ca], [ub, cb]]) {
      const c = { ...c0 }, tp = TK.planTalk(w, u, c, n); if (tp !== "self") continue;
      const k = TK.scriptKey(c, tp, c.vi[tp]); assert.ok(!used.has(k), `오늘 이미 쓴 대본 ${k}`); used.add(k);
    }
    assert.ok(w.talkToday.k.length >= 1); assert.equal(w.talkToday.d, FULL.day);
    // 고른 대본으로 여는 말 · 대꾸 · 답이 모두 같은 대본
    const c = { ...ca, day: "x2" }, tp = TK.planTalk(w, ua, c, 5), L = TK.topicLines(c, tp);
    assert.equal(L.v, c.vi[tp]); assert.deepEqual(TK.openLines(c, 5, tp).map(l => l.t), L.open);
    const ch = TK.choicesFor(c, { c: 0, r: 0 }, new Set(), { topic: tp }); assert.equal(ch[0].label, L.warm); assert.equal(ch[1].label, L.play);
    assert.deepEqual(TK.replyLines(c, "play", tp).lines.map(l => l.t), [...L.P, L.end]);
    assert.ok(ua.talkMem.s.length <= TK.TALK_RECENT && ua.talkMem.t.length <= TK.TALK_RECENT_TOPICS);
    assert.equal(TK.talkTodayOf(w, "다음날").length, 0, "날이 바뀌면 비움");
  } finally { undo(); }
});

test("이야깃거리 고르기: 이 갈매미의 최근 이야깃거리 둘은 피함(다른 게 있으면)", () => {
  const c = { ...FULL, morning: true };   // 아침 · 단짝 · 집 · 소원 · 직업 · 좋아하는 일 · 정 · 성향
  for (let n = 1; n <= 12; n++) {
    const t0 = TK.pickTopic(c, n), mem = { s: [], t: [t0, "bond"] }, t1 = TK.pickTopic(c, n, mem);
    assert.ok(!mem.t.includes(t1), `${n}: ${t1} in ${mem.t}`);
  }
  const bare = { ...FULL, job: null, jobId: null, friend: null, fav: null, home: null, wish: null };
  assert.ok(["bond", "self"].includes(TK.pickTopic(bare, 1, { s: [], t: ["bond", "self"] })), "다른 게 없으면 그대로");
  const w = { units: [] }, u = { unitId: "z" }, seen = [];
  for (let n = 1; n <= 8; n++) { const cc = { ...c, id: "z" }, tp = TK.planTalk(w, u, cc, n); if (seen.length) assert.ok(!seen.slice(-2).includes(tp), `${n}: ${tp} after ${seen}`); seen.push(tp); }
});

test("한마디(전화 첫마디 · 또 봐 · 돌아오는 말)도 여러 개 중에서 · 언제 조건을 따름", () => {
  const S = TK.SAY_LINES.sea, b0 = S.bye.length;
  S.bye.push("또 놀자, 파도 칠 때!", ["잘 자, 별 보면서!", "night"]);
  try {
    const seen = new Set(); for (let n = 0; n < 30; n++) seen.add(TK.sayLine({ ...FULL, n }, "bye")); assert.ok(seen.size >= 2, [...seen]); assert.ok(!seen.has("잘 자, 별 보면서!"), "낮엔 밤 인사 안 함");
    const nights = new Set(); for (let n = 0; n < 30; n++) nights.add(TK.sayLine({ ...FULL, night: true, n }, "bye")); assert.ok(nights.has("잘 자, 별 보면서!"));
    assert.ok(TK.backLine({ ...FULL }, "self", 0).t);
  } finally { S.bye.splice(b0); }
  const one = S.bye.splice(1); try { assert.equal(TK.byeLine({ ...FULL }), TK.BYE.sea, "한 개뿐이면 그것"); } finally { S.bye.push(...one); }
  const byes = S.bye.map(e => (Array.isArray(e) ? e[0] : e)); assert.ok(byes.includes(TK.byeLine({ ...FULL })), "여러 개면 그중 하나");
});

test("좋아하게 된 일 조건: fav:<활동>과 favwork(일이 좋아하는 일이면 일과 견주는 대본은 빠짐)", () => {
  assert.ok(TK.whenTagKnown("fav:swim") && TK.whenTagKnown("!favwork") && !TK.whenTagKnown("fav:nope"));
  const swim = { ...FULL, fav: "헤엄", favId: "swim" }, walk = { ...FULL, fav: "산책", favId: "wander" };
  assert.ok(TK.whenOk(walk, "!fav:swim") && !TK.whenOk(swim, "!fav:swim"));
  const chop = { ...FULL, voice: "craft", fav: "벌목", favId: "chop" }, open = c => TK.scriptsFor(c, "fav").map(x => x.L.open[0]);
  assert.ok(!open(chop).some(s => s.includes("푹 빠졌어")), "벌목이 좋아하는 일이면 '일은 안 하고?' 대본 안 씀");
  assert.ok(open({ ...chop, fav: "산책", favId: "wander" }).some(s => s.includes("푹 빠졌어")));
  assert.equal(TK.talkCtx({ units: [] }, { unitId: "a", value: { swim: 3 }, tries: { swim: 2 } }).favId, "swim");
});

test("대화 기억 저장: 갈매미 최근 대본(tm)과 마을 오늘 대본(talkToday)이 저장·불러오기 뒤에도 남음 · 예전 저장·망가진 값은 빈 기억", async () => {
  const { World } = await import("../src/world/World.js"), { seededRandom } = await import("../src/util.js");
  const w = World.create(7, seededRandom(3), { wild: true }); w.summon(); const u = w.units[0];
  u.talkMem = { s: ["a|1", "b|2"], t: ["self"] }; w.talkToday = { d: "2026-12-06", k: ["a|1"] };
  const j = JSON.parse(JSON.stringify(w.serialize(Date.now()))), w2 = World.fromJSON(j, seededRandom(4)), u2 = w2.units.find(x => x.unitId === u.unitId);
  assert.deepEqual(u2.talkMem, { s: ["a|1", "b|2"], t: ["self"] }); assert.deepEqual(w2.talkToday, { d: "2026-12-06", k: ["a|1"] });
  delete j.talkToday; for (const s of j.units) delete s.tm; const w3 = World.fromJSON(j, seededRandom(4));
  assert.equal(w3.units[0].talkMem, undefined); assert.equal(w3.talkToday, undefined);
  assert.deepEqual(TK.talkMemFromSave({ s: [1, "x", null], t: "bad" }), { s: ["x"], t: [] }); assert.equal(TK.talkTodayFromSave({ k: [] }), undefined);
  assert.equal(TK.talkMemFromSave({ s: Array.from({ length: 99 }, (_, i) => "k" + i), t: [] }).s.length, TK.TALK_RECENT);
});
