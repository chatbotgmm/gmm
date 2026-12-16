// 갈매미와 나(플레이어) 사이의 정: 선물 주기 · 쓰다듬기 · 답례 · 옅어지기(순수 계산: 화면·난수를 모름).
// 정(u.bond, 0~BOND_MAX)은 쓰다듬기와 좋아하는 선물로 오르고, 좋아하지 않는 선물과 오래 못 챙겨 준 시간(옅어지기)으로 줄어듦. 0 아래로는 안 내려감.
//  → 취향을 알아 두고 꾸준히 챙기게(사용자 요청: 좋아하는 걸 안 주면 정이 깎이고, 정은 시간이 지나면 자연스럽게 낮아짐).
// 하트 단계(0~3)에 처음 닿으면 갈매미가 답례를 한 번 남김. u.bondGifts = 받은 답례 수 = 닿아 본 가장 높은 단계:
//  정이 줄었다가 같은 단계에 다시 닿아도 답례는 또 주지 않음(깎였다 올렸다 하며 답례를 모으지 못하게). 별·이야기 조각·칭호도 되돌리지 않음.
import { ITEMS, FISH, FURNITURE, PERSONA } from "../data/catalog.js";
import { personaOf, formOf } from "./evolve.js";

export const BOND_MAX = 40;
// 하트 단계: 정이 min 이상이면 그 단계. held = 들어 올렸을 때 하는 말(친해질수록 덜 놀람)
export const BOND_STAGES = [
  { name: "처음 만난 사이", min: 0, held: "!?" },
  { name: "아는 사이", min: 5, held: "어, 어?" },
  { name: "정든 사이", min: 14, held: "히히 ♪" },
  { name: "소중한 사이", min: 28, held: "♥" },
];
/** 정 → 하트 단계(0~3) */
export const bondStage = v => { let s = 0; BOND_STAGES.forEach((d, i) => { if ((v || 0) >= d.min) s = i; }); return s; };
/** 하트 줄("♥♥♡") */
export const bondHearts = v => { const s = bondStage(v), n = BOND_STAGES.length - 1; return "♥".repeat(s) + "♡".repeat(n - s); };
/** 닿아 본 가장 높은 하트 단계(0~3): 지금 단계와 받은 답례 수(bondGifts) 가운데 큰 것.
 *  한 번 닿으면 되는 일(이야기 조각 채우기 · 빠른 변신 · 선물 판의 취향)은 이것을 봄 → 정이 옅어져도 깜빡이며 오가지 않음 */
export const bondReached = u => Math.max(bondStage(u?.bond), Math.min(BOND_STAGES.length - 1, Math.max(0, u?.bondGifts | 0)));

// 선물 갈래: 가방 물건마다 하나, 보물 물고기는 모두 "fish". 갈매미마다 좋아하는·꺼리는 갈래는 PERSONA의 likes·dislikes
// best: 도장 가게의 왕관 쿠키처럼 누구나 좋아하는 것(giftTier가 늘 2)
export const GIFT_CAT_NAME = { letter: "편지와 책갈피", shiny: "반짝이는 것", plant: "꽃과 잎", sea: "바다 조개", ice: "차가운 것", fish: "귀한 물고기", best: "모두가 좋아하는 것", warm: "따뜻한 것" };
const GIFT_CATS = { bottle: "letter", pearl: "shiny", petal: "plant", conch: "sea", maple: "plant", iceshell: "ice", stardust: "shiny",
  // ✨ 반짝이(내 주머니): 갈매미마다 계절마다 좋아하는 반짝이가 하나 이상 있게 고름
  shell: "sea", seaglass: "shiny", goby: "fish", postcard: "letter", blossom: "plant", clover: "plant", acorn: "plant", pinecone: "plant", icicle: "ice",
  // 🌙 밤 반짝이: 반딧불 병 = 반짝이는 것(불씨·황금), 별빛 쪽지 = 편지(그림자·기본), 달빛 조개 = 바다 조개(물방울), 야광 해초 = 꽃과 잎(꽃·미니·목수)
  fireflyJar: "shiny", starNote: "letter", moonShell: "sea", glowWeed: "plant",
  // 도장 선물(갈래마다 하나 + 누구나 좋아하는 왕관 쿠키)
  goldLetter: "letter", starBrooch: "shiny", bouquet: "plant", rainbowShell: "sea", snowGlobe: "ice", fishTin: "fish", crownCookie: "best",
  // 손뜨개 목도리(옷 선물): 취향이 아니라 쓸모(누구에게나 보통 단계지만 정이 조금 오름, WARM_GIFT), 받으면 그 갈매미 옷이 됨
  knitScarf: "warm",
  // 🌱 밭 가꾸기 선물거리(world/farmHand.js): 꽃과 잎 갈래
  babyCarrot: "plant", babyCabbage: "plant", babyOnion: "plant", babyStrawberry: "plant", babyPumpkin: "plant" };
