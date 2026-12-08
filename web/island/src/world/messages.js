// 💬 메시지와 📞 전화(개편 R2, 설계 3-2). 순수 규칙만(DOM·소리·타이머 없음 → tests/messages.test.js).
//  · 알림 줄이 하던 「시스템 말」을 그 일을 겪은 갈매미의 1인칭 말로 바꿔 대화방에 쌓음. 글감은 모두 월드가 실제로 낸 이벤트(news.js와 같은 arg)뿐
//  · 대화방: 갈매미마다 하나(u:<unitId>) + 🏦 은행장(bank) + ✉️ 우체국(post). 📰 마을 소식지는 newsLog를 그대로 읽음(여기에 안 쌓음)
//  · 상한(실제 시간): 대화방마다 말풍선 ROOM_CAP개 · 대화방 ROOMS_MAX개 · 갈매미 한 마리가 실제 한 시간에 GULL_HOUR_CAP통 · 은행장·우체국은 같은 소식 한 시간에 한 번 · 전화는 실제 하루 CALL_DAY_CAP통
//  · 마을의 일(경제·난수)은 건드리지 않음: 월드가 낸 알림을 받아 적기만 함(famesim과 무관)
//  · 플레이어 글: 가운뎃점과 괄호를 쓰지 않음. 짧고 쉬운 말
import { josa } from "../util.js";
import { BOND_STAGES, MISS_SAYS } from "./bond.js";
import { WISH_BY_ID, wishText } from "./wishes.js";
import { idleTip } from "./rate.js";

export const ROOM_CAP = 40;          // 대화방마다 말풍선 40개(넘치면 오래된 것부터 버림)
export const ROOMS_MAX = 40;         // 대화방 40개(넘치면 가장 오래 조용한 갈매미 방부터)
export const CALL_LOG_MAX = 20;      // 📞 최근 통화 20개
export const GULL_HOUR_CAP = 2, HOUR_MS = 3_600_000;   // 한 갈매미가 실제 한 시간에 2통까지(넘친 것은 소식지와 지난 알림에만)
export const CALL_DAY_CAP = 2;       // 전화는 실제 하루 2통
export const CALL_RING_MS = 20_000;  // 울리는 띠: 20초 안 받으면 못 받은 전화
export const CALL_WAIT_MS = 90_000;  // 읽는 판·건설·안내 중이면 이만큼 기다렸다 울림. 그래도 안 되면 메시지로만
export const SYS_ROOMS = { bank: { icon: "🏦", name: "은행장" }, post: { icon: "✉️", name: "우체국" } };
export const BOM = { icon: "👵", name: "보름 할머니" };

export const gullRoom = u => `u:${u?.unitId ?? u}`;
export const isGullRoom = id => typeof id === "string" && id.startsWith("u:");
const msgUnitOf = (w, id) => (isGullRoom(id) ? (w?.units || []).find(o => `u:${o.unitId}` === id) || null : null);

