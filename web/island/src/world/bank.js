// 은행 금고(순수 계산·숫자). 금고(bank.vault) = 플레이어의 돈. 갈매미 각자의 돈(u.coins)은 그 갈매미 것.
//  · 금고로 들어오는 돈: 갈매미가 은행에 낸 돈(집 계약금·대출 상환·저장고 음식·가구 = bank.returned) + 세금(마을 하루마다, 가진 돈의 일부).
//  · 금고에서 나가는 돈: 플레이어가 놓는 건물의 설계비(놓을 때) + 공사 품삯(망치질 한 바퀴마다). 갈매미 돈은 건설에 쓰지 않음.
//  · 중앙은행(monetary.js)이 켜진 섬: 새 돈은 플레이어의 🖨️ 찍어내기로만(bank.issued·printed). 예외 하나: ⛵ 손님 숙박비는 섬 밖에서 들어오는 돈(bank.guestIn, 장부 guest). 상인 가공품·저장고 매입·소지품 판매·창업 자금·축하금·예금 이자는 금고에서 나감.
//    (중앙은행이 꺼진 예전 규칙에서만 이것들을 새로 찍음) 설계비는 지을 갈매미(건축가·목수)에게 가서 마을로 돎(예전 규칙은 그냥 나감).
//    저절로 나가는 돈(매입·이자·축하금 등)은 금고에 BUY_KEEP × P를 남기고 그 위로만(품삯·설계비 몫).
//  · 집: 집값을 다 못 가진 갈매미는 계약금(LOAN_DOWN)을 내고 나머지를 금고에서 빌림. 마을 하루마다 하루 몫(per)이 밀린 몫(due)에 더해지고(loanDay),
//    날이 바뀔 때(주머니 → 모자라면 예금)와 낮 동안 돈이 생길 때(5초마다, 주머니만 — World.payDueLoans) REPAY_KEEP(옷을 사야 하는 갈매미는 옷값 + 밥값 두 번어치, World.repayKeep)을 남기고 밀린 몫을 갚음.
//    중앙은행이 켜진 섬은 이자(금리 + 1%p)가 밀린 몫이 없는 날에만 붙고(밀렸으면 「갚을 날 미룸」 — 이자 없음), 빚은 처음 빌린 돈의 LOAN_CAP배를 넘지 않음.
//    빚이 있는 갈매미는 가구·코코아를 살 때 밀린 몫 + REPAY_KEEP을 남김(spareOf, unitBrain).
//  · 금고가 바닥나면: 대출 거절(집 없이 지냄·만족도 −10) · 품삯 밀림(일은 계속, 만족도 −10, 돈이 들어오면 나눠 갚음) · 말풍선·소식지.
import { newsDay } from "./news.js";
import { newMon, monFromSave } from "./monetary.js";
import { newBiz, bizFromSave } from "./projects.js";
import { newFeast, feastFromSave } from "./feast.js";

