// 갈매미 카드(따라가기 카드) · 선물 판 · 도장 가게의 글(순수: DOM을 모름 → node 시험 가능).
//  · STATE_LABEL · stateLabelOf: 지금 하는 일 글귀(모든 UnitState)
//  · bodyTempOf: 체온(숫자 · 0~100 · 색 상태 — 39° 이하 cold · 41° 이상 hot)
//  · gullChips: 살림 글(개인 돈 · 집/대출 · 밀린 품삯 · 입은 옷 · 병 · 공사 짐). 없는 칸은 빈 글 — 갈매미 상세가 씀
//  · giftPickHtml: 🎁 선물 판(내 주머니 개수 · 취향 · 주머니 목록 — 단추마다 아는 반응 「좋아해요 · 그냥 그래요 · 싫어해요 · 잘 모르겠어요」, 좋아하는 것 ♥ 먼저, 도장 선물 ⭐ 정 ×2)
//  · stampShopHtml · stampBuyText: 📋 도장 가게(🎁 귀한 선물 8 · 🛋️ 한정 가구 4)와 산 뒤 안내 글
//  · petButtonOf: ♥ 쓰다듬기 단추 — 쉬는 동안 ♥ 둘레 동그라미가 차오르는 정도(숫자 없음)와 글·읽어 주는 이름
//  · 가독성 개편(#31): gullPills(경고 알약 고르기, 최대 2개) · gullCellsOf(기분·배·기운 세 칸) · gullCardOf(카드에 남는 것만) · gullMiniLine(접힌 카드 둘째 줄)
//    · gullDetailHtml(갈매폰 갈매미 상세: 카드에서 뺀 것을 모두 — 성장 노트 · 몸 상태 · 살림 · 이 갈매미는)
import { SETTLE_TEXT } from "../data/guests.js";
import { UnitState } from "../data/types.js";
import { BUILDINGS, FURNITURE, PERSONA, CLOTHES, CLOTHES_ORDER } from "../data/catalog.js";
import { residentsOf } from "../world/homes.js";
import { personaOf, formOf, DISP_INFO, DISPS, GROWTH_LABEL, topGrowth, isCalling, formJob, BASE_FORM } from "../world/evolve.js";
import { JOBS } from "../data/catalog.js";
import { newsDay } from "../world/news.js";
/** 둘이 사는 집이면 같이 사는 갈매미 이름(" · 💞 같이 사는 A") */
const housemate = (u, b, world) => { const o = residentsOf(b).filter(id => id !== u.unitId).map(id => world.units?.find(x => x.unitId === id)?.name).filter(Boolean); return o.length ? `, 같이 사는 ${o.join(", ")}` : ""; };
import { SICK, secsLeft } from "../world/health.js";
import { bodyState, COLD_AT, HOT_AT } from "../world/climate.js";
import { bagIcon } from "./bagView.js";
import { GIFT_CAT_NAME, giftables, pocketCount, bondStage, bondReached, giftKnown, missesYou, giftDef, STAMP_GIFT_BOND, petCoolLeft, petCoolDone } from "../world/bond.js";
import { stashList } from "../world/belongings.js";
import { ITEMS_ORDER, ITEM_ICON } from "../world/economy.js";
import { STAMP_SHOP, STAMP_GIFTS, stampCost } from "../world/daily.js";
import { dreamEvoHtml } from "./dreamShopView.js";
import { valueRows, factRow } from "./hudParts.js";
import { VIEW, leftWord, moodFace } from "./viewPrefs.js";
import { HUNGRY, OVERFULL, isLazy } from "../world/jobs.js";
import { fatigueMult, chronoLabel, isNocturnal } from "../units/chrono.js";
import { lightLineOf } from "../world/nightLight.js";
import { dutyJobLine, careerLine, isProFor, holdJob, isDutyJob, dutyDays, JOB_DAYS } from "../world/duty.js";
import { BOND_STAGES, bondHearts } from "../world/bond.js";
import { RARITY, TRIBES } from "../data/catalog.js";
import { leavePills } from "../world/leaving.js";
import { AGR } from "../agents/residentAgent.js";
import * as CH from "../units/chrono.js";

/** ♥ 쓰다듬기 단추(따라가기 카드 행동 줄). now = 실제 시각(world.nowMs). away = 집 안·들고 있음(그땐 꺼짐).
 *  쉬는 동안(bond.js PET_COOL_MS): cool = true, fill = 동그라미가 찬 정도 0~1(1/200 단위로 끊어 같은 값이면 화면을 안 건드림), 글은 "쉬는 중".
 *  남은 초·횟수 같은 숫자는 보여 주지도 읽어 주지도 않음(사용자 선택: 남은 시간 원형 표시). 돌려줌 { cool, fill, text, aria, disabled } */
export function petButtonOf(u, now, away = false) {
  const cool = !!u && petCoolLeft(u, now) > 0, fill = cool ? Math.floor(petCoolDone(u, now) * 200) / 200 : 1;
  return { cool, fill, disabled: !!away, text: cool ? "쉬는 중" : "쓰다듬기",
    aria: away ? "쓰다듬기, 지금은 할 수 없어요" : cool ? "쓰다듬기, 잠깐 쉬는 중이에요. 하트 둘레 동그라미가 다 차면 다시 쓰다듬을 수 있어요" : "쓰다듬기" };
}

