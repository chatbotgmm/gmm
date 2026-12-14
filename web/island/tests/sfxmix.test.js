// 효과음 검토 고침(audio/sfx.js · main.js · fireworks): 크기 곡선, 파일 이득, 안전 클리퍼, 부르는 곳 정적 검사. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { juVolGain, juFileGain, juClipCurve, Sfx } from "../src/audio/sfx.js";

const SRC = readFileSync(new URL("../src/audio/sfx.js", import.meta.url), "utf8");
const MAIN = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const HUD = readFileSync(new URL("../src/ui/hud.js", import.meta.url), "utf8");
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≈ ${b}`);

test("크기 막대: 제곱 곡선, 기본 0.7은 예전 크기(0.7) 그대로", () => {
  near(juVolGain(0.7), 0.7); near(juVolGain(0.35), 0.175); near(juVolGain(0), 0); near(juVolGain(1), 1 / 0.7);
  near(20 * Math.log10(juVolGain(0.5) / juVolGain(1)), 40 * Math.log10(0.5));   // 50%는 −12 dB(선형이면 −6 dB)
});

test("파일 이득: −6 dB로 만든 파일은 ×2, −8 dB 셋은 ×2.5, 변형 보정은 그 위에", () => {
  near(juFileGain("chop"), 10 ** (6 / 20)); near(juFileGain("metalLatch"), 10 ** (8 / 20));
  near(juFileGain("metalPot3"), 10 ** ((8 - 12.2) / 20)); near(juFileGain("metalClick"), 10 ** ((6 + 12.2) / 20));
  near(juFileGain("handleCoins2") / juFileGain("handleCoins"), 10 ** (12 / 20));                 // 동전 두 파일 12 dB 차이를 맞춤
});

test("안전 클리퍼: −2.5 dBFS 아래는 그대로, 어떤 입력도 0.97(−0.26 dBFS)을 넘지 않음", () => {
  const c = juClipCurve(), K = 4, n = c.length;
  for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * K, y = c[i] * K; assert.ok(Math.abs(y) <= 0.97 + 1e-6, `x=${x} → ${y}`); if (Math.abs(x) <= 0.75) near(y, x, 1e-6); }
  for (let i = 1; i < n; i++) assert.ok(c[i] >= c[i - 1], "곡선은 늘 오름");
});

test("node에서 만들어도(문서·창 없음) 미리 받기를 시작하지 않고 던지지 않음", () => {
  const s = new Sfx(); assert.equal(s.raw.size, 0); assert.equal(s.ctx, undefined);
});

test("부르는 곳: 단추 소리·발소리·불꽃·완공·선물·항구·실패 소리", () => {
  assert.match(SRC, /click: \["bookPlace3"\]/, "단추: 앞이 바로 나는 bookPlace3(bookFlip1은 0.58초 늦음)");
  assert.match(SRC, /JU_SFX_RANGE = \{ fwPop: 60(, maem: 20, maem1: 20)? \}/); assert.ok(!/GAP = \{ step:/.test(SRC), "발소리 간격은 sfx.step(audio/steps.js)이 따로 — 예전 0.5초 공용 간격이 따라가는 갈매미 발소리의 61%를 막았음");
  assert.match(SRC, /if \(k < 0\.02\) return;\s*\n\s*if \(!this\.ok\(name, P\)\) return;/, "멀어서 안 나는 소리는 최소 간격을 차지하지 않음");
  assert.ok(!/removeEventListener\("pointerdown"/.test(SRC), "손길 리스너를 지우지 않음(멈춘 소리를 다시 깨움)");
  assert.match(SRC, /visibilitychange/);
  assert.match(MAIN, /if \(e\.first\) return sfx\.chime\(\[392, 523\]/, "불꽃 종은 그 밤 첫 불꽃에만(못 냈으면 false → 다음 불꽃에)");
  assert.match(MAIN, /sfx\.step\(stepSurface\(world, u\.x, u\.z, u\), at\(u\), \{ followed: true/, "착지 발소리: 내려놓은 바닥 재질 · 자리");
  assert.match(MAIN, /sfx\.play\("done", \{ pos: at\(b\.door\), vol: 0\.4 \}\); sfx\.chime\(\[659, 784\], 0\.08, 0\.2, \{ delay: 0\.25 \}\)/);
  assert.match(MAIN, /sfx\.chime\(\[392, 330\], 0\.16, 0\.14, \{ pri: 2 \}\)/, "싫어하는 선물: 낮게 내려가는 두 음");
  assert.ok(!/pierDress\?\.grow\(e\.stars\); sfx\.chime\(\[196/.test(MAIN), "항구 확장에 뱃고동 없음(배 전용)");
  assert.match(HUD, /tools\.onBadSpot = why => \{ this\.sfx\?\.no\?\.\(\);/);
  assert.match(HUD, /play\("phoneOpen", \{ vol: 1 \}\)/); assert.match(HUD, /play\("phoneClose", \{ vol: 0\.2 \}\)/);
});

test("mp3 파일: 29개 합계가 README에 적은 크기와 같음", () => {
  const dir = new URL("../assets/sfx/", import.meta.url), readme = readFileSync(new URL("README.md", dir), "utf8");
  const names = ["bookClose", "bookFlip1", "bookFlip2", "bookOpen", "bookPlace1", "bookPlace2", "bookPlace3", "chop", "cloth1", "cloth2", "cloth3", "creak1", "doorClose_1", "doorClose_2", "doorOpen_1", "doorOpen_2", "dropLeather", "footstep00", "footstep01", "footstep02", "footstep03", "handleCoins", "handleCoins2", "handleSmallLeather", "metalClick", "metalLatch", "metalPot1", "metalPot2", "metalPot3"];
  const total = names.reduce((s, n) => s + statSync(new URL(n + ".mp3", dir)).size, 0);
  assert.ok(readme.includes(total.toLocaleString("en-US") + "바이트"), `README 크기 ${total}`);
});

test("불꽃: 첫 종을 못 냈으면(소리가 아직 안 켜짐 · 꺼짐) 다음 불꽃이 다시 첫 불꽃 — chime은 냈을 때만 true", () => {
  const FW = readFileSync(new URL("../src/render/fireworks.js", import.meta.url), "utf8"), SFX = readFileSync(new URL("../src/audio/sfx.js", import.meta.url), "utf8");
  assert.match(FW, /if \(this\.onBurst\?\.\(\{ first: this\.first, pos: [^)]*\}\) !== false\) this\.first = false;/);
  assert.match(SFX, /if \(!this\.ok\("chime" \+ notes\.join\(\)\)\) return false;/); assert.match(SFX, /if \(!out\) return false; if \(pri >= 3\)/); assert.match(SFX, /F\.t2, out\); \}\);\n    return true;\n  \}/);
});

test("단추 파일은 페이지를 열 때 오프라인 컨텍스트로 미리 해독(첫 손길의 단추 소리가 해독을 기다리다 빠지지 않게) · load는 받은 컨텍스트로 해독", () => {
  assert.match(SRC, /this\.load\(FILES\.click\[0\], new OAC\(1, 1, 48000\)\)/); assert.match(SRC, /load\(n, ac = this\.ctx\)/); assert.match(SRC, /const q = ac\.decodeAudioData\(/);
  const s = new Sfx(), ab = new ArrayBuffer(4), dec = []; s.raw.set("bookPlace3", Promise.resolve(ab));
  const off = { decodeAudioData: (b, res) => { dec.push(b); res({ duration: 0.26 }); } };
  return s.load("bookPlace3", off).then(b => { assert.equal(dec[0], ab); assert.equal(b.duration, 0.26); assert.equal(s.buf.get("bookPlace3"), b); assert.equal(s.load("bookPlace3"), undefined, "이미 해독됨 → 컨텍스트를 만든 뒤 다시 해독하지 않음"); });
});

test("받기·해독에 실패한 파일: 그 소리를 다시 낼 때 5초 넘게 지났으면 다시 받음(이름마다 두 번 더까지)", () => {
  const mk = f => { const s = new Sfx(); s.ctx = { state: "running", currentTime: 10 }; s.on = true; s.bornAt = 0; s.buf.set("chop", null); s.fails = new Map([["chop", f]]); s.calls = []; s.load = n => s.calls.push(n); return s; };
  let s = mk({ k: 1, at: performance.now() - 6000 }); s.play("chop"); assert.deepEqual(s.calls, ["chop"]);
  s = mk({ k: 1, at: performance.now() - 1000 }); s.play("chop"); assert.deepEqual(s.calls, [], "5초 안이면 다시 받지 않음");
  s = mk({ k: 3, at: performance.now() - 60000 }); s.play("chop"); assert.deepEqual(s.calls, [], "세 번 실패하면 그만");
});
