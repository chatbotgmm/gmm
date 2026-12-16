// 🕊️ 이웃 섬 사귀기(순수: DOM·난수를 모름 → tests/neighbors.test.js). 외교대사관을 지으면 열리는 새 기능(#104).
//  · 이웃 섬 셋(손님 고향 이름과 같음, data/guests.js HOMETOWNS)이 하루 한 번(마을 날) 편지로 부탁을 보냄: 그 섬이 좋아하는 재료 n개
//  · 갈매폰 「이웃 섬」 앱에서 마을 재료를 보내 주면 우정 1. 섬마다 하루 한 번
//  · 우정 단계(NB_LEVELS)마다 새 기능이 열림:
//      1 🎁 그 섬 특산 가구 선물
//      2 ⛵ 그 섬 손님이 놀러 옴: 배 손님 중 새 모습이 더 자주(guests.js guestForm, NB_FORM_MUL)
//      3 🔁 섬끼리 교역: 하루 한 번 우리 재료 TRADE_GIVE개 → 그 섬 재료 TRADE_GET개
//      4 💞 자매섬: SISTER_EVERY일마다 꿈방울 SISTER_DREAM개와 도장 1개를 보내 줌
//  · 난수 없음: 편지 글과 부탁 양은 날과 섬 차례로 정함

/** 섬: id · 이름 · 그림 · 좋아하는 재료(부탁·교역으로 받는 것) · 교역으로 주는 재료 · 특산 가구(ITEMS id) · 편지 글 */
export const NB_ISLANDS = [
  { id: "solbaram", name: "솔바람섬", icon: "🌲", want: "wood", give: "fish", gift: "pinePot",
    letters: ["솔숲에 새 오두막을 짓고 있어요. 나무가 조금 모자라요", "바람이 세서 울타리가 넘어졌어요. 나무를 나눠 줄 수 있나요", "겨울 장작을 미리 모으는 중이에요"] },
  { id: "mongdol", name: "몽돌섬", icon: "🪨", want: "food", give: "stone", gift: "pebbleTable",
    letters: ["돌밭이라 먹을 것이 잘 안 자라요. 조금만 나눠 줄래요", "잔치를 열고 싶은데 먹을 것이 모자라요", "고기잡이 배가 고장 나서 배고파요"] },
  { id: "sanho", name: "산호섬", icon: "🪸", want: "stone", give: "wood", gift: "coralSofa",
    letters: ["파도에 부두가 깎였어요. 돌이 필요해요", "산호 정원에 돌 길을 놓고 싶어요", "새 등대를 세우려고 돌을 모으고 있어요"] },
];
export const NB_BY_ID = Object.fromEntries(NB_ISLANDS.map(i => [i.id, i]));
/** 우정 단계가 오르는 누적 우정(단계 1~4) */
export const NB_LEVELS = [2, 5, 9, 14];
export const NB_LEVEL_NAME = ["처음 사이", "편지 친구", "단골 손님", "교역 동무", "자매섬"];
/** 단계마다 열리는 것(화면 글) */
export const NB_UNLOCK = [null,
  { icon: "🎁", text: "특산 가구 선물" },
  { icon: "⛵", text: "새 모습 손님이 더 자주 와요" },
  { icon: "🔁", text: "섬끼리 교역" },
  { icon: "💞", text: "자매섬 선물" }];
/** 새 모습 손님 배수(우정 2단계 섬이 하나라도 있으면, guests.js guestForm의 25%에 곱함) */
export const NB_FORM_MUL = 1.5;
export const TRADE_GIVE = 4, TRADE_GET = 3;
export const SISTER_EVERY = 5, SISTER_DREAM = 3;
export const RES_NAME = { wood: "나무", stone: "돌", food: "먹을 것", fish: "물고기", iron: "쇠" };
export const RES_ICON = { wood: "🪵", stone: "🪨", food: "🍞", fish: "🐟", iron: "⛓️" };

/** 상태: isl[id] = { pts 우정, lv 받은 단계, sent 보낸 날, traded 교역한 날, sister 자매섬 선물 받은 날 } · met 처음 편지를 받은 날(0 = 아직) */
export const emptyNb = () => ({ isl: Object.fromEntries(NB_ISLANDS.map(i => [i.id, { pts: 0, lv: 0, sent: 0, traded: 0, sister: 0 }])), met: 0 });
export function nbFromSave(s) {
  const o = emptyNb(); if (!s || typeof s !== "object") return o;
  for (const i of NB_ISLANDS) { const v = s.isl?.[i.id]; if (!v) continue; const t = o.isl[i.id];
    for (const k of ["pts", "lv", "sent", "traded", "sister"]) t[k] = Math.max(0, v[k] | 0); t.lv = Math.min(t.lv, NB_LEVELS.length); }
  o.met = Math.max(0, s.met | 0); return o;
}
export const nbToSave = s => ({ isl: s.isl, met: s.met });

/** 누적 우정 → 단계(0~4) */
export const levelOf = pts => NB_LEVELS.filter(n => pts >= n).length;
/** 다음 단계까지 남은 우정(다 올랐으면 0) */
export const toNext = pts => { const n = NB_LEVELS.find(v => pts < v); return n == null ? 0 : n - pts; };
/** 오늘 부탁: { res, n, text } — 단계가 오를수록 조금 많이. 날과 섬 차례로 글을 고름 */
export function askOf(isl, st, day) {
  const k = NB_ISLANDS.indexOf(isl), lv = levelOf(st.pts);
  return { res: isl.want, n: 4 + lv * 2, text: isl.letters[((day | 0) + k) % isl.letters.length] };
}
/** 보낼 수 있나: 까닭 글("" = 됨) */
export function sendWhy(st, ask, day, have) {
  if (st.sent === day) return "오늘은 이미 보냈어요. 내일 새 편지가 와요";
  if ((have || 0) < ask.n) return `${RES_NAME[ask.res]}가 모자라요. ${ask.n}개 있어야 해요`;
  return "";
}
/** 보냄: 우정 +1. 돌려줌 { pts, up: 새로 오른 단계들([] 없으면) } */
export function sendDone(st, day) {
  st.sent = day; st.pts++; const up = []; const lv = levelOf(st.pts);
  while (st.lv < lv) { st.lv++; up.push(st.lv); }
  return { pts: st.pts, up };
}
/** 교역할 수 있나(3단계부터, 하루 한 번) */
export function tradeWhy(st, isl, day, have) {
  if (st.lv < 3) return `우정 3단계부터 교역해요`;
  if (st.traded === day) return "오늘은 이미 교역했어요";
  if ((have || 0) < TRADE_GIVE) return `${RES_NAME[isl.want]}가 ${TRADE_GIVE}개 있어야 해요`;
  return "";
}
/** 자매섬 선물이 올 날인가(4단계, 마지막으로 받은 날부터 SISTER_EVERY일) */
export const sisterDue = (st, day) => st.lv >= 4 && day - (st.sister || 0) >= SISTER_EVERY;
/** 새 모습 손님 배수: 2단계 이상 섬이 하나라도 있으면 NB_FORM_MUL */
export const formMulOf = s => (s && NB_ISLANDS.some(i => (s.isl[i.id]?.lv || 0) >= 2) ? NB_FORM_MUL : 1);
