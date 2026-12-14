// 📊 마을 여론 집계기(TownOpinionManager)
//  · 마을 전체 만족도 = 모든 갈매미 만족도 평균(World.avgSat). 상단바 갈매미 수 칸 게이지가 이 값을 그대로 씀(ui/topNav.js)
//  · 마을 하루가 끝나면: 그날 가장 많이 퍼진 소문 Top 3 → 「오늘의 마을 민심」 1~2줄(LLM이 있으면 1번 물어 바꿔 씀, 없으면 규칙 글) → 마을 게시판(최근 7일)
//  · 하루 동안 평균이 한 번이라도 30 아래로 떨어지면, 다음 날 갈매미들이 깨어 있는 대로 광장에 모여 항의(PROTEST)함(한 마리 80초쯤, 그날 안에)
import { AGD } from "./agentDirector.js";
import { AGL } from "./llmClient.js";
import { AGR } from "./residentAgent.js";
import { AGB } from "./ruleBrain.js";
import { newsDay } from "../world/news.js";
import * as CH from "../units/chrono.js";
import { US } from "../data/types.js";
const AG_PROTEST_AT = 30, AG_PROTEST_SECS = 600, AG_PROTEST_STAY = 80, AG_BOARD_MAX = 7;   // 항의 = 다음 마을 하루 내내 열림 · 한 마리는 광장에서 80초쯤 항의하고 돌아감
/** 광장으로 쓸 건물: 소환의 광장 → 야외공연장 → 마을회관 → 분수 */
export function agPlazaB(world) {
  for (const k of ["summonPlaza", "stage", "townHall", "fountain"]) for (const b of world.buildings.values()) if (b.defId === k && world.isDone(b)) return b;
  return null;
}
/** 광장 자리 { x, z }: 광장 건물 가운데 → 은행 문 → 갈매미들 한가운데 */
function agPlazaPt(world) {
  const b = agPlazaB(world) || [...world.buildings.values()].find(x => x.defId === "bank" && world.isDone(x));
  if (b) return b.cells?.length ? { x: b.cells.reduce((a, c) => a + c[0], 0) / b.cells.length + 0.5, z: b.cells.reduce((a, c) => a + c[1], 0) / b.cells.length + 0.5 } : { x: b.door.x + 0.5, z: b.door.z + 0.5 };
  const n = Math.max(1, world.units.length);
  return { x: world.units.reduce((a, u) => a + u.x, 0) / n, z: world.units.reduce((a, u) => a + u.z, 0) / n };
}
/** 그날 가장 많이 퍼진 소문 n개 [{ text, topic, val, n }] */
function agTopSpread(world, day, n = 3) {
  return Object.values(world.agents.spread).filter(s => s.d === day).sort((a, b) => b.n - a.n || Math.abs(b.val) - Math.abs(a.val)).slice(0, n).map(s => ({ text: s.text, topic: s.topic, val: s.val, n: s.n }));
}
/** 지휘 한 걸음마다: 평균 재기(30 아래면 표시) · 항의가 끝났으면 정리 */
function agOpinionTick(world, step) {
  const ag = world.agents; ag.avg = world.avgSat();
  if (world.units.length >= 2 && ag.avg < AG_PROTEST_AT) ag.low = ag.day;
  const p = ag.protest;
  if (p && world.time <= p.until) agProtestJoin(world);
  const busy = p && world.units.some(u => u.state === US.Protest || u.agentGoal?.type === "PROTEST" || (u.state === US.GoAgent && u.agentAt?.kind === "protest"));
  const allIn = p && p.asked?.length >= world.units.length && !busy;          // 모두 항의하고 돌아갔으면 일찍 닫음
  if (p && (world.time > p.until || allIn)) {
    const day = newsDay(world.time), key = `protest:${p.day}`;
    for (const u of world.units) if (u.state === US.Protest || u.agentGoal?.type === "PROTEST") {
      u.agentGoal = null; AGR.agRemember(u, { key, topic: "PROTEST", text: "광장에서 다 같이 항의했대", imp: 6, val: 0.2, origin: "SELF", hop: 0, day }, day); AGR.agMoodAdd(u, 2);
    }
    ag.protest = null;
  }
}
/** 마을 하루 끝(prev → day): 게시판 글 · 항의 예고 */
function agDayEnd(world, prev, day) {
  const ag = world.agents, avg = Math.round(world.avgSat()), top = agTopSpread(world, prev);
  const entry = { day: prev, avg, text: AGB.agRuleSummary(avg, top), top: top.map(t => ({ text: t.text, n: t.n, topic: t.topic })), by: "rule" };
  ag.board.push(entry); while (ag.board.length > AG_BOARD_MAX) ag.board.shift();
  if (AGL.agLlmReady(world)) AGL.agLlmAsk(world, null, { kind: "summary", day: prev, avg_satisfaction: avg, top_rumors: entry.top }, "summary").then(s => { if (s) { entry.text = s; entry.by = "llm"; } });
  for (const [k, s] of Object.entries(ag.spread)) if (s.d < prev) delete ag.spread[k];
  world.emit("townOpinion", entry);
  if (world.units.length >= 2 && (ag.low === prev || avg < AG_PROTEST_AT)) agStartProtest(world, day, avg);
  ag.low = null;
}
/** 항의 시작: 광장 자리를 정함. 갈매미는 깨어 있고 기운이 있는 대로 하나씩 합류(agProtestJoin) — 새 날이 시작될 때 자는 갈매미가 많아서 */
function agStartProtest(world, day, avg) {
  const ag = world.agents, pt = agPlazaPt(world);
  ag.protest = { day, start: world.time, until: world.time + AG_PROTEST_SECS, x: pt.x, z: pt.z, asked: [] };
  world.emit("protest", { day, avg, n: world.units.length });
  agProtestJoin(world);
}
/** 아직 부르지 않은 갈매미 중 깨어 있고(잠·병 아님) 기운이 있으면 항의 목표를 줌(규칙 두뇌, 한 마리에 한 번) */
function agProtestJoin(world) {
  const p = world.agents.protest; if (!p) return;
  p.asked ||= [];
  for (const u of world.units) {
    if (p.asked.includes(u.unitId) || u.state === US.Held || u.state === US.Sleep || u.insideAct === "sleep" || u.sick || (u.needs?.energy ?? 100) <= CH.SLEEP_BELOW + 5) continue;
    const ev = { type: "protest", topic: "PROTEST", key: `protest:${p.day}`, text: "광장에 모여 항의하자" };
    AGD.agApply(world, u, ev, AGL.agValidate(world, u, AGB.agRuleDecide(world, u, ev)), "rule"); p.asked.push(u.unitId);
  }
}

export const AGO = Object.freeze({ AG_PROTEST_AT, AG_PROTEST_SECS, AG_PROTEST_STAY, AG_BOARD_MAX, agPlazaB, agPlazaPt, agTopSpread, agOpinionTick, agDayEnd, agStartProtest, agProtestJoin });

