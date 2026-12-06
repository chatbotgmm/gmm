// 🧳 갈매미가 섬을 떠나는 경우(순수 계산: 숫자·판정만. 난수·화면을 모름 — 굴림 없이 같은 상태면 같은 답).
//  사용자 요청: "정착하지 못하고 떠나는 경우나 호감도가 낮아져 떠나는 경우도 있어야함." + "굶는 갈매미와 밀린 품삯이 게임의 긴장감을 줄거라 굳이 0에 맞추려고 하지마"
//   → 돌보지 않으면 진짜로 떠나지만, 늘 먼저 알려 주고(말풍선 · 소식 · 카드에 까닭과 도울 길) 하루 동안 고칠 틈을 줌.
//  길 셋(마을 하루 = 마을 시간 600초, news.js NEWS_DAY_SECS. 판정은 마을 시간 LEAVE_STEP초마다 — 켜 둔 동안만 흐름):
//   ① 적응 기간(adjust): 새로 온 갈매미(🥚 부른 갈매미 · 주민이 된 손님)는 처음 ADJUST_DAYS일 동안 적응 점수를 쌓음.
//      ADJUST_START에서 시작해 마을 하루마다 기본으로 ADJ_BASE씩 익숙해지고, 굶음·배고픔·밀린 품삯·집 없음·밖에서 잠·병·속상함은 깎고, 기분 좋음은 보탬.
//      쓰다듬기·좋아하는 선물·이야기는 그 자리에서 보탬(하루 ADJ_CARE_DAY까지), 꺼리는 선물은 깎음. 기간이 끝났을 때 ADJUST_FAIL 아래면 떠날 마음.
//   ② 정이 멀어짐(bond): 한 번이라도 아는 사이(♥, bondReached ≥ 1)가 됐던 갈매미가 정이 BOND_LOW 아래로 내려가 BOND_LOW_DAYS일(살림까지 힘들면 BOND_LOW_DAYS_HARD일)
//      그대로면 떠날 마음. 정은 0에서 시작하므로 한 번도 친해진 적 없는 갈매미는 이 길로는 안 떠남.
//   ③ 살기 힘듦(hard, 아무 갈매미나 · 느림): 굶음·밖에서 잠·밀린 품삯·속상함·집 없음에 무게(HARD_W)를 매겨 쌓고(초당), 다 괜찮으면 HARD_DECAY씩 덜어 냄.
//      쌓인 것이 HARD_DAYS일 몫(굶음 무게 1로 잰 초)을 넘으면 떠날 마음. 내내 굶으면 2.5일, 품삯만 내내 밀리면 6일쯤, 집 없이 속상하기만 하면 7.5일쯤.
//      쓰다듬기·좋아하는 선물·이야기도 조금씩 덜어 줌(HARD_CARE) — 굶음은 돌봄으로 못 덮음.
//  떠날 마음(warn) → GRACE_DAYS일 동안 고치면 마음을 고쳐 먹음(취소): ① 적응 점수가 ADJUST_OK 이상 · ② 정이 BOND_OK 이상 · ③ 살림이 HARD_FIX_SECS 동안 내내 괜찮거나 쌓인 것이 HARD_CANCEL배 아래.
//   못 고치면 떠남(작별 → 부두 → 배). 한 번 고쳐 먹으면 CALM_DAYS일 동안은 새로 떠날 마음을 먹지 않음(깜빡이지 않게).
//  마을이 무너지지 않게: 갈매미가 MIN_GULLS마리 이하면 아무도 떠날 마음을 먹지 않고, 마을 하루에 LEAVE_PER_DAY마리까지만 떠남(나머지는 그날 기다림).
//  다녀온 사이(World.applyAway): 마을 시간이 흐르지 않으므로 awayDuesDays(1~3)일 몫으로 셈 — 이미 먹은 떠날 마음의 남은 날이 줄어 떠날 수 있고,
//   정이 낮은 날 수 · 적응 기간(기본 익숙해짐만)도 흐름. 새로 먹는 떠날 마음은 늘 하루를 다 남겨 둠(돌아와서 보고 고칠 틈). 살림(③)은 다녀온 사이엔 안 쌓음(배고픔도 멈춰 있음).
//  예전 저장(떠난 기록이 없는 저장): 모든 갈매미에게 CALM_DAYS일 쉼을 줌 → 불러오자마자 아무도 떠날 마음을 먹지 않음.
import { HUNGRY } from "./jobs.js";
import { NEWS_DAY_SECS } from "./news.js";
import { josa } from "../util.js";

