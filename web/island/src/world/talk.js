// 💬 이야기(개편 R11, 설계 3-10 비주얼 노벨 대화): 갈매미와 마주 보고 나누는 짧은 대화의 글과 규칙. 순수 함수만(DOM·카메라·월드 난수 없음 → tests/talk.test.js).
//  · 말 = 정 단계(4) × 성향(8, evolve.js DISPS) 기본 말 96줄 + 상황(아침 · 일하는 중 · 비와 눈 · 축제 · 아픔 · 밤) × 성향 × 거리(먼 사이 · 가까운 사이) 96줄
//  · 말에 들어가는 것은 모두 지금 실제 값: 직업, 지금 하는 일, 날씨, 축제 이름, 아픈 병 이름, 단짝 이름, 그 갈매미의 소원 글, 집 이름, 좋아하게 된 일
//  · 고르기: 맞장구 · 장난(성향마다 더 좋아하는 쪽이 있음) → 정 +0.5 또는 +0.25, 갈매미마다 하루(실제 날짜, World.petKey) 한 번. 그 뒤로는 말만.
//    🎁 좋아하는 거 = 진짜 취향 하나(giftTier, 알게 된 취향 u.taste에 적음) · 👂 마을 소식 = 다른 갈매미나 마을의 진짜 일 하나. 둘 다 하루 한 번
//  · 고르기 차례는 월드 난수를 쓰지 않음(날짜 + 갈매미 id 해시) → 마을 살림·famesim과 무관
//  · 플레이어 글: 가운뎃점과 괄호를 쓰지 않음. 짧고 쉬운 말
import { JOBS, ITEMS } from "../data/catalog.js";
import { josa } from "../util.js";
import { hashText } from "./daily.js";
import { bondStage, bondReached, giftDef, giftTier, GIFT_CAT_NAME } from "./bond.js";
import { formOf, FORM_DISP, DISPS } from "./evolve.js";
import { WISH_BY_ID, wishText } from "./wishes.js";
import { festivalOf } from "./festival.js";
import { SICK } from "./health.js";
import { WEATHER } from "./season.js";
import { bestieOf, favorite, ACTIVITY_NAME } from "../units/mind.js";
import { isAsleep } from "./dreams.js";
import { BUILDINGS } from "../data/catalog.js";

export const TALK_BOND_LIKED = 0.5, TALK_BOND = 0.25;    // 하루 한 번: 그 갈매미가 좋아하는 대꾸 +0.5, 다른 대꾸 +0.25(쓰다듬기 한 번 = 0.5)
export const TALK_FUN = 3;                                // 이야기하면 재미가 조금
export const TYPE_MS = 32;                                // 한 글자씩 나오는 빠르기(화면)

/** 이 갈매미의 목소리(성향 8가지 중 하나): 숨은 성향 → 변신한 모습의 성향 → 느긋 */
export const voiceOf = u => (DISPS.includes(u?.disp) ? u.disp : FORM_DISP[formOf(u)] || "easy");

