// 화면 공통 부품(순수: DOM을 모름 → node 시험 가능). 갈매폰 앱·카드·위쪽 상태 줄이 같이 씀.
//  · sumHead: 핵심 요약 머리 — 큰 아이콘 + 큰 숫자 + 굵은 한 줄 + 진행 막대. 상태 색은 data-tone 하나(ok|low|empty|warn), 색만으로 알리지 않게 글 앞에 이모지도.
//  · moreBox: 자세히 보기 접기 <details class="more">. 펼침 상태는 부르는 쪽(hud.js의 Map)이 open으로 넘김(5Hz로 다시 그려도 펼친 채).
//  · valueRows: 값 표(큰 값 먼저, 0인 줄은 .zero로 흐리게).
//  · vaultChipOf · townChipOf · tempChipOf: 위쪽 상태 줄의 🏦 내 금고 · 🪙 마을 돈 · 🌡️ 기온 글자와 색 상태(화면 꼴마다 길이가 다름).
import { COMFORT_LO, COMFORT_HI } from "../world/climate.js";
import { BUILDINGS } from "../data/catalog.js";
import { vaultFace, vaultToneOf } from "../world/rate.js";

const partEsc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** 천 단위 쉼표(정수로 내림): 1234 → "1,234" */
export const fmtNum = n => Math.floor(Number(n) || 0).toLocaleString("ko-KR");
/** 휴대폰 위쪽 줄용 짧은 수: 쉼표 없이(9999까지), 1만부터는 "1.2만" */
export const fmtShort = n => { const v = Math.floor(Number(n) || 0); return Math.abs(v) < 10000 ? String(v) : `${(v / 10000).toFixed(1).replace(/\.0$/, "")}만`; };
/** 상태 색마다 글 앞에 붙는 이모지(색을 못 보는 사람도 알게) */
export const TONE_ICON = { ok: "✅", low: "⚠️", empty: "🚨", warn: "⚠️" };

/** 핵심 요약 머리. icon·big·label·line은 글자(태그로 읽히지 않게 바꿈), lineHtml은 이미 만든 HTML(색 숫자 등).
 *  bar: 0~1(없으면 막대 없음) · tone: ok|low|empty|warn(없으면 보통) · toneText: 상태 낱말("얼마 안 남음") — 이모지와 함께 줄 앞에 */
export function sumHead({ icon = "", big = "", label = "", line = "", lineHtml = "", bar = null, tone = null, toneText = "" } = {}) {
  const t = tone && TONE_ICON[tone] ? tone : null;
  const lead = t && toneText ? `<b class="sum-tone">${TONE_ICON[t]} ${partEsc(toneText)}</b>` : "";
  const body = lineHtml || partEsc(line);
  const ln = lead || body ? `<div class="sum-line">${lead}${lead && body ? " " : ""}${body}</div>` : "";
  const pct = Number.isFinite(bar) ? Math.round(Math.max(0, Math.min(1, bar)) * 100) : null;
  const br = pct === null ? "" : `<div class="rbar sum-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>`;
  return `<div class="sum"${t ? ` data-tone="${t}"` : ""}>${icon ? `<span class="sum-ico" aria-hidden="true">${partEsc(icon)}</span>` : ""}<div class="sum-main">` +
    `<div class="sum-top"><b class="sum-big">${partEsc(big)}</b>${label ? `<span class="sum-lab">${partEsc(label)}</span>` : ""}</div>${ln}${br}</div></div>`;
}

/** 자세히 보기 접기. key: 펼침을 기억하는 열쇠(data-more) · title: 요약 줄 글자 · html: 안쪽(이미 만든 HTML) · note: 요약 줄 오른쪽 작은 글(개수 등) */
export function moreBox(key, title, html, { open = false, note = "" } = {}) {
  return `<details class="more" data-more="${partEsc(key)}"${open ? " open" : ""}><summary><span class="more-t">${partEsc(title)}</span>` +
    `${note !== "" ? `<span class="more-n">${partEsc(note)}</span>` : ""}</summary><div class="more-b">${html}</div></details>`;
}