/** 도장 선물(ITEMS의 stampGift)을 받으면 오르는 정이 GIFT_TIERS의 이 배수(오를 때만 — giftReaction) */
export const STAMP_GIFT_BOND = 2;
// 반응 3단계: 꺼리는 것 · 보통(좋아하지 않는 것) · 좋아하는 것 → 말풍선, 정(더하는 값), 재미.
//  좋아하는 것만 정이 오름. 보통은 조금(-1 = 쓰다듬기 두 번 몫), 꺼리는 것은 더(-3 = 하루 쓰다듬기 정 2.5보다 조금 많이) 줄어듦.
//  말풍선은 한눈에 알게: 좋아함 "최고야!" · 보통 "그냥 그래…" · 꺼림 "음… 별로야"
export const GIFT_TIERS = [
  { say: "음… 별로야", bond: -3, fun: -4 },
  { say: "그냥 그래…", bond: -1, fun: 0 },
  { say: "최고야!", bond: 4, fun: 15 },
];
// 따뜻한 것(손뜨개 목도리): 취향이 아니라 추위를 막는 옷이라 누구나 반가워함 → 보통 단계(1)지만 정이 조금 오르고(+1, 도장 선물 ×2 = +2) 돌봄으로 셈.
//  도장을 들여 산 옷을 건넸는데 정이 줄면 억울하므로 깎지 않음. 좋아하는 선물(+4 ×2)보다는 적게 — 옷 자체가 보상(체온)
export const WARM_GIFT = { say: "따뜻해, 고마워!", bond: 1, fun: 8 };
/** 이 갈매미가 이 선물을 받으면: { tier, say, bond: 더할 정(도장 배수까지), fun, care: 돌봄으로 셈(옅어지기 시계를 처음부터) } 또는 null(선물이 아님).
 *  World.giveGift와 선물 판 미리 보기가 같은 값을 씀. 도장 배수는 오를 때만: 비싼 선물이라도 취향이 아니면 그냥 "별로"(잃는 정까지 두 배면 도장을 두 번 잃는 셈) */
export function giftReaction(who, id) {
  const def = giftDef(id); if (!def) return null;
  const tier = giftTier(who, id), t = def.cat === "warm" ? WARM_GIFT : GIFT_TIERS[tier], mult = def.stampGift && t.bond > 0 ? STAMP_GIFT_BOND : 1;
  return { tier, say: t.say, bond: t.bond * mult, fun: t.fun, care: t.bond > 0 };
}
/** 선물할 수 있는 것의 정의: 가구가 아닌 가방 물건 또는 보물 물고기(희귀 이상). 아니면 null. 음식은 선물하지 않음(먹거리 살림을 건드리지 않게) */
export function giftDef(id) {
  const it = ITEMS.find(i => i.id === id && !i.furniture); if (it) return { ...it, kind: "item", cat: GIFT_CATS[id] || GIFT_CATS[it.rareOf] || null };   // 드문 반짝이(rareOf)는 바탕 반짝이와 같은 갈래
  const f = FISH.find(f => f.id === id && f.rarity !== "common"); return f ? { ...f, kind: "fish", cat: "fish" } : null;
}
/** 지금 선물할 수 있는 것들: [{ id, name, kind, cat, n }] (내 가방 world.items의 선물거리 → 예전 저장에 남은 보물 물고기 world.treasures 순서).
 *  갈매미가 잡은 것은 더 이상 이 두 칸에 들어오지 않으므로(각자 u.stash) 사실상 "내 주머니"(주운 반짝이·도장 선물·답례 물건) */
