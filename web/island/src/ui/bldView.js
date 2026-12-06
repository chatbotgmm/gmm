// 일반 건물 카드(#houseCard 안쪽 칸)의 글(순수: DOM을 모름 → node 시험 가능).
//  · bldKindOf: 누른 건물이 어떤 카드인가 — site(짓는 중) · house(다 지은 집, 예전 집 카드 그대로) · field(밭) · clinic(의원) · shop(잡화점) · role(역할 건물)
//    · store 저장고 · cafe · post 우체국 · market 시장 · dock 낚시터 · aquarium 수족관 · path 다리·선착장·계단(PLAIN_KIND) · null(장식·풍차·은행: 카드 없음, 풍차는 powerRange)
//  · siteStepOf: 공사장 준비 단계 한 줄(🪵 3/5 모으는 중 · 🏦 재료 가지러 가는 중 · 🔨 짓는 중 · ⏳ 일꾼을 기다려요 · 🚧 길이 막혔어요)
//  · siteCardOf · fieldCardOf · clinicCardOf · shopCardOf: { title, sub, parts } — title·sub는 카드를 열 때 한 번(b·span.dim: noPower가 span 뒤에 까닭을 덧붙임),
//    parts는 따로따로 다시 그리는 칸들의 HTML(값이 같은 칸은 hud가 손대지 않음 → 당번 목록 단추를 누르는 중에 환자 시간이 바뀌어도 누름이 사라지지 않음)
//  · 접기(자세히)는 more(key, title, html, opts)를 받아 씀(hud.more = 이번 실행 동안 펼침 기억)
import { BUILDINGS, JOBS, CLOTHES, CLOTHES_ORDER, FURNITURE, SHOP_FURNITURE, ITEMS } from "../data/catalog.js";
import { ITEM_ICON, ITEM_NAME, RAW, GRANARY_BUY, GRANARY_MAX, MAT_CAP, RATION_FULL, FOOD_FULL } from "../world/economy.js";
import { scaleP } from "../world/monetary.js";
import { HUNGER_PER_SEC } from "../world/jobs.js";
import { COCOA_PRICE } from "../world/climate.js";
import { GRANARY_ROLE, granaryToday, winterDaysOf, winterMealsPerDay, daysToWinter, dateOfKey, WINTER_HINT_DAYS, MATS, STAB_MODES, STAB_MIN, STAB_FLOOR } from "../world/granary.js";
import { DONATE_KINDS, DONATE_GIFTS, donatedCount } from "../world/aquarium.js";
import { WISH_REWARD } from "../world/wishes.js";
import { granaryFact } from "./appViews.js";
import { siteNeed } from "../units/unitBrain.js";
import { waterFactor, waterEdges, DRY_BELOW, MOIST_OK } from "../world/farming.js";
import { SICK } from "../world/health.js";
import { owns } from "../world/furniture.js";
import { newsDay } from "../world/news.js";
import { fmtLeft, sickLeftOf, stateLabelOf, sickLeftText } from "./gullView.js";
import { VIEW, leftWord } from "./viewPrefs.js";
import { WEATHER, SEASONS } from "../world/season.js";
import { sumHead, moreBox, fmtNum } from "./hudParts.js";
import { rawBuyOf, rawBuyLine, rawBuyWarn, rawBuyTables, RAW_BUY_NOTE } from "./rawBuy.js";
import { josa } from "../util.js";
/** 밭이 다 자라기까지: 쉬운 보기는 낱말, 🔧 자세히 보기는 분·초 */
const growLeft = s => VIEW.adv ? `${fmtLeft(s)} 남음` : { "곧": "곧 다 자라요", "조금 더": "조금 더 자라야 해요", "한참": "한참 자라야 해요" }[leftWord(s)];

const bdEsc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const bdMore = (key, title, html, opts) => moreBox(key, title, html, opts);
const bdIcon = k => ITEM_ICON[k] || k;
const bdUnit = (w, id) => (id == null ? null : w.units.find(u => u.unitId === id) || null);

/** 누른 건물의 카드 종류. 짓는 중이면 무엇이든 공사장 카드 */
export function bldKindOf(b, w) {
  const def = b && BUILDINGS[b.defId]; if (!def) return null;
  if (!w.isDone(b)) return "site";
  if (def.house) return "house";
  if (def.field) return "field";
  if (def.clinic) return "clinic";
  if (b.defId === "shop") return "shop";
  if (def.role) return "role";
  return PLAIN_KIND[b.defId] || null;
}

