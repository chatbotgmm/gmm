// 💬 이야기(개편 R11, 설계 3-10 비주얼 노벨 대화): 갈매미와 마주 보고 나누는 짧은 대화의 글과 규칙. 순수 함수만(DOM·카메라·월드 난수 없음 → tests/talk.test.js).
//  · 대화 한 번 = 이야깃거리 하나(TOPICS): 여는 말 → 그 말에 맞는 대꾸 둘(맞장구 😊 · 장난 😄) → 고른 대꾸에 답하는 말(같은 이야깃거리) → 마무리 한마디
//    이야깃거리 = 아픔 · 축제 · 비와 눈 · 일하는 중 · 밤 · 아침 · 소원 · 단짝 · 집 · 직업 · 좋아하게 된 일 · 정 단계 마음 · 성향 이야기. 성향(8, evolve.js DISPS)마다 말투가 다름
//  · 말에 들어가는 것은 모두 지금 실제 값: 직업, 지금 하는 일, 날씨, 축제 이름, 아픈 병 이름, 단짝 이름, 그 갈매미의 소원 글, 집 이름, 좋아하게 된 일.
//    값이 하나라도 없으면 그 이야깃거리는 고르지 않음
//  · 고르기: 맞장구 · 장난(성향마다 더 좋아하는 쪽이 있음) → 정 +0.5 또는 +0.25, 갈매미마다 하루(실제 날짜, World.petKey) 한 번. 그 뒤로는 말만.
//    🎁 좋아하는 거 = 진짜 취향 하나(giftTier, 알게 된 취향 u.taste에 적음) · 👂 마을 소식 = 다른 갈매미나 마을의 진짜 일 하나. 둘 다 하루 한 번, 이어 주는 말로 시작
//  · 고르기 차례는 월드 난수를 쓰지 않음(날짜 + 갈매미 + 오늘 몇 번째 이야기 해시) → 마을 살림·famesim과 무관
//  · 대본이 여러 개(data/talkLines): 같은 갈매미의 최근 40번 대본은 다시 안 씀(다 썼으면 가장 오래전 것), 오늘 다른 갈매미가 쓴 대본은 뒤로, 이야깃거리는 최근 2번을 피함(planTalk)
//  · 플레이어 글: 가운뎃점과 괄호를 쓰지 않음. 짧고 쉬운 말
import { JOBS, ITEMS } from "../data/catalog.js";
import { josa } from "../util.js";
import { hashText } from "./daily.js";
import { bondStage, bondReached, giftDef, giftTier, GIFT_CAT_NAME } from "./bond.js";
import { formOf, FORM_DISP, DISPS } from "./evolve.js";
import { WISH_BY_ID, wishText } from "./wishes.js";
import { festivalOf } from "./festival.js";
import { SICK, WORK_KINDS } from "./health.js";
import { WEATHER } from "./season.js";
import { bestieOf, favorite, ACTIVITY_NAME } from "../units/mind.js";
import { isAsleep } from "./dreams.js";
import { BUILDINGS } from "../data/catalog.js";
import { worryText } from "./leaving.js";
import { VOICE_LINES } from "../data/talkLines/index.js";

export const TALK_BOND_LIKED = 0.5, TALK_BOND = 0.25;    // 하루 한 번: 그 갈매미가 좋아하는 대꾸 +0.5, 다른 대꾸 +0.25(쓰다듬기 한 번 = 0.5)
export const TALK_FUN = 3;                                // 이야기하면 재미가 조금
export const TYPE_MS = 32;                                // 한 글자씩 나오는 빠르기(화면)

/** 이 갈매미의 목소리(성향 8가지 중 하나): 숨은 성향 → 변신한 모습의 성향 → 느긋 */
export const voiceOf = u => (DISPS.includes(u?.disp) ? u.disp : FORM_DISP[formOf(u)] || "easy");

