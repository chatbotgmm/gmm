// 🏛️ 은행 앱 기준금리 판 + 금고 알맞음 띠 + 🖨️ 긴급 발행 카드(개편 R4, 시안 m18_bank_rate_v2 · m19_bank_vault_v2). 순수 HTML(DOM을 모름 → tests/rateview.test.js).
//  · 기준금리 칸: ▼ 금리 ▲(0.5%p, 44px) · 지금과 다음 마을 날 · 은행장 조언 말풍선(▲나 ▼가 깜빡임, 금리는 플레이어만 바꿈) · 물가와 띠 90~110 · 7일 물가 그림 + 점선 내일 예상 ·
//    「n%면 다음 마을 날 예상」 다섯 줄(물가 · 저금 · 이자 지출 · 집 사기 · 장보기) · 예상은 예상이라는 말 · 긴급 발행 카드
//  · 내 금고 칸에 얹는 것: 알맞음 띠 카드(모자람 · 알맞음 · 남아돎 + 띠 막대) · 기준금리 한 줄(누르면 기준금리 칸)
//  · 단추: data-rate="down|up" · data-tax="down|up"(🧾 세율) · data-bktab="rate" · data-mint="open" → ui/bankPhone.js
//  글: 짧고 쉬운 말, 괄호와 가운뎃점 없음, 13px 이상(CSS .rt-*)
import * as RT from "../world/rate.js";
import { kEsc } from "./phoneKit.js";
import { fmtNum } from "./hudParts.js";
import { mintLackText } from "./dreamShopView.js";

const rtSign = n => (n > 0 ? `+${fmtNum(n)}` : n < 0 ? `−${fmtNum(-n)}` : "0");
/** 물가 지수 → 띠 글 「띠 안」 「띠 위」 「띠 아래」 */
export const bandText = P => ({ low: "띠 아래", ok: "띠 안", high: "띠 위" })[RT.priceBandOf(P)];
/** 물가 변화 → 방향 글 */
export const trendText = pi => (pi > 0.004 ? "오르는 중" : pi < -0.004 ? "내리는 중" : "그대로");
/** 은행장 자동이 금리를 바꾼 까닭 → 쉬운 말(메시지·판 공용) */
export const RATE_WHY = { high: "물가가 띠 위라서", rising: "물가가 오르는 중이라서", low: "물가가 띠 아래라서", falling: "물가가 내리는 중이라서", calm: "물가가 잔잔해서 보통 금리로 돌아가려고" };

/** 내일 예상 줄 [{ key, icon, title, value, tone }] (fc = World.rateForecast) */
export function forecastRows(fc, P) {
  if (!fc) return [];
  const a = fc.at, b = fc.base, now = Math.round(P * 100), save = a.saveDue, buyGap = a.buyers - b.buyers;
  const shopPct = b.shop > 0 ? Math.round((a.shop / b.shop - 1) * 100) : Math.round((a.V - b.V) / Math.max(0.01, b.V) * 100);
  return [
    { key: "price", icon: "📈", title: "물가", value: `${now} → ${a.index}`, tone: a.index > 110 || a.index < 90 ? "warn" : "ok" },
    { key: "save", icon: "🐷", title: "저금", value: save > 0 ? `갈매미들이 ${rtSign(save)} 맡겨요` : save < 0 ? `갈매미들이 ${fmtNum(-save)} 찾아 써요` : "그대로예요", tone: "" },
    { key: "interest", icon: "🏦", title: "이자 지출", value: a.interest > 0 ? `금고에서 🪙${fmtNum(a.interest)} 나가요` : "나가는 이자 없어요", tone: "" },
    { key: "house", icon: "🏠", title: "집 사기", value: buyGap < 0 ? `${-buyGap}마리가 미뤄요` : buyGap > 0 ? `${buyGap}마리가 더 사요` : a.buyers > 0 ? `${a.buyers}마리가 살 수 있어요` : "그대로예요", tone: buyGap < 0 ? "warn" : "" },
    { key: "shop", icon: "🛒", title: "장보기", value: shopPct ? `${shopPct > 0 ? "+" : "−"}${Math.abs(shopPct)}%` : "그대로예요", tone: "" },
  ];
}

