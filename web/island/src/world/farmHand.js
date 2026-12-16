// 🌱 밭 가꾸기(플레이어가 직접 손으로 하는 밭일). 순수 계산만(숫자·판단). 난수 없음 → tests/farmhand.test.js.
//  사용자 원문: "밭도 컨텐츠가 그냥 구경이야". 밭 카드 「🙋 내가 가꿔 볼래요」 → 카메라가 밭으로, 칸마다 큰 그림 표시(🌱 심기 · 💧 물주기 · 🥕 거두기).
//  설계 판단:
//  · 판(DOM 미니게임)이 아니라 섬 위에서 바로 톡톡: 거들기 1·2단계(world/shift.js)는 건물 안이라 들여다보기 위에 판을 띄웠지만,
//    밭은 바깥에 보이는 칸 그 자체가 놀이판이라 3D 칸 위에 그림 단추를 띄움(글보다 그림). 시간 제한·별·점수는 없음(밭은 느긋한 손일).
//  · 마을 배속은 가꾸는 동안 ×1(shift.js shiftSteps와 같은 원칙 — 유료판 ×2·×3이어도 손으로 하는 동안은 마을이 빨리 흐르지 않게).
//  · 값은 농부와 같음, 그 이상 아님:
//    물주기 = World.waterPlot(촉촉함을 1로, 농부 물 한 번과 같음). 거두기 = 그 밭 농부의 거두는 양(J.harvestYield + 계절 덤)을
//    그 농부 가방으로(농부가 거둘 때 World.farmPlot과 같은 길 → 농부가 팔아 버는 몫을 빼앗지 않음). 농부가 없는 섬이면 저장고(있고 자리가 있으면) → 마을 창고.
//    심기 = 플레이어가 작물을 고름(쪽파·당근·양배추). 자라는 시간과 거두는 양은 「그 밭 농부가 심었을 때」를 기준으로 나눔(cropPlan):
//    작물마다 거두는 양 n을 정하고 자라는 시간 = 농부 자라는 시간 × n / 농부 거두는 양 × FARM_SLACK(1.05).
//    → 시간당 양이 늘 그 농부의 1/1.05 ≒ 95%(농부 이하, 10% 안쪽). 특기 배율 높은 농부 밭이면 플레이어 작물도 그만큼 빨리 자람(손해 아님, 덤도 아님).
//    고르는 재미는 「얼마나 자주 와서 손을 쓰나」: 쪽파는 금방 1개(자주 톡톡), 당근은 알맞게, 양배추는 오래 걸려 한 번에 많이(나갔다 와도 됨).
//  · 기다리는 동안 손거리: 🐛 벌레(결정적, 난수 없음). 가꾸는 중인 밭에서 플레이어가 심은 칸이 반쯤 자라면 한 번 벌레가 붙고,
//    붙어 있는 동안은 BUG_SLOW배로 느리게 자람 → 톡 쫓으면 제 빠르기. 손해를 막는 손이지 덤이 아님(벌레가 없을 때가 곧 농부 빠르기의 95%).
//    가꾸기를 끝내면 남은 벌레는 사라짐(나가 있는 동안 플레이어 칸이 손해 보지 않게). 플레이어 칸(p.crop)에만 붙어서 famesim은 그대로.
//  · 띠에 「⏳ 🥬 n초 뒤 거둬요」(가장 먼저 다 자랄 칸), 나가 있어도 내가 심은 칸이 다 자라면 「다음 한 가지」가 다시 부름(nextGoal.js).
//  · 거둔 것이 가는 곳(검토 반영): 중앙은행이 켜진 섬은 그 밭 농부 가방(농부가 저장고에 팔면 금고에서 나감 — 금고가 남아돎을 덜어 줌),
//    중앙은행이 꺼진 예전 규칙 섬은 새 돈을 찍게 되므로 저장고로 바로(돈 없이, 저장고 기록에 남김) → 자리가 없으면 마을 창고.
//    농부가 없는 섬도 저장고 → 마을 창고.
//  · 돈 보상은 없음(사용자: "금고가 남아돌아도 문제"). 보람은 ① 먹을거리가 마을로 ② 가끔 선물거리 작물이 내 주머니로 ③ 그 밭 농부와 정 조금.
//  · 선물거리 규칙(결정적, 난수 안 씀 → 마을 난수 순서가 그대로): 그날(실제 날짜 petKey) 내 손으로 거둔 FARM_GIFT_EVERY번째마다 그 작물의 꼬마 작물 하나,
//    하루 FARM_GIFT_DAY개까지. 장부 farmBook { day, n 오늘 거둔 수, gifts 오늘 받은 선물 수 }만 저장(예전 저장엔 없음 → 빈 장부).
//  · 정: 쓰다듬기와 따로, 거들기 판과 같은 하루 장부(shiftBook.bond, SHIFT_BOND_DAILY 1.5)를 씀 — 손으로 거든 정은 판이든 밭이든 갈매미마다 하루 1.5까지
//    (밭 칸이 많으면 톡톡 수가 많아 따로 장부를 두면 미니게임 상한을 우회하게 됨). 손 한 번에 FARM_BOND, 그 밭에서 FARM_NEAR칸 안의 농부만.
//  · 농부와 겹치지 않게: 플레이어가 심은 칸은 자라는 중, 물 준 칸은 촉촉, 거둔 칸은 빈 칸이 되어 농부 고르기(unitBrain "farm")에서 저절로 빠짐.
//    농부가 이미 그 칸으로 걸어가던 중이면 닿았을 때 할 일이 없음을 보고 조용히 그만둠(unitBrain GoFarm).
//    작물(p.crop · p.cropN)은 플레이어가 심은 칸에만 붙음 → 플레이어 손이 없는 famesim은 예전과 같음.
//  · 보이는 작물: 농부가 심은 칸은 칸 자리로 당근·양배추를 번갈아 보이되, 그 계절에 쉬는 작물이면 다른 하나로 보임(cropOf 계절) — 값은 그대로.
import { GROW_SECS } from "./jobs.js";
import { needsWater, waterFactor, WATER_BELOW } from "./farming.js";

