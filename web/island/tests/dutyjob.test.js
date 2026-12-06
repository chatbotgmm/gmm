// 🎓 전직(world/duty.js): 당번 자리에서 마을 3일 근무하면 직업이 그 역할로 바뀜 · 원래 직업 일은 안 함 · 품삯 1.25배 · 저장 · 새 직업이 소환·부탁·소원·카드에서 안 깨짐. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { JOBS, BUILDINGS } from "../src/data/catalog.js";
import * as DU from "../src/world/duty.js";
import * as J from "../src/world/jobs.js";
import * as P from "../src/world/population.js";
import { WISHES } from "../src/world/wishes.js";
import { rollDaily } from "../src/world/daily.js";
import { newsFor, NEWS_DAY_SECS } from "../src/world/news.js";
import { ALERTS } from "../src/ui/newsAlerts.js";
import { gullCardOf, gullDetailHtml } from "../src/ui/gullView.js";
import * as V from "../src/ui/bldView.js";

const placeNear = (w, defId, x0, z0) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, 1e9); if (q.ok) return q.building; } return null; };
function town(seed = 5) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.isNight = false; w.instantBuild = true; w.bank.vault = 5000; w.bank.mon = null;
  const u = w.units[0], g = w.addUnitByName("미니"), cafe = placeNear(w, "cafe", u.x, u.z), cl = placeNear(w, "clinic", u.x - 6, u.z - 6);
  for (const o of w.units) { o.full = 90; o.needs.energy = 90; }
  return { w, u, g, cafe, cl };
}
/** 자리에 앉힘(stepDuty가 보는 atPost) */
const sit = (u, b, role) => { u.state = "Inside"; u.insideBuildingId = b.id; u.insideAct = DU.DUTY_ROLES[role].act; u.sick = null; };
/** 다음 마을 날 첫 초로 */
const nextDay = w => { w.time = (Math.floor(w.time / NEWS_DAY_SECS) + 1) * NEWS_DAY_SECS + 1; };

test("근무일 세기(순수): 하루 최소 초 · 하루 한 번 · 날짜 경계 · 역할마다 따로 · 상한", () => {
  const L = DU.newDutyLog();
  assert.equal(DU.notePost(L, 1, "barista", DU.POST_DAY_SECS - 1), false, "최소 초 전엔 아님");
  assert.equal(DU.notePost(L, 1, "barista", 1), true, "최소 초를 넘는 순간 그날 1일");
  assert.equal(DU.notePost(L, 1, "barista", 500), false, "같은 날 더 있어도 한 번");
  assert.equal(L.n.barista, 1);
  assert.equal(DU.notePost(L, 2, "barista", DU.POST_DAY_SECS / 2), false, "날이 바뀌면 오늘 초는 새로");
  assert.equal(L.s.barista, DU.POST_DAY_SECS / 2);
  assert.equal(DU.notePost(L, 2, "banker", DU.POST_DAY_SECS), true, "다른 역할은 따로 셈");
  assert.equal(DU.notePost(L, 2, "barista", DU.POST_DAY_SECS / 2), true, "같은 날 쪼개 있어도 합쳐 셈");
  assert.deepEqual(L.n, { barista: 2, banker: 1 });
  for (let d = 3; d < 10; d++) DU.notePost(L, d, "barista", 99);
  assert.equal(L.n.barista, DU.JOB_DAYS, "근무일은 전직 날수까지만");
  assert.equal(DU.notePost(L, 11, "nope", 99), false, "없는 역할은 안 셈");
  assert.equal(DU.POST_DAY_SECS, 60); assert.equal(DU.JOB_DAYS, 3);
  const u = { job: "farmer", dutyLog: L };
  assert.equal(DU.readyToChange(u, "barista"), true); assert.equal(DU.readyToChange(u, "banker"), false);
  assert.equal(DU.careerLine(u, "banker"), "🏦 은행원까지 1/3일");
  assert.equal(DU.careerLine({ job: "barista" }, "barista"), "", "이미 그 직업이면 진행도 없음");
  assert.equal(DU.careerLine({ job: "farmer" }, "doctor"), "🩺 의사까지 0/3일");
});

