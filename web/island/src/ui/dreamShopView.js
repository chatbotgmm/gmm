// 🫧 꿈 가게 화면(순수: DOM을 모름 → tests/dreamshop.test.js). 규칙·값은 world/dreamShop.js, 월드 연결은 World.js.
//  · dreamShopHtml: 📱 소원 앱 안 「🫧 꿈 가게」 접기(도장 가게 바로 아래). 🛋️ 꿈 가구 · 💭 소원 바꾸기와 다음 소원 미리보기 · ⛵ 손님 부르기
//    단추는 data-dream="buy|swap|peek|boat" + data-id(물건) · data-u(갈매미) → hud.js drawDaily → main.js onDream
//  · dreamEvoHtml: 갈매미 상세 🌱 성장 노트 안 「꿈으로 엿보기」(data-devo="peek|tilt" + data-f 모습)
//  · dreamActText: 누른 뒤 알림 글 · mintLackText: 긴급 발행 꿈방울 모자람 글
//  · 옷은 꺼 둔 상태라 꿈 가게에 없음. 옷은 켜지면 추가
//  글: 짧고 쉬운 말, 괄호와 가운뎃점 없음.
import { FURNITURE } from "../data/catalog.js";
import { WISH_BY_ID, wishText } from "../world/wishes.js";
import { DREAM_SHOP, dreamCost, WISH_SWAP_COST, WISH_PEEK_COST, EVO_PEEK_COST, EVO_TILT_COST, BOAT_CALL_COST } from "../world/dreamShop.js";
import { EMERG_DREAM } from "../world/rate.js";

const dsEsc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const dsHex = n => "#" + (n >>> 0).toString(16).padStart(6, "0");
/** 꿈방울 모으는 법(모자랄 때 늘 같은 말) */
export const DREAM_HOW = "밤에 자는 갈매미 꿈방울을 터뜨려 모아요";
/** 모자랄 때 글: 「꿈방울 3개가 있어야 해요, 밤에 …」 */
export const dreamLackText = (cost, verb = "해요") => `꿈방울 ${cost}개가 있어야 ${verb}, ${DREAM_HOW}`;
/** 🖨️ 긴급 발행 꿈방울 모자람 글 */
export const mintLackText = (cost = EMERG_DREAM) => dreamLackText(cost, "찍어요");
/** ⛵ 손님 부르기 상태 글(World.dreamBoatInfo의 why) */
export const BOAT_WHY = { clock: "배 시계를 읽는 중이에요", first: "첫 배가 온 뒤에 부를 수 있어요", today: "오늘은 이미 불렀어요, 내일 또 불러요", sail: "배가 들어오는 중이에요, 닿은 뒤에 불러요", full: "손님이 꽉 찼어요", wait: "아침 배 손님 자리를 남겨 둬요, 아침 배가 온 뒤에 불러요", dream: dreamLackText(BOAT_CALL_COST, "불러요") };

const dsBtn = (attrs, cost, purse, on = true) => `<button type="button" ${attrs}${on && purse >= cost ? "" : " disabled"}>🫧 ${cost}개</button>`;
const dsRow = (sw, title, sub, btn) => `<div class="sitem"><i style="background:${sw}"></i><div><b>${title}</b><span class="dim">${sub}</span></div>${btn}</div>`;

/** 꿈 가게 그리기 열쇠(바뀐 때만 다시 그림 → 누름이 끊기지 않게) */
export function dreamShopKey(w) {
  const nx = w.nextDreamWish?.(), bi = w.dreamBoatInfo?.();
  return [w.dreamPurse | 0, DREAM_SHOP.map(s => w.dreamBought?.[s.id] || 0).join("."), (w.wishes || []).map(x => `${x.unitId}:${x.id}`).join("."),
    nx ? `${nx.u.unitId}:${nx.def.id}` : "", bi?.why ?? "", (w.units || []).length].join("|");
}

