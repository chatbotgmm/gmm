// 🏛️ 기준금리(개편 R4, 설계 3-1 + 사용자 결정 4·5). 순수 계산만(월드·화면을 모름 → tests/rate.test.js). 월드 연결은 World.js(stepMon·setRate·print·rateForecast).
//  · 한 손잡이: 기준금리 0~6%, 0.5%p 눈금, 기본 2%(= 중립: 이 값에서 예전 물가 눈금 RREF와 같게 돎). 바꾸면 다음 마을 날(마을 시간 600초)부터 들음.
//  · 금리가 듣는 길(사용자 결정 4 「금리가 공사·장보기에 듣게, 예금은 따로」 → 돈의 합 그대로, monconserve):
//    ① 저금: 예금 목표 비율 saveShareOf = 0.1 + 8r(최대 0.6). 맡긴 돈은 주머니에서 빠져 물가 셈 A에서 빠짐(예전 길, 기울기만 10 → 8)
//    ② 씀씀이(돈이 도는 빠르기 V): demandOf = clamp(1.15 − 7.5r, 0.7, 1.15) — 0% 1.15, 2% 1.0, 6% 0.7.
//       저녁 장보기 몫(SHOP × V) · 갈매미 장식 주문·가구 사기 문턱(÷ V) · 목표 물가 P* = A × V ÷ (RREF × Yeff) (MV = PY)
//    ③ 공사 수요(집 사기): 대출로 집을 살 때 계약금 비율 downShareOf = 0.3 + 5r(최대 0.6) — 2%에서 예전 40%. 금리가 높으면 집 사기를 미룸
//    ④ 예금 이자(금고에서, 금고의 남는 돈 소모처) · 대출 이자 = 금리 + 1%p(bank.js loanDay) — 예전 그대로
//  · 은행장 귀띔(autoRate, 2026-12-08부터 금리는 플레이어만 바꿈): 마을 날이 바뀔 때 물가 띠 90~110을 보고 0.5%p씩(띠에서 멀면 1%p) 올리자·내리자고 말함.
//    띠 안 가장자리에서 빨리 움직이면 미리 0.5%p, 띠 안에서 거꾸로 움직이지 않으면 2%로 0.5%p씩 돌아가자고 함(World.applyRate)
//  · 🖨️ 긴급 발행(사용자 결정 5, 예전 하루 300 찍기를 바꿈): 마을 3일에 한 번, 100까지, 금고가 「모자람」일 때만. 찍으면 다음 날 목표 물가 +3%.
//    꿈방울 비용 훅: 월드에 꿈방울 지갑(mintPurse)이 생기면 3개(#47). 지금은 지갑이 없어 0
//  · 금고 알맞음 띠: 최근 3일 금고가 낸 공사·이자 돈(설계비 + 품삯 + 예금 이자 + 축하금)의 하루 평균 × 3 ~ × 5. 바닥은 마릿수 × 4
//  · 내일 예상(rateForecast): 지금 갈매미 주머니·예금과 지난 3일 만든 물건으로 다음 마을 날 하루치를 그대로 셈(같은 식) → 물가 · 저금 · 이자 지출 · 집 사기 · 장보기
//  글: 짧고 쉬운 말, 괄호와 가운뎃점 없음.

export const RATE_MIN = 0, RATE_MAX = 6, RATE_STEP = 0.5, RATE_NEUTRAL = 2, RATE_DEFAULT = 2;
export const BAND_LO = 0.9, BAND_HI = 1.1;       // 물가 띠(물가 지수 90~110)
export const AUTO_FAR = 0.2;                     // 띠에서 이만큼(물가 지수 20) 넘게 벗어나면 1%p씩
export const AUTO_TREND = 0.008;                 // 띠 안 가장자리에서 하루 0.8% 넘게 움직이면 미리 0.5%p
export const AUTO_CALM = 0.002;
/** 같은 은행장 조언을 다시 하기까지 마을 날(무시해도 날마다 조르지 않게, World.applyRate) */
export const ADVICE_GAP = 3;
export const AUTO_HOLD = 2;                      // 띠 안 움직임(미리·잔잔)은 금리를 바꾼 뒤 마을 이틀이 지나야(하루 물가 흔들림에 금리가 오락가락하지 않게). 띠 밖은 날마다                  // 띠 안: 금리가 2%보다 높은데 물가가 하루 0.2% 넘게 오르지 않으면(낮으면 거꾸로) 2%로 0.5%p 돌아감
export const DEMAND_HI = 1.15, DEMAND_LO = 0.7, DEMAND_SLOPE = 7.5;
export const SAVE_BASE = 0.1, SAVE_SLOPE = 8, SAVE_MAX = 0.6;
export const DOWN_BASE = 0.3, DOWN_SLOPE = 5, DOWN_MAX = 0.6;
export const EMERG_STEPS = [50, 100], EMERG_MAX = 100, EMERG_GAP = 3, EMERG_DREAM = 3, EMERG_PUSH = 0.03;
export const BAND_DAYS = 3, BAND_LOW_X = 3, BAND_HIGH_X = 5, BAND_FLOOR_PER = 4;

const rtClamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rtNum = (v, d = 0) => (v !== null && v !== "" && Number.isFinite(+v) ? +v : d);
/** 0.5%p 눈금으로 맞추고 0~6 안으로. 숫자가 아니면 d */
export const rateFix = (v, d = RATE_DEFAULT) => rtClamp(Math.round(rtNum(v, d) / RATE_STEP) * RATE_STEP, RATE_MIN, RATE_MAX);
/** 금리 % → 화면 글 「2.5%」 「3%」 */
export const rateText = p => `${Number.isInteger(p) ? p : p.toFixed(1)}%`;
/** ② 씀씀이 배수 V(금리 %) */
export const demandOf = pct => rtClamp(DEMAND_HI - DEMAND_SLOPE * (pct || 0) / 100, DEMAND_LO, DEMAND_HI);
/** ① 예금 목표 비율(금리 %) */
export const saveShareOf = pct => Math.min(SAVE_MAX, SAVE_BASE + SAVE_SLOPE * (pct || 0) / 100);
/** ③ 대출로 집 살 때 계약금 비율(금리 %) */
export const downShareOf = pct => Math.min(DOWN_MAX, DOWN_BASE + DOWN_SLOPE * (pct || 0) / 100);

/** 물가 P → 띠 낱말 "low" | "ok" | "high" */
export const priceBandOf = P => (P < BAND_LO - 1e-9 ? "low" : P > BAND_HI + 1e-9 ? "high" : "ok");
/** 은행장 조언(예전 은행장 자동, 2026-12-08부터 금리는 안 바꾸고 이 값을 귀띔만 · famesim RATE=auto 모형도 이 셈): 지금 금리 rate(%) · 물가 P · 오늘 물가 변화 pi · held 금리를 마지막으로 바꾼 뒤 지난 마을 날 → { to, why } (why: "high" 물가가 띠 위 · "rising" 오르는 중 · "low" 띠 아래 · "falling" · "calm" 2%로 돌아감 · null 그대로) */
export function autoRate(rate, P, pi = 0, held = Infinity) {
  rate = rateFix(rate); let to = rate, why = null;
  if (P > BAND_HI) { to = rate + (P > BAND_HI + AUTO_FAR ? 1 : RATE_STEP); why = "high"; }
  else if (P < BAND_LO) { to = rate - (P < BAND_LO - AUTO_FAR ? 1 : RATE_STEP); why = "low"; }
  else if (held < AUTO_HOLD) { /* 띠 안: 바꾼 지 얼마 안 됐으면 그대로 */ }
  else if (P > 1.03 && pi > AUTO_TREND) { to = rate + RATE_STEP; why = "rising"; }
  else if (P < 0.97 && pi < -AUTO_TREND) { to = rate - RATE_STEP; why = "falling"; }
  else if ((rate > RATE_NEUTRAL && pi <= AUTO_CALM && P <= 1.03) || (rate < RATE_NEUTRAL && pi >= -AUTO_CALM && P >= 0.97)) { to = rate + (rate < RATE_NEUTRAL ? RATE_STEP : -RATE_STEP); why = "calm"; }   // 띠 안: 금리가 막던 쪽 가장자리(103 넘게·97 밑)가 아니고 거꾸로 움직이지 않으면 2%로 한 칸
  to = rateFix(to); return { to, why: to === rate ? null : why };
}

/** 금고 알맞음 띠: outs = 최근 날들의 금고 공사·이자 지출(오늘 뺀, 오래된 것부터) · n = 마릿수 → { need 하루 어림, lo, hi } */
export function vaultBand(outs = [], n = 1) {
  const last = outs.filter(x => Number.isFinite(x) && x >= 0).slice(-BAND_DAYS);
  const avg = last.length ? last.reduce((a, x) => a + x, 0) / last.length : 0;
  const need = Math.max(BAND_FLOOR_PER * Math.max(1, n), Math.round(avg));
  return { need, lo: need * BAND_LOW_X, hi: need * BAND_HIGH_X };
}
/** 금고 → 띠 낱말 "short" 모자람 | "ok" 알맞음 | "idle" 남아돎 */
export const vaultWord = (vault, band) => (vault < band.lo ? "short" : vault > band.hi ? "idle" : "ok");
export const VAULT_WORD = { short: "모자람", ok: "알맞음", idle: "남아돎" };
/** 금고 한 낱말(판정은 이 하나): state = World.vaultState()(empty|low|ok) · word = vaultWord 결과(중앙은행이 없으면 null).
 *  바닥(empty: 품삯 밀림·품삯 한 번 몫도 없음)이 먼저, 얼마 안 남음(low: 금고 VAULT_LOW 미만)은 띠와 상관없이 모자람
 *  (마릿수 1~2면 띠 바닥이 작아 금고 25도 띠로는 알맞음·남아돎이 됨 → 색·툴팁·긴급 발행과 어긋나지 않게), 나머지는 띠 낱말 → { key, text } */
