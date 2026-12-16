// 갈매폰 홈(순수: DOM을 모름 → tests/phonehome.test.js). 폰 개편 #46 P1.
//  · 앱 이름과 아이콘, 홈 격자와 독의 차례(생긴 앱만 빈칸 없이 앞으로 당김)
//  · 배지 규칙: 한 아이콘엔 하나만(숫자 > 점 > 「새 앱」), 9를 넘으면 9+, 정보만 있는 앱(마을 별, 갈매마켓)과 곧 열리는 앱(카메라)은 배지 없음. 📸 끼룩 = 안 본 사진 수
//  · 배경 화면: 때(새벽, 낮, 노을, 밤) × 계절 16가지 색 묶음 + 그 위 글자 색(대비 4.5:1 넘게)
//  · 위젯(오늘의 마을)과 상태 막대 값
import { newsDay } from "../world/news.js";

/** 앱 이름(가운뎃점 없는 짧은 이름). 머리 막대 제목과 홈 아이콘 이름이 같음. 개편 R1: 독 = 전화, 메시지, 끼룩, 은행 */
export const APP_NAMES = { phone: "전화", msg: "메시지", kiruk: "끼룩", bank: "은행", wish: "할 일", market: "갈매마켓", bag: "배낭", camera: "카메라", town: "마을 별",
  story: "비밀 수첩", dex: "도감", settings: "설정", summon: "소환", files: "저장", help: "도움말", log: "지난 알림", build: "건설", parcel: "하늘 택배", nb: "이웃 섬", wx: "날씨 부탁", ship: "무역선" };
export const APP_ICONS = { phone: "📞", msg: "💬", kiruk: "📸", bank: "🏦", wish: "🎯", market: "🛒", bag: "🎒", camera: "📷", town: "⭐", story: "🗝️", dex: "📖", settings: "⚙️",
  summon: "🥚", files: "💾", help: "❓", log: "🔔", build: "🏠", parcel: "🎈", nb: "🕊️", wx: "☁️", ship: "⚓" };
/** 독 네 칸(이름도 둠) */
export const DOCK_APPS = ["phone", "msg", "kiruk", "bank"];
/** 격자 차례(4칸씩). 🏠 건설은 홈에 두지 않음(화면의 🔨 버튼) */
export const GRID_APPS = ["wish", "market", "bag", "camera", "town", "story", "dex", "settings", "parcel", "nb", "wx", "ship"];   // 🎈 하늘 택배 · 🕊️ 이웃 섬: 비행선 승강장 · 외교대사관을 지으면 생김(#104)
/** 홈에 아이콘이 없는 화면: 다른 앱 안에서 엶. 값 = 들어가는 앱(‹ 뒤로 글) */
export const INNER_APPS = { summon: "phone", files: "settings", help: "settings", log: "msg" };
/** 옛 앱 id → 새 앱 id(옛 단축키, 건물 카드, 저장해 둔 안내 기록이 깨지지 않게). 관계도는 연락처로 */
export const APP_ALIAS = { gulls: "phone", news: "msg", rel: "phone", decor: "bag", menu: "settings" };   // menu: 없앤 ☰ 제어 센터(예전 저장 · 탭 상태)는 설정으로
/** 앱 id 하나를 지금 쓰는 id로(모르는 id는 그대로) */
export const appIdOf = id => (id != null && Object.prototype.hasOwnProperty.call(APP_ALIAS, id) ? APP_ALIAS[id] : id);
/** 아직 다 열리지 않은 앱(정직한 「곧 열려요」 쪽): 배지를 달지 않음 */
export const SOON_APPS = new Set(["camera"]);
export const GRID_COLS = 4, GRID_PAGE = 16;
/** 정보만 있는 앱: 배지를 달지 않음 */
export const NO_BADGE = new Set(["town", "market", "camera"]);

/** 홈 배치: vis = 지금 보이는 앱(Set 또는 배열). 생긴 것만 차례대로(빈칸 없음), 한 쪽 16칸 */
export function homeLayout(vis) {
  const on = vis instanceof Set ? vis : new Set(vis || []);
  const grid = GRID_APPS.filter(a => on.has(a)), dock = DOCK_APPS.filter(a => on.has(a));
  const pages = []; for (let i = 0; i < grid.length; i += GRID_PAGE) pages.push(grid.slice(i, i + GRID_PAGE));
  return { grid, dock, pages: pages.length ? pages : [[]], rows: Math.ceil(grid.length / GRID_COLS) };
}