export function giftables(world) {
  const out = [];
  for (const i of ITEMS) { const n = world.items[i.id] || 0, d = n > 0 && giftDef(i.id); if (d) out.push({ ...d, n }); }
  for (const f of FISH) { const n = world.treasures[f.id] || 0, d = n > 0 && giftDef(f.id); if (d) out.push({ ...d, n }); }
  return out;
}
/** 내 주머니(플레이어 몫 선물거리)의 총 개수: world.items 가운데 선물할 수 있는 것. 갈매미가 잡은 것은 각자 u.stash에 있어 여기 안 셈 */
export const pocketCount = world => ITEMS.reduce((s, i) => s + (giftDef(i.id) ? Math.max(0, world.items?.[i.id] || 0) : 0), 0);
/** 이 갈매미가 이 선물을 받았을 때의 반응 단계(0 꺼림 · 1 보통 · 2 좋아함).
 *  who: 갈매미(모습 + 아직 변신 전이면 숨은 성향의 취향 = 단서, evolve.js personaOf) 또는 모습 이름(옛 받침) */
export function giftTier(who, id) {
  const p = (typeof who === "string" ? PERSONA[who] : personaOf(who)) || {}, cat = giftDef(id)?.cat;
  if (cat === "best") return 2;
  return cat && p.likes?.includes(cat) ? 2 : cat && p.dislikes?.includes(cat) ? 0 : 1;
}

// 알게 된 취향(u.taste = { 갈래: 0 꺼림 · 1 보통 · 2 좋아함 }): 건네 본 선물의 반응과 꿈에서 들은 좋아하는 것(dreams.js).
//  하트 1개(아는 사이)에 닿은 적이 있으면 취향을 다 앎(선물 판이 알려 줌) · 그 전에는 알게 된 갈래만 → 같은 갈래로 두 번 모르고 깎이지 않게.
//  변신하면 모습이 바뀌어 취향도 바뀌므로 비움(World.evolve)
/** 내가 아는 반응: 2 좋아함 · 1 보통 · 0 꺼림 · null 아직 모름. 왕관 쿠키(best)·목도리(warm)는 누구에게나 같아서 늘 앎 */
export function giftKnown(u, id) {
  const cat = giftDef(id)?.cat; if (!cat) return null;
  if (cat === "best" || cat === "warm" || bondReached(u) >= 1) return giftTier(u, id);
  const t = u?.taste?.[cat]; return t === 0 || t === 1 || t === 2 ? t : null;
}
/** 알게 된 취향 적기 */
export function learnTaste(u, cat, tier) { if (u && GIFT_CAT_NAME[cat] && cat !== "best" && cat !== "warm" && [0, 1, 2].includes(tier)) (u.taste ||= {})[cat] = tier; }
/** 저장에서 읽은 알게 된 취향(예전 저장엔 없음 → 빈 것) */
export const tasteFromSave = j => Object.fromEntries(Object.entries(j && typeof j === "object" ? j : {}).filter(([k, v]) => GIFT_CAT_NAME[k] && k !== "best" && k !== "warm" && [0, 1, 2].includes(v)));

