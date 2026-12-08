// ⭐ 유명한 마을 속도 재기: 진짜 월드(World.js)를 돌려 가볍게 하는 플레이어와 열심히 하는 플레이어가 별 몇 개에 언제 닿는지 잼.
//  · 배는 실제 하루에 한 번(boats.js BOAT_HOUR시). 접속마다 저장 → 다시 열기(fromJSON) → 다녀온 사이(applyAway) → 밀린 배를 그대로 탐
//  · 플레이어 모델: 목표 줄(pickGoal)을 보고 손씀 + 손님·주민 소원을 조금 늦게(react초) 들어줌(완성률 done) + 반짝이 줍기 · 쓰다듬기 · 고칠 곳 고치기 ·
//    반한 손님은 집이 있으면 주민으로 · 집이 남으면 소환(손님 침대 하나는 남김) · 축제 철이면 축제 장식을 모아 축제 열기.
//  · 짓기는 진짜처럼: 값은 없고 예전 설계비만큼 웃돈 품삯이 공사 바퀴마다 금고에서(놓기는 안 막음) · 건축가가 시간을 들여 지음 · 한 번 접속에 놓는 것은 builds개까지. 재료(나무·돌·철)만 넉넉히 채워 둠.
//    건물 둘레엔 골목 한 칸을 남기고(갈매미·공사장이 갇히지 않게) · 짓는 중인 공사장이 SITES_MAX개면 기다림 · 못 놓은 목표는 30초 뒤 다시 봄
//  · 알아 둘 것: 하루 15분만 켜는 섬은 가끔 건축가가 배고픔·잠·추위로 집 안에 머물러 공사가 멈춤(손님과 상관없음: 배를 끄고 돌려도 같음) → 그 섬은 ★가 늦음.
//    다녀온 사이 공사(World.awayBuild)가 생긴 뒤로는 거의 없음.
//  · 쓰다듬기는 실제 90초 쉬는 시간(bond.js PET_COOL_MS)을 시뮬 시계(w.realNow)로 셈. 쓰다듬는 때는 접속 처음 2분 + 쉬는 시간 × pets
//    (예전 하루 횟수 상한 때와 같은 정이 쌓이게. 2분만 두면 정이 느려 ♥♥♥ 둘째 비밀 · 등대 등불이 늦고 ★4·★5가 60일을 넘기도 함)
//  · 정 돌보기(호감도 관리): 쓰다듬기는 접속마다 petGulls마리만(가장 정든 갈매미 하나 + 가장 오래 못 쓰다듬은 갈매미들 — 갈매미가 많아지면 다 못 챙김).
//    선물은 쓰다듬는 시간이 끝날 때 gifts번까지: 취향을 아는(하트 1개에 닿았거나 전에 건네 본 갈래) 좋아하는 것만 골라 줌. 아는 게 없으면 blind 확률로
//    가장 정든 갈매미에게 아직 안 건네 본 갈래를 하나 건네 봄. 이 선택은 시뮬이 따로 기억(정 규칙과 상관없이 같은 선택 → 규칙만 바꿔 앞뒤를 견줌)
//    결과 줄 bond: 처음 ♥♥·♥♥♥에 닿은 날 · 첫째 비밀(c2_secret1) · 둘째 비밀(c3_secret2) · 등대 등불을 고친 날 · 선물 반응 수(좋아함/보통/꺼림) · 마지막 날 가장 높은 정과 ♥♥♥ 수
//  · 사용: node tools/famesim.mjs [light|heavy|all] [날 수=45] [씨앗 수=3] [dt=0.5]   (씨앗마다 자식 프로세스 하나, 코어 수만큼 함께 · FAMESIM_PAR=n)
//    출력: 씨앗마다 별에 닿은 날(첫날은 분) · 하루 평균 손님 · 손님당 평판 · 마지막 상태, 그리고 가운데 값(가장 빠른~가장 늦은) 표
//    손잡이: FAME_NEED=2,20,90,180,300(문턱 바꿔 보기) · VERBOSE=1(날마다 한 줄) · FAME_TRACE=1,2(그날 일을 초 단위로)
//    FAME_NIGHT=1: 접속 시각으로 밤낮(world.isNight)과 시각(world.hour)을 넣음(화면 main.js tickClock과 같은 규칙). 없으면 예전처럼 밤낮을 모름
//    → 저녁 7시에 켜는 가볍게는 늘 밤, 열심히는 아침 낮 + 저녁 밤. 밤 행동(잠 피로·밤 나들이·어둠 무서움)이 별 속도에 주는 영향을 볼 때
//  · 오늘의 첫 인사(World.greetToday): 게임처럼 접속을 열 때 바로 부름(게임은 편지를 닫은 뒤 0.6~3.5초). 실제 날짜 열쇠라 하루 첫 접속에만 됨.
//    첫날 첫 접속은 게임(main.js 갓 만든 섬)처럼 greetDay를 오늘로 두어 다음 날부터. 시뮬엔 기기 시계가 없어 isNight·hour가 비어 있음 → 늘 낮 쪽(모임이 가장 큰 쪽)으로 잼(FAME_NIGHT=1이면 접속 시각의 밤낮으로)
//  · 동전 찍기(World.print 100): 금고가 바닥(vaultState "empty")일 때만. 가볍게는 접속을 열 때와 접속 한가운데 두 번만 봄, 열심히는 20초 습관마다 봄
//    (하루 찍기 한도 · 중앙은행이 꺼진 섬은 World.print가 0을 돌려줌). 셈: stat.greet 인사 수 · stat.meet 모인 갈매미 수 합 · stat.printed 찍은 동전 합
//  · 경제 칸(R0, 설계 scratchpad revamp/sim/famesim2.mjs에서 옮김 — 켜지 않으면 출력은 예전과 같음):
//    FAMESIM_ECON=1 → 날마다 줄에 경제 숫자(econOf: 금고 · 물가 P · 목표 물가 P* · 만든 물건 3일 평균 Ybar · 주머니 합 · 예금 합 · 밀린 품삯 · 대출 수 · 대출 잔액 합 ·
//      가장 큰 빚 · 그날 빌려준 돈 · 갚은 돈 · 붙은 이자(= 잔액 변화 − 빌려줌 + 갚음 + 없애 줌) · 새 대출·다 갚은 대출 누계 · 빚진 갈매미 주머니 · 선물 주머니 · 도장 · 찍은 돈 누계 · 품삯 누계 · 다 지은 건물)
//      + 끝에 경제 표(날마다 씨앗 가운데 값)
//    + 갈매미마다 번 돈(inc): 한 걸음에 (주머니 + 예금)이 는 몫의 합 · 깨어 있던 초 · 당번 자리에 있던 초 · 받은 품삯 → 끝에 「번 돈 표」(깨어 있는 1분에 번 돈, 당번 갈매미 대 나머지)
//    FAMESIM_DUTY=1 → 카페·은행·의원이 다 지어지면 20초 습관마다 비어 있는 당번(바리스타·은행원·당번 의사)을 정해 둠(건축가·목수·상인이 아닌 갈매미만, unitId 순)
//      당번 칸: 당번이 된 뒤의 번 돈 · 깨어 있던 초로 셈(그 전은 나머지와 같이 보지 않음)
//    🫧 긴급 발행 꿈방울 비용(#47): 시뮬 플레이어는 밤 꿈방울을 다 터뜨린다고 봄(gatherDreams, 난수 없음). FAMESIM_NODREAM=1 → 하나도 안 터뜨림(낮에만 하는 사람) · FAMESIM_DREAMFREE=1 → 찍을 때만 비용을 채워 줌
//      🎓 전직(world/duty.js): 당번으로 마을 3일 근무하면 직업이 바뀜 → 씨앗 줄의 stat.jobUps에 「d날 초 이름 옛직업→새직업」
//      FAMESIM_DUTY_RELEASE=1(FAMESIM_DUTY와 함께, 기본 꺼짐) → 전직이 일어나면 그날 끝에 그 당번을 풀고 다른 갈매미로 바꿈(fillDuty와 같은 후보, 없으면 비움).
//        후보에서 그날 풀린 갈매미는 빼고, 그 역할 근무일이 찬 갈매미는 뒤로 미룸(fillDuty도 이때만): 풀고 다시 앉혀 바로 재전직하는 되풀이가 효과를 부풀리지 않게.
//        풀린 전직 갈매미는 새 일을 찾음(World.freeDutyJobs) → stat.jobFound에 「d날 이름 옛직업→새직업」. 끄면 출력은 예전과 같음
//    FAMESIM_NOFILL=1 → 접속마다 은행 창고를 나무·돌·철로 채우지 않음(fill 끔): 공사 재료가 진짜로 캐 오거나 은행이 사 들인 것뿐
//    RATE=n → 접속마다 금리를 n%로 고정(World.setRate) · RATE=auto(기본) → 은행장 귀띔(rateAdvice)을 바로 따르는 플레이어(옛 은행장 자동과 같음) · RATE=hand → 귀띔 무시 · WORKX=x → 모든 건물 공사량(work) × x · FAMESIM_JSON=경로 → 모든 씨앗의 결과(날마다 줄)를 JSON으로
//  · 남는 돈 쓰기(보상 1단계 경제 코어, 플레이어 행동 모형 — 켜지 않으면 출력은 예전과 같음):
//    FAMESIM_SPEND=biz,feast → 접속을 열 때와 접속 한가운데에 플레이어가 남는 돈을 씀(진짜 World.openFeast · World.pourProject를 부름, 규칙을 다시 짜지 않음).
//      biz: 금고가 남아돎(띠 윗선 위)이면 윗선을 넘은 몫만 사업에 부음 → feast: 그래도 잔치를 열 수 있으면(금고 > 멈춤선, 마을 하루 한 번, 긴급 발행한 날 아님) 엶
//      (설계서 「윗선 위는 사업, 가운데 위는 잔치」 차례. 잔치를 먼저 하면 잔치 크기가 금고를 멈춤선까지 내려 사업이 한 번도 안 열리고,
//       사업을 멈춤선까지 부으면 잔치가 굶어 장터가 돌지 않음)
//      FAMESIM_FEAST_KIND=mix|fire|bonfire(기본 mix 섞음). 결과: stat.spend { pours, poured, feasts, works, fete, stall, bizbuy, feastBuy, done } · 경제 줄(FAMESIM_ECON)에 works·fete·stall·bizIdx·feasts 칸
//    FAMESIM_INJECT=d,n → 넘친 판 받침: d일째 첫 접속에서 갈매미마다 주머니 +n(게임이 만든 돈이 아님, stat.injected에 셈)
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as BT from "../src/world/boats.js";
import * as GU from "../src/world/guests.js";
import * as ST from "../src/world/story.js";
import { STARS, nextStarInfo } from "../src/world/fame.js";
import { pickGoal } from "../src/ui/goalLine.js";
import { festivalKey, festivalOf } from "../src/world/festival.js";
import { seasonOf } from "../src/world/season.js";
import { BUILDINGS } from "../src/data/catalog.js";
import { PET_COOL_MS, bondStage, giftables, giftTier, pocketCount } from "../src/world/bond.js";
import { sunPosition } from "../src/world/sun.js";
import { winterDaysOf } from "../src/world/granary.js";
import * as MON from "../src/world/monetary.js";
import { DREAM_DAILY } from "../src/world/dreams.js";
import { newsDay } from "../src/world/news.js";
import * as DU from "../src/world/duty.js";