// ---- 이야깃거리. 대사는 성향마다 파일 하나(data/talkLines/<성향>.js, 쓰는 법은 그 머리말과 validateTalkData).
//  한 대본 = [여는 말, 😊 대꾸, 😄 대꾸, 😊에 답하는 말, 😄에 답하는 말, 마무리, 언제?]. 이야깃거리 × 성향마다 대본 여러 개(bond는 정 단계마다 여러 개)
//  · 여는 말과 답하는 말의 | 는 한 박자 쉬고 이어지는 다음 말(두 줄까지)
//  · 7번째 칸(언제, 빼도 됨): 빈칸으로 나눈 조건이 모두 맞을 때만 나옴(WHEN_TAGS, 앞에 ! 를 붙이면 반대)
//  {job} 직업 · {doing} 지금 하는 일 · {weather} 비 폭풍 눈 · {fest} 축제 이름 · {sick} 병 이름 · {friend} 단짝 · {home} 집 이름 · {wish} 소원 글 · {fav} 좋아하게 된 일 · {inside} 지금 있는 건물
//  {key:조사}는 받침에 맞춰(이 · 은 · 을 · 이랑 · 과 · 에 · 에서도 · 한테 · 이야). 값이 없으면 그 대본은 안 나옴
export const TOPICS = ["sick", "fest", "weather", "work", "night", "morning", "wish", "friend", "home", "job", "fav", "bond", "self"];
/** 이야깃거리에 꼭 있어야 하는 지금 상태(talkCtx 값) */
export const TOPIC_NEED = { leave: "leave", sick: "sick", fest: "fest", weather: "weather", work: "doing", night: "night", morning: "morning", wish: "wish", friend: "friend", home: "home", job: "job", fav: "fav" };
/** 지금 일어나는 일이라 먼저 꺼내는 이야깃거리(앞이 먼저) */
export const TOPIC_NOW = ["sick", "fest", "weather", "work", "night", "morning"];
export const TOPIC_NAME = { leave: "떠날 마음", sick: "아픔", fest: "축제", weather: "날씨", work: "일하는 중", night: "밤", morning: "아침", wish: "소원", friend: "단짝", home: "집", job: "직업", fav: "좋아하는 일", bond: "정", self: "성향" };
/** 대본에 쓸 수 있는 값 이름들 */
export const TALK_TOKENS = ["job", "doing", "weather", "fest", "sick", "friend", "home", "wish", "fav", "inside"];
const WET_KIND = { 비: "rain", 폭풍: "storm", 눈: "snow" };
/** 대본 7번째 칸(언제)에 쓰는 조건. job:<직업 id>(job:fisher) · fav:<활동 id>(fav:swim)도 됨. favwork = 좋아하게 된 일이 일(벌목·낚시…)임 */
export const WHEN_TAGS = {
  day: c => !c.night, night: c => !!c.night, morning: c => !!c.morning,
  clear: c => !c.weather, wet: c => !!c.weather,
  rain: c => (c.wk || WET_KIND[c.weather]) === "rain", storm: c => (c.wk || WET_KIND[c.weather]) === "storm", snow: c => (c.wk || WET_KIND[c.weather]) === "snow",
  out: c => !c.inside, in: c => !!c.inside, athome: c => !!c.atHome,
  face: c => !c.call, call: c => !!c.call,
  fest: c => !!c.fest, sick: c => !!c.sick, work: c => !!c.doing, favwork: c => WORK_KINDS.has(c.favId),
  tooljob: c => !!JOBS[c.jobId]?.skill && c.jobId !== "merchant",   // 연장을 쓰는 일꾼 직업(당번 직업 바리스타·의사 같은 것과 옛 상인은 아님)
};
const whenOne = (c, tag) => { const neg = tag[0] === "!", t = neg ? tag.slice(1) : tag;
  const ok = t.startsWith("job:") ? c.jobId === t.slice(4) : t.startsWith("fav:") ? c.favId === t.slice(4) : WHEN_TAGS[t] ? WHEN_TAGS[t](c) : false; return neg ? !ok : ok; };
/** 「언제」 조건이 지금 다 맞나(없으면 늘 맞음) */
export const whenOk = (c, when) => !when || String(when).split(/\s+/).filter(Boolean).every(t => whenOne(c, t));
export const whenTagKnown = tag => { const t = tag[0] === "!" ? tag.slice(1) : tag; return !!WHEN_TAGS[t] || (t.startsWith("job:") && !!JOBS[t.slice(4)]) || (t.startsWith("fav:") && !!ACTIVITY_NAME[t.slice(4)]); };

