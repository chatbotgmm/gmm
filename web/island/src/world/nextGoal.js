// 👉 목표 줄의 「다음 한 가지」(순수 계산: DOM·화면·난수를 모름 → node 시험 가능).
//  언제: 목표 줄(ui/goalLine.js pickGoal)이 「기다리기」일 때만(지금 플레이어가 손쓸 평판 행동이 없음). 그때 빈 기다림 글 대신
//   지금 바로 할 수 있는 일 하나를 보여 주고, 누르면 그곳으로 데려감(hud.gotoAt: 갈매미 따라가기 · 건물로 가서 카드 · 칸 자리 · 앱).
//  보상 없음(안내만). pickGoal·famesim은 건드리지 않음 → famesim 결과가 그대로(famesim은 이 모듈을 부르지 않음).
//  고르는 차례(NEXT_SOURCES 표 순서, 앞이 먼저). 같은 차례 안에서도 정해진 순서로 골라 같은 상황이면 늘 같은 답(난수 없음):
//   1) 😟 떠날 마음 갈매미: 남은 시간이 가장 짧은 갈매미
//      맨 앞에 둔 까닭: 떠나면 되돌릴 수 없고(갈매미·정·이야기를 잃음) 마음을 돌릴 시간이 마을 하루쯤뿐임.
//      거들기·반짝이·부탁은 오늘 못 해도 내일 또 할 수 있지만 떠난 갈매미는 돌아오지 않음 → 가장 중요한 한 가지로 봄.
//   2) 🙋 거들기 판: 다 지은 병원에 누운 환자 · 목욕탕·카페·빵집에 든 손님(world.canShift · shiftGuests 판정 그대로). 오늘 수고비 상한이 찼으면 뺌
//   3) 💭 들어줄 소원: 손님 바람 ②③ · 주민 소원(fame.js FAME_ACT wishes와 같은 판정: 소원이 있으면 손쓸 수 있음)
//   4) ✨ 반짝이(지도에 있는 보통 반짝이, 이야기 조각은 숨은 재미라 빼고) → 🫧 꿈방울(밤, 자는 갈매미 위)
//   5) 🌱 밭: 💧 목마른 칸(자라는 중인데 DRY_BELOW 아래 — 늦게 자라니 먼저) → 🥕 다 자란 칸. 누르면 바로 밭 가꾸기(at.farm)
//      반짝이 뒤에 둔 까닭: 반짝이는 사라지지만 밭은 농부도 돌보고 기다려 줌. 부탁 앞에 둔 까닭: 지금 바로 손으로 할 수 있는 일이라
//   6) 📝 오늘의 부탁 가운데 남은 것(지금 할 수 있는 것만, daily.js dailyCan)
//   7) 🎁 내 주머니에 어떤 갈매미가 좋아한다고 알려진 선물이 있음(bond.js giftKnown이 2 — 모르는 취향은 넘겨짚지 않음) → 🎒 배낭을 그 물건을 고른 채로.
//      쓰다듬기보다 앞: 쓰다듬기는 늘 할 수 있지만 선물은 쌓아만 두면 쓸 데가 안 보임(사용자 말 「구경이 전부」)
//   8) ♥ 쓰다듬기 쉬는 시간이 끝났고 오늘 정이 더 오를 수 있는 갈매미(정이 가장 낮은 갈매미부터)
//   없으면 null → 목표 줄은 예전 기다림 글 그대로
import { BUILDINGS } from "../data/catalog.js";
import { josa } from "../util.js";
import * as SH from "./shift.js";
import { canPeek } from "./interiors.js";
import { petCoolLeft, petBondsLeft, giftables, giftKnown } from "./bond.js";
import { dailyCan } from "./daily.js";
import { WISH_BY_ID } from "./wishes.js";
import { isNightSparkle } from "./sparkles.js";
import { DRY_BELOW } from "./farming.js";

/** 목표 줄이 「다음 한 가지」를 다시 고르는 간격(ms). 목표 줄은 1초마다 보지만 이 셈은 3초마다(가볍게 · 글이 자꾸 바뀌지 않게) */
export const NEXT_EVERY = 3000;

/** 거들기 판을 할 수 있는 건물 표(앞이 먼저). kind = shift.js SHIFT_KINDS 열쇠.
 *  새 거들기 건물은 여기 한 줄씩 더하면 됨(shiftKindOf가 그 건물을 그 kind로 알려 주면 됨) */
