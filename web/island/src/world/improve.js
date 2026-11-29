// 갈매미 스스로 동네 고치기(만족도가 낮을 때). 순수 계산: 무엇을 고칠지(계획)만 정하고, 실제 일은 unitBrain이 함.
//  · yard: 집 앞 마당(문 둘레 3×3)을 문 높이로 고르게(땅을 높이고 낮춤) → 만족도 "🏡 고른 마당" +5
//  · deco: 집 근처 장식이 2개보다 적으면 벤치·화단 공사장을 놓음(건축가가 지음) → 만족도 "🌷 장식".
//    주문한 갈매미가 값을 냄(플레이어 금고 아님): 놓을 때 orderCost를 공사장에 맡기고, 품삯(한 바퀴 2)·자재값(시장 값, 은행 창고 것은 금고로)을 거기서 냄,
//    다 지으면 남은 돈을 돌려받음(World.payWage·orderMaterials·settleOrder). 맡길 돈 + REPAY_KEEP(밥값)이 없으면 주문하지 않음(돈이 모이면 다음에)
//  갈매미는 바닥(땅 종류)을 스스로 바꾸지 않음: 포장도로는 플레이어가 칠하고, 갈매미는 말풍선으로 길을 부탁함(roadAsk.js)
//  길 지키기: 갈매미가 고치다가 걸어 다니던 길을 끊지 않음(한 칸짜리 비탈을 절벽으로 만들거나 막아 언덕 위 갈매미가 갇혀 굶던 것).
//    · 마당 칸 높이를 바꾸기 전(계획할 때와 괭이질 바로 전): 은행 문·집 문이 든 땅 덩어리가 갈리면 그 칸은 그대로 둠(yardCellSafe → World.keepsLinksAt)
//    · 장식을 놓기 전: 둘레 걸을 수 있는 칸끼리 이어짐이 하나라도 끊기면 다른 칸을 찾음(decoKeepsWay → World.keepsLinks, 나무·바위 심기와 같은 검사)
//    그래도 갇힌 갈매미(플레이어가 높인 땅 등)는 unitBrain 갇힘 구조(trapTick)가 날아 내려오게 함
import { BUILDINGS } from "../data/catalog.js";
import { WAGE, MARKET_BUY } from "./economy.js";
import { REPAY_KEEP } from "./bank.js";

const near = (b, home, r) => Math.hypot(b.door.x - home.door.x, b.door.z - home.door.z) <= r;

/** 집 앞 마당 칸(문 둘레 3×3, 건물·문·물 제외)과 문 높이 */
export function yardCells(world, home) {
  const g = world.grid, d = home.door, e = g.walkHeight(d.x, d.z) ?? 0, out = [];
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const x = d.x + dx, z = d.z + dz; if ((dx || dz) && g.inBounds(x, z) && !g.isWater(x, z) && world.canReshape(x, z)) out.push([x, z]); }
  return { cells: out, target: e };
}
export function yardFlat(world, home) {
  const { cells, target } = yardCells(world, home); return cells.length >= 3 && cells.every(([x, z]) => Math.abs(world.grid.get(x, z).elevation - target) < 0.01);
}
const claimed = (world, x, z) => world.improveClaims?.has(`${x},${z}`);
/** 마당 고르기(reshape "flatten", 세기 1)가 실제로 놓는 높이: World.reshape와 같이 0.01 m로 반올림, −1~3 m */
const flatTo = t => Math.max(-1, Math.min(3, Math.round(t * 100) / 100));
/** 마당 칸 하나를 문 높이(target)로 고르게 해도 은행 문·집 문(home)이 든 땅 덩어리가 갈리지 않나(World.keepsLinksAt: 은행에서 걸어서 닿던 곳은 모두 그대로 닿음).
 *  섬 걷기 상태(grid.version)가 그대로인 동안은 답을 기억함: 고칠 일을 고를 때마다 같은 칸으로 섬 덩어리를 다시 세지 않게(빠른 길이 안 되는 칸만 섬을 셈, 수 ms) */
export function yardCellSafe(world, x, z, target, home = null) {
  if (!world.keepsLinksAt) return true;
  const g = world.grid, e = flatTo(target), bank = world.bankB?.()?.door ?? null, hd = home?.door ?? null; let memo = world.yardSafeMemo;
  if (!memo || memo.g !== g || memo.v !== g.version) memo = world.yardSafeMemo = { g, v: g.version, m: new Map() };
  const k = `${x},${z},${e},${bank ? `${bank.x},${bank.z}` : "-"},${hd ? `${hd.x},${hd.z}` : "-"}`; let ok = memo.m.get(k);
  if (ok === undefined) { ok = world.keepsLinksAt(x, z, e, [bank, hd].filter(Boolean)); memo.m.set(k, ok); }
  return ok;
}
/** 마당 칸 하나 고르기(unitBrain improveCell): 바꿀 수 있는 칸이고 길이 안 끊길 때만 문 높이로. 바꿨으면 true(그대로 두면 false — 다음 칸으로 넘어감) */
export function levelYardCell(world, x, z, target, home = null) {
  if (!world.canReshape(x, z) || !yardCellSafe(world, x, z, target, home)) return false;
  return world.reshape(x, z, "flatten", target, 1);
}
/** 장식(공사장 칸 cells)을 놓아도 둘레 걸을 수 있는 칸끼리 이어짐이 그대로인가(World.keepsLinks: 둘레 3칸 안에서 이어지면 바로, 아니면 덩어리 비교) */
export const decoKeepsWay = (world, cells) => !world.keepsLinks || world.keepsLinks(cells);