// ---- 기본 말: 정 단계마다 3줄. {job} 직업 이름, {friend} 단짝 이름, {home} 집 이름(그 줄은 값이 있을 때만 고름)
export const STAGE_LINES = {
  sea: [
    ["어, 안녕. 바닷바람 좋지?", "나 물가에 있는 게 제일 좋아.", "파도 소리 들려? 저기서 났어."],
    ["또 왔네! 오늘 물이 맑아.", "{job} 일 끝나면 바다에 뛰어들 거야.", "조개 줍는 좋은 자리를 알아. 비밀이야."],
    ["너 오니까 파도도 신나 보여.", "{friend:이랑} 어제 물장구쳤어. 엄청 웃겼어.", "바다 냄새 맡으면 네 생각이 나."],
    ["너랑 바닷가 걷는 게 제일 좋아.", "나중에 같이 수평선 끝까지 헤엄쳐 볼래?", "{home:에서도} 파도 소리가 들려. 너도 들어 봐."],
  ],
  night: [
    ["…응. 낮엔 좀 졸려.", "별 뜨면 그때 말 걸어 줘.", "나는 조용한 게 좋아."],
    ["밤하늘 봤어? 어제 별이 많았어.", "{job} 일은 해 지고 하면 더 잘 돼.", "달빛 아래선 다 예뻐 보여."],
    ["너랑 있으면 낮도 괜찮네.", "{friend:은} 내 얘기를 잘 들어 줘.", "별똥별 보면 네 소원도 빌어 줄게."],
    ["밤마다 네 생각 해. 진짜야.", "제일 예쁜 별자리 알려 줄게. 너한테만.", "{home} 창문으로 달이 보여. 같이 보자."],
  ],
  craft: [
    ["안녕. 뭐 고칠 거 있어?", "망치 소리 좋지 않아?", "난 뚝딱뚝딱 만드는 게 좋아."],
    ["오늘은 {job} 일이 손에 착 붙어.", "나무 결 만져 봤어? 부드러워.", "저 집 지붕, 내가 좀 봐 줬어."],
    ["너 오면 일이 더 잘 돼.", "{friend:이} 내 연장을 같이 닦아 줬어.", "다음엔 너 주려고 뭐 하나 만들 거야."],
    ["너한테 줄 의자를 몰래 깎는 중이야.", "이 마을 집들, 너랑 같이 지은 거나 마찬가지야.", "{home} 문틀 내가 손봤어. 튼튼하지?"],
  ],
  green: [
    ["안녕… 꽃 밟지 않게 조심해.", "풀 냄새 좋지?", "오늘 새싹이 하나 났어."],
    ["저기 꽃이 피었어. 봤어?", "{job} 일 하다 보면 흙 냄새가 좋아.", "잎사귀 소리 들어 볼래?"],
    ["너 오니까 꽃도 웃는 것 같아.", "{friend:이랑} 꽃밭에서 낮잠 잤어.", "네 몫으로 꽃 한 송이 남겨 뒀어."],
    ["너랑 꽃밭을 만들고 싶어.", "네가 오는 날엔 꽃이 더 예뻐.", "{home} 앞에 너 닮은 꽃 심을래."],
  ],
  shiny: [
    ["오, 반짝이는 거 있어?", "햇빛에 비치는 거 보면 기분 좋아.", "나 구경하는 거 좋아해."],
    ["오늘 바닷가에서 반짝이 봤어!", "{job} 일 하면서도 반짝이는 걸 찾아.", "동전 소리 좋지 않아? 짤랑."],
    ["너 오니까 마을이 더 반짝여.", "{friend:한테} 예쁜 돌 하나 보여 줬어.", "제일 반짝이는 건 너한테 보여 줄게."],
    ["넌 내 보물 같아. 진짜로.", "모은 반짝이 중에 제일 예쁜 거, 네 거야.", "{home:에} 반짝이 모아 둔 데가 있어. 비밀이야."],
  ],
  big: [
    ["안녕. 배고프다…", "밥 먹었어? 난 아직.", "힘쓰는 일은 맡겨 줘."],
    ["오늘 뭐 먹지? 생선 좋은데.", "{job} 일 하면 배가 금방 꺼져.", "나무 한 아름 번쩍 들었어!"],
    ["너랑 먹으면 더 맛있을 것 같아.", "{friend:이} 간식 나눠 줬어. 착하지?", "무거운 거 있으면 다 들어 줄게."],
    ["제일 맛있는 거 생기면 너 줄게. 반은.", "너 오면 배고픈 것도 잊어.", "{home:에} 간식 숨겨 놨어. 같이 먹자."],
  ],
  timid: [
    ["아, 안녕…", "나, 나한테 할 말 있어…?", "깜짝 놀랐잖아…"],
    ["오늘은 덜 무서워.", "{job} 일 하는 거, 조금 익숙해졌어.", "너는… 괜찮은 것 같아."],
    ["너 오면 마음이 놓여.", "{friend:이} 있어서 덜 쓸쓸해.", "나 요즘 용기가 조금 생겼어."],
    ["너랑 있으면 하나도 안 무서워.", "고마워. 늘 와 줘서.", "{home:에} 있으면 네가 생각나. 이상하지?"],
  ],
  easy: [
    ["안녕~ 천천히 해.", "오늘 햇살 좋다~", "급할 거 없잖아."],
    ["또 왔구나~ 반가워.", "{job} 일도 쉬엄쉬엄 해야지.", "바람 좋다. 잠깐 앉았다 가."],
    ["너랑 있으면 시간이 천천히 가.", "{friend:이랑} 낮잠 자는 게 최고야.", "오늘도 와 줘서 좋다~"],
    ["너는 내 제일 편한 친구야.", "아무 말 안 해도 좋아. 그냥 있어.", "{home} 마당에서 같이 쉬자~"],
  ],
};

