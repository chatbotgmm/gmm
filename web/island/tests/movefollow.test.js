// ↔ 건물 옮기기도 짓기처럼 마우스를 쓰면 든 건물(고스트)이 커서를 따라오기(사용자 요청 「옮기기도 고스트 따라가기 작동검토」).
// 시험 틀(가짜 three · 가짜 캔버스, clientX = 칸 x, clientY = 칸 z)은 buildfollow.test.js와 같음. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { toWorldX, toWorldZ } from "../src/config.js";
import { relocStatus } from "../src/ui/moveView.js";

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
/** 든 건물(b)을 옮길 수 있는 가운데 칸 n개(서로 멀리) */
function spots(R, b, n) {
  const { w, tools } = R, c = w.center, out = [];
  tools.setMode("move", b.id);
  for (let r = 4; r < 40 && out.length < n; r++) for (let k = 0; k < 48 && out.length < n; k++) {
    const a = k / 48 * 6.283, x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z + Math.sin(a) * r);
    if (tools.moveOk(x, z) && out.every(p => Math.abs(p.x - x) + Math.abs(p.z - z) > 7)) out.push({ x, z });
  }
  tools.setMode("view"); return out;
}
const at = (p, q) => p && p.x === q.x && p.z === q.z;
const houseOf = w => [...w.buildings.values()].find(b => b.defId === "house");
const bankCell = w => { const b = [...w.buildings.values()].find(b => b.defId === "bank"); return { x: b.x + 1, z: b.z + 1 }; };

test("마우스: 든 건물이 커서를 따라옴 → 눌러 정하기(커서를 옮겨도 그대로) → ↔ 옮기기 · 칸이 바뀔 때만 판정", () => {
  const R = rig(), { w, tools } = R, b = houseOf(w), [A, B, C] = spots(R, b, 3), busy = bankCell(w), home = [b.x, b.z];
  R.button(() => tools.setMode("move", b.id));                                   // 건물 카드의 ↔ 옮기기(마우스)
  assert.ok(tools.lift && tools.plan.home && !tools.pinned, "막 든 제자리는 정한 자리가 아님(커서가 땅에 오면 따라옴)");
  assert.equal(R.statuses.at(-1), relocStatus("작은 집", "follow"), "마우스 안내");
  R.move(A.x, A.z); assert.ok(tools.plan.follow && tools.plan.lift && at(tools.plan, A), "고스트가 커서 칸으로");
  assert.deepEqual(R.card(), { on: true, ok: true });
  const said = R.statuses.length;
  R.move(busy.x, busy.z); assert.ok(at(tools.plan, busy)); assert.deepEqual(R.card(), { on: true, ok: false }, "은행 위 = 빨강, ↔ 꺼짐");
  R.move(B.x, B.z); assert.ok(at(tools.plan, B)); assert.equal(R.card().ok, true);
  assert.equal(R.statuses.length, said, "따라오는 동안은 칸마다 알림을 띄우지 않음");
  const n = R.checks; R.move(B.x, B.z); assert.equal(R.checks, n, "같은 칸에서 움직이면 판정 없음");
  R.move(-1, -1); assert.ok(at(tools.plan, B), "하늘로 가도 마지막 자리 그대로");
  R.tap(A.x, A.z); assert.ok(tools.pinned && at(tools.plan, A) && !tools.plan.follow, "누르면 그 자리로 정함");
  assert.equal(R.statuses.at(-1), relocStatus("작은 집", "pin"));
  R.move(C.x, C.z); assert.ok(at(tools.plan, A), "정한 뒤에는 커서를 옮겨도 그대로(↔ 단추까지 갈 수 있게)");
  R.leave(); R.button(() => tools.confirmBuild());
  assert.ok(!tools.lift && (b.x !== home[0] || b.z !== home[1]), "↔ 옮기기 = 정한 자리로 옮김"); assert.equal(w.buildingAt(A.x, A.z), b);
});