test("품삯 간격: 전직하면 60초(= 75 / 1.25) · 다른 역할 당번이면 그대로 75초", () => {
  assert.equal(DU.PRO_PAY_SECS, 60); assert.equal(DU.DUTY_PAY_SECS / DU.PRO_PAY_SECS, 1.25);
  assert.equal(DU.paySecsFor({ job: "barista" }, "barista"), 60);
  assert.equal(DU.paySecsFor({ job: "barista" }, "banker"), DU.DUTY_PAY_SECS);
  assert.equal(DU.paySecsFor({ job: "farmer" }, "barista"), DU.DUTY_PAY_SECS);
  assert.deepEqual(DU.dutyClock(0, 600, 60), { t: 0, pay: 10 }); assert.deepEqual(DU.dutyClock(0, 600), { t: 0, pay: 8 });
});

test("3일 근무 → 전직: 그 역할 직업 · 축하 알림 · 맡은 공사 내려놓음 · 당번 자리는 그대로 · 날짜 경계를 지나야 셈", () => {
  const { w, g, cafe } = town(5); w.setBarista(cafe.id, g.unitId); sit(g, cafe, "barista");
  const ups = [], days = []; w.on("jobUp", e => ups.push(e)); w.on("dutyDay", e => days.push(e.n));
  const site = placeNear(w, "house", g.x + 8, g.z + 8); site.hits = 0; g.committed = site.id; site.busy = g.unitId;   // 짓던 공사(내려놓아야 함)
  w.time = 1; w.stepDuty(DU.POST_DAY_SECS + 5); assert.deepEqual(days, [1]);
  w.stepDuty(400); assert.deepEqual(days, [1], "같은 날 오래 있어도 하루");
  nextDay(w); w.stepDuty(DU.POST_DAY_SECS - 1); assert.deepEqual(days, [1], "둘째 날 아직 최소 초 전");
  assert.equal(gullCardOf(g, w).career, "☕ 바리스타까지 1/3일");
  w.stepDuty(2); assert.deepEqual(days, [1, 2]);
  assert.equal(g.job, "farmer"); assert.equal(ups.length, 0);
  assert.equal(gullCardOf(g, w).career, "☕ 바리스타까지 2/3일", "카드 진행도");
  nextDay(w); w.stepDuty(DU.POST_DAY_SECS);
  assert.equal(g.job, "barista", "셋째 날 전직"); assert.equal(ups.length, 1);
  assert.deepEqual({ role: ups[0].role, from: ups[0].from, job: ups[0].job }, { role: "barista", from: "farmer", job: "barista" });
  assert.equal(g.committed, null, "맡은 공사는 내려놓음"); assert.equal(site.busy, null);
  assert.equal(w.baristaOf(cafe), g, "바리스타 당번은 그대로");
  assert.equal(gullCardOf(g, w).career, "", "다 되면 진행도 없음");
  assert.ok(w.newsLog.some(n => /바리스타가 됐어요/.test(n.text)), "소식지에 실림");
  assert.match(g.emoteText || "", /바리스타/, "축하 말풍선");
  nextDay(w); w.stepDuty(DU.POST_DAY_SECS * 2); assert.equal(ups.length, 1, "한 번만");
});

test("역할마다 따로: 풀어도 쌓인 날은 남음 · 다른 역할은 새로 셈 · 같은 역할로 다시 정하면 이어서", () => {
  const { w, g, cafe, cl } = town(6); w.time = 1;
  w.setBarista(cafe.id, g.unitId); sit(g, cafe, "barista"); w.stepDuty(DU.POST_DAY_SECS);
  nextDay(w); w.stepDuty(DU.POST_DAY_SECS); assert.equal(DU.dutyDays(g, "barista"), 2);
  w.setBarista(cafe.id, null); assert.equal(DU.dutyDays(g, "barista"), 2, "풀어도 그대로");
  w.setDoctor(cl.id, g.unitId); sit(g, cl, "doctor"); nextDay(w); w.stepDuty(DU.POST_DAY_SECS);
  assert.equal(DU.dutyDays(g, "doctor"), 1); assert.equal(g.job, "farmer", "의사 날수는 따로라 아직");
  assert.equal(gullCardOf(g, w).career, "🩺 의사까지 1/3일");
  w.setBarista(cafe.id, g.unitId); sit(g, cafe, "barista"); nextDay(w); w.stepDuty(DU.POST_DAY_SECS);
  assert.equal(g.job, "barista", "같은 역할로 돌아와 3일째");
  // 전직한 바리스타가 다른 역할(의사)을 맡으면 그 역할 날수를 이어 셈 → 3일이면 의사로
  w.setDoctor(cl.id, g.unitId); sit(g, cl, "doctor");
  for (let i = 0; i < 2; i++) { nextDay(w); w.stepDuty(DU.POST_DAY_SECS); }
  assert.equal(g.job, "doctor");
  // 풀어도 직업은 그대로
  w.setDoctor(cl.id, null); assert.equal(g.job, "doctor"); assert.equal(w.dutyOf(g), null);
});

