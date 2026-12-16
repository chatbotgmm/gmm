// 💌 손님 엽서(guests.js postcardOf · takeMail · awayGuestLines): 평판을 넉넉히 준 손님만 · 실제 다음 날 이후 첫 다녀온 사이 편지에 · 편지 한 통에 한 장(나머지는 다음 편지로) ·
// 밀린 엽서는 MAIL_MAX장까지 · 저장 · ★5 축하 엽서 묶음 · 글 규칙
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as GU from "../src/world/guests.js";
import { POSTCARDS, POSTCARD_HEAD, POSTCARD_BUNDLE, GUEST_KINDS } from "../src/data/guests.js";
import { ISLAND_DEFAULT } from "../src/world/fame.js";

const fresh = () => { const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.instantBuild = true; w.boatClock = { key: "2026-11-28", hour: 14 }; w.stepBoats(0); w.fame.firstBoat = true; w.maxGuests = 4; return w; };
const leave = (w, slot, done) => { const [g] = w.boatArrive(slot, 1); g.wishes.forEach((x, i) => { x.done = i < done; }); g.stayed = 1; w.guestDepart(g); return g; };

test("평판을 POSTCARD_REP 넘게 준 손님만 엽서 · 다음 날(기기 날짜)부터 · 편지 한 통에 한 장 · 나머지는 다음 편지로", () => {
  const w = fresh();
  const a = leave(w, "a", 2), b = leave(w, "b", 2), c = leave(w, "c", 0);
  assert.ok(GU.guestRep(a) >= GU.POSTCARD_REP); assert.equal(GU.guestRep(c), 0);
  assert.deepEqual(w.fame.mail.map(m => m.gid), [a.gid, b.gid], "평판을 안 준 손님은 엽서 없음");
  assert.equal(w.fame.mail[0].after, "2026-11-29", "다음 날부터");
  assert.equal(GU.takeMail(w.fame, "2026-11-28"), null, "같은 날 편지엔 없음");
  const m1 = GU.takeMail(w.fame, "2026-11-29"); assert.equal(m1.gid, a.gid); assert.equal(w.fame.mail.length, 1, "한 통에 한 장 → 하나는 남음");
  const m2 = GU.takeMail(w.fame, "2026-12-05"); assert.equal(m2.gid, b.gid); assert.equal(GU.takeMail(w.fame, "2026-12-06"), null);
  // 편지 줄: 「💌 몽돌이 조개섬에서 엽서를 보냈어요. "…"」 · {island}는 섬 이름
  const line = GU.awayGuestLines([], [], { ...m1, line: "{island} 바다가 자꾸 생각나요" }, "솔섬").at(-1);
  assert.match(line, /^💌 .+(이|가) .+에서 엽서를 보냈어요\. "솔섬 바다가 자꾸 생각나요"$/, line);
  assert.match(GU.postcardLine({ name: "몽돌", home: "조개섬", line: "{island} 최고" }), new RegExp(`"${ISLAND_DEFAULT} 최고"`), "이름이 없으면 기본 섬 이름");
  assert.deepEqual(GU.awayGuestLines([], [], null), [], "엽서가 없으면 줄 없음");
});

test("밀린 엽서는 MAIL_MAX장까지(오래된 것부터 버림) · 저장하고 다시 열어도 그대로 · 시계가 없으면 아무 편지에나", () => {
  const w = fresh(); for (let i = 0; i < GU.MAIL_MAX + 3; i++) leave(w, `s${i}`, 3);
  assert.equal(w.fame.mail.length, GU.MAIL_MAX);
  const back = World.fromJSON(JSON.parse(JSON.stringify(w.serialize(Date.now()))), seededRandom(1));
  assert.deepEqual(back.fame.mail, w.fame.mail);
  const f = { mail: [] }; GU.queueMail(f, { gid: "g1", name: "보리", home: "솔섬", kind: "traveler", line: "안녕", after: "" }); assert.ok(GU.takeMail(f, "2026-01-01"));
  const w2 = fresh(); w2.boatClock = null; const [g] = w2.boatArrive("q", 1); g.wishes.forEach(x => { x.done = true; }); w2.guestDepart(g); assert.equal(w2.fame.mail.at(-1).after, "");
});