// ---- 상황 말: [먼 사이(하트 0~1), 가까운 사이(하트 2~3)]. {doing} 지금 하는 일, {weather} 비·폭풍·눈, {fest} 축제 이름, {sick} 병 이름
export const SITUATIONS = ["sick", "fest", "rain", "work", "night", "morning"];
export const SIT_LINES = {
  morning: {
    sea: ["좋은 아침! 아침 바다가 제일 맑아.", "좋은 아침! 너 보러 일찍 나왔어."],
    night: ["…아침이네. 아직 졸려.", "졸린데… 너라서 일어났어."],
    craft: ["좋은 아침. 오늘도 뚝딱 시작이야.", "좋은 아침! 오늘 뭐 같이 만들까?"],
    green: ["좋은 아침. 이슬 맺힌 거 봤어?", "좋은 아침! 꽃들이 너 기다렸대."],
    shiny: ["좋은 아침! 아침 햇빛이 반짝반짝해.", "좋은 아침! 오늘 처음 본 반짝이는 너야."],
    big: ["좋은 아침… 아침밥 먹었어?", "좋은 아침! 아침 같이 먹을래?"],
    timid: ["조, 좋은 아침…", "좋은 아침. 너 보니까 하루가 괜찮을 것 같아."],
    easy: ["좋은 아침~ 늦잠 잤어.", "좋은 아침~ 오늘도 천천히 가자."],
  },
  work: {
    sea: ["지금 {doing} 중이야. 끝나면 바다 갈래.", "{doing} 중인 거 보러 왔어? 히히."],
    night: ["…{doing} 중이야. 조용히 해 줘.", "{doing} 하다가 너 보니 힘이 나."],
    craft: ["{doing} 중! 손이 바빠.", "봐 봐, 나 {doing} 잘하지?"],
    green: ["{doing} 하는 중이야. 천천히 하는 게 좋아.", "{doing} 끝나면 꽃 보러 가자."],
    shiny: ["{doing} 중인데 반짝이는 거 없나 보는 중.", "{doing} 하면서 너 생각했어!"],
    big: ["{doing} 하니까 배고파…", "{doing} 끝나면 같이 밥 먹자!"],
    timid: ["{doing} 하는 중이야… 보고 있었어?", "네가 보면 {doing}도 덜 떨려."],
    easy: ["{doing} 중이야~ 쉬엄쉬엄.", "{doing} 잠깐 쉬고 너랑 얘기할래~"],
  },
  rain: {
    sea: ["{weather:이} 오네! 젖어도 난 괜찮아.", "{weather} 오는 날도 너랑이면 좋아."],
    night: ["{weather:이} 오니까 조용해서 좋아.", "{weather} 소리 들으면서 얘기하자."],
    craft: ["{weather:이} 오면 바깥 일이 힘들어.", "{weather} 그치면 지붕 같이 봐 줄래?"],
    green: ["{weather} 덕분에 풀들이 신났어.", "{weather} 맞은 꽃 보러 갈래?"],
    shiny: ["{weather:이} 오니까 반짝이가 안 보여…", "{weather:이} 와도 넌 반짝여."],
    big: ["{weather} 오는 날엔 따뜻한 국이 최고야.", "{weather:이} 오니까 같이 따뜻한 거 먹자."],
    timid: ["{weather} 소리가 좀 무서워…", "네가 있으니까 {weather}도 괜찮아."],
    easy: ["{weather:이} 오네~ 쉬기 딱 좋다.", "{weather} 오는 날엔 너랑 수다가 좋아~"],
  },
  fest: {
    sea: ["{fest}다! 바닷가도 북적해.", "{fest}에 너랑 같이 있어서 좋아."],
    night: ["{fest} 밤에 불빛이 예뻐.", "{fest} 불빛 아래서 너랑 걷고 싶어."],
    craft: ["{fest} 장식, 내가 좀 달았어.", "{fest} 무대 같이 꾸밀래?"],
    green: ["{fest}엔 꽃 장식이 최고야.", "{fest} 꽃 한 송이 너 줄게."],
    shiny: ["{fest}라 온 마을이 반짝반짝해!", "{fest}에서 제일 반짝이는 건 너야."],
    big: ["{fest} 음식 냄새 맡았어?", "{fest} 간식 같이 먹으러 가자!"],
    timid: ["{fest}라 갈매미가 많아서 좀 떨려…", "너랑 있으면 {fest}도 안 떨려."],
    easy: ["{fest}다~ 천천히 즐기자.", "{fest}엔 너랑 느긋하게 걷고 싶어."],
  },
  sick: {
    sea: ["콜록, {sick} 때문에 바다에 못 가.", "콜록… 네 얼굴 보니까 좀 나아."],
    night: ["…{sick} 때문에 머리가 멍해.", "아파도 너 오면 좋아. 콜록."],
    craft: ["콜록, {sick} 때문에 망치가 무거워.", "{sick} 나으면 다시 뚝딱할게. 걱정 마."],
    green: ["콜록… {sick} 때문에 꽃향기도 안 나.", "네가 와 줘서 {sick}도 금방 나을 것 같아."],
    shiny: ["{sick} 걸려서 반짝이 줍기도 못 해…", "콜록, 그래도 너 보니까 눈이 반짝해."],
    big: ["{sick} 때문에 입맛이 없어… 큰일이야.", "콜록, 따뜻한 거 먹고 푹 자면 나을 거야."],
    timid: ["코, 콜록… {sick} 걸려서 무서워.", "네가 있어서 덜 무서워. 고마워."],
    easy: ["콜록~ {sick}엔 푹 쉬는 게 최고야.", "{sick} 걸렸지만 너 보니 좋다~"],
  },
  night: {
    sea: ["밤바다는 까매서 조금 신기해.", "밤바다에 달빛 길이 생겼어. 같이 볼래?"],
    night: ["이제야 정신이 나. 밤이 좋아.", "드디어 밤이야. 너랑 별 보고 싶었어."],
    craft: ["밤엔 연장 정리하는 시간이야.", "밤에도 와 줬네. 오늘 수고했어."],
    green: ["밤엔 꽃도 잠들어. 쉿.", "풀벌레 소리 들려? 너랑 듣고 싶었어."],
    shiny: ["밤엔 별이 반짝여서 좋아!", "별보다 네가 더 반짝여. 히히."],
    big: ["밤참 먹고 싶다…", "밤참 같이 먹을래? 조금만."],
    timid: ["바, 밤엔 좀 무서워…", "네가 있으니까 밤도 괜찮아."],
    easy: ["밤이네~ 하암, 졸리다.", "오늘 하루도 고마웠어~"],
  },
};

