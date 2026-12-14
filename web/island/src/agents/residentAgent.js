// 🧠 주민 에이전트(ResidentAgent): 갈매미 위에 얹는 생각·기억·여론 값. 순수(DOM을 모름, 월드 난수를 안 씀 → 다른 시뮬 순서는 그대로).
//  · 데이터 모양(요청 명세 3): id · name · role(직업) · personality(성격 낱말) · stats { gold, satisfaction, energy } · memory_stream(최대 10, 중요도) · relationships(갈매미 + 플레이어)
//  · gold = u.coins, satisfaction = u.sat(roads.js가 2초마다 다시 셈), energy = u.needs.energy를 그대로 읽음(같은 값을 두 군데 들고 있지 않음)
//  · 갈매미마다 따로 가지는 것은 u.agent = { mem: 기억들, mood: 여론 몫, thought: 속마음, line: 마지막 대사, at: 마지막으로 생각한 마을 시각 }뿐
//  · mood(여론 몫)는 만족도에 「💬 마을 소문·여론」 항목으로 더해짐(roads.js). 2초마다 만족도를 처음부터 다시 세도 지워지지 않게
//  · 기억 한 줄: { key 같은 일인지 가리는 열쇠, topic 주제, text 글, imp 중요도 1~10, val 좋고 나쁨 −1~1, origin "SELF"(직접 겪음)|"RUMOR"(소문), hop 건너온 횟수, day 마을 날, from 들려준 갈매미 id }
import { JOBS } from "../data/catalog.js";
import { personaOf } from "../world/evolve.js";
import * as CH from "../units/chrono.js";
const AG_MEM_MAX = 10, AG_MEM_DAYS = 3;              // 기억 10개까지 · 마을 3일 지난 기억은 잊음
const AG_MOOD_MIN = -25, AG_MOOD_MAX = 15;            // 여론 몫(만족도에 더하는 값) 범위
const AG_MOOD_FADE = 6;                               // 마을 하루(600초)에 0 쪽으로 6씩 돌아옴(소문은 시간이 지나면 잊힘)
/** 소문 주제(요청 명세: TAX_POLICY · INTEREST_RATE · DIPLOMACY · FACILITY) + 말 걸기(PLAYER) · 수다(SOCIAL) · 항의(PROTEST) */
const AG_TOPICS = ["TAX_POLICY", "INTEREST_RATE", "DIPLOMACY", "FACILITY", "PLAYER", "SOCIAL", "PROTEST"];
export const AG_TOPIC_NAME = { TAX_POLICY: "세금", INTEREST_RATE: "금리", DIPLOMACY: "손님과 바깥 섬", FACILITY: "마을 시설", PLAYER: "갈매미맨", SOCIAL: "친구", PROTEST: "항의" };
/** 성향(evolve.js DISPS) → 성격 낱말 두 개 */
export const AG_DISP_WORDS = { sea: ["자유로운", "물가를 좋아하는"], night: ["차분한", "밤을 좋아하는"], craft: ["꼼꼼한", "손재주 좋은"], green: ["다정한", "풀꽃을 아끼는"],
  shiny: ["호기심 많은", "반짝이를 좋아하는"], big: ["너그러운", "먹보"], timid: ["소심한", "조심스러운"], easy: ["느긋한", "낙천적인"] };
const agClamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** 이 갈매미의 에이전트 값(없으면 빈 값으로 만듦) */
function agentOf(u) { return u.agent ||= { mem: [], mood: 0, thought: "", line: "", at: -1 }; }
/** 직업 이름(JOBS) — 대장장이·사서·경비원은 이 게임에 없어서 있는 직업 이름을 씀 */
export function agentRole(u) { return JOBS[u.job]?.name || "주민"; }
/** 성격 낱말: 성향 두 낱말 + 무리파·소심 같은 버릇 */
function agentPersonality(u) {
  const w = [...(AG_DISP_WORDS[u.disp] || ["평범한"])];
  if (CH.isOverworker?.(u)) w.push("일벌레");
  if (personaOf(u)?.loner && !w.includes("혼자가 편한")) w.push("혼자가 편한");
  return w;
}
/** 관계: 플레이어(갈매미맨)와의 정 u.bond(0~40) + 갈매미끼리 호감 u.friends(−5~10, 0은 뺌) */
function agentRelations(u, units = []) {
  const out = { player: Math.round((u.bond || 0) * 10) / 10 }, ids = new Set(units.map(o => String(o.unitId)));
  for (const [id, v] of Object.entries(u.friends || {})) if (v && ids.has(String(id))) out[id] = Math.round(v * 10) / 10;
  return out;
}
/** 기억 한 줄 → 바깥에 보여 줄 모양(명세 memory_stream) */
const agMemOut = m => ({ text: m.text, topic: m.topic, importance: m.imp, origin_type: m.origin, hop_count: m.hop, day: m.day });
/** 명세 3의 ResidentAgent 모양(읽기만: LLM 입력·디버그·화면에 씀) */
function agentView(world, u) {
  const a = agentOf(u);
  return { id: u.unitId, name: u.name, role: agentRole(u), personality: agentPersonality(u),
    stats: { gold: Math.floor(u.coins || 0), satisfaction: Math.round(u.sat ?? 50), energy: Math.round(u.needs?.energy ?? 100) },
    memory_stream: a.mem.map(agMemOut), relationships: agentRelations(u, world?.units || []) };
}
/** 중요도 높은 기억부터(같으면 최근 것부터) n개 */
function agTopMem(u, n = 5) { return [...agentOf(u).mem].sort((a, b) => b.imp - a.imp || b.day - a.day).slice(0, n); }
/** 이 열쇠의 기억을 아는가 */
const agKnows = (u, key) => agentOf(u).mem.some(m => m.key === key);
/** 기억 넣기: 같은 열쇠가 있으면 중요도만 큰 쪽으로. 오래된 날은 잊고, 10개가 넘으면 (중요도 − 지난 날) 가장 낮은 것부터 잊음. 넣었으면 true */
function agRemember(u, m, day) {
  const a = agentOf(u), had = a.mem.find(x => x.key === m.key);
  if (had) { had.imp = Math.max(had.imp, m.imp); return false; }
  a.mem.push({ key: String(m.key), topic: m.topic, text: String(m.text).slice(0, 60), imp: agClamp(Math.round(m.imp || 1), 1, 10), val: agClamp(+m.val || 0, -1, 1),
    origin: m.origin === "RUMOR" ? "RUMOR" : "SELF", hop: Math.max(0, m.hop | 0), day: m.day ?? day, from: m.from ?? null });
  for (let i = a.mem.length - 1; i >= 0; i--) if (a.mem[i].day <= day - AG_MEM_DAYS) a.mem.splice(i, 1);
  while (a.mem.length > AG_MEM_MAX) { let k = 0; const score = x => x.imp - (day - x.day) * 2;
    for (let i = 1; i < a.mem.length; i++) if (score(a.mem[i]) < score(a.mem[k])) k = i; a.mem.splice(k, 1); }
  return true;
}
/** 여론 몫에 더함(범위 안으로) → 실제로 바뀐 값 */
function agMoodAdd(u, d) { const a = agentOf(u), was = a.mood; a.mood = agClamp(was + (+d || 0), AG_MOOD_MIN, AG_MOOD_MAX); return a.mood - was; }
/** 여론 몫이 시간이 지나며 0 쪽으로(dt초) */
function agMoodFade(u, dt) { const a = u.agent; if (!a || !a.mood) return; const k = AG_MOOD_FADE / 600 * dt; a.mood = Math.abs(a.mood) <= k ? 0 : a.mood - Math.sign(a.mood) * k; }
/** 만족도 항목 값(roads.js): 정수, 0이면 항목 없음 */
const agMoodPart = u => Math.round(u.agent?.mood || 0);

// ---- 저장: 갈매미마다 기억(짧은 배열)과 여론 몫. 생각·대사는 저장하지 않음(다음에 다시 생각함)
const agMemToSave = m => [m.key, m.topic, m.text, m.imp, Math.round(m.val * 100) / 100, m.origin === "RUMOR" ? 1 : 0, m.hop, m.day, m.from];
const agMemFromSave = r => Array.isArray(r) && typeof r[0] === "string" && AG_TOPICS.includes(r[1]) ? { key: r[0], topic: r[1], text: String(r[2] ?? "").slice(0, 60),
  imp: agClamp(r[3] | 0, 1, 10), val: agClamp(+r[4] || 0, -1, 1), origin: r[5] ? "RUMOR" : "SELF", hop: Math.max(0, r[6] | 0), day: Math.max(1, r[7] | 0), from: r[8] ?? null } : null;
function agUnitsToSave(units) {
  const mem = {}, mood = {};
  for (const u of units) { const a = u.agent; if (!a) continue; if (a.mem.length) mem[u.unitId] = a.mem.map(agMemToSave); const md = Math.round((a.mood || 0) * 10) / 10; if (md) mood[u.unitId] = md; }
  return { mem, mood };
}
function agUnitsFromSave(units, j) {
  const mem = j?.mem || {}, mood = j?.mood || {};
  for (const u of units) { const a = agentOf(u); a.mem = (Array.isArray(mem[u.unitId]) ? mem[u.unitId] : []).map(agMemFromSave).filter(Boolean).slice(-AG_MEM_MAX); a.mood = agClamp(+mood[u.unitId] || 0, AG_MOOD_MIN, AG_MOOD_MAX); }
}

export const AGR = Object.freeze({ AG_MEM_MAX, AG_MEM_DAYS, AG_MOOD_MIN, AG_MOOD_MAX, AG_MOOD_FADE, AG_TOPICS, AG_TOPIC_NAME, AG_DISP_WORDS,
  agentOf, agentRole, agentPersonality, agentRelations, agentView, agTopMem, agKnows, agRemember, agMoodAdd, agMoodFade, agMoodPart, agUnitsToSave, agUnitsFromSave, agClamp });

