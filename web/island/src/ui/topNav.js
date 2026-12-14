// 🧭 위 네비 카드와 「지금 할 일 하나」(개편 R3, 설계 2-7 · 3-13 · mock m21_topnav · m23_todo). 순수: DOM을 모름 → node 시험 가능.
//  카드 세 줄
//   1줄: 🏝️ 섬 이름 + 「n일째」, 오른쪽 별(누르면 ⭐ 마을 별) · 🗺️ 지도 · ☰
//   2줄: 네 칸 고정. 칸마다 큰 값 한 줄 + 작은 낱말 한 줄
//        ☀️ 시각 / 날씨와 기온 · 🏦 금고 / 모자람·알맞음·남아돎 · 📈 물가 / 오르는 중·그대로·내리는 중 · 🐦 주민 / 기분(배고프면 「😣 배고파요」)
//   3줄: 🎯 지금 할 일 하나(할 일 앱 맨 위와 같은 것)
//  뺀 것: 🪙 마을 돈 칩(은행 앱 「마을」 쪽으로) · 소원 띠(소원은 메시지로 옴, 위 줄엔 할 일 말투로) · 배고픔 띠(🐦 칸 낱말로)
//  「지금 할 일 하나」는 목표 줄 pickGoal(goalLine.js)이 고른 것을 그대로 쓰고 글만 할 일 말투로 바꿈 → famesim(pickGoal을 씀)과 고르는 차례가 같음.
import { newsDay } from "../world/news.js";
import { nextStarInfo, ISLAND_DEFAULT } from "../world/fame.js";
import { WISH_BY_ID, wishText } from "../world/wishes.js";
import { wishBuildId } from "./qolViews.js";
import { josa } from "../util.js";

const tnEsc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const tnNum = n => Math.floor(Number(n) || 0).toLocaleString("ko-KR");
const tnShort = n => { const v = Math.floor(Number(n) || 0); return Math.abs(v) < 10000 ? tnNum(v) : `${(v / 10000).toFixed(1).replace(/\.0$/, "")}만`; };

// ---- 2줄 네 칸
/** 🏦 칸: { big, word, tone(ok|low|empty|plenty|null) }. 낱말은 은행 앱 잔액 카드와 같은 경고 얼굴(World.vaultFace → rate.js vaultFace)에서:
 *  look = { key: empty|tight|ok|idle }. 바닥(empty)만 「🚨 바닥」·「💸 품삯 밀림」, 경고는 금고 30 미만·품삯 몫 아래일 때 「⚠️ 빠듯함」(main 기준),
 *  나머지는 알맞음·남아돎. 띠 「모자람」은 은행 앱 띠 카드에만(vault-fix 검토 권고 b: 평소 판 거의 모든 날 경고가 켜지던 것을 고침) */
export function vaultCellOf({ economy = true, vault = 0, owed = 0, state = "ok", coins = 0, look = null } = {}) {
  if (!economy) return { big: `🪙 ${tnShort(coins)}`, word: "가진 동전", tone: null };
  const big = `🏦 ${tnShort(vault)}`, key = look?.key || (state === "empty" ? "empty" : state === "low" ? "tight" : "ok");
  if (key === "empty") return { big, word: owed > 0 ? "💸 품삯 밀림" : "🚨 바닥", tone: "empty" };
  if (key === "tight") return { big, word: "⚠️ 빠듯함", tone: "low" };
  return key === "idle" ? { big, word: "남아돎", tone: "plenty" } : { big, word: "알맞음", tone: "ok" };
}
/** 물가가 하루에 이만큼 넘게 움직이면 「오르는 중」·「내리는 중」(monetary.js STABLE_PI와 같은 1%) */
export const PRICE_MOVE = 0.01;
/** 📈 칸: 중앙은행이 없는 섬은 null(칸을 숨김) */
export function priceCellOf(mon) {
  if (!mon) return null;
  const pi = Number(mon.pi) || 0, idx = Number.isFinite(mon.index) ? mon.index : Math.round((Number(mon.P) || 1) * 100);
  const dir = pi >= PRICE_MOVE ? "up" : pi <= -PRICE_MOVE ? "down" : "flat";
  return { big: `${dir === "up" ? "📈" : dir === "down" ? "📉" : "📊"} ${idx}`, word: dir === "up" ? "오르는 중" : dir === "down" ? "내리는 중" : "그대로", tone: dir };
}
/** 🐦 칸: 마릿수 + 기분 낱말(평균 만족도). 배고픈 갈매미가 있고 내가 손쓸 수 있으면(시장이 없음) 「😣 배고파요」 */
export function popCellOf(n = 0, sat = 50, { hungry = false, adv = false } = {}) {
  const big = `🐦 ${n}`;
  if (!n) return { big, word: "아직 없음", tone: null };
  if (hungry) return { big, word: "😣 배고파요", tone: "warn" };
  const m = sat >= 75 ? ["😄", "아주 좋음"] : sat >= 55 ? ["🙂", "만족"] : sat >= 35 ? ["😐", "그저 그럼"] : ["😣", "속상함"];
  return { big, word: `${m[0]} ${m[1]}${adv ? ` ${Math.round(sat)}` : ""}`, tone: sat < 35 ? "warn" : null };
}
/** 1줄: 섬 이름 · 마을 n일째 · 별 수 */
export const isleOf = w => ({ name: w?.fame?.islandName || ISLAND_DEFAULT, day: newsDay(w?.time || 0), stars: Math.max(0, Math.min(5, w?.fame?.stars || 0)) });
/** 별 줄: ★★☆☆☆(휴대폰도 다섯 칸, 별이 얼마나 남았는지 한눈에) */
export const starRow = n => "★".repeat(Math.max(0, Math.min(5, n | 0))) + "☆".repeat(5 - Math.max(0, Math.min(5, n | 0)));