// 옅어지기: 오래 못 챙겨 주면 정이 조금씩 줄어듦(꾸준히 돌보게). 실제 시간(기기 시계, World.nowMs — 쓰다듬기 쉬는 시간과 같은 시계, 마을 시간·배속과 상관없음).
//  u.careAt = 마지막으로 돌본 실제 시각(ms: 쓰다듬기 · 좋아하는 선물 · 목도리) · u.fadeN = 그 뒤로 이미 줄인 번 수.
//  돌본 지 FADE_GRACE_MS(60시간)가 지나면 한 번, 그 뒤 실제 하루(FADE_DAY_MS)마다 한 번 FADE_STEP(1)씩 줄어듦
//  → 이틀에 한 번 챙기면 들르는 시각이 12시간 안쪽으로 늦어도 줄지 않음 · 사흘에 한 번이면 그때마다 1(쓰다듬기 다섯 번이면 2.5 오름).
//  한 번에 따라잡는 것은 FADE_CATCHUP_MAX번까지(게임을 오래 꺼 뒀다 켜거나 탭을 오래 숨겨 뒀을 때): 2주 만에 와도 3만 줄어 "보고 싶었어" 정도
//  (♥♥♥ 문턱 28에서 막 닿은 갈매미는 ♥♥로, 31 이상이면 그대로). 나머지는 없던 일로(fadeN을 따라잡은 만큼 올림). 켜 둔 동안은 10초마다 보므로 하루 한 번씩 그대로 줄어듦.
//  careAt이 없으면(예전 저장 · 새 갈매미) 처음 볼 때 시계를 시작 → 게임을 고친 뒤 처음 열어도 갑자기 줄지 않음.
//  시계가 뒤로 가도 정은 돌려주지 않음. 한 번 몫(하루) 안쪽으로 뒤로 갔으면 fadeN을 그대로 둠: 기기 시계가 날 경계에서 몇 초 흔들려도
//  같은 날 몫을 두 번 깎지 않게. 그보다 많이 뒤로 갔으면(시계를 고침) fadeN을 지금에 맞춤 → 다시 앞으로 가면 다시 세지만 한 번에 FADE_CATCHUP_MAX까지.
//  돌본 시각이 하루 넘게 미래면(시계를 잘못 맞췄다 고침) 지금부터 다시 셈
export const FADE_GRACE_MS = 60 * 3600_000, FADE_DAY_MS = 24 * 3600_000, FADE_STEP = 1, FADE_CATCHUP_MAX = 3;
/** 돌본 뒤 지금(now, 실제 ms)까지 줄었어야 할 번 수 */
export const fadeDue = (u, now) => { const at = +u?.careAt || 0; return at > 0 && now >= at + FADE_GRACE_MS ? Math.floor((now - at - FADE_GRACE_MS) / FADE_DAY_MS) + 1 : 0; };
/** 옅어지기 따라잡기(난수 없음): 줄인 정(0 이상)을 돌려줌. 하트 단계 알림은 부르는 쪽(World.fadeAll) */
export function fadeBond(u, now) {
  if (!u || !Number.isFinite(now)) return 0;
  if (!(+u.careAt > 0) || now < +u.careAt - FADE_DAY_MS) { u.careAt = now; u.fadeN = 0; return 0; }   // 시계가 하루 넘게 뒤로 갔으면(돌본 시각이 미래) 지금부터 다시 셈: 잘못 맞춘 시계 때문에 몇 년씩 안 옅어지지 않게
  const due = fadeDue(u, now), done = Math.max(0, u.fadeN | 0);
  if (due <= done) { if (due < done - 1) u.fadeN = due; return 0; }
  const steps = Math.min(FADE_CATCHUP_MAX, due - done), before = u.bond || 0; u.fadeN = due;
  u.bond = Math.max(0, before - steps * FADE_STEP); return before - u.bond;
}
/** 돌봄(쓰다듬기 · 좋아하는 선물 · 목도리): 옅어지기 시계를 처음부터 */
export function careBond(u, now) { if (u && Number.isFinite(now)) { u.careAt = now; u.fadeN = 0; } }
/** 보고 싶어하는 중: 오래 못 챙겨 정이 옅어지기 시작했고 아직 정이 남음(카드 알약 · 말풍선 · 편지) */
export const missesYou = u => (u?.fadeN | 0) > 0 && (u?.bond || 0) > 0;
// 켜 둔 동안: FADE_CHECK_MS(실제 10초)마다 옅어지기를 따라잡음 · 보고 싶어하는 갈매미 하나가 MISS_SAY_MS(실제 5분)에 한 번 말풍선(MISS_SAYS를 돌아가며)
export const FADE_CHECK_MS = 10_000, MISS_SAY_MS = 5 * 60_000;
export const MISS_SAYS = ["나랑도 놀아 줘…", "요즘 심심해…", "쓰다듬어 줄래?"];

// 쓰다듬기: 횟수 제한 없음. 한 번 쓰다듬으면 그 갈매미는 PET_COOL_MS(실제 1분 반) 동안 잠깐 쉼(♥ 둘레에 차오르는 동그라미, 숫자 없음).
//  정(PET_BOND)은 갈매미마다 하루(실제 날짜 열쇠 — 오늘의 부탁과 같은 daily.js dailyKey, World.petKey) 처음 PET_BOND_DAILY번만 오름
//  → 계속 쓰다듬어도 정을 끝없이 쌓을 수 없음(예전 하루 5번과 같은 하루 정 상한). 그 뒤로도 기뻐하는 반응과 재미(PET_FUN)는 그대로.
//  쉬는 시간은 마을 시간(배속·멈춤에 따라 늘고 줄)이 아니라 실제 시간(World.nowMs, 기본 Date.now · 시험은 w.realNow로 바꿔 끼움):
//  사람이 기다리는 시간이므로 배속·프레임과 상관없이 늘 같고, 저장했다 다시 열어도 이어짐(u.petAt = 마지막으로 쓰다듬은 실제 시각, ms).
export const PET_COOL_MS = 90_000, PET_BOND_DAILY = 5, PET_BOND = 0.5, PET_FUN = 4;
/** 오늘 정이 더 오를 수 있는 쓰다듬기 횟수(day = 날짜 열쇠, 글자 또는 예전 저장의 마을 날짜 수 — 다른 날이면 새로 셈) */
export const petBondsLeft = (u, day) => Math.max(0, PET_BOND_DAILY - (u.petDay === day ? u.petN || 0 : 0));
/** 다시 쓰다듬을 수 있을 때까지 남은 실제 시간(ms, 0~PET_COOL_MS). 쓰다듬은 적 없으면(petAt 0) 0.
 *  기기 시계가 뒤로 갔으면(now < petAt) 쉬었다고 봄 → 시계를 되돌려도 쉬는 시간이 끝없이 이어지지 않음 */