export const DAY = NEWS_DAY_SECS;              // 마을 하루(초)
export const LEAVE_STEP = 10;                        // 판정 간격(마을 초)
// ① 적응 기간
export const ADJUST_DAYS = 3;
export const ADJUST_START = 50, ADJUST_MAX = 100, ADJUST_FAIL = 35, ADJUST_OK = 45;
/** 마을 하루 내내 그 상태면 더해지는 적응 점수(상태가 겹치면 모두 더함) */
export const ADJ_RATE = { base: 6, starve: -60, hungry: -12, owed: -24, noHome: -3, sleepOut: -60, sick: -10, gloom: -8, happy: 8 };
/** 돌봄 한 번에 더하는 적응 점수(좋은 것은 마을 하루 ADJ_CARE_DAY까지) */
export const ADJ_CARE = { pet: 3, gift: 8, talk: 4, badGift: -6 };
export const ADJ_CARE_DAY = 18;
// ② 정이 멀어짐
export const BOND_KNOWN = 1;                   // 이 하트 단계에 닿은 적이 있어야(아는 사이)
export const BOND_LOW = 2, BOND_OK = 3;        // 정이 BOND_LOW 아래면 「멀어짐」, 떠날 마음은 BOND_OK 이상이면 풀림
export const BOND_LOW_DAYS = 2, BOND_LOW_DAYS_HARD = 1;
// ③ 살기 힘듦(무게: 그 상태로 1초 = 쌓이는 값)
export const HARD_W = { starve: 1, sleepOut: 1, owed: 0.4, gloom: 0.15, noHome: 0.08 };
export const HARD_DAYS = 2.5, HARD_DECAY = 0.5, HARD_FIX_SECS = 120, HARD_KEEP = 0.5, HARD_CANCEL = 0.7;   // 취소되면 쌓인 것을 HARD_KEEP배로 · 떠날 마음은 쌓인 것이 문턱의 HARD_CANCEL배 아래로 내려가도 풀림
/** 돌봄 한 번에 덜어 내는 살기 힘듦(쓰다듬기·좋아하는 선물·이야기 — 마음이 놓임). 굶음(초당 1, 하루 600)은 돌봄으로 못 덮음 → 밥을 챙겨야 함 */
export const HARD_CARE = { pet: 60, gift: 200, talk: 100, badGift: 0 };
// 떠날 마음 · 떠남
export const GRACE_DAYS = 1, CALM_DAYS = 1;
export const MIN_GULLS = 2, LEAVE_PER_DAY = 1;
export const WALK_MAX = 90;                    // 작별 갈매미가 부두까지 이만큼(마을 초) 넘게 걸리면 그 자리에서 배를 탐
export const WORRY_SAY_SECS = 90;              // 떠날 마음인 갈매미가 이만큼(마을 초)마다 한 번 걱정 말풍선
export const FRIEND_FUN = 10, FRIEND_SOCIAL = 15;   // 떠난 갈매미의 친구(호감 친구 단계 이상)가 잃는 재미·친구 욕구
export const FACTOR_HALF = DAY;                // 까닭 기억(어느 것이 가장 힘들었나)이 반으로 줄어드는 시간
export const LOG_MAX = 40;                     // 떠난 기록은 이만큼까지