const NIGHT = !!process.env.FAME_NIGHT;
const RATE = process.env.RATE || "auto";                                          // 🏛️ 시뮬 쪽 금리 플레이어 모형: auto(기본) · hand · 숫자
import { createRequire } from "node:module";
const await_fs = () => createRequire(import.meta.url)("node:fs");                // 시험용 덤프(FAMESIM_DUMP)
/** FAME_NIGHT: 시뮬 시계(ms) → 밤인가·몇 시인가(main.js tickClock: 해 높이 2°→−6° 중간 넘으면 밤) */
const clockNight = (w, ms) => { const t = new Date(ms); w.isNight = (2 - sunPosition(t).elev) / 8 > 0.5; w.hour = t.getHours() + t.getMinutes() / 60; };

if (process.env.WORKX) for (const d of Object.values(BUILDINGS)) if (d.work) d.work = Math.round(d.work * +process.env.WORKX);
const ECON = !!process.env.FAMESIM_ECON;
const DUTY = !!process.env.FAMESIM_DUTY;
const DUTY_RELEASE = DUTY && !!process.env.FAMESIM_DUTY_RELEASE;                   // 🔄 전직하면 그날 끝에 당번을 다른 갈매미로 바꿈(시험 흐름, 기본 꺼짐)
const DREAMFREE = !!process.env.FAMESIM_DREAMFREE;                                // 🫧 긴급 발행 꿈방울 비용(#47)을 시뮬에서 늘 낼 수 있게(꿈방울 비용이 생기기 전 판과 견주기)
const SPEND = new Set((process.env.FAMESIM_SPEND || "").split(",").map(x => x.trim()).filter(Boolean));   // 🚩·🎪 남는 돈 쓰기 손잡이(biz · feast)
const FEAST_KIND = process.env.FAMESIM_FEAST_KIND || "mix";
const INJECT = process.env.FAMESIM_INJECT ? process.env.FAMESIM_INJECT.split(",").map(Number) : null;   // [d, n]
/** 🚩·🎪 플레이어가 남는 돈을 씀(FAMESIM_SPEND): 사업 붓기(띠 윗선을 넘은 몫만) → 잔치(멈춤선 위 남은 몫). 진짜 World 규칙을 그대로 부름.
 *  붓기 다이얼은 멈춤선까지 갈 수 있지만, 이 플레이어는 윗선 넘은 몫만 부음: 멈춤선까지 다 부으면 잔치가 거의 안 열리고(econ-core 검토 중간 2, 넘친 판 씨앗3 잔치 24일 중 2번)
 *  물가를 내리는 장터가 돌지 않음. 잔치를 먼저 열면 잔치 크기가 금고를 멈춤선까지 내려 사업이 안 열림.
 *  대가: 넘친 판에서 끝낸 사업이 씨앗마다 1~2개 줄어듦(씨앗1 2→1 · 씨앗2 3→2 · 씨앗3 2→0). 어느 쪽을 기본으로 할지는 2단계 붓기 다이얼 기본값에서 정함 */