/** TOPIC_LINES[이야깃거리][성향] = 대본 여러 개(bond는 [하트 0, 1, 2, 3] 단계마다 대본 여러 개) */
export const TOPIC_LINES = Object.fromEntries(TOPICS.map(tp => [tp, Object.fromEntries(Object.entries(VOICE_LINES).map(([v, d]) => [v, d.TOPIC?.[tp] || []]))]));
// 🧳 떠날 마음(world/leaving.js): 성향과 상관없는 대본 몇 개(모든 성향이 느긋 칸을 같이 씀). TOPICS 밖이라 성향마다 채울 필요 없음 — 떠날까 고민 중일 때 그날 첫 이야기로 먼저 꺼냄(pickTopic)
export const LEAVE_LINES = [
  ["요즘 자꾸 생각이 많아…|여기 계속 있어도 될까 싶어서.", "네가 있어서 좋아", "어디 가려고?", "정말? …그 말 들으니까 조금 마음이 놓여.", "아직 몰라… 그냥 마음이 좀 복잡해.", "조금만 더 지켜봐 줄래?"],
  ["있잖아… 나 요즘 좀 지쳤어.|이 섬이 나랑 맞는지 모르겠어.", "천천히 맞춰 가자", "기운 내, 같이 있자", "응… 천천히라면 해 볼 수 있을 것 같아.", "헤헤… 같이 있자는 말, 좋다.", "고마워. 오늘은 조금 덜 쓸쓸해."],
  ["바다 건너 다른 섬은 어떨까 가끔 생각해.|여기가 싫은 건 아닌데…", "여기 있어 줘", "가끔은 상상도 하지", "…그렇게 말해 주니까 좀 더 있고 싶어져.", "그치? 상상만이야… 아직은.", "조금 더 지내 보면서 생각해 볼게."],
];
TOPIC_LINES.leave = { easy: LEAVE_LINES };
/** 한마디들(성향마다 여러 개): hello 전화 받는 첫마디 · bye 헤어질 때 · back 하던 얘기로 돌아오는 말 · clue 🎁 이어 주는 말 · rumor 👂 이어 주는 말. 글 또는 [글, 언제] */
export const SAY_KINDS = ["hello", "bye", "back", "clue", "rumor"];
export const SAY_LINES = Object.fromEntries(Object.entries(VOICE_LINES).map(([v, d]) => [v, d.SAY || {}]));
const sayText = e => (Array.isArray(e) ? e[0] : e);
const sayFirst = kind => Object.fromEntries(Object.entries(SAY_LINES).map(([v, s]) => [v, sayText(s[kind]?.[0])]));
// 성향마다 첫 번째 한마디(예전 이름 그대로 — 화면은 sayLine으로 여러 개 중 고름)
export const CALL_HELLO = sayFirst("hello"), BYE = sayFirst("bye"), BACK = sayFirst("back"), CLUE_BRIDGE = sayFirst("clue"), RUMOR_BRIDGE = sayFirst("rumor");
/** 성향마다 더 반가워하는 대꾸: warm 맞장구 · play 장난 */
export const LIKES_REPLY = { sea: "play", night: "warm", craft: "warm", green: "warm", shiny: "play", big: "play", timid: "warm", easy: "play" };
/** 고르기 단추. warm·play 글은 대본마다(TOPIC_LINES), 나머지는 늘 같음 */
export const CHOICE = {
  warm: { icon: "😊" },
  play: { icon: "😄" },
  clue: { icon: "🎁", label: "좋아하는 거 있어?" },
  rumor: { icon: "👂", label: "요즘 마을 소식 있어?" },
  bye: { icon: "👋", label: "또 봐" },
};
export const CLUE_SAY = { 2: "나 {cat:을} 정말 좋아해.", 1: "딱 떠오르는 건 없네. {cat:은} 좋지도 싫지도 않아.", 0: "좋아하는 건 잘 모르겠고… {cat:은} 좀 별로야. 이건 알아 둬." };
export const CLUE_KNOWN = "좋아하는 거? 이제 너도 다 알잖아. 히히.";
export const RUMOR_NONE = "마을 소식? 음… 오늘은 조용하네. 별일 없대.";

// ---- 글 채우기: {key} 또는 {key:조사}(받침에 맞춰: 이 · 은 · 을 · 이랑 · 에 · 에서도 · 한테 · 과 · 이야)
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
const tkMix = h => { h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b); h ^= h >>> 16; return h >>> 0; };   // 해시 낮은 자리가 글자 홀짝만 따라가지 않게 섞음
export const pickIdx = (n, ...seed) => (n > 0 ? tkMix(hashText(seed.join("|"))) % n : 0);

// ---- 지금 상황
const WORK_STATES = { Chop: "벌목", Mine: "채광", Fish: "낚시", Build: "공사", Trade: "장사", Farm: "밭일", Water: "물주기", Improve: "마당 고르기" };
/** 지금 하는 일 이름(일하는 중이 아니면 null) */
export const talkDoing = u => WORK_STATES[u?.state] || null;
/** 소원 글 끝에 마침표(이미 ! ? … . 로 끝나면 그대로) */
const tkEndPunct = s => (s && !/[.!?…~]$/.test(s) ? `${s}.` : s);
/** 대화에 쓰는 실제 값들. mode: "face" | "call" | "room" | "peek" */
export function talkCtx(w, u, { mode = "face", day = "" } = {}) {
  const units = w?.units || [], voice = voiceOf(u), stage = bondStage(u?.bond);
  const bf = bestieOf(u, units), fav = favorite(u), wish = (w?.wishes || []).find(x => x.unitId === u?.unitId), wd = wish && WISH_BY_ID[wish.id];
  const home = u?.home != null && w?.buildings?.get?.(u.home), inB = u?.insideBuildingId != null && w?.buildings?.get?.(u.insideBuildingId);
  const wk = w?.weather?.kind, wet = wk === "rain" || wk === "storm" || wk === "snow", fest = w?.festival ? festivalOf(w.festival.id)?.def?.name || null : null;
  const hour = Number.isFinite(w?.hour) ? w.hour : null, night = w?.isNight === true, morning = !night && hour != null && hour >= 5 && hour < 10;
  return {
    id: u?.unitId ?? u?.name ?? "", name: u?.name || "", voice, stage, day, mode, call: mode === "call", wk: wet ? wk : null, atHome: !!inB && u?.insideBuildingId === u?.home,
    jobId: JOBS[u?.job] ? u.job : null, job: JOBS[u?.job]?.name || null, jobIcon: JOBS[u?.job]?.icon || "🐦", friend: bf?.name || null, fav: fav ? ACTIVITY_NAME[fav] || null : null, favId: fav && ACTIVITY_NAME[fav] ? fav : null,
    home: home ? BUILDINGS[home.defId]?.name || null : null, inside: inB ? BUILDINGS[inB.defId]?.name || null : null,
    wish: wd ? tkEndPunct(wishText(wd, w, u, wish)) || null : null, weather: wet ? WEATHER[wk]?.name || null : null, fest,
    sick: u?.sick ? SICK[u.sick.kind]?.name || "감기" : null, doing: talkDoing(u), night, morning, asleep: isAsleep(u), leave: u?.lv?.warn ? worryText(u.lv.warn) : null,
  };
}
/** 지금 일어나는 일 하나(앞선 것이 먼저): 아픔 → 축제 → 비와 눈 → 일하는 중 → 밤 → 아침 → 없음 */
export function situationOf(c) { return TOPIC_NOW.find(t => c[TOPIC_NEED[t]]) || null; }

