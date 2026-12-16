// 🎒 배낭(순수 HTML·판정: DOM을 모름 → tests/bagview.test.js). hud.js가 HTML을 받아 바뀐 때만 넣고, 누름을 받음.
//  사용자 말 「여기도 결과적으로 구경이 전부네」 → 목록을 읽는 화면이 아니라 바로 쓰는 화면으로:
//   · 그림 격자: 물건마다 다른 그림(BAG_ICON) + 개수 배지 + 이름만 작게 + 새로 생긴 것은 ✨ 반짝 + 쓸 곳 작은 표시(♥ 좋아하는 갈매미 수 · 🏚️ · 🏠 · 🏛️)
//   · 물건을 누르면 격자 아래(겹치지 않게 그냥 다음 줄) 큰 행동 칸:
//     선물거리 → 🎁 누구에게? 갈매미 얼굴 줄(♥ 좋아함 · ❔ 아직 모름 · 그냥 · 🙅 싫어함 — 아는 취향만, bond.js giftKnown 규칙 그대로) → 얼굴을 톡 = 바로 건넴
//     재료(장작) → 🏚️ 저장고에 넣기 한 번에(World.depositFirewood) · 가구 → 🏠 집 고르기 → 방 꾸미기(그 가구를 바로 놓는 자리 고르기)
//     기증거리(예전 저장의 보물 물고기 가운데 수족관이 받는 것, aquarium.js 규칙) → 🏛️ 기증
//  규칙·보상 값은 그대로: 바로 건넬 때도 World.giveGift 하나(정·재미·취향 배우기·답례 모두 같은 함수). 돈 보상 없음.
// 새로 쓰는 플레이어 글에는 가운뎃점과 괄호를 쓰지 않음(가독성 규칙). 이름은 모두 이스케이프.
import { ITEMS, FISH, FURNITURE, MATERIAL_ITEMS } from "../data/catalog.js";
import { giftDef, giftKnown } from "../world/bond.js";
import { donatable } from "../world/aquarium.js";
import { kEsc } from "./phoneKit.js";
import { josa } from "../util.js";

/** 배낭 그림: 물건마다 서로 다른 그림 하나(같은 🎁를 돌려쓰지 않음 — tests/bagview.test.js가 겹침을 봄).
 *  드문 반짝이는 바탕 반짝이와 닮았지만 다른 그림 */
export const BAG_ICON = {
  babyCarrot: "🥕", babyCabbage: "🥬", babyOnion: "🧅", babyStrawberry: "🍓", babyPumpkin: "🎃", balloonLamp: "🎈", skyMapRug: "🗺️", propChair: "🛩️", pinePot: "🎍", pebbleTable: "🗿", coralSofa: "🦐", anchorLamp: "⚓", captainChair: "🧭", shipWheelRug: "🎡",   // 🌱 밭 가꾸기 선물거리(farmHand.js gift)
  bottle: "🍾", pearl: "🦪", chair: "🪑", table: "🪸", bookshelf: "📚", bed: "🛏️", petal: "🔖", conch: "🐌", maple: "🍁", iceshell: "❄️", stardust: "🌠",
  festSpring: "💮", festSummer: "🌊", festAutumn: "🏮", festWinter: "🛋️", stampRug: "🧶", stampLamp: "🪔", stampShelf: "🗄️", stampBed: "🌌",
  shell: "🐚", seaglass: "💎", goby: "🐟", postcard: "📮", blossom: "🌸", clover: "🍀", acorn: "🌰", pinecone: "🌲", icicle: "🧊",
  fireflyJar: "🧪", starNote: "📝", moonShell: "🌙", glowWeed: "🌿",
  goldLetter: "✉️", starBrooch: "⭐", bouquet: "💐", rainbowShell: "🌈", snowGlobe: "🔮", fishTin: "🥫", crownCookie: "👑", knitScarf: "🧣",
  medalRug: "🏅", medalLamp: "🎣", medalShelf: "🏆", bormChair: "🌕",
  pinkShell: "🎀", heartGlass: "💗", rainbowGoby: "🐠", farPostcard: "🏝️", doubleBlossom: "🌺", fiveClover: "☘️", goldAcorn: "🥜", snowCone: "☃️", starIcicle: "🌟",
  blueFirefly: "💫", wishNote: "🎋", crescentShell: "🌛", rainbowWeed: "🍃",
  dreamRug: "💤", moonLamp: "💡", starPot: "🌼", cloudSofa: "☁️", starShelf: "🔭", dreamBed: "🛌",
  firewood: "🪵",
  // 예전 저장에 남을 수 있는 보물 물고기(희귀 이상)
  flatfish: "🐡", octopus: "🐙", tuna: "🦈", seabream: "🎏", whaleshark: "🐋", doddari: "🥏", jukkumi: "🦑", minnow: "🍣", hamo: "🐍", jeoneo: "🍤", crab: "🦀", bangeo: "🐬", cod: "🐳",
};
/** 그림(모르는 것은 갈래 그림: 가구 🪑 · 물고기 🐟 · 그 밖 📦) */
export function bagIcon(id) {
  if (BAG_ICON[id]) return BAG_ICON[id];
  if (FURNITURE[id] || ITEMS.find(i => i.id === id)?.furniture) return "🪑";
  return FISH.some(f => f.id === id) ? "🐟" : "📦";
}
/** 이름 */
export const bagName = id => ITEMS.find(i => i.id === id)?.name || MATERIAL_ITEMS.find(i => i.id === id)?.name || FISH.find(f => f.id === id)?.name || FURNITURE[id]?.name || id;

