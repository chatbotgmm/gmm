// ⚓ 무역선(무역 항구를 지으면 열리는 새 기능, #104). 순수: 월드 연결은 World.js(shipInfo·shipDeliver·stepShip), 화면은 ui/townWorksView.js
//  규칙 카드 tradeBarge(world/rules.js)의 뜻: 남는 재료를 귀한 것으로 바꿈. 🕊️ 이웃 섬 교역(재료 4 → 다른 재료 3)과 달리
//  · 날마다 무역선이 의뢰를 냄: 마을에 가장 많이 남은 재료를 사 가고, 섬에서 귀한 것(⛓️ 쇠 · 🫧 꿈방울 · 🏵️ 도장)을 줌
//  · 납품 실적이 쌓이면 단계가 오름: 1 정기 화물선(의뢰 3개) · 2 큰 무역선(SHIP_BIG_EVERY일마다 큰 의뢰 → 수입 가구)
//  난수를 쓰지 않음: 의뢰는 그 날의 재료 양과 날짜로 정해짐(세계 난수 순서 그대로).
export const SHIP_RES = ["wood", "stone", "food", "fish"];          // 사 가는 재료(쇠는 귀한 쪽이라 안 삼)
export const SHIP_RANKS = [5, 12];                                  // 납품 수가 이만큼이면 단계 1·2
export const SHIP_RANK_NAME = ["작은 짐배", "정기 화물선", "큰 무역선"];
export const SHIP_UNLOCK = [null,
  { icon: "📦", text: "의뢰가 하루 3개로 늘어요" },
  { icon: "🚢", text: "큰 무역선이 수입 가구를 싣고 와요" },
];
export const SHIP_BIG_EVERY = 3;
/** 보상 갈래(날짜·순번으로 돌아가며) */
export const SHIP_REWARDS = [
  { kind: "iron", n: 3, icon: "⛓️", name: "쇠 3개" },
  { kind: "dream", n: 2, icon: "🫧", name: "꿈방울 2개" },
  { kind: "stamp", n: 1, icon: "🏵️", name: "도장 1개" },
];
/** 큰 무역선 수입 가구(catalog.js ITEMS port:true) — 차례로 */
export const SHIP_IMPORTS = ["anchorLamp", "captainChair", "shipWheelRug"];

export const emptyShip = () => ({ day: -1, orders: [], done: 0, big: -99, imp: 0 });
export function shipFromSave(s) {
  const o = emptyShip(); if (!s || typeof s !== "object") return o;
  for (const k of ["day", "done", "big", "imp"]) if (Number.isFinite(s[k])) o[k] = s[k] | 0;
  if (Array.isArray(s.orders)) o.orders = s.orders.filter(x => x && SHIP_RES.includes(x.res) && x.n > 0).map(x => ({ res: x.res, n: x.n | 0, rw: x.rw | 0, big: !!x.big, got: !!x.got, res2: SHIP_RES.includes(x.res2) ? x.res2 : null, n2: x.n2 | 0 }));
  return o;
}
export const shipToSave = s => ({ day: s.day, orders: s.orders, done: s.done, big: s.big, imp: s.imp });

export const rankOf = done => SHIP_RANKS.filter(n => done >= n).length;
export const toNextRank = done => { const n = SHIP_RANKS.find(v => done < v); return n == null ? 0 : n - done; };
/** 의뢰 수: 단계 0은 2개, 1부터 3개 */
export const orderCount = rank => (rank >= 1 ? 3 : 2);
/** 남은 재료 많은 순(같으면 SHIP_RES 순서) */
export const surplusOrder = res => SHIP_RES.map((k, i) => ({ k, i, n: Math.max(0, res?.[k] || 0) })).sort((a, b) => b.n - a.n || a.i - b.i).map(o => o.k);
/** 필요한 양: 가진 것의 30%쯤, 8~25개 */
export const askN = have => Math.max(8, Math.min(25, Math.round(have * 0.3)));

/** 그 날의 의뢰를 만듦(난수 없음). 큰 무역선 날이면 큰 의뢰가 맨 앞 */
export function makeOrders(s, day, res) {
  const rank = rankOf(s.done), keys = surplusOrder(res), out = [];
  if (rank >= 2 && day - s.big >= SHIP_BIG_EVERY) {
    out.push({ res: keys[0], n: 30, res2: keys[1], n2: 10, rw: s.imp % SHIP_IMPORTS.length, big: true, got: false });
  }
  const k = orderCount(rank);
  for (let i = 0; i < k; i++) { const r = keys[i % keys.length]; out.push({ res: r, n: askN(res?.[r] || 0), rw: (day + i) % SHIP_REWARDS.length, big: false, got: false, res2: null, n2: 0 }); }
  return out;
}
/** 새 마을 날이면 의뢰를 새로 냄. 새로 냈으면 true */
export function rollDay(s, day, res) {
  if (s.day === day) return false;
  s.day = day; s.orders = makeOrders(s, day, res); if (s.orders.some(o => o.big)) s.big = day; return true;
}
/** 그 의뢰를 채울 수 있나: 안 되면 까닭, 되면 "" */
export function deliverWhy(o, res, built) {
  if (!built) return "무역 항구를 먼저 지어요";
  if (!o) return "그런 의뢰가 없어요";
  if (o.got) return "이미 실어 보냈어요";
  if ((res?.[o.res] || 0) < o.n) return "재료가 모자라요";
  if (o.res2 && (res?.[o.res2] || 0) < o.n2) return "재료가 모자라요";
  return "";
}
/** 보상 글 */
export const shipRewardOf = o => (o.big ? { kind: "import", id: SHIP_IMPORTS[o.rw % SHIP_IMPORTS.length], icon: "🚢", name: "수입 가구" } : SHIP_REWARDS[o.rw % SHIP_REWARDS.length]);