export const WORRY_SAY = "😟 여기 계속 있어도 될까…";
export const STAY_SAY = "😊 조금 더 지내 볼래!";
export const BYE_SAY = "👋 그동안 고마웠어…";
/** 까닭(떠날 마음 글 · 떠난 글 · 도울 길). detail = 가장 힘든 살림(starve · sleepOut · owed · noHome · hungry · sick · gloom) */
export const WHY = {
  adjust: { icon: "🧳", worry: "섬 생활이 아직 낯설대요", gone: "섬 생활이 안 맞았대요", help: "쓰다듬기·좋아하는 선물·이야기, 그리고 집·밥·품삯을 챙겨 주세요" },
  bond: { icon: "💔", worry: "요즘 너랑 사이가 멀어졌대요", gone: "너랑 사이가 멀어졌대요", help: "쓰다듬기·좋아하는 선물·이야기가 힘이 돼요" },
  hard: { icon: "🥀", worry: "살기가 너무 힘들대요", gone: "살기가 너무 힘들었대요", help: "집·밥·품삯을 챙겨 주세요" },
};
export const DETAIL = {
  starve: { text: "배를 너무 오래 곯았대요", gone: "배를 너무 오래 곯았대요", help: "먹을 것(저장고·밭·낚시)을 마련해 주세요" },
  sleepOut: { text: "집이 없어서 밖에서 잔대요", gone: "집이 없어서 밖에서 자야 했대요", help: "집을 지어 주세요" },
  noHome: { text: "집이 없어서 힘들대요", gone: "집이 없어서 힘들었대요", help: "빈 집을 짓거나, 일거리를 줘 집 살 돈을 모으게 해 주세요" },
  owed: { text: "품삯이 계속 밀렸대요", gone: "품삯이 계속 밀렸대요", help: "금고를 채워 밀린 품삯을 주세요" },
  hungry: { text: "자꾸 배가 고프대요", gone: "늘 배가 고팠대요", help: "먹을 것을 넉넉히 마련해 주세요" },
  sick: { text: "아픈데 낫지를 않는대요", gone: "아픈데 낫지를 않았대요", help: "의원을 지어 주세요" },
  gloom: { text: "요즘 기분이 계속 안 좋대요", gone: "기분이 계속 안 좋았대요", help: "꾸미기·길·카페로 기분을 올려 주세요" },
};
const FACTOR_KEYS = ["starve", "sleepOut", "owed", "noHome", "hungry", "sick", "gloom"];
/** 까닭 기억에 쓰는 무게(적응 점수 몫과 같은 비율) */
const FACTOR_W = { starve: 60, sleepOut: 60, owed: 24, noHome: 6, hungry: 12, sick: 10, gloom: 12 };

/** 갈매미마다의 떠남 상태(새 갈매미 · 예전 저장): adj 적응 기간 { left 남은 초, score } | null · warn 떠날 마음 { why, detail, left 남은 초 } | null ·
 *  low 정이 낮은 채 지난 초 · hard 살기 힘듦 쌓인 값 · good 떠날 마음 중 살림이 괜찮은 채 지난 초 · calm 새 마음을 안 먹는 남은 초 ·
 *  f 까닭 기억 { starve… } · care { d 마을 날, n 그날 더한 좋은 돌봄 점수 } · said 마지막 걱정 말풍선(마을 초) */
export const newLeave = (calm = 0) => ({ adj: null, warn: null, low: 0, hard: 0, good: 0, calm, f: {}, care: { d: 0, n: 0 }, said: -1e9 });
/** u.lv(없으면 만듦) */
export const lvOf = u => (u.lv ||= newLeave());
/** 적응 기간 시작(🥚 소환 · 주민이 된 손님) */
export function startAdjust(u) { lvOf(u).adj = { left: ADJUST_DAYS * DAY, score: ADJUST_START }; return u.lv.adj; }