// 갈매미가 지금 하는 일(카드·목록). 모든 UnitState 키가 있어야 함(시험으로 고정) — 영문 상태 이름이 화면에 나오지 않게
export const STATE_LABEL = { [UnitState.Forage]: "씨앗 찾는 중", [UnitState.Eat]: "냠냠", [UnitState.Visit]: "친구에게 가는 중", [UnitState.Greet]: "인사 중",
  [UnitState.Zoomies]: "신나서 뛰는 중", [UnitState.Flee]: "도망치는 중", [UnitState.Avoid]: "혼자 있고 싶어",
  [UnitState.GoChop]: "숲으로 가는 중", [UnitState.Chop]: "나무 베는 중", [UnitState.GoMine]: "광산으로 가는 중", [UnitState.Mine]: "광석 캐는 중",
  [UnitState.GoFish]: "낚시터로 가는 중", [UnitState.Fish]: "낚시 중", [UnitState.GoBuild]: "공사장으로 가는 중", [UnitState.Build]: "집 짓는 중",
  [UnitState.Idle]: "쉬는 중", [UnitState.Wander]: "산책 중", [UnitState.GoToBuilding]: "건물로 가는 중",
  [UnitState.Sleep]: "자는 중", [UnitState.Curious]: "구경하러 가는 중", [UnitState.GoSwim]: "헤엄치러 가는 중", [UnitState.Swim]: "헤엄치는 중", [UnitState.GoBank]: "은행에 팔러 가는 중", [UnitState.GoMarket]: "시장 가는 중", [UnitState.GoShore]: "바닷가로 먹이 잡으러", [UnitState.GoImprove]: "동네 고치러 가는 중", [UnitState.Improve]: "동네 고치는 중", [UnitState.GoSit]: "벤치로 가는 중", [UnitState.Sit]: "벤치에 앉아 쉬는 중", [UnitState.Faint]: "😵 쓰러져 있어요",
  [UnitState.GoTrade]: "시장으로 가는 중", [UnitState.Trade]: "장사 중", [UnitState.GoFarm]: "밭으로 가는 중", [UnitState.Farm]: "밭일 중",
  [UnitState.GoFest]: "축제 광장으로 가는 중", [UnitState.GoGather]: "등대 앞으로 가는 중", [UnitState.Inside]: "건물 안", [UnitState.GoToFurniture]: "가구로 가는 중", [UnitState.Interact]: "가구 쓰는 중", [UnitState.Held]: "들려 있음",
  [UnitState.GoFetch]: "공사 재료 가지러 은행 가는 중", [UnitState.GoWater]: "물 뜨러 가는 중", [UnitState.Water]: "밭에 물 주는 중", [UnitState.GoCook]: "🍳 부엌으로 가는 중", [UnitState.Cook]: "🍳 요리하는 중",
  [UnitState.GoAgent]: "마음먹은 곳으로 가는 중", [UnitState.Protest]: "✊ 광장에서 항의 중" };
/** 지금 하는 일 글: 물 들고 가면 "밭에 물 주러 가는 중", 물가에서 뜨는 중이면 "물 뜨는 중" */
export function stateLabelOf(u) {
  const has = (u.can || 0) > 0;
  if (u.state === UnitState.GoWater && has) return "밭에 물 주러 가는 중";
  if (u.state === UnitState.Water && !has) return "물 뜨는 중";
  return STATE_LABEL[u.state] || "무언가 하는 중";
}

const gvEsc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const gvHex = n => "#" + (n >>> 0).toString(16).padStart(6, "0");
/** 남은 초 → "2분" · "40초"(1분 넘으면 분으로 올림) */
export const fmtLeft = s => { const v = Math.max(0, Math.ceil(s || 0)); return v >= 60 ? `${Math.ceil(v / 60)}분` : `${v}초`; };
/** 병이 낫기까지: 쉬운 보기는 "곧 나아요 · 조금 더 쉬어야 해요 · 한참 쉬어야 해요", 🔧 자세히 보기는 "2분 남음" */
export const sickLeftText = s => VIEW.adv ? `${fmtLeft(s)} 남음` : { "곧": "곧 나아요", "조금 더": "조금 더 쉬어야 해요", "한참": "한참 쉬어야 해요" }[leftWord(s)];
/** 일 속도(능률 u.eff) → 낱말. 🔧 자세히 보기는 ×1.07 */
export const effText = eff => { const e = eff ?? 1; return VIEW.adv ? `능률 ×${e.toFixed(2)}` : `일 속도: ${e >= 1.08 ? "빨라요" : e >= 0.92 ? "보통이에요" : "느려요"}`; };

/** 지금 있는 곳의 회복 자리(unitBrain healthTick과 같은 판정): out · inside · bed · clinic · doctor */
export function recoverWhereOf(u, world) {
  const b = u.insideBuildingId && world.buildings?.get(u.insideBuildingId); if (!b) return "out";
  if (BUILDINGS[b.defId]?.clinic) return world.doctorIn?.(b) ? "doctor" : "clinic";
  return u.insideAct === "sleep" || (u.useFurni && FURNITURE[u.useFurni.id]?.use === "sleep") ? "bed" : "inside";
}
/** 병이 다 낫기까지 남은 초(지금 있는 곳 기준) */
export const sickLeftOf = (u, world) => u.sick ? secsLeft(u.sick, recoverWhereOf(u, world)) : 0;

/** 체온 줄: { text: "38.6°", pct(막대 0~100: 37°→0 · 42°→100), tone: cold|hot|null, word } — 체온을 모르면 null */
export function bodyTempOf(u) {
  if (!Number.isFinite(u.bodyT)) return null;
  const t = Math.round(u.bodyT * 10) / 10, st = bodyState(t);
  const tone = st === "freeze" || st === "cold" ? "cold" : st === "hot" ? "hot" : null;
  const word = st === "freeze" ? "꽁꽁" : st === "cold" ? "추워요" : st === "hot" ? "더워요" : "";
  return { text: `${t.toFixed(1)}°`, pct: Math.round(Math.max(0, Math.min(1, (t - 37) / 5)) * 100), tone, word, cold: COLD_AT, hot: HOT_AT };
}

