// 갈매폰 앱 부품(순수 HTML 조각: DOM을 모름 → tests/phonekit.test.js). 폰 개편 #46 P3.
//  · 머리 막대(‹ 이전 이름 + 제목) · 나눔 단추(segmented) · 무리 목록(inset grouped list) · 카드 · 빈 상태 · 안내 띠
//  · 모양은 index.html 「갈매폰 2」 CSS의 .k-* 묶음. 누르는 칸은 모두 44px 이상(--hit), 글자는 --fs-cap(터치 13px) 이상
//  · 글은 모두 이스케이프(이름은 플레이어가 지을 수 있음). attrs는 data-*·aria-* 이름만 받음
import { APP_NAMES } from "./phoneHome.js";

export const kEsc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
/** data-* · aria-* · role · tabindex만 붙임(다른 이름은 버림: on* 핸들러를 끼워 넣지 못하게) */
export function kAttrs(a = {}) {
  return Object.entries(a || {}).filter(([k, v]) => /^(data-[a-z0-9-]+|aria-[a-z]+|role|tabindex)$/.test(k) && v != null && v !== false)
    .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${kEsc(v)}"`)).join("");
}

/** 설정 갈래(쪽 넘김 목록) 이름 */
export const SET_SECTIONS = { screen: { icon: "🖼️", name: "화면" }, sound: { icon: "🔊", name: "소리" }, game: { icon: "🌤️", name: "게임" }, keys: { icon: "⌨️", name: "조작" } };
/** 머리 막대 글: { back: 뒤로 단추 글(없으면 ""), title }. from = 이 앱을 연 곳(null 홈, "menu" 제어 센터), sub = 앱 안의 둘째 쪽 */
export function appBarOf(app, { from = null, sub = null, title = null } = {}) {
  if (app == null) return { back: "", title: "" };
  if (app === "menu") return { back: "", title: APP_NAMES.menu };
  if (app === "settings" && sub && SET_SECTIONS[sub]) return { back: APP_NAMES.settings, title: SET_SECTIONS[sub].name };
  return { back: from ? APP_NAMES[from] || "뒤로" : "홈", title: title ?? APP_NAMES[app] ?? "" };
}

/** 나눔 단추(iOS segmented control): 회색 칸 안 흰 알약 2~4개. items = [{ v, label, badge? }] */
export function kSeg(items, on, { name = "seg", label = "" } = {}) {
  const btn = it => { const sel = String(it.v) === String(on);
    return `<button type="button" class="k-segb${sel ? " on" : ""}" role="tab" aria-selected="${sel}" data-${kEsc(name)}="${kEsc(it.v)}">${kEsc(it.label)}${it.badge ? ` <b class="k-pill">${kEsc(it.badge)}</b>` : ""}</button>`; };
  return `<div class="k-seg" role="tablist"${label ? ` aria-label="${kEsc(label)}"` : ""}>${(items || []).map(btn).join("")}</div>`;
}

/** 목록 줄 하나. { icon, title, sub, value, tone(up|down), chev, danger, attrs, tag(button|div) }. 누를 수 있으면 button */
export function kRow(r = {}) {
  const tag = r.tag || (r.attrs && Object.keys(r.attrs).some(k => k.startsWith("data-")) ? "button" : "div");
  const cls = `k-row${r.danger ? " k-danger" : ""}${tag === "div" ? " k-static" : ""}`;
  const icon = r.icon ? `<span class="k-ic" aria-hidden="true">${kEsc(r.icon)}</span>` : "";
  const text = `<span class="k-tx"><b>${kEsc(r.title)}</b>${r.sub ? `<span class="k-sub">${kEsc(r.sub)}</span>` : ""}</span>`;
  const val = r.value != null && r.value !== "" ? `<span class="k-val${r.tone ? ` ${r.tone === "up" ? "k-up" : "k-down"}` : ""}">${kEsc(r.value)}</span>` : "";
  const chev = (r.chev ?? tag === "button") ? `<i class="k-chev" aria-hidden="true">›</i>` : "";
  return `<${tag}${tag === "button" ? ` type="button"` : ""} class="${cls}"${kAttrs(r.attrs)}>${icon}${text}${val}${chev}</${tag}>`;
}
/** 무리 목록(흰 둥근 판 안 줄들). head = 판 위 작은 머리 글, foot = 판 아래 설명 */
export function kList(rows, { head = "", foot = "", label = "" } = {}) {
  const list = (rows || []).filter(Boolean);
  if (!list.length) return "";
  return `${head ? `<h4 class="k-h">${kEsc(head)}</h4>` : ""}<div class="k-list"${label ? ` role="group" aria-label="${kEsc(label)}"` : ""}>${list.map(kRow).join("")}</div>${foot ? `<p class="k-foot">${kEsc(foot)}</p>` : ""}`;
}
/** 카드(흰 둥근 판, 그림자 1단). html은 이미 만든 HTML */
export const kCard = (html, { cls = "", attrs = null } = {}) => `<div class="k-card${cls ? " " + kEsc(cls) : ""}"${kAttrs(attrs)}>${html}</div>`;
/** 빈 상태: 큰 그림 + 굵은 한 줄 + 설명 한 줄 + 주요 단추 하나(있으면) */
export function kEmpty({ icon = "", title = "", text = "", action = null } = {}) {
  return `<div class="k-empty" role="status">${icon ? `<div class="k-eic" aria-hidden="true">${kEsc(icon)}</div>` : ""}<b>${kEsc(title)}</b>${text ? `<p>${kEsc(text)}</p>` : ""}` +
    (action ? `<button type="button" class="go k-eact"${kAttrs(action.attrs)}>${kEsc(action.label)}</button>` : "") + `</div>`;
}
/** 제어 센터 타일 하나. wide = 두 칸(계속하기), on = 밝은 타일(켜짐) */
export const kTile = ({ icon = "", label = "", wide = false, on = false, attrs = null, id = "" } = {}) =>
  `<button type="button"${id ? ` id="${kEsc(id)}"` : ""} class="k-tile${wide ? " k-wide" : ""}${on ? " on" : ""}"${kAttrs(attrs)}><span class="k-tic" aria-hidden="true">${kEsc(icon)}</span><span class="k-tl">${kEsc(label)}</span></button>`;
