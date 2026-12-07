// 개편 R1 앱 화면(순수 HTML: DOM을 모름 → tests/homeapps.test.js).
//  · 📞 전화: 「연락처」 「최근 통화」 나눔 + 🥚 새 갈매미 부르기 줄(옛 🐦 갈매미 앱 + 🥚 소환 입구) · 최근 통화는 실제로 울린 전화만(R2)
//  · 💬 메시지(R2, 메신저 관습으로 다시 짬): 대화방 목록(소제목 없는 한 목록, 오늘 아침 모임이 오면 은행장 방 📌 고정, 끝에 📰 소식 채널) · 대화방 안(프로필 소개 + 날짜 구분선 + 묶음 말풍선 + 통화는 가운데 작은 줄 + 아래 빠른 행동 칩, 자유 입력 칸 없음)
//  · 🎒 배낭: ui/bagView.js로 옮김(그림 격자 + 누르면 🎁 건네기 · 🏚️ 저장고 · 🏠 집에 놓기)
//  · 📸 끼룩, 📷 카메라: 아직 없는 기능이라 「곧 열려요」 쪽(꾸민 자료 없음)
// 새로 쓰는 플레이어 글에는 가운뎃점과 괄호를 쓰지 않음(가독성 규칙). 이름은 모두 이스케이프(말풍선 글은 kwHtml이 이스케이프).
import { kEsc, kSeg, kList, kEmpty, kCard } from "./phoneKit.js";
import { newsDay } from "../world/news.js";
import { roomMeta, visibleMsgs, unreadIn, isGullRoom, todayDigest, digestShown, realDayName, clockText, ROOM_CAP } from "../world/messages.js";
import { atKey } from "./qolViews.js";
import { kwHtml, kwDict } from "./talkKeys.js";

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
/** 통화 기록 말풍선의 옛 머리말(「통화했어요.」 「못 받은 전화예요.」)을 뗀 본문. 예전 저장 글에도 그대로 씀(world 글은 안 바꿈) */
export const callBody = t => String(t ?? "").replace(/^(통화했어요|못 받은 전화예요)\.\s*/, "");

