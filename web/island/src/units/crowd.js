// 🐦 갈매미끼리 비켜 가기(사용자 말 "애들끼리 겹치는 경우가 있네? 기다리던가 해야지, 비켜가던가").
//  · 칸 묶음(공간 해시, 1칸 = 1묶음): 섬에 보이는 갈매미·손님을 칸마다 담아 둘레 3×3칸만 봄(갈매미가 많아도 가벼움). 월드가 걸음마다 다시 담고, 움직이면 옮김
//  · 걸음마다(unitBrain followPath · guestBrain gbWalk): 다음 걸음이 다른 갈매미의 자리(두 몸 반지름 합 × SPACE) 안으로 더 들어가면
//    ① 같은 쪽으로 가는 앞 갈매미 → 기다림(뒤따라 감) ② 좁은 곳(문 앞·다리·한 칸 길)에서 마주침 → 차례(먼저 와 있던 쪽 · 아니면 번호가 작은 쪽)가 아닌 쪽이 기다림
//    ③ 넓은 곳에서 마주침·엇갈림·서 있는 갈매미 → 옆으로 살짝 비켜 감(상대 반대쪽, 똑같이 가운데면 둘 다 오른쪽 — 같은 규칙이라 서로 같은 쪽으로 피하다 부딪히지 않음)
//       비켜 간 자리도 걸을 수 있는 칸·한 걸음에 넘을 수 있는 칸이어야 하고, 다른 갈매미 자리로 들어가지 않아야 함. 못 비키면 기다림
//    ④ 기다림이 WAIT_MAX초를 넘으면(서로 기다림·안 비키는 갈매미) 번호가 작은 쪽이 먼저(PASS_T초 동안 그 상대는 안 봄), 큰 쪽도 WAIT_MAX + WAIT_LATE초면 감 — 끝없이 멈추지 않음
//    ⑤ 서서 쉬는(Idle) 갈매미가 길을 막으면 조금 옆으로 비켜섬(SHUFFLE)
//  · 결정적: 난수를 안 쓰고 자리·번호·순서로만 정함(같은 저장이면 같은 하루). 시간은 걸음 dt로 셈
import { BUILDINGS } from "../data/catalog.js";

export const CROWD = {
  SPACE: 1.05,      // 개인 공간 = 두 몸 반지름 합 × 이만큼(몸 반지름은 World.separate와 같음: 0.16 × scale + 0.08)
  WAIT_MAX: 1.6,    // 이만큼 기다리면 번호가 작은 쪽이 먼저 감(초)
  WAIT_LATE: 1.2,   // 번호가 큰 쪽도 WAIT_MAX + 이만큼이면 감
  STAND_WAIT: 0.8,  // 좁은 곳에서 서 있는 갈매미에 막히면 이만큼만 기다렸다 지나감(기다려도 안 비키니까)
  PASS_T: 1.2,      // 먼저 가기로 한 뒤 그 상대를 안 보는 시간(초)
  SIDE: 1.1,        // 비켜 가는 세기(옆 방향 비중, 앞 방향 1에 대해)
  SHUFFLE: 0.5,     // 서 있다 길을 막은 갈매미가 비켜서는 빠르기(칸/초)
  SHUFFLE_MAX: 0.3, // 한 번에 비켜서는 거리 상한(칸) — 쉬는 자리에서 멀리 밀려나지 않게
  LOOK: 1.0,        // 이만큼(칸) 앞을 보고 미리 비켜 감
  OVERTAKE: 0.8,    // 같은 쪽으로 가는 앞 갈매미 뒤에서 이만큼 기다렸으면 옆으로 앞지름(느린 미니 뒤에 줄줄이 서지 않게)
  SIDE_HOLD: 1.0,   // 같은 상대를 비켜 가는 쪽을 이만큼(초) 유지(좌우로 떨지 않게)
  ENTRY_GAP: 0.6,   // 좁은 곳 입구 이만큼(칸) 앞에서 기다림(나오는 갈매미가 입구를 지나 넓은 곳에서 비켜 갈 수 있게)
  ENTRY_LOOK: 16,   // 좁은 곳 안을 이만큼(칸) 앞까지 봄(좁은 곳이 끝나면 맞은편 입구까지만)
  ENTRY_MAX: 12,    // 다리 입구에서 이보다 오래(초) 기다리진 않음(꼬임 대비 — 긴 다리를 건너는 데 10초쯤 걸리기도 함)
  LEVEL: 0.5,       // 높이 차가 이보다 크면(다리 위·아래, 절벽) 서로 안 봄
};
export const bodyR = o => 0.16 * (o.scale || 1) + 0.08;
const CROWD_KEY = (x, z) => (x + 32768) * 65536 + (z + 32768);
const idOf = o => String(o.unitId ?? o.gid ?? "");
/** 몸이 섬에 보이고 자리를 차지하나(건물 안·들림·배·헤엄 아님 · 손님은 서 있거나 걷는 중) */
export function hasBody(o) {
  if (o.gid != null) return o.state === "idle" || o.state === "walk";
  return !o.insideBuildingId && o.state !== "Held" && !o.sailing && !o.swimming;
}
export const isMoving = o => o.gid != null ? o.state === "walk" && !(o.yieldT > 0) : !!(o.path && o.pathIndex < o.path.length) && !(o.yieldT > 0);

