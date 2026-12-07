// 📌 마을 규칙판(규칙 카드) 순수 모듈: 칸 종류 표 · 카드 표 · 칸 열기 셈 · 꽂기/빼기/바꾸기 · 다음 날 아침부터 듦 · 돈 카드 문턱 · 얻기 · 저장 읽고 쓰기.
// DOM·난수·Date 없음. 상태는 바꾸지 않고 새 상태를 돌려줌. World 연결(this.rules, stepBank 적용, 장부 rules, 얻기 훅)은 B2 몫.
// 날짜키 = 마을 날(news.js newsDay, 1부터 오르는 정수). 오늘 꽂은 카드는 날짜키가 하나 오른 날부터 듦.
// 손잡이 값(knobs)은 { 이름: [지금 값, 카드 값] } 숫자 표일 뿐이고 여기서는 적용하지 않음(B3 몫).

export const RULES_VERSION = 1;
/** 지금 내보내는 차례: 1차 = 경제·정책 칸만, 칸마다 2칸까지 · 1차 표시 카드만 꽂음 */
export const RULES_PHASE = 1;
export const PHASE1_SLOT_MAX = 2;
/** 꽂힌 카드를 다른 카드로 바꾸는 값 = 10 × 물가(빈 칸 채우기·빼기는 무료). 가는 곳 = 섬 밖(장부 키 rules) */
export const SWAP_PER_P = 10;

/** 표를 깊이 얼림(공용 표를 다른 곳에서 바꾸지 못하게) */
const deepFreeze = o => { if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); } return o; };
const hasOwn = (o, k) => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);

/** 칸 종류(차례 = 판 위 줄 차례). phase = 처음 내보내는 차례 */
export const SLOT_KINDS = deepFreeze({
  eco: { id: "eco", icon: "🪙", name: "경제", color: "#e2b33c", colorName: "금빛", max: 3, phase: 1,
    openText: "별 1개 다음 날 아침", moreText: ["별 2개", "무역 항구 완공"] },
  pol: { id: "pol", icon: "📜", name: "정책", color: "#4a86d8", colorName: "파랑", max: 3, phase: 1,
    openText: "별 1개 다음 날 아침", moreText: ["마을회관 완공", "별 4개"] },
  liv: { id: "liv", icon: "🎉", name: "마을살이", color: "#e889b0", colorName: "분홍", max: 2, phase: 2,
    openText: "첫 축제가 끝날 때", moreText: ["야외공연장 완공"] },
  sea: { id: "sea", icon: "🌊", name: "바다", color: "#2fb3a8", colorName: "청록", max: 2, phase: 2,
    openText: "첫 손님을 맞을 때", moreText: ["무역 항구나 대사관 완공"] },
});
export const SLOT_ORDER = Object.freeze(["eco", "pol", "liv", "sea"]);

/** 얻는 법 글 */
const HOW_TEXT = { start: "시작 카드", star: n => `별 ${n}개 고르기`, fest: "첫 축제", bond: "갈매미와 정 셋", story: "이야기 장", delight: "손님이 세 번 반함" };
const BLD_NAME = { townHall: "마을회관", storehouse: "저장고", field: "밭", clinic: "일반병원", cafe: "카페", stage: "야외공연장", guestHouse: "게스트하우스", tradePort: "무역 항구", embassy: "외교대사관" };
const howText = h => h.kind === "build" ? `${BLD_NAME[h.b] || h.b} 완공` : h.kind === "star" ? HOW_TEXT.star(h.n) : HOW_TEXT[h.kind];

/** 카드 한 장 만들기: [id, 칸, 그림, 이름, 좋은 점, 대가, 얻는 법, 1차?, 돈 카드?, 손잡이] */
const mkCard = ([id, slot, icon, name, good, cost, how, first, money, knobs]) =>
  Object.freeze({ id, slot, icon, name, good, cost, how: deepFreeze(how), howText: howText(how), phase: first ? 1 : 2, first: !!first, money: !!money, knobs: deepFreeze(knobs) });