test("품삯 1.25배: 같은 자리 시간에 전직한 갈매미가 받는 돈 = 1.25 × 전직 전 · 금고 → 주머니(돈의 합 그대로)", () => {
  const run = pro => { const { w, g, cafe } = town(7); w.setBarista(cafe.id, g.unitId); sit(g, cafe, "barista"); g.coins = 0; cafe.dutyT = 0;
    if (pro) { g.job = "barista"; g.dutyLog = { d: 0, s: {}, n: { barista: 3 } }; } else g.dutyLog = { d: 0, s: {}, n: { barista: 0 } };
    w.time = 1; const m0 = w.bank.vault + g.coins;
    for (let i = 0; i < 6000; i++) w.stepDuty(0.1);                              // 600초(같은 날, 첫날이라 전직은 안 일어남)
    assert.equal(w.bank.vault + g.coins, m0, "옮겨 갈 뿐"); return { coins: g.coins, wg: w.wage() }; };
  const a = run(false), b = run(true);
  assert.equal(a.coins, 8 * a.wg, "전직 전: 75초마다"); assert.equal(b.coins, 10 * b.wg, "전직 뒤: 60초마다");
  assert.equal(b.coins / a.coins, 1.25);
});

test("원래 직업 일은 안 함: 일 비중 0 · 일손 돕기 없음 · 근무 시간 밖엔 쉬거나 돌아다님", () => {
  for (const id of ["barista", "banker", "doctor", "keeper"]) {
    const u = { name: "기본", job: id, full: 80, disp: null };
    const ws = Object.fromEntries(J.activityWeights(u));
    for (const k of J.DUTY_SKIP_KINDS) assert.ok(!(ws[k] > 0), `${id}: ${k} 안 고름`);
    assert.ok(!("undefined" in ws), "특기 없는 직업이 빈 칸을 만들지 않음");
    assert.ok((ws.wander || 0) + (ws.rest || 0) > 0, "쉬기·산책은 남음");
    assert.deepEqual(J.helpJobs(u, { wood: 0, stone: 0 }), [], "일손 돕기 없음");
    assert.equal(DU.isDutyJob(id), true);
  }
  assert.equal(DU.isDutyJob("farmer"), false);
  // 실제 월드: 전직한 갈매미를 근무 시간 밖(아침형의 밤)에 두고 돌림 → 일 상태로 가지 않음
  const { w, g, cafe } = town(8); w.setBarista(cafe.id, g.unitId); g.job = "barista"; w.isNight = true; g.state = "Idle"; g.timer = 0;
  const WORK = new Set(["Chop", "Mine", "Build", "Farm", "Fish", "Trade", "GoChop", "GoMine", "GoBuild", "GoFarm", "GoFish", "GoTrade"]); const seen = new Set();
  for (let t = 0; t < 400; t += 0.1) { for (const o of w.units) { o.full = Math.max(o.full, 60); o.needs.energy = Math.max(o.needs.energy, 60); } w.update(0.1); seen.add(g.state); assert.ok(!WORK.has(g.state), `일 상태 ${g.state}`); }
  assert.ok(seen.size >= 2, `무언가 함 ${[...seen]}`);
});

