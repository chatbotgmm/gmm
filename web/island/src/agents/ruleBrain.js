// 📏 규칙 두뇌: LLM 없이(키가 없거나, 실패하거나, 꺼 두었을 때) 같은 JSON 모양으로 생각을 냄. 순수(월드 난수 안 씀: 갈매미 id · 일 열쇠 해시로 고름).
//  · 민감도: 직업(role) × 주제(topic). 음수면 거꾸로 받아들임(은행원은 금리가 오르면 좋아함)
//  · 만족도 변화 = 좋고 나쁨(val) × 크기 × 민감도 × 중요도/10 (직접 겪음 8 · 소문 6 × 건너온 횟수에 따라 1 · 0.8 · 0.6)
import { AGR, AG_DISP_WORDS, AG_TOPIC_NAME, agentRole } from "./residentAgent.js";
import { agPlazaB } from "./townOpinion.js";
import { josa } from "../util.js";
import { strHash } from "../world/evolve.js";
import * as M from "../units/mind.js";
const AG_SENS = {
  builder:    { TAX_POLICY: 1.0, INTEREST_RATE: 1.2, DIPLOMACY: 0.6, FACILITY: 1.4 },
  carpenter:  { TAX_POLICY: 1.0, INTEREST_RATE: 1.0, DIPLOMACY: 0.8, FACILITY: 1.5 },
  miner:      { TAX_POLICY: 1.2, INTEREST_RATE: 0.8, DIPLOMACY: 0.5, FACILITY: 1.0 },
  lumberjack: { TAX_POLICY: 1.2, INTEREST_RATE: 0.8, DIPLOMACY: 0.5, FACILITY: 1.0 },
  fisher:     { TAX_POLICY: 1.0, INTEREST_RATE: 0.7, DIPLOMACY: 1.3, FACILITY: 1.0 },
  farmer:     { TAX_POLICY: 1.3, INTEREST_RATE: 0.9, DIPLOMACY: 0.7, FACILITY: 1.1 },
  merchant:   { TAX_POLICY: 1.5, INTEREST_RATE: 1.3, DIPLOMACY: 1.5, FACILITY: 1.0 },
  barista:    { TAX_POLICY: 1.1, INTEREST_RATE: 0.9, DIPLOMACY: 1.0, FACILITY: 1.2 },
  banker:     { TAX_POLICY: 0.9, INTEREST_RATE: -0.8, DIPLOMACY: 1.0, FACILITY: 0.8 },
  doctor:     { TAX_POLICY: 0.8, INTEREST_RATE: 0.8, DIPLOMACY: 0.7, FACILITY: 1.3 },
  keeper:     { TAX_POLICY: 1.4, INTEREST_RATE: 1.2, DIPLOMACY: 1.3, FACILITY: 1.0 },
};
const AG_SENS_OTHER = { PLAYER: 0.4, SOCIAL: 0.3, PROTEST: 0.8 };
const AG_HOP_K = [1, 1, 0.8, 0.6];                       // 소문이 건너온 횟수(1 · 2 · 3)에 따라 약해짐
/** 이 갈매미의 주제 민감도(대출이 있으면 금리에 1.4배) */
function agSens(u, topic) {
  let k = AG_SENS[u.job]?.[topic] ?? AG_SENS_OTHER[topic] ?? 1;
  if (topic === "INTEREST_RATE" && u.loan && k > 0) k *= 1.4;
  return k;
}
/** 만족도 변화(정수): direct = 직접 겪음, 아니면 소문(hop) */
function agDelta(u, m, direct = false) {
  const base = direct ? 8 : 6 * (AG_HOP_K[m.hop] ?? 0.5), lim = direct ? 8 : 6;
  return AGR.agClamp(Math.round((m.val || 0) * base * agSens(u, m.topic) * (m.imp || 1) / 10), -lim, lim);
}
/** 해시로 0~1(같은 갈매미 · 같은 일이면 늘 같은 값) */
const agPick01 = (...k) => strHash(k.join("|")) / 4294967296;
const agPickOf = (list, ...k) => list[Math.floor(agPick01(...k) * list.length) % list.length];
/** 기분 낱말 */
const agMoodWord = sat => sat >= 75 ? "아주 좋아" : sat >= 55 ? "괜찮아" : sat >= 35 ? "그저 그래" : "속상해";