// ---- 공사장
/** 공사장 준비 단계 한 줄(배지·카드 같이). supply가 없으면(맡은 이 없음) 기다림 */
export function siteStepOf(b, w) {
  const s = b.supply, by = s && bdUnit(w, s.by);
  if (!s || !by) return siteBlocked(b, w) ? { step: "blocked", text: "🚧 길이 막혔어요" } : { step: "wait", text: "⏳ 일꾼을 기다려요" };   // 일꾼이 문 앞까지 못 와서 못 맡은 것이면 기다림 대신 그 까닭을 바로
  if (s.step === "fetch") return { step: "fetch", text: "🏦 재료 가지러 가는 중" };
  if (s.step === "gather") {
    const parts = Object.keys(s.need).filter(k => s.need[k] > 0).map(k => `${bdIcon(k)} ${s.got[k] || 0}/${s.need[k]}`);
    return { step: "gather", text: `${parts.join(" · ")} 모으는 중` };
  }
  const n = s.cycles || 0;
  return { step: "build", text: `🔨 짓는 중${n > 0 ? ` · 망치질 ${n}번 남음` : ""}` };
}
/** 문 앞까지 길이 없어 일꾼이 못 오는 공사장인가(갈매미가 길찾기에 실패해 잠깐 적어 둔 noWay) */
export const siteBlocked = (b, w) => w.units.some(u => u.noWay?.[b.id] > w.time);
/** 재료 준비 n/m(이번 몫): 가방·짐에 든 것 합 / 이번 몫 합. 맡은 이가 없으면 null */
export function siteReadyOf(b) {
  const s = b.supply; if (!s) return null;
  let got = 0, need = 0; for (const k of Object.keys(s.need)) { need += s.need[k] || 0; got += Math.min(s.need[k] || 0, s.got[k] || 0); }
  return { got, need };
}
export function siteCardOf(b, w, more = bdMore) {
  const def = BUILDINGS[b.defId], pct = Math.floor(Math.max(0, Math.min(1, b.hits / (b.need || 1))) * 100);
  const st = siteStepOf(b, w), by = b.supply && bdUnit(w, b.supply.by), ready = siteReadyOf(b), job = JOBS[def.builtBy] || JOBS.builder;
  const head = sumHead({ icon: "🔨", big: `${pct}%`, label: "지어짐", lineHtml: `<b>${bdEsc(st.text)}</b>`, bar: pct / 100, tone: st.step === "wait" || st.step === "blocked" ? "warn" : null });
  const who = by ? `<button type="button" class="bc-who" data-act="follow" data-id="${bdEsc(by.unitId)}">👷 ${bdEsc(by.name)} 맡음 · 따라가기</button>`
    : `<p class="bc-note">맡은 갈매미가 없어요. ${job.icon} ${bdEsc(job.name)}가 틈나면 와서 지어요</p>`;
  const blocked = siteBlocked(b, w);
  const lead = (ready && ready.need ? `<p class="bc-line">📦 이번에 쓸 재료 <b>${ready.got}/${ready.need}</b></p>` : "") +
    (blocked ? `<p class="bc-warn">🚧 문 앞까지 길이 없어서 일꾼이 못 와요. 길을 이어 주세요</p>` : "");
  // 자세히: 이번 몫 재료 표 · 끝까지 남은 재료 · 남은 웃돈 품삯(값 없는 건설: 예전 설계비만큼을 짓는 갈매미에게 바퀴마다)
  const s = b.supply, total = s?.total || siteNeed(b).total, cycles = s ? s.cycles : siteNeed(b).cycles;
  const trip = s ? Object.keys(s.need).filter(k => s.need[k] > 0).map(k => `<tr><td>${bdIcon(k)} 이번에 쓸 것</td><td>${s.got[k] || 0} / ${s.need[k]}</td></tr>`).join("") : "";
  const left = Object.keys(total).filter(k => total[k] > 0).map(k => `${bdIcon(k)} ${total[k]}`).join(" · ") || "없음";
  const bonus = Math.max(0, (b.bonus || 0) - (b.bonusPaid || 0)), extra = bonus > 0 ? `<tr><td>👷 더 줄 품삯</td><td>🪙${fmtNum(bonus)}</td></tr>` : "";
  const body = `<table class="tbl bc-tbl">${trip}<tr><td>끝까지 남은 재료</td><td>${left}</td></tr><tr><td>남은 망치질</td><td>${cycles}번</td></tr>${extra}</table>`;
  return { title: `🔨 ${def.name}`, sub: "공사장", parts: [head, who + lead, more(`site.more`, "📦 재료와 품삯", body)] };
}

// ---- 밭
/** 밭 한 칸의 자라는 단계: empty · sprout(0~0.33) · half(0.33~0.8) · grown(0.8~) · ripe */
export function plotPhaseOf(p) {
  if (p.stage === "ripe") return "ripe";
  if (p.stage !== "growing") return "empty";
  const g = 1 - Math.max(0, p.t) / (p.grow || 1);
  return g < 0.33 ? "sprout" : g < 0.8 ? "half" : "grown";
}
export const PLOT_PHASE = { empty: "🟫 빈 칸", sprout: "🌱 새싹", half: "🌿 반쯤 자람", grown: "🥬 거의 다 자람", ripe: "🌾 다 자람" };
/** 이 밭(건물)의 칸들: 칸 좌표로 찾음(저장에는 p.field가 없어서) */
export const fieldPlotsOf = (b, w) => { const set = new Set(b.cells.map(([x, z]) => `${x},${z}`)); return w.plots.filter(p => set.has(`${p.x},${p.z}`)); };
/** 다 자라기까지 남은 초(지금 빠르기: 계절·날씨 × 촉촉함) */
export const plotLeftOf = (p, w) => p.stage === "growing" ? Math.max(0, p.t) / Math.max(0.01, (w.fx?.grow ?? 1) * waterFactor(p.moisture)) : 0;
export function fieldSummaryOf(plots) {
  const n = { ripe: 0, thirsty: 0, growing: 0, empty: 0 };
  for (const p of plots) { if (p.stage === "ripe") n.ripe++; else if (p.stage === "growing") n.growing++; else n.empty++; if (p.stage !== "ripe" && (p.moisture ?? 1) < DRY_BELOW) n.thirsty++; }
  return n;
}
const bdNearWater = new Map();                                                 // 밭 id → { v: grid.version, ok } (물가 찾기는 49×49칸이라 땅이 바뀔 때만 다시)
export function fieldNearWater(b, w) {
  const v = w.grid.version, c = bdNearWater.get(b.id); if (c && c.v === v) return c.ok;
  const xs = b.cells.map(q => q[0]), zs = b.cells.map(q => q[1]), cx = Math.round((Math.min(...xs) + Math.max(...xs)) / 2), cz = Math.round((Math.min(...zs) + Math.max(...zs)) / 2);
  const ok = waterEdges(w.grid, cx, cz).length > 0; bdNearWater.set(b.id, { v, ok }); return ok;
}
export function fieldCardOf(b, w, more = bdMore) {
  const plots = fieldPlotsOf(b, w), n = fieldSummaryOf(plots);
  const line = [n.ripe ? `🌾 다 자람 ${n.ripe}` : "", n.growing ? `🌱 자라는 중 ${n.growing}` : "", n.empty ? `🟫 빈 칸 ${n.empty}` : ""].filter(Boolean).join(" · ") || "칸이 없어요";
  const head = sumHead({ icon: "🌱", big: `${plots.length}칸`, label: "밭", line, tone: n.thirsty ? "warn" : null, toneText: n.thirsty ? `💧 목마름 ${n.thirsty}` : "" });
  const farmers = [...new Set(plots.map(p => p.claimed).filter(id => id != null))].map(id => bdUnit(w, id)).filter(Boolean);
  const hasFarmer = w.units.some(u => u.job === "farmer");
  const who = farmers.length ? `<p class="bc-line">🌾 지금 일하는 농부: <b>${farmers.map(u => bdEsc(u.name)).join(", ")}</b></p>`
    : hasFarmer ? `<p class="bc-note">🌾 농부가 틈나면 와서 심고 거두고 물을 줘요</p>` : `<p class="bc-warn">🌾 농부 갈매미가 있어야 심고 거둬요</p>`;
  const dry = fieldNearWater(b, w) ? "" : `<p class="bc-warn">🌧️ 물가가 멀어서 물을 못 길어요. 비가 와야 젖어요</p>`;
  const rows = plots.map((p, i) => {
    const m = Math.round(Math.max(0, Math.min(1, p.moisture ?? 1)) * 20) * 5, ph = plotPhaseOf(p), left = plotLeftOf(p, w);
    const tone = (p.moisture ?? 1) < DRY_BELOW ? "dry" : (p.moisture ?? 1) < MOIST_OK ? "low" : "ok";
    return `<tr><td>${i + 1}. ${PLOT_PHASE[ph]}</td><td><span class="bc-moist" data-tone="${tone}"><i style="width:${m}%"></i></span> 💧${VIEW.adv ? `${m}%` : { dry: "말랐어요", low: "목말라요", ok: "촉촉해요" }[tone]}</td><td>${ph === "empty" || ph === "ripe" ? "" : growLeft(left)}</td></tr>`;
  }).join("");
  const body = `<table class="tbl bc-tbl bc-plots">${rows}</table><p class="bc-note">💧 ${Math.round(MOIST_OK * 100)}% 아래로 마르면 천천히 자라요. 시들지는 않아요</p>`;
  return { title: "🌱 밭", sub: `${plots.length}칸`, parts: [head, who + dry, more("field.plots", "칸별 촉촉함·남은 시간", body, { note: n.thirsty ? `목마름 ${n.thirsty}` : "" })] };
}