// ---- 상자(월드에 저장되는 값)
export const emptyBox = () => ({ rooms: {}, seen: {}, calls: { day: null, n: 0, evs: [], log: [] }, digest: null });
const msgOk = m => m && typeof m.text === "string" && Number.isFinite(m.at);
/** 저장에서 읽기: 모양이 맞는 것만, 상한 안으로. 예전 저장(없음) → 빈 상자 */
export function boxFromSave(s) {
  const b = emptyBox(); if (!s || typeof s !== "object") return b;
  for (const [id, list] of Object.entries(s.rooms || {})) {
    if (!(id === "bank" || id === "post" || isGullRoom(id)) || !Array.isArray(list)) continue;
    const ok = list.filter(msgOk).slice(-ROOM_CAP).map(m => ({ at: m.at, icon: String(m.icon || "💬"), text: m.text,
      ...(m.who ? { who: String(m.who) } : {}), ...(m.ev ? { ev: String(m.ev) } : {}), ...(m.eco ? { eco: true } : {}), ...(m.call ? { call: m.call === "ok" ? "ok" : "missed" } : {}),
      ...(Array.isArray(m.lines) ? { lines: m.lines.filter(l => l && typeof l.t === "string").slice(0, 4).map(l => ({ t: l.t, ...(l.eco ? { eco: true } : {}) })) } : {}),
      ...(m.act && typeof m.act.label === "string" && m.act.at && typeof m.act.at === "object" ? { act: { label: m.act.label, at: m.act.at } } : {}) }));
    if (ok.length) b.rooms[id] = ok;
  }
  for (const [id, t] of Object.entries(s.seen || {})) if (Number.isFinite(t) && b.rooms[id]) b.seen[id] = t;
  const c = s.calls || {};
  b.calls = { day: typeof c.day === "string" ? c.day : null, n: Math.max(0, Math.min(CALL_DAY_CAP, c.n | 0)), evs: Array.isArray(c.evs) ? c.evs.filter(e => typeof e === "string").slice(0, 4) : [],
    log: (Array.isArray(c.log) ? c.log : []).filter(x => x && Number.isFinite(x.at) && typeof x.room === "string").slice(-CALL_LOG_MAX)
      .map(x => ({ at: x.at, room: x.room, name: String(x.name || ""), icon: String(x.icon || "📞"), topic: String(x.topic || ""), ok: !!x.ok, ...(x.out ? { out: true } : {}) })) };
  const d = s.digest; if (d && typeof d.key === "string") b.digest = { key: d.key, vault: +d.vault || 0, P: Number.isFinite(d.P) ? d.P : null };
  return b;
}
/** 저장할 값(상자가 이미 상한 안이라 그대로) */
export const boxToSave = b => b;

/** 말풍선 하나 넣기. 갈매미 방은 실제 한 시간 GULL_HOUR_CAP통(전화 기록은 셈 밖). 넣었으면 그 말풍선, 상한에 걸리면 null */
export function postMsg(box, room, m, now) {
  const list = box.rooms[room] ??= [];
  if (isGullRoom(room) && !m.call && list.filter(x => !x.call && !x.eco === !m.eco && now - x.at < HOUR_MS).length >= GULL_HOUR_CAP) { if (!list.length) delete box.rooms[room]; return null; }
  if (!isGullRoom(room) && !m.call && m.ev && list.some(x => !x.call && x.ev === m.ev && !x.eco === !m.eco && now - x.at < HOUR_MS)) { if (!list.length) delete box.rooms[room]; return null; }   // 은행장·우체국: 같은 소식은 실제 한 시간에 한 번(금고 얼마 안 남음이 오르내릴 때마다 쌓이지 않게)
  const last = list[list.length - 1], at = Math.max(now, last ? last.at + 1 : 0);   // 같은 때에 둘이 와도 차례가 섞이지 않게
  const it = { at, icon: m.icon || "💬", text: m.text, ...(m.who ? { who: m.who } : {}), ...(m.ev ? { ev: m.ev } : {}), ...(m.eco ? { eco: true } : {}), ...(m.call ? { call: m.call } : {}), ...(m.lines ? { lines: m.lines } : {}), ...(m.act ? { act: m.act } : {}) };
  list.push(it); if (list.length > ROOM_CAP) list.splice(0, list.length - ROOM_CAP);
  const ids = Object.keys(box.rooms);
  if (ids.length > ROOMS_MAX) { const quiet = ids.filter(id => isGullRoom(id) && id !== room).sort((a, b) => msgLastAt(box, a) - msgLastAt(box, b))[0]; if (quiet) { delete box.rooms[quiet]; delete box.seen[quiet]; } }
  return it;
}
const msgLastAt = (box, id) => box.rooms[id]?.[box.rooms[id].length - 1]?.at ?? 0;
/** 쉬운 보기에서 보이는 말풍선(🔧 자세히 보기가 꺼져 있으면 살림 속사정 eco는 거름) */
export const visibleMsgs = (list, adv = false) => (list || []).filter(m => adv || !m.eco);
/** 안 읽은 말풍선 수 */
export const unreadIn = (box, room, adv = false) => visibleMsgs(box?.rooms?.[room], adv).filter(m => m.at > (box.seen[room] || 0)).length;
/** 안 읽은 대화방 수(💬 아이콘 배지: 기사 수가 아니라 대화방 수 — 폰 설계 3-3) */
export const unreadRooms = (box, adv = false) => Object.keys(box?.rooms || {}).filter(id => unreadIn(box, id, adv) > 0).length;
/** 대화방을 봄 */
export function markSeen(box, room) { const l = box.rooms[room]; if (l?.length) box.seen[room] = Math.max(box.seen[room] || 0, l[l.length - 1].at); }