// 전화 받을 때 첫마디 · 헤어질 때 · 대꾸에 대한 대답(좋아하는 쪽 like, 다른 쪽 ok)
export const CALL_HELLO = { sea: "여보세요? 응, 나야! 파도 소리 들려?", night: "…여보세요. 응, 나야.", craft: "여보세요? 망치 잠깐 내려놓을게.", green: "여보세요? 아, 너구나.",
  shiny: "여보세요! 전화 왔다, 반짝!", big: "여보세요? 우물우물… 아, 미안!", timid: "여, 여보세요…? 아, 너구나…", easy: "여보세요~ 응, 나야~" };
export const BYE = { sea: "또 와! 파도랑 기다릴게.", night: "…또 봐. 밤에 와도 돼.", craft: "또 와. 뭐 만들어 놓을게.", green: "또 봐. 꽃에 물 주고 올게.",
  shiny: "또 봐! 반짝!", big: "또 와! 간식 남겨 둘게.", timid: "또… 와 줄 거지?", easy: "또 봐~ 천천히 가." };
/** 성향마다 더 반가워하는 대꾸: warm 맞장구 · play 장난 */
export const LIKES_REPLY = { sea: "play", night: "warm", craft: "warm", green: "warm", shiny: "play", big: "play", timid: "warm", easy: "play" };
export const REPLY = {
  sea: { like: "히히, 진짜야! 너 재밌다.", ok: "응, 들어 줘서 고마워." },
  night: { like: "…고마워. 이런 얘기 잘 안 하는데.", ok: "…장난이야? 흥, 조금 웃겼어." },
  craft: { like: "그치? 너 보는 눈 있다.", ok: "에이, 진짜라니까. 다음에 보여 줄게." },
  green: { like: "응… 너랑 얘기하면 마음이 포근해.", ok: "히, 장난꾸러기." },
  shiny: { like: "그치그치! 너도 신나지?", ok: "고마워! 근데 너 좀 진지하다?" },
  big: { like: "히히, 진짜야. 너도 배고프지?", ok: "응… 들어 줘서 고마워." },
  timid: { like: "고, 고마워… 들어 줘서.", ok: "자, 장난치지 마… 히." },
  easy: { like: "하하, 너 웃기다~", ok: "응~ 고마워~" },
};
export const CHOICE = {
  warm: { icon: "😊", label: "응응, 더 얘기해 줘" },
  play: { icon: "😄", label: "에이, 정말?" },
  clue: { icon: "🎁", label: "좋아하는 거 있어?" },
  rumor: { icon: "👂", label: "요즘 마을 소식 있어?" },
  bye: { icon: "👋", label: "또 봐" },
};
// 취향 단서 대답(성향 말투 앞말 + 갈래 이름)
const CLUE_LEAD = { sea: "있잖아, ", night: "…음, ", craft: "음, ", green: "응… ", shiny: "있지있지, ", big: "음… ", timid: "그, 그게… ", easy: "음~ " };
export const CLUE_SAY = { 2: "나 {cat:을} 정말 좋아해.", 1: "{cat:은} 그냥 그래. 싫지도 좋지도 않아.", 0: "{cat:은} 좀 별로야. 미안." };
export const CLUE_KNOWN = "내가 좋아하는 거? 이제 너도 다 알잖아. 히히.";

