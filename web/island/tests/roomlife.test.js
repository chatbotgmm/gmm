// 방 안 갈매미 생활(render/roomLife.js) 시험: 칸 지도·길찾기·자리 고르기·씨앗 결정성·자는/아픈 갈매미 제자리·움직임 줄이기. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { RoomLife, roomMap, rlPath, rlWaypoints, rlRng, rlSeed, bubbleFits, roleOf, RLIFE } from "../src/render/roomLife.js";
import * as F from "../src/world/furniture.js";
import { FURNITURE } from "../src/data/catalog.js";

const DT = 1 / 30;
const WALK = 0.168 * RLIFE.OUT_ANIM;                                                   // 기본 갈매미의 섬 걷기 속도(World.applyProfile과 같은 셈)
/** 자동 배치로 가구를 놓은 집 */
function house(defId, ids) { const b = { defId, interior: {} }; F.room(b); for (const id of ids) F.autoPlace(null, b, id); return b; }
const cottage = () => house("cottage", ["rug", "table", "chair", "sofa", "bookshelf", "plant", "floorLamp", "bed", "bed", "oven"]);
const unit = (id, extra = {}) => ({ unitId: id, insideAct: "enter", useFurni: null, walkSpeed: WALK, ...extra });
/** secs초 동안 생활을 돌리며 매 걸음 fn(life, t) */
function run(life, units, levels, secs, fn, { time = 100, shown = 0 } = {}) {
  life.sync(units, levels, time, shown);
  for (let i = 1; i <= Math.round(secs / DT); i++) { life.step(DT); if (i % 30 === 0) life.sync(units, levels, time + i * DT, shown); fn?.(life, i * DT); }
}
const walkable = (m, x, z) => x >= 0 && z >= 0 && x < m.w && z < m.d && m.walk[z * m.w + x] === 1;

test("칸 지도: 가구(깔개 빼고)·계단 칸은 못 걷고, 들를 곳은 모두 걸을 수 있는 칸에 섬", () => {
  const b = cottage(), ls = F.levels(b), m = roomMap(ls[0], ls, 0), L = ls[0];
  for (const o of L.furniture) { const s = F.size(o.id, o.rot); if (FURNITURE[o.id].layer === "floor") continue;   // 깔개 칸은 위에 테이블이 있을 수 있음
    for (let dz = 0; dz < s.d; dz++) for (let dx = 0; dx < s.w; dx++) assert.equal(walkable(m, o.x + dx, o.z + dz), false, `${o.id} 칸`); }
  const rug = L.furniture.find(o => o.id === "rug"), rs = F.size(rug.id, rug.rot), onRug = [];
  for (let dz = 0; dz < rs.d; dz++) for (let dx = 0; dx < rs.w; dx++) if (!L.furniture.some(o => o !== rug && FURNITURE[o.id].layer !== "floor" && F.size(o.id, o.rot) && o.x <= rug.x + dx && rug.x + dx < o.x + F.size(o.id, o.rot).w && o.z <= rug.z + dz && rug.z + dz < o.z + F.size(o.id, o.rot).d)) onRug.push(walkable(m, rug.x + dx, rug.z + dz));
  assert.ok(onRug.length && onRug.every(Boolean), "깔개만 있는 칸은 걸을 수 있음");
  const st = L.stairs; for (let x = st.x; x < st.x + st.w; x++) assert.equal(walkable(m, x, st.z), false, "계단 칸");
  assert.ok(m.spots.length >= 6, `들를 곳 ${m.spots.length}`);
  for (const s of m.spots) assert.ok(walkable(m, s.x, s.z), `${s.id} 설 칸 ${s.x},${s.z}`);
  const kinds = new Set(m.spots.map(s => s.kind));
  for (const k of ["sit", "read", "table", "window", "stairs", "door"]) assert.ok(kinds.has(k), `${k} 자리`);
  assert.deepEqual([m.entry.x, m.entry.z], F.doorCell(L, L.doors.find(d => d.to === "exit")), "입구 = 현관 앞 칸");
  const up = roomMap(ls[1], ls, 1); assert.ok(up.entry, "2층 입구(계단 구멍 옆)");
  assert.ok(up.spots.some(s => s.kind === "stairs"), "2층에도 계단 자리");
  const kit = roomMap(ls[2], ls, 2); assert.deepEqual([kit.entry.x, kit.entry.z], F.doorCell(ls[2], ls[2].doors[0]), "부엌 입구 = 거실로 가는 문");
});