export class Crowd {
  constructor() { this.cells = new Map(); this.at = new Map(); }
  /** 걸음 처음: 보이는 몸을 칸마다 다시 담음 */
  rebuild(world) {
    for (const a of this.cells.values()) a.length = 0;
    this.at.clear();
    for (const u of world.units) if (hasBody(u)) this.add(u);
    for (const g of world.guests || []) if (hasBody(g)) this.add(g);
  }
  add(o) { const k = CROWD_KEY(Math.floor(o.x), Math.floor(o.z)); let a = this.cells.get(k); if (!a) this.cells.set(k, a = []); a.push(o); this.at.set(o, k); }
  /** 움직인 뒤(또는 건물에 들어가 사라짐 등): 칸 묶음을 고침 */
  move(o) {
    const k0 = this.at.get(o), on = hasBody(o), k = on ? CROWD_KEY(Math.floor(o.x), Math.floor(o.z)) : null;
    if (k0 === k) return;
    if (k0 != null) { const a = this.cells.get(k0), i = a ? a.indexOf(o) : -1; if (i >= 0) a.splice(i, 1); this.at.delete(o); }
    if (on) this.add(o);
  }
  /** (x, z) 둘레 3×3칸의 몸마다 fn(o) */
  near(x, z, fn) {
    const cx = Math.floor(x), cz = Math.floor(z);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const a = this.cells.get(CROWD_KEY(cx + dx, cz + dz)); if (a) for (let i = 0; i < a.length; i++) fn(a[i]); }
  }
}

/** 좁은 곳: 문 칸(또는 문 바로 앞) · 다리·낚시터 · 양옆이 막힌 한 칸 길 */
export function narrowAt(world, x, z, door = true) {
  const g = world.grid, cx = Math.floor(x), cz = Math.floor(z);
  if (door && g.doorOwner(cx, cz)) return true;
  const c = g.get(cx, cz); if (!c) return true;
  if (bridgeAt(world, x, z)) return true;
  const st = (ax, az) => g.canStep(cx, cz, ax, az);
  return (!st(cx + 1, cz) && !st(cx - 1, cz)) || (!st(cx, cz + 1) && !st(cx, cz - 1));
}
/** 한 걸음에 (ax,az) 칸에서 (bx,bz) 칸으로 갈 수 있나(대각선은 양옆 칸 둘 다 — 길찾기와 같은 모서리 규칙) */
export function stepOk(grid, ax, az, bx, bz) {
  if (ax === bx && az === bz) return grid.isWalkable(bx, bz);
  if (Math.abs(bx - ax) > 1 || Math.abs(bz - az) > 1) return false;
  if (!grid.canStep(ax, az, bx, bz)) return false;
  return ax === bx || az === bz || (grid.canStep(ax, az, bx, az) && grid.canStep(ax, az, ax, bz));
}
/** 지금 자리(px,pz)에서 (qx,qz)까지 곧게 걸을 수 있나(칸 가운데가 아닌 실제 자리에서 — 0.05칸마다 칸이 바뀔 때 stepOk, 모서리 가로지르기 금지).
 *  followPath의 걸음 검사(실제 자리에서 다음 칸)와 같은 규칙이라, 이게 참이면 건너뛴 길 점이 「모서리 우회 칸」으로 다시 끼어들지 않음 */
