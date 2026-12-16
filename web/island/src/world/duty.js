// 🧑‍🍳 당번(바리스타·은행원·당번 의사·시장 당번): 일하는 시간 동안 맡은 건물에 상주하고, 있는 만큼 품삯을 꼬박꼬박 받음(사용자 결정: "당번 - 일하는 시간동안 그 건물 상주 => 확실하게 품삯을 받을 수 있음").
//  · 일하는 시간 = 그 갈매미의 체질에 맞는 시간(chrono.js offHours가 아닌 때): 아침형은 낮, 야행성은 밤. 마을엔 시계로 정한 일하는 시간이 따로 없고
//    (일은 기력으로 돌고, 체질은 어긋난 시간에 더 지치게만 함) 그 "깨어 일하기 좋은 때"가 곧 근무 시간. 밤낮을 모르면(시험·시뮬) 늘 근무 시간.
//  · 근무 중(onShift): 근무 시간이고 · 아프지 않고 · 배고프지 않고(포만감 HUNGRY 이상) · 지치지 않음(기력 SLEEP_BELOW 초과). 그동안 맡은 건물 카운터 뒤에 있음.
//    먹기·잠·병·쓰러짐 때만 나가고 다시 돌아옴. 건물이 없어지거나 당번에서 풀리면 그만. 근무 시간 밖엔 원래 직업대로 삶(전직하면 원래 직업은 사라짐, 아래 🎓).
//  · 근무하는 동안 원래 직업 일은 쉼(카드: "🌾 농부 쉼, ☕ 당번 중"). 맡은 공사가 있으면 내려놓음(다른 건축가가 이어 지음).
//  · 자리에서 기력은 걸을 때처럼 조금씩 닳음(POST_TIRE, 집 구경처럼 차오르지 않음): 근무가 길면 지쳐서 자러 감.
//  · 품삯: 자리에 있는 DUTY_PAY_SECS초마다 금고에서 품삯 한 번(World.payWage, 공사와 같은 값 = round(2 × 물가)). 금고가 모자라면 밀림(wageOwed).
//    예전의 잔·손님·환자마다 주던 품삯은 없앰(두 번 주지 않음). 손님이 내는 돈(코코아·진료비·약값)은 예전처럼 금고로.
//    DUTY_PAY_SECS = 60: famesim(FAMESIM_ECON, 당번 없음 = main과 같음, light·heavy × 씨앗 3 × 10일)에서 당번이 아닌 갈매미가 깨어 있는 1분에 번 돈은
//    heavy 2.04~2.39 · light 1.33~1.58, 여섯 판 가운데 값 약 1.8🪙(그때 물가 P 약 1.1 → 물가를 뺀 값 약 1.65🪙/분). 품삯은 round(2 × P)라
//    자리에 있는 1분에 2 / 1.65 ≈ 1.2번이면 맞먹지만, 당번은 먹으러 나가고 오가는 틈(깨어 있는 시간의 약 20%)엔 받지 않으므로 × 0.8 → 1분에 1번 = 60초.
//    → 근무 내내 자리에 있으면 깨어 있는 1분에 약 1.6~2.2🪙(물가 1~1.4)로 보통 일꾼만큼 벎(famesim FAMESIM_DUTY=1로 확인).
//    상인 B안에서 다시 맞춤 → 75초: famesim(FAMESIM_ECON + NOFILL + DUTY, light·heavy × 씨앗 3 × 20일, 당번 넷: 은행원·바리스타·당번 의사·시장 당번)에서
//    60초일 때 당번이 당번인 동안 깨어 있는 1분에 번 돈 heavy 2.54 · light 2.04, 당번이 아닌 갈매미 heavy 2.02 · light 1.65 → 1.26배 · 1.24배 ≈ 1.25배 더 받음.
//    품삯 간격을 60 × 1.25 = 75초로 늘리면 같아짐(갈매미마다 맞춘 값의 가운데도 heavy 70 · light 83초).
//  · 저장: 건물의 dutyT(다음 품삯까지 쌓인 자리 초, 0이면 안 씀). 예전 저장엔 없음 → 0
// 🎓 전직(사용자 결정: "당번으로 정하고 반복적으로 일하면 직업이 그에 해당하는 것으로 바뀌고, 그에 해당하는 보수를 받자"):
//  · 근무일: 그 역할로 실제 자리에 있었던(World.atPost) 마을 날(news.js newsDay, 마을 하루 600초)을 셈. 하루에 자리 POST_DAY_SECS초 이상이면 그날 1일.
//    역할마다 따로 셈(dutyLog.n[역할]). 당번에서 풀리거나 다른 역할로 바뀌어도 쌓인 날은 그대로 남음.
//  · JOB_DAYS(3)일이 되면 그 역할의 직업(DUTY_JOB: 바리스타·은행원·의사·시장지기)으로 바뀜. 원래 직업은 사라짐:
//    근무 시간 밖에는 쉬거나 돌아다님(jobs.js activityWeights · helpJobs가 일을 고르지 않음). 맡은 공사·몰아 하던 일은 내려놓음.
//  · 전직한 갈매미가 자기 역할 당번이면 품삯 시계 간격이 PRO_PAY_SECS: 금액은 그대로 round(2 × 물가)이고 간격만 줄여 정확히 1.25배.
//    75 / 1.25 = 60초 → 같은 시간에 75 / 60 = 1.25번 받음(금액 × 1.25는 정수로 안 떨어지는 때가 많아 간격으로 맞춤). 다른 역할 당번이면 그 역할은 아직 전직 전이라 75초 그대로.
//  · 하나뿐인 건축가·목수는 전직을 미룸(KEEP_JOBS · holdJob): 집·계단은 건축가, 시설은 목수만 지을 수 있는데 마을이 꽉 차면 새로 부를 수 없어 영영 못 짓게 됨.
//    날은 계속 쌓이고(3/3에서 멈춤) 카드에 "하나뿐인 건축가라 기다려요". 같은 직업이 또 생기면 다음 근무일에 바뀜.
//  · 예전 역할로 돌아가면 쌓인 날(3/3)이 그대로라 다음 근무일에 다시 바뀜. 카드는 그때 "다음 근무에 ☕ 바리스타가 돼요"(2/3으로 속이지 않음).
//  · 🔄 전직한 갈매미가 당번 자리를 모두 잃으면(사용자 결정: "당번에서 벗어나오면 원래 새로운 직업을 찾게") 마을에 가장 모자란 생산 직업을 새로 찾음
//    (population.js jobAfterDuty = 소환과 같은 jobForSummon 차례, 난수 없음: 목수 → 건축가 → 먹을 것 → 나무꾼·광부 → 가장 적은 직업. 상인·당번 직업은 안 고름).
//    자리를 잃는 길: 플레이어가 풀기 · 다른 갈매미로 바꾸기 · 건물 철거. 모두 건물의 당번 칸(barista·banker·doctor·keeper)에서 그 갈매미가 빠지는 것이라
//    World.freeDutyJobs가 그 칸만 보고 정함(stepDuty 매 걸음 + 당번 정하기 직후 + 불러오기). 다른 역할 자리로 옮겨 앉으면 자리가 있으니 그대로(여기선 품삯 그대로).
//    건물 옮기기·업그레이드 공사 중(당번 의사를 이어받음)은 칸이 남아 풀림이 아님. 근무 시간 밖도 풀림이 아님. 떠난 갈매미는 마을에서 빠지니 상관없음.
//    전직 전 갈매미(원래 직업 그대로)가 풀리면 지금처럼 원래 직업 그대로. 쌓인 날(dutyLog)은 남아 같은 역할로 다시 앉히면 다음 근무일에 바로 다시 바뀜.
//    옛 저장(이 규칙 전): 불러올 때 자리가 없는 전직 갈매미는 같은 규칙으로 한 번 직업을 찾음(소식 없이). 굶음·밀린 품삯은 건드리지 않음.
//  · 같은 역할 건물 당번으로 다시 정할 수도, 다른 역할로 정할 수도 있음(그 역할 날수를 새로 셈).
//  · 저장: 갈매미의 dutyLog { d: 오늘 마을 날, s: { 역할: 오늘 자리 초 }, n: { 역할: 근무일 } }. 옛 저장엔 없음 → 빈 기록. 잘못된 값은 버림(dutyLogFromSave)
import { offHours, SLEEP_BELOW } from "../units/chrono.js";
import { HUNGRY } from "./jobs.js";
import { JOBS } from "../data/catalog.js";
import { josa } from "../util.js";