/** 살림 글: { coin, home, wage, wear, sick, load } — 빈 글은 그 줄을 뺌. economy가 없는 예전 섬은 돈·집 칸을 비움 */
export function gullChips(u, world) {
  const eco = !!world.economy, homeB = u.home && world.buildings?.get(u.home), loan = eco ? world.loanInfo?.(u) : null;
  const wear = Object.values(u.wear || {}).filter(id => id && CLOTHES[id]).map(id => CLOTHES[id].icon).join("");
  const sd = u.sick && (SICK[u.sick.kind] || SICK.cold);
  const load = ITEMS_ORDER.filter(k => (u.load?.[k] || 0) > 0).map(k => `${ITEM_ICON[k]}${u.load[k]}`).join(" ");
  return {
    coin: eco ? `🪙 ${Math.floor(u.coins || 0)}` : "",
    home: !eco ? "" : loan ? (VIEW.adv ? `🏠 집값 ${loan.left} 남음` : "🏠 집값 갚는 중") : homeB ? `🏠 ${BUILDINGS[homeB.defId]?.name ?? "집"}${housemate(u, homeB, world)}` : "🏠 집 없음",
    wage: (u.wageOwed || 0) > 0 ? (VIEW.adv ? `💸 밀린 품삯 ${u.wageOwed}` : "💸 품삯이 밀렸어요") : "",
    wear: wear ? `${wear} 입음` : "",
    sick: sd ? `${sd.icon} ${sd.name}${u.sick.med ? " 💊" : ""}, ${sickLeftText(sickLeftOf(u, world))}` : "",
    load: load ? `📦 짐 ${load}` : "",
  };
}

// ---- 모습·성향(evolve.js): 갈매미 상세 🌱 성장 노트의 첫 줄(변신한 갈매미는 카드에 짧은 줄 formShortOf)
export const FORM_ICONS = { "기본": "🥚", "물방울": "💧", "그림자": "🌑", "불씨": "🔥", "목수": "🪚", "꽃": "🌼", "황금": "👑", "자이언트": "🗿", "미니": "🐣", "정령": "🪷", "어인": "🐟", "고블린": "🗡️", "노움": "🔧", "도깨비": "👹" };
/** 모습 줄: 변신 전 "🥚 기본 갈매미, 성향은 아직 몰라요" · 변신 뒤 "💧 물방울 갈매미, 🌊 물가 성향. 낚시꾼 일이 잘 맞아요" · 든든한 기본 */
export function formLineOf(u) {
  const line = formLineBase(u);
  return u.came?.home ? `${line}. ${SETTLE_TEXT.came.replace("{home}", u.came.home)}` : line;   // 🏠 손님에서 주민이 된 갈매미: 「조개섬에서 온 손님이었어요」
}
function formLineBase(u) {
  const f = formOf(u), icon = FORM_ICONS[f] || "🥚";
  if (!u.evo) return `${icon} ${f} 갈매미, 성향은 아직 몰라요`;
  const d = DISP_INFO[u.disp], fj = JOBS[formJob(f)], disp = d ? `, ${d.icon} ${d.name} 성향` : "";
  if (u.evo.stayed) return `🪨 든든한 기본 갈매미${disp}`;
  if (fj && isDutyJob(u.job)) return `${icon} ${f} 갈매미${disp}. ${fj.name} 일이 맞았는데 지금은 ${JOBS[u.job].name} 일을 해요`;   // 🎓 전직한 갈매미(world/duty.js): 천직 일을 더는 안 함
  return `${icon} ${f} 갈매미${disp}${fj ? `. ${fj.name} 일이 ${isCalling(f, u.job) ? "천직이에요 ✓" : "잘 맞아요"}` : ""}`;
}
// ---- 따라가기 카드(가독성 개편 #31): 이름 → 지금 하는 일 → 경고 알약(최대 2개) → 기분·배·기운 세 칸 → 행동.
//      나머지(종족·등급·체질 · 모습 줄 · 성장 칸 · 체온 막대 · 친구·재미 · 칩 줄 · 자세히)는 갈매폰 갈매미 상세(gullDetailHtml)로
/** 지금 하는 일(건물 안이면 "작은 집 안") */
export const doingOf = (u, world) => { const b = u.insideBuildingId && world.buildings?.get(u.insideBuildingId); return b ? `${BUILDINGS[b.defId]?.name ?? "건물"} 안${world.atPost?.(u) ? ", 당번 중" : ""}` : stateLabelOf(u); };   // 🧑‍🍳 당번 자리(world/duty.js)
/** 변신 예고: "today"(오늘 변신 차례 · 반짝이는 중) · "soon"(내일 차례, 전날 예고) · null. 변신했거나 성향이 없으면 null */
export function evoSoonOf(u, world) {
  if (!u || u.evo || !u.disp) return null;
  if (u.evoFx || (world.evoPending || []).includes(u.unitId)) return "today";
  return u.evoSoon != null && u.evoSoon === newsDay(world.time || 0) ? "soon" : null;
}
/** 쉬는 중(잠 · 쓰러짐 · 침대): 기운이 닳지 않으니 체질 알약은 띄우지 않음 */
const restingNow = u => u.state === UnitState.Sleep || u.state === UnitState.Faint || u.insideAct === "sleep";
/** 알약 차례(앞일수록 급함): 병 > 품삯 > 체온 > 배고픔 > 게으름 > 체질 > 변신 예고 */
export const PILL_ORDER = ["sick", "wage", "temp", "hungry", "lazy", "chrono", "evo"];
/** 경고 알약 고르기. 카드는 앞에서 max(2)개만, 상세는 모두(max = Infinity).
 *  돌려줌 [{ key, tone, text, short?, act?, aria? }] — tone: danger|cold|hot|low|info|grow · short: 접힌 카드에 붙는 짧은 글(급한 것만) · act: 누르면 여는 곳("growth")
 *  체질 알약은 실제로 기운이 더 빨리 닳을 때만(chrono fatigueMult > 1): 밤 성향이 숨은 기본 갈매미(halfNight)는 밤에 덜 지치니 「밤이라 더 빨리 지쳐요」가 뜨지 않음 */