test("저장: 직업 · 역할별 근무일 · 오늘 자리 초 · 옛 저장(칸 없음) · 잘못된 값", () => {
  const { w, g, cafe } = town(9); w.setBarista(cafe.id, g.unitId); sit(g, cafe, "barista"); w.time = 1;
  w.stepDuty(DU.POST_DAY_SECS + 3.33); nextDay(w); w.stepDuty(20);
  let j = JSON.parse(JSON.stringify(w.serialize()));
  const sj = j.units.find(x => x.id === g.unitId); assert.deepEqual(sj.dutyLog, { d: 2, s: { barista: 20 }, n: { barista: 1 } });
  assert.ok(!("dutyLog" in j.units.find(x => x.id !== g.unitId)), "쌓인 게 없으면 칸 없음");
  let w2 = World.fromJSON(j, seededRandom(1)), g2 = w2.units.find(x => x.unitId === g.unitId);
  assert.deepEqual(g2.dutyLog, { d: 2, s: { barista: 20 }, n: { barista: 1 } });
  // 전직한 직업도 저장
  g.job = "keeper"; j = JSON.parse(JSON.stringify(w.serialize())); w2 = World.fromJSON(j, seededRandom(1));
  assert.equal(w2.units.find(x => x.unitId === g.unitId).job, "keeper");
  // 옛 저장: 칸 없음 → 빈 기록
  delete j.units.find(x => x.id === g.unitId).dutyLog; w2 = World.fromJSON(j, seededRandom(1));
  assert.deepEqual(w2.units.find(x => x.unitId === g.unitId).dutyLog, DU.newDutyLog());
  // 잘못된 값
  j.units.find(x => x.id === g.unitId).dutyLog = { d: "x", s: { barista: -5, banker: 1e9, zzz: 4 }, n: { barista: 99, doctor: "2.7", keeper: NaN } };
  w2 = World.fromJSON(j, seededRandom(1));
  assert.deepEqual(w2.units.find(x => x.unitId === g.unitId).dutyLog, { d: 0, s: { banker: 600 }, n: { barista: 3, doctor: 2 } });
  for (const bad of [null, 5, "a", []]) assert.deepEqual(DU.dutyLogFromSave(bad), DU.newDutyLog());
  // 없는 직업 이름은 모습의 직업으로
  j.units.find(x => x.id === g.unitId).job = "astronaut"; w2 = World.fromJSON(j, seededRandom(1));
  assert.ok(JOBS[w2.units.find(x => x.unitId === g.unitId).job], "알 수 없는 직업은 버림");
});

test("새 직업이 소환·건축가 판정·부탁·소원·소식에서 안 깨짐", () => {
  // 소환 직업 순서: 당번 직업은 세지 않음 → 건축가가 바리스타가 되면 다음은 건축가, 건축가 구제도 켜짐
  const us = [{ job: "carpenter" }, { job: "barista" }, { job: "farmer" }];
  assert.equal(P.jobForSummon(us), "builder");
  assert.ok(!["barista", "banker", "doctor", "keeper"].includes(P.jobForSummon([{ job: "carpenter" }, { job: "builder" }, { job: "farmer" }, { job: "lumberjack" }, { job: "miner" }, { job: "doctor" }, { job: "keeper" }])));
  const done = [{ defId: "house", id: "h1" }];
  const info = P.summonInfoFor([{ job: "carpenter", home: "h1" }, { job: "banker", home: "h1" }], done, true);
  assert.equal(info.rescue, true, "건축가가 없으면 구제"); assert.equal(info.nextJob, "builder");
  assert.equal(P.jobForMerchant([{ job: "merchant" }, { job: "carpenter" }, { job: "builder" }, { job: "barista" }]), "lumberjack");
  // 월드에서 모두 당번 직업이어도 소원·부탁·소환 판단이 돌아감
  const { w } = town(10); for (const [i, u] of w.units.entries()) u.job = ["barista", "banker", "doctor", "keeper"][i % 4];
  for (const d of WISHES) { assert.doesNotThrow(() => d.ok(w, w.units[0]), d.id); }
  assert.doesNotThrow(() => rollDaily("2026-12-06", w));
  assert.doesNotThrow(() => w.summonInfo());
  assert.doesNotThrow(() => { for (let t = 0; t < 30; t += 0.2) w.update(0.2); });
  // 소식·알림
  const n = newsFor("jobUp", { u: { name: "바다" }, role: "doctor", job: "doctor", from: "fisher" }, w);
  assert.equal(n.text, "바다가 당번으로 3일 일해 의사가 됐어요. 이제 낚시꾼 일은 안 해요");
  assert.ok(ALERTS.jobUp);
});