test("길찾기: 가구를 지나지 않고, 대각선으로 가구 모서리를 자르지 않음", () => {
  const b = cottage(), ls = F.levels(b);
  for (let li = 0; li < ls.length; li++) {
    const m = roomMap(ls[li], ls, li), cells = []; for (let z = 0; z < m.d; z++) for (let x = 0; x < m.w; x++) if (walkable(m, x, z)) cells.push([x, z]);
    let found = 0;
    for (const a of cells) for (const c of cells) {
      const p = rlPath(m, a[0], a[1], c[0], c[1]); if (!p) continue; found++;
      let [px, pz] = a;
      for (const [x, z] of p) {
        assert.ok(walkable(m, x, z), `칸 ${x},${z}`); assert.ok(Math.abs(x - px) <= 1 && Math.abs(z - pz) <= 1, "이웃 칸");
        if (x !== px && z !== pz) assert.ok(walkable(m, x, pz) && walkable(m, px, z), `대각선 ${px},${pz}→${x},${z}`);
        [px, pz] = [x, z];
      }
      const w = rlWaypoints(m, a[0] + 0.5, a[1] + 0.5, p, c[0] + 0.5, c[1] + 0.5);   // 칸 건너지르기도 가구에서 RADIUS 넘게 떨어짐
      let x0 = a[0] + 0.5, z0 = a[1] + 0.5;
      for (let i = 0; i < w.length; i += 2) { const n = 20; for (let k = 0; k <= n; k++) { const x = x0 + (w[i] - x0) * k / n, z = z0 + (w[i + 1] - z0) * k / n; assert.ok(walkable(m, Math.floor(x), Math.floor(z)), `곧은 길 ${x.toFixed(2)},${z.toFixed(2)}`); } x0 = w[i]; z0 = w[i + 1]; }
    }
    assert.ok(found > cells.length, `층 ${li}: 길 ${found}`);
  }
  const m = roomMap(ls[0], ls, 0), o = ls[0].furniture.find(x => x.id === "table");
  assert.equal(rlPath(m, 0, 4, o.x, o.z), null, "가구 칸으로는 못 감");
});

test("자리 고르기: 들어오면 쓰는 가구(시뮬이 고른 것)부터, 그 뒤엔 여러 곳을 돌며 쓰는 가구에 자주 돌아옴", () => {
  const b = cottage(), ls = F.levels(b), chair = ls[0].furniture.find(o => o.id === "chair");
  const life = new RoomLife(); life.sync([], ls, 0, 0);                             // 방을 먼저 열어 둠 → 그 뒤에 들어온 갈매미
  const u = unit("u1", { useFurni: chair }), seen = [];
  let firstStop = null;
  run(life, [u], ls, 240, l => { const G = l.get("u1"); if (G.mode === "stop" && seen[seen.length - 1] !== G.act + (G.spot?.id || "")) { seen.push(G.act + (G.spot?.id || "")); firstStop ??= G; } });
  const G = life.get("u1");
  assert.ok(seen[0].startsWith("sit"), `첫 자리 ${seen[0]}`);
  const acts = new Set(seen.map(s => s.replace(/[:\d]+$/, "").replace(/sit.*/, "sit")));
  assert.ok(seen.length >= 15, `4분에 들른 곳 ${seen.length}`);
  assert.ok(acts.size >= 5, `하는 것 ${[...acts]}`);
  const mainId = life.maps[0].byObj.get(chair).id, mainN = seen.filter(s => s.endsWith(mainId)).length;
  assert.ok(mainN >= 3, `쓰는 의자 ${mainN}번`);
  assert.equal(G.li, 0);
});