export function segmentOk(grid, px, pz, qx, qz) {
  const n = Math.max(1, Math.ceil(Math.hypot(qx - px, qz - pz) / 0.05)); let ax = Math.floor(px), az = Math.floor(pz);
  for (let i = 1; i <= n; i++) { const bx = Math.floor(px + (qx - px) * i / n), bz = Math.floor(pz + (qz - pz) * i / n);
    if (bx === ax && bz === az) continue; if (!stepOk(grid, ax, az, bx, bz)) return false; ax = bx; az = bz; }
  return true;
}
/** 비켜 간 자리(qx,qz)에서도 이 걸음의 길 점(goal)으로 곧게 갈 수 있나(앞 3칸까지만 봄). 아니면 다음 걸음이 「앞이 막힘」으로 길을 다시 찾아
 *  제 칸 가운데로 되돌아가는 걸음이 생겨 앞뒤로 떪(은행 앞 붐빌 때 3번 넘게 뒤돌기) */
function keepsWay(grid, qx, qz, goal) {
  if (!goal) return true; const dx = goal[0] - qx, dz = goal[1] - qz, d = Math.hypot(dx, dz); if (d < 1e-6) return true;
  const k = Math.min(1, 3 / d); return segmentOk(grid, qx, qz, qx + dx * k, qz + dz * k);
}
const sameLevel = (a, b) => Math.abs((a.y ?? 0) - (b.y ?? 0)) <= CROWD.LEVEL;

/** 앞 LOOK칸 안에서 내 줄에 든 가장 가까운 몸(같은 쪽으로 가는 앞 갈매미·좁은 곳·목적지에 선 갈매미는 빼고): { o, along, perp, need } */
function laneAhead(world, u, px, pz, fx, fz, ru, opts) {
  const C = world.crowd; let best = null;
  if (narrowAt(world, px, pz)) return null;
  C.near(px + fx * CROWD.LOOK * 0.5, pz + fz * CROWD.LOOK * 0.5, o => {
    if (o === u || !sameLevel(u, o) || (u.passT > 0 && u.passId === idOf(o))) return;
    const rx = o.x - px, rz = o.z - pz, along = rx * fx + rz * fz, perp = rx * fz - rz * fx, need = (ru + bodyR(o)) * CROWD.SPACE;
    if (along <= 0 || along > CROWD.LOOK + need || Math.abs(perp) >= need) return;
    if (Math.hypot(rx, rz) < need) return;                                         // 이미 붙음: 아래 개인 공간 규칙이 봄
    if (isMoving(o) && fx * Math.sin(o.heading ?? 0) + fz * Math.cos(o.heading ?? 0) > 0.5) return;   // 같은 쪽으로 가는 앞 갈매미: 뒤따름
    if (opts.last && opts.goal && Math.hypot(opts.goal[0] - o.x, opts.goal[1] - o.z) < need + 0.15) return;   // 목적지에 선 갈매미: 그 옆에서 도착
    if (!best || along < best.along) best = { o, along, perp, need };
  });
  return best;
}
/** 다리·선착장 칸인가 */
export function bridgeAt(world, x, z) {
  const c = world.grid.get(Math.floor(x), Math.floor(z)); if (!c?.occupiedId) return false;
  const b = world.buildings?.get(c.occupiedId), d = b && BUILDINGS[b.defId]; return !!(d && (d.bridge || d.dock));
}
/** 다리 입구에 선 u가 (fx,fz) 쪽으로 들어가려 할 때, 그 좁은 곳 안(또는 맞은편 입구)에서 이쪽으로 오는 갈매미가 있나.
 *  안에 있는 쪽이 먼저 · 둘 다 밖(양쪽 입구)이면 번호가 작은 쪽이 먼저(맞은편도 같은 규칙이라 한쪽만 기다림) */
