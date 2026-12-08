// 금고 남아돎 해결(금고 진단 A′): 남아돎이면 자동 매입 단계가 한 칸 오름 · 모자람·알맞음은 예전 그대로 · 손으로 정한 단계는 지킴 · 띠 낱말은 한 판정(vaultLook)에서
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as MON from "../src/world/monetary.js";
import * as RT from "../src/world/rate.js";
import { vaultCellOf } from "../src/ui/topNav.js";
import { vaultToneText } from "../src/ui/bankApp.js";
import { vaultBandHtml } from "../src/ui/rateView.js";
import { newsDay } from "../src/world/news.js";

const textOf = h => h.replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ");

test("autoStep: 남아돎이면 물가가 올라도 한 칸 오름(맨 위에서 멈춤), 한도를 덜 썼으면 그대로", () => {
  const i30 = MON.STEPS.indexOf(30), top = MON.STEPS.length - 1, i15 = MON.STEPS.indexOf(15);
  assert.equal(MON.autoStep(i15, 0.03, 1.4, 1, "idle"), i15 + 1, "물가가 오르는 중이라도 남아돎이면 올림");
  assert.equal(MON.autoStep(i30, 0, 1, 0.8, "idle"), i30 + 1);
  assert.equal(MON.autoStep(top, 0.03, 1.4, 1, "idle"), top, "맨 위(90)에서 멈춤");
  assert.equal(MON.autoStep(i30, 0.03, 1.4, 0.5, "idle"), i30, "한도를 덜 썼으면 올리지 않지만 내리지도 않음");
});

test("autoStep: 모자람·알맞음·띠 없음은 예전과 똑같음", () => {
  for (let i = 0; i < MON.STEPS.length; i++) for (const pi of [-0.02, -0.006, 0, 0.004, 0.02]) for (const P of [0.8, 0.97, 1, 1.06, 1.5]) for (const u of [0, 0.79, 0.8, 1]) {
    const old = MON.autoStep(i, pi, P, u);
    for (const w of ["short", "ok", null, undefined]) assert.equal(MON.autoStep(i, pi, P, u, w), old, `i${i} pi${pi} P${P} u${u} ${w}`);
  }
});

function town(n = 6) {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true });
  for (const nm of ["목수", "미니", "나무꾼", "광부", "어부"].slice(0, n - 1)) w.addUnitByName(nm);
  const mon = w.bank.mon; mon.adapt = 0; mon.auto = true; mon.step = 15; mon.P = 1.5;   // 물가가 높음 → 예전 자동이면 내리거나(15에서는 바닥) 그대로
  mon.cap = MON.capOf(15, w.units.length); mon.used = mon.cap; mon.left = 0;           // 어제 한도를 다 씀
  w.units.forEach(u => { u.coins = 2000; u.saved = 0; });                              // 주머니가 커서 물가가 계속 오름
  return w;
}
const dayOf = w => newsDay(w.time);

test("World.stepMon: 금고가 남아돎이면 자동 단계가 15 → 30, 소식 글은 「금고에 돈이 남아서」", () => {
  const w = town(), ev = []; w.on("monAuto", e => ev.push(e));
  w.bank.vault = 50000; assert.equal(w.vaultBand().word, "idle");
  w.stepMon(dayOf(w));
  assert.equal(w.bank.mon.step, 30); assert.equal(w.bank.mon.cap, 30 * w.units.length);
  assert.equal(ev.length, 1); assert.equal(ev[0].why, "idle"); assert.equal(ev[0].up, true);
});

test("World.stepMon: 모자람·알맞음이면 물가를 봄(예전 그대로: 물가가 높아 내리거나 바닥 15에 머묾)", () => {
  for (const vault of [20, null]) {
    const w = town(); w.bank.mon.step = 45; w.bank.mon.cap = MON.capOf(45, w.units.length); w.bank.mon.used = w.bank.mon.cap;
    const b = w.vaultBand(); w.bank.vault = vault ?? Math.round((b.lo + b.hi) / 2) - 1;   // 장보기로 금고가 늘어도 hi를 넘지 않게 아래쪽
    w.units.forEach(u => { u.coins = 25; });                                         // 장보기 돈이 거의 없음
    const word = w.vaultBand().word; assert.notEqual(word, "idle");
    w.stepMon(dayOf(w));
    assert.notEqual(w.vaultBand().word, "idle", "stepMon 뒤에도 남아돎이 아님");
    assert.equal(w.bank.mon.step, 30, `${word}: 물가 150이면 한 칸 내림`);
  }
});

test("손으로 정한 매입 단계(자동 꺼짐)는 남아돎이어도 그대로", () => {
  const w = town(); w.setIssue(15); assert.equal(w.bank.mon.auto, false);
  w.bank.vault = 50000; w.stepMon(dayOf(w));
  assert.equal(w.bank.mon.step, 15);
});

