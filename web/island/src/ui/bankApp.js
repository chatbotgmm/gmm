// 🏦 갈매폰 은행 앱(폰 개편 #46 P4·P8, 순수 HTML: DOM을 모름 → tests/bankapp.test.js). DOM은 ui/bankPhone.js가 얇게.
//  · 쉬운 보기(기본, 사용자 결정 「쉽게: 금고·찍기·내역」): 나눔 [내 금고 | 내역]
//    내 금고 = 잔액 카드(단색, 바닥이면 빨강) + 🖨️ 동전 찍기 + 「은행 앞」 줄(지금 은행에 있는 갈매미, 없으면 안 그림) + 오늘 쉬운 말 장부
//    대출·마을 돈·물가는 화면에 없음(가독성 개편 #31 결정 그대로). 🔧 자세히 보기면 [대출]·[중앙은행] 칸이 더 생김
//  · 장부 줄은 하루 합계로(bank.ledger). 줄마다의 거래(누가 무엇을)는 아직 없음(설계의 bank.feed는 다음 단계)
//  · 찍기 아래 판: 50·100·200 큰 칸 + 「이번 날 더 찍을 수 있어요」 + 「찍고 나면 금고」 + 비용 줄(꿈방울 훅, 값이 0이면 안 그림)
//  · 은행 건물 누르기 → 폰이 은행 앱으로(main.js가 bankTapOpens로 고름. bldKindOf는 그대로라 카드 갱신 길은 안 바뀜)
//  글: 짧고 쉬운 말, 괄호와 가운뎃점 없음. 이름은 모두 이스케이프
import * as MON from "../world/monetary.js";
import { dayFlow, todayOf, weekRows, bankHtml } from "./bankView.js";
import { monHtml, printAsk, printPick } from "./monView.js";
import { kSeg, kList, kRow, kEsc } from "./phoneKit.js";
import { fmtNum, moreBox } from "./hudParts.js";
import { newsDay } from "../world/news.js";
import { BUILDINGS, JOBS } from "../data/catalog.js";
import { UnitState } from "../data/types.js";
import { josa } from "../util.js";
import { dealQueueOf, dealLook } from "../world/counter.js";
import { rateBoardHtml, vaultBandHtml, rateMiniHtml } from "./rateView.js";
import { EMERG_GAP } from "../world/rate.js";

/** 은행 앱 칸: 쉬운 보기는 내 금고 · 기준금리(중앙은행이 있으면, 개편 R4 사용자 결정 4 「은행 앞면에 기준금리 판」) · 내역, 자세히 보기는 대출(+ 중앙은행) */
export function bankTabsOf({ adv = false, mon = false } = {}) {
  const t = [{ v: "vault", label: "내 금고" }, ...(mon ? [{ v: "rate", label: "🏛️ 기준금리" }] : []), { v: "log", label: "내역" }];
  if (adv) { t.push({ v: "loan", label: "대출" }); if (mon) t.push({ v: "mon", label: "중앙은행" }); }
  return t;
}
/** 고른 칸이 지금 보기에 없으면 내 금고로 */
export const bankTabFix = (tab, tabs) => tabs.some(t => t.v === tab) ? tab : "vault";

/** 하루 장부 → 쉬운 말 줄 [{ key, icon, title, sub, n, dir }]. 0인 줄은 뺌, 들어온 돈 먼저.
 *  세금·숙박비·대출 상환·집 계약금은 「갈매미들이 낸 돈」 한 줄로(쉬운 보기 결정 #31) */