// ---- 의원
/** 침대 칸: 누운 환자 먼저, 그다음 오는 중인 환자, 남는 칸은 빈 침대 */
export function clinicBedsOf(b, w) {
  const beds = BUILDINGS[b.defId].beds || 0, inBed = w.units.filter(u => u.sick && u.insideBuildingId === b.id);
  const coming = w.units.filter(u => u.sick && u.insideBuildingId !== b.id && u.targetBuildingId === b.id && u.goFor === "sick");
  const out = [...inBed.map(u => ({ u, coming: false })), ...coming.map(u => ({ u, coming: true }))].slice(0, beds);
  while (out.length < beds) out.push(null);
  return out;
}
export function clinicCardOf(b, w, more = bdMore) {
  const def = BUILDINGS[b.defId], beds = clinicBedsOf(b, w), used = beds.filter(Boolean).length, doc = w.doctorOf(b), docIn = w.doctorIn?.(b);
  const head = sumHead({ icon: "🛏️", big: `${used}/${def.beds || 0}`, label: "침대", line: doc ? `🩺 당번 의사: ${doc.name}${docIn ? ", 병원에 있어요" : ""}` : "🩺 당번이 없어도 침대에서 쉬며 나아요" });
  const slots = `<ul class="bc-beds">${beds.map(s => !s ? `<li class="dim">🛏️ 빈 침대</li>`
    : `<li>${(SICK[s.u.sick.kind] || SICK.cold).icon} <b>${bdEsc(s.u.name)}</b> · ${s.coming ? "오는 중" : sickLeftText(sickLeftOf(s.u, w))}</li>`).join("")}</ul>`;
  const list = [{ id: "", name: "당번 없음", note: "침대만 써요" }, ...w.units.filter(u => !u.sick || u.unitId === b.doctor).map(u => ({ id: u.unitId, name: u.name, note: `${(JOBS[u.job] || {}).icon || ""} ${(JOBS[u.job] || {}).name || ""}` }))];
  const pick = `<p class="bc-note">당번은 일하는 시간 내내 병원에 있으며 환자에게 약을 줘요. 약을 먹으면 더 빨리 나아요. 병원에 있는 동안 금고에서 품삯을 꼬박꼬박 줘요. 그동안 하던 일은 쉬어요</p><div class="bc-pick">` +
    list.map(o => { const on = (o.id === "" && !doc) || (doc && o.id === doc.unitId);
      return `<button type="button" data-act="doctor" data-id="${bdEsc(o.id)}" aria-pressed="${on}"${on ? ` class="on"` : ""}>${on ? "✓ " : ""}${bdEsc(o.name)} <span class="dim">${bdEsc(o.note.trim())}</span></button>`; }).join("") + `</div>`;
  const L = w.bank?.ledger, last = L && L[L.length - 1], today = last && last.day === newsDay(w.time) ? last.clinic || 0 : 0;
  const sick = w.units.filter(u => u.sick).map(u => { const ib = u.insideBuildingId && w.buildings.get(u.insideBuildingId);
    return `<li>${(SICK[u.sick.kind] || SICK.cold).icon} ${bdEsc(u.name)} · ${ib ? `${bdEsc(BUILDINGS[ib.defId].name)} 안` : bdEsc(stateLabelOf(u))} · ${sickLeftText(sickLeftOf(u, w))}</li>`; }).join("");
  const info = `<p class="bc-line">🏦 오늘 진료 수입 <b>🪙${fmtNum(today)}</b> <span class="dim">금고로 들어가요</span></p>` +
    `<b class="bc-sub">아픈 갈매미</b>${sick ? `<ul class="bc-list">${sick}</ul>` : `<p class="dim">지금 아픈 갈매미가 없어요</p>`}` +
    `<p class="bc-note">감기는 밖에서보다 집에서, 집보다 병원 침대에서 훨씬 빨리 나아요.</p>`;
  return { title: `🏥 ${def.name}`, sub: `침대 ${def.beds || 0}개`, parts: [head, slots,
    more("clinic.doc", "🩺 당번 정하기", pick, { note: doc ? doc.name : "없음" }), more("clinic.more", "자세히 보기", info), PEEK_HINT] };
}