/** 숫자 글: 9를 넘으면 9+ */
export const badgeNum = n => (n > 9 ? "9+" : String(Math.max(0, Math.floor(n))));
/** 아이콘 하나의 배지: 숫자 > 점 > 「새 앱」. alert = 은행 「!」(숫자 자리) */
export function appBadge({ count = 0, alert = false, dot = false, fresh = false } = {}) {
  if (count > 0) return { kind: "count", text: badgeNum(count) };
  if (alert) return { kind: "count", text: "!" };
  if (dot) return { kind: "dot", text: "" };
  if (fresh) return { kind: "new", text: "새 앱" };
  return null;
}
/** 은행 「!」: 금고가 바닥이고 이번 날 더 찍을 수 있을 때만(다 찍은 뒤엔 누를 게 없는 배지가 됨). 꿈방울이 모자라 못 찍어도 안 띄움(#47) */
export function bankAlertOf(w) {
  if (!w?.economy || typeof w.vaultState !== "function") return false;
  const left = typeof w.printLeft === "function" ? w.printLeft() : 0;
  return w.vaultState() === "empty" && left > 0 && w.emergInfo?.()?.pay !== false;
}
/** 앱마다 배지. s = { act(쓸 수 있는 도장), summon(📞 연락처의 🥚 새 갈매미), story, bankAlert, msg(💬 안 읽은 대화방 수), newNews(💬 마을 소식지 새 기사 점), newDex, fresh(Set) } */
export function homeBadges(s = {}) {
  const fresh = s.fresh instanceof Set ? s.fresh : new Set(s.fresh || []), out = {};
  for (const a of [...DOCK_APPS, ...GRID_APPS]) {
    const b = NO_BADGE.has(a) ? appBadge({ fresh: fresh.has(a) }) : appBadge({
      count: a === "wish" ? s.act || 0 : a === "phone" ? s.summon || 0 : a === "story" ? s.story || 0 : a === "msg" ? s.msg || 0 : a === "kiruk" ? s.kiruk || 0 : 0,   // 💬 = 안 읽은 대화방 수(개편 R2)
      alert: a === "bank" && !!s.bankAlert,
      dot: (a === "msg" && !!s.newNews) || (a === "dex" && !!s.newDex),
      fresh: fresh.has(a) });
    if (b) out[a] = b;
  }
  return out;
}
/** 📱 버튼: 빨간 숫자 = 앱 숫자 배지의 합, 없으면 점(다른 배지가 하나라도 있으면) */
export function phoneBtnBadge(badges = {}) {
  let n = 0, other = false;
  for (const b of Object.values(badges)) { if (b.kind === "count" && /^\d+$/.test(b.text)) n += +b.text; else if (b.kind === "count" && b.text === "9+") n += 10; else other = true; }
  return { count: n, text: n ? badgeNum(n) : "", dot: !n && other };
}

