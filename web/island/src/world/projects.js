// 🚩 마을 사업(보상 1단계 경제 코어, 설계 vrew/verdict.md 「남는 돈은 섬이 된다」). 순수 계산만(월드·화면을 모름 → tests/projects.test.js).
//  월드 연결은 World.js(pourProject · projectInfo). 그림(깃발·비계·간척 말뚝·등대 단)은 3단계, 화면(사업판)은 2단계.
//  · 사다리: 🏝️ 간척 구역 → 🗼 등대 1단 → 🗼 등대 2단 → 🗼 등대 3단 → 🎪 광장 단장 → 🛩️ 비행선 장터. 끝나면 처음부터 다시(한 바퀴마다 값 ×1.5)
//    간척 구역은 끝없이 되풀이: k번째 구역 값 = 400 × 1.35^k(k = 지금까지 끝낸 간척 구역 수). 모든 값 × 물가 P
//  · 붓기(World.pourProject): 금고가 띠 윗선(남아돎)을 넘었을 때만, 멈춤선까지(World.rewardFloor: 띠 가운데 · 품삯 몫 60 × P · 경고선 30 중 큰 것, 갈매미 다섯 마리 전 새 섬은 처음 돈 300도).
//    붓는 돈의 절반까지 갈매미 가방의 원자재를 사들임(금고 → 판 갈매미, 이동 · 장부 bizbuy) · 나머지는 섬 밖 품삯(사라지는 돈 · 장부 works)
//  · 상태(bank.biz, 저장): { idx 사다리 칸(누계, 바퀴 = idx ÷ 칸 수) · paid 지금 사업에 부은 돈 · cost 처음 부을 때 고정한 값 · reclaims 끝낸 간척 구역 수 · done [{ id, lap, d, cost }] 끝낸 사업 · poured 누계 }
//  글: 짧고 쉬운 말, 괄호와 가운뎃점 없음.

/** 사다리 한 바퀴. base = 값(× P × 바퀴 배수), raw = 붓는 돈 1닢마다 들어가는 원자재 개수(가방에서 사는 몫의 차림) */
export const BIZ_LADDER = [
  { id: "reclaim", icon: "🏝️", name: "간척 구역", base: 400, raw: { stone: 0.20, wood: 0.05 } },
  { id: "lighthouse1", icon: "🗼", name: "등대 1단", base: 500, raw: { stone: 0.12, iron: 0.04 } },
  { id: "lighthouse2", icon: "🗼", name: "등대 2단", base: 650, raw: { stone: 0.11, iron: 0.05 } },
  { id: "lighthouse3", icon: "🗼", name: "등대 3단", base: 800, raw: { stone: 0.10, iron: 0.06 } },
  { id: "plaza", icon: "🎪", name: "광장 단장", base: 600, raw: { stone: 0.15, wood: 0.05 } },
  { id: "airship", icon: "🛩️", name: "비행선 장터", base: 900, raw: { wood: 0.10, iron: 0.05 } },
];
export const RECLAIM_GROW = 1.35;   // 간척 구역마다 값 × 1.35
export const LAP_GROW = 1.5;        // 한 바퀴 돌 때마다 값 × 1.5
export const BIZ_BAG_SHARE = 0.5;       // 붓는 돈 중 가방 원자재를 사는 데 쓸 수 있는 몫(나머지는 섬 밖 품삯)
export const BIZ_DONE_KEEP = 40;        // 저장하는 끝낸 사업 기록 수(오래된 것부터 버림)