export function gullPills(u, world, max = 2) {
  const out = [], sd = u.sick && (SICK[u.sick.kind] || SICK.cold);
  out.push(...leavePills(u));                                 // 🧳 떠날까 고민 중(world/leaving.js): 가장 먼저 — 까닭과 도울 길(자세히 보기는 긴 글)
  if (sd) out.push({ key: "sick", tone: "danger", text: `${sd.icon} ${sd.name}${u.sick.med ? " 💊" : ""}, ${sickLeftText(sickLeftOf(u, world))}`, short: `${sd.icon} ${sd.name}` });
  if ((u.wageOwed || 0) > 0) out.push({ key: "wage", tone: "danger", text: VIEW.adv ? `💸 밀린 품삯 ${u.wageOwed}` : "💸 품삯이 밀렸어요", short: "💸 품삯" });
  const bt = bodyTempOf(u);
  if (bt?.tone) { const w = bt.tone === "hot" ? "🥵 더워요" : bt.word === "꽁꽁" ? "🥶 꽁꽁 얼었어요" : "🥶 추워요";
    out.push({ key: "temp", tone: bt.tone, text: VIEW.adv ? `${w} ${bt.text}` : w, short: w.split(" ")[0] + " " + (bt.tone === "hot" ? "더워요" : "추워요") }); }
  const full = u.full ?? 80;
  if (full < HUNGRY) out.push({ key: "hungry", tone: "danger", text: "🍗 배고파서 일이 느려요", short: "🍗 배고파요" });
  else if (isLazy(u)) out.push({ key: "lazy", tone: "low", text: "😪 배불러서 게을러요", short: "😪 게을러요" });
  if (missesYou(u)) out.push({ key: "miss", tone: "low", text: "💭 보고 싶어해요", long: "💭 오래 못 챙겨 줘서 보고 싶어해요. 쓰다듬어 주세요" });   // 정이 옅어지는 중(bond.js fadeBond): 쓰다듬거나 좋아하는 선물이면 멈춤
  if (!restingNow(u) && fatigueMult(u, world) > 1) out.push({ key: "chrono", tone: "info", text: world.isNight ? "🌙 밤엔 ⚡ 빨리 닳아요" : "☀️ 낮엔 ⚡ 빨리 닳아요" });
  const soon = evoSoonOf(u, world);
  if (soon) out.push({ key: "evo", tone: "grow", act: "growth", text: "🌱 성향 맞히기 ›", aria: `${soon === "today" ? "오늘" : "곧"} 무언가 달라질 것 같아요. 성향 맞히기`, long: soon === "today" ? "✨ 오늘 무언가 달라질 것 같아요" : "🌱 곧 무언가 달라질 것 같아요" });
  return out.slice(0, max);
}
/** 한눈 상태 세 칸: 기분(만족도) · 배(포만감) · 기운(높을수록 쌩쌩 — 예전 「피로도」 막대는 짧을수록 좋아 방향이 거꾸로였음).
 *  돌려줌 [{ key, icon, label, word, tone, num }] — tone: ok(초록) · mid(보통) · low(주황) · empty(빨강). num은 🔧 자세히 보기에서만 보여 줌(부르는 쪽) */
export function gullCellsOf(u) {
  const sat = u.sat ?? 50, full = u.full ?? 80, en = u.needs?.energy ?? 100;
  const mood = sat >= 75 ? ["아주 좋아요", "ok"] : sat >= 55 ? ["좋아요", "ok"] : sat >= 35 ? ["그저 그래요", "mid"] : ["속상해요", "empty"];
  const belly = full > OVERFULL ? ["배불러요", "low"] : full >= 60 ? ["든든해요", "ok"] : full >= HUNGRY ? ["출출해요", "mid"] : ["배고파요", "empty"];
  const energy = en >= 60 ? ["쌩쌩해요", "ok"] : en >= 25 ? ["조금 지쳤어요", "mid"] : ["지쳤어요", "empty"];
  return [
    { key: "mood", icon: moodFace(sat), label: "기분", word: mood[0], tone: mood[1], num: Math.round(sat) },
    { key: "full", icon: "🍗", label: "배", word: belly[0], tone: belly[1], num: Math.round(full) },
    { key: "energy", icon: "⚡", label: "기운", word: energy[0], tone: energy[1], num: Math.round(en) },
  ];
}
/** 변신한 갈매미만 카드에 남기는 모습 한 줄: "💧 물방울 · 낚시꾼 천직 ✓" · 천직이 아니면 "💧 물방울 갈매미" · 든든한 기본 */
export function formShortOf(u) {
  if (!u.evo) return "";
  if (u.evo.stayed) return "🪨 든든한 기본 갈매미";
  const f = formOf(u), icon = FORM_ICONS[f] || "🥚", fj = JOBS[formJob(f)];
  return fj && isCalling(f, u.job) ? `${icon} ${f}, ${fj.name} 천직 ✓` : `${icon} ${f} 갈매미`;
}
/** 카드에 남는 것만(순수): 이름 · 직업 · 하트와 사이 · (변신했으면 모습 한 줄) · 지금 · 알약 · 세 칸 · 성장 노트 링크 글 */
export function gullCardOf(u, world) {
  const job = JOBS[u.job] || { icon: "🐦", name: "갈매미" }, notes = u.evo ? 0 : (u.notes?.length || 0);
  const duty = world?.dutyOf?.(u);                                               // 🧑‍🍳 당번(world/duty.js): 근무 중이면 "🌾 농부 쉼, ☕ 당번 중", 근무 시간 밖이면 "🌾 농부, ☕ 바리스타"
  const career = duty ? careerLine(u, duty.role, holdJob(u, world?.units || [])) : "";   // 🎓 전직 진행도 "☕ 바리스타까지 2/3일"(이미 그 직업이면 없음)
  return { name: `${u.title ? u.title + " " : ""}${u.name}`, job: dutyJobLine(`${job.icon} ${job.name}`, duty?.role, !!world?.onShiftNow?.(u), isProFor(u, duty?.role)), hearts: bondHearts(u.bond), stage: BOND_STAGES[bondStage(u.bond)].name,
    career, form: [formShortOf(u), career].filter(Boolean).join(", "), now: doingOf(u, world), pills: gullPills(u, world), cells: gullCellsOf(u),
    growth: notes ? `🌱 성장 노트, 단서 ${notes} ›` : "🌱 성장 노트 ›", ...gullBadgeOf(u, duty?.role) };
}
/** 카드 이름 옆 작은 그림(2026-12-08 「UI가 화면을 너무 가림」: 「🔥 불씨, 광부 천직 ✓」 · 「☕ 바리스타까지 2/3일」 글 줄 대신).
 *  badge: 변신한 모습 아이콘(변신 전은 "") · calling: 천직 일을 하는 중이면 true(이름표 금색) · dots: 전직까지 쌓인 근무일 ●●○(없으면 "") */
