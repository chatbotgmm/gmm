// 제자리걸음 재현(헤드리스, 결정적): 상인이 저장고로 가다 (77.77,112.28)에서 멈춰 서서 포기 시계(giveUp)가 끝까지 차지 않던 일.
//  처음 본 곳: 넓은 섬 씨앗 2 · 시장·저장고·선착장·밭·집 5채(다 지은 채로) · 갈매미 6마리 · dt 0.5 · 밤 = time % 3600 >= 2400.
//  t=2080에 상인이 저장고 문(101,102)으로 GoMarket을 시작해 t=2085~2622 내내 (77.77,112.28), 길 [[77,112],[83,107],[88,102],[101,102]]의 1번째에 서 있었음.
//  여기서는 같은 씨앗·같은 건물 종류로 마을을 만들되, 처음 본 실행의 건물 자리는 남아 있지 않아서 저장고(문 101,102)와 집 둘(89,103 · 92,103)을
//  같은 길이 나오는 자리에 두고, 나머지는 그 길 둘레(x 80~102, z 100~114) 밖에 둠. 시계는 t=2080으로 바로 넘김: 하루를 돌리면
//  갈매미가 놓는 벤치·꽃밭과 베는 나무에 따라 길이 바뀌어(코드가 바뀌면 그 하루도 바뀜) 같은 자리가 재현되지 않음. 막히는 까닭은 첫 구간과 땅 모양에만 달림((77,111)이 나무).
//  찍는 것: 프레임마다 상태·x·z·pathIndex·path·moveT·stallT, 그리고 moveT를 0으로 만든 곳(호출 줄. 바로 다시 되돌려지는 것도 찍힘).
//  코드에 따라(node tools/stallrepro.mjs 2100 600): 처음 코드 — t=2080.5부터 (77.77,112.27)에 서 있다가 t=2506에 쓰러짐 ·
//  멈춤 감지가 포기 시계를 이어 가게 고친 뒤 — t=2121에 포기(41초) · 걸음 판정이 실제로 지나는 칸을 보게 고친 뒤(e15e929의 stepClear) — 서지 않고 t=2100.5에 문에 닿음 ·
//  기준 브랜치와 합친 뒤(그쪽 고침: 한 걸음이 칸 경계를 하나씩만 넘음. stepClear는 뺌) — 같음, t=2100.5에 문에 닿음.
//  node tools/stallrepro.mjs [끝 시각=2100] [그 뒤 몇 초 더 볼지=0]
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS } from "../src/data/catalog.js";
import { checkPlacement } from "../src/world/placement.js";
import { BASE_FORM } from "../src/world/evolve.js";
import { setIdle, _startPathForTest as startPath } from "../src/units/unitBrain.js";