/** 소문을 들은 쪽 말풍선(2초): 좋은 소식 · 나쁜 소식 · 그냥 */
function agHearSay(u, d, key) { return d >= 2 ? agPickOf(["😊 잘됐다!", "😮 정말? 좋네!", "👍 오~"], u.unitId, key, "hear") : d <= -2 ? agPickOf(["😠 말도 안 돼!", "😟 큰일이네…", "😤 너무해!"], u.unitId, key, "hear") : agPickOf(["😮 정말?", "🤔 그래?", "👂 흠흠"], u.unitId, key, "hear"); }
/** 소문을 전하는 쪽 말풍선 */
function agTellSay(u, m) { return agPickOf(["🗣️ 그거 들었어?", "🗣️ 있잖아…", "🤫 비밀인데…"], u.unitId, m.key, "tell"); }

/** 이 일에 맞는 대사·속마음·행동 고르기(규칙). 돌려주는 값은 명세 4의 JSON 모양 */
function agRuleDecide(world, u, ev, ctx = null) {
  const name = u.name, sat = Math.round(u.sat ?? 50), mood = agMoodWord(sat), key = ev.key || `${ev.type}:${world.time | 0}`;
  const timid = AG_DISP_WORDS[u.disp]?.includes("소심한"), d = ev.mem ? agDelta(u, ev.mem, true) : 0;
  const out = { thought: "", dialogue: "", action: { type: "IDLE", target_id: null }, state_delta: { satisfaction: d, gold: 0 } };
  const bOf = id => id != null ? world.buildings.get(id) : null, firstB = (...defs) => { for (const k of defs) { const b = [...world.buildings.values()].find(x => x.defId === k && world.isDone(x)); if (b) return b; } return null; };
  const go = (type, b) => { if (b) out.action = { type, target_id: b.id }; };
  switch (ev.type) {
    case "talk": {                                                             // 1) 플레이어가 말을 걺
      const top = AGR.agTopMem(u, 3).find(m => m.topic !== "PLAYER");
      out.thought = `갈매미맨이 말을 걸었다. 요즘 기분은 ${mood}.${top ? ` 머릿속엔 「${top.text}」` : ""}`;
      out.dialogue = top && top.val <= -0.3 && sat < 55 ? `요즘 ${AG_TOPIC_NAME[top.topic] || "마을"} 얘기 때문에 속상해…`
        : top && agPick01(u.unitId, key, "rumor") < 0.6 ? `그거 알아? ${top.text}` : agPickOf(["말 걸어 줘서 고마워!", "갈매미맨, 오늘도 반가워!", "헤헤, 같이 놀자!"], u.unitId, key);
      out.state_delta.satisfaction = 1; break;
    }
    case "policy": {                                                           // 2) 세율 · 금리 · 돈 찍기
      out.thought = `${ev.text}. 나는 ${agentRole(u)}이니까 ${d < 0 ? "손해야" : d > 0 ? "괜찮은 일이야" : "별 상관 없어"}.`;
      out.dialogue = d <= -3 ? agPickOf([`${AG_TOPIC_NAME[ev.topic]} 때문에 살기 힘들어…`, "이건 너무해!", "마을회관에 말해야겠어"], u.unitId, key)
        : d >= 3 ? agPickOf(["오, 잘됐다!", "이제 좀 살 만하겠네", "좋은 소식이야!"], u.unitId, key) : agPickOf(["흠, 그렇구나", "두고 봐야겠어"], u.unitId, key);
      if (d <= -4 && !timid) go("MOVE_TO_BUILDING", firstB("townHall", "bank"));
      else if (d >= 3 && (u.coins || 0) >= 20) go("SHOP", firstB("market", "shop"));
      else if (d > 0) out.action = { type: "WORK", target_id: null };
      break;
    }
    case "facility": {                                                         // 3) 건물이 생기거나 헐림
      const b = bOf(ev.bId), nm = ev.bName || "건물";
      out.thought = `${ev.text}. ${d >= 0 ? "가 보고 싶다" : "아쉽다"}.`;
      out.dialogue = ev.removed ? agPickOf([`${josa(nm, "이", "가")} 없어졌네…`, "자주 가던 곳인데…"], u.unitId, key)
        : agPickOf([`새 ${nm}! 가 봐야지`, `와, ${josa(nm, "이", "가")} 생겼다!`, "마을이 좋아지네"], u.unitId, key);
      if (!ev.removed && b && ev.visitable && agPick01(u.unitId, key, "go") < 0.7) go("MOVE_TO_BUILDING", b);
      break;
    }
    case "diplomacy": {                                                        // 2) 바깥 섬 · 손님(외교 상태)
      out.thought = `${ev.text}. 바깥 섬과 사이가 좋아지면 장사가 잘될 거야.`;
      out.dialogue = agPickOf(["손님이 왔대! 반가워", "바깥 섬 얘기 듣고 싶다", "마을이 북적북적해"], u.unitId, key);
      go("MOVE_TO_BUILDING", firstB("embassy", "tradePort", "dock"));
      if (out.action.type === "IDLE") out.action = { type: "WORK", target_id: null };
      break;
    }
    case "period": {                                                           // 4) 오전 · 오후 · 저녁 다시 계획
      const pal = M.bestieOf?.(u, world.units), cafe = firstB("cafe"), market = firstB("market", "shop");
      if (ev.period === "morning") { out.action = { type: "WORK", target_id: null }; out.thought = "아침이다. 오늘 할 일부터 하자."; out.dialogue = agPickOf(["오늘도 힘내자!", "일하러 가 볼까", "좋은 아침!"], u.unitId, key); }
      else if (ev.period === "afternoon") {
        if (pal && agPick01(u.unitId, key, "pal") < 0.6) { out.action = { type: "CHAT_WITH_NPC", target_id: pal.unitId }; out.thought = `${pal.name} 보고 싶다. 수다 떨러 가야지.`; out.dialogue = `${pal.name}한테 놀러 가야지`; }
        else if (market && (u.coins || 0) >= 15) { go("SHOP", market); out.thought = "장 구경이나 해 볼까."; out.dialogue = "시장 구경 가자!"; }
        else { out.action = { type: "WORK", target_id: null }; out.thought = "오후에도 할 일을 하자."; out.dialogue = "조금만 더 일하자"; }
      } else {
        const plaza = agPlazaB(world);
        if (cafe && agPick01(u.unitId, key, "cafe") < 0.55) { go("MOVE_TO_BUILDING", cafe); out.thought = "저녁엔 카페에서 수다가 최고지."; out.dialogue = "카페에서 수다 떨어야지 ☕"; }
        else if (plaza) { go("MOVE_TO_BUILDING", plaza); out.thought = "광장에 가면 누가 있겠지."; out.dialogue = "광장에 바람 쐬러 가야지"; }
        else { out.thought = "오늘 하루도 끝나 간다."; out.dialogue = "오늘 하루 수고했어"; }
      }
      break;
    }
    case "protest": {                                                          // 여론이 30 아래로 떨어진 다음 날
      const top = AGR.agTopMem(u, 5).find(m => m.val < 0);
      out.action = { type: "PROTEST", target_id: "plaza" }; out.thought = `마을이 너무 살기 힘들다.${top ? ` 「${top.text}」` : ""} 다 같이 말해야 해.`;
      out.dialogue = top ? `${AG_TOPIC_NAME[top.topic] || "마을"} 문제, 고쳐 주세요!` : "우리 얘기 좀 들어 주세요!"; out.state_delta.satisfaction = 0; break;
    }
    default: out.thought = ev.text || ""; break;
  }
  return out;
}

/** 오늘의 마을 민심 요약(1~2줄, 규칙): 평균 만족도 + 가장 많이 퍼진 소문 */
function agRuleSummary(avg, top) {
  const a = Math.round(avg), face = a >= 75 ? "😄 아주 좋아요" : a >= 55 ? "🙂 괜찮아요" : a >= 35 ? "😐 그저 그래요" : a >= 30 ? "😣 속상해요" : "😡 화가 났어요";
  const t = top[0];
  if (!t) return `마을 민심 ${face}(${a}). 오늘은 크게 퍼진 소문이 없었어요.`;
  const tone = t.val > 0.2 ? "다들 반기는 분위기예요" : t.val < -0.2 ? "걱정하는 갈매미가 많아요" : "이야깃거리가 됐어요";
  return `마을 민심 ${face}(${a}). 「${t.text}」 소문이 ${t.n}번 퍼졌고 ${tone}.`;
}

export const AGB = Object.freeze({ AG_SENS, AG_SENS_OTHER, AG_HOP_K, agSens, agDelta, agPick01, agPickOf, agMoodWord, agHearSay, agTellSay, agRuleDecide, agRuleSummary });

