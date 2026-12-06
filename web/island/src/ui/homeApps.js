// 개편 R1 앱 화면(순수 HTML: DOM을 모름 → tests/homeapps.test.js).
//  · 📞 전화: 「연락처」 「최근 통화」 나눔 + 🥚 새 갈매미 부르기 줄(옛 🐦 갈매미 앱 + 🥚 소환 입구) · 최근 통화는 실제로 울린 전화만(R2)
//  · 💬 메시지(R2): 대화방 목록(☀️ 아침 모임 띠 + 갈매미·은행장·우체국 대화방 + 📰 마을 소식지) · 대화방 안(날짜 띠 + 얼굴 + 말풍선 + 바로 가기 단추, 입력 칸 없음)
//  · 🎒 배낭: 가진 것(내 가방) + 집에 놓기(옛 🛋️ 꾸미기)
//  · 📸 끼룩, 📷 카메라: 아직 없는 기능이라 「곧 열려요」 쪽(꾸민 자료 없음)
// 새로 쓰는 플레이어 글에는 가운뎃점과 괄호를 쓰지 않음(가독성 규칙). 이름은 모두 이스케이프.
import { kEsc, kSeg, kList, kEmpty, kCard } from "./phoneKit.js";
import { newsDay } from "../world/news.js";
import { roomMeta, visibleMsgs, unreadIn, isGullRoom, todayDigest, digestShown, realDayName, clockText, ROOM_CAP } from "../world/messages.js";
import { atKey } from "./qolViews.js";

// ---- 📞 전화
export const PHONE_TABS = [{ v: "contacts", label: "연락처" }, { v: "calls", label: "최근 통화" }];
/** 머리: 나눔 단추 + (연락처 쪽이면) 🥚 새 갈매미 부르기 줄. info = world.summonInfo() */
export function phoneTopHtml(tab, info = {}, gulls = 0) {
  const t = tab === "calls" ? "calls" : "contacts";
  const seg = kSeg(PHONE_TABS.map(x => ({ ...x, badge: x.v === "contacts" && info.can && info.count ? String(info.count) : "" })), t, { name: "ptab", label: "전화 쪽 고르기" });
  if (t !== "contacts" || !gulls) return seg;   // 갈매미가 없으면 빈 상태의 큰 단추 하나만
  const sub = info.can ? `지금 ${info.count || 1}마리 부를 수 있어요` : info.left ? "집을 더 지으면 부를 수 있어요" : "마을이 꽉 찼어요";
  return seg + kList([{ icon: "🥚", title: "새 갈매미 부르기", sub, attrs: { "data-call": "summon" } }]);
}
/** 갈매미가 하나도 없을 때(연락처 쪽) */
export const contactsEmptyHtml = () => kEmpty({ icon: "🥚", title: "아직 갈매미가 없어요", text: "집 한 채마다 갈매미 한 마리를 부를 수 있어요.", action: { label: "🥚 첫 갈매미 부르기", attrs: { "data-call": "summon" } } });
/** 「최근 통화」 빈 상태 */
export const callsEmptyHtml = () => kEmpty({ icon: "📞", title: "아직 걸려 온 전화가 없어요", text: "📞 급할 때만 와요, 하루 2통까지" });
/** 「최근 통화」: 실제로 울린 전화만(world.msgs.calls.log, 새 것부터). 줄을 누르면 그 대화방 */
export function callsHtml(box, now = Date.now()) {
  const log = [...(box?.calls?.log || [])].reverse(); if (!log.length) return callsEmptyHtml();
  return kList(log.map(c => ({ icon: c.ok ? "📞" : "📵", title: c.name, sub: `${c.out ? (c.ok ? "건 전화" : "안 받은 전화") : c.ok ? "받은 전화" : "못 받은 전화"}, ${c.topic}`, value: `${realDayName(c.at, now)} ${clockText(c.at)}`, attrs: { "data-thread": c.room } })),
    { head: "최근 통화", foot: "📞 오는 전화 하루 2통까지  📵 못 받으면 → 💬 메시지" });
}