/** 지금 살림(갈매미만 봄): 굶음(포만감 0) · 배고픔 · 밀린 품삯 · 집 없음 · 밖에서 잠(집 없이 건물 밖에서 자는 중) · 병 · 속상함(만족도 35 아래) · 기분 좋음(75 이상) */
export function factorsOf(u) {
  const full = u.full ?? 80, sat = u.sat ?? 50, noHome = !u.home, asleep = u.state === "Sleep" || u.insideAct === "sleep";
  return { starve: full <= 0, hungry: full > 0 && full < HUNGRY, owed: (u.wageOwed || 0) > 0, noHome, sleepOut: noHome && asleep && !u.insideBuildingId,
    sick: !!u.sick, gloom: sat < 35, happy: sat >= 75 };
}
/** 마을 하루 몫 적응 점수 변화(이 살림이 하루 내내라면) */
export function adjustRate(f) { let r = ADJ_RATE.base; for (const k of FACTOR_KEYS) if (f[k]) r += ADJ_RATE[k]; if (f.happy) r += ADJ_RATE.happy; return r; }
/** 초당 살기 힘듦 변화: 힘든 것이 있으면 무게 합, 다 괜찮으면 −HARD_DECAY */
export function hardRate(f) { let r = 0; for (const k of Object.keys(HARD_W)) if (f[k]) r += HARD_W[k]; return r > 0 ? r : -HARD_DECAY; }
/** 힘든 살림이 하나라도 있나(③과 정 길의 빠른 문턱) */
export const lifeBad = f => !!(f.starve || f.sleepOut || f.owed || f.noHome);
/** 정 길에 들어갈 수 있나: 아는 사이에 닿은 적 있음(bondGifts = 닿아 본 가장 높은 단계) */
export const wasClose = u => Math.max(u?.bondGifts | 0, (u?.bond || 0) >= 5 ? 1 : 0) >= BOND_KNOWN;
/** 가장 힘들었던 살림(까닭 기억 f에서, 없으면 null) */
export function worstFactor(lv) { let best = null, bv = 0.5; for (const k of FACTOR_KEYS) { const v = (lv?.f?.[k] || 0) * FACTOR_W[k]; if (v > bv) { bv = v; best = k; } } return best; }

/** 한 판정(dt 마을 초). ctx = { day 마을 날, worry 새 떠날 마음을 먹어도 되나, leave 떠나도 되나 }.
 *  돌려줌: null | { kind: "worry", why, detail } | { kind: "stay", why } | { kind: "go", why, detail } */