function spendSpare(w, stat) {
  if (!SPEND.size || !w.monOn?.()) return; const sp = stat.spend ||= { pours: 0, poured: 0, feasts: 0, done: [] };
  const x = SPEND.has("biz") && w.pourMax?.() > 0 ? Math.min(w.pourMax(), Math.floor(w.bank.vault - w.vaultBand().hi)) : 0;
  if (x > 0) { const r = w.pourProject(x); if (r.ok) { sp.pours++; sp.poured += r.poured; if (r.finished) sp.done.push(`${r.finished.id}@d${r.finished.d}`); } }
  if (SPEND.has("feast") && w.feastInfo?.(FEAST_KIND)?.ok) { const r = w.openFeast(FEAST_KIND); if (r.ok) sp.feasts++; }
  const bk = w.bank; Object.assign(sp, { works: Math.round(bk.works || 0), fete: Math.round(bk.fete || 0), stall: Math.round(bk.stallOut || 0), bizbuy: Math.round(bk.bizbuy || 0), feastBuy: Math.round(bk.feastBuy || 0) });
}
const NODREAM = !!process.env.FAMESIM_NODREAM;                                    // 🫧 꿈방울을 하나도 안 터뜨리는 플레이어(낮에만 하는 사람: 지갑이 늘 0 → 긴급 발행이 막힘)
/** 🫧 시뮬 플레이어의 꿈방울(#47): 밤마다 자는 갈매미 꿈방울을 다 터뜨린다고 보고, 찍기 전에 지난 마을 날 수 × 갈매미 수 × DREAM_DAILY를 지갑에 넣음(난수 없음, dreams.js 상한과 같음) */
function gatherDreams(w, memo) {
  const d = newsDay(w.time); if (NODREAM || !w.addDream || memo.day === d) return;
  w.addDream((d - (memo.day ?? 0)) * w.units.length * DREAM_DAILY); memo.day = d;
}
/** FAMESIM_DUTY: 비어 있는 당번 자리를 채움(플레이어가 카드·은행 앱에서 고르는 것과 같은 world.setBarista·setBanker·setDoctor) */
function fillDuty(w) {
  const busy = new Set([...w.buildings.values()].flatMap(b => [b.barista, b.banker, b.doctor, b.keeper]).filter(Boolean));
  const pick = role => { const c = [...w.units].filter(u => !busy.has(u.unitId) && !u.sick && !["builder", "carpenter", "merchant"].includes(u.job)).sort((a, b) => releaseOrder(a, b, role))[0]; if (c) busy.add(c.unitId); return c; };
  for (const b of w.cafes?.() || []) if (!b.barista) { const u = pick("barista"); if (u) w.setBarista(b.id, u.unitId); }
  for (const b of w.banks?.() || []) if (!b.banker) { const u = pick("banker"); if (u) w.setBanker(b.id, u.unitId); }
  for (const b of w.clinics?.() || []) if (!b.doctor) { const u = pick("doctor"); if (u) w.setDoctor(b.id, u.unitId); }
  if (w.setKeeper) for (const b of w.markets?.() || []) if (!b.keeper) { const u = pick("keeper"); if (u) w.setKeeper(b.id, u.unitId); }   // 🛒 시장 당번(상인 B안). 예전 코드엔 없음
}
/** 당번 후보 차례: unitId 순. FAMESIM_DUTY_RELEASE일 때만 그 역할 근무일이 JOB_DAYS에 찬 갈매미를 뒤로(앉히면 다음 날 바로 다시 전직 → 풀고 앉히기가 되풀이되지 않게, 그런 갈매미뿐이면 그래도 앉힘) */
const fullFor = (u, role) => DUTY_RELEASE && DU.dutyDays(u, role) >= DU.JOB_DAYS ? 1 : 0;
const releaseOrder = (a, b, role) => fullFor(a, role) - fullFor(b, role) || String(a.unitId).localeCompare(String(b.unitId));
/** FAMESIM_DUTY_RELEASE: 오늘 전직한 갈매미들(rel: [{ uid, role }])의 당번을 다른 갈매미로 바꿈(fillDuty와 같은 후보 규칙, 없으면 비움) */
const SETTER = { barista: "setBarista", banker: "setBanker", doctor: "setDoctor", keeper: "setKeeper" };
function releaseDuty(w, rel) {
  const gone = new Set(rel.map(r => r.uid));                                     // 오늘 풀리는 갈매미는 다른 자리 후보로도 쓰지 않음(막 새 일을 찾은 갈매미를 곧바로 다시 앉히지 않게)
  for (const { uid, role } of rel.splice(0)) {
    const b = [...w.buildings.values()].find(x => x[role] === uid); if (!b) continue;
    const busy = new Set([...w.buildings.values()].flatMap(x => [x.barista, x.banker, x.doctor, x.keeper]).filter(Boolean));
    const c = [...w.units].filter(u => !gone.has(u.unitId) && !busy.has(u.unitId) && !u.sick && !["builder", "carpenter", "merchant"].includes(u.job)).sort((a, b2) => releaseOrder(a, b2, role))[0];
    w[SETTER[role]](b.id, c ? c.unitId : null);
  }
}
/** 이 갈매미가 맡은 당번 이름(없으면 "") */
const roleOf = (w, u) => w.dutyCafe?.(u) ? "barista" : w.dutyBank?.(u) ? "banker" : w.dutyClinic?.(u) ? "doctor" : w.dutyMarket?.(u) ? "keeper" : "";
/** 경제 숫자 한 줄(FAMESIM_ECON). prev = 어제 누계 { lent, repaid, forgiven, loanLeft } → 그날 몫 */
function econOf(w, prev, stat = {}) {
  const bk = w.bank, mon = bk?.mon, us = w.units, debt = us.filter(u => u.loan && u.loan.left > 0), loanLeft = debt.reduce((a, u) => a + u.loan.left, 0);
  const cum = { lent: bk?.lent || 0, repaid: bk?.repaid || 0, forgiven: bk?.forgiven || 0, loanLeft };
  const d = k => cum[k] - (prev?.[k] || 0), Yd = mon?.Yd || [];
  const e = { vault: Math.round(bk?.vault ?? 0), P: mon ? +mon.P.toFixed(3) : 1, Pstar: mon ? +(+mon.Pstar).toFixed(3) : 1, Ybar: Yd.length ? Math.round(Yd.reduce((a, x) => a + x, 0) / Yd.length) : 0,
    rate: mon?.rate ?? null, coins: Math.round(us.reduce((a, u) => a + (u.coins || 0), 0)), saved: Math.round(us.reduce((a, u) => a + (u.saved || 0), 0)), owed: Math.round(bk?.owed || 0),
    loans: debt.length, loanLeft: Math.round(loanLeft), maxLoan: Math.max(0, ...debt.map(u => u.loan.left)), lentDay: d("lent"), repaidDay: d("repaid"),
    interestDay: Math.round(d("loanLeft") - d("lent") + d("repaid") + d("forgiven")), loanCoins: debt.map(u => Math.round(u.coins || 0)).join("/"),
    loansNew: stat.loansNew || 0, loansPaid: stat.loansPaid || 0, pocket: pocketCount(w), rawBags: us.reduce((a, u) => a + (u.inv?.wood || 0) + (u.inv?.stone || 0) + (u.inv?.iron || 0), 0),
    mBag: us.filter(u => u.job === "merchant").reduce((a, u) => a + Object.values(u.raw || {}).reduce((x, y) => x + y, 0) + Object.values(u.goods || {}).reduce((x, y) => x + y, 0), 0), jl: mon ? +(mon.jlShare || 0).toFixed(2) : 0,
    merchants: us.filter(u => u.job === "merchant").length, rawSold: stat.rawSold || 0, whIn: stat.whIn || 0, rawPaid: stat.rawPaid || 0, stamps: w.stamps | 0, printedTot: Math.round(bk?.printed || 0), wagesTot: Math.round(bk?.wages || 0), done: [...w.buildings.values()].filter(b => w.isDone(b)).length };
  if (SPEND.size || INJECT) Object.assign(e, { works: Math.round(bk?.works || 0), fete: Math.round(bk?.fete || 0), stall: Math.round(bk?.stallOut || 0), bizIdx: bk?.biz?.idx || 0, feasts: bk?.feast?.n || 0 });   // 🚩·🎪 남는 돈 쓰기 손잡이가 켜졌을 때만(꺼지면 줄이 예전과 같음)
  return { e, cum };
}

export const PROFILES = {
  // 가볍게: 하루 한 번 저녁 7시에 15분 · 손님 바람·소원은 1분쯤 뒤에, 열에 일곱만 · 반짝이는 반쯤 · 쓰다듬기 한 번(접속마다 3마리) · 선물 하나 · 이틀에 새 건물 하나
  light: { sessions: [[19, 900]], react: 60, done: 0.7, spark: 0.5, pets: 1, kindEvery: 2, houseEvery: 1, builds: 4, petGulls: 3, gifts: 1, blind: 0.5, printEvery: "open" },
  // 열심히: 아침 8시 40분 25분(9시 배를 봄) + 저녁 8시 10분 · 25초 뒤에, 거의 다 · 반짝이 다 · 쓰다듬기 두 번(접속마다 6마리) · 선물 둘 · 날마다 새 건물
  heavy: { sessions: [[8.67, 1500], [20, 600]], react: 25, done: 0.95, spark: 1, pets: 2, kindEvery: 1, houseEvery: 0.5, builds: 7, petGulls: 6, gifts: 2, blind: 0.3, printEvery: "habit" },
};
const NOSTORE = !!process.env.FAMESIM_NOSTORE;                                    // 저장고를 짓지 않는 섬(저장고 역할 앞뒤 견주기)
const KIND_PLAN = ["market", "field", "dock", ...(NOSTORE ? [] : ["storehouse"]), "cafe", "clinic", "windmill", "fountain", "post", "shop", "aquarium", "hospital", "stairs", "bench", "streetlamp", "cottage", "manor"];
const DECO = ["flowerbed", "bench", "flowerbed", "streetlamp"];
const FEST = ["bunting", "festLantern", "seasonDeco", "bunting"];
const START = "2026-11-28";

