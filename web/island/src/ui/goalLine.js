// 🎯 다음 목표 한 줄과 목표 목록(순수: DOM을 모름 → node 시험 가능. hud.js가 글을 받아 바뀐 때만 넣음).
//  후보
//   · S: 다음 별의 남은 조건 { have, need, act }. act = 지금 플레이어가 손쓸 수 있나(변신·이야기·축제 철은 false)
//   · G: 손님의 안 이룬 바라는 것 ②③(떠날 때가 가까운 손님부터, ①은 저절로 됨) → 그다음 갈매미 소원
//   · T: 이야기 고칠 곳
//  고르는 차례: S 가운데 손쓸 수 있고 많이 나아간 것(절반 미만이고 G가 있으면 G 먼저) → G → T → 손쓸 수 없는 것만 남으면 「기다리면 돼요」 말투
//  흔들리지 않게: 한 번 고른 목표는 이뤄지거나 없어질 때까지 그대로(goalStatus). 평판 숫자는 목표 줄에 보이지 않음.
import { nextStarInfo, GUESTS_READY } from "../world/fame.js";
import { GOAL_TEXT } from "../data/guests.js";
import { WISH_BY_ID, wishText } from "../world/wishes.js";
import * as ST from "../world/story.js";
import { wishLabel, wishProg, stayNeed } from "../world/guests.js";
import { guestIcon, leaveText } from "./guestView.js";

const glEsc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** 손쓸 수 없는 별 조건 → 기다림 글 */
/** 기다림 줄의 아이콘(조건 아이콘 📖 대신 무엇을 기다리는지) */
const GOAL_WAIT_ICON = { evolved: "🌱", forms: "🌱", wishes: "💭", festivals: "🎪", chapter: "🗝️", lamp: "🗝️", ended: "🗝️", hosted: "⛵", guestKinds: "⛵", delighted: "⛵", settled: "🏠" };
const GOAL_WAIT_LABEL = { evolved: GOAL_TEXT.waitEvolve, forms: GOAL_TEXT.waitEvolve, wishes: GOAL_TEXT.waitWish, festivals: GOAL_TEXT.waitFestival, chapter: GOAL_TEXT.waitStory, lamp: GOAL_TEXT.waitStory, ended: GOAL_TEXT.waitStory,
  hosted: GOAL_TEXT.waitBoat, guestKinds: GOAL_TEXT.waitBoat, delighted: GOAL_TEXT.waitGuest, settled: GOAL_TEXT.waitSettle };

/** 이야기 후보: 고칠 곳이 열렸으면 「등대 문 고치기」, 아직이면 조각 찾기(손쓸 수 없음) · 이야기가 없거나 끝났으면 null */
export function storyGoal(w) {
  const s = w.story; if (!s || !ST.storyStarted(s) || s.ended) return null;
  const n = s.chapter, r = ST.restoredOf(n), c = ST.restoreCheck(s, w, n);
  if (c.done || c.locked) return null;
  return c.ok ? { id: `story:${r.id}`, kind: "story", icon: r.icon, label: `${r.title} ${GOAL_TEXT.storyFix}`, act: true, rid: r.id }
    : { id: `story:wait:${n}`, kind: "story", icon: "🗝️", label: GOAL_TEXT.waitStory, act: false, rid: r.id };
}
/** 후보 묶음 { info, S, G, T } */
export function goalCandidates(w) {
  const info = nextStarInfo(w);
  const S = info ? info.rows.filter(r => !r.done).map(r => ({ id: `star:${r.id}`, kind: "star", req: r.id, reqKind: r.kind, star: info.n, icon: r.icon, label: r.label, have: r.have, need: r.need, act: r.act, ratio: r.need ? r.have / r.need : 0 })) : [];
  const guests = (w.guests || []).filter(g => g.state !== "boat" && !g.ready).slice().sort((a, b) => (b.stayed / stayNeed(b)) - (a.stayed / stayNeed(a)));   // 떠날 때가 가까운 손님부터
  const GG = guests.flatMap(g => g.wishes.map((x, i) => [g, x, i]).filter(([, x]) => !x.done && x.slot >= 2).map(([g, x, i]) => { const t = wishLabel(w, g, x), p = wishProg(w, g, x);
    return { id: `guest:${g.gid}:${i}`, kind: "guest", icon: t.icon, label: `${g.name}: ${t.label}`, act: true, gid: g.gid, wi: i, ...(p ? { have: p[0], need: p[1] } : {}) }; }));
  const G = GG.concat((w.wishes || []).map(x => { const d = WISH_BY_ID[x.id], u = (w.units || []).find(o => o.unitId === x.unitId);
    return d && u ? { id: `wish:${x.unitId}:${x.id}`, kind: "wish", icon: d.icon, label: `${u.name}: ${wishText(d, w, u, x)}`, act: true, wd: w.wishDone || 0 } : null; }).filter(Boolean));
  return { info, S, G, T: storyGoal(w) };
}

/** 고른 목표가 아직 그대로인가: "ok" | "done"(이뤄짐 → ✓를 잠깐) | "gone"(없어짐 → 조용히 다음으로) */
export function goalStatus(w, g) {
  if (!g) return "gone";
  if (g.kind === "star") return w.fame?.met?.[g.req] ? "done" : (w.fame?.stars ?? 0) + 1 !== g.star ? "gone" : "ok";
  if (g.kind === "wish") { const [, uid, id] = g.id.split(":"); if ((w.wishes || []).some(x => x.unitId === uid && x.id === id)) return "ok"; return (w.wishDone || 0) > (g.wd ?? 0) ? "done" : "gone"; }
  if (g.kind === "story") return w.story?.restored?.[g.rid] ? "done" : g.act ? "ok" : "gone";
  if (g.kind === "guest") { const o = (w.guests || []).find(x => x.gid === g.gid), x = o?.wishes?.[g.wi]; return !x ? "gone" : x.done ? "done" : o.ready ? "gone" : "ok"; }   // 손님이 떠나거나 떠날 준비면 조용히 다음으로
  return "gone";                                                                   // 기다림·준비됨 줄은 늘 다시 고름
}