/** 🫧 꿈 가게 안쪽 HTML(w = World) */
export function dreamShopHtml(w) {
  const purse = w.dreamPurse | 0, bought = id => w.dreamBought?.[id] || 0;
  const furn = DREAM_SHOP.map(s => { const f = FURNITURE[s.furniture], c = dreamCost(s);
    return dsRow(dsHex(f.colors[0]), dsEsc(s.name), `가구, 🛋️ +${f.comfort}${bought(s.id) ? `, ${bought(s.id)}개 받음` : ""}`, dsBtn(`data-dream="buy" data-id="${dsEsc(s.id)}"`, c, purse)); }).join("");
  const wishes = (w.wishes || []).map(x => ({ x, d: WISH_BY_ID[x.id], u: (w.units || []).find(o => o.unitId === x.unitId) })).filter(r => r.d && r.u && w.wishSwappable?.(r.x));
  const swap = wishes.map(({ x, d, u }) => dsRow("#cfc6f5", `${dsEsc(u.name)}의 소원 바꾸기`, `지금 소원 ${d.icon} ${dsEsc(wishText(d, w, u, x))}`, dsBtn(`data-dream="swap" data-u="${dsEsc(u.unitId)}"`, WISH_SWAP_COST, purse))).join("");
  const nx = w.nextDreamWish?.(), freeU = (w.units || []).some(u => !w.wishOf?.(u));
  const peek = nx ? `<p class="dsnext">💭 꿈에서 본 다음 소원: <b>${dsEsc(nx.u.name)}</b>, ${nx.def.icon} ${dsEsc(wishText(nx.def, w, nx.u, { base: nx.def.base ? nx.def.base(w, nx.u) : (w.units || []).length }))}</p>`
    : dsRow("#e6e0ff", "다음 소원 미리 보기", freeU ? "꿈에서 다음에 빌 소원을 봐요" : "모두 소원을 빌고 있어요", dsBtn(`data-dream="peek"`, WISH_PEEK_COST, purse, freeU));
  const bi = w.dreamBoatInfo?.() || { ok: false, why: "clock" };
  const boat = dsRow("#9fd0ff", "오늘 배 한 척 더", bi.ok ? "실제 하루에 한 번 불러요" : BOAT_WHY[bi.why] || "", dsBtn(`data-dream="boat"`, BOAT_CALL_COST, purse, bi.ok));
  return `<p class="dshave">🫧 꿈방울 <b id="dreamCount">${purse}</b>개 <span class="dim">${DREAM_HOW}</span></p>` +
    `<div class="sgroups"><div class="sgroup"><h5>🛋️ 꿈 가구 <span class="dim">🎒 배낭에서 집을 골라 놓아요</span></h5>${furn}</div>` +
    `<div class="sgroup"><h5>💭 소원 <span class="dim">바꾸거나 미리 봐요</span></h5>${swap}${peek}</div>` +
    `<div class="sgroup"><h5>⛵ 손님 부르기</h5>${boat}</div></div>`;
}

/** 접기 줄 꼬리: 살 수 있는 게 있으면 굵게 */
export const dreamShopCan = w => { const p = w.dreamPurse | 0; return p >= Math.min(...DREAM_SHOP.map(dreamCost), WISH_PEEK_COST) ? p : 0; };

