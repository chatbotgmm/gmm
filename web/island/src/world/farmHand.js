// 🌱 밭 가꾸기(플레이어가 직접 손으로 하는 밭일). 순수 계산만(숫자·판단). 난수 없음 → tests/farmhand.test.js.
//  사용자 원문: "밭도 컨텐츠가 그냥 구경이야". 밭 카드 「🙋 내가 가꿔 볼래요」 → 카메라가 밭으로, 칸마다 큰 그림 표시(🌱 심기 · 💧 물주기 · 🥕 거두기).
//  설계 판단:
//  · 판(DOM 미니게임)이 아니라 섬 위에서 바로 톡톡: 거들기 1·2단계(world/shift.js)는 건물 안이라 들여다보기 위에 판을 띄웠지만,
//    밭은 바깥에 보이는 칸 그 자체가 놀이판이라 3D 칸 위에 그림 단추를 띄움(글보다 그림). 시간 제한·별·점수는 없음(밭은 느긋한 손일).
//  · 마을 배속은 가꾸는 동안 ×1(shift.js shiftSteps와 같은 원칙 — 유료판 ×2·×3이어도 손으로 하는 동안은 마을이 빨리 흐르지 않게).
//  · 값은 농부와 같음, 그 이상 아님:
//    물주기 = World.waterPlot(촉촉함을 1로, 농부 물 한 번과 같음). 거두기 = 그 밭 농부의 거두는 양(J.harvestYield + 계절 덤)을
//    그 농부 가방으로(농부가 거둘 때 World.farmPlot과 같은 길 → 농부가 팔아 버는 몫을 빼앗지 않음). 농부가 없는 섬이면 저장고(있고 자리가 있으면) → 마을 창고.
//    심기 = 플레이어가 작물을 고름(당근·양배추). 특기 배율 없이 GROW_SECS × 작물 배수.
//  · 돈 보상은 없음(사용자: "금고가 남아돌아도 문제"). 보람은 ① 먹을거리가 마을로 ② 가끔 선물거리 작물이 내 주머니로 ③ 그 밭 농부와 정 조금.
//  · 선물거리 규칙(결정적, 난수 안 씀 → 마을 난수 순서가 그대로): 그날(실제 날짜 petKey) 내 손으로 거둔 FARM_GIFT_EVERY번째마다 그 작물의 꼬마 작물 하나,
//    하루 FARM_GIFT_DAY개까지. 장부 farmBook { day, n 오늘 거둔 수, gifts 오늘 받은 선물 수 }만 저장(예전 저장엔 없음 → 빈 장부).
//  · 정: 쓰다듬기와 따로, 거들기 판과 같은 하루 장부(shiftBook.bond, SHIFT_BOND_DAILY 1.5)를 씀 — 손으로 거든 정은 판이든 밭이든 갈매미마다 하루 1.5까지
//    (밭 칸이 많으면 톡톡 수가 많아 따로 장부를 두면 미니게임 상한을 우회하게 됨). 손 한 번에 FARM_BOND, 그 밭에서 FARM_NEAR칸 안의 농부만.
//  · 농부와 겹치지 않게: 플레이어가 심은 칸은 자라는 중, 물 준 칸은 촉촉, 거둔 칸은 빈 칸이 되어 농부 고르기(unitBrain "farm")에서 저절로 빠짐.
//    농부가 이미 그 칸으로 걸어가던 중이면 닿았을 때 할 일이 없음을 보고 조용히 그만둠(unitBrain GoFarm).
//    작물(p.crop)은 플레이어가 심은 칸에만 붙음 → 플레이어 손이 없는 famesim은 예전과 같음.
import { GROW_SECS } from "./jobs.js";
import { needsWater, WATER_BELOW } from "./farming.js";

export const FARM_GIFT_EVERY = 3;   // 그날 내 손으로 거둔 3번째·6번째…마다 선물거리 하나
export const FARM_GIFT_DAY = 2;     // 하루 선물거리 상한
export const FARM_BOND = 0.1;       // 손 한 번에 그 밭 농부 정(하루 상한은 shift.js SHIFT_BOND_DAILY, 같은 장부)
export const FARM_NEAR = 20;        // 이 거리(칸) 안의 농부만 정이 오름(밭 근처 농부)

/** 작물: 그림 · 이름 · 자라는 시간 배수(GROW_SECS 180초 기준) · 거두는 양 덤 · 짧은 말 · 심을 수 있는 계절 · 선물거리 작물 id.
 *  당근은 빨리 자라 자주 거둠(조금씩), 양배추는 오래 걸려 한 번에 많이. 시간당 양은 비슷하게(당근 108초에 2개, 양배추 270초에 4개, 농부 기본 180초에 3개).
 *  계절: 여름엔 양배추가 쉬고 겨울엔 당근이 쉼(봄·가을은 둘 다). 글에 가운뎃점·괄호 없음 */