/** 다음 목표 하나. prev가 아직 그대로면(goalStatus "ok") 같은 목표의 새 값으로 */
export function pickGoal(w, prev = null) {
  const c = goalCandidates(w), all = [...c.S, ...c.G, ...(c.T ? [c.T] : [])];
  if (prev && goalStatus(w, prev) === "ok") { const same = all.find(g => g.id === prev.id); if (same && same.act) return same.kind === "wish" ? { ...same, wd: prev.wd } : same; }
  const act = c.S.filter(g => g.act).sort((a, b) => b.ratio - a.ratio);
  if (act[0] && (act[0].ratio >= 0.5 || !c.G.length)) return act[0];
  if (c.G[0]) return c.G[0];
  if (c.T?.act) return c.T;
  const info = c.info;
  if (!info) return c.T || { id: "top", kind: "wait", icon: "⭐", label: GOAL_TEXT.top };
  if (info.rows.every(r => r.done)) return info.repOk ? { id: "ready", kind: "wait", icon: "⭐", label: `★${info.n} ${GOAL_TEXT.ready}`, star: info.n }
    : { id: "rep", kind: "wait", icon: "⭐", label: GUESTS_READY ? GOAL_TEXT.repGuests : GOAL_TEXT.repWishes, star: info.n };
  const near = c.S.slice().sort((a, b) => b.ratio - a.ratio)[0];
  return { id: `wait:${near.req}`, kind: "wait", icon: GOAL_WAIT_ICON[near.reqKind] || near.icon, label: GOAL_WAIT_LABEL[near.reqKind] || near.label, star: info.n, left: c.S.length };
}

/** 목표 줄 글. done: 막 이룬 목표(✓) · small: 휴대폰(앞의 「★2까지」를 뺌) */
export function goalLineText(g, { small = false, done = false } = {}) {
  if (!g) return "";
  const head = done ? "✓ " : "", tail = " ›";
  if (g.kind === "star") return `${head}${small ? "" : `★${g.star}까지  `}${g.icon} ${g.label}  ${done ? g.need : g.have}/${g.need}${tail}`;
  if (g.kind === "wait" && g.left) return `${head}${g.icon} ${g.label}  ${small ? "" : `★${g.star}까지 `}${g.left}개 남음${tail}`;
  if (g.kind === "wait" && g.star && !small) return `${head}${g.icon} ${g.label}  ★${g.star}까지${tail}`;
  if (g.kind === "guest" && g.need) return `${head}${g.icon} ${g.label}  ${done ? g.need : g.have}/${g.need}${tail}`;
  return `${head}${g.icon} ${g.label}${tail}`;
}

/** 목표 목록(소원 앱 맨 위): 다음 별 조건 줄(막대·✓) · 이야기 고칠 곳. 평판은 별 화면에서만 */
export function goalListHtml(w) {
  const info = nextStarInfo(w), t = storyGoal(w);
  if (!info) return `<h4 class="av-h">🎯 ${glEsc(GOAL_TEXT.top)}</h4>` + (t ? `<div class="dreq"><span class="ico">${t.icon}</span><div><div class="dtx"><span>${glEsc(t.label)}</span></div></div></div>` : "");
  const rows = info.rows.map(r => `<div class="dreq${r.done ? " done" : ""}" data-goal="${r.id}"><span class="ico">${r.done ? "✅" : r.icon}</span><div><div class="dtx"><span>${glEsc(r.label)}</span><em>${r.have} / ${r.need}</em></div><div class="rbar"><i style="width:${Math.round(r.have / r.need * 100)}%"></i></div></div></div>`).join("");
  const note = info.ready ? `<p class="dnote"><b>★${info.n} ${glEsc(GOAL_TEXT.ready)}</b></p>`
    : info.rows.every(r => r.done) ? `<p class="dim dsub">${glEsc(GUESTS_READY ? GOAL_TEXT.repGuests : GOAL_TEXT.repWishes)}. 소문이 조금만 더 퍼지면 별이 올라요</p>` : "";
  const story = t ? `<div class="dreq" data-goal="${t.id}"><span class="ico">${t.icon}</span><div><div class="dtx"><span>${glEsc(t.label)}</span></div></div></div>` : "";
  return `<h4 class="av-h">🎯 ★${info.n}까지 <span class="dim">${glEsc(info.def.name)}</span></h4>${rows}${note}${guestListHtml(w)}${story}`;
}
/** 목표 목록의 손님 칸: 손님마다 한 줄(얼굴·이름·이룬 수) + 안 이룬 바람 · 떠날 때를 말로 */
export function guestListHtml(w) {
  const list = (w.guests || []); if (!list.length) return "";
  return `<h4 class="av-h">🧳 손님</h4>` + list.map(g => { const done = g.wishes.filter(x => x.done).length, left = g.wishes.filter(x => !x.done).map(x => wishLabel(w, g, x).label);
    return `<div class="dreq${done === g.wishes.length ? " done" : ""}" data-guest="${glEsc(g.gid)}"><span class="ico">${guestIcon(g)}</span><div><div class="dtx"><span>${glEsc(g.name)}</span><em>${done} / ${g.wishes.length}</em></div><p class="dim dsub">${glEsc([left.join(", "), leaveText(g)].filter(Boolean).join(". "))}</p></div></div>`; }).join("");
}