/** 물건 갈래: "mat" 재료(저장고에 넣음) · "furni" 가구(집에 놓음) · "donate" 기증거리 · "gift" 선물거리 · "keep" 모아 두는 것.
 *  donate는 예전 저장의 보물 물고기(world.treasures) 가운데 수족관이 받는 것만(aquarium.js donatable · 아직 기증 안 함 · 다 지은 수족관 — World.canDonate) */
export function bagKind(id, world = null) {
  if (MATERIAL_ITEMS.some(i => i.id === id)) return "mat";
  const it = ITEMS.find(i => i.id === id);
  if (it?.furniture || (!it && FURNITURE[id])) return "furni";
  const f = !it && FISH.find(o => o.id === id);
  if (f && world?.canDonate?.(id)) return "donate";
  return giftDef(id)?.cat ? "gift" : "keep";
}
const KIND_ORDER = { gift: 0, mat: 1, furni: 2, donate: 3, keep: 4 };
/** 가진 것들 [{ id, n, kind, icon, name, from: "items" | "treasures" }]: 선물거리 → 재료 → 가구 → 기증 → 보물, 같은 갈래는 카탈로그 차례(물건이 생겨도 자리가 덜 바뀜) */
export function bagEntries(world) {
  const out = [], seen = new Set();
  const order = id => { const i = ITEMS.findIndex(o => o.id === id); return i >= 0 ? i : 500 + MATERIAL_ITEMS.findIndex(o => o.id === id) + FISH.findIndex(o => o.id === id); };
  for (const [from, box] of [["items", world?.items], ["treasures", world?.treasures]]) for (const [id, n0] of Object.entries(box || {})) {
    const n = Math.floor(+n0 || 0); if (n <= 0 || seen.has(id)) continue; seen.add(id);
    out.push({ id, n, kind: bagKind(id, world), icon: bagIcon(id), name: bagName(id), from });
  }
  return out.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || order(a.id) - order(b.id));
}

/** 이 갈매미에게 지금 바로 건넬 수 있나: 배를 타고 나갔으면 못 함 · 건물 안이면 반응이 안 보이니 따라가기로("inside") · 들어 올린 중도 따라가기로 */
export function giveWhy(u) { return !u ? "gone" : u.sailing ? "sail" : u.insideBuildingId ? "inside" : u.state === "Held" ? "held" : ""; }
/** 🎁 얼굴 줄: 이 선물을 누구에게? [{ u, id, name, icon, know: 2 좋아함 · 1 그냥 · 0 싫어함 · null 아직 모름, why }].
 *  아는 취향만 보임(bond.js giftKnown: 하트 1개에 닿아 봤으면 다 앎 · 그 전엔 건네 본 갈래와 꿈에서 들은 것만) → 모르는 건 ❔.
 *  차례: ♥ 좋아함 → ❔ 모름 → 그냥 → 🙅 싫어함, 같으면 정이 낮은 갈매미 먼저(챙길 갈매미), 그다음 마을에 온 차례 */
export function giftFaces(world, id, jobIcon = () => "🐦") {
  const rank = k => (k === 2 ? 0 : k == null ? 1 : k === 1 ? 2 : 3);
  return (world?.units || []).filter(u => !u.sailing).map((u, i) => ({ u, i, id: u.unitId, name: u.name, icon: jobIcon(u), know: giftKnown(u, id), why: giveWhy(u) }))
    .sort((a, b) => rank(a.know) - rank(b.know) || (a.u.bond || 0) - (b.u.bond || 0) || a.i - b.i);
}
/** 이 선물을 좋아한다고 알려진 갈매미 수(격자 칸의 ♥N) */
export const likersKnown = (world, id) => (world?.units || []).filter(u => !u.sailing && giftKnown(u, id) === 2).length;