// ---- 누가 보내나
/** 은행장 이름: 은행원 갈매미가 있으면 「은행장 이름」, 없으면 「은행장」 */
export function bankerName(w) {
  for (const b of w?.buildings?.values?.() || []) if (b.banker) { const u = (w.units || []).find(o => o.unitId === b.banker); if (u) return `은행장 ${u.name}`; }
  return SYS_ROOMS.bank.name;
}
/** 가장 정든 갈매미(정이 0이면 없음). 같으면 unitId 차례 */
export function bestGull(w) {
  let best = null; for (const u of w?.units || []) if ((u.bond || 0) > 0 && (!best || u.bond > best.bond || (u.bond === best.bond && u.unitId < best.unitId))) best = u;
  return best;
}
/** 대화방 이름과 얼굴. jobIcon(u) = 직업 이모지 */
export function roomMeta(w, id, jobIcon = () => "🐦", box = null) {
  if (id === "bank") return { icon: SYS_ROOMS.bank.icon, name: bankerName(w) };
  if (id === "post") return { icon: SYS_ROOMS.post.icon, name: SYS_ROOMS.post.name };
  const u = msgUnitOf(w, id); if (u) return { icon: jobIcon(u), name: u.name, u };
  const l = box?.rooms?.[id]; return { icon: "🐦", name: l?.[l.length - 1]?.who || "떠난 갈매미", gone: true };
}