test("씨앗: 같은 갈매미·같은 방문이면 똑같이 살고, 다른 방문이면 다르게. Math.random·world.rnd 안 씀", () => {
  const trace = time => { const b = cottage(), ls = F.levels(b), life = new RoomLife(), out = [], us = [unit("u1", { useFurni: ls[0].furniture.find(o => o.id === "chair") }), unit("u2")];
    run(life, us, ls, 90, (l, t) => { if (Math.round(t / DT) % 15 === 0) for (const id of ["u1", "u2"]) { const G = l.get(id); out.push(`${id}:${G.act}:${G.x.toFixed(3)},${G.z.toFixed(3)}`); } }, { time }); return out.join("|"); };
  const keep = Math.random; Math.random = () => { throw new Error("Math.random을 썼음"); };
  try {
    const a = trace(500), b = trace(500), c = trace(501);
    assert.equal(a, b, "같은 씨앗 = 같은 하루"); assert.notEqual(a, c, "다른 방문 = 다른 하루");
  } finally { Math.random = keep; }
  assert.notEqual(rlSeed("u1", 5), rlSeed("u2", 5)); assert.equal(rlRng(7)(), rlRng(7)());
});

test("시뮬 값은 그대로: 생활이 u를 바꾸지 않음", () => {
  const b = cottage(), ls = F.levels(b), chair = ls[0].furniture.find(o => o.id === "chair");
  const us = [unit("u1", { useFurni: chair, timer: 9, emoteT: 0, emoteText: "" }), unit("u2", { insideAct: "warm" })], before = JSON.stringify(us);
  run(new RoomLife(), us, ls, 60);
  assert.equal(JSON.stringify(us), before);
});

test("침대 쓰는 갈매미(낮잠·아픔)는 침대 그대로, 침대 없이 자거나 아픈 갈매미는 제자리에서 앉아 쉼", () => {
  const b = cottage(), ls = F.levels(b), bed = ls[1].furniture.find(o => FURNITURE[o.id].use === "sleep");
  const life = new RoomLife(), us = [unit("s1", { insideAct: "sleep", useFurni: bed }), unit("s2", { insideAct: "sleep" }), unit("s3", { insideAct: "sick", sick: { left: 9 } })];
  const start = {}; let moved = 0;
  run(life, us, ls, 120, l => { for (const u of us) { const G = l.get(u.unitId); const p = `${G.x.toFixed(3)},${G.z.toFixed(3)},${G.mode}`; start[u.unitId] ??= p; if (start[u.unitId] !== p) moved++; } });
  assert.equal(moved, 0, "2분 동안 아무도 안 움직임");
  assert.equal(life.get("s1").mode, "bed"); assert.equal(life.get("s1").li, 1, "침대가 있는 2층");
  assert.equal(life.get("s2").mode, "hold"); assert.equal(life.get("s2").act, "doze"); assert.equal(life.get("s2").label, "꾸벅꾸벅 졸기");
  assert.equal(life.get("s3").act, "sick"); assert.equal(life.get("s3").label, "아파서 쉬기");
  assert.equal(roleOf(us[2], ls).role, "sick");
  const ill = new RoomLife(); run(ill, [unit("s4", { insideAct: "sick", sick: { left: 9 }, useFurni: bed })], ls, 5);
  assert.equal(ill.get("s4").mode, "bed"); assert.equal(ill.get("s4").label, "아파서 쉬기", "아파서 침대에 누우면 「낮잠」이 아니라 아파서 쉬기");
});

test("자러 들어온 갈매미: 입구에서 침대 옆까지 걸어간 뒤 침대로(room.js가 눕힘)", () => {
  const b = cottage(), ls = F.levels(b), bed = ls[1].furniture.find(o => FURNITURE[o.id].use === "sleep");
  const life = new RoomLife(); life.sync([], ls, 0, 1);
  const u = unit("s1", { insideAct: "sleep", useFurni: bed }); let walked = 0, bedAt = null;
  run(life, [u], ls, 30, (l, t) => { const G = l.get("s1"); if (G.mode === "walk") walked++; if (G.mode === "bed" && bedAt == null) bedAt = t; }, { shown: 1 });
  assert.ok(walked > 10, "걸어감"); assert.ok(bedAt != null && bedAt < 20, `침대까지 ${bedAt}초`); assert.equal(life.get("s1").mode, "bed");
});