const TRACE = process.env.FAME_TRACE ? new Set(process.env.FAME_TRACE.split(",").map(Number)) : null;
let BUDGET = Infinity;                                                          // 이번 접속에 더 놓을 수 있는 수
const SITES_MAX = 3;                                                            // 짓는 중인 공사장이 이만큼이면 더 놓지 않고 기다림(진짜 플레이어도 공사가 밀리면 기다림)
/** 놓은 건물이 길을 막나: 둘레 한 칸에 다른 건물이 붙었거나(골목이 사라져 갈매미·공사장이 갇힘) 문 앞이 은행과 이어지지 않음 */
function blocksWay(w, b) {
  const g = w.grid, own = new Set(b.cells.map(([x, z]) => `${x},${z}`));
  for (const [x, z] of b.cells) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    if (own.has(`${x + dx},${z + dz}`)) continue; const o = g.get(x + dx, z + dz)?.occupiedId; if (o && o !== b.id && w.buildings.has(o)) return true; }
  const bank = [...w.buildings.values()].find(o => o.defId === "bank"), at = w.compAt?.bind(w);
  return !!(bank && at && b.door && at(bank.door.x, bank.door.z) !== at(b.door.x, b.door.z));
}
const canPlace = w => BUDGET > 0 && [...w.buildings.values()].filter(b => !w.isDone(b)).length < SITES_MAX;
function placeNear(w, defId, cx, cz, r0 = 2, R = 46) {
  if (!BUILDINGS[defId] || !canPlace(w) || (NOSTORE && BUILDINGS[defId].storehouse)) return null;   // 저장고 없는 섬: 손님 바람·목표 줄로도 안 지음
  for (let rr = r0; rr < R; rr++) for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== rr) continue;
    const r = w.placeBuilding(defId, Math.floor(cx) + dx, Math.floor(cz) + dz, 0);
    if (r.ok && blocksWay(w, r.building) && w.undoBuild(r.building.id).ok) continue;   // 골목을 남기고 놓음(다른 자리로)
    if (r.ok) { BUDGET--; return r.building; }
    if (r.reason && /금고|설계비|🪙|건축|목수|있어야|별 |하나뿐|겨울에만|업그레이드/.test(r.reason)) return null;   // 자리 탓이 아니면(돈·건축가·별) 그만
  }
  return null;
}
const NOFILL = !!process.env.FAMESIM_NOFILL;                                      // 창고를 안 채우는 판: 공사 재료가 진짜로 갈매미가 캐 오거나 은행이 사 들인 것뿐
const fill = w => { if (NOFILL) return; w.res.wood = Math.max(w.res.wood || 0, 400); w.res.stone = Math.max(w.res.stone || 0, 400); w.res.iron = Math.max(w.res.iron || 0, 100); };
const unlocked = (w, id) => BUILDINGS[id] && (BUILDINGS[id].rank || 0) <= (w.rank || 0) && BUILDINGS[id].menu !== false;
const hasKind = (w, id) => [...w.buildings.values()].some(b => b.defId === id);
const dateOf = key => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d, 12); };

