// 읽기 쉬운 카드(B+C): 줄 목록 · 값 띠 · 흐름 줄 · 빠르기 막대 · 물결 그림. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { rowList, priceBand, flowLine, speedBars, waveSvg } from "../src/ui/hudParts.js";

test("줄 목록: 0인 줄(zero)과 빈 줄은 숨기고, 이름 …… 값 순서로, 경고 줄은 표시", () => {
  const h = rowList([{ icon: "📥", label: "맡긴 음식", value: "3개" }, { icon: "🛒", label: "사 먹음", value: "0번", zero: true }, null,
    { icon: "❄️", label: "버티는 날", value: "0.5일", tone: "low" }]);
  assert.equal((h.match(/<div class="row"/g) || []).length, 2);
  assert.doesNotMatch(h, /사 먹음/);
  assert.match(h, /맡긴 음식<\/span><b class="row-v">3개<\/b>/);
  assert.match(h, /data-tone="low"/);
  assert.equal(rowList([{ label: "x", value: "0", zero: true }]), "", "모두 숨으면 빈 글");
  assert.match(rowList([{ label: "<a>", value: "<b>" }]), /&lt;a&gt;/, "글은 이스케이프");
});

test("값 띠: 모음, 풂, 둘 다, 가운데 칸과 ▼ 지금 표시", () => {
  const cells = [2, 3, 4, 5].map(v => ({ v, text: `🪙${v}` }));
  const h = priceBand({ cells, buy: 3, sell: 4, now: 4, legend: ["📥 모음"] });
  assert.deepEqual([...h.matchAll(/data-z="(\w+)"/g)].map(m => m[1]), ["buy", "buy", "mid", "sell"]);
  assert.equal((h.match(/▼ 지금/g) || []).length, 1);
  assert.match(h, /data-z="mid" data-now="1">🪙4/);
  assert.match(h, /pb-leg/);
  const both = priceBand({ cells, buy: 4, sell: 3, now: 2 });
  assert.deepEqual([...both.matchAll(/data-z="(\w+)"/g)].map(m => m[1]), ["buy", "buy", "both", "sell"]);
  assert.doesNotMatch(priceBand({ cells, now: 2 }), /data-z="(buy|sell|both)"/, "끄기면 모두 가운데");
});

test("흐름 줄: 칸 사이에 화살표, 큰 수와 작은 이름", () => {
  const h = flowLine([{ icon: "💼", label: "상인" }, { icon: "🏚️", big: "🧱 3 / 60" }, { icon: "👷", label: "건축가" }], { label: "공사 재료" });
  assert.equal((h.match(/class="fl-a"/g) || []).length, 2);
  assert.match(h, /<b>🧱 3 \/ 60<\/b>/);
  assert.match(h, /aria-label="공사 재료"/);
});

test("빠르기 막대: 가장 빠른 것이 꽉 차고, 지금 자리는 data-on", () => {
  const h = speedBars([{ icon: "🌳", label: "밖", x: 0.5 }, { icon: "🛏️", label: "집 침대", x: 2, on: true }, { icon: "🩺", label: "당번", x: 4 }], { title: "낫는 빠르기" });
  assert.match(h, /width:13%/); assert.match(h, /width:50%/); assert.match(h, /width:100%/);
  assert.equal((h.match(/data-on="1"/g) || []).length, 1);
  assert.match(h, /×4<\/b>/);
});

test("물결 그림: 끄기 큰 물결, 보통 작은 물결, 강하게 평평 — 셋 다 다른 그림", () => {
  const d = [0, 1, 2].map(l => waveSvg(l).match(/d="([^"]+)"/)[1]);
  assert.equal(new Set(d).size, 3);
  assert.match(waveSvg(2), /aria-hidden="true"/);
});
