// 건설 확인창(#cfInfo)·건물 갤러리 카드 아래 글(순수: DOM을 모름 → node 시험 가능). hud.js가 HTML을 받아 넣음.
//  값 없는 건설: 놓을 때 금고에서 안 나감. 대신 공사가 끝까지 짓는 갈매미에게 줄 품삯(기본 + 예전 설계비만큼 웃돈, World.siteWageFor)을 보여 주고,
//  금고가 밀린 품삯 + 짓는 중 공사 품삯 + 이번 품삯을 못 대면 짧은 경고(World.wageShort). 놓기는 막지 않음
//  · planInfo: 정해 둔 자리 하나의 품삯·금고·재료·짓는 이·집값·못 짓는 까닭(world.check 결과 r를 받음)
//  · bridgeInfo: 다리 줄(칸마다 품삯)
//  · planHtml: 제목 한 줄 + 「👷 품삯 ...... 🪙25」「🏦 금고 ...... 🪙120」 줄 + 경고 + 재료·짓는 이 작게. 못 지으면 '🚫 착공 불가' 띠 + 까닭
//  · cardMeta: 갤러리 카드 아래 글 '👷🪙25 🪵1'(금고가 모자라면 주황 숫자)
import { BUILDINGS } from "../data/catalog.js";
import { ITEM_ICON } from "../world/economy.js";
import { siteNeed } from "../units/unitBrain.js";
import { fmtNum } from "./hudParts.js";

const bvEsc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const bvWhoOf = def => def.builtBy === "carpenter" ? "🪚 목수" : "🔨 건축가";
/** 금고가 모자랄 때 경고(놓기는 됨) */
export const WAGE_WARN = "🏦 금고가 모자라 품삯이 밀릴 수 있어요";

/** 공사 끝까지 드는 재료(가장 느린 건축가 기준): [[아이콘, 드는 수, 창고에 있는 수], …] */
export function materialsOf(w, defId, times = 1) {
  const def = BUILDINGS[defId], b = { defId, hits: 0, need: 3 * (def.work ?? def.footprint.w * def.footprint.d) };
  return Object.entries(siteNeed(b).total).filter(([, n]) => n > 0).map(([k, n]) => [ITEM_ICON[k] ?? k, n * times, Math.floor(w.res?.[k] || 0)]);
}
/** 건물 한 채 자리의 확인 정보. r = world.check(defId, …) 결과({ ok, reason, bonus? }) */
export function planInfo(w, defId, r) {
  const def = BUILDINGS[defId], eco = !!w.economy, vault = Math.floor(w.bank?.vault || 0), wage = eco ? w.siteWageFor(defId) : 0;
  return {
    kind: "one", name: def.name, eco, wage, vault, ok: !!r?.ok, reason: r?.ok ? "" : r?.reason || "", short: eco && w.wageShort(wage),
    mats: materialsOf(w, defId), who: bvWhoOf(def), sell: eco && def.house && !def.forUnit ? w.housePrice(defId) : null,
  };
}
/** 다리 줄. okN = 놓을 수 있는(물·자리를 통과한) 칸 수 · waterN = 줄 안의 물 칸 수. 품삯은 칸마다 */
export function bridgeInfo(w, okN, waterN) {
  const eco = !!w.economy, vault = Math.floor(w.bank?.vault || 0), wage = eco ? w.siteWageFor("bridge") * okN : 0;
  return { kind: "bridge", name: "다리", eco, wage, n: okN, vault, ok: okN > 0, reason: okN === 0 ? "놓을 수 있는 물 칸이 없어요" : "", short: eco && okN > 0 && w.wageShort(wage),
    mats: okN ? materialsOf(w, "bridge", okN) : [], who: bvWhoOf(BUILDINGS.bridge), water: waterN };
}

/** #cfInfo 안쪽 HTML: 제목(「작은 집」) + 숫자 줄(「👷 품삯 ...... 🪙25」 「🏦 금고 ...... 🪙120」) + 금고 경고 + 못 지으면 띠 + 작은 줄(재료 「🪵4/56 있음」, 짓는 이, 집값) */
export function planHtml(info) {
  const coin = n => `🪙${fmtNum(n)}`;
  const row = (label, n) => `<div class="cf-row"><span>${label}</span><i aria-hidden="true"></i><b>${coin(n)}</b></div>`;   // 이름 ...... 숫자(B+C)
  const main = info.kind === "bridge" ? `<b>🌉 다리 ${info.n}칸</b>` : `<b>${bvEsc(info.name)}</b>`;
  const rows = info.eco ? `<div class="cf-rows">${row("👷 품삯", info.wage)}${row("🏦 금고", info.vault)}</div>` : "";
  const warn = info.eco && info.ok && info.short ? `<div class="cf-warn">${WAGE_WARN}</div>` : "";
  const mats = info.mats.length ? `재료 ${info.mats.map(([ic, n, have]) => info.eco ? `<span class="cf-mat${have < n ? " short" : ""}">${ic}${n}/${have}</span>` : `${ic}${n}`).join(" ")}${info.eco ? " 있음" : ""}` : "";   // 「🪵4/56 있음」 = 드는 수 / 창고에 있는 수(모자라면 빨간 글)
  const sub = [mats, info.who, info.sell ? `다 지으면 🪙${fmtNum(info.sell)}에 팔려요` : ""].filter(Boolean).join(", ");
  const bad = info.ok ? "" : `<div class="cf-bad"><b>🚫 착공 불가</b> ${bvEsc(info.reason)}</div>`;
  return `<div class="cf-main">${main}</div>${rows}${warn}${bad}${sub ? `<div class="cf-sub">${sub}</div>` : ""}`;
}

/** 갤러리 카드 아래 글: { html, text, short, wage }. 경제가 없으면 재료만 */
export function cardMeta(w, def, pend) {   // pend: 금고가 앞으로 댈 품삯(World.wagePending, 카드 여럿을 한 번에 그릴 때 한 번만 셈)
  const cost = Object.entries(def.cost || {}).filter(([, n]) => n > 0).map(([k, n]) => `${ITEM_ICON[k] ?? k}${n}`).join(" ") || "재료 없음";
  if (!w.economy) return { html: bvEsc(cost), text: cost, short: false, wage: 0 };
  const wage = w.siteWageFor(def.id), short = w.wageShort(wage, pend ?? w.wagePending());
  return { html: `<b class="${short ? "wage-short" : "wage"}">👷🪙${fmtNum(wage)}</b> ${bvEsc(cost)}`, text: `품삯 🪙${wage}${short ? ", 금고가 모자라 밀릴 수 있어요" : ""}, 재료 ${cost}`, short, wage };
}