function corridorBusy(world, u, px, pz, fx, fz) {
  const C = world.crowd, seen = new Set(), me = idOf(u); let busy = null, inside = false;
  for (let k = 1; k <= CROWD.ENTRY_LOOK && !busy; k++) {
    const qx = px + fx * k, qz = pz + fz * k, nar = bridgeAt(world, qx, qz);
    C.near(qx, qz, o => {
      if (busy || o === u || seen.has(o) || !sameLevel(u, o) || !isMoving(o)) return; seen.add(o);   // 실제로 걷는 갈매미만(다리 위에서 멈춰 선·기다리는 갈매미 때문에 입구에서 오래 서 있지 않게)
      const rx = o.x - px, rz = o.z - pz, along = rx * fx + rz * fz, perp = Math.abs(rx * fz - rz * fx);
      if (along <= 0 || along > CROWD.ENTRY_LOOK + 1 || perp > 0.6) return;
      if (fx * Math.sin(o.heading ?? 0) + fz * Math.cos(o.heading ?? 0) > -0.3) return;   // 이쪽으로 오는 갈매미만
      if (bridgeAt(world, o.x, o.z) || me > idOf(o)) busy = o;
    });
    if (nar) inside = true; else if (inside) break;                              // 좁은 곳을 지나 맞은편 입구까지만 봄
  }
  return busy;
}
/** 같은 상대를 비켜 가는 동안(SIDE_HOLD초)은 처음 고른 쪽으로 계속(프레임마다 왼쪽·오른쪽을 번갈아 골라 몸이 좌우로 떨지 않게) */
function keepSide(world, u, o, sides) {
  return u.sideId === idOf(o) && (world.time ?? 0) - (u.sideAt ?? -99) < CROWD.SIDE_HOLD && sides[0] !== u.sideSd ? [sides[1], sides[0]] : sides;
}
function markSide(world, u, o, sd) { u.sideId = idOf(o); u.sideSd = sd; u.sideAt = world.time ?? 0; }
/** 걷는 몸 u가 (u.x,u.z)에서 (ex,ez)로 한 걸음 가려 함 → { x, z }(그대로 또는 비켜 간 자리) 또는 null(이번엔 기다림).
 *  dt: 이번 프레임 시간(기다림 시계). opts.goal: 이 걸음의 목표점(마지막 길 점이면 도착 처리용으로 돌려줌: { arrive: true }) */