export function vaultLook(state = "ok", word = null) {
  if (state === "empty") return { key: "empty", text: "바닥" };
  const key = state === "low" ? "short" : VAULT_WORD[word] ? word : "ok";
  return { key, text: VAULT_WORD[key] };
}
/** 금고 경고 얼굴(위 칸·칩·은행 앱 잔액 카드·KPI): state = World.vaultState() · word = 띠 낱말 · tight = 금고가 품삯 몫(BUY_KEEP × P)보다 적음.
 *  경고(빠듯함)는 main 그대로 금고 VAULT_LOW 미만이거나 품삯 몫 아래일 때만 — 띠 「모자람」(금고 < 3 × 하루 지출)은 평소 판 거의 모든 날이라
 *  경고 색·「!」를 늘 켜 버림(vault-fix 검토 권고 b) → 「모자람」 낱말은 은행 앱 띠 카드에만(vaultLook). 남아돎은 띠 그대로 → { key: empty|tight|ok|idle, text } */
export function vaultFace(state = "ok", word = null, tight = false) {
  if (state === "empty") return { key: "empty", text: "바닥" };
  if (state === "low" || tight) return { key: "tight", text: "빠듯함" };
  return word === "idle" ? { key: "idle", text: VAULT_WORD.idle } : { key: "ok", text: VAULT_WORD.ok };
}
/** 금고 낱말 key → 경고 색 tone(empty 경보 · low 빠듯함·모자람 · ok 알맞음·남아돎). 카드·칩·툴팁 색도 낱말과 같은 판정을 따름 */
export const vaultToneOf = key => (key === "empty" ? "empty" : key === "short" || key === "tight" ? "low" : "ok");
/** 금고 남아돎 안내 글(띠 카드·은행장 메시지가 같은 글): 실제로 듣는 길만(monetary.js autoStep).
 *  mode: "hand" 손으로 정한 매입 단계 · "adapt" 옛 저장 적응 중(자동이 아직 안 돎) · "top" 이미 맨 위 단계 · "auto" 자동 */
export function idleTip(mode = "auto") {
  if (mode === "hand") return "재료 매입 예산을 올리면 은행이 갈매미들의 재료를 더 사들여요";
  if (mode === "adapt") return "며칠 뒤부터 은행이 재료 매입 예산을 올려 갈매미들의 재료를 더 사들여요";
  if (mode === "top") return "재료 매입 예산이 가장 높아요. 갈매미들이 재료를 더 팔면 금고 돈이 마을로 가요";
  return "은행이 재료 매입 예산을 한 칸씩 올려요. 갈매미들이 예산만큼 재료를 팔아야 더 올라가요";
}

/** 🖨️ 긴급 발행: 마지막으로 찍은 마을 날 emDay(0 = 한 번도 안 찍음) · 오늘 d → 다시 찍을 수 있기까지 남은 날(0 = 지금 됨) */
export const emergWait = (emDay, d) => (!emDay ? 0 : Math.max(0, EMERG_GAP - (d - emDay)));
/** 찍을 수 있나: 단계 n이 맞고 · 쿨이 지났고 · 금고가 모자람(또는 바닥) */
export const emergOk = (n, emDay, d, short) => EMERG_STEPS.includes(n) && emergWait(emDay, d) === 0 && !!short;

/** 다음 마을 날 하루치 셈(월드가 지금 숫자를 넘김, 난수 없음). gulls = [{ coins, saved, merchant, homeless, price }] (price: 집 없는 갈매미가 살 수 있는 가장 싼 집값, 없으면 0)
 *  기타: P · Ybar(지난 3일 만든 물건 평균) · n · vault · adapt · push · hasMerchant · 상수는 monetary.js에서 받음(K) */
export function forecastDay(s, pct, K) {
  const r = pct / 100, V = demandOf(pct), P = s.P;
  let saveDue = 0, shopOut = 0, shopAll = 0, interestWant = 0, buyers = 0;
  for (const g of s.gulls) {
    const due = K.saveMove(g.coins, g.saved, r, P, g.merchant);
    saveDue += due;
    interestWant += K.interestOf(g.saved, r, P);
    const sh = K.shopOf(g.coins - Math.max(0, due), P, g.merchant, s.hasMerchant, V); shopAll += sh.x; shopOut += sh.rest;
    if (g.homeless && g.price > 0) { const has = g.coins + g.saved; if (has >= g.price || has >= Math.ceil(g.price * downShareOf(pct))) buyers++; }
  }
  const interest = K.payableOf(interestWant, s.vault, P);
  const A = Math.max(0, s.pocket - shopOut - Math.max(0, saveDue));
  const Pstar = K.targetP(A, K.yEff(s.Ybar, s.n)) * V * (1 + (s.push || 0));
  const pi = s.adapt > 0 ? 0 : K.piOf(Pstar, P), next = K.nextP(P, pi);
  return { P: next, index: Math.round(next * 100), pi, saveDue: Math.round(saveDue), interest, buyers, shop: Math.round(shopAll), V };
}