export const CROPS = {
  carrot: { icon: "🥕", name: "당근", growMul: 0.6, add: -1, say: "빨리 자라요", seasons: ["spring", "summer", "autumn"], gift: "babyCarrot" },
  cabbage: { icon: "🥬", name: "양배추", growMul: 1.5, add: 1, say: "많이 거둬요", seasons: ["spring", "autumn", "winter"], gift: "babyCabbage" },
};
export const CROP_IDS = Object.keys(CROPS);
/** 쉬는 계절에 작물 단추 밑에 쓰는 말 */
export const SEASON_NAME = { spring: "봄", summer: "여름", autumn: "가을", winter: "겨울" };
export const cropRestSay = season => `${SEASON_NAME[season] || "지금"}엔 쉬어요`;

/** 이 칸의 작물: 플레이어가 심었으면 그 작물, 아니면 칸 자리로 번갈아(render/life.js 작물 모델 (x+z)%2 와 같음 — 보이는 것과 같게) */
export const cropOf = p => CROPS[p?.crop] ? p.crop : ((p?.x || 0) + (p?.z || 0)) % 2 ? "cabbage" : "carrot";
/** 지금 계절에 심을 수 있나(계절을 모르면 늘) */
export const cropOk = (id, season) => !!CROPS[id] && (!season || CROPS[id].seasons.includes(season));
/** 지금 심을 수 있는 작물들 */
export const cropsFor = season => CROP_IDS.filter(id => cropOk(id, season));
/** 플레이어가 심은 작물이 자라는 시간(초, 물 준 밭 · 가을 기준). 특기 배율 없음 */
export const cropGrow = id => GROW_SECS * (CROPS[id]?.growMul ?? 1);
/** 거두는 양에 더하는 덤: 플레이어가 고른 작물만(농부가 심은 칸은 0 → 예전과 같음) */
export const cropAdd = p => CROPS[p?.crop]?.add ?? 0;
/** 실제 거두는 양: 농부 몫(base = J.harvestYield + 계절 덤) + 작물 덤, 적어도 1 */
export const yieldOf = (base, p) => Math.max(1, (base | 0) + cropAdd(p));

/** 칸에 띄울 표시: "harvest" 다 자람 · "plant" 빈 칸 · "water" 자라는 중인데 목마름(농부가 물을 주는 기준 WATER_BELOW와 같음) · "grow" 기다리기 */
export function plotHint(p) {
  if (!p) return null;
  if (p.stage === "ripe") return "harvest";
  if (p.stage === "growing") return needsWater(p) ? "water" : "grow";
  return "plant";
}
/** 표시 그림: 심기 🌱 · 물 💧 · 거두기는 그 칸 작물 그림 · 기다리기 🌿 */
export const hintIcon = p => { const h = plotHint(p); return h === "plant" ? "🌱" : h === "water" ? "💧" : h === "harvest" ? CROPS[cropOf(p)].icon : h === "grow" ? "🌿" : ""; };
/** 자란 정도 0~1(기다리기 표시의 둥근 줄) */
export const growFrac = p => p?.stage === "ripe" ? 1 : p?.stage === "growing" ? Math.max(0, Math.min(1, 1 - Math.max(0, p.t) / (p.grow || 1))) : 0;

/** 손 하나가 되나: "plant"(빈 칸 + 이 계절 작물) · "water"(목마른 자라는 칸) · "harvest"(다 자란 칸). 안 되면 까닭 글, 되면 "" */
export function canHand(p, act, crop = null, season = null) {
  if (!p) return "칸이 없어요";
  if (act === "plant") return p.stage !== "empty" ? "이미 심었어요" : !CROPS[crop] ? "작물을 골라요" : !cropOk(crop, season) ? `${CROPS[crop].name}은 ${cropRestSay(season)}` : "";
  if (act === "water") return p.stage === "ripe" ? "다 자랐어요. 거둬요" : (p.moisture ?? 1) >= WATER_BELOW ? "아직 촉촉해요" : p.stage !== "growing" ? "먼저 심어요" : "";
  if (act === "harvest") return p.stage === "ripe" ? "" : "아직 자라는 중이에요";
  return "할 수 없어요";
}
/** 심기(칸을 바꿈): 자라는 중 + 작물 + 자랄 시간. 촉촉함은 그대로(물은 따로 줌) */
export function plantPlot(p, crop) { p.stage = "growing"; p.crop = crop; p.grow = cropGrow(crop); p.t = p.grow; return p; }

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
/** 손 하나 뒤 한마디 */
export const handSay = (act, r = {}) => act === "plant" ? `${CROPS[r.crop]?.icon ?? "🌱"} ${CROPS[r.crop]?.name ?? "씨앗"} 심었어요`
  : act === "water" ? "💦 촉촉해졌어요"
  : act === "harvest" ? `${CROPS[r.crop]?.icon ?? "🧺"} ${r.n ?? 0}개 쏙${r.to ? ` ${r.to}` : ""}` : "";
/** 거둔 것이 간 곳 한마디: 농부 가방 · 저장고 · 마을 창고 */
export const toSay = (kind, name = "") => kind === "farmer" ? `${name} 가방으로` : kind === "granary" ? "저장고로" : "마을 창고로";
