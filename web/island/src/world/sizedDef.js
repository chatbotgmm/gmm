// 건물마다 크기가 다를 수 있는 정의(world/fountainSize.js): 예전 저장에서 넓힐 자리가 없어 2×2로 남은 분수(b.small)
//  그리기(views.js·juice.js)·옮기기 되돌리기(relocate.js)·불러오기(World.fromJSON)가 같은 것을 씀. catalog만 가져다 씀(순환 import 없게)
import { BUILDINGS } from "../data/catalog.js";

export const FOUNTAIN_OLD = Object.freeze({ w: 2, d: 2 });                     // 예전 분수 크기
const SMALL = new Map();
/** 2×2로 남은 분수의 건물 정의(크기만 예전 것) */
export function smallDef(def) {
  let s = SMALL.get(def.id); if (!s) SMALL.set(def.id, s = Object.freeze({ ...def, footprint: FOUNTAIN_OLD, small: true }));
  return s;
}
/** 이 건물에 맞는 정의: 2×2로 남은 분수면 크기만 예전 것, 아니면 catalog 그대로 */
export const defOf = b => { const d = BUILDINGS[b?.defId]; return d && b.small && d.fountainFx ? smallDef(d) : d; };