// ---- 글 채우기: {key} 또는 {key:조사}(받침에 맞춰: 이 · 은 · 을 · 이랑 · 에 · 에서도 · 한테 · 과)
const TK_JOSA = { 이: ["이", "가"], 은: ["은", "는"], 을: ["을", "를"], 이랑: ["이랑", "랑"], 과: ["과", "와"], 에: ["에", "에"], 에서도: ["에서도", "에서도"], 한테: ["한테", "한테"], 이야: ["이야", "야"] };
const TOKEN = /\{(\w+)(?::([가-힣]+))?\}/g;
/** 이 글에 쓰인 값 이름들 */
export const tokensOf = s => [...String(s).matchAll(TOKEN)].map(m => m[1]);
/** 값이 모두 있으면 채운 글, 하나라도 없으면 null */
export function fill(s, v) {
  let ok = true;
  const out = String(s).replace(TOKEN, (_, k, j) => { const x = v?.[k]; if (x == null || x === "") { ok = false; return ""; } const p = TK_JOSA[j]; return p ? josa(String(x), p[0], p[1]) : j ? String(x) + j : String(x); });
  return ok ? out : null;
}
/** 고르기 차례(월드 난수 없음): 날짜 + 갈매미 + 몇 번째 이야기 */
export const pickIdx = (n, ...seed) => (n > 0 ? hashText(seed.join("|")) % n : 0);

