// 🏦 갈매폰 은행 앱(ui/bankApp.js) · 찍기 순간 규칙(ui/mintMoment.js) · 찍기 비용 훅(world/monetary.js mintCost) · 은행 건물 누르기 길(main.js)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as MON from "../src/world/monetary.js";
import { dayFlow, todayOf } from "../src/ui/bankView.js";
import { bldKindOf, PLAIN_CARD } from "../src/ui/bldView.js";
import { plainLedger, bkSum, bankApp2Html, bankTabsOf, bankTabFix, bankFrontOf, bankFrontHtml, mintSheetHtml, bankLogDays } from "../src/ui/bankApp.js";
import { mintPlan, mintCoins, mintFirstToday, mintCountAt, MINT_GAP_MS, MINT_COUNT_MS, MINT_COUNT_SHORT_MS } from "../src/ui/mintMoment.js";
import { UnitState } from "../src/data/types.js";

// 🫧 긴급 발행 꿈방울 비용(#47)은 tests/dreamshop.test.js에서 따로 봄: 여기 받침은 꿈방울을 넉넉히(dreamPurse 999)
function town() {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true });
  for (const n of ["목수", "미니"]) w.addUnitByName(n);
  w.units.forEach((u, i) => { u.coins = 400 + i * 100; });
  w.bank.vault = 300; w.dreamPurse = 999; return w;
}
/** 🖨️ 긴급 발행(개편 R4: 금고가 모자랄 때 마을 3일에 한 번)을 시험 받침으로: 금고를 잠깐 비우고 찍은 뒤 되돌림(장부엔 찍은 돈만 남음) · 쿨을 지움 */
const emerg = (w, n) => { const keep = w.bank.vault; w.bank.vault = 0; const got = w.print(n); w.bank.vault += keep; w.bank.mon.emDay = 0; return got; };
/** 화면에 나오는 글만(태그·속성 빼고) */
const textOf = html => html.replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/g, " ");

test("장부 쉬운 말: 세금·집 계약금·대출 상환은 「갈매미들이 낸 돈」 한 줄, 0인 줄은 빠짐, 들어온 돈 먼저", () => {
  const w = town(); emerg(w, 100); w.led("tax", 3); w.led("house", 20); w.led("repay", 4); w.led("wages", 7); w.led("fees", 25);
  const rows = plainLedger(dayFlow(todayOf(w)));
  assert.deepEqual(rows.map(r => [r.title, r.n, r.dir]), [["갈매미들이 낸 돈", 27, "in"], ["찍은 동전", 100, "in"], ["설계비", 25, "out"], ["품삯", 7, "out"]]);
  for (const r of rows) { assert.ok(r.sub && r.icon); assert.ok(!/[()·]/.test(r.title + r.sub), `괄호·가운뎃점 없음: ${r.title} ${r.sub}`); assert.ok(!/세금|숙박|대출|물가/.test(r.title + r.sub), "쉬운 말에 속사정 없음"); }
  assert.deepEqual(plainLedger(dayFlow(null)), [], "빈 날은 줄 없음");
  assert.deepEqual(plainLedger(null), []);
});

