// 🏛️ 기준금리 칸·금고 띠 화면(개편 R4): 13px 글·44px 단추 클래스·괄호와 가운뎃점 없음·예상 줄
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { rateBoardHtml, vaultBandHtml, rateMiniHtml, forecastRows } from "../src/ui/rateView.js";

function town() {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true });
  for (const n of ["목수", "미니"]) w.addUnitByName(n);
  w.units.forEach((u, i) => { u.coins = 400 + i * 100; });
  w.bank.vault = 300; return w;
}
const textOf = h => h.replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ");

test("기준금리 칸: ▼▲ 단추, 은행장 자동 단추 없음, 물가 띠, 다음 마을 날 예상 다섯 줄, 긴급 발행 카드", () => {
  const w = town(), h = rateBoardHtml(w), t = textOf(h);
  assert.match(h, /data-rate="down"/); assert.match(h, /data-rate="up"/);
  assert.ok(!/data-rate="auto"/.test(h), "은행장 자동 단추 없음"); assert.ok(!/rt-say/.test(h), "귀띔 없으면 말풍선 없음");
  assert.match(t, /2%면 다음 마을 날 예상/); assert.match(t, /예상은 지난 3일 마을 숫자로 셈해요/);
  assert.equal([...h.matchAll(/class="rt-fr"/g)].length, 5);
  assert.match(t, /긴급 발행/);
  assert.ok(!/[()·]/.test(t), "괄호·가운뎃점 없음: " + t.match(/.{0,20}[()·].{0,20}/)?.[0]);
  assert.ok(!/undefined|NaN/.test(h));
  w.setRate(4); const h2 = rateBoardHtml(w);
  assert.match(textOf(h2), /지금 2% → 다음 날 4%/); assert.match(textOf(h2), /4%면 다음 마을 날 예상/);
});

test("은행장 귀띔: 말풍선이 올리는 쪽 ▲을 가리키고, 말한 대로 고르면 사라짐(금리는 그대로)", () => {
  const w = town(); w.bank.mon.radv = { to: 2.5, why: "high", d: 3 };
  const h = rateBoardHtml(w), t = textOf(h);
  assert.match(t, /올리는 게 좋겠어요/); assert.match(h, /class="rt-step rt-hint" data-rate="up"/); assert.ok(!/rt-hint" data-rate="down"/.test(h));
  assert.equal(w.monInfo().rate, 2, "은행장은 금리를 안 바꿈"); assert.ok(!/[()·]/.test(t));
  assert.match(textOf(rateMiniHtml(w.monInfo())), /은행장 귀띔/);
  w.setRate(2.5); assert.ok(!/rt-say/.test(rateBoardHtml(w)));
  w.setRate(2); w.bank.mon.radv = { to: 1.5, why: "low", d: 3 }; assert.match(textOf(rateBoardHtml(w)), /내리는 게 좋겠어요/);
});

test("예상 줄: 물가·저금·이자·집 사기·장보기", () => {
  const w = town(), fc = w.rateForecast(2), rows = forecastRows(fc, w.monInfo().P);
  assert.deepEqual(rows.map(r => r.key), ["price", "save", "interest", "house", "shop"]);
  for (const r of rows) assert.ok(r.title && r.value && !/[()·]/.test(r.title + r.value));
});

test("금고 띠: 모자람·알맞음·남아돎 낱말과 막대, 기준금리 한 줄", () => {
  for (const [vault, word] of [[10, "모자람"], [80, "알맞음"], [500, "남아돎"]]) {
    const h = vaultBandHtml({ need: 20, lo: 60, hi: 100, word: vault < 60 ? "short" : vault > 100 ? "idle" : "ok" }, vault);
    assert.match(textOf(h), new RegExp(`금고 ${word}`)); assert.ok(!/[()·]/.test(textOf(h)));
  }
  const w = town(), m = rateMiniHtml(w.monInfo());
  assert.match(m, /data-bktab="rate"/); assert.match(textOf(m), /기준금리 2%/);
});

test("CSS: rt 글자 13px 이상, 단추 44px 이상", () => {
  const css = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const blk = css.slice(css.indexOf(".rt {"), css.indexOf(".rt {") + 6000);
  for (const m of blk.matchAll(/font-size:\s*(?:max\()?(\d+(?:\.\d+)?)px/g)) assert.ok(+m[1] >= 13, "글자 " + m[0]);
  for (const sel of [".rt-step {", ".rt-ebtn {"]) {
    const rule = blk.slice(blk.indexOf(sel), blk.indexOf("}", blk.indexOf(sel)));
    const h = rule.match(/min-height:\s*max\((\d+)px/); assert.ok(h && +h[1] >= 44, sel + " 높이 44px 이상");
  }
});
