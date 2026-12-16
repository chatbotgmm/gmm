// 화면 UI: 도구 막대, 갈매미 목록·통계 판, 알림 줄. DOM만 다루고 월드는 콜백으로 바꾼다.
import { GROUND_TYPES, UnitState } from "../data/types.js";
import { GROUND_STYLE, BUILDINGS, JOBS, RARITY, FISH, ITEMS, UNITS, FURNITURE, MATERIAL_ITEMS } from "../data/catalog.js";
import * as J from "../world/jobs.js";
import * as M from "../units/mind.js";
import * as E from "../world/economy.js";
import { QUALITY, ORDER, QUALITY_NOTE } from "../render/quality.js";
import { starNeedText } from "../world/fame.js";
import { pickGoal, goalStatus, goalListHtml } from "./goalLine.js";
import { nextOne, nextLineText, isWaitGoal, NEXT_EVERY } from "../world/nextGoal.js";
import { vaultCellOf, priceCellOf, popCellOf, isleOf, starRow, nowLineText, nowCardHtml } from "./topNav.js";
import { pierCardOf, guestCardOf } from "./guestView.js";
import { SETTLE_TEXT } from "../data/guests.js";
import { SEASONS } from "../world/season.js";
import * as Fu from "../world/furniture.js";
import { residentsText, residentsOf } from "../world/homes.js";
import { DONATE_KINDS, DONATE_GIFTS, donatedCount } from "../world/aquarium.js";
import { MEDALS, MEDAL_GIFTS, fishMedal, medalLine } from "../world/medals.js";
import { newsDay } from "../world/news.js";
import { GIFT_CAT_NAME, giftDef, bondStage } from "../world/bond.js";
import { sickDef } from "../world/health.js";
import { stashTotals } from "../world/belongings.js";
import { SKY_EVENTS } from "../world/skywatch.js";
import { DAILY_COUNT } from "../world/daily.js";
import { CoachMarks } from "./coach.js";
import { makeOverlayGate, tapKind, GATE_MAX, queueToast, requeueToast, badgeText, badgeLabel, badgeSpot } from "./overlayGate.js";
import { josa } from "../util.js";
import { moreBox, vaultChipOf, tempChipOf, hungerCall, DECO_GROUPS, decoGroupOf, galleryOrder, galleryShows } from "./hudParts.js";
import { makeSpendSum, chipSpendText, countAt, VF_SUM_MS, VF_COUNT_MS, VF_FLASH_MS } from "./vaultFx.js";
import { BankPhone } from "./bankPhone.js";
import { VIEW, setAdv } from "./viewPrefs.js";
import { appsVisible } from "./appUnlock.js";
import { parcelAppHtml, nbAppHtml, wxAppHtml, shipAppHtml } from "./townWorksView.js";
import { planInfo, bridgeInfo, planHtml, cardMeta } from "./buildView.js";
import { summonHtml, summonButton } from "./summonView.js";
import { bldKindOf, siteCardOf, fieldCardOf, clinicCardOf, shopCardOf, shopTabDefault, roleCardOf, PLAIN_CARD, stabToastOf, heldDutyOf, dutyToastOf } from "./bldView.js";
import { scaleP } from "../world/monetary.js";
import { TAG_MODE_DEFAULT, tagMode } from "./nameTagRules.js";
import { splitBig, vaultMark, priceMark, moodMark } from "./chipMarks.js";
import { dreamShopHtml, dreamShopKey, dreamShopCan } from "./dreamShopView.js";
import { stateLabelOf, giftPickHtml, giftSwaps, GIFT_IN_MIN, stampShopHtml, stampShopKey, stampBadge, FORM_ICONS, petButtonOf, gullCardOf, gullMiniLine, gullDetailParts } from "./gullView.js";
import { mountUpgrade, hideUpgrade } from "./upgradeView.js";
import { townAppHtml, marketAppHtml, priceCellHtml, dailyHead, wishListHtml, dexCounts, dexHeadHtml, toastHtml, toastParts } from "./appViews.js";
import { kwSegs, kwFill, kwDict } from "./talkKeys.js";
import { phoneTopHtml, phoneTabsHtml, contactsHtml, favHtml, contactsEmptyHtml, callsHtml, msgListHtml, msgThreadHtml, msgTitleOf, roomIdOf, soonHtml } from "./homeApps.js";
import { bagViewHtml, bagEntries, bagFresh, bagCounts, bagGive, giftFaces, BAG_SAY } from "./bagView.js";
import { unreadRooms, markSeen, roomMeta, canCall, countCall, logCall, postMsg, CALL_RING_MS, CALL_WAIT_MS } from "../world/messages.js";
import { dailyKey } from "../world/daily.js";
import { readGridPref, saveGridPref } from "./gridView.js";
import { tapTool } from "../systems/pressKind.js";
import { atKey, atParse, atLabel, furniGuideHtml, quickLabels } from "./qolViews.js";
import { storyAppHtml, storyBadge } from "./storyView.js";
import { PhoneShell } from "./phoneShell.js";
import { bankAlertOf, appIdOf, APP_NAMES } from "./phoneHome.js";
import { STORY_LETTER } from "../data/story.js";
import { cardSideNext } from "../systems/buildSpot.js";
import { NATURE_GROUPS, natureToolsFor, natureCard, natureAction, moveInfo, moveHtml } from "./natureView.js";
import { relocInfo, relocHtml } from "./moveView.js";
import { camTurnSvg, compassSvg, objTurnSvg, northDeg, northLabel, rotChanged } from "./rotIcons.js";
import { juHaptic } from "./haptics.js";
import { kirukFeedHtml, kirukProfileHtml } from "./kirukView.js";
import { KR } from "../world/kiruk.js";

/** ⏩ 배속 설명은 여기 한 곳에만 둠(설정의 배속 줄 · 도움말 #speedHelp) */
export const SPEED_NOTE = "갈매미 걸음과 일, 공사, 밭 일이 빨라져요. 해와 날짜는 실제 시각을 따라요.";

/** 마을 소식 알림 줄: 아이콘 + 머리 낱말만(「 · 」·「 (」 뒤 꼬리는 지난 알림에서 다 봄) — 글 대신 그림으로(정신없음 정리) */
export const toastShort = text => { const p = toastParts(text, { keepTail: false }); return `${p.icon ? p.icon + " " : ""}${p.head}${p.tail || p.cutTail ? " …" : ""}`; };   // 뒤가 더 있으면 「…」(지난 알림에서 다 봄)
export const TOAST_NEWS_MS = [3000, 3800];
const escHtml = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);   // 글을 그대로 보여 주기(태그로 읽히지 않게)
/** 💌 편지 그림 타일 하나(ui/awayTiles.js의 { icon, big, small, go, label, gull }) · i = 들어오는 차례(톡톡 튀어나오는 지연), at = 목록 속 번호 */
function letterTileHtml(t, i, at = i) {
  const tag = t.go ? "button" : "div", attr = t.go ? ` type="button" data-lt="${at}"` : "", lab = escHtml(t.label || `${t.big} ${t.small || ""}`);
  if (t.gull) return `<${tag} class="lt gull${t.go ? " tap" : ""}"${attr} style="--i:${i}" aria-label="${lab}" title="${lab}"><span class="lt-face" aria-hidden="true">${escHtml(t.gull.face)}<i class="lt-bub">${escHtml(t.gull.bubble)}</i>${t.gull.badge ? `<i class="lt-badge">${escHtml(t.gull.badge)}</i>` : ""}</span><b class="lt-name${[...String(t.big)].length > 3 ? " long" : ""}">${escHtml(t.big)}</b></${tag}>`;
  return `<${tag} class="lt${t.go ? " tap" : ""}"${attr} style="--i:${i}" aria-label="${lab}" title="${lab}"><span class="lt-ic" aria-hidden="true">${escHtml(t.icon)}</span><b class="lt-big${t.key === "boat" ? " em" : [...String(t.big)].length > 3 ? " long" : ""}">${escHtml(t.big)}</b>${t.small ? `<small class="lt-sm">${escHtml(t.small)}</small>` : ""}</${tag}>`;
}

// 하늘 기록(도감): 드문 하늘마다 언제 볼 수 있는지 한 줄
const SKY_HINT = { rainbow: "낮에 비가 갠 뒤 가끔 · 물건을 더 잘 찾아요", meteor: "맑은 밤에 아주 가끔 · 별조각이 떨어져요", firstSnow: "겨울마다 처음 내리는 눈" };

const hex = n => "#" + n.toString(16).padStart(6, "0");
// 화면 모양: 가로 폰(높이 480 미만) → 세로 폰(폭 600 미만) → 중간(1200 미만) → 넓음 순서로 판정. CSS는 html[data-form]을 봄(같은 판정을 한곳에서).
// 폭·높이는 배율로 나눈 값(k = 글자·버튼 크기) — 1280×800에서 150%면 853×533으로 보고 「중간」 배치가 됨. 눕힌 휴대폰(실제 높이 480 미만)은 작게(75%) 해도 가로 폰 배치 그대로
const hudFormNow = (k = 1) => { const w = innerWidth / k, h = innerHeight / k; return Math.min(h, innerHeight) < 480 && innerWidth > innerHeight ? "landscape" : w < 600 ? "portrait" : w < 1200 ? "medium" : "wide"; };
// ---- 화면 맞춤 설정: 이 기기(브라우저)에만 기억하고 섬 저장과는 다른 칸에 둠. 배율은 galmaemiman-uiscale(%), 나머지는 galmaemiman-uiprefs
const UI_SCALE_KEY = "galmaemiman-uiscale", UI_PREFS_KEY = "galmaemiman-uiprefs";
const UI_SCALE_RANGE = [75, 150, 130];                                           // 가장 작게 · 가장 크게 · 터치 화면에서 가장 크게(%)
const UI_PREFS_DEFAULT = { keyhint: "auto", hand: "right", motion: "auto", vibe: "on", adv: "off", tags: TAG_MODE_DEFAULT, juice: "normal" };   // juice: 효과 세기 off|normal|strong(render/juice.js · 기기 움직임 줄이기는 늘 따름)   // tags: 🏷️ 갈매미 이름표 near(가까이 볼 때)|always|off (ui/nameTagRules.js)   // adv: 🔧 자세히 보기(관리자) off|on — 중앙은행 창구·세금·물가·숫자   // 키 힌트 auto|on|off · 손 right|left · 움직임 auto(기기 설정)|reduce|full · 진동 on|off
const uiCoarse = () => matchMedia("(pointer: coarse)").matches;
// 작은 화면은 덜 키움: 배율로 나눈 짧은 변이 300px 밑으로 가면 칩·카드·미니맵이 서로 덮음(320px 폭 130% = 246px) → 390px는 130%, 360px는 120%, 330px 미만은 100%까지
const uiScaleMax = () => { const lim = Math.floor(Math.min(innerWidth, innerHeight) / 15) * 5; return Math.min(uiCoarse() ? UI_SCALE_RANGE[2] : UI_SCALE_RANGE[1], lim < 110 ? 100 : lim); };
const uiScaleClamp = v => Math.max(UI_SCALE_RANGE[0], Math.min(uiScaleMax(), Math.round((Number(v) || 100) / 5) * 5));
// 아주 큰 PC 화면(1920×1080보다 큼 · 마우스)에서는 글자가 작아 보이지 않게 저절로 키움(최대 2배, 0.05 단위). 휴대폰·보통 화면은 1
const uiAutoScale = () => uiCoarse() ? 1 : Math.max(1, Math.min(2, Math.floor(Math.min(innerHeight / 1080, innerWidth / 1920) * 20) / 20));
// 건설 갤러리의 분류(화면에서만 쓰는 표 — 건물 정의에는 분류가 없음)
const BUILD_CATS = [["all", "전체"], ["home", "집"], ["work", "시설"], ["deco", "장식"], ["road", "교통"]];
const buildCatOf = d => d.house ? "home" : d.deco ? "deco" : d.stairs || d.bridge || d.pier ? "road" : "work";
const cardPut = (node, t) => { if (node.textContent !== t) node.textContent = t; };
/** 위 네비 칸 큰 값: 「🏦 48」 → 아이콘(.tn-i) + 숫자(.tn-n) 두 조각(세로 폰은 CSS로 시각 숫자를 접음). 바뀔 때만 씀 */
const bigPut = (node, t) => { if (node._big === t) return; node._big = t; const [i, n] = splitBig(t);
  if (!node._i) { node.textContent = ""; node._i = el("span", "tn-i"); node._n = el("span", "tn-n"); node.append(node._i, node._n); }
  node._i.textContent = i; node._n.textContent = n; };
/** 칸 오른쪽 위 작은 표시(.tn-m, 읽어 주지 않음 — 낱말은 aria-label에) */
const markPut = (chip, t) => { let m = chip._m; if (!m) { m = chip._m = document.createElement("i"); m.className = "tn-m"; m.setAttribute("aria-hidden", "true"); chip.appendChild(m); }
  if (m.textContent !== t) m.textContent = t; m.hidden = !t; };
/** 📊 🐦 칸 아래 마을 전체 만족도 게이지(.tn-g, 0~100, agents/townOpinion.js와 같은 평균 World.avgSat). 30 아래(항의 문턱)는 빨간 막대 */
const gaugePut = (chip, sat, show = true) => { let g = chip._g; if (!g) { g = chip._g = document.createElement("span"); g.className = "tn-g"; g.setAttribute("aria-hidden", "true"); g.appendChild(document.createElement("i")); chip.appendChild(g); }
  const w = `${Math.round(Math.max(0, Math.min(100, sat)))}%`, tone = sat < 30 ? "low" : sat < 55 ? "mid" : "ok";
  if (g.firstChild.style.width !== w) g.firstChild.style.width = w; if (g.dataset.tone !== tone) g.dataset.tone = tone; g.hidden = !show; };
/** ☀️ 칸 기온 숫자(.tn-t): 춥거나 더울 때만 「−6°」 — 빈 글이면 숨김 */
const tempPut = (chip, t) => { let e = chip._t; if (!e) { if (!t) return; e = chip._t = document.createElement("span"); e.className = "tn-t"; chip.appendChild(e); }
  if (e.textContent !== t) e.textContent = t; e.hidden = !t; };
const labelPut = (node, t) => { if (node.getAttribute("aria-label") !== t) node.setAttribute("aria-label", t); };
const toneSet = (node, t) => { if ((node.dataset.tone || null) !== (t || null)) { if (t) node.dataset.tone = t; else delete node.dataset.tone; } };   // 위 네비 칸 색(data-tone)   // 바뀐 글자만 고침(따라가기 카드)
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

/** 갈매폰 화면 id → 페이지(개편 R1: 📞 전화 = 연락처 페이지, 💬 메시지 = 대화방, 🎒 배낭 = 옛 꾸미기 자리) */
/** 💬 섬 위 얼굴 띠(개편 R2, 설계 m06): 보낸 이 얼굴 + 이름 + 「💬 메시지」 + 한 줄. 같은 글이 이어지면 ×n */
function faceStripHtml(it) {
  const w = it.who, n = it.n > 1 ? ` ×${it.n}` : "";
  const html = `<span class="t-face" aria-hidden="true">${escHtml(w.face)}</span><span class="t-txt"><span class="t-who"><b>${escHtml(w.name)}</b> <span class="t-via">💬 메시지</span></span><span class="t-say">${escHtml(it.text)}${n}</span></span>`;
  return { html, len: it.text.length + w.name.length, label: `${w.name}: ${it.text}` };
}
const HUD_PAGES = { null: "pageHome", log: "pageLog", phone: "pageGulls", msg: "pageMsg", kiruk: "pageKiruk", bank: "pageBank", market: "pageMarket", bag: "pageBag", camera: "pageCamera",
  summon: "pageSummon", files: "pageFiles", settings: "pageSettings", help: "pageHelp", wish: "pageWish", town: "pageTown", dex: "pageDex", story: "pageStory", parcel: "pageParcel", nb: "pageNb", wx: "pageWx", ship: "pageShip" };