export function stepLeave(u, dt, ctx = {}) {
  const lv = lvOf(u), f = factorsOf(u), k = Math.pow(0.5, dt / FACTOR_HALF);
  for (const key of FACTOR_KEYS) { const v = (lv.f[key] || 0) * k + (f[key] ? dt : 0); if (v > 0.01) lv.f[key] = v; else delete lv.f[key]; }
  if (lv.calm > 0) lv.calm = Math.max(0, lv.calm - dt);
  // ① 적응 점수
  if (lv.adj) { lv.adj.score = clampScore(lv.adj.score + adjustRate(f) * dt / DAY); lv.adj.left = Math.max(0, lv.adj.left - dt); }
  // ③ 살기 힘듦
  lv.hard = Math.max(0, lv.hard + hardRate(f) * dt);
  // ② 정이 낮은 날 수(아는 사이였던 갈매미만)
  const low = wasClose(u) && (u.bond || 0) < BOND_LOW; lv.low = low ? lv.low + dt : 0;
  if (lv.warn) return stepWarn(u, lv, f, dt, ctx);
  const why = ctx.worry === false || lv.calm > 0 ? null : mindOf(u, lv, f);
  if (lv.adj && lv.adj.left <= 0 && why !== "adjust") lv.adj = null;              // 적응 기간을 잘 넘김
  if (!why) return null;
  const detail = detailOf(why, lv, f);
  lv.warn = { why, detail, left: GRACE_DAYS * DAY }; lv.good = 0; lv.said = -1e9;
  return { kind: "worry", why, detail };
}
const clampScore = s => Math.max(0, Math.min(ADJUST_MAX, s));
/** 지금 새로 떠날 마음을 먹을 까닭(앞선 것이 먼저): 적응 실패 → 정이 멀어짐 → 살기 힘듦. 없으면 null */
export function mindOf(u, lv = lvOf(u), f = factorsOf(u)) {
  if (lv.adj && lv.adj.left <= 0 && lv.adj.score < ADJUST_FAIL) return "adjust";
  if (wasClose(u) && lv.low >= (lifeBad(f) ? BOND_LOW_DAYS_HARD : BOND_LOW_DAYS) * DAY) return "bond";
  if (lv.hard >= HARD_DAYS * DAY) return "hard";
  return null;
}
/** 떠날 마음의 자세한 까닭: 적응·살기 힘듦은 가장 힘들었던 살림, 정은 살림도 힘들면 그것 */
function detailOf(why, lv, f) { const w = worstFactor(lv); return why === "bond" ? (lifeBad(f) ? w : null) : w; }
/** 떠날 마음이 풀렸나(까닭마다) */
export function fixedNow(u, lv = lvOf(u)) {
  const w = lv.warn; if (!w) return true;
  if (w.why === "adjust") return !!lv.adj && lv.adj.score >= ADJUST_OK;
  if (w.why === "bond") return (u.bond || 0) >= BOND_OK;
  return lv.good >= HARD_FIX_SECS || lv.hard < HARD_DAYS * DAY * HARD_CANCEL;
}
function stepWarn(u, lv, f, dt, ctx) {
  const w = lv.warn;
  lv.good = lifeBad(f) ? 0 : lv.good + dt;
  if (fixedNow(u, lv)) return cancel(lv);
  w.left = Math.max(0, w.left - dt);
  if (w.left > 0 || ctx.leave === false) return null;                           // 남은 날이 끝났어도 그날 이미 누가 떠났으면(LEAVE_PER_DAY) 기다림
  return { kind: "go", why: w.why, detail: w.detail ?? worstFactor(lv) };
}
function cancel(lv) {
  const why = lv.warn.why; lv.warn = null; lv.calm = CALM_DAYS * DAY; lv.good = 0;
  if (why === "adjust") lv.adj = null;                                           // 적응 기간을 넘긴 셈
  if (why === "bond") lv.low = 0;
  if (why === "hard") lv.hard *= HARD_KEEP;
  return { kind: "stay", why };
}
/** 돌봄 한 번(kind: pet · gift · talk · badGift). day = 마을 날. 적응 기간이면 점수를 고치고, 떠날 마음이면 다시 판정할 수 있게 그대로 둠(다음 판정에서 풀림). 더한 점수 */
export function noteCare(u, kind, day = 0) {
  const lv = lvOf(u), add = ADJ_CARE[kind] || 0; if (HARD_CARE[kind]) lv.hard = Math.max(0, lv.hard - HARD_CARE[kind]);
  if (!lv.adj || !add) return 0;
  if (lv.care.d !== day) lv.care = { d: day, n: 0 };
  const n = add > 0 ? Math.max(0, Math.min(add, ADJUST_CARE_LEFT(lv))) : add; if (add > 0) lv.care.n += n;
  lv.adj.score = clampScore(lv.adj.score + n); return n;
}
const ADJUST_CARE_LEFT = lv => ADJ_CARE_DAY - lv.care.n;

/** 다녀온 사이(days = 쳐 주는 마을 날 수, World.applyAway가 awayDuesDays로). ctx는 stepLeave와 같음.
 *  ① 먹은 떠날 마음의 남은 날이 줄고, 끝났는데 안 풀렸으면 { kind: "go" } ② 적응 기간·정이 낮은 날 수가 흐름(살림 ③은 안 쌓음) ③ 새 떠날 마음은 남은 날을 다 둔 채 시작 */
