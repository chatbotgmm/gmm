// 🐦 갈매미끼리 겹침 재기: 진짜 월드(World.js)를 게임 걸음(dt 0.05초)으로 돌리며 겹친 둘(거리 < 두 몸 반지름 합 × 0.8)을 셈.
//  · 섬: 보이는 갈매미·손님(건물 안·들림·배·헤엄 빼고), 높이 차 0.5칸 넘으면(다리 위·아래) 안 셈. 어디서 겹쳤나: 문 앞·다리·좁은 길(한 칸)·벤치·길(포장)·들판
//    + 둘 다 서 있음 / 하나만 걸음 / 둘 다 걸음
//  · 안: 들여다보기(render/peekLife.js, 카페·시장·은행·병원·들르는 곳)와 방(render/roomLife.js, 집) — 화면 연출을 그대로 돌려(1초마다 sync, 매 걸음 step) 셈
//  · 사용:
//    node tools/crowdsim.mjs make <폴더> [날=8] [씨앗=1,2]      — famesim 열심히 판으로 마을을 키워 저장(save_s<n>.json). 앞뒤 견줄 때 같은 저장에서 시작하려고
//    node tools/crowdsim.mjs measure <폴더> [초=600] [씨앗=1,2]  — 저장마다 접속 셋(9시·14시·20시)을 초만큼 돌려 재기 → 표 + <폴더>/crowd_<라벨>.json(겹친 곳 목록)
//    CROWD_LABEL=before|after (결과 파일 이름)
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { simulate } from "./famesim.mjs";
const WALK_SCALE = 2.2, RUN_SCALE = 1.5;                                          // render/characters.js(three를 불러서 node에서 못 씀)와 같은 값
import { PeekLife } from "../src/render/peekLife.js";
import { RoomLife } from "../src/render/roomLife.js";
import { interiorOf } from "../src/world/interiors.js";
import { PeekLog } from "../src/world/peekLog.js";
import { BUILDINGS } from "../src/data/catalog.js";
import { cafeQueueOf } from "../src/world/cafe.js";
import { dealQueueOf } from "../src/world/counter.js";
import * as F from "../src/world/furniture.js";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const CHARS = JSON.parse(readFileSync(join(HERE, "../assets/gulls/chars.json"), "utf8"));
const bodyR = o => 0.16 * (o.scale || 1) + 0.08;                                   // World.separate와 같은 몸 반지름(모델 크기 scale)
const OVER = 0.8;
let peekDbgN = 0;                                                                   // CROWD_PEEKDBG 표본 세기
const TRACE = process.env.CROWD_TRACE ? process.env.CROWD_TRACE.split(",").map((v, i) => i < 2 ? v : +v) : null;
const [mode, dir = ".", a3, a4] = process.argv.slice(2);