// ---- 1인칭 말(설계 3-2 표의 💬 메시지 갈래 + 📞 전화를 못 받았을 때). 문장은 news.js 소식을 그 갈매미 말로 바꾼 짝
const msgGoU = u => ({ label: "📍 보러 가기", at: { u: u.unitId } });
const msgGoBank = { label: "🏦 은행 열기", at: { app: "bank" } };
const msgGoWish = { label: "🎯 할 일 보기", at: { app: "wish" } };
const msgGoRate = { label: "🏛️ 기준금리 보기", at: { app: "rate" } };
const msgRatePct = p => `${Number.isInteger(+p) ? +p : (+p).toFixed(1)}%`;
/** 은행장 자동이 금리를 바꾼 까닭(ui/rateView.js RATE_WHY와 같은 말) */
export const RATE_WHY_SAY = { high: "물가가 띠 위라서", rising: "물가가 오르는 중이라서", low: "물가가 띠 아래라서", falling: "물가가 내리는 중이라서", calm: "물가가 잔잔해서 보통 금리로 돌아가려고" };
const msgPct = pi => Math.round((pi || 0) * 1000) / 10;
/** 이벤트 → [{ room, icon, text, act?, eco?, who? }]. 글감이 없으면 빈 배열. eco = 살림 속사정(쉬운 보기에선 숨김) */
export const MSG_KINDS = {
  // 🏦 은행장: 금고와 물가
  vaultShort: ({ kind }) => [{ room: "bank", icon: "🏦", text: kind === "loan" ? "금고가 바닥나 가서 집 대출을 잠깐 멈췄어요. 은행에서 긴급 발행을 쓰면 다시 빌려줄 수 있어요" : "🚨 금고 바닥: 품삯 밀림, 대출 멈춤. 은행에서 긴급 발행을 써요", act: { label: "🖨️ 긴급 발행 보러 가기", at: { app: "bank" } } }],
  vaultLow: ({ vault }) => [{ room: "bank", icon: "🏦", text: `금고에 동전이 🪙${Math.floor(vault || 0)}밖에 없어요. 큰 공사는 조금 쉬어 가도 좋아요`, act: msgGoBank }],
  vaultOk: () => [{ room: "bank", icon: "🏦", text: "금고가 다시 찼어요. 밀린 품삯도 모두 치렀어요. 고마워요" }],
  inflation: ({ pi, P }) => [{ room: "bank", icon: "📈", text: `하루 +${msgPct(pi)}%, 물가 ${Math.round((P || 1) * 100)}. 기준금리를 올리면 내려가요`, eco: true, act: msgGoRate }],
  deflation: () => [{ room: "bank", icon: "🧊", text: "값이 자꾸 내려가요. 재료를 못 파는 갈매미가 생길지도 몰라요", eco: true }],
  priceStable: () => [{ room: "bank", icon: "📊", text: "사흘째 값이 그대로예요. 덕분에 마을 점수가 올랐어요", eco: true }],
  monStart: () => [{ room: "bank", icon: "🏛️", text: "은행에 중앙은행 창구를 열었어요. 기준금리는 정해 주시면 제가 귀띔해 드릴게요", eco: true }],
  // 🏛️ 기준금리(개편 R4): 바뀐 날 한 줄(마을 하루에 많아야 한 번, 같은 소식은 실제 한 시간에 한 번) · 금고 남아돎(사태마다 한 번)
  rateMove: ({ from, to }) => { const up = to > from;   // 금리는 플레이어만 바꿈(2026-12-08): 바뀐 날 한 줄
    return [{ room: "bank", icon: "🏛️", text: `말씀하신 대로 오늘부터 기준금리 ${msgRatePct(to)}예요. ${up ? "갈매미들이 저금을 늘리고 조금 덜 쓸 거예요" : "갈매미들이 조금 더 쓰고 집도 잘 살 거예요"}`, act: msgGoRate }]; },
  // 🏛️ 은행장 조언(2026-12-08 사용자 결정: 은행장은 금리를 바꾸지 않고 귀띔만). 살림 속사정(쉬운 보기에선 숨김 — 라이트 유저는 금리를 몰라도 됨, 은행 앱 금리 판의 말풍선은 늘 보임)
  rateAdvice: ({ from, to, why }) => [{ room: "bank", icon: "🏛️", text: `${RATE_WHY_SAY[why] ? `${RATE_WHY_SAY[why]}요. ` : ""}기준금리를 ${msgRatePct(to)}로 ${to > from ? "올리는" : "내리는"} 게 좋겠어요`, act: msgGoRate, eco: true }],
  vaultIdle: ({ vault, tip }) => [{ room: "bank", icon: "🏦", text: `금고에 동전 🪙${Math.floor(vault || 0)}이 남아요. ${idleTip(tip)}`, act: msgGoBank }],   // 실제로 듣는 길만(rate.js idleTip). 짓기·꾸미기·금리는 남는 돈을 거의 못 뺌(금고 진단)
  // 그 갈매미: 집 대출과 품삯(살림 속사정)
  loanRefused: ({ u }) => u ? [{ room: gullRoom(u), icon: "🏦", text: "금고가 비어서 집 대출을 못 받았어… 다음에 다시 물어볼게", eco: true }] : [],
  loanPaid: ({ u }) => u ? [{ room: gullRoom(u), icon: "🏠", text: "집값을 다 갚았어! 이제 정말 내 집이야", eco: true }] : [],
  wageOwed: ({ u, n }) => u ? [{ room: gullRoom(u), icon: "💸", text: `품삯 🪙${n}이 아직 안 들어왔어. 금고가 비었나 봐…`, eco: true }] : [],
  wagePaid: ({ u, n }) => u ? [{ room: gullRoom(u), icon: "💸", text: `밀린 품삯 🪙${n} 잘 받았어. 고마워!`, eco: true }] : [],
  // 그 갈매미: 부탁
  wish: ({ wish, u }, w) => { const d = WISH_BY_ID[wish?.id]; return u && d ? [{ room: gullRoom(u), icon: d.icon || "💭", text: wishText(d, w, u, wish), act: msgGoWish }] : []; },
  roadAsk: ({ u, label }, w) => u ? [{ room: gullRoom(u), icon: "🛣️", text: `우리 집에서 ${label || "시장"}까지 길이 이어지면 좋겠어. 돌길이나 나무길 깔아 줄래?`, act: u.home != null && w?.buildings?.get?.(u.home) ? { label: "📍 우리 집 보기", at: { b: u.home } } : msgGoU(u) }] : [],
  // 그 갈매미: 고마움과 정
  wishDone: ({ u }) => u ? [{ room: gullRoom(u), icon: "♥", text: "내 소원을 들어줘서 고마워! 정말 기뻐" }] : [],
  bondStage: ({ u, stage, gift }) => u && BOND_STAGES[stage] ? [{ room: gullRoom(u), icon: "💝", text: `우리 이제 ${josa(BOND_STAGES[stage].name, "이야", "야")}! 앞으로도 잘 부탁해${gift ? `. 답례로 ${josa(gift.name, "을", "를")} 챙겨 뒀어` : ""}` }] : [],
  bondFade: ({ drop }) => (drop || []).filter(x => x?.u).map(x => ({ room: gullRoom(x.u), icon: "💭", text: `${MISS_SAYS[(x.u.name || "").length % MISS_SAYS.length]} 요즘 통 못 봤네` , act: msgGoU(x.u) })),
  // 그 갈매미: 아픔(짧게)
  sick: ({ u, from, first }) => u ? [{ room: gullRoom(u), icon: "🤧", text: from ? `콜록, ${from.name}한테 감기가 옮았나 봐… 따뜻한 데서 쉴게` : first ? "콜록, 감기에 걸렸어… 따뜻한 데서 푹 쉬면 나을 거야" : "콜록, 감기에 걸렸나 봐… 좀 쉬어야겠어", act: msgGoU(u) }] : [],
  faint: ({ u }) => u ? [{ room: gullRoom(u), icon: "😵", text: "너무 지쳐서 쓰러졌어… 조금만 쉬면 괜찮아질 거야", act: msgGoU(u) }] : [],
  // 초대와 정착
  festival: ({ def, festival }, w) => { const u = bestGull(w); if (!u || !def) return [];
    const at = festival && Number.isFinite(festival.x) ? { label: "📍 광장 보기", at: { x: Math.round(festival.x), z: Math.round(festival.z) } } : msgGoU(u);
    return [{ room: gullRoom(u), icon: def.icon || "🎉", text: `오늘 ${josa(def.name, "이", "가")} 열렸어! 광장으로 같이 가자`, act: at }]; },
  guestSettle: ({ u }) => u ? [{ room: gullRoom(u), icon: "🏠", text: "이 섬이 너무 좋아서 살기로 했어! 잘 부탁해", act: msgGoU(u) }] : [],
  // ✉️ 우체국: 보름 할머니 엽서
  storyPostcard: () => [{ room: "post", icon: "📮", text: "반딧불 우체통에 보름 할머니 엽서가 왔어요", act: { label: "🗝️ 비밀 수첩 열기", at: { app: "story" } } }],
};
export const MSG_EVENTS = Object.keys(MSG_KINDS);
/** 이벤트 → 말풍선 감(누가 보낸 이름 who를 붙임). 메시지 글이 없고 전화 감만 있으면 전화 할 말을 메시지로 */
export function msgsFor(ev, arg, w) {
  const f = MSG_KINDS[ev];
  if (!f) { const c = callFor(ev, arg, w); return c ? [{ room: c.room, icon: c.icon, text: c.lines.slice(1).join(". "), ev, who: c.name, ...(c.act ? { act: c.act } : {}) }] : []; }   // 📞 전화 감을 못 걸었을 때(하루 2통을 다 씀 · 바빠서 못 울림): 할 말을 메시지로
  let out; try { out = f(arg || {}, w) || []; } catch { return []; }
  return out.filter(m => m && m.text).map(m => ({ ...m, ev, who: roomMeta(w, m.room).name }));
}