export const VAULT_START = 300;      // 새 섬 금고 기본 돈(사용자 요청 "처음에 주는 돈 넉넉히" → 60에서 300. 집 한 채 = 설계비 10 + 품삯 약 10 → 처음 열다섯 채 몫. 첫 집 한 채는 섬에 지어져 있음)
export const VAULT_LEGACY = 100;     // 금고가 생기기 전 저장을 불러올 때의 금고(예전 새 섬 값 그대로)
export const VAULT_LOW = 30;         // 이보다 적으면 "얼마 안 남음" 알림(규칙은 그대로)
export const VAULT_REARM = 60;       // 이만큼 다시 차면 "얼마 안 남음"을 또 알릴 수 있음
export const LOAN_DOWN = 0.4;        // 계약금 비율(작은 집 30 → 12 + 대출 18)
export const LOAN_DAYS = 5;          // 대출은 마을 5일에 나눠 갚음
export const LOAN_RESERVE = 20;      // 빌려주고도 금고에 이만큼 남아야 빌려줌(품삯 열 번 몫)
export const REPAY_KEEP = 10;        // 갚고도 갈매미에게 이만큼은 남김(밥 두 끼 값)
export const TAX_RATE = 0.05, TAX_KEEP = 20, TAX_CAP = 8;   // 세금: (돈 − 20) × 5%, 한 마리 하루 8까지
export const LEDGER_DAYS = 7;        // 장부는 최근 7일
/** 장부 칸 중 returned(돌아온 돈) 안의 몫: 집값(계약금) · 대출 상환 · 진료·약 · 옷 · 가게(코코아·저장고 음식·가구) · 숙박(빈 집 손님 숙박비). 몫 합 ≤ returned, 나머지는 '그 밖'(주문 장식 자재값 등) */
export const LEDGER_PARTS = ["house", "repay", "clinic", "clothes", "shop", "lodging", "evening"];   // evening: 저녁 장보기 은행 가게 몫(monetary.js)
/** 손님 숙박비(🪙): 집 없는 갈매미가 주인 없는 빈 집에서 자면 하룻밤(stayKey)에 한 번 → 금고. 가진 만큼, 없으면 무료(진료비와 같은 방식).
 *  2 = 품삯(E.WAGE) 한 바퀴 · 밥 한 끼(FOOD_PRICE 3)보다 싸고 진료비(3)보다 쌈. 작은 집 30이면 15박 값 → 오래 묵느니 집을 사는 게 낫게 */
export const LODGING_FEE = 2;
/** 숙박 한 번의 키 'YYYY-MM-DD'(기기 시계 = 화면의 daylight 시각, 시간 배수로 빨리 감아도 그 시각): 하룻밤 = 해 질 녘(world.isNight가 켜짐)부터
 *  다음 아침(꺼짐)까지, 키는 그 밤이 시작된 날짜(밤인데 정오 전이면 전날). 낮잠은 그날 밤과 같은 키(그날 낮 + 그날 밤 = 한 번):
 *  야행성(낮에 잠)도 한 번 내고, 아침형이 낮잠 뒤 밤에 또 자도 두 번 내지 않음 → 손님 한 마리 24시간에 최대 한 번 */
