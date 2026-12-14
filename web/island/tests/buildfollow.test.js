// 건물 짓기 고스트가 마우스를 따라오기(사용자 요청 「건물짓기때 마우스따라오기」): tools.js 상태 기계를 진짜 코드로 시험. node --test tests/
// tools.js는 three를 불러서 node에서 그대로 못 엶 → 불러오기 갈고리로 three만 아무 일도 안 하는 가짜로 바꿈(월드·판정은 진짜)
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { toWorldX, toWorldZ } from "../src/config.js";
import { cardSide, cardSideNext, followText, pinText, pickFirstText } from "../src/systems/buildSpot.js";

const STUB = `const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === "then" ? undefined : any, apply: () => any, construct: () => any, set: () => true });
export const Mesh = any, PlaneGeometry = any, MeshBasicMaterial = any, Group = any, BoxGeometry = any, ConeGeometry = any, InstancedMesh = any, Raycaster = any, Vector2 = any, Vector3 = any, Plane = any, Matrix4 = any, MOUSE = {}, TOUCH = {};`;
register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, next) { if (s === "three") return { url: "data:text/javascript," + encodeURIComponent(${JSON.stringify(STUB)}), shortCircuit: true }; return next(s, c); }`));
// 창(window) 이벤트: tools.js가 addEventListener로 거는 것(누르기 장치 · 키 · 손 떼기)을 여기서 직접 부름
const WIN = {};
globalThis.addEventListener = (type, fn) => { (WIN[type] ||= []).push(fn); };
const { Tools } = await import("../src/systems/tools.js");

let T = 0;
/** 화면 좌표 = 칸 좌표(clientX = x, clientY = z)로 쓰는 가짜 캔버스. pick은 시험마다 덮어씀 */
function rig({ target = null } = {}) {
  for (const k of Object.keys(WIN)) delete WIN[k];
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.instantBuild = true;
  for (const n of ["목수", "미니", "황금"]) w.addUnitByName(n);
  w.bank.vault = 1e6;
  const L = {}, dom = { addEventListener: (t, fn) => { (L[t] ||= []).push(fn); }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 700 }), style: {} };
  const statuses = [], plans = [];
  const controls = { target };
  const tools = new Tools({ world: w, scene: { add() {} }, camera: {}, dom, controls, chunks: { meshes: new Map() }, buildingViews: { setHighlight() {}, preview() {} }, onStatus: t => statuses.push(t) });
  tools.onPlan = (on, ok) => plans.push({ on, ok });
  tools.pick = (x, z) => x < 0 ? null : { x, z };                                // 음수 = 하늘(칸 없음)
  let checks = 0; const check = w.check.bind(w); w.check = (...a) => { checks++; return check(...a); };
  const fire = (list, e) => { for (const fn of list || []) fn(e); };
  const ev = (o = {}) => ({ pointerType: "mouse", pointerId: 1, isPrimary: true, button: 0, clientX: 0, clientY: 0, timeStamp: (T += 30), ...o });
  const api = {
    w, tools, statuses, plans, get checks() { return checks; },
    card: () => plans[plans.length - 1],
    move: (x, z, o) => fire(L.pointermove, ev({ clientX: x, clientY: z, ...o })),
    leave: () => fire(L.pointerleave, ev()),
    /** 짧게 톡(누르고 바로 뗌) — 창 pointerdown(장치 기억) → 캔버스 pointerdown → 창 pointerup */
    tap: (x, z, o) => { const e = ev({ clientX: x, clientY: z, ...o }); fire(WIN.pointerdown, e); fire(L.pointerdown, e); fire(WIN.pointerup, { ...e, timeStamp: (T += 60) }); },
    /** 화면 밖 단추(🔨 건설 · ✕ 취소)를 마우스로 누름: 창 pointerdown만 받고 일은 단추가 함 */
    button: (fn, type = "mouse") => { fire(WIN.pointerdown, ev({ pointerType: type })); fn(); },
    key: (code, o = {}) => fire(WIN.keydown, { code, target: null, preventDefault() {}, ...o }),
  };
  return api;
}
/** 건물(처음엔 가로등 1×1)을 지을 수 있는 가운데 칸 n개(서로 6칸 넘게 떨어짐) + 건물이 있는 칸 하나 */
function spots(w, n, id = "streetlamp") {
  const c = w.center, out = [], o = id === "house" ? 1 : 0;                      // 3×3 집: 가운데 칸 = 기준 칸 + 1
  for (let r = 3; r < 40 && out.length < n; r++) for (let k = 0; k < 48 && out.length < n; k++) {
    const a = k / 48 * 6.283, x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z + Math.sin(a) * r);
    if (w.check(id, x - o, z - o, 0).ok && out.every(p => Math.abs(p.x - x) + Math.abs(p.z - z) > 6)) out.push({ x, z });
  }
  const b = [...w.buildings.values()][0];
  return { free: out, busy: { x: b.x, z: b.z } };
}
const at = (p, q) => p && p.x === q.x && p.z === q.z;

test("마우스: 따라오기 → 눌러 정하기(커서를 옮겨도 그대로) → 🔨 → 다시 따라오기 · 칸이 바뀔 때만 판정", () => {
  const R = rig(), { w, tools } = R, { free: [A, B, C], busy } = spots(R.w, 3);
  tools.setMode("build", "streetlamp");
  R.move(A.x, A.z);
  assert.ok(tools.plan.follow && at(tools.plan, A), "고스트가 커서 칸으로");
  assert.deepEqual(R.card(), { on: true, ok: true }, "확인 카드가 그 자리 값을 보여 줌(지을 수 있음)");
  const said = R.statuses.length;
  R.move(busy.x, busy.z);
  assert.ok(at(tools.plan, busy) && tools.plan.follow); assert.deepEqual(R.card(), { on: true, ok: false }, "건물 위 = 빨강, 🔨 꺼짐");
  R.move(B.x, B.z); assert.ok(at(tools.plan, B)); assert.equal(R.card().ok, true);
  assert.equal(R.statuses.length, said, "따라오는 동안은 칸마다 알림을 띄우지 않음(카드가 보여 줌)");
  const n = R.checks; R.move(B.x, B.z); R.move(B.x, B.z); assert.equal(R.checks, n, "같은 칸에서 움직이면 판정 없음");
  R.move(-1, -1); assert.ok(at(tools.plan, B), "하늘(칸 없음)로 가도 마지막 자리 그대로"); assert.equal(R.card().on, true);
  R.tap(A.x, A.z);
  assert.ok(tools.pinned && at(tools.plan, A) && !tools.plan.follow, "누르면 그 자리로 정함");
  assert.equal(R.statuses.at(-1), pinText("가로등"));
  R.move(C.x, C.z); assert.ok(at(tools.plan, A), "정한 뒤에는 커서를 옮겨도 고스트가 그대로(🔨까지 갈 수 있게)");
  R.leave(); assert.equal(tools.ptrIn, false, "카드로 가면 캔버스를 떠남");
  const nb = w.buildings.size;
  R.button(() => tools.confirmBuild());
  assert.equal(w.buildings.size, nb + 1, "🔨 = 지음"); assert.ok(w.buildingAt(A.x, A.z), "정한 자리에");
  assert.ok(tools.plan.follow && at(tools.plan, A), "지은 뒤 다시 따라오기: 커서가 카드 위라 방금 지은 자리에서 시작");
  assert.deepEqual(R.card(), { on: true, ok: false }, "카드는 그대로(사라졌다 커서 밑에 다시 뜨지 않음), 이제 막힌 자리라 🔨 꺼짐");
  assert.match(R.statuses.at(-1), /가로등/, "지었다는 알림이 마지막(따라오기가 덮지 않음)");
  R.button(() => tools.confirmBuild());
  assert.equal(w.buildings.size, nb + 1, "🔨를 두 번 눌러도 한 채만");
  R.move(C.x, C.z); assert.ok(tools.plan.follow && at(tools.plan, C), "땅으로 돌아오면 다시 커서를 따라옴"); assert.equal(R.card().ok, true);
});

test("마우스: 정하지 않고 땅을 지나 🔨로 곧장 가면 짓지 않음 · 미리 놓은 자리와 땅 위 Enter는 지음", () => {
  // 실제 1440x900: 갤러리 카드에서 🔨로 곧장 가는 길에 커서가 땅을 지나 고스트가 카드 밑 칸으로 옮겨 가고, 🔨가 거기에 지었음(바탕 3b22013은 미리 놓은 자리에 지음)
  const R0 = rig(), { free: [A, B] } = spots(R0.w, 2);
  const R = rig({ target: { x: toWorldX(A.x + 0.5), z: toWorldZ(A.z + 0.5) } }), { w, tools } = R;
  tools.setMode("build", "streetlamp"); assert.ok(tools.plan.auto && at(tools.plan, A));
  R.move(B.x, B.z); R.leave();                                                  // 땅을 지나 카드로: 고스트는 커서가 마지막으로 지난 칸에 남음
  const nb = w.buildings.size;
  R.button(() => tools.confirmBuild());
  assert.equal(w.buildings.size, nb, "🔨: 고른 적 없는 자리에는 짓지 않음");
  assert.ok(tools.plan.follow && at(tools.plan, B), "고스트는 그대로, 땅으로 오면 다시 따라옴");
  assert.equal(R.statuses.at(-1), pickFirstText("가로등"), "먼저 누르라고 알림");
  R.key("Enter"); assert.equal(w.buildings.size, nb, "커서가 땅 밖이면 Enter도 같음");
  R.move(B.x, B.z); R.key("Enter"); assert.equal(w.buildings.size, nb + 1, "커서가 땅 위면 Enter = 보이는 커서 밑 고스트 자리에"); assert.ok(w.buildingAt(B.x, B.z));
  tools.setMode("view"); tools.setMode("build", "streetlamp"); assert.ok(tools.plan.auto && at(tools.plan, A), "커서가 땅에 오지 않으면 미리 놓은 자리 그대로");
  R.leave(); R.button(() => tools.confirmBuild()); assert.equal(w.buildings.size, nb + 2, "미리 놓은 자리는 🔨로 바로 지음(편의성 점검 4번 그대로)"); assert.ok(w.buildingAt(A.x, A.z));
});

test("마우스: 처음 고스트(화면 가운데 빈 자리)는 커서가 땅 위로 움직일 때까지만 · 안내 글", () => {
  const R0 = rig(), { free: [A, B] } = spots(R0.w, 2);
  const R = rig({ target: { x: toWorldX(A.x + 0.5), z: toWorldZ(A.z + 0.5) } }), { tools } = R;
  tools.setMode("build", "streetlamp");
  assert.ok(tools.plan.auto && at(tools.plan, A), "들어오면 가운데 가까운 빈 자리에 미리 놓음");
  assert.equal(R.statuses.at(-1), followText("가로등"), "마우스 안내");
  assert.equal(tools.following, true, "처음 안내는 🔨 대신 땅을 가리킴(coach)");
  R.move(B.x, B.z); assert.ok(tools.plan.follow && !tools.plan.auto && at(tools.plan, B), "움직이면 커서를 따라옴");
  R.key("Escape"); assert.equal(tools.mode, "view", "따라오는 중 Esc = 도구 끄기(미리 놓은 고스트 때와 같음)");
});

test("마우스: 정한 자리를 한 번 더 누르면 지음 · Enter는 지금 고스트 자리에 · 꾹 눌러 반복되는 Enter는 무시", () => {
  const R = rig(), { w, tools } = R, { free: [H] } = spots(R.w, 1, "house"), { busy } = spots(R.w, 0);
  tools.setMode("build", "house");
  R.move(H.x, H.z); R.tap(H.x, H.z); assert.ok(tools.pinned && at(tools.plan, H)); assert.equal(R.card().ok, true);
  const nb = w.buildings.size, N = { x: H.x + 1, z: H.z };
  R.tap(N.x, N.z);                                                              // 3×3 집: 고스트가 덮은 옆 칸 = 한 칸 옮기기(방 가구 놓기처럼 같은 칸만 놓기)
  assert.equal(w.buildings.size, nb, "옆 칸을 누르면 짓지 않고 다시 정하기만(한 칸 옮기려다 설계비를 내고 지어지지 않게)");
  assert.ok(tools.pinned); if (tools.spotOk(N.x, N.z)) assert.ok(at(tools.plan, N), "옆 칸으로 옮겨 정함");
  const P = { x: tools.plan.x, z: tools.plan.z };
  R.tap(P.x, P.z);
  assert.equal(w.buildings.size, nb + 1, "정한 가운데 칸을 한 번 더 누름 = 짓기"); assert.ok(w.buildingAt(P.x, P.z));
  assert.ok(tools.plan.follow && at(tools.plan, P), "지은 뒤 다시 따라옴(커서가 땅 위라 커서 칸, 방금 지은 집 위라 빨강)"); assert.equal(R.card().ok, false);
  R.move(busy.x, busy.z); R.tap(busy.x, busy.z); const bad = { ...tools.plan }, n1 = w.buildings.size;
  R.tap(busy.x, busy.z); assert.equal(w.buildings.size, n1, "못 짓는 자리(빨강)를 다시 눌러도 짓지 않고 다시 정하기만"); assert.deepEqual(tools.plan, bad);
  R.key("Escape"); assert.ok(tools.plan.follow, "Esc = 다시 따라오기");
  tools.setMode("build", "streetlamp"); const { free: [B, C] } = spots(w, 2);
  R.move(B.x, B.z); const n2 = w.buildings.size;
  R.key("Enter"); assert.equal(w.buildings.size, n2 + 1, "따라오는 중 Enter = 커서 밑 고스트 자리에"); assert.ok(w.buildingAt(B.x, B.z));
  R.move(C.x, C.z); R.key("Enter", { repeat: true }); assert.equal(w.buildings.size, n2 + 1, "반복 Enter는 무시");
});

test("마우스: Esc · ✕ = 정한 자리 풀고 다시 따라오기(카드는 그대로) → 한 번 더 Esc면 도구 끄기", () => {
  const R = rig(), { tools } = R, { free: [A, B] } = spots(R.w, 2);
  tools.setMode("build", "streetlamp");
  R.move(A.x, A.z); R.tap(A.x, A.z); R.move(B.x, B.z); assert.ok(at(tools.plan, A));
  R.key("Escape");
  assert.ok(tools.plan.follow && at(tools.plan, B), "커서가 땅 위면 곧바로 커서 칸으로"); assert.equal(tools.mode, "build");
  assert.equal(R.statuses.at(-1), followText("가로등"));
  R.tap(B.x, B.z); assert.ok(tools.pinned); R.leave();
  R.button(() => tools.clearPlan());
  assert.ok(tools.plan.follow && at(tools.plan, B), "✕(커서가 카드 위): 고스트는 제자리에서 다시 따라오기 시작"); assert.equal(R.card().on, true, "카드가 사라지지 않음");
  R.key("Escape"); assert.equal(tools.mode, "view");
});

test("마우스: 정해 둔 채 다른 건물로 바꾸면 그대로 정해 둠 · 따라오던 중이면 계속 따라옴", () => {
  const R = rig(), { tools } = R, { free: [A, B] } = spots(R.w, 2);
  tools.setMode("build", "streetlamp"); R.move(A.x, A.z); R.tap(A.x, A.z);
  R.button(() => tools.setMode("build", "flowerbed"));
  assert.ok(tools.pinned && at(tools.plan, A), "갤러리에서 바꿔도 정한 자리 그대로(카드로 가는 길에 고스트가 따라가지 않게)");
  R.move(B.x, B.z); assert.ok(at(tools.plan, A));
  R.key("Escape"); R.move(A.x, A.z);
  R.button(() => tools.setMode("build", "streetlamp"));
  assert.ok(tools.plan.auto, "따라오던 중이면 미리 놓기 → 땅으로 오면 다시 따라옴"); R.move(B.x, B.z); assert.ok(tools.plan.follow && at(tools.plan, B));
});

test("터치: 예전 그대로 — 손가락을 대지 않으면 칸이 없음, 톡 = 정하기, 같은 자리를 다시 톡 = 다시 정하기, 🔨 뒤에는 자리를 비움", () => {
  const R0 = rig(), { free: [A, B] } = spots(R0.w, 2);
  const R = rig({ target: { x: toWorldX(A.x + 0.5), z: toWorldZ(A.z + 0.5) } }), { w, tools } = R;
  R.button(() => {}, "touch"); assert.equal(tools.ptr, "touch");
  tools.setMode("build", "streetlamp");
  assert.ok(tools.plan.auto); assert.match(R.statuses.at(-1), /가까운 빈 자리에 놓아 봤어요/, "터치 안내 글은 그대로");
  assert.equal(tools.following, false, "처음 안내는 🔨을 가리킴(예전 그대로)");
  R.move(B.x, B.z, { pointerType: "touch" }); assert.ok(tools.plan.auto && at(tools.plan, A), "터치 움직임은 고스트를 옮기지 않음");
  R.tap(B.x, B.z, { pointerType: "touch" }); assert.ok(tools.pinned && at(tools.plan, B));
  assert.match(R.statuses.at(-1), /자리를 정했어요\. 🔨 건설을 누르면 지어요/);
  const nb = w.buildings.size;
  R.tap(B.x, B.z, { pointerType: "touch" }); assert.equal(w.buildings.size, nb, "터치로 같은 자리를 다시 톡해도 짓지 않음");
  R.button(() => tools.confirmBuild(), "touch"); assert.equal(w.buildings.size, nb + 1);
  assert.equal(tools.plan, null, "터치는 지은 뒤 자리를 비움(예전 그대로)"); assert.equal(R.card().on, false);
  R.tap(A.x, A.z, { pointerType: "touch" }); R.key("Escape"); assert.equal(tools.plan, null, "터치 Esc = 자리 취소(따라오기 없음)"); assert.equal(tools.mode, "build");
});

test("펜은 터치처럼: 펜을 띄워 움직여도 고스트가 따라오지 않음", () => {
  const R = rig(), { tools } = R, { free: [A, B] } = spots(R.w, 2);
  R.button(() => {}, "pen"); tools.setMode("build", "streetlamp");
  R.move(A.x, A.z, { pointerType: "pen" }); assert.ok(!tools.plan?.follow, "펜 움직임 = 따라오기 없음");
  R.tap(B.x, B.z, { pointerType: "pen" }); assert.ok(tools.pinned && at(tools.plan, B), "톡 = 정하기");
});

test("다리: 첫 칸은 정하기 전에도 커서를 따라오고(plan 없이 hover), 첫 칸을 누른 뒤에는 줄 끝이 커서를 따라옴", () => {
  const R = rig(), { tools } = R;
  tools.setMode("build", "bridge");
  assert.equal(tools.plan, null, "다리는 미리 놓지 않음");
  R.move(10, 10); assert.equal(tools.plan, null, "다리에는 따라오기 plan을 만들지 않음"); assert.ok(at(tools.hover, { x: 10, z: 10 }), "hover로 첫 칸 고스트가 따라옴(refresh가 hover를 씀)");
  R.tap(10, 10); assert.ok(tools.plan.bridge && !tools.plan.done && at(tools.plan, { x: 10, z: 10 }));
  R.move(14, 10); assert.ok(at(tools.hover, { x: 14, z: 10 }) && at(tools.plan, { x: 10, z: 10 }), "줄 끝은 hover(커서)");
  R.tap(14, 10); assert.ok(tools.plan.done); assert.equal(tools.plan.x1, 14);
  R.key("Escape"); assert.equal(tools.plan, null, "다리 Esc = 예전처럼 취소"); assert.equal(tools.mode, "build");
});

test("확인 카드 자리: 마우스를 따라오는 동안은 그대로(커서가 다가가면 달아나지 않게), 정하면 다시 봄", () => {
  const bot = { left: 400, right: 1040, top: 760, bottom: 830 }, top = { left: 400, right: 1040, top: 140, bottom: 210 }, under = { x: 700, y: 750 };
  assert.equal(cardSide(under, bot, top), "top", "고스트가 카드 가장자리에 걸림 → 예전 규칙은 위로");
  assert.equal(cardSideNext("bottom", under, bot, top, true), "bottom", "따라오는 중: 그대로");
  assert.equal(cardSideNext("top", { x: 700, y: 400 }, bot, top, true), "top", "위에 있던 카드도 따라오는 중엔 그대로");
  assert.equal(cardSideNext("bottom", under, bot, top, false), "top", "정하면 다시 봄");
  assert.equal(cardSideNext("top", { x: 700, y: 400 }, bot, top, false), "bottom");
});

test("안내 글: 짧고 괄호·가운뎃점 없음", () => {
  for (const t of [followText("작은 집"), pinText("작은 집"), pickFirstText("작은 집")]) { assert.ok(!/[()·]/.test(t), t); assert.ok(t.length < 60, t); }
});