/** 한 섬을 days일 돌림 → { seed, profile, at: { 별: "d3" | "d1 6.2분" }, days: [...] } */
export function simulate(profileName, days = 45, seed = 1, dt = 0.5, log = null) {
  const P = PROFILES[profileName], prng = seededRandom(seed * 977 + 13);
  let w = World.create(seed * 131, seededRandom(seed), { wild: true }); fill(w);
  const rel = [];                                                                // FAMESIM_DUTY_RELEASE: 오늘 전직한 갈매미 { uid, role }
  const at = {}, rows = [], stat = { arrive: 0, leave: 0, guestRep: 0, settle: 0, mail: 0, greet: 0, meet: 0, printed: 0, left: [], worry: 0, worryWhy: {}, stay: 0 }, bond = { h2: null, h3: null, s1: null, s2: null, lamp: null, gift: [0, 0, 0] };
  const petAt = new Map(), tried = new Map();                                    // 시뮬이 기억하는 것(규칙과 상관없음): 마지막으로 쓰다듬은 시뮬 시각 · 건네 본 갈래의 반응
  const dreamMemo = {};
  const mint = () => { if (w.vaultState?.() !== "empty") return; gatherDreams(w, dreamMemo); if (DREAMFREE && w.mintPurse) w.dreamPurse = Math.max(w.dreamPurse, MON.mintCost(100, w).dream); stat.printed += w.print?.(100) || 0; };   // 금고가 바닥이면 100 찍기(🫧 꿈방울 3개가 있어야 찍힘 #47 — 시뮬 플레이어는 밤 꿈방울을 다 터뜨린다고 봄 gatherDreams, FAMESIM_NODREAM=1이면 0개, FAMESIM_DREAMFREE=1이면 찍을 때만 채워 줌)
  let day = 0, sessT = 0, totalOpen = 0, plazaN = 0, decoN = 0, festDone = {}, clockMs = dateOf(START).getTime() - 12 * 3600e3; const kindFail = new Set();
  const hook = ww => {
    if (RATE === "auto") ww.on?.("rateAdvice", e => ww.setRate(e.to));           // 🏛️ 게임 규칙엔 은행장 자동이 없음(2026-12-08: 은행장은 귀띔만). auto(기본) = 귀띔을 듣자마자 고르는 플레이어 → 예전 자동과 같은 날 바뀜(다녀온 사이 귀띔도 들음) · hand = 무시
    ww.realNow = () => clockMs;                                                   // 쓰다듬기 쉬는 시간(실제 90초)은 시뮬 시계로: 기기 시계면 하루 접속이 몇 초에 끝나 첫 번째 말고는 늘 「쉬는 중」
    if (ECON) { ww.on("wage", e => { incOf(e.u).wage += e.n; }); ww.on("wagePaid", e => { if (e.u) incOf(e.u).wage += e.n || 0; }); }
    if (ECON) {                                                                   // 원자재: 갈매미가 판 개수(상인에게 · 은행·시장 창구에) · 은행 창고에 들어간 개수(상인 가공품 매입 · 창구 원자재 매입)
      const n = o => Object.values(o || {}).reduce((a, x) => a + (+x || 0), 0);
      ww.on("market", e => { if (e.kind === "sell") { stat.rawSold = (stat.rawSold || 0) + n(e.items); stat.rawPaid = (stat.rawPaid || 0) + (e.coins || 0); if (e.wh) stat.whIn = (stat.whIn || 0) + n(e.items); } });
      ww.on("bank", e => { if (e.u?.job === "merchant") stat.whIn = (stat.whIn || 0) + n(e.items); }); }
    if (ECON) { ww.on("loanPaid", () => { stat.loansPaid = (stat.loansPaid || 0) + 1; }); ww.on("market", e => { if (e.kind === "house" && e.loan > 0) stat.loansNew = (stat.loansNew || 0) + 1; }); }
    if (process.env.COOK_OFF) ww.cookOff = true;                                   // 🍳 요리 끔(앞뒤 견주기: 끄면 예전과 같은 섬)
    ww.on("ate", () => { stat.ate = (stat.ate || 0) + 1; }); ww.on("cooked", e => { stat.cooked = (stat.cooked || 0) + 1; (stat.dish ||= {})[e.dish.id] = (stat.dish[e.dish.id] || 0) + 1; }); ww.on("cookLearn", () => { stat.cookLearn = (stat.cookLearn || 0) + 1; });   // 🍳 먹은 끼니(날것·요리·바닷가 먹이 모두) · 요리 · 배운 갈매미
    ww.on("jobUp", e => { (stat.jobUps ||= []).push(`d${day + 1} ${Math.round(sessT)}초 ${e.u.name} ${e.from}→${e.job}`); });
    if (DUTY_RELEASE) { ww.on("jobUp", e => { rel.push({ uid: e.u.unitId, role: e.role }); }); ww.on("jobFound", e => { (stat.jobFound ||= []).push(`d${day + 1} ${e.u.name} ${e.from}→${e.job}`); }); }   // 🎓 전직(world/duty.js): 언제 누가(예전 코드엔 없음 → 칸 없음)
    ww.on("granary", e => { sto.gr[e.kind] = (sto.gr[e.kind] || 0) + (e.n || 1); });   // 저장고 맡김·사 먹음·나눔 수(검토: 풀기가 진짜 일어나나)
    ww.on("gullLeft", e => { stat.left.push({ day: day + 1, why: e.why, detail: e.detail || null, name: e.u.name, away: !!e.away }); });   // 🧳 떠난 갈매미(world/leaving.js)
    ww.on("leaveWorry", e => { stat.worry++; stat.worryWhy[e.why] = (stat.worryWhy[e.why] || 0) + 1; }); ww.on("leaveStay", () => { stat.stay++; });
    ww.on("guestArrive", e => { stat.arrive += e.n; }); ww.on("guestLeave", e => { stat.leave++; stat.guestRep += e.rep; }); ww.on("guestSettle", () => { stat.settle++; });
    ww.on("starUp", e => { if (!at[e.stars]) at[e.stars] = day === 0 ? `d1 ${(sessT / 60).toFixed(1)}분` : `d${day + 1}`; });
    ww.on("bondStage", e => { if (e.stage >= 2) bond.h2 ??= day + 1; if (e.stage >= 3) bond.h3 ??= day + 1; });   // 처음 닿은 날만(답례가 나가는 때)
    ww.on("storyPiece", e => { if (e.id === "c2_secret1") bond.s1 ??= day + 1; if (e.id === "c3_secret2") bond.s2 ??= day + 1; });
    ww.on("storyRestore", e => { if (e.restore?.id === "lamp") bond.lamp ??= day + 1; });
    if (TRACE && TRACE.has(day + 1)) {                                          // FAME_TRACE=1,2 → 그날 일을 초 단위로 찍음(속도가 이상할 때 원인 찾기)
      const tr = (k, f) => ww.on(k, e => console.log(`  [${profileName} s${seed} d${day + 1} ${Math.round(sessT)}초] ${k} ${f(e)} · 평판 ${ww.fame.rep} 별 ${ww.fame.stars}`));
      tr("guestArrive", e => e.guests.map(g => `${g.name}${g.bed ? "(묵음)" : ""}`).join(",")); tr("guestLeave", e => `${e.g.name} +${e.rep}`); tr("wishDone", e => e.wish.id); tr("starUp", e => `★${e.stars}`);
      tr("guestSettle", e => e.g.name); tr("festival", () => ""); tr("storyRestore", () => ""); }
  };
  const pend = new Map(), want = (k, t) => { if (!pend.has(k)) pend.set(k, t + P.react * (0.6 + prng() * 0.8)); return t >= pend.get(k) && pend.get(k) !== Infinity; };
  const handled = k => pend.set(k, Infinity);
  const house = () => placeNear(w, "house", w.center.x - 12 + (prng() * 6 | 0), w.center.z + 10, 2);
  const newKind = () => { if (!canPlace(w)) return null; for (const id of KIND_PLAN) if (unlocked(w, id) && !hasKind(w, id) && !kindFail.has(id)) { const b = placeNear(w, id, w.center.x + 14, w.center.z - 8, 2); if (b) return b; kindFail.add(id); } return null; };   // 못 놓는 종류(자리·물가)는 이번 접속엔 건너뛰고 다음 것
  const plaza = (n = 4) => {                                                     // 꾸민 광장: 한 자리에 장식 넷이 모일 때까지 그 자리에(장식 넷은 한 번 손쓴 셈) → 다 모이면 다음 자리
    const at = () => { const a = plazaN * 2.1; return [w.center.x + Math.cos(a) * 16, w.center.z + Math.sin(a) * 16]; };
    let [cx, cz] = at(); if (GU.decoNear(w, cx, cz, 5) >= n) { plazaN++; [cx, cz] = at(); }
    BUDGET += n - 1; let k = 0; for (let i = 0; i < n; i++) if (placeNear(w, DECO[i % DECO.length], cx, cz, 1, 5)) k++; BUDGET -= Math.max(0, n - 1 - k); return k > 0; };
  const deco = () => placeNear(w, "flowerbed", w.center.x + 4 + (decoN++ % 5), w.center.z + 4, 1);
  // 정 돌보기: 가장 정든 갈매미(같으면 unitId) 하나 + 가장 오래 못 쓰다듬은 갈매미들(petGulls마리까지)
  const byBond = () => [...w.units].sort((a, b) => (b.bond || 0) - (a.bond || 0) || String(a.unitId).localeCompare(String(b.unitId)));
  const petPick = () => { const [fav, ...rest] = byBond(); if (!fav) return [];
    rest.sort((a, b) => (petAt.get(a.unitId) ?? -1) - (petAt.get(b.unitId) ?? -1) || String(a.unitId).localeCompare(String(b.unitId)));
    return [fav, ...rest.slice(0, P.petGulls - 1)]; };
  const knows = u => bondStage(u.bond) >= 1 || (u.bondGifts | 0) >= 1;           // 하트 1개에 닿은 적 있으면 선물 판이 취향을 보여 줌
  const expect = (u, g) => g.cat === "best" ? 2 : knows(u) ? giftTier(u, g.id) : tried.get(`${u.unitId}:${g.cat}`) ?? null;
  const giveOne = (u, g) => { const r = w.giveGift(u, g.id); if (r) { bond.gift[r.tier]++; tried.set(`${u.unitId}:${g.cat}`, r.tier); } return !!r; };
  const giftTime = () => {                                                       // 아는 좋아하는 것만 · 없으면 blind 확률로 하나 건네 봄
    for (let n = 0; n < P.gifts; n++) {
      const pocket = giftables(w); if (!pocket.length) return;
      let done = false;
      for (const u of byBond()) { const g = pocket.find(x => expect(u, x) === 2); if (g) { done = giveOne(u, g); break; } }
      if (done) continue;
      const fav = byBond()[0], g = fav && pocket.find(x => expect(fav, x) == null);
      if (g && prng() < P.blind) giveOne(fav, g); return;
    }
  };
  let petList = [], econPrev = null;
  // 번 돈(FAMESIM_ECON): 한 걸음에 주머니 + 예금이 는 몫(대출이 바뀐 걸음은 뺌) · 깨어 있던 초 · 당번 자리에 있던 초 · 품삯
  const inc = new Map(), incPrev = new Map(), incOf = u => { let r = inc.get(u.unitId); if (!r) inc.set(u.unitId, r = { earn: 0, awake: 0, post: 0, wage: 0, dEarn: 0, dAwake: 0, job: u.job, role: "" }); return r; };
  const incStep = ww => { for (const u of ww.units) { const r = incOf(u), m = (u.coins || 0) + (u.saved || 0), lk = u.loan?.left || 0, p = incPrev.get(u.unitId);
      const role = roleOf(ww, u), up = p && m > p.m && lk === p.lk ? m - p.m : 0, awake = u.state !== "Sleep" && u.insideAct !== "sleep";
      r.earn += up; incPrev.set(u.unitId, { m, lk }); if (awake) r.awake += dt;
      if (role) { r.role = role; r.dEarn += up; if (awake) r.dAwake += dt; if (u.insideAct === role) r.post += dt; } } };
  // 저장고 숫자(FAMESIM_STORE): 음식 값 10초마다 · 포만감 0인 갈매미-초 · 굶은 갈매미 · 공사 재료 가지러 간 길(칸 수: 가지러 가는 길 + 거기서 공사장까지)
  const sto = { price: [], idx: [], winterPrice: [], starveSecs: 0, starved: new Set(), lowSecs: 0, trips: [], tripOpen: new Map(), lastState: new Map(), days: [], idx0: [], sellN: 0, gr: {}, storeFetch: 0, bankFetch: 0 };
  // 걸어갈 길이(칸): 지금 자리 → 남은 길 점들(길 점 수가 아니라 실제 거리)
  const pathLen = u => { let L = 0, x = u.x, z = u.z; for (let i = u.pathIndex || 0; i < (u.path?.length || 0); i++) { const [px, pz] = u.path[i]; L += Math.hypot(px + 0.5 - x, pz + 0.5 - z); x = px + 0.5; z = pz + 0.5; } return L; };
  const stoSample = (ww, t) => {
    if (Math.floor(t / 10) !== Math.floor((t - dt) / 10)) { const p = ww.foodPrice?.() ?? ww.prices?.food, P = ww.monOn?.() ? ww.bank.mon.P : 1; sto.price.push(p); sto.idx.push(p / P); if (ww.season === "winter") sto.winterPrice.push(p); if (ww.foodIdx0 != null) sto.idx0.push(ww.foodIdx0); if (ww.stabSelling?.()) sto.sellN++; }
    for (const u of ww.units) { const f = u.full ?? 80; if (f <= 0) { sto.starveSecs += dt; sto.starved.add(u.unitId);
        if (process.env.FAMESIM_DUMP && !sto.dumped) { sto.dumped = true; (await_fs()).writeFileSync(process.env.FAMESIM_DUMP, JSON.stringify({ save: ww.serialize(Date.now()), unit: u.unitId, season: ww.season })); }
        if (process.env.FAMESIM_STARVELOG && Math.floor(t / 15) !== Math.floor((t - dt) / 15)) console.log(`STARVE d${day + 1} ${Math.round(t)}s ${u.name} ${u.job} state=${u.state} act=${u.activity} in=${u.insideBuildingId || "-"} coins=${Math.round(u.coins || 0)} saved=${u.saved || 0} meals=${(u.inv?.food || 0) + (u.inv?.fish || 0)} gran=${ww.granary} price=${ww.foodPrice()} energy=${Math.round(u.needs?.energy ?? -1)} bodyT=${(u.bodyT ?? 0).toFixed(1)} sick=${!!u.sick} night=${ww.isNight} full=${(u.full ?? 0).toFixed(1)} at=${Math.floor(u.x)},${Math.floor(u.z)} cu=${ww.compAt?.(Math.floor(u.x), Math.floor(u.z))} cs=${ww.storeBs?.().map(b => `${b.door.x},${b.door.z}:${ww.compAt?.(b.door.x, b.door.z)}`).join("/")} walk=${ww.grid.isWalkable(Math.floor(u.x), Math.floor(u.z))} hint=${u.emoteText || ""}`); } if (f < 25) sto.lowSecs += dt;
      const was = sto.lastState.get(u.unitId); if (was !== u.state) { sto.lastState.set(u.unitId, u.state);
        if (u.state === "GoFetch" && u.path) { sto.tripOpen.set(u.unitId, pathLen(u)); if (u.fetch?.at != null) sto.storeFetch++; else sto.bankFetch++; }
        else if (u.state === "GoBuild" && sto.tripOpen.has(u.unitId)) { sto.trips.push(Math.round(sto.tripOpen.get(u.unitId) + pathLen(u))); sto.tripOpen.delete(u.unitId); }
        else if (u.state !== "GoFetch" && was === "GoFetch") {} } }
  };
  hook(w);
  for (day = 0; day < days; day++) {
    const key = BT.shiftKey(START, day), date = dateOf(key);
    for (let si = 0; si < P.sessions.length; si++) {
      const [hour, secs] = P.sessions[si];
      if (day > 0 || si > 0) {                                                    // 껐다가 다시 엶: 저장 → 불러오기 → 다녀온 사이 → 밀린 배
        const gapH = si > 0 ? hour - P.sessions[si - 1][0] - P.sessions[si - 1][1] / 3600 : 24 - P.sessions[P.sessions.length - 1][0] - P.sessions[P.sessions.length - 1][1] / 3600 + hour;
        clockMs = date.getTime() + (hour - 12) * 3600e3;                         // 다녀온 사이(applyAway)도 이 접속의 실제 시각으로(정이 옅어지는 셈이 실제 시계를 씀)
        w = World.fromJSON(JSON.parse(JSON.stringify(w.serialize(Date.now()))), seededRandom(seed * 7 + day * 3 + si)); hook(w); pend.clear();
        w.boatClock = { key, hour }; w.festKey = festivalKey(date); w.setSeason?.(seasonOf(date)); w.setDay?.(key);
        if (w.applyAway(gapH * 3600e3)) { w.awayLeft = []; w.stepBoats(0, { away: true }); w.awayLeft = null; if (GU.takeMail(w.fame, key)) stat.mail++; }
        else w.stepBoats(0);
      } else { w.boatClock = { key, hour }; w.festKey = festivalKey(date); w.setSeason?.(seasonOf(date)); w.setDay?.(key); w.boatHold = true; w.summon(); w.greetDay = key; }
      if (NIGHT) clockNight(w, date.getTime() + (hour - 12) * 3600e3);              // 첫 인사가 이 접속 시각의 밤낮을 보게(밤이면 아침 모임 없이 한 마리 인사)
      if (RATE !== "auto" && RATE !== "hand") w.setRate?.(+RATE);                  // 🏛️ RATE=n: 금리 n%로 고정(auto·hand는 hook에서)
      if (process.env.FAMESIM_STAB) w.granaryStab = +process.env.FAMESIM_STAB;    // 저장고 물가 안정 세기 고정(0 끄기 · 1 보통 · 2 강하게)
      const gr = w.greetToday?.(key); if (gr) { stat.greet++; stat.meet += gr.meet?.length || 1; }   // 오늘의 첫 인사(모임이면 모인 수, 예전 코드면 1)
      if (INJECT && day + 1 === INJECT[0] && si === 0) { for (const u of w.units) u.coins = (u.coins || 0) + INJECT[1]; stat.injected = (stat.injected || 0) + INJECT[1] * w.units.length; }   // 넘친 판 받침
      mint(); incPrev.clear(); if (DUTY) fillDuty(w); spendSpare(w, stat);
      let goal = null, goalT = 0, didKind = false, didHouse = 0, festWait = 0, gave = false; BUDGET = P.builds; fill(w); kindFail.clear(); petList = petPick();
      for (sessT = 0; sessT < secs; sessT += dt) {
        w.boatClock = { key, hour: hour + sessT / 3600 }; clockMs = date.getTime() + ((hour - 12) * 3600 + sessT) * 1000;   // dateOf = 그날 낮 12시
        if (NIGHT) clockNight(w, clockMs);
        if (day === 0 && si === 0) {                                               // 첫날: 안내(약 90초) 동안은 첫 배를 미룸 · 2분에 집 하나 더 + 소환 · 2분 반에 장식 하나
          if (sessT >= 90) w.boatHold = false;
          if (Math.abs(sessT - 120) < dt / 2) { house(); if (w.summonInfo().can) w.summon(); }
          if (Math.abs(sessT - 150) < dt / 2) deco();
        }
        w.update(dt); stoSample(w, sessT); if (ECON) incStep(w);
        // 습관: 반짝이 · 쓰다듬기 · 고칠 곳 · 반한 손님 · 소환
        if (Math.floor(sessT / 20) !== Math.floor((sessT - dt) / 20)) {
          for (const s of [...w.sparkles]) if (s.story || prng() < P.spark * 0.3) w.pickSparkle(s.id);
          if (sessT < 120 + PET_COOL_MS / 1000 * P.pets) { if (petList.length < Math.min(P.petGulls, w.units.length)) petList = petPick();   // 접속 중에 새로 온 갈매미도
            for (const u of petList) for (let k = 0; k < P.pets; k++) if (prng() < 0.25 && w.pet(u).ok) petAt.set(u.unitId, clockMs); }
          else if (!gave) { gave = true; giftTime(); }
          const s = w.story; if (s && ST.storyStarted(s) && !s.ended) { const c = ST.restoreCheck(s, w, s.chapter); if (c.ok) w.storyRestore(s.chapter);
            else if (c.rows.some(r => r.icon === "🧩" && r.ok) && c.rows.some(r => r.icon === "💡" && !r.ok) && want(`cave:${s.chapter}`, sessT)) { handled(`cave:${s.chapter}`); const f = w.landmarkFront("cave"); if (f) for (let i = 0; i < 2; i++) placeNear(w, "streetlamp", f.x, f.z, 1, 4); } }   // 동굴 밝히기: 입구 둘레 가로등
          for (const g of [...w.guests]) if (g.delight && GU.settleCheck(w, g).ok && want(`settle:${g.gid}`, sessT)) { handled(`settle:${g.gid}`); w.guestSettle(g.gid); }
          if (P.printEvery === "habit") mint();
          if (DUTY) fillDuty(w);
          const info = w.summonInfo(); if (info.can && (info.free > 1 || w.units.length < 3)) w.summon();
          // 축제: 철이면 축제 장식을 모아 엶
          const fk = w.festKey; if (festivalOf(fk) && !w.festivals?.[fk] && !w.festival && (w.rank || 0) >= 1 && !festDone[fk] && want(`fest:${fk}`, sessT)) {
            handled(`fest:${fk}`); festDone[fk] = true; BUDGET += 3; for (let i = 0; i < 4; i++) placeNear(w, FEST[i], w.center.x, w.center.z - 9, 1, 6); festWait = sessT + 60; }
          if (festWait && sessT >= festWait && !w.festival) { festWait = 0; w.startFestival(w.festKey); }   // 축제 장식이 다 지어지면 엶
        }
        // 주민 소원
        for (const x of w.wishes) { const k = `w:${x.unitId}:${x.id}`; if (!want(k, sessT)) continue; handled(k); if (prng() > P.done) continue;
          const MAP = { market: "market", stairs: "stairs", field: "field", dock: "dock", bench: "bench", cafe: "cafe", power: "windmill", ...(NOSTORE ? {} : { storehouse: "storehouse" }), lamp: "streetlamp" };
          if (MAP[x.id] && unlocked(w, MAP[x.id])) placeNear(w, MAP[x.id], w.center.x + 10, w.center.z + 6, 2); else if (["friend", "houses", "home", "bed", "neighbor"].includes(x.id)) { house(); if (x.id === "friend" && w.summonInfo().can) w.summon(); }
          else if (x.id === "giant") placeNear(w, "giantHouse", w.center.x - 16, w.center.z - 10, 2); }
        // 손님 바람(②③)
        for (const g of w.guests) for (const x of g.wishes) { if (x.done || x.slot < 2) continue; const k = `g:${g.gid}:${x.id}:${x.arg ?? ""}`; if (!want(k, sessT)) continue; handled(k); if (prng() > P.done) continue;
          if (x.id === "newDeco") deco();
          else if (x.id === "decoNear" && x.spot) for (let i = 0; i < (x.need || 2); i++) placeNear(w, DECO[i % 2], x.spot.x, x.spot.z, 1, 6);
          else if (x.id === "newBuild") newKind() || (GU.bedsFree(w) < 2 && house());   // 새 종류가 없으면 집(손님 침대가 넉넉하면 이 바람은 넘김)
          else if (x.id === "build" && unlocked(w, x.arg)) placeNear(w, x.arg, w.center.x + 10, w.center.z - 14, 2);
          else if (x.id === "plaza") plaza();
          else if (x.id === "bedFurni") { const b = w.buildings.get(x.house); if (b) { for (let i = 0; i < (x.need || 1); i++) (b.furniture ||= []).push({ id: "chair", x: i, z: 0 }); } }
          else if (x.id === "harvest") { const p = w.plots?.[0]; if (p) p.stage = "ripe"; else placeNear(w, "field", w.center.x - 8, w.center.z - 12, 2); }
          else if (x.id === "cocoa" || x.id === "greet") g.stayed = Math.max(g.stayed, GU.VISIT_SECS);
        }
        // 목표 줄을 보고 손씀(4초마다)
        if ((goalT -= dt) <= 0) { goalT = 4; goal = pickGoal(w, goal);
          const k = goal?.reqKind, gk = `goal:${goal?.id}:${goal?.have ?? ""}`;
          if (goal?.kind === "star" && goal.act && want(gk, sessT)) { handled(gk); let ok = true;
            if (k === "kinds" && (!didKind || P.kindEvery < 1)) { if (day % P.kindEvery === 0 || P.kindEvery <= 1) { ok = !!newKind(); didKind = ok; } }
            else if (k === "plaza" || k === "plazas") ok = plaza();
            else if (k === "deco") ok = !!deco();
            else if (k === "gulls" && didHouse < 1 / P.houseEvery) { ok = !!house(); if (ok) didHouse++; if (w.summonInfo().can) w.summon(); }
            if (!ok) pend.set(gk, sessT + 30);                                     // 못 놓았으면(이번 접속 몫을 다 씀 · 금고) 30초 뒤 다시: 진짜 플레이어도 목표 줄을 다시 봄
          }
        }
        if (P.printEvery === "open" && Math.abs(sessT - secs / 2) < dt / 2) mint();
        if (Math.abs(sessT - secs / 2) < dt / 2) spendSpare(w, stat);              // 🚩·🎪 접속 한가운데에도 한 번(FAMESIM_SPEND, 꺼져 있으면 아무것도 안 함)
        if (Math.abs(sessT - secs / 2) < dt / 2 && didHouse < 1 / P.houseEvery && w.summonInfo().free <= 0) { house(); didHouse++; }   // 하루 집 하나쯤(손님 침대가 늘어남)
      }
      totalOpen += secs;
    }
    if (DUTY_RELEASE) releaseDuty(w, rel);                                         // 🔄 그날 끝에 전직한 당번을 다른 갈매미로 바꿈 → 풀린 갈매미는 새 일
    const info = nextStarInfo(w);
    rows.push({ day: day + 1, stars: w.fame.stars, rep: w.fame.rep, gulls: w.units.length, guests: w.guests.length, forms: new Set([...w.formsSeen, ...Object.keys(w.fame.forms || {})]).size,
      chapter: w.story?.chapter ?? 0, vault: Math.round(w.bank?.vault ?? 0), sites: [...w.buildings.values()].filter(b => !w.isDone(b)).length, houses: [...w.buildings.values()].filter(b => b.defId === "house").length, kinds: info ? info.rows.map(r => `${r.kind}${r.done ? "✓" : `${r.have}/${r.need}`}`).join(" ") : "끝" });
    sto.days.push({ day: day + 1, granary: w.granary || 0, winterDays: winterDaysOf(w), season: w.season, stores: [...w.buildings.values()].filter(b => b.defId === "storehouse" && w.isDone(b)).length });
    if (ECON) { const { e, cum } = econOf(w, econPrev, stat); econPrev = cum; Object.assign(rows[rows.length - 1], e); }
    if (log) log(profileName, seed, rows[rows.length - 1]);
  }
  const top = Math.max(0, ...w.units.map(u => u.bond || 0)), h3n = w.units.filter(u => bondStage(u.bond) >= 3).length;
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
  const store = { priceMean: +mean(sto.price).toFixed(3), priceSd: +sd(sto.price).toFixed(3), priceMin: Math.min(...sto.price), priceMax: Math.max(...sto.price), winterPriceMean: +mean(sto.winterPrice).toFixed(3), winterPriceSd: +sd(sto.winterPrice).toFixed(3),
    priceN: sto.price.length, idxMean: +mean(sto.idx).toFixed(3), idxSd: +sd(sto.idx).toFixed(3), starveSecs: Math.round(sto.starveSecs), starved: sto.starved.size, lowSecs: Math.round(sto.lowSecs), trips: sto.trips.length, tripMean: +mean(sto.trips).toFixed(1), tripMedian: median(sto.trips), idx0Mean: +mean(sto.idx0).toFixed(3), idx0Sd: +sd(sto.idx0).toFixed(3), storeFetch: sto.storeFetch, bankFetch: sto.bankFetch, sellShare: +(sto.sellN / Math.max(1, sto.price.length)).toFixed(3), gr: sto.gr,
    days: sto.days };
  const incOut = ECON ? [...inc.entries()].map(([id, r]) => ({ id, job: r.job, role: r.role, earn: Math.round(r.earn), wage: Math.round(r.wage), awake: Math.round(r.awake), post: Math.round(r.post), dEarn: Math.round(r.dEarn), dAwake: Math.round(r.dAwake) })) : null;
  return { seed, profile: profileName, at, rows, store, inc: incOut, bond: { ...bond, top: Math.round(top * 10) / 10, h3n, gulls: w.units.length }, stat: { ...stat, perDay: +(stat.arrive / days).toFixed(2), repPerGuest: +(stat.guestRep / Math.max(1, stat.leave)).toFixed(2) } };
}