export const DUTY_PAY_SECS = 75;
/** 자리에서 닳는 기력(초당, mind.js 걷기와 같은 0.15) */
export const POST_TIRE = 0.15;
/** 당번 역할: 건물 칸 · 안에서 하는 일(insideAct) · 카드 글 */
export const DUTY_ROLES = {
  barista: { icon: "☕", name: "바리스타", act: "barista" },
  banker: { icon: "🏦", name: "은행원", act: "banker" },
  doctor: { icon: "🩺", name: "당번 의사", act: "doctor" },
  keeper: { icon: "🛒", name: "시장 당번", act: "keeper" },   // 상인 B안: 시장 창구(원자재 사기·집 팔기·소지품 사기). 없으면 손님이 스스로 창구를 씀
};
/** 근무 시간인가: 체질에 맞는 때(밤낮을 모르면 늘) */
export const inShiftHours = (u, world) => !offHours(u, world);
/** 몸이 근무할 수 있나(아프지·배고프지·지치지 않음) */
export const fitForShift = u => !u.sick && (u.full ?? 80) >= HUNGRY && (u.needs?.energy ?? 100) > SLEEP_BELOW;
/** 근무 중인가(역할이 있고 · 근무 시간이고 · 몸이 됨) */
export const onShift = (u, world, role) => !!role && fitForShift(u) && inShiftHours(u, world);
/** 품삯 시계 한 걸음: 쌓인 초 t에 dt를 더해 { t, pay(이번에 줄 품삯 수) } */
export function dutyClock(t, dt, secs = DUTY_PAY_SECS) {
  t = (t || 0) + dt; let pay = 0;
  while (t >= secs) { t -= secs; pay++; }
  return { t, pay };
}
/** 전직까지 근무일 수 */
export const JOB_DAYS = 3;
/** 그날을 근무일로 치는 자리 초. 60초 = 마을 하루(600초)의 10%이자 품삯 한 번(75초)이 채 안 되는 시간:
 *  잠깐 들렀다 나가는 것은 세지 않고, 먹고 자느라 자리를 비운 날이 많아도 하루에 1분은 실제로 일했으면 셈.
 *  당번은 깨어 있는 시간의 약 80%를 자리에 있으므로(위 DUTY_PAY_SECS 계산) 근무 시간에 켜 둔 날은 거의 늘 넘고, 근무 시간 밖(체질에 안 맞는 때)만 켠 날은 안 넘음 */