export function awayLeave(u, days, ctx = {}) {
  const lv = lvOf(u), secs = Math.max(0, days) * DAY; if (!secs) return null;
  if (lv.warn) {
    if (fixedNow(u, lv) && lv.warn.why !== "hard") return cancel(lv);
    lv.warn.left = Math.max(0, lv.warn.left - secs);
    return lv.warn.left > 0 || ctx.leave === false ? null : { kind: "go", why: lv.warn.why, detail: lv.warn.detail ?? worstFactor(lv) };
  }
  if (lv.adj) { lv.adj.score = clampScore(lv.adj.score + ADJ_RATE.base * Math.min(secs, lv.adj.left) / DAY); lv.adj.left = Math.max(0, lv.adj.left - secs); }
  lv.low = wasClose(u) && (u.bond || 0) < BOND_LOW ? lv.low + secs : 0;
  const why = ctx.worry === false || lv.calm > 0 ? null : mindOf(u, lv, { starve: false, sleepOut: false, owed: false, noHome: false });   // 다녀온 사이엔 살림을 모름(멈춰 있음) → 정 길은 느린 문턱
  if (lv.adj && lv.adj.left <= 0 && why !== "adjust") lv.adj = null;
  if (!why) return null;
  const detail = why === "bond" ? null : worstFactor(lv);
  lv.warn = { why, detail, left: GRACE_DAYS * DAY }; lv.good = 0; lv.said = -1e9;
  return { kind: "worry", why, detail };
}

// ---- 글
/** 떠날 마음 글: 적응·정은 "섬 생활이 아직 낯설대요" + (살림 까닭), 살기 힘듦은 살림 까닭만 */
export function worryText(warn) { if (!warn) return ""; const w = WHY[warn.why] || WHY.hard, d = DETAIL[warn.detail]; return warn.why !== "hard" ? `${w.worry}${d ? `. ${d.text}` : ""}` : d ? d.text : w.worry; }
/** 도울 길 */
export function helpText(warn) { if (!warn) return ""; const w = WHY[warn.why] || WHY.hard, d = DETAIL[warn.detail]; return warn.why === "adjust" || warn.why === "bond" ? w.help + (d && warn.why === "bond" ? `. ${d.help}` : "") : d ? d.help : w.help; }
/** 떠난 글: "💔 OO이 섬을 떠났어요. 너랑 사이가 멀어졌대요" */
export function goneText(name, why, detail) { const w = WHY[why] || WHY.hard, d = DETAIL[detail]; return `${josa(name, "이", "가")} 섬을 떠났어요. ${why === "hard" && d ? d.gone : w.gone}${why === "adjust" && d ? `. ${d.gone}` : ""}`; }
/** 짧은 도울 길(카드 둘째 알약) */
export function helpShort(warn) {
  if (!warn) return ""; if (warn.why === "bond") return "쓰다듬기·좋아하는 선물·이야기"; if (warn.why === "adjust") return "쓰다듬기·선물·이야기, 집·밥·품삯";
  return { starve: "먹을 것 마련하기", sleepOut: "집 지어 주기", noHome: "빈 집·일거리", owed: "금고 채워 품삯 주기", hungry: "먹을 것 넉넉히", sick: "의원 짓기", gloom: "꾸미기·길·카페" }[warn.detail] || "집·밥·품삯 챙기기";
}
/** 카드 알약 둘: 까닭(빨강) + 도울 길(💡). [{ key, tone, text, short, long }] — 떠날 마음이 없으면 빈 목록 */
export function leavePills(u) {
  const w = u?.lv?.warn; if (!w) return []; const t = worryText(w);
  return [{ key: "leave", tone: "danger", text: `😟 떠날까 고민 중: ${t}`, short: "😟 떠날 마음", long: `😟 떠날까 고민 중이에요. ${t}. ${helpText(w)}` },
    { key: "leaveHelp", tone: "info", text: `💡 ${helpShort(w)}`, long: `💡 ${graceWord(w.left)} 안에 마음이 풀리면 계속 지내요` }];
}
/** 남은 시간 글(카드 자세히): "하루쯤" · "반나절쯤" · "곧" */
export const graceWord = left => left > DAY * 0.6 ? "하루쯤" : left > DAY * 0.25 ? "반나절쯤" : "곧";