export function gullBadgeOf(u, role = null) {
  const f = u.evo && !u.evo.stayed ? formOf(u) : "", n = role && !isProFor(u, role) ? Math.min(dutyDays(u, role), JOB_DAYS) : 0;
  return { badge: u.evo ? (u.evo.stayed ? "🪨" : FORM_ICONS[f] || "") : "", calling: !!f && isCalling(f, u.job) && !isDutyJob(u.job), dots: n > 0 ? "●".repeat(n) + "○".repeat(JOB_DAYS - n) : "" };
}
/** 접힌 카드 둘째 줄: 급한 알약(병·품삯·체온·배고픔·게으름)이 있으면 그 짧은 글을 앞에, 없으면 지금 하는 일 뒤에 기분 얼굴(🔧 자세히 보기는 숫자) */
export function gullMiniLine(u, world, card = gullCardOf(u, world)) {
  const urgent = card.pills.find(p => p.short);
  if (urgent) return `${urgent.short}, ${card.now}`;
  return `${card.now} ${VIEW.adv ? `😊${Math.round(u.sat ?? 50)} 🍗${Math.round(u.full ?? 80)}` : moodFace(u.sat ?? 50)}`;
}

// ---- 갈매폰 갈매미 상세(카드의 「자세히 ›」 · 「🌱 성장 노트 ›」 · 갈매미 목록이 모두 여기로). 카드에서 뺀 것을 하나도 잃지 않게 모두 보여 줌
/** 친구·재미(0~100) → 낱말 */
const socialWord = v => v >= 60 ? "넉넉해요" : v >= 30 ? "조금 외로워요" : "외로워요";
const funWord = v => v >= 60 ? "즐거워요" : v >= 30 ? "조금 심심해요" : "심심해요";
/** 체질 줄: 실제로 더 빨리 지치는 때만 덧붙임(밤 성향이 숨은 기본 갈매미는 덧붙이지 않음 — 성향 맞히기를 망치지 않게) */
export function chronoLineOf(u) {
  const lab = chronoLabel(u);
  if (isNocturnal(u)) return `${lab}, 낮에 더 빨리 지쳐요`;
  return fatigueMult(u, { isNight: true }) > 1 ? `${lab}, 밤에 더 빨리 지쳐요` : lab;
}
const pillHtml = p => `<span class="gpill" data-tone="${p.tone}">${gvEsc(p.long || p.text)}</span>`;   // 상세 안에서는 「›」 없이 긴 글(성향 맞히기 → 곧 무언가 달라질 것 같아요)
const cellHtml = c => `<div class="gcell" data-tone="${c.tone}"><span class="gc-i" aria-hidden="true">${c.icon}</span><b class="gc-w">${gvEsc(c.word)}</b><span class="gc-l">${c.label}${VIEW.adv ? ` <em>${c.num}</em>` : ""}</span></div>`;
/** 표 한 줄(이름 · 값). 값이 빈 글이면 줄을 뺌 */
const gdRows = rows => `<table class="tbl gd-tbl">${rows.filter(r => r[1]).map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join("")}</table>`;
/** 상세 화면 HTML(순수): { head, body } — 머리(카드와 같은 핵심)와 몸(성장 노트 · 몸 상태 · 살림 · 이 갈매미는). 부르는 쪽이 둘 사이에 따라가기·이름 바꾸기를 둠.
 *  extra: { fav: 좋아하는 일, friend: "꽃, 단짝", more(key, title, html, opts): 접기(갈매폰 공통, 펼침 기억) }
 *  성향 맞히기 칩은 data-guess(누르면 world.guessDisp), 🏠 집 보기는 data-gd="home" */