const keepOut = (x, z, def) => x + def.footprint.w + 1 >= 80 && x - 1 <= 102 && z + def.footprint.d + 1 >= 100 && z - 1 <= 114;
/** 은행 둘레 빈 평지에 다 지은 건물 하나(tools/evoworld.mjs와 같은 방식, 난수 안 씀) · 재현할 길 둘레는 비움 */
function placeDone(w, defId, from = 0) {
  const bank = w.bankB(), def = BUILDINGS[defId], cands = [];
  for (let dz = -26; dz <= 26; dz++) for (let dx = -26; dx <= 26; dx++) { const d = Math.hypot(dx, dz); if (d >= from) cands.push([d, bank.x + dx, bank.z + dz]); }
  cands.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
  for (const [, x, z] of cands) { if (keepOut(x, z, def) || !checkPlacement(w.grid, def, x, z, 0, w.units).ok) continue; const p = w.placeBuilding(defId, x, z, 0, null, 1e9); if (p.ok) return p.building; }
  throw new Error(`${defId}: 자리 없음`);
}
export function buildTown() {
  const w = World.create(2 * 131, seededRandom(2), { wild: true }); w.bank.vault = 1e6;
  const at = (d, x, z) => { const r = w.placeBuilding(d, x, z, 0, null, 1e9); if (!r.ok) throw new Error(`${d}@${x},${z}: ${r.reason}`); return r.building; };
  const store = at("storehouse", 100, 99);                                   // 문 (101,102)
  at("house", 89, 103); at("house", 92, 103);                                // 이 둘이 (77,112)→(101,102) 길을 [83,107]·[88,102]로 돌게 함
  placeDone(w, "market", 8); placeDone(w, "dock"); placeDone(w, "field", 6);
  for (let i = 0; i < 3; i++) placeDone(w, "house", 6);
  for (const job of ["lumberjack", "miner", "fisher", "farmer", "merchant", "builder"]) w.addGullOfForm(BASE_FORM, { job });
  return { w, store, merchant: w.units.find(u => u.job === "merchant") };
}
/** 상인을 처음 본 자리에 세우고 저장고로 보냄(배고파 음식을 얻으러 가는 길: GoMarket · granary) */
export function startTrip(w, u, store) {
  setIdle(u, w.rnd, w, 0); u.insideBuildingId = null; u.x = 77.77; u.z = 112.28; u.y = w.standHeight(u.x, u.z);
  u.full = Math.max(u.full ?? 0, 40); if (u.needs) u.needs.energy = Math.max(u.needs.energy, 60);   // 가는 길에 배고픔·졸음으로 멈추지 않게
  if (!startPath(u, w, store.door.x, store.door.z)) throw new Error("저장고로 가는 길이 없음");
  u.state = "GoMarket"; u.shop = { kind: "granary" };
}
/** moveT를 0으로 만든 호출 줄을 모음(값은 그대로 동작) */
function trapMoveT(u, log) {
  let v = u.moveT;
  Object.defineProperty(u, "moveT", { configurable: true, enumerable: true, get: () => v, set: x => {
    if (x === 0 && log.on) log.resets.push(new Error().stack.split("\n").slice(2, 4).map(s => s.trim().replace(/^at /, "").replace(/\(.*\/src\//, "(")).join(" ← "));
    v = x; } });
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const T1 = +process.argv[2] || 2100, MORE = +process.argv[3] || 0, dt = 0.5;
  const { w, store, merchant: u } = buildTown();
  const step = () => { w.isNight = w.time % 3600 >= 2400; w.update(dt); };
  w.time = 2080; startTrip(w, u, store);
  const log = { on: true, resets: [] }; trapMoveT(u, log);
  console.log(`t=${w.time} 출발: (${u.x},${u.z}) → 저장고 문 (${store.door.x},${store.door.z}) 길 ${JSON.stringify(u.path)} giveUp ${u.giveUp.toFixed(1)}`);
  const f = n => (n ?? 0).toFixed(2);
  while (w.time < T1 - 1e-9) {
    log.resets = []; step();
    console.log(`t=${w.time.toFixed(1)} ${u.state.padEnd(8)} x=${u.x.toFixed(3)} z=${u.z.toFixed(3)} i=${u.pathIndex}/${u.path?.length ?? "-"} path=${JSON.stringify(u.path)} moveT=${f(u.moveT)} stallT=${f(u.stallT)} repaths=${u.repaths ?? 0}`
      + (log.resets.length ? `\n      moveT=0 ← ${log.resets.join("\n      moveT=0 ← ")}` : ""));
  }
  if (MORE) {                                                                // 더 보기: MORE초 동안 상인의 상태·목적지가 바뀔 때마다 한 줄 · 걷는 중 제자리면 60초마다 한 줄
    const t0 = w.time; log.on = false; let last = null, still = 0, px = u.x, pz = u.z;
    while (w.time < t0 + MORE - 1e-9) {
      step(); still = Math.hypot(u.x - px, u.z - pz) < 1e-3 && u.path && u.pathIndex < u.path.length ? still + dt : 0; px = u.x; pz = u.z;
      const key = `${u.state}|${JSON.stringify(u.goal)}`;
      if (key !== last) { console.log(`t=${w.time.toFixed(1)} ${u.state.padEnd(8)} x=${u.x.toFixed(2)} z=${u.z.toFixed(2)} goal=${JSON.stringify(u.goal)} moveT=${f(u.moveT)} giveUp=${f(u.giveUp)} full=${f(u.full)}`); last = key; }
      if (still > 0 && still % 60 === 0) console.log(`t=${w.time.toFixed(1)}   ${u.state} 제자리 ${still}초째 x=${u.x.toFixed(2)} z=${u.z.toFixed(2)} moveT=${f(u.moveT)}`);
    }
  }
}