// ---- 📞 전화(설계 3-2: 정말 급한 일과 이야기의 큰 순간만, 실제 하루 2통)
/** 이벤트 → 전화 감 { room, icon, name, topic, lines: [짧은 말 2~3줄], act? } | null */
export const CALL_KINDS = {
  vaultShort: (a, w) => { const name = bankerName(w); return { room: "bank", icon: "🏦", name, topic: "금고가 바닥났어요",
    lines: [`여보세요, ${josa(name, "이에요", "예요")}`, a.kind === "loan" ? "금고가 바닥나 가서 집 대출을 멈췄어요" : "금고가 바닥나서 품삯이 밀리고 있어요", "은행에서 긴급 발행을 쓰면 다시 돌아가요"], act: msgGoBank }; },
  starUp: ({ stars, def }, w) => { const u = bestGull(w), n = def?.name ? ` ${def.name}` : "";
    const h = w?.harbor?.(), act = h ? { label: "📍 부두 보기", at: { x: Math.round(h.x), z: Math.round(h.z) } } : null;
    if (u) return { room: gullRoom(u), icon: "⭐", name: u.name, topic: `별 ${stars}개 축하 전화`, lines: [`나야, ${u.name}!`, `마을에 별이 하나 늘었대! 이제 별 ${stars}개${n}`, "부두에 새로 생긴 게 있을지도 몰라"], act, u };
    const name = bankerName(w); return { room: "bank", icon: "⭐", name, topic: `별 ${stars}개 축하 전화`, lines: [`여보세요, ${josa(name, "이에요", "예요")}`, `축하해요! 마을 별이 ${stars}개가 됐어요${n}`, "부두에 한번 가 보세요"], act }; },
  storyRestore: ({ restore }) => restore ? { room: "post", icon: BOM.icon, name: BOM.name, topic: `${restore.title} 이야기`, lines: ["여보세요, 보름 할머니란다", restore.call || `${josa(restore.title, "을", "를")} 고쳤다며?`, "고맙구나. 또 소식 전해 주렴"], act: { label: "🗝️ 비밀 수첩 열기", at: { app: "story" } } } : null,
  storyEnd: () => ({ room: "post", icon: BOM.icon, name: BOM.name, topic: "보름 할머니의 답장", lines: ["보름 할머니란다. 답장은 잘 받았니?", "이제 네가 이 섬의 등불지기야", "밤마다 등불을 잘 부탁한다"], act: { label: "🗝️ 비밀 수첩 열기", at: { app: "story" } } }),
};
export const CALL_EVENTS = Object.keys(CALL_KINDS);
export function callFor(ev, arg, w) { const f = CALL_KINDS[ev]; if (!f) return null; try { return f(arg || {}, w) || null; } catch { return null; } }
/** 오늘(실제 날짜 열쇠) 이 전화를 걸어도 되나: 하루 2통 · 금고 바닥은 그날 처음 한 번만(그 뒤는 메시지) */
export function canCall(box, key, ev) {
  const c = box.calls; if (c.day !== key) return true;
  if (c.n >= CALL_DAY_CAP) return false;
  return !(ev === "vaultShort" && c.evs.includes(ev));
}
/** 울린 전화를 셈(받든 안 받든 하루 2통에 듦) */
export function countCall(box, key, ev) {
  const c = box.calls; if (c.day !== key) { c.day = key; c.n = 0; c.evs = []; }
  c.n++; if (!c.evs.includes(ev)) c.evs.push(ev);
}
/** 내가 건 전화(개편 R11): 통화 기록에 「건 전화」로. 받았으면 그대로, 자느라 못 받았으면 갈매미 대화방에 짧은 말을 남김(하루 2통 상한과 상관없음 — 받는 전화만 셈) */
export function logOutCall(box, call, ok, now, note = null) {
  box.calls.log.push({ at: now, room: call.room, name: call.name, icon: call.icon || "📞", topic: call.topic || "내가 건 전화", ok: !!ok, out: true });
  if (box.calls.log.length > CALL_LOG_MAX) box.calls.log.splice(0, box.calls.log.length - CALL_LOG_MAX);
  return note ? postMsg(box, call.room, { icon: ok ? "📞" : "💤", text: note, who: call.name, call: ok ? "ok" : "missed" }, now) : null;
}
/** 통화 기록 + 대화방에 남김. ok = 받음. 못 받으면 할 말을 메시지로 */
export function logCall(box, call, ok, now) {
  box.calls.log.push({ at: now, room: call.room, name: call.name, icon: call.icon, topic: call.topic, ok: !!ok });
  if (box.calls.log.length > CALL_LOG_MAX) box.calls.log.splice(0, box.calls.log.length - CALL_LOG_MAX);
  const text = ok ? `통화했어요. ${call.lines.slice(1).join(". ")}` : `못 받은 전화예요. ${call.lines.slice(1).join(". ")}`;
  return postMsg(box, call.room, { icon: ok ? "📞" : "📵", text, who: call.name, ev: call.ev, call: ok ? "ok" : "missed", ...(call.act ? { act: call.act } : {}) }, now);
}