/** 바로 건네기: 얼굴을 톡 누른 것. give = 실제로 건네는 함수(기본 World.giveGift — hud는 같은 함수를 부르는 onGift를 넘김: 고개 젓기 연출만 덧붙임).
 *  규칙은 giveGift 그대로(정 상한·답례·취향 배우기). 건넬 수 없으면 { ok: false, why } — 부르는 쪽이 따라가기로.
 *  돌려주는 값: { ok, why, r: giveGift 결과 } */
export function bagGive(world, u, id, give = (x, k) => world.giveGift(x, k)) {
  const why = giveWhy(u); if (why) return { ok: false, why };
  if (!giftDef(id)) return { ok: false, why: "notGift" };
  const r = give(u, id); return r ? { ok: true, why: "", r } : { ok: false, why: "none" };
}

// ---- HTML
const MARK = { 2: "♥", 0: "🙅", null: "❔", 1: "−" };
const KNOW_WORD = { 2: "좋아해요", 1: "그냥 그래요", 0: "싫어해요", null: "아직 몰라요" };
/** 격자 칸 하나 */
function tileHtml(e, { sel = null, isNew = false, likers = 0 } = {}) {
  const use = e.kind === "gift" ? (likers ? `<span class="bag-use" aria-hidden="true">♥${likers}</span>` : "")
    : e.kind === "mat" ? `<span class="bag-use" aria-hidden="true">🏚️</span>` : e.kind === "furni" ? `<span class="bag-use" aria-hidden="true">🏠</span>` : e.kind === "donate" ? `<span class="bag-use" aria-hidden="true">🏛️</span>` : "";
  const on = sel === e.id;
  return `<button type="button" class="bag-t${isNew ? " new" : ""}${on ? " on" : ""}" data-bag-item="${kEsc(e.id)}" aria-pressed="${on}" aria-label="${kEsc(`${e.name} ${e.n}개${isNew ? " 새로 생김" : ""}`)}">` +
    `<span class="bag-ic" aria-hidden="true">${kEsc(e.icon)}</span>${e.n > 1 ? `<b class="bag-n" aria-hidden="true">${e.n > 99 ? "99+" : e.n}</b>` : ""}${use}${isNew ? `<i class="bag-new" aria-hidden="true">✨</i>` : ""}` +
    `<span class="bag-nm" aria-hidden="true">${kEsc(e.name)}</span></button>`;
}
/** 고른 물건의 행동 칸. ctx: { world, houses: [{ id, name, who }], wood: firewoodInfo(), shake: shakeInfo(), jobIcon, confirm: 한 번 더 누르면 건넬 갈매미 id } */
export function bagActHtml(e, ctx = {}) {
  if (!e) return `<div id="bagAct" class="bag-act idle"><span aria-hidden="true">👆</span> 물건을 톡 눌러요</div>`;
  const head = `<div class="bag-ah"><span class="bag-aic" aria-hidden="true">${kEsc(e.icon)}</span><b>${kEsc(e.name)}</b><span class="bag-an">${e.n}개</span></div>`;
  let body = "";
  if (e.kind === "gift") {
    const faces = giftFaces(ctx.world, e.id, ctx.jobIcon);
    body = faces.length ? `<p class="bag-q">🎁 누구에게?</p><div class="bag-faces" role="group" aria-label="선물 받을 갈매미">` + faces.map(f => {
      const ask = ctx.confirm != null && String(ctx.confirm) === String(f.id), away = f.why ? " away" : "";
      const tag = ask ? "한 번 더" : f.why === "inside" || f.why === "held" ? "🏠" : MARK[f.know];
      return `<button type="button" class="bag-f k${f.know ?? "u"}${away}${ask ? " ask" : ""}" data-bag-give="${kEsc(f.id)}" aria-label="${kEsc(`${f.name}, ${KNOW_WORD[f.know]}${f.why ? ", 안에 있어요" : ""}${ask ? ", 한 번 더 누르면 건네요" : ""}`)}">` +
        `<span class="bag-fic" aria-hidden="true">${kEsc(f.icon)}</span>${tag ? `<i class="bag-fm" aria-hidden="true">${kEsc(tag)}</i>` : ""}<span class="bag-fnm">${kEsc(f.name)}</span></button>`;
    }).join("") + `</div><p class="bag-key" aria-hidden="true">♥ 좋아해요  − 그냥  ❔ 몰라요  🙅 싫어해요</p><p class="bag-key">💔 좋아하는 게 아니면 정이 조금 줄어요</p>`
      : `<p class="bag-q">🥚 갈매미가 오면 건네요</p>`;
  } else if (e.kind === "mat") {
    const w = ctx.wood || { ok: false, have: e.n, room: 0, reason: "" }, n = w.ok ? Math.min(w.have, w.room) : w.have;
    body = `<button type="button" class="go bag-big" data-wood="all"${w.ok ? "" : " disabled"}>🏚️ 저장고에 넣기 ${n}개</button>` + (w.ok ? "" : `<p class="bag-why">${kEsc(w.reason)}</p>`)
      + (w.ok && w.room < w.have ? `<p class="bag-why">🏚️ 지금은 ${w.room}개까지 들어가요</p>` : "")
      + (ctx.shake?.left > 0 ? `<p class="bag-key">🌲 오늘 나무를 흔들면 ${ctx.shake.left}개 더 모아요</p>` : "");
  } else if (e.kind === "furni") {
    const hs = ctx.houses || [], furn = ITEMS.find(i => i.id === e.id)?.furniture || e.id;
    body = hs.length ? `<p class="bag-q">🏠 어느 집에 놓을까요?</p><div class="bag-houses">` + hs.map(h => `<button type="button" class="bag-h" data-bag-house="${kEsc(h.id)}" data-furn="${kEsc(furn)}"><span aria-hidden="true">🏠</span><b>${kEsc(h.name)}</b><span class="bag-hw">${kEsc(h.who)}</span></button>`).join("") + `</div>`
      : `<button type="button" class="bag-big" disabled>🏠 집을 다 지으면 놓아요</button>`;
  } else if (e.kind === "donate") {
    body = `<button type="button" class="go bag-big" data-bag-donate="${kEsc(e.id)}">🏛️ 수족관에 기증</button>`;
  } else body = `<p class="bag-q">💎 모아 두는 물건이에요</p>`;
  return `<div id="bagAct" class="bag-act" role="region" aria-label="${kEsc(e.name)} 쓰기">${head}${body}</div>`;
}
/** 배낭 화면 전체. opts: { sel 고른 물건 id, fresh: 새로 생긴 물건 id 모음(Set), houses, wood, jobIcon, confirm } */
export function bagViewHtml(world, opts = {}) {
  const list = bagEntries(world), fresh = opts.fresh || new Set(), sel = list.find(e => e.id === opts.sel) || null;
  const houses = opts.houses || [];
  const deco = houses.length ? `<h4 class="k-h">🏠 집 꾸미기</h4><div class="bag-houses">` + houses.map(h => `<button type="button" class="bag-h" data-bag-house="${kEsc(h.id)}"><span aria-hidden="true">🏠</span><b>${kEsc(h.name)}</b><span class="bag-hw">아늑함 ${h.comfort ?? 0}</span></button>`).join("") + `</div>` : "";
  if (!list.length) return `<div class="k-empty" role="status"><div class="k-eic" aria-hidden="true">🎒</div><b>가방이 비었어요</b><p>✨ 반짝이 줍기, 🌲 나무 흔들기, 🏵️ 도장 가게</p></div>` + deco;
  const grid = `<div class="bag-grid" role="group" aria-label="가진 것 ${list.length}가지">` +
    list.map(e => tileHtml(e, { sel: sel?.id, isNew: fresh.has(e.id), likers: e.kind === "gift" ? likersKnown(world, e.id) : 0 })).join("") + `</div>`;
  return grid + bagActHtml(sel, { world, houses, wood: opts.wood, shake: opts.shake, jobIcon: opts.jobIcon, confirm: opts.confirm }) + deco;
}
/** 새로 생김: 지난번 본 개수(seen = { id: n })보다 늘어난 물건들. seen이 없으면(처음 여는 기기) 아무것도 새 것이 아님 */
export function bagFresh(world, seen) {
  const out = new Set(); if (!seen || typeof seen !== "object") return out;
  for (const e of bagEntries(world)) if (e.n > (+seen[e.id] || 0)) out.add(e.id);
  return out;
}
/** 지금 개수 기록(다음에 열 때 새로 생김을 가르려고) */
export const bagCounts = world => Object.fromEntries(bagEntries(world).map(e => [e.id, e.n]));
/** 바로 건네기·따라가기 뒤 알림 글(건넨 반응 글은 World gift 알림이 따로 냄) */
export const BAG_SAY = {
  inside: name => `🏠 ${josa(name, "은", "는")} 안에 있어요. 나오면 카드의 🎁로 건네요`,
  held: name => `🐦 ${josa(name, "을", "를")} 내려놓으면 건네요`,
  sail: name => `⛵ ${josa(name, "은", "는")} 배를 타고 나갔어요`,
  ask: name => `🙅 ${josa(name, "이", "가")} 싫어하는 선물이에요. 한 번 더 누르면 건네요`,
};