/** 값 표: rows = [[이름, 값], …] 또는 [[이름, 값, 보여 줄 글자]]. 값의 크기(절댓값) 큰 순, 0인 줄은 맨 아래로 흐리게 */
export function valueRows(rows, { fmt = fmtNum } = {}) {
  const list = rows.map((r, i) => ({ name: r[0], v: Number(r[1]) || 0, txt: r[2], i }))
    .sort((a, b) => (Math.abs(b.v) - Math.abs(a.v)) || (a.i - b.i));
  return `<table class="tbl vrows">${list.map(r => `<tr${r.v === 0 ? ` class="zero"` : ""}><td>${partEsc(r.name)}</td><td>${partEsc(r.txt ?? fmt(r.v))}</td></tr>`).join("")}</table>`;
}

const phoneOf = form => form === "portrait" || form === "landscape";
/** 🏦 내 금고 칩. bank: { vault, owed } · state: world.vaultState()(ok|low|empty) · look: world.vaultFace()(경고 얼굴: 빠듯함은 금고 30 미만·품삯 몫 아래일 때만, 위 칸·은행 앱 잔액 카드와 같음) · economy가 없으면(예전 섬) 🪙 창고 동전.
 *  돌려줌 { text, tone, tip } — 휴대폰은 아이콘+숫자, 태블릿은 "금고", PC는 "내 금고"에 경고 낱말(바닥·빠듯함)까지, 툴팁은 늘 낱말 */
export function vaultChipOf({ economy = true, vault = 0, owed = 0, state = "ok", coins = 0, look = null } = {}, form = "wide") {
  if (!economy) return { text: `🪙 ${fmtNum(coins)}`, tone: null, tip: "가진 동전. 누르면 🏦 은행" };
  const lk = look || vaultFace(state, null), tone = vaultToneOf(lk.key), n = fmtNum(vault), wage = owed > 0 ? "💸" : "";
  const word = tone === "ok" ? "" : lk.text, say = lk.text;
  const mark = tone === "empty" ? "🚨" : tone === "low" ? "⚠️" : "";
  let text;
  if (phoneOf(form)) text = `🏦${fmtShort(vault)}${mark}${wage}`;
  else if (form === "medium") text = `🏦 금고 ${n}${mark ? " " + mark : ""}${wage ? " " + wage : ""}`;
  else text = `🏦 내 금고 ${n}${word ? ` ${mark} ${word}` : ""}${wage ? " " + wage : ""}`;
  const tip = `내 금고 🪙${n} · ${say}${owed > 0 ? ` · 밀린 품삯 🪙${fmtNum(owed)}` : ""} · 누르면 🏦 은행`;
  return { text, tone, tip };
}
/** 🪙 마을 돈 칩(갈매미들이 가진 돈 합계 — 내 돈이 아님): 휴대폰 아이콘+숫자, 그 밖엔 "마을 돈" */
export const townChipOf = (supply, form = "wide") => phoneOf(form) ? `🪙${fmtShort(supply)}` : `🪙 마을 돈 ${fmtNum(supply)}`;
/** 기온 → 색 상태: 4°C 이하 cold(파랑) · 24°C 이상 hot(주황) · 그 밖 null */
export const TEMP_COLD = 4, TEMP_HOT = 24;
export const tempToneOf = air => air <= TEMP_COLD ? "cold" : air >= TEMP_HOT ? "hot" : null;
/** 🌡️ 기온(날씨 칩 안): 휴대폰 "3°" · 태블릿·PC "3°C"(날씨 이름 뒤라 🌡️ 없이도 기온으로 읽힘 — 한 줄에 들어가게). 반올림, 음수는 진짜 빼기표(−) */
export function tempChipOf(air, form = "wide") {
  const r = Math.round(Number.isFinite(air) ? air : 15), s = r < 0 ? `−${-r}` : String(r);
  return { text: phoneOf(form) ? `${s}°` : `${s}°C`, tone: tempToneOf(r) };
}
/** 날씨 칩을 눌렀을 때 덧붙는 기온 한 줄: 바깥 · 집 안 · 춥거나 더울 때 옷 없는 갈매미 수 */
export function tempNote(air, indoor, units = []) {
  const s = v => { const r = Math.round(v); return r < 0 ? `−${-r}` : String(r); };
  const bare = units.filter(u => !(u.clothes && u.clothes.length)).length;
  const feel = air < COMFORT_LO ? `🥶 쌀쌀해요${bare ? ` · 옷 없는 갈매미 ${bare}마리` : ""}` : air > COMFORT_HI ? "🥵 더워요" : "😊 지내기 좋아요";
  return `🌡️ 바깥 ${s(air)}° · 집 안 ${s(indoor)}° · ${feel}`;
}
/** 한눈 칸 줄(요약 머리 바로 밑): items = [{ icon, text, tone }](null은 건너뜀). tone low|empty|warn이면 경고색 + 글 앞 ⚠️/🚨(색만으로 알리지 않게), ok는 초록 */
export function factRow(items) {
  const list = items.filter(Boolean);
  if (!list.length) return "";
  return `<div class="facts">${list.map(f => { const t = f.tone && TONE_ICON[f.tone] ? f.tone : null, mark = t && t !== "ok" ? `${TONE_ICON[t]} ` : "";
    return `<span class="fact"${t ? ` data-tone="${t}"` : ""}>${mark}${f.icon ? `${partEsc(f.icon)} ` : ""}${partEsc(f.text)}</span>`; }).join("")}</div>`;
}