test("UI 글: 새 직업 · 카드 직업 줄 · 당번 고르기 한 줄 · 전직 줄(가운뎃점·괄호 없음)", () => {
  const plain = s => assert.ok(!/[·()]/.test(s), s);
  for (const id of ["barista", "banker", "doctor", "keeper"]) { const j = JOBS[id]; assert.ok(j.name && j.icon && j.desc && !j.skill && j.duty === id); plain(j.desc); plain(j.name); }
  assert.equal(DU.dutyJobLine("☕ 바리스타", "barista", true, true), "☕ 바리스타 근무 중");
  assert.equal(DU.dutyJobLine("☕ 바리스타", "barista", false, true), "☕ 바리스타");
  assert.equal(DU.dutyJobLine("☕ 바리스타", "banker", true, false), "☕ 바리스타 쉼, 🏦 당번 중");
  assert.equal(DU.pickNote({ job: "barista" }, "barista", "☕ 바리스타"), "☕ 바리스타, 품삯 더 받아요");
  assert.equal(DU.pickNote({ job: "farmer", dutyLog: { n: { barista: 2 } } }, "barista", "🌾 농부"), "🌾 농부 쉼, ☕ 2/3일");
  assert.equal(DU.pickNote({ job: "farmer" }, "banker", "🌾 농부", ""), "🌾 농부");
  assert.equal(DU.jobUpSay("keeper"), "🛒 이제 나는 시장지기!");
  for (const r of Object.keys(DU.DUTY_ROLES)) { const row = DU.jobUpRow(r); plain(row.label + row.value); }
  assert.equal(DU.jobUpRow("doctor").value, "🩺 의사가 돼요"); assert.equal(DU.jobUpRow("banker").value, "🏦 은행원이 돼요");
  const { w, g, cafe, cl } = town(11); w.setBarista(cafe.id, g.unitId); sit(g, cafe, "barista"); g.job = "barista";
  assert.equal(gullCardOf(g, w).job, "☕ 바리스타 근무 중");
  assert.ok(gullDetailHtml(g, w).includes("☕ 바리스타"), "자세히 보기에도 직업");
  const cc = V.cafeCardOf(cafe, w).parts.join("");
  assert.ok(cc.includes("품삯 더 받아요") && cc.includes("바리스타가 돼요") && cc.includes("1.25배"), "카페 카드: 전직 줄과 후보 한 줄");
  const other = w.units.find(o => o !== g);
  g.job = "farmer"; g.dutyLog = { d: 0, s: {}, n: { doctor: 1 } };
  assert.ok(V.clinicCardOf(cl, w).parts.join("").includes("🌾 농부 쉼, 🩺 1/3일"), "병원 카드: 쌓인 날");
  assert.ok(V.clinicCardOf(cl, w).parts.join("").includes(`${JOBS[other.job].icon} ${JOBS[other.job].name} 쉼`));
  assert.ok(BUILDINGS.cafe);
});

test("하나뿐인 건축가는 전직을 미룸: 날은 3/3에서 기다리고 · 건축가가 또 생기면 다음 근무일에 바뀜 · 고르기 목록이 미리 알려 줌", () => {
  const { w, g, cafe } = town(12); for (const o of w.units) if (o !== g && o.job === "builder") o.job = "lumberjack";
  g.job = "builder"; w.setBarista(cafe.id, g.unitId); sit(g, cafe, "barista"); w.time = 1;
  assert.ok(V.cafeCardOf(cafe, w).parts.join("").includes("🔨 건축가 쉼, 하나뿐인 건축가예요"), "고르기 목록 경고");
  for (let i = 0; i < 4; i++) { w.stepDuty(DU.POST_DAY_SECS); nextDay(w); }
  assert.equal(g.job, "builder", "하나뿐이라 그대로"); assert.equal(DU.dutyDays(g, "barista"), 3);
  assert.equal(gullCardOf(g, w).career, "☕ 바리스타까지 3/3일, 하나뿐인 건축가라 기다려요");
  const nb = w.units.find(o => o !== g); nb.job = "builder";
  assert.equal(gullCardOf(g, w).career, "다음 근무에 ☕ 바리스타가 돼요");
  w.stepDuty(DU.POST_DAY_SECS); assert.equal(g.job, "barista", "건축가가 또 있으니 바뀜");
  assert.equal(DU.holdJob({ job: "carpenter" }, []), "목수"); assert.equal(DU.holdJob({ job: "farmer" }, []), "", "농부는 미루지 않음");
});