const dayNum = s => (s ? (s.startsWith("d1 ") ? 1 : +s.slice(1)) : Infinity);
const median = xs => { const a = xs.slice().sort((p, q) => p - q); return a.length ? a[Math.floor((a.length - 1) / 2)] : Infinity; };
/** 결과 표(마크다운): 별마다 가운데 날(가장 빠른~가장 늦은), 첫날이면 분 · 하루 손님 · 손님당 평판 · 마지막 날 별 */
export function famesimTable(out, days) {
  const names = [...new Set(out.map(r => r.profile))], lines = ["| 플레이어 | ★1 | ★2 | ★3 | ★4 | ★5 | 하루 손님 | 손님당 평판 | 마지막 날 별 |", "|---|---|---|---|---|---|---|---|---|"];
  for (const name of names) { const rs = out.filter(r => r.profile === name);
    const cell = n => { const ds = rs.map(r => dayNum(r.at[n])), d = median(ds), miss = ds.filter(x => !Number.isFinite(x)).length;
      if (!Number.isFinite(d)) return `${days}일 안 됨`;
      if (d === 1) { const m = rs.map(r => r.at[n]).filter(x => x?.startsWith("d1 ")).map(x => parseFloat(x.slice(3))); return `${median(m).toFixed(1)}분 (${Math.min(...m).toFixed(1)}~${Math.max(...m).toFixed(1)})`; }
      const fin = ds.filter(Number.isFinite); return `${d}일 (${Math.min(...fin)}~${miss ? `${days}+` : Math.max(...fin)})`; };
    lines.push(`| ${name} | ${[1, 2, 3, 4, 5].map(cell).join(" | ")} | ${median(rs.map(r => r.stat.perDay))} | ${median(rs.map(r => r.stat.repPerGuest))} | ${rs.map(r => r.rows.at(-1).stars).join(" ")} |`); }
  return lines.join("\n");
}
/** 정 표(마크다운): 처음 ♥♥ · ♥♥♥ · 첫째 비밀 · 둘째 비밀 · 등대 등불 — 가운데 날(가장 빠른~가장 늦은, 못 닿은 섬은 days+) · 선물 반응 합 · 마지막 날 가장 높은 정 · ♥♥♥ 수 */
export function bondTable(out, days) {
  const names = [...new Set(out.map(r => r.profile))], lines = ["| 플레이어 | 첫 ♥♥ | 첫 ♥♥♥ | 첫째 비밀 | 둘째 비밀 | 등대 등불 | 선물 좋아함/보통/꺼림 | 마지막 날 가장 높은 정 | ♥♥♥ 수 |", "|---|---|---|---|---|---|---|---|---|"];
  for (const name of names) { const rs = out.filter(r => r.profile === name && r.bond);
    const cell = k => { const ds = rs.map(r => r.bond[k] ?? Infinity), d = median(ds), fin = ds.filter(Number.isFinite), miss = ds.length - fin.length;
      return Number.isFinite(d) ? `${d}일 (${Math.min(...fin)}~${miss ? `${days}+` : Math.max(...fin)})` : `${days}일 안 됨 (${fin.length}/${ds.length})`; };
    const g = [0, 1, 2].map(i => rs.reduce((a, r) => a + (r.bond.gift?.[2 - i] || 0), 0)).join("/");
    lines.push(`| ${name} | ${["h2", "h3", "s1", "s2", "lamp"].map(cell).join(" | ")} | ${g} | ${rs.map(r => r.bond.top).join(" ")} | ${rs.map(r => r.bond.h3n).join(" ")} |`); }
  return lines.join("\n");
}
/** 경제 표(마크다운, FAMESIM_ECON): 플레이어마다 고른 날의 씨앗 가운데 값. 물가는 지수(× 100). 갚음·이자·빌려줌은 그날 몫, 찍은 돈은 누계 */
export const ECON_COLS = [["vault", "금고"], ["P", "물가"], ["Pstar", "목표 물가"], ["Ybar", "만든 물건"], ["coins", "주머니 합"], ["saved", "예금 합"], ["owed", "밀린 품삯"], ["loans", "대출 수"],
  ["loanLeft", "대출 잔액"], ["maxLoan", "가장 큰 빚"], ["lentDay", "빌려줌"], ["repaidDay", "갚음"], ["interestDay", "붙은 이자"], ["loansNew", "새 대출 누계"], ["loansPaid", "다 갚은 대출 누계"], ["printedTot", "찍은 돈 누계"], ["done", "다 지은 건물"]];