/** 이 갈매미가 할 일(만족도를 올릴 일). 없으면 null */
export function planImprovement(world, u) {
  const home = u.home && world.buildings.get(u.home); if (!home || !world.isDone(home)) return null;
  const plans = [];
  // 1) 마당 고르기(고르면 길이 끊기는 칸은 빼고 — 다 빠지면 마당 일은 없음)
  if (!yardFlat(world, home)) { const { cells, target: t } = yardCells(world, home); const todo = cells.filter(([x, z]) => Math.abs(world.grid.get(x, z).elevation - t) >= 0.01 && !claimed(world, x, z) && yardCellSafe(world, x, z, t, home));
    if (todo.length) plans.push({ kind: "yard", cells: todo, target: t, w: 2 }); }
  // 2) 장식 주문(건축가가 있으면)
  const decoN = [...world.buildings.values()].filter(b => BUILDINGS[b.defId].deco && near(b, home, 6)).length;
  if (decoN < 2 && world.units.some(o => o.job === "builder") && !world.decoOrder?.has(home.id) && canOrder(world, u)) plans.push({ kind: "deco", w: 1 });
  if (!plans.length) return null;
  return plans.sort((a, b) => b.w - a.w)[0];
}
export const DECO_IDS = ["flowerbed", "bench"];
const SLOW_HAMMER = 0.6;                                                                // 가장 느린 망치질(jobs.js hammerPower: 건축가 아닌 갈매미 0.6, 보통 건축가 0.8)
/** 갈매미 주문 장식에 맡길 돈: (바퀴 수 + 여유 1) × (품삯 + 한 바퀴 자재의 시장 값). 바퀴 수 = 올림(work ÷ 0.6)(한 바퀴 = 망치질 3번, 필요한 망치질 = 3 × work).
 *  남은 돈은 다 지으면 돌려받음. 벤치·화단(work 1, 나무 1): (2 + 1) × (2 + 2) = 12 — 보통 건축가는 2바퀴(8)를 씀 */
export function orderCost(id) {
  const d = BUILDINGS[id], mat = Object.entries(d.cost || { wood: 1, stone: 1 }).reduce((s, [k, n]) => s + n * (MARKET_BUY[k] || 0), 0);
  return (Math.ceil((d.work ?? 1) / SLOW_HAMMER) + 1) * (WAGE + mat);
}
/** 이 갈매미가 장식을 주문할 돈이 있나(경제가 없으면 늘 됨): 가장 비싼 장식의 맡길 돈 + REPAY_KEEP */
export const canOrder = (world, u) => !world.economy || (u?.coins || 0) >= Math.max(...DECO_IDS.map(orderCost)) + REPAY_KEEP;
/** 장식 공사장 놓기: 집 문에서 2~5칸 안의 빈 땅에 화단 또는 벤치. u(주문한 갈매미)가 있으면 그 갈매미가 값을 맡김(설계비는 늘 없음).
 *  놓으면 걸어 다니던 길이 끊기는 칸(언덕으로 오르는 한 칸짜리 비탈·그 발치 등)은 건너뜀(decoKeepsWay). 같은 차지 칸의 길 검사는 한 번만(ways).
 *  u 없이 부르면 예전처럼 맡긴 돈 없음(품삯은 금고에서) */
export function orderDeco(world, home, rnd, u = null) {
  const id = rnd() < 0.5 ? "flowerbed" : "bench", opt = u && world.economy ? { free: true, order: { u, cost: orderCost(id) } } : { free: true }, ways = new Map();
  for (let r = 2; r <= 5; r++) for (let k = 0; k < 16; k++) {
    const a = k / 16 * 6.283 + rnd() * 0.3, x = Math.round(home.door.x + Math.cos(a) * r), z = Math.round(home.door.z + Math.sin(a) * r);
    for (let rot = 0; rot < 4; rot++) { const chk = world.check(id, x, z, rot, opt); if (!chk.ok) continue;
      const key = chk.cells.join(";"); let way = ways.get(key); if (way === undefined) ways.set(key, way = decoKeepsWay(world, chk.cells)); if (!way) continue;
      const res = world.placeBuilding(id, x, z, rot, null, null, opt); if (res.ok) { (world.decoOrder ||= new Set()).add(home.id); return res.building; } }
  }
  return null;
}