export function gullDetailHtml(u, world, extra = {}) { const d = gullDetailParts(u, world, extra); return d.head + d.body; }
export function gullDetailParts(u, world, extra = {}) {
  const card = gullCardOf(u, world), more = extra.more || ((k, t, h) => `<section class="gd-sec"><h4>${t}</h4>${h}</section>`);
  const n = u.needs || {}, bt = bodyTempOf(u), ch = gullChips(u, world), job = JOBS[u.job], tr = TRIBES[u.tribe], rar = RARITY[u.rarity] || RARITY.common;
  const out = [];
  // 머리: 카드와 같은 핵심(이름 · 직업 · 사이 · 지금 · 알약 모두 · 세 칸)
  out.push(`<div class="gd-head"><div class="gd-top"><b class="gd-name">${gvEsc(card.name)}</b><span class="gd-sub">${gvEsc(card.job)}  <span class="hearts" aria-hidden="true">${card.hearts}</span> ${card.stage}</span></div>` +
    `<p class="gd-now"><span class="gd-lab">지금</span> ${gvEsc(card.now)}</p>` + (card.career ? `<p class="gd-now"><span class="gd-lab">전직</span> ${gvEsc(card.career)}</p>` : "") +
    `${(() => { const ps = gullPills(u, world, Infinity); return ps.length ? `<div class="gd-pills">${ps.map(pillHtml).join("")}</div>` : ""; })()}` +
    `<div class="gd-cells">${card.cells.map(cellHtml).join("")}</div></div>`);
  // 🌱 성장 노트: 모습 줄 · (변신 전) 예고 · 요즘 · 관찰 노트 · 성향 맞히기 규칙 한 줄 + 칩 8개(4×2, 44px)
  const g = [`<p class="gd-form">${gvEsc(formLineOf(u))}</p>`];
  if (!u.evo && u.disp) {
    const soon = evoSoonOf(u, world);
    if (soon) g.push(`<p class="gd-soon">${soon === "today" ? "✨ 오늘 무언가 달라질 것 같아요!" : "🌱 곧 무언가 달라질 것 같아요"}</p>`);
    const top = topGrowth(u.growth); g.push(`<p>요즘: ${top ? gvEsc(GROWTH_LABEL[top]) : "아직 별일 없이 지내요"}</p>`);
    const notes = (u.notes || []).slice().reverse();
    g.push(`<div class="gd-notes"><b>🔍 관찰 노트</b>${notes.length ? `<ul>${notes.map(x => `<li>${gvEsc(x.text)}${x.n > 1 ? ` ×${x.n}` : ""}</li>`).join("")}</ul>` : `<p class="dim">하는 짓을 잘 보면 타고난 성향이 보여요</p>`}</div>`);
    g.push(`<p class="gd-rule">성향 맞히기: 변신하는 날 맞히면 도장 +1${u.guess ? `. 고른 성향 ${DISP_INFO[u.guess]?.icon ?? ""} ${DISP_INFO[u.guess]?.name ?? ""}` : ""}</p>`);
    g.push(`<div class="gd-guess" role="group" aria-label="성향 맞히기">${DISPS.map(d => `<button type="button" data-guess="${d}" aria-pressed="${u.guess === d}"${u.guess === d ? ` class="on"` : ""}>${DISP_INFO[d].icon} ${DISP_INFO[d].name}</button>`).join("")}</div>`);
    g.push(dreamEvoHtml(u, world, FORM_ICONS));   // 🫧 꿈으로 변신 쪽 엿보기·살짝 기울이기(꿈방울, world/dreamShop.js)
  }
  out.push(`<section class="gd-sec" id="gdGrowth"><h4>🌱 성장 노트</h4>${g.join("")}</section>`);
  // 💗 몸 상태: 세 칸의 낱말(🔧 숫자) · 체온 · 친구 · 재미 · 병 · 면역 · 기분 까닭
  const num = v => VIEW.adv ? ` <span class="dim">${Math.round(v)}</span>` : "";
  const [cm, cf, ce] = card.cells, sd = u.sick && (SICK[u.sick.kind] || SICK.cold);
  const body = gdRows([
    [`${cm.icon} 기분`, `${cm.word}${num(cm.num)}`], ["🍗 배", `${cf.word}${num(cf.num)}`], ["⚡ 기운", `${ce.word}${num(ce.num)}`],
    ["🌡️ 체온", bt ? `${bt.tone ? (bt.tone === "cold" ? "🥶 " : "🥵 ") : ""}${bt.word || "알맞아요"}${VIEW.adv ? ` <span class="dim">${bt.text}</span>` : ""}` : ""],
    ["🧡 친구", `${socialWord(n.social ?? 0)}${num(n.social ?? 0)}`], ["🎈 재미", `${funWord(n.fun ?? 0)}${num(n.fun ?? 0)}`],
    ["🤧 병", sd ? gvEsc(ch.sick.replace(/^\S+ /, "")) : ""],
    ["🛡️ 면역", (u.immune || 0) > 0 ? `${VIEW.adv ? `${fmtLeft(u.immune)} 동안` : "한동안"} 감기에 안 걸려요` : ""],
  ]);
  let why = "";
  if (u.satParts?.length && VIEW.adv) why = `<p class="gd-why"><b>😊 만족도 내역</b></p>${valueRows(u.satParts.map(([nm, v]) => [nm, v, `${v > 0 ? "+" : ""}${v}`]))}`;
  else if (u.satParts?.length) { const good = u.satParts.filter(p => p[1] > 0 && p[0] !== "기본").map(p => gvEsc(p[0])), bad = u.satParts.filter(p => p[1] < 0).map(p => gvEsc(p[0]));
    why = `<p class="gd-why">${good.length ? `👍 ${good.join(", ")}` : ""}${good.length && bad.length ? "<br>" : ""}${bad.length ? `👎 ${bad.join(", ")}` : ""}${good.length || bad.length ? "" : `<span class="dim">기분은 그냥 그래요</span>`}</p>`; }
  out.push(`<section class="gd-sec"><h4>💗 몸 상태</h4>${body}${why}</section>`);
  // 🧠 생각과 기억(주민 에이전트, agents/): 속마음 · 마지막 한마디 · 중요한 기억 5개(🗣️ 소문은 몇 다리 건너 들었는지) · 소문으로 오르내린 만족도
  { const a = u.agent, mem = a ? AGR.agTopMem(u, 5) : [], md = AGR.agMoodPart(u);
    const rows = gdRows([["💭 속마음", a?.thought ? gvEsc(a.thought) : `<span class="dim">아직 별생각 없어요</span>`], ["💬 한마디", a?.line ? `「${gvEsc(a.line)}」` : ""],
      ["📣 소문·여론", md ? `만족도 ${md > 0 ? "+" : ""}${md}` : ""]]);
    const list = mem.length ? `<ul class="gd-mem">${mem.map(m => `<li>${m.origin === "RUMOR" ? `🗣️ ${gvEsc(m.text)} <span class="dim">(${m.hop}다리 건너 들음)</span>` : `👀 ${gvEsc(m.text)}`}${VIEW.adv ? ` <span class="dim">중요도 ${m.imp}</span>` : ""}</li>`).join("")}</ul>` : `<p class="dim">아직 기억해 둔 일이 없어요</p>`;
    out.push(more("gd.mind", "🧠 생각과 기억", rows + list, { open: false, note: mem.length ? `기억 ${a.mem.length}` : "" })); }
  // 🏠 살림: 돈 · 집(같이 사는 이 · 🏠 집 보기) · 밀린 품삯 · 입은 옷 · 짐 · 소지품 · 일감 가방 · 가진 옷
  const homeB = u.home && world.buildings?.get(u.home);
  const st = stashList(u), bag = world.economy ? ITEMS_ORDER.filter(k => u.inv?.[k]).map(k => `${ITEM_ICON[k]}${u.inv[k]}`).join(" ") : null;
  const has = CLOTHES_ORDER.filter(id => (u.clothes || []).includes(id)).map(id => `${CLOTHES[id].icon} ${CLOTHES[id].name}`);
  const life = gdRows([
    ["🪙 돈", world.economy ? `${Math.floor(u.coins || 0)}` : ""],
    ["🏠 집", ch.home ? gvEsc(ch.home.replace(/^🏠 /, "")) : ""],
    ["💸 품삯", ch.wage ? gvEsc(ch.wage.replace(/^💸 /, "")) : ""],
    ["👕 입은 옷", ch.wear ? gvEsc(ch.wear.replace(/ 입음$/, "")) : ""],
    ["📦 짐", ch.load ? gvEsc(ch.load.replace(/^📦 짐 /, "")) : ""],
    ["🎒 소지품", st.length ? st.map(s => `${s.kind === "fish" ? "🐟" : "🎁"} ${gvEsc(s.name)} ×${s.n}${s.furniture ? ", 집에 둠" : ""}`).join(", ") : `<span class="dim">아직 모은 게 없어요</span>`],
    ["👜 일감 가방", bag == null ? "" : bag || `<span class="dim">비었음</span>`],
    ["🧣 가진 옷", has.length ? has.join(", ") : `없음 <span class="fact">🧣 추우면 스스로 삼</span>`],
  ]) + (homeB ? `<button type="button" class="gd-go" data-gd="home">🏠 집 보기</button>` : "");
  out.push(more("gd.life", "🏠 살림", life, { open: true, note: world.economy ? `🪙 ${Math.floor(u.coins || 0)}` : "" }));
  // 🐦 이 갈매미는: 종족 · 등급 · 체질 · 직업 · 좋아하는 일 · 단짝 · 일 속도
  const about = gdRows([
    ["종족", tr ? `${tr.icon} ${gvEsc(u.tribe)}, ${gvEsc(tr.desc)}` : gvEsc(u.tribe || "")],
    ["등급", gvEsc(rar.name)],
    ["체질", gvEsc(chronoLineOf(u))],
    ...(CH.isOverworker(u) ? [["일 버릇", "💪 무리파: 지쳐도 쉬지 않고 일하다 자주 쓰러져요"]] : []),
    ["🌙 밤길", gvEsc(lightLineOf(u))],                                       // 어둠을 겪고 불빛을 배운 만큼(world/nightLight.js). 배운 게 적으면 줄 없음
    ["직업", job ? `${job.icon} ${gvEsc(job.name)}` : ""],
    ["좋아하는 일", gvEsc(extra.fav || "아직 몰라요")],
    ["가장 친한 이", extra.friend ? gvEsc(extra.friend) : ""],
    ["일 속도", isDutyJob(u.job) ? "" : gvEsc(effText(u.eff).replace(/^일 속도: /, ""))],   // 당번 직업은 원래 직업 일이 없어 뺌
  ]);
  out.push(more("gd.about", "🐦 이 갈매미는", about, { open: true, note: `${tr ? tr.icon + " " : ""}${u.tribe || ""}` }));
  return { head: out[0], body: out.slice(1).join("") };
}

