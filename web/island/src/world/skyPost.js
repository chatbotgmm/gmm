// 🎈 하늘 택배(순수: DOM·난수를 모름 → tests/skypost.test.js). 비행선 승강장을 지으면 열리는 새 기능(#104).
//  · 섬에서는 못 구하는 물건을 갈매폰 「하늘 택배」 앱에서 주문 → 금고에서 값을 냄(장부 sky) → 다음 날(마을 날, news.js newsDay) 비행선이 승강장에 내려 줌
//  · 도착한 짐은 승강장 카드나 앱의 「📦 짐 받기」로 받음(가구 → 내 배낭, 씨앗 → 밭에 새 작물이 열림, 재료 → 마을 재료)
//  · 한 번에 주문 하나(물건 SKY_MAX개까지). 씨앗은 한 번 받으면 끝(다시 주문하지 않음). 난수 없음
//  · 실시간이 아니라 마을 날(10분 = 하루, 게임을 닫으면 멈춤)로 셈: "실시간 기준으로 하면 안될거 같아 게임"(사용자)

/** 한 번 주문에 담을 수 있는 물건 수 */
export const SKY_MAX = 3;
/** 주문하고 며칠 뒤에 오나(마을 날) */
export const SKY_DAYS = 1;
/** 파는 물건. kind: "seed" 씨앗(crop = farmHand.js CROPS id, 한 번만) · "furn" 가구(item = ITEMS id) · "res" 재료(res = world.res 칸, n개).
 *  base = 금고 값(물가 배수 world.priceMult()를 곱함) */
export const SKY_GOODS = [
  { id: "seedStrawberry", kind: "seed", crop: "strawberry", icon: "🍓", name: "딸기 씨앗", base: 60, line: "밭에 딸기를 심을 수 있게 돼요" },
  { id: "seedPumpkin",    kind: "seed", crop: "pumpkin",    icon: "🎃", name: "호박 씨앗", base: 60, line: "밭에 호박을 심을 수 있게 돼요" },
  { id: "balloonLamp",    kind: "furn", item: "balloonLamp", icon: "🎈", name: "열기구 스탠드", base: 35, line: "하늘 택배로만 오는 가구" },
  { id: "skyMapRug",      kind: "furn", item: "skyMapRug",   icon: "🗺️", name: "하늘 지도 깔개", base: 30, line: "하늘 택배로만 오는 가구" },
  { id: "propChair",      kind: "furn", item: "propChair",   icon: "🛩️", name: "프로펠러 의자", base: 30, line: "하늘 택배로만 오는 가구" },
  { id: "ironCrate",      kind: "res",  res: "iron",  n: 5, icon: "⛓️", name: "쇠 한 상자", base: 20, line: "쇠 5개" },
  { id: "stoneCrate",     kind: "res",  res: "stone", n: 8, icon: "🪨", name: "돌 한 상자", base: 15, line: "돌 8개" },
];
export const SKY_BY_ID = Object.fromEntries(SKY_GOODS.map(g => [g.id, g]));

/** 빈 상태: order 오는 중인 주문 { ids, day 주문한 날, due 오는 날, cost } · parcel 도착해 기다리는 짐(ids) · seeds 받은 씨앗(crop → true) · n 받은 횟수 */
export const emptySky = () => ({ order: null, parcel: null, seeds: {}, n: 0 });
const idsOk = ids => Array.isArray(ids) ? ids.filter(id => SKY_BY_ID[id]) : [];
export function skyFromSave(s) {
  const o = emptySky(); if (!s || typeof s !== "object") return o;
  if (s.order && idsOk(s.order.ids).length) o.order = { ids: idsOk(s.order.ids), day: s.order.day | 0, due: s.order.due | 0, cost: Math.max(0, +s.order.cost || 0) };
  if (idsOk(s.parcel).length) o.parcel = idsOk(s.parcel);
  for (const [k, v] of Object.entries(s.seeds || {})) if (v) o.seeds[k] = true;
  o.n = Math.max(0, s.n | 0); return o;
}
export const skyToSave = s => ({ order: s.order, parcel: s.parcel, seeds: s.seeds, n: s.n });

/** 물건 하나의 금고 값(물가 배수 mult, 경제가 꺼지면 0) */
export const skyPrice = (id, mult = 1, economy = true) => { const g = SKY_BY_ID[id]; return !g || !economy ? 0 : Math.max(1, Math.round(g.base * mult)); };
/** 씨앗을 이미 받았거나 주문·짐에 들어 있으면 또 못 삼 */
export const seedTaken = (s, g) => g.kind === "seed" && (!!s.seeds[g.crop] || !!s.order?.ids.includes(g.id) || !!s.parcel?.includes(g.id));

/** 주문할 수 있나: 까닭 글("" = 됨). ids = 고른 물건, built = 승강장 완공, vault = 금고 */
export function skyOrderWhy(s, ids, { built = true, vault = Infinity, mult = 1, economy = true } = {}) {
  if (!built) return "비행선 승강장을 먼저 지어요";
  if (s.order) return "주문한 짐이 오는 중이에요";
  if (s.parcel) return "먼저 도착한 짐을 받아요";
  const list = idsOk(ids); if (!list.length) return "물건을 골라요";
  if (list.length > SKY_MAX) return `한 번에 ${SKY_MAX}개까지 담아요`;
  const seen = new Set(); for (const id of list) { const g = SKY_BY_ID[id]; if (g.kind === "seed" && (seen.has(id) || seedTaken(s, g))) return `${g.name}는 이미 받았어요`; seen.add(id); }
  const cost = list.reduce((a, id) => a + skyPrice(id, mult, economy), 0);
  if (cost > vault) return `🏦 금고에 동전이 모자라요. 택배 🪙${cost}, 금고 🪙${Math.floor(vault)}`;
  return "";
}
/** 주문을 넣음(값은 부르는 쪽이 금고에서 뺌). 돌려줌: 주문 */
export function skyPlace(s, ids, day, cost) { s.order = { ids: idsOk(ids), day, due: day + SKY_DAYS, cost }; return s.order; }
/** 하루가 지남: 오는 날이 되면 주문 → 기다리는 짐. 돌려줌: 이번에 도착한 ids(없으면 null) */
export function skyArriveDue(s, day) {
  if (!s.order || day < s.order.due) return null;
  const ids = s.order.ids; s.parcel = [...(s.parcel || []), ...ids]; s.order = null; return ids;
}
/** 짐을 받음: 돌려줌 [{ g, kind }] (받은 것). 씨앗은 seeds에 적힘 */
export function skyTake(s) {
  if (!s.parcel?.length) return [];
  const got = s.parcel.map(id => SKY_BY_ID[id]).filter(Boolean); s.parcel = null; s.n++;
  for (const g of got) if (g.kind === "seed") s.seeds[g.crop] = true;
  return got;
}
/** 남은 날 글: 오늘 오면 "오늘", 아니면 "n일 뒤" */
export const skyEtaText = (s, day) => !s.order ? "" : s.order.due <= day ? "곧 도착해요" : `${s.order.due - day}일 뒤 도착`;
