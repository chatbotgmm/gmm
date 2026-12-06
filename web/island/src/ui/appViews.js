// 갈매폰 나머지 앱 화면(화면 연결 10단계 · 가독성 마무리). 순수: DOM을 모름 → node 시험 가능. hud.js가 HTML을 받아 바뀐 때만 넣음.
//  앱마다 맨 위에 핵심 요약(sumHead: 큰 숫자·굵은 한 줄·막대) + 한눈 칸(factRow), 세부(표·규칙 설명·목록)는 자세히 보기 접기(more)로.
//  · 마을 별: 별 줄과 평판 막대 · 겨울까지 며칠 · 저장고(비면 경고색) · 축제 → 다음 별 조건(펼침) → 접기: 다음 별이 되면 · 축제 · 겨울 대비 · 별마다 열리는 건물
//  · 시장: 음식 값 · 팔리는 집 수 · 시장 당번 → 접기: 오늘 산 재료 · 재료 사는 값 · 팔리는 집 · 음식 · 집 주인
//  · 소원: 오늘의 부탁 n/3 · 도장 · 소원 수(머리) / 소원 목록은 짧게, 들어주는 법(힌트)은 접기
//  · 도감: 물고기 n/N · 기증 · 하늘 · 가방 → 묶음마다 접기
//  · 집 꾸미기, 관계도, 소식지는 개편 R1에서 🎒 배낭, 📞 연락처, 💬 메시지로 옮김(ui/homeApps.js)
//  · 토스트: toastParts — 아이콘 + 핵심 낱말 굵게, 마을 소식의 긴 꼬리말은 지난 알림에서만
import * as E from "../world/economy.js";
import { rawBuyOf, rawBuyLine, rawBuyTables } from "./rawBuy.js";
import { BUILDINGS, JOBS, FISH, ITEMS } from "../data/catalog.js";
import { starHeadHtml, starReqsHtml, starNextHtml, starTableHtml, starNote } from "./starView.js";
import { nextStarInfo } from "../world/fame.js";
import { FESTIVAL_RANK, FESTIVAL_NEED, FESTIVAL_RADIUS, festivalOf, festivalGift, festivalPlaza, festivalStamps } from "../world/festival.js";
import { SEASONS } from "../world/season.js";
import { WISH_BY_ID, WISH_REWARD, wishText } from "../world/wishes.js";
import { DONATE_KINDS, donatedCount } from "../world/aquarium.js";
import { medalCounts } from "../world/medals.js";
import { SKY_EVENTS } from "../world/skywatch.js";

import { josa } from "../util.js";
import { daysToWinter, winterDaysOf } from "../world/granary.js";
import { sumHead, moreBox, valueRows, factRow, rowList, fmtNum } from "./hudParts.js";
import { wishBuildId, bldFinderRows, bldFinderHtml } from "./qolViews.js";
import { VIEW, leftWord } from "./viewPrefs.js";
/** 축제 남은 때 → 낱말(🔧 자세히 보기는 초) */
const festLeft = t => ({ "곧": "곧 끝나요", "조금 더": "한창이에요", "한참": "막 시작했어요" })[leftWord(t)];

