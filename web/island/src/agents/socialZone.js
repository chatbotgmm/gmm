// ☕ 사교 거점(SocialZone)과 소문 교환(exchange_rumor). LLM을 부르지 않고 바로 셈.
//  · 거점: 다 지은 카페(문 둘레 4칸 + 카페 안) · 시장(문 둘레 5칸) · 광장(소환의 광장 → 야외공연장 → 마을회관 → 분수 가운데 5칸, 축제 날엔 축제 자리)
//  · 같은 거점 안에서 쉬는(Idle · 벤치에 앉음 · 인사) 갈매미 둘이 3초 넘게 머물고, 둘 사이 수다 쿨타임(45초)이 지났으면 소문 하나를 건넴
//  · 건넬 기억: 말하는 쪽 기억 중 듣는 쪽이 모르는 것, 건너온 횟수(hop)가 3 아래인 것 가운데 중요도가 가장 높은 것(같으면 최근)
//    → 듣는 쪽에 origin "RUMOR", hop + 1로 넣음(hop이 3이 되면 더는 안 퍼짐). 듣는 쪽 직업 × 주제 민감도로 만족도(여론 몫)가 바로 오르내림
//  · 두 갈매미 머리 위에 2초 말풍선(말하는 쪽 「🗣️ 그거 들었어?」 · 듣는 쪽 좋고 나쁨에 따라 「😊 잘됐다!」/「😠 말도 안 돼!」)
import { AGR } from "./residentAgent.js";
import { AGB } from "./ruleBrain.js";
import { AGO } from "./townOpinion.js";
import { BUILDINGS } from "../data/catalog.js";
import { newsDay } from "../world/news.js";
import { US } from "../data/types.js";
const AG_ZONE_R = { cafe: 4, market: 5, plaza: 5 };
const AG_DWELL = 3, AG_PAIR_CD = 45, AG_EX_PER_TICK = 2, AG_HOP_MAX = 3, AG_ZONE_EVERY = 2;
const AG_SPREAD_TOPICS = new Set(["TAX_POLICY", "INTEREST_RATE", "DIPLOMACY", "FACILITY", "PROTEST"]);
const AG_STILL = new Set([US.Idle, US.Sit, US.Greet]);
const agBldCenter = b => b.cells?.length ? { x: b.cells.reduce((a, c) => a + c[0], 0) / b.cells.length + 0.5, z: b.cells.reduce((a, c) => a + c[1], 0) / b.cells.length + 0.5 } : { x: b.door.x + 0.5, z: b.door.z + 0.5 };
/** 거점 목록 [{ id, kind, x, z, r, bId }] */
function agZones(world) {
  const out = [];
  for (const b of world.buildings.values()) {
    if (!world.isDone(b)) continue;
    if (b.defId === "cafe") out.push({ id: `cafe:${b.id}`, kind: "cafe", x: b.door.x + 0.5, z: b.door.z + 0.5, r: AG_ZONE_R.cafe, bId: b.id });
    else if (b.defId === "market") out.push({ id: `market:${b.id}`, kind: "market", x: b.door.x + 0.5, z: b.door.z + 0.5, r: AG_ZONE_R.market, bId: null });
  }
  const pb = AGO.agPlazaB(world); if (pb) { const c = agBldCenter(pb); out.push({ id: `plaza:${pb.id}`, kind: "plaza", x: c.x, z: c.z, r: AG_ZONE_R.plaza + (BUILDINGS[pb.defId]?.footprint?.w || 0) / 2, bId: null }); }
  const f = world.festival; if (f) out.push({ id: "plaza:fest", kind: "plaza", x: f.x, z: f.z, r: AG_ZONE_R.plaza, bId: null });
  return out;
}
/** 이 갈매미가 머무는 거점(쉬는 중일 때만) | null */
function agZoneOfUnit(u, zones) {
  if (u.insideBuildingId != null) return zones.find(z => z.bId != null && z.bId === u.insideBuildingId && u.insideAct !== "sleep") || null;
  if (!AG_STILL.has(u.state) && u.activity !== "rest") return null;
  for (const z of zones) if (Math.hypot(u.x - z.x, u.z - z.z) <= z.r) return z;
  return null;
}
/** a가 b에게 건넬 기억(없으면 null) */
function agBestRumor(a, b) {
  let best = null;
  for (const m of AGR.agentOf(a).mem) {
    if (!AG_SPREAD_TOPICS.has(m.topic) || m.hop >= AG_HOP_MAX || AGR.agKnows(b, m.key)) continue;
    if (!best || m.imp > best.imp || (m.imp === best.imp && m.day > best.day)) best = m;
  }
  return best;
}
const agPairKey = (a, b) => a.unitId < b.unitId ? `${a.unitId}|${b.unitId}` : `${b.unitId}|${a.unitId}`;
/** 소문 교환(exchange_rumor): 중요도가 더 높은 쪽이 말함. 건넸으면 { teller, hearer, mem, delta }, 아니면 null(그래도 쿨타임은 걸림) */
function agExchange(world, a, b) {
  const ag = world.agents, now = world.time, pk = agPairKey(a, b);
  if ((ag.pairCd[pk] ?? -1e9) > now) return null;
  ag.pairCd[pk] = now + AG_PAIR_CD;
  const ma = agBestRumor(a, b), mb = agBestRumor(b, a);
  if (!ma && !mb) return null;
  const [teller, hearer, m] = !mb || (ma && (ma.imp > mb.imp || (ma.imp === mb.imp && ma.day >= mb.day))) ? [a, b, ma] : [b, a, mb];
  const day = newsDay(now), copy = { key: m.key, topic: m.topic, text: m.text, imp: m.imp, val: m.val, origin: "RUMOR", hop: m.hop + 1, day, from: teller.unitId };
  if (!AGR.agRemember(hearer, copy, day)) return null;
  const delta = AGR.agMoodAdd(hearer, AGB.agDelta(hearer, copy));
  const s = ag.spread[m.key]; if (!s || s.d !== day) ag.spread[m.key] = { text: m.text, topic: m.topic, val: m.val, d: day, n: 1 }; else s.n++;
  teller.emoteText = AGB.agTellSay(teller, m); teller.emoteT = 2;
  hearer.emoteText = AGB.agHearSay(hearer, delta, m.key); hearer.emoteT = 2;
  return { teller, hearer, mem: copy, delta };
}
/** 지휘 한 걸음(0.5초)마다: 거점에 머문 시간을 재고, 3초 넘게 함께 머문 둘에게 소문 교환 */
function agZoneTick(world, step) {
  const ag = world.agents, now = world.time;
  ag.zClock = (ag.zClock || 0) + step;
  if (!ag.zones || ag.zClock >= AG_ZONE_EVERY) { ag.zones = agZones(world); ag.zClock = 0; }
  const members = new Map();
  for (const u of world.units) {
    const z = agZoneOfUnit(u, ag.zones), was = ag.zoneOf[u.unitId];
    if (!z) { if (was) delete ag.zoneOf[u.unitId]; continue; }
    if (!was || was.z !== z.id) ag.zoneOf[u.unitId] = { z: z.id, t: now };
    else if (now - was.t >= AG_DWELL) { if (!members.has(z.id)) members.set(z.id, []); members.get(z.id).push(u); }
  }
  let n = 0;
  for (const list of members.values()) for (let i = 0; i < list.length && n < AG_EX_PER_TICK; i++) for (let k = i + 1; k < list.length && n < AG_EX_PER_TICK; k++) {
    if ((ag.pairCd[agPairKey(list[i], list[k])] ?? -1e9) > now) continue;
    agExchange(world, list[i], list[k]); n++;
  }
  if (Object.keys(ag.pairCd).length > 400) for (const [k, t] of Object.entries(ag.pairCd)) if (t <= now) delete ag.pairCd[k];
  return n;
}

export const AGZ = Object.freeze({ AG_ZONE_R, AG_DWELL, AG_PAIR_CD, AG_HOP_MAX, AG_SPREAD_TOPICS, agZones, agZoneOfUnit, agBestRumor, agExchange, agZoneTick });