// ---- 💬 메시지(개편 R2): 대화방 = 갈매미 한 마리씩 + 🏦 은행장 + ✉️ 우체국 + 📰 마을 소식지. 말은 world.msgs(world/messages.js)에 쌓인 것만
const HANGUL = /[가-힣]/, JOSA = /^(이랑|이에요|에게|한테|하고|이|가|은|는|을|를|와|과|의|에|도|랑|께|예요|네)/;
/** 소식 글에 이 이름이 낱말로 나오는가: 앞은 글 처음이거나 한글이 아니고, 뒤는 조사이거나 한글이 아님(「꽃」이 「벚꽃이」나 「꽃잎」에 걸리지 않게) */
export function mentions(text, name) {
  const s = String(text ?? ""), n = String(name ?? ""); if (!n) return false;
  for (let i = s.indexOf(n); i >= 0; i = s.indexOf(n, i + 1)) {
    const before = i ? s[i - 1] : "", after = s.slice(i + n.length);
    if (before && HANGUL.test(before)) continue;
    if (!after || !HANGUL.test(after[0]) || JOSA.test(after)) return true;
  }
  return false;
}
/** 쉬운 보기 글(🔧 자세히 보기가 꺼져 있으면 살림 속사정 소식은 거르고 진료비 꼬리를 뗌) */
export const newsVisible = (log, adv = false) => (log || []).filter(e => adv || !e.eco);
const easy = (t, adv) => (adv ? String(t) : String(t).replace(/[.,] (진료비|약값) 🪙\d+.*$/, ""));
/** 대화방 id 고르기: 예전 링크(갈매미 unitId 그대로)도 그 갈매미 방으로 */
export const roomIdOf = id => { const s = String(id ?? ""); return s === "news" || s === "bank" || s === "post" || isGullRoom(s) ? s : `u:${s}`; };
/** 지난 때: 방금 · n분 전 · n시간 전 · 어제 · n일 전 */
export function msgAgoText(at, now) {
  const m = Math.floor(Math.max(0, now - at) / 60000);
  if (m < 1) return "방금"; if (m < 60) return `${m}분 전`;
  const d = realDayName(at, now); return d === "오늘" ? `${Math.floor(m / 60)}시간 전` : d;
}
/** 대화방 목록 값(최근 순): [{ id, icon, name, last, at, unread }] — 📰 소식지는 따로 */
export function msgRoomsOf(w, { adv = false, jobIcon = () => "🐦" } = {}) {
  const box = w?.msgs; if (!box) return [];
  const out = [];
  for (const id of Object.keys(box.rooms)) {
    const list = visibleMsgs(box.rooms[id], adv); if (!list.length) continue;
    const m = list[list.length - 1], meta = roomMeta(w, id, jobIcon, box);
    out.push({ id, icon: meta.icon, name: meta.name, last: m.ev === "digest" ? `☀️ ${m.text}` : m.text, at: m.at, unread: unreadIn(box, id, adv) });
  }
  return out.sort((a, b) => b.at - a.at);
}
/** 소식지 줄 값 */
function newsRowOf(w, adv) {
  const log = newsVisible(w?.newsLog, adv), last = log[log.length - 1];
  return { icon: "📰", name: "마을 소식지", last: last ? easy(last.text, adv) : "아직 온 소식이 없어요", day: last?.day ?? null };
}
/** 날짜 이름: 오늘 · 어제 · n일 전(마을 날) */
const dayName = (day, today) => (day === today ? "오늘" : day === today - 1 ? "어제" : `${today - day}일 전`);
const faceHtml = (icon, cls = "m-face") => `<span class="${cls}" aria-hidden="true">${kEsc(icon)}</span>`;
/** 대화방 목록 HTML. now = 실제 시각(ms), dayKey = 오늘 날짜 열쇠(아침 모임 띠) */
export function msgListHtml(w, { adv = false, jobIcon = () => "🐦", now = Date.now(), dayKey = null } = {}) {
  const rooms = msgRoomsOf(w, { adv, jobIcon }), today = newsDay(w?.time || 0), news = newsRowOf(w, adv);
  const dig = dayKey && w?.msgs ? todayDigest(w.msgs, dayKey) : null;
  const top = dig ? `<button type="button" class="m-dig${dig.at > (w.msgs.seen.bank || 0) ? " new" : ""}" data-thread="bank"><span class="m-dic" aria-hidden="true">☀️</span><span class="m-dtx"><b>아침 모임 소식</b> ${kEsc(roomMeta(w, "bank").name)}, 오늘 이야기 3줄</span><i class="k-chev" aria-hidden="true">›</i></button>` : "";
  const row = r => `<button type="button" class="k-row m-room${r.unread ? " new" : ""}" data-thread="${kEsc(r.id)}">${faceHtml(r.icon, "k-ic m-rface")}<span class="k-tx"><b>${kEsc(r.name)}</b><span class="k-sub">${kEsc(r.last)}</span></span>` +
    `<span class="m-rside"><span class="k-val">${kEsc(msgAgoText(r.at, now))}</span>${r.unread ? `<b class="k-pill" aria-label="안 읽은 메시지 ${r.unread}개">${r.unread > 9 ? "9+" : r.unread}</b>` : ""}</span></button>`;
  const talk = rooms.length ? `<h4 class="k-h">대화</h4><div class="k-list">${rooms.map(row).join("")}</div>`
    : kCard(`<p class="m-none">아직 메시지가 없어요</p><p class="m-none">🐦 부탁과 고마움, 🏦 금고 소식이 와요</p>`);
  return top + talk + kList([{ icon: news.icon, title: news.name, sub: news.last, value: news.day != null ? dayName(news.day, today) : "", attrs: { "data-thread": "news" } }], { head: "마을" });
}
/** 말풍선 하나(받은 말). 전화 기록과 아침 모임 3줄은 모양이 조금 다름 */
function bubbleHtml(m, adv) {
  const lines = m.lines ? digestShown(m.lines, adv) : null;
  const body = lines ? `<b class="m-btitle">${kEsc(m.text)}</b><ul class="m-lines">${lines.map(l => `<li>${kEsc(l.t)}</li>`).join("")}</ul>` : `<span>${kEsc(m.text)}</span>`;
  const act = m.act ? `<button type="button" class="m-act" data-mact="${kEsc(atKey(m.act.at))}">${kEsc(m.act.label)}</button>` : "";
  return `<div class="m-bub${m.call ? ` m-call ${m.call}` : ""}${lines ? " m-digest" : ""}"><span class="m-ic" aria-hidden="true">${kEsc(m.icon)}</span><div class="m-btx">${body}${act}</div></div>`;
}
/** 대화방 안 HTML. thread = "news" | "bank" | "post" | "u:갈매미 id"(예전처럼 unitId만 줘도 됨) */
export function msgThreadHtml(w, thread, { adv = false, jobIcon = () => "🐦", jobName = () => "", now = Date.now() } = {}) {
  const today = newsDay(w?.time || 0);
  if (thread === "news") {
    const list = newsVisible(w?.newsLog, adv), head = `<p class="m-sub">📰 마을 <b>${today}일째</b>, 마을에서 일어난 큰일을 날마다 보내 줘요</p>`;
    if (!list.length) return head + kEmpty({ icon: "📰", title: "아직 온 소식이 없어요", text: "집을 짓거나 소원을 들어주면 소식이 와요." });
    const days = [...new Set(list.map(e => e.day))].sort((a, b) => a - b);
    const body = days.map(d => {
      const items = list.filter(e => e.day === d).sort((a, b) => a.t - b.t), top = items.reduce((m, e) => (e.weight > (m?.weight ?? -1) ? e : m), null);
      return `<div class="m-day" role="separator">${dayName(d, today)}, 마을 ${d}일째</div>` +
        items.map(e => `<div class="m-bub${e === top ? " top" : ""}"><span class="m-ic" aria-hidden="true">${kEsc(e.icon)}</span><span>${kEsc(easy(e.text, adv))}</span></div>`).join("");
    }).join("");
    return head + `<div class="m-thread" role="log" aria-label="마을 소식지 대화">${body}</div><p class="m-end">읽기만 해요. 최근 7일 소식이 남아요.</p>`;
  }
  const id = roomIdOf(thread), box = w?.msgs, meta = roomMeta(w, id, jobIcon, box), u = meta.u || null;
  if (isGullRoom(id) && meta.gone && !box?.rooms?.[id]) return kEmpty({ icon: "💬", title: "대화방을 찾을 수 없어요", text: "이 갈매미는 이제 마을에 없어요." });
  const head = u ? kCard(`<div class="m-who">${faceHtml(meta.icon)}<span class="m-wtx"><b>${kEsc(u.name)}</b><span class="k-sub">${kEsc(jobName(u))}</span></span></div>` +
      `<div class="m-acts three"><button type="button" class="go" data-mgo="meet" data-u="${kEsc(u.unitId)}">👋 만나러 가기</button><button type="button" data-mgo="call" data-u="${kEsc(u.unitId)}">📞 전화</button><button type="button" data-mgo="contact" data-u="${kEsc(u.unitId)}">👤 연락처</button></div>`, { cls: "m-head" })
    : kCard(`<div class="m-who">${faceHtml(meta.icon)}<span class="m-wtx"><b>${kEsc(meta.name)}</b><span class="k-sub">${id === "bank" ? "금고와 물가 소식, 아침 모임 3줄" : id === "post" ? "보름 할머니 엽서와 전화" : "이제 마을에 없는 갈매미예요"}</span></span></div>` +
      (id === "bank" ? `<div class="m-acts one"><button type="button" class="go" data-mact="a:bank">🏦 은행 열기</button></div>` : ""), { cls: "m-head" });
  const list = visibleMsgs(box?.rooms?.[id], adv);
  if (!list.length) return head + kEmpty({ icon: "💬", title: u ? `아직 ${u.name}에게 온 메시지가 없어요` : "아직 온 메시지가 없어요", text: u ? "부탁하거나 고마울 때 메시지를 보내요." : "소식이 생기면 여기로 와요." });
  let lastDay = null; const parts = [];
  for (const m of list) { const d = realDayName(m.at, now); if (d !== lastDay) { lastDay = d; parts.push(`<div class="m-day" role="separator">${d}</div>`); }
    parts.push(`<div class="m-row">${faceHtml(meta.icon, "m-face sm")}${bubbleHtml(m, adv)}</div>`); }
  return head + `<div class="m-thread" role="log" aria-label="${kEsc(meta.name)} 대화">${parts.join("")}</div><p class="m-end">최근 ${ROOM_CAP}개 메시지가 남아요.</p>`;
}
/** 대화방 제목(머리 막대) */
export const msgTitleOf = (w, thread) => (thread === "news" ? "마을 소식지" : roomMeta(w, roomIdOf(thread), undefined, w?.msgs).name || "메시지");