export const POST_DAY_SECS = 60;
/** 전직한 갈매미의 품삯 배율과 간격: 75 / 1.25 = 60초(금액은 그대로, 같은 시간에 1.25번) */
export const PRO_PAY = 1.25, PRO_PAY_SECS = DUTY_PAY_SECS / PRO_PAY;
/** 역할 → 바뀌는 직업(data/catalog.js JOBS의 당번 직업, duty 칸이 그 역할) */
export const DUTY_JOB = { barista: "barista", banker: "banker", doctor: "doctor", keeper: "keeper" };
/** 당번 직업인가(원래 직업 일을 하지 않는 직업) */
export const isDutyJob = job => !!JOBS[job]?.duty;
/** 이 역할로 이미 전직했나 */
export const isProFor = (u, role) => !!role && !!DUTY_JOB[role] && u?.job === DUTY_JOB[role];
/** 이 갈매미가 이 역할 자리에서 받는 품삯 간격(초) */
export const paySecsFor = (u, role) => (isProFor(u, role) ? PRO_PAY_SECS : DUTY_PAY_SECS);
/** 빈 근무 기록 */
export const newDutyLog = () => ({ d: 0, s: {}, n: {} });
/** 이 역할 근무일 */
export const dutyDays = (u, role) => u?.dutyLog?.n?.[role] || 0;
/** 자리에 dt초 있었음(log를 고침): 날이 바뀌었으면 오늘 초를 새로. 이번에 그날이 근무일이 됐으면 true(하루에 한 번) */
export function notePost(log, day, role, dt) {
  if (!log || !DUTY_ROLES[role] || !(dt > 0)) return false;
  if (log.d !== day) { log.d = day; log.s = {}; }
  const was = log.s[role] || 0, now = was + dt; log.s[role] = now;
  if (was >= POST_DAY_SECS || now < POST_DAY_SECS) return false;
  log.n[role] = Math.min(JOB_DAYS, (log.n[role] || 0) + 1); return true;
}
/** 전직할 때가 됐나(그 역할로 JOB_DAYS일 · 아직 그 직업이 아님) */
export const readyToChange = (u, role) => !!DUTY_ROLES[role] && !isProFor(u, role) && dutyDays(u, role) >= JOB_DAYS;
/** 전직을 미루는 직업: 섬에 하나뿐이면 바꾸지 않음(건축가 = 집·계단, 목수 = 시설. 없으면 꽉 찬 마을은 다시 못 지음) */
export const KEEP_JOBS = ["builder", "carpenter"];
/** 이 갈매미가 섬에 하나뿐인 KEEP_JOBS 직업이면 그 직업 이름(아니면 "") */
export function holdJob(u, units = []) {
  if (!u || !KEEP_JOBS.includes(u.job)) return "";
  return units.some(o => o !== u && o.job === u.job) ? "" : JOBS[u.job]?.name || "";
}
/** 카드 진행도: "☕ 바리스타까지 2/3일"(이미 그 직업이거나 역할이 없으면 "").
 *  날이 다 찼으면(예전 역할로 돌아옴 · 하나뿐이라 미룸) "다음 근무에 ☕ 바리스타가 돼요" · "☕ 바리스타까지 3/3일, 하나뿐인 건축가라 기다려요". hold: holdJob 값 */
