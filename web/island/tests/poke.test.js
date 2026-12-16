// 톡톡 콕 찌르기(units/poke.js): 9종 반응 표 · 정·돈·쓰다듬기 횟수 그대로 · 월드 난수 안 씀 · 자는 갈매미 뒤척임 · 연타 뛰어놀기/삐침(저장 안 함). node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { PERSONA } from "../src/data/catalog.js";
import { Poke, POKE_TABLE, POKE_SLEEP, POKE_COMBO, POKE_COMBO_GAP, POKE_SULK, POKE_BAN, POKE_ZOOM_REST, POKE_SULK_START, POKE_SLEEP_SULK, POKE_BAN_HOLD, comboKind } from "../src/units/poke.js";
import { BASE_FORM } from "../src/world/evolve.js";
import * as CH from "../src/units/chrono.js";

const fresh = (seed = 3) => { const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; return w; };
const idle = (u, w) => { u.state = "Idle"; u.once = null; u.path = null; u.insideBuildingId = null; u.timer = 5; };

test("반응 표: PERSONA 14종 모두(새 모습 다섯 포함), 대사 3~4개, 몸짓 이름이 정해진 것", () => {
  assert.deepEqual(Object.keys(POKE_TABLE).sort(), Object.keys(PERSONA).sort());
  assert.equal(Object.keys(POKE_TABLE).length, 14);
  for (const [n, r] of Object.entries(POKE_TABLE)) {
    assert.ok(r.lines.length >= 3 && r.lines.length <= 4, n);
    assert.ok(["hop", "flee", "slow", "aside", "look"].includes(r.act), n);
  }
  assert.equal(POKE_TABLE["미니"].act, "flee"); assert.equal(POKE_TABLE["자이언트"].act, "slow"); assert.equal(POKE_TABLE["그림자"].act, "aside");
});

test("톡: 정·돈·재미·쓰다듬기 횟수가 그대로고 월드 난수를 안 씀 · 말풍선이 뜨고 대사가 돌아가며 바뀜", () => {
  const w = fresh(), u = w.units[0], p = new Poke(w, 5); idle(u, w);
  let calls = 0; const r0 = w.rnd, wr0 = w.wrnd; w.rnd = () => { calls++; return r0(); }; w.wrnd = () => { calls++; return wr0(); };
  const before = JSON.stringify({ bond: u.bond, coins: u.coins, petN: u.petN, petDay: u.petDay, needs: u.needs, money: w.money });
  const lines = [];
  for (let i = 0; i < 4; i++) { p.step(POKE_COMBO_GAP + 0.1); idle(u, w); lines.push(p.poke(u, { x: u.x + 3, z: u.z }).line); }
  assert.equal(calls, 0, "월드 난수 안 씀");
  assert.equal(JSON.stringify({ bond: u.bond, coins: u.coins, petN: u.petN, petDay: u.petDay, needs: u.needs, money: w.money }), before);
  assert.equal(new Set(lines).size, 4, "대사 4개가 차례로");
  assert.ok(u.emoteText && u.emoteT > 0);
  assert.ok(Math.abs(Math.atan2(3, 0) - u.heading) < 1e-9 || u.once, "보는 사람 쪽을 봄");
});

test("미니는 폴짝 뛰고 도망, 그림자는 비켜섬, 자이언트는 한참 뒤에 대사", () => {
  const w = fresh(), u = w.units[0], p = new Poke(w, 5);
  u.form = "미니"; idle(u, w); const r = p.poke(u, { x: u.x + 3, z: u.z });
  assert.equal(r.act, "flee"); assert.equal(u.once?.key, "Jump"); u.once.then(); assert.equal(u.state, "Flee", "두 칸 도망");
  u.form = "그림자"; idle(u, w); p.step(5); assert.equal(p.poke(u, { x: u.x + 3, z: u.z }).act, "aside"); assert.equal(u.state, "Avoid");
  u.form = "자이언트"; idle(u, w); p.step(5); const g = p.poke(u, { x: u.x + 3, z: u.z });
  assert.equal(u.emoteText, "…"); p.step(1.0); assert.equal(u.emoteText, "…"); p.step(0.5); assert.equal(u.emoteText, g.line, "1.4초 뒤 천천히");
});