export function plainLedger(flow) {
  const v = flow?.inV || {}, o = flow?.outV || {};
  const back = Object.entries(v).filter(([k]) => !["printed", "guest", "refunds", "customBack"].includes(k)).reduce((s, [, n]) => s + (n || 0), 0);
  const rows = [
    { key: "back", icon: "🛒", title: "갈매미들이 낸 돈", sub: "장 보고 집 사며 냈어요", n: back, dir: "in" },
    { key: "printed", icon: "🖨️", title: "찍은 동전", sub: "금고에 새로 넣었어요", n: v.printed || 0, dir: "in" },
    { key: "guest", icon: "⛵", title: "손님 돈", sub: "손님이 묵고 냈어요", n: v.guest || 0, dir: "in" },
    { key: "refund", icon: "↩️", title: "돌려받은 돈", sub: "꾸미기 값과 예전 설계비를 돌려받았어요", n: (v.refunds || 0) + (v.customBack || 0), dir: "in" },
    { key: "fees", icon: "📐", title: "설계비", sub: "지을 갈매미에게 줬어요", n: o.fees || 0, dir: "out" },
    { key: "wages", icon: "🔨", title: "품삯", sub: "공사하고 당번 선 갈매미에게 줬어요", n: o.wages || 0, dir: "out" },
    { key: "custom", icon: "🌳", title: "섬 꾸미기", sub: "섬을 꾸미는 데 썼어요", n: o.custom || 0, dir: "out" },
    { key: "bank", icon: "🏛️", title: "은행이 쓴 돈", sub: "재료를 사고 갈매미에게 나눠 줬어요", n: (o.buy || 0) + (o.interest || 0) + (o.grant || 0), dir: "out" },
  ];
  return rows.filter(r => Math.floor(r.n) > 0);
}
const bkSigned = (n, dir) => `${dir === "in" ? "+" : "−"}${fmtNum(n)}`;
const bkLedRows = rows => rows.map(r => ({ icon: r.icon, title: r.title, sub: r.sub, value: bkSigned(r.n, r.dir), tone: r.dir === "in" ? "up" : "down", tag: "div", attrs: { "data-dir": r.dir } }));
/** 합계 글: 0이면 부호 없이 「0」(「−0」으로 보이지 않게) */
export const bkSum = (n, s) => Math.floor(n || 0) > 0 ? `${s}${fmtNum(n)}` : "0";
const bkHead = (label, inSum, outSum) => `<div class="bk2-h"><span>${kEsc(label)}</span><span class="bk2-hs"><b class="k-up">${bkSum(inSum, "+")}</b> <b class="k-down">${bkSum(outSum, "−")}</b></span></div>`;

/** 「은행 앞」: 지금 은행 안에 있거나 은행 볼일로 문 앞에 온 갈매미. [{ id, name, icon, doing }] 많아야 max마리 */
export function bankFrontOf(w, max = 8) {
  const bk = w?.bankB?.(); if (!bk) return [];
  const door = bk.door || { x: bk.x, z: bk.z }, out = [];
  for (const u of w.units || []) {
    if (u.state === UnitState.Sleep || u.state === UnitState.Faint || u.state === UnitState.Held || u.sailing) continue;
    const d = Math.hypot((u.x ?? 0) - door.x, (u.z ?? 0) - door.z);
    let doing = null;
    if (w.meet?.ids?.includes(u.unitId) && d <= 4 && !u.path) doing = w.meet.morning ? "아침 모임에 왔어요" : "모임에 왔어요";   // ☀️ 아침 모임(World.morningMeet)
    else if (u.insideBuildingId === bk.id) doing = u.insideAct === "banker" ? "창구 뒤에서 손님을 받아요" : u.deal ? `창구에 ${dealLook(u.deal).label.replace(" 줄 서는 중", " 줄을 섰어요")}` : "은행 안에 있어요";
    else if (u.state === UnitState.GoBank && d <= 4) doing = u.bankFor === "save" ? "예금하러 왔어요" : u.bankFor === "peddle" ? "소지품을 팔러 왔어요" : "재료를 팔러 왔어요";
    else if (u.state === UnitState.GoFetch && d <= 4) doing = "자재를 가지러 왔어요";
    else if (d <= 2 && !u.path && !u.insideBuildingId) doing = "은행 앞에 있어요";
    if (doing) out.push({ id: u.unitId, name: u.name || "갈매미", icon: JOBS[u.job]?.icon || "🐦", doing });
    if (out.length >= max) break;
  }
  return out;
}
/** 「은행 앞」 줄 HTML(아무도 없으면 "") */
export function bankFrontHtml(list) {
  if (!list?.length) return "";
  const first = list[0], n = list.length;
  const meet = n > 1 && list.every(g => /모임/.test(g.doing)), morning = meet && list.some(g => /아침/.test(g.doing));
  // 모임이면 짧게(좁은 폰에서 제목·설명이 여러 줄로 부서지지 않게): 「아침 모임 6마리」 + 「은행 앞에 모였어요」. 얼굴은 시안처럼 둘까지
  const title = n === 1 ? `${josa(first.name, "이", "가")} 은행에 왔어요` : meet ? `${morning ? "아침 모임" : "반가운 모임"} ${n}마리` : `은행에 ${n}마리 왔어요`;
  const sub = n === 1 ? first.doing : meet ? "은행 앞에 모였어요" : `${josa(first.name, "이", "가")} ${first.doing}`;
  const faces = list.slice(0, 2).map(g => `<i aria-hidden="true">${kEsc(g.icon)}</i>`).join("");
  return `<div class="bk2-front k-card"><span class="bk2-faces">${faces}</span><span class="k-tx"><b>${kEsc(title)}</b><span class="k-sub">${kEsc(sub)}</span></span>` +
    `<button type="button" class="bk2-go" data-bkfront="go" aria-label="은행 보러 가기">보러 가기</button></div>`;
}