export function careerLine(u, role, hold = "") {
  const j = JOBS[DUTY_JOB[role]]; if (!j || isProFor(u, role)) return "";
  const n = dutyDays(u, role);
  if (n >= JOB_DAYS) return hold ? `${j.icon} ${j.name}까지 ${JOB_DAYS}/${JOB_DAYS}일, 하나뿐인 ${josa(hold, "이라", "라")} 기다려요` : `다음 근무에 ${j.icon} ${josa(j.name, "이", "가")} 돼요`;
  return `${j.icon} ${j.name}까지 ${n}/${JOB_DAYS}일`;
}
/** 전직 축하 말풍선 · 알림 글 */
export const jobUpSay = job => `${JOBS[job]?.icon ?? "🎓"} 이제 나는 ${JOBS[job]?.name ?? "당번"}!`;
/** 🔄 당번을 풀려 새 일을 찾았을 때 말풍선 */
export const jobFoundSay = job => `${JOBS[job]?.icon ?? "🔨"} 이제 ${JOBS[job]?.name ?? "새"} 일을 할래!`;
/** 건물들에서 당번 칸에 적힌 갈매미 id(다 지었는지는 안 봄: 업그레이드 공사 중인 의원의 당번 의사도 자리가 있는 셈) */
export function heldDutyIds(buildings) {
  const out = new Set();
  for (const b of buildings) for (const r of Object.keys(DUTY_ROLES)) if (b?.[r]) out.add(b[r]);
  return out;
}
/** 저장된 근무 기록 → 깨끗한 기록(옛 저장 · 잘못된 값 방어) */
export function dutyLogFromSave(j) {
  const out = newDutyLog(); if (!j || typeof j !== "object") return out;
  out.d = Number.isFinite(+j.d) && +j.d > 0 ? Math.floor(+j.d) : 0;
  for (const r of Object.keys(DUTY_ROLES)) {
    const s = +j.s?.[r], n = +j.n?.[r];
    if (Number.isFinite(s) && s > 0) out.s[r] = Math.min(s, 600);
    if (Number.isFinite(n) && n > 0) out.n[r] = Math.min(JOB_DAYS, Math.floor(n));
  }
  return out;
}
/** 저장할 근무 기록(쌓인 게 없으면 null) */
export function dutyLogToSave(log) {
  if (!log) return null; const s = {}, n = {};
  for (const r of Object.keys(DUTY_ROLES)) { if (log.s?.[r] > 0) s[r] = Math.round(log.s[r] * 10) / 10; if (log.n?.[r] > 0) n[r] = log.n[r]; }
  return Object.keys(s).length || Object.keys(n).length ? { d: log.d || 0, s, n } : null;
}
/** 카드 직업 줄: 근무 중이면 "🌾 농부 쉼, ☕ 당번 중", 역할만 있으면 "🌾 농부, ☕ 당번"(직업이 바뀐 것처럼 안 읽히게), 없으면 직업 그대로.
 *  pro(그 역할로 전직함): 근무 중이면 "☕ 바리스타 근무 중", 아니면 직업 그대로 */