/** 카드 25장(2-3절 초안에서 ⛵ 오후 작은 배는 뺌). 글은 괄호·가운뎃점 없이 22자 안 */
export const CARD_LIST = Object.freeze([
  // 🪙 경제
  ["market", "eco", "🧺", "장터 넉넉히", "은행이 재료를 꾸준히 사 줘요", "주머니가 커져 물가가 올라요", { kind: "start" }, 1, 1, { buyStepFloor: [0, 45] }],
  ["taxBreak", "eco", "🏷️", "세금 쉬는 달", "세금이 없어 모두 기뻐해요", "금고에 들어오는 돈이 줄어요", { kind: "star", n: 2 }, 1, 0, { taxMul: [1, 0], vaultLossPerGull: [0, 8] }],
  ["saveUp", "eco", "🐷", "저금 장려", "이자 붙는 예금 한도가 두 배", "저녁 장보기가 줄어요", { kind: "star", n: 2 }, 1, 0, { interestCap: [60, 120], shopMul: [1, 0.9] }],
  ["wagePlus", "eco", "💰", "품삯 한 닢 더", "품삯이 한 닢 더 붙어요", "공사 중 금고가 빨리 말라요", { kind: "star", n: 2 }, 1, 0, { wage: [2, 3] }],
  ["shopLess", "eco", "🛍️", "저녁 장 덜 걷기", "저녁 장보기 금고 몫이 줄어요", "주머니에 돈이 남아 물가가 올라요", { kind: "star", n: 3 }, 0, 0, { shopShare: [0.25, 0.15] }],
  ["homeLoan", "eco", "🏠", "내 집 마련", "집 살 때 계약금이 줄어요", "빚진 갈매미가 늘 수 있어요", { kind: "star", n: 3 }, 0, 0, { downShareDelta: [0, -0.1] }],
  ["priceGuard", "eco", "🧾", "물가 지킴이", "물가가 하루에 덜 올라요", "은행이 재료를 덜 사요", { kind: "star", n: 4 }, 0, 0, { piUp: [0.03, 0.02], buyStepDelta: [0, -1] }],
  ["tidyUp", "eco", "🧹", "마을 가꾸기", "한가한 갈매미가 마을을 가꿔요", "그동안 생산 일을 쉬어요", { kind: "star", n: 3 }, 0, 1, { payEverySecs: [0, 30] }],
  // 📜 정책
  ["fastLearn", "pol", "🎓", "빠른 배움", "전직까지 사흘에서 이틀로", "생산 직업이 모자랄 수 있어요", { kind: "start" }, 1, 0, { jobDays: [3, 2] }],
  ["busyBuild", "pol", "🏗️", "부지런한 공사장", "망치 힘이 세져요", "공사 웃돈 품삯이 늘어요", { kind: "build", b: "townHall" }, 1, 0, { hammerMul: [1, 1.25], bonusMul: [1, 1.25] }],
  ["granaryShare", "pol", "🍞", "저장고 나눔", "저장고가 더 일찍 나눠 줘요", "겨울 비축이 빨리 줄어요", { kind: "build", b: "storehouse" }, 1, 0, { rationHunger: [25, 40] }],
  ["deepPlant", "pol", "🌾", "깊이 심기", "밭이 천천히 말라요", "곡식이 조금 늦게 자라요", { kind: "build", b: "field" }, 1, 0, { dryMul: [1, 0.65], growMul: [1, 1.15] }],
  ["stayHere", "pol", "🧳", "머물러 줘", "떠날 마음이 천천히 쌓여요", "섬에 놓기는 하루 한 번", { kind: "bond" }, 0, 0, { leaveDays: [2.5, 3.5], landPerDay: [0, 1] }],
  ["freeClinic", "pol", "🩺", "무료 진료", "진료비를 안 받아요", "환자마다 금고에서 세 닢", { kind: "build", b: "clinic" }, 0, 1, { clinicFeeMul: [1, 0], vaultPerPatient: [0, 3] }],
  ["rushSkill", "pol", "⏩", "급행 솜씨", "급행 별마다 한 바퀴 더", "급행은 하루 두 번까지", { kind: "star", n: 4 }, 0, 0, { rushLapPerStar: [0, 1], rushPerDay: [3, 2] }],
  // 🎉 마을살이
  ["festFund", "liv", "🎪", "축제 후원", "축제가 길어지고 축하금이 나와요", "축제 동안 공사와 당번이 쉬어요", { kind: "fest" }, 0, 1, { festSecs: [180, 300], festGiftP: [0, 6] }],
  ["showOff", "liv", "🌟", "솜씨 자랑", "거들기 여운이 더 오래가요", "판 하루 횟수가 하나 줄어요", { kind: "delight" }, 0, 0, { glowMul: [1, 1.5], shiftPerDayDelta: [0, -1] }],
  ["regular", "liv", "☕", "단골 쿠폰", "카페와 빵집 손님이 더 머물러요", "코코아와 빵 값이 한 닢 내려요", { kind: "build", b: "cafe" }, 0, 0, { treatPriceDelta: [0, -1] }],
  ["chatty", "liv", "💬", "수다쟁이 섬", "이야기로 더 빨리 친해져요", "수다 떠느라 일이 조금 줄어요", { kind: "bond" }, 0, 0, { talkBondMul: [1, 1.5], workMul: [1, 0.95] }],
  ["petDay", "liv", "🪶", "쓰다듬는 날", "더 자주 쓰다듬을 수 있어요", "기다리느라 자주 멈춰요", { kind: "bond" }, 0, 0, { petCoolSecs: [90, 60], workMul: [1, 0.97] }],
  ["nightWalk", "liv", "🏮", "밤 산책", "밤이 덜 무섭고 꿈방울이 늘어요", "늦잠으로 당번이 늦게 시작해요", { kind: "build", b: "stage" }, 0, 0, { nightFearMul: [1, 0.5], nightDreamPlus: [0, 1] }],
  // 🌊 바다
  ["roomyInn", "sea", "🛏️", "손님방 넓게", "손님을 여섯까지 맞아요", "방이 모자라면 손님이 시무룩해요", { kind: "build", b: "guestHouse" }, 0, 0, { maxGuests: [4, 6] }],
  ["fishFeast", "sea", "🐟", "바다 풍년", "낚시가 더 잘 돼요", "물고기 값이 한 닢 내려요", { kind: "story" }, 0, 0, { catchPlus: [0, 0.1], fishPriceDelta: [0, -1] }],
  ["tradeBarge", "sea", "📦", "교역 짐배", "남는 재료를 귀한 것으로 바꿔요", "무역 항구에 당번 하나가 묶여요", { kind: "build", b: "tradePort" }, 0, 0, { tradeMats: [0, 50], tradePerDay: [0, 1] }],
  ["penPal", "sea", "🕊️", "이웃 섬 편지", "새 모습 손님이 더 자주 와요", "우편값이 매일 금고에서 나가요", { kind: "build", b: "embassy" }, 0, 1, { newFormMul: [1, 1.5], postPerDayP: [0, 5] }],
].map(mkCard));
/** 설계서에 숫자가 없어 임시로 넣은 손잡이 값("카드.손잡이"): B3에서 다시 정함. taxBreak.vaultLossPerGull은 설계의 「하루 많아야 8×마릿수」 상한을 옮긴 것 */
export const PROVISIONAL_KNOBS = Object.freeze(["taxBreak.vaultLossPerGull", "penPal.newFormMul", "stayHere.landPerDay"]);
export const CARDS = Object.freeze(Object.fromEntries(CARD_LIST.map(c => [c.id, c])));
export const cardOf = id => (typeof id === "string" && Object.prototype.hasOwnProperty.call(CARDS, id) ? CARDS[id] : null);
/** 시작 카드: 꽂힌 채로 나옴 */
export const START_CARDS = Object.freeze(["market", "fastLearn"]);

