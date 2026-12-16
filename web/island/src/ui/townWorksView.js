// 🎈 하늘 택배 · 🕊️ 이웃 섬 앱 화면(순수: DOM을 모름 → tests/skynbview.test.js). 규칙은 world/skyPost.js · world/neighbors.js, 월드 연결은 World.js.
//  · parcelAppHtml: 물건 고르기(data-pick=id, 다시 누르면 뺌) → 🎈 주문하기(data-parcel="order") · 도착한 짐 📦 받기(data-parcel="take")
//  · nbAppHtml: 섬마다 카드 — 우정 하트 · 오늘 편지 · 보내기(data-nb="send" data-id) · 교역(data-nb="trade" data-id) · 단계마다 열리는 것
//  글: 짧고 쉬운 말, 괄호와 가운뎃점 없음.
import { kEsc, kCard, kEmpty, kList } from "./phoneKit.js";
import { NB_LEVELS, NB_UNLOCK, NB_LEVEL_NAME, RES_NAME, RES_ICON, TRADE_GIVE, TRADE_GET } from "../world/neighbors.js";

const fmt = n => (Number.isFinite(n) ? Math.floor(n).toLocaleString("ko-KR") : "∞");
const btn = (attrs, label, on = true, cls = "go") => `<button type="button" class="${cls}" ${attrs}${on ? "" : " disabled"}>${label}</button>`;

/** 🎈 하늘 택배. info = world.parcelInfo(), sel = 고른 물건 id 배열, why = world.parcelOrder(sel, { dry }) 결과 */
export function parcelAppHtml(info, sel = [], check = null) {
  if (!info?.built) return kEmpty({ icon: "🎈", title: "비행선 승강장을 지으면 열려요", text: "섬에서 못 구하는 씨앗과 가구를 비행선으로 받아요" });
  const picked = new Set(sel);
  let top;
  if (info.parcel?.length) {
    const names = info.parcel.map(id => info.goods.find(g => g.id === id)).filter(Boolean).map(g => `${g.icon} ${kEsc(g.name)}`).join(" ");
    top = kCard(`<div class="pc-top"><b>📦 비행선이 짐을 내려놨어요</b><p>${names}</p>${btn(`data-parcel="take"`, "📦 짐 받기")}</div>`, { cls: "pc-ready" });
  } else if (info.order) {
    const names = info.order.ids.map(id => info.goods.find(g => g.id === id)).filter(Boolean).map(g => `${g.icon} ${kEsc(g.name)}`).join(" ");
    top = kCard(`<div class="pc-top"><b>🎈 ${kEsc(info.eta)}</b><p>${names}</p><p class="dim">다음 날이 되면 비행선이 승강장에 내려 줘요</p></div>`);
  } else top = kCard(`<div class="pc-top"><b>🎈 무엇을 받을까요</b><p class="dim">한 번에 ${info.max}개까지 골라요. 다음 날 비행선이 싣고 와요</p></div>`);
  const busy = !!(info.order || info.parcel?.length);
  const rows = info.goods.map(g => {
    const on = picked.has(g.id), sub = g.taken ? "이미 받았어요" : g.line;
    if (g.taken || busy) return { icon: g.icon, title: g.name, sub, value: g.taken ? "✓" : `🪙${fmt(g.price)}`, tag: "div" };
    return { icon: on ? "✅" : g.icon, title: `${g.name}${on ? " 담음" : ""}`, sub, value: `🪙${fmt(g.price)}`, attrs: { "data-pick": g.id }, chev: false };
  });
  const seeds = rows.filter((r, i) => info.goods[i].kind === "seed"), furn = rows.filter((r, i) => info.goods[i].kind === "furn"), res = rows.filter((r, i) => info.goods[i].kind === "res");
  const total = [...picked].reduce((a, id) => a + (info.goods.find(g => g.id === id)?.price || 0), 0);
  const order = busy ? "" : `<div class="pc-order">${picked.size ? `<p>담은 것 ${picked.size}개, 🪙${fmt(total)} <span class="dim">금고 🪙${fmt(info.vault)}</span></p>` : ""}${check?.why && picked.size ? `<p class="warn">${kEsc(check.why)}</p>` : ""}` +
    btn(`data-parcel="order"`, picked.size ? `🎈 주문하기 🪙${fmt(total)}` : "🎈 물건을 골라요", picked.size > 0 && !check?.why) + `</div>`;
  return top + kList(seeds, { head: "🌱 씨앗", foot: "받으면 밭 가꾸기에서 새 작물을 고를 수 있어요" }) + kList(furn, { head: "🛋️ 하늘 택배 가구", foot: "🎒 배낭에서 집을 골라 놓아요" }) + kList(res, { head: "📦 재료" }) + order;
}

/** 하트 줄: 단계만큼 채움 */
export const hearts = lv => "💛".repeat(lv) + "🤍".repeat(Math.max(0, NB_LEVELS.length - lv));

/** 🕊️ 이웃 섬. info = world.nbInfo() */
export function nbAppHtml(info) {
  if (!info?.built) return kEmpty({ icon: "🕊️", title: "외교대사관을 지으면 열려요", text: "이웃 섬과 편지를 주고받고 사귀면 새 기능이 하나씩 열려요" });
  return info.islands.map(o => {
    const { isl, ask, lv } = o, resN = RES_NAME[ask.res], resI = RES_ICON[ask.res];
    const head = `<div class="nb-head"><span class="nb-ic" aria-hidden="true">${isl.icon}</span><span><b>${kEsc(isl.name)}</b><span class="dim">${kEsc(NB_LEVEL_NAME[lv])} ${hearts(lv)}</span></span></div>`;
    const next = o.next ? `<p class="dim">다음 단계까지 우정 ${o.next}</p>` : `<p class="dim">가장 가까운 사이예요</p>`;
    const letter = `<p class="nb-letter">✉️ ${kEsc(ask.text)}</p>`;
    const send = btn(`data-nb="send" data-id="${kEsc(isl.id)}"`, `${resI} ${resN} ${ask.n}개 보내기`, !o.sendWhy) + `<span class="dim nb-have">가진 것 ${fmt(o.have)}개${o.sendWhy ? `, ${kEsc(o.sendWhy)}` : ""}</span>`;
    const trade = lv >= 3 ? `<div class="nb-row">${btn(`data-nb="trade" data-id="${kEsc(isl.id)}"`, `🔁 ${RES_NAME[isl.want]} ${TRADE_GIVE} → ${RES_ICON[isl.give]} ${RES_NAME[isl.give]} ${TRADE_GET}`, !o.tradeWhy, "go ghost")}${o.tradeWhy ? `<span class="dim">${kEsc(o.tradeWhy)}</span>` : ""}</div>` : "";
    const un = NB_UNLOCK.slice(1).map((u, i) => `<li class="${lv > i ? "on" : ""}">${lv > i ? "✓" : "🔒"} ${u.icon} ${kEsc(u.text)}</li>`).join("");
    return kCard(`${head}${next}${letter}<div class="nb-row">${send}</div>${trade}<ul class="nb-un">${un}</ul>`, { cls: "nb-card" });
  }).join("");
}