// ---- ☀️ 아침 모임 3줄(설계 3-2 · #61 아침 브리핑): 그날 처음 첫 인사(greet) 때 은행장이 한 번. 모두 지금 월드 값과 지난 모임 때 적어 둔 값으로
const msgDir = (now, was) => (was == null || !Number.isFinite(was) ? null : now > was * 1.02 ? "오르는 중" : now < was * 0.98 ? "내리는 중" : "그대로");
/** 아침 모임 글 [{ t, eco? }]: 금고 · 물가(eco, 중앙은행 창구가 있을 때) · 주민 · 지금 손쓸 일 하나. 보일 때는 digestShown이 3줄로 자름 */
export function digestLines(w, prev = null) {
  const vault = Math.floor(w?.bank?.vault ?? 0), d = prev ? vault - prev.vault : null;
  const l1 = { t: `🏦 금고 🪙${vault}${d == null || !Number.isFinite(d) ? "" : d > 0 ? `, 지난 모임보다 ${d} 늘었어요` : d < 0 ? `, 지난 모임보다 ${-d} 줄었어요` : ", 지난 모임과 같아요"}` };
  const mi = typeof w?.monInfo === "function" ? w.monInfo() : null, units = w?.units || [];
  const people = { t: `🐦 주민 ${units.length}마리, 기다리는 소원 ${(w?.wishes || []).length}개` };
  const lines = [l1];
  if (mi) { const ds = msgDir(mi.P, prev?.P); lines.push({ t: `📈 물가 ${mi.index ?? Math.round(mi.P * 100)}${ds ? `, ${ds}` : ""}${mi.rateOn != null ? `, 기준금리 ${msgRatePct(mi.rateOn)}` : ""}`, eco: true }, people); }
  else lines.push(people);
  const owed = units.filter(u => (u.wageOwed || 0) > 0).length, sick = units.filter(u => u.sick).length, building = [...(w?.buildings?.values?.() || [])].filter(b => b.hits < b.need).length;
  const wish = (w?.wishes || [])[0], wu = wish && units.find(o => o.unitId === wish.unitId);
  const idle = typeof w?.vaultBand === "function" && mi ? w.vaultBand().word === "idle" : false;
  const todo = w?.vaultState?.() === "empty" ? `🖨️ 금고가 비었어요${owed ? `. 품삯 밀린 갈매미 ${owed}마리` : ""}`
    : sick ? `🤧 감기 걸린 갈매미 ${sick}마리가 쉬고 있어요`
    : wu ? `💭 ${wu.name}의 소원이 기다려요`
    : idle ? "🏦 금고에 돈이 놀아요. 새 건물을 지어 볼까요?"
    : building ? `🔨 짓는 중인 건물 ${building}채`
    : "☀️ 오늘도 조용하고 평화로운 날이에요";
  lines.push({ t: todo });
  return lines;
}
/** 아침 모임 3줄을 은행장 방에 넣음(실제 날짜 열쇠마다 한 번). 넣었으면 그 말풍선 */
export function postDigest(box, w, key, now) {
  if (!key || box.digest?.key === key || !(w?.units?.length)) return null;
  const prev = box.digest, all = digestLines(w, prev);
  const mi = typeof w.monInfo === "function" ? w.monInfo() : null;
  box.digest = { key, vault: Math.floor(w.bank?.vault ?? 0), P: mi ? mi.P : null };
  return postMsg(box, "bank", { icon: "☀️", text: "아침 모임 소식이에요", who: bankerName(w), ev: "digest", lines: all }, now);
}
/** 대화방 안에서 보일 3줄: 자세히 보기면 eco 줄 포함 앞 3줄, 아니면 eco를 뺀 3줄 */
export const digestShown = (lines, adv = false) => (lines || []).filter(l => adv || !l.eco).slice(0, 3);
/** 오늘 아침 모임 말풍선(목록 맨 위 띠용) */
export function todayDigest(box, key) { if (box?.digest?.key !== key) return null; const l = box.rooms.bank || []; for (let i = l.length - 1; i >= 0; i--) if (l[i].ev === "digest") return l[i]; return null; }
/** 대화방 날짜 띠: 실제 시각 → 오늘, 어제, n일 전 */
export function realDayName(at, now) {
  const a = new Date(at), b = new Date(now), da = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()), db = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()), n = Math.round((db - da) / 86400000);
  return n <= 0 ? "오늘" : n === 1 ? "어제" : `${n}일 전`;
}
export const clockText = at => { const d = new Date(at), h = d.getHours(); return `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")}`; };