/** 이 이야깃거리의 날 대본들(이 성향, 정 단계). 없는 성향은 느긋으로 */
export const rawScripts = (topic, voice, stage = 0) => { const t = TOPIC_LINES[topic], v = t?.[voice]?.length ? t[voice] : t?.easy; return (topic === "bond" ? v?.[Math.max(0, Math.min(3, stage | 0))] : v) || []; };
/** 첫 번째 대본(예전 rawTopic) */
export const rawTopic = (topic, voice, stage = 0) => rawScripts(topic, voice, stage)[0];
const tkSplit = s => s.split("|").map(x => x.trim()).filter(Boolean);
/** 대본 하나를 지금 값으로 채움(값이 없거나 「언제」가 안 맞으면 null) */
function fillScript(c, raw) {
  if (!raw || !whenOk(c, raw[6])) return null;
  const f = raw.slice(0, 6).map(s => fill(s, c)); if (f.some(s => s == null)) return null;
  return { open: tkSplit(f[0]), warm: f[1], play: f[2], W: tkSplit(f[3]), P: tkSplit(f[4]), end: f[5] };
}
/** 지금 쓸 수 있는 대본들: [{ i: 몇 번째 대본, L }] */
export function scriptsFor(c, topic) {
  const need = TOPIC_NEED[topic]; if (need && !c[need]) return [];
  const out = []; rawScripts(topic, c.voice, c.stage).forEach((raw, i) => { const L = fillScript(c, raw); if (L) out.push({ i, L }); }); return out;
}
/** 이 이야깃거리를 지금 값으로 채운 것: { topic, v: 대본 번호, open: [글], warm, play, W: [글], P: [글], end } 또는 null(쓸 대본이 없음).
 *  v = 고른 대본 번호(없으면 c.vi[topic], 그것도 없으면 쓸 수 있는 첫 대본) */
export function topicLines(c, topic, v = c?.vi?.[topic]) {
  const all = scriptsFor(c, topic); if (!all.length) return null;
  const s = all.find(x => x.i === v) || all[0]; return { topic, v: s.i, ...s.L };
}
/** 지금 꺼낼 수 있는 이야깃거리들 */
export const topicsFor = c => TOPICS.filter(t => scriptsFor(c, t).length);
/** 고른 이야깃거리를 실제로 쓸 것으로(쓸 대본이 없으면 성향 → 정 단계 이야기) */
const realTopic = (c, topic) => [topic, "self", "bond"].find(t => scriptsFor(c, t).length) || "bond";
const tkFallback = (c, topic) => topicLines(c, realTopic(c, topic));
/** 대본 열쇠(최근 쓴 대본 기억용): 성향.이야깃거리[정 단계].번호 */
export const scriptKey = (c, topic, i) => `${c.voice}.${topic}${topic === "bond" ? Math.max(0, Math.min(3, c.stage | 0)) : ""}.${i}`;
export const TALK_RECENT = 40, TALK_RECENT_TOPICS = 2, TALK_TODAY_MAX = 400;

/** 오늘 n번째 이야기의 이야깃거리(월드 난수 없음): 첫 이야기는 지금 일어나는 일이 먼저, 그 밖엔 날짜·갈매미·차례 해시.
 *  mem(이 갈매미의 기억 { s: 최근 대본 열쇠, t: 최근 이야깃거리 })이 있으면 최근 이야깃거리 둘을 피하고, 안 쓴 대본이 남은 이야깃거리를 먼저 */