test("둘이 있어도 한 칸에 겹치지 않고, 한 의자에 둘이 앉지 않고, 가끔 마주 보고 수다", () => {
  const b = cottage(), ls = F.levels(b), life = new RoomLife(), us = [unit("u1"), unit("u2"), unit("u3")];
  let minD = 9, shared = 0, chats = 0, said = new Set();
  run(life, us, ls, 600, l => {
    const G = us.map(u => l.get(u.unitId));
    for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) {
      const a = G[i], c = G[j]; if (a.seat && c.seat && a.seat === c.seat) shared++;
      if (!a.seat && !c.seat && a.mode !== "seatIn" && c.mode !== "seatIn" && a.mode !== "seatOut" && c.mode !== "seatOut") minD = Math.min(minD, Math.hypot(a.x - c.x, a.z - c.z));
    }
    for (const g of G) { if (g.act === "chat" && g.sayT > 2.35) chats++; if (g.sayT > 0) said.add(g.say); }
  });
  assert.equal(shared, 0, "한 좌석에 둘");
  assert.ok(minD >= 0.5, `가장 가까웠던 거리 ${minD.toFixed(2)}칸`);
  assert.ok(chats >= 2, `10분에 수다 ${chats}번`);
  assert.ok([...said].some(s => /그치|응응|그러게|쉬는 중|예쁘더라|♪♪|😊/.test(s)), `대답 ${[...said]}`);
});

test("움직임 줄이기: 깡충·파닥파닥 없음, 더 느리게 걷고 더 오래 멈춤", () => {
  const stats = calm => { const b = cottage(), ls = F.levels(b), life = new RoomLife(); life.calm = calm; const acts = new Set(); let walkT = 0, stops = 0, prev = "", maxV = 0, lx = null, lz = null;
    run(life, [unit("u1")], ls, 600, l => { const G = l.get("u1"); acts.add(G.act); if (G.mode === "walk") walkT += DT; if (G.mode === "stop" && prev !== "stop") stops++; prev = G.mode;
      if (lx != null && G.mode === "walk") maxV = Math.max(maxV, Math.hypot(G.x - lx, G.z - lz) / DT); lx = G.x; lz = G.z; });
    return { acts, walkT, stops, maxV }; };
  const n = stats(false), c = stats(true);
  assert.ok(n.acts.has("hop") || n.acts.has("flap"), `보통엔 깡충·파닥파닥 ${[...n.acts]}`);
  assert.ok(!c.acts.has("hop") && !c.acts.has("flap"), `줄이기 ${[...c.acts]}`);
  assert.ok(c.stops < n.stops * 0.8, `멈춘 횟수 ${n.stops} → ${c.stops}`);
  assert.ok(c.maxV < n.maxV * 0.8, `가장 빠른 걸음 ${n.maxV.toFixed(2)} → ${c.maxV.toFixed(2)}칸/초`);
  assert.ok(n.maxV <= RLIFE.SPEED_MAX + 1e-6 && n.maxV >= RLIFE.SPEED_MIN * 0.9, `걸음 ${n.maxV}`);
});

test("몸 녹이는 갈매미: 오븐이 있는 층에서 오븐·앉을 곳 둘레만(깡충 없이)", () => {
  const b = cottage(), ls = F.levels(b), life = new RoomLife(), acts = new Set();
  run(life, [unit("w1", { insideAct: "warm" })], ls, 300, l => { const G = l.get("w1"); if (G.mode === "stop") acts.add(G.act); });
  const G = life.get("w1"); assert.equal(ls[G.li].furniture.some(o => o.id === "oven"), true, `층 ${ls[G.li].name}`);
  assert.ok(acts.has("warm"), `하는 것 ${[...acts]}`);
  for (const a of acts) assert.ok(["warm", "sit", "rest"].includes(a), `몸 녹이는 중에 ${a}`);
  assert.ok(life.get("w1").label === "" || /몸 녹이기|쉬기|뒹굴|앉아/.test(life.get("w1").label));
});