test("은행 앱 쉬운 보기: 칸은 [내 금고 | 🏛️ 기준금리 | 내역](개편 R4 사용자 결정 4), 잔액 카드와 긴급 발행 단추와 오늘 장부, 대출·마을 돈·세금은 없음", () => {
  const w = town(); emerg(w, 100); w.led("tax", 3); w.led("wages", 7);
  assert.deepEqual(bankTabsOf().map(t => t.label), ["내 금고", "내역"], "중앙은행이 없는 섬");
  assert.deepEqual(bankTabsOf({ mon: true }).map(t => t.label), ["내 금고", "🏛️ 기준금리", "내역"]);
  for (const tab of ["vault", "log", "loan", "mon"]) {
    const h = bankApp2Html(w, { tab, adv: false }), t = textOf(h);
    assert.ok(!/mon-kpis|세금|숙박|마을에 도는 돈|×\d/.test(h), `쉬운 은행(${tab})엔 속사정 없음`);
    assert.ok(!/[()·]/.test(t), `쉬운 은행(${tab}) 글에 괄호·가운뎃점 없음: ${t.match(/.{0,20}[()·].{0,20}/)?.[0]}`);
    assert.ok(!/undefined|NaN/.test(h));
    assert.match(h, /data-bktab="vault"/); assert.match(h, /data-bktab="log"/); assert.match(h, /data-bktab="rate"/); assert.ok(!/data-bktab="loan"|data-bktab="mon"/.test(h));
    if (tab === "loan" || tab === "mon") assert.match(h, /data-tab="vault"/, "쉬운 보기에 없는 칸은 내 금고로");
  }
  const v = bankApp2Html(w, { tab: "vault" });
  assert.match(v, /class="bk2-card" data-tone="ok"/); assert.match(v, /class="bk2-num" data-v="400">400</); assert.ok(!/data-mint="open"/.test(v), "금고가 넉넉하면 긴급 발행 단추 없음");
  assert.match(v, /class="rt-vband k-card" data-word="idle"/, "금고 알맞음 띠(남아돎)"); assert.match(v, /data-bktab="rate"[\s\S]*기준금리 2%/, "기준금리 한 줄");
  assert.match(v, /오늘 들어온 돈 <b>\+103<\/b> 나간 돈 <b>−7<\/b>/); assert.match(v, /갈매미들이 낸 돈/); assert.match(v, /찍은 동전/);
  assert.match(v, /자세히 보기를 켜면 나와요/);
  const lg = bankApp2Html(w, { tab: "log" }); assert.match(lg, /<span>오늘<\/span>/); assert.match(lg, /하루 끝 금고 🪙400/);
  assert.equal(bankLogDays(w)[0].label, "오늘");
});