test("띠 낱말 통일: 판정 vaultLook은 그대로 · 띠 카드는 띠 낱말(모자람 포함) · 위 칸·은행 앱 머리는 경고 얼굴 vaultFace(빠듯함은 금고 30·품삯 몫 아래만)", () => {
  assert.deepEqual(RT.vaultLook("ok", "idle"), { key: "idle", text: "남아돎" });
  assert.deepEqual(RT.vaultLook("ok", "ok"), { key: "ok", text: "알맞음" });
  assert.deepEqual(RT.vaultLook("low", "ok"), { key: "short", text: "모자람" }, "판정(자동 매입·띠 카드): 얼마 안 남음은 띠와 상관없이 모자람");
  assert.deepEqual(RT.vaultLook("low", "idle"), { key: "short", text: "모자람" }, "1~2마리 섬: 띠가 작아도 남아돎이 아님");
  assert.deepEqual(RT.vaultLook("empty", "idle"), { key: "empty", text: "바닥" }, "바닥만 띠보다 앞섬");
  assert.deepEqual(RT.vaultFace("ok", "short", false), { key: "ok", text: "알맞음" }, "띠 모자람은 경고 얼굴이 아님(검토 권고 b)");
  assert.deepEqual(RT.vaultFace("ok", "short", true), { key: "tight", text: "빠듯함" }, "품삯 몫 60 × P 아래 = 빠듯함(main 기준)");
  assert.deepEqual(RT.vaultFace("low", "idle", false), { key: "tight", text: "빠듯함" }, "금고 30 미만");
  assert.deepEqual(RT.vaultFace("ok", "idle", false), { key: "idle", text: "남아돎" });
  assert.deepEqual(RT.vaultFace("empty", "ok", true), { key: "empty", text: "바닥" });
  assert.equal(RT.vaultToneOf("tight"), "low"); assert.equal(RT.vaultToneOf("ok"), "ok"); assert.equal(RT.vaultToneOf("idle"), "ok");
  const w = town(), keep = w.vaultKeep();
  for (const vault of [20, Math.ceil(keep) - 1, Math.ceil(keep) + 5, 50000]) {
    w.bank.vault = vault; const b = w.vaultBand(), look = w.vaultLook(), face = w.vaultFace();
    const hud = vaultCellOf({ vault, state: w.vaultState(), owed: 0, look: face }).word.replace(/^\S+ /, ""), head = vaultToneText(face);
    const card = textOf(vaultBandHtml(b, vault, look)).match(/금고 (\S+)/)[1];
    if (look.key !== "empty" && w.vaultState() === "ok") assert.equal(look.text, RT.VAULT_WORD[b.word], "판정은 띠 하나");
    assert.equal(card, look.text, `띠 카드는 띠 낱말 ${vault}`);
    assert.equal(hud === "바닥" || hud === "품삯 밀림" ? "바닥" : hud, face.text, `위 칸 ${vault}`); assert.equal(head, face.text, `은행 앱 머리 ${vault}`);
    assert.equal(face.key === "tight", vault < 30 || vault < keep, `경고는 금고 30 미만이거나 품삯 몫 아래일 때만 ${vault}`);
    for (const t of [hud, head]) assert.ok(!/모자람/.test(t), "모자람 낱말은 띠 카드에만");
    for (const t of [hud, head, card]) assert.ok(!/넉넉/.test(t), "넉넉해요 낱말 없음");
  }
});

test("경고 기준(검토 권고 b): 평소 판 띠 「모자람」 금고(품삯 몫 위)는 위 칸·칩·은행 앱·KPI 어디에도 경고 색·「!」가 없음", async () => {
  const { vaultChipOf } = await import("../src/ui/hudParts.js"), { vaultMark } = await import("../src/ui/chipMarks.js");
  const w = town(6); w.bank.ledger = [];
  for (let i = 1; i <= 3; i++) { const e = { day: newsDay(w.time) - i, wages: 200 }; w.bank.ledger.unshift(e); }   // 하루 지출 200 → 띠 600~1000
  w.bank.vault = 300; const b = w.vaultBand(); assert.equal(b.word, "short"); assert.ok(w.bank.vault > w.vaultKeep());
  const face = w.vaultFace(); assert.equal(face.key, "ok");
  const cell = vaultCellOf({ vault: 300, state: w.vaultState(), look: face }), chip = vaultChipOf({ vault: 300, state: w.vaultState(), look: face });
  assert.equal(cell.tone, "ok"); assert.equal(vaultMark(cell.tone).alert, ""); assert.equal(chip.tone, "ok"); assert.ok(!/⚠️|모자람/.test(chip.text + chip.tip));
  assert.match(textOf(vaultBandHtml(b, 300, w.vaultLook())), /금고 모자람/, "띠 카드에는 모자람");
  w.bank.vault = Math.floor(w.vaultKeep()) - 1; assert.equal(w.vaultFace().key, "tight"); assert.equal(vaultMark(vaultCellOf({ vault: w.bank.vault, look: w.vaultFace() }).tone).alert, "!", "품삯 몫 아래면 「!」");
  w.bank.vault = 29; assert.equal(w.vaultFace().key, "tight");
});