function visibleBodies(w) {
  const us = w.units.filter(u => !u.insideBuildingId && u.state !== "Held" && !u.sailing && !u.swimming).map(u => ({ o: u, id: u.unitId, moving: !!(u.path && u.pathIndex < u.path.length) && !(u.yieldT > 0), sit: u.state === "Sit", st: u.state }));
  const gs = w.guests.filter(g => g.state === "idle" || g.state === "walk").map(g => ({ o: g, id: g.gid, moving: g.state === "walk" && !(g.yieldT > 0), sit: false, st: "guest-" + g.state, guest: true }));
  return us.concat(gs);
}
function placeOf(w, x, z) {
  const g = w.grid, cx = Math.floor(x), cz = Math.floor(z);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (g.doorOwner(cx + dx, cz + dz) && Math.abs(dx) + Math.abs(dz) <= 1) return "door";
  const c = g.get(cx, cz); if (!c) return "?";
  { const b = c.occupiedId && w.buildings.get(c.occupiedId); if (b && (BUILDINGS[b.defId]?.bridge || BUILDINGS[b.defId]?.dock)) return "bridge"; }
  const st = (ax, az) => g.canStep(cx, cz, ax, az);
  if ((!st(cx + 1, cz) && !st(cx - 1, cz)) || (!st(cx, cz + 1) && !st(cx, cz - 1))) return "narrow";
  if (w.roads?.net?.has?.(g.index(cx, cz))) return "road";
  return "open";
}
function measure(save, seed, secs) {
  const w = World.fromJSON(JSON.parse(JSON.stringify(save)), seededRandom(seed * 31 + 7));
  w.applyCharacterProfiles(CHARS, WALK_SCALE, RUN_SCALE); w.realNow = () => 0;
  const log = new PeekLog(); log.attach(w);
  const dt = 0.05, SAMPLE = 0.25, res = { seed, gulls: w.units.length, guests: 0, samples: 0, bodySec: 0, overPairSec: 0, overMax: 0, byPlace: {}, byMotion: {}, byState: {}, spots: [], stepMs: [], peek: { gSec: 0, overSec: 0, byKind: {} }, room: { gSec: 0, overSec: 0 }, starve: 0 };
  const peeks = new Map(), rooms = new Map();
  const sessions = [[9, false], [14, false], [20, true]];
  let t = 0;
  for (const [hour, night] of sessions) {
    w.hour = hour; w.isNight = night;
    for (let st = 0; st < secs; st += dt) {
      w.hour = hour + st / 3600; t += dt;
      const t0 = performance.now(); w.update(dt); res.stepMs.push(performance.now() - t0);
      // 안: 1초마다 sync
      if (Math.floor(t) !== Math.floor(t - dt)) syncInside(w, log, peeks, rooms);
      for (const p of peeks.values()) p.life.step(dt); for (const r of rooms.values()) r.life.step(dt);
      if (TRACE && t >= TRACE[2] && t <= TRACE[3] && Math.floor(t * 4) !== Math.floor((t - dt) * 4)) {   // CROWD_TRACE=갈매미1,갈매미2,시작초,끝초 → 둘의 상태
        const f = u => !u ? "-" : `${u.unitId} ${u.state} (${u.x.toFixed(2)},${u.z.toFixed(2)}) h${(u.heading ?? 0).toFixed(2)} pi${u.pathIndex}/${u.path?.length ?? "-"} tgt${u.path?.[u.pathIndex]?.join(",") ?? ""} goal${u.goal ? u.goal.x + "," + u.goal.z : ""} wait${(u.waitT || 0).toFixed(2)} pass${(u.passT || 0).toFixed(2)}${u.passId || ""} in${u.insideBuildingId || ""}`;
        const a = w.units.find(u => u.unitId === TRACE[0]), b = w.units.find(u => u.unitId === TRACE[1]); console.log(t.toFixed(2), a && b ? Math.hypot(a.x - b.x, a.z - b.z).toFixed(2) : "", "|", f(a), "|", f(b)); }
      if (Math.floor(t / SAMPLE) === Math.floor((t - dt) / SAMPLE)) continue;
      res.samples++;
      const B = visibleBodies(w); res.bodySec += B.length * SAMPLE; let n = 0;
      for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
        const A = B[i].o, C = B[j].o, d = Math.hypot(A.x - C.x, A.z - C.z), need = (bodyR(A) + bodyR(C)) * OVER;
        if (d >= need || Math.abs((A.y ?? 0) - (C.y ?? 0)) > 0.5) continue;
        n++; res.overPairSec += SAMPLE;
        const place = B[i].sit && B[j].sit ? "bench" : placeOf(w, (A.x + C.x) / 2, (A.z + C.z) / 2), mot = B[i].moving && B[j].moving ? "both-walk" : B[i].moving || B[j].moving ? "one-walk" : "both-stand";
        res.byPlace[place] = (res.byPlace[place] || 0) + SAMPLE; res.byMotion[mot] = (res.byMotion[mot] || 0) + SAMPLE;
        const sk = [B[i].st, B[j].st].sort().join("+"); res.byState[sk] = (res.byState[sk] || 0) + SAMPLE;
        if (res.spots.length < 4000) res.spots.push({ t: +t.toFixed(2), hour, a: B[i].id, b: B[j].id, x: +((A.x + C.x) / 2).toFixed(2), z: +((A.z + C.z) / 2).toFixed(2), d: +d.toFixed(2), place, mot, st: sk });
      }
      res.overMax = Math.max(res.overMax, n);
      for (const p of peeks.values()) countG(res.peek, [...p.life.g.values()].filter(G => !G.leaving), p.kind, p.scale, SAMPLE);
      for (const r of rooms.values()) countG(res.room, [...r.life.g.values()].filter(G => !G.gone && G.mode !== "bed" && !G.seat), "room", r.scale, SAMPLE, true);
    }
  }
  res.starve = w.units.filter(u => (u.full ?? 80) <= 0).length; res.guests = w.guests.length;
  const ms = res.stepMs.sort((p, q) => p - q); res.step = { mean: +(ms.reduce((p, q) => p + q, 0) / ms.length).toFixed(3), p50: +ms[ms.length >> 1].toFixed(3), p95: +ms[Math.floor(ms.length * 0.95)].toFixed(3) }; delete res.stepMs;
  return res;
}
function countG(acc, Gs, kind, scale, S, byLevel = false) {
  acc.gSec += Gs.length * S;
  for (let i = 0; i < Gs.length; i++) for (let j = i + 1; j < Gs.length; j++) {
    const A = Gs[i], C = Gs[j]; if (byLevel && A.li !== C.li) continue;
    const need = (bodyR({ scale: scale.get(A.id) }) + bodyR({ scale: scale.get(C.id) })) * OVER;
    if (Math.hypot(A.x - C.x, A.z - C.z) < need) { acc.overSec += S; acc.byKind[kind] = (acc.byKind[kind] || 0) + S;
      if (process.env.CROWD_PEEKDBG && (++peekDbgN % 20) === 0) console.log("PEEK", kind, [A, C].map(G => `${G.id} ${G.role} (${G.x.toFixed(2)},${G.z.toFixed(2)}) home${G.home?.slice(0, 2).map(v => v.toFixed(2))} path${G.path ? JSON.stringify(G.path.slice(0, 3)) : "-"} hold${G.hold} wait${(G.waitT || 0).toFixed(2)} acts${G.acts?.length}`).join(" | "));
      const rk = `${kind}:${[`${A.role || A.mode}${A.path ? "~" : ""}${A.acts?.length ? "!" : ""}`, `${C.role || C.mode}${C.path ? "~" : ""}${C.acts?.length ? "!" : ""}`].sort().join("+")}`; (acc.byRole ||= {})[rk] = (acc.byRole[rk] || 0) + S; }
  }
  acc.byKind ||= {};
}
const PEEK_VISIT_KIND = { bakery: "bakery", library: "library", bathhouse: "bath", stage: "stage", museum: "museum", aquarium: "aquarium" };
const peekKindOf = defId => BUILDINGS[defId]?.clinic ? "clinic" : BUILDINGS[defId]?.bank ? "bank" : BUILDINGS[defId]?.market ? "market" : PEEK_VISIT_KIND[defId] || "cafe";
function syncInside(w, log, peeks, rooms) {
  const by = new Map(); for (const u of w.units) if (u.insideBuildingId) { let a = by.get(u.insideBuildingId); if (!a) by.set(u.insideBuildingId, a = []); a.push(u); }
  for (const [bid, us] of by) {
    const b = w.buildings.get(bid); if (!b) continue; const def = BUILDINGS[b.defId];
    const scale = new Map(us.map(u => [u.unitId, u.scale]));
    if (def?.house) {
      let r = rooms.get(bid); if (!r) { r = { life: new RoomLife(), scale }; rooms.set(bid, r); } for (const [k, v] of scale) r.scale.set(k, v);
      try { r.life.sync(us, F.levels(b), w.time || 0, 0); } catch { rooms.delete(bid); }
      continue;
    }
    const L = interiorOf(b.defId); if (!L) continue;
    let p = peeks.get(bid); const kind = peekKindOf(b.defId);
    if (!p) { p = { life: new PeekLife(L, kind), kind, scale }; p.life.max = 12; p.life.skipTo(log.of(bid)); peeks.set(bid, p); } for (const [k, v] of scale) p.scale.set(k, v);
    const ctx = kind === "cafe" ? { kind, bar: w.baristaIn?.(b) || null, queue: cafeQueueOf(w.units, b) } : kind === "market" || kind === "bank" ? { kind, bar: (kind === "bank" ? w.bankerIn?.(b) : w.keeperIn?.(b)) || null, queue: dealQueueOf(w.units, b) }
      : PEEK_VISIT_KIND[b.defId] ? { kind, n: us.filter(u => !u.sick).length, exhibits: [], ate: new Set() } : { kind: "clinic", doc: w.doctorIn?.(b) || null };
    p.life.sync(us, ctx, log.of(bid));
  }
  for (const [bid, p] of peeks) if (!by.has(bid)) p.life.sync([], { kind: p.kind, queue: [] }, log.of(bid));
  for (const [bid, r] of rooms) if (!by.has(bid)) { const b = w.buildings.get(bid); if (b) r.life.sync([], F.levels(b), w.time || 0, 0); }
}
function report(out) {
  const f = (x, k = 1) => (+x).toFixed(k);
  console.log(`\n== ${out.label} ==`);
  for (const r of out.seeds) {
    const gm = r.bodySec / 60;
    console.log(`seed ${r.seed}: gulls ${r.gulls} guests ${r.guests} · visible body-min ${f(gm)} · overlap pair-sec ${f(r.overPairSec)} (${f(r.overPairSec / gm, 2)} per gull-min) · max simultaneous ${r.overMax} · starving at end ${r.starve}`);
    console.log(`   by place ${JSON.stringify(Object.fromEntries(Object.entries(r.byPlace).map(([k, v]) => [k, +v.toFixed(1)])))}`);
    console.log(`   by motion ${JSON.stringify(Object.fromEntries(Object.entries(r.byMotion).map(([k, v]) => [k, +v.toFixed(1)])))}`);
    console.log(`   top states ${Object.entries(r.byState).sort((p, q) => q[1] - p[1]).slice(0, 8).map(([k, v]) => `${k}:${v.toFixed(1)}`).join(" · ")}`);
    console.log(`   interiors: peek g-min ${f(r.peek.gSec / 60)} overlap-sec ${f(r.peek.overSec)} ${JSON.stringify(r.peek.byKind)} · rooms g-min ${f(r.room.gSec / 60)} overlap-sec ${f(r.room.overSec)}`);
    console.log(`   interior pairs ${Object.entries({ ...r.peek.byRole, ...r.room.byRole }).sort((p, q) => q[1] - p[1]).slice(0, 10).map(([k, v]) => `${k}:${v.toFixed(1)}`).join(" · ")}`);
    console.log(`   step ms mean ${r.step.mean} p50 ${r.step.p50} p95 ${r.step.p95}`);
  }
}