test("엽서 글은 손님 종류마다 · 손님마다 같은 답 · 반한 손님 표시 · 글 규칙(괄호 없음, 해요체)", () => {
  for (const k of GUEST_KINDS) { assert.ok(POSTCARDS[k.id]?.length >= 2, k.id); for (const t of POSTCARDS[k.id]) { assert.doesNotMatch(t, /[()]/); assert.match(t, /요$/, `엽서는 해요체: ${t}`); assert.ok(t.length <= 30, t); } }
  for (const t of [POSTCARD_HEAD, POSTCARD_BUNDLE.head, POSTCARD_BUNDLE.line]) assert.doesNotMatch(t, /[()]/);
  const w = fresh(), g = { gid: "g7", name: "보리", home: "솔섬", kind: "gourmet", delight: true };
  const p1 = GU.postcardOf(w, g, 5), p2 = GU.postcardOf(w, g, 5); assert.deepEqual(p1, p2); assert.ok(POSTCARDS.gourmet.includes(p1.line)); assert.equal(p1.delight, 1);
  assert.equal(GU.postcardOf(w, g, 1), null);
});

test("★5: 첫 갈매미 동상의 주인공을 정하고 그동안 다녀간 손님들의 축하 엽서 묶음이 다음 날 편지로", () => {
  const w = fresh(); w.summon(); const first = w.units.slice().sort((a, b) => (a.bornDay - b.bornDay) || (+a.unitId.slice(1) - +b.unitId.slice(1)))[0];
  w.fame.stars = 4; w.fame.rep = 999; for (const id of ["s5.forms", "s5.gulls", "s5.ended", "s5.kinds"]) w.fame.met[id] = true;
  const ups = []; w.on("starUp", e => ups.push(e.stars)); w.stepStars();
  assert.deepEqual(ups, [5]); assert.deepEqual(w.fame.statue, { name: first.name, form: "기본" });
  const m = w.fame.mail.find(x => x.bundle); assert.ok(m); assert.equal(m.after, "2026-11-29");
  assert.match(GU.postcardLine(m), new RegExp(POSTCARD_BUNDLE.head.replace(/[.]/g, "\\.")));
  const back = World.fromJSON(JSON.parse(JSON.stringify(w.serialize(Date.now()))), seededRandom(1)); assert.deepEqual(back.fame.statue, w.fame.statue);
});

test("★1이 되면 섬 이름 간판(기본 이름) · 바꾸기는 갈매미 이름 규칙 · 옛 저장(이미 ★1 이상)도 기본 이름", () => {
  const w = fresh(); assert.equal(w.renameIsland("솔섬").ok, false, "★1 전에는 못 지음");
  w.fame.rep = 5; for (const id of ["s1.guest", "s1.gulls", "s1.deco"]) w.fame.met[id] = true; w.stepStars(); assert.equal(w.fame.stars, 1); assert.equal(w.fame.islandName, ISLAND_DEFAULT);
  const names = []; w.on("islandName", e => names.push(e.name));
  assert.deepEqual(w.renameIsland("  솔바람섬 "), { ok: true, reason: "", name: "솔바람섬" }); assert.deepEqual(names, ["솔바람섬"]);
  assert.equal(w.renameIsland("<b>섬</b>").ok, false); assert.equal(w.renameIsland("아주아주긴섬이름이에요").ok, false); assert.equal(w.renameIsland("").ok, false);
  assert.equal(w.fame.islandName, "솔바람섬");
  const j = JSON.parse(JSON.stringify(w.serialize(Date.now()))); delete j.fame; j.rank = 2; assert.equal(World.fromJSON(j, seededRandom(1)).fame.islandName, ISLAND_DEFAULT);
});

test("★5 축하 묶음은 엽서가 밀려도 버리지 않음(손님이 편지보다 자주 떠나는 섬) · 받을 때가 되면 다른 엽서보다 먼저", () => {
  const f = { mail: [] }, pc = i => ({ gid: `g${i}`, name: `손님${i}`, home: "솔섬", kind: "traveler", line: "안녕", after: "2026-11-29" });
  for (let i = 0; i < GU.MAIL_MAX; i++) GU.queueMail(f, pc(i));
  GU.queueMail(f, { gid: "all", name: "손님들", home: "", kind: "traveler", line: POSTCARD_BUNDLE.line, after: "2026-12-01", bundle: 1 });
  assert.equal(f.mail.length, GU.MAIL_MAX); assert.ok(f.mail.some(m => m.bundle), "꽉 차도 묶음은 남고 가장 오래된 엽서가 빠짐");
  // 날마다 편지 한 통(엽서 한 장) · 그날 손님 둘이 엽서를 남김: 엽서는 늘 밀림
  const got = []; let k = 100;
  for (const day of ["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02"]) { const m = GU.takeMail(f, day); got.push(m?.bundle ? "묶음" : m?.gid); GU.queueMail(f, pc(k++)); GU.queueMail(f, pc(k++)); assert.ok(f.mail.length <= GU.MAIL_MAX); }
  assert.equal(got[2], "묶음", `받을 날에 묶음부터: ${got.join(" ")}`); assert.ok(!got.slice(0, 2).includes("묶음"), "받을 날 전에는 안 옴");
  assert.ok(!f.mail.some(m => m.bundle), "한 번만");
});