/** 못 꽂는 까닭 글 */
export const RULE_WHY = Object.freeze({
  unknown: "모르는 카드예요", notOwned: "아직 없는 카드예요", wrongKind: "이 칸에는 못 꽂아요", later: "다음에 열리는 카드예요",
  closed: "아직 잠긴 칸이에요", today: "이 칸은 내일 바꿀 수 있어요", dup: "다른 칸에 꽂혀 있어요", same: "이미 꽂혀 있어요",
  empty: "빈 칸이에요", money: "금고가 모자라요", badSlot: "없는 칸이에요", badDay: "날짜가 맞지 않아요",
});

const ruleNum = x => (Number.isFinite(x) ? x : 0);
/** 날짜키는 0 이상 정수만(undefined·문자열·소수·NaN은 거절) */
export const isDayKey = d => Number.isInteger(d) && d >= 0;
const ruleHas = (b, id) => (b instanceof Set ? b.has(id) : Array.isArray(b) ? b.includes(id) : !!(b && b[id]));

/**
 * 칸별 열린 수(저장하지 않고 그때 셈). info = { stars, built: 완공 건물 id 목록·Set·{id: n}, festivals 끝난 축제 수, hosted 맞은 손님 수, board 판이 열렸나 }
 * board를 주지 않으면 별 1개 이상이면 열린 것으로 봄(★1 다음 날 아침에 여는 때 맞추기는 B2·B5 몫). phase 1이면 1차 칸만, 칸마다 2칸까지.
 */