export function pickTopic(c, n = 0, mem = null) {
  if (c.leave && n <= 1 && scriptsFor(c, "leave").length) return "leave";        // 🧳 떠날까 고민 중이면 그날 첫 이야기는 그 얘기
  let av = topicsFor(c); if (!av.length) return "self";
  const lastT = mem?.t || [], recent = mem?.s || [];
  const notLast = av.filter(t => !lastT.includes(t)); if (notLast.length) av = notLast;
  if (recent.length) { const fresh = av.filter(t => scriptsFor(c, t).some(x => !recent.includes(scriptKey(c, t, x.i)))); if (fresh.length) av = fresh; }
  const now = TOPIC_NOW.find(t => av.includes(t)), who = c.id ?? c.name;
  if (now && (n <= 1 || pickIdx(2, c.day, who, "now", n) === 0)) return now;
  return av[pickIdx(av.length, c.day, who, "tp", n)];
}
/** 이 이야깃거리에서 쓸 대본 번호(없으면 -1): 이 갈매미가 최근 TALK_RECENT번 안에 쓴 대본은 빼고(다 썼으면 가장 오래전 것),
 *  오늘 아무 갈매미도 안 쓴 대본을 먼저(today = 오늘 쓴 열쇠들). 나머지는 날짜·갈매미·차례 해시 */
export function pickScript(c, topic, n = 0, mem = null, today = null) {
  const E = scriptsFor(c, topic).map(x => x.i); if (!E.length) return -1;
  const key = i => scriptKey(c, topic, i), recent = mem?.s || [];
  let pool = E.filter(i => !recent.includes(key(i)));
  if (!pool.length) { const age = i => recent.indexOf(key(i)), old = Math.min(...E.map(age)); pool = E.filter(i => age(i) === old); }
  if (today?.length) { const fresh = pool.filter(i => !today.includes(key(i))); if (fresh.length) pool = fresh; }
  return pool[pickIdx(pool.length, c.day, c.id ?? c.name, topic, n, "v")];
}
/** 이 갈매미의 대화 기억(저장함: World 저장 tm): { s: 최근 대본 열쇠(오래된 것부터), t: 최근 이야깃거리 } */
export const talkMemOf = u => { if (!u) return { s: [], t: [] }; const m = u.talkMem; if (m && Array.isArray(m.s) && Array.isArray(m.t)) return m; return (u.talkMem = { s: [], t: [] }); };
/** 마을에서 오늘 쓴 대본 열쇠들(저장함: World 저장 talkToday). 날이 바뀌면 비움 */
export const talkTodayOf = (w, day = "") => { if (!w) return []; if (!w.talkToday || w.talkToday.d !== day) w.talkToday = { d: day, k: [] }; return w.talkToday.k; };
/** 저장용: 대본 열쇠 목록을 문자열만·최대 n개로(예전 저장엔 없음 → 빈 기억) */
const keyList = (a, n) => Array.isArray(a) ? a.filter(k => typeof k === "string" && k.length < 80).slice(-n) : [];
export const talkMemFromSave = j => j && typeof j === "object" ? { s: keyList(j.s, TALK_RECENT), t: keyList(j.t, TALK_RECENT_TOPICS) } : undefined;
export const talkTodayFromSave = j => j && typeof j === "object" && typeof j.d === "string" ? { d: j.d, k: keyList(j.k, TALK_TODAY_MAX) } : undefined;
/** 이야기 하나 시작: 이야깃거리와 대본을 고르고(c.vi에 적음) 기억에 남김. 돌려주는 값 = 실제 이야깃거리(화면이 대꾸·답하는 말에 그대로 넘김) */
export function planTalk(w, u, c, n = 0) {
  c.n = n; if (c.asleep) return pickTopic(c, n);
  const mem = talkMemOf(u), today = talkTodayOf(w, c.day), topic = realTopic(c, pickTopic(c, n, mem)), v = pickScript(c, topic, n, mem, today);
  c.vi = { [topic]: v };
  if (v >= 0) { const k = scriptKey(c, topic, v); mem.s = [...mem.s.filter(x => x !== k), k].slice(-TALK_RECENT); if (!today.includes(k)) { today.push(k); if (today.length > TALK_TODAY_MAX) today.shift(); } }
  mem.t = [...mem.t.filter(x => x !== topic), topic].slice(-TALK_RECENT_TOPICS);
  return topic;
}
/** 한마디(hello · bye · back · clue · rumor) 하나: 이 성향의 것 중 지금 맞는 것을 날짜·갈매미·차례로 고름(salt = 같은 이야기에서 두 번째면 다른 것) */
export function sayLine(c, kind, salt = 0) {
  const pool = (SAY_LINES[c.voice]?.[kind]?.length ? SAY_LINES[c.voice][kind] : SAY_LINES.easy[kind]) || [];
  const ok = pool.map(e => (Array.isArray(e) ? (whenOk(c, e[1]) ? fill(e[0], c) : null) : fill(e, c))).filter(Boolean);
  if (!ok.length) return sayText(pool[0]) || "";
  return ok[(pickIdx(ok.length, c.day, c.id ?? c.name, kind, c.n ?? 0) + salt) % ok.length];
}
export const byeLine = c => sayLine(c, "bye");
/** 여는 말 줄들: [{ t, nar?, tag }]. 자는 중이면 잠꼬대와 설명만(고르기 없음) */
export function openLines(c, n = 0, topic = pickTopic(c, n)) {
  if (c.asleep) return c.call ? [{ t: "뚜르르… 뚜르르…", nar: true }, { t: `${josa(c.name, "이", "가")} 자고 있어서 받지 않아요. 깨면 볼 수 있게 메시지를 남겼어요`, nar: true }]
    : [{ t: "쿨쿨… zZ" }, { t: `${josa(c.name, "은", "는")} 자고 있어요. 깨면 다시 말 걸어 봐요`, nar: true }];
  const out = [];
  if (c.call) { out.push({ t: sayLine(c, "hello"), tag: "call" }); if (c.inside) out.push({ t: `나 지금 ${josa(c.inside, "에", "에")} 있어.`, tag: "call" }); }
  const L = tkFallback(c, topic);
  for (const t of L.open) out.push({ t, tag: L.topic });
  return out;
}