/** 🏦 은행원 정하기(world/counter.js): 은행 앱 내 금고 칸의 접기. 바리스타·당번 의사와 같은 방식(마을 갈매미 하나, 한 역할만) */
export function bankerPickHtml(w, more = (k, t, h, o) => moreBox(k, t, h, o)) {
  const bk = w?.bankB?.(); if (!bk) return "";
  const bar = w.bankerOf?.(bk) || null, inB = w.bankerIn?.(bk) || null, q = dealQueueOf(w.units || [], bk).length;
  const now = bar ? `${josa(bar.name, "이", "가")} ${inB ? "지금 창구에 있어요" : "일하는 시간에 와요"}` : "지금은 손님이 스스로 창구를 써요";
  const list = [{ id: "", name: "은행원 없음", note: "손님이 스스로" }, ...(w.units || []).filter(u => !u.sick || u.unitId === bk.banker).map(u => ({ id: u.unitId, name: u.name || "갈매미", note: `${JOBS[u.job]?.icon || ""} ${JOBS[u.job]?.name || ""}`.trim() }))];
  const btns = list.map(o => { const on = (o.id === "" && !bar) || (!!bar && o.id === bar.unitId);
    return `<button type="button" data-banker="${kEsc(o.id)}" aria-pressed="${on}"${on ? ` class="on"` : ""}>${on ? "✓ " : ""}${kEsc(o.name)} <span class="dim">${kEsc(o.note)}</span></button>`; }).join("");
  const body = `<p class="k-foot">${kEsc(now)}${q ? `. 지금 창구 줄 ${q}마리` : ""}</p>` +
    `<p class="k-foot">은행원은 일하는 시간 내내 창구 뒤에서 손님을 한 명씩 받아요. 은행에 있는 동안 금고에서 품삯을 꼬박꼬박 줘요. 그동안 하던 일은 쉬고 바리스타나 당번 의사와는 함께 못 맡아요</p>` +
    `<div class="bk2-pick" role="group" aria-label="은행원 고르기">${btns}</div>`;
  return more("bank.banker", "🏦 은행원 정하기", body, { note: bar ? bar.name : "없음" });
}
/** 잔액 카드 상태 글 */
export const vaultToneText = st => st === "empty" ? "바닥났어요" : st === "low" ? "얼마 안 남았어요" : "넉넉해요";
/** 내 금고 칸 */
function bankVaultHtml(w, { hint = false, more } = {}) {
  const bk = w.bank, st = w.vaultState(), t = dayFlow(todayOf(w)), mi = w.monInfo?.(), vault = Math.floor(bk.vault || 0);
  const owedGulls = (w.units || []).filter(u => (u.wageOwed || 0) > 0), owed = Math.floor(bk.owed || 0);
  const tone = st === "empty" || st === "low" ? st : "ok", ei = mi ? w.emergInfo() : null;   // 🖨️ 긴급 발행(개편 R4): 마을 3일에 한 번, 금고가 모자랄 때만
  const mintBtn = !ei ? "" : ei.ready
    ? `<button type="button" class="bk2-mint" data-mint="open">${tone === "empty" && owed > 0 ? "🖨️ 긴급 발행으로 품삯 주기" : "🖨️ 긴급 발행"}</button>`
    : ei.short ? `<button type="button" class="bk2-mint" disabled>🖨️ 긴급 발행은 ${ei.wait}일 뒤에</button>` : "";
  const card = `<section class="bk2-card" data-tone="${tone}" aria-label="내 금고 ${fmtNum(vault)}, ${vaultToneText(st)}">` +
    `<div class="bk2-top"><span>내 금고</span><span class="bk2-pill">${vaultToneText(st)}</span></div>` +
    `<div class="bk2-bal"><span class="bk2-coin" aria-hidden="true">🪙</span><b class="bk2-num" data-v="${vault}">${fmtNum(vault)}</b></div>` +
    `<p class="bk2-line">오늘 들어온 돈 <b>${bkSum(t.inSum, "+")}</b> 나간 돈 <b>${bkSum(t.outSum, "−")}</b></p>` +
    (owed > 0 ? `<p class="bk2-line">밀린 품삯 <b>🪙${fmtNum(owed)}</b> 갈매미 ${owedGulls.length || 1}마리</p>` : "") + mintBtn + `</section>`;
  const empty = tone === "empty" ? kList([
    { icon: "🏗️", title: "공사가 멈춰요", sub: "품삯을 못 줘요", tag: "div" },
    { icon: "🖨️", title: mi ? "긴급 발행을 쓰면 다시 돌아가요" : "갈매미들이 돈을 내면 다시 차요", sub: mi ? `마을 ${EMERG_GAP}일에 한 번 쓸 수 있어요` : "장보기와 집값이 금고로 와요", tag: "div" },
  ], { head: "금고가 비면 이렇게 돼요" }) : "";
  const rows = plainLedger(t);
  const ledger = bkHead("오늘", t.inSum, t.outSum) + (rows.length ? `<div class="k-list bk2-led">${bkLedRows(rows).map(kRow).join("")}</div>`
    : `<p class="k-foot bk2-none">아직 오늘 오간 돈이 없어요.</p>`);
  const band = hint ? `<p class="bk2-band" role="note">🏦 은행 건물을 누르면 여기로 와요</p>` : "";
  const peek = `<p class="k-foot bk2-peek">🚪 섬에서 은행 문을 톡 누르면 안을 들여다볼 수 있어요</p>`;
  const vb = mi ? vaultBandHtml(w.vaultBand(), vault) + `<div class="k-list rt-minil">${rateMiniHtml(mi)}</div>` : "";   // 🏛️ 금고 알맞음 띠 + 기준금리 한 줄(개편 R4)
  return band + card + vb + bankFrontHtml(bankFrontOf(w)) + bankerPickHtml(w, more) + peek + empty + ledger;
}
/** 내역 칸: 날짜별(오늘·어제·n일 전, 많아야 7일) 쉬운 말 줄 */
export function bankLogDays(w) {
  const today = newsDay(w.time), list = weekRows(w).slice().reverse().slice(0, 7);
  return list.map(d => ({ day: d.day, label: d.day === today ? "오늘" : d.day === today - 1 ? "어제" : `${today - d.day}일 전`, inSum: d.inSum, outSum: d.outSum, end: d.end, rows: plainLedger(d) }));
}
function bankLogHtml(w) {
  const days = bankLogDays(w);
  if (!days.length) return `<p class="k-foot bk2-none">아직 장부가 없어요.</p>`;
  return days.map(d => bkHead(d.label, d.inSum, d.outSum) + (d.rows.length ? `<div class="k-list bk2-led">${bkLedRows(d.rows).map(kRow).join("")}</div>`
    : `<p class="k-foot bk2-none">오간 돈이 없어요.</p>`) + `<p class="k-foot">하루 끝 금고 🪙${fmtNum(d.end)}</p>`).join("");
}