test("나가기: 시뮬에서 나가면 입구까지 걸어가 사라짐(보는 층), 다른 층이면 바로", () => {
  const b = cottage(), ls = F.levels(b), life = new RoomLife(), us = [unit("u1"), unit("u2", { useFurni: ls[1].furniture.find(o => o.id === "bed"), insideAct: "sleep" })];
  life.sync(us, ls, 0, 0); for (let i = 0; i < 90; i++) life.step(DT);
  life.sync([], ls, 3, 0);
  assert.equal(life.get("u2"), undefined, "2층 갈매미는 바로 사라짐");
  const G = life.get("u1"); assert.ok(G && G.leaving, "1층 갈매미는 걸어 나감");
  let t = 0, flagged = false; life.dirty = false;
  while (life.get("u1") && t < RLIFE.LEAVE_MAX + 2) { life.step(DT); t += DT; if (G.gone) { flagged = life.dirty; break; } if (Math.round(t / DT) % 30 === 0) life.sync([], ls, 3 + t, 0); }
  assert.ok(G.gone, `${t.toFixed(1)}초 뒤에도 안 사라짐`);
  assert.equal(flagged, true, "사라진 그 걸음에 dirty(room.js가 바로 모델을 뗌)");
  life.sync([], ls, 3 + t, 0); assert.equal(life.get("u1"), undefined, "다음 맞춤에서 빠짐");
  const e = life.maps[0].entry; assert.ok(Math.hypot(G.x - e.px, G.z - e.pz) < 0.6 || t >= RLIFE.LEAVE_MAX, `입구에서 사라짐 ${G.x},${G.z}`);
});

test("가구를 옮기면 지도를 다시: 걷던 갈매미는 새 가구 칸을 피함", () => {
  const b = house("house", ["table", "chair"]), ls = F.levels(b), life = new RoomLife(), u = unit("u1");
  life.sync([u], ls, 0, 0); for (let i = 0; i < 60; i++) life.step(DT);
  assert.ok(F.place({ items: {}, emit() {} }, b, "bookshelf", 0, 0, 0) || (F.room(b).stash.bookshelf = 1, F.place({ items: {}, emit() {} }, b, "bookshelf", 0, 0, 0)), "책장 놓기");
  life.fit(ls); const m = life.maps[0]; assert.equal(walkable(m, 0, 0), false);
  run(life, [u], ls, 60, l => { const G = l.get("u1"); if (!G.seat && G.mode !== "seatIn" && G.mode !== "seatOut") assert.ok(walkable(m, Math.floor(G.x), Math.floor(G.z)), `가구 칸 ${G.x},${G.z}`); });
});

test("말풍선: 책 읽기 말은 책장 앞일 때만, 나머지 말은 그대로", () => {
  assert.equal(bubbleFits("📖 재밌다", { act: "read" }), true);
  assert.equal(bubbleFits("📖 재밌다", { act: "window" }), false);
  assert.equal(bubbleFits("📚 음…", { act: "sit" }), false);
  assert.equal(bubbleFits("☕ 편하다", { act: "window" }), true);
  assert.equal(bubbleFits("📖 재밌다", undefined), true, "생활이 없으면 시뮬 말 그대로");
});

test("「지금 안에」 말: 걷는 중엔 비우고, 멈추면 보이는 하기. 괄호·가운뎃점 없음", () => {
  const b = cottage(), ls = F.levels(b), life = new RoomLife(), labels = new Set(); let walkLabel = 0;
  run(life, [unit("u1", { useFurni: ls[0].furniture.find(o => o.id === "bookshelf") }), unit("u2")], ls, 300, l => { for (const id of ["u1", "u2"]) { const G = l.get(id); if (G.mode === "walk" && G.label) walkLabel++; if (G.label) labels.add(G.label); } });
  assert.equal(walkLabel, 0);
  assert.ok(labels.size >= 4, [...labels].join(", "));
  for (const s of labels) assert.ok(!/[()·]/.test(s), s);
});