// ---- 잡화점
/** 잡화점 탭 기본값: 목도리 철(14°C 이하)이면 옷, 아니면 가구 */
export const shopTabDefault = w => (w.air ?? 15) <= (CLOTHES.scarf?.below ?? 14) ? "clothes" : "furn";
export const clothesOwners = (w, id) => w.units.filter(u => (u.clothes || []).includes(id)).length;
export function shopCardOf(b, w, tab = shopTabDefault(w)) {
  const tabs = `<div class="bc-tabs" role="tablist">${[["furn", "🛋️ 가구"], ["clothes", "🧣 옷"]].map(([k, t]) =>
    `<button type="button" role="tab" data-act="tab" data-tab="${k}" aria-selected="${tab === k}"${tab === k ? ` class="on"` : ""}>${t}</button>`).join("")}</div>`;
  const n = w.units.length;
  let body;
  if (tab === "clothes") {
    body = `<ul class="bc-shop">${CLOTHES_ORDER.map(id => { const c = CLOTHES[id];
      return `<li><span class="bc-ico" aria-hidden="true">${c.icon}</span><div><b>${bdEsc(c.name)}</b> <span class="bc-price">🪙${c.price}</span><br><span class="dim">가진 갈매미 ${clothesOwners(w, id)}/${n} · ${c.below}° 아래에서 입어요 · 보온 +${c.warmth}°</span></div></li>`; }).join("")}</ul>` +
      `<p class="bc-note">추위를 겪어 본 갈매미가 돈이 모이면 자기 돈으로 사요</p>` +
      `<button type="button" class="bc-go" data-act="stamp">📋 도장 가게에서 손뜨개 목도리를 선물할 수 있어요</button>`;
  } else {
    const houses = [...w.buildings.values()].filter(h => BUILDINGS[h.defId].house && w.isDone(h));
    body = `<ul class="bc-shop">${SHOP_FURNITURE.map(id => { const f = FURNITURE[id], have = houses.filter(h => owns(h, id)).length;
      return `<li><div><b>${bdEsc(f.name)}</b> <span class="bc-price">🪙${f.price}</span> <span class="dim">· 아늑함 +${f.comfort} · 가진 집 ${have}/${houses.length}</span></div></li>`; }).join("")}</ul>` +
      `<p class="bc-note">집주인이 돈이 모이면 자기 돈으로 사 가요</p>`;
  }
  return { title: "🏪 잡화점", sub: "가구·옷을 팔아요", parts: [tabs, body] };
}

// ---- 사용자 모델 15개의 역할 카드(catalog def.role): 한 줄 + 앱 단추(def.role.app) + 건물마다 덧붙이는 칸
/** 지금 안에 있는 갈매미 수(들르는 곳) */
export const visitorsIn = (b, w) => w.units.filter(u => u.insideBuildingId === b.id).length;
/** 기상 관측소: 지금 날씨 · 얼마나 이어질지 · 다음에 올 날씨 확률(계절 가중치, world/season.js pickWeather와 같은 셈 · 폭풍 뒤엔 폭풍 없음) */
export function forecastOf(w) {
  const now = w.weather?.kind || "clear", wt = { ...(SEASONS[w.season] || SEASONS.autumn).weights }; if (now === "storm") wt.storm = 0;
  const tot = Object.values(wt).reduce((a, c) => a + c, 0) || 1;
  const next = Object.entries(wt).filter(([, v]) => v > 0).map(([k, v]) => ({ k, p: Math.round(v / tot * 100) })).sort((a, c) => c.p - a.p);
  const t = Math.max(0, w.weather?.t ?? 0), soon = t < 60 ? "곧 바뀌어요" : t < 150 ? "조금 더 이어져요" : "한참 이어져요";
  return { now, t, soon, next };
}
export function roleCardOf(b, w) {
  const def = BUILDINGS[b.defId], r = def.role || {}, parts = [`<p class="bc-line">${bdEsc(r.line || "")}</p>`];
  if (def.visit) { const n = visitorsIn(b, w); parts.push(`<p class="bc-note">${n ? `지금 <b>${n}마리</b>가 안에 있어요` : "아직 들른 갈매미가 없어요"}</p>`, PEEK_HINT); }   // 🚪 들르는 곳은 문을 눌러 들여다볼 수 있음(render/peek.js 3단계)
  if (def.inn) {
    const gs = (w.guests || []).filter(g => g.bed === b.id);
    parts.push(`<p class="bc-note">🛏️ 손님 침대 <b>${gs.length}/${def.inn}</b></p>` + (gs.length ? `<p class="bc-note">묵는 손님 ${gs.map(g => bdEsc(g.name)).join(", ")}</p>` : ""));
  }
  if (def.forecast) {
    const f = forecastOf(w), W = k => WEATHER[k] || WEATHER.clear;
    parts.push(`<p class="bc-line">${W(f.now).icon} 지금 <b>${W(f.now).name}</b>, ${f.soon}</p>` +
      `<p class="bc-note">다음 날씨 ${f.next.slice(0, 3).map(x => `${W(x.k).icon} ${W(x.k).name} ${x.p}%`).join(", ")}</p>`);
  }
  if (def.furnShop) {
    const houses = [...w.buildings.values()].filter(h => BUILDINGS[h.defId].house && w.isDone(h));
    parts.push(`<ul class="bc-shop">${SHOP_FURNITURE.map(id => { const f = FURNITURE[id], have = houses.filter(h => owns(h, id)).length;
      return `<li><div><b>${bdEsc(f.name)}</b> <span class="bc-price">🪙${f.price}</span> <span class="dim">아늑함 +${f.comfort}, 가진 집 ${have}/${houses.length}</span></div></li>`; }).join("")}</ul>`);
  }
  const easyMon = r.app === "mon" && !VIEW.adv;                                    // 쉬운 보기엔 중앙은행 탭이 없어 은행 금고가 열림(hud.openRoleApp): 단추 글과 안내를 그에 맞춤
  if (easyMon) parts.push(`<p class="bc-note">금리는 🔧 자세히 보기를 켜면 정할 수 있어요</p>`);
  if (r.app) parts.push(`<button type="button" class="bc-go" data-act="app" data-app="${bdEsc(r.app)}">${bdEsc(easyMon ? "🏦 은행 금고 열기" : r.btn || "열기")}</button>`);
  return { title: `${ROLE_ICON[def.id] || "🏛️"} ${def.name}`, sub: r.sub || "", parts };
}
export const ROLE_ICON = { bakery: "🥐", stampShop: "🏵️", guestHouse: "🛏️", summonPlaza: "🥚", furnitureShop: "🛋️", library: "📚", bathhouse: "♨️", stage: "🎵",
  weatherStation: "🌤️", townHall: "🏛️", museum: "🖼️", embassy: "🕊️", tradePort: "⚓", airshipDock: "🎈" };