if (mode === "make") {
  const days = +a3 || 8, seeds = (a4 || "1,2").split(",").map(Number); mkdirSync(dir, { recursive: true });
  const orig = World.prototype.update; let last = null; World.prototype.update = function (dt) { last = this; return orig.call(this, dt); };
  for (const s of seeds) { last = null; simulate("heavy", days, s, 0.5); writeFileSync(join(dir, `save_s${s}.json`), JSON.stringify(last.serialize(Date.now()))); console.log(`seed ${s}: ${last.units.length} gulls, ${last.buildings.size} buildings, ${last.guests.length} guests`); }
  World.prototype.update = orig;
} else if (mode === "measure") {
  const secs = +a3 || 600, seeds = (a4 || "1,2").split(",").map(Number), label = process.env.CROWD_LABEL || "run", out = { label, seeds: [] };
  const dup = +process.env.CROWD_DUP || 0;                                         // CROWD_DUP=n: 갈매미를 n벌 더(붐비는 섬 · 40마리 넘는 성능 재기). 옮긴 자리는 원래 자리 둘레(결정적)
  for (const s of seeds) { const save = JSON.parse(readFileSync(join(dir, `save_s${s}.json`), "utf8"));
    if (dup) { const base = save.units.slice(); for (let k = 1; k <= dup; k++) for (const [i, u] of base.entries()) save.units.push({ ...u, id: `${u.id}d${k}`, name: `${u.name}${k}`, friends: [], x: u.x + ((i * 7 + k * 3) % 5 - 2) * 0.9, z: u.z + ((i * 3 + k * 5) % 5 - 2) * 0.9, loan: null }); }
    out.seeds.push(measure(save, s, secs)); }
  out.dup = dup;
  writeFileSync(join(dir, `crowd_${label}.json`), JSON.stringify(out));
  report(out);
} else console.log("use: make|measure");
