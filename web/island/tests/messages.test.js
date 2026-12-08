// 개편 R2 💬 메시지 · 📞 전화 · ☀️ 아침 모임 3줄(world/messages.js) + 알림 표의 via/from(ui/newsAlerts.js) + main.js 연결
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as M from "../src/world/messages.js";
import { ALERTS, ROUTES, routeOf } from "../src/ui/newsAlerts.js";
import { NEWS_EVENTS } from "../src/world/news.js";

const MAIN = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const fresh = () => { const w = World.create(7, seededRandom(3), { wild: true }); w.summon(); w.summon(); return w; };
const T = 1_700_000_000_000;
/** 플레이어 글 규칙: 가운뎃점·괄호 없음, 빈 값 없음 */
const clean = (t, what) => { assert.ok(!/[·()（）]/.test(t), `${what}: ${t}`); assert.ok(!/undefined|NaN|null|\[object/.test(t), `${what}: ${t}`); };
/** 이벤트마다 실제 월드 모양의 arg */
function argsFor(w) {
  const [a, b] = w.units;
  return {
    vaultShort: { kind: "wage" }, vaultLow: { vault: 17 }, vaultOk: {}, inflation: { pi: 0.034, P: 1.12 }, deflation: {}, priceStable: {}, monStart: {},
    rateMove: { from: 2, to: 2.5, why: "high", P: 1.13 }, rateAdvice: { from: 2, to: 2.5, why: "high", P: 1.13, d: 5 }, vaultIdle: { vault: 900, hi: 600 },
    loanRefused: { u: a }, loanPaid: { u: a }, wageOwed: { u: a, n: 3 }, wagePaid: { u: b, n: 3 },
    wish: { wish: { id: "market", unitId: a.unitId }, u: a }, roadAsk: { u: a, label: "시장" }, wishDone: { u: a }, bondStage: { u: a, stage: 2, gift: { name: "작은 화분" } },
    bondFade: { u: a, drop: [{ u: a }, { u: b }] }, sick: { u: a, first: true }, faint: { u: b }, festival: { def: { name: "봄꽃 축제", icon: "🌸" }, festival: { x: 3.2, z: 4.8 } },
    guestSettle: { u: b }, storyPostcard: {}, starUp: { stars: 2, def: { name: "아는 마을" } }, storyRestore: { restore: { title: "등대 문", done: "문이 살짝 열렸어요" } }, storyEnd: {},
  };
}

test("via/from 표: 메시지·전화로 가는 소식마다 1인칭 글 또는 전화 감이 있음 · 약 20종 · 보내는 이가 표와 맞음 · 문장이 news.js에 있는 이벤트", () => {
  const routed = [...Object.keys(ALERTS).filter(ev => ALERTS[ev].via), ...Object.keys(ROUTES)];
  assert.ok(routed.length >= 20 && routed.length <= 32, `${routed.length}종`);   // 개편 R4: 기준금리 바뀜 · 금고 남아돎 +2
  const w = fresh(); w.units[0].bond = 9; const A = argsFor(w);
  for (const ev of routed) {
    const r = routeOf(ev); assert.ok(r && ["msg", "call"].includes(r.via), ev); assert.ok(NEWS_EVENTS.includes(ev) || ev === "wish", `${ev}는 소식 문장도 있음(소원은 main.js가 직접)`);
    const list = M.msgsFor(ev, A[ev], w); assert.ok(list.length, `${ev}: 메시지 글`);
    for (const m of list) {
      clean(m.text, ev); assert.ok(m.text.length <= 70, `${ev} 짧게: ${m.text}`); if (m.act) clean(m.act.label, `${ev} 단추`);
      const want = r.from === "bank" ? /^bank$/ : r.from === "post" || r.from === "bom" ? /^post$/ : /^u:/;
      if (!(ev === "starUp" && m.room === "bank")) assert.match(m.room, want, `${ev} 보내는 이 ${r.from}`);
    }
    if (r.via === "call") { const c = M.callFor(ev, A[ev], w); assert.ok(c && c.lines.length >= 2 && c.lines.length <= 3, ev); for (const l of [...c.lines, c.topic, c.name]) clean(l, `${ev} 전화`); }
  }
  assert.equal(M.msgsFor("vaultLow", A.vaultLow, w)[0].who, "은행장", "은행원이 없으면 은행장");
  assert.deepEqual(M.msgsFor("bondFade", A.bondFade, w).map(m => m.room), w.units.map(u => `u:${u.unitId}`), "서운한 갈매미마다 자기 방");
  assert.equal(M.msgsFor("sparkle", {}, w).length, 0, "플레이어가 방금 한 일의 대답은 메시지가 아님");
  for (const ev of ["inflation", "loanRefused", "wageOwed"]) assert.equal(M.msgsFor(ev, A[ev], w)[0].eco, true, `${ev}: 살림 속사정 표시`);
  assert.equal(M.callFor("starUp", A.starUp, w).room, `u:${w.units[0].unitId}`, "별 축하는 가장 정든 갈매미가");
  w.units[0].bond = 0; assert.equal(M.callFor("starUp", A.starUp, w).room, "bank", "정든 갈매미가 없으면 은행장");
});

test("대화방 상한: 방마다 40개 · 갈매미 한 마리가 실제 한 시간에 2통(전화 기록은 셈 밖) · 대화방 40개 · 안 읽은 수와 읽음", () => {
  const b = M.emptyBox();
  for (let i = 0; i < 50; i++) M.postMsg(b, "bank", { text: `소식 ${i}` }, T + i);
  assert.equal(b.rooms.bank.length, M.ROOM_CAP); assert.equal(b.rooms.bank[0].text, "소식 10", "오래된 것부터 버림");
  assert.ok(M.postMsg(b, "u:u1", { text: "하나" }, T)); assert.ok(M.postMsg(b, "u:u1", { text: "둘" }, T + 1));
  assert.equal(M.postMsg(b, "u:u1", { text: "셋" }, T + 2), null, "한 시간에 2통");
  assert.ok(M.postMsg(b, "u:u1", { text: "전화", call: "missed" }, T + 3), "못 받은 전화는 남김");
  assert.ok(M.postMsg(b, "u:u1", { text: "넷" }, T + M.HOUR_MS + 5), "한 시간 뒤엔 또");
  assert.equal(M.postMsg(b, "u:u9", { text: "x" }, T) && M.postMsg(b, "u:u9", { text: "y" }, T) && M.postMsg(b, "u:u9", { text: "z" }, T), null);
  assert.equal(M.unreadRooms(b), 3); assert.equal(M.unreadIn(b, "u:u1"), 4);
  M.markSeen(b, "u:u1"); assert.equal(M.unreadIn(b, "u:u1"), 0); assert.equal(M.unreadRooms(b), 2);
  M.postMsg(b, "bank", { text: "eco", eco: true }, T + 99); M.markSeen(b, "bank"); M.postMsg(b, "bank", { text: "살림", eco: true }, T + 100);
  assert.equal(M.unreadIn(b, "bank"), 0, "쉬운 보기: eco는 안 읽은 수에 안 듦"); assert.equal(M.unreadIn(b, "bank", true), 1);
  const many = M.emptyBox(); for (let i = 0; i < M.ROOMS_MAX + 5; i++) M.postMsg(many, `u:g${i}`, { text: "안녕" }, T + i);
  assert.equal(Object.keys(many.rooms).length, M.ROOMS_MAX); assert.ok(!many.rooms["u:g0"] && many.rooms[`u:g${M.ROOMS_MAX + 4}`], "가장 오래 조용한 방부터 닫음");
});

test("📞 전화는 실제 하루 2통 · 금고 바닥은 그날 처음만 · 날이 바뀌면 다시 · 못 받으면 할 말이 메시지로 · 통화 기록 20개", () => {
  const b = M.emptyBox(), d1 = "2026-12-05", d2 = "2026-12-06";
  assert.equal(M.canCall(b, d1, "vaultShort"), true); M.countCall(b, d1, "vaultShort");
  assert.equal(M.canCall(b, d1, "vaultShort"), false, "금고 바닥 전화는 그날 한 번(그 뒤는 메시지)");
  assert.equal(M.canCall(b, d1, "starUp"), true); M.countCall(b, d1, "starUp");
  assert.equal(M.canCall(b, d1, "storyEnd"), false, "하루 2통");
  assert.equal(M.canCall(b, d2, "vaultShort"), true, "다음 날은 다시");
  const call = { room: "bank", icon: "🏦", name: "은행장", topic: "금고가 바닥났어요", lines: ["여보세요", "금고가 바닥났어요", "동전을 찍어요"], ev: "vaultShort", act: { label: "🏦 은행 열기", at: { app: "bank" } } };
  const m = M.logCall(b, call, false, T); assert.equal(m.call, "missed"); assert.match(m.text, /^못 받은 전화예요\. 금고가 바닥났어요\. 동전을 찍어요$/); assert.equal(M.unreadIn(b, "bank"), 1);
  assert.equal(M.logCall(b, call, true, T + 1).call, "ok");
  for (let i = 0; i < 30; i++) M.logCall(b, call, true, T + 10 + i);
  assert.equal(b.calls.log.length, M.CALL_LOG_MAX);
  assert.equal(M.CALL_DAY_CAP, 2);
});

test("☀️ 아침 모임 3줄: 실제 날짜마다 한 번 · 금고와 지난 모임 견줌 · 지금 손쓸 일 하나 · 쉬운 보기 3줄, 자세히 보기는 물가 줄 · 갈매미가 없으면 안 보냄", () => {
  const empty = World.create(7, seededRandom(3), { wild: true });
  assert.equal(M.postDigest(empty.msgs, empty, "2026-12-05", T), null, "갈매미가 없으면 모임도 없음");
  const w = fresh(); w.bank.vault = 120;
  const m = M.postDigest(w.msgs, w, "2026-12-05", T); assert.ok(m); assert.equal(m.ev, "digest");
  assert.equal(M.postDigest(w.msgs, w, "2026-12-05", T + 5), null, "같은 날 두 번 없음");
  const shown = M.digestShown(m.lines); assert.equal(shown.length, 3); assert.match(shown[0].t, /금고 🪙120$/); for (const l of m.lines) clean(l.t, "아침 모임");
  w.bank.vault = 90; w.wishes = []; const m2 = M.postDigest(w.msgs, w, "2026-12-06", T + 86400000);
  assert.match(m2.lines[0].t, /지난 모임보다 30 줄었어요/);
  assert.match(m2.lines[m2.lines.length - 1].t, /^(🖨️|🤧|💭|🔨|☀️|🏦)/, "손쓸 일 줄(🏦 = 금고 남아돎, 개편 R4)");
  w.bank.short = true; const l = M.digestLines(w, { vault: 90, P: null }); assert.match(l[l.length - 1].t, /금고가 비었어요/, "금고가 바닥이면 그것부터");
  assert.ok(M.digestShown([{ t: "a" }, { t: "물가", eco: true }, { t: "b" }, { t: "c" }]).every(x => !x.eco));
  assert.deepEqual(M.digestShown([{ t: "a" }, { t: "물가", eco: true }, { t: "b" }, { t: "c" }], true).map(x => x.t), ["a", "물가", "b"]);
  assert.ok(M.todayDigest(w.msgs, "2026-12-06")); assert.equal(M.todayDigest(w.msgs, "2026-12-07"), null);
});

test("저장: 메시지·통화 기록·아침 모임 열쇠가 남음 · 상한 안으로 · 예전 저장(없음)과 망가진 값은 빈 상자", () => {
  const w = fresh(); const [a] = w.units;
  for (const m of M.msgsFor("sick", { u: a, first: true }, w)) M.postMsg(w.msgs, m.room, m, T);
  M.postDigest(w.msgs, w, "2026-12-05", T + 1); M.countCall(w.msgs, "2026-12-05", "vaultShort");
  M.logCall(w.msgs, { room: "bank", icon: "🏦", name: "은행장", topic: "t", lines: ["a", "b"], ev: "vaultShort" }, true, T + 2); M.markSeen(w.msgs, "bank");
  const j = JSON.parse(JSON.stringify(w.serialize())), w2 = World.fromJSON(j, seededRandom(4));
  assert.deepEqual(w2.msgs, w.msgs, "그대로 되살아남");
  const old = JSON.parse(JSON.stringify(j)); delete old.msgs; assert.deepEqual(World.fromJSON(old, seededRandom(4)).msgs, M.emptyBox(), "예전 저장");
  const bad = JSON.parse(JSON.stringify(j)); bad.msgs = { rooms: { bank: Array.from({ length: 99 }, (_, i) => ({ at: i, text: "x" })), evil: [{ at: 1, text: "y" }], "u:u1": "no" }, seen: { bank: "x" }, calls: { n: 9, log: [{ at: 1 }] }, digest: 3 };
  const b2 = World.fromJSON(bad, seededRandom(4)).msgs;
  assert.equal(b2.rooms.bank.length, M.ROOM_CAP); assert.ok(!b2.rooms.evil && !b2.rooms["u:u1"]); assert.deepEqual(b2.seen, {}); assert.equal(b2.calls.n, M.CALL_DAY_CAP); assert.deepEqual(b2.calls.log, []); assert.equal(b2.digest, null);
  assert.ok(JSON.stringify(w.msgs).length < 40 * 1024, "작게");
});

test("main.js 연결: 표의 via를 보고 메시지·전화로 보냄(알림 줄 대신) · 하루 예산 그대로 · 아침 모임은 첫 인사 때 · 소원은 메시지", () => {
  assert.match(MAIN, /a\.via === "call" && tryCall\(ev, arg\)/); assert.match(MAIN, /else if \(a\.via\) \{ const show = !big\(ev, arg\) && !advOnlyAlert\(ev, VIEW\.adv\)/);
  assert.match(MAIN, /if \(kind && budget\(ev, world\.time\)\) hud\.status\(first\.text, \{ kind, queue: true, who \}\)/, "얼굴 띠도 하루 6줄 예산 안");
  assert.match(MAIN, /const r = routeOf\(ev\);/); assert.match(MAIN, /world\.on\("greet", \(\) => \{ if \(world === mineM && postDigest\(/);
  assert.match(MAIN, /if \(!sendMsg\("wish", e, "info", text\)\) post\("wish"/);
  assert.match(MAIN, /canCall\(world\.msgs, dailyKey\(new Date\(\)\), ev\)/, "전화는 실제 날짜로 하루 2통");
});

test("검토 고침: 은행장 방은 같은 소식을 실제 한 시간에 한 번 · 금고 바닥 전화는 대출 거절이면 품삯 말을 안 함 · 묶음 소식은 지난 알림에 두 번 안 씀", () => {
  const w = fresh(), b = M.emptyBox();
  for (let i = 0; i < 12; i++) M.postMsg(b, "bank", { text: `금고 ${i}`, ev: "vaultLow" }, T + i * 300_000);   // 5분마다 오르내림 → 한 시간에 1통
  assert.equal(b.rooms.bank.length, 1, "한 시간 안 같은 소식은 하나");
  assert.ok(M.postMsg(b, "bank", { text: "다시", ev: "vaultLow" }, T + 3_600_000), "한 시간 지나면 다시");
  assert.ok(M.postMsg(b, "bank", { text: "참", ev: "vaultOk" }, T + 3_600_001), "다른 소식은 그대로");
  const loan = M.callFor("vaultShort", { kind: "loan" }, w), wage = M.callFor("vaultShort", { kind: "wage" }, w);
  assert.ok(!loan.lines.join(" ").includes("품삯"), "대출 거절로 생긴 바닥은 품삯이 안 밀림");
  assert.ok(wage.lines.join(" ").includes("품삯"));
  assert.match(MAIN, /a\.via && a\.batch\) sendMsg\(ev, arg, null, null, true\)/);
});

test("기준금리 메시지: 은행장 귀띔은 살림 속사정(쉬운 보기에선 숨김), 내가 바꾼 것은 늘 보임", () => {
  const a = M.MSG_KINDS.rateAdvice({ from: 2, to: 2.5, why: "high" })[0], m = M.MSG_KINDS.rateMove({ from: 2, to: 3 })[0];
  assert.match(a.text, /올리는 게 좋겠어요/); assert.match(M.MSG_KINDS.rateAdvice({ from: 3, to: 2.5, why: "low" })[0].text, /내리는 게 좋겠어요/); assert.ok(a.text.length <= 70);
  assert.equal(a.eco, true); assert.ok(!m.eco); assert.equal(M.visibleMsgs([a, m]).length, 1); assert.equal(M.visibleMsgs([a, m], true).length, 2);
});

test("은행장 방 한 시간 상한: 숨은 귀띔 메시지가 내가 바꾼 금리 메시지를 막지 않음(둘 다 한 시간에 한 번)", () => {
  const b = M.emptyBox(), T = 1_000_000, a = M.msgsFor("rateAdvice", { from: 2, to: 2.5, why: "high" }, null)[0], m = M.msgsFor("rateMove", { from: 2.5, to: 3 }, null)[0];
  assert.ok(M.postMsg(b, "bank", a, T)); assert.ok(M.postMsg(b, "bank", m, T + 10), "내가 바꾼 것은 보임");
  assert.equal(M.postMsg(b, "bank", a, T + 20), null); assert.equal(M.postMsg(b, "bank", m, T + 30), null, "같은 갈래는 한 시간에 한 번");
});