export const FARM_GIFT_EVERY = 3;   // 그날 내 손으로 거둔 3번째·6번째…마다 선물거리 하나
export const FARM_GIFT_DAY = 2;     // 하루 선물거리 상한
export const FARM_BOND = 0.1;       // 손 한 번에 그 밭 농부 정(하루 상한은 shift.js SHIFT_BOND_DAILY, 같은 장부)
export const FARM_NEAR = 20;        // 이 거리(칸) 안의 농부만 정이 오름(밭 근처 농부)
export const FARM_SLACK = 1.05;     // 플레이어 작물 자라는 시간 여유: 시간당 양 = 농부의 1/1.05(농부 이하, 10% 안쪽)
export const BUG_AT = 0.5;          // 플레이어 칸이 이만큼 남았을 때(반쯤 자람) 벌레가 한 번 붙음
export const BUG_SLOW = 0.5;        // 벌레가 붙은 동안 자라는 빠르기 배수

/** 작물: 그림 · 이름 · 거두는 양(one = 늘 1개, 아니면 농부 거두는 양 × yMul) · 짧은 말 · 심을 수 있는 계절 · 선물거리 작물 id.
 *  쪽파는 금방 1개(자주 톡톡), 당근은 농부 몫의 절반, 양배추는 1.5배(오래 걸림). 자라는 시간은 cropPlan이 양에 맞춰 정함(시간당 양은 셋 다 같음).
 *  계절: 쪽파는 사계절, 여름엔 양배추가 쉬고 겨울엔 당근이 쉼 → 어느 계절이든 둘 이상 고를 수 있음. 글에 가운뎃점·괄호 없음 */
export const CROPS = {
  onion: { icon: "🧅", name: "쪽파", one: true, say: "금방 자라요", seasons: ["spring", "summer", "autumn", "winter"], gift: "babyOnion" },
  carrot: { icon: "🥕", name: "당근", yMul: 0.5, say: "알맞게 자라요", seasons: ["spring", "summer", "autumn"], gift: "babyCarrot" },
  cabbage: { icon: "🥬", name: "양배추", yMul: 1.5, say: "오래 걸려도 많이", seasons: ["spring", "autumn", "winter"], gift: "babyCabbage" },
  // 🎈 하늘 택배 씨앗(seed: 비행선으로 씨앗을 받아야 심음, world/skyPost.js). 받기 전에는 고르기 줄에 안 보임
  strawberry: { icon: "🍓", name: "딸기", yMul: 1, say: "달콤해요", seasons: ["spring", "summer"], gift: "babyStrawberry", seed: true },
  pumpkin: { icon: "🎃", name: "호박", yMul: 2, say: "아주 많이 거둬요", seasons: ["summer", "autumn"], gift: "babyPumpkin", seed: true },
};
export const CROP_IDS = Object.keys(CROPS);
/** 쉬는 계절에 작물 단추 밑에 쓰는 말 */
export const SEASON_NAME = { spring: "봄", summer: "여름", autumn: "가을", winter: "겨울" };
export const cropRestSay = season => `${SEASON_NAME[season] || "지금"}엔 쉬어요`;