export function econTable(out, days, at = [1, 5, 10, 15, 20, 25, 30]) {
  const lines = [];
  for (const name of [...new Set(out.map(r => r.profile))]) { const rs = out.filter(r => r.profile === name);
    lines.push(`\n${name} (씨앗 ${rs.length}개 가운데 값)`, `| 날 | ${ECON_COLS.map(c => c[1]).join(" | ")} |`, `|---|${ECON_COLS.map(() => "---").join("|")}|`);
    for (const d of at.filter(d => d <= days)) { const row = c => { const v = median(rs.map(r => r.rows[d - 1]?.[c]).filter(Number.isFinite)); return !Number.isFinite(v) ? "-" : c === "P" || c === "Pstar" ? Math.round(v * 100) : Math.round(v); };
      lines.push(`| ${d} | ${ECON_COLS.map(([c]) => row(c)).join(" | ")} |`); } }
  return lines.join("\n");
}
/** 번 돈 표(FAMESIM_ECON): 씨앗마다 당번 갈매미(역할·직업 · 깨어 있는 1분에 번 돈 · 품삯 · 당번 자리 시간 몫)와 나머지 갈매미 평균 · 굶은 갈매미 · 집 */
export function incTable(out) {
  const lines = ["| 플레이어 | 씨앗 | 나머지 평균 🪙/분(깨어 있음) | 당번: 역할 직업 🪙/분 품삯 자리 몫 | 굶은 갈매미 | 집 |", "|---|---|---|---|---|---|"];
  for (const r of out) { if (!r.inc) continue; const rest = r.inc.filter(x => !x.role && x.awake > 600), duty = r.inc.filter(x => x.role);
    const per = x => x.awake ? x.earn / x.awake * 60 : 0, avg = rest.length ? rest.reduce((a, x) => a + per(x), 0) / rest.length : 0;
    lines.push(`| ${r.profile} | ${r.seed} | ${avg.toFixed(2)} (${rest.length}마리) | ${duty.map(x => `${x.role} ${x.job} ${(x.dAwake ? x.dEarn / x.dAwake * 60 : 0).toFixed(2)} 품삯${x.wage} 자리${Math.round(100 * x.post / Math.max(1, x.dAwake))}%`).join("; ") || "-"} | ${r.store.starved} | ${r.rows.at(-1).houses} |`); }
  return lines.join("\n");
}
/** 🧳 떠남 표(world/leaving.js): 씨앗마다 떠난 수(까닭·날) · 떠날 마음을 먹은 수(까닭별) · 마음을 고쳐 먹은 수 · 갈매미 수 흐름(1·5·10·15·20일) · 집 · 굶은 갈매미 · 밀린 품삯(마지막 날) · 별 */
export function leaveTable(out) {
  const lines = ["| 플레이어 | 씨앗 | 떠남 | 떠난 까닭(날) | 떠날 마음(까닭별) | 고쳐 먹음 | 갈매미 수(1·5·10·15·20일) | 집 | 굶은 갈매미 | 밀린 품삯 | 별 |", "|---|---|---|---|---|---|---|---|---|---|---|"];
  for (const r of out) { const L = r.stat.left || [], at = d => r.rows[d - 1]?.gulls ?? "-";
    lines.push(`| ${r.profile} | ${r.seed} | ${L.length} | ${L.map(x => `${x.why}${x.detail ? "/" + x.detail : ""}(d${x.day}${x.away ? " 편지" : ""})`).join(", ") || "-"} | ${r.stat.worry || 0} ${JSON.stringify(r.stat.worryWhy || {})} | ${r.stat.stay || 0} | ${[1, 5, 10, 15, 20].map(at).join("·")} | ${r.rows.at(-1).houses} | ${r.store.starved} | ${r.rows.at(-1).owed ?? "-"} | ${r.rows.at(-1).stars} |`); }
  return lines.join("\n");
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const which = process.argv[2] || "all", days = +process.argv[3] || 45, seeds = +process.argv[4] || 3, dt = +process.argv[5] || 0.5;
  if (process.env.FAME_NEED) process.env.FAME_NEED.split(",").map(Number).forEach((v, i) => { if (STARS[i + 1] && Number.isFinite(v)) STARS[i + 1].need = v; });   // 문턱 바꿔 보기: FAME_NEED=2,20,100,200,320
  const verbose = process.env.VERBOSE ? (p, sd, row) => console.log(p, sd, JSON.stringify(row)) : null;
  if (process.env.FAMESIM_ONE) {                                                // 자식 하나: 씨앗 하나만 돌려 결과 한 줄(JSON)
    const [name, s] = process.env.FAMESIM_ONE.split(":"), t0 = Date.now(), r = simulate(name, days, +s, dt, verbose);
    console.log("RESULT " + JSON.stringify({ ...r, secs: Math.round((Date.now() - t0) / 1000) }));
  } else {                                                                      // 씨앗마다 자식 하나(코어 수만큼 함께) → 표
    const { spawn } = await import("node:child_process"), os = await import("node:os");
    const jobs = [], out = []; for (const name of which === "all" ? ["light", "heavy"] : [which]) for (let s = 1; s <= seeds; s++) jobs.push(`${name}:${s}`);
    const runOne = job => new Promise(res => { let buf = ""; const ch = spawn(process.execPath, [process.argv[1], which, String(days), String(seeds), String(dt)], { env: { ...process.env, FAMESIM_ONE: job }, stdio: ["ignore", "pipe", "inherit"] });
      ch.stdout.on("data", d => { buf += d; const k = buf.lastIndexOf("\n"); if (k < 0) return; for (const l of buf.slice(0, k).split("\n")) if (!l.startsWith("RESULT ")) console.log(l); else { const r = JSON.parse(l.slice(7)); out.push(r);
        console.log(`${r.profile} seed${r.seed} (${r.secs}s)`, JSON.stringify(r.at), JSON.stringify(r.stat), r.bond ? `bond: ${JSON.stringify(r.bond)}` : "", "last:", JSON.stringify(r.rows.at(-1))); } buf = buf.slice(k + 1); });
      ch.on("close", res); });
    const par = Math.max(1, Math.min(jobs.length, +process.env.FAMESIM_PAR || os.cpus().length)); let next = 0;
    await Promise.all(Array.from({ length: par }, async () => { while (next < jobs.length) await runOne(jobs[next++]); }));
    out.sort((a, b) => a.profile.localeCompare(b.profile) || a.seed - b.seed);
    console.log("\n" + famesimTable(out, days));
    console.log("\n" + bondTable(out, days));
    if (ECON) console.log("\n경제" + econTable(out, days));
    if (ECON) console.log("\n번 돈" + incTable(out));
    console.log("\n떠남\n" + leaveTable(out));
    if (process.env.FAMESIM_JSON) (await import("node:fs")).writeFileSync(process.env.FAMESIM_JSON, JSON.stringify(out));
    console.log(`문턱: ${STARS.slice(1).map(s => `★${s.n} ${s.need}`).join(" · ")} · ${days}일 · 씨앗 ${seeds}개`);
  }
}
