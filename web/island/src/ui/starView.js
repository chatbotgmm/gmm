// ⭐ 별 화면 조각(순수: DOM을 모름). 마을 별 앱(appViews townAppHtml)이 위에서부터 씀.
//  머리: 별 줄 + 이름 + 평판 막대(평판 숫자는 여기에서만 보임) → 다음 별 조건 줄 → 다음 별이 되면 → 별마다 열리는 건물
import { STARS, MAX_STARS, starsText, nextStarInfo } from "../world/fame.js";
import { RANK_REWARD, unlockName } from "../world/rank.js";
import { sumHead, fmtNum, factRow } from "./hudParts.js";
import { STAR_CHANGES } from "../data/guests.js";
import { statueOf } from "../world/guests.js";

const starEsc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** 머리: ★★☆☆☆ · 이름 · 평판 막대 */
export function starHeadHtml(w) {
  const f = w.fame, cur = STARS[f.stars], info = nextStarInfo(w);
  const label = f.islandName ? `${f.islandName}, ${cur.name}` : cur.name;           // ★1부터 섬 이름(부두 간판)
  if (!info) return sumHead({ icon: "⭐", big: starsText(f.stars), label, lineHtml: "가장 유명한 마을이에요 🎉" });
  const left = info.rows.filter(r => !r.done).length;
  const line = info.ready ? "곧 별이 하나 늘어요 🎉" : `평판 <b>${fmtNum(info.repHave)} / ${fmtNum(info.repNeed)}</b> · 남은 일 <b>${left}</b>`;
  return sumHead({ icon: "⭐", big: starsText(f.stars), label, lineHtml: line, bar: Math.min(1, info.repHave / Math.max(1, info.repNeed)) });
}
/** 다음 별 조건 줄(막대와 ✓). 목표 목록과 같은 데이터 */
export function starReqsHtml(w) {
  const info = nextStarInfo(w); if (!info) return `<p class="dim">모든 별을 모았어요.</p>`;
  return `<p><b>★${info.n} ${starEsc(info.def.name)}</b></p>` + info.rows.map(r => `<div class="dreq${r.done ? " done" : ""}"><span class="ico">${r.done ? "✅" : r.icon}</span><div><div class="dtx"><span>${starEsc(r.label)}</span><em>${r.have} / ${r.need}</em></div><div class="rbar"><i style="width:${Math.round(r.have / r.need * 100)}%"></i></div></div></div>`).join("") +
    `<p class="dim">✅ 한 번 채우면 그대로</p>` + factRow([{ icon: "⭐", text: "평판 ↑" }, { icon: "⛵", text: "손님" }, { icon: "💭", text: "소원" }, { icon: "🎪", text: "축제" }, { icon: "🗝️", text: "등대" }]);
}
/** 다음 별이 되면: 세상 변화(간판·돛단배·여객선·아치·동상) + 새 건물 + 축하금 */
export function starNextHtml(w) {
  const info = nextStarInfo(w); if (!info) return "";
  const change = (STAR_CHANGES[info.n] || "").replace("{name}", statueOf(w).name);
  return `<ul class="av-list">${change ? `<li>${starEsc(change)}</li>` : ""}${info.def.unlock.map(id => `<li>🔓 ${starEsc(unlockName(id))} 건설</li>`).join("")}${w.economy ? `<li>🪙 갈매미마다 축하금 ${RANK_REWARD}</li>` : ""}</ul>`;
}
/** 별마다 열리는 건물 표 */
export function starTableHtml(w) {
  const n = w.fame.stars;
  return `<table class="tbl">${STARS.slice(1).map(s => `<tr${n >= s.n ? "" : ` class="zero"`}><td>${n >= s.n ? "✅" : "🔒"} ★${s.n} ${starEsc(s.name)}</td><td>${s.unlock.map(unlockName).map(starEsc).join(", ") || "–"}</td></tr>`).join("")}</table>`;
}
export const starNote = w => `${w.fame.stars} / ${MAX_STARS}`;