/** 🌱 성장 노트 안 「꿈으로 엿보기」(변신 전 갈매미만, 아니면 빈 글). icons: 모습 → 아이콘 */
export function dreamEvoHtml(u, w, icons = {}) {
  const h = w?.evoHintOf?.(u); if (!h) return "";
  const purse = w.dreamPurse | 0, nm = f => `${icons[f] ? `${icons[f]} ` : ""}${dsEsc(f)}`;
  if (!h.seen && h.blur) return `<div class="gd-dream"><p class="gd-rule">🫧 꿈속 모습이 아직 흐릿해요, 더 자라면 보여요</p>${dsBtn(`data-devo="peek"`, EVO_PEEK_COST, purse, false)}</div>`;   // 지금 변신하면 기본 → 꿈방울을 받지 않음
  if (h.blur) return `<div class="gd-dream"><p class="gd-rule">💭 꿈속 모습이 다시 흐릿해졌어요, 더 자라면 보여요</p>${h.tilt ? `<p class="gd-rule">🫧 ${nm(h.tilt)} 쪽으로 살짝 기울였어요</p>` : ""}</div>`;
  if (!h.seen) return `<div class="gd-dream"><p class="gd-rule">🫧 꿈으로 변신 쪽 엿보기, 변신 전에 한 번</p>${dsBtn(`data-devo="peek"`, EVO_PEEK_COST, purse)}</div>`;
  const lead = `<p>💭 꿈에서 본 모습: ${h.leads.map(f => `${nm(f)} 쪽`).join(", ")}</p>`;
  if (h.tilt) return `<div class="gd-dream">${lead}<p class="gd-rule">🫧 ${nm(h.tilt)} 쪽으로 살짝 기울였어요</p></div>`;
  return `<div class="gd-dream">${lead}<p class="gd-rule">🫧 ${EVO_TILT_COST}개로 한쪽으로 살짝 기울여요, 변신 전에 한 번</p>` +
    `<div class="gd-guess" role="group" aria-label="변신 쪽 기울이기">${h.leads.map(f => `<button type="button" data-devo="tilt" data-f="${dsEsc(f)}"${purse >= EVO_TILT_COST ? "" : " disabled"}>${nm(f)} 쪽</button>`).join("")}</div></div>`;
}

/** 누른 뒤 알림 글. act = buy|swap|peek|boat|evoPeek|evoTilt · r = World가 돌려준 것(buy는 true/false) · id = 물건 id · josa(말, 받침, 없음) · w = World(단짝 이름) */
export function dreamActText(act, r, { id = null, josa = null, w = null } = {}) {
  const j = (s, a, b) => (josa ? josa(s, a, b) : s);
  const lack = { buy: dreamCost(DREAM_SHOP.find(s => s.id === id)), swap: WISH_SWAP_COST, peek: WISH_PEEK_COST, boat: BOAT_CALL_COST, evoPeek: EVO_PEEK_COST, evoTilt: EVO_TILT_COST }[act] || 1;
  if (act === "buy") { const it = DREAM_SHOP.find(s => s.id === id); if (!it) return "꿈 가게에 없는 물건이에요";
    return r ? `🫧 꿈 가게에서 ${j(it.name, "을", "를")} 받아 왔어요. 🏠 집에 들어가 놓을 수 있어요` : `🫧 ${dreamLackText(lack)}`; }
  if (!r) return "";
  if (!r.ok) {
    if (r.why === "dream") return `🫧 ${dreamLackText(lack)}`;
    const why = { swap: { none: "소원이 없어요", fixed: "이 소원은 못 바꿔요", other: "바꿀 다른 소원이 없어요" }, peek: { full: "모두 소원을 빌고 있어요", none: "지금 빌 만한 소원이 없어요" },
      boat: BOAT_WHY, evoPeek: { gone: "이미 변신했어요", seen: "벌써 꿈에서 봤어요", blur: "꿈속 모습이 아직 흐릿해요, 더 자라면 보여요" }, evoTilt: { gone: "이미 변신했어요", peek: "먼저 꿈으로 엿봐요", done: "벌써 기울였어요", form: "그쪽으로는 못 기울여요" } }[act];
    return why?.[r.why] || "지금은 못 해요";
  }
  if (act === "swap") { const d = WISH_BY_ID[r.wish.id]; return `💭 ${r.u.name}의 소원이 바뀌었어요: ${d.icon} ${wishText(d, w, r.u, r.wish)}`; }
  if (act === "peek") return `💭 꿈에서 본 다음 소원: ${r.u.name}, ${r.def.icon} ${wishText(r.def, w, r.u, { base: r.def.base && w ? r.def.base(w, r.u) : 0 })}`;
  if (act === "boat") return `⛵ 꿈방울로 부른 배가 와요. 손님 ${r.guests?.length || 0}명`;
  if (act === "evoPeek") return `🌱 꿈에서 본 모습: ${r.leads.map(f => `${f} 쪽`).join(", ")}`;
  if (act === "evoTilt") return `🌱 ${j(r.u.name, "이", "가")} ${r.form} 쪽으로 살짝 기울었어요`;
  return "";
}