// ---- 지금 상황
const WORK_STATES = { Chop: "벌목", Mine: "채광", Fish: "낚시", Build: "공사", Trade: "장사", Farm: "밭일", Water: "물주기", Improve: "마당 고르기" };
/** 지금 하는 일 이름(일하는 중이 아니면 null) */
export const talkDoing = u => WORK_STATES[u?.state] || null;
/** 대화에 쓰는 실제 값들. now = { hour, isNight } 없으면 월드 값. mode: "face" | "call" | "room" | "peek" */
export function talkCtx(w, u, { mode = "face", day = "" } = {}) {
  const units = w?.units || [], voice = voiceOf(u), stage = bondStage(u?.bond);
  const bf = bestieOf(u, units), fav = favorite(u), wish = (w?.wishes || []).find(x => x.unitId === u?.unitId), wd = wish && WISH_BY_ID[wish.id];
  const home = u?.home != null && w?.buildings?.get?.(u.home), inB = u?.insideBuildingId != null && w?.buildings?.get?.(u.insideBuildingId);
  const wk = w?.weather?.kind, wet = wk === "rain" || wk === "storm" || wk === "snow", fest = w?.festival ? festivalOf(w.festival.id)?.def?.name || null : null;
  const hour = Number.isFinite(w?.hour) ? w.hour : null, night = w?.isNight === true, morning = !night && hour != null && hour >= 5 && hour < 10;
  return {
    name: u?.name || "", voice, stage, day, mode, call: mode === "call",
    job: JOBS[u?.job]?.name || null, jobIcon: JOBS[u?.job]?.icon || "🐦", friend: bf?.name || null, fav: fav ? ACTIVITY_NAME[fav] || null : null,
    home: home ? BUILDINGS[home.defId]?.name || null : null, inside: inB ? BUILDINGS[inB.defId]?.name || null : null,
    wish: wd ? wishText(wd, w, u, wish) : null, weather: wet ? WEATHER[wk]?.name || null : null, fest,
    sick: u?.sick ? SICK[u.sick.kind]?.name || "감기" : null, doing: talkDoing(u), night, morning, asleep: isAsleep(u),
  };
}
/** 지금 상황 하나(앞선 것이 먼저): 아픔 → 축제 → 비와 눈 → 일하는 중 → 밤 → 아침 → 없음 */
export function situationOf(c) {
  if (c.sick) return "sick"; if (c.fest) return "fest"; if (c.weather) return "rain"; if (c.doing) return "work"; if (c.night) return "night"; if (c.morning) return "morning";
  return null;
}
/** 기본 말 하나(값이 없는 줄은 건너뜀) */
export function stageLine(c, n = 0) {
  const list = STAGE_LINES[c.voice]?.[c.stage] || STAGE_LINES.easy[0];
  const ok = list.map(s => fill(s, c)).filter(Boolean);
  return ok[pickIdx(ok.length, c.day, c.name, "st", n)] || ok[0];
}
/** 상황 말(없으면 null) */
export function situationLine(c, sit = situationOf(c)) {
  const pair = sit && SIT_LINES[sit]?.[c.voice]; if (!pair) return null;
  return fill(pair[c.stage >= 2 ? 1 : 0], c);
}
/** 여는 말 줄들: [{ t, nar? }]. 자는 중이면 잠꼬대와 설명만(고르기 없음) */
export function openLines(c, n = 0) {
  if (c.asleep) return c.call ? [{ t: "뚜르르… 뚜르르…", nar: true }, { t: `${josa(c.name, "이", "가")} 자고 있어서 받지 않아요. 깨면 볼 수 있게 메시지를 남겼어요`, nar: true }]
    : [{ t: "쿨쿨… zZ" }, { t: `${josa(c.name, "은", "는")} 자고 있어요. 깨면 다시 말 걸어 봐요`, nar: true }];
  const out = [];
  if (c.call) { out.push({ t: CALL_HELLO[c.voice] }); if (c.inside) out.push({ t: `나 지금 ${josa(c.inside, "에", "에")} 있어.` }); }
  const sit = situationLine(c); if (sit) out.push({ t: sit });
  out.push({ t: stageLine(c, n) });
  if (c.wish && pickIdx(2, c.day, c.name, "wish", n) === 0) out.push({ t: `그리고 있잖아… ${c.wish}` });
  return out;
}

// ---- 하루 표시(u.talk = { d: 날짜 열쇠, b: 정 받음, c: 취향 단서, r: 소문, n: 오늘 이야기 수 }): 작은 값만 저장
export const talkDay = (u, day) => (u?.talk?.d === day ? u.talk : { d: day, b: 0, c: 0, r: 0, n: 0 });
/** 저장에서 읽기(예전 저장엔 없음 → null) */
export function talkFromSave(s) {
  if (!s || typeof s !== "object" || typeof s.d !== "string") return null;
  return { d: s.d.slice(0, 16), b: s.b ? 1 : 0, c: s.c ? 1 : 0, r: s.r ? 1 : 0, n: Math.max(0, Math.min(99, s.n | 0)) };
}

/** 지금 보여 줄 고르기(2~4개). picked = 이번 이야기에서 이미 고른 것들(Set) */
export function choicesFor(c, f, picked = new Set(), { clue = true, rumor = true } = {}) {
  if (c.asleep) return [];
  const out = [];
  if (!picked.has("bond")) out.push("warm", "play");
  if (clue && !f.c && !picked.has("clue")) out.push("clue");
  if (rumor && !f.r && !picked.has("rumor")) out.push("rumor");
  if (picked.size) out.push("bye");
  return out.slice(0, 4).map(id => ({ id, ...CHOICE[id] }));
}
/** 대꾸 대답: kind = "warm" | "play" · liked = 이 성향이 더 좋아하는 쪽 */
export function replyLine(c, kind) { const liked = LIKES_REPLY[c.voice] === kind; return { liked, t: REPLY[c.voice][liked ? "like" : "ok"] }; }

