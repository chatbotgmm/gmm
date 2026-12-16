// 일반 건물 카드(#houseCard 안쪽 칸)의 글(순수: DOM을 모름 → node 시험 가능).
//  · bldKindOf: 누른 건물이 어떤 카드인가 — site(짓는 중) · house(다 지은 집, 예전 집 카드 그대로) · field(밭) · clinic(의원) · shop(잡화점) · role(역할 건물)
//    · store 저장고 · cafe · post 우체국 · market 시장 · dock 낚시터 · aquarium 수족관 · path 다리·선착장·계단(PLAIN_KIND) · bank 은행(은행원 정하기) · null(장식·풍차: 카드 없음, 풍차는 powerRange)
//  · siteStepOf: 공사장 준비 단계 한 줄(🪵 3/5 모으는 중 · 🏦 재료 가지러 가는 중 · 🔨 짓는 중 · ⏳ 일꾼을 기다려요 · 🚧 길이 막혔어요)
//  · siteCardOf · fieldCardOf · clinicCardOf · shopCardOf: { title, sub, parts } — title·sub는 카드를 열 때 한 번(b·span.dim: noPower가 span 뒤에 까닭을 덧붙임),
//    parts는 따로따로 다시 그리는 칸들의 HTML(값이 같은 칸은 hud가 손대지 않음 → 당번 목록 단추를 누르는 중에 환자 시간이 바뀌어도 누름이 사라지지 않음)
//  · 접기(자세히)는 more(key, title, html, opts)를 받아 씀(hud.more = 이번 실행 동안 펼침 기억)
import { BUILDINGS, JOBS, CLOTHES, CLOTHES_ORDER, FURNITURE, SHOP_FURNITURE, ITEMS } from "../data/catalog.js";
import { ITEM_ICON, ITEM_NAME, RAW, GRANARY_BUY, GRANARY_MAX, MAT_CAP, RATION_FULL, FOOD_FULL, FOOD_PRICE } from "../world/economy.js";
import { scaleP } from "../world/monetary.js";
import { HUNGER_PER_SEC } from "../world/jobs.js";
import { COCOA_PRICE } from "../world/climate.js";
import { DUTY_PAY_SECS, pickNote, pickMarks, DUTY_ROLES } from "../world/duty.js";
import { granaryToday, winterDaysOf, winterMealsPerDay, daysToWinter, dateOfKey, WINTER_HINT_DAYS, MATS, STAB_MODES, STAB_MIN, STAB_FLOOR } from "../world/granary.js";
import { DONATE_KINDS, DONATE_GIFTS, donatedCount } from "../world/aquarium.js";
import { WISH_REWARD } from "../world/wishes.js";
import { granaryFact } from "./appViews.js";
import { siteNeed } from "../units/unitBrain.js";
import { waterFactor, waterEdges, DRY_BELOW, MOIST_OK } from "../world/farming.js";
import { SICK, RECOVER, MED_BOOST } from "../world/health.js";
import { canPeek } from "../world/interiors.js";
import { shiftKindOf, SHIFT_KINDS } from "../world/shift.js";
import { owns } from "../world/furniture.js";
import { newsDay } from "../world/news.js";
import { fmtLeft, sickLeftOf, stateLabelOf, sickLeftText } from "./gullView.js";
import { VIEW, leftWord } from "./viewPrefs.js";
import { WEATHER, SEASONS } from "../world/season.js";
import { sumHead, moreBox, fmtNum, factRow, rowList, priceBand, flowLine, speedBars, waveSvg } from "./hudParts.js";
import { rawBuyOf, rawBuyLine, rawBuyWarn, rawBuyTables, RAW_BUY_NOTE } from "./rawBuy.js";
import { josa } from "../util.js";
import { hoursLine, openAt } from "../world/hours.js";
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
  if (def.bank) return "bank";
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
    return { step: "gather", text: `${parts.join(" ")} 모으는 중` };
  }
  const n = s.cycles || 0;
  return { step: "build", text: `🔨 짓는 중${n > 0 ? `, 망치질 ${n}번 남음` : ""}` };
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
  const who = by ? `<button type="button" class="bc-who" data-act="follow" data-id="${bdEsc(by.unitId)}">👷 ${bdEsc(by.name)} 맡음, 따라가기 ›</button>`
    : st.step === "blocked" ? "" : `<p class="bc-line">👷 아직 없음 → ${job.icon} ${bdEsc(job.name)}가 와요</p>`;
  const blocked = siteBlocked(b, w);
  const lead = rowList([ready && ready.need ? { icon: "📦", label: "이번에 쓸 재료", value: `${ready.got} / ${ready.need}` } : null]) +
    (blocked ? `<p class="bc-warn">🚧 문 앞 길이 끊겼어요 → 길을 이어 주세요</p>` : "");
  // 자세히: 이번 몫 재료, 끝까지 남은 재료, 남은 망치질, 더 줄 웃돈 품삯(값 없는 건설: 예전 설계비만큼을 짓는 갈매미에게 바퀴마다)
  const s = b.supply, total = s?.total || siteNeed(b).total, cycles = s ? s.cycles : siteNeed(b).cycles;
  const trip = s ? Object.keys(s.need).filter(k => s.need[k] > 0).map(k => ({ icon: bdIcon(k), label: "이번에 쓸 것", value: `${s.got[k] || 0} / ${s.need[k]}` })) : [];
  const left = Object.keys(total).filter(k => total[k] > 0).map(k => `${bdIcon(k)} ${total[k]}`).join(" ") || "없음";
  const bonus = Math.max(0, (b.bonus || 0) - (b.bonusPaid || 0));
  const body = rowList([...trip, { icon: "🧱", label: "끝까지 남은 재료", value: left }, { icon: "🔨", label: "남은 망치질", value: `${cycles}번` },
    bonus > 0 ? { icon: "👷", label: "더 줄 품삯", value: `🪙${fmtNum(bonus)}` } : null]);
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
  const line = [n.ripe ? `🌾 다 자람 ${n.ripe}` : "", n.growing ? `🌱 자라는 중 ${n.growing}` : "", n.empty ? `🟫 빈 칸 ${n.empty}` : ""].filter(Boolean).join(", ") || "칸이 없어요";
  const head = sumHead({ icon: "🌱", big: `${plots.length}칸`, label: "밭", line, tone: n.thirsty ? "warn" : null, toneText: n.thirsty ? `💧 목마름 ${n.thirsty}` : "" });
  const farmers = [...new Set(plots.map(p => p.claimed).filter(id => id != null))].map(id => bdUnit(w, id)).filter(Boolean);
  const hasFarmer = w.units.some(u => u.job === "farmer");
  const who = farmers.length ? `<p class="bc-line">🌾 농부 <b>${farmers.map(u => bdEsc(u.name)).join(", ")}</b></p>`
    : hasFarmer ? `<p class="bc-note">🌾 농부가 와서 심고 거두고 물을 줘요</p>` : `<p class="bc-warn">🌾 농부가 있어야 심고 거둬요</p>`;
  const dry = fieldNearWater(b, w) ? "" : `<p class="bc-warn">🌧️ 물가가 멀어요 → 비 올 때만 젖어요</p>`;
  const rows = plots.map((p, i) => {
    const m = Math.round(Math.max(0, Math.min(1, p.moisture ?? 1)) * 20) * 5, ph = plotPhaseOf(p), left = plotLeftOf(p, w);
    const tone = (p.moisture ?? 1) < DRY_BELOW ? "dry" : (p.moisture ?? 1) < MOIST_OK ? "low" : "ok";
    return `<tr><td>${i + 1}. ${PLOT_PHASE[ph]}</td><td><span class="bc-moist" data-tone="${tone}" style="--tick:${Math.round(MOIST_OK * 100)}%"><i style="width:${m}%"></i></span> 💧${VIEW.adv ? `${m}%` : { dry: "말랐어요", low: "목말라요", ok: "촉촉해요" }[tone]}</td><td>${ph === "empty" || ph === "ripe" ? "" : growLeft(left)}</td></tr>`;
  }).join("");
  const body = `<table class="tbl bc-tbl bc-plots">${rows}</table><p class="bc-note">💧 ${Math.round(MOIST_OK * 100)}%↓ 눈금 아래 → 🐢 천천히 자라요, 시들진 않아요</p>`;
  return { title: "🌱 밭", sub: `${plots.length}칸`, parts: [head, who + dry, farmBtn(b, w), more("field.plots", "💧 칸마다 보기", body, { note: n.thirsty ? `목마름 ${n.thirsty}` : "" })] };
}
/** 🙋 내가 가꿔 볼래요(world/farmHand.js): 다 지은 밭이면 늘(농부가 있어도 옆에서 거들기). 지금 가꾸는 중이면 안 보임 */
export function farmBtn(b, w) {
  if (!w.canFarm?.(b) || w.farmHand) return "";
  return `<button type="button" class="bc-go bc-help" data-act="farm">🙋 내가 가꿔 볼래요</button>`;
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
/** 당번 고르기 띠(의원 당번 · 바리스타 · 은행원 · 시장 당번): 이름 + 작은 그림 한 줄. 2026-12-08 「UI가 화면을 너무 가림」: 규칙 목록·설명 줄 대신 단추에 녹임.
 *  그림: 하던 직업 아이콘 · 💤(맡은 갈매미: 하던 일은 쉼) · ✨(이미 그 직업: 품삯 더) · ⏳(하나뿐인 건축가·목수: 전직 미룸) · 다른 당번 아이콘(흐린 단추: 누르면 이쪽으로 옮겨 옴) · ●●○ 쌓인 근무일.
 *  긴 말(pickNote 「🌾 농부 쉼, ☕ 1/3일」)은 화면에 안 쓰고 aria-label로만(읽어 주기). 폰에서는 한 줄 가로 띠로 밀어 봄(CSS .bc-pick) */
export function pickerHtml(list, act, onId) {
  return `<div class="bc-pick">${list.map(o => { const on = o.id === (onId ?? ""), m = o.mk;
    const marks = m ? `${m.job}${on && !m.pro ? "💤" : ""}${m.pro ? "✨" : ""}${m.only ? "⏳" : ""}${m.other ? `<i class="bc-oth">${m.other}</i>` : ""}${m.dots ? `<i class="bc-dots">${m.dots}</i>` : ""}` : bdEsc(o.icon || "");
    const cls = [on ? "on" : "", m?.other && !on ? "dim" : ""].filter(Boolean).join(" ");
    return `<button type="button" data-act="${act}" data-id="${bdEsc(o.id)}" aria-pressed="${on}" aria-label="${bdEsc(o.aria ?? o.name + (o.note ? `, ${o.note}` : ""))}"${cls ? ` class="${cls}"` : ""}><b>${on ? "✓ " : ""}${bdEsc(o.name)}</b><small aria-hidden="true">${marks}</small></button>`; }).join("")}</div>`;
}
/** 이 갈매미가 지금 맡은 당번 역할(건물의 barista·banker·doctor·keeper 칸, 없으면 null) */
const heldRoleOf = (w, u) => heldDutyOf(w, u)?.role ?? null;
/** 이 갈매미가 지금 맡은 당번 자리 { b, role }(없으면 null). 당번을 고르기 전에 잡아 두고 dutyToastOf에 넘김 */
export const heldDutyOf = (w, u) => { if (!u) return null; for (const b of w.buildings.values()) for (const r of Object.keys(DUTY_ROLES)) if (b[r] === u.unitId) return { b, role: r }; return null; };
/** 당번을 정한 뒤 알림 한 줄: 「✓ 🏦 이름」. 다른 당번 자리(was, heldDutyOf로 미리 잡은 것)에서 빠져 그 자리가 비었으면 「🩺 ✕」를 덧붙임(흐린 단추를 눌렀을 때 다른 건물이 말없이 비지 않게, 2026-12-08 검토).
 *  같은 역할의 다른 건물로 옮긴 경우는 덧붙이지 않음(그림이 겹쳐 헷갈림) */
export function dutyToastOf(role, u, was) {
  const ic = DUTY_ROLES[role]?.icon ?? ""; if (!u) return `${ic} ✕`;
  const left = was && was.role !== role && was.b?.[was.role] !== u.unitId ? ` ${DUTY_ROLES[was.role].icon} ✕` : "";
  return `✓ ${ic} ${u.name}${left}`;
}
/** 당번 후보 목록: 「없음」(손님이 스스로 · 침대만) + 아프지 않은 갈매미(지금 맡은 갈매미는 아파도). role = 건물 칸 이름과 같음 */
const dutyList = (w, b, role, none, rest) => [{ id: "", name: "없음", icon: none[0], aria: `${DUTY_ROLES[role].name} 없음, ${none[1]}` },
  ...w.units.filter(u => !u.sick || u.unitId === b[role]).map(u => ({ id: u.unitId, name: u.name, note: dutyNote(u, role, rest, w), mk: pickMarks(u, role, w.units, heldRoleOf(w, u)) }))];
/** 당번 품삯 한 줄: 🔧 자세히 보기에서만(쉬운 보기엔 숫자를 안 보임 — 당번이 건물 앞에서 일하는 모습·동전이 대신 알려 줌) */
const dutyPayNote = w => VIEW.adv ? `<p class="bc-note">🪙 ${dutyPayText(w)}</p>` : "";
/** 아이콘 단추 한 줄(앱 열기 · 들여다보기 · 거들기): 글은 aria-label·툴팁으로만 */
const iconRow = btns => { const h = btns.filter(Boolean).join(""); return h ? `<div class="bc-icons">${h}</div>` : ""; };
const iconBtn = (attrs, icon, label, cls = "") => `<button type="button" class="bc-ib${cls ? ` ${cls}` : ""}" ${attrs} aria-label="${bdEsc(label)}" data-tip="${bdEsc(label)}">${icon}</button>`;
const appIcon = (app, icon, label) => iconBtn(`data-act="app" data-app="${bdEsc(app)}"`, icon, label);
const peekIcon = (b, w) => canPeek(w, b) ? iconBtn(`data-act="peek"`, "🚪", "안 들여다보기", "bc-peek") : "";
const helpIcon = (b, w) => canPeek(w, b) && shiftKindOf(b.defId) && !w.shift ? iconBtn(`data-act="help"`, "🙋", "내가 맡아 볼래요", "bc-help") : "";
const bdJobOf = u => JOBS[u.job] || { icon: "🐦", name: "갈매미" };
/** 당번 품삯(world/duty.js): 자리에 있는 DUTY_PAY_SECS초마다 금고에서 품삯 한 번(World.wage = 공사와 같은 값) */
const dutyWage = w => w.wage?.() ?? 2;
const dutyMinText = () => { const m = Math.floor(DUTY_PAY_SECS / 60), sec = Math.round(DUTY_PAY_SECS % 60); return `${m ? `${m}분` : ""}${m && sec ? " " : ""}${sec ? `${sec}초` : ""}에`; };   // 75초 → 「1분 15초에」(예전 반올림은 「1분에」로 틀리게 보임)
const dutyPayText = w => `${dutyMinText()} 🪙${fmtNum(dutyWage(w))}`;
/** 당번 고르기 단추 밑 한 줄(하던 일 · 쌓인 근무일 · 이미 그 직업이면 품삯 더) */
const dutyNote = (u, role, rest, w) => pickNote(u, role, `${bdJobOf(u).icon} ${bdJobOf(u).name}`, rest, w?.units || []);
/** 낫는 빠르기(health.js RECOVER): 밖 · 집 · 집 침대 · 병원 · 당번 있는 병원. now: 지금 이 병원의 칸(clinic|doctor) */
export const RECOVER_ROWS = [["out", "🌳", "밖"], ["inside", "🏠", "집 안"], ["bed", "🛏️", "집 침대"], ["clinic", "🏥", "병원"], ["doctor", "🩺", "당번 있음"]];
export function clinicCardOf(b, w, more = bdMore) {
  const def = BUILDINGS[b.defId], beds = clinicBedsOf(b, w), used = beds.filter(Boolean).length, doc = w.doctorOf(b), docIn = w.doctorIn?.(b);
  const sickN = w.units.filter(u => u.sick).length;
  const head = sumHead({ icon: "🛏️", big: `${used}/${def.beds || 0}`, label: "침대", tone: used ? "warn" : "ok",
    toneText: used ? `아픈 갈매미 ${used}마리` : sickN ? "" : "아픈 갈매미 없어요", line: doc ? `🩺 ${doc.name}${docIn ? " 진료 중" : ""}` : "🩺 당번 없음" });
  const slots = used ? `<ul class="bc-beds">${beds.filter(Boolean).map(s => `<li>${(SICK[s.u.sick.kind] || SICK.cold).icon} <b>${bdEsc(s.u.name)}</b> ${s.coming ? "오는 중" : sickLeftText(sickLeftOf(s.u, w))}</li>`).join("")}</ul>` : "";
  const L = w.bank?.ledger, last = L && L[L.length - 1], today = last && last.day === newsDay(w.time) ? last.clinic || 0 : 0;
  const rows = rowList([{ icon: "🏦", label: "오늘 진료 수입", value: `🪙${fmtNum(today)}`, zero: !today }, { icon: "🤧", label: "섬에 아픈 갈매미", value: `${sickN}마리`, zero: !sickN }]);
  const bars = speedBars(RECOVER_ROWS.map(([k, i, l]) => ({ icon: i, label: l, x: RECOVER[k], on: k === (docIn ? "doctor" : "clinic") })), { title: "🤧 낫는 빠르기" });
  const pick = pickerHtml(dutyList(w, b, "doctor", ["🛏️", "침대만 써요"]), "doctor", doc ? doc.unitId : "") + dutyPayNote(w);   // 규칙 줄(병원에 있어요 · 같이 못 맡아요 · 전직 세 줄)은 없앰: 단추 그림 + 당번이 병원 안에서 일하는 모습으로
  const sick = w.units.filter(u => u.sick).map(u => { const ib = u.insideBuildingId && w.buildings.get(u.insideBuildingId);
    return `<li>${(SICK[u.sick.kind] || SICK.cold).icon} ${bdEsc(u.name)}, ${ib ? `${bdEsc(BUILDINGS[ib.defId].name)} 안` : bdEsc(stateLabelOf(u))}, ${sickLeftText(sickLeftOf(u, w))}</li>`; }).join("");
  const info = rowList([{ icon: "🏦", label: "진료 수입", value: "금고로" }, { icon: "💊", label: "약 먹으면", value: `×${MED_BOOST} 더 빨리` }]) +
    (sick ? `<b class="bc-sub">아픈 갈매미</b><ul class="bc-list">${sick}</ul>` : "");
  return { title: `🏥 ${def.name}`, sub: "", parts: [head, slots + rows, bars,
    more("clinic.doc", "🩺 당번 정하기", pick, { note: doc ? doc.name : "없음" }), more("clinic.more", "자세히", info), iconRow([peekIcon(b, w), helpIcon(b, w)])] };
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
      return `<li><span class="bc-ico" aria-hidden="true">${c.icon}</span><div><b>${bdEsc(c.name)}</b> <span class="bc-price">🪙${c.price}</span><br><span class="dim">👥 ${clothesOwners(w, id)}/${n}  🌡️ ${c.below}°↓  🔥 +${c.warmth}°</span></div></li>`; }).join("")}</ul>` +
      `<p class="bc-note">🥶 추워 본 갈매미가 🪙 모이면 스스로 사요</p>` +
      `<button type="button" class="bc-go" data-act="stamp">📋 도장 가게: 손뜨개 목도리 선물</button>`;
  } else {
    const houses = [...w.buildings.values()].filter(h => BUILDINGS[h.defId].house && w.isDone(h));
    body = `<ul class="bc-shop">${SHOP_FURNITURE.map(id => { const f = FURNITURE[id], have = houses.filter(h => owns(h, id)).length;
      return `<li><div><b>${bdEsc(f.name)}</b> <span class="bc-price">🪙${f.price}</span> <span class="dim">🛋️ +${f.comfort}  🏠 ${have}/${houses.length}</span></div></li>`; }).join("")}</ul>` +
      `<p class="bc-note">🏠 집주인이 🪙 모이면 스스로 사 가요</p>`;
  }
  return { title: "🏪 잡화점", sub: "가구와 옷", parts: [tabs, body] };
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
  { const hl = hoursLine(b.defId); if (hl) parts.push(`<p class="bc-line">${hl}${w?.hour == null ? "" : openAt(b.defId, w.hour) ? " · 지금 열었어요" : " · 지금은 닫았어요"}</p>`); }   // 🕘 영업시간(world/hours.js)
  if (def.visit) { const n = visitorsIn(b, w); parts.push(rowList([{ icon: "🐦", label: "지금 안에", value: `${n}마리` }]), peekBtn(b, w) + helpBtn(b, w)); }   // 🚪 들르는 곳은 문을 눌러 들여다볼 수 있음(render/peek.js 3단계)
  if (def.inn) {
    const gs = (w.guests || []).filter(g => g.bed === b.id);
    parts.push(rowList([{ icon: "🛏️", label: "손님 침대", value: `${gs.length} / ${def.inn}` }, { icon: "🧳", label: "묵는 손님", value: gs.map(g => g.name).join(", "), zero: !gs.length }]));
  }
  if (def.forecast) {
    const f = forecastOf(w), W = k => WEATHER[k] || WEATHER.clear;
    parts.push(`<p class="bc-line">${W(f.now).icon} 지금 <b>${W(f.now).name}</b>, ${f.soon}</p>` +
      rowList(f.next.slice(0, 3).map(x => ({ icon: W(x.k).icon, label: `다음 ${W(x.k).name}`, value: `${x.p}%` }))));
  }
  if (def.furnShop) {
    const houses = [...w.buildings.values()].filter(h => BUILDINGS[h.defId].house && w.isDone(h));
    parts.push(`<ul class="bc-shop">${SHOP_FURNITURE.map(id => { const f = FURNITURE[id], have = houses.filter(h => owns(h, id)).length;
      return `<li><div><b>${bdEsc(f.name)}</b> <span class="bc-price">🪙${f.price}</span> <span class="dim">🛋️ +${f.comfort}  🏠 ${have}/${houses.length}</span></div></li>`; }).join("")}</ul>`);
  }
  if (b.defId === "airshipDock" && w?.parcelInfo) { const pi = w.parcelInfo();   // 🎈 하늘 택배 상태 한 줄(#104)
    parts.push(`<p class="bc-line">${pi.parcel?.length ? `📦 <b>짐 ${pi.parcel.length}개가 도착했어요</b>` : pi.order ? `🎈 ${bdEsc(pi.eta)}` : "🎈 주문한 짐이 없어요"}</p>`); }
  if (b.defId === "embassy" && w?.nbInfo) { const ni = w.nbInfo(), wait = ni.islands.filter(o => !o.st.sent || o.st.sent !== ni.day).length;   // 🕊️ 오늘 답장 안 한 섬 수
    parts.push(`<p class="bc-line">✉️ ${wait ? `<b>답장을 기다리는 섬 ${wait}곳</b>` : "오늘 편지에 모두 답했어요"}</p>`); }
  if (b.defId === "tradePort" && w?.shipInfo) { const si = w.shipInfo(), open = si.orders.filter(o => !o.got).length;   // ⚓ 남은 의뢰 수(#104)
    parts.push(`<p class="bc-line">⚓ ${open ? `<b>무역선 의뢰 ${open}개가 기다려요</b>` : "오늘 의뢰를 다 채웠어요"}</p>`); }
  if (b.defId === "weatherStation" && w?.wxInfo) { const xi = w.wxInfo();   // ☁️ 오늘 날씨를 불렀나(#104)
    parts.push(`<p class="bc-line">☁️ ${xi.kinds.some(k => !k.why) ? "<b>오늘 날씨를 부를 수 있어요</b>" : xi.kinds.some(k => /오늘은 이미/.test(k.why)) ? "오늘은 날씨를 불렀어요" : "금고 돈이 모이면 날씨를 불러요"}</p>`); }
  const easyMon = r.app === "mon" && !VIEW.adv;                                    // 쉬운 보기엔 중앙은행 탭이 없어 은행 금고가 열림(hud.openRoleApp): 단추 글과 안내를 그에 맞춤
  if (easyMon) parts.push(`<button type="button" class="bc-go" data-act="settings">🔧 금리도 정하려면 자세히 보기 켜기</button>`);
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

/** 물가 안정 단추 밑 짧은 한 줄: 누르면 무엇이 바뀌는지(granary.js stabBand·stabPrice 규칙 그대로).
 *  끄기 = 값과 상관없이 늘 사 모으고 풀지 않음 · 보통 = 비싸지면 지금 값보다 한 칸 싸게 풂 · 강하게 = 한 해 평소 값(base)에 묶어 풂. 알림(hud.js)도 같은 글을 씀 */
export const stabSubOf = (v, base = "🪙3") => ["📥 늘 모음", "📤 한 칸 싸게", `📤 ${base}에 묶음`][v] ?? "";
/** 세기를 바꿨을 때 알림 한 줄(카드 단추 밑 글과 같은 말) */
export const stabToastOf = (v, base) => `⚖️ 물가 안정 ${(STAB_MODES.find(o => o.v === v) || STAB_MODES[1]).name} → ${stabSubOf(v, base)}`;

/** 저장고 매입이 막힌 까닭을 셈 한 줄로: 은행은 품삯 줄 돈(BUY_KEEP × P)을 남기고 그 위로만 음식을 사 모음(World.granaryCanBuy).
 *  금고가 위쪽 줄에서 「알맞음」이어도 이 몫 때문에 못 살 수 있어 「모자라서」만으로는 헷갈림 */
export function storeVaultWarn(vault, keep) {
  const k = Math.ceil(keep), free = Math.max(0, Math.floor(vault - keep));
  return `<p class="bc-warn">🏦 ${fmtNum(Math.floor(vault))} − 품삯 몫 ${fmtNum(k)} = 🪙${fmtNum(free)} → ⚠️ 음식 🪙${GRANARY_BUY}짜리 못 사요</p>`;
}
/** 물가 안정 지금 상태 칩(3가지 + 기다림): 📤 푸는 중 · 📥 모으는 중 · ⏸ 쉬는 중 · ⏸ 풀기 대기 · 📥 겨울 몫 먼저 */
export function stabStateOf(w, mode, band, idx0, show) {
  if (mode === 0) return { icon: "📥", text: "늘 모으는 중" };
  if (w.stabSelling?.()) return w.stabBuyOk?.() ? { icon: "📥📤", text: `모으며 🪙${show(w.stabPrice())}에 풂`, tone: "ok" } : { icon: "📤", text: `🪙${show(w.stabPrice())}에 푸는 중`, tone: "ok" };
  if (idx0 > band.sell && (w.granary || 0) < STAB_MIN) return { icon: "⏸️", text: `풀기 대기 🍗 ${w.granary || 0}/${STAB_MIN}`, tone: "low" };
  if (idx0 <= band.buy) return { icon: "📥", text: "싸서 모으는 중", tone: "ok" };
  if ((w.granary || 0) < (w.granaryCap?.() ?? GRANARY_MAX) * STAB_FLOOR) return { icon: "📥", text: "겨울 몫 먼저 모음" };
  return { icon: "⏸️", text: "비싸서 쉬는 중" };
}

/** 🏚️ 저장고(B + C): 머리 한 줄(음식 n / 칸, 막대, 상태) → 「이름 …… 숫자」 줄(겨울 버팀 · 오늘 0이 아닌 것) → 🧱 흐름 줄 → ⚖️ 값 띠와 물결 단추 → 자세히(셈과 규칙 표).
 *  부제는 두지 않음(머리 문장과 겹침). today: 기기 날짜(겨울까지 남은 날, 없으면 마을의 오늘 부탁 날짜 → 기기 시계) */
export function storeCardOf(b, w, more = bdMore, today = null) {
  const n = w.granary || 0, cap = w.granaryCap ? Math.max(GRANARY_MAX, w.granaryCap()) : GRANARY_MAX, gf = granaryFact(w), t = granaryToday(w.granaryLog, newsDay(w.time)), stores = w.storeBs ? w.storeBs().length : 1;
  const pop = w.units.length, days = winterDaysOf(w), per = winterMealsPerDay(w);
  const d = today || dateOfKey(w.daily?.key) || new Date(), toWinter = daysToWinter(d, w.season);
  const short = days != null && days < 1;
  const head = sumHead({ icon: "🏚️", big: `${fmtNum(n)} / ${cap}`, label: stores > 1 ? `음식, ${stores}채 합` : "음식", bar: n / cap,
    tone: gf.tone, toneText: gf.tone === "empty" ? "음식이 비었어요" : gf.tone === "low" ? "겨울 음식이 모자라요" : "",
    line: gf.tone ? "" : toWinter > 0 ? `❄️ 겨울까지 ${toWinter}일` : "❄️ 지금 겨울" });
  const producers = w.units.filter(u => u.job === "farmer" || u.job === "fisher").length;
  const warn = !producers ? `<p class="bc-warn">🌾 농부나 어부가 없어요 → 채울 갈매미가 없어요</p>`
    : w.monOn?.() && w.bank && w.bank.vault - (w.vaultKeep?.() ?? 0) < GRANARY_BUY ? storeVaultWarn(w.bank.vault, w.vaultKeep?.() ?? 0) : "";
  const rows = rowList([
    { icon: "❄️", label: gf.tone && toWinter <= 0 ? "지금 겨울, 버티는 날" : "겨울에 버티는 날", value: days == null ? "주민 없음" : `${days}일`, tone: days != null && short ? "low" : null },
    gf.tone && toWinter > 0 ? { icon: "📅", label: "겨울까지", value: `${toWinter}일` } : null,
    { icon: "📥", label: "오늘 맡긴 음식", value: `${t.stock}개`, zero: !t.stock },
    { icon: "🍽️", label: "오늘 사 먹음", value: `${t.buy}번`, zero: !t.buy },
    { icon: "🤲", label: "오늘 나눠 받음", value: `${t.free}번`, zero: !t.free },
    w.shakeInfo?.().gave ? { icon: "🪵", label: "오늘 받은 장작(내가 넣음)", value: `${w.shakeInfo().gave}개` } : null,
  ]) + (toWinter > 0 && toWinter <= WINTER_HINT_DAYS && short ? `<p class="bc-warn">❄️ 겨울엔 낚시와 밭일이 줄어요 → 지금 채워 두세요</p>` : "");
  // 🧱 공용 창고: 은행 창구 → 저장고 → 건축가 흐름 한 줄(재료 수는 가운데 칸, 상인 B안: 창구에서 산 재료를 가까운 저장고로)
  const m = b.mat || {}, ms = MATS.reduce((a, k) => a + (m[k] || 0), 0), mk = MATS.filter(k => m[k] > 0).map(k => `${ITEM_ICON[k]}${m[k]}`).join(" ");
  const mats = flowLine([{ icon: "🏦", label: "창구" }, { icon: "🏚️", big: `🧱 ${ms} / ${MAT_CAP}`, label: mk || "" }, { icon: "👷", label: "건축가" }],
    { label: `공사 재료: 창구에서 산 재료가 여기 쌓이고 건축가가 꺼내 가요. 지금 ${ms} / ${MAT_CAP}` });
  // ⚖️ 물가 안정: 값 띠(▼ 지금) + 물결 단추. 띠 칸은 음식 값 지수 2~5(economy.js foodPriceFor), 화면 값은 물가 P를 곱해 보임
  const band = w.stabBand ? w.stabBand() : { n: 3, buy: 3, sell: 3 }, mode = w.granaryStab ?? 1, show = v => (w.monOn?.() ? scaleP(v, w.bank.mon.P) : v);
  const price = w.foodPrice?.() ?? w.prices?.food ?? 0, idx0 = w.foodIdx0 ?? band.n, base = `🪙${show(FOOD_PRICE)}`;
  const st = stabStateOf(w, mode, band, idx0, show), orig = show(idx0);
  const top = `<div class="bc-line bc-h">⚖️ 음식 값 <b>🪙${price}</b>${w.stabSelling?.() && orig !== price ? ` <span class="dim">원래 🪙${orig}</span>` : ""} ${factRow([{ icon: st.icon, text: st.text, tone: st.tone }])}</div>`;
  const cells = [2, 3, 4, 5].map(v => ({ v, text: `🪙${show(v)}` }));
  const bandH = mode === 0 ? "" : priceBand({ cells, buy: band.buy, sell: band.sell, now: Math.max(2, Math.min(5, idx0)), nowText: w.stabSelling?.() && orig !== price ? "원래" : "지금", label: `음식 값 띠: 🪙${show(band.buy)} 이하면 모으고 🪙${show(band.sell + 1)}부터 풀어요`,
    legend: [`📥 🪙${show(band.buy)} 이하 모음`, `📤 🪙${show(band.sell + 1)}부터 ${mode === 2 ? `${base}에 풂` : "한 칸 싸게 풂"}`] }) +
    rowList([{ icon: "📦", label: "반 안 차면 늘 모음", value: `${Math.ceil(cap * STAB_FLOOR)}개 아래` }]);
  const btns = `<div class="bc-tabs bc-tabs2" role="radiogroup" aria-label="물가 안정 세기">${STAB_MODES.map(o => `<button type="button" role="radio" data-act="stab" data-v="${o.v}" aria-checked="${o.v === mode}"${o.v === mode ? ` class="on"` : ""}>${waveSvg(o.v)}<b>${o.name}</b><span class="bc-sub">${stabSubOf(o.v, base)}</span></button>`).join("")}</div>`;
  const stab = top + bandH + btns;
  const how = rowList([
    { icon: "🍗", label: "한 마리 겨울 하루", value: `${bdOne(per)}개` },
    { icon: "🐦", label: `주민 ${pop}마리 겨울 하루`, value: `${bdOne(per * pop)}개` },
    { icon: "⏱️", label: "마을 하루", value: "10분" },
    { icon: "📥", label: "맡길 때 한 개", value: `🪙${GRANARY_BUY}` },
    { icon: "🛒", label: "사 먹을 때 한 개", value: `🪙${price}` },
    { icon: "🍗", label: "음식 칸", value: `한 채 ${GRANARY_MAX}개` },
    { icon: "🧱", label: "재료 칸", value: `한 채 ${MAT_CAP}개` },
    { icon: "📍", label: "공사장 가까이", value: "재료 빨리 감" },
    { icon: "😋", label: "배 줄어듦", value: `1초에 ${HUNGER_PER_SEC}` },
    { icon: "❄️", label: "겨울 배고픔", value: `×${SEASONS.winter.hunger}` },
    (w.hungerScale ?? 1) !== 1 ? { icon: "🗺️", label: "넓은 섬 배고픔", value: `×${w.hungerScale}` } : null,
    { icon: "🍗", label: "음식 한 개", value: `배 +${FOOD_FULL}` },
    { icon: "🌱", label: "겨울 밭", value: `×${SEASONS.winter.grow}` },
    { icon: "🐟", label: "겨울 물고기", value: `×${SEASONS.winter.fish ?? 1}` },
    { icon: "🤲", label: "돈 없어도 나눠 받음", value: `배 ${RATION_FULL} 아래` },
    { icon: "🏦", label: "사고 판 돈", value: "금고 ↔" },
  ]) + `<p class="bc-note">깬 동안 셈. 잘 땐 덜, 추위와 눈, 폭풍엔 더 고파요</p>`;
  return { title: "🏚️ 저장고", sub: "", parts: [head, rows + warn, mats, stab, more("store.more", "자세히", how)] };
}

/** ☕ 카페: 들르면 재미·친구, 추우면 코코아 · 지금 안에 있는 갈매미 · ☕ 바리스타(world/cafe.js, 당번 의사처럼 플레이어가 정함) */
export function cafeCardOf(b, w, more = bdMore) {
  const bar = w.baristaOf?.(b) || null, barIn = w.baristaIn?.(b) || null, inside = w.units.filter(u => u.insideBuildingId === b.id && u !== barIn);
  const wait = inside.filter(u => u.cafeWait != null).length;
  const line = bar ? `☕ ${bar.name}${barIn ? " 카운터에 있어요" : " 일하는 시간에 와요"}${wait ? `, 줄 ${wait}마리` : ""}` : inside.length ? inside.slice(0, 4).map(u => u.name).join(", ") + (inside.length > 4 ? ` 외 ${inside.length - 4}마리` : "") : "아직 손님이 없어요";
  const head = sumHead({ icon: "☕", big: `${inside.length}마리`, label: "안에", line });
  const chips = factRow([{ icon: "🎈", text: "재미 ↑" }, { icon: "🧡", text: "친구 ↑" }, { icon: "☕", text: `코코아 🪙${COCOA_PRICE}` }]);
  const body = rowList([{ icon: "🎈", label: "안에 있으면 재미", value: "1초에 +2" }, { icon: "🧡", label: "친구 마음", value: "1초에 +1.5" },
    { icon: "🥶", label: "추우면 코코아", value: `🪙${COCOA_PRICE} 있으면 사 마심` }, { icon: "🏦", label: "코코아 돈", value: "금고로" }]);
  const pick = pickerHtml(dutyList(w, b, "barista", ["🙋", "손님이 스스로"]), "barista", bar ? bar.unitId : "") + dutyPayNote(w);
  return { title: "☕ 카페", sub: "", parts: [head, chips, iconRow([peekIcon(b, w), helpIcon(b, w)]),
    more("cafe.bar", "☕ 바리스타 정하기", pick, { note: bar ? bar.name : "없음" }), more("cafe.more", "자세히", body)] };
}
/** 🚪 안 들여다보기 단추(render/peek.js): 들여다볼 수 있는 다 지은 건물만. 예전엔 「문을 톡 누르면 …」 안내 글이 카드마다 늘 보였음 */
export const peekBtn = (b, w) => canPeek(w, b) ? `<button type="button" class="bc-go bc-peek" data-act="peek">🚪 안 들여다보기</button>` : "";
/** 🙋 옆에서 거들기 단추(world/shift.js): 들여다볼 수 있고 판이 있는 건물만(병원 · 목욕탕 · 카페 · 빵집). 바리스타가 있어도 보임(옆에서 거들기). 누르면 들여다보기를 열고 바로 한 판. 다른 판이 도는 중엔 숨김 */
export const helpBtn = (b, w) => canPeek(w, b) && shiftKindOf(b.defId) && !w.shift ? `<button type="button" class="bc-go bc-help" data-act="help">🙋 내가 맡아 볼래요</button>` : "";

/** 🙋 들여다보기 방이 없는 거들기 건물(shift.js SHIFT_KINDS island — 📮 우체국): 섬 화면에서 바로 한 판(main.js startShift) */
export const islandHelpBtn = (b, w) => SHIFT_KINDS[shiftKindOf(b.defId)]?.island && w.canShift?.(b) && !w.shift ? `<button type="button" class="bc-go bc-help" data-act="help">🙋 내가 맡아 볼래요</button>` : "";
/** 📮 우체국: 소원이 더 자주 · 축하금 두 배 · 지금 소원 수 · 이룬 소원 · 기다리는 손님 엽서 */
export function postCardOf(b, w, more = bdMore) {
  const wishes = w.wishes?.length || 0;
  const head = sumHead({ icon: "💭", big: `${wishes}개`, label: "지금 소원", line: `이룬 소원 ${fmtNum(w.wishDone || 0)}개` });
  const chips = factRow([{ icon: "💭", text: "소원 더 자주" }, w.economy ? { icon: "🎁", text: `축하금 ×2 = 🪙${WISH_REWARD * 2}` } : null]);
  const body = rowList([{ icon: "⏱️", label: "소원 사이 시간", value: "우체국 없을 때의 60%" }]);
  return { title: "📮 우체국", sub: "소원과 편지", parts: [head, chips, bdGo("wish", "💭 소원 보러 가기") + islandHelpBtn(b, w), more("post.more", "자세히", body)] };
}

/** 🛒 시장(상인 B안, B + C): 머리 = 오늘 산 재료 → 「이름 …… 숫자」 줄(남은 예산 · 팔리는 집) → 🪵 흐름 줄 → 시장 당번 정하기 · 자세히(판 갈매미 · 사는 값) */
export function marketCardOf(b, w, more = bdMore) {
  const sale = w.housesForSale?.() || [], r = rawBuyOf(w), kp = w.keeperOf?.(b) || null, kpIn = w.keeperIn?.(b) || null;
  const head = sumHead({ icon: "🪵", big: `${fmtNum(r.n)}개`, label: "오늘 산 재료", line: kp ? `🛒 당번 ${kp.name}${kpIn ? " 창구에 있어요" : " 일하는 시간에 와요"}` : "🛒 시장 당번 없음" });
  const rows = rowList([
    r.left != null ? { icon: "🪙", label: "오늘 남은 예산", value: `🪙${fmtNum(r.left)}`, tone: rawBuyWarn(w) ? "low" : null } : null,
    { icon: "🏠", label: "팔리는 집", value: `${sale.length}채`, zero: !sale.length },
  ]) + rawBuyWarn(w);
  const flow = flowLine([{ icon: "🪵", label: "갈매미" }, { icon: "🏦", label: "창구" }, { icon: "🏚️", label: "창고" }, { icon: "🔨", label: "공사장" }],
    { label: "재료 흐름: 갈매미가 창구에 팔면 창고를 거쳐 공사장으로 가요" });
  const pick = pickerHtml(dutyList(w, b, "keeper", ["🙋", "손님이 스스로"]), "keeper", kp ? kp.unitId : "") + dutyPayNote(w);
  const t = rawBuyTables(w), info = `<p class="bc-line">${rawBuyLine(w)}</p>${t.whoH}<p class="bc-line">지금 사는 값</p>${t.priceH}${RAW_BUY_NOTE}`;
  return { title: "🛒 시장", sub: "", parts: [head, rows, flow,
    iconRow([appIcon("market", "🛒", "갈매마켓 열기"), peekIcon(b, w)]), more("market.keeper", "🛒 시장 당번 정하기", pick, { note: kp ? kp.name : "없음" }),
    more("market.card", "자세히", info, { note: `${r.who.length}마리 팖` })] };
}

/** 🎣 낚시터: 이 자리에서 낚는 어부 · 마을 어부 수 · 폭풍이면 못 낚음 */
export function dockCardOf(b, w, more = bdMore) {
  const s = (w.spots || []).find(p => p.dock === b.id), by = s && bdUnit(w, s.claimed), fishers = w.units.filter(u => u.job === "fisher");
  const doing = by ? (by.fishing ? "낚는 중" : "오는 중") : "";
  const head = sumHead({ icon: "🎣", big: by ? by.name : "비었어요", label: by ? doing : "", line: `🎣 마을 어부 ${fishers.length}마리` });
  const who = by ? `<button type="button" class="bc-who" data-act="follow" data-id="${bdEsc(by.unitId)}">🎣 ${bdEsc(by.name)} 따라가기 ›</button>` : "";
  const warn = (w.fx?.fish ?? 1) <= 0 ? `<p class="bc-warn">⛈️ 폭풍이라 못 낚아요</p>` : !fishers.length ? `<p class="bc-warn">🐟 어부가 있어야 낚아요</p>` : "";
  const body = rowList([{ icon: "🐟", label: "낚은 물고기", value: "먹거나 팔아요" }, { icon: "🐠", label: "희귀종 첫 낚시", value: "수족관에 기증" },
    { icon: "🎣", label: "마을 낚시 자리", value: `${(w.spots || []).length}곳` }]);
  return { title: "🎣 낚시터", sub: "어부의 낚시 자리", parts: [head, who + warn, more("dock.more", "자세히", body)] };
}

/** 🐠 수족관: 기증한 종류 n / N(막대) · 안에서 구경하는 갈매미 · 다음 기증 선물 */
export function aquariumCardOf(b, w, more = bdMore) {
  const n = donatedCount(w.donated), N = DONATE_KINDS.length, inside = visitorsIn(b, w), next = DONATE_GIFTS[w.donateGifts || 0];
  const head = sumHead({ icon: "🐠", big: `${n} / ${N}`, label: "기증한 물고기", bar: N ? n / N : 0, line: inside ? `🐦 ${inside}마리 구경 중` : "" });
  const chips = factRow([{ icon: "🐟", text: "희귀종 첫 낚시 → 기증" }, { icon: "🎈", text: "구경하면 재미 ↑" }]);
  const nextH = next ? (() => { const it = ITEMS.find(i => i.id === next.item); return rowList([{ icon: "🎁", label: `${next.label} 기증하면`, value: it ? it.name : next.item }]); })() : rowList([{ icon: "🎁", label: "기증 선물", value: "다 받았어요", tone: "ok" }]);
  const list = DONATE_KINDS.map(f => `<li>${w.donated?.[f.id] ? "✅" : "⬜"} ${bdEsc(f.name)}</li>`).join("");
  return { title: "🐠 수족관", sub: "희귀한 물고기 전시", parts: [head, chips,
    nextH + bdGo("dex", "📖 도감 열기"), peekBtn(b, w), more("aqua.list", "기증한 물고기", `<ul class="bc-list">${list}</ul>`, { note: `${n}종` })] };
}

/** 다리 · 선착장 · 계단: 이름 + 한 줄(옮기기·철거는 건설 모드 그대로) */
export const PATH_LINE = {
  bridge: ["🌉", "물 위 길이에요. 다 지으면 걸어서 건너요"],
  pier: ["⛵", "땅이 끊긴 섬끼리 배로 오가요"],
  stairs: ["🪜", "높이가 다른 두 칸을 앞뒤로 이어요"],
};
export function pathCardOf(b, w) {
  const def = BUILDINGS[b.defId], [icon, line] = PATH_LINE[b.defId] || ["🧱", ""], parts = [bdRole(line)];
  if (def.pier) { const n = w.piers?.().length || 0, sail = w.units.filter(u => u.sailing).length;
    parts.push(rowList([{ icon: "⛵", label: "지은 선착장", value: `${n}곳` }, { icon: "🐦", label: "지금 배 타는 갈매미", value: `${sail}마리`, zero: !sail }])); }
  return { title: `${icon} ${def.name}`, sub: "길", parts };
}
/** 🏦 은행: 누르면 은행원(당번) 정하기를 바로 보여 줌(사용자 결정: 「은행건물 누르면 당번 정하기를 하고, 은행앱에서 빼」). 금고·내역은 🏦 아이콘 단추로.
 *  2026-12-08 「UI가 화면을 너무 가림」: 큰 머리 칸(은행원 이름·한 줄)과 규칙 9줄을 없앰 → 고르기 띠(✓가 지금 은행원) + 아이콘 한 줄만. 지금 창구에 있는지는 섬 위 창구 뒤 모습으로 */
export function bankCardOf(b, w) {
  const bar = w.bankerOf?.(b) || null;
  return { title: `🏦 ${BUILDINGS[b.defId].name}`, sub: "", parts: [pickerHtml(dutyList(w, b, "banker", ["🙋", "손님이 스스로"], ""), "banker", bar ? bar.unitId : "") + dutyPayNote(w),
    iconRow([appIcon("bank", "🏦", "은행 앱 열기"), peekIcon(b, w), helpIcon(b, w)])] };   // 🙋 동전 세기(3단계): 은행 앱이 아니라 건물 카드와 들여다보기에만
}
/** 종류 → 카드(hud.bldCardOf가 부름) */
export const PLAIN_CARD = { bank: bankCardOf, store: storeCardOf, cafe: cafeCardOf, post: postCardOf, market: marketCardOf, dock: dockCardOf, aquarium: aquariumCardOf, path: pathCardOf };