// ---- 저장
/** 저장용(아무 일 없으면 null → 저장에 안 적음) */
export function lvToSave(u) {
  const lv = u?.lv; if (!lv) return null;
  const r1 = x => Math.round(x * 10) / 10, o = {};
  if (lv.adj) o.a = { l: r1(lv.adj.left), s: r1(lv.adj.score) };
  if (lv.warn) o.w = { y: lv.warn.why, ...(lv.warn.detail ? { d: lv.warn.detail } : {}), l: r1(lv.warn.left) };
  if (lv.low > 0) o.lo = r1(lv.low); if (lv.hard > 0) o.h = r1(lv.hard); if (lv.calm > 0) o.c = r1(lv.calm); if (lv.good > 0) o.g = r1(lv.good);
  const f = Object.fromEntries(Object.entries(lv.f || {}).filter(([k, v]) => FACTOR_KEYS.includes(k) && v >= 1).map(([k, v]) => [k, Math.round(v)])); if (Object.keys(f).length) o.f = f;
  if (lv.care?.n > 0) o.cr = { d: lv.care.d, n: r1(lv.care.n) };
  return Object.keys(o).length ? o : null;
}
const lvNum = (x, lo, hi) => { const v = +x; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo; };
/** 저장에서 읽기. oldSave = 떠남이 생기기 전 저장(→ CALM_DAYS일 쉼, 아무도 바로 안 떠남) */
export function lvFromSave(j, oldSave = false) {
  const lv = newLeave(oldSave ? CALM_DAYS * DAY : 0); if (!j || typeof j !== "object") return lv;
  if (j.a && typeof j.a === "object") lv.adj = { left: lvNum(j.a.l, 0, ADJUST_DAYS * DAY), score: lvNum(j.a.s, 0, ADJUST_MAX) };
  if (j.w && typeof j.w === "object" && WHY[j.w.y]) lv.warn = { why: j.w.y, detail: DETAIL[j.w.d] ? j.w.d : null, left: lvNum(j.w.l, 0, GRACE_DAYS * DAY) };
  lv.low = lvNum(j.lo, 0, 1e6); lv.hard = lvNum(j.h, 0, 1e6); lv.calm = Math.max(lv.calm, lvNum(j.c, 0, CALM_DAYS * DAY)); lv.good = lvNum(j.g, 0, 1e6);
  if (j.f && typeof j.f === "object") for (const k of FACTOR_KEYS) if (+j.f[k] > 0) lv.f[k] = lvNum(j.f[k], 0, 1e6);
  if (j.cr && typeof j.cr === "object") lv.care = { d: j.cr.d | 0, n: lvNum(j.cr.n, 0, ADJ_CARE_DAY) };
  return lv;
}
/** 떠난 기록 { id, name, form, day, why, detail } 목록(예전 저장엔 없음 → 빈 목록) */
export const leftLogFromSave = list => (Array.isArray(list) ? list : []).filter(e => e && typeof e.name === "string" && WHY[e.why]).slice(-LOG_MAX)
  .map(e => ({ id: String(e.id || ""), name: e.name.slice(0, 12), form: typeof e.form === "string" ? e.form : "", day: Math.max(1, e.day | 0), why: e.why, ...(DETAIL[e.detail] ? { detail: e.detail } : {}) }));