export const SHIFT_SPOTS = [
  { kind: "clinic" },
  { kind: "bath" },
  { kind: "cafe" },     // 2단계: ☕ 주문 맞추기
  { kind: "bakery" },   // 2단계: 🥐 굽기 타이밍
  { kind: "library" },  // 3단계: 📚 책 제자리 꽂기
  { kind: "stage" },    // 3단계: 🎭 박자 맞추기
  { kind: "bank" },     // 3단계: 🏦 동전 세기
  { kind: "post" },     // 3단계: 📮 편지 나누기(들여다보기 방이 없어 섬에서 판 — island)
];

/** 떠날 마음 갈매미에게 해 줄 일(짧은 말). 정이 멀어짐·적응은 이야기, 살기 힘듦은 가장 힘든 살림 */
//  목표 줄은 휴대폰 390폭에서 한 줄로 잘리므로(말줄임) 글을 짧게: 그림 글자 + 스무 자 안팎
export const LEAVE_DO = { bond: "이야기해 봐요", adjust: "이야기해 봐요",
  starve: "먹을 것을 챙겨요", sleepOut: "집을 지어 줘요", noHome: "빈 집을 지어요", owed: "품삯을 줘요",
  hungry: "먹을 것을 늘려요", sick: "병원을 지어요", sickCare: "푹 쉬게 해 줘요", gloom: "마을을 꾸며요", hard: "살림을 챙겨요" };
//  sick(아파서 힘듦): 다 지은 병원이 이미 있으면 「병원을 지어요」는 맞지 않으니 sickCare로 바꿔 씀

const live = u => !!u && !u.sailing;
/** 1) 😟 떠날 마음 */
function nextLeave(w) {
  let best = null;
  for (const u of w.units || []) { const warn = u.lv?.warn; if (!warn || !live(u)) continue; if (!best || (warn.left ?? 0) < (best.lv.warn.left ?? 0)) best = u; }
  if (!best) return null; const warn = best.lv.warn;
  let key = warn.why === "hard" ? warn.detail : warn.why;
  if (key === "sick" && hasClinic(w)) key = "sickCare";
  const act = LEAVE_DO[key] || LEAVE_DO.hard;
  return { id: `leave:${best.unitId}`, src: "leave", icon: "😟", text: `${josa(best.name, "이", "가")} 떠나려 해요. ${act}`, at: { u: best.unitId } };
}
/** 다 지은 병원(침대가 있는 건물)이 있나 */
function hasClinic(w) {
  for (const b of w.buildings?.values?.() || []) if (BUILDINGS[b.defId]?.clinic && (w.isDone ? w.isDone(b) : true)) return true;
  return false;
}
/** 오늘 수고비 상한이 찼나(돈이 없는 섬은 수고비가 없으니 상한도 없음) */
export function shiftCapped(w) {
  if (!w.economy) return false;
  const P = w.monOn?.() ? w.bank?.mon?.P || 1 : 1, day = w.petKey ? w.petKey() : null;
  return SH.payLeft(SH.bookFor(w.shiftBook, day), P) <= 0;
}
/** 2) 🙋 거들기: 표 순서 → 손님이 많은 건물 → 손님 수가 같으면 먼저 지은 건물(buildings Map에 넣은 차례에서 앞선 것을 그대로 둠).
 *  id 글자 비교는 쓰지 않음: 건물 id가 "b9", "b10" 같은 글이라 글자 순이면 "b10"이 앞서 버림 */