/** 이 섬에서 열린 작물인가: 씨앗 작물(seed)은 하늘 택배로 씨앗을 받아야(seeds[id]) */
export const cropOpen = (id, seeds = null) => !!CROPS[id] && (!CROPS[id].seed || !!seeds?.[id]);
/** 열린 작물 id들(고르기 줄) */
export const openCrops = (seeds = null) => CROP_IDS.filter(id => cropOpen(id, seeds));
/** 지금 계절에 심을 수 있나(계절을 모르면 늘) */
export const cropOk = (id, season) => !!CROPS[id] && (!season || CROPS[id].seasons.includes(season));
/** 지금 심을 수 있는 작물들(seeds를 주면 열린 것만) */
export const cropsFor = (season, seeds = null) => openCrops(seeds).filter(id => cropOk(id, season));
/** 이 칸의 작물: 플레이어가 심었으면 그 작물. 아니면(농부가 심은 칸) 칸 자리로 당근·양배추 번갈아(render/life.js 모델과 같음),
 *  계절을 주면 그 계절에 쉬는 작물 대신 다른 하나로(겨울 밭에 당근이 보이는데 「당근은 쉬어요」가 되지 않게 — 보이는 것만, 값은 그대로) */
export function cropOf(p, season = null) {
  if (CROPS[p?.crop]) return p.crop;
  const alt = ((p?.x || 0) + (p?.z || 0)) % 2 ? "cabbage" : "carrot", other = alt === "carrot" ? "cabbage" : "carrot";
  return season && !cropOk(alt, season) && cropOk(other, season) ? other : alt;
}
/** 작물 계획: base = { y 그 밭 농부가 거두는 양(계절 덤 포함), g 그 농부 자라는 시간(초) } → { n 거두는 양, grow 자라는 시간 }.
 *  grow = g × n / y × FARM_SLACK → 시간당 양 n/grow = (y/g)/FARM_SLACK, 농부 이하 */
export function cropPlan(id, base = {}) {
  const c = CROPS[id], y = Math.max(1, Number(base.y) || 3), g = Math.max(1, Number(base.g) || GROW_SECS); if (!c) return { n: y, grow: g };
  const n = c.one ? 1 : Math.max(1, Math.round(y * c.yMul));
  return { n, grow: Math.round(g * n / y * FARM_SLACK * 10) / 10 };
}
/** 실제 거두는 양: 플레이어가 심은 칸은 심을 때 정한 양(p.cropN), 아니면 농부 몫(base = J.harvestYield + 계절 덤) */
export const yieldOf = (base, p) => p?.cropN > 0 && CROPS[p?.crop] ? p.cropN | 0 : Math.max(1, base | 0);

/** 칸에 띄울 표시: "harvest" 다 자람 · "plant" 빈 칸 · "bug" 벌레가 붙음 · "water" 자라는 중인데 목마름(농부가 물을 주는 기준 WATER_BELOW와 같음) · "grow" 기다리기 */
export function plotHint(p) {
  if (!p) return null;
  if (p.stage === "ripe") return "harvest";
  if (p.stage === "growing") return p.bug ? "bug" : needsWater(p) ? "water" : "grow";
  return "plant";
}
/** 표시 그림: 심기 🌱 · 물 💧 · 거두기는 그 칸 작물 그림 · 기다리기 🌿 */
export const hintIcon = (p, season = null) => { const h = plotHint(p); return h === "plant" ? "🌱" : h === "water" ? "💧" : h === "bug" ? "🐛" : h === "harvest" ? CROPS[cropOf(p, season)].icon : h === "grow" ? "🌿" : ""; };
/** 벌레가 붙을 때인가: 플레이어가 심은 자라는 칸이 반쯤 자랐고 이번 자람에 아직 안 붙었음(World가 가꾸는 밭에만 부름) */
export const bugDue = p => !!CROPS[p?.crop] && p.stage === "growing" && !p.bug && !p.bugDone && p.t <= (p.grow || 0) * BUG_AT;
/** 지금 자라는 빠르기(1초에 줄어드는 남은 시간): 계절·비(grow) × 촉촉함 × 벌레 */
export const growSpeed = (p, grow = 1) => grow * waterFactor(p?.moisture) * (p?.bug ? BUG_SLOW : 1);
/** 다 자랄 때까지 남은 초(지금 빠르기 그대로라면) */
export const ripeIn = (p, grow = 1) => p?.stage === "ripe" ? 0 : p?.stage === "growing" ? Math.ceil(Math.max(0, p.t) / Math.max(0.01, growSpeed(p, grow))) : Infinity;
/** 기다리는 글: 「⏳ 🥬 40초 뒤 거둬요」 · 90초가 넘으면 「⏳ 🥬 3분쯤 뒤 거둬요」 */
export const waitSay = (icon, secs) => !Number.isFinite(secs) ? "" : secs <= 90 ? `⏳ ${icon} ${Math.max(1, secs)}초 뒤 거둬요` : `⏳ ${icon} ${Math.round(secs / 60)}분쯤 뒤 거둬요`;
/** 자란 정도 0~1(기다리기 표시의 둥근 줄) */
export const growFrac = p => p?.stage === "ripe" ? 1 : p?.stage === "growing" ? Math.max(0, Math.min(1, 1 - Math.max(0, p.t) / (p.grow || 1))) : 0;