export function stayKey(date, night) {
  const d = new Date(date.getTime()); if (night && d.getHours() < 12) d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
/** 중앙은행(monetary.js) 장부 칸: printed 🖨️ 찍어 금고에 넣은 돈(유일한 새 돈) · buy 금고로 산 가공품·저장고 음식·소지품 · grant 금고에서 준 축하금·창업 자금·나눠주기 ·
 *  interest 금고에서 낸 예금 이자. seig(발행 수수료)·retired(거둬 없앤 돈)는 MON-4 옛 칸(이제 늘 0, 옛 저장 장부 읽기용) */
export const LEDGER_MON = ["seig", "retired", "interest", "printed", "buy", "grant", "guest"];   // guest: 손님 숙박비(섬 밖에서 들어온 돈, 찍은 돈과 따로)
/** 🚩 사업·🎪 잔치 장부 칸(보상 1단계, projects.js · feast.js): works 사업 섬 밖 품삯(금고 → 섬 밖) · fete 불꽃(금고 → 섬 밖) ·
 *  bizbuy 사업 재료를 갈매미 가방에서 삼(금고 → 갈매미, 이동) · feast 모닥불 재료를 갈매미 가방에서 삼(금고 → 갈매미, 이동) ·
 *  stall 장터 노점에서 갈매미가 쓴 돈(주머니 → 섬 밖 상인, 금고와 상관없음). 금고 띠 셈(World.vaultBand)에는 하나도 넣지 않음(플레이어가 고른 지출) */
export const LEDGER_REWARD = ["works", "fete", "bizbuy", "feast", "stall"];
const LEDGER_KEYS = ["tax", "returned", "fees", "wages", "lent", "refunds", "custom", ...LEDGER_PARTS, ...LEDGER_MON, ...LEDGER_REWARD];
/** 하루치 빈 장부 칸 */
export const ledgerDay = day => Object.fromEntries([["day", day], ...LEDGER_KEYS.map(k => [k, 0])]);
export const FEE_UNKNOWN = 5;        // 표에 없는 건물의 설계비

/** 공사 웃돈 품삯 표(🪙, 예전 설계비). 값 없는 건설: 놓을 때 금고에서 안 나가고, 이만큼(× 성장 배수 × 물가)을 짓는 갈매미에게 바퀴마다 나눠 줌(World.bonusFor).
 *  집은 집값의 약 ⅓, 장식 2, 다리는 칸마다 1, 눈사람·은행 0 */
export const FEE = {
  stairs: 2, bench: 2, flowerbed: 2, bunting: 2, festLantern: 2, seasonDeco: 2, streetlamp: 3, snowman: 0,
  bridge: 1, dock: 3, pier: 4, field: 5, fountain: 8, storehouse: 12, market: 15, windmill: 15,
  cafe: 20, clinic: 20, hospital: 40, shop: 25, post: 30, aquarium: 30,
  house: 10, cottage: 15, giantHouse: 15, manor: 30, bank: 0,
  // Kenney 장식: 1칸짜리는 벤치·화단처럼 2, 2칸 이상·별로 여는 것은 조금 더
  barrel: 2, crate: 2, crateBottles: 2, seaFlag: 2, woodFence: 2, hedge: 2, signpost: 2, woodpile: 2, mushrooms: 2, stoneColumn: 2, lanternPost: 3, handcart: 3,
  rowboat: 4, stallRed: 5, stallGreen: 5, tent: 4, treasureChest: 4, obelisk: 4, stoneRing: 4, stoneHead: 8,
  // 사용자 모델 15개(2026-12-05): 크기·별에 맞춰 카페(20)·잡화점(25)·우체국(30)·종합병원(40) 사이
  lantern2: 3, bakery: 15, stampShop: 15, guestHouse: 15, summonPlaza: 20, furnitureShop: 25, library: 25, bathhouse: 25, stage: 25, weatherStation: 25,
  townHall: 40, museum: 35, embassy: 35, tradePort: 35, airshipDock: 40,
};
export const feeOf = defId => FEE[defId] ?? FEE_UNKNOWN;

// ---- 물가(값 오름): 마을이 커질수록 설계비·집값이 오름(갈매미 돈과 세금이 늘어 금고가 금방 넘치지 않게)
//  배수 = 1 + 0.15 × (마을 등급 − 1, 0 이상) + 0.06 × (다 지은 집·시설 수 − 8, 0 이상), 최대 3. 소수 둘째 자리에서 반올림.
//  · 등급: 갯마을·어촌 +0, 항구 마을 +0.15, 섬 도시 +0.3.
//  · 집·시설 = 다 지은 건물 중 장식·계단·다리·은행이 아닌 것(집·시장·밭·낚시터·저장고·카페 등). 8채까지는 +0, 그 뒤 한 채마다 +0.06.
//  · 새 섬(어촌 이하, 집·시설 8채 이하)은 1배 그대로. 값 = 반올림(기본값 × 배수)(1 이상), 기본값 0(눈사람·은행·첫 시장)은 그대로 0.
//  예) 항구 마을 · 집·시설 12채 → 1 + 0.15 + 0.24 = 1.39 → 집 설계비 10 → 14, 작은 집 값 30 → 42(계약금 17 · 대출 25)
export const PRICE_RANK = 0.15, PRICE_RANK_FROM = 1, PRICE_PER = 0.06, PRICE_FREE = 8, PRICE_CAP = 3;
export const rankPartOf = rank => PRICE_RANK * Math.max(0, (rank || 0) - PRICE_RANK_FROM);
export const buildPartOf = n => PRICE_PER * Math.max(0, (n || 0) - PRICE_FREE);
export const priceMult = (rank, n) => Math.round(Math.min(PRICE_CAP, 1 + rankPartOf(rank) + buildPartOf(n)) * 100) / 100;
export const scaled = (base, mult) => base > 0 ? Math.max(1, Math.round(base * mult)) : 0;
/** 물가에 세는 건물인가(다 지은 집·시설): 장식·계단·다리·하나뿐인 건물(은행)은 빼고 */
export const growthCounts = def => !!def && !def.deco && !def.stairs && !def.bridge && !def.fixed && !def.bank;

export const downOf = (price, rate = LOAN_DOWN) => Math.ceil(price * rate);
export const perOf = loan => Math.ceil(loan / LOAN_DAYS);
/** 이 돈을 가진 갈매미의 하루 세금 */
/** rate: 세율(0~0.1, 기본 5%) — 🧾 세율 조절(World.setTax). 한 마리 하루 상한도 세율에 맞춰 늘고 줆(5%면 8 그대로) */
export const taxOf = (coins, rate = TAX_RATE) => Math.min(Math.round(TAX_CAP * rate / TAX_RATE), Math.floor(Math.max(0, (coins || 0) - TAX_KEEP) * rate));
/** 지금 갚을 돈: 밀린 몫(loan.due, 없으면 하루 몫 per)과 남은 빚 중 적은 것. 주머니는 keep(기본 REPAY_KEEP — 옷이 필요한 갈매미는 더, World.repayKeep)을 남기고,
 *  모자라면 예금(saved)에서(못 갚으면 0, 벌 없음) */
export const repayOf = (loan, coins, saved = 0, keep = REPAY_KEEP) => loan ? Math.max(0, Math.min(loan.due ?? loan.per, loan.left, Math.max(0, (coins || 0) - keep) + Math.max(0, saved || 0))) : 0;
/** 빚이 불어나는 한도: 처음 빌린 돈(orig)의 이만큼까지만 이자가 붙음 */
export const LOAN_CAP = 1.5;
/** 마을 날이 바뀔 때 대출(새 값, 원래 것은 안 바꿈): 갚기 전에 부름. ratePct = 금리(%, 중앙은행이 꺼졌으면 null → 이자 없음).
 *  · 이자(금리 + 1%p)는 밀린 몫이 없을 때(지난 몫을 다 갚았을 때)만 남은 빚에 붙음. 밀렸으면 「갚을 날 미룸」(이자 없음)
 *  · 빚은 ceil(orig × LOAN_CAP)를 넘지 않음(이미 넘은 옛 저장은 더 붙지 않음)
 *  · 하루 몫 per는 남은 빚 ÷ LOAN_DAYS(올림)보다 작아지지 않게 · 오늘 몫을 밀린 몫(due)에 더함(남은 빚까지) */
export function loanDay(loan, ratePct = null) {
  if (!loan || !(loan.left > 0)) return null; const orig = loan.orig || loan.left, due = Math.max(0, loan.due || 0);
  const left = ratePct != null && due <= 0 ? Math.min(Math.max(loan.left, Math.ceil(orig * LOAN_CAP)), Math.ceil(loan.left * (1 + ratePct / 100 + 0.01))) : loan.left;
  const per = Math.max(loan.per, Math.ceil(left / LOAN_DAYS));
  return { left, per, orig, due: Math.min(left, due + per) };
}
/** k만큼 갚은 뒤의 대출(새 값). 다 갚았으면 null */
export function loanPay(loan, k) {
  if (!loan) return null; k = Math.max(0, k || 0); const left = loan.left - k; if (left <= 0) return null;
  return { ...loan, left, due: Math.max(0, (loan.due || 0) - k) };
}
/** 빚이 있는 갈매미가 가구·코코아 같은 데 쓸 수 있는 돈: 주머니 − (그날 몫 + REPAY_KEEP). 빚이 없으면 주머니 그대로 */
export const spareOf = u => Math.max(0, (u?.coins || 0) - (u?.loan && u.loan.left > 0 ? Math.min(Math.max(u.loan.per, u.loan.due || 0), u.loan.left) + REPAY_KEEP : 0));

/** 집 거래 판단(난수 안 씀): { ok, price, down, loan, reason: "coins" | "vault" | null }.
 *  집값을 다 가졌으면 현금(금고가 비어도 됨). 아니면 계약금이 있고 금고에 대출금 + LOAN_RESERVE가 있어야 함. 경제가 없으면 현금만 */
export function houseDealFor(price, coins, vault, economy = true, downRate = LOAN_DOWN) {
  coins = coins || 0;
  if (coins >= price) return { ok: true, price, down: price, loan: 0, reason: null };
  if (!economy) return { ok: false, price, down: price, loan: 0, reason: "coins" };
  const down = downOf(price, downRate), loan = price - down;
  if (coins < down) return { ok: false, price, down, loan, reason: "coins" };
  if (vault < loan + LOAN_RESERVE) return { ok: false, price, down, loan, reason: "vault" };
  return { ok: true, price, down, loan, reason: null };
}

/** 새 섬의 은행 기록. issued·returned는 예전 뜻 그대로(hud가 읽음) */
export const newBank = (time = 0) => ({
  issued: 0, returned: 0,               // 찍은 돈 · 금고로 돌아온 돈(계약금·상환·저장고·가구)
  vault: VAULT_START,                    // 금고(플레이어 돈)
  taxed: 0, fees: 0, wages: 0,           // 누계: 세금 · 설계비(값 없는 건설 전 예전 저장 몫, 이제 늘지 않음) · 금고에서 나간 품삯(공사 웃돈 포함)
  custom: 0,                             // 누계: 섬 꾸미기(customize.js)에 쓴 돈(되돌리기 환불 뺌)
  owed: 0,                               // 지금 밀린 품삯 합(갈매미별 u.wageOwed의 합)
  lent: 0, repaid: 0, forgiven: 0,       // 누계: 빌려준 돈 · 갚은 돈 · 집이 철거돼 없애 준 빚
  day: newsDay(time),                    // 마지막으로 세금을 걷은 마을 날
  short: 0,                              // 1 = 금고 바닥 사태 진행 중(소식지는 사태마다 한 번)
  need: 0,                               // 거절한 대출이 요구한 금고(대출금 + 여유). 이만큼 차면 거절 표시(u.loanRefused)를 풂(사태 끝남과는 따로)
  low: 0,                                // 1 = "얼마 안 남음"을 이미 알림
  seig: 0, retired: 0, interest: 0,      // 누계(중앙은행): MON-4 발행 수수료·거둬 없앤 돈(이제 안 늚) · 금고에서 낸 예금 이자
  printed: 0, bought: 0, granted: 0,     // 누계(중앙은행): 🖨️ 찍은 돈 · 금고로 산 물건 · 금고에서 준 축하금 등
  guestIn: 0,                            // 누계: ⛵ 손님 숙박비(섬 밖 돈 — 돈의 합 보존의 예외, guests.js)
  leftOut: 0,                            // 누계: 🧳 떠난 갈매미가 들고 간 주머니·예금(섬 밖으로 나간 돈 — 돈의 합 보존의 예외, leaving.js)
  works: 0, fete: 0, stallOut: 0,        // 누계(보상 1단계): 🚩 사업 섬 밖 품삯 · 🎆 불꽃 · 🛍️ 장터 노점(갈매미 주머니 → 섬 밖) — 섬 밖으로 나간 돈(돈의 합 보존의 예외, monconserve)
  bizbuy: 0, feastBuy: 0,                // 누계(보상 1단계): 사업 재료 · 모닥불 재료를 갈매미 가방에서 산 돈(금고 → 갈매미, 이동)
  biz: newBiz(),                         // 🚩 마을 사업 사다리(projects.js)
  feast: newFeast(),                     // 🎪 마을 잔치(feast.js)
  mon: newMon(),                         // 중앙은행(monetary.js): 물가 · 발행 단계 · 금리 · 자동 · 오늘 한도
  ledger: [],                            // 최근 7일 [{ day, tax, returned, fees, wages, lent, refunds, custom, house, repay, clinic, clothes, shop, lodging }] (house·repay·clinic·clothes·shop·lodging: returned 안의 몫, LEDGER_PARTS) (custom: 그날 꾸미기에 쓴 돈) (clinic: 그날 의원 진료비·약값, returned 안에 든 몫) (refunds: 그날 공사 취소로 돌려받은 설계비, 놓은 날과 다를 수 있음)
});
const num = v => Number.isFinite(+v) ? +v : 0;
/** 저장에서 읽은 은행. 금고가 없는 예전 저장은 VAULT_LEGACY(100) + 지금까지 돌아온 돈(정의상 플레이어 돈이고 쓴 적이 없음),
 *  세금 날은 불러온 날로(불러오자마자 걷지 않게). 이상한 값은 0 이상으로 */
export function bankFromSave(j, time = 0) {
  const b = newBank(time); b.mon = j && j.mon === null ? null : monFromSave(j?.mon);   // 중앙은행이 없는 옛 저장: 돈은 그대로 + 4일 적응 + 자동(null = 중앙은행을 끈 지금 규칙, 시험 받침)
  if (!j || typeof j !== "object") { b.vault = VAULT_LEGACY; return b; }   // 은행 기록이 아예 없는 예전 저장도 100
  for (const k of ["issued", "returned", "taxed", "fees", "wages", "lent", "repaid", "forgiven", "need", "custom", "seig", "retired", "interest", "printed", "bought", "granted", "guestIn", "leftOut", "works", "fete", "stallOut", "bizbuy", "feastBuy"]) b[k] = Math.max(0, num(j[k]));
  b.biz = bizFromSave(j.biz); b.feast = feastFromSave(j.feast);   // 보상 1단계 전 옛 저장: 새 사다리·잔치 기록 없음
  b.vault = "vault" in j ? Math.max(0, num(j.vault)) : VAULT_LEGACY + b.returned;
  if (Number.isFinite(j.day) && j.day >= 1) b.day = Math.floor(j.day);
  b.short = j.short ? 1 : 0; b.low = j.low ? 1 : 0;
  b.ledger = (Array.isArray(j.ledger) ? j.ledger : []).filter(e => e && e.day >= 1).slice(-LEDGER_DAYS)
    .map(e => { const o = ledgerDay(e.day | 0); for (const k of LEDGER_KEYS) o[k] = num(e[k]); return o; });   // 예전 장부엔 없는 칸(몫·custom·refunds) → 0
  return b;
}
/** 저장에서 읽은 갈매미 대출(없으면 null) */
export function loanFromSave(l) {
  const left = Math.max(0, Math.floor(num(l?.left))), per = Math.max(1, Math.floor(num(l?.per))), orig = Math.max(0, Math.floor(num(l?.orig))), due = Math.max(0, Math.floor(num(l?.due)));
  if (!(left > 0)) return null;
  if (orig) return { left, per, orig, due: Math.min(left, due) };
  // orig(처음 빌린 돈)가 없는 옛 저장: 예전 규칙은 빌릴 때 per = ceil(빌린 돈 ÷ LOAN_DAYS)로 정하고 바꾸지 않았으므로 처음 빚 ≈ per × LOAN_DAYS(올림 탓에 4닢까지 큼).
  // 예전 이자(갚든 못 갚든 마을 날마다)로 불어난 빚(famesim 열심히 30일: 처음 25~35닢이 4,000~6,600닢)은 그 LOAN_CAP배로 줄임 — 아니면 하루 몫이 수백~천 닢이 되어
  // 그 갈매미 주머니를 몇 달 동안 10닢으로 묶음. 줄인 몫은 World.fromJSON이 bank.forgiven에(빚은 돈이 아니라 돈의 합 M은 그대로)
  const o = Math.min(left, per * LOAN_DAYS);
  return { left: Math.min(left, Math.ceil(o * LOAN_CAP)), per, orig: o, due: 0 };
}