/** 메신저식 통화 표시: 받은 전화 📞 음성 통화, 못 받은 전화 📵 부재중 전화 */
export const callLabel = call => (call === "ok" ? "📞 음성 통화" : "📵 부재중 전화");
/** 목록 미리보기 한 줄: 마지막 말. 통화면 📞 + 그 말, 못 받은 전화는 부재중 전화, 아침 모임은 ☀️ */
export function msgPreview(m) {
  if (!m) return "";
  if (m.call) { const b = callBody(m.text).trim(); return m.call === "ok" && b ? `📞 ${b}` : callLabel(m.call); }
  return m.ev === "digest" ? `☀️ ${m.text}` : m.text;
}
/** 대화방 목록 값(최근 순): [{ id, icon, name, last, at, unread }] — 📰 소식지는 따로 */
export function msgRoomsOf(w, { adv = false, jobIcon = () => "🐦" } = {}) {
  const box = w?.msgs; if (!box) return [];
  const out = [];
  for (const id of Object.keys(box.rooms)) {
    const list = visibleMsgs(box.rooms[id], adv); if (!list.length) continue;
    const m = list[list.length - 1], meta = roomMeta(w, id, jobIcon, box);
    out.push({ id, icon: meta.icon, name: meta.name, last: msgPreview(m), at: m.at, unread: unreadIn(box, id, adv) });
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
// ---- 프로필 그림(메신저 관습: 사람은 얼굴, 기관은 계정 그림). 갈매미는 갈매기 얼굴 + 오른쪽 아래 작은 직업 표, 바탕색은 갈매미마다 다름
const AV_TONES = ["#ffd9c2", "#cfe6ff", "#d6f0d0", "#f6d6ef", "#fff0b8", "#dcd6ff", "#c9efe9", "#ffe0e0"];
const avTone = seed => { let h = 0; for (const c of String(seed ?? "")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return AV_TONES[h % AV_TONES.length]; };
const GULL_SVG = `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M7 40c0-9 5-15 13-15s13 6 13 15z" fill="#9aa7b3"/><circle cx="20" cy="19" r="11" fill="#fff"/><path d="M27 18.5l9 2.2-9 2.3z" fill="#f2a33a"/><path d="M27 20.7l7 0.4-7 1.9z" fill="#d9822b"/><circle cx="23.5" cy="16.5" r="1.9" fill="#2f3a44"/><circle cx="24.1" cy="15.9" r=".6" fill="#fff"/></svg>`;
const ORG_AV = { bank: { bg: "#2e6b5e", icon: "🏦" }, post: { bg: "#b5473a", icon: "✉️" }, news: { bg: "#3b5f8f", icon: "📰" } };
/** 프로필 동그라미. id = 대화방 id, meta = roomMeta 값, size = "" | "sm" | "lg" */
export function avatarHtml(id, meta = {}, size = "") {
  const cls = `m-av${size ? ` ${size}` : ""}`, org = ORG_AV[id];
  if (org) return `<span class="${cls} org" style="background:${org.bg}" aria-hidden="true"><span class="m-avi">${kEsc(org.icon)}</span></span>`;
  const seed = meta.u?.unitId ?? String(id ?? "").replace(/^u:/, "");   // 떠난 뒤에도 같은 바탕색
  return `<span class="${cls}" style="background:${avTone(seed)}" aria-hidden="true">${GULL_SVG}${meta.gone ? "" : `<span class="m-avb">${kEsc(meta.icon || "🐦")}</span>`}</span>`;
}
/** 대화방 목록 HTML(메신저 관습: 소제목 없이 한 목록, 위에 📌 고정, 이름 줄 오른쪽 시각, 미리보기 줄 오른쪽 안 읽은 수). now = 실제 시각(ms), dayKey = 오늘 날짜 열쇠(오늘 아침 모임이 오면 은행장 방을 📌 고정) */
export function msgListHtml(w, { adv = false, jobIcon = () => "🐦", now = Date.now(), dayKey = null } = {}) {
  const rooms = msgRoomsOf(w, { adv, jobIcon }), today = newsDay(w?.time || 0), news = newsRowOf(w, adv);
  const dig = dayKey && w?.msgs ? todayDigest(w.msgs, dayKey) : null;
  const pinned = dig ? rooms.filter(r => r.id === "bank") : [], rest = rooms.filter(r => !pinned.includes(r));
  const digNew = !!dig && dig.at > (w.msgs.seen?.bank || 0);   // 아직 안 읽은 오늘 아침 모임: 뒤에 다른 말이 와도 고정 줄 미리보기는 ☀️
  const row = (r, pin) => { const meta = roomMeta(w, r.id, jobIcon, w?.msgs);
    const side = r.unread ? `<b class="k-pill m-unread" aria-label="안 읽은 메시지 ${r.unread}개">${r.unread > 99 ? "99+" : r.unread}</b>` : "";
    const prev = pin && digNew ? msgPreview(dig) : r.last;
    return `<button type="button" class="m-room${r.unread ? " new" : ""}${pin ? " pin" : ""}" data-thread="${kEsc(r.id)}">${avatarHtml(r.id, meta)}` +
      `<span class="m-rmain"><span class="m-rtop"><b class="m-rname">${kEsc(r.name)}</b>${pin ? `<span class="m-pin" aria-label="고정한 대화">📌</span>` : ""}<span class="m-rtime">${kEsc(msgAgoText(r.at, now))}</span></span>` +
      `<span class="m-rbot"><span class="m-rprev">${kEsc(prev)}</span>${side}</span></span></button>`; };
  const newsRow = `<button type="button" class="m-room chan" data-thread="news">${avatarHtml("news")}<span class="m-rmain"><span class="m-rtop"><b class="m-rname">${kEsc(news.name)}</b><span class="m-tag">소식</span><span class="m-rtime">${news.day != null ? dayName(news.day, today) : ""}</span></span>` +
    `<span class="m-rbot"><span class="m-rprev">${kEsc(news.last)}</span></span></span></button>`;
  const none = rooms.length ? "" : `<div class="m-empty"><p class="m-none">아직 메시지가 없어요</p><p class="m-none">🐦 부탁과 고마움, 🏦 금고 소식이 와요</p></div>`;
  return `${none}<div class="m-rooms">${pinned.map(r => row(r, true)).join("")}${rest.map(r => row(r, false)).join("")}${newsRow}</div>`;
}
/** 말풍선 하나(받은 말). 전화 기록과 아침 모임 3줄은 모양이 조금 다름 */
//  핵심 낱말(갈매미 이름 · 건물 · 물건 · 🪙 금액 …)은 굵게 + 강조색(ui/talkKeys.js, 한 줄에 2개까지). 이미 굵은 아침 모임 제목은 그대로
function bubbleHtml(m, adv, kd) {
  const lines = m.lines ? digestShown(m.lines, adv) : null;
  const body = lines ? `<b class="m-btitle">${kEsc(m.text)}</b><ul class="m-lines">${lines.map(l => `<li>${kwHtml(l.t, kd)}</li>`).join("")}</ul>` : `<span>${kwHtml(m.text, kd)}</span>`;
  const act = m.act ? `<button type="button" class="m-act" data-mact="${kEsc(atKey(m.act.at))}">${kEsc(m.act.label)}</button>` : "";
  return `<div class="m-bub${m.call ? ` m-call ${m.call}` : ""}${lines ? " m-digest" : ""}"><span class="m-ic" aria-hidden="true">${kEsc(m.icon)}</span><div class="m-btx">${body}${act}</div></div>`;
}
/** 같은 사람이 이 시간 안에 이어 보낸 말은 한 묶음(얼굴과 이름은 첫 말에만, 시각은 끝 말에만) */
export const GROUP_GAP_MS = 5 * 60000;
/** 대화방 아래 빠른 행동 칩(입력 칸 자리: 자유 입력은 없어서 이미 있는 행동으로) */
function composeHtml(id, u) {
  const chips = u ? `<button type="button" class="go" data-mgo="meet" data-u="${kEsc(u.unitId)}">👋 만나러 가기</button><button type="button" data-mgo="call" data-u="${kEsc(u.unitId)}">📞 전화</button><button type="button" data-mgo="contact" data-u="${kEsc(u.unitId)}">👤 연락처</button>`
    : id === "bank" ? `<button type="button" class="go" data-mact="a:bank">🏦 은행 열기</button>`
    : id === "post" ? `<button type="button" class="go" data-mact="a:story">🗝️ 비밀 수첩 열기</button>` : "";
  return chips ? `<div class="m-compose" role="group" aria-label="빠른 행동">${chips}</div>` : "";
}
/** 대화방 안 HTML. thread = "news" | "bank" | "post" | "u:갈매미 id"(예전처럼 unitId만 줘도 됨) */
export function msgThreadHtml(w, thread, { adv = false, jobIcon = () => "🐦", jobName = () => "", now = Date.now() } = {}) {
  const today = newsDay(w?.time || 0);
  if (thread === "news") {
    const list = newsVisible(w?.newsLog, adv), head = `<div class="m-intro">${avatarHtml("news", {}, "lg")}<b>마을 소식지</b><span>📰 마을 <b>${today}일째</b>, 마을에서 일어난 큰일을 날마다 보내 줘요</span></div>`;
    if (!list.length) return `<div class="m-chat">${head}${kEmpty({ icon: "📰", title: "아직 온 소식이 없어요", text: "집을 짓거나 소원을 들어주면 소식이 와요." })}</div>`;
    const days = [...new Set(list.map(e => e.day))].sort((a, b) => a - b);
    const body = days.map(d => {
      const items = list.filter(e => e.day === d).sort((a, b) => a.t - b.t), top = items.reduce((m, e) => (e.weight > (m?.weight ?? -1) ? e : m), null);
      return `<div class="m-day" role="separator">${dayName(d, today)}, 마을 ${d}일째</div>` +
        items.map(e => `<div class="m-bub${e === top ? " top" : ""}"><span class="m-ic" aria-hidden="true">${kEsc(e.icon)}</span><span>${kEsc(easy(e.text, adv))}</span></div>`).join("");
    }).join("");
    return `<div class="m-chat chan">${head}<div class="m-thread" role="log" aria-label="마을 소식지 대화">${body}</div><p class="m-end">읽기만 해요. 최근 7일 소식이 남아요.</p></div>`;
  }
  const id = roomIdOf(thread), box = w?.msgs, meta = roomMeta(w, id, jobIcon, box), u = meta.u || null;
  if (isGullRoom(id) && meta.gone && !box?.rooms?.[id]) return kEmpty({ icon: "💬", title: "대화방을 찾을 수 없어요", text: "이 갈매미는 이제 마을에 없어요." });
  const name = u ? u.name : meta.name, sub = u ? jobName(u) : id === "bank" ? "금고와 물가 소식, 아침 모임 3줄" : id === "post" ? "보름 할머니 엽서와 전화" : "이제 마을에 없는 갈매미예요";
  const intro = `<div class="m-intro">${avatarHtml(id, meta, "lg")}<b>${kEsc(name)}</b>${sub ? `<span>${kEsc(sub)}</span>` : ""}<span class="m-keep">최근 ${ROOM_CAP}개 메시지가 남아요</span></div>`;
  const list = visibleMsgs(box?.rooms?.[id], adv), compose = composeHtml(id, u);
  if (!list.length) return `<div class="m-chat">${intro}${kEmpty({ icon: "💬", title: u ? `아직 ${u.name}에게 온 메시지가 없어요` : "아직 온 메시지가 없어요", text: u ? "부탁하거나 고마울 때 메시지를 보내요." : "소식이 생기면 여기로 와요." })}${compose}</div>`;
  const parts = [], kd = kwDict(w); let lastDay = null;
  list.forEach((m, i) => {
    const d = realDayName(m.at, now), prev = list[i - 1], next = list[i + 1];
    if (d !== lastDay) { lastDay = d; parts.push(`<div class="m-day" role="separator">${d}</div>`); }
    if (m.call) parts.push(`<div class="m-sys ${m.call}"><span>${callLabel(m.call)}</span><time>${kEsc(clockText(m.at))}</time></div>`);   // 통화 기록: 가운데 작은 줄
    const first = !prev || !!m.call || !!prev.call || realDayName(prev.at, now) !== d || m.at - prev.at > GROUP_GAP_MS;
    const last = !next || !!next.call || realDayName(next.at, now) !== d || next.at - m.at > GROUP_GAP_MS;
    const shown = m.call ? { ...m, text: callBody(m.text).trim() } : m;
    if (m.call && !shown.text && !m.act) return;   // 남은 말도 단추도 없는 통화는 가운데 줄만   // 말풍선 글은 bubbleHtml이 그대로 그림(이름과 인자 그대로)
    parts.push(`<div class="m-row${first ? " first" : " cont"}">${first ? avatarHtml(id, meta, "sm") : `<span class="m-avgap" aria-hidden="true"></span>`}<div class="m-col">` +
      `${first ? `<span class="m-name">${kEsc(name)}</span>` : ""}<div class="m-bline">${bubbleHtml(shown, adv, kd)}${last ? `<time class="m-time">${kEsc(clockText(m.at))}</time>` : ""}</div></div></div>`);
  });
  return `<div class="m-chat">${intro}<div class="m-thread" role="log" aria-label="${kEsc(meta.name)} 대화">${parts.join("")}</div>${compose}</div>`;
}
/** 대화방 제목(머리 막대) */
export const msgTitleOf = (w, thread) => (thread === "news" ? "마을 소식지" : roomMeta(w, roomIdOf(thread), undefined, w?.msgs).name || "메시지");

// ---- 🎒 배낭: 그림 격자와 바로 쓰기 판은 ui/bagView.js(목록을 읽기만 하던 옛 줄 목록은 걷어 냄)

// ---- 곧 열리는 앱
export const SOON_TEXT = {
  kiruk: { icon: "📸", title: "끼룩은 곧 열려요", text: "📸 갈매미들의 사진 일기. ⏳ 다음 업데이트에 열려요", action: { label: "💬 마을 소식지 보기", attrs: { "data-soon": "msg" } } },
  camera: { icon: "📷", title: "카메라는 곧 열려요", text: "📷 섬 사진 앨범과 액자. ⏳ 다음 업데이트에 열려요" },
};
export const soonHtml = app => kEmpty(SOON_TEXT[app] || { icon: "⏳", title: "곧 열려요" });