/** 섬에서 누른 건물이 카드 없이 바로 여는 앱(def.role.direct — 도장가게·소환의 광장): 둘러보기에서 다 지은 것만. 아니면 null */
export function roleTapApp(b, w, mode = "view") {
  const r = b && BUILDINGS[b.defId]?.role;
  return r?.direct && r.app && mode === "view" && (!w?.isDone || w.isDone(b)) ? r.app : null;
}

// ---- 역할이 없던 시설 카드(저장고 · 카페 · 우체국 · 시장 · 낚시터 · 수족관)와 길 카드(다리 · 선착장 · 계단).
//  예전엔 bldKindOf가 null이라 눌러도 아무 창이 안 떴음. 한 줄 역할 + 이미 있는 숫자만 보여 줌(지어낸 값 없음). 글에는 가운뎃점·괄호를 쓰지 않음
export const PLAIN_KIND = { storehouse: "store", cafe: "cafe", post: "post", market: "market", dock: "dock", aquarium: "aquarium", bridge: "path", pier: "path", stairs: "path" };
const bdGo = (app, label) => `<button type="button" class="bc-go" data-act="app" data-app="${bdEsc(app)}">${bdEsc(label)}</button>`;
const bdRole = t => `<p class="bc-line">${bdEsc(t)}</p>`;
const bdOne = n => Math.round(n * 10) / 10;

/** 물가 안정 단추 밑 짧은 한 줄: 무엇을 하는지(granary.js stabBand·stabPrice 규칙 그대로) */
export const STAB_SUB = ["값 안 잡음", "조금 잡음", "꽉 잡음"];

/** 저장고 매입이 막힌 까닭을 숫자로: 은행은 품삯 줄 돈(BUY_KEEP × P)을 남기고 그 위로만 음식을 사 모음(World.granaryCanBuy).
 *  금고가 위쪽 줄에서 「알맞음」이어도 이 몫 때문에 못 살 수 있어 「모자라서」만으로는 헷갈림 */
export function storeVaultWarn(vault, keep) {
  const k = Math.ceil(keep), free = Math.max(0, Math.floor(vault - keep));
  return `<p class="bc-warn">🏦 금고 🪙${fmtNum(Math.floor(vault))}에서 품삯 몫 🪙${fmtNum(k)} 빼면 🪙${fmtNum(free)}, 음식 하나 🪙${GRANARY_BUY}라 못 사 모아요</p>`;
}

/** 🏚️ 저장고: 음식 n / 칸(막대) · 역할 한 줄 · ❄️ 겨울까지 N일, 버틸 수 있는 날 M일 · 🧱 이 저장고 재료 · ⚖️ 물가 안정 세기(끄기 보통 강하게) · 자세히.
 *  today: 기기 날짜(겨울까지 남은 날, 없으면 마을의 오늘 부탁 날짜 → 기기 시계) */
