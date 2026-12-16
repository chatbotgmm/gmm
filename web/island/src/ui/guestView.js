// ⛵ 부두 카드 · 🧳 손님 카드(순수: DOM을 모름 → node 시험 가능. hud.js가 houseCard 칸에 넣고 5Hz로 바뀐 칸만 고침).
//  · 부두 카드: 섬 이름(없으면 「부두」) · 별 줄 · 다음 배를 말로 · 손님 얼굴 줄(누르면 손님 카드) · 빈 집 몇 채에 묵을 수 있나
//  · 손님 카드: 이름 · 「조개섬에서 온 미식가」 · 바라는 것 줄(○/✓, ③은 ✨, 진행도) · 묵는 곳 · 떠날 때를 말로 · 보러 가기
//    · 반한 손님: 「여기 살고 싶대요 [좋아요] [다음에]」(떠날 때까지 남음) · 못 사는 까닭은 말로(빈 집이 생기면 · 오늘은 벌써 · 꽉 참)
//  · 부두 카드(★1부터): 섬 이름 바꾸기 단추 → 입력 칸(ren = true일 때)
//  · 글은 data/guests.js(BOAT_TEXT · GUEST_TEXT · WISH_TEXT). 한 줄에 괄호 없음, 시간은 말로(초·분을 쓰지 않음)
import { BUILDINGS } from "../data/catalog.js";
import { BOAT_TEXT, GUEST_TEXT, SETTLE_TEXT } from "../data/guests.js";
import { starsText, ISLAND_DEFAULT } from "../world/fame.js";
import { KIND_BY_ID, wishLabel, wishProg, guestHomeText, bedsFree, stayNeed, settleCheck } from "../world/guests.js";
import { nextBoatToday, boatTimeText, MAX_GUESTS } from "../world/boats.js";
import { FORM_EMOJI } from "./rewardFx.js";