// ---- 배경 화면: 때 × 계절
export const TODS = ["dawn", "day", "dusk", "night"];
export const TOD_NAMES = { dawn: "새벽", day: "낮", dusk: "노을", night: "밤" };
/** 때: 밤(마을 규칙의 world.isNight, 해가 진 뒤)이 먼저 · 아침 9시 전은 새벽 · 저녁 5시 뒤는 노을 · 그 밖은 낮 */
export function todOf(hour, night = false) {
  if (night) return "night";
  const h = Number.isFinite(hour) ? hour : 12;
  return h < 9 ? "dawn" : h >= 17 ? "dusk" : "day";
}
/** 색 묶음 [위, 가운데, 아래(수평선 근처), 바다]. 이미지·블러 없이 CSS 그라데이션만 */
export const PHONE_WALLS = {
  spring: { dawn: ["#f7d9e3", "#f9e6dc", "#fbefd9", "#8fc4cf"], day: ["#bfe3f2", "#dff1ee", "#f6eedd", "#6fb3c4"], dusk: ["#f3b8a5", "#e99a9a", "#b98aa8", "#6d7fa3"], night: ["#1f2a4a", "#2c3561", "#3e3f6e", "#1a2a44"] },
  summer: { dawn: ["#fde2c4", "#fbeccd", "#e8f3e8", "#5fb0c6"], day: ["#8fd3f0", "#bfe8f4", "#e9f7f3", "#2f9bc0"], dusk: ["#ffb27a", "#f08a6c", "#a8667f", "#3f6a8c"], night: ["#13284a", "#1d3a63", "#2b4a73", "#0f2540"] },
  autumn: { dawn: ["#f6d2b0", "#f8e0c4", "#f6ead6", "#7fa9b8"], day: ["#ffd9b0", "#fbc79a", "#f2a77e", "#5b8aa6"], dusk: ["#f6a565", "#e8946a", "#9a5a5e", "#3e5a78"], night: ["#231f3a", "#33284d", "#45305a", "#1b2236"] },
  winter: { dawn: ["#dfe4f4", "#ece8f2", "#f6eff0", "#9db8c8"], day: ["#cfe4f4", "#e6f0f7", "#f6f8fa", "#8fb3c8"], dusk: ["#c9b3d6", "#b59ac4", "#8c7fa8", "#56688a"], night: ["#141c33", "#1f2a47", "#2c3557", "#111a2c"] },
};
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** 상대 휘도(WCAG) */
export function luminance(hex) {
  const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = hexRgb(hex); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
/** 대비(WCAG): 1 ~ 21 */
export function contrast(a, b) { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
export const INK_DARK = "#24303a", INK_LIGHT = "#ffffff";
/** 바탕 위 글자 색: 짙은 글과 흰 글 가운데 대비가 큰 쪽 */
export const inkOn = bg => (contrast(bg, INK_DARK) >= contrast(bg, INK_LIGHT) ? INK_DARK : INK_LIGHT);
/** 배경 화면 하나: 계절(모르는 값은 봄) × 때. ink = 상태 막대 글(위 색 위), label = 아이콘 이름 글(가운데 색 위) */
export function wallpaperOf(season, tod) {
  const s = PHONE_WALLS[season] ? season : "spring", t = TODS.includes(tod) ? tod : "day";
  const [top, mid, bot, sea] = PHONE_WALLS[s][t];
  return { season: s, tod: t, top, mid, bot, sea, ink: inkOn(top), label: inkOn(mid), orb: t === "night" ? "moon" : "sun", stars: t === "night", key: `${s}-${t}` };
}

// ---- 상태 막대와 위젯
/** 시각 글에서 HH:MM만(아이콘·날짜·배수는 뺌) */
export const phoneClock = label => (String(label ?? "").match(/\d{1,2}:\d{2}/) || [""])[0];
/** 날씨 칩 글(🍂 가을 · ☁️ 흐림)을 아이콘만으로(🍂☁️). 밤이면 맑음 ☀️을 🌙로 */
export const weatherShort = (label, night = false) => { const t = String(label ?? "").replace(/ [가-힣]+(?= · |$)/g, "").replace(/ · /g, "").replace(/\s+/g, ""); return night ? t.replace(/☀️|☀️/g, "🌙") : t; };
/** 오늘의 마을 위젯 값(머리 글은 「마을 n일째」: 상태 막대의 기기 시각과 섞이지 않게): 마을 n일째, 갈매미 수, 다 지은 집 수, 별, 다음 목표 한 줄과 막대(have/need가 있을 때만) */
export function widgetOf(w, goal = null, { isHouse = () => false, isDone = () => true } = {}) {
  let houses = 0; for (const b of w?.buildings?.values?.() || []) if (isHouse(b) && isDone(b)) houses++;
  const g = goal && goal.label ? goal : null, ratio = g && g.need > 0 ? Math.max(0, Math.min(1, (g.have || 0) / g.need)) : null;
  return { day: newsDay(w?.time || 0), gulls: w?.units?.length || 0, houses, stars: Math.max(0, Math.min(5, w?.fame?.stars || 0)),
    goal: g ? `${g.icon ? g.icon + " " : ""}${g.label}` : "", ratio };
}
const hEsc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** 위젯 HTML(누르면 할 일 앱: 바깥 단추가 받음) */
export function widgetHtml(v) {
  const stars = "★".repeat(v.stars) + "☆".repeat(5 - v.stars);
  return `<span class="pw-day">마을 <b>${v.day}일째</b></span>` +
    `<span class="pw-row"><span class="pw-big">🐦 ${v.gulls}마리</span><span class="pw-big">🏠 ${v.houses}채</span><span class="pw-stars" aria-label="별 ${v.stars}개">${stars}</span></span>` +
    (v.goal ? `<span class="pw-goal">${hEsc(v.goal)}</span>` : "") +
    (v.ratio != null ? `<span class="pw-bar" aria-hidden="true"><i style="width:${Math.round(v.ratio * 100)}%"></i></span>` : "");
}
/** 끌어 내려 닫기: 놓을 때 끈 거리가 기기 높이의 25%를 넘거나, 빠르게(0.6 px/ms 넘게) 24px 넘게 내렸으면 닫힘 */
export const dragCloses = (dy, vy, h) => dy > 0.25 * (h || 0) || (vy > 0.6 && dy > 24);