// ---- 🎒 배낭
/** 가진 것 한 줄의 종류 */
export function bagKindOf(id, { ITEMS = [], FURNITURE = {}, MATERIALS = [] } = {}) {
  const mat = MATERIALS.find(i => i.id === id); if (mat) return { icon: "🪵", kind: "재료", sub: "저장고에 넣어 공사에 써요" };
  const it = ITEMS.find(i => i.id === id);
  if (it?.furniture || (!it && FURNITURE[id])) return { icon: "🛋️", kind: "가구", sub: "집에 들어가 놓을 수 있어요" };
  if (it?.gift || it?.rareOf || it?.stampGift) return { icon: "🎁", kind: "선물", sub: "갈매미를 따라가며 건네요" };
  return { icon: "💎", kind: "보물", sub: "모아 두는 물건이에요" };
}
/** 🪵 장작을 저장고에 넣는 판(장작이 있을 때만). wood = world.firewoodInfo() { ok, have, room, reason } · today = world.shakeInfo() { wood, gave, left } */
export function bagWoodHtml(wood, today = null) {
  if (!wood || !(wood.have > 0)) return "";
  const dis = wood.ok ? "" : " disabled", one = Math.min(wood.have, wood.room);
  const btns = `<div class="bag-wood" role="group" aria-label="장작을 저장고에 넣기"><button type="button" class="go" data-wood="all"${dis}>🏚️ 저장고에 넣기 · ${wood.ok ? one : wood.have}개</button><button type="button" data-wood="one"${dis}>하나만</button></div>`;
  const note = wood.ok ? `<p class="m-none">🧱 저장고 공사 재료(나무)로 맡겨요. 마을에 주는 거라 돈은 안 받아요${wood.room < wood.have ? ` · 지금은 ${wood.room}개까지 들어가요` : ""}</p>` : `<p class="m-none">${kEsc(wood.reason)}</p>`;
  const t = today ? `<p class="m-none">🌲 오늘 흔들어 모은 장작 ${today.wood}개${today.left ? ` · ${today.left}개 더 모을 수 있어요` : " · 오늘은 넉넉히 모았어요"}${today.gave ? ` · 저장고에 ${today.gave}개 넣음` : ""}</p>` : "";
  return `<h4 class="k-h">🪵 장작 ${wood.have}개</h4>` + kCard(note + btns + t, { cls: "bag-woodc" });
}
/** 배낭 HTML. items = world.items, houses = [{ id, name, who, comfort }] (다 지은 집), cat = { ITEMS, FURNITURE, MATERIALS }, wood = bagWoodHtml 재료 { wood, today } */
export function bagHtml(items, houses, cat = {}, wood = null) {
  const nameOf = id => cat.ITEMS?.find(i => i.id === id)?.name || cat.MATERIALS?.find(i => i.id === id)?.name || cat.FURNITURE?.[id]?.name || id;
  const have = Object.entries(items || {}).filter(([, n]) => n > 0).map(([id, n]) => ({ id, n, ...bagKindOf(id, cat) }));
  const order = { 재료: -1, 가구: 0, 선물: 1, 보물: 2 }; have.sort((a, b) => order[a.kind] - order[b.kind] || nameOf(a.id).localeCompare(nameOf(b.id), "ko"));
  const mine = have.length ? kList(have.map(h => ({ icon: h.icon, title: nameOf(h.id), sub: `${h.kind}, ${h.sub}`, value: `${h.n}개` })), { head: `가진 것 ${have.length}가지` })
    : `<h4 class="k-h">가진 것</h4>` + kCard(`<p class="m-none">가방이 비었어요</p><p class="m-none">✨ 반짝이 줍기, 🌲 나무 흔들기, 🏵️ 도장 가게에서 바꾸기</p>`);
  const hs = (houses || []).map(h => ({ icon: "🏠", title: h.name, sub: `${h.who}, 아늑함 ${h.comfort}`, attrs: { "data-bag-house": h.id } }));
  const place = hs.length ? kList(hs, { head: "집에 놓기", foot: "🏠 집을 고르면 🛋️ 가구, 바닥, 벽지 꾸미기" })
    : `<h4 class="k-h">집에 놓기</h4>` + kCard(`<p class="m-none">🏠 다 지은 집이 없어요 → 지으면 꾸며요</p>`);
  return mine + (wood ? bagWoodHtml(wood.wood, wood.today) : "") + place;
}

// ---- 곧 열리는 앱
export const SOON_TEXT = {
  kiruk: { icon: "📸", title: "끼룩은 곧 열려요", text: "📸 갈매미들의 사진 일기. ⏳ 다음 업데이트에 열려요", action: { label: "💬 마을 소식지 보기", attrs: { "data-soon": "msg" } } },
  camera: { icon: "📷", title: "카메라는 곧 열려요", text: "📷 섬 사진 앨범과 액자. ⏳ 다음 업데이트에 열려요" },
};
export const soonHtml = app => kEmpty(SOON_TEXT[app] || { icon: "⏳", title: "곧 열려요" });