test("예전 역할로 돌아오면 쌓인 날 그대로: 카드는 2/3이 아니라 다음 근무에 바뀐다고 알려 줌", () => {
  const u = { job: "banker", dutyLog: { d: 0, s: {}, n: { barista: 3, banker: 3 } } };
  assert.equal(DU.careerLine(u, "barista"), "다음 근무에 ☕ 바리스타가 돼요");
  assert.equal(DU.readyToChange(u, "barista"), true);
});

test("근무 시간 밖이면 자리에 남아 있어도 날과 품삯을 세지 않음", () => {
  const { w, g, cafe } = town(13); w.setBarista(cafe.id, g.unitId); sit(g, cafe, "barista"); w.time = 1; g.coins = 0;
  g.full = 5; w.stepDuty(DU.POST_DAY_SECS * 3); assert.equal(DU.dutyDays(g, "barista"), 0, "배고프면 안 셈"); assert.equal(g.coins, 0);
  g.full = 90; w.stepDuty(DU.POST_DAY_SECS + 20); assert.equal(DU.dutyDays(g, "barista"), 1); assert.ok(g.coins > 0);
});

test("전직 말풍선: 건물 안에서 바뀌면 나올 때 섬 화면에 한 번 더 띄움", async () => {
  const { exitBuilding } = await import("../src/units/unitBrain.js");
  const { w, g, cafe } = town(14); w.setBarista(cafe.id, g.unitId); sit(g, cafe, "barista");
  w.changeJob(g, "barista"); assert.equal(g.sayLater, "☕ 이제 나는 바리스타!");
  g.emoteT = 0; g.emoteText = null; exitBuilding(g, w, seededRandom(1));
  assert.equal(g.emoteText, "☕ 이제 나는 바리스타!"); assert.ok(g.emoteT > 0); assert.equal(g.sayLater, null);
});

test("글 다듬기: 당번 맡기와 끝 소식 · 다른 역할 후보 · 하던 일 줄 · 연장 대사 · 자세히 보기 라벨", async () => {
  const { w, g, cafe, cl } = town(15);
  w.setBarista(cafe.id, g.unitId); assert.match(w.newsLog.at(-1).text, /카페 바리스타 당번을 맡았어요$/);
  assert.ok(V.cafeCardOf(cafe, w).parts.join("").includes("그동안 쉬어요"), "전직 전엔 하던 일 줄");
  g.job = "barista"; assert.ok(!V.cafeCardOf(cafe, w).parts.join("").includes("그동안 쉬어요"), "전직 뒤엔 하던 일 줄 없음");
  assert.ok(V.clinicCardOf(cl, w).parts.join("").includes("☕ 바리스타, 여기선 품삯 그대로"), "다른 역할 후보");
  assert.equal(DU.pickNote({ job: "barista", dutyLog: { n: { doctor: 1 } } }, "doctor", "☕ 바리스타"), "☕ 바리스타, 여기선 품삯 그대로, 🩺 1/3일");
  assert.equal(newsFor("barista", { b: cafe, u: null, was: "미니" }, w).text, "미니의 카페 당번이 끝났어요", "풀어도 직업이 끝난 것처럼 안 읽히게");
  assert.equal(DU.dutyJobLine("🌾 농부", "barista", false), "🌾 농부, ☕ 당번", "직업이 바뀐 것처럼 안 읽히게");
  const { whenOk } = await import("../src/world/talk.js");
  assert.equal(whenOk({ jobId: "farmer" }, "tooljob"), true); assert.equal(whenOk({ jobId: "doctor" }, "tooljob"), false); assert.equal(whenOk({ jobId: "merchant" }, "tooljob"), false);
  g.job = "farmer"; g.dutyLog = { d: 0, s: {}, n: { barista: 1 } }; w.setBarista(cafe.id, g.unitId);
  const h = gullDetailHtml(g, w); assert.ok(h.includes(">전직</span> ☕ 바리스타까지 1/3일"), "자세히 보기 라벨은 낱말");
});
