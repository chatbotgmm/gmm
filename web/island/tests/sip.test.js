// ☕ 들여다보기 카페의 코코아 컵(render/peekLife.js): 카운터에서 받은 뒤부터 손에 컵 · 앉으면 앉아서 한 모금 · 걸으면 들고 · 처음 열 때 이미 받은 갈매미는 컵을 들고 시작. 화면만(시뮬 값 그대로). node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { interiorOf } from "../src/world/interiors.js";
import { PeekLife, cocoaOf, sipModeOf } from "../src/render/peekLife.js";

const guest = (id, name) => ({ unitId: id, name, insideAct: null, bodyT: 39.5 });

test("코코아 사건 → 카운터에서 컵을 받은 뒤 컵(그 전엔 없음) · 걸으며 들고 → 자리에 앉으면 앉아서 마심 · 머리 ☕ · 한 줄", () => {
  const L = interiorOf("cafe"), life = new PeekLife(L, "cafe"), a = guest("a", "꽃"), b = guest("b", "미니");
  life.sync([a, b], { kind: "cafe", bar: null, queue: [] }, []);                  // 처음 열 때(사건 없음)
  for (let k = 0; k < 120; k++) life.step(0.1);
  const A = life.get("a"), B = life.get("b"); assert.equal(A.anim, "Sit"); assert.equal(A.sip, null, "코코아 전엔 컵 없음");
  life.sync([a, b], { kind: "cafe", bar: null, queue: [] }, [{ id: 1, ev: "cocoa", uId: "a", say: "☕ 코코아 🪙2" }]);
  life.step(0.1); assert.ok(!A.cup, "카운터에 닿기 전엔 아직 컵 없음"); assert.equal(life.iconOf(A), "☕");
  const seen = new Set(); for (let k = 0; k < 400 && !(A.cup && A.anim === "Sit"); k++) { life.step(0.1); seen.add(A.sip); }
  assert.ok(A.cup, "카운터에서 받음"); assert.ok(seen.has("hold"), "받은 뒤 자리로 걸으며 컵을 듦"); assert.equal(A.anim, "Sit"); assert.equal(A.sip, "sit", "앉아서 한 모금");
  life.sync([a, b], { kind: "cafe", bar: null, queue: [] }, []); assert.equal(A.label, "코코아 마시는 중"); assert.equal(life.iconOf(A), "☕");
  assert.equal(B.sip, null, "안 산 갈매미는 그대로"); assert.notEqual(B.label, "코코아 마시는 중");
  life.sync([b], { kind: "cafe", bar: null, queue: [] }, []); life.step(0.1); assert.ok(A.leaving); assert.equal(A.sip, null, "나갈 때는 내려놓음(👋)");
});

test("처음 열 때: 버퍼에 코코아를 받은 사건이 있는 갈매미는 컵을 든 채 제자리 · 한 번 하는 몸짓 동안은 내려놓음", () => {
  const L = interiorOf("cafe"), life = new PeekLife(L, "cafe"), a = guest("a", "꽃"), b = guest("b", "미니"), ev = [{ id: 5, ev: "cocoa", uId: "a" }];
  assert.deepEqual([...cocoaOf(ev)], ["a"]);
  life.skipTo(ev); life.sync([a, b], { kind: "cafe", bar: null, queue: [] }, ev); life.step(0.1);
  assert.ok(life.get("a").cup); assert.ok(!life.get("b").cup); assert.equal(life.get("a").acts.length, 0, "지난 사건은 다시 안 함");
  assert.equal(sipModeOf({ cup: true, anim: "Attack" }), null, "한 번 하는 몸짓 동안은 내려놓음");
  assert.equal(sipModeOf({ cup: true, anim: "Idle" }), "idle");
});