export const petCoolLeft = (u, now) => { const at = +u?.petAt || 0, d = now - at; return at > 0 && d >= 0 && d < PET_COOL_MS ? PET_COOL_MS - d : 0; };
/** 쉬는 시간이 얼마나 지났는지(0 = 막 쓰다듬음 · 1 = 다시 쓰다듬을 수 있음): ♥ 둘레 동그라미가 차오르는 정도 */
export const petCoolDone = (u, now) => 1 - petCoolLeft(u, now) / PET_COOL_MS;

// 답례: 하트 단계(1~3)에 처음 닿았을 때 한 번. item = 마을 가방에 들어가는 물건(ITEMS의 id),
// furniture = 그 갈매미 집 창고에 들어가는 가구(집이 없으면 대신 item을 마을 가방에)
export const BOND_THANKS = [null, { item: "bottle" }, { furniture: "plant", item: "chair" }, { item: "pearl" }];
// 취향 답례: 아는 사이(1)·소중한 사이(3)의 물건 답례는 그 갈매미가 좋아하는 갈래(PERSONA likes)에서 고름. 모르는 모습이면 BOND_THANKS 그대로.
//  좋아하는 갈래가 둘이면 아는 사이는 첫째, 소중한 사이는 둘째(likes[floor(단계 / 2) % 개수]) → 같은 날 여러 마리가 아는 사이가 돼도 답례가 저마다 다름
export const THANKS_BY_TASTE = {
  1: { letter: "bottle", plant: "petal", sea: "conch", shiny: "seaglass", fish: "goby", ice: "icicle" },
  3: { letter: "goldLetter", plant: "bouquet", sea: "rainbowShell", shiny: "pearl", fish: "fishTin", ice: "snowGlobe" },
};
/** 갈매미의 모습(성격·취향 표 PERSONA의 열쇠) = evolve.js formOf(u.form, 옛 받침은 u.name) */
export const gullForm = u => formOf(u);
/** 이 단계의 답례를 풀어 줌: { kind: "furniture" | "item", id, name } (hasHome: 가구를 둘 집이 있는지 ·
 *  who: 갈매미(취향 = personaOf: 모습 + 아직 변신 전이면 숨은 성향의 취향 — 선물 반응 giftTier와 같은 취향) 또는 모습 이름(옛 받침). 주면 취향 답례)
 *  → 아직 모두 기본 모습인 첫 며칠에도 갈매미마다 답례가 다름(모습 표 PERSONA만 보면 기본은 모두 같은 답례가 됨) */
export function thanksFor(stage, hasHome, who) {
  const t = BOND_THANKS[stage]; if (!t) return null;
  if (t.furniture && hasHome && FURNITURE[t.furniture]) return { kind: "furniture", id: t.furniture, name: FURNITURE[t.furniture].name };
  const likes = (typeof who === "string" ? PERSONA[who] : who ? personaOf(who) : null)?.likes || [], cat = likes.length ? likes[Math.floor(stage / 2) % likes.length] : null, id = THANKS_BY_TASTE[stage]?.[cat] || t.item;
  const it = ITEMS.find(i => i.id === id); return it ? { kind: "item", id: it.id, name: it.name } : null;
}
/** 저장에서 읽은 간직하기 표시(예전 저장엔 없음 → 빈 것). 선물할 수 있는 것만 */
export const keepFromSave = j => Object.fromEntries(Object.keys(j && typeof j === "object" ? j : {}).filter(id => j[id] && giftDef(id)).map(id => [id, true]));
