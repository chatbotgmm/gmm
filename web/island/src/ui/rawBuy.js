// 🪵 오늘 산 재료(상인 B안, 순수: DOM을 모름 → node 시험 가능). 시장 카드 · 갈매마켓 · 은행 화면이 같이 씀.
//  · 나무·돌·철을 든 갈매미가 은행 창구(시장 당번이 근무 중이면 시장 창구)에서 바로 팖 → 은행이 금고 돈으로 사서 공사 재료로(World.sellRaw)
//  · 하루 매입 예산 안에서만 삼(남은 예산 = World.buyLeft: 오늘 남은 한도와 금고 여윳돈 중 작은 것). 못 산 재료는 갈매미 가방에 남고 다음 날 팖
//  · 글: 짧고 쉽게, 가운뎃점·괄호 없음
import { ITEM_ICON, ITEM_NAME, RAW } from "../world/economy.js";
import { fmtNum } from "./hudParts.js";

const rbEsc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** 오늘 산 재료 { n, coins, items, who, at } · 남은 예산(중앙은행이 없으면 null) */
export function rawBuyOf(w) {
  const t = w.rawTodayInfo?.() || { n: 0, coins: 0, items: { wood: 0, stone: 0, iron: 0 }, who: [], at: { bank: 0, market: 0 } };
  const left = w.monOn?.() ? Math.max(0, Math.floor(w.buyLeft())) : null;
  return { ...t, left };
}
/** 한 줄: "🪵 오늘 산 재료 12개 🪙20, 남은 예산 🪙40" */
export function rawBuyLine(w) {
  const r = rawBuyOf(w);
  return `🪵 오늘 산 재료 <b>${fmtNum(r.n)}개</b> 🪙<b>${fmtNum(r.coins)}</b>${r.left != null ? `, 남은 예산 🪙<b>${fmtNum(r.left)}</b>` : ""}`;
}
/** 예산이 바닥났을 때 한 줄(없으면 "") */
export function rawBuyWarn(w) {
  const r = rawBuyOf(w); if (r.left == null) return "";
  const cheap = Math.min(...RAW.map(k => w.prices?.[k] ?? 1));
  return r.left < cheap ? `<p class="bc-warn">오늘 살 만큼 다 샀어요. 남은 재료는 갈매미 가방에 두었다가 내일 팔아요</p>` : "";
}
/** 오늘 판 갈매미 표 + 지금 사는 값 표 */
export function rawBuyTables(w, max = 6) {
  const r = rawBuyOf(w), who = [...r.who].sort((a, b) => b.n - a.n);
  const whoH = who.length ? `<table class="tbl bc-tbl">${who.slice(0, max).map(x => `<tr><td>${rbEsc(x.name)}</td><td>${fmtNum(x.n)}개 🪙${fmtNum(x.coins)}</td></tr>`).join("")}${who.length > max ? `<tr><td class="dim">그 밖에 ${who.length - max}마리</td><td></td></tr>` : ""}</table>`
    : `<p class="bc-note">오늘은 아직 아무도 안 팔았어요</p>`;
  const stock = k => Math.floor(w.bankMat ? w.bankMat(k) : w.res?.[k] || 0);
  const priceH = `<table class="tbl bc-tbl">${RAW.map(k => `<tr><td>${ITEM_ICON[k]} ${ITEM_NAME[k]}</td><td>🪙${w.prices?.[k] ?? 0}, 은행 창고 ${fmtNum(stock(k))}개</td></tr>`).join("")}</table>`;
  return { whoH, priceH };
}
/** 사는 곳·값 정하는 법 안내 */
export const RAW_BUY_NOTE = `<p class="bc-note">나무와 돌과 철은 은행 창구에서 사요. 시장 당번이 일할 때는 시장 창구에서도 사요. 은행 창고에 많이 쌓이면 싸게, 모자라면 비싸게 사요</p>`;
