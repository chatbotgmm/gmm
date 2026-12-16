// 개편 R1 앱 화면(순수 HTML: DOM을 모름 → tests/homeapps.test.js).
//  · 📞 전화(폰 전화 앱 관습): 아래 탭 ⭐ 즐겨찾기 · 🕘 최근 통화 · 👤 연락처 + 🥚 새 갈매미 부르기 한 줄 · 최근 통화는 실제로 울린 전화와 내가 건 전화만
//  · 💬 메시지(R2, 메신저 관습으로 다시 짬): 대화방 목록(소제목 없는 한 목록, 오늘 아침 모임이 오면 은행장 방 📌 고정, 끝에 📰 소식 채널) · 대화방 안(프로필 소개 + 날짜 구분선 + 묶음 말풍선 + 통화는 가운데 작은 줄 + 아래 빠른 행동 칩, 자유 입력 칸 없음)
//  · 🎒 배낭: ui/bagView.js로 옮김(그림 격자 + 누르면 🎁 건네기 · 🏚️ 저장고 · 🏠 집에 놓기)
//  · 📷 카메라: 아직 없는 기능이라 「곧 열려요」 쪽(꾸민 자료 없음). 📸 끼룩은 ui/kirukView.js
// 새로 쓰는 플레이어 글에는 가운뎃점과 괄호를 쓰지 않음(가독성 규칙). 이름은 모두 이스케이프(말풍선 글은 kwHtml이 이스케이프).
import { kEsc, kEmpty } from "./phoneKit.js";
import { newsDay } from "../world/news.js";
import { roomMeta, visibleMsgs, unreadIn, isGullRoom, todayDigest, digestShown, realDayName, clockText, ROOM_CAP } from "../world/messages.js";
import { atKey } from "./qolViews.js";
import { kwHtml, kwDict } from "./talkKeys.js";