function nextShift(w) {
  if (w.shift || shiftCapped(w)) return null;
  const all = [...(w.buildings?.values?.() || [])];
  for (const spot of SHIFT_SPOTS) {
    let best = null, bn = 0;
    for (const b of all) {
      if (SH.shiftKindOf(b.defId) !== spot.kind || !w.canShift(b) || !(canPeek(w, b) || SH.SHIFT_KINDS[spot.kind]?.island)) continue;
      const n = SH.SHIFT_KINDS[spot.kind]?.island ? (w.postHouses?.().length || 0) : w.shiftGuests({ bId: b.id, kind: spot.kind }).length;   // 📮 섬 판 손님은 편지 받을 집 주민(우체국 안 갈매미가 아님)
      if (n > bn) { best = b; bn = n; }
    }
    if (!best) continue;
    const k = SH.SHIFT_KINDS[spot.kind], name = BUILDINGS[best.defId]?.name || "건물";
    return { id: `shift:${best.id}`, src: "shift", icon: "🙋", text: `${name} ${josa(k.guest, "을", "를")} 거들어 볼까요?`, at: { b: best.id }, kind: spot.kind };
  }
  return null;
}
/** 3) 💭 소원: 떠날 때가 가까운 손님의 바람 → 먼저 빈 주민 소원 */
function nextWish(w) {
  const guests = (w.guests || []).filter(g => g.state !== "boat" && !g.ready && (g.wishes || []).some(x => !x.done && x.slot >= 2));
  if (guests.length) { const g = guests[0];
    return { id: `gwish:${g.gid}`, src: "wish", icon: "🧳", text: `손님 ${g.name}의 바람을 들어줘요`, at: { app: "town" } }; }
  for (const x of w.wishes || []) {
    const u = (w.units || []).find(o => o.unitId === x.unitId), d = WISH_BY_ID[x.id]; if (!u || !d) continue;
    return { id: `wish:${u.unitId}:${x.id}`, src: "wish", icon: d.icon || "💭", text: `${u.name}의 소원을 들어줘요`, at: { app: "msg" } };
  }
  return null;
}
/** 4) ✨ 반짝이(먼저 생긴 것) → 🫧 꿈방울. 글·그림 글자는 반짝이 자신의 종류로(isNightSparkle): 밤이어도 해 질 녘에 남은 낮 반짝이가 있고,
 *  밤 반짝이도 불 켜진 가로등이 없으면 바닷가·마을 칸에 생기니 자리는 말하지 않음(갈매미 차례). ctx.dreamers = 꿈방울이 떠 있는 갈매미(main.js Dreams.sleepers) */
function nextSpark(w, ctx) {
  let s = null; for (const o of w.sparkles || []) if (!o.story && (!s || o.id < s.id)) s = o;
  if (s) { const night = isNightSparkle(s);
    return { id: `spark:${s.id}`, src: "spark", icon: night ? "🌙" : "✨", text: night ? "밤 반짝이를 주우러 가요" : "반짝이가 있어요. 주우러 가요", at: { x: s.x, z: s.z } }; }
  const dz = (ctx.dreamers || []).filter(u => (w.units || []).includes(u))[0];
  if (dz) return { id: `dream:${dz.unitId}`, src: "dream", icon: "🫧", text: `${dz.name}의 꿈방울을 톡 눌러 봐요`, at: { u: dz.unitId } };
  return null;
}
/** 5) 🌱 밭: 가꿀 수 있는 밭(먼저 지은 차례) 가운데 목마른 칸이 있는 밭 → 다 자란 칸이 있는 밭. 지금 가꾸는 중이면 없음.
 *  다 자란 칸(검토 반영 — 농부가 곧 거둘 칸 하나로 목표 줄이 자꾸 바뀌어 부탁·쓰다듬기를 가리지 않게): 내가 심은 칸이 다 자랐거나,
 *  농부가 맡지 않은(claimed 없음) 다 자란 칸이 FARM_RIPE_MIN개 이상이거나, 농부가 없는 섬의 다 자란 칸 */
export const FARM_RIPE_MIN = 2;
function ripeCalls(w, plots) {
  const ripe = plots.filter(p => p.stage === "ripe"); if (!ripe.length) return false;
  if (ripe.some(p => p.crop)) return true;
  if (!(w.units || []).some(u => u.job === "farmer")) return true;
  return ripe.filter(p => !p.claimed).length >= FARM_RIPE_MIN;
}
function nextFarm(w) {
  if (w.farmHand || !w.canFarm) return null;
  const fields = [...(w.buildings?.values?.() || [])].filter(b => w.canFarm(b));
  for (const b of fields) if (w.fieldPlots(b).some(p => p.stage === "growing" && (p.moisture ?? 1) < DRY_BELOW))
    return { id: `farmDry:${b.id}`, src: "farm", icon: "💧", text: "밭이 말랐어요. 물 주러 가요", at: { b: b.id, farm: true } };
  for (const b of fields) if (ripeCalls(w, w.fieldPlots(b)))
    return { id: `farmRipe:${b.id}`, src: "farm", icon: "🥕", text: "밭에 다 자란 작물이 있어요", at: { b: b.id, farm: true } };
  return null;
}
/** 6) 📝 오늘의 부탁: 남은 것 가운데 지금 할 수 있는 첫 부탁. 글은 첫 「:」 앞까지만(「장식 하나 짓기: 화단, 벤치…」 → 「장식 하나 짓기」, 폰 세로 한 줄에 들게) */
function nextDaily(w) {
  const r = (w.daily?.reqs || []).find(o => o.have < o.need && dailyCan(o.id, w)); if (!r) return null;
  return { id: `daily:${r.id}`, src: "daily", icon: "📝", text: `부탁 ${r.have}/${r.need} ${String(r.text).split(":")[0].trim()}`, at: { app: "wish" } };
}
/** 7) 🎁 좋아하는 선물: 밖에 있는 갈매미 가운데 정이 낮은 갈매미부터(같으면 온 차례), 그 갈매미가 좋아한다고 알려진 첫 선물(가방 차례).
 *  가볍게: 갈매미 수 × 가진 선물 가짓수만 봄(3초마다) */