// ---- 하루 표시(u.talk = { d: 날짜 열쇠, b: 정 받음, c: 취향 단서, r: 소문, n: 오늘 이야기 수 }): 작은 값만 저장
export const talkDay = (u, day) => (u?.talk?.d === day ? u.talk : { d: day, b: 0, c: 0, r: 0, n: 0 });
/** 저장에서 읽기(예전 저장엔 없음 → null) */
export function talkFromSave(s) {
  if (!s || typeof s !== "object" || typeof s.d !== "string") return null;
  return { d: s.d.slice(0, 16), b: s.b ? 1 : 0, c: s.c ? 1 : 0, r: s.r ? 1 : 0, n: Math.max(0, Math.min(99, s.n | 0)) };
}

/** 지금 보여 줄 고르기(2~4개). picked = 이번 이야기에서 이미 고른 것들(Set). topic = 이번 이야깃거리(대꾸 글이 여는 말에 맞게) */
export function choicesFor(c, f, picked = new Set(), { clue = true, rumor = true, topic = "self" } = {}) {
  if (c.asleep) return [];
  const out = [], L = tkFallback(c, topic);
  if (!picked.has("bond")) out.push({ id: "warm", icon: CHOICE.warm.icon, label: L.warm }, { id: "play", icon: CHOICE.play.icon, label: L.play });
  if (clue && !f.c && !picked.has("clue")) out.push({ id: "clue", ...CHOICE.clue });
  if (rumor && !f.r && !picked.has("rumor")) out.push({ id: "rumor", ...CHOICE.rumor });
  if (picked.size) out.push({ id: "bye", ...CHOICE.bye });
  return out.slice(0, 4).map(o => ({ ...o, tag: o.id === "warm" || o.id === "play" ? L.topic : o.id }));
}
/** 대꾸에 답하는 말: kind = "warm" | "play". { liked: 이 성향이 더 좋아하는 쪽, lines: [{ t, tag }] } — 답하는 말(한두 박자) + 마무리, 모두 같은 이야깃거리 */
export function replyLines(c, kind, topic = "self") {
  const L = tkFallback(c, topic), liked = LIKES_REPLY[c.voice] === kind;
  const body = kind === "play" ? L.P : L.W;
  return { liked, topic: L.topic, lines: [...body, L.end].map(t => ({ t, tag: L.topic })) };
}
/** 🎁·👂 뒤 아직 대꾸 전이면 하던 얘기로 돌아오는 말 */
export const backLine = (c, topic = "self", salt = 0) => ({ t: sayLine(c, "back", salt), tag: tkFallback(c, topic).topic });
/** 하던 얘기로 돌아오는 말 + 여는 말 끝줄을 한 번 더(고르기 단추가 바로 그 말에 답하게) */
export function backLines(c, topic = "self") { const L = tkFallback(c, topic); return [backLine(c, topic), { t: L.open[L.open.length - 1], tag: L.topic }]; }

