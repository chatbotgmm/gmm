// 분수 크기(2026-12-05: 2×2 → 3×3, 모델도 1.5배). 예전 저장의 2×2 분수를 어떻게 하나:
//  · 불러올 때 둘레 칸이 비어 있으면 3×3으로 넓힘. 2×2를 덮는 3×3 자리는 넷(왼·오른 × 앞·뒤로 한 칸)이고, 그중 되는 것 가운데
//    길(돌길·나무길·흙길)을 덜 덮고 · 문 앞 칸이 그대로인 자리를 고름. 판정은 옮기기와 같음(relocate.js moveCheck: 섬 안, 물·다른 건물·남의 문 앞·밭이 아님,
//    평평함, 새 문 앞에 설 수 있음, 은행·다른 건물 문·갈매미로 가는 길이 그대로) + 둘레 걸을 수 있는 칸끼리 이어짐이 그대로(World.keepsLinks) +
//    놓은 덤불·꽃 · 낚시 자리 · 반짝이가 있는 칸은 덮지 않음(아무것도 잃지 않게)
//  · 넓힐 수 없으면 그 분수만 2×2로 남김(b.small = true, 저장 small: 1). 모델·물·돌길 둥근 줄은 2×2 크기 그대로(예전 모습)
//  · 2×2로 남은 분수를 ↔ 옮기면 3×3이 됨(옮기기 판정이 3×3으로 봄). ↶ 되돌리면 다시 2×2로 제자리
// 저장: 맨 위 fount: 3 = 3×3 분수를 아는 저장. 없으면 예전 저장 → 분수는 모두 2×2로 놓은 뒤 위처럼 넓혀 봄
import { BUILDINGS } from "../data/catalog.js";
import { footprint } from "./placement.js";
import { isPathType } from "./groundLook.js";
import { decorKey } from "./customize.js";
import * as RL from "./relocate.js";

export const FOUNT_SAVE = 3;                                                   // 저장 맨 위 fount 값
/** 2×2 분수를 3×3으로 넓힐 자리들(되는 것만, 좋은 순): [{ ax, az, cells, door, path, sameDoor }]. avoid: 덮으면 안 되는 칸 키 집합(반짝이 등) */
export function growSpots(w, b, avoid = new Set()) {
  const def = BUILDINGS[b.defId], out = [], own = new Set(b.cells.map(([x, z]) => `${x},${z}`)), g = w.grid;
  for (const [dx, dz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
    const ax = b.x + dx, az = b.z + dz, fp = footprint(def, ax, az, b.rot);
    if (!b.cells.every(([x, z]) => fp.cells.some(c => c[0] === x && c[1] === z))) continue;
    const extra = fp.cells.filter(([x, z]) => !own.has(`${x},${z}`));
    if (extra.some(([x, z]) => w.upgradeBlock(b, x, z, b.elevation ?? 0))) continue;                       // 섬 밖·물·다른 것·남의 문 앞·밭·높이·갈매미
    if (extra.some(([x, z]) => w.decor?.add?.has(decorKey(x, z)) || avoid.has(`${x},${z}`) || w.spots?.some(s => s.x === x && s.z === z))) continue;   // 덤불·꽃·반짝이·낚시 자리
    const r = RL.moveCheck(w, b.id, ax, az, b.rot, { grow: true }); if (!r.ok) continue;                   // 문 앞에 설 수 있나 · 길(은행·다른 문·갈매미)
    if (!w.keepsLinks(fp.cells, b.cells)) continue;                                                         // 둘레 지나다니던 길이 안 끊기나
    const path = extra.filter(([x, z]) => isPathType(g.get(x, z)?.groundType)).length, sameDoor = fp.door.x === b.door.x && fp.door.z === b.door.z;
    out.push({ ax, az, cells: fp.cells, door: fp.door, path, sameDoor });
  }
  return out.sort((p, q) => p.path - q.path || (q.sameDoor - p.sameDoor));
}

/** 예전 2×2 분수 하나를 3×3으로 넓혀 봄. 넓혔으면 true, 아니면 2×2로 남김(b.small) */
export function growFountain(w, b, avoid) {
  const best = growSpots(w, b, avoid)[0];
  if (!best) { b.small = true; return false; }
  const r = RL.moveBuilding(w, b.id, best.ax, best.az, b.rot, { grow: true, noMatch: true });
  if (!r.ok) { b.small = true; return false; }
  return true;
}