export function slotsOf(info = {}, { phase = RULES_PHASE } = {}) {
  const s = ruleNum(info.stars), b = info.built, board = info.board ?? s >= 1;
  const raw = {
    eco: s >= 1 ? 1 + (s >= 2) + ruleHas(b, "tradePort") : 0,
    pol: s >= 1 ? 1 + ruleHas(b, "townHall") + (s >= 4) : 0,
    liv: ruleNum(info.festivals) >= 1 ? 1 + ruleHas(b, "stage") : 0,
    sea: ruleNum(info.hosted) >= 1 ? 1 + (ruleHas(b, "tradePort") || ruleHas(b, "embassy")) : 0,
  };
  const out = {};
  for (const k of SLOT_ORDER) {
    const K = SLOT_KINDS[k]; let n = board ? Math.min(K.max, raw[k]) : 0;
    if (K.phase > phase) n = 0; else if (phase <= 1) n = Math.min(PHASE1_SLOT_MAX, n);
    out[k] = n;
  }
  return out;
}

/** 바꾸는 값 = 10 × 물가(반올림, 1닢 이상) */
export const swapCost = (P = 1) => Math.max(1, Math.round(SWAP_PER_P * (Number.isFinite(P) && P > 0 ? P : 1)));

/** 빈 상태(얻은 카드도 꽂은 카드도 없음) */
export function emptyRules() {
  const slots = {}; for (const k of SLOT_ORDER) slots[k] = Array.from({ length: SLOT_KINDS[k].max }, () => null);
  return { v: RULES_VERSION, slots, owned: {} };
}
/** 시작: 🧺 장터 넉넉히(경제 첫 칸)와 🎓 빠른 배움(정책 첫 칸)을 얻고 꽂은 상태. day 0 = 처음부터 듦(오늘 바꾸기도 막지 않음) */
export function startRules(day = 0) {
  const r = emptyRules();
  for (const id of START_CARDS) { r.owned[id] = { d: ruleNum(day), from: "start" }; r.slots[CARDS[id].slot][0] = { id, prev: null, day: 0 }; }
  return r;
}

/** 칸 이름 읽기: "eco0" · "eco:1" · { kind, i } → { kind, i } 또는 null */
export function parseSlot(slot) {
  let kind, i;
  if (typeof slot === "string") { const m = /^([a-z]+):?(\d+)$/.exec(slot); if (!m) return null; kind = m[1]; i = +m[2]; }
  else if (slot && typeof slot === "object") { kind = slot.kind; i = slot.i; }
  if (!hasOwn(SLOT_KINDS, kind) || !Number.isInteger(i) || i < 0 || i >= SLOT_KINDS[kind].max) return null;
  return { kind, i };
}

/** 한 칸에 날짜키 day에 든 카드 id(없으면 null). 바꾼 날 다음 날부터 새 카드, 그 전에는 예전 카드 */
const liveAt = (e, day) => (!e ? null : day > e.day ? e.id : e.prev);
const entryOf = (state, kind, i) => state?.slots?.[kind]?.[i] || null;

/** 차례(phase)로 고정해서 닫힌 칸인가: 그 차례에 안 나온 칸 종류, 1차의 위치 번호 2 이상 */
const phaseShut = (kind, i, phase) => SLOT_KINDS[kind].phase > phase || (phase <= 1 && i >= PHASE1_SLOT_MAX);

/**
 * 날짜키 day에 실제로 일하는 카드 목록 [{ kind, i, id, card }]. open(slotsOf 결과)을 주면 닫힌 칸은 뺌.
 * open이 없어도 차례 규칙은 지킴(아직 안 나온 칸·카드, 1차 2칸 넘는 칸은 뺌. 저장은 지우지 않음). 같은 카드는 한 번만.
 * 날짜키가 0 이상 정수가 아니면 빈 목록.
 */