/** 은행 앱 전체 HTML. tab = vault|log|loan|mon · adv = 🔧 자세히 보기 · more = 펼침을 기억하는 접기 · hint = 건물을 눌러 처음 왔을 때 띠 */
export function bankApp2Html(w, { tab = "vault", adv = false, more = (k, t, h, o) => moreBox(k, t, h, o), hint = false, pstep = 100 } = {}) {
  if (!w?.economy) return `<div class="k-empty" role="status"><div class="k-eic" aria-hidden="true">🏦</div><b>이 섬에는 은행이 없어요</b><p>은행이 생기면 금고와 장부가 여기 나와요.</p></div>`;
  const tabs = bankTabsOf({ adv, mon: !!w.monInfo?.() }), on = bankTabFix(tab, tabs);
  const seg = kSeg(tabs, on, { name: "bktab", label: "은행 앱" });
  const body = on === "log" ? (adv ? bankHtml(w, more, { only: ["today"] }) : "") + bankLogHtml(w)   // 🔧 자세히 보기면 오늘 장부를 세금·숙박비·대출 상환까지 나눈 접기도(예전 자세히 보기 은행에 있던 것)
    : on === "loan" ? bankHtml(w, more, { only: ["loan", "town", "goods"] })
    : on === "mon" ? monHtml(w, { more, pstep })
    : on === "rate" ? rateBoardHtml(w)
    : bankVaultHtml(w, { hint, more }) + (adv ? "" : `<p class="k-foot">대출과 마을 돈은 설정에서 자세히 보기를 켜면 나와요.</p>`);
  return `<div class="bk2" data-tab="${on}">${seg}${body}</div>`;
}