// ---- 📞 전화(진짜 폰 전화 앱 관습): 아래 탭 ⭐ 즐겨찾기 · 🕘 최근 통화 · 👤 연락처(키패드 없음 — 번호가 없는 게임)
//  · 연락처: 둥근 얼굴 + 이름 한 줄, 가나다 머리글, 맨 위 🥚 새 갈매미 부르기 한 줄, 오른쪽 초록 📞 단추(바로 통화 카드). 돈·숫자·하는 일 글은 목록에서 빼고 상세에서
//    정은 작은 ♥ 색(하트 단계), 손쓸 일(배고픔·아픔)만 작은 그림 배지
//  · 즐겨찾기: 나와의 정(u.bond)이 있는 갈매미 위에서 6마리까지(저장 필드 없이 자동) 큰 원형 얼굴 격자, 누르면 바로 전화
//  · 최근 통화: 들어옴·나감·못 받음 화살표 그림, 못 받은 전화는 빨간 이름, 같은 상대·같은 종류가 이어지면 한 줄에 수 알약, 오른쪽 📞 다시 걸기
export const PHONE_TABS = [{ v: "fav", icon: "⭐", label: "즐겨찾기" }, { v: "calls", icon: "🕘", label: "최근 통화" }, { v: "contacts", icon: "👤", label: "연락처" }];
export const FAV_MAX = 6;
const tabOf = t => (PHONE_TABS.some(x => x.v === t) ? t : "contacts");
/** 아래 탭 막대. info = world.summonInfo(): 부를 수 있으면 👤 연락처에 수 알약 */
export function phoneTabsHtml(tab, info = {}) {
  const t = tabOf(tab);
  return `<nav class="ph-tabs" role="tablist" aria-label="전화 쪽 고르기">${PHONE_TABS.map(x => { const on = x.v === t, badge = x.v === "contacts" && info.can && info.count ? `<b class="k-pill ph-tb" aria-label="새 갈매미 ${info.count}마리 부를 수 있어요">${info.count}</b>` : "";
    return `<button type="button" class="ph-tab${on ? " on" : ""}" role="tab" aria-selected="${on}" data-ptab="${x.v}"><span class="ph-ti" aria-hidden="true">${x.icon}</span><span class="ph-tl">${x.label}</span>${badge}</button>`; }).join("")}</nav>`;
}
/** 머리: 연락처 쪽이면 🥚 새 갈매미 부르기 한 줄(내 카드 자리). 오른쪽은 부를 수 있는 수 알약, 못 부르면 짧은 까닭 그림 */
export function phoneTopHtml(tab, info = {}, gulls = 0) {
  if (tabOf(tab) !== "contacts" || !gulls) return "";   // 갈매미가 없으면 빈 상태의 큰 단추 하나만
  const why = info.can ? "" : info.left ? "집을 더 지으면 부를 수 있어요" : "마을이 꽉 찼어요";
  const side = info.can ? `<b class="k-pill c-cnt" aria-label="지금 ${info.count || 1}마리 부를 수 있어요">${info.count || 1}</b>` : info.left ? `<span class="c-why" role="img" aria-label="${why}">🏠</span>` : `<span class="c-why">꽉 찼어요</span>`;
  return `<button type="button" class="c-summon${info.can ? "" : " off"}" data-call="summon"><span class="c-egg" aria-hidden="true">🥚</span><b>새 갈매미 부르기</b>${side}</button>`;
}
/** 갈매미가 하나도 없을 때(연락처 쪽) */
export const contactsEmptyHtml = () => kEmpty({ icon: "🥚", title: "아직 갈매미가 없어요", text: "집 한 채마다 갈매미 한 마리를 부를 수 있어요.", action: { label: "🥚 첫 갈매미 부르기", attrs: { "data-call": "summon" } } });
// 이름 가나다 머리글: 한글 첫소리(된소리는 예사소리 칸으로), 한글이 아니면 #
const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ", CHO_FOLD = { ㄲ: "ㄱ", ㄸ: "ㄷ", ㅃ: "ㅂ", ㅆ: "ㅅ", ㅉ: "ㅈ" };
export function nameIndex(name) {
  const c = String(name ?? "").codePointAt(0) ?? 0;
  if (c >= 0xac00 && c <= 0xd7a3) { const ch = CHO[Math.floor((c - 0xac00) / 588)]; return CHO_FOLD[ch] || ch; }
  if (c >= 0x3131 && c <= 0x314e) { const ch = String.fromCodePoint(c); return CHO_FOLD[ch] || (CHO.includes(ch) ? ch : "#"); }
  return "#";
}
const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : String(a.id) < String(b.id) ? -1 : 1);   // 코드 순 = 가나다 순(기기 로캘과 상관없이 같음)
const HEART_WORD = ["", "아는 사이", "정든 사이", "소중한 사이"];
/** 정 단계 → 작은 ♥(0단계는 없음) */
const heartHtml = s => (s > 0 ? `<span class="c-heart" data-s="${s}" aria-hidden="true">♥</span>` : "");
/** 손쓸 일 그림 배지: 아픔(병 그림) · 배고픔 😣 */
const careHtml = g => `${g.sick ? `<span class="c-care" aria-hidden="true">${kEsc(g.sick)}</span>` : ""}${g.hungry ? `<span class="c-care" aria-hidden="true">😣</span>` : ""}`;
const careWords = g => [g.sick ? "아파요" : "", g.hungry ? "배고파요" : ""].filter(Boolean);
const gullAv = (g, size = "") => avatarHtml(`u:${g.id}`, { u: { unitId: g.id }, icon: g.icon }, size);
const PHONE_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6.6 10.8a15.2 15.2 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1z"/></svg>`;
const dialBtn = (id, name) => `<button type="button" class="c-dial" data-dial="${kEsc(id)}" aria-label="${kEsc(name)}에게 전화">${PHONE_SVG}</button>`;
/** 연락처 목록(한글 이름 가나다 순, 한글이 아닌 이름은 끝 # 칸). gulls = [{ id, name, icon(직업 그림), stage(정 하트 단계 0~3), hungry, sick(병 그림 또는 "") }], follow = 따라가는 갈매미 id */
export function contactsHtml(gulls, { follow = null } = {}) {
  const hash = g => (nameIndex(g.name) === "#" ? 1 : 0), list = [...(gulls || [])].sort((a, b) => hash(a) - hash(b) || byName(a, b)); let head = null; const out = [];
  for (const g of list) {
    const ix = nameIndex(g.name); if (ix !== head) { head = ix; out.push(`<div class="c-idx" aria-hidden="true">${kEsc(ix)}</div>`); }
    const label = [g.name, HEART_WORD[g.stage] || "", ...careWords(g)].filter(Boolean).join(", ");
    out.push(`<div class="c-row${follow != null && String(follow) === String(g.id) ? " on" : ""}" role="listitem"><button type="button" class="c-main" data-gull="${kEsc(g.id)}" aria-label="${kEsc(label)}">${gullAv(g)}<span class="c-name">${kEsc(g.name)}</span>${careHtml(g)}${heartHtml(g.stage)}</button>${dialBtn(g.id, g.name)}</div>`);
  }
  return `<div class="c-list" role="list" aria-label="연락처">${out.join("")}</div>`;
}
/** 즐겨찾기로 고를 갈매미: 나와의 정(bond)이 있는 갈매미를 정 높은 순(같으면 이름 순)으로 FAV_MAX마리까지 */
export const favPick = gulls => [...(gulls || [])].filter(g => (g.bond || 0) > 0).sort((a, b) => (b.bond || 0) - (a.bond || 0) || byName(a, b)).slice(0, FAV_MAX);
/** ⭐ 즐겨찾기: 큰 원형 얼굴 격자, 누르면 바로 전화. gulls = 연락처와 같은 값 + bond */
export function favHtml(gulls) {
  const fav = favPick(gulls);
  if (!fav.length) return kEmpty({ icon: "⭐", title: "아직 즐겨찾기가 없어요", text: "🎁 선물하고 ♥ 쓰다듬으면 정이 쌓여 여기 모여요" });
  return `<div class="fv-grid" role="list" aria-label="즐겨찾기">${fav.map(g => `<button type="button" class="fv-tile" role="listitem" data-dial="${kEsc(g.id)}" aria-label="${kEsc([g.name, HEART_WORD[g.stage] || "", ...careWords(g)].filter(Boolean).join(", "))}, 누르면 전화">` +
    `<span class="fv-av">${gullAv(g, "lg")}<span class="fv-call" aria-hidden="true">${PHONE_SVG}</span></span><span class="fv-name">${heartHtml(g.stage)}<span class="fv-nm">${kEsc(g.name)}</span></span></button>`).join("")}</div>` +
    `<p class="fv-foot">⭐ 정이 깊은 갈매미가 저절로 모여요</p>`;
}
/** 「최근 통화」 빈 상태 */
export const callsEmptyHtml = () => kEmpty({ icon: "📞", title: "아직 걸려 온 전화가 없어요", text: "📞 급할 때만 와요, 하루 2통까지" });
/** 통화 종류: 나감(내가 건 전화, 받든 안 받든) · 들어옴(받은 전화) · 못 받음(걸려 왔는데 못 받은 전화) */
export const callKind = c => (c.out ? "out" : c.ok ? "in" : "missed");
const KIND_WORD = { out: "건 전화", in: "받은 전화", missed: "부재중 전화" };
const ARROW = { out: `<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4 12 12 4M6 4h6v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  in: `<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M12 4 4 12M4 6v6h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>` };
/** 새 것부터, 같은 상대 + 같은 종류가 이어지면 한 묶음 { c(가장 새 기록), kind, n } */
export function callGroups(log) {
  const out = [];
  for (const c of [...(log || [])].reverse()) { const k = callKind(c), last = out[out.length - 1];
    if (last && last.c.room === c.room && last.kind === k) last.n++; else out.push({ c, kind: k, n: 1 }); }
  return out;
}
/** 「최근 통화」: 실제로 울린 전화와 내가 건 전화만(world.msgs.calls.log). 줄 = 얼굴 + 이름(묶음 수 알약) 위, 화살표 + 시각 아래(390px 폰에서 긴 이름이 잘리지 않게). 줄을 누르면 그 대화방, 아직 마을에 있는 갈매미면 오른쪽 📞 다시 걸기.
 *  w(있으면) = 얼굴과 다시 걸 갈매미를 찾을 세계, jobIcon = 직업 그림 */
export function callsHtml(box, now = Date.now(), { w = null, jobIcon = () => "🐦" } = {}) {
  const groups = callGroups(box?.calls?.log); if (!groups.length) return callsEmptyHtml();
  const rows = groups.map(({ c, kind, n }) => {
    const meta = w ? roomMeta(w, c.room, jobIcon, box) : {}, u = meta.u && !meta.gone ? meta.u : null;
    const day = realDayName(c.at, now), when = day === "오늘" ? clockText(c.at) : day;
    const label = `${c.name}, ${KIND_WORD[kind]}${n > 1 ? ` ${n}번` : ""}, ${day === "오늘" ? "" : day + " "}${clockText(c.at)}`;
    const av = w ? avatarHtml(c.room, meta, "sm") : `<span class="m-av sm cl-ic" aria-hidden="true">${kEsc(c.icon || "📞")}</span>`;
    return `<div class="cl-row ${kind}" role="listitem"><button type="button" class="cl-main" data-thread="${kEsc(c.room)}" aria-label="${kEsc(label)}">${av}` +
      `<span class="cl-tx"><span class="cl-top"><span class="cl-name">${kEsc(c.name)}</span>${n > 1 ? `<b class="cl-n" aria-hidden="true">${n}</b>` : ""}</span>` +
      `<span class="cl-sub"><span class="cl-dir ${kind}" aria-hidden="true">${ARROW[kind === "out" ? "out" : "in"]}</span><time class="cl-time">${kEsc(when)}</time></span></span></button>` +
      `${u ? dialBtn(u.unitId, u.name) : `<span class="c-dialgap" aria-hidden="true"></span>`}</div>`;
  });
  return `<div class="cl-list" role="list" aria-label="최근 통화">${rows.join("")}</div>`;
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
/** 갈매미 얼굴 사진: uid → 찍어 둔 프로필 사진 data URL 또는 null(main.js가 끼룩 프로필로 채움. 없으면 그림 얼굴) */
let AV_PHOTO = null;
/** main.js가 끼룩 프로필 사진 찾기를 넣음(모듈 바깥에서 let을 바로 바꿀 수 없어서) */
export function setAvPhoto(fn) { AV_PHOTO = fn; }
export function avatarHtml(id, meta = {}, size = "") {
  const cls = `m-av${size ? ` ${size}` : ""}`, org = ORG_AV[id];
  if (org) return `<span class="${cls} org" style="background:${org.bg}" aria-hidden="true"><span class="m-avi">${kEsc(org.icon)}</span></span>`;
  const seed = meta.u?.unitId ?? String(id ?? "").replace(/^u:/, "");   // 떠난 뒤에도 같은 바탕색
  const gull = !!meta.u || String(id ?? "").startsWith("u:"), pic = gull && !meta.gone && AV_PHOTO ? AV_PHOTO(String(seed)) : null;   // 📸 끼룩에서 고른 프로필 사진이 있으면 그 사진
  return `<span class="${cls}" style="background:${avTone(seed)}" aria-hidden="true"${gull ? ` data-avu="${kEsc(seed)}"` : ""}>${pic ? `<img class="m-avimg" src="${pic}" alt="" decoding="async">` : GULL_SVG}${meta.gone ? "" : `<span class="m-avb">${kEsc(meta.icon || "🐦")}</span>`}</span>`;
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
    const bd = (w?.agents?.board || []).slice(-3).reverse(), pr = w?.agents?.protest;   // 📌 마을 게시판(agents/townOpinion.js): 하루가 끝날 때마다 「오늘의 마을 민심」 · 많이 퍼진 소문 Top 3
    const board = `<section class="m-board" aria-label="마을 게시판"><b>📌 마을 게시판</b>${pr ? `<p class="m-bd-pr">✊ 오늘 갈매미들이 광장에 모여 항의하고 있어요</p>` : ""}${bd.length ? bd.map((e, i) => `<div class="m-bd-e"><span class="m-bd-d">${dayName(e.day, today)}, 마을 ${e.day}일째 · 만족도 ${e.avg}</span><p>${kEsc(e.text)}</p>${i === 0 && e.top?.length ? `<ol>${e.top.map(t => `<li>🗣️ ${kEsc(t.text)} <span class="m-bd-n">${t.n}번</span></li>`).join("")}</ol>` : ""}</div>`).join("") : `<p class="m-bd-none">하루가 끝나면 오늘의 마을 민심이 붙어요</p>`}</section>`;
    if (!list.length) return `<div class="m-chat">${head}${board}${kEmpty({ icon: "📰", title: "아직 온 소식이 없어요", text: "집을 짓거나 소원을 들어주면 소식이 와요." })}</div>`;
    const days = [...new Set(list.map(e => e.day))].sort((a, b) => a - b);
    const body = days.map(d => {
      const items = list.filter(e => e.day === d).sort((a, b) => a.t - b.t), top = items.reduce((m, e) => (e.weight > (m?.weight ?? -1) ? e : m), null);
      return `<div class="m-day" role="separator">${dayName(d, today)}, 마을 ${d}일째</div>` +
        items.map(e => `<div class="m-bub${e === top ? " top" : ""}"><span class="m-ic" aria-hidden="true">${kEsc(e.icon)}</span><span>${kEsc(easy(e.text, adv))}</span></div>`).join("");
    }).join("");
    return `<div class="m-chat chan">${head}${board}<div class="m-thread" role="log" aria-label="마을 소식지 대화">${body}</div><p class="m-end">읽기만 해요. 최근 7일 소식이 남아요.</p></div>`;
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
  camera: { icon: "📷", title: "카메라는 곧 열려요", text: "📷 섬 사진 앨범과 액자. ⏳ 다음 업데이트에 열려요" },
};
export const soonHtml = app => kEmpty(SOON_TEXT[app] || { icon: "⏳", title: "곧 열려요" });