export function activeCards(state, day, open = null, phase = RULES_PHASE) {
  const out = [], seen = new Set();
  if (!isDayKey(day)) return out;
  for (const k of SLOT_ORDER) (state?.slots?.[k] || []).forEach((e, i) => {
    if (phaseShut(k, i, phase) || (open && i >= (open[k] | 0))) return;
    const id = liveAt(e, day), c = cardOf(id);
    if (!c || c.phase > phase || c.slot !== k || seen.has(id)) return;
    seen.add(id); out.push({ kind: k, i, id, card: c });
  });
  return out;
}
/** 날짜키 day에 일하는 카드 id Set */
export const activeIds = (state, day, open = null, phase = RULES_PHASE) => new Set(activeCards(state, day, open, phase).map(a => a.id));

/** 오늘(day) 바꿔서 내일 아침부터 드는 칸 목록 [{ kind, i, id 내일 카드|null, prev 오늘 카드|null }]. 아침 모임 엽서·「☀️ 아침부터」 표시용 */
export function pendingFor(state, day) {
  const out = []; if (!isDayKey(day)) return out;
  for (const k of SLOT_ORDER) (state?.slots?.[k] || []).forEach((e, i) => { if (e && e.day >= day) out.push({ kind: k, i, id: e.id, prev: e.prev }); });
  return out;
}

/** 돈 카드가 일하나: 금고가 띠 가운데(lo와 hi 사이 한가운데) 이상일 때만. band = { lo, hi } (rate.js vaultBand) */
export function workingWhen(vault, band) {
  if (!band || !Number.isFinite(band.lo) || !Number.isFinite(band.hi) || !Number.isFinite(vault)) return false;
  return vault >= (band.lo + band.hi) / 2;
}
/** 이 카드가 오늘 일하나: 돈 카드가 아니면 늘, 돈 카드면 workingWhen */
export const cardWorks = (id, vault, band) => { const c = cardOf(id); return !!c && (!c.money || workingWhen(vault, band)); };

/** 얻은 카드 id Set(같은 카드는 한 장) */
export const owned = state => new Set(Object.keys(state?.owned || {}).filter(id => cardOf(id)));

/** 카드 얻기: 이유(from: "star2" · "b:townHall" · "fest" · "bond:u3" …)와 얻은 날을 적음. 이미 있으면 그대로 { state, added: false } */
export function grant(state, id, from = "", day = 0) {
  const base = state || emptyRules();
  if (!cardOf(id) || base.owned?.[id]) return { state: base, added: false };
  return { state: { ...base, owned: { ...(base.owned || {}), [id]: { d: ruleNum(day), from: String(from || "") } } }, added: true };
}

/**
 * 꽂을 수 있나. state 상태 · slot 칸("eco0" 또는 { kind, i }) · id 카드 · day 오늘 날짜키 · ctx = { open: slotsOf 결과, P 물가, vault 금고, phase }
 * open을 주지 않아도 차례 규칙(1차는 칸마다 2칸)은 막음. 별·건물로 여는 검사는 open이 있을 때만(World가 늘 넘김). vault를 주면 바꾸는 값을 낼 수 있는지도 봄.
 * day가 0 이상 정수가 아니면 badDay.
 * → { ok, why: RULE_WHY 열쇠|null, cost: 낼 값(빈 칸이면 0) }
 */
export function canPlace(state, slot, id, day, ctx = {}) {
  ctx = ctx || {};
  const s = parseSlot(slot), c = cardOf(id), phase = ctx.phase ?? RULES_PHASE;
  const no = why => ({ ok: false, why, cost: 0 });
  if (!s) return no("badSlot");
  if (!isDayKey(day)) return no("badDay");
  if (!c) return no("unknown");
  if (!state?.owned?.[id]) return no("notOwned");
  if (c.slot !== s.kind) return no("wrongKind");
  if (c.phase > phase || SLOT_KINDS[s.kind].phase > phase) return no("later");
  if (phaseShut(s.kind, s.i, phase) || (ctx.open && s.i >= (ctx.open[s.kind] | 0))) return no("closed");
  const e = entryOf(state, s.kind, s.i);
  if (e && e.day >= day) return no("today");
  const now = liveAt(e, day);
  if (now === id) return no("same");
  for (const k of SLOT_ORDER) for (const [i, o] of (state.slots?.[k] || []).entries()) {
    if ((k !== s.kind || i !== s.i) && o && o.id === id) return no("dup");   // 내일부터 든 카드끼리만 견줌(오늘 빼는 카드를 다른 칸에 옮기기는 됨)
  }
  const cost = now ? swapCost(ctx.P) : 0;
  if (cost && Number.isFinite(ctx.vault) && ctx.vault < cost) return { ok: false, why: "money", cost };
  return { ok: true, why: null, cost };
}