test("띠 카드 안내 글: 남아돎이면 실제로 듣는 길(재료 매입)만, 짓기·꾸미기·금리 처방 없음", () => {
  const b = { need: 20, lo: 60, hi: 100, word: "idle" };
  const auto = textOf(vaultBandHtml(b, 500)), hand = textOf(vaultBandHtml(b, 500, null, { auto: false }));
  assert.match(auto, /매입 예산을 한 칸씩 올려요/); assert.match(hand, /재료 매입 예산을 올리면/);
  const top = textOf(vaultBandHtml(b, 500, null, { mode: "top" })), adapt = textOf(vaultBandHtml(b, 500, null, { mode: "adapt" }));
  assert.match(top, /가장 높아요/); assert.match(adapt, /며칠 뒤부터/);
  for (const t of [auto, hand, top, adapt]) { assert.ok(!/짓거나|꾸며|금리/.test(t), t); assert.ok(!/[()·]/.test(t)); }
});

test("은행장 메시지 vaultIdle: 띠 카드와 같은 안내 글, 거짓 처방 없음 · 갈래는 World.idleMode", async () => {
  const { MSG_KINDS } = await import("../src/world/messages.js");
  for (const tip of ["auto", "hand", "adapt", "top", undefined]) {
    const t = MSG_KINDS.vaultIdle({ vault: 900, tip })[0].text;
    assert.ok(!/짓거나|꾸며|금리/.test(t), t); assert.ok(t.includes(RT.idleTip(tip)), t);
  }
  const w = town(); assert.equal(w.idleMode(), "auto");
  w.bank.mon.step = MON.STEPS[MON.STEPS.length - 1]; assert.equal(w.idleMode(), "top");
  w.bank.mon.adapt = 2; assert.equal(w.idleMode(), "adapt");
  w.setIssue(30); assert.equal(w.idleMode(), "hand");
  const w2 = town(), ev = []; w2.on("vaultIdle", e => ev.push(e)); w2.bank.vault = 50000; w2.checkIdle();
  assert.equal(ev.length, 1); assert.equal(ev[0].tip, "auto");
});

test("1~2마리 섬, 금고 25: 판정은 「모자람」(남아돎 때문에 올리지 않음) · 화면 낱말·색·툴팁은 「빠듯함」 경고로 같음", async () => {
  const { vaultChipOf } = await import("../src/ui/hudParts.js");
  for (const n of [1, 2]) {
    const w = town(n); w.bank.vault = 25; w.bank.short = false; w.bank.owed = 0;
    assert.equal(w.vaultState(), "low");
    const look = w.vaultLook(); assert.equal(look.key, "short", `${n}마리`);
    const face = w.vaultFace(); assert.equal(face.key, "tight");
    const cell = vaultCellOf({ vault: 25, state: "low", look: face }), chip = vaultChipOf({ vault: 25, state: "low", look: face });
    assert.equal(cell.word, "⚠️ 빠듯함"); assert.equal(cell.tone, "low");
    assert.equal(chip.tone, "low"); assert.match(chip.tip, /빠듯함/); assert.ok(!/얼마 안 남음|모자람/.test(chip.tip));
    assert.equal(RT.vaultToneOf(face.key), "low");
    w.bank.mon.step = 30; w.bank.mon.used = w.bank.mon.cap = MON.capOf(30, w.units.length);
    const ev = []; w.on("monAuto", e => ev.push(e));
    w.units.forEach(u => { u.coins = 0; }); w.stepMon(dayOf(w));
    assert.ok(!ev.some(e => e.why === "idle"), `${n}마리: 금고 25면 남아돎 때문에 올리지 않음(물가 규칙은 예전대로)`);
  }
});

test("작은 섬: 금고가 띠 윗선 위라도 품삯 몫(BUY_KEEP × P) 아래면 판정은 남아돎이 아님(경고 얼굴 「빠듯함」과 같은 쪽)", () => {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true });
  for (const nm of ["목수", "미니", "나무꾼", "광부", "어부"]) w.addUnitByName(nm);
  w.bank.mon.P = 1.1; w.bank.ledger = [];
  const b = RT.vaultBand([], w.units.length), keep = w.vaultKeep();
  assert.ok(b.hi < keep, `이 시험은 윗선 ${b.hi} < 품삯 몫 ${keep}인 섬을 봄`);
  w.bank.vault = Math.floor((b.hi + keep) / 2) + 1;
  assert.equal(w.vaultFace().key, "tight");
  assert.notEqual(w.vaultBand().word, "idle"); assert.notEqual(w.vaultLook().key, "idle");
  assert.equal(w.pourMax(), 0);
  w.bank.vault = Math.ceil(keep) + 1;
  assert.equal(w.vaultBand().word, "idle", "품삯 몫을 넘으면 다시 남아돎");
});