/** 🖨️ 긴급 발행 아래 판 HTML. step = 고른 양 · have = 가진 꿈방울 등(비용 훅) · easy = 쉬운 보기 글 */
export function mintSheetHtml(w, { step = 100, easy = true, have = null } = {}) {
  const mi = w?.monInfo?.(); if (!mi) return "";
  const ei = w.emergInfo(), left = mi.printLeft, pick = printPick(step, left), vault = Math.floor(w.bank?.vault || 0);
  const cost = pick ? MON.mintCost(pick, w) : { dream: 0 }, pay = MON.mintPayable(cost, have);
  const text = pick ? printAsk(pick, mi, { easy }).body : ei?.wait > 0 ? `긴급 발행은 ${ei.wait}일 뒤에 다시 쓸 수 있어요.` : "지금은 금고가 넉넉해서 긴급 발행이 꺼져 있어요.";
  const steps = MON.PRINT_STEPS.map(s => `<button type="button" class="bk2-step${s === pick ? " on" : ""}" data-mint="step" data-v="${s}" aria-pressed="${s === pick}"${s > left ? " disabled" : ""}><span aria-hidden="true">🪙</span>${s}</button>`).join("");
  const rows = [
    { title: "한 번에 찍을 수 있어요", value: `🪙${fmtNum(left)}`, tag: "div" },
    { title: "다음 긴급 발행", value: `마을 ${EMERG_GAP}일 뒤`, tag: "div" },
    pick ? { title: "찍고 나면 금고", value: `🪙${fmtNum(vault + pick)}`, tag: "div" } : null,
    cost.dream > 0 ? { icon: "🫧", title: `꿈방울 ${cost.dream}개 들어요`, value: `가진 것 ${fmtNum(have?.dream || 0)}`, tag: "div", danger: !pay } : null,
  ];
  const go = pick ? `<button type="button" class="go bk2-do" data-mint="go" data-v="${pick}"${pay ? "" : " disabled"}>🖨️ 🪙${pick} 찍기</button>`
    : `<button type="button" class="go bk2-do" disabled>🖨️ 지금은 못 찍어요</button>`;
  return `<div class="k-scrim" data-mint="close" aria-hidden="true"></div><div class="k-sheet" role="dialog" aria-modal="true" aria-labelledby="mintTitle" tabindex="-1">` +
    `<div class="k-sheethd"><b id="mintTitle">🖨️ 긴급 발행, 얼마나 찍을까요?</b><button type="button" class="k-close" data-mint="close" aria-label="닫기">✕</button></div>` +
    `<p class="k-stext">${kEsc(text)}</p><div class="bk2-steps" role="group" aria-label="찍을 양">${steps}</div>${kList(rows)}${go}</div>`;
}

/** 섬에서 누른 건물이 은행 앱을 여나: 둘러보기에서 다 지은 은행만(공사 중 은행은 공사장 카드 그대로, 건설 모드는 아무것도 안 함) */
export function bankTapOpens(b, w, mode = "view") {
  if (!b || mode !== "view" || !BUILDINGS[b.defId]?.bank) return false;
  return w?.isDone ? !!w.isDone(b) : true;
}