// ---- 대사 검사(tests/talkdata.test.js): 새 대본을 넣으면 이 검사가 모두 통과해야 함. 돌려주는 값 = 문제 글 목록(없으면 [])
/** 길이 잴 때 채우는 보기 값 */
export const TALK_SAMPLE = { job: "낚시꾼", doing: "물주기", weather: "폭풍", fest: "봄꽃 축제", sick: "감기", friend: "구름빵", home: "작은 집", wish: "축제 하자!", fav: "산책", inside: "카페" };
/** 글자 수 한도(채운 뒤, 한 줄마다). 대꾸 단추는 12자 안쪽을 권하고 16자를 넘으면 안 됨 */
export const TALK_MAX = { open: 34, label: 16, labelSoft: 12, reply: 40, end: 34, say: 34 };
const TK_ANSWERY = /^(응|그치|맞아|고마워|아니|그래|좋아|진짜\?)/;   // 여는 말이 대답처럼 시작하면 안 됨
export function validateTalkData(data = VOICE_LINES) {
  const bad = [], len = s => [...s].length;
  const checkText = (where, s, max, { bar = false, lines = 1 } = {}) => {
    if (typeof s !== "string" || !s.trim()) { bad.push(`${where}: 빈 글`); return; }
    if (/[()·]/.test(s)) bad.push(`${where}: 가운뎃점이나 괄호 「${s}」`);
    const rest = s.replace(TOKEN, ""); if (/[{}]/.test(rest)) bad.push(`${where}: 자리표시 모양이 틀림 「${s}」`);
    for (const m of s.matchAll(TOKEN)) { if (!TALK_TOKENS.includes(m[1])) bad.push(`${where}: 모르는 값 {${m[1]}}`); if (m[2] && !TK_JOSA[m[2]]) bad.push(`${where}: 모르는 조사 {${m[1]}:${m[2]}}`); }
    if (!bar && s.includes("|")) bad.push(`${where}: 여기엔 | 를 못 씀 「${s}」`);
    const parts = s.split("|"); if (parts.length > lines) bad.push(`${where}: ${lines}줄까지 「${s}」`);
    if (parts.some(x => !x.trim())) bad.push(`${where}: | 앞뒤가 빔 「${s}」`);
    const f = fill(s, TALK_SAMPLE); if (f) for (const x of f.split("|")) if (len(x.trim()) > max) bad.push(`${where}: ${len(x.trim())}자 > ${max} 「${x.trim()}」`);
  };
  const checkWhen = (where, when) => { if (when == null) return; if (typeof when !== "string" || !when.trim()) { bad.push(`${where}: 언제 칸은 글이어야 함`); return; } for (const t of when.split(/\s+/).filter(Boolean)) if (!whenTagKnown(t)) bad.push(`${where}: 모르는 조건 ${t}`); };
  const checkScript = (where, r, opens) => {
    if (!Array.isArray(r) || (r.length !== 6 && r.length !== 7)) { bad.push(`${where}: 칸이 6개(또는 언제까지 7개)여야 함`); return; }
    checkText(`${where} 여는 말`, r[0], TALK_MAX.open, { bar: true, lines: 2 }); checkText(`${where} 😊 대꾸`, r[1], TALK_MAX.label); checkText(`${where} 😄 대꾸`, r[2], TALK_MAX.label);
    checkText(`${where} 😊 답`, r[3], TALK_MAX.reply, { bar: true, lines: 2 }); checkText(`${where} 😄 답`, r[4], TALK_MAX.reply, { bar: true, lines: 2 }); checkText(`${where} 마무리`, r[5], TALK_MAX.end);
    checkWhen(where, r[6]);
    if (typeof r[0] === "string" && TK_ANSWERY.test(r[0].trim())) bad.push(`${where}: 여는 말이 대답처럼 시작함 「${r[0]}」`);
    if (r[1] === r[2]) bad.push(`${where}: 대꾸 둘이 같음`); if (r[3] === r[4]) bad.push(`${where}: 답하는 말 둘이 같음`);
    if (typeof r[0] === "string") { if (opens.has(r[0])) bad.push(`${where}: 여는 말이 ${opens.get(r[0])}과 같음`); else opens.set(r[0], where); }
  };
  const plain = r => Array.isArray(r) && r[6] == null && r.slice(0, 6).every(s => typeof s === "string" && !tokensOf(s).length);
  for (const v of DISPS) {
    const d = data?.[v]; if (!d?.TOPIC || !d?.SAY) { bad.push(`${v}: TOPIC과 SAY가 있어야 함`); continue; }
    const opens = new Map();
    for (const k of Object.keys(d.TOPIC)) if (!TOPICS.includes(k)) bad.push(`${v}: 모르는 이야깃거리 ${k}`);
    for (const tp of TOPICS) {
      const list = d.TOPIC[tp];
      if (tp === "bond") {
        if (!Array.isArray(list) || list.length !== 4) { bad.push(`${v} bond: 정 단계 넷(하트 0~3)이어야 함`); continue; }
        list.forEach((st, k) => { if (!Array.isArray(st) || !st.length) { bad.push(`${v} bond ${k}: 대본이 없음`); return; } st.forEach((r, i) => checkScript(`${v} bond${k} #${i + 1}`, r, opens));
          if (!st.some(plain)) bad.push(`${v} bond ${k}: 값과 언제 없이 늘 쓸 수 있는 대본이 하나는 있어야 함(마지막 기댈 곳)`); });
      } else {
        if (!Array.isArray(list) || !list.length) { bad.push(`${v} ${tp}: 대본이 없음`); continue; }
        list.forEach((r, i) => checkScript(`${v} ${tp} #${i + 1}`, r, opens));
      }
    }
    for (const k of SAY_KINDS) {
      const list = d.SAY[k]; if (!Array.isArray(list) || !list.length) { bad.push(`${v} ${k}: 한마디가 없음`); continue; }
      list.forEach((e, i) => { const where = `${v} ${k} #${i + 1}`; if (Array.isArray(e)) { if (e.length !== 2) bad.push(`${where}: [글, 언제] 꼴이어야 함`); checkText(where, e[0], TALK_MAX.say); checkWhen(where, e[1]); } else checkText(where, e, TALK_MAX.say); });
      if (!list.some(e => typeof e === "string" && !tokensOf(e).length)) bad.push(`${v} ${k}: 값과 언제 없이 늘 쓸 수 있는 한마디가 하나는 있어야 함`);
      const texts = list.map(sayText); if (new Set(texts).size !== texts.length) bad.push(`${v} ${k}: 같은 한마디가 두 번`);
    }
  }
  return bad;
}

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
export const clueLine = (c, clue) => (clue ? fill(CLUE_SAY[clue.tier], { cat: clue.name }) : CLUE_KNOWN);
/** 🎁 대답 줄들: 이어 주는 말 → 진짜 취향(다 알면 한 줄로) */
export const clueLines = (c, clue) => (clue ? [{ t: sayLine(c, "clue"), tag: "clue" }, { t: clueLine(c, clue), tag: "clue" }] : [{ t: CLUE_KNOWN, tag: "clue" }]);