const pjNum = v => (Number.isFinite(+v) ? +v : 0);
/** 새 섬의 사업 상태 */
export const newBiz = () => ({ idx: 0, paid: 0, cost: 0, reclaims: 0, done: [], poured: 0 });   // cost: 지금 사업에 처음 부을 때 고정한 값(0 = 아직 안 부음)
/** 저장에서 읽은 사업 상태(없거나 이상하면 새 것) */
export function bizFromSave(j) {
  const b = newBiz(); if (!j || typeof j !== "object") return b;
  b.idx = Math.max(0, Math.floor(pjNum(j.idx))); b.paid = Math.max(0, pjNum(j.paid)); b.cost = b.paid > 0 ? Math.max(0, Math.round(pjNum(j.cost))) : 0; b.reclaims = Math.max(0, Math.floor(pjNum(j.reclaims))); b.poured = Math.max(0, pjNum(j.poured));
  b.done = (Array.isArray(j.done) ? j.done : []).filter(e => e && BIZ_LADDER.some(L => L.id === e.id))
    .map(e => ({ id: e.id, lap: Math.max(0, Math.floor(pjNum(e.lap))), d: Math.max(0, Math.floor(pjNum(e.d))), cost: Math.max(0, Math.round(pjNum(e.cost))) })).slice(-BIZ_DONE_KEEP);
  return b;
}
/** 지금 사업(사다리 칸) */
export const bizStep = biz => BIZ_LADDER[(biz?.idx || 0) % BIZ_LADDER.length];
/** 지금 바퀴(0부터) */
export const bizLap = biz => Math.floor((biz?.idx || 0) / BIZ_LADDER.length);
/** 지금 사업 값(물가 P): base × (간척이면 1.35^끝낸 구역) × 1.5^바퀴 × P, 반올림(1 이상).
 *  한 번이라도 부었으면 그때 값(biz.cost)으로 고정: 부은 돈(paid)은 그때 돈이라, 물가가 내려 값이 부은 돈보다 작아지면 사업이 끝나지도 더 붓지도 못하고 멈춤 */
export function bizCost(biz, P = 1) {
  if (biz?.paid > 0 && biz.cost > 0) return biz.cost;
  const L = bizStep(biz), k = L.id === "reclaim" ? (biz?.reclaims || 0) : 0;
  return Math.max(1, Math.round(L.base * RECLAIM_GROW ** k * LAP_GROW ** bizLap(biz) * (P > 0 ? P : 1)));
}
/** 지금 사업에 더 부을 수 있는 돈(값 − 부은 돈) */
export const bizLeft = (biz, P = 1) => Math.max(0, bizCost(biz, P) - (biz?.paid || 0));
/** 붓는 돈 x를 원자재 개수로: { stone: n, … } (반올림, 0은 뺌) */
export function bizRawWant(step, x) {
  const out = {}; for (const [k, per] of Object.entries(step?.raw || {})) { const n = Math.round(Math.max(0, x) * per); if (n > 0) out[k] = n; } return out;
}
/** 부은 돈을 더함(새 값, 원래 것은 안 바꿈). 값을 다 채우면 다음 칸으로(넘친 돈은 버리지 않고 다음 사업에 넘기지 않음 — 붓기가 남은 값까지만 붓기 때문)
 *  → { biz, finished: null | { id, lap, cost } } */
export function bizPay(biz, x, P = 1, d = 0) {
  const b = { ...newBiz(), ...biz, done: [...(biz?.done || [])] }; x = Math.max(0, x || 0); if (!(x > 0)) return { biz: b, finished: null };
  const cost = bizCost(b, P); b.cost = cost; b.paid += x; b.poured += x;
  if (b.paid + 1e-9 < cost) return { biz: b, finished: null };
  const L = bizStep(b), fin = { id: L.id, lap: bizLap(b), d, cost };
  if (L.id === "reclaim") b.reclaims++;
  b.idx++; b.paid = 0; b.cost = 0; b.done.push(fin); while (b.done.length > BIZ_DONE_KEEP) b.done.shift();
  return { biz: b, finished: fin };
}
/** 사업 하나가 지금까지 몇 번 끝났나(그림·소식용): 간척 구역 수 · 등대 단(1~3, 바퀴가 돌아도 3이 끝) · 광장·비행선 횟수 */
export function bizLevels(biz) {
  const b = biz || newBiz(), laps = bizLap(b), pos = b.idx % BIZ_LADDER.length, doneIn = id => laps + (BIZ_LADDER.findIndex(L => L.id === id) < pos ? 1 : 0);
  return { reclaim: b.reclaims || 0, lighthouse: Math.min(3, ["lighthouse1", "lighthouse2", "lighthouse3"].filter(id => doneIn(id) > 0).length), plaza: doneIn("plaza"), airship: doneIn("airship"), laps };
}