// ---- 가독성 개편 B + C(그림 섞기): 「이름 …… 숫자」 줄 · 값 띠 · 흐름 줄 · 빠르기 막대 · 물결 그림. 글은 짧게, 숫자와 그림은 크게
/** 「아이콘 이름 …… 값」 줄들. rows = [{ icon, label, value | valueHtml, tone, zero }](null은 건너뜀).
 *  zero: true인 줄(0인 숫자)은 숨김 — 0인 칸은 보여 주지 않음(표현 규칙 8). tone low|empty|warn이면 값 앞에 ⚠️/🚨, ok는 초록 */
export function rowList(rows, { cls = "" } = {}) {
  const list = rows.filter(r => r && !r.zero);
  if (!list.length) return "";
  return `<div class="rows${cls ? " " + cls : ""}">${list.map(r => { const t = r.tone && TONE_ICON[r.tone] ? r.tone : null, mark = t && t !== "ok" ? `${TONE_ICON[t]} ` : "";
    return `<div class="row"${t ? ` data-tone="${t}"` : ""}><span class="row-l">${r.icon ? `<i aria-hidden="true">${partEsc(r.icon)}</i> ` : ""}${partEsc(r.label)}</span>` +
      `<b class="row-v">${mark}${r.valueHtml ?? partEsc(r.value)}</b></div>`; }).join("")}</div>`;
}
/** 값 띠(저장고 물가 안정): cells = [{ v, text }] 왼쪽부터 싼 값. buy: 이 값 이하는 📥 모으는 칸, sell: 이 값보다 비싸면 📤 푸는 칸(둘 다면 both).
 *  now: ▼ 지금 표시를 붙일 칸의 v · legend: 띠 밑 짧은 줄들(HTML) */