// ---- 👂 마을 소식: 다른 갈매미나 마을의 진짜 일 하나. [{ t, key }]
export function rumorFacts(w, u) {
  const out = [], others = (w?.units || []).filter(o => o !== u);
  for (const o of others) if (o.sick) out.push({ key: `sick:${o.unitId}`, t: o.sick.kind === "exhaust" ? `${josa(o.name, "이", "가")} 너무 무리하다 쓰러졌대. 푹 쉬어야 할 텐데.` : `${josa(o.name, "이", "가")} ${SICK[o.sick.kind]?.name || "감기"}에 걸렸대. 따뜻하게 해 주면 좋겠어.` });
  const pairs = new Set();
  for (const o of others) { const b = bestieOf(o, w.units); if (b && b !== u) { const k = [o.unitId, b.unitId].sort().join("+"); if (!pairs.has(k)) { pairs.add(k); out.push({ key: `pair:${k}`, t: `${josa(o.name, "이랑", "랑")} ${josa(b.name, "이", "가")} 요즘 단짝이래.` }); } } }
  for (const x of w?.wishes || []) { const o = others.find(g => g.unitId === x.unitId), d = WISH_BY_ID[x.id]; if (o && d) out.push({ key: `wish:${o.unitId}`, t: `${josa(o.name, "이", "가")} 요즘 자꾸 이런 말을 한대. "${wishText(d, w, o, x)}"` }); }
  for (const o of others) if (bondStage(o.bond) >= 2) out.push({ key: `bond:${o.unitId}`, t: `${josa(o.name, "이", "가")} 네 얘기를 자주 해. 너를 좋아하나 봐.` });
  for (const o of others) { const f = favorite(o); if (f && ACTIVITY_NAME[f]) out.push({ key: `fav:${o.unitId}`, t: `${josa(o.name, "은", "는")} 요즘 ${josa(ACTIVITY_NAME[f], "에", "에")} 푹 빠졌대.` }); }
  for (const b of w?.buildings?.values?.() || []) if (w.isDone && !w.isDone(b) && BUILDINGS[b.defId]?.name) { out.push({ key: `site:${b.id}`, t: `${BUILDINGS[b.defId].name} 공사가 한창이래. 다 지으면 같이 구경 가자.` }); }
  for (const g of w?.guests || []) if (g?.name) out.push({ key: `guest:${g.name}`, t: `손님 ${josa(g.name, "이", "가")} 마을에 와 있대. 인사해 봐.` });
  const mine = bestieOf(u, w?.units || []); if (mine) out.push({ key: `me:${mine.unitId}`, t: `나 요즘 ${josa(mine.name, "이랑", "랑")} 제일 친해.` });
  return out;
}
/** 소문 하나(없으면 null) */
export function pickRumor(w, u, day = "") { const f = rumorFacts(w, u); return f.length ? f[pickIdx(f.length, day, u?.unitId, "rumor")] : null; }
/** 👂 대답 줄들: 이어 주는 말 → 진짜 소식(없으면 조용하다는 한 줄) */
export const rumorLines = (c, fact) => (fact?.t ? [{ t: sayLine(c, "rumor"), tag: "rumor" }, { t: fact.t, tag: "rumor" }] : [{ t: RUMOR_NONE, tag: "rumor" }]);