test("마우스: 정한 자리를 한 번 더 누르면 옮김 · Esc는 정한 자리를 풀고 다시 따라옴 → 한 번 더 Esc는 내려놓기", () => {
  const R = rig(), { w, tools } = R, b = houseOf(w), [A, B] = spots(R, b, 2), home = [b.x, b.z];
  R.button(() => tools.setMode("move", b.id));
  R.move(A.x, A.z); R.tap(A.x, A.z); assert.ok(tools.pinned);
  R.key("Escape"); assert.ok(tools.lift && tools.plan.follow && at(tools.plan, A), "Esc: 정한 자리 풀기, 든 채로 다시 따라옴");
  assert.equal(R.statuses.at(-1), relocStatus("작은 집", "follow"));
  R.move(B.x, B.z); assert.ok(at(tools.plan, B));
  R.key("Escape"); assert.ok(!tools.lift && tools.mode === "move" && b.x === home[0] && b.z === home[1], "따라오는 중 Esc = 내려놓기(제자리)");
  R.key("Escape"); assert.equal(tools.mode, "view", "또 Esc = 도구 끄기");
  R.button(() => tools.setMode("move", b.id));
  R.move(B.x, B.z); R.tap(B.x, B.z); R.tap(A.x, A.z); assert.ok(tools.lift && at(tools.plan, A), "다른 칸 = 그 칸으로 다시 정하기(바로 옮기지 않음)");
  R.tap(A.x, A.z); assert.ok(!tools.lift && w.buildingAt(A.x, A.z) === b, "같은 칸을 한 번 더 = 옮김");
});

test("마우스: 정하지 않고 땅을 지나 ↔ 단추로 곧장 가면 옮기지 않음 · 땅 위 Enter는 옮김", () => {
  const R = rig(), { w, tools } = R, b = houseOf(w), [A] = spots(R, b, 1), home = [b.x, b.z];
  R.button(() => tools.setMode("move", b.id));
  R.move(A.x, A.z); R.leave(); R.button(() => tools.confirmBuild());
  assert.ok(tools.lift && b.x === home[0] && b.z === home[1], "고른 적 없는 자리로는 안 옮김");
  assert.equal(R.statuses.at(-1), relocStatus("작은 집", "pickFirst"));
  R.move(A.x, A.z); R.key("Enter"); assert.ok(!tools.lift && w.buildingAt(A.x, A.z) === b, "커서가 땅 위면 Enter = 보이는 고스트 자리로");
});

test("마우스: R 돌리기는 따라오는 고스트에도 바로", () => {
  const R = rig(), { tools } = R, b = houseOf(R.w), [A] = spots(R, b, 1);
  R.button(() => tools.setMode("move", b.id)); R.move(A.x, A.z);
  const r0 = tools.rot; R.key("KeyR"); assert.equal(tools.rot, (r0 + 3) % 4); assert.ok(tools.plan.follow && at(tools.plan, A), "돌려도 커서 칸 그대로");
});

test("터치: 예전 그대로(움직임으로 따라오지 않음 · 톡 = 정하기 · 같은 곳 다시 톡은 옮기지 않음 · ✕는 내려놓기)", () => {
  const R = rig(), { w, tools } = R, b = houseOf(w), [A, B] = spots(R, b, 2), home = [b.x, b.z], T = { pointerType: "touch" };
  R.button(() => tools.setMode("move", b.id), "touch");
  assert.equal(R.statuses.at(-1), relocStatus("작은 집", "picked"));
  R.move(A.x, A.z, T); assert.ok(tools.plan.home, "터치 움직임으로는 안 따라옴");
  R.tap(A.x, A.z, T); assert.ok(at(tools.plan, A) && !tools.plan.follow);
  R.tap(A.x, A.z, T); assert.ok(tools.lift && b.x === home[0], "같은 곳을 다시 톡해도 옮기지 않음(↔ 단추로)");
  R.button(() => tools.clearPlan(), "touch"); assert.ok(!tools.lift && b.x === home[0] && b.z === home[1], "✕ = 내려놓기");
});