export function storeCardOf(b, w, more = bdMore, today = null) {
  const n = w.granary || 0, cap = w.granaryCap ? Math.max(GRANARY_MAX, w.granaryCap()) : GRANARY_MAX, gf = granaryFact(w), t = granaryToday(w.granaryLog, newsDay(w.time)), stores = w.storeBs ? w.storeBs().length : 1;
  const head = sumHead({ icon: "🏚️", big: `${fmtNum(n)} / ${cap}`, label: stores > 1 ? `음식 저장고 ${stores}채 합` : "음식", bar: n / cap,
    tone: gf.tone, toneText: gf.tone === "empty" ? "비었어요" : gf.tone === "low" ? "얼마 안 남았어요" : "" });
  const pop = w.units.length, days = winterDaysOf(w), per = winterMealsPerDay(w);
  const d = today || dateOfKey(w.daily?.key) || new Date(), toWinter = daysToWinter(d, w.season);
  const hold = days == null ? "주민이 없어요" : `버틸 수 있는 날 마을 시간 <b>${days}일</b>`;
  const winter = `<p class="bc-line">❄️ ${toWinter > 0 ? `겨울까지 <b>${toWinter}일</b>, ` : "지금 겨울, "}${hold}</p>` +
    (toWinter > 0 && toWinter <= WINTER_HINT_DAYS && days != null && days < 1 ? `<p class="bc-warn">겨울엔 낚시와 밭일이 줄어요. 지금 채워 두세요</p>` : "");
  const producers = w.units.filter(u => u.job === "farmer" || u.job === "fisher").length;
  const warn = !producers ? `<p class="bc-warn">🌾 농부나 어부가 없어서 채울 갈매미가 없어요</p>`
    : w.monOn?.() && w.bank && w.bank.vault - (w.vaultKeep?.() ?? 0) < GRANARY_BUY ? storeVaultWarn(w.bank.vault, w.vaultKeep?.() ?? 0) : "";
  const today1 = `<p class="bc-line">📅 오늘 맡김 <b>${t.stock}개</b>, 사 먹음 <b>${t.buy}번</b>, 나눠 받음 <b>${t.free}번</b></p>`;
  // 🧱 공용 창고: 이 저장고에 놓인 재료
  const m = b.mat || {}, ms = MATS.reduce((a, k) => a + (m[k] || 0), 0);
  const mats = `<p class="bc-line">🧱 이 저장고 재료 <b>${ms} / ${MAT_CAP}</b> ${MATS.map(k => `${ITEM_ICON[k]} ${m[k] || 0}`).join(" ")}</p>` +
    `<p class="bc-note">건축가가 가까운 창고에서 재료를 꺼내 가요. 공사장 가까이 지으면 길이 짧아져요</p>`;
  // ⚖️ 물가 안정
  const band = w.stabBand ? w.stabBand() : { n: 3, buy: 3, sell: 3 }, mode = w.granaryStab ?? 1, show = v => (w.monOn?.() ? scaleP(v, w.bank.mon.P) : v);
  const price = w.foodPrice?.() ?? w.prices?.food ?? 0, idx0 = w.foodIdx0 ?? band.n;
  const state = mode === 0 ? "물가 안정을 껐어요. 남는 음식은 값과 상관없이 사 모아요"
    : w.stabSelling?.() ? `비싸서 모은 음식을 🪙${show(w.stabPrice())}에 풀고 있어요`
    : idx0 > band.sell ? `비싸지만 모은 음식이 ${STAB_MIN}개보다 적어서 아직 못 풀어요`
    : idx0 <= band.buy ? `싸서 남는 음식을 사 모아요`
    : (w.granary || 0) < (w.granaryCap?.() ?? GRANARY_MAX) * STAB_FLOOR ? `비싸지만 저장고가 반도 안 차서 겨울 몫을 먼저 모아요`
    : `평소보다 비싸서 지금은 사 모으지 않아요`;
  const rule = mode === 0 ? "" : `<p class="bc-note">🪙${show(band.buy)} 이하면 사 모으고, 🪙${show(band.sell)}보다 비싸지면 ${mode === 2 ? `🪙${show(band.sell)}에` : "지금 값보다 한 칸 싸게"} 풀어요. 저장고가 반도 안 찼으면 값과 상관없이 모아요</p>`;
  const stab = `<p class="bc-line">⚖️ 음식 값 <b>🪙${price}</b>, ${state}</p>${rule}` +
    `<div class="bc-tabs bc-tabs2" role="radiogroup" aria-label="물가 안정 세기">${STAB_MODES.map(o => `<button type="button" role="radio" data-act="stab" data-v="${o.v}" aria-checked="${o.v === mode}"${o.v === mode ? ` class="on"` : ""}><b>${o.name}</b><span class="bc-sub">${STAB_SUB[o.v]}</span></button>`).join("")}</div>`;
  const how = `<table class="tbl bc-tbl"><tr><td>한 마리가 겨울 하루에 먹는 음식</td><td>${bdOne(per)}개</td></tr><tr><td>주민 ${pop}마리가 겨울 하루에 먹는 음식</td><td>${bdOne(per * pop)}개</td></tr>` +
    `<tr><td>맡길 때 한 개 값</td><td>🪙${GRANARY_BUY}</td></tr><tr><td>사 먹을 때 한 개 값</td><td>🪙${price}</td></tr><tr><td>음식 칸</td><td>한 채에 ${GRANARY_MAX}개</td></tr><tr><td>재료 칸</td><td>한 채에 ${MAT_CAP}개</td></tr></table>` +
    `<p class="bc-note">마을 하루는 10분이에요. 배는 1초에 ${HUNGER_PER_SEC}씩 줄고 겨울엔 ${SEASONS.winter.hunger}배 빨리 고파요. 음식 한 개는 배를 ${FOOD_FULL} 채워요${(w.hungerScale ?? 1) !== 1 ? `. 넓은 섬은 배고픔이 ${w.hungerScale}배예요` : ""}</p>` +
    `<p class="bc-note">겨울엔 밭이 ${SEASONS.winter.grow}배 빠르기로 자라고 물고기가 ${SEASONS.winter.fish ?? 1}배만 물어요</p>` +
    `<p class="bc-note">깨어 있을 때로 셌어요. 자는 동안은 덜 고프고, 몸이 춥거나 눈이나 폭풍이 오면 조금 더 고파요</p>` +
    `<p class="bc-note">배가 ${RATION_FULL} 아래로 고프면 돈이 없어도 하나 나눠 받아요. 사 모을 때 낸 돈은 금고에서 나가고, 팔린 돈은 금고로 돌아와요</p>`;
  return { title: "🏚️ 저장고", sub: "겨울 대비, 공용 창고, 물가 안정", parts: [head, bdRole(GRANARY_ROLE), winter + today1 + warn, mats, stab, more("store.more", "자세히", how)] };
}