/** 이 갈래를 좋아하는 갈매미 이름(PERSONA): best는 "모두" */
export const likersOf = (cat, units = null) => cat === "best" ? ["모두"] : units ? units.filter(u => bondReached(u) >= 1 && personaOf(u).likes?.includes(cat)).map(u => u.name)   // 마을 갈매미 중 아는 사이(♥ 1)에 닿아 본 갈매미만(취향을 알게 된 갈매미 — 정이 옅어져도 잊지 않음)
  : Object.keys(PERSONA).filter(n => PERSONA[n].likes?.includes(cat));

/** 🎁 선물 판. 하트 1개에 닿아 본 갈매미는 취향을 다 알려 주고, 그 전에는 건네 본 갈래·꿈에서 들은 것만(bond.js giftKnown).
 *  좋아하지 않는 걸 주면 정이 줄어드니 단추마다 아는 반응을 붙임(GIFT_TAG): 좋아해요 ♥ → 따뜻한 옷 → 잘 모르겠어요 → 그냥 그래요 → 싫어해요 순서.
 *  도장 선물의 「정 ×2」는 오를 수 있을 때만(좋아함·모름) */
export const GIFT_TAG = { 2: "좋아해요", 1: "그냥 그래요", 0: "싫어해요", u: "잘 모르겠어요", warm: "따뜻한 옷" };
/** 선물 판을 카드 위에 쌓았을 때 카드 + 판이 화면에서 차지하는 몫이 이보다 크면 판을 카드 안(알약·세 칸 자리)으로 옮김(가독성 개편 #31 2-3) */
export const GIFT_SWAP = 0.6;
/** cardTop: 카드 위 끝(px) · panelH: 판 높이 · vh: 화면 높이. 판을 카드 바로 위(gap)에 쌓았을 때 판 위 끝부터 화면 아래까지(카드 · 그 밑 🔨·📱 줄 포함)가 화면 GIFT_SWAP를 넘으면 true.
 *  판의 지금 자리를 쓰지 않음: 카드를 막 펼친 때는 판이 아직 접힌 카드 위에 있어서 */