test("서로 막혀도 오래 서 있지 않음: 마주치면 한쪽이 비켜서고, 멈춰 선 갈매미는 돌아감(예전엔 3초씩 서 있다 포기)", () => {
  let walkT = 0, frozenT = 0, longest = 0;
  for (const seed of [0, 1]) {
    const b = cottage(), ls = F.levels(b), life = new RoomLife(), us = [unit(`a${seed}`), unit(`b${seed}`)], last = new Map(), runT = new Map();
    run(life, us, ls, 600, l => { for (const u of us) { const G = l.get(u.unitId), p = last.get(G.id), moved = !p || Math.hypot(G.x - p[0], G.z - p[1]) > 1e-4; last.set(G.id, [G.x, G.z]);
      if (G.mode === "walk") { walkT += DT; if (!moved) { frozenT += DT; runT.set(G.id, (runT.get(G.id) || 0) + DT); longest = Math.max(longest, runT.get(G.id)); continue; } }
      runT.set(G.id, 0); } }, { time: 1000 + seed });
  }
  assert.ok(longest < 2, `걷다가 가장 오래 멈춰 선 시간 ${longest.toFixed(1)}초`);
  assert.ok(frozenT / walkT < 0.15, `걷기 중 멈춰 선 비율 ${(frozenT / walkT * 100).toFixed(0)}%`);
});

test("수다: 상대는 수다가 끝날 때까지 그 자리에, 수다 말은 시뮬 말보다 먼저 보이게(sayChat)", () => {
  const b = cottage(), ls = F.levels(b), life = new RoomLife(), us = [unit("u1"), unit("u2")];
  let chats = 0, walkedOff = 0, flagged = 0;
  run(life, us, ls, 600, l => { for (const u of us) { const G = l.get(u.unitId);
    if (G.act === "chat" && G.chatWith && G.t > 0.7 && G.chatWith.mode === "walk") walkedOff++;
    if (G.act === "chat" && G.partner && Math.abs(G.sayT - 2.4) < 1e-6) { chats++; if (G.sayChat) flagged++; } } });
  assert.ok(chats >= 2, `수다 ${chats}번`);
  assert.equal(flagged, chats, "수다 말은 sayChat");
  assert.equal(walkedOff, 0, "상대가 먼저 걸어가 혼자 수다 떤 걸음 수");
});

test("방을 열 때 이미 쓰는 가구에 있던 갈매미: 멈춤이 끝나면 다른 곳으로(내려오자마자 같은 의자에 다시 앉지 않음)", () => {
  let again = 0;
  for (const kind of ["chair", "sofa", "bookshelf"]) for (let s = 0; s < 20; s++) {
    const b = house("cottage", ["table", "chair", "sofa", "bookshelf", "plant"]), ls = F.levels(b), o = ls[0].furniture.find(x => x.id === kind);
    const life = new RoomLife(), u = unit("u" + s, { useFurni: o }); life.sync([u], ls, 1000 + s, 0);
    const G = life.get(u.unitId), mainId = life.maps[0].byObj.get(o).id; let pm = G.mode, next = null;
    for (let i = 0; i < 40 * 30 && next == null; i++) { life.step(DT); if (G.mode === "stop" && pm !== "stop") next = G.spot?.id ?? G.act; pm = G.mode; }
    if (next === mainId) again++;
  }
  assert.equal(again, 0, `바로 같은 자리로 돌아감 ${again}/60`);
});

test("수다: 앉은 상대에게는 등 뒤가 아니라 앞이나 옆에서 말을 걺(앉은 갈매미는 돌아보지 못함)", () => {
  let seated = 0, back = 0;
  for (let s = 0; s < 8; s++) {
    const b = house("cottage", ["table", "chair", "sofa", "bookshelf", "plant"]), ls = F.levels(b), life = new RoomLife(), seen = new Set();
    const us = [unit("a" + s, { useFurni: ls[0].furniture.find(o => o.id === "chair") }), unit("b" + s, { useFurni: ls[0].furniture.find(o => o.id === "sofa") })];
    run(life, us, ls, 300, l => { for (const G of l.list) if (G.chatWith?.seat && G.act === "chat" && G.sayT > 2.3 && !seen.has(G.id + G.saySeq)) { seen.add(G.id + G.saySeq); seated++;
      const st = G.chatWith.seat, dx = G.x - st.x, dz = G.z - st.z; if (Math.sin(st.yaw) * dx + Math.cos(st.yaw) * dz < -0.1 * Math.hypot(dx, dz)) back++; } }, { time: 50 + s });
  }
  assert.ok(seated >= 5, `앉은 상대와 수다 ${seated}번`);
  assert.equal(back, 0, `등 뒤에서 ${back}번`);
});