export class Hud {
  constructor({ tools, world, onSave, onLoad, onReset }) {
    this.tools = tools; this.world = world;
    const speedHelp = document.getElementById("speedHelp"); if (speedHelp) speedHelp.textContent = SPEED_NOTE;
    tools.onConfirm = o => this.confirm({ ...o, danger: true });                      // 철거 확인(편의성 점검 8번)
    tools.onHistory = () => { if (this.undoBtns) { this.undoBtns[0].disabled = !tools.history.length; this.undoBtns[1].disabled = !tools.redoStack.length; } };
    const crossUI = document.getElementById("cross"), crossGo = document.getElementById("crossGo");
    tools.onCross = on => { crossUI.hidden = !on; crossGo.hidden = !on; };
    crossGo.addEventListener("pointerdown", e => { e.preventDefault(); crossGo.setPointerCapture(e.pointerId); tools.crossPress(true); });
    for (const ev of ["pointerup", "pointercancel"]) crossGo.addEventListener(ev, () => tools.crossPress(false));
    const bar = document.getElementById("tools"), sub = document.getElementById("sub");
    this.initUiPrefs();
    this.initGate();                                                                 // 알림 미루기(overlayGate.js): 읽는 카드·판이 열려 있으면 저절로 오는 알림은 닫힌 뒤로 — coach·보상 화면도 씀
    this.coach = new CoachMarks(this);                                               // 처음 안내(3단계 말풍선 · 처음 여는 앱 안내)
    // 도구 버튼: [아이콘, 이름, 휴대폰용 짧은 이름]. 건설 모드에서만 보이고, 맨 앞 ✓ 완료(view)를 누르면 평소 화면으로
    const modes = [["view", "✓", "완료", "완료"], ["paint", "🖌️", "바닥 칠하기", "칠하기"], ["height", "⛰️", "높이", "높이"], ["build", "🏠", "건물 짓기", "짓기"], ["demolish", "🧹", "철거", "철거"], ["nature", "🌳", "자연·지형", "자연"], ["move", "↔", "건물 옮기기", "옮기기"]];
    this.modeBtns = modes.map(([m, icon, label, short]) => { const b = this.toolBtn(m === "view" ? "done" : "", icon, label, short); b.dataset.mode = m; bar.appendChild(b);
      b.onclick = () => tools.setMode(m, m === "paint" ? (this.lastPaint || GROUND_TYPES[1]) : m === "build" ? (this.lastBuild || "house") : m === "height" ? (this.lastHeight || "raise") : m === "nature" ? (this.lastNature || "auto") : null); return b; });
    this.modeBtns[0].setAttribute("aria-label", "완료 — 건설 모드 끝내기");
    // 🔨 건설: 평소 화면의 유일한 건설 입구. 마지막에 쓴 건설 도구로 들어감(처음엔 건물 짓기)
    this.lastEdit = "build";
    document.getElementById("editBtn").onclick = () => this.modeBtns.find(b => b.dataset.mode === this.lastEdit)?.click();
    this.sub = sub;
    // 한 줄 건물 갤러리: 마우스 휠(세로)을 옆으로 밀기로 — 옆으로 넘칠 때만, 아래위로 넘치는 트레이(가로 폰 세로 열)는 그대로
    sub.addEventListener("wheel", e => { if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || sub.scrollWidth <= sub.clientWidth + 1 || sub.scrollHeight > sub.clientHeight + 1) return;
      sub.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : 1); e.preventDefault(); }, { passive: false });
    // ---- 보조 줄(#ebar): 분류 칩(건물 짓기) · 철거 안내 · 보조 버튼(✋ 화면 이동 · ↶ ↷ · 🎯 십자선 · 화면 돌리기 알약). 한 번만 만들고 도구에 따라 보이기만 바꿈
    const ebar = document.getElementById("ebar"), aux = el("div", "eaux");
    const auxBtn = (id, icon, label, tip) => { const b = el("button", "abtn", icon); if (id) b.id = id; b.setAttribute("aria-label", label); b.dataset.tip = tip; aux.appendChild(b); return b; };
    this.buildCat = "all"; this.ecats = el("div", "ecats"); this.ecats.setAttribute("role", "group"); this.ecats.setAttribute("aria-label", "건물 분류");
    this.catBtns = BUILD_CATS.map(([id, label]) => { const b = el("button", "", label); b.dataset.cat = id; b.onclick = () => { this.buildCat = id; this.sub.scrollLeft = this.sub.scrollTop = 0; this.filterBuild(); }; this.ecats.appendChild(b); return b; });
    // 「장식」을 고르면 그 아래(같은 묶음 안 다음 줄)에 작은 갈래 칩: 모두 · 마당 · 바닷가 · 석상 · 축제(hudParts.js DECO_GROUPS)
    this.decoCat = "all"; this.edeco = el("div", "edeco"); this.edeco.setAttribute("role", "group"); this.edeco.setAttribute("aria-label", "장식 갈래"); this.edeco.hidden = true;
    this.decoBtns = DECO_GROUPS.map(([id, label]) => { const b = el("button", "", label); b.dataset.dg = id; b.onclick = () => { this.decoCat = id; this.sub.scrollLeft = this.sub.scrollTop = 0; this.filterBuild(); }; this.edeco.appendChild(b); return b; });
    this.ecats.appendChild(this.edeco);
    this.ehint = el("span", "ehint", "🧹 건물을 누르면 철거할지 한 번 더 물어요");
    // ✋ 화면 이동: 끌어서 칠하는 도구(칠하기·높이·자연)를 쓰는 중에 켜면 드래그로 화면만 옮김(도구는 잠시 멈춤).
    // 짓기·철거·지형지물 옮기기는 끌기가 원래 화면 옮기기(톡 = 고르기)라 ✋를 숨김(showMode)
    this.handBtn = auxBtn("", "✋", "화면 이동", "켜 두는 동안은 끌면 칠하지 않고 화면만 옮겨요. 스페이스를 누른 채 끌거나 두 손가락으로 끌어도 돼요"); this.handBtn.classList.add("hand");
    this.handBtn.onclick = () => tools.setHand(!tools.hand);
    tools.onHand = on => { this.handBtn.classList.toggle("on", on); this.handBtn.setAttribute("aria-pressed", String(on)); };
    const undo = auxBtn("", "↶", "되돌리기", "되돌리기(Ctrl+Z)"), redo = auxBtn("", "↷", "다시하기", "다시하기(Ctrl+Shift+Z)"); undo.onclick = () => tools.undo(); redo.onclick = () => tools.redo();
    undo.disabled = redo.disabled = true; this.undoBtns = [undo, redo];
    this.crossBtn = auxBtn("", "🎯", "십자선", "화면 가운데를 붓으로: 한 손가락으로 화면을 옮기고, 아래 큰 버튼을 누르는 동안 칠해요");
    this.crossBtn.onclick = () => { tools.setCross(!tools.cross); this.crossBtn.classList.toggle("on", tools.cross); this.crossBtn.setAttribute("aria-pressed", String(tools.cross)); };
    this.auxSep = el("i", "vsep"); aux.appendChild(this.auxSep);
    // ▦ 격자: 건설 모드 땅 위 칸 경계선 켜기·끄기(G). 처음엔 켜짐, 고른 것은 기억(main.js가 gridOn을 읽어 땅 셰이더 세기만 바꿈)
    this.gridOn = readGridPref(k => localStorage.getItem(k));
    this.gridBtn = auxBtn("gridBtn", "▦", "격자 보기", "칸 경계 격자선 켜기·끄기"); this.gridBtn.classList.add("grid");
    // 세로 폰: 보조 줄에 44px 칸 일곱 개(✋ ↶ ↷ 🎯 ▦ + 화면 돌리기 두 칸)가 안 들어가(320px에서 ✋가 잘림) 같은 단추를 위 칩 줄(지도 옆)에 둠 — 어느 쪽이 보일지는 CSS(data-form)
    this.gridChip = el("button", "", "▦"); this.gridChip.id = "gridChip"; this.gridChip.setAttribute("aria-label", "격자 보기"); this.gridChip.dataset.tip = "칸 경계 격자선 켜기·끄기 (G)"; this.gridChip.hidden = true;
    document.getElementById("mapBtn")?.before(this.gridChip);
    const gridSync = () => { for (const b of [this.gridBtn, this.gridChip]) { b.classList.toggle("on", this.gridOn); b.setAttribute("aria-pressed", String(this.gridOn)); } };
    this.gridBtn.onclick = this.gridChip.onclick = () => { this.gridOn = !this.gridOn; gridSync(); saveGridPref((k, v) => localStorage.setItem(k, v), this.gridOn); };
    gridSync();
    // 화면 돌리기 알약(카메라): [왼쪽 | 나침반 | 오른쪽] 한 덩어리. 땅 위로 도는 화살표 + 빨간 끝이 북쪽인 나침반 — 건물 돌리기(주황 고리, 확인 카드)와 모양·색이 다름.
    //  둘러보기는 아래 🔨·📱 줄 가운데(#turnBox), 건설 모드는 보조 줄 오른쪽 끝(#viewPill). 둘 다 가까운 비스듬히일 때만(자유 회전이면 숨김: 끌기·두 손가락으로 돌림). 같은 onViewTurn(Z · X)
    const camPill = (pillId, [lId, rId], half) => {
      const g = el("div", "camPill"); g.id = pillId; g.hidden = true; g.setAttribute("role", "group"); g.setAttribute("aria-label", "화면 돌리기");
      const mk = (id, dir, side) => { const b = el("button", half); b.id = id; b.dataset.dir = dir; b.innerHTML = camTurnSvg(dir); b.setAttribute("aria-label", `화면을 ${side}으로 90° 돌리기`);
        b.dataset.tip = `화면을 ${side}으로 90° 돌려요. 두 손가락으로 비틀어도 돼요`; b.onclick = () => { this.turnFx(dir); this.onViewTurn?.(dir); }; return b; };
      const c = el("span", "cpCompass"); c.setAttribute("role", "img"); c.setAttribute("aria-label", northLabel(0)); c.dataset.tip = "나침반: 빨간 끝이 북쪽, 지도의 위쪽이에요"; c.innerHTML = compassSvg();
      g.append(mk(lId, -1, "왼쪽"), c, mk(rId, 1, "오른쪽")); return g;
    };
    this.viewPill = camPill("viewPill", ["viewL", "viewR"], "abtn cpHalf"); aux.appendChild(this.viewPill);
    this.turnBox = camPill("turnBox", ["turnL", "turnR"], "cpHalf"); document.body.appendChild(this.turnBox); this.camMode = "near";
    this.camPills = [this.viewPill, this.turnBox]; this.compasses = this.camPills.map(g => g.querySelector(".cpCompass"));
    document.getElementById("segCam")?.addEventListener("click", e => { const b = e.target.closest?.("button[data-v]"); if (b) this.setCamMode(this.onCamMode?.(b.dataset.v) ?? b.dataset.v); });
    ebar.append(this.ecats, this.ehint, aux);
    tools.onMode = (m, arg) => this.showMode(m, arg);
    // 건물 자리를 정하면 🔨 건설 / 돌리기 / ✕ 취소 막대(지을 수 없는 자리면 건설 버튼 꺼짐)
    const cf = document.getElementById("confirm"), cfBuild = document.getElementById("cfBuild");
    tools.onPlan = (on, ok, plan) => {
      const live = !cf.hidden && on; cf.hidden = !on; cfBuild.disabled = !ok;        // 자리: CSS(--dock-b, 세로 폰은 아래 도구 막대 바로 위)
      this.planNow = on ? plan || null : null; this.drawPlan();                      // 설계비·금고·재료 요약(금고가 바뀌면 update가 다시 셈)
      if (rotChanged(live, this.rotSeen, tools.rot)) this.rotFx(); this.rotSeen = tools.rot;   // 단추 · R 키로 돌렸으면 고리가 한 번 휙
      queueMicrotask(() => this.placeConfirm());                                    // 고스트를 다 옮긴 뒤(refresh가 끝난 뒤) 카드 자리를 봄
    };
    // 못 짓는 자리를 눌렀는데 옆에도 빈 자리가 없음: 까닭을 주황 알림으로 + 확인 카드를 한 번 흔듦(그냥 날아가지 않게 · 편의성 점검 4번)
    tools.onBadSpot = why => { this.sfx?.no?.(); this.status(`🚫 ${why || "여기는 지을 수 없어요"} · 초록 고스트가 되는 자리를 눌러요`, { kind: "warn" }); cf.classList.remove("shake"); void cf.offsetWidth; cf.classList.add("shake"); clearTimeout(this.shakeT); this.shakeT = setTimeout(() => cf.classList.remove("shake"), 500); };
    cfBuild.onclick = () => tools.confirmBuild();
    const cfInfo = document.getElementById("cfInfo");                                // 휴대폰: 둘째 줄(재료·짓는 이)은 한 줄로 줄여 두고 누르면 펼침
    cfInfo.onclick = () => { const open = cfInfo.dataset.open !== "1"; cfInfo.dataset.open = open ? "1" : "0"; cfInfo.setAttribute("aria-expanded", String(open)); };
    cfInfo.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cfInfo.onclick(); } };
    // 건물 돌리기: 주황 고리 + 작은 집. 누를 때마다(R 키도) 시계 방향 90°, 고리가 한 번 휙 돎(rotFx)
    this.cfRot = document.getElementById("cfRot"); this.cfRot.classList.add("rotObj"); this.cfRot.innerHTML = `${objTurnSvg()}<span class="rl">돌리기</span>`;
    this.cfRot.setAttribute("aria-label", "건물 방향 돌리기"); this.cfRot.dataset.tip = "건물을 시계 방향으로 90° 돌려요"; this.cfRot.onclick = () => tools.rotate();
    document.getElementById("cfCancel").onclick = () => tools.clearPlan();
    tools.onBrush = n => this.brushBtns?.forEach(b => b.classList.toggle("on", +b.dataset.brush === n));
    this.instantBuild = false;
    this.summonBtn = document.getElementById("summon"); this.summonBtn.onclick = () => this.onSummon?.();
    document.getElementById("summonMid").onclick = e => { const go = e.target.closest("[data-act]"); if (!go) return;   // 🏗️ 자이언트의 집 지으러 가기 → 폰을 닫고 건설 모드(그 건물을 고른 채)
      this.closePhone(); this.tools.setMode("build", go.dataset.act); };
    document.getElementById("dexBtn").onclick = () => this.showDex(true);
    // ⚡ 바로 완공(시험용): 설정 → 게임 → 🛠️ 개발자 안에
    const ib = document.getElementById("instantBtn"), ibDraw = () => { ib.textContent = `⚡ 바로 완공: ${this.instantBuild ? "켬" : "끔"}`; ib.classList.toggle("on", this.instantBuild); ib.setAttribute("aria-pressed", String(this.instantBuild)); };
    ib.onclick = () => { this.instantBuild = !this.instantBuild; ibDraw(); this.onInstant?.(this.instantBuild); }; this.drawInstant = ibDraw;
    // 그래픽 설정 5단계(설정 앱): 누르면 바로 바뀜
    this.qBox = document.getElementById("quality");
    for (const k of ORDER) { const b = el("button", "", QUALITY[k].name); b.dataset.q = k; b.dataset.tip = QUALITY_NOTE[k]; b.onclick = () => this.setQuality(this.onQuality?.(k)); this.qBox.appendChild(b); }
    this.info = document.getElementById("info");
    this.tugBtn = document.getElementById("tugBtn"); this.tugBtn.onclick = () => this.onTug?.();   // 찌 당기기(따라가는 갈매미에게 입질이 왔을 때만 보임)
    // 선물·쓰다듬기: 버튼은 카드의 행동 줄에(뼈대를 한 번만 만드니 누르는 중에 사라지지 않음), 선물 고르는 판만 카드 위에 뜸
    this.bondBar = document.getElementById("bondBar"); this.giftPick = document.getElementById("giftPick"); this.giftBtn = document.getElementById("giftBtn"); this.petBtn = document.getElementById("petBtn");
    this.giftBtn.onclick = () => { this.giftPick.hidden = !this.giftPick.hidden; if (!this.giftPick.hidden) { this.drawGifts(); this.placeGift(); this.coach?.moment("gift"); } this.showBond(this.follow); };
    this.petBtn.onclick = () => { if (!this.follow) return; this.onPet?.(this.follow); this.showBond(this.follow); };   // 쉬는 동그라미는 바로 고침(글자판은 1초에 5번만 그림) · 쉬는 동안 눌러도 안내 한 줄(aria-disabled, 꺼 두지 않음)
    this.petRing = this.petBtn.querySelector(".pet-ring"); this.petText = this.petBtn.querySelector(".pet-t");
    this.petRing?.addEventListener("animationend", () => this.petBtn.classList.remove("pop"));
    this.buildInfoCard();
    this.giftPick.onclick = e => { const b = e.target.closest?.("[data-gift]"), u = this.follow; if (!b || !u) return; this.onGift?.(u, b.dataset.gift); this.drawGifts(); };
    const zb = document.getElementById("zones"); zb.onclick = () => { zb.classList.toggle("off"); const on = !zb.classList.contains("off"); zb.setAttribute("aria-pressed", String(on)); this.onZones?.(on); };
    document.getElementById("save").onclick = () => { onSave(); this.closePhone(); };
    // 불러오기는 보통 확인, 새 섬은 위험 확인(지금 섬이 사라짐). 취소하면 갈매폰은 그대로
    document.getElementById("load").onclick = async () => {
      if (this.hasSave?.() !== false && !await this.confirm({ title: "📂 마지막 저장을 불러올까요?", body: `${this.savedLabel?.() || ""}. 그 뒤에 바뀐 것은 돌아가요. 섬은 1분마다 저절로 저장돼요.`, ok: "불러오기" })) return;
      onLoad(); this.closePhone(); };
    document.getElementById("reset").onclick = async () => {
      if (!await this.confirm({ title: "🏝️ 새 섬을 만들까요?", body: "지금 섬과 갈매미들은 사라져요. 되돌릴 수 없어요.", ok: "새 섬 만들기", danger: true })) return;
      onReset(); this.closePhone(); };
    this.list = document.getElementById("units"); this.stats = document.getElementById("stats"); this.msg = document.getElementById("msg");
    this.buildGullDetail();                                                         // 📞 전화의 연락처: 목록 줄 · 카드 「자세히 ›」 → 그 갈매미 상세
    this.wireCall();                                                                // 개편 R2: 📞 섬 위 작은 수신 띠(받기 · 나중에)
    this.wireApps();                                                                // 개편 R1: 📞 전화 나눔 · 💬 메시지 대화방 · 🎒 배낭 · 곧 열리는 앱 · ⚙️ 설정의 저장과 도움말
    // 알림: 버튼 안내(바로 바꿈) + 차례로 보여 주는 알림(최대 3개 대기) · 지난 알림 30개(이번에 켠 동안만, 저장 안 함)
    this.toastQ = []; this.toastCur = null; this.noteLog = [];
    // 🔔 지난 알림: 메시지 목록 머리 단추는 걷어 냄(폰 위 상태 막대의 종 단추 psBell이 같은 곳을 엶, ui/phoneShell.js)
    // 알림 눌러 그곳으로(편의성 점검 5번): 토스트 · 지난 알림 줄 → 그 갈매미 따라가기 / 그 건물로 + 카드
    this.msg.addEventListener("click", () => { const it = this.toastCur; if (!(it?.at || it?.act || it?.who) || this.msg.dataset.go == null) return; this.toastEnd(); if (it.act) it.act.run(); else if (it.who) this.openThread(it.who.room); else this.gotoAt(it.at); });   // 💬 얼굴 띠(개편 R2): 누르면 그 대화방   // act: 누르면 할 일(짓기 「↶ 되돌리기」 · 편의성 점검 8번)
    { const lb = document.getElementById("logBody"), go = e => { const li = e.target.closest?.("li[data-at]"); if (!li) return false; this.closePhone(); this.gotoAt(atParse(li.dataset.at)); return true; };
      lb.addEventListener("click", go); lb.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && go(e)) e.preventDefault(); }); }
    // 소원 줄 → 그 갈매미 따라가기 · 「🔨 지으러 가기」 → 그 건물을 고른 채 건설 모드(편의성 점검 6번)
    { const wb = document.getElementById("wishBody"), go = e => {
        const bt = e.target.closest?.("[data-wbuild]"); if (bt) { this.closePhone(); this.tools.setMode("build", bt.dataset.wbuild); return true; }
        const li = e.target.closest?.("li[data-wu]"); if (!li) return false; const u = this.world.units.find(o => String(o.unitId) === li.dataset.wu); if (!u) return false;
        this.closePhone(); if (this.tools.mode !== "view") this.tools.setMode("view"); this.onUnitFollow?.(u); return true; };
      wb.addEventListener("click", go); wb.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("li[data-wu]") && go(e)) e.preventDefault(); }); }
    // 🎯 지금 할 일 하나(개편 R3): 가기(건설 모드 · 그 갈매미 · 앱) · 그 갈매미와 대화(💬 대화방)
    document.getElementById("nowBody").addEventListener("click", e => {
      const b = e.target.closest?.("[data-nbuild]"); if (b) { this.closePhone(); this.tools.setMode("build", b.dataset.nbuild || null); return; }
      const t = e.target.closest?.("[data-nthread]"); if (t) { this.openThread(t.dataset.nthread); return; }
      const g = e.target.closest?.("[data-ngo]"); if (g) { const at = atParse(g.dataset.ngo); if (!at) return; if (at.app === "phone") { this.phoneTab = "contacts"; this.gullSel = null; } if (!at.app) this.closePhone(); this.gotoAt(at); } });
    // 🔎 건물 찾기(마을 앱): 줄 → 그 건물로 + 카드(편의성 점검 7번)
    // 🗝️ 비밀 수첩: [고치기] · [고치러 가기]/[등대 보기](그곳으로, 가로등이면 건설 모드) · 보름의 답장 다시 읽기
    document.getElementById("storyBody").addEventListener("click", e => {
      const fix = e.target.closest?.("[data-restore]"); if (fix) { this.onStoryRestore?.(+fix.dataset.restore); this.storyHtmlNow = null; this.drawStory(); return; }
      const go = e.target.closest?.("[data-sgo]"); if (go) { this.closePhone(); this.onStoryGo?.(go.dataset.sgo, go.dataset.sbuild || null); return; }
      if (e.target.closest?.("[data-sletter]")) { this.closePhone(); this.showStoryLetter(); } });
    document.getElementById("townBody").addEventListener("click", e => { const bt = e.target.closest?.("[data-goto]"); if (!bt) return;
      const b = [...this.world.buildings.values()].find(x => String(x.id) === bt.dataset.goto); if (!b) return; this.closePhone(); this.gotoAt({ b: b.id }); });
    // ⚙️ 설정 맨 위 빠른 설정: 🔊 소리 · ⏩ 배속(유료판일 때만) · 💾 지금 저장 · 🏝️ 전체 보기(예전 ☰ 제어 센터)
    this.qSound = document.getElementById("qSound"); this.qSpeed = document.getElementById("qSpeed");
    this.qSound.onclick = () => { this.sfx?.setOn(!this.sfx.on); this.drawQuick(); this.soundLabel?.(); };
    this.qSpeed.onclick = () => { this.onSpeed?.("next"); this.drawQuick(); };
    document.querySelector("#pageSettings .qset").addEventListener("click", e => { const q = e.target.closest?.("[data-quick]")?.dataset.quick;
      if (q === "save") document.getElementById("save").click(); else if (q === "overview") { this.closePhone(); this.onOverview?.(); } });
    document.getElementById("coachAgain").onclick = () => { this.closePhone(); this.coach.start({ force: true }); };   // 도움말: 처음 안내 다시 보기
    // ---- 갈매폰: 📱 → 홈(맨 아래 독 4개 + 묶음 셋), 같은 시트에 도감
    this.phone = document.getElementById("phone"); this.phoneBtn = document.getElementById("phoneBtn");
    this.phoneBtn.onclick = () => this.openPhone();
    document.getElementById("phoneClose").onclick = () => this.closePhone();
    document.getElementById("phoneBack").onclick = () => (this.shell ? this.shell.goBack() : this.phoneBackStep());   // 돌아온 화면이 왼쪽에서 들어옴(phoneShell)
    // 바깥(어두운 곳) 누르기 = 닫기. 누름과 뗌이 모두 바깥일 때 click에서 닫음 → 뗄 때 생기는 click이 뒤의 칩·버튼으로 새지 않음
    this.phone.addEventListener("pointerdown", e => { this.scrimDown = e.target === this.phone; });
    this.phone.addEventListener("click", e => { if (e.target === this.phone && this.scrimDown) this.closePhone(); this.scrimDown = false; });
    this.sbody = this.phone.querySelector(".sbody");
    this.shell = new PhoneShell(this);                                               // 폰 개편 #46: 상태 막대·배경·위젯·배지·머리 막대·홈 막대·끌어 닫기(ui/phoneShell.js)
    for (const b of document.querySelectorAll(".apps button")) b.onclick = () => {
      const app = b.dataset.app;
      if (app === "build") { this.closePhone(); tools.setMode("build", this.lastBuild || "house"); return; }   // 홈에선 숨김(편집 버튼과 같음) · 손잡이는 남김
      this.openApp(app);
    };
    this.appBtns = Object.fromEntries([...document.querySelectorAll(".apps button")].map(b => [b.dataset.app, b]));
    // ☰ 메뉴 단추 = ⚙️ 설정(‹ 뒤로 · Esc는 폰을 닫음)
    document.getElementById("menuBtn").onclick = () => this.openSettings();
    this.watchSizes();
    // 설정 갈래 탭 + 고르기 칸(누른 값으로 바로: main.js 콜백에 목표 값을 넘김)
    this.setTab = "screen";
    for (const t of document.querySelectorAll(".stabs [data-stab]")) t.onclick = () => this.showSetTab(t.dataset.stab);
    for (const g of document.querySelectorAll(".seg[data-set]")) g.onclick = e => { const b = e.target.closest?.("button[data-v]"); if (b) this.pickSetting(g.dataset.set, b.dataset.v); };
    // 배지: 처음 본 값을 기준으로(불러온 직후엔 점이 없음)
    this.seen = null;
    // 🧭 위 네비 카드(개편 R3, ui/topNav.js): 1줄 섬 이름·날·별 · 2줄 네 칸(시각과 날씨 · 금고 · 물가 · 주민) · 3줄 지금 할 일 하나
    //  예전 ⏩ 시간 칩의 배속은 F 키와 설정의 빠른 설정으로, 🪙 마을 돈 칩은 은행 앱으로, 배고픔 띠는 🐦 칸 낱말로 옮김
    this.chipPop = document.getElementById("chipPop"); this.chipTime = document.getElementById("chipTime"); this.chipPrice = document.getElementById("chipPrice");
    this.chipTime.onclick = () => this.onWeatherInfo?.();                           // ☀️ 칸: 계절·날씨·기온 한 줄
    this.chipVault = document.getElementById("chipVault");
    this.chipParts = { vv: this.chipVault.querySelector(".vv"), vt: this.chipVault.querySelector(".vt"), tv: this.chipTime.querySelector(".tn-v"), ts: this.chipTime.querySelector(".tn-s"),
      pv: this.chipPrice.querySelector(".tn-v"), ps: this.chipPrice.querySelector(".tn-s"), uv: this.chipPop.querySelector(".tn-v"), us: this.chipPop.querySelector(".tn-s"),
      name: document.getElementById("tnName"), day: document.getElementById("tnDay") };
    document.getElementById("chipRank").onclick = () => { this.openPhone(); this.openApp("town"); };
    this.chipVault.onclick = () => { this.bankTab = "vault"; this.openPhone(); this.openApp("bank"); };       // 금고 → 🏦 은행(금고 탭)
    this.chipPrice.onclick = () => { this.bankTab = VIEW.adv ? "mon" : "vault"; this.openPhone(); this.openApp("bank"); };   // 물가 → 🏦 은행(자세히 보기면 중앙은행 탭)
    this.chipPop.onclick = () => { if (this.hungry) { this.onUnitFollow?.(this.hungry); this.status(`😣 ${josa(this.hungry.name, "이", "가")} 배고파요. 시장을 지으면 배불러요`, { kind: "warn" }); return; } this.phoneTab = "contacts"; this.gullSel = null; this.openPhone(); this.openApp("phone"); };   // 배고프면 가장 배고픈 갈매미로, 아니면 📞 연락처
    this.bankTab = "vault"; this.printStep = 100; this.bankUI = new BankPhone(this); document.getElementById("bankBody").addEventListener("click", e => this.bankClick(e));   // 은행 앱 탭(🏦 금고 | 🏛️ 중앙은행) · 중앙은행 단추(칸을 다시 그려도 그대로)   // 마을 돈 → 은행 앱의 「마을에 도는 돈」 접기를 펼친 채로(2단계가 열쇠 bank.town을 씀)
    // 자세히 보기 접기(details.more): 펼침을 이번 실행 동안 기억(저장 안 함) → 앱이 5Hz로 다시 그려도 펼친 채. toggle은 거품이 안 올라와서 잡는 단계(capture)에서 들음
    this.moreOpen = new Map();
    { const hx = document.querySelector("#houseCard .hcx"); hx.addEventListener("click", e => this.bldCardClick(e));   // 건물 카드 안 단추(칸을 다시 그려도 그대로)
      hx.addEventListener("submit", e => { const f = e.target.closest?.("form[data-form=island]"); if (!f) return; e.preventDefault();   // 🪧 섬 이름 바꾸기(부두 카드)
        const r = this.world.renameIsland(f.querySelector("input")?.value); if (!r.ok) { cardPut(f.querySelector(".bc-why"), r.reason); return; }
        this.islandRen = false; this.syncGuestCard(); this.status(`🪧 부두 간판에 「${r.name}」 이름을 걸었어요`, { kind: "good", now: true }); });
      // 누르는 동안(+ 뗀 뒤 0.3초)은 칸을 다시 그리지 않음: 누름과 뗌 사이에 단추·접기 줄이 바뀌면 그 누름이 사라짐(환자 남은 시간은 1초마다 바뀜)
      // 뗌은 문서 전체에서 들음: 마우스를 누른 채 카드 밖으로 끌고 가 떼도 칸이 멈춘 채로 남지 않게
      hx.addEventListener("pointerdown", () => { this.cardPress = Infinity; }); for (const ev of ["pointerup", "pointercancel"]) document.addEventListener(ev, () => { if (this.cardPress === Infinity) this.cardPress = performance.now() + 300; }, true); }
    document.addEventListener("toggle", e => { const d = e.target; if (d instanceof HTMLDetailsElement && d.classList.contains("more") && d.dataset.more) this.moreOpen.set(d.dataset.more, d.open); }, true);
    this.goalBtn = document.getElementById("goalLine"); this.goalBtn.onclick = () => this.goalClick();   // 🎯 지금 할 일 하나(카드 3줄) → 할 일 앱 맨 위 같은 카드 · 기다림 대신 「다음 한 가지」를 보이는 중이면 그곳으로
    this.seasonBtn = document.getElementById("seasonMode");                       // 이제 라벨(고르기는 옆 #segSeason)
    addEventListener("resize", () => this.setForm());
    this.setWorld(world); this.showMode("view");
  }
  /** 자세히 보기 접기 HTML(hudParts.moreBox + 기억한 펼침). opts.open = 처음 한 번의 기본값 */
  more(key, title, html, opts = {}) { return moreBox(key, title, html, { ...opts, open: this.moreOpen.get(key) ?? !!opts.open }); }
  /** 금고 칩을 한 번 흔들기(금고 얼마 안 남음·바닥·다시 참 이벤트) */
  bumpVault() { const c = this.chipVault; c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump"); clearTimeout(this.bumpT); this.bumpT = setTimeout(() => c.classList.remove("bump"), 900); }
  /** 도구 막대 버튼 하나: 아이콘 + 이름(휴대폰은 짧은 이름). 읽어 주기는 언제나 원래 이름 */
  toolBtn(cls, icon, label, short) {
    const b = el("button", (cls ? cls + " " : "") + "tbtn"); b.append(el("span", "ti", icon), el("span", "tl", label), el("span", "ts", short)); b.setAttribute("aria-label", label); return b;
  }
  /** 화면 모양을 정해 html[data-form]에 적음(창 크기가 바뀔 때만) */
  setForm() {
    const root = document.documentElement, auto = uiAutoScale(), k = auto * (this.uiScale || 100) / 100;
    if (this.uiAuto !== auto) { this.uiAuto = auto; if (auto === 1) root.style.removeProperty("--ui-auto"); else root.style.setProperty("--ui-auto", String(auto)); }
    const f = hudFormNow(k); this.form = f; this.phoneForm = f === "portrait" || f === "landscape";
    if (root.dataset.form !== f) root.dataset.form = f;
    root.toggleAttribute("data-narrow", f === "medium" ? innerWidth / k < 1100 : f === "wide" && innerWidth / k < 1240);   // 도구 탭과 보조 줄이 한 줄에 다 안 들어가는 창: 중간 화면은 보조 줄을 탭 위 한 줄로, 넓은 화면 앞쪽은 탭을 짧은 이름으로(키 힌트까지 보이면 ✋ ↶ ↷와 화면 돌리기 알약이 탭을 덮던 것 — 1920 화면 반쪽 창 960px 등)
    root.toggleAttribute("data-short", !this.phoneForm && innerHeight / k < 1000);  // 키가 아주 크지 않은 태블릿·PC 창은 건물 갤러리를 한 줄로(건설 판이 화면 높이의 4분의 1을 넘지 않게)
    root.toggleAttribute("data-tight", f === "portrait" && innerWidth / k < 380);   // 좁은 세로 폰(360폭, 또는 390폭을 크게 한 화면): 도구 막대는 아이콘만(CSS)
    root.toggleAttribute("data-chipfit", f === "portrait" && innerWidth / k <= 320); // 위쪽 칩이 한 줄에 안 들어가는 세로 폰(320폭, 360폭 115%부터, 390폭 130%): 칩 글자를 한 단계 낮춤(CSS) — 칩이 두 줄이 되어 🏝️ 전체 보기가 펼친 카드를 덮던 것
  }
  // ---- 화면 맞춤 설정(글자·버튼 크기 · 키 힌트 · 왼손 배치 · 움직임 줄이기 · 진동)
  /** 저장해 둔 값을 읽어 바로 적용(첫 화면이 그려지기 전) */
  initUiPrefs() {
    this.uiScale = 100; this.uiPrefs = { ...UI_PREFS_DEFAULT };
    try { const v = localStorage.getItem(UI_SCALE_KEY); if (v !== null) this.uiScale = uiScaleClamp(v); } catch { /* 저장을 못 쓰는 곳: 기본값으로 */ }
    try { const j = JSON.parse(localStorage.getItem(UI_PREFS_KEY) || "null"); if (j && typeof j === "object") for (const k of Object.keys(UI_PREFS_DEFAULT)) if (typeof j[k] === "string") this.uiPrefs[k] = j[k]; } catch { /* 무시 */ }
    this.applyUiPrefs();
    const $ = id => document.getElementById(id), range = $("uiScale");
    range.max = String(uiScaleMax());
    // 막대는 손을 뗐을 때 적용(끄는 동안 화면이 커지면 막대가 손가락 밑에서 달아남) · －/＋는 5%씩 바로
    range.oninput = () => { $("uiScaleLab").textContent = `크기: ${range.value}%`; };
    range.onchange = () => this.setUiScale(range.value);
    $("uiScaleDown").onclick = () => this.setUiScale(this.uiScale - 5);
    $("uiScaleUp").onclick = () => this.setUiScale(this.uiScale + 5);
    $("uiScaleReset").onclick = () => this.setUiScale(100);
    $("segKeyhint").onclick = e => { const b = e.target.closest?.("button[data-v]"); if (b) this.setUiPref("keyhint", b.dataset.v); };
    $("segTags").onclick = e => { const b = e.target.closest?.("button[data-v]"); if (b) this.setUiPref("tags", tagMode(b.dataset.v)); };
    $("motionBtn").onclick = () => this.setUiPref("motion", document.documentElement.dataset.motion === "reduce" ? "full" : "reduce");
    $("leftHand").onclick = () => this.setUiPref("hand", this.uiPrefs.hand === "left" ? "right" : "left");
    $("vibeBtn").onclick = () => { this.setUiPref("vibe", this.uiPrefs.vibe === "off" ? "on" : "off"); if (this.uiPrefs.vibe === "on") juHaptic("tap", { force: true, legacy: 12 }); };   // 켤 때 한 번 맛보기
    $("segJuice").onclick = e => { const b = e.target.closest?.("button[data-v]"); if (b) this.setUiPref("juice", b.dataset.v); };
    $("advBtn").onclick = () => this.setUiPref("adv", this.uiPrefs.adv === "on" ? "off" : "on");
    $("vibeBtn").hidden = typeof navigator.vibrate !== "function";                 // 진동이 없는 기기(아이폰 등)에선 칸을 숨김
    try { matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => this.applyUiPrefs()); } catch { /* 옛 브라우저 */ }
    this.drawUiPrefs();
  }
  /** 글자·버튼 크기(%)를 바꾸고 이 기기에 기억 */
  setUiScale(v) {
    this.uiScale = uiScaleClamp(v);
    try { localStorage.setItem(UI_SCALE_KEY, String(this.uiScale)); } catch { /* 무시 */ }
    this.applyUiPrefs(); this.drawUiPrefs();
  }
  setUiPref(key, v) {
    this.uiPrefs[key] = v;
    try { localStorage.setItem(UI_PREFS_KEY, JSON.stringify(this.uiPrefs)); } catch { /* 무시 */ }
    this.applyUiPrefs(); this.drawUiPrefs();
  }
  /** 설정 값을 html에 적음: --ui-user(배율) · data-keyhint · data-hand · data-motion · data-vibe. CSS와 tools.js(진동)·viewCam.js(화면 돌리기)가 봄 */
  applyUiPrefs() {
    const root = document.documentElement, p = this.uiPrefs, k = String(this.uiScale / 100);
    if (this.uiScale === 100) root.style.removeProperty("--ui-user"); else if (root.style.getPropertyValue("--ui-user") !== k) root.style.setProperty("--ui-user", k);
    let calm = false; try { calm = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { /* 무시 */ }
    const set = (name, v) => { if (root.dataset[name] !== v) root.dataset[name] = v; };
    set("keyhint", ["on", "off"].includes(p.keyhint) ? p.keyhint : "auto"); set("hand", p.hand === "left" ? "left" : "right");
    set("motion", p.motion === "reduce" || (p.motion !== "full" && calm) ? "reduce" : "full"); set("vibe", p.vibe === "off" ? "off" : "on");
    set("juice", p.juice === "off" || p.juice === "strong" ? p.juice : "normal");   // 효과: 끄기·보통·강하게(render/juice.js가 보고 맞춤)
    const adv = p.adv === "on"; set("adv", adv ? "on" : "off");
    if (VIEW.adv !== adv) { setAdv(adv); this.advChanged(); }                     // 앱 칸·은행·카드를 새 보기로 다시 그림
    this.setForm();
  }
  /** 설정 화면의 칸을 지금 값에 맞춤 */
  drawUiPrefs() {
    const $ = id => document.getElementById(id), root = document.documentElement, max = uiScaleMax();
    $("uiScale").max = String(max); $("uiScale").value = String(this.uiScale); $("uiScaleLab").textContent = `크기: ${this.uiScale}%`;
    $("uiScaleDown").disabled = this.uiScale <= UI_SCALE_RANGE[0]; $("uiScaleUp").disabled = this.uiScale >= max; $("uiScaleReset").disabled = this.uiScale === 100;
    $("uiScaleNote").textContent = `75%~${max}%. 이 기기에만 기억하고, 섬 저장과는 따로예요.${this.uiAuto > 1 ? ` 큰 화면이라 기본 크기를 ${Math.round(this.uiAuto * 100)}%로 맞춰 뒀어요.` : ""}`;
    for (const b of $("segKeyhint").children) { const on = b.dataset.v === root.dataset.keyhint; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }
    for (const b of $("segTags").children) { const on = b.dataset.v === tagMode(this.uiPrefs.tags); b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }
    for (const b of $("segJuice").children) { const on = b.dataset.v === root.dataset.juice; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }
    const sw = (id, on) => { const b = $(id); b.classList.toggle("off", !on); b.setAttribute("aria-pressed", String(on)); };
    sw("motionBtn", root.dataset.motion === "reduce"); sw("leftHand", root.dataset.hand === "left"); sw("vibeBtn", root.dataset.vibe !== "off"); sw("advBtn", root.dataset.adv === "on");
  }
  /** 🔧 자세히 보기를 켜고 끔: 그려 둔 칸을 버리고 다시(은행 탭은 금고로 · 앱 칸은 새로 셈) */
  advChanged() {
    if (!VIEW.adv) this.bankTab = "vault";
    this.bankHtmlNow = this.townHtmlNow = this.marketHtmlNow = this.wishHtmlNow = this.newsKey = this.infoMoreHtml = null; this.appsKey = null;
    if (this.world && this.phone) { this.drawApps(); if (!this.phone.hidden) this.refreshApp(); this.drawMoneyChips?.(); }
  }
  /** 화면 돌리기 알약: 둘러보기는 #turnBox, 건설 모드는 보조 줄의 #viewPill — 둘 다 가까운 비스듬히일 때만. 안의 단추도 hidden(키 Z · X는 보이는 단추만 누름) */
  showCamPills(mode) {
    const near = this.camMode === "near", vis = (g, on) => { g.hidden = !on; for (const b of g.querySelectorAll("button")) b.hidden = !on; };
    vis(this.viewPill, near && mode !== "view"); vis(this.turnBox, near && mode === "view");
  }
  /** 화면을 돌릴 때 잠깐: 누른 쪽 화살표가 그 방향으로 살짝 돎(단추 · Z X · 두 손가락 비틀기). 움직임 줄이기면 CSS가 끔 */
  turnFx(dir) {
    for (const g of this.camPills) { const b = g.querySelector(`button[data-dir="${dir > 0 ? 1 : -1}"]`); if (!b) continue; b.classList.remove("spin"); void b.offsetWidth; b.classList.add("spin"); }
    clearTimeout(this.spinT); this.spinT = setTimeout(() => { for (const g of this.camPills) for (const b of g.querySelectorAll(".spin")) b.classList.remove("spin"); }, 450);
  }
  /** 매 프레임(main.js): 카메라 방위 → 나침반 바늘(--hd) · 읽어 주기. 거의 그대로면 아무것도 안 함(돌아가는 동안만 DOM을 고침) */
  setHeading(yaw) {
    const d = northDeg(yaw); if (this.hdNow != null && Math.abs(d - this.hdNow) < 0.3) return; this.hdNow = d;
    for (const g of this.camPills) g.style.setProperty("--hd", `${d.toFixed(1)}deg`);
    const lab = northLabel(yaw); if (lab !== this.hdLab) { this.hdLab = lab; for (const c of this.compasses) c.setAttribute("aria-label", lab); }
  }
  /** 건물을 돌렸을 때 잠깐: 확인 카드 돌리기 단추의 고리가 시계 방향으로 한 번 휙(움직임 줄이기면 CSS가 끔) */
  rotFx() {
    const b = this.cfRot; b.classList.remove("spin"); void b.offsetWidth; b.classList.add("spin");
    clearTimeout(this.rotT); this.rotT = setTimeout(() => b.classList.remove("spin"), 450);
  }
  /** 평소 시점(가까운 비스듬히 near · 자유 회전 free): 설정 칸의 ✓ · 화면 돌리기 알약 보이기 · html[data-cam] */
  setCamMode(m) {
    this.camMode = m === "free" ? "free" : "near"; document.documentElement.dataset.cam = this.camMode;
    this.showCamPills(this.tools.mode);
    const seg = document.getElementById("segCam"); if (seg) for (const b of seg.children) { const on = b.dataset.v === this.camMode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }
  }
  /** 섬에서 건물을 눌렀을 때 작은 카드(저절로 닫히지 않음: ✕ · 빈 땅 누르기 · 도구 바꾸기 · 갈매미 따라가기).
   *  다 지은 집은 예전 집 카드 그대로(🛋️ 들어가 꾸미기). 공사장·밭·의원·잡화점은 아래 칸(.hcx)에 핵심 요약 + 자세히 보기(bldView.js) — 5Hz로 바뀐 칸만 다시 그림.
   *  b·span.dim·.go·.hx 구조는 그대로(noPower가 span 뒤에 「전기 없음」 까닭을 덧붙이고, powerRange가 풍차 카드로 씀). 카드 종류가 없는 건물이면 닫음 */
  houseCard(b) {
    const c = document.getElementById("houseCard"), x = c.querySelector(".hcx"), w = this.world, kind = b ? bldKindOf(b, w) : null;
    this.cardB = kind ? b : null; this.cardKind = kind; this.cardParts = []; this.cardGuest = null;
    x.textContent = ""; if (!x.hidden) x.hidden = true; this.moveBtnFor(kind ? b : null);
    if (kind === "clinic") mountUpgrade(c, this, w, b, x); else hideUpgrade(c);   // 병원: 종합병원 업그레이드 단추(ui/upgradeView.js) · 다른 카드엔 남지 않게
    if (!kind) { delete c.dataset.kind; c.hidden = true; return; }
    c.dataset.kind = kind; c.setAttribute("aria-label", BUILDINGS[b.defId].name);
    const go = c.querySelector(".go"); go.hidden = kind !== "house"; c.querySelector(".hx").onclick = () => { c.hidden = true; };
    if (kind === "house") {
      c.querySelector("b").textContent = `🏠 ${BUILDINGS[b.defId].name}`; c.querySelector("span").textContent = `${residentsText(b, w.units)}, 🛋️ 아늑함 ${Fu.comfort(b)}`;   // 2층집은 「주민 2/2, 주인 A, 같이 사는 B」(homes.js)
      go.onclick = () => { c.hidden = true; this.onDecorate?.(b); this.coach?.moment("room"); };
      const fg = furniGuideHtml(w, b); if (fg) { x.innerHTML = fg; x.hidden = false; }   // 놓을 가구가 없으면: 안내 + 🛍️ 잡화점 · 🏵️ 도장 가게 바로가기(편의성 점검 10번)
      c.hidden = false; return;
    }
    const card = this.bldCardOf(b, kind); c.querySelector("b").textContent = card.title; c.querySelector("span").textContent = card.sub;
    x.hidden = false; c.hidden = false; this.syncBldCard(card);
  }
  /** ⛵ 부두 카드 · 🧳 손님 카드(guestView.js): 건물 카드 칸을 같이 씀(누를 때마다 하나만). id = 손님 gid, 없으면 부두 */
  guestCard(id = null) {
    const c = document.getElementById("houseCard"), x = c.querySelector(".hcx"), w = this.world;
    if (!id) this.islandRen = false;                                               // 부두 카드를 새로 열면 이름 칸은 접힘
    const card = id ? guestCardOf(w, id) : pierCardOf(w); if (!card) { this.guestCard(null); return; }
    hideUpgrade(c); this.moveBtnFor(null); this.cardB = null; this.cardKind = null; this.cardParts = []; this.cardGuest = id || "pier";
    x.textContent = ""; c.dataset.kind = id ? "guest" : "pier"; c.setAttribute("aria-label", id ? "손님" : "부두");
    c.querySelector(".go").hidden = true; c.querySelector(".hx").onclick = () => { c.hidden = true; this.cardGuest = null; };
    c.querySelector("b").textContent = card.title; c.querySelector("span").textContent = card.sub;
    x.hidden = false; c.hidden = false; this.syncGuestCard(card);
  }
  /** 부두·손님 카드 아래 칸: 바뀐 칸만(update 5Hz). 손님이 떠나면 부두 카드로 */
  syncGuestCard(card = null) {
    const c = document.getElementById("houseCard"), id = this.cardGuest, w = this.world; if (!id || c.hidden) return;
    if (!card && this.cardPress && performance.now() < this.cardPress) return;
    if (!card) { card = id === "pier" ? pierCardOf(w, { ren: !!this.islandRen }) : guestCardOf(w, id); if (!card) { this.guestCard(null); return; } }
    if (card.title && c.querySelector("b").textContent !== card.title) c.querySelector("b").textContent = card.title;   // 섬 이름을 바꾸면 제목도
    if (c.querySelector("span").textContent !== card.sub) c.querySelector("span").textContent = card.sub;
    const x = c.querySelector(".hcx"), P = this.cardParts;
    card.parts.forEach((h, i) => { let d = x.children[i]; if (!d) { d = el("div", "hcp"); x.appendChild(d); } if (P[i] !== h) { P[i] = h; d.innerHTML = h; } });
    while (x.children.length > card.parts.length) { x.lastChild.remove(); P.length = card.parts.length; }
  }
  /** 건물 카드의 「↔ 옮기기」: 옮길 수 있는 건물이면 보이고, 누르면 카드를 닫고 건설 모드 ↔ 옮기기로 그 건물을 든 채 들어감(풍차 카드는 main.js가 powerRange 다음에 부름) */
  moveBtnFor(b) {
    const c = document.getElementById("houseCard"), mv = c.querySelector(".mv"); if (!mv) return;
    const ok = !!b && !this.world.moveBlock(b); mv.hidden = !ok;
    mv.onclick = ok ? () => { c.hidden = true; this.tools.setMode("move", b.id); } : null;
  }
  /** 🏵️ 도장 가게(소원 앱의 가게 접기를 펼친 채로): 건물 카드·가구 없는 방에서 */
  /** 역할 건물(catalog def.role.app)이 여는 곳: stamp 도장 가게 · mon 중앙은행(🔧 자세히 보기가 꺼져 있으면 은행 금고) · pier 부두 카드 · 그 밖은 같은 이름 앱 */
  openRoleApp(app) {
    if (app === "stamp") { this.openStampShop(); return; }
    if (app === "pier") { this.guestCard(null); return; }
    if (app === "mon") { this.bankTab = VIEW.adv && this.world.monInfo?.() ? "mon" : "vault"; app = "bank"; }
    else if (app === "bank") this.bankTab = "vault";                                // 🏦 은행 건물 카드의 「은행 앱 열기」 → 금고 탭
    this.openPhone(); this.openApp(app);
  }
  openStampShop() { this.openPhone(); this.openApp("wish"); const d = document.querySelector("#dailyBody details.sshop"); if (d) { d.open = true; d.scrollIntoView?.({ block: "nearest" }); } }
  /** 카드 종류별 글(bldView.js) */
  bldCardOf(b, kind) {
    const w = this.world, more = (k, t, h, o) => this.more(k, t, h, o);
    if (kind === "site") return siteCardOf(b, w, more);
    if (kind === "field") return fieldCardOf(b, w, more);
    if (kind === "clinic") return clinicCardOf(b, w, more);
    if (kind === "role") return roleCardOf(b, w);
    if (PLAIN_CARD[kind]) return PLAIN_CARD[kind](b, w, more);                    // 저장고·카페·우체국·시장·낚시터·수족관·길(다리·선착장·계단)
    return shopCardOf(b, w, this.shopTab || shopTabDefault(w));
  }
  /** 건물 카드 아래 칸: 칸마다 HTML이 바뀐 것만 고침(update 5Hz). 다 지어져 종류가 바뀌면 다시 열고, 철거되면 닫음 */
  syncBldCard(card = null) {
    const c = document.getElementById("houseCard"), b = this.cardB, w = this.world;
    if (!b || c.hidden || this.cardKind === "house") return;
    if (!card && this.cardPress && performance.now() < this.cardPress) return;      // 누르는 중
    if (w.buildings.get(b.id) !== b) { this.houseCard(null); return; }
    const kind = bldKindOf(b, w);
    if (kind !== this.cardKind) {                                                  // 다 지어짐: 풍차는 powerRange가 쓰는 카드라 아래 칸만 비우고 둠, 나머지는 새 종류로 다시 열거나 닫음
      if (!kind && BUILDINGS[b.defId].power) { const x = c.querySelector(".hcx"); x.textContent = ""; x.hidden = true; delete c.dataset.kind; this.cardB = null; this.cardKind = null; return; }
      this.houseCard(b); return; }
    card ||= this.bldCardOf(b, kind);
    const x = c.querySelector(".hcx"), P = this.cardParts;
    card.parts.forEach((h, i) => { let d = x.children[i]; if (!d) { d = el("div", "hcp"); x.appendChild(d); }
      if (P[i] !== h) { P[i] = h; d.innerHTML = h; } });
    while (x.children.length > card.parts.length) { x.lastChild.remove(); P.length = card.parts.length; }
  }
  /** 건물 카드 안 단추(한 번만 붙임): 맡은 갈매미 따라가기 · 당번 정하기 · 잡화점 탭 · 도장 가게 바로가기 */
  bldCardClick(e) {
    const t = e.target.closest?.("[data-act]"), b = this.cardB, w = this.world; if (!t) return;
    if (this.cardGuest) { const act = t.dataset.act; this.cardPress = 0;           // ⛵ 부두·손님 카드
      if (act === "guest") this.guestCard(t.dataset.id); else if (act === "pier") this.guestCard(null);
      else if (act === "gxz") { this.leaveRoom?.(); if (this.tools?.mode !== "view") this.tools?.setMode("view"); this.onGotoXZ?.(+t.dataset.x, +t.dataset.z); }
      else if (act === "settle") { const u = w.guestSettle(t.dataset.id); if (!u) { this.syncGuestCard(); return; }   // 🏠 [좋아요]: 주민이 됨 → 카드를 닫고 그 갈매미를 따라감
        document.getElementById("houseCard").hidden = true; this.cardGuest = null; this.status(SETTLE_TEXT.done.replace("{name}", josa(u.name, "이", "가")), { kind: "good", now: true }); this.onUnitFollow?.(u); }
      else if (act === "later") { document.getElementById("houseCard").hidden = true; this.cardGuest = null; }   // [다음에]: 카드만 닫음(떠날 때까지 다시 물을 수 있음)
      else if (act === "ren" || act === "renNo") { this.islandRen = act === "ren"; this.syncGuestCard(); if (this.islandRen) { const i = document.querySelector("#houseCard .bc-ren input"); i?.focus(); i?.select(); } }
      return; }
    if (!b) return;
    const act = t.dataset.act; this.cardPress = 0;                                 // 누름은 끝났음: 이 단추가 바꾼 칸은 바로 다시 그림(0.3초 막기를 풀어 탭·당번 결과가 늦지 않게)
    if (act === "follow") { const u = w.units.find(o => String(o.unitId) === t.dataset.id); if (u) this.onUnitFollow?.(u); return; }   // 따라가기만 + 가까이(다시 눌러도 안 풀림)
    if (act === "tab") { this.shopTab = t.dataset.tab; this.syncBldCard(); return; }
    if (act === "stab") { const v = +t.dataset.v;                                 // 🏚️ 저장고 물가 안정 세기: 알림은 카드 단추 밑 글과 같은 말(bldView.js stabSubOf)
      if (w.setGranaryStab?.(v)) this.status(stabToastOf(v, `🪙${w.monOn?.() ? scaleP(E.FOOD_PRICE, w.bank.mon.P) : E.FOOD_PRICE}`), { kind: "info" }); this.syncBldCard(); return; }
    if (act === "peek") { document.getElementById("houseCard").hidden = true; this.onPeek?.(b); return; }
    if (act === "farm") { document.getElementById("houseCard").hidden = true; this.onFarm?.(b); return; }   // 🌱 내가 가꿔 볼래요: 밭 가꾸기(main.js startFarm)
    if (act === "help") { document.getElementById("houseCard").hidden = true; this.onHelp?.(b); return; }   // 🙋 내가 맡아 볼래요: 들여다보기 + 거들기 한 판(main.js startShift)   // 🚪 안 들여다보기(main.js openPeek)
    if (act === "settings") { document.getElementById("houseCard").hidden = true; this.openPhone(); this.openApp("settings"); return; }   // 🔧 자세히 보기 켜기(설정)
    if (act === "stamp") { document.getElementById("houseCard").hidden = true; this.openStampShop(); return; }
    if (act === "app") { document.getElementById("houseCard").hidden = true; this.openRoleApp(t.dataset.app); return; }   // 역할 건물 카드의 앱 단추(마을회관 → 중앙은행 등)
    if (act === "shop") { const s = [...w.buildings.values()].find(o => String(o.id) === t.dataset.id); if (s) this.onGoto?.(s); return; }   // 가구 없는 집 카드: 🛍️ 잡화점으로 + 잡화점 카드
    if (act === "barista") {                                                        // ☕ 카페 바리스타 정하기(world/cafe.js)
      const id = t.dataset.id, u = id ? w.units.find(o => String(o.unitId) === id) : null, was = heldDutyOf(w, u), r = w.setBarista(b.id, u ? u.unitId : null);
      if (!r.ok) { this.sfx?.no?.(); this.status(r.reason, { kind: "warn" }); return; }
      this.moreOpen.set("cafe.bar", false);
      this.status(dutyToastOf("barista", u, was), { kind: "good" });   // 규칙 되풀이 글 대신 짧게: 맡은 갈매미가 말풍선으로 대답(World.setBarista emote)
      this.syncBldCard(); return;
    }
    if (act === "keeper") {                                                         // 🛒 시장 당번 정하기(상인 B안, world/duty.js)
      const id = t.dataset.id, u = id ? w.units.find(o => String(o.unitId) === id) : null, was = heldDutyOf(w, u), r = w.setKeeper(b.id, u ? u.unitId : null);
      if (!r.ok) { this.sfx?.no?.(); this.status(r.reason, { kind: "warn" }); return; }
      this.moreOpen.set("market.keeper", false);
      this.status(dutyToastOf("keeper", u, was), { kind: "good" });
      this.syncBldCard(); return;
    }
    if (act === "banker") {                                                         // 🏦 은행원 정하기(은행 건물 카드, world/counter.js)
      const id = t.dataset.id, u = id ? w.units.find(o => String(o.unitId) === id) : null, was = heldDutyOf(w, u), r = w.setBanker(b.id, u ? u.unitId : null);
      if (!r.ok) { this.sfx?.no?.(); this.status(r.reason, { kind: "warn" }); return; }
      this.status(dutyToastOf("banker", u, was), { kind: "good" });
      this.syncBldCard(); return;
    }
    if (act === "doctor") {
      const id = t.dataset.id, u = id ? w.units.find(o => String(o.unitId) === id) : null, was = heldDutyOf(w, u), r = w.setDoctor(b.id, u ? u.unitId : null);
      if (!r.ok) { this.sfx?.no?.(); this.status(r.reason, { kind: "warn" }); return; }
      this.moreOpen.set("clinic.doc", false);
      this.status(dutyToastOf("doctor", u, was), { kind: "good" });
      this.syncBldCard();
    }
  }
  /** 은행 앱 단추: 탭 · 🏛️ 중앙은행(찍을 양 고르기 · 🖨️ 찍어내기(확인창) · 금리 · 매입 예산 자동/직접·단계 · 🎁 축하) */
  bankClick(e) {
    if (this.bankUI.click(e)) return;                                               // 칸 · 🖨️ 찍기 판 열기 · 은행 앞 보러 가기(ui/bankPhone.js)
    const t = e.target.closest?.("[data-mon]"), w = this.world; if (!t || t.disabled) return;
    const redraw = () => { this.bankHtmlNow = null; this.refreshApp(); };
    const mi = w.monInfo?.(); if (!mi) return; const act = t.dataset.mon, v = +t.dataset.v;
    if (act === "pstep") this.printStep = v;
    else if (act === "print") { this.bankUI.openSheet(v || null); return; }        // 🏛️ 중앙은행 칸의 찍기 단추도 같은 아래 판으로(확인창 대신)
    else if (act === "rate") { if (w.setRate(v) && v !== mi.rate) this.status(`🏦 금리 ${mi.rate}% → ${v}%. 마을의 다음 날부터 저금과 이자에 들어가요`, { kind: "info" }); }
    else if (act === "auto") w.setAuto(v === 1);
    else if (act === "issue") w.setIssue(v);
    else if (act === "gift") { const sum = w.giftAll(); this.status(sum ? `🎁 금고에서 모두에게 🪙${Math.round(sum / Math.max(1, w.units.length))}씩 나눠 줬어요` : "🎁 금고가 모자라거나 오늘은 이미 나눠 줬어요", { kind: sum ? "good" : "warn" }); }
    redraw();
  }
  /** 확인창(브라우저 confirm 대신): 취소에 먼저 포커스, Esc·바깥 누르기 = 취소. 결과는 Promise<boolean> */
  confirm({ title, body = "", ok = "확인", cancel = "취소", danger = false } = {}) {
    const box = document.getElementById("ask"), yes = document.getElementById("askYes"), no = document.getElementById("askNo");
    this.askDone?.(false);                                                         // 이미 떠 있던 것은 취소로 닫음
    document.getElementById("askTitle").textContent = title; document.getElementById("askBody").textContent = body;
    yes.textContent = ok; yes.className = danger ? "danger" : "go"; no.textContent = cancel;
    const back = document.activeElement; box.hidden = false; no.focus({ preventScroll: true });
    return new Promise(res => {
      this.askDone = v => { this.askDone = null; box.hidden = true; yes.onclick = no.onclick = box.onpointerdown = box.onclick = null;
        if (back?.isConnected && !back.closest("[hidden]")) back.focus({ preventScroll: true }); res(v); };
      yes.onclick = () => this.askDone(true); no.onclick = () => this.askDone(false);
      // 바깥 누르기 = 취소. 누름과 뗌이 모두 바깥일 때 click에서 → 뗄 때의 click이 뒤의 갈매폰 버튼(새 섬 등)으로 새지 않게
      let down = false; box.onpointerdown = e => { down = e.target === box; }; box.onclick = e => { if (e.target === box && down) this.askDone(false); down = false; };
    });
  }
  askCancel() { this.askDone?.(false); }
  setSeasonLabel(t) { if (t) this.seasonBtn.textContent = `계절: ${t}`; }
  /** 설정 고르기 칸 하나를 눌렀을 때: 목표 값으로 바꾸고 라벨(기존 id)과 칸을 고침 */
  pickSetting(kind, v) {
    const lab = id => document.getElementById(id);
    if (kind === "season") this.setSeasonLabel(this.onSeasonMode?.(v === "real" ? null : v));
    else if (kind === "time") { const l = this.onTimeMode?.(v); if (l) lab("timeMode").textContent = `시간: ${l}`; }
    else if (kind === "mult") { const l = this.onTimeMult?.(+v); if (l) lab("timeMult").textContent = `시계 빨리 감기: ${l}`; }
    else if (kind === "edition") this.onEdition?.(v);
    else if (kind === "speed") this.onSpeed?.(v);
    else if (kind === "toon") { const l = this.onToon?.(v); if (l) lab("toonBtn").textContent = `그림체: ${l}`; }
    this.syncSettings();
  }
  /** 🎟️ 판 · ⏩ 배속 표시를 지금 값에 맞춤(설정의 판 상자 · 시간 칩 툴팁). edition.onChange와 설정 열 때 부름 */
  syncEdition() {
    const e = this.edition; if (!e) return; const $ = id => document.getElementById(id), paid = e.isPaid, sp = e.speed;
    const box = $("edBox"); if (!box) return;
    box.dataset.edition = e.edition; box.dataset.source = e.source;
    $("edNow").textContent = paid ? "💎 유료" : "🆓 무료";
    $("edSrc").textContent = e.source === "account" ? "계정에 맞춰 정해졌어요" : "여기서 고름";
    $("edNote").textContent = e.canPick ? "무료와 유료 가운데 골라요." : "계정에 맞춰 정해져서 여기서는 볼 수만 있어요.";
    for (const b of $("segEdition").children) b.disabled = !e.canPick;
    $("speedLab").textContent = paid ? `⏩ 배속: ×${sp}` : "⏩ 배속: ×1 🔒";
    for (const b of $("segSpeed").children) { const lock = !paid && b.dataset.v !== "1"; b.classList.toggle("locked", lock); b.textContent = `×${b.dataset.v}${lock ? " 🔒" : ""}`; b.setAttribute("aria-label", lock ? `×${b.dataset.v}, 유료 이용권` : `×${b.dataset.v}`); }
    $("speedNote").textContent = paid ? SPEED_NOTE : "🔒 위에서 유료를 고르면 쓸 수 있어요";
    this.drawTimeChip();
    this.chipTime.dataset.tip = sp > 1 ? `계절과 날씨 보기, 지금 배속 ×${sp} (F)` : "계절과 날씨 보기";   // 배속은 F 키와 설정 빠른 설정(개편 R3: 시각 칸은 날씨 칸과 하나)
    this.drawQuick(); this.syncSettings(); }
  /** ☀️ 칸 큰 값: 시각. ⏩ 배속은 칸 폭이 늘지 않게 오른쪽 위 작은 딱지(data-speed, CSS ::before) */
  drawTimeChip() {
    const sp = this.edition?.speed ?? 1, c = this.chipTime; if (!c || !this.timeLabel) return;
    bigPut(this.chipParts.tv, this.timeLabel());                                   // 큰 값: 「☀️ 12:30」 · 배속은 오른쪽 위 작은 딱지(data-speed)
    c.classList.toggle("fast", sp > 1); const d = sp > 1 ? `×${sp}` : ""; if ((c.dataset.speed || "") !== d) { if (d) c.dataset.speed = d; else delete c.dataset.speed; }
  }
  /** 무료판에서 배속을 누름: 🔒 유료판 기능 안내 + 설정의 판 줄로 가는 바로가기 */
  async speedLocked() {
    const flash = () => { const box = document.getElementById("edBox"); box?.scrollIntoView?.({ block: "nearest" }); box?.classList.remove("flash"); void box?.offsetWidth; box?.classList.add("flash"); return box; };
    if (!this.phone.hidden && this.app === "settings") { flash(); this.status("🔒 🎟️ 이용권에서 유료를 고르면 배속을 쓸 수 있어요", { kind: "warn" }); return; }   // 설정 안에서 누르면 창 없이 판 줄만 반짝
    const go = await this.confirm({ title: "🔒 유료 이용권이 필요해요", body: "⏩ 배속 ×2, ×3은 유료 이용권으로 쓸 수 있어요. ⚙️ 설정의 🎟️ 이용권에서 고를 수 있어요.", ok: "🎟️ 이용권 고르러 가기", cancel: "닫기" });
    if (!go) return;
    if (this.phone.hidden) this.openPhone(); this.openApp("settings");
    flash()?.querySelector('#segEdition [data-v="paid"]')?.focus({ preventScroll: true });
  }
  /** 고르기 칸의 ✓를 지금 값에 맞춤(시간 배수가 시간을 실제 시간으로 돌려놓는 것처럼 다른 곳에서 바뀌어도) */
  syncSettings() {
    const now = this.settingNow?.(); if (!now) return;
    for (const g of document.querySelectorAll(".seg[data-set]")) { const v = String(now[g.dataset.set]);
      for (const b of g.children) { const on = b.dataset.v === v; if (b.classList.contains("on") !== on) { b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); } } }
  }
  showSetTab(t) {
    this.setTab = t;
    for (const b of document.querySelectorAll(".stabs [data-stab]")) { const on = b.dataset.stab === t; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); }
    for (const p of document.querySelectorAll(".spanel")) p.hidden = p.dataset.stab !== t;
  }
  // ---- 갈매폰
  openPhone() { this.phone.hidden = false; this.openApp(null); this.sfx?.play("phoneOpen", { vol: 1 }); }   // 열기 파일이 닫기보다 16 dB 작아서 1 · .2로 맞춤
  closePhone() { if (!this.phone.hidden) this.sfx?.play("phoneClose", { vol: 0.2 }); this.bankUI?.leave(); this.phone.hidden = true; this.app = null; this.appFrom = null; this.settingsFrom = null; this.shell?.onClose(); }
  /** ☰ 메뉴 단추 · 닫을 게 없을 때 Esc: ⚙️ 설정을 바로 엶. 여기서 연 설정의 ‹ 뒤로 · Esc는 폰을 닫음(from "island") */
  openSettings() { if (this.phone.hidden) { this.phone.hidden = false; this.sfx?.play("phoneOpen", { vol: 1 }); } this.openApp("settings", "island"); }
  /** ‹ 뒤로 · Esc 한 단계: 앱 → (설정·소식지에서 왔으면 그곳, 아니면 홈) → 닫기. 섬에서 바로 연 설정은 닫기 */
  phoneBackStep() {
    if (this.shell?.back() || this.bankUI?.back()) return;                          // 설정 갈래 쪽 → 설정 목록 · 🖨️ 찍기 판 → 닫기
    if (this.app === "phone" && this.gullSel != null) { this.gullSel = null; this.showGullPage(); return; }   // 갈매미 상세 → 연락처 목록
    if (this.app === "msg" && this.msgThread != null) { this.msgThread = null; this.msgKey = null; this.drawMsg(); this.shell?.drawBar(); return; }   // 대화방 → 대화방 목록
    if (this.app === "kiruk" && this.krSel != null) { this.krSel = null; this.krKey = null; this.drawKiruk(); this.shell?.drawBar(); return; }   // 📸 갈매미 프로필 → 피드
    if (this.app == null || this.appFrom === "island") this.closePhone();
    else { const to = this.appFrom || null; this.openApp(to, to === "settings" ? this.settingsFrom : null); }   // 저장 · 도움말 → 설정: 설정을 섬에서 열었으면 그 뒤로도 닫기
  }
  initSound() {
    const b = document.getElementById("sfxBtn"), v = document.getElementById("sfxVol"), s = this.sfx, label = () => { b.textContent = `소리: ${s.on ? "켬" : "끔"}`; };
    label(); v.value = Math.round(s.volume * 100); b.onclick = () => { s.setOn(!s.on); label(); this.drawQuick(); }; v.oninput = () => s.setVolume(v.value / 100);
    this.soundLabel = label; this.drawQuick();
  }
  /** 설정 빠른 설정의 글자(소리 켬 끔, 배속은 유료판에서만 보임) */
  drawQuick() {
    if (!this.qSound) return; const q = quickLabels({ soundOn: !!this.sfx?.on, paid: !!this.edition?.isPaid, speed: this.edition?.speed });
    const tile = (b, t) => { const i = t.indexOf(" "), ic = t.slice(0, i), tl = t.slice(i + 1);   // 빠른 설정 타일: 아이콘 위, 이름 아래
      if (b.dataset.tl !== t) { b.dataset.tl = t; b.innerHTML = `<span class="k-tic" aria-hidden="true">${escHtml(ic)}</span><span class="k-tl">${escHtml(tl)}</span>`; } };
    tile(this.qSound, q.sound); this.qSound.setAttribute("aria-pressed", String(!!this.sfx?.on));
    this.qSpeed.hidden = !q.speed; if (q.speed) tile(this.qSpeed, q.speed);
  }
  openApp(app, from = null) {
    app = appIdOf(app); from = appIdOf(from);                                       // 옛 id(갈매미 · 소식 · 관계도 · 꾸미기)는 새 앱으로(phoneHome.js APP_ALIAS)
    if (app !== this.app && this.sbody) this.sbody.scrollTop = 0;                    // 다른 페이지로 가면 맨 위부터
    if (app !== this.app) { this.bankUI?.leave(); this.bankHtmlNow = null; }        // 은행 앱을 떠나면 찍기 판·건물 띠를 접고, 돌아오면 새로 그림
    this.app = app; this.appFrom = app == null ? null : from;
    if (app === "settings") this.settingsFrom = from;                               // 저장 · 도움말에서 ‹ 뒤로 돌아와도 처음 연 곳을 기억
    if (app && this.appBtns?.[app]) this.appOpened(app);                           // 칩·카드로 먼저 열어도 그 뒤로 앱 칸에 늘 보임 · 「새 앱」 표시는 열면 사라짐
    const pages = HUD_PAGES;
    for (const [k, id] of Object.entries(pages)) document.getElementById(id).hidden = String(app) !== k;
    this.gullSel = null; if (app === "phone") this.showGullPage();                  // 전화 앱은 연락처 목록부터(상세는 openGullDetail이 이 뒤에 고름)
    this.msgThread = null; this.msgKey = null;                                       // 메시지 앱은 대화방 목록부터(대화방은 openThread가 이 뒤에 고름)
    if (app === "camera") { const b = document.getElementById(app + "Body"); if (b && !b.firstChild) b.innerHTML = soonHtml(app); }
    this.krSel = null; this.krKey = null;                                           // 📸 끼룩은 피드부터(프로필은 openKirukProfile이 이 뒤에 고름)   // 곧 열리는 앱: 바뀔 것이 없어 한 번만
    if (app === "dex") this.drawDex();                                              // 도감은 열 때 한 번만 그림(읽는 중에 튀지 않게)
    if (app === "settings") { this.showSetTab(this.setTab); this.drawInstant?.(); this.syncEdition(); }   // syncEdition이 빠른 설정 글자도(drawQuick)
    if (app === "bag" && this.appPrev !== "bag") this.bagOpen();                    // 🎒 새로 생긴 물건 ✨ 가르기(지난번 연 때의 개수와 비교)
    this.coach?.appHint(app, document.getElementById(pages[app]));                 // 처음 여는 앱이면 맨 위에 짧은 안내 한 번
    if (this.seen && (app === "msg" || app === "dex")) { const k = app === "msg" ? "news" : "dex"; this.seen[k] = this.badgeNow()[k]; }   // 열면 점 배지 해제
    if (app === "story" && this.appPrev !== "story") this.phoneOpenSeq = (this.phoneOpenSeq || 0) + 1;   // 🗝️ 수첩을 새로 열 때마다 「새 쪽」 표시를 다시 셈
    this.appPrev = app;
    this.shell?.onApp(app, this.appFrom);                                           // 머리 막대(‹ 이전 이름 + 제목)·화면 종류·아이콘에서 커지기
    this.refreshApp(); this.drawBadges();
  }
  /** 화면 구역의 크기를 CSS 변수로: 도구 막대(--dock-h) · 칩 묶음(--chips-h/-w) · 따라가기 카드(--info-h).
   *  크기가 바뀔 때만 ResizeObserver가 알려 줌(매 프레임 재지 않음) → 📱·카드·집 카드·확인 막대·당기기·미니맵·알림 자리는 CSS가 맞춤 */
  watchSizes() {
    const root = document.documentElement, top = document.getElementById("top"), chips = document.getElementById("chips");
    const put = (k, v) => { const px = `${Math.round(v)}px`; if (root.style.getPropertyValue(k) !== px) root.style.setProperty(k, px); };
    const measure = () => { const t = top.getBoundingClientRect(), c = chips.getBoundingClientRect(), i = this.info.getBoundingClientRect();
      put("--dock-h", t.height); put("--chips-h", c.height); put("--chips-w", c.width); put("--info-h", i.height);
      if (nav) put("--nav-b", nav.hidden ? 0 : nav.getBoundingClientRect().bottom); };   // 위 네비 아래 끝: 펼친 건물 카드가 반투명 네비 밑으로 자라지 않게(index.html #houseCard max-height)
    const nav = document.getElementById("topNav");
    if (typeof ResizeObserver === "function") { const ro = new ResizeObserver(measure); for (const e of [top, chips, this.info, nav].filter(Boolean)) ro.observe(e); }
    else addEventListener("resize", measure);
    measure();
  }
  refreshApp() {
    const w = this.world;
    if (this.app === "bank") {
      this.bankUI.render(this.bankHtmlNow === null); this.bankHtmlNow = true;          // 그릴 값이 같으면 안 씀(5Hz 갱신에 누름·펼침이 끊기지 않게) · 찍은 숫자를 세는 동안은 쉼(ui/bankPhone.js)
    } else if (this.app === "market") {
      const html = marketAppHtml(w, { more: (k, t, h, o) => this.more(k, t, h, o), price: k => this.priceCell(k) }), body = document.getElementById("marketBody");
      if (this.marketHtmlNow !== html) { this.marketHtmlNow = html; body.innerHTML = html; }   // 그릴 값이 같으면 안 씀(펼침·누름이 끊기지 않게)
    } else if (this.app === "bag") {
      const houses = [...w.buildings.values()].filter(b => BUILDINGS[b.defId].house && w.isDone(b)).map(b => ({ id: b.id, name: BUILDINGS[b.defId].name, who: residentsText(b, w.units), comfort: Fu.comfort(b) }));
      if (this.bagSel && !bagEntries(w).some(e => e.id === this.bagSel)) { this.bagSel = null; this.bagAsk = null; }   // 다 건넸거나 넣은 물건은 고름을 풂
      const html = bagViewHtml(w, { sel: this.bagSel, fresh: this.bagNew, houses, wood: w.firewoodInfo?.(), shake: w.shakeInfo?.(), jobIcon: u => JOBS[u.job]?.icon ?? "🐦", confirm: this.bagAsk }), body = document.getElementById("bagBody");
      if (this.bagHtmlNow !== html) { this.bagHtmlNow = html; body.innerHTML = html; }   // 바뀐 때만(누름이 끊기지 않게) — 🎒 그림 격자 + 고른 물건의 행동 칸(ui/bagView.js)
    } else if (this.app === "town") {
      const html = townAppHtml(w, { today: this.today?.() || new Date(), more: (k, t, h, o) => this.more(k, t, h, o) }), body = document.getElementById("townBody");
      if (this.townHtmlNow !== html) { this.townHtmlNow = html; body.innerHTML = html; }   // 핵심 요약 + 접기(appViews.js) · 바뀐 때만
    } else if (this.app === "wish") {
      { const g = this.goal || pickGoal(w), html = nowCardHtml(w, g, { atKey, next: this.nextGoal?.at ? this.nextGoal : null }), nb = document.getElementById("nowBody"); if (nb && this.nowCardNow !== html) { this.nowCardNow = html; nb.innerHTML = html; } }   // 🎯 지금 할 일 하나(위 카드 3줄과 같은 것)
      { const html = goalListHtml(w), gb = document.getElementById("goalBody"); if (gb && this.goalListNow !== html) { this.goalListNow = html; gb.innerHTML = html; } }
      this.drawDaily();
      const html = wishListHtml(w, { more: (k, t, h, o) => this.more(k, t, h, o) }), body = document.getElementById("wishBody");
      if (this.wishHtmlNow !== html) { this.wishHtmlNow = html; body.innerHTML = html; }
    } else if (this.app === "parcel") {
      this.drawParcel();
    } else if (this.app === "nb") {
      this.drawNb();
    } else if (this.app === "wx") {
      this.drawWx();
    } else if (this.app === "ship") {
      this.drawShip();
    } else if (this.app === "msg") {
      this.drawMsg();
    } else if (this.app === "kiruk") {
      this.drawKiruk();
    } else if (this.app === "story") {
      this.drawStory();
    } else if (this.app === "log") {
      this.drawLog();
    } else if (this.app === "files") {
      document.getElementById("saveInfo").textContent = this.savedLabel?.() || "";
    } else if (this.app === "summon") {
      this.setSummon(w);
    } else if (this.app === "settings") {
      this.syncSettings();
      const ci = this.chunkInfo || {}, dev = `🧩 땅 ${ci.tris ? Math.round(ci.tris / 1000) + "천 삼각형" : "—"} · ${ci.fps ? `${ci.fps} fps` : "fps —"} · 조각 ${ci.count ?? "—"}`;
      const ds = document.getElementById("devStats"); if (ds.textContent !== dev) ds.textContent = dev;
    }
  }
  /** 배지에 쓰는 값: 할 일(지금 쓸 수 있는 도장 수 — 가구·귀한 선물 가운데 가장 싼 값 이상일 때) · 새 소식(소식지 마지막 기사 · 도감에 모은 가짓수) */
  badgeNow() {
    const w = this.world, log = w.newsLog || [], last = log[log.length - 1];
    const si = w.summonInfo();
    return { act: stampBadge(w), summon: si.can ? si.count : 0, msg: w.msgs ? unreadRooms(w.msgs, VIEW.adv) : 0,   // 💬 안 읽은 대화방 수(개편 R2)
      kiruk: KR.kirukUnseen(w.kiruk),                                              // 📸 안 본 끼룩 사진 수
      news: `${log.length}|${last?.t}|${last?.text}`,
      dex: Object.keys(w.collection || {}).length + Object.keys(w.items || {}).filter(k => w.items[k] && !MATERIAL_ITEMS.some(m => m.id === k)).length + Object.keys(w.skySeen || {}).length };
  }
  /** 📱 버튼과 앱 아이콘의 배지(바뀔 때만 손댐). 빨간 숫자가 있으면 📱엔 점을 따로 안 붙임 */
  drawBadges() {
    this.drawApps();
    const now = this.badgeNow(); if (!this.seen) this.seen = { news: now.news, dex: now.dex };
    if (!this.phone.hidden && this.app === "msg") this.seen.news = now.news; if (!this.phone.hidden && this.app === "dex") this.seen.dex = now.dex;   // 보는 중에 온 소식도 본 것으로
    const newNews = now.news !== this.seen.news && this.app !== "msg", newDex = now.dex > this.seen.dex && this.app !== "dex";
    const story = storyBadge(this.world), started = !!this.world?.story?.chapter;   // 🗝️ 비밀 수첩: 이야기를 시작해야 앱이 보임 · 안 본 새 쪽 수
    const fresh = this.appsFresh?.size || 0;                                         // 새로 생긴 앱(「새 앱」)도 📱에 점
    const bankAlert = bankAlertOf(this.world);                                       // 🏦 「!」: 금고 바닥이고 이번 날 더 찍을 수 있을 때
    const kiruk = !this.phone.hidden && this.app === "kiruk" && this.krSel == null ? 0 : now.kiruk;   // 피드를 보는 중이면 0(drawKiruk가 본 것으로 적음)
    const key = `${now.act}|${newNews}|${newDex}|${now.summon}|${story}|${started}|${fresh}|${bankAlert}|${now.msg}|${kiruk}`; if (key === this.badgeKey) return; this.badgeKey = key;
    const stb = this.appBtns?.story; if (stb) stb.hidden = !started;
    this.shell?.drawBadges({ act: now.act, summon: now.summon, story, bankAlert, newNews, newDex, msg: now.msg, kiruk, fresh: this.appsFresh });   // 숫자 > 점 > 「새 앱」(ui/phoneHome.js)
  }
  /** 앱 칸: 필요할 때 생기는 앱(appUnlock.js). 새로 생긴 앱엔 「새 앱」 꼬리표 — 처음 그릴 때(새 섬·불러온 섬)는 꼬리표 없이 지금 보일 것만.
   *  앱이 다 숨은 묶음은 머리글째 숨김. 🗝️ 비밀은 drawBadges가, 🏠 건설은 늘 숨김 */
  drawApps() {
    const w = this.world; if (!w || !this.appBtns) return;
    if (this.appsWorld !== w) { this.appsWorld = w; this.appsOpen = new Set(); this.appsSeen = null; this.appsFresh = new Set(); this.appsKey = null; }
    const vis = appsVisible(w, { opened: this.appsOpen, adv: VIEW.adv });
    if (!this.appsSeen) this.appsSeen = new Set(vis);
    for (const a of vis) if (!this.appsSeen.has(a)) { this.appsSeen.add(a); this.appsFresh.add(a); }
    const key = `${[...vis].sort()}|${[...this.appsFresh].sort()}`; if (key === this.appsKey) return; this.appsKey = key;
    for (const [id, b] of Object.entries(this.appBtns)) { if (id === "story" || id === "build") continue;
      const show = vis.has(id); if (b.hidden === show) b.hidden = !show;
      const fresh = show && this.appsFresh.has(id); if (b.classList.contains("fresh") !== fresh) { b.classList.toggle("fresh", fresh); b.setAttribute("aria-description", fresh ? "새 앱" : ""); } }
    for (const sec of document.querySelectorAll(".apps .agroup")) { const any = [...sec.querySelectorAll("button")].some(b => !b.hidden); if (sec.hidden === any) sec.hidden = !any; }
    this.badgeKey = null;
  }
  /** 앱을 한 번 열면(칩·카드·알림으로 열어도) 그 뒤로 늘 보이고 「새 앱」 꼬리표는 떨어짐 */
  appOpened(app) {
    if (this.appsWorld !== this.world) this.drawApps();
    (this.appsOpen ??= new Set()).add(app); if (this.appsFresh?.delete(app)) this.appsKey = null; else if (this.appsSeen && !this.appsSeen.has(app)) { this.appsSeen.add(app); this.appsKey = null; }
    this.drawApps();
  }
  /** 🎈 하늘 택배 앱(비행선 승강장, #104): 물건 고르기 → 주문 → 다음 날 짐 받기. 바뀐 때만 다시 그림 */
  drawParcel() {
    const w = this.world, body = document.getElementById("parcelBody"); if (!body) return;
    const info = w.parcelInfo(); this.parcelSel = (this.parcelSel || []).filter(id => info.goods.some(g => g.id === id && !g.taken));
    const check = this.parcelSel.length ? w.parcelOrder(this.parcelSel, { dry: true }) : null, html = parcelAppHtml(info, this.parcelSel, check);
    if (this.parcelHtmlNow === html && body.firstChild) return; this.parcelHtmlNow = html; body.innerHTML = html;
    body.onclick = e => {
      const pk = e.target.closest?.("[data-pick]"); if (pk) { const id = pk.dataset.pick, s = this.parcelSel; const i = s.indexOf(id);
        if (i >= 0) s.splice(i, 1); else if (s.length < info.max) s.push(id); else this.status(`🎈 한 번에 ${info.max}개까지 담아요`, { kind: "warn" });
        this.sfx?.play?.("click"); this.drawParcel(); return; }
      const b = e.target.closest?.("[data-parcel]"); if (!b || b.disabled) return;
      if (b.dataset.parcel === "order") { const r = w.parcelOrder(this.parcelSel); if (!r.ok) this.status(`🎈 ${r.why}`, { kind: "warn" }); else this.parcelSel = []; }
      else if (b.dataset.parcel === "take") { const r = w.parcelUnload(); if (!r.ok) this.status(`📦 ${r.why}`, { kind: "warn" }); }
      this.drawParcel(); this.drawBadges?.();
    };
  }
  /** 🕊️ 이웃 섬 앱(외교대사관, #104): 섬마다 편지 · 보내기 · 교역 · 단계마다 열리는 것 */
  drawNb() {
    const w = this.world, body = document.getElementById("nbBody"); if (!body) return;
    const html = nbAppHtml(w.nbInfo()); if (this.nbHtmlNow === html && body.firstChild) return; this.nbHtmlNow = html; body.innerHTML = html;
    body.onclick = e => { const b = e.target.closest?.("[data-nb]"); if (!b || b.disabled) return;
      const r = b.dataset.nb === "trade" ? w.nbTrade(b.dataset.id) : w.nbSend(b.dataset.id); if (!r.ok) this.status(`🕊️ ${r.why}`, { kind: "warn" });
      this.drawNb(); };
  }
  /** ☁️ 날씨 부탁 앱(기상 관측소, #104) */
  drawWx() {
    const w = this.world, body = document.getElementById("wxBody"); if (!body) return;
    const html = wxAppHtml(w.wxInfo()); if (this.wxHtmlNow === html && body.firstChild) return; this.wxHtmlNow = html; body.innerHTML = html;
    body.onclick = e => { const b = e.target.closest?.("[data-wx]"); if (!b || b.disabled) return;
      const r = b.dataset.wx === "show" ? w.wxShow() : w.wxCall(b.dataset.id); if (!r.ok) this.status(`☁️ ${r.why}`, { kind: "warn" }); else this.sfx?.play?.("click");
      this.drawWx(); };
  }
  /** ⚓ 무역선 앱(무역 항구, #104) */
  drawShip() {
    const w = this.world, body = document.getElementById("shipBody"); if (!body) return;
    const html = shipAppHtml(w.shipInfo()); if (this.shipHtmlNow === html && body.firstChild) return; this.shipHtmlNow = html; body.innerHTML = html;
    body.onclick = e => { const b = e.target.closest?.("[data-ship]"); if (!b || b.disabled) return;
      const r = w.shipDeliver(+b.dataset.i); if (!r.ok) this.status(`⚓ ${r.why}`, { kind: "warn" });
      this.drawShip(); };
  }
  /** 📱 소원 앱 맨 위 「오늘」: 오늘의 부탁(나아간 만큼 막대) · 모은 도장 · 도장 가게. 바뀐 게 없으면 다시 안 그림(가게 단추가 눌리게) */
  drawDaily() {
    const w = this.world, d = w.daily, body = document.getElementById("dailyBody");
    const key = `${d?.key}|${d?.reqs.map(r => r.id + r.have).join(",")}|${d?.stamped}|${w.stamps}|${w.wishes.length}|${stampShopKey(w)}|${dreamShopKey(w)}`;
    if (key === this.dailyDrawn && body.firstChild) return;
    this.dailyDrawn = key; const open = !!body.querySelector("details.sshop:not(.dshop)")?.open, dopen = !!body.querySelector("details.dshop")?.open, can = stampBadge(w), dcan = dreamShopCan(w);   // 가게를 펼쳐 뒀으면 다시 그려도 그대로 · 처음엔 접고(10단계: 첫 화면엔 머리+접기 요약만), 바꿀 수 있으면 요약 줄에 굵게
    body.onclick = e => { const dr = e.target.closest?.("[data-dream]"); if (dr) { if (!dr.disabled) { this.onDream?.(dr.dataset.dream, dr.dataset.id || dr.dataset.u || null); this.drawDaily(); } return; }   // 🫧 꿈 가게(ui/dreamShopView.js)
      const b = e.target.closest?.("[data-stamp]"); if (!b || b.disabled) return; this.onStampBuy?.(b.dataset.stamp); this.drawDaily(); };
    const reqs = !d ? `<p class="dim">오늘의 부탁을 읽는 중이에요.</p>` : !d.reqs.length ? `<p class="dim">오늘은 부탁이 없어요. 갈매미를 불러 마을을 시작해 보세요.</p>`
      : d.reqs.map(r => { const ok = r.have >= r.need; return `<div class="dreq${ok ? " done" : ""}" data-daily="${r.id}"><span class="ico">${ok ? "✅" : r.icon}</span><div><div class="dtx"><span>${escHtml(r.text)}</span><em>${r.have} / ${r.need}</em></div><div class="rbar"><i style="width:${Math.round(r.have / r.need * 100)}%"></i></div></div></div>`; }).join("");
    const note = !d?.reqs.length ? "" : d.stamped ? `<p class="dnote"><b>✅ 다 들어줬어요!</b> 🏵️ +1, 내일 새 부탁</p>`
      : `<p class="dim dsub"><span class="av-nw">${d.reqs.length >= DAILY_COUNT ? "3개" : "모두"} 다 → 🏵️ 도장 1개,</span> <span class="av-nw">날마다 새 부탁</span></p>`;
    body.innerHTML = `${dailyHead(w)}${reqs}${note}` +
      `<details class="sshop"${open ? " open" : ""}><summary>🏪 도장 가게 ${can ? `<b class="sshop-can">🔔 지금 바꿀 수 있어요</b>` : `<span class="dim">귀한 선물, 한정 가구</span>`}</summary>${stampShopHtml(w)}</details>` +
      `<details class="sshop dshop"${dopen ? " open" : ""}><summary>🫧 꿈 가게 ${dcan ? `<b class="sshop-can">🫧 ${dcan}개 있어요</b>` : `<span class="dim">꿈 가구, 소원, 손님 부르기</span>`}</summary>${dreamShopHtml(w)}</details>`;
  }
  /** 💬 메시지(ui/homeApps.js, 개편 R2): 대화방 목록 ↔ 대화방(갈매미 · 🏦 은행장 · ✉️ 우체국 · 📰 마을 소식지). 바뀐 때만 다시 그림(읽는 중에 화면이 튀지 않게).
   *  보고 있는 대화방은 읽은 것으로(안 읽은 수가 빠짐) */
  drawMsg() {
    const w = this.world, log = w.newsLog || [], last = log[log.length - 1], th = this.msgThread, list = document.getElementById("msgList"), box = document.getElementById("msgThread"), mb = w.msgs;
    if (list.hidden !== (th != null)) list.hidden = th != null; if (box.hidden !== (th == null)) box.hidden = th == null;
    if (th != null && th !== "news" && mb && !this.phone.hidden) markSeen(mb, th);
    const now = Date.now(), dayKey = dailyKey(new Date(now)), minute = Math.floor(now / 60000);   // 「n분 전」은 1분마다 새로
    const mk = mb ? Object.entries(mb.rooms).map(([k, l]) => `${k}:${l.length}:${l[l.length - 1]?.at}:${mb.seen[k] || 0}`).join(",") : "";
    const key = `${th}|${newsDay(w.time)}|${log.length}|${last?.t}|${last?.text}|${VIEW.adv}|${w.units.map(u => u.unitId + u.name).join(",")}|${mk}|${minute}|${dayKey}`;
    if (key === this.msgKey) return; const first = this.msgKey == null || !this.msgKey.startsWith(`${th}|`); this.msgKey = key;
    const opts = { adv: VIEW.adv, jobIcon: u => JOBS[u.job]?.icon ?? "🐦", jobName: u => `${JOBS[u.job]?.icon ?? ""} ${JOBS[u.job]?.name ?? ""}`.trim(), now, dayKey };
    if (th == null) { document.getElementById("msgBody").innerHTML = msgListHtml(w, opts); return; }
    const sb = this.sbody, atEnd = !first && sb && sb.scrollHeight - sb.scrollTop - sb.clientHeight < 24;
    box.innerHTML = msgThreadHtml(w, th, opts);
    if (sb && (first || atEnd)) sb.scrollTop = sb.scrollHeight;                     // 대화방은 아래가 최신: 처음 열 때와 맨 아래를 보던 중이면 맨 아래로
    this.drawBadges();
  }
  /** 📸 끼룩(ui/kirukView.js): 피드 ↔ 갈매미 프로필. 바뀐 때만 다시 그림. 피드를 보면 안 본 사진을 본 것으로. 사진은 hud.photos(render/gullPhotos.js)가 찍는 대로 채움 */
  drawKiruk() {
    const w = this.world, box = w?.kiruk, body = document.getElementById("kirukBody"); if (!body || !box) return;
    if (this.krSel != null && !w.units.some(u => String(u.unitId) === String(this.krSel))) { this.krSel = null; this.shell?.drawBar(); }   // 보던 갈매미가 떠남 → 피드
    const sel = this.krSel, now = Date.now();
    if (!this.phone.hidden && sel == null && KR.kirukMarkSeen(box)) this.drawBadges();
    const key = `${sel}|${box.posts.map(p => `${p.id}.${p.lk.length}.${p.cm.length}.${p.me ? 1 : 0}`).join(",")}|${Object.entries(box.prof).map(([k, v]) => `${k}.${v.v}`).join(",")}|${w.units.map(u => `${u.unitId}.${u.name}.${u.job}`).join(",")}|${Math.floor(now / 60000)}|${this.krFocus ?? ""}`;
    if (key === this.krKey) return; this.krKey = key;
    const v = sel == null ? kirukFeedHtml(w, { photos: this.photos || null, now, focus: this.krFocus }) : kirukProfileHtml(w, sel, { photos: this.photos || null, now });
    body.innerHTML = v.html; this.fillKiruk(body, v.shots);
    if (this.krFocus != null) { const el = document.getElementById(`kr-p${this.krFocus}`); this.krFocus = null; el?.scrollIntoView?.({ block: "start" }); }
  }
  /** 아직 안 찍은 사진을 맡기고, 찍히면 그 칸에 넣음(그사이 다시 그렸으면 새 칸에) */
  fillKiruk(body, shots) {
    const ph = this.photos; if (!ph || !shots?.size) return;
    for (const [key, { ph: rec, size }] of shots) ph.request(key, rec, size).then(url => { if (!url) return; for (const im of body.querySelectorAll(`img[data-ph="${key}"]`)) if (!im.getAttribute("src")) im.src = url; });
  }
  /** 갈매미 프로필을 엶(피드의 얼굴·이름) */
  openKirukProfile(uid) {
    const u = this.world.units.find(o => String(o.unitId) === String(uid)); if (!u) return;
    this.krSel = String(u.unitId); this.krTitle = u.name; this.krKey = null; if (this.shell?.sbody) this.shell.sbody.scrollTop = 0; this.drawKiruk(); this.shell?.drawBar();
  }
  /** 대화방 하나를 엶: "news" = 마을 소식지, "bank" 은행장, "post" 우체국, 그 밖은 갈매미(unitId 또는 "u:unitId" — 카드의 💬 이야기 · 연락처의 💬 메시지 · 얼굴 띠) */
  openThread(id) {
    if (this.phone.hidden) this.openPhone();
    if (this.app !== "msg") this.openApp("msg"); else { this.msgThread = null; }
    this.msgThread = roomIdOf(id); this.msgKey = null; this.msgTitle = msgTitleOf(this.world, this.msgThread); this.drawMsg(); this.shell?.drawBar();
  }
  /** 📱 🗝️ 비밀 수첩(ui/storyView.js): 바뀐 때만 다시 그림. 보고 있으면 새 쪽을 읽은 것으로(다음에 그릴 때 「새 쪽」 표시가 빠짐) */
  drawStory() {
    const w = this.world, body = document.getElementById("storyBody"); if (!w?.story) return;
    if (this.storyFreshFor !== this.phoneOpenSeq) { this.storyFreshFor = this.phoneOpenSeq; this.storyFresh = new Set(); }   // 「새 쪽」은 앱을 다시 열 때까지 그대로(5Hz로 다시 그려도 바로 안 사라짐)
    for (const id of Object.keys(w.story.found)) if (!w.story.read[id]) this.storyFresh.add(id);
    const html = storyAppHtml(w, { fresh: this.storyFresh }); if (this.storyHtmlNow !== html) { const open = [...body.querySelectorAll("details[open]")].map(d => d.closest("[data-ch]")?.dataset.ch); this.storyHtmlNow = html; body.innerHTML = html;
      for (const d of body.querySelectorAll("details")) if (open.includes(d.closest("[data-ch]")?.dataset.ch)) d.open = true; }
    for (const id of Object.keys(w.story.found)) w.story.read[id] = true;
    this.drawBadges();
  }
  /** 🗝️ 보름의 답장(엔딩 편지 · 수첩에서 다시 읽기) */
  showStoryLetter(onClose) { this.showLetter({ ...STORY_LETTER, alt: { label: "🗝️ 비밀 수첩", app: "story" }, onClose }); }
  /** 💌 다녀온 사이 편지(없으면 아무것도 안 함) */
  showLetter(letter) {
    if (!letter) return;
    const box = document.getElementById("letter"), body = document.getElementById("letterBody"), tiled = !!letter.tiles && !letter.alt;   // tiles: 다녀온 사이 그림 타일(ui/awayTiles.js) · 엔딩 편지(alt)는 예전처럼 글
    document.getElementById("letterTitle").textContent = letter.title;
    document.getElementById("letterSub").textContent = tiled ? letter.sub || "" : "";
    if (tiled) body.innerHTML = `<div class="lt-grid">${letter.tiles.map((t, i) => letterTileHtml(t, i)).join("")}${letter.more?.length ? `<button type="button" class="lt more" data-more style="--i:${letter.tiles.length}" aria-label="${letter.more.length}개 더 보기"><b class="lt-big">+${letter.more.length}</b><small class="lt-sm">더 보기</small></button>` : ""}</div>` ;   // 화면 읽기 프로그램은 타일마다 붙은 aria-label 문장을 읽음(같은 소식을 글 줄로 또 읽지 않게 글 줄은 넣지 않음)
    else body.innerHTML = letter.lines.map(l => `<p>${escHtml(l)}</p>`).join("") + `<p class="sign">${escHtml(letter.sign)}</p>`;
    box.hidden = false; this.sfx?.play("phoneOpen", { vol: 1 }); box.classList.toggle("story", !!letter.alt); box.classList.toggle("tiles", tiled);
    const close = () => { if (box.hidden) return; box.hidden = true; letter.onClose?.(); }, alt = letter.alt || { label: tiled ? "💬 소식지" : "💬 소식지 보기", thread: "news" };   // alt: 두 번째 단추(엔딩 편지 = 🗝️ 비밀 수첩)
    const nb = document.getElementById("letterNews"); nb.textContent = alt.label;
    document.getElementById("letterCloseT").textContent = tiled ? "마을로 ▶" : "다 읽었어요";
    if (tiled) {                                                                     // 타일 누르면 그 자리로(hud.gotoAt) · 「+N」은 나머지를 펼침
      const all = [...letter.tiles, ...(letter.more || [])];
      body.onclick = e => {
        if (e.target.closest?.("[data-more]")) { const m = e.target.closest("[data-more]"); m.insertAdjacentHTML("beforebegin", letter.more.map((t, i) => letterTileHtml(t, i, letter.tiles.length + i)).join("")); m.parentElement.classList.add("open"); m.remove(); return; }
        const el = e.target.closest?.("[data-lt]"); if (!el) return; const t = all[+el.dataset.lt]; if (!t?.go) return;
        close(); if (!t.go.app && !t.go.thread) this.closePhone?.(); this.gotoAt(t.go);
      };
    } else body.onclick = null;
    document.getElementById("letterClose").onclick = close; nb.onclick = () => { close(); if (alt.thread) { this.openThread(alt.thread); return; } this.openPhone(); this.openApp(alt.app); };
    let down = false; box.onpointerdown = e => { down = e.target === box; }; box.onclick = e => { if (e.target === box && down) close(); down = false; };   // 바깥 누르기: 뒤로 click이 새지 않게
  }
  /** 시세 칸: 지금 값 + 지난 기록과 비교한 화살표 + 작은 그래프(20초마다 한 점, 최근 16분) */
  priceCell(k) { return priceCellHtml(this.world, k); }
  setWorld(world) {
    this.world = world; this.drawGullRows();
    if (this.gullSel != null) { this.gullSel = null; this.showGullPage(); }           // 새 섬·불러오기: 보던 갈매미 상세는 닫고 목록으로
    this.follow = null; this.seen = null; this.badgeKey = null; this.trayKey = null;   // 새 섬·불러오기: 배지 기준 · 건물 갤러리도 새로
    if (this.callWorld !== world) { this.callWorld = world; if (this.callQ) this.callQ.length = 0; if (this.callCur) { clearInterval(this.callRingT); clearTimeout(this.callT); this.callCur = null; this.callAnswered = false; this.callEl.hidden = true; this.gate?.release("call"); } }   // 다른 섬: 그 섬의 전화는 버림
  }
  /** 📞 연락처·즐겨찾기 값: 갈매미마다 { id, name, icon(직업 그림), bond, stage(정 하트 단계), hungry, sick(병 그림) } — 돈·숫자·하는 일 글은 목록에 안 넣음(상세에서) */
  phoneGulls() {
    return this.world.units.map(u => ({ id: u.unitId, name: u.name, icon: JOBS[u.job]?.icon ?? "🐦", bond: u.bond || 0, stage: bondStage(u.bond), hungry: (u.full ?? 80) < J.HUNGRY, sick: u.sick ? sickDef(u)?.icon || "🤒" : "" }));
  }
  /** 👤 연락처 목록(이름 가나다 순 + 머리글, 줄 = 얼굴 · 이름 · 손쓸 일 그림 · ♥, 오른쪽 📞). 글이 같으면 안 씀(1초마다 불러도 누름이 끊기지 않게) */
  drawGullRows() {
    const w = this.world, html = w.units.length ? contactsHtml(this.phoneGulls(), { follow: this.follow?.unitId ?? null }) : contactsEmptyHtml();   // 갈매미가 없으면 빈 상태 + 🥚 첫 갈매미 부르기
    if (html !== this.contactsNow || !this.list.firstChild) { this.contactsNow = html; this.list.innerHTML = html; }
  }
  /** ⭐ 즐겨찾기(정이 깊은 갈매미 위에서 6마리, 저장 필드 없이 자동): 바뀐 때만 */
  drawFav() {
    const fb = document.getElementById("favBody"), html = favHtml(this.phoneGulls());
    if (html !== this.favNow || !fb.firstChild) { this.favNow = html; fb.innerHTML = html; }
  }
  /** 트레이의 묶음 하나(작은 이름 + 버튼들). 버튼을 담을 칸을 돌려줌 */
  trayGroup(label) { const g = el("div", "tgrp"), box = el("div", "tgb"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label); g.append(el("span", "lab", label), box); this.sub.appendChild(g); return box; }
  /** 칠하기·높이 공통: 붓 크기(1×1 · 3×3 · 5×5 · 7×7, [ ] 키) → 모양(붓·길·네모). ↶ ↷ 🎯은 보조 줄에 */
  addEditTools() {
    const t = this.tools, bb = this.trayGroup("붓 크기");
    this.brushBtns = [1, 3, 5, 7].map(n => { const b = el("button", n === t.brush ? "on" : "", `${n}×${n}`); b.dataset.brush = n; b.onclick = () => t.setBrush(n); bb.appendChild(b); return b; });
    const sb = this.trayGroup("모양");
    for (const [s, label] of [["brush", "🖌️ 붓"], ["line", "〰 길"], ["rect", "▭ 네모"]]) { const b = el("button", t.shape === s ? "on" : "", label); b.dataset.shape = s; b.onclick = () => { t.setShape(s); this.showMode(t.mode, t.mode === "paint" ? t.paintType : t.heightOp); }; sb.appendChild(b); }
  }
  /** 건설 확인창 요약(#cfInfo): 품삯 · 금고 · 금고가 모자라면 경고 · 재료 · 짓는 이 · 못 지으면 '착공 불가'와 까닭. 글이 같으면 안 씀 */
  drawPlan() {
    const p = this.planNow, box = document.getElementById("cfInfo"), w = this.world;
    if (!p || !box) { if (box && box.innerHTML) { box.innerHTML = ""; this.planHtmlNow = ""; } return; }
    let info;
    if (p.relocate) info = relocInfo(w, w.buildings.get(p.relocate), w.moveBuilding(p.relocate, p.ax, p.az, p.rot, { dry: true }));   // ↔ 건물 옮기기(dry: 아무것도 안 바꿈)
    else if (p.move) info = moveInfo(w, p.move, w.moveLandmark(p.move, p.ax, p.az, p.rot, { dry: true }));   // 🚚 지형지물 옮기기(dry: 아무것도 안 바꿈)
    else if (p.bridge) info = bridgeInfo(w, p.ok, p.water);
    else info = planInfo(w, p.defId, w.check(p.defId, p.ax, p.az, p.rot));
    const html = p.relocate ? relocHtml(info) : p.move ? moveHtml(info) : planHtml(info);
    const goText = p.relocate ? "↔ 옮기기" : p.move ? "🚚 옮기기" : "🔨 건설", cfGo = document.getElementById("cfBuild"); if (cfGo.firstChild?.nodeType === 3 && cfGo.firstChild.nodeValue !== goText) cfGo.firstChild.nodeValue = goText;   // 키 힌트(.kbd)는 그대로
    if (html !== this.planHtmlNow) { this.planHtmlNow = html; box.innerHTML = html; }
    const rl = p.move ? "방향 돌리기" : "건물 방향 돌리기"; if (this.cfRot.getAttribute("aria-label") !== rl) { this.cfRot.setAttribute("aria-label", rl); this.cfRot.dataset.tip = p.move ? "시계 방향으로 90° 돌려요" : "건물을 시계 방향으로 90° 돌려요"; }   // 지형지물(동굴·등대·선착장)은 그냥 방향(풍선 도움말도)
    const cfBuild = document.getElementById("cfBuild"); if (cfBuild.disabled !== !info.ok) cfBuild.disabled = !info.ok;
    box.parentElement.classList.toggle("bad", !info.ok);
  }
  /** 갤러리 카드 아래 글(품삯 · 재료)을 금고·물가에 맞춰 고침(바뀐 카드만) */
  drawCardMeta() {
    const w = this.world; if (!this.buildCards) return; const pend = w.economy ? w.wagePending() : 0;
    for (const c of this.buildCards) { const def = BUILDINGS[c.dataset.build]; if (!def || c.dataset.why) continue;
      const m = cardMeta(w, def, pend), meta = c.querySelector(".bmeta"); if (meta && meta.dataset.html !== m.html) { meta.dataset.html = m.html; meta.innerHTML = m.html; c.classList.toggle("short", m.short); c.setAttribute("aria-label", `${def.name}, ${def.footprint.w}×${def.footprint.d}칸, ${m.text}`); } }
  }
  /** 건물 카드 하나: 사진(실제 모델) + 크기 딱지 + 이름 + 재료(잠겼으면 그 이유를 글자로) */
  buildCard(def) {
    const w = this.world, upFrom = def.upgradeFrom && BUILDINGS[def.upgradeFrom], rankLock = (def.rank || 0) > w.rank, locked = rankLock || !!upFrom || !w.builderFor(def), tierName = RARITY[["", "common", "rare", "epic", "legend"][def.tier]].name;
    const who = def.builtBy === "carpenter" ? "🪚 목수" : "🔨 건축가", size = `${def.footprint.w}×${def.footprint.d}`;
    const cost = Object.entries(def.cost || {}).filter(([, n]) => n > 0).map(([k, n]) => `${E.ITEM_ICON[k] ?? k}${n}`).join(" ") || "재료 없음";
    const why = upFrom ? `${upFrom.name}에서 업그레이드${rankLock ? ` · ★${def.rank}부터` : ""}` : rankLock ? `★${def.rank}부터` : locked ? `${who} 필요` : def.winterOnly && w.season !== "winter" ? "❄️ 겨울에만" : "";   // 잠긴 이유는 글자로(🔒 딱지는 사진 위에)
    const b = el("button", "bcard" + (locked ? " locked" : "")); b.dataset.build = def.id; b.dataset.cat = buildCatOf(def); if (def.deco) b.dataset.dg = decoGroupOf(def);
    // 사진: 미리 찍어 둔 그림을 먼저, 못 읽으면 그 자리에서 찍어 줌(그동안은 빈 칸이 반짝임). 한 번 만든 <img>는 다시 그려도 그대로 씀
    this.thumbImgs ||= new Map(); let pic = this.thumbImgs.get(def.id);
    if (!pic) {
      pic = el("span", "bimg"); const img = new Image(); img.alt = ""; img.decoding = "async"; img.draggable = false;
      img.onload = () => pic.classList.add("ok");
      img.onerror = () => { img.onerror = null; this.thumbs?.request(def.id).then(u => { if (u) img.src = u; }); };
      pic.appendChild(img); this.thumbImgs.set(def.id, pic);
      if (this.thumbs) img.src = this.thumbs.url(def.id);
    }
    const meta = el("span", "bmeta"), m = cardMeta(w, def);                         // 아래 글: 잠긴 까닭 또는 품삯 · 재료(금고가 모자라면 주황 숫자 — drawCardMeta가 금고에 맞춰 고침)
    if (why) { meta.textContent = why; b.dataset.why = why; } else { meta.innerHTML = m.html; meta.dataset.html = m.html; b.classList.toggle("short", m.short); }
    b.append(pic, el("span", "bsz", size), el("span", "bnm", def.name), meta); if (locked) b.append(el("span", "block", "🔒"));
    b.setAttribute("aria-label", why ? `${def.name}, ${size}칸, 재료 ${cost}, ${locked ? "잠김: " : ""}${why}` : `${def.name}, ${size}칸, ${m.text}`);
    b.dataset.tip = `${def.name} ${size}칸 · ${w.economy ? `품삯 🪙${m.wage} · ` : ""}재료 ${cost} · ${def.tier > 1 ? tierName + " 이상 " : ""}${who}가 지어요${def.note ? ` · ${def.note}` : ""}${def.price ? ` · 다 지으면 시장에서 🪙${w.economy ? w.housePrice(def.id) : def.price}에 팔려요` : ""}${rankLock ? ` · ${starNeedText(def.rank)} 되면 열려요` : locked ? " · 지금은 못 지어요" : ""}`;
    b.onclick = upFrom ? () => this.status(`${def.name}은 바로 못 지어요 · 다 지은 ${upFrom.name}을 눌러 업그레이드해요${rankLock ? ` · ★${def.rank}부터` : ""}`, { kind: "info" }) : () => this.tools.setMode("build", def.id); return b;
  }
  /** 건물 갤러리: 잠금·계절이 바뀔 때만 카드를 다시 만들고, 고르기만 했으면 표시만 바꿈(사진이 깜빡이지 않고 밀어 둔 자리도 그대로) */
  drawBuildTray(arg) {
    const w = this.world, defs = galleryOrder(Object.values(BUILDINGS).filter(d => d.menu !== false && galleryShows(d, w.rank)));   // 은행·예전 건물은 메뉴에서 뺌. 장식은 갈래끼리 모아서
    const key = `${w.rank}|${w.season}|${defs.map(d => w.builderFor(d) ? 1 : 0).join("")}`;
    if (key !== this.trayKey || w !== this.trayWorld) { this.trayKey = key; this.trayWorld = w; this.buildCards = defs.map(d => this.buildCard(d)); }
    for (const c of this.buildCards) { const on = c.dataset.build === arg; c.classList.toggle("on", on); c.setAttribute("aria-pressed", String(on)); }
    this.sub.append(...this.buildCards); this.filterBuild(); this.drawCardMeta();
  }
  filterBuild() {
    for (const b of this.catBtns) { const on = b.dataset.cat === this.buildCat; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }
    const deco = this.buildCat === "deco"; this.edeco.hidden = !deco;
    for (const b of this.decoBtns) { const on = b.dataset.dg === this.decoCat; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }
    for (const c of this.buildCards || []) c.hidden = (this.buildCat !== "all" && c.dataset.cat !== this.buildCat) || (deco && this.decoCat !== "all" && c.dataset.dg !== this.decoCat);
  }
  showMode(mode, arg) {
    document.getElementById("houseCard").hidden = true;                             // 도구를 바꾸면 집 카드는 닫음
    const dm = mode === "view" ? "browse" : "edit"; if (document.body.dataset.mode !== dm) document.body.dataset.mode = dm;   // 평소(browse) · 건설 모드(edit): 배치는 CSS가
    if (this.ic) this.syncInfo();                                                   // 휴대폰: 건설 중엔 따라가기 카드를 한 줄로 접음(바로)
    if (mode !== "view") this.lastEdit = mode;
    this.modeBtns.forEach(b => { const on = b.dataset.mode === mode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    if (mode === "view" && this.tools.hand) this.tools.setHand(false);
    const terrain = mode === "paint" || mode === "height", nature = mode === "nature", sub = this.sub;
    if (!terrain && this.tools.cross) this.tools.setCross(false);                   // 십자선은 칠하기·높이에서만(켜 둔 채 짓기로 가면 누르기가 안 먹던 것)
    // 보조 줄: 도구에 맞는 것만
    this.ecats.hidden = mode !== "build"; this.ehint.hidden = mode !== "demolish" && mode !== "move";
    if (!this.ehint.hidden) { this.ehint.textContent = mode === "move" ? "↔ 건물을 들고 자리를 눌러요" : "🧹 건물을 누르면 철거할지 한 번 더 물어요"; this.ehint.dataset.mode = mode; } this.crossBtn.hidden = !terrain; this.crossBtn.classList.toggle("on", this.tools.cross);
    const tap = tapTool(mode, nature ? natureAction(arg).kind : null);             // 톡 = 고르기 · 끌기 = 화면 옮기기 도구: ✋가 필요 없음(켜 둔 채 오면 끔 — 켜져 있으면 톡이 안 먹음)
    if (tap && this.tools.hand) this.tools.setHand(false);
    this.handBtn.hidden = mode === "view" || tap;
    this.undoBtns[0].hidden = this.undoBtns[1].hidden = !terrain && !nature && mode !== "build" && mode !== "move"; this.undoBtns[0].disabled = !this.tools.history.length; this.undoBtns[1].disabled = !this.tools.redoStack.length;   // 짓기에서도 ↶: 방금 놓은 공사장을 무름(편의성 점검 8번)
    this.showCamPills(mode);
    this.auxSep.hidden = this.handBtn.hidden && this.undoBtns[0].hidden && this.crossBtn.hidden;   // 앞에 단추가 없으면 칸막이도 숨김
    this.gridBtn.hidden = this.gridChip.hidden = mode === "view";                   // ▦ 격자(G)도 건설 모드에서만
    // 트레이: 같은 도구 안에서 고르기만 했으면 밀어 둔 자리를 지킴
    const keep = mode === this.shownMode ? [sub.scrollLeft, sub.scrollTop] : null; this.shownMode = mode;
    sub.replaceChildren(); sub.hidden = !(terrain || nature || mode === "build"); sub.dataset.kind = mode;
    if (nature) this.drawNatureTray(arg);
    if (mode === "height") {
      this.lastHeight = arg; const ob = this.trayGroup("높이 바꾸기");
      for (const [op, label] of [["raise", "⬆ 올리기"], ["lower", "⬇ 내리기"], ["smooth", "〰 다듬기"], ["flatten", "▬ 평평하게"], ["level", "🎚️ 단 맞추기"]]) {
        const b = el("button", op === arg ? "on" : "", label); b.dataset.op = op; b.onclick = () => this.tools.setMode("height", op); ob.appendChild(b); }
      if (arg === "level") { const lb = this.trayGroup("맞출 높이"); for (const hgt of [0, 0.5, 1, 1.5, 2]) { const b = el("button", this.tools.levelH === hgt ? "on" : "", `${hgt} m`); b.dataset.level = hgt; b.onclick = () => { this.tools.levelH = hgt; this.showMode("height", "level"); }; lb.appendChild(b); } }
      this.addEditTools();
      this.status(arg === "level" ? `🎚️ 문지른 곳을 ${this.tools.levelH} m 높이로 맞춰요` : "⛰️ 누를 때마다 0.5 m씩 올리거나 내려요");
    }
    if (mode === "paint") {
      this.lastPaint = arg; const pb = this.trayGroup("바닥");
      for (const t of GROUND_TYPES) { const b = el("button", t === arg ? "on" : ""); b.dataset.ground = t;
        const sw = el("span", "sw"); sw.style.background = hex(GROUND_STYLE[t].colors[0]); b.append(sw, GROUND_STYLE[t].label);
        b.onclick = () => this.tools.setMode("paint", t); pb.appendChild(b); }
      this.addEditTools();
    }
    if (mode === "build") {
      this.lastBuild = arg;
      // 건축가가 없을 때: 첫 갈매미가 목수라(population.js) 시설은 지을 수 있고 집만 못 지음 → 집만 짚어 줌. 갈매미가 하나도 없으면 소환부터
      if (!this.world.units.some(u => u.job === "builder")) this.status(this.world.units.length ? "🏠 집은 🔨 건축가가 지어요. 📞 전화에서 🥚 새 갈매미를 불러 보세요" : "📞 전화에서 🥚 새 갈매미를 먼저 불러 보세요");
      this.drawBuildTray(arg);                                                      // 건물 돌리기는 자리를 정하면 뜨는 확인 막대에(R 키는 그대로) · ⚡ 바로 완공은 설정 → 🛠️ 개발자
    }
    if (mode === "demolish") this.status("🧹 철거: 없앨 건물을 톡 누르면 철거할지 한 번 더 물어요 · 끌면 화면 이동 · 다 지은 건물은 되돌릴 수 없어요");
    if (mode === "move" && !this.tools.lift) this.status("↔ 옮기기: 건물을 톡 눌러 들고, 놓을 자리를 톡 눌러요. 공짜고 ↶로 되돌려요");
    if (keep) { sub.scrollLeft = keep[0]; sub.scrollTop = keep[1]; }
    else { sub.scrollLeft = sub.scrollTop = 0; }                                    // 다른 도구로 바꾸면 처음부터(세로 폰: 높이에서 밀어 둔 채 칠하기로 오면 「바닥」 묶음이 왼쪽 밖에 숨던 것)
    if (!keep && nature) { const c = this.natCards?.find(x => x.dataset.nat === arg); if (c && (c.offsetLeft + c.offsetWidth > sub.clientWidth || c.offsetTop + c.offsetHeight > sub.clientHeight)) { sub.scrollLeft = Math.max(0, c.offsetLeft - 8); sub.scrollTop = Math.max(0, c.offsetTop - 8); } }   // 들어올 때: 고른 도구가 보이게
    if (!keep && mode === "build") { const c = this.buildCards.find(x => x.dataset.build === arg && !x.hidden); if (c) { sub.scrollLeft = Math.max(0, c.offsetLeft - 8); sub.scrollTop = Math.max(0, c.offsetTop - 8); } }   // 들어올 때: 고른 건물이 보이게
    if (mode === "height" && arg === "level" && this.shownOp !== "level") { const g = sub.querySelector("[data-level]")?.closest(".tgrp"); if (g) { sub.scrollLeft = Math.max(0, g.offsetLeft - 64); sub.scrollTop = Math.max(0, g.offsetTop - 64); } }   // 🎚️ 단 맞추기를 고르면 「맞출 높이」가 바로 보이게(세로 폰은 옆으로 미는 한 줄)
    this.shownOp = mode === "height" ? arg : null;
  }
  /** 🌳 자연·지형 트레이: 묶음(심기·놓기 · 치우기 · 땅 · 옮기기)마다 카드(아이콘 + 이름 + 값·한도). 파기·메우기를 고르면 붓 크기·모양도 */
  drawNatureTray(arg) {
    const w = this.world, info = w.customInfo(), tools = natureToolsFor(info), a = natureAction(arg); this.lastNature = arg; this.natCards = [];
    for (const [g, label] of NATURE_GROUPS) {
      const list = tools.filter(t => t.group === g); if (!list.length) continue; const box = this.trayGroup(label);
      for (const t of list) {
        const b = el("button", "ncard"), m = natureCard(t, info), on = t.arg === arg; b.dataset.nat = t.arg; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on));
        b.append(el("span", "ni", t.icon), el("span", "nn", t.name), el("span", "nm", m.meta)); b.dataset.tip = `${t.icon} ${t.name} ${t.verb}: ${t.tip}`;
        b.classList.toggle("off", m.off); b.classList.toggle("short", !!m.short); b.setAttribute("aria-label", `${t.name} ${t.verb}, ${m.meta}`);
        b.onclick = m.off ? () => this.status(`${t.icon} ${t.name}: ${m.why}`) : () => this.tools.setMode("nature", t.arg);
        box.appendChild(b); this.natCards.push(b);
      }
    }
    if (a.kind === "dig" || a.kind === "fill") this.addEditTools();
    const t = tools.find(x => x.arg === arg); if (t) this.status(`${t.icon} ${t.name} ${t.verb}: ${t.tip}${a.kind === "move" ? " · 자리를 톡 누르고 🚚 옮기기 · 끌면 화면 이동" : a.kind === "dig" || a.kind === "fill" ? "" : " · 누르거나 끌어서"}`);
  }
  /** 자연·지형 카드 아래 글(값·한도·금고 모자람)을 금고·수에 맞춰 고침(바뀐 카드만) */
  drawNatureMeta() {
    if (!this.natCards?.length) return; const info = this.world.customInfo(), tools = natureToolsFor(info);
    for (const c of this.natCards) { const t = tools.find(x => x.arg === c.dataset.nat); if (!t) continue; const m = natureCard(t, info), nm = c.querySelector(".nm");
      if (nm.textContent !== m.meta) { nm.textContent = m.meta; c.setAttribute("aria-label", `${t.name} ${t.verb}, ${m.meta}`); } c.classList.toggle("short", !!m.short); }
  }
  /** 꾸미기로 낸 돈·돌려받은 돈을 금고 칩 옆에 잠깐(3초, 이어서 하면 합쳐서) */
  customSpent(e) { this.vaultSpent((e?.refund || 0) - (e?.cost || 0)); }
  /** 금고 칩 옆 ±n(꾸미기·설계비·품삯을 한 합으로, VF_SUM_MS 안에 이어서 나가면 합침). count: 칩 숫자가 줄어드는 움직임 + 잠깐 빨간 글(설계비·품삯) */
  vaultSpent(d, { count = false } = {}) {
    if (!d) return;
    const sum = (this.spendSum ||= makeSpendSum(VF_SUM_MS)).add(d, performance.now()).sum;
    let s = this.chipVault.querySelector(".vspend"); if (!s) { s = el("span", "vspend"); s.setAttribute("aria-hidden", "true"); this.chipVault.appendChild(s); }
    s.textContent = chipSpendText(sum); s.dataset.sign = sum > 0 ? "plus" : "minus"; s.hidden = !sum;
    clearTimeout(this.spendT); this.spendT = setTimeout(() => { s.hidden = true; this.spendSum.reset(); }, VF_SUM_MS);
    if (count) this.countVault(-d);
  }
  /** 보상(ui/rewardView.js small): +n이 금고 칩으로 날아가는 동안 칩은 들어오기 전 값으로 잠깐 둠(ms 뒤엔 저절로 지금 값). 닿으면 vaultSpent(+n, { count: true })가 올려 셈 */
  holdVault(n, ms = 2000) {
    const w = this.world; if (!w?.economy || !this.chipParts || !(n > 0)) return;
    this.countShown = Math.floor(w.bank?.vault ?? 0) - n; this.countEnd = performance.now() + ms; bigPut(this.chipParts.vv, this.vaultBig(this.countShown));
  }
  /** 칩 숫자: 지금 보이는 값(또는 나가기 전 값)에서 금고 값까지 VF_COUNT_MS 동안 줄어듦(n < 0 = 들어온 돈: 올라감 + 초록 글). 움직임 줄이기면 바로 새 값(색 글은 그대로 — 움직임이 아님) */
  countVault(n) {
    const w = this.world, c = this.chipVault; if (!w?.economy || !c || !n) return;
    const cls = n > 0 ? "spent" : "gained"; c.classList.remove("spent", "gained"); c.classList.add(cls); clearTimeout(this.flashT); this.flashT = setTimeout(() => c.classList.remove(cls), VF_FLASH_MS * (n > 0 ? 1 : 1.6));
    const to = Math.floor(w.bank?.vault ?? 0);
    if (document.documentElement.dataset.motion === "reduce") { this.countEnd = 0; this.drawMoneyChips(); return; }
    const from = this.countEnd > performance.now() ? this.countShown : to + n;
    this.countFrom = from; this.countTo = to; this.countT0 = performance.now(); this.countEnd = this.countT0 + VF_COUNT_MS; this.countShown = from;
    if (this.countRaf) return;
    const step = () => {
      const now = performance.now(), k = (now - this.countT0) / VF_COUNT_MS, live = Math.floor(this.world?.bank?.vault ?? this.countTo);
      if (live !== this.countTo) { this.countTo = live; }                         // 세는 동안 금고가 또 바뀌면 그 값으로
      this.countShown = countAt(this.countFrom, this.countTo, k); bigPut(this.chipParts.vv, this.vaultBig(this.countShown));
      if (k < 1) this.countRaf = requestAnimationFrame(step); else { this.countRaf = 0; this.countEnd = 0; this.drawMoneyChips(); }
    };
    this.countRaf = requestAnimationFrame(step);
  }
  /** 🥚 소환 페이지: 지금 부를 수 있는 수(인구 = 집 수) · 단추(못 부르면 꺼짐 + 까닭) · 다음 갈매미 · 자이언트 안내 · 자세히. 글이 같으면 안 씀(5Hz 갱신에 누름·펼침이 끊기지 않게) */
  setSummon(world) {
    const info = world.summonInfo(), btn = summonButton(info), v = summonHtml(info, world.units, (k, t, h, o) => this.more(k, t, h, o), world.formsSeen, [...world.buildings.values()], new Set(Object.keys(world.fame?.forms || {})));
    if (this.summonBtn.textContent !== btn.text) this.summonBtn.textContent = btn.text;
    if (this.summonBtn.disabled !== btn.disabled) this.summonBtn.disabled = btn.disabled;
    const why = document.getElementById("summonWhy"), whyText = v.giantOnly ? "" : btn.why; if (why.textContent !== whyText) why.textContent = whyText; why.hidden = !whyText;
    for (const [id, html] of [["summonHead", v.head], ["summonMid", v.mid], ["summonMore", v.bottom]]) { const e = document.getElementById(id); if (e.dataset.html !== html) { e.dataset.html = html; e.innerHTML = html; } }
  }
  showFollow(u) { if (u) { const hc = document.getElementById("houseCard"); if (!hc.hidden) hc.hidden = true; } this.follow = u; if (this.list) this.drawGullRows(); if (this.ic) this.syncInfo(); }   // 카드는 바로(다음 갱신까지 기다리지 않게)
  /** 🎣 당기기! 버튼: 따라가기 카드 바로 위에 붙여서 보여 줌(입질 동안만). 매 프레임 불러도 바뀔 때만 손댐 */
  showTug(on, secs = 1.5) {
    const b = this.tugBtn; if (b.hidden === !on) return;
    if (on) b.style.setProperty("--tug", `${Math.max(0.1, secs).toFixed(2)}s`);   // 줄어드는 줄은 실제로 남은 시간만큼(자리는 CSS: 카드 바로 위)
    b.hidden = !on; this.giftBtn.disabled = on; if (on) { this.giftPick.hidden = true; this.coach?.moment("tug"); }   // 당기는 동안 선물 판은 비켜 줌(같은 자리)
  }
  /** 🎁 선물 고르는 판(카드 바로 위, 당기기 버튼과 같은 자리라 그동안은 비켜 줌)과 ♥ 쓰다듬기 쉬는 동그라미(gullView petButtonOf). 자주 불러도 바뀔 때만 손댐 */
  showBond(u) {
    const on = !!u && this.tugBtn.hidden, bar = this.bondBar;
    if (!on || u !== this.bondU) this.giftPick.hidden = true;                       // 다른 갈매미로 바꾸면 고르는 판은 닫음
    this.bondU = u; if (bar.hidden === on) bar.hidden = !on;                         // 자리는 CSS(카드 바로 위, 가로 폰은 카드 옆)
    const gp = this.giftPick, gx = String(!gp.hidden); if (this.giftBtn.getAttribute("aria-expanded") !== gx) this.giftBtn.setAttribute("aria-expanded", gx);
    if (gp.parentElement === this.info && (gp.hidden || this.info.classList.contains("mini") || this.form === "landscape")) this.bondBar.prepend(gp);   // 카드 안에 넣어 둔 판: 닫거나 카드를 접으면 제자리(카드 위)로
    if (!u) return;
    const away = !!u.insideBuildingId || u.state === UnitState.Held || !!u.sailing, now = this.world.nowMs?.() ?? Date.now(), p = petButtonOf(u, now, away), b = this.petBtn;
    const fill = p.fill.toFixed(3); if (this.petRing && this.petRing.style.getPropertyValue("--pet") !== fill) this.petRing.style.setProperty("--pet", fill);   // 동그라미가 차는 정도(CSS conic-gradient)
    if (b.classList.contains("cool") !== p.cool) { if (!p.cool && u === this.petU) b.classList.add("pop"); b.classList.toggle("cool", p.cool); }   // 같은 갈매미가 다 쉬었으면 ♥가 톡(다른 갈매미로 바꿀 때는 안 함)
    this.petU = u;
    if (this.petText && this.petText.textContent !== p.text) this.petText.textContent = p.text;
    if (b.getAttribute("aria-label") !== p.aria) b.setAttribute("aria-label", p.aria);
    const dis = p.cool ? "true" : "false"; if (b.getAttribute("aria-disabled") !== dis) b.setAttribute("aria-disabled", dis);
    if (b.disabled !== p.disabled) b.disabled = p.disabled;
    const petFirst = !p.cool && !p.disabled; if (b.classList.contains("iprime") !== petFirst || this.giftBtn.classList.contains("iprime") === petFirst) { b.classList.toggle("iprime", petFirst); this.giftBtn.classList.toggle("iprime", !petFirst); }   // 처음부터 쉬는 중·집 안이어도 선물에 강조색   // 주요 행동: 쓰다듬기(쉬는 중·집 안이면 선물). 자리는 그대로, 강조색만 옮김
  }
  /** 선물 판 자리(가독성 개편 #31): 카드 위에 쌓은 카드 + 판이 화면 60%를 넘으면 판을 카드 안(알약·세 칸·성장 노트 자리, 행동 줄 위)으로 옮김 — 이름·지금·행동 줄은 그대로.
   *  열 때 한 번만 잼(열어 둔 동안 오가지 않게). 가로 폰은 판이 카드 옆이라 그대로 */
  placeGift() {
    const gp = this.giftPick, c = this.info;
    if (gp.hidden || c.hidden || c.classList.contains("mini") || this.form === "landscape" || gp.parentElement === c || !this.ic?.acts) return;
    const h = gp.getBoundingClientRect().height;
    if (!giftSwaps(c.getBoundingClientRect().top, h, innerHeight)) return;
    c.insertBefore(gp, this.ic.acts);
    if (gp.getBoundingClientRect().height < h * GIFT_IN_MIN) this.bondBar.prepend(gp);   // 카드 안에서 판이 카드 위에 있을 때보다 훨씬 낮아지면(360×640을 크기 120%로: 115 → 38px, 고를 선물이 안 보임) 카드 위 그대로
  }
  /** 선물 고르는 판: 내 주머니(주운 반짝이·도장 선물·답례 물건). 조금 친해지면(하트 1개부터) 좋아하는 것을 ♥로 앞에(gullView.js giftPickHtml) */
  drawGifts() {
    const u = this.follow; if (!u) { this.giftPick.hidden = true; return; }
    const html = giftPickHtml(u, this.world); if (html !== this.giftHtml || !this.giftPick.firstChild) { this.giftHtml = html; this.giftPick.innerHTML = html; }
  }
  /** 도감(낚은 물고기)·가방(건진 물건): 이제 갈매폰 안 페이지(‹ 뒤로 = 폰 홈) */
  showDex(on) {
    if (on) { if (this.phone.hidden) this.openPhone(); this.openApp("dex"); }
    else if (this.app === "dex") this.openApp(null);
  }
  drawDex() {
    const w = this.world, body = document.getElementById("dexBody"), cnt = dexCounts(w);
    body.innerHTML = dexHeadHtml(cnt);                                             // 머리: 물고기 n/N(막대) · 기증 · 하늘 · 가방 — 묶음은 저마다 접기(펼침은 기억)
    const held = stashTotals(w);                                                   // 갈매미들이 각자 가진 것(소지품) — 내 것이 아니라 보기만
    const fold = (key, title, note) => { const t = el("div"); t.innerHTML = this.more(key, title, "", { note }); const d = t.firstElementChild; body.append(d); return d.querySelector(".more-b"); };
    let box = body;
    const sec = (title, list, count, extra, more) => {
      const g = el("div", "dexgrid");
      for (const it of list) { const n = count(it), c = el("div", "dexcell" + (n ? "" : " unknown"));
        c.style.borderColor = RARITY[it.rarity].color;
        const ss = it.season ? SEASONS[it.season] : null, now = it.season && it.season === w.season;
        c.append(el("b", "", n ? it.name : "???"), el("span", "", `${RARITY[it.rarity].name}${n ? ` · ${n}개` : ""}`), el("span", "dim", n ? extra(it) : ""));
        if (ss) { const t = el("span", "season" + (now ? " now" : ""), `${ss.icon} ${ss.name}에만${now ? " · 지금!" : ""}`); c.append(t); }
        more?.(it, c, n); g.append(c); }
      box.append(g);
    };
    box = fold("dex.fish", "🐟 물고기 도감", `${cnt.fish}/${cnt.fishAll}`);
    sec("", FISH, f => w.collection[f.id] || 0,
      f => f.rarity === "common" ? `음식 +${f.food}` : `보물 🪙${f.price}${held[f.id] ? ` · 갈매미들이 ${held[f.id]} 가짐` : ""}`,
      (f, c, n) => {                                                               // 수족관: 크기 기록·메달(다음 메달까지) · 기증됨
        const m = n ? fishMedal(f, w.fishRecord[f.id]) : 0;
        if (m) { const t = medalLine(f, w.fishRecord[f.id]); c.classList.add("m-" + MEDALS[m].id); c.append(el("span", "rec", t.now)); if (t.next) c.append(el("span", "dim", t.next)); }
        if (w.donated[f.id]) c.append(el("span", "donated", "🐠 기증됨"));
      });
    {                                                                              // 수족관 기증 현황(물고기 도감 바로 아래)
      const have = donatedCount(w.donated), next = DONATE_GIFTS[w.donateGifts], gift = next && ITEMS.find(i => i.id === next.item);
      box.append(el("p", "dim aqua", !w.aquariumB() && !have ? "🐠 별 2개 마을이 되어 수족관을 지으면, 처음 낚은 귀한 물고기를 한 마리씩 기증해요."
        : `🐠 수족관 기증 ${have}/${DONATE_KINDS.length}종 · ${next ? `다음 기념 선물: ${next.label} 기증하면 ${gift?.name ?? "선물"}` : "기념 선물을 모두 받았어요!"}`));
    }
    {                                                                              // 금메달 기념 가구(기증 현황 아래)
      const next = MEDAL_GIFTS[w.medalGifts], gift = next && ITEMS.find(i => i.id === next.item);
      box.append(el("p", "dim aqua", `🥇 금메달 ${cnt.gold}/${cnt.fishAll}종 · ${next ? `${next.label}이면 기념 가구 ${gift?.name ?? ""}` : "기념 가구를 모두 받았어요!"}. 🥈은 큰 쪽 절반, 🥇은 아주 큰 것`));
    }
    box = fold("dex.bag", "🎁 가방", `${cnt.bag}/${cnt.bagAll}`);
    sec("", ITEMS, i => w.items[i.id] || 0,
      i => i.furniture ? "가구 · 🎒 배낭의 집에 놓기에서 아무 집에나" : (i.tree || ITEMS.find(o => o.id === i.rareOf)?.tree) ? `🌲 나무를 흔들면 아주 드물게 · ${GIFT_CAT_NAME[giftDef(i.id)?.cat] || "선물거리"}` : i.rareOf ? `🌟 드문 반짝이 · ${GIFT_CAT_NAME[giftDef(i.id)?.cat] || "선물거리"}` : i.gift ? `선물 · ${GIFT_CAT_NAME[giftDef(i.id)?.cat] || "선물거리"}` : `🪙${i.price}${held[i.id] ? ` · 갈매미들이 ${held[i.id]} 가짐` : ""}`);
    {                                                                              // 하늘 기록: 드문 하늘을 본 횟수
      box = fold("dex.sky", "🌈 하늘 기록", `${cnt.sky}/${cnt.skyAll}`); const g = el("div", "dexgrid skydex");
      for (const [k, d] of Object.entries(SKY_EVENTS)) { const n = w.skySeen[k] || 0, c = el("div", "dexcell" + (n ? "" : " unknown")); c.dataset.sky = k;
        c.append(el("b", "", n ? `${d.icon} ${d.name}` : "???"), el("span", "", n ? `${n}번 봤어요` : "아직 못 봤어요"), el("span", "dim", SKY_HINT[k])); g.append(c); }
      box.append(g);
    }
    box = fold("dex.note", "ℹ️ 도감 읽는 법", "");
    box.append(el("p", "dim", "🎁 주머니에 모은 반짝이와 도장 선물은 갈매미를 따라가며 건네요. 갈매미가 모은 것은 그 갈매미의 소지품이에요."));
    box.append(el("p", "dim", "🌟 분홍빛으로 반짝이는 것은 드문 반짝이예요. 일곱 번에 한 번쯤 보통 반짝이 대신 귀한 모습으로 나와요."));
    box.append(el("p", "dim", "계절 물고기와 물건은 그 계절에만 나와요. 물건은 갈매미가 낚시하거나 바닷가에서 먹이를 잡다가 주워요."));
  }
  setQuality(mode) { if (!mode) return; for (const b of this.qBox.children) b.classList.toggle("on", b.dataset.q === mode); document.getElementById("qualityNote").textContent = QUALITY_NOTE[mode]; }
  /** 알림 한 줄. status(글) = 버튼·도구 안내: 바로 바꿔 보여 줌(빈 글이면 안내만 지움 — 도구를 바꿀 때 낡은 안내가 남지 않게).
   *  status(글, { kind, queue: true }) = 마을 소식: 보이는 것을 덮지 않고 차례로(대기 최대 3개, 같은 글이 이어지면 ×2로 묶음), 지난 알림에 남김.
   *  full: true = 차례를 기다리는 소식이라도 꼬리말까지 다 보임(처음 켤 때 안내처럼 할 일이 꼬리에 있는 글)
   *  kind: info(파랑) · good(초록) · warn(주황) · error(빨강) — 왼쪽 색 띠(색만으로 알리지 않게 글 앞에 이모지가 붙어 옴) */
  status(text, opt) {
    const kind = opt?.kind || "info", at = opt?.at || null, act = opt?.act || null;                      // at = 누르면 갈 곳 { u: 갈매미 id } | { b: 건물 id }(qolViews.noteTarget · 편의성 점검 5번)
    if (opt?.queue) return this.notify(text, kind, !!opt.full, at, opt.who || null);
    if (!text) { if (this.toastCur && !this.toastCur.q) this.toastEnd(); return; }
    const now = performance.now();
    if (this.gate?.isBusy() && !this.gate.fresh(now) && document.body.dataset.mode !== "edit") return this.notify(text, kind, true, at);   // 알림 미루기: 누른 지 오래인데 오는 바로 알림(변신 시작·소동 등)은 마을 소식처럼 판이 닫힌 뒤로(건설 안내·방금 누른 대답은 바로)
    if (opt?.kind === "warn" || opt?.kind === "error") this.logNote(text, kind, at);
    const roomy = !!this.gate?.isBusy() || this.toastQ.length > 3;               // 판이 열려 있거나, 닫힌 뒤 아직 다 못 꺼냈으면 더 많이 기다림(버리지 않게)
    if (this.toastCur?.q) this.toastQ.unshift(this.toastCur);                     // 보이던 소식은 맨 앞으로 되돌려 안내 다음에 다시
    for (let cap = roomy ? GATE_MAX : 3, i; this.toastQ.length > cap && (i = this.toastQ.findLastIndex(x => x.kind !== "warn" && x.kind !== "error")) >= 0;) this.toastQ.splice(i, 1);   // 넘치면 뒤쪽 소식부터(주의는 남김 · 지난 알림엔 남음)
    this.toastShow({ text, kind, q: false, n: 1, at, act }, document.body.dataset.mode === "edit" ? 4000 : 6000);   // 건설 중 안내는 4초(화면을 덜 가리게)
  }
  notify(text, kind = "info", full = false, at = null, who = null) {
    if (!text) return; this.logNote(who ? `${who.name}: ${text}` : text, kind, who ? { thread: who.room } : at);
    const cur = this.toastCur;
    if (cur?.q && cur.text === text) { cur.n++; if (atKey(cur.at) !== atKey(at)) cur.at = null; this.toastShow(cur, this.toastMs(cur)); return; }   // 같은 소식이 이어지면 ×2, ×3(대상이 다르면 누르기 없음)
    queueToast(this.toastQ, { text, kind, q: true, n: 1, full, at, ...(who ? { who } : {}) }, { held: !!this.gate?.isBusy() });   // 너무 밀리면 주의가 아닌 오래된 것부터 버림(지난 알림엔 남음) · 판이 열린 동안은 8개까지 기다리고 같은 글은 어디에 있든 묶음
    if (!this.toastCur) this.toastNext();
  }
  /** 알림 미루기(overlayGate.js): 지금 플레이어가 읽는 카드·판(없으면 null) */
  readingSurface() {
    const $ = id => document.getElementById(id), open = e => !!e && !e.hidden && e.getClientRects().length > 0, b = document.body;
    if (open($("houseCard"))) return "card";                                       // 건물·집·손님·부두 카드
    if (this.phone && !this.phone.hidden) return "phone";                          // 갈매폰과 앱(은행·역할 앱·도장 가게 포함)
    if (b.classList.contains("inroom")) return "room";
    for (const id of ["letter", "ask", "cloudAsk"]) if (open($(id))) return "modal";
    const ld = $("loading"); if (ld && !ld.hidden && !ld.classList.contains("done") && getComputedStyle(ld).display !== "none") return "modal";
    if (open(this.giftPick)) return "gift";                                        // 🎁 선물 판
    if (this.phoneForm && open(this.info) && !this.info.classList.contains("mini")) return "gull";   // 휴대폰에서 펼친 갈매미 카드(접힌 한 줄·넓은 화면의 왼쪽 아래 카드는 위쪽 알림과 안 겹쳐 빼 둠)
    if (b.dataset.mode === "edit" && open($("sub"))) return "build";             // 건설 갤러리
    return null;
  }
  initGate() {
    const g = this.gate = makeOverlayGate({ probe: () => this.readingSurface() });
    g.count("toast", () => this.toastQ.filter(x => x.q).length);
    addEventListener("pointerdown", e => { const t = e.target, k = tapKind(!!g.isBusy(), { button: !!t?.closest?.("button, [role=button], a, [data-gift]"), canvas: t?.tagName === "CANVAS" }); if (k) g.tap(performance.now(), k.inPanel); }, true);   // 판 안 단추·섬을 누른 직후의 대답은 미루지 않음(판 글을 읽거나 끌어 내리는 누름은 셈 안 함)
    addEventListener("keydown", () => g.tap(performance.now()), true);
    const bd = this.gateBadge = document.createElement("div"); bd.id = "gateBadge"; bd.hidden = true; bd.setAttribute("role", "status"); document.body.appendChild(bd);
    setInterval(() => this.gateTick(), 250);
  }
  /** 0.25초마다: 판이 열리면 보이던 마을 소식을 되돌리고, 닫히면 잠깐 뒤 기다리던 것을 차례로 · 오래 열려 있으면 🔔 n */
  gateTick() {
    const g = this.gate, now = performance.now(); g.tick(now);
    if (g.isBusy()) { if (this.toastCur?.q && requeueToast(this.toastQ, this.toastCur)) { clearTimeout(this.msgT); this.msgT = 0; this.toastCur = null; this.msg.hidden = true; } }
    else if (!this.toastCur && this.toastQ.length && g.ready(now) && !this.msgT) this.toastNext();
    this.placeGateBadge(g.badge(now)); this.callTick();
  }
  /** 🔔 n 표: 칩 줄 아래 왼쪽 → 오른쪽 → 화면 왼쪽 위 중 열린 판과 겹치지 않는 첫 자리. 자리가 없으면 안 띄움(닫히면 차례로 보임) */
  placeGateBadge({ show, n }) {
    const bd = this.gateBadge; if (!show) { if (!bd.hidden) bd.hidden = true; return; }
    const t = badgeText(n); if (bd.textContent !== t) { bd.textContent = t; bd.setAttribute("aria-label", badgeLabel(n)); }
    const wasHidden = bd.hidden; if (wasHidden) bd.hidden = false;
    const r = bd.getBoundingClientRect(), w = r.width, h = r.height, rect = id => { const e = document.getElementById(id); return e && !e.hidden && e.getClientRects().length ? e.getBoundingClientRect() : null; };
    const ch = rect("chips"), y = (ch ? ch.bottom : 8) + 8, L = ch ? ch.left : 8, R = innerWidth - 8;
    const box = (x, yy) => ({ left: x, top: yy, right: x + w, bottom: yy + h });
    const cands = [box(8, 8), box(L, y), box(R - w, y), box(8, y)];   // 넓은 화면: 알림 줄이 뜨던 왼쪽 위 · 휴대폰: 칩 줄과 겹치면 그 아래
    const avoid = ["houseCard", "phone", "giftPick", "info", "letter", "ask", "cloudAsk", "chips", "minimap", "homeBtn", "menuBtn", "coach", "goalLine"].map(rect);
    if (document.body.dataset.mode === "edit") avoid.push(rect("tools"), rect("ebar"), rect("sub"));
    const spot = badgeSpot(cands, avoid, { left: 0, top: 0, right: innerWidth, bottom: innerHeight });
    if (!spot) { bd.hidden = true; return; }
    bd.style.left = `${Math.round(spot.left)}px`; bd.style.top = `${Math.round(spot.top)}px`;
  }
  /** 머무는 시간: 마을 소식(차례 알림)은 아이콘 + 짧은 낱말만이라 빨리(정신없음 정리: 3~3.8초) · 버튼·도구의 대답, 꼭 읽을 안내(full), 누를 곳이 있는 소식은 예전대로 */
  toastMs(it) { if (it.q && !it.full && !it.who && !it.at && !it.act) { const n = toastShort(it.text).length; if (n <= 24) return n > 14 ? TOAST_NEWS_MS[1] : TOAST_NEWS_MS[0]; }   // 짧은 소식만 빨리 · 누를 곳이 있거나(at·act) 보이는 글이 긴 것은 예전대로
    return toastHtml(it.text, { keepTail: !it.q || it.full }).len > 40 ? 6500 : 4500; }
  toastShow(it, ms) {
    this.toastCur = it; const t = it.who ? faceStripHtml(it) : toastHtml(it.q && !it.full && !it.at && !it.act ? toastShort(it.text) : it.text, { keepTail: !it.q || it.full, count: it.n });   // 마을 소식: 아이콘 + 굵은 머리 낱말만(꼬리말은 지난 알림에서)   // 💬 메시지: 보낸 이 얼굴 + 이름 + 한 줄(설계 m06)   // 아이콘 + 핵심 낱말 굵게 · 마을 소식의 긴 꼬리말은 지난 알림에서만
    if (this.msgHtml !== t.html) { this.msgHtml = t.html; this.msg.innerHTML = t.html; } this.msg.dataset.kind = it.kind; this.msg.hidden = false;
    if (!!it.who !== this.msg.classList.contains("face")) this.msg.classList.toggle("face", !!it.who);
    const go = it.act?.label || (it.who ? "💬 대화방 열기" : it.at && atLabel(this.world, it.at));   // 누르면 그곳으로(따라가기 · 건물): 그때만 손가락을 받음(CSS #msg[data-go])
    if (go) { this.msg.dataset.go = go; this.msg.title = `누르면 ${go}`; this.msg.setAttribute("role", "button"); } else if (this.msg.dataset.go != null) { delete this.msg.dataset.go; this.msg.removeAttribute("title"); this.msg.removeAttribute("role"); }
    clearTimeout(this.msgT); this.msgT = setTimeout(() => this.toastEnd(), ms);
  }
  /** 확인 카드 자리(편의성 점검 4번): 고스트가 아래 카드 밑에 숨으면 위(칩 아래)로, 아니면 아래 그대로. 정할 때·화면을 옮길 때(update 5Hz) */
  placeConfirm() {
    const cf = document.getElementById("confirm"); if (cf.hidden) { if (cf.dataset.side) delete cf.dataset.side; this.cfBottom = null; return; }
    const g = this.tools.planScreen?.(); if (!g) return;
    const r = cf.getBoundingClientRect(), side = cf.dataset.side || "bottom";
    if (side === "bottom") this.cfBottom = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };   // 아래에 있을 때 자리를 기억(위로 옮긴 뒤에도 견줄 수 있게)
    const bot = this.cfBottom || { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    const t0 = document.getElementById("chips").getBoundingClientRect().bottom + 56, top = { left: bot.left, right: bot.right, top: t0, bottom: t0 + (bot.bottom - bot.top) };
    const want = cardSideNext(side, g, bot, top, !!this.tools.plan?.follow);         // 마우스를 따라오는 동안은 그대로(커서가 다가가면 카드가 달아나지 않게)
    if (want !== side) { if (want === "top") cf.dataset.side = "top"; else delete cf.dataset.side; }
  }
  /** 알림 대상으로 가기: 갈매미는 따라가기(+ 가까이), 건물은 그 건물로 + 카드. 건설 모드·방 안이면 먼저 둘러보기로. 이미 없으면 안내 */
  gotoAt(at) {
    const w = this.world; if (!at) return false;
    if (at.thread) { this.leaveRoom?.(); this.openThread(at.thread); return true; }   // 💬 대화방(개편 R2)
    if (at.app === "wish") this.moreOpen.set("wish.list", true);                    // 소원 메시지의 🎯 할 일 보기: 접어 둔 소원 모두 보기를 펼친 채로(개편 R3)
    if (at.app === "bag" && at.item) { this.bagSel = at.item; this.bagAsk = null; this.bagHtmlNow = null; }   // 👉 「🎁 ○○가 좋아하는 …」: 배낭을 그 물건을 고른 채로
    if (at.app) { this.leaveRoom?.(); const bank = at.app === "bank" || at.app === "mon" || at.app === "rate"; if (bank) this.bankTab = at.app === "rate" && this.world.monInfo?.() ? "rate" : at.app === "mon" && VIEW.adv ? "mon" : "vault"; this.openPhone(); this.openApp(bank ? "bank" : at.app); return true; }   // 📱 앱(금고·물가 경보 → 은행 앱의 그 탭)
    if (at.x != null && at.z != null) { this.leaveRoom?.(); if (this.tools.mode !== "view") this.tools.setMode("view"); this.onGotoXZ?.(at.x, at.z); return true; }   // 🗝️ 칸 자리(이야기 반짝이·등대·동굴)
    const u = at.u != null ? w.units.find(o => o.unitId === at.u) : null, b = at.b != null ? w.buildings.get(at.b) : null;
    if (b && at.farm && this.onFarm && w.canFarm?.(b)) { this.leaveRoom?.(); if (this.tools.mode !== "view") this.tools.setMode("view"); this.onFarm(b); return true; }   // 🌱 목표 줄 「밭」: 바로 밭 가꾸기로
    if (!u && !b) { this.status("그 갈매미·건물은 이제 없어요", { kind: "info" }); return false; }
    this.leaveRoom?.(); if (this.tools.mode !== "view") this.tools.setMode("view");
    if (u) this.onUnitFollow?.(u); else { this.onGoto?.(b); if (document.getElementById("houseCard").hidden) this.status(`📍 ${atLabel(w, at).replace(/ 가기$/, "")} 왔어요`, { kind: "info" }); }   // 카드가 없는 건물(시장·은행·장식…): 어느 건물로 왔는지 한 줄
    return true;
  }
  toastEnd() { clearTimeout(this.msgT); this.msgT = 0; this.toastCur = null; this.msg.hidden = true; if (this.toastQ.length) this.msgT = setTimeout(() => { this.msgT = 0; this.toastNext(); }, 220); }   // 잠깐 비웠다가 다음 것
  toastNext() { if (this.toastCur || (this.gate && !this.gate.ready(performance.now()))) return; const it = this.toastQ.shift(); if (it) this.toastShow(it, this.toastMs(it)); }   // 알림 미루기: 읽는 판이 열려 있으면 기다림(gateTick이 닫힌 뒤 꺼냄)
  logNote(text, kind, to = null) {
    this.noteLog.unshift({ text, kind, at: Date.now(), to }); if (this.noteLog.length > 30) this.noteLog.length = 30;
    if (!this.phone.hidden && this.app === "log") this.drawLog();
  }
  /** 🔔 지난 알림(새 것부터) */
  drawLog() {
    const body = document.getElementById("logBody"), key = `${this.noteLog.length}|${this.noteLog[0]?.at}|${this.noteLog[0]?.text}`;
    if (key === this.logKey && body.firstChild) return; this.logKey = key;
    const tm = at => new Date(at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
    body.innerHTML = this.noteLog.length ? this.noteLog.map(n => { const go = n.to && atLabel(this.world, n.to);   // 대상이 아직 있으면 눌러서 그곳으로(›)
      return `<li data-kind="${n.kind}"${go ? ` data-at="${atKey(n.to)}" class="go" role="button" tabindex="0" title="${escHtml(go)}"` : ""}><time>${tm(n.at)}</time><span>${escHtml(n.text)}</span>${go ? `<i class="lgo" aria-hidden="true">›</i>` : ""}</li>`; }).join("")
      : `<li class="dim">아직 지난 알림이 없어요. 마을에서 일이 생기면 여기에 쌓여요.</li>`;
  }
  update(chunkInfo) {
    const w = this.world, inside = w.units.filter(u => u.insideBuildingId).length;
    const building = [...w.buildings.values()].filter(b => b.hits < b.need).length;
    const avg = w.avgFull(), mood = avg < J.HUNGRY ? "😫" : avg > J.OVERFULL ? "😴" : avg >= 60 ? "😋" : "🙂";
    this.stats.innerHTML = `<span>${mood} 포만감 ${avg.toFixed(0)}</span><span>🏠 건물 ${w.buildings.size}${building ? ` (공사 ${building})` : ""}</span><span>🐦 ${w.units.length}마리 · 건물 안 ${inside}</span>` +
      (w.economy ? `<span>🏦 창고 🪵${w.res.wood} 🪨${w.res.stone} 🍗${(w.res.food || 0) + (w.res.fish || 0)}</span>` : `<span>🌳 ${w.res.wood} ⛰️ ${w.res.stone} 🍗 ${w.res.food} 🪙 ${w.res.coins}</span>`);
    this.chunkInfo = chunkInfo;                                                       // 삼각형·fps는 설정 → 🛠️ 개발자(#devStats)에서
    this.drawBadges(); this.shell?.tick();
    this.drawMoneyChips();
    if (this.planNow) this.drawPlan();                                               // 건설 확인창: 품삯·세금으로 금고가 바뀌면 설계비 줄·단추를 다시
    if (this.planNow) this.placeConfirm();                                           // 화면을 옮겨 고스트가 확인 카드 밑으로 가면 카드를 반대쪽으로
    if (document.body.dataset.mode === "edit" && this.tools?.mode === "build") this.drawCardMeta();
    if (document.body.dataset.mode === "edit" && this.tools?.mode === "nature") this.drawNatureMeta();
    const sat = w.avgSat ? w.avgSat() : 50, small = this.phoneForm, p = this.chipParts;
    const hungry = hungerCall(w, J.HUNGRY); this.hungry = hungry;                    // 배고픔: 내가 손쓸 수 있을 때만(시장·저장고가 없을 때) 🐦 칸 낱말이 「😣 배고파요」(예전 따로 뜨던 띠)
    { const c = popCellOf(w.units.length, sat, { hungry: !!hungry, adv: VIEW.adv }); bigPut(p.uv, c.big); cardPut(p.us, this.cellWord(c.word)); toneSet(this.chipPop, c.tone); markPut(this.chipPop, hungry ? "🍗" : moodMark(c.word)); gaugePut(this.chipPop, sat, w.units.length > 0);   // 낱말 대신 얼굴 표정 · 배고픔은 다른 그림(🍗 — 속상함 😣과 모양으로 구분)
      const tip = hungry ? `${josa(hungry.name, "이", "가")} 배고파요. 시장을 지으면 배불러요` : `주민 수와 마을 기분(전체 만족도 ${Math.round(sat)}). 누르면 📞 연락처`; if (this.chipPop.dataset.tip !== tip) this.chipPop.dataset.tip = tip; labelPut(this.chipPop, `주민 ${w.units.length}마리, ${c.word.replace(/^\p{Extended_Pictographic}\uFE0F? /u, "")}`); }
    { const il = isleOf(w); cardPut(p.name, il.name); cardPut(p.day, `${il.day}일째`); const r = document.getElementById("chipRank"), st = starRow(il.stars); cardPut(r, st);
      const al = `${il.name} ${il.day}일째, 마을 별 ${il.stars}개`; if (r.getAttribute("aria-label") !== al) r.setAttribute("aria-label", al); r.dataset.day = String(il.day); }   // 세로 폰·가로 폰: 섬 이름은 접고 별 칸에 날만 작게(CSS ::before)
    const mb = document.getElementById("mapBtn"), mt = small ? "🗺️" : "🗺️ 지도";       // 글자만 바꿈(키 힌트 칸은 그대로)
    if (mb.firstChild?.nodeType === 3) { if (mb.firstChild.nodeValue !== mt) mb.firstChild.nodeValue = mt; } else mb.prepend(mt);
    if (this.timeLabel) this.drawTimeChip();
    if (this.weatherNow) { const wx = this.weatherNow(), t = tempChipOf(w.air, "portrait");   // ☀️ 칸 작은 줄: 「❄️ −4° 눈」(기온 색: 4° 이하 파랑, 24° 이상 주황)
      cardPut(p.ts, `${wx.icon} ${t.text} ${wx.name}`); if ((p.ts.dataset.tone || null) !== t.tone) { if (t.tone) p.ts.dataset.tone = t.tone; else delete p.ts.dataset.tone; }
      markPut(this.chipTime, wx.kind === "clear" ? "" : wx.icon); toneSet(this.chipTime, t.tone);   // 낱말(폭풍) 대신 날씨 그림 — 맑음은 비움(큰 🌙/☀️가 낮밤·맑음을 이미 말함: 밤에 ☀️가 붙지 않게)
      tempPut(this.chipTime, t.tone ? t.text : "");                                  // 춥거나 더울 때만 기온 숫자(「−6°」 — 색만으로 알리지 않게) · 보통 기온은 아무것도 없음
      labelPut(this.chipTime, `${this.timeLabel ? this.timeLabel().replace(/^\S+\s+/u, "") : ""} ${wx.name} ${t.text}`.trim()); }
    this.drawGoal(small);
    if (this.app === "wish" || this.app === "market") { this.appT = (this.appT || 0) + 1; if (this.appT % 5 === 0) this.refreshApp(); }
    if (!this.phone.hidden && this.app && this.app !== "phone" && this.app !== "dex") this.refreshApp();
    if (!this.phone.hidden && this.app === "phone" && this.gullSel == null) this.drawPhoneTop();   // 연락처 머리(🥚 부를 수 있는 수)
    if (!this.phone.hidden && this.app === "phone" && this.gullSel == null && this.phoneTab === "calls") this.drawCalls();   // 📞 최근 통화(받는 중에 온 전화도)
    if (!this.phone.hidden && this.app === "phone" && this.gullSel != null) { this.gdT = (this.gdT || 0) + 1; if (this.gdT % 5 === 0) this.drawGullDetail(); }   // 갈매미 상세: 1초에 한 번, 바뀐 때만
    if (!this.phone.hidden && this.app === "phone" && this.gullSel == null && this.phoneTab === "contacts") this.drawGullRows();   // 👤 연락처: 배고픔·아픔 그림, 정 ♥(바뀐 때만)
    if (!this.phone.hidden && this.app === "phone" && this.gullSel == null && this.phoneTab === "fav") this.drawFav();          // ⭐ 즐겨찾기(바뀐 때만)
    this.syncInfo();                                                               // 따라가는 갈매미 카드(값만 고침)
    this.syncBldCard();                                                            // 건물 카드(공사장·밭·의원·잡화점): 바뀐 칸만
    this.syncGuestCard();                                                          // ⛵ 부두·손님 카드: 바뀐 칸만
  }
  /** 🎯 다음 목표 한 줄(goalLine.js): 1초마다 봄. 한 번 고른 목표는 이뤄지거나 없어질 때까지 그대로 · 이루면 ✓를 1.2초 보이고 다음으로(따로 보상 띠 없음)
   *  처음 안내 중·건설 중·폰이 열렸을 때는 숨김 */
  drawGoal(small) {
    const w = this.world, btn = this.goalBtn; if (!btn) return;
    if (this.goalWorld !== w) { this.goalWorld = w; this.goal = null; this.goalAt = 0; this.goalFlash = false; this.goalText = ""; this.nextGoal = null; this.nextAt = 0; this.pickedGoalKey = null; }
    const now = performance.now();
    if (now >= (this.goalAt || 0) || this.goalSmall !== small) {
      this.goalAt = now + 1000; this.goalSmall = small;
      const fame = this.nextGoal?.src === "fame";                                 // 지금 목표 줄이 평판 목표(pickGoal)를 보이는 중
      if (fame && this.goal && !this.goalFlash && goalStatus(w, this.goal) === "done") { this.goalFlash = true; this.goalAt = now + 1200; this.goalText = nowLineText(w, this.goal, { done: true }); }
      else {
        this.goalFlash = false; this.goal = pickGoal(w, this.goal);                // 평판 목표 고르기는 pickGoal 그대로(famesim과 같음)
        // 👉 목표 줄은 「다음 한 가지」 하나(world/nextGoal.js NEXT_SOURCES 한 표: 🥚 → 떠날 마음 → 🙋 → 🔨 → 📌 → 🎮 → 평판 목표·소원·반짝이… → 🧹)
        //  NEXT_EVERY마다 다시 고름(사이에는 지난 것 그대로). 평판 목표를 보이던 중 그 목표가 기다림이 되거나, 손쓸 수 있는 평판 목표가 지난번 고를 때와 달라지면(새로 생김·바뀜) 바로 다시 고름
        //  nextGoal: null = 아직 안 고름(바로 고름) · false = 골랐지만 없음(목표 줄 숨김, 이때도 NEXT_EVERY를 기다림) · 쓰다듬기·반짝이 줍기·판 시작/끝이면 main.js가 nextAt = 0
        const stale = (fame && isWaitGoal(this.goal)) || this.goalKeyOf(this.goal) !== this.pickedGoalKey;
        if (this.nextGoal == null || now >= (this.nextAt || 0) || stale) { this.nextAt = now + NEXT_EVERY; this.nextGoal = this.nextPick(); }
        const n = this.nextGoal;
        this.goalText = !n ? "" : n.src === "fame" ? nowLineText(w, this.goal) : nextLineText(n);   // 평판 목표는 지금 값(have/need)으로 할 일 말투 · 없으면 빈 글 → 숨김(기다림 글 없음)
      }
    }
    const hide = !!this.coach?.step || document.body.dataset.mode === "edit" || !this.phone.hidden || !this.goalText;
    if (btn.hidden !== hide) btn.hidden = hide;
    if (!hide) cardPut(btn, this.goalText);
  }
  /** 🎯 목표 줄 누름: 「다음 한 가지」를 다시 골라 at이 있으면 그곳으로(gotoAt: 갈매미 따라가기 · 건물 카드 · 칸 자리 · 앱), 평판 목표(at 없음)면 할 일 앱 */
  goalClick() {
    if (this.nextGoal) {   // 보이던 글은 최대 NEXT_EVERY 묵었을 수 있음(그새 주운 반짝이 · 이미 쓰다듬은 갈매미) → 누를 때 한 번 다시 골라 그곳으로
      const n = this.nextGoal = this.nextPick(); this.nextAt = 0;   // 누른 뒤엔 다음 1초 갱신에서도 바로 다시 고름
      if (n?.at) { this.goalText = nextLineText(n); this.gotoAt(n.at); return n.at; }
    }
    this.openPhone(); this.openApp("wish"); return null;
  }
  /** 평판 목표의 열쇠: 손쓸 수 있으면 id, 기다림·없음이면 null(기다림 글이 바뀌는 것으로는 다시 고르지 않음) */
  goalKeyOf(g) { return g && !isWaitGoal(g) ? g.id : null; }
  /** 👉 지금의 「다음 한 가지」를 새로 고름(평판 목표 this.goal도 표의 한 줄 · 없으면 false) */
  nextPick() { this.pickedGoalKey = this.goalKeyOf(this.goal); return nextOne(this.world, { now: this.world?.nowMs?.(), dreamers: this.dreamSleepers?.() || [], goal: this.goal }) || false; }
  /** 네 칸 작은 낱말: 좁은 세로 폰(data-tight, 380폭 아래)은 앞 그림 글자를 빼서 「배고파요」, 「품삯 밀림」, 「그저 그럼」이 잘리지 않게(낱말은 그대로 남음) */
  cellWord(t) { return document.documentElement.hasAttribute("data-tight") ? String(t).replace(/^\p{Extended_Pictographic}\uFE0F? /u, "") : t; }
  /** 🏦 칸 큰 값(줄어드는 숫자 연출도 같은 꼴) */
  vaultBig(vault) { const w = this.world; return vaultCellOf({ economy: !!w.economy, vault, coins: w.res?.coins ?? 0 }).big; }
  /** 금고 칩 글(금고 값 vault로): 이제 툴팁과 읽어 주는 글만 */
  vaultChip(vault) { const w = this.world, bk = w.bank || {}, eco = !!w.economy; return vaultChipOf({ economy: eco, vault, owed: bk.owed ?? 0, state: eco && w.vaultState ? w.vaultState() : "ok", look: eco && w.vaultFace ? w.vaultFace() : null, coins: w.res?.coins ?? 0 }, this.form); }
  /** 위쪽 줄 🏦 내 금고 · 🪙 마을 돈: 글자·색이 바뀔 때만 DOM을 고침(5Hz 갱신) */
  drawMoneyChips() {
    const w = this.world, bk = w.bank || {}, eco = !!w.economy, p = this.chipParts;
    const v = this.vaultChip(bk.vault ?? 0), c = this.chipVault;
    const cell = vaultCellOf({ economy: eco, vault: bk.vault ?? 0, owed: bk.owed ?? 0, state: eco && w.vaultState ? w.vaultState() : "ok", coins: w.res?.coins ?? 0, look: eco && w.vaultFace ? w.vaultFace() : null });   // 낱말은 은행 앱 잔액 카드와 같은 경고 얼굴(World.vaultFace)
    if (!(this.countEnd > performance.now())) bigPut(p.vv, cell.big);              // 줄어드는 숫자를 보이는 동안은 countVault가 씀
    cardPut(p.vt, this.cellWord(cell.word));
    const tone = eco ? cell.tone : null; if ((c.dataset.tone || null) !== tone) { if (tone) c.dataset.tone = tone; else delete c.dataset.tone; }
    if (c.dataset.tip !== v.tip) c.dataset.tip = v.tip; labelPut(c, `${cell.big.replace(/^\S+\s+/u, "금고 ")} ${cell.word.replace(/^\p{Extended_Pictographic}\uFE0F? /u, "")}. ${v.tip}`);
    const vm = eco ? vaultMark(cell.tone) : { lv: null, alert: "" }; markPut(c, vm.alert);   // 낱말 대신 막대 칸 수(0~3) + 바닥·모자람엔 「!」(색만으로 알리지 않게)
    const lv = vm.lv == null ? null : String(vm.lv); if ((c.dataset.lv || null) !== lv) { if (lv) c.dataset.lv = lv; else delete c.dataset.lv; }
    if (lv && !c._g) { c._g = el("span", "tn-g"); c._g.setAttribute("aria-hidden", "true"); c._g.append(el("i"), el("i"), el("i")); c.appendChild(c._g); }
    const pr = eco ? priceCellOf(w.monInfo?.()) : null;                              // 📈 물가 칸: 중앙은행이 있는 섬만(없으면 세 칸)
    if (this.chipPrice.hidden !== !pr) this.chipPrice.hidden = !pr;
    if (pr) { bigPut(p.pv, pr.big); cardPut(p.ps, pr.word); toneSet(this.chipPrice, pr.tone); markPut(this.chipPrice, priceMark(pr.tone)); labelPut(this.chipPrice, `물가 ${splitBig(pr.big)[1]}, ${pr.word}`); }   // 낱말 대신 화살표 방향
  }
  // ---- 따라가기 카드(#info): 뼈대는 한 번만 만들고, 그 뒤로는 글자·색만 고침(누르는 중에 다시 그려져 누름이 사라지지 않게).
  //      가독성 개편(#31): 이름 → 지금 하는 일(가장 큰 글) → 경고 알약 최대 2개 → 기분·배·기운 세 칸 → 🌱 성장 노트 링크 → 행동(주요 1 + 보조 3).
  //      나머지는 갈매폰 갈매미 상세(openGullDetail · gullView gullDetailHtml)로. 숫자는 🔧 자세히 보기(관리자)를 켰을 때만
  buildInfoCard() {
    // 2026-12-08 「UI가 화면을 너무 가림」: 화면 아래 절반 가까이를 덮던 카드를 줄임. 없앤 글: 사이 낱말(처음 만난 사이) · 모습·천직 줄 · 큰 「지금 하는 일」 · 체질 알약 ·
    //   세 칸 낱말(그저 그래요 · 든든해요 · 쌩쌩해요) · 🌱 성장 노트 링크(「📒 자세히」와 같은 곳). 남긴 것: 이름 · 직업 · ♥ · 급한 알약(병·품삯·체온·배고픔·떠날 고민) · 변신 예고 단추.
    //   옮긴 것: 모습은 이름 앞 아이콘, 천직은 금색 이름표, 근무일은 ●●○, 기분·배·기운은 색 고리 아이콘 셋(낱말은 읽어 주기로만), 행동 넷은 동그란 아이콘 단추. 긴 글은 📒 자세히(갈매폰 상세)에만
    const c = this.info, k = this.ic = {}; c.textContent = "";
    const head = el("div", "ihead"), meta = el("div", "imeta"), body = el("div", "ibody"), acts = el("div", "iacts");
    k.badge = el("span", "ibadge"); k.badge.setAttribute("aria-hidden", "true");
    k.name = el("b", "iname"); k.sub = el("span", "isub"); k.job = el("span", "ijob"); k.dots = el("span", "idots"); k.hearts = el("span", "hearts");
    k.dots.setAttribute("aria-hidden", "true"); k.hearts.setAttribute("role", "img"); k.sub.append(k.job, k.dots, k.hearts);   // 「🔨 건축가 ●●○ ♥♡♡」(사이 낱말은 하트의 읽어 주기로만)
    k.mini = el("span", "imini");                                                   // 접힌 카드 둘째 줄(gullMiniLine)
    meta.append(k.badge, k.name, k.sub, k.mini);
    k.tog = el("button", "itog ghost"); k.tog.type = "button";
    k.tog.innerHTML = `<svg viewBox="0 0 24 24" width="1.1em" height="1.1em" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;   // 펼친 카드는 아래 꺾쇠(접기), 접힌 카드는 위 꺾쇠(펼치기) — 돌리기는 CSS
    k.x = el("button", "ix ghost", "✕"); k.x.type = "button"; k.x.setAttribute("aria-label", "따라가기 그만"); k.x.dataset.tip = "따라가기 그만";
    head.append(meta, k.tog, k.x);
    k.pills = el("div", "ipills"); k.pillEls = [el("span", "ipill"), el("span", "ipill")];
    k.growPill = el("button", "ipill igrow"); k.growPill.type = "button";          // 변신 예고: 「🌱 성향 맞히기 ›」 → 상세의 성장 노트
    k.pills.append(...k.pillEls, k.growPill); body.append(k.pills);
    // 기분·배·기운: 아이콘 + 색 고리(값만큼 참). 낱말·이름은 읽어 주기(aria-label)로만, 숫자는 🔧 자세히 보기에서만
    k.cells = el("div", "icells"); k.cell = ["mood", "full", "energy"].map(key => { const d = el("span", "icell"), i = el("span", "ic-i"), n = el("em");
      d.dataset.k = key; d.setAttribute("role", "img"); i.setAttribute("aria-hidden", "true"); n.setAttribute("aria-hidden", "true"); d.append(i, n); k.cells.appendChild(d); return { d, i, n }; });
    // 행동 줄: 고리 셋 + ♥ 쓰다듬기 · 🎁 선물 · 💬 이야기 · 📒 자세히(동그란 아이콘 단추, 글은 읽어 주기·툴팁). 자리는 늘 그대로
    k.talk = el("button", "", "💬"); k.talk.type = "button"; k.talk.setAttribute("aria-label", "이야기"); k.talk.dataset.tip = "이 갈매미와 마주 보고 이야기해요. 하루 한 번 정이 조금 올라요";
    k.more = el("button", "imore", "📒"); k.more.type = "button"; k.more.setAttribute("aria-label", "자세히"); k.more.dataset.tip = "갈매폰에서 이 갈매미의 성장 노트·몸 상태·살림을 봐요";
    acts.append(k.cells, this.petBtn, this.giftBtn, k.talk, k.more); c.append(head, body, acts); k.acts = acts;
    k.tog.onclick = () => { this.infoOpen = !this.infoOpen; if (this.infoEdit) this.infoWas = this.infoOpen; this.syncInfo(); };   // 선물 판을 연 채 다시 펼치면 판 자리도 다시 정함(syncInfo)
    k.x.onclick = () => { if (this.follow) this.onUnitClick?.(this.follow); };       // 따라가기 그만(카드도 닫힘)
    k.talk.onclick = () => { const u = this.follow; if (!u) return; this.onTalk?.(u, "face"); };
    k.more.onclick = () => { if (this.follow) this.openGullDetail(this.follow); };
    k.growPill.onclick = () => { if (this.follow) this.openGullDetail(this.follow, "growth"); };
  }
  /** 카드의 값만 고침. 1초에 5번(update) + 접기·모드가 바뀔 때 바로. 접혀 있어도 머리줄은 계속 고침 */
  syncInfo() {
    const u = this.follow, c = this.info, k = this.ic, w = this.world;
    if (c.hidden !== !u) c.hidden = !u; if (!u) { this.showBond(null); return; }
    if (this.infoOpen === undefined) this.infoOpen = !this.phoneForm;                // 휴대폰은 접힌 채(⌃로 펼침)
    const editing = document.body.dataset.mode === "edit";                          // 건설 모드(모든 화면): 저절로 한 줄로 접어 건설 판·섬을 가리지 않게, 끝내면 보던 대로
    if (editing !== !!this.infoEdit) { this.infoEdit = editing; if (editing) { this.infoWas = this.infoOpen; this.infoOpen = false; } else if (this.infoWas !== undefined) this.infoOpen = this.infoWas; }
    const open = this.infoOpen, cd = gullCardOf(u, w), reopen = open && c.classList.contains("mini");   // 접힌 카드를 다시 펼침(⌄ · 건설을 끝냄): 열어 둔 선물 판 자리를 다시 정함(끝에서 placeGift)
    if (c.classList.contains("mini") === open) c.classList.toggle("mini", !open);
    cardPut(k.name, cd.name); cardPut(k.job, `${cd.job} `); cardPut(k.hearts, cd.hearts); cardPut(k.badge, cd.badge); cardPut(k.dots, cd.dots);
    if (k.hearts.getAttribute("aria-label") !== cd.stage) k.hearts.setAttribute("aria-label", cd.stage);
    if (k.name.classList.contains("gold") !== cd.calling) k.name.classList.toggle("gold", cd.calling);   // 천직 일을 하는 중: 금색 이름표(예전 「광부 천직 ✓」 글)
    const nl = [cd.form, cd.name].filter(Boolean).join(", "); if (k.name.getAttribute("aria-label") !== nl) k.name.setAttribute("aria-label", nl);
    const exp = String(open); if (k.tog.getAttribute("aria-expanded") !== exp) { k.tog.setAttribute("aria-expanded", exp); k.tog.setAttribute("aria-label", open ? "카드 접기" : "카드 펼치기"); k.tog.dataset.tip = open ? "접기" : "펼치기"; }   // 카드는 아래에 붙어 있어 위로 펼쳐지고 아래로 접힘
    cardPut(k.mini, gullMiniLine(u, w, cd));                                        // 접힌 카드: 급한 알약 하나 또는 기분 얼굴
    if (!open) { this.showBond(u); return; }
    let pi = 0, grow = null;
    for (const p of cd.pills) { if (p.act) { grow = p; continue; } if (p.key === "chrono") continue;   // 체질(「낮엔 ⚡ 빨리 닳아요」)은 카드에서 뺌: 고리의 ⚡가 빨리 줄어드는 것으로 보임, 글은 📒 자세히에
      const e = k.pillEls[pi++]; cardPut(e, p.text); if (e.dataset.tone !== p.tone) e.dataset.tone = p.tone; if (e.hidden) e.hidden = false; }
    for (; pi < k.pillEls.length; pi++) if (!k.pillEls[pi].hidden) k.pillEls[pi].hidden = true;
    if (k.growPill.hidden !== !grow) k.growPill.hidden = !grow;
    if (grow) { cardPut(k.growPill, grow.text); if (k.growPill.getAttribute("aria-label") !== grow.aria) k.growPill.setAttribute("aria-label", grow.aria); }
    const anyPill = k.pillEls.some(e => !e.hidden) || !!grow; if (k.pills.hidden !== !anyPill) k.pills.hidden = !anyPill;
    cd.cells.forEach((v, i) => { const e = k.cell[i]; cardPut(e.i, v.icon); const lab = `${v.label} ${v.word}`; if (e.d.getAttribute("aria-label") !== lab) { e.d.setAttribute("aria-label", lab); e.d.dataset.tip = lab; }
      const fill = (Math.max(0, Math.min(100, v.num)) / 100).toFixed(2); if (e.d.style.getPropertyValue("--v") !== fill) e.d.style.setProperty("--v", fill);
      const num = VIEW.adv ? String(v.num) : ""; cardPut(e.n, num); if (e.n.hidden !== !num) e.n.hidden = !num; if (e.d.dataset.tone !== v.tone) e.d.dataset.tone = v.tone; });
    this.showBond(u); if (reopen) this.placeGift();                                  // 선물 판을 연 채 건설에 갔다 오면 판이 카드 위에 쌓여 화면 61~71%를 덮던 것
  }
  // ---- 📞 전화(개편 R2, 설계 3-2 · 시안 m05_call_v2): 섬 위 작은 수신 띠(받기 · 나중에, 각 48px). 받으면 짧은 말이 글자로 차례로.
  //  실제 하루 2통(messages.canCall). 읽는 판·건설·방 안·처음 안내 중이면 울리지 않고 CALL_WAIT_MS까지 기다렸다 울림 → 그래도 안 되면 메시지로만(onCallSkip).
  //  울리면 하루 2통에 셈. 20초 안 받거나 「나중에」면 못 받은 전화 → 할 말이 그 대화방에 남음. 소리는 소리 설정을 따름(sfx)
  wireCall() {
    const el = this.callEl = document.getElementById("callBand"); if (!el) return;
    this.callQ = []; this.callCur = null;
    el.querySelector(".cb-yes").onclick = () => this.callAnswer();
    el.querySelector(".cb-no").onclick = () => this.callEnd(false);
    el.querySelector(".cb-end").onclick = () => this.callEnd(true);
    el.querySelector(".cb-go").onclick = () => { const c = this.callCur; this.callEnd(true); if (c?.act) { if (!c.act.at.app) this.closePhone(); this.gotoAt(c.act.at); } };
  }
  /** 전화를 맡김(main.js). call = messages.callFor(ev) 결과 + { ev, arg } */
  ringCall(call) { if (!this.callEl || !call) return false; this.callQ.push({ call, t0: performance.now() }); this.callTick(); return true; }
  /** 지금 울려도 되나: 다른 전화 없음 · 읽는 판 없음 · 건설·방 안 아님 · 처음 안내 중 아님 · 화면이 보임 */
  callFree() { const b = document.body; return !this.callCur && !this.gate?.isBusy() && b.dataset.mode !== "edit" && !b.classList.contains("inroom") && !this.coach?.step && !document.hidden; }
  callTick() {
    const q = this.callQ; if (!q?.length) return;
    const now = performance.now(), box = this.world?.msgs, key = dailyKey(new Date());
    while (q.length && (!box || now - q[0].t0 > CALL_WAIT_MS || !canCall(box, key, q[0].call.ev))) { const { call } = q.shift(); this.onCallSkip?.(call); }   // 기다리다 놓침 · 오늘 2통을 다 씀 → 메시지로만
    if (!q.length || !this.callFree()) return;
    const { call } = q.shift(); countCall(box, key, call.ev); this.callShow(call);
  }
  callShow(call) {
    const el = this.callEl; this.callCur = call; this.gate?.hold("call");                       // 받는 동안 마을 소식은 띠 뒤에서 기다림
    el.querySelector(".cb-face").textContent = call.icon; el.querySelector(".cb-name").textContent = call.name;
    el.querySelector(".cb-topic").textContent = call.topic;
    const talk = el.querySelector(".cb-talk"); talk.hidden = true; talk.querySelector(".cb-lines").replaceChildren();
    const go = el.querySelector(".cb-go"); go.hidden = !call.act; go.textContent = call.act?.label || "";
    el.classList.remove("talk"); el.hidden = false; el.setAttribute("aria-label", `${call.name}에게서 걸려 온 전화`);
    const ring = () => this.sfx?.chime([880, 1175, 880, 1175], 0.11, 0.12, { pri: 2 }); ring(); this.callRingT = setInterval(ring, 2600);
    juHaptic("tap", { legacy: 30 });
    this.callT = setTimeout(() => this.callEnd(false), CALL_RING_MS);
    setTimeout(() => el.querySelector(".cb-yes")?.focus({ preventScroll: true }), 50);
  }
  callAnswer() {
    const c = this.callCur, el = this.callEl; if (!c) return;
    clearInterval(this.callRingT); clearTimeout(this.callT); this.callAnswered = true;
    el.classList.add("talk"); const talk = el.querySelector(".cb-talk"), box = talk.querySelector(".cb-lines"); talk.hidden = false;
    el.querySelector(".cb-topic").textContent = "📞 통화 중";
    c.lines.forEach((l, i) => setTimeout(() => { if (this.callCur !== c) return; const p = document.createElement("p"); kwFill(p, kwSegs(l, kwDict(this.world))); box.appendChild(p); }, i * 1300));
    this.callT = setTimeout(() => { if (this.callCur === c) this.callEnd(true); }, c.lines.length * 1300 + 9000);   // 다 듣고 가만히 두면 저절로 끊김
  }
  /** 끊기. ok = 받은 전화(통화 기록 「받은 전화」, 대화방엔 읽은 것으로), 아니면 못 받은 전화(할 말이 메시지로 남아 안 읽은 수에 듦) */
  callEnd(ok) {
    const c = this.callCur; if (!c) return; clearInterval(this.callRingT); clearTimeout(this.callT);
    ok = ok && this.callAnswered; this.callAnswered = false; this.callCur = null; this.callEl.hidden = true; this.gate?.release("call");
    const box = this.world?.msgs; if (box) { logCall(box, c, ok, Date.now()); if (ok) markSeen(box, c.room); }
    this.badgeKey = null; this.drawBadges(); if (!this.phone.hidden && this.app === "phone") this.drawCalls?.();
  }
  // ---- 개편 R1: 새 앱 연결(그리기는 ui/homeApps.js)
  wireApps() {
    this.phoneTab = "contacts"; this.msgThread = null;
    document.getElementById("pageGulls").addEventListener("click", e => {
      const t = e.target.closest?.("[data-ptab]"); if (t) { this.phoneTab = t.dataset.ptab; this.gullSel = null; this.showGullPage(); return; }
      if (e.target.closest?.('[data-call="summon"]')) { this.openApp("summon", "phone"); return; }
      const dl = e.target.closest?.("[data-dial]"); if (dl) { const u = this.world.units.find(o => String(o.unitId) === dl.dataset.dial); if (u) this.onTalk?.(u, "call"); return; }   // 📞 둥근 단추 · ⭐ 즐겨찾기 얼굴: 바로 통화 카드(메시지 앱 data-mgo="call"과 같은 길)
      const gl = e.target.closest?.("[data-gull]"); if (gl) { const u = this.world.units.find(o => String(o.unitId) === gl.dataset.gull); if (u) this.openGullDetail(u); return; }   // 연락처 줄 → 그 갈매미 상세
      const th = e.target.closest?.("#callsBody [data-thread]"); if (th) this.openThread(th.dataset.thread); });   // 최근 통화 줄 → 그 대화방   // 🥚 새 갈매미 부르기(소환의 광장이 없어도 여기서)
    document.getElementById("pageMsg").addEventListener("click", e => {
      const t = e.target.closest?.("[data-thread]"); if (t) { this.openThread(t.dataset.thread); return; }
      const ma = e.target.closest?.("[data-mact]"); if (ma) { const at = atParse(ma.dataset.mact); if (!at) return; if (at.app) { this.gotoAt(at); return; } this.closePhone(); this.gotoAt(at); return; }   // 말풍선의 바로 가기 단추(📍 보러 가기 · 🏦 은행 열기 · 🎯 할 일 보기)
      const g = e.target.closest?.("[data-mgo]"), u = g && this.world.units.find(o => String(o.unitId) === g.dataset.u); if (!u) return;
      if (g.dataset.mgo === "contact") this.openGullDetail(u);
      else if (g.dataset.mgo === "meet" || g.dataset.mgo === "call") this.onTalk?.(u, g.dataset.mgo === "call" ? "call" : "face");   // 개편 R11: 👋 만나러 가기 · 📞 전화
      else { this.closePhone(); if (this.tools.mode !== "view") this.tools.setMode("view"); this.onUnitFollow?.(u); } });
    document.getElementById("pageBag").addEventListener("click", e => {
      const ti = e.target.closest?.("[data-bag-item]"); if (ti) { const id = ti.dataset.bagItem; this.bagSel = this.bagSel === id ? null : id; this.bagAsk = null; this.bagNew?.delete(id); this.bagHtmlNow = null; this.refreshApp();   // 🎒 물건 톡 → 아래에 행동 칸(한 번 더 누르면 닫음)
        if (this.bagSel) requestAnimationFrame(() => document.getElementById("bagAct")?.scrollIntoView?.({ block: "nearest", behavior: "smooth" })); return; }
      const gv = e.target.closest?.("[data-bag-give]"); if (gv) { this.bagGiveTo(gv.dataset.bagGive); return; }   // 🎁 얼굴 톡 → 그 갈매미에게 바로 건넴
      const dn = e.target.closest?.("[data-bag-donate]"); if (dn) { const g = this.world.donateTreasure?.(dn.dataset.bagDonate); if (!g) this.status("🏛️ 지금은 기증할 수 없어요", { kind: "info" }); this.bagHtmlNow = null; this.refreshApp(); return; }   // 🏛️ 기증(알림은 World donate)
      const wb = e.target.closest?.("[data-wood]"); if (wb) { const r = this.world.depositFirewood?.(wb.dataset.wood === "one" ? 1 : Infinity); if (r) this.status(r.ok ? `🏚️ 장작 ${r.n}개를 저장고에 넣었어요, 공사 재료 나무 +${r.n}` : r.reason, { kind: r.ok ? "good" : "info" }); this.bagHtmlNow = null; this.refreshApp(); return; }   // 🪵 장작 → 저장고 공사 재료(world/treeShake.js, 돈은 안 받음)
      const t = e.target.closest?.("[data-bag-house]"), b = t && this.world.buildings.get(isNaN(+t.dataset.bagHouse) ? t.dataset.bagHouse : +t.dataset.bagHouse); if (!b) return;
      const furn = t.dataset.furn || null; if (furn) this.bagSel = null;
      this.closePhone(); this.onDecorate?.(b, furn); this.coach?.moment("room"); });     // 🏠 집 고르기 → 그 집 안(가구를 골랐으면 놓을 자리 고르기로 바로)
    document.getElementById("pageKiruk").addEventListener("click", e => {   // 📸 ♥ 좋아요(보기만) · 얼굴 → 프로필 · 프로필 격자 → 피드의 그 글
      const lk = e.target.closest?.("[data-krlike]"); if (lk) { KR.kirukToggleLike(this.world.kiruk, lk.dataset.krlike); this.drawKiruk(); return; }
      const pf = e.target.closest?.("[data-krprof]"); if (pf) { this.openKirukProfile(pf.dataset.krprof); return; }
      const po = e.target.closest?.("[data-krpost]"); if (po) { this.krSel = null; this.krFocus = po.dataset.krpost; this.krKey = null; this.drawKiruk(); this.shell?.drawBar(); } });
    document.getElementById("pageSettings").addEventListener("click", e => { const t = e.target.closest?.("[data-open]"); if (t) this.openApp(t.dataset.open, "settings"); });   // 💾 저장 · ❓ 도움말
  }
  /** 🎒 배낭을 새로 열 때: 지난번 개수(이 기기 저장, 없으면 처음이라 새 것 없음)와 비교해 ✨ 새로 생긴 물건을 가르고, 지금 개수를 적어 둠 */
  bagOpen() {
    const w = this.world; let seen = null;
    try { seen = JSON.parse(localStorage.getItem("galmaemiman-bagseen") || "null"); } catch { /* 저장을 못 쓰는 곳: 새 것 표시 없이 */ }
    this.bagNew = bagFresh(w, seen); this.bagAsk = null;
    try { localStorage.setItem("galmaemiman-bagseen", JSON.stringify(bagCounts(w))); } catch { /* 무시 */ }
    this.bagHtmlNow = null;
  }
  /** 🎁 배낭 얼굴 줄을 톡: 그 갈매미에게 바로 건넴(onGift = main.js의 world.giveGift + 고개 젓기 연출 — 카드 선물 판과 같은 길).
   *  싫어한다고 아는 갈매미는 한 번 더 눌러야 건넴 · 안에 있거나 들어 올린 중이면 따라가기만 · 건네면 폰을 닫고 카메라가 그 갈매미로 가서 반응을 봄 */
  bagGiveTo(uid) {
    const w = this.world, id = this.bagSel, u = w.units.find(o => String(o.unitId) === String(uid)); if (!u || !id) return;
    const f = giftFaces(w, id).find(o => o.u === u); if (!f) return;
    if (f.why === "sail") { this.status(BAG_SAY.sail(u.name), { kind: "info" }); return; }
    if (f.know === 0 && String(this.bagAsk) !== String(uid)) { this.bagAsk = uid; this.status(BAG_SAY.ask(u.name), { kind: "warn" }); this.bagHtmlNow = null; this.refreshApp(); return; }
    this.bagAsk = null; this.closePhone(); this.leaveRoom?.(); if (this.tools.mode !== "view") this.tools.setMode("view"); this.onUnitFollow?.(u);
    if (f.why) { this.status(BAG_SAY[f.why]?.(u.name) || "", { kind: "info" }); return; }
    const r = bagGive(w, u, id, (x, k) => this.onGift ? this.onGift(x, k) : w.giveGift(x, k)); this.coach?.moment("gift");
    this.bagHtmlNow = null;
  }
  /** 연락처 머리(🥚 새 갈매미 부르기 한 줄) + 아래 탭 막대(⭐ 즐겨찾기 · 🕘 최근 통화 · 👤 연락처): 글이 같으면 안 씀 */
  drawPhoneTop() {
    const info = this.world.summonInfo?.() || {}, html = phoneTopHtml(this.phoneTab, info, this.world.units.length), tabs = phoneTabsHtml(this.phoneTab, info);
    if (html !== this.phoneTopNow) { this.phoneTopNow = html; document.getElementById("phoneTop").innerHTML = html; }
    if (tabs !== this.phoneTabsNow) { this.phoneTabsNow = tabs; document.getElementById("phoneTabs").innerHTML = tabs; }
  }
  // ---- 갈매폰 갈매미 상세: 카드의 「자세히 ›」·「🌱 성장 노트 ›」·갈매미 목록 줄이 모두 이 화면으로(가독성 개편 #31 결정 ①). 모양은 #46에서 입힘
  buildGullDetail() {
    const page = document.getElementById("pageGulls"), box = this.gdBox = el("div", "gd-box"); box.id = "gullDetail"; box.hidden = true;
    const acts = el("div", "gd-acts"); this.gdFollow = el("button", "go", "👀 따라가기"); this.gdFollow.type = "button"; this.gdRename = el("button", "", "✏️ 이름 바꾸기"); this.gdRename.type = "button";
    this.gdMsg = el("button", "", "💬 메시지"); this.gdMsg.type = "button"; this.gdMsg.dataset.tip = "이 갈매미 이야기가 모인 대화방";   // 연락처 카드의 메시지
    this.gdCall = el("button", "", "📞 전화"); this.gdCall.type = "button"; this.gdCall.dataset.tip = "전화를 걸어 이야기해요. 자고 있으면 안 받아요";   // 개편 R11: 전화 걸기
    acts.append(this.gdFollow, this.gdCall, this.gdMsg, this.gdRename);
    const ren = this.gdRen = el("form", "gd-ren"); ren.hidden = true; const inp = this.gdRenIn = el("input"); inp.maxLength = 8; inp.setAttribute("aria-label", "새 이름, 8자까지"); inp.placeholder = "새 이름, 8자까지";
    const ok = el("button", "go", "확인"), no = el("button", "ghost", "취소"); ok.type = "submit"; no.type = "button"; this.gdRenWhy = el("span", "dim"); ren.append(inp, ok, no, this.gdRenWhy);
    this.gdHead = el("div", "gd gd-h"); this.gdBody = el("div", "gd"); box.append(this.gdHead, acts, ren, this.gdBody); page.insertBefore(box, document.getElementById("phoneTabs"));   // 머리(핵심) → 따라가기·이름 바꾸기 → 성장 노트·몸 상태·살림·이 갈매미는
    const sel = () => this.world.units.find(o => o.unitId === this.gullSel);
    this.gdFollow.onclick = () => { const u = sel(); if (!u) return; this.closePhone(); if (this.tools.mode !== "view") this.tools.setMode("view"); this.onUnitFollow?.(u); };   // 목록 줄이 하던 일(따라가기 + 가까이)
    this.gdMsg.onclick = () => { const u = sel(); if (u) this.openThread(u.unitId); };
    this.gdCall.onclick = () => { const u = sel(); if (u) this.onTalk?.(u, "call"); };
    this.gdRename.onclick = () => { const u = sel(); if (!u) return; ren.hidden = !ren.hidden; if (!ren.hidden) { inp.value = u.name; cardPut(this.gdRenWhy, ""); inp.focus(); inp.select(); } };
    no.onclick = () => { ren.hidden = true; };
    ren.onsubmit = e => { e.preventDefault(); const u = sel(); if (!u) return; const r = this.world.renameGull(u.unitId, inp.value);
      if (!r.ok) { cardPut(this.gdRenWhy, r.reason); return; } ren.hidden = true; this.status(`🏷️ 이제 ${r.name}예요`, { kind: "good" }); this.drawGullRows(); this.drawGullDetail(true); if (this.ic) this.syncInfo(); };
    this.gdBox.addEventListener("click", e => { const u = sel(); if (!u) return;
      const dv = e.target.closest?.("[data-devo]"); if (dv) { if (!dv.disabled) { this.onDreamEvo?.(u, dv.dataset.devo, dv.dataset.f || null); this.drawGullDetail(true); } return; }   // 🫧 꿈으로 변신 쪽 엿보기·기울이기(ui/dreamShopView.js)
      const g = e.target.closest?.("[data-guess]"); if (g) { if (this.world.guessDisp(u.unitId, g.dataset.guess)) { this.drawGullDetail(true); this.status("🎯 변신하는 날 맞았는지 알려 줄게요", { kind: "info" }); } return; }
      if (e.target.closest?.('[data-gd="home"]')) { const b = u.home && this.world.buildings.get(u.home); if (b) { this.closePhone(); this.onGoto?.(b); } } });
  }
  /** 갈매폰 → 📞 전화 → 연락처 → 그 갈매미 상세. section = "growth"면 🌱 성장 노트로 내려 줌 */
  openGullDetail(u, section = null) {
    if (!u) return;
    if (this.phone.hidden) this.openPhone();
    this.phoneTab = "contacts"; this.openApp("phone", this.app === "phone" ? null : this.app);
    this.gullSel = u.unitId; this.gdRen.hidden = true; this.showGullPage();
    if (section === "growth") requestAnimationFrame(() => document.getElementById("gdGrowth")?.scrollIntoView({ block: "start" }));
  }
  /** 전화 앱 안: 아래 탭(⭐ 즐겨찾기 · 🕘 최근 통화 · 👤 연락처) → 그 쪽 ↔ 연락처 상세(gullSel, 탭 막대는 숨김). 제목은 상세면 그 갈매미 이름 */
  showGullPage() {
    const u = this.gullSel != null ? this.world.units.find(o => o.unitId === this.gullSel) : null; if (!u) this.gullSel = null;
    if (!["fav", "calls", "contacts"].includes(this.phoneTab)) this.phoneTab = "contacts";
    const tab = u ? null : this.phoneTab, cb = document.getElementById("callsBody"), fb = document.getElementById("favBody");
    this.list.hidden = tab !== "contacts"; this.gdBox.hidden = !u; document.getElementById("phoneTop").hidden = tab !== "contacts"; document.getElementById("phoneTabs").hidden = !!u;
    cb.hidden = tab !== "calls"; if (tab === "calls") this.drawCalls();
    fb.hidden = tab !== "fav"; if (tab === "fav") this.drawFav();
    if (tab === "contacts") this.drawGullRows();
    this.phoneTopNow = null; this.phoneTabsNow = null; if (!u) this.drawPhoneTop();
    document.getElementById("phoneTitle").textContent = u ? `🐦 ${u.title ? u.title + " " : ""}${u.name}` : APP_NAMES.phone;
    if (u) { this.drawGullDetail(true); if (this.sbody) this.sbody.scrollTop = 0; }
  }
  /** 🕘 최근 통화(실제로 울린 전화와 내가 건 전화만, 얼굴 · 들어옴 나감 못 받음 화살표 · 📞 다시 걸기): 바뀐 때만 */
  drawCalls() {
    const cb = document.getElementById("callsBody"), html = callsHtml(this.world.msgs, Date.now(), { w: this.world, jobIcon: u => JOBS[u.job]?.icon ?? "🐦" });
    if (html !== this.callsNow || !cb.firstChild) { this.callsNow = html; cb.innerHTML = html; }
  }
  /** 상세 다시 그리기: 글이 같으면 손대지 않음(1초에 한 번 불러도 누름·펼침이 끊기지 않게) */
  drawGullDetail(force = false) {
    const u = this.gullSel != null && this.world.units.find(o => o.unitId === this.gullSel); if (!u) return;
    const fav = M.favorite(u), bf = M.bestFriend(u, this.world.units);
    const d = gullDetailParts(u, this.world, { fav: fav ? M.ACTIVITY_NAME[fav] : "", friend: bf ? `${bf.name}, ${M.FRIEND_STAGES[M.friendStage(M.affinity(u, bf))].name}` : "", more: (k, t, h, o) => this.more(k, t, h, o) });
    if (force || d.head !== this.gdHeadHtml) { this.gdHeadHtml = d.head; this.gdHead.innerHTML = d.head; cardPut(document.getElementById("phoneTitle"), `🐦 ${u.title ? u.title + " " : ""}${u.name}`); }   // 제목: 이름을 바꾸면 바로
    if (force || d.body !== this.gdHtml) { this.gdHtml = d.body; this.gdBody.innerHTML = d.body; }
    const following = this.follow === u, ft = following ? "👀 따라가는 중" : "👀 따라가기"; cardPut(this.gdFollow, ft);
  }

}