export const giftSwaps = (cardTop, panelH, vh, gap = 6) => vh > 0 && panelH > 0 && vh - (cardTop - gap - panelH) > vh * GIFT_SWAP;
/** 카드 안으로 옮긴 판이 카드 위에 있을 때 높이의 이만큼도 안 되면 도로 카드 위로(카드가 45%에 닿아 판이 몇 십 px로 눌리는 큰 글자 화면) */
export const GIFT_IN_MIN = 0.6;

export function giftPickHtml(u, world) {
  const p = personaOf(u) || {}, know = bondReached(u) >= 1, names = c => c.map(k => GIFT_CAT_NAME[k]).filter(Boolean).join(", ");
  const key = g => g.cat === "warm" ? "warm" : g.x ?? "u", order = { 2: 4, warm: 3, u: 2, 1: 1, 0: 0 };
  const list = giftables(world).map((g, i) => ({ ...g, i, x: giftKnown(u, g.id) }))
    .sort((a, b) => (order[key(b)] - order[key(a)]) || (a.i - b.i));
  const n = pocketCount(world) + list.filter(g => g.kind === "fish").reduce((s, g) => s + g.n, 0);
  const hint = factRow(!know ? [{ icon: "❔", text: "취향 아직 몰라요" }, { icon: "💔", text: "안 좋아하는 건 정 ↓" }]
    : p.likes?.length ? [{ icon: "♥", text: names(p.likes), tone: "ok" }, p.dislikes?.length ? { icon: "👎", text: names(p.dislikes), tone: "low" } : null, { icon: "💔", text: "그 밖은 정 조금 ↓" }]
    : [{ icon: "🤲", text: "선물보다 쓰다듬기 ♥" }]);
  const icon = g => g.clothes ? "🧣" : bagIcon(g.id);   // 배낭과 같은 그림(물건마다 다름)
  const btn = g => { const k = key(g), up = g.stampGift && (k === 2 || k === "u");
    return `<button data-gift="${gvEsc(g.id)}" data-x="${k}">${k === 2 ? "♥ " : ""}${icon(g)} ${gvEsc(g.name)} ×${g.n} <small>${GIFT_TAG[k]}${up ? `, 정 ×${STAMP_GIFT_BOND}` : ""}</small></button>`; };
  return `<p class="gp-head"><b>🎁 내 주머니 ${n}개</b></p>${hint}` + (list.length ? `<div class="gifts">${list.map(btn).join("")}</div>`
    : factRow([{ icon: "✨", text: "반짝이 주우면 선물" }, { icon: "📋", text: "귀한 선물은 도장 가게" }]));
}

/** 도장 가게 그리기 열쇠(산 수가 바뀌면 다시 그림) */
export const stampShopKey = world => STAMP_SHOP.concat(STAMP_GIFTS).map(s => world.stampBought?.[s.id] || 0).join(",");
/** 📋 도장 가게 안쪽: 🎁 귀한 선물(STAMP_GIFTS) · 🛋️ 한정 가구(STAMP_SHOP). 단추는 data-stamp(누르면 onStampBuy) */
export function stampShopHtml(world) {
  const stamps = world.stamps || 0, bought = id => world.stampBought?.[id] || 0;
  const row = (s, sw, sub) => { const c = stampCost(s);
    return `<div class="sitem"><i style="background:${sw}"></i><div><b>${gvEsc(s.name)}</b><span class="dim">${sub}${bought(s.id) ? `, ${bought(s.id)}개 받음` : ""}</span></div><button data-stamp="${gvEsc(s.id)}"${stamps < c ? " disabled" : ""}>도장 ${c}개</button></div>`; };
  const GIFT_SW = { letter: "#e8c66a", shiny: "#9fd0ff", plant: "#8fd18a", sea: "#f2a6c0", ice: "#cfe9f7", fish: "#f0b45a", best: "#f7d34a", warm: "#d9534f" };
  const gifts = STAMP_GIFTS.map(s => { const cat = giftDef(s.id)?.cat, who = likersOf(cat, world.units || []);
    const sub = s.clothes ? "🧣 누구나 ♥, 바로 둘러요" : `${GIFT_CAT_NAME[cat] || "선물"}, ♥ ${who.length ? who.map(gvEsc).join(", ") : "?"}, 정 ×${STAMP_GIFT_BOND}`;
    return row(s, GIFT_SW[cat] || "#ddd", sub); }).join("");
  const furn = STAMP_SHOP.map(s => { const f = FURNITURE[s.furniture]; return row(s, gvHex(f.colors[0]), `가구, 🛋️ +${f.comfort}`); }).join("");
  return `<div class="sgroups"><div class="sgroup"><h5>🎁 귀한 선물 <span class="dim">🎁 주머니로</span></h5>${gifts}</div>` +
    `<div class="sgroup"><h5>🛋️ 한정 가구 <span class="dim">🎒 배낭에서 집을 골라 놓아요</span></h5>${furn}</div></div>`;
}
/** 도장 가게에서 산 뒤 안내 글(가구 · 선물 둘 다). josa: (말, 받침 있을 때, 없을 때) → 말+조사 */
export function stampBuyText(id, ok, josa) {
  if (!ok) return "🏵️ 도장이 모자라요. 📋 오늘의 부탁을 다 들어주면 1개";
  const it = STAMP_SHOP.concat(STAMP_GIFTS).find(s => s.id === id); if (!it) return "도장 가게에 없는 물건이에요";
  const name = josa ? josa(it.name, "을", "를") : it.name;
  return `🏪 도장 가게에서 ${name} 받아 왔어요. ${it.furniture ? "🏠 집에 들어가 놓을 수 있어요" : `🎁 주머니에 넣었어요${it.clothes ? ". 건네면 바로 둘러요 🧣" : ""}`}`;
}
/** 갈매폰 배지: 지금 쓸 수 있는 도장 수(가장 싼 물건 값 이상일 때만, 아니면 0) */
export const stampBadge = world => { const s = world.stamps || 0, min = Math.min(...STAMP_SHOP.concat(STAMP_GIFTS).map(stampCost)); return s >= min ? s : 0; };