/** 7일 물가 그림(SVG): 띠 90~110 칠함 + 지난 날 실선 + 내일 예상 점선. hist = mon.hist, next = 예상 물가 지수 */
export function priceSpark(hist = [], next = null, now = null) {
  const pts = hist.slice(-7).map(h => Math.round(h.P * 100)); if (now != null && (!pts.length || pts[pts.length - 1] !== now)) pts.push(now);
  if (!pts.length) return "";
  const all = [...pts, ...(next != null ? [next] : []), 85, 115], lo = Math.min(...all) - 4, hi = Math.max(...all) + 4, W = 300, H = 92, n = pts.length + (next != null ? 1 : 0);
  const x = i => Math.round(8 + i * (W - 16) / Math.max(1, n - 1)), y = v => Math.round(H - 6 - (v - lo) / (hi - lo) * (H - 12));
  const line = pts.map((v, i) => `${x(i)},${y(v)}`).join(" "), last = pts.length - 1;
  const dash = next != null ? `<polyline class="rt-fc" points="${x(last)},${y(pts[last])} ${x(last + 1)},${y(next)}"/><circle class="rt-fcd" cx="${x(last + 1)}" cy="${y(next)}" r="5"/>` : "";
  return `<svg class="rt-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 물가 ${pts.join(", ")}${next != null ? `, 내일 예상 ${next}` : ""}">` +
    `<rect class="rt-bandbg" x="0" y="${y(110)}" width="${W}" height="${Math.max(1, y(90) - y(110))}"/>` +
    `<polyline class="rt-line" points="${line}"/>${pts.map((v, i) => `<circle class="rt-dot" cx="${x(i)}" cy="${y(v)}" r="3.5"/>`).join("")}${dash}</svg>` +
    `<div class="rt-sparkx"><span>${pts.length > 1 ? `${pts.length - 1}일 전` : "오늘"}</span><span>${next != null ? "내일 예상" : "오늘"}</span></div>`;
}

/** 🖨️ 긴급 발행 카드(기준금리 칸 아래) */
export function emergCardHtml(ei) {
  if (!ei) return "";
  const why = ei.ready && ei.pay === false ? mintLackText(ei.cost.dream) : ei.ready ? "금고가 모자라서 쓸 수 있어요" : ei.wait > 0 ? `${ei.wait}일 뒤에 다시 쓸 수 있어요` : "금고가 모자랄 때만 쓸 수 있어요";
  const cost = ei.cost?.dream > 0 ? ` 🫧 꿈방울 ${ei.cost.dream}개, 가진 것 ${ei.have ?? 0}개` : "", can = ei.ready && ei.pay !== false;
  return `<section class="rt-emerg k-card"><div class="rt-eh"><b>🖨️ 긴급 발행</b><span class="rt-dim">마을 ${RT.EMERG_GAP}일에 한 번 🪙${ei.max}까지${cost}</span></div>` +
    `<p class="rt-dim">${kEsc(why)}. 찍으면 다음 날 물가가 조금 올라요.</p>` +
    `<button type="button" class="rt-ebtn" data-mint="open"${can ? "" : " disabled"}>${can ? "🖨️ 긴급 발행 열기" : ei.ready ? `🫧 꿈방울 ${ei.cost.dream}개가 있어야 찍어요` : "🖨️ 지금은 못 써요"}</button></section>`;
}

/** 🏛️ 기준금리 칸 HTML(w = World). 금리가 없는 섬은 빈 글 */
export function rateBoardHtml(w) {
  const mi = w?.monInfo?.(); if (!mi) return `<p class="k-foot">이 섬에는 기준금리가 없어요.</p>`;
  const nx = mi.next ?? mi.rate, fc = w.rateForecast(nx), rows = forecastRows(fc, mi.P), pend = nx !== mi.rateOn;   // 다음 날 금리: 플레이어가 고른 값(World.rateNext)
  const idx = mi.index, band = RT.priceBandOf(mi.P);
  const adv = mi.advice, up = adv && adv.to > nx, hint = d => adv && (d === "up") === up ? " rt-hint" : "";   // 🏛️ 은행장 조언(2026-12-08): 금리는 안 바꾸고 말풍선이 ▲나 ▼를 가리킴
  const say = adv ? `<p class="rt-say" data-dir="${up ? "up" : "down"}"><span aria-hidden="true">🏛️</span> ${up ? "올리는" : "내리는"} 게 좋겠어요</p>` : "";
  const knob = `<section class="rt-knob k-card" aria-label="기준금리">` +
    `<div class="rt-kh"><b>🏛️ 기준금리</b><span class="rt-dim">다음 마을 날부터 들어요</span></div>` + say +
    `<div class="rt-row"><button type="button" class="rt-step${hint("down")}" data-rate="down" aria-label="기준금리 내리기"${nx <= RT.RATE_MIN ? " disabled" : ""}>▼</button>` +
    `<div class="rt-val"><b class="rt-num" data-v="${nx}">${RT.rateText(nx)}</b><span class="rt-dim">${pend ? `지금 ${RT.rateText(mi.rateOn)} → 다음 날 ${RT.rateText(nx)}` : `지금 ${RT.rateText(mi.rateOn)}`}</span></div>` +
    `<button type="button" class="rt-step${hint("up")}" data-rate="up" aria-label="기준금리 올리기"${nx >= RT.RATE_MAX ? " disabled" : ""}>▲</button></div>` +
    `<p class="rt-dim">높이면 갈매미들이 저금하고 덜 써요. 낮추면 더 쓰고 집도 잘 사요.</p></section>`;
  const price = `<section class="rt-price k-card" data-band="${band}"><div class="rt-kh"><b>📈 물가 ${idx}</b><span class="rt-pill">${bandText(mi.P)} ${trendText(mi.pi)}</span></div>` +
    priceSpark(w.bank?.mon?.hist || [], fc ? fc.at.index : null, idx) + `<p class="rt-dim">띠 90에서 110 사이면 알맞아요.</p></section>`;
  const fcH = `<section class="rt-fcard k-card"><div class="rt-kh"><b>${RT.rateText(nx)}면 다음 마을 날 예상</b></div>` +
    `<div class="rt-fl">${rows.map(r => `<div class="rt-fr"${r.tone ? ` data-tone="${r.tone}"` : ""} data-k="${r.key}"><span class="rt-fi" aria-hidden="true">${r.icon}</span><span class="rt-ft">${kEsc(r.title)}</span><b class="rt-fv">${kEsc(r.value)}</b></div>`).join("")}</div>` +
    `<p class="rt-dim">예상은 지난 3일 마을 숫자로 셈해요. 틀릴 수 있어요.</p></section>`;
  const tp = w.agents?.tax ?? 5;                                                      // 🧾 세율(World.setTax, 0~10%): 바꾸면 주민 에이전트가 반응(agents/)
  const tax = w.agents ? `<section class="rt-knob k-card" aria-label="세율">` +
    `<div class="rt-kh"><b>🧾 세율</b><span class="rt-dim">다음 세금 걷기부터 들어요</span></div>` +
    `<div class="rt-row"><button type="button" class="rt-step" data-tax="down" aria-label="세율 내리기"${tp <= 0 ? " disabled" : ""}>▼</button>` +
    `<div class="rt-val"><b class="rt-num" data-v="${tp}">${tp}%</b><span class="rt-dim">돈 20 넘는 몫에서, 한 마리 하루 ${Math.round(8 * tp / 5)}까지</span></div>` +
    `<button type="button" class="rt-step" data-tax="up" aria-label="세율 올리기"${tp >= 10 ? " disabled" : ""}>▲</button></div>` +
    `<p class="rt-dim">올리면 금고가 빨리 차지만 갈매미들이 수군거려요. 내리면 반겨요.</p></section>` : "";
  return `<div class="rt">` + knob + tax + price + fcH + emergCardHtml(w.emergInfo?.()) + `</div>`;
}

