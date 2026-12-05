// 개편 R1 앱 화면(순수 HTML: DOM을 모름 → tests/homeapps.test.js).
//  · 📞 전화: 「연락처」 「최근 통화」 나눔 + 🥚 새 갈매미 부르기 줄(옛 🐦 갈매미 앱 + 🥚 소환 입구) · 빈 상태
//  · 💬 메시지: 대화방 목록(📰 마을 소식지 + 소식지에 이름이 나온 갈매미) · 대화방 안(날짜 띠 + 말풍선, 입력 칸 없음)
//  · 🎒 배낭: 가진 것(내 가방) + 집에 놓기(옛 🛋️ 꾸미기)
//  · 📸 끼룩, 📷 카메라: 아직 없는 기능이라 「곧 열려요」 쪽(꾸민 자료 없음)
// 새로 쓰는 플레이어 글에는 가운뎃점과 괄호를 쓰지 않음(가독성 규칙). 이름은 모두 이스케이프.
import { kEsc, kSeg, kList, kEmpty, kCard } from "./phoneKit.js";
import { newsDay } from "../world/news.js";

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
/** 「최근 통화」: 전화는 다음 단계(R2)에서 옴 → 지금은 빈 상태만(가짜 통화 기록 없음) */
export const callsEmptyHtml = () => kEmpty({ icon: "📞", title: "아직 걸려 온 전화가 없어요", text: "급한 일이 생기면 갈매미가 전화를 걸어요. 전화는 다음 업데이트에서 열려요." });

// ---- 💬 메시지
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
/** 대화방 목록 값: [{ id: "news" | 갈매미 unitId, icon, name, last, day, n }]. 소식지는 늘 맨 위, 갈매미 방은 소식지에 이름이 나온 갈매미만(최근 순) */
export function msgThreadsOf(w, { adv = false, jobIcon = () => "🐦" } = {}) {
  const log = newsVisible(w?.newsLog, adv), last = log[log.length - 1];
  const out = [{ id: "news", icon: "📰", name: "마을 소식지", last: last ? easy(last.text, adv) : "아직 온 소식이 없어요", day: last?.day ?? null, n: log.length }];
  const gulls = [];
  for (const u of w?.units || []) {
    const mine = log.filter(e => mentions(e.text, u.name)); if (!mine.length) continue;
    const m = mine[mine.length - 1]; gulls.push({ id: String(u.unitId), icon: jobIcon(u), name: u.name, last: easy(m.text, adv), day: m.day, n: mine.length, t: m.t || 0 });
  }
  gulls.sort((a, b) => b.t - a.t);
  return out.concat(gulls.map(({ t, ...g }) => g));
}
/** 날짜 이름: 오늘 · 어제 · n일 전 */
const dayName = (day, today) => (day === today ? "오늘" : day === today - 1 ? "어제" : `${today - day}일 전`);
/** 대화방 목록 HTML */
export function msgListHtml(w, opts = {}) {
  const today = newsDay(w?.time || 0), th = msgThreadsOf(w, opts);
  const row = t => ({ icon: t.icon, title: t.name, sub: t.last, value: t.day != null ? dayName(t.day, today) : "", attrs: { "data-thread": t.id } });
  return kList([row(th[0])], { head: "마을" }) +
    (th.length > 1 ? kList(th.slice(1).map(row), { head: "갈매미", foot: "소식지에 이름이 나온 갈매미예요. 갈매미가 직접 보내는 메시지는 다음 업데이트에서 와요." })
      : `<p class="k-foot">갈매미가 직접 보내는 메시지는 다음 업데이트에서 와요.</p>`);
}
/** 대화방 안 HTML. thread = "news" 또는 갈매미 unitId. 말풍선은 오래된 것부터(아래가 최신), 그날 가장 큰 소식은 굵게 */
export function msgThreadHtml(w, thread, { adv = false, jobIcon = () => "🐦", jobName = () => "" } = {}) {
  const today = newsDay(w?.time || 0), all = newsVisible(w?.newsLog, adv);
  const u = thread === "news" ? null : (w?.units || []).find(o => String(o.unitId) === String(thread));
  if (thread !== "news" && !u) return kEmpty({ icon: "💬", title: "대화방을 찾을 수 없어요", text: "이 갈매미는 이제 마을에 없어요." });
  const list = u ? all.filter(e => mentions(e.text, u.name)) : all;
  const head = u ? kCard(`<div class="m-who"><span class="m-face" aria-hidden="true">${kEsc(jobIcon(u))}</span><span class="m-wtx"><b>${kEsc(u.name)}</b><span class="k-sub">${kEsc(jobName(u))}</span></span></div>` +
      `<div class="m-acts"><button type="button" class="go" data-mgo="contact" data-u="${kEsc(u.unitId)}">👤 연락처</button><button type="button" data-mgo="follow" data-u="${kEsc(u.unitId)}">👀 따라가기</button></div>`, { cls: "m-head" })
    : `<p class="m-sub">📰 마을 <b>${today}일째</b>, 마을에서 일어난 큰일을 날마다 보내 줘요</p>`;
  if (!list.length) return head + kEmpty(u ? { icon: "💬", title: `아직 ${u.name} 이야기가 없어요`, text: "소식지에 이름이 나오면 여기에 모여요." }
    : { icon: "📰", title: "아직 온 소식이 없어요", text: "집을 짓거나 소원을 들어주면 소식이 와요." });
  const days = [...new Set(list.map(e => e.day))].sort((a, b) => a - b);
  const body = days.map(d => {
    const items = list.filter(e => e.day === d).sort((a, b) => a.t - b.t), top = items.reduce((m, e) => (e.weight > (m?.weight ?? -1) ? e : m), null);
    return `<div class="m-day" role="separator">${dayName(d, today)}, 마을 ${d}일째</div>` +
      items.map(e => `<div class="m-bub${e === top ? " top" : ""}"><span class="m-ic" aria-hidden="true">${kEsc(e.icon)}</span><span>${kEsc(easy(e.text, adv))}</span></div>`).join("");
  }).join("");
  const foot = u ? `<p class="m-end">소식지에 나온 ${kEsc(u.name)} 이야기예요. 직접 보내는 메시지는 다음 업데이트에서 와요.</p>` : `<p class="m-end">읽기만 해요. 최근 7일 소식이 남아요.</p>`;
  return head + `<div class="m-thread" role="log" aria-label="${u ? kEsc(u.name) : "마을 소식지"} 대화">${body}</div>` + foot;
}
/** 대화방 제목(머리 막대) */
export const msgTitleOf = (w, thread) => (thread === "news" ? "마을 소식지" : (w?.units || []).find(o => String(o.unitId) === String(thread))?.name || "메시지");