// ---- 3줄과 할 일 앱 맨 위: 지금 할 일 하나
/** 소원 → 할 일 말(인용 대신 내가 할 일). 없는 소원은 소원 글 그대로 */
export const WISH_TODO = { market: "시장 짓기", field: "밭 짓기", dock: "부두 짓기", home: "살 집 마련하기", friend: "새 갈매미 부르기", stairs: "계단 짓기",
  houses: "집 한 채 더 짓기", storehouse: "저장고 짓기", cafe: "카페 짓기", lamp: "가로등 켜 주기", bed: "집에 침대 놓기", bench: "벤치 짓기", power: "풍차 짓기",
  giant: "자이언트의 집 짓기", neighbor: "단짝 옆에 집 짓기", festival: "축제 광장 꾸미기" };
/** 별 조건 kind → 「가기」 단추 */
const STAR_GO = {
  deco: { label: "🔨 장식 놓으러 가기", build: "" }, plaza: { label: "🔨 장식 놓으러 가기", build: "" }, plazas: { label: "🔨 장식 놓으러 가기", build: "" },
  kinds: { label: "🔨 새 건물 지으러 가기", build: "" }, gulls: { label: "🥚 갈매미 부르러 가기", at: { app: "phone" } },
  wishes: { label: "💬 소원 메시지 보기", at: { app: "msg" } }, festivals: { label: "🎪 축제 준비 보기", at: { app: "town" } }, delighted: { label: "⛵ 손님 보기", at: { app: "town" } }, chapter: { label: "🗝️ 비밀 수첩 열기", at: { app: "story" } },
  lamp: { label: "🗝️ 비밀 수첩 열기", at: { app: "story" } }, ended: { label: "🗝️ 비밀 수첩 열기", at: { app: "story" } },
};
const STAR_GO_ELSE = { label: "⭐ 마을 별 보기", at: { app: "town" } };
const wishParts = (w, g) => { const [, uid, id] = String(g.id).split(":"); const x = (w.wishes || []).find(o => String(o.unitId) === uid && o.id === id), u = (w.units || []).find(o => String(o.unitId) === uid);
  return { x, u, d: x ? WISH_BY_ID[x.id] : WISH_BY_ID[id] }; };