const avEsc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const avMore = (k, t, h, o) => moreBox(k, t, h, o);
/** 「(으)로」: 받침이 있으면 「으로」, 받침 없음·ㄹ 받침이면 「로」(어촌으로 · 항구 마을로 · 섬 도시로) */
export const avRo = word => { const c = String(word).charCodeAt(String(word).length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 !== 0 && c % 28 !== 8 ? "으로" : "로"; };

// ---- 🏅 마을
/** 겨울(12월 1일, 기상청 겨울 시작)까지 남은 날. 겨울(12~2월이거나 계절이 겨울)이면 0 */
/** 저장고 한눈 칸: 없음 · 비었음(경고) · 4분의 1 밑(얼마 안 남음) · 넉넉 */
export function granaryFact(w) {
  if (!w.granaryB?.()) return { icon: "🏚️", text: "저장고 없음", tone: null };
  const n = w.granary || 0, max = Math.max(E.GRANARY_MAX, w.granaryCap?.() || 0);
  return { icon: "🏚️", text: `저장고 ${fmtNum(n)} / ${max}`, tone: n <= 0 ? "empty" : n < max / 4 ? "low" : null };
}
/** 마을 앱 HTML. today: 기기 날짜(Date) · more: 펼침을 기억하는 접기(hud.more) */
export function townAppHtml(w, { today = new Date(), more = avMore } = {}) {
  const head = starHeadHtml(w), info = nextStarInfo(w);
  const toWinter = daysToWinter(today, w.season), gr = granaryFact(w);
  const fNow = festivalOf(w.festKey), fOn = w.festival && festivalOf(w.festival.id), plaza = festivalPlaza(w), fGift = fNow && festivalGift(fNow.key);
  const fFact = fOn ? { icon: "🎪", text: VIEW.adv ? `축제 중! ${Math.max(0, Math.ceil(w.festival.t))}초` : `축제 중! ${festLeft(w.festival.t)}`, tone: "ok" }
    : !fNow || w.rank < FESTIVAL_RANK ? null
    : w.festivals[fNow.key] ? { icon: "🎪", text: "올해 축제 ✅", tone: null }
    : { icon: "🎪", text: `장식 ${Math.min(plaza.n, FESTIVAL_NEED)} / ${FESTIVAL_NEED}`, tone: null };
  const facts = factRow([
    { icon: "❄️", text: toWinter > 0 ? `겨울까지 ${toWinter}일` : "지금 겨울", tone: toWinter <= 14 ? "low" : null },
    gr, fFact,
  ]);

  const stamps = festivalStamps(w.festivals);
  const fLine = fOn ? `<b>${fOn.def.icon} ${fOn.def.name}</b>가 열리고 있어요! ${VIEW.adv ? `남은 시간 <b>${Math.max(0, Math.ceil(w.festival.t))}초</b>` : `<b>${festLeft(w.festival.t)}</b>`}, 함께한 갈매미 ${w.festival.who.length}마리`
    : !fNow ? `<span class="dim">축제 달력을 읽는 중이에요.</span>`
    : w.festivals[fNow.key] ? `올해 <b>${fNow.def.icon} ${fNow.def.name}</b>는 잘 치렀어요. 다음 계절에 또 만나요!`
    : w.rank < FESTIVAL_RANK ? `<span class="dim">🔒 첫 별을 받으면 계절마다 축제를 열 수 있어요.</span>`
    : `<b>${fNow.def.icon} ${fNow.def.name}</b> 준비 중</p>` + factRow([{ icon: "🎪", text: `장식 ${Math.min(plaza.n, FESTIVAL_NEED)} / ${FESTIVAL_NEED}`, tone: plaza.ok ? "ok" : null }, { icon: "📍", text: `광장 ${FESTIVAL_RADIUS}칸 안` }, fGift ? { icon: "🎁", text: `끝나면 ${fGift.name}` } : null]) +
      `<p class="dim">${plaza.ok ? "✅ 다 모였어요 → 새 장식 하나만 더" : `🏠 건설: ${Object.values(BUILDINGS).filter(d => d.festive).map(d => d.name).join(", ")}`}`;
  const festH = `<p id="festNow">${fLine}</p><div class="stamps" id="festStamps">${stamps.map(x => `<span class="stamp" data-fest="${x.key}">${x.def.icon}<small>${x.year} ${SEASONS[x.season].name}</small></span>`).join("") || `<span class="dim">아직 찍은 축제 도장이 없어요.</span>`}</div>`;
  const fNote = fOn ? "열리는 중" : !fNow || w.rank < FESTIVAL_RANK ? "🔒" : w.festivals[fNow.key] ? "올해 끝" : `${Math.min(plaza.n, FESTIVAL_NEED)}/${FESTIVAL_NEED}`;

  const winterH = `<p>${toWinter > 0 ? `12월 1일 겨울까지 <b>${toWinter}일</b>` : `<b>지금 겨울이에요</b>`}</p>` +
    `<ul class="av-list"><li>${SEASONS.winter.icon} 밭이 절반 속도로 자라요</li><li>🎣 물고기가 덜 물어요</li><li>🍗 배가 ${SEASONS.winter.hunger}배 빨리 고파요</li><li>🪙 음식 값이 올라요</li></ul>` +
    (w.granaryB?.() ? `${valueRows([["🏚️ 저장고 음식", w.granary, `${w.granary} / ${Math.max(E.GRANARY_MAX, w.granaryCap?.() || 0)}`], ["❄️ 겨울에 버티는 날", 1, `${winterDaysOf(w) ?? 0}일`]])}` +
      rowList([{ icon: "🌾", label: "농부와 어부가 맡기면", value: `🪙${E.GRANARY_BUY}` }, { icon: "🛒", label: "배고프면", value: "사 먹어요" },
        { icon: "🤲", label: "돈이 없으면", value: "나눠 받아요" }, { icon: "📤", label: "음식 값이 오르면", value: "모은 음식을 풀어요" }])
      : `<p class="dim">저장고가 없어요. 🪚 목수가 있으면 🏠 건설에서 <b>저장고</b>를 지을 수 있어요.</p>`);

  const finder = bldFinderRows(w);                                                 // 🔎 건물 찾기(편의성 점검 7번): 줄을 누르면 그 건물로 + 카드
  return head + facts +
    more("town.find", "🔎 건물 찾기", bldFinderHtml(finder), { note: `${finder.length}채` }) +
    more("town.reqs", info ? `⭐ 다음 별까지` : "⭐ 별", starReqsHtml(w), { open: true, note: info ? `${info.rows.filter(r => r.done).length}/${info.rows.length}` : "" }) +
    (info && info.def.unlock.length ? more("town.next", "🔓 다음 별이 되면", starNextHtml(w), { note: `${info.def.unlock.length}가지` }) : "") +
    more("town.fest", "🎪 계절 축제", festH, { note: fNote }) +
    more("town.winter", "❄️ 겨울 대비", winterH, { note: toWinter > 0 ? `${toWinter}일` : "겨울" }) +
    more("town.ranks", "⭐ 별마다 열리는 건물", starTableHtml(w), { note: starNote(w) });
}

// ---- 🛒 시장
/** 시세 칸: 지금 값 + 지난 기록과 비교한 화살표(▲▼ 글자도 — 색만으로 알리지 않게) + 작은 그래프(20초마다 한 점) */
export function priceCellHtml(w, k) {
  const h = (w.priceHist || []).map(p => p[k]), now = w.prices[k], prev = h.length > 1 ? h[h.length - 2] : now;
  const arrow = now > prev ? `<span class="av-up">▲</span>` : now < prev ? `<span class="av-down">▼</span>` : `<span class="dim">–</span>`;
  let spark = "";
  if (h.length > 1) {
    const lo = Math.min(...h), hi = Math.max(...h), W = 64, Hh = 16, pts = h.map((v, i) => `${(i / (h.length - 1) * W).toFixed(1)},${(Hh - 2 - (hi > lo ? (v - lo) / (hi - lo) : 0.5) * (Hh - 4)).toFixed(1)}`).join(" ");
    spark = ` <svg width="${W}" height="${Hh}" style="vertical-align:middle" aria-label="최근 시세 ${lo}~${hi}"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".7"/></svg>`;
  }
  return `🪙<b>${now}</b> ${arrow}${spark}`;
}
export function marketAppHtml(w, { more = avMore, price = k => priceCellHtml(w, k) } = {}) {
  const mk = w.marketB(); if (!mk) return `<p>아직 시장이 없어요. <b>🪚 목수</b>가 있으면 🏠 건설에서 <b>시장</b>을 지을 수 있어요.</p>`;
  const sale = w.housesForSale(), kp = w.keeperOf?.(mk) || null, food = w.units.filter(u => E.isProducer(u)), owners = w.units.filter(u => u.home), r = rawBuyOf(w);
  const head = sumHead({ icon: "🛒", big: `🪙${fmtNum(w.prices.food)}`, label: "음식 한 개 값",
    lineHtml: `${sale.length ? `🏠 팔리는 집 <b>${sale.length}</b>채, ` : ""}${kp ? `🛒 시장 당번 ${avEsc(kp.name)}` : "🛒 시장 당번 없음"}` });
  const t = rawBuyTables(w), priceH = `<table class="tbl">${E.RAW.map(k => `<tr><td>${E.ITEM_ICON[k]} ${E.ITEM_NAME[k]}</td><td>${price(k)}, 은행 창고 ${fmtNum(Math.floor(w.bankMat ? w.bankMat(k) : w.res?.[k] || 0))}</td></tr>`).join("")}</table>` +
    factRow([{ icon: "📦", text: "많음 → 🪙↓" }, { icon: "📦", text: "적음 → 🪙↑" }, { icon: "🛒", text: "당번 있으면 시장 창구도" }]);
  const buyH = `<p>${rawBuyLine(w)}</p>${t.whoH}`;
  const saleH = sale.length ? `<table class="tbl">${sale.map(b => `<tr><td>🏠 ${BUILDINGS[b.defId].name}${BUILDINGS[b.defId].forUnit ? `, ${BUILDINGS[b.defId].forUnit} 전용` : ""}</td><td>🪙${fmtNum(w.housePrice(b))}</td></tr>`).join("")}</table>`
    : `<p class="dim">다 팔렸어요. 건축가가 집을 더 지으면 여기에 나와요.</p>`;
  const foodH = `<p>음식 값 ${price("food")}</p><table class="tbl">${food.map(u => `<tr><td>${JOBS[u.job].icon} ${avEsc(u.name)}</td><td>🍗${u.inv?.food || 0} 🐟${u.inv?.fish || 0}</td></tr>`).join("") || `<tr><td class="dim">농부와 어부가 없어요</td><td></td></tr>`}</table>` +
    factRow([{ icon: "🍗", text: "적음 → 🪙↑" }, { icon: "😣", text: "배고픔 → 🪙↑" }, { icon: "❄️", text: "겨울 → 🪙↑" }]);
  const ownH = `<table class="tbl">${owners.map(u => `<tr><td>${avEsc(u.name)}</td><td>${BUILDINGS[w.buildings.get(u.home)?.defId]?.name ?? ""}${w.buildings.get(u.home)?.owner === u.unitId || !w.buildings.get(u.home) ? "" : ", 같이 살아요"}</td></tr>`).join("") || `<tr><td class="dim">아직 없어요</td><td></td></tr>`}</table>`;
  return head +
    more("market.buy", "🪵 오늘 산 재료", buyH, { note: `${fmtNum(r.n)}개` }) +
    more("market.price", "📈 재료 사는 값", priceH, { note: E.RAW.map(k => `${E.ITEM_ICON[k]}${w.prices[k]}`).join(" ") }) +
    more("market.sale", "🏠 팔리는 집", saleH, { note: `${sale.length}채` }) +
    more("market.food", "🍗 농부와 어부의 음식", foodH, { note: `${food.length}마리` }) +
    more("market.owner", "🔑 집 주인", ownH, { note: `${owners.length}마리` });
}

// ---- 💭 소원 · 오늘의 부탁
/** 소원 앱 맨 위 머리: 오늘의 부탁 n/N(막대) · 모은 도장(#stampCount) · 지금 소원 수 */
export function dailyHead(w) {
  const d = w.daily, reqs = d?.reqs || [], done = reqs.filter(r => r.have >= r.need).length;
  const stamp = `<span id="stampCount" title="모은 도장">🏵️ 도장 ${w.stamps}개</span>`;
  if (!reqs.length) return sumHead({ icon: "📋", big: "—", label: "오늘의 부탁", lineHtml: `${stamp}  💭 소원 ${w.wishes.length}개` });
  return sumHead({ icon: d.stamped ? "✅" : "📋", big: `${done} / ${reqs.length}`, label: "오늘의 부탁", tone: d.stamped ? "ok" : null, toneText: d.stamped ? "다 들어줬어요" : "",
    lineHtml: `${stamp}  💭 소원 ${w.wishes.length}개`, bar: done / reqs.length });
}
/** 갈매미의 소원 목록(짧게) + 들어주는 법(힌트·축하금)은 접기 */
export function wishListHtml(w, { more = avMore } = {}) {
  const list = w.wishes.map(x => ({ d: WISH_BY_ID[x.id], u: w.units.find(o => o.unitId === x.unitId), x })).filter(r => r.d);
  // 줄을 누르면 그 갈매미를 따라감(data-wu) · 건물을 바라는 소원이면 「🔨 지으러 가기」(data-wbuild: 그 건물을 고른 채 건설 모드) — 편의성 점검 6번
  const rows = list.map(({ d, u, x }) => { const bid = wishBuildId(w, x);
    return `<li${u ? ` class="wgo" data-wu="${u.unitId}" role="button" tabindex="0" aria-label="${avEsc(u.name)} 따라가기"` : ""}><span class="ico">${d.icon}</span><span><b>${avEsc(u?.name ?? "")}</b>: ${avEsc(wishText(d, w, u, x))}</span>` +
      `${bid ? `<button class="wbuild" data-wbuild="${bid}">🔨 지으러 가기</button>` : ""}</li>`; }).join("");
  const hint = (list.length ? `<table class="tbl">${list.map(({ d, u }) => `<tr><td>${d.icon} ${avEsc(u?.name ?? "")}</td><td>${avEsc(d.hint)}</td></tr>`).join("")}</table>` : "") +
    factRow([w.economy ? { icon: "🎁", text: `들어주면 🪙${WISH_REWARD}` } : { icon: "🍗", text: "들어주면 배 조금 ↑" }, { icon: "✅", text: `이룬 소원 ${w.wishDone}` }]);
  // 개편 R3: 소원은 💬 메시지로 오고 맨 위 「지금 할 일 하나」가 그중 할 것을 골라 줌 → 여기는 접어 둔 모두 보기 한 줄(소원 띠 없앰)
  return more("wish.list", "💭 갈매미 소원 모두 보기", (rows ? `<ul class="av-wish">${rows}</ul>` : `<p class="dim">지금은 바라는 게 없어요.</p>`) + hint, { note: list.length ? `${list.length}개` : "" });
}

// ---- 📖 도감
/** 도감 수: 물고기 · 가방 · 기증 · 하늘 · 메달(gold·silver·bronze = 그 메달이 가장 좋은 종류 수, fishRecord에서 셈) */
export function dexCounts(w) {
  const sky = Object.keys(SKY_EVENTS);
  return { fish: FISH.filter(f => w.collection[f.id]).length, fishAll: FISH.length, bag: ITEMS.filter(i => w.items[i.id]).length, bagAll: ITEMS.length,
    donated: donatedCount(w.donated || {}), donateAll: DONATE_KINDS.length, sky: sky.filter(k => w.skySeen?.[k]).length, skyAll: sky.length, ...medalCounts(w.fishRecord) };
}
export function dexHeadHtml(c) {
  return sumHead({ icon: "📖", big: `${c.fish} / ${c.fishAll}`, label: "물고기", bar: c.fishAll ? c.fish / c.fishAll : 0,
    line: `🥇 ${c.gold ?? 0}/${c.fishAll}  🐠 ${c.donated}/${c.donateAll}  🌈 ${c.sky}/${c.skyAll}  🎁 ${c.bag}/${c.bagAll}` });
}

// ---- 알림(토스트)
/** 알림 한 줄 → { icon, head, tail }. 맨 앞 그림 글자(이모지 등)는 icon, 첫 " · " 또는 " (" 앞은 head(굵게), 나머지는 tail.
 *  keepTail = false(마을 소식)면 긴 꼬리말(꼬리 22자 넘고 한 줄 전체 40자 넘음)은 버림 → 지난 알림에서만 봄. 도구·단추의 대답(까닭 글)은 늘 다 보임 */
export const TOAST_TAIL_MAX = 22, TOAST_LINE_MAX = 40;
export function toastParts(text, { keepTail = true } = {}) {
  const s = String(text ?? "").trim(), m = s.match(/^((?:[^\s\p{L}\p{N}"'(“‘]|️|‍)+)\s+/u);
  const icon = m ? m[1] : "", rest = m ? s.slice(m[0].length) : s;
  const cut = [rest.indexOf(" · "), rest.indexOf(" (")].filter(i => i > 0).sort((a, b) => a - b)[0];
  let head = cut == null ? rest : rest.slice(0, cut), tail = cut == null ? "" : rest.slice(cut);
  let cutTail = false;
  if (!keepTail && tail.trim().length > TOAST_TAIL_MAX && (head + tail).length > TOAST_LINE_MAX) { tail = ""; cutTail = true; }
  return { icon, head, tail, cutTail };
}
/** 토스트 HTML(글자는 태그로 읽히지 않게 바꿈) + 보이는 글자 수(머무는 시간 셈) */
export function toastHtml(text, { keepTail = true, count = 1 } = {}) {
  const p = toastParts(text, { keepTail }), n = count > 1 ? ` ×${count}` : "";
  const html = `${p.icon ? `<span class="t-ico" aria-hidden="true">${avEsc(p.icon)}</span> ` : ""}<span class="t-txt"><b class="t-head">${avEsc(p.head)}</b>` +
    `${p.tail ? `<span class="t-tail">${avEsc(p.tail)}</span>` : ""}${p.cutTail ? `<span class="t-tail"> …</span>` : ""}${n ? `<b class="t-n">${n}</b>` : ""}</span>`;
  return { html, len: (p.head + p.tail).length, label: `${p.icon ? p.icon + " " : ""}${p.head}${p.tail}${n}` };
}