export function dutyJobLine(jobLine, role, working, pro = false) {
  const r = DUTY_ROLES[role]; if (!r) return jobLine;
  if (pro) return working ? `${jobLine} 근무 중` : jobLine;
  return working ? `${jobLine} 쉼, ${r.icon} 당번 중` : `${jobLine}, ${r.icon} 당번`;
}
/** 당번 고르기 단추 밑 한 줄: 이미 그 직업이면 "☕ 바리스타, 품삯 더 받아요", 아니면 "🌾 농부 쉼"(쌓인 날이 있으면 ", ☕ 1/3일").
 *  다른 당번 직업이면 "☕ 바리스타, 여기선 품삯 그대로" · 섬에 하나뿐인 건축가·목수면 끝에 ", 하나뿐인 건축가예요". rest: 하던 일 뒤에 붙는 말 · units: 마을 갈매미 */
export function pickNote(u, role, jobLine, rest = " 쉼", units = []) {
  if (isProFor(u, role)) return `${jobLine}, 품삯 더 받아요`;
  const n = dutyDays(u, role), r = DUTY_ROLES[role], only = holdJob(u, units);
  const base = isDutyJob(u?.job) ? `${jobLine}, 여기선 품삯 그대로` : `${jobLine}${rest}`;
  return `${base}${n > 0 && r ? `, ${r.icon} ${Math.min(n, JOB_DAYS)}/${JOB_DAYS}일` : ""}${only ? `, 하나뿐인 ${josa(only, "이에요", "예요")}` : ""}`;
}
/** 당번 고르기 단추에 붙는 작은 표시(글 대신 그림, 2026-12-08 「UI가 화면을 너무 가림」): 규칙 목록 대신 단추 하나에 다 녹임.
 *  · job: 하던 직업 아이콘 · pro: 이미 그 직업(품삯 더 → ✨) · dots: 쌓인 근무일 ●●○(0일이면 "", 이미 그 직업이면 "")
 *  · other: 지금 다른 당번을 맡고 있으면 그 역할 아이콘(누르면 이쪽으로 옮겨 옴 → 단추를 흐리게) · only: 섬에 하나뿐인 건축가·목수(⏳ 전직을 미룸)
 *  heldRole: 이 갈매미가 지금 맡은 당번 역할(없으면 null) */
export function pickMarks(u, role, units = [], heldRole = null) {
  const pro = isProFor(u, role), n = pro ? 0 : Math.min(dutyDays(u, role), JOB_DAYS);
  return { job: JOBS[u?.job]?.icon ?? "🐦", pro, dots: n > 0 ? "●".repeat(n) + "○".repeat(JOB_DAYS - n) : "",
    other: heldRole && heldRole !== role ? DUTY_ROLES[heldRole]?.icon ?? "" : "", only: !!holdJob(u, units) };
}