/** ☕ 카페: 들르면 재미·친구, 추우면 코코아 · 지금 안에 있는 갈매미 · ☕ 바리스타(world/cafe.js, 당번 의사처럼 플레이어가 정함) */
export function cafeCardOf(b, w, more = bdMore) {
  const bar = w.baristaOf?.(b) || null, barIn = w.baristaIn?.(b) || null, inside = w.units.filter(u => u.insideBuildingId === b.id && u !== barIn);
  const wait = inside.filter(u => u.cafeWait != null).length;
  const line = bar ? `☕ 바리스타 ${bar.name}${barIn ? ", 카운터에 있어요" : ", 일하는 시간에 와요"}${wait ? `, 줄 ${wait}마리` : ""}` : inside.length ? inside.slice(0, 4).map(u => u.name).join(", ") + (inside.length > 4 ? ` 외 ${inside.length - 4}마리` : "") : "아직 들른 갈매미가 없어요";
  const head = sumHead({ icon: "☕", big: `${inside.length}마리`, label: "지금 안에 있어요", line });
  const body = `<p class="bc-note">안에 있는 동안 재미가 1초에 2씩, 친구 마음이 1.5씩 차올라요</p>` +
    `<p class="bc-note">추워진 갈매미는 돈이 🪙${COCOA_PRICE} 이상 있으면 카페에 와서 코코아를 사 마시고 몸을 녹여요. 낸 돈은 금고로 가요</p>`;
  const list = [{ id: "", name: "바리스타 없음", note: "손님이 스스로 사 마셔요" }, ...w.units.filter(u => !u.sick || u.unitId === b.barista).map(u => ({ id: u.unitId, name: u.name, note: `${(JOBS[u.job] || {}).icon || ""} ${(JOBS[u.job] || {}).name || ""}` }))];
  const pick = `<p class="bc-note">바리스타는 일하는 시간 내내 카페 카운터 뒤에서 코코아를 내려요. 손님은 줄을 서서 받아요. 바리스타가 있으면 쉬러 온 갈매미도 한 잔 주문해요. 카페에 있는 동안 금고에서 품삯을 꼬박꼬박 줘요. 그동안 하던 일은 쉬고 당번 의사와는 함께 못 맡아요</p><div class="bc-pick">` +
    list.map(o => { const on = (o.id === "" && !bar) || (!!bar && o.id === bar.unitId);
      return `<button type="button" data-act="barista" data-id="${bdEsc(o.id)}" aria-pressed="${on}"${on ? ` class="on"` : ""}>${on ? "✓ " : ""}${bdEsc(o.name)} <span class="dim">${bdEsc(o.note.trim())}</span></button>`; }).join("") + `</div>`;
  return { title: "☕ 카페", sub: "쉬어 가는 곳", parts: [head, bdRole(`갈매미가 들러 쉬면 재미와 친구 마음이 차올라요. 추운 날엔 🪙${COCOA_PRICE} 코코아로 몸을 녹여요`), PEEK_HINT,
    more("cafe.bar", "☕ 바리스타 정하기", pick, { note: bar ? bar.name : "없음" }), more("cafe.more", "자세히", body)] };
}
/** 들여다보기 안내(render/peek.js): 섬에서 이 건물의 문을 누르면 안이 보임 */
export const PEEK_HINT = `<p class="bc-note bc-peek">🚪 섬에서 문을 톡 누르면 안을 들여다볼 수 있어요</p>`;

/** 📮 우체국: 소원이 더 자주 · 축하금 두 배 · 지금 소원 수 · 이룬 소원 · 기다리는 손님 엽서 */
export function postCardOf(b, w, more = bdMore) {
  const wishes = w.wishes?.length || 0;
  const head = sumHead({ icon: "💭", big: `${wishes}개`, label: "지금 소원", line: `이룬 소원 ${fmtNum(w.wishDone || 0)}개` });
  const role = w.economy ? `우체국이 있으면 갈매미가 소원을 더 자주 말하고, 들어주면 축하금을 두 배로 🪙${WISH_REWARD * 2}씩 받아요` : "우체국이 있으면 갈매미가 소원을 더 자주 말해요";
  const body = `<p class="bc-note">소원을 말하는 틈이 우체국이 없을 때의 10분의 6으로 짧아져요</p>`;
  return { title: "📮 우체국", sub: "소원과 편지", parts: [head, bdRole(role), bdGo("wish", "💭 소원 보러 가기"), more("post.more", "자세히", body)] };
}

/** 🛒 시장(상인 B안): 오늘 산 재료(크게) · 남은 예산 · 시장 당번 · 팔리는 집 → 🛒 시장 당번 정하기 · 자세히: 판 갈매미 · 지금 사는 값 */
export function marketCardOf(b, w, more = bdMore) {
  const sale = w.housesForSale?.() || [], r = rawBuyOf(w), kp = w.keeperOf?.(b) || null, kpIn = w.keeperIn?.(b) || null;
  const keep = kp ? `🛒 시장 당번 ${bdEsc(kp.name)}${kpIn ? ", 창구에 있어요" : ", 일하는 시간에 와요"}` : "🛒 시장 당번 없음, 손님이 스스로 창구를 써요";
  const head = sumHead({ icon: "🪵", big: `${fmtNum(r.n)}개`, label: "오늘 산 재료",
    lineHtml: `${r.left != null ? `남은 예산 🪙<b>${fmtNum(r.left)}</b>, ` : ""}🏠 팔리는 집 <b>${sale.length}채</b>` });
  const now = `<p class="bc-line">${keep}</p>` + rawBuyWarn(w);
  const list = [{ id: "", name: "당번 없음", note: "손님이 스스로 창구를 써요" }, ...w.units.filter(u => !u.sick || u.unitId === b.keeper).map(u => ({ id: u.unitId, name: u.name, note: `${(JOBS[u.job] || {}).icon || ""} ${(JOBS[u.job] || {}).name || ""}` }))];
  const pick = `<p class="bc-note">시장 당번은 일하는 시간 내내 시장 창구에 있어요. 나무와 돌과 철, 소지품을 사고 집을 팔아요. 시장에 있는 동안 금고에서 품삯을 꼬박꼬박 줘요. 그동안 하던 일은 쉬고 다른 당번과는 함께 못 맡아요</p><div class="bc-pick">` +
    list.map(o => { const on = (o.id === "" && !kp) || (!!kp && o.id === kp.unitId);
      return `<button type="button" data-act="keeper" data-id="${bdEsc(o.id)}" aria-pressed="${on}"${on ? ` class="on"` : ""}>${on ? "✓ " : ""}${bdEsc(o.name)} <span class="dim">${bdEsc(o.note.trim())}</span></button>`; }).join("") + `</div>`;
  const t = rawBuyTables(w), rows = `<p class="bc-line">${rawBuyLine(w)}</p>${t.whoH}<p class="bc-line">지금 사는 값</p>${t.priceH}${RAW_BUY_NOTE}`;
  return { title: "🛒 시장", sub: "재료를 사고 집을 팔아요", parts: [head, bdRole("갈매미가 안으로 들어와 창구에 줄을 서요. 집은 여기서 사요. 시장 당번이 있으면 한 명씩 받아 주고 재료와 소지품도 사요"), now,
    bdGo("market", "🛒 갈매마켓 열기"), PEEK_HINT, more("market.keeper", "🛒 시장 당번 정하기", pick, { note: kp ? kp.name : "없음" }),
    more("market.card", "오늘 재료를 판 갈매미", rows, { note: `${r.who.length}마리` })] };
}