export function steer(world, u, ex, ez, dt, opts = {}) {
  const C = world.crowd; if (!C) return { x: ex, z: ez };
  const px = u.x, pz = u.z, sx = ex - px, sz = ez - pz, len = Math.hypot(sx, sz); if (len < 1e-6) return { x: ex, z: ez };
  const fx = sx / len, fz = sz / len, ru = bodyR(u);
  if (u.passT > 0) u.passT -= dt;
  let hit = null, hitD = Infinity;
  const intrudes = (qx, qz, skip) => { let bad = null, bd = Infinity;
    C.near(qx, qz, o => {
      if (o === u || o === skip || !sameLevel(u, o)) return;
      if (u.passT > 0 && u.passId === idOf(o)) return;
      const need = (ru + bodyR(o)) * CROWD.SPACE, dq = Math.hypot(qx - o.x, qz - o.z); if (dq >= need) return;
      const dp = Math.hypot(px - o.x, pz - o.z); if (dq >= dp - 1e-4) return;   // 멀어지거나 옆으로 지나가는 걸음은 괜찮음(이미 붙어 있던 둘이 떨어질 수 있게)
      if (dq < bd) { bd = dq; bad = o; } });
    return bad ? { o: bad, d: bd } : null; };
  // 다리·선착장 입구: 그 위에서 이쪽으로 걸어오는 갈매미가 있으면 올라서기 전에(입구 ENTRY_GAP칸 앞) 기다림 — 물 위 한 칸 길에서 마주치면 비킬 데가 없어 겹쳐 지나감.
  //  (마을 안 짧은 한 칸 틈은 여기서 안 봄: 그 틈마다 입구에서 기다리게 하면 붐비는 날 입구마다 줄이 엉겨 오래 멈춤 — 거기선 아래 ② 차례로 충분)
  if (!bridgeAt(world, px, pz) && bridgeAt(world, px + fx * CROWD.ENTRY_GAP, pz + fz * CROWD.ENTRY_GAP)) {
    const by = corridorBusy(world, u, px, pz, fx, fz);
    if (by && !((u.waitT || 0) > CROWD.ENTRY_MAX)) { u.waitT = (u.waitT || 0) + dt; u.yieldT = u.waitT; const s = -1; aside(world, u, fz * s, -fx * s, dt); return null; }   // 입구에서 제 왼쪽으로 조금 비켜섬(나오는 갈매미가 지나갈 자리)
  }
  // 미리 비켜 가기(넓은 곳): 앞 LOOK칸 안, 내 줄(옆 거리 < 개인 공간)에 누가 있으면 그 반대쪽으로 조금씩 꺾어 감 — 개인 공간에 닿기 전에
  const lane = laneAhead(world, u, px, pz, fx, fz, ru, opts);
  if (lane) {
    const { o, along, perp, need } = lane, lx = fz, lz = -fx, grid = world.grid, cx = Math.floor(px), cz = Math.floor(pz);
    const sides = keepSide(world, u, o, Math.abs(perp) > 0.03 ? [-Math.sign(perp), Math.sign(perp)] : [1, -1]);
    const k = Math.min(1.6, (need - Math.abs(perp) + 0.05) / Math.max(0.25, along - need * 0.4));
    for (const sd of sides) {
      let vx = fx + lx * sd * k, vz = fz + lz * sd * k; const vl = Math.hypot(vx, vz); vx /= vl; vz /= vl;
      const qx = px + vx * len, qz = pz + vz * len;
      if (!stepOk(grid, cx, cz, Math.floor(qx), Math.floor(qz)) || !keepsWay(grid, qx, qz, opts.goal) || intrudes(qx, qz, null)) continue;
      u.waitT = 0; u.yieldT = 0; markSide(world, u, o, sd); return { x: qx, z: qz, side: true };
    }
  }
  const first = intrudes(ex, ez, null); if (!first) { u.waitT = 0; u.yieldT = 0; return { x: ex, z: ez }; }
  hit = first.o; hitD = first.d;
  // 목적지 바로 앞에 누가 서 있음(친구에게 인사·같은 문·같은 일터): 그 옆에서 도착
  if (opts.last && opts.goal && Math.hypot(opts.goal[0] - hit.x, opts.goal[1] - hit.z) < (ru + bodyR(hit)) * CROWD.SPACE + 0.15 && Math.hypot(opts.goal[0] - px, opts.goal[1] - pz) < (ru + bodyR(hit)) * CROWD.SPACE + 0.6) { u.waitT = 0; u.yieldT = 0; return { arrive: true }; }
  const o = hit, oMove = isMoving(o), dp0 = Math.hypot(px - o.x, pz - o.z), needO = (ru + bodyR(o)) * CROWD.SPACE;
  // 지나갈 길 점(칸 가운데)에 누가 서 있음(낚시·일·쉬는 중): 그 점은 건너뛰고 다음 길 점으로(곧게 갈 수 있을 때만 — followPath가 봄)
  if (!oMove && !opts.last && opts.goal && Math.hypot(opts.goal[0] - o.x, opts.goal[1] - o.z) < needO && opts.canSkip?.()) { u.waitT = 0; u.yieldT = 0; return { skip: true }; }
  const oh = o.heading ?? 0, ofx = Math.sin(oh), ofz = Math.cos(oh);
  const rx = o.x - px, rz = o.z - pz, ahead = rx * fx + rz * fz > 0, same = oMove && fx * ofx + fz * ofz > 0.5;
  const narrow = narrowAt(world, px, pz) || narrowAt(world, ex, ez);
  const mine = idOf(u) < idOf(o);
  const lx = fz, lz = -fx, side0 = rx * lx + rz * lz;                             // 오른쪽(앞 방향을 시계 방향으로 90°) · side0 > 0: 상대가 내 오른쪽
  const wait = (limit = CROWD.WAIT_MAX) => {
    u.waitT = (u.waitT || 0) + dt; u.yieldT = u.waitT;
    if (u.waitT > limit && (mine || u.waitT > limit + CROWD.WAIT_LATE || !(o.waitT > 0) || !oMove)) { u.passT = CROWD.PASS_T; u.passId = idOf(o); u.waitT = 0; u.yieldT = 0; return { x: ex, z: ez }; }
    return null;
  };
  if (same && ahead && !(u.waitT > CROWD.OVERTAKE)) return wait();               // ① 앞 갈매미를 뒤따름(오래 막히면 아래 ③처럼 옆으로 앞지름)
  const turn = () => {                                                            // ② 좁은 곳에서 마주침: 차례
    const oIn = narrowAt(world, o.x, o.z), uIn = narrowAt(world, px, pz);
    const go = oIn !== uIn ? uIn : (o.waitT > 0) !== (u.waitT > 0) ? !(u.waitT > 0) : mine;   // 먼저 들어와 있던 쪽 → 아직 안 기다리던 쪽 → 번호가 작은 쪽
    if (go) { u.waitT = 0; u.yieldT = 0; return { x: ex, z: ez }; }
    if (!uIn) aside(world, u, -lx * Math.sign(side0 || 1), -lz * Math.sign(side0 || 1), dt);   // 좁은 곳 밖에서 기다리면 입구에서 옆으로 비켜섬
    return wait();
  };
  // 양옆이 막힌 곳(다리·선착장·한 칸 길)은 바로 차례. 문 앞은 옆이 트였으면 먼저 비켜 가 보고, 못 비키면 차례(문 칸만 보고 차례를 정하면 넓은 마당의 문 앞에서도 서로 기다리다 겹쳐 지나감)
  if (narrow && oMove && (narrowAt(world, px, pz, false) || narrowAt(world, ex, ez, false))) return turn();
  // ③ 옆으로 비켜 감(넓은 곳의 마주침·엇갈림, 서 있거나 기다리는 갈매미 — 좁은 곳이어도 옆이 걸을 수 있으면)
  if (!oMove) { const s = Math.sign(side0) || -1; bump(world, o, lx * s, lz * s, dt); }   // 서서 쉬는 갈매미는 내 줄에서 먼 쪽으로 비켜섬
  const sides = keepSide(world, u, o, Math.abs(side0) > 0.05 ? [-Math.sign(side0), Math.sign(side0)] : [1, -1]);
  const close = Math.hypot(rx, rz) < (ru + bodyR(o)) * CROWD.SPACE * 0.9;
  const fwd = close ? 0.25 : 1, grid = world.grid, cx = Math.floor(px), cz = Math.floor(pz);
  for (const s of sides) {
    let vx = fx * fwd + lx * s * CROWD.SIDE, vz = fz * fwd + lz * s * CROWD.SIDE; const vl = Math.hypot(vx, vz); vx /= vl; vz /= vl;
    const qx = px + vx * len, qz = pz + vz * len;
    if (!stepOk(grid, cx, cz, Math.floor(qx), Math.floor(qz)) || !keepsWay(grid, qx, qz, opts.goal)) continue;
    if (Math.hypot(qx - o.x, qz - o.z) < Math.min(dp0, needO) - 1e-4) continue;  // 비켜 가는 걸음은 상대에게 더 다가가지 않음(빙빙 돌며 파고들지 않게)
    if (intrudes(qx, qz, o)) continue;
    u.waitT = 0; u.yieldT = 0; markSide(world, u, o, s); return { x: qx, z: qz, side: true };
  }
  if (narrow && oMove) return turn();
  return wait(oMove ? CROWD.WAIT_MAX : CROWD.STAND_WAIT);
}
/** 기다리는 몸이 옆으로 조금 비켜섬(걸을 수 있는 칸 안에서만, 문 칸으로는 안 감) */
function aside(world, o, ax, az, dt) {
  const step = CROWD.SHUFFLE * dt, nx = o.x + ax * step, nz = o.z + az * step;
  if (o.shuffleFrom == null || (world.time ?? 0) - (o.shuffleAt ?? -99) > 3) o.shuffleFrom = [o.x, o.z];
  o.shuffleAt = world.time ?? 0;
  if (Math.hypot(nx - o.shuffleFrom[0], nz - o.shuffleFrom[1]) > CROWD.SHUFFLE_MAX) return;
  if (!stepOk(world.grid, Math.floor(o.x), Math.floor(o.z), Math.floor(nx), Math.floor(nz)) || world.grid.doorOwner(Math.floor(nx), Math.floor(nz))) return;
  if (world.crowd) { let bad = false; const r = bodyR(o); world.crowd.near(nx, nz, p => { if (p !== o && sameLevel(o, p) && Math.hypot(nx - p.x, nz - p.z) < (r + bodyR(p)) * CROWD.SPACE && Math.hypot(nx - p.x, nz - p.z) < Math.hypot(o.x - p.x, o.z - p.z)) bad = true; }); if (bad) return; }
  o.x = nx; o.z = nz; world.crowd?.move(o);
}
/** ⑤ 서서 쉬는 갈매미가 길을 막음: (ax, az) 쪽으로 조금 비켜섬(쉬는 자리에서 SHUFFLE_MAX칸까지). 일하는 중·앉은·이야기 중인 갈매미와 손님은 그대로 */
export function bump(world, o, ax, az, dt) {
  if (o.gid != null || o.state !== "Idle" || o.talkHold || o.fuss?.pin || o.once || o.evoFx || isMoving(o)) return;
  if (world.meet?.ids?.includes(o.unitId) || (world.gather && o.gathered === world.gather.id)) return;   // 모임·이야기 모임 자리는 지킴(지나가는 갈매미가 돌아 감)
  aside(world, o, ax, az, dt);
}