function nextGift(w) {
  const have = giftables(w).filter(g => g.kind === "item"); if (!have.length) return null;
  const us = (w.units || []).filter(u => live(u) && !u.insideBuildingId).map((u, i) => ({ u, i })).sort((a, b) => (a.u.bond || 0) - (b.u.bond || 0) || a.i - b.i);
  for (const { u } of us) { const g = have.find(o => giftKnown(u, o.id) === 2); if (!g) continue;
    return { id: `gift:${u.unitId}:${g.id}`, src: "gift", icon: "🎁", text: `${josa(u.name, "이", "가")} 좋아하는 ${josa(g.name, "이", "가")} 있어요`, at: { app: "bag", item: g.id } }; }
  return null;
}
/** 8) ♥ 쓰다듬기: 밖에 있는 갈매미 가운데 쉬는 시간이 끝났고 오늘 정이 더 오를 수 있는 갈매미(정이 낮은 순 → 먼저 온 순) */
function nextPet(w, ctx) {
  const now = ctx.now ?? (w.nowMs ? w.nowMs() : 0), day = w.petKey ? w.petKey() : null;
  let best = null;
  for (const u of w.units || []) {
    if (!live(u) || u.insideBuildingId || u.state === "Held") continue;
    if (petCoolLeft(u, now) > 0 || petBondsLeft(u, day) <= 0) continue;
    if (!best || (u.bond || 0) < (best.bond || 0)) best = u;
  }
  if (!best) return null;
  return { id: `pet:${best.unitId}`, src: "pet", icon: "♥", text: `${josa(best.name, "을", "를")} 쓰다듬어 줄까요?`, at: { u: best.unitId } };
}

/** 고르는 차례 표(앞이 먼저). 새 종류는 여기 한 줄 */
export const NEXT_SOURCES = [
  { id: "leave", pick: nextLeave },
  { id: "shift", pick: nextShift },
  { id: "wish", pick: nextWish },
  { id: "spark", pick: nextSpark },
  { id: "farm", pick: nextFarm },
  { id: "daily", pick: nextDaily },
  { id: "gift", pick: nextGift },
  { id: "pet", pick: nextPet },
];

/** 지금 할 수 있는 다음 한 가지 { id, src, icon, text, at } · 없으면 null. ctx: { now: 실제 ms(쓰다듬기 쉬는 시간), dreamers: 꿈방울 갈매미 } */
export function nextOne(w, ctx = {}) {
  if (!w) return null;
  for (const s of NEXT_SOURCES) { const r = s.pick(w, ctx); if (r) return r; }
  return null;
}
/** 목표 줄이 「다음 한 가지」로 바꿔 쓸 기다림인가: 기다림 줄 가운데 별이 막 오를 「준비됨」은 빼고.
 *  ★5 「유명한 마을이 됐어요」(id "top")도 바꿔 씀(일부러): 축하는 별이 오를 때 보상 화면·불꽃·소식으로 따로 보이고,
 *  ★5 뒤에는 목표 줄이 늘 같은 축하 글이면 들어와서 할 거리가 안 보임 → 사용자가 바란 「들어와서 할 만한 것」을 보이는 쪽을 고름 */
export const isWaitGoal = g => !!g && g.kind === "wait" && g.id !== "ready";
/** 목표 줄 글: 「🙋 일반병원 환자를 거들어 볼까요? ›」 */
export const nextLineText = n => n ? `${n.icon} ${n.text} ›` : "";