const withEntry = (state, kind, i, entry) => {
  const arr = [...(state.slots?.[kind] || Array.from({ length: SLOT_KINDS[kind].max }, () => null))];
  arr[i] = entry; return { ...state, slots: { ...state.slots, [kind]: arr } };
};

/** 꽂기(빈 칸이면 무료, 꽂힌 카드를 바꾸면 swapCost). → { ok, why, cost, state } — 안 되면 state는 받은 그대로 */
export function placeCard(state, slot, id, day, ctx = {}) {
  const r = canPlace(state, slot, id, day, ctx); if (!r.ok) return { ...r, state };
  const s = parseSlot(slot), prev = liveAt(entryOf(state, s.kind, s.i), day);
  return { ...r, state: withEntry(state, s.kind, s.i, { id, prev, day }) };
}

/** 빼기(무료, 내일 아침부터 빈 칸). → { ok, why, cost: 0, state } */
export function removeCard(state, slot, day) {
  const s = parseSlot(slot); if (!s) return { ok: false, why: "badSlot", cost: 0, state };
  if (!isDayKey(day)) return { ok: false, why: "badDay", cost: 0, state };
  const e = entryOf(state, s.kind, s.i);
  if (e && e.day >= day) return { ok: false, why: "today", cost: 0, state };
  const now = liveAt(e, day); if (!now) return { ok: false, why: "empty", cost: 0, state };
  return { ok: true, why: null, cost: 0, state: withEntry(state, s.kind, s.i, { id: null, prev: now, day }) };
}

/** 저장용 사본(지난 바꾸기 기록은 그대로: 하루 한 번 검사에 씀) */
export function toSave(state) {
  const r = fromSave(state); if (!r) return null;
  return { v: r.v, slots: Object.fromEntries(SLOT_ORDER.map(k => [k, r.slots[k].map(e => (e ? { ...e } : null))])), owned: Object.fromEntries(Object.entries(r.owned).map(([k, o]) => [k, { ...o }])) };
}

/**
 * 저장 읽기. 없거나 객체가 아니면 null(규칙판이 아직 없음 — World가 별을 보고 startRules). 깨진 값은 고쳐서 읽음:
 * 모르는 카드 id는 버림 · 얻지 않은 카드나 다른 칸 카드는 칸에서 뺌 · 같은 카드가 두 칸이면 앞 칸만 · 날짜는 0 이상 정수.
 */
export function fromSave(j) {
  if (!j || typeof j !== "object" || Array.isArray(j)) return null;
  const r = emptyRules();
  if (j.owned && typeof j.owned === "object" && !Array.isArray(j.owned)) for (const [id, o] of Object.entries(j.owned)) {
    if (!cardOf(id)) continue;
    const d = Number.isFinite(o?.d) ? Math.max(0, Math.floor(o.d)) : 0;
    r.owned[id] = { d, from: typeof o?.from === "string" ? o.from : "" };
  }
  const okId = (id, k) => (cardOf(id) && CARDS[id].slot === k && r.owned[id] ? id : null);
  const seen = new Set();
  for (const k of SLOT_ORDER) {
    const src = Array.isArray(j.slots?.[k]) ? j.slots[k] : [];
    for (let i = 0; i < SLOT_KINDS[k].max; i++) {
      const e = src[i]; if (!e || typeof e !== "object") continue;
      let id = okId(e.id, k), prev = okId(e.prev, k);
      if (id && seen.has(id)) id = null;
      if (!id && !prev) continue;
      const day = Number.isFinite(e.day) ? Math.max(0, Math.floor(e.day)) : 0;
      if (id) seen.add(id);
      r.slots[k][i] = { id, prev, day };
    }
  }
  return r;
}

/** 짧은 이름: place = placeCard, remove = removeCard */
export const place = placeCard;
export const remove = removeCard;
