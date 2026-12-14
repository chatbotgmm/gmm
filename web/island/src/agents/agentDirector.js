// 🎬 주민 에이전트 지휘: 월드 일(emit) → 겪은 갈매미 고르기 → 기억 넣기 → 생각 줄(queue) → 생각(LLM이 있으면 LLM, 없거나 실패하면 규칙 두뇌) → 대사·기분·목표.
//  · 매 프레임 부르지 않음: 생각은 트리거 4가지(말 걸기 · 정책/세율/외교/금리 · 건물 생김/헐림 · 오전/오후/저녁 바뀜)에서만. 한 번(0.5초)에 2마리까지
//  · 이동·길찾기·몸짓은 그대로 unitBrain.js FSM이 함. 여기서는 u.agentGoal만 정하고, 갈매미가 할 일을 다 마쳤을 때(chooseNext) 그 목표를 따름
//  · 오전/오후/저녁 = 마을 하루(600초)를 셋으로 나눈 것(0~200 · 200~400 · 400~600초). 기기 시계로 나누면 진짜 하루에 3번뿐이라 마을 시간으로 바꿈
//  · 월드 난수는 쓰지 않음(다른 시뮬 순서를 그대로 둠): 고를 때는 갈매미 id · 일 열쇠 해시(strHash)
import { AGL } from "./llmClient.js";
import { AGR } from "./residentAgent.js";
import { AGB } from "./ruleBrain.js";
import { AGZ } from "./socialZone.js";
import { AGO } from "./townOpinion.js";
import { BUILDINGS } from "../data/catalog.js";
import { josa } from "../util.js";
import { strHash } from "../world/evolve.js";
import { newsDay } from "../world/news.js";
import { US } from "../data/types.js";
export const AG_EVENTS = new Set(["talk", "gift", "monRate", "monIssue", "monPrint", "taxPolicy", "buildingDone", "buildingRemoved", "guestArrive", "guestSettle", "guestLeave"]);
const AG_TICK = 0.5;                                     // 지휘 한 걸음(초)
const AG_THINK_PER_TICK = 2;                             // 한 걸음에 생각하는 갈매미 수
const AG_QUEUE_MAX = 24;                                 // 생각 줄 길이 상한
const AG_GOAL_SECS = 90;                                 // 목표를 따르는 시간(이 안에 할 일을 다 마치지 못하면 잊음)
const AG_WITNESS_MAX = 4;                                // 한 일을 직접 겪는 갈매미 수 상한
const AG_SKIP_DEFS = new Set(["stairs", "bridge", "pier", "streetlamp", "field", "breakwater"]);
const AG_PERIOD_NAME = { morning: "오전", afternoon: "오후", evening: "저녁" };
/** 마을 시각 → 오전 · 오후 · 저녁 */
const agPeriodOf = time => { const t = ((time || 0) % 600 + 600) % 600; return t < 200 ? "morning" : t < 400 ? "afternoon" : "evening"; };
const agRateTxt = r => `${Math.round((+r || 0) * 10) / 10}%`;
const agUp = (from, to) => (+to || 0) > (+from || 0);
/** 지휘 상태(저장: 세율 · 게시판 · 오늘 퍼진 소문 · 항의). 나머지는 다시 만들어짐 */
function agentsFromSave(j) {
  const ok = j && typeof j === "object";
  return { tax: ok && Number.isFinite(+j.tax) ? Math.max(0, Math.min(10, Math.round(+j.tax))) : 5, board: ok && Array.isArray(j.board) ? j.board.slice(-7) : [],
    spread: ok && j.spread && typeof j.spread === "object" ? j.spread : {}, protest: ok && j.protest && typeof j.protest === "object" ? j.protest : null,
    low: ok ? j.low ?? null : null, day: null, period: null, clock: 0, queue: [], pairCd: {}, zoneOf: {}, llmDay: null, llmN: 0 };
}
function agentsToSave(world) {
  const ag = world.agents; if (!ag) return null;
  return { tax: ag.tax, board: ag.board.slice(-7), spread: ag.spread, protest: ag.protest, low: ag.low, ...AGR.agUnitsToSave(world.units) };
}
/** 문 가운데에서 거리 */
const agDistTo = (u, p) => Math.hypot(u.x - p.x, u.z - p.z);
const agDoorPt = b => ({ x: b.door.x + 0.5, z: b.door.z + 0.5 });
const agDoneOf = (world, ...defs) => { const out = []; for (const b of world.buildings.values()) if (defs.includes(b.defId) && world.isDone(b)) out.push(b); return out; };
/** 겪은 갈매미 고르기: 둘레(r칸) 가까운 차례 → 맡은 직업 → 해시로 몇 마리. cap까지 */
function agWitnesses(world, key, { pts = [], r = 12, jobs = [], extra = 2, cap = AG_WITNESS_MAX, must = [] } = {}) {
  const units = world.units.filter(u => u.state !== US.Held), out = [], add = u => { if (u && !out.includes(u) && out.length < cap) out.push(u); };
  for (const u of must) add(u);
  const near = []; for (const u of units) { let d = Infinity; for (const p of pts) d = Math.min(d, agDistTo(u, p)); if (d <= r) near.push([d, u]); }
  near.sort((a, b) => a[0] - b[0]); for (const [, u] of near) add(u);
  for (const u of units) if (jobs.includes(u.job)) add(u);
  const rest = units.filter(u => !out.includes(u)).sort((a, b) => strHash(`${key}|${a.unitId}`) - strHash(`${key}|${b.unitId}`));
  for (let i = 0; i < extra && i < rest.length; i++) add(rest[i]);
  return out;
}
/** 월드 일 하나 → 에이전트 일 { ev(생각 재료), mem(기억), who(겪은 갈매미) } | null */
function agEventOf(world, name, arg) {
  const day = newsDay(world.time), t = world.time | 0;
  const bk = agDoneOf(world, "bank", "townHall").map(agDoorPt);
  const policy = (topic, key, text, val, imp) => ({ ev: { type: "policy", topic, key, text }, mem: { key, topic, text, imp, val }, who: agWitnesses(world, key, { pts: bk, r: 12, jobs: ["banker", "keeper"], extra: 2 }) });
  switch (name) {
    case "talk": case "gift": {
      const u = arg?.u; if (!u) return null;
      const key = `${name}:${u.unitId}:${day}`, text = name === "gift" ? "갈매미맨한테 선물을 받았어" : "갈매미맨이 말을 걸어 줬어";
      return { ev: { type: "talk", topic: "PLAYER", key, text }, mem: { key, topic: "PLAYER", text, imp: name === "gift" ? 4 : 3, val: name === "gift" ? 0.7 : 0.5 }, who: [u] };
    }
    case "taxPolicy": { const up = agUp(arg?.from, arg?.to); return policy("TAX_POLICY", `tax:${arg?.from}>${arg?.to}:${t}`, `세율이 ${arg?.from}%에서 ${arg?.to}%로 ${up ? "올랐대" : "내렸대"}`, up ? -0.8 : 0.6, up ? 8 : 6); }
    case "monRate": { const up = agUp(arg?.from, arg?.to); return policy("INTEREST_RATE", `rate:${arg?.from}>${arg?.to}:${t}`, `기준금리가 ${agRateTxt(arg?.from)}에서 ${agRateTxt(arg?.to)}로 ${up ? "올랐대" : "내렸대"}`, up ? -0.6 : 0.5, 7); }
    case "monIssue": { const up = agUp(arg?.from, arg?.to); return policy("INTEREST_RATE", `issue:${arg?.from}>${arg?.to}:${t}`, `은행이 하루에 찍는 돈을 ${up ? "늘렸대" : "줄였대"}`, up ? -0.3 : 0.2, 4); }
    case "monPrint": return policy("INTEREST_RATE", `print:${t}`, `은행이 급하게 돈을 ${arg?.n | 0}닢 찍었대`, -0.3, 5);
    case "buildingDone": case "buildingRemoved": {
      const b = arg, d = b && BUILDINGS[b.defId]; if (!d || d.deco || AG_SKIP_DEFS.has(b.defId) || d.stairs || d.bridge || d.pier) return null;
      const removed = name === "buildingRemoved", house = !!d.house, nm = d.name || "건물", key = `${removed ? "rm" : "bd"}:${b.id}`;
      const text = removed ? `${josa(nm, "이", "가")} 헐렸대` : house ? `새 ${josa(nm, "이", "가")} 다 지어졌대` : `${josa(nm, "이", "가")} 새로 생겼대`;
      const visitable = !removed && !house && !!(d.visit || b.defId === "cafe" || b.defId === "aquarium");
      const mem = { key, topic: "FACILITY", text, imp: house ? 3 : visitable ? 6 : 5, val: removed ? (house ? -0.3 : -0.6) : (house ? 0.3 : 0.6) };
      const owner = b.owner != null ? world.units.find(u => u.unitId === b.owner) : null;
      return { ev: { type: "facility", topic: "FACILITY", key, text, bId: b.id, bName: nm, removed, visitable }, mem, who: agWitnesses(world, key, { pts: b.door ? [agDoorPt(b)] : [], r: 14, extra: 1, must: owner ? [owner] : [] }) };
    }
    case "guestArrive": case "guestSettle": case "guestLeave": {
      const g = arg?.g || arg?.guests?.[0], gname = g?.name || "손님", key = `${name}:${g?.gid ?? t}`;
      const text = name === "guestArrive" ? `바깥 섬 손님 ${arg?.n || 1}마리가 배를 타고 왔대` : name === "guestSettle" ? `손님 ${josa(gname, "이", "가")} 마을에 눌러살기로 했대` : `손님 ${josa(gname, "이", "가")} ${(+arg?.rep || 0) > 0 ? "좋은 기억을 안고" : ""} 떠났대`.replace("  ", " ");
      const harbor = agDoneOf(world, "dock", "tradePort", "embassy").map(agDoorPt);
      return { ev: { type: "diplomacy", topic: "DIPLOMACY", key, text }, mem: { key, topic: "DIPLOMACY", text, imp: name === "guestSettle" ? 6 : 4, val: name === "guestLeave" ? ((+arg?.rep || 0) > 0 ? 0.3 : -0.2) : 0.5 },
        who: agWitnesses(world, key, { pts: harbor, r: 12, jobs: ["fisher", "merchant"], extra: 1, cap: 3 }) };
    }
  }
  return null;
}
/** World.emit에서 부름: 트리거 일이면 기억 넣고 생각 줄에 세움 */
export function agentOnEvent(world, name, arg) {
  if (!world.agents || !AG_EVENTS.has(name)) return;
  const e = agEventOf(world, name, arg); if (!e) return;
  const day = newsDay(world.time);
  for (const u of e.who) { AGR.agRemember(u, { ...e.mem, origin: "SELF", hop: 0, day }, day); agQueue(world, u, { ...e.ev, mem: e.mem }); }
}
/** 생각 줄에 세우기(같은 갈매미의 같은 종류 일은 하나만 · 말 걸기는 맨 앞) */
function agQueue(world, u, ev) {
  const q = world.agents.queue, i = q.findIndex(x => x.id === u.unitId && x.ev.type === ev.type);
  if (i >= 0) q.splice(i, 1);
  if (ev.type === "talk" || ev.type === "protest") q.unshift({ id: u.unitId, ev }); else q.push({ id: u.unitId, ev });
  while (q.length > AG_QUEUE_MAX) q.splice(q.findIndex(x => x.ev.type === "period") >= 0 ? q.findIndex(x => x.ev.type === "period") : q.length - 1, 1);
}
/** 생각 하나: LLM이 있으면 비동기로 묻고(그사이 규칙 답을 먼저 쓰지 않음, 실패하면 규칙), 없으면 바로 규칙 */
function agThink(world, u, ev) {
  const a = AGR.agentOf(u);
  if (AGL.agLlmReady(world)) {
    if (a.pending) return; a.pending = true;
    AGL.agLlmAsk(world, u, AGL.agBuildContext(world, u, ev), "decide").then(out => { a.pending = false; if (world.units.includes(u)) agApply(world, u, ev, out || agRuleOut(world, u, ev), out ? "llm" : "rule"); });
    return;
  }
  agApply(world, u, ev, agRuleOut(world, u, ev), "rule");
}
const agRuleOut = (world, u, ev) => AGL.agValidate(world, u, AGB.agRuleDecide(world, u, ev)) || { thought: "", dialogue: "", action: { type: "IDLE", target_id: null }, state_delta: { satisfaction: 0, gold: 0 } };
/** 생각 결과 적용: 속마음 · 대사(말풍선) · 기분(여론 몫) · 목표 */
function agApply(world, u, ev, out, by = "rule") {
  const a = AGR.agentOf(u);
  a.thought = out.thought; a.line = out.dialogue; a.at = world.time; a.by = by;
  if (out.dialogue && !u.insideBuildingId && !(u.emoteT > 0.4)) { u.emoteText = out.dialogue; u.emoteT = 2.8; }
  if (out.state_delta.satisfaction) AGR.agMoodAdd(u, out.state_delta.satisfaction);
  const t = out.action.type;
  if (t === "IDLE") return;
  const until = t === "PROTEST" ? Math.min(world.agents.protest?.until ?? Infinity, world.time + 120) : world.time + AG_GOAL_SECS;
  u.agentGoal = { type: t, target: out.action.target_id, until, why: ev.type };
}
/** 오전 · 오후 · 저녁이 바뀜: 갈매미 절반쯤(해시)이 하루 일과를 다시 짬 */
function agReplan(world, period) {
  const day = newsDay(world.time);
  for (const u of world.units) {
    if (u.state === US.Held || u.sick || u.committed || u.state === US.Sleep || u.insideAct === "sleep") continue;
    if (strHash(`${u.unitId}|${day}|${period}`) % 2) continue;
    agQueue(world, u, { type: "period", period, key: `period:${day}:${period}`, text: `${AG_PERIOD_NAME[period]}이 됐다` });
  }
}
/** 매 프레임(World.update) — 0.5초마다 한 걸음 */
export function agentStep(world, dt) {
  const ag = world.agents; if (!ag || !world.units.length) return;
  ag.clock += dt; if (ag.clock < AG_TICK) return;
  const step = Math.min(ag.clock, 5); ag.clock = 0;
  for (const u of world.units) AGR.agMoodFade(u, step);
  const day = newsDay(world.time), period = agPeriodOf(world.time);
  if (ag.day == null) { ag.day = day; ag.period = period; }
  if (day !== ag.day) { const prev = ag.day; ag.day = day; AGO.agDayEnd(world, prev, day); }
  if (period !== ag.period) { ag.period = period; agReplan(world, period); }
  AGO.agOpinionTick(world, step);
  AGZ.agZoneTick(world, step);
  for (let k = 0; k < AG_THINK_PER_TICK && ag.queue.length; k++) {
    const { id, ev } = ag.queue.shift(), u = world.units.find(x => x.unitId === id);
    if (u && u.state !== US.Held) agThink(world, u, ev);
  }
}

export const AGD = Object.freeze({ AG_EVENTS, AG_TICK, AG_GOAL_SECS, AG_PERIOD_NAME, agPeriodOf, agentsFromSave, agentsToSave, agWitnesses, agEventOf, agentOnEvent, agQueue, agThink, agApply, agReplan, agentStep });