/** 고른 목표(pickGoal) → 할 일 카드 값 { icon, title, sub, have?, need?, go: { label, build? | at? }, talk: { label, thread } | null }. 목표가 없으면 null */
export function nowTaskOf(w, g) {
  if (!g) return null;
  if (g.kind === "star") {
    const info = nextStarInfo(w), left = info ? info.rows.filter(r => !r.done).length : 0;
    const house = g.reqKind === "gulls" && w.summonInfo?.().needHouse ? wishBuildId(w, { id: "friend" }) : null;   // 빈 집이 없으면 부를 수 없음 → 집 짓기부터
    return { icon: g.icon, title: g.label, sub: left > 1 ? `★${g.star}까지 남은 목표 ${left}개` : `이것만 하면 ★${g.star} 조건이 다 차요`, have: g.have, need: g.need,
      go: house ? { label: "🔨 집 지으러 가기", build: house } : STAR_GO[g.reqKind] || STAR_GO_ELSE, talk: null };
  }
  if (g.kind === "wish") {
    const { x, u, d } = wishParts(w, g); if (!d) return { icon: g.icon, title: g.label, sub: "", go: { label: "💬 메시지 보기", at: { app: "msg" } }, talk: null };
    const name = u?.name || "", bid = x ? wishBuildId(w, x) : null;
    const go = bid ? { label: "🔨 지으러 가기", build: bid } : d.id === "friend" ? { label: "🥚 갈매미 부르러 가기", at: { app: "phone" } }
      : d.id === "bed" && u?.home != null ? { label: "🏠 집 보러 가기", at: { b: u.home } } : u ? { label: "📍 보러 가기", at: { u: u.unitId } } : { label: "💬 메시지 보기", at: { app: "msg" } };
    return { icon: d.icon, title: WISH_TODO[d.id] || wishText(d, w, u, x), sub: name ? `🐦 ${name}의 부탁` : "",
      go, talk: u ? { label: `💬 ${josa(name, "과", "와")} 대화`, thread: `u:${u.unitId}` } : null };
  }
  if (g.kind === "guest") { const [name, what] = String(g.label).split(": ");
    return { icon: g.icon, title: what || g.label, sub: what ? `🧳 손님 ${name}의 바람` : "", ...(g.need ? { have: g.have, need: g.need } : {}), go: { label: "⛵ 손님 보기", at: { app: "town" } }, talk: null }; }
  if (g.kind === "story") return { icon: g.icon, title: g.label, sub: g.act ? "고칠 조각을 다 모았어요" : "", go: { label: "🗝️ 비밀 수첩 열기", at: { app: "story" } }, talk: null };
  return { icon: g.icon, title: g.label, sub: g.left ? `★${g.star}까지 ${g.left}개 남음` : g.star ? `★${g.star}까지` : "", go: STAR_GO_ELSE, talk: null, wait: true };   // 기다림 · 준비됨 · 다 오름
}
/** 위 카드 3줄 글: 「🎨 광장에 장식 놓기  1/2 ›」 · 막 이룬 것은 앞에 ✓ */
export function nowLineText(w, g, { done = false } = {}) {
  const t = nowTaskOf(w, g); if (!t) return "";
  const prog = t.need ? `  ${done ? t.need : t.have}/${t.need}` : "";
  return `${done ? "✓ " : ""}${t.icon} ${t.title}${prog} ›`;
}
/** 할 일 앱 맨 위 카드(큰 글 + 큰 단추 둘). 단추: data-ngo(바로 가기 at 열쇠) 또는 data-nbuild(건설 모드, 빈 값이면 갤러리만) · data-nthread(대화방) */
export function nowCardHtml(w, g, { atKey = () => "", next = null } = {}) {
  const t = nowTaskOf(w, g); if (!t) return "";
  // 👉 기다림인데 「다음 한 가지」(world/nextGoal.js, hud가 고른 것)가 있으면 위 목표 줄과 같은 것을 크게: 기다림 글은 아래 작은 글로 남김
  if (next?.at) return `<section class="nowCard" aria-label="지금 할 일 하나"><p class="nw-k">지금 할 일 하나</p>` +
    `<h3 class="nw-t"><span class="nw-ic" aria-hidden="true">${tnEsc(next.icon)}</span><span>${tnEsc(next.text)}</span></h3>` +
    `<p class="nw-s">${tnEsc(t.title)}</p>` + (next.at.app === "wish" ? "" : `<div class="nw-acts"><button class="nw-go" type="button" data-ngo="${tnEsc(atKey(next.at))}">가 볼래요</button></div>`) + `</section>`;   // 부탁은 바로 아래 목록에 있으니(이 앱) 단추 없음
  const bar = t.need ? `<div class="rbar" aria-hidden="true"><i style="width:${Math.round(Math.min(1, (t.have || 0) / t.need) * 100)}%"></i></div>` : "";
  const prog = t.need ? ` <em class="nw-prog">${t.have}/${t.need}</em>` : "";
  const go = t.go ? `<button class="nw-go" type="button"${t.go.build != null ? ` data-nbuild="${tnEsc(t.go.build)}"` : ` data-ngo="${tnEsc(atKey(t.go.at))}"`}>${tnEsc(t.go.label)}</button>` : "";
  const talk = t.talk ? `<button class="nw-talk" type="button" data-nthread="${tnEsc(t.talk.thread)}">${tnEsc(t.talk.label)}</button>` : "";
  return `<section class="nowCard${t.wait ? " wait" : ""}" aria-label="지금 할 일 하나"><p class="nw-k">지금 할 일 하나</p>` +
    `<h3 class="nw-t"><span class="nw-ic" aria-hidden="true">${t.icon}</span><span>${tnEsc(t.title)}${prog}</span></h3>${bar}` +
    (t.sub ? `<p class="nw-s">${tnEsc(t.sub)}</p>` : "") + (go || talk ? `<div class="nw-acts">${go}${talk}</div>` : "") + `</section>`;
}