// ---- 🎒 배낭
/** 가진 것 한 줄의 종류 */
export function bagKindOf(id, { ITEMS = [], FURNITURE = {} } = {}) {
  const it = ITEMS.find(i => i.id === id);
  if (it?.furniture || (!it && FURNITURE[id])) return { icon: "🛋️", kind: "가구", sub: "집에 들어가 놓을 수 있어요" };
  if (it?.gift || it?.rareOf || it?.stampGift) return { icon: "🎁", kind: "선물", sub: "갈매미를 따라가며 건네요" };
  return { icon: "💎", kind: "보물", sub: "모아 두는 물건이에요" };
}
/** 배낭 HTML. items = world.items, houses = [{ id, name, who, comfort }] (다 지은 집), cat = { ITEMS, FURNITURE } */
export function bagHtml(items, houses, cat = {}) {
  const nameOf = id => cat.ITEMS?.find(i => i.id === id)?.name || cat.FURNITURE?.[id]?.name || id;
  const have = Object.entries(items || {}).filter(([, n]) => n > 0).map(([id, n]) => ({ id, n, ...bagKindOf(id, cat) }));
  const order = { 가구: 0, 선물: 1, 보물: 2 }; have.sort((a, b) => order[a.kind] - order[b.kind] || nameOf(a.id).localeCompare(nameOf(b.id), "ko"));
  const mine = have.length ? kList(have.map(h => ({ icon: h.icon, title: nameOf(h.id), sub: `${h.kind}, ${h.sub}`, value: `${h.n}개` })), { head: `가진 것 ${have.length}가지` })
    : `<h4 class="k-h">가진 것</h4>` + kCard(`<p class="m-none">아직 가방이 비었어요. 바닷가 반짝이를 줍거나 도장 가게에서 바꾸면 여기에 모여요.</p>`);
  const hs = (houses || []).map(h => ({ icon: "🏠", title: h.name, sub: `${h.who}, 아늑함 ${h.comfort}`, attrs: { "data-bag-house": h.id } }));
  const place = hs.length ? kList(hs, { head: "집에 놓기", foot: "집을 고르면 들어가서 가구를 놓고 바닥과 벽지를 바꿔요. 섬에서 집을 눌러도 들어갈 수 있어요." })
    : `<h4 class="k-h">집에 놓기</h4>` + kCard(`<p class="m-none">아직 다 지은 집이 없어요. 집을 지으면 들어가 꾸밀 수 있어요.</p>`);
  return mine + place;
}

// ---- 곧 열리는 앱
export const SOON_TEXT = {
  kiruk: { icon: "📸", title: "끼룩은 곧 열려요", text: "갈매미들이 사진과 함께 하루를 올리는 곳이에요. 다음 업데이트에서 열려요. 그동안 마을 소식은 💬 메시지의 마을 소식지에서 봐요.", action: { label: "💬 마을 소식지 보기", attrs: { "data-soon": "msg" } } },
  camera: { icon: "📷", title: "카메라는 곧 열려요", text: "섬을 찍어 앨범에 모으고 집에 액자로 걸 수 있게 돼요. 다음 업데이트에서 열려요." },
};
export const soonHtml = app => kEmpty(SOON_TEXT[app] || { icon: "⏳", title: "곧 열려요" });