// ---- 🎁 취향 단서: 아직 모르는 갈래 중 좋아하는 것 → 꺼리는 것 → 보통 차례로 하나. 진짜 반응(giftTier)
const CAT_ITEM = {}; for (const i of ITEMS) { const d = giftDef(i.id); if (d?.cat && d.cat !== "best" && d.cat !== "warm" && !CAT_ITEM[d.cat]) CAT_ITEM[d.cat] = i.id; }
export const CLUE_CATS = Object.keys(GIFT_CAT_NAME).filter(k => k !== "best" && k !== "warm");
/** 단서 고르기: { cat, tier, name } 또는 null(다 앎). 갈래의 진짜 반응은 그 갈래 물건 하나로 잼 */
export function pickClue(u) {
  const tierOf = cat => { const id = CAT_ITEM[cat]; return id ? giftTier(u, id) : 1; };
  const all = bondReached(u) >= 1, unknown = CLUE_CATS.filter(k => !all && ![0, 1, 2].includes(u?.taste?.[k]));
  for (const want of [2, 0, 1]) { const k = unknown.find(x => tierOf(x) === want); if (k) return { cat: k, tier: want, name: GIFT_CAT_NAME[k] }; }
  return null;
}
export const clueLine = (c, clue) => (clue ? CLUE_LEAD[c.voice] + fill(CLUE_SAY[clue.tier], { cat: clue.name }) : CLUE_KNOWN);

// ---- 👂 마을 소식: 다른 갈매미나 마을의 진짜 일 하나. [{ t, key }]
export function rumorFacts(w, u) {
  const out = [], others = (w?.units || []).filter(o => o !== u);
  for (const o of others) if (o.sick) out.push({ key: `sick:${o.unitId}`, t: `${josa(o.name, "이", "가")} ${SICK[o.sick.kind]?.name || "감기"}에 걸렸대. 따뜻하게 해 주면 좋겠어.` });
  const pairs = new Set();
  for (const o of others) { const b = bestieOf(o, w.units); if (b && b !== u) { const k = [o.unitId, b.unitId].sort().join("+"); if (!pairs.has(k)) { pairs.add(k); out.push({ key: `pair:${k}`, t: `${josa(o.name, "이랑", "랑")} ${josa(b.name, "이", "가")} 요즘 단짝이래.` }); } } }
  for (const x of w?.wishes || []) { const o = others.find(g => g.unitId === x.unitId), d = WISH_BY_ID[x.id]; if (o && d) out.push({ key: `wish:${o.unitId}`, t: `${josa(o.name, "이", "가")} 그러는데, ${wishText(d, w, o, x)}` }); }
  for (const o of others) if (bondStage(o.bond) >= 2) out.push({ key: `bond:${o.unitId}`, t: `${josa(o.name, "이", "가")} 네 얘기를 자주 해. 너를 좋아하나 봐.` });
  for (const o of others) { const f = favorite(o); if (f && ACTIVITY_NAME[f]) out.push({ key: `fav:${o.unitId}`, t: `${josa(o.name, "은", "는")} 요즘 ${josa(ACTIVITY_NAME[f], "에", "에")} 푹 빠졌대.` }); }
  for (const b of w?.buildings?.values?.() || []) if (w.isDone && !w.isDone(b) && BUILDINGS[b.defId]?.name) { out.push({ key: `site:${b.id}`, t: `${BUILDINGS[b.defId].name} 공사가 한창이래. 곧 다 지을 것 같아.` }); }
  for (const g of w?.guests || []) if (g?.name) out.push({ key: `guest:${g.name}`, t: `손님 ${josa(g.name, "이", "가")} 마을에 와 있대. 인사해 봐.` });
  const mine = bestieOf(u, w?.units || []); if (mine) out.push({ key: `me:${mine.unitId}`, t: `나 요즘 ${josa(mine.name, "이랑", "랑")} 제일 친해.` });
  return out;
}
/** 소문 하나(없으면 null) */
export function pickRumor(w, u, day = "") { const f = rumorFacts(w, u); return f.length ? f[pickIdx(f.length, day, u?.unitId, "rumor")] : null; }
export const RUMOR_NONE = "음… 오늘은 조용하네. 별일 없대.";