test("일하는 중이면 말풍선만(하던 일을 안 끊음)", () => {
  const w = fresh(), u = w.units[0], p = new Poke(w, 5);
  u.state = "Build"; u.once = null; const r = p.poke(u);
  assert.equal(r.act, "say"); assert.equal(u.state, "Build"); assert.equal(u.once, null);
  // 낚시·앉기는 시작할 때 한 번만 방향을 정함: 톡·삐침에도 바다(벤치) 쪽을 그대로 봄
  for (const st of ["Fish", "Sit", "Trade"]) {
    const q = new Poke(w, 9); u.state = st; u.once = null; u.heading = 1.234;
    q.poke(u, { x: u.x + 3, z: u.z }); assert.equal(u.heading, 1.234, st);
    for (let i = 0; i < POKE_COMBO; i++) q.poke(u, { x: u.x + 3, z: u.z });
    assert.ok(q.sulking(u)); q.poke(u, { x: u.x + 3, z: u.z }); assert.equal(u.heading, 1.234, st + " 삐침"); assert.equal(u.state, st);
  }
});

// 2026-12-11 사용자 결정(깨우기, 숫자는 chrono.js): 자는 갈매미를 톡 → 기력 ROUSE_OK 이상이면 일어나 일하러 · 아래면 GROGGY_SECS초 😪(그대로 잠) · 그 사이 또 톡 → 억지로 일어나 PUSH_SECS초 일함
test("자는 갈매미 톡: 피로가 풀렸으면 일어남 · 지쳤으면 😪 눈만 떴다가 · 한 번 더 누르면 억지로 일어남", () => {
  const w = fresh(), u = w.units[0], p = new Poke(w, 5); u.state = "Sleep"; u.insideBuildingId = null; u.needs.energy = CH.ROUSE_OK + 10;
  const r = p.poke(u); assert.equal(r.kind, "rouse"); assert.notEqual(u.state, "Sleep", "일어남"); assert.match(u.emoteText, /잘 잤다/);
  const v = w.units[0], q = new Poke(w, 6); v.state = "Sleep"; v.needs.energy = CH.ROUSE_OK - 30; v.pushT = 0;
  const g = q.poke(v); assert.equal(g.kind, "groggy"); assert.equal(v.state, "Sleep", "눈만 뜸"); assert.match(v.emoteText, /^😪/); assert.equal(v.groggyT, CH.GROGGY_SECS);
  const f = q.poke(v); assert.equal(f.kind, "forced"); assert.notEqual(v.state, "Sleep", "억지로 일어남"); assert.equal(v.pushT, CH.PUSH_SECS); assert.ok(CH.grinding(v));
  assert.ok(POKE_SLEEP.length > 0, "뒤척임 대사는 남아 있음(깨우기를 못 쓸 때)");
});

test("연타 5번: 활발한 갈매미는 뛰어놀기, 바로 또 연타하면 삐침 · 간격이 길면 연타가 아님", () => {
  const w = fresh(), u = w.units[0], p = new Poke(w, 5); u.form = "물방울"; idle(u, w);
  for (let i = 0; i < POKE_COMBO - 1; i++) { assert.equal(p.poke(u).kind, "poke"); p.step(0.3); idle(u, w); }
  const z = p.poke(u); assert.equal(z.kind, "zoom"); assert.equal(u.state, "Zoomies"); assert.equal(u.activity, null, "배움(활동 선호)도 안 바꿈");
  idle(u, w); p.step(1);
  for (let i = 0; i < POKE_COMBO - 1; i++) { p.poke(u); p.step(0.3); idle(u, w); }
  assert.equal(p.poke(u).kind, "sulkStart", `뛰어논 뒤 ${POKE_ZOOM_REST}초 안 연타 = 삐침`);
  assert.equal(p.poke(u).kind, "banned"); p.step(POKE_SULK + 0.1); idle(u, w); assert.equal(p.poke(u).kind, "poke", "삐침(찌르기 금지)은 60초 뒤 풀림");
  const q = new Poke(w, 5); for (let i = 0; i < POKE_COMBO + 2; i++) { assert.equal(q.poke(u).kind, "poke"); q.step(POKE_COMBO_GAP + 0.05); idle(u, w); }
});