/** 손 하나가 되나: "plant"(빈 칸 + 이 계절 작물) · "water"(목마른 자라는 칸) · "harvest"(다 자란 칸) · "bug"(벌레 붙은 칸). 안 되면 까닭 글, 되면 "" */
export function canHand(p, act, crop = null, season = null, seeds = null) {
  if (!p) return "칸이 없어요";
  if (act === "plant") return p.stage !== "empty" ? "이미 심었어요" : !CROPS[crop] ? "작물을 골라요" : !cropOpen(crop, seeds) ? `${CROPS[crop].name} 씨앗이 없어요. 하늘 택배로 받아요` : !cropOk(crop, season) ? `${CROPS[crop].name}은 ${cropRestSay(season)}` : "";
  if (act === "water") return p.stage === "ripe" ? "다 자랐어요. 거둬요" : (p.moisture ?? 1) >= WATER_BELOW ? "아직 촉촉해요" : p.stage !== "growing" ? "먼저 심어요" : "";
  if (act === "harvest") return p.stage === "ripe" ? "" : "아직 자라는 중이에요";
  if (act === "bug") return p.bug && p.stage === "growing" ? "" : "벌레가 없어요";
  return "할 수 없어요";
}
/** 심기(칸을 바꿈): 자라는 중 + 작물 + 거둘 양 + 자랄 시간(plan = cropPlan). 촉촉함은 그대로(물은 따로 줌) */
export function plantPlot(p, crop, plan = cropPlan(crop)) { p.stage = "growing"; p.crop = crop; p.cropN = plan.n; p.grow = plan.grow; p.t = p.grow; delete p.bug; p.bugDone = false; return p; }

// ---- 하루 장부(저장)
export const emptyFarmBook = day => ({ day: day ?? null, n: 0, gifts: 0 });
export const farmBookFor = (book, day) => book && book.day === day ? book : emptyFarmBook(day);
const fhNat = v => Math.max(0, Math.floor(Number(v) || 0));
/** 저장에서 읽기(예전 저장엔 없음 → 빈 장부) */
export function farmBookFromSave(j) {
  if (!j || typeof j !== "object") return emptyFarmBook(null);
  return { day: typeof j.day === "string" || Number.isFinite(j.day) ? j.day : null, n: fhNat(j.n), gifts: Math.min(FARM_GIFT_DAY, fhNat(j.gifts)) };
}
/** 오늘 n번째로 거뒀을 때 선물거리가 나오나(이미 받은 수 gifts) */
export const giftDue = (n, gifts) => n > 0 && n % FARM_GIFT_EVERY === 0 && gifts < FARM_GIFT_DAY;
/** 다음 선물까지 더 거둘 수(오늘 상한을 채웠으면 0) */
export const giftIn = book => (book?.gifts || 0) >= FARM_GIFT_DAY ? 0 : FARM_GIFT_EVERY - ((book?.n || 0) % FARM_GIFT_EVERY);

// ---- 화면 글(시험: 가운뎃점·괄호 없음)
export const FARM_TITLE = "🌱 밭 가꾸기";
export const FARM_HOW = "칸 위 그림을 톡 눌러요";
export const FARM_BUG_SAY = "🐛 벌레가 붙었어요. 톡 쫓아요";
/** 손 하나 뒤 한마디 */
export const handSay = (act, r = {}) => act === "plant" ? `${CROPS[r.crop]?.icon ?? "🌱"} ${CROPS[r.crop]?.name ?? "씨앗"} 심었어요`
  : act === "water" ? "💦 촉촉해졌어요"
  : act === "bug" ? "🐛 벌레를 쫓았어요"
  : act === "harvest" ? `${CROPS[r.crop]?.icon ?? "🧺"} ${r.n ?? 0}개 쏙${r.to ? ` ${r.to}` : ""}` : "";
/** 거둔 것이 간 곳 한마디: 농부 가방 · 저장고 · 마을 창고 */
export const toSay = (kind, name = "") => kind === "farmer" ? `${name} 가방으로` : kind === "granary" ? "저장고로" : "마을 창고로";