export function priceBand({ cells = [], buy = -Infinity, sell = Infinity, now = null, nowText = "지금", legend = [], label = "음식 값 띠" } = {}) {
  const zone = v => v <= buy && v > sell ? "both" : v <= buy ? "buy" : v > sell ? "sell" : "mid";
  const head = cells.map(c => `<span class="pb-m">${c.v === now ? `▼ ${partEsc(nowText)}` : ""}</span>`).join("");
  const body = cells.map(c => `<span class="pb-c" data-z="${zone(c.v)}"${c.v === now ? ` data-now="1"` : ""}>${partEsc(c.text)}</span>`).join("");
  return `<div class="pband" role="img" aria-label="${partEsc(label)}"><div class="pb-r pb-top" aria-hidden="true">${head}</div><div class="pb-r">${body}</div></div>` +
    (legend.length ? `<div class="pb-leg">${legend.map(l => `<span>${l}</span>`).join("")}</div>` : "");
}
/** 흐름 줄: steps = [{ icon, label, big }] 사이에 →. 예: 💼 상인 → 🏚️ 0/60 → 👷 건축가 */
export function flowLine(steps, { label = "" } = {}) {
  const list = steps.filter(Boolean);
  return `<div class="flow"${label ? ` role="img" aria-label="${partEsc(label)}"` : ""}>${list.map(s => `<span class="fl-s"><i aria-hidden="true">${partEsc(s.icon || "")}</i>` +
    `${s.big != null ? `<b>${partEsc(s.big)}</b>` : ""}${s.label ? `<small>${partEsc(s.label)}</small>` : ""}</span>`).join(`<span class="fl-a" aria-hidden="true">→</span>`)}</div>`;
}
/** 빠르기 막대: rows = [{ icon, label, x, on }] — 막대 길이는 x / 가장 큰 x, 오른쪽에 ×x. on: 지금 고른 칸(굵게) */
export function speedBars(rows, { title = "" } = {}) {
  const max = Math.max(...rows.map(r => r.x), 0.0001);
  return `<div class="sbars">${title ? `<b class="sb-t">${partEsc(title)}</b>` : ""}${rows.map(r => `<div class="sb-r"${r.on ? ` data-on="1"` : ""}><span class="sb-l"><i aria-hidden="true">${partEsc(r.icon)}</i> ${partEsc(r.label)}</span>` +
    `<span class="sb-b" aria-hidden="true"><i style="width:${Math.round(r.x / max * 100)}%"></i></span><b class="sb-x">×${r.x}</b></div>`).join("")}</div>`;
}
/** 물결 그림(세기 고르는 단추): 0 큰 물결(그대로 출렁임) · 1 잔물결 · 2 곧은 줄 */
export function waveSvg(level) {
  const d = level === 0 ? "M2 12 C8 0, 14 0, 20 12 S32 24, 38 12 S50 0, 56 12" : level === 1 ? "M2 12 C8 7, 14 7, 20 12 S32 17, 38 12 S50 7, 56 12" : "M2 12 L56 12";
  return `<svg class="wave" viewBox="0 0 58 24" width="44" height="18" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`;
}

/** 배고파요 칩 글: 손쓸 일 하나만(시장을 지으면 갈매미가 거기서 먹음) */
export const HUNGER_CHIP = "😣 시장을 지으면 배불러요";
/** 배고파요 칩을 띄울 갈매미(가장 배고픈 한 마리) 또는 null. 다 지은 시장·저장고가 있으면 띄우지 않음: 갈매미가 알아서 먹으러 가니 고칠 일이 없는 경고 */
export function hungerCall(w, limit) {
  for (const b of w.buildings.values()) { const d = BUILDINGS[b.defId]; if ((d?.market || d?.storehouse) && w.isDone(b)) return null; }
  return w.units.filter(u => (u.full ?? 80) < limit).sort((a, b) => a.full - b.full)[0] || null;
}


// ---- 건설 갤러리 「장식」 안의 작은 갈래(장식이 28가지라 휴대폰에서 옆으로 한참 밀어야 했음). 카탈로그 def.decoGroup, 축제 장식은 fest
export const DECO_GROUPS = [["all", "모두"], ["yard", "마당"], ["sea", "바닷가"], ["stone", "석상"], ["fest", "축제"]];
/** 장식 → 갈래 id(장식이 아니면 null). decoGroup이 없는 예전 장식(가로등·벤치·화단·분수)은 마당 */
export const decoGroupOf = def => (!def?.deco ? null : def.festive ? "fest" : def.decoGroup || "yard");
/** 갤러리 카드 차례: 장식끼리는 갈래 차례(마당 → 바닷가 → 석상 → 축제)로 모으고, 나머지와 같은 갈래 안은 카탈로그 차례 그대로 */
/** 갤러리에 보일까: 역할 건물(사용자 모델 15개, def.role)은 다음 별 것까지만 잠금 카드로 미리 보여 줌(★0 갤러리가 잠긴 카드로 넘치지 않게). 다른 건물은 예전처럼 늘 보임 */
export const galleryShows = (d, rank = 0) => !d.role || (d.rank || 0) <= (rank || 0) + 1;
export function galleryOrder(defs) {
  const rank = d => { const g = decoGroupOf(d); return g ? DECO_GROUPS.findIndex(([id]) => id === g) : 0; };
  const firstDeco = defs.findIndex(d => d.deco); if (firstDeco < 0) return defs.slice();
  const decos = defs.filter(d => d.deco).map((d, i) => [d, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([d]) => d);
  const rest = defs.filter(d => !d.deco); return [...rest.slice(0, firstDeco), ...decos, ...rest.slice(firstDeco)];
}