test("연타 끝: 자이언트·그림자·잠·지침은 삐침, 삐침은 저장하지 않음", () => {
  const w = fresh(), u = w.units[0];
  idle(u, w); u.form = "자이언트"; assert.equal(comboKind(u), "sulk");
  u.form = "그림자"; assert.equal(comboKind(u), "sulk");
  u.form = "기본"; assert.equal(comboKind(u), "zoom"); u.needs.energy = 10; assert.equal(comboKind(u), "sulk"); u.needs.energy = 80;
  u.state = "Sleep"; assert.equal(comboKind(u), "sulk");
  // 자는 갈매미를 연타하면 첫 톡에 깸(2026-12-11 깨우기, 기력 80 ≥ ROUSE_OK) → 잠든 채 삐치는 일은 없고, 깬 뒤 톡은 깨어 있는 갈매미 반응
  const p = new Poke(w, 5); const kinds = []; for (let i = 0; i < POKE_COMBO; i++) kinds.push(p.poke(u).kind);
  assert.equal(kinds[0], "rouse"); assert.notEqual(u.state, "Sleep", "깸"); assert.ok(!kinds.includes("sleep"), kinds.join());
  const s = JSON.stringify(w.serialize()); assert.ok(!/sulk|poke/i.test(s), "저장 데이터에 없음");
});

test("폴짝(톡 반응) 중에 다섯 번째 톡이 와도 뛰어놀기 · stepReal은 실제 ms로 셈(프레임 dt 상한과 무관)", () => {
  const w = fresh(), u = w.units[0], p = new Poke(w, 5); u.form = "기본"; idle(u, w);
  for (let i = 0; i < POKE_COMBO - 1; i++) { p.poke(u); p.step(0.3); }
  assert.equal(u.once?.key, "Jump", "기본 갈매미 반응 = 폴짝");
  assert.equal(p.poke(u).kind, "zoom"); assert.equal(u.state, "Zoomies"); assert.equal(u.once, null);
  const q = new Poke(w, 5); q.stepReal(1000); q.stepReal(1700); assert.ok(Math.abs(q.now - 0.7) < 1e-9); q.stepReal(9000); assert.ok(Math.abs(q.now - 1.7) < 1e-9, "멈췄다 돌아오면 1초까지만");
});

test("그만 찔러! = 1분 찌르기 금지: 싫은 티 · 금지 동안 톡은 안 셈(연타·대사 차례·단서) · 남은 시간 말풍선 · 소리 1초에 한 번 · 60초 뒤 다시 톡", () => {
  assert.equal(POKE_BAN, 60); assert.equal(POKE_SULK, POKE_BAN);
  assert.ok(POKE_SULK_START.every(l => l.includes("그만 찔러")), "시작 대사는 모두 '그만 찔러'");
  const w = fresh(), u = w.units[0], p = new Poke(w, 5); u.form = "자이언트"; idle(u, w);   // 자이언트 = 연타 끝은 늘 삐침
  const from = { x: u.x + 3, z: u.z };
  for (let i = 0; i < POKE_COMBO - 1; i++) { assert.equal(p.poke(u, from).kind, "poke"); p.step(0.2); idle(u, w); }
  const r = p.poke(u, from); assert.equal(r.kind, "sulkStart"); assert.equal(r.ban, 60); assert.ok(r.line.includes("그만 찔러"));
  assert.equal(u.emoteText, r.line); assert.ok(Math.abs(Math.atan2(3, 0) + Math.PI - u.heading) < 1e-9, "등 돌림");
  assert.equal(p.banLeft(u), 60); assert.ok(p.sulking(u));
  const s = p.of(u), snap = () => JSON.stringify({ n: s.n, t: s.t, k: s.k, hinted: s.hinted, sulk: s.sulk, later: p.later.length, state: u.state, once: u.once, path: u.path, bond: u.bond, money: w.money });
  const before = snap(); p.step(15); idle(u, w); const before2 = snap();
  const t1 = p.poke(u, from); assert.equal(t1.kind, "banned"); assert.equal(t1.left, 45); assert.equal(t1.line, "😤 흥… (45초)"); assert.equal(u.emoteText, t1.line);
  assert.equal(t1.quiet, false, "첫 톡은 소리");
  const t2 = p.poke(u, from); assert.equal(t2.quiet, true, "1초 안 연타는 조용히"); p.step(0.5); assert.equal(p.poke(u, from).quiet, true); p.step(0.6); assert.equal(p.poke(u, from).quiet, false, "1초 지나면 다시 작은 소리");
  for (let i = 0; i < 12; i++) { assert.equal(p.poke(u, from).kind, "banned"); p.step(0.1); }
  assert.ok(Math.abs(Math.atan2(3, 0) + Math.PI - u.heading) < 1e-9, "금지 동안 등 돌린 그대로");
  assert.equal(snap().replace(/"sulk":[^,]+,/, ""), before2.replace(/"sulk":[^,]+,/, ""), "연타 수·대사 차례·단서·몸짓·정·돈 그대로");
  assert.equal(JSON.parse(snap()).sulk, JSON.parse(before).sulk, "톡이 금지를 늘리지 않음");
  p.step(JSON.parse(before).sulk - p.now - 0.01); assert.ok(p.sulking(u), "60초 전엔 아직 금지"); assert.equal(p.banLeft(u), 1);
  p.step(0.02); assert.equal(p.banLeft(u), 0); idle(u, w);
  const back = p.poke(u, from); assert.equal(back.kind, "poke", "60초 뒤 다시 톡"); assert.equal(s.n, 1, "연타는 처음부터");
});