const guvEsc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** 손님 얼굴: 종류 아이콘 */
export const guestIcon = g => KIND_BY_ID[g.kind]?.icon || "🧳";
/** 다음 배 한 줄 */
export function nextBoatLine(w) {
  const f = w.fame;
  if (!f.firstBoat) return BOAT_TEXT.firstSoon;
  if (w.guests.length >= (w.maxGuests ?? MAX_GUESTS)) return BOAT_TEXT.full;
  const time = boatTimeText();
  return (nextBoatToday(f.lastSlot, w.boatClock) ? BOAT_TEXT.nextToday : BOAT_TEXT.nextTomorrow).replace("{time}", time);
}
/** 떠날 때를 말로 */
export function leaveText(g) {
  if (g.state === "boat") return GUEST_TEXT.onBoat;
  if (g.ready) return GUEST_TEXT.leaving;
  return stayNeed(g) - (g.stayed || 0) <= 120 ? GUEST_TEXT.leaveSoon : GUEST_TEXT.leaveLater;
}
/** 묵는 곳 한 줄 */
export function stayText(w, g) {
  const b = g.bed && w.buildings.get(g.bed);
  return b ? GUEST_TEXT.stayBed.replace("{house}", BUILDINGS[b.defId]?.name ?? "빈 집") : GUEST_TEXT.stayDay;
}
/** 바라는 것 줄: [{ mark, icon, label, prog, done, dream }] */
export function wishRows(w, g) {
  return g.wishes.map(x => { const t = wishLabel(w, g, x), p = wishProg(w, g, x);
    return { mark: x.done ? "✅" : x.slot === 3 ? "✨" : "○", icon: t.icon, label: t.label, prog: p && !x.done ? `${p[0]}/${p[1]}` : "", done: !!x.done, dream: x.slot === 3 }; });
}
/** 「살고 싶대요」 칸(반한 손님만): 지금 될 수 있으면 [좋아요] [다음에], 아니면 까닭 한 줄 · 반하지 않았으면 "" */
export function settleRowHtml(w, g) {
  if (!g?.delight) return "";
  const c = settleCheck(w, g);
  if (c.ok) return `<div class="bc-settle"><p class="bc-line"><b>${guvEsc(SETTLE_TEXT.ask)}</b></p><button data-act="settle" data-id="${guvEsc(g.gid)}">${guvEsc(SETTLE_TEXT.yes)}</button><button class="ghost" data-act="later">${guvEsc(SETTLE_TEXT.later)}</button></div>`;
  const t = { room: SETTLE_TEXT.room, giant: SETTLE_TEXT.giant, today: SETTLE_TEXT.today, full: SETTLE_TEXT.full }[c.why];
  return t ? `<p class="bc-note">${guvEsc(t)}</p>` : "";
}
/** 섬 이름 칸(★1부터): 단추 또는 입력 칸(ren) */
export function islandRenHtml(w, ren = false) {
  if ((w.fame?.stars || 0) < 1) return "";
  if (!ren) return `<button class="ghost" data-act="ren">🪧 섬 이름 바꾸기</button>`;
  return `<form class="bc-ren" data-form="island"><input name="island" maxlength="8" aria-label="섬 이름, 8자까지" placeholder="섬 이름, 8자까지" value="${guvEsc(w.fame.islandName || ISLAND_DEFAULT)}"><button type="submit">확인</button><button type="button" class="ghost" data-act="renNo">취소</button><span class="dim bc-why"></span></form>`;
}
/** 부두 카드 { title, sub, parts } · ren: 섬 이름 입력 칸을 펼침 */
export function pierCardOf(w, { ren = false } = {}) {
  const f = w.fame, list = w.guests;
  const rows = list.length ? list.map(g => { const done = g.wishes.filter(x => x.done).length;
    return `<button class="bc-guest ghost" data-act="guest" data-id="${guvEsc(g.gid)}">${guestIcon(g)} <b>${guvEsc(g.name)}</b> <span class="dim">${guvEsc(KIND_BY_ID[g.kind]?.name ?? "")}</span> <em>${done}/${g.wishes.length}</em></button>`; }).join("")
    : `<p class="bc-note">${guvEsc(BOAT_TEXT.none)}</p>`;
  const beds = w.economy ? bedsFree(w) : 0, staying = list.some(g => g.bed), inn = [...w.buildings.values()].some(b => BUILDINGS[b.defId]?.inn && w.isDone(b));   // 게스트하우스가 있으면 침대 수로 말함
  return { title: `⛵ ${f.islandName || BOAT_TEXT.title}`, sub: starsText(f.stars),
    parts: [`<p class="bc-line">${guvEsc(nextBoatLine(w))}</p>`, `<div class="bc-guests">${rows}</div>`,
      `<p class="bc-note">${guvEsc(beds > 0 ? (inn ? BOAT_TEXT.bedsInn : BOAT_TEXT.beds).replace("{n}", beds) : staying ? (inn ? BOAT_TEXT.bedsFullInn : BOAT_TEXT.bedsFull) : BOAT_TEXT.noBeds)}</p>${beds > 0 ? "" : `<p class="bc-note">${guvEsc(BOAT_TEXT.bedTip)}</p>`}`,
      islandRenHtml(w, ren)].filter(Boolean) };
}
/** 손님 카드 { title, sub, parts } · 손님이 떠났으면 null */
export function guestCardOf(w, gid) {
  const g = w.guests.find(o => o.gid === gid); if (!g) return null;
  const rows = wishRows(w, g).map(r => `<div class="bc-line gw${r.done ? " done" : ""}">${r.mark} ${r.icon} ${guvEsc(r.label)}${r.prog ? ` <em>${r.prog}</em>` : ""}</div>`).join("");
  const form = g.form !== "기본" ? ` ${FORM_EMOJI[g.form] || ""} ${guvEsc(g.form)}` : "";
  const state = [stayText(w, g), g.delight ? GUEST_TEXT.delighted : "", leaveText(g)].filter(Boolean).map(guvEsc).join(". ");
  const go = g.state !== "boat" && g.state !== "inside" && g.x != null ? `<button class="ghost" data-act="gxz" data-x="${Math.floor(g.x)}" data-z="${Math.floor(g.z)}">📍 보러 가기</button>` : "";
  return { title: `${guestIcon(g)} ${g.name}`, sub: `${guestHomeText(g)}${form}`, parts: [`<div class="bc-wishes">${rows}</div>`, `<p class="bc-note">${state}</p>`, settleRowHtml(w, g), `${go}<button class="ghost" data-act="pier">⛵ 부두</button>`].filter(Boolean) };
}