/** 🎣 낚시터: 이 자리에서 낚는 어부 · 마을 어부 수 · 폭풍이면 못 낚음 */
export function dockCardOf(b, w, more = bdMore) {
  const s = (w.spots || []).find(p => p.dock === b.id), by = s && bdUnit(w, s.claimed), fishers = w.units.filter(u => u.job === "fisher");
  const doing = by ? (by.fishing ? "낚싯대를 드리웠어요" : "오는 중이에요") : "";
  const head = sumHead({ icon: "🎣", big: by ? by.name : "비었어요", label: by ? doing : "지금 낚는 갈매미", line: `마을 어부 ${fishers.length}마리` });
  const who = by ? `<button type="button" class="bc-who" data-act="follow" data-id="${bdEsc(by.unitId)}">🎣 ${bdEsc(by.name)} 따라가기</button>` : "";
  const warn = (w.fx?.fish ?? 1) <= 0 ? `<p class="bc-warn">⛈️ 폭풍이라 지금은 못 낚아요</p>` : !fishers.length ? `<p class="bc-warn">🐟 어부 갈매미가 있어야 낚시해요</p>` : "";
  const body = `<p class="bc-note">낚은 물고기는 먹거나 팔아요. 수족관이 있으면 희귀한 물고기를 처음 낚을 때 기증해요</p><p class="bc-note">마을 낚시 자리 ${(w.spots || []).length}곳</p>`;
  return { title: "🎣 낚시터", sub: "어부의 낚시 자리", parts: [head, bdRole("어부 갈매미가 여기 앉아 물고기를 낚아요"), who + warn, more("dock.more", "자세히", body)] };
}

/** 🐠 수족관: 기증한 종류 n / N(막대) · 안에서 구경하는 갈매미 · 다음 기증 선물 */
export function aquariumCardOf(b, w, more = bdMore) {
  const n = donatedCount(w.donated), N = DONATE_KINDS.length, inside = visitorsIn(b, w), next = DONATE_GIFTS[w.donateGifts || 0];
  const head = sumHead({ icon: "🐠", big: `${n} / ${N}`, label: "기증한 물고기", bar: N ? n / N : 0, line: inside ? `지금 ${inside}마리가 구경해요` : "지금 구경하는 갈매미가 없어요" });
  const nextH = next ? (() => { const it = ITEMS.find(i => i.id === next.item); return `<p class="bc-note">🎁 ${bdEsc(next.label)} 기증하면 ${bdEsc(josa(it ? it.name : next.item, "을", "를"))} 받아요</p>`; })() : `<p class="bc-note">🎁 기증 선물을 모두 받았어요</p>`;
  const list = DONATE_KINDS.map(f => `<li>${w.donated?.[f.id] ? "✅" : "⬜"} ${bdEsc(f.name)}</li>`).join("");
  return { title: "🐠 수족관", sub: "희귀한 물고기 전시", parts: [head, bdRole("희귀한 물고기를 처음 낚으면 한 마리를 기증받아 보여 줘요. 누구나 들어와 구경하며 재미를 채워요"),
    nextH + bdGo("dex", "📖 도감 열기"), PEEK_HINT, more("aqua.list", "기증한 물고기", `<ul class="bc-list">${list}</ul>`, { note: `${n}종` })] };
}

/** 다리 · 선착장 · 계단: 이름 + 한 줄(옮기기·철거는 건설 모드 그대로) */
export const PATH_LINE = {
  bridge: ["🌉", "물 위에 놓는 길이에요. 다 지으면 갈매미가 걸어서 건너요"],
  pier: ["⛵", "물가에 놓아요. 땅이 이어지지 않은 섬끼리 선착장이 있으면 갈매미가 배를 타고 오가요"],
  stairs: ["🪜", "높이가 다른 두 칸을 이어요. 앞뒤로만 오르내려요"],
};
export function pathCardOf(b, w) {
  const def = BUILDINGS[b.defId], [icon, line] = PATH_LINE[b.defId] || ["🧱", ""], parts = [bdRole(line)];
  if (def.pier) { const n = w.piers?.().length || 0, sail = w.units.filter(u => u.sailing).length;
    parts.push(`<p class="bc-note">지은 선착장 <b>${n}곳</b>${sail ? `, 지금 배 타는 갈매미 <b>${sail}마리</b>` : ""}</p>`); }
  return { title: `${icon} ${def.name}`, sub: "길", parts };
}
/** 종류 → 카드(hud.bldCardOf가 부름) */
export const PLAIN_CARD = { store: storeCardOf, cafe: cafeCardOf, post: postCardOf, market: marketCardOf, dock: dockCardOf, aquarium: aquariumCardOf, path: pathCardOf };