/** 금고 알맞음 띠 카드(내 금고 칸). b = World.vaultBand(), vault = 금고, look = World.vaultLook()(머리 낱말, 없으면 띠 낱말 그대로) */
export function vaultBandHtml(b, vault, look = null, { auto = true, mode = auto ? "auto" : "hand" } = {}) {   // mode = World.idleMode()(rate.js idleTip 갈래)
  if (!b) return "";
  const top = Math.max(b.hi * 1.4, vault * 1.1, 1), pct = v => Math.max(0, Math.min(100, Math.round(v / top * 100)));
  const lk = look || RT.vaultLook("ok", b.word), word = lk.text;
  const tip = lk.key === "idle" ? `금고에 돈이 남아요. ${RT.idleTip(mode)}.`   // 실제로 듣는 길만(rate.js idleTip, 은행장 메시지와 같은 글): 자동이면 매입 단계를 올림(monetary.js autoStep), 손으로 정했으면 올리는 길을 알려 줌. 짓기·꾸미기·금리는 남는 돈을 거의 못 뺌(금고 진단)
    : lk.key === "empty" ? "금고가 바닥났어요. 긴급 발행을 쓸 수 있어요."
    : lk.key === "short" ? "공사가 많으면 금고가 빠듯해요. 바닥나면 긴급 발행을 쓸 수 있어요." : "하루 쓰는 돈의 사흘에서 닷새치가 들어 있어요.";
  return `<section class="rt-vband k-card" data-word="${lk.key}" aria-label="금고 ${word}">` +
    `<div class="rt-kh"><b>금고 ${kEsc(word)}</b><span class="rt-dim">알맞음 🪙${fmtNum(b.lo)}에서 ${fmtNum(b.hi)}</span></div>` +
    `<div class="rt-bar" aria-hidden="true"><i class="rt-ok" style="left:${pct(b.lo)}%;width:${Math.max(2, pct(b.hi) - pct(b.lo))}%"></i><i class="rt-me" style="left:${pct(vault)}%"></i></div>` +
    `<div class="rt-barx" aria-hidden="true"><span>모자람</span><span>알맞음</span><span>남아돎</span></div>` +
    `<p class="rt-dim">${kEsc(tip)}</p></section>`;
}

/** 내 금고 칸의 기준금리 한 줄(누르면 기준금리 칸) */
export function rateMiniHtml(mi) {
  if (!mi) return "";
  const nx = mi.next ?? mi.rate, pend = nx !== mi.rateOn ? `, 다음 날 ${RT.rateText(nx)}` : "", who = mi.advice ? (mi.advice.to > nx ? "▲ 은행장 귀띔" : "▼ 은행장 귀띔") : "내가 정해요";
  return `<button type="button" class="k-row rt-mini" data-bktab="rate"><span class="k-ic" aria-hidden="true">🏛️</span><span class="k-tx"><b>기준금리 ${RT.rateText(mi.rateOn)}${pend}</b><span class="k-sub">${who}, 물가 ${mi.index} ${bandText(mi.P)}</span></span><i class="k-chev" aria-hidden="true">›</i></button>`;
}