test("은행 앱 자세히 보기: 대출 칸(대출·마을 돈·가공품 접기)과 중앙은행 칸이 더 생김, 경제가 없는 섬은 빈 상태", () => {
  const w = town();
  assert.deepEqual(bankTabsOf({ adv: true, mon: true }).map(t => t.v), ["vault", "rate", "log", "loan", "mon"]);
  assert.deepEqual(bankTabsOf({ adv: true, mon: false }).map(t => t.v), ["vault", "log", "loan"]);
  assert.equal(bankTabFix("mon", bankTabsOf()), "vault"); assert.equal(bankTabFix("log", bankTabsOf()), "log");
  const loan = bankApp2Html(w, { tab: "loan", adv: true });
  assert.deepEqual([...loan.matchAll(/data-more="([^"]+)"/g)].map(m => m[1]), ["bank.loan", "bank.town", "bank.goods"]);
  assert.match(bankApp2Html(w, { tab: "mon", adv: true }), /mon-kpis/);
  assert.ok(!/자세히 보기를 켜면/.test(bankApp2Html(w, { tab: "vault", adv: true })));
  // 자세히 보기 「내역」: 예전 자세히 보기 은행의 나눈 오늘 장부(세금·대출 상환 줄)가 남음, 쉬운 보기에는 없음
  w.led("tax", 3); w.led("repay", 4);
  const log = bankApp2Html(w, { tab: "log", adv: true });
  assert.ok(log.indexOf('data-more="bank.today"') >= 0 && log.indexOf('data-more="bank.today"') < log.indexOf("bk2-h"), "자세히 보기 내역 맨 위에 오늘 장부 접기");
  assert.match(log, /세금/); assert.match(log, /대출 상환/);
  assert.ok(!/bank\.today|세금/.test(bankApp2Html(w, { tab: "log", adv: false })), "쉬운 보기 내역에는 없음");
  // 개편 R3: 🪙 마을 돈 칩은 위 네비 카드에서 빠지고 은행 앱 안에만(「마을에 도는 돈」 접기). 카드의 🏦 칸은 금고 탭, 📈 물가 칸은 자세히 보기면 중앙은행 탭
  { const hudSrc = readFileSync(new URL("../src/ui/hud.js", import.meta.url), "utf8"), page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    assert.ok(!/chipTown/.test(hudSrc) && !/id="chipTown"/.test(page), "마을 돈 칩 없음");
    assert.match(hudSrc, /this\.chipVault\.onclick = \(\) => \{ this\.bankTab = "vault";/); assert.match(hudSrc, /this\.chipPrice\.onclick = \(\) => \{ this\.bankTab = VIEW\.adv \? "mon" : "vault";/); }
  const old = World.create(7, seededRandom(3)); old.buildings.clear?.();
  if (!old.economy) assert.match(bankApp2Html(old), /이 섬에는 은행이 없어요/);
});

test("금고 바닥: 빨간 카드, 밀린 품삯 줄, 「금고가 비면」 목록, 단추 글이 품삯 주기 · 다 찍으면 단추가 꺼짐", () => {
  const w = town(); w.bank.vault = 0; w.bank.owed = 12; w.units[0].wageOwed = 12;
  const h = bankApp2Html(w);
  assert.match(h, /data-tone="empty"/); assert.match(h, /바닥났어요/); assert.match(h, /밀린 품삯 <b>🪙12<\/b> 갈매미 1마리/);
  assert.match(h, /금고가 비면 이렇게 돼요/); assert.match(h, /🖨️ 긴급 발행으로 품삯 주기/);
  assert.equal(w.print(100), 100); w.bank.vault = 0; w.bank.short = 1;
  assert.match(bankApp2Html(w), /<button type="button" class="bk2-mint" disabled>🖨️ 긴급 발행은 3일 뒤에/);
});

test("은행 앞: 은행 안이나 볼일로 문 앞에 온 갈매미만, 아무도 없으면 줄을 안 그림, 이름은 이스케이프", () => {
  const w = town(), bk = w.bankB();
  assert.ok(bk, "새 섬은 은행이 있음");
  for (const u of w.units) { u.x = bk.door.x + 20; u.z = bk.door.z + 20; u.insideBuildingId = null; u.path = null; }
  assert.deepEqual(bankFrontOf(w), []); assert.equal(bankFrontHtml([]), ""); assert.ok(!/bk2-front/.test(bankApp2Html(w)));
  const [a, b] = w.units; a.insideBuildingId = bk.id; a.name = "<모래>";
  b.state = UnitState.GoBank; b.bankFor = "sell"; b.x = bk.door.x + 2; b.z = bk.door.z;
  const f = bankFrontOf(w); assert.deepEqual(f.map(g => g.doing), ["은행 안에 있어요", "재료를 팔러 왔어요"], "상인 B안: 나무·돌·철을 은행 창구에서 팖");
  b.bankFor = "save"; assert.equal(bankFrontOf(w)[1].doing, "예금하러 왔어요"); b.bankFor = "peddle"; assert.equal(bankFrontOf(w)[1].doing, "소지품을 팔러 왔어요"); b.bankFor = "sell";
  const h = bankFrontHtml(f); assert.match(h, /은행에 2마리 왔어요/); assert.match(h, /&lt;모래&gt;가 은행 안에 있어요/); assert.match(h, /data-bkfront="go"/); assert.ok(!/<모래>/.test(h));
  b.state = UnitState.Sleep; assert.equal(bankFrontOf(w).length, 1, "자는 갈매미는 안 셈");
  assert.match(bankFrontHtml(bankFrontOf(w)), /&lt;모래&gt;가 은행에 왔어요/);
});

test("긴급 발행 아래 판: 50·100 큰 칸, 「한 번에 찍을 수 있어요」, 「찍고 나면 금고」, 🫧 꿈방울 비용 줄과 가진 수, 쿨이면 꺼짐", () => {
  const w = town(); w.bank.vault = 10;
  const h = mintSheetHtml(w, { step: 200, easy: true });
  assert.match(h, /data-mint="step" data-v="100" aria-pressed="true"/, "없는 200은 100으로"); assert.match(h, /한 번에 찍을 수 있어요[\s\S]*🪙100/); assert.match(h, /찍고 나면 금고[\s\S]*🪙110/);
  assert.match(h, /다음 긴급 발행[\s\S]*마을 3일 뒤/);
  assert.match(h, /data-mint="go" data-v="100">🖨️ 🪙100 찍기/); assert.match(h, /꿈방울 3개 들어요[\s\S]*가진 것 999/, "#47 꿈방울 지갑이 생겨 비용 줄이 나옴");
  assert.ok(!/[()·]/.test(textOf(h)), "괄호·가운뎃점 없음");
  w.print(50); const h2 = mintSheetHtml(w, { step: 100 });
  assert.match(h2, /class="go bk2-do" disabled>🖨️ 지금은 못 찍어요/); assert.match(h2, /3일 뒤에 다시 쓸 수 있어요/);
  const old = World.create(7, seededRandom(3)); if (!old.monInfo?.()) assert.equal(mintSheetHtml(old), "");
});

test("꿈방울 훅: 지갑(mintPurse)이 없으면 { dream: 0 }, 있으면 3개(World에 지갑이 생김 #47) · 낼 수 있나는 가진 수로", () => {
  for (const n of MON.PRINT_STEPS) assert.deepEqual(MON.mintCost(n), { dream: 0 });
  assert.deepEqual(MON.mintCost(100, { mintPurse: () => ({ dream: 5 }) }), { dream: 3 }, "#47 꿈방울 지갑이 생기면 3개");
  assert.equal(MON.mintPayable({ dream: 0 }), true); assert.equal(MON.mintPayable(null), true);
  assert.equal(MON.mintPayable({ dream: 2 }, { dream: 1 }), false); assert.equal(MON.mintPayable({ dream: 2 }, { dream: 2 }), true); assert.equal(MON.mintPayable({ dream: 2 }), false);
  const w = town(); w.bank.vault = 10; const v0 = w.bank.vault; assert.equal(typeof w.mintPurse, "function", "World에 꿈방울 지갑"); assert.deepEqual(MON.mintCost(100, w), { dream: 3 });
  assert.equal(w.print(100), 100); assert.equal(w.bank.vault, v0 + 100); assert.equal(w.printLeft(), 0, "3일 쿨"); assert.equal(w.dreamPurse, 996, "찍으면 3개 냄");
  const p = town(); p.bank.vault = 10; let spent = null; p.mintPurse = () => ({ dream: 2 }); p.mintSpend = c => { spent = c; };
  assert.equal(p.print(100), 0, "꿈방울 2개로는 못 찍음"); p.mintPurse = () => ({ dream: 3 }); assert.equal(p.print(100), 100); assert.deepEqual(spent, { dream: 3 }, "찍으면 꿈방울을 냄");
  const src = readFileSync(new URL("../src/world/World.js", import.meta.url), "utf8");
  assert.match(src, /MON\.mintPayable\(cost, this\.mintPurse\?\.\(\)\)/, "World.print이 비용 훅을 거침");
});

test("찍기 순간 규칙: 효과 끄기면 숫자만, 첫 찍기만 동전, 섬 연출은 화면에 보일 때 1.5초에 한 번, 동전 2~4개", () => {
  assert.deepEqual(mintPlan({ n: 100, first: true, calm: true, onScreen: true }), { count: 0, drop: 0, glow: false, coins: 0 });
  assert.deepEqual(mintPlan({ n: 100, first: true, onScreen: true }), { count: MINT_COUNT_MS, drop: 3, glow: true, coins: 2 });
  assert.deepEqual(mintPlan({ n: 200, first: false, onScreen: true }), { count: MINT_COUNT_SHORT_MS, drop: 0, glow: true, coins: 0 }, "두 번째부터는 짧게, 동전 없음");
  assert.equal(mintPlan({ n: 100, first: true, onScreen: false }).glow, false, "화면 밖이면 섬 연출 없음");
  assert.equal(mintPlan({ n: 100, first: true, onScreen: true, sinceLast: MINT_GAP_MS - 1 }).glow, false, "연달아 찍으면 겹치지 않음");
  assert.equal(mintPlan({ n: 100, first: true, onScreen: true, sinceLast: MINT_GAP_MS }).coins, 2);
  assert.equal(mintPlan({ n: 0 }).count, 0);
  assert.deepEqual([50, 100, 150, 200, 300, 1000].map(mintCoins), [2, 2, 3, 4, 4, 4]);
  assert.equal(mintFirstToday({ n: 100, today: 100 }), true); assert.equal(mintFirstToday({ n: 100, today: 200 }), false); assert.equal(mintFirstToday(null), false);
  assert.equal(mintCountAt(100, 200, 0), 100); assert.equal(mintCountAt(100, 200, 1), 200); assert.equal(mintCountAt(100, 200, 5), 200);
  assert.ok(mintCountAt(100, 200, 0.5) > 150, "끝이 느려지는 꼴");
  // 하루 첫 찍기 판정은 World 'monPrint'의 today(그날 찍은 합)로
  const w = town(), ev = []; w.on("monPrint", e => ev.push(mintFirstToday(e))); emerg(w, 50); emerg(w, 100); assert.deepEqual(ev, [true, false]);
});

test("은행 건물 누르기: 다 지은 은행은 은행원 정하기 카드(bank), 은행 앱에는 은행원 고르기가 없음", () => {
  const w = town(), bk = w.bankB();
  assert.equal(bldKindOf(bk, w), "bank");
  const card = PLAIN_CARD.bank(bk, w), html = card.parts.join("");
  assert.match(html, /data-act="banker" data-id=""/); assert.ok(w.units.every(o => html.includes(`data-id="${o.unitId}"`)), "갈매미마다 단추");
  assert.match(html, /data-app="bank"/, "은행 앱 열기 단추");
  assert.ok(w.setBanker(bk.id, w.units[0].unitId).ok); assert.match(PLAIN_CARD.bank(bk, w).parts.join(""), /aria-pressed="true"[^>]*class="on"><b>✓ /);
  assert.doesNotMatch(bankApp2Html(w, { tab: "vault" }), /data-banker|은행원 정하기/, "은행 앱에서 뺐음");
  const src = readFileSync(new URL("../src/main.js", import.meta.url), "utf8"); assert.doesNotMatch(src, /bankTapOpens|openFromBuilding/);
});

test("CSS: 은행 앱 움직임은 주스 묶음의 media 안에만, 효과 끄기를 봄", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8"), i = html.indexOf("✨ 게임 주스(render/juice.js)"), block = html.slice(i, html.indexOf("</style>", i));
  const media = block.indexOf("@media (prefers-reduced-motion: no-preference)");
  for (const k of ["juSheetRise", "juMintDrop", "juMintGlow", "juMintFall"]) { const at = block.indexOf(`@keyframes ${k}`); assert.ok(at > media, k); }
  assert.ok(!/animation[^;]*juMint/.test(html.slice(0, i)), "주스 묶음 밖에서는 찍기 움직임을 걸지 않음");
  assert.match(html, /<div id="phoneSheet" class="k-sheetwrap" hidden><\/div>/);
});

test("합계 글: 0이면 「0」, 아니면 부호 + 숫자 · 빈 날 은행 앱에 −0이 없음", () => {
  assert.equal(bkSum(0, "−"), "0"); assert.equal(bkSum(0.4, "+"), "0"); assert.equal(bkSum(42, "−"), "−42"); assert.equal(bkSum(1240, "+"), "+1,240");
  const w = town(); for (const tab of ["vault", "log"]) assert.ok(!/[−+]0(?![\d,])/.test(textOf(bankApp2Html(w, { tab }))), `${tab}: −0, +0 없음`);
});
