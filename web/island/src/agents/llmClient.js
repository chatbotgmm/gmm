// 🤖 LLM 자리(지금은 꺼 둠): 입력(Context)을 만들고, 나온 JSON을 검사해 안전한 값으로 자름. 네트워크 호출은 하지 않음.
//  · 이 게임은 claude.ai 아티팩트(서버 없음)라 .env 파일이 없음 → 설정은 아래 AG_LLM 한 곳에 모음(환경변수 대신).
//    provider "off" = 규칙 두뇌(agents/ruleBrain.js)만 씀. 사용자 결정(2026-12-11): 「규칙 기반만 먼저」.
//  · 나중에 LLM을 붙이려면 world.agentLlm = async (ctx, kind) => 객체 를 넣으면 됨(main.js에서). 없거나, 실패하거나, 시간(timeoutMs)을 넘기면
//    같은 자리에서 규칙 두뇌가 대신 답함 → 게임은 멈추지 않음(agentDirector.js agThink).
//    예: Claude 아티팩트 sample(기능 선언이 먼저), 또는 키를 서버에 둔 프록시(Gemini Flash-Lite · Ollama). 브라우저에 API 키를 두지 않음.
//  · 출력 규격(요청 명세 4): { thought, dialogue, action: { type, target_id }, state_delta: { satisfaction, gold } }
import { AGR } from "./residentAgent.js";
import { BUILDINGS } from "../data/catalog.js";
import { newsDay } from "../world/news.js";
const AG_LLM = Object.freeze({
  provider: "off",                       // 지금 상태 표시: "off" = world.agentLlm이 없음 → 규칙 두뇌만
  model: "gemini-2.5-flash-lite",        // 붙일 때 쓸 가벼운 모델 이름(참고용, 지금은 안 씀)
  endpoint: "",                          // 서버 프록시 주소(참고용, 지금은 안 씀)
  timeoutMs: 8000,                       // 이보다 늦으면 규칙 두뇌로
  dayCap: 40,                            // 마을 하루 LLM 부르기 상한(넘으면 규칙 두뇌)
});
const AG_ACTIONS = ["MOVE_TO_BUILDING", "WORK", "CHAT_WITH_NPC", "PROTEST", "SHOP", "IDLE"];
const AG_SAT_DELTA = 8;                  // 한 번에 바꿀 수 있는 만족도(여론 몫) ±8
/** gold 변화: 금고 장부(bank.js)와 마을 돈 흐름을 흔들지 않게 지금은 0으로 고정. 규격 칸은 그대로 둠 */
const AG_GOLD_DELTA = 0;

/** 둘레 건물(가까운 차례, 다 지은 것만, 장식·길 빼고) [{ id, kind, name, dist }] */
function agNearbyBuildings(world, u, r = 30, n = 8) {
  const out = [];
  for (const b of world.buildings?.values?.() || []) {
    const d = BUILDINGS[b.defId]; if (!d || d.deco || d.stairs || d.bridge || d.pier || !world.isDone?.(b)) continue;
    const dist = Math.hypot(b.door.x + 0.5 - u.x, b.door.z + 0.5 - u.z); if (dist <= r) out.push({ id: b.id, kind: b.defId, name: d.name, dist: Math.round(dist) });
  }
  return out.sort((a, b) => a.dist - b.dist).slice(0, n);
}
/** 마을 정책 요약(세율 · 기준금리 · 바깥 섬 소식 · 평균 만족도) */
function agTownSummary(world) {
  const mi = world.monInfo?.(), ag = world.agents;
  return { tax_rate: `${ag?.tax ?? 5}%`, interest_rate: mi ? `${mi.rateOn ?? mi.rate}%` : "없음", price_index: mi ? mi.index : null,
    diplomacy: `손님 ${world.guests?.length || 0}마리 머무는 중${[...(world.buildings?.values?.() || [])].some(b => b.defId === "embassy" && world.isDone?.(b)) ? ", 대사관 있음" : ""}`,
    avg_satisfaction: Math.round(world.avgSat?.() ?? 50) };
}
/** 입력(요청 명세 4): 마을 정책·금리 요약, 둘레 건물, NPC 상태, 최근(중요한) 기억 5개, 지금 일어난 일 */
function agBuildContext(world, u, ev) {
  const v = AGR.agentView(world, u);
  return { town: agTownSummary(world), nearby_buildings: agNearbyBuildings(world, u), npc: { ...v, memory_stream: undefined },
    memories: AGR.agTopMem(u, 5).map(m => ({ text: m.text, topic: m.topic, importance: m.imp, origin_type: m.origin, hop_count: m.hop })),
    event: { type: ev.type, topic: ev.topic || null, text: ev.text || "", period: ev.period || null } };
}
/** 나온 값 검사: 모양이 틀리면 null. 맞으면 안전하게 자른 새 객체(행동 종류는 6가지만, 대상은 있는 건물·갈매미·"plaza"만, 만족도 ±8, 글 길이) */
function agValidate(world, u, out) {
  if (!out || typeof out !== "object") return null;
  const a = out.action && typeof out.action === "object" ? out.action : { type: "IDLE" };
  let type = AG_ACTIONS.includes(a.type) ? a.type : "IDLE", target = a.target_id == null ? null : String(a.target_id);
  if (type === "MOVE_TO_BUILDING" || type === "SHOP") { const b = target != null && [...world.buildings.values()].find(x => String(x.id) === target); if (!b || !world.isDone(b)) { type = "IDLE"; target = null; } }
  if (type === "CHAT_WITH_NPC") { if (target == null || target === String(u.unitId) || !world.units.some(o => String(o.unitId) === target)) { type = "IDLE"; target = null; } }
  if (type === "PROTEST") target = "plaza";
  if (type === "WORK" || type === "IDLE") target = null;
  const sd = out.state_delta && typeof out.state_delta === "object" ? out.state_delta : {};
  const sat = AGR.agClamp(Math.round(+sd.satisfaction || 0), -AG_SAT_DELTA, AG_SAT_DELTA);
  const txt = (t, n) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  return { thought: txt(out.thought, 90), dialogue: txt(out.dialogue, 48), action: { type, target_id: target }, state_delta: { satisfaction: sat, gold: AG_GOLD_DELTA } };
}
/** LLM을 쓸 수 있나(설정 · 넣어 둔 함수 · 오늘 상한) */
function agLlmReady(world) {
  if (typeof world.agentLlm !== "function") return false;                     // 넣어 둔 LLM 함수가 없으면(지금) 언제나 규칙 두뇌
  const ag = world.agents, day = newsDay(world.time); if (ag.llmDay !== day) { ag.llmDay = day; ag.llmN = 0; }
  return ag.llmN < AG_LLM.dayCap;
}
/** LLM 부르기(시간 넘김 = 실패). 성공하면 검사한 값, 아니면 null(→ 규칙 두뇌) */
async function agLlmAsk(world, u, ctx, kind = "decide") {
  if (!agLlmReady(world)) return null;
  world.agents.llmN++;
  try {
    const out = await Promise.race([Promise.resolve().then(() => world.agentLlm(ctx, kind)), new Promise(r => setTimeout(() => r(null), AG_LLM.timeoutMs))]);
    return kind === "summary" ? (typeof out === "string" ? out.slice(0, 120) : out?.summary ? String(out.summary).slice(0, 120) : null) : agValidate(world, u, out);
  } catch { return null; }
}

export const AGL = Object.freeze({ AG_LLM, AG_ACTIONS, AG_SAT_DELTA, agNearbyBuildings, agTownSummary, agBuildContext, agValidate, agLlmReady, agLlmAsk });

