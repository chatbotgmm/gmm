// 🧭 위 네비 네 칸의 상태 표시: 글 낱말(알맞음·오르는 중·아주 좋음·폭풍) 대신 그림·모양·색(정신없음 정리).
// 순수(DOM을 모름) — hud.js가 칸마다 큰 값(아이콘 + 숫자)과 표시(.tn-m)를 씀. 읽어 주는 글(aria-label)에는 낱말을 그대로 남김.
// 색만으로 알리지 않게: 금고는 칸 수(막대 0~3칸) + 바닥·모자람엔 「!」, 물가는 화살표 방향, 기분은 얼굴 표정, 날씨는 날씨 그림.

/** 큰 값 「🏦 1,240」 → ["🏦", "1,240"] (앞 그림 글자와 나머지). 그림이 없으면 ["", 글] */
export function splitBig(big) {
  const s = String(big ?? ""), m = s.match(/^(\S+)\s+(.*)$/u);
  return m && /\p{Extended_Pictographic}/u.test(m[1]) ? [m[1], m[2]] : ["", s];
}
/** 금고 칸: 막대 칸 수(바닥 0 · 모자람/빠듯함 1 · 알맞음 2 · 남아돎 3)와 주의 표시 */
export const VAULT_LV = Object.freeze({ empty: 0, low: 1, ok: 2, plenty: 3 });
export function vaultMark(tone) {
  if (!(tone in VAULT_LV)) return { lv: null, alert: "" };                  // 은행 없는 옛 섬(🪙 동전): 막대 없음
  return { lv: VAULT_LV[tone], alert: tone === "empty" ? "!!" : tone === "low" ? "!" : "" };
}
/** 물가 칸: 방향 화살표(오름 ↑ · 내림 ↓ · 그대로 →) */
export const PRICE_ARROW = Object.freeze({ up: "↑", down: "↓", flat: "→" });   // 글자 화살표(그림 이모지가 아니라 CSS 색을 받음)
export const priceMark = tone => PRICE_ARROW[tone] || "";
/** 주민 칸: 기분 낱말의 앞 얼굴(😄 🙂 😐 😣) — 낱말에 얼굴이 없으면(아직 없음 · 동전) 빈 글 */
export function moodMark(word) {
  const m = String(word ?? "").match(/^(\p{Extended_Pictographic}️?)/u);
  return m ? m[1] : "";
}