test("금지 중 톡은 성향 단서·연타 끝(뛰어놀기)으로 이어지지 않음 · 쓰다듬기는 금지를 끝내거나 늘리지 않음", () => {
  const w = fresh(), u = w.units[0], p = new Poke(w, 5); idle(u, w);
  u.form = BASE_FORM; u.disp = u.disp || "brave"; u.evo = null; u.needs.energy = 10;   // 지침 = 삐침
  for (let i = 0; i < POKE_COMBO; i++) p.poke(u); assert.ok(p.sulking(u)); const end = p.of(u).sulk, k = p.of(u).k, notes = JSON.stringify(u.notes ?? null);
  u.needs.energy = 90;
  for (let i = 0; i < POKE_COMBO * 3; i++) { assert.equal(p.poke(u).kind, "banned"); p.step(0.2); idle(u, w); }
  assert.equal(p.of(u).k, k); assert.equal(JSON.stringify(u.notes ?? null), notes, "단서 메모 안 늘어남"); assert.notEqual(u.state, "Zoomies");
  const pr = w.pet(u); assert.ok(pr && "ok" in pr); assert.equal(p.of(u).sulk, end, "쓰다듬기는 금지와 무관"); assert.ok(p.sulking(u));
});

test("지친 채 자는 갈매미 연타: 😪 → 억지로 일어남(잠든 채 찌르기 금지·뒤척임 예약 없음) · 잠든 채 금지 말은 그대로 둠", () => {
  const w = fresh(), u = w.units[0], p = new Poke(w, 5); u.state = "Sleep"; u.insideBuildingId = null; u.heading = 0.5; u.needs.energy = 10;
  assert.equal(p.poke(u).kind, "groggy"); assert.equal(p.later.length, 0, "뒤척임 예약 없음"); assert.equal(u.state, "Sleep");
  assert.equal(p.poke(u).kind, "forced"); assert.notEqual(u.state, "Sleep"); assert.ok(!p.sulking(u), "잠든 채 삐치지 않음");
  assert.ok(POKE_SLEEP_SULK.includes("그만 찔러"), "잠든 채 금지 말(깨우기를 못 쓸 때)");
});

test("금지 시작 바로 뒤 연타: \"그만 찔러!\" 말풍선을 덮지 않음(POKE_BAN_HOLD초) · 그 뒤엔 남은 시간", () => {
  const w = fresh(), u = w.units[0], p = new Poke(w, 5); u.form = "자이언트"; idle(u, w);
  let r; for (let i = 0; i < POKE_COMBO; i++) { r = p.poke(u, { x: u.x + 3, z: u.z }); if (i < POKE_COMBO - 1) p.step(0.1); }
  assert.equal(r.kind, "sulkStart"); const start = r.line, h = u.heading; assert.equal(p.later.length, 0, "앞선 느릿 돌아보기 예약은 지움");
  for (let i = 0; i < 10; i++) { const t = p.poke(u, { x: u.x + 3, z: u.z }); assert.equal(t.kind, "banned"); assert.equal(u.emoteText, start, "막 삐친 참엔 그 말 그대로"); p.step(0.2); }
  assert.ok(Math.abs(u.heading - Math.atan2(3, 0) - Math.PI) < 1e-9 || u.heading === h, "자이언트 느릿 돌아보기가 뒤늦게 돌려세우지 않음");
  p.step(POKE_BAN_HOLD); const t = p.poke(u); assert.equal(t.kind, "banned"); assert.match(u.emoteText, /^😤 흥… \(\d+초\)$/);
});
