// 🌲 나무 누르기 판정(world/treeShake.js의 화면 쪽): 화면에서 누른 자리에 가장 가까운 「흔들 수 있는 나무」.
//  · 땅 칸: 누른 땅 자리(연속 격자 좌표)가 나무 칸 가운데에서 TREE_TAP_CELLS칸 안
//  · 화면: 나무 밑동~꼭대기 선분까지의 화면 거리가 max(TREE_TAP_PX, 나무 반폭의 화면 크기) 안(나뭇잎을 눌러도 뒤쪽 땅이 잡히는 쿼터뷰)
//  갈매미·반짝이·건물 누르기가 먼저(main.js가 그 뒤에 부름)
import * as THREE from "three";
import { toWorldX, toWorldZ } from "../config.js";
import { canShake } from "../world/treeShake.js";

export const TREE_TAP_CELLS = 0.8;   // 땅 칸 판정 반지름(칸)
export const TREE_TAP_PX = 26;       // 화면 판정 최소 반지름(px, 손가락 지름 52px)
const _ttA = new THREE.Vector3(), _ttB = new THREE.Vector3(), _ttBox = new THREE.Box3(), _ttRc = new THREE.Raycaster();

/** 화면 점 p와 선분 a-b의 거리(px) */
function ttSegDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy, k = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l2)) : 0;
  return Math.hypot(px - (ax + vx * k), py - (ay + vy * k));
}
/** 월드 점 → 화면 px(rect 기준). 카메라 뒤면 null */
function ttScreen(v, camera, rect) { v.project(camera); if (v.z > 1) return null; return [rect.left + (v.x + 1) / 2 * rect.width, rect.top + (1 - v.y) / 2 * rect.height]; }

/** 누른 곳의 나무(world.trees 줄) 또는 null. c = tools.pickPoint 결과({ gx, gz }) · e = 누름(clientX/Y) · objs = 모듈 물체(id → Object3D) */
export function pickTree(world, objs, c, e, camera, dom) {
  let best = null, bd = Infinity; const rect = e && dom?.getBoundingClientRect();
  for (const t of world.trees) {
    if (!canShake(t)) continue;
    const o = objs?.get(t.id); if (o && o.visible === false) continue;
    if (c) { const d = Math.hypot(t.x + 0.5 - c.gx, t.z + 0.5 - c.gz); if (d <= TREE_TAP_CELLS && d - 10 < bd) { bd = d - 10; best = t; } }   // 땅 칸으로 맞으면 화면 판정보다 앞
    if (!rect || !o) continue;
    const h = o.userData.tapH ??= (() => { _ttBox.setFromObject(o); return Number.isFinite(_ttBox.max.y - _ttBox.min.y) && _ttBox.max.y > _ttBox.min.y ? Math.min(4, _ttBox.max.y - o.position.y) : 1.6; })();
    const x = toWorldX(t.x + 0.5), z = toWorldZ(t.z + 0.5), y = o.position.y;
    const a = ttScreen(_ttA.set(x, y + h * 0.15, z), camera, rect), b = ttScreen(_ttB.set(x, y + h * 0.85, z), camera, rect); if (!a || !b) continue;
    const w = Math.max(TREE_TAP_PX, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.35);   // 나무 반폭 ≈ 높이의 35%
    const d = ttSegDist(e.clientX, e.clientY, a[0], a[1], b[0], b[1]);
    if (d <= w && d / w < bd) { bd = d / w; best = t; }
  }
  return best;
}
/** 누른 광선이 나무보다 먼저(또는 나무를 안 맞히고 누른 땅보다 앞에서) 건물 모델에 맞으면 true → 건물을 누른 것이니 흔들지 않음.
 *  ray = tools.ray.ray · c = 누른 땅({ gx, gz }) · holders = 건물 모델 뿌리들 · treeObj = 고른 나무 물체 */
export function buildingInFront(ray, c, holders, treeObj) {
  if (!ray) return false;
  const o = ray.origin, d = ray.direction, flat = d.x * d.x + d.z * d.z;
  _ttRc.set(o, d); _ttRc.far = (c && flat > 1e-6 ? ((toWorldX(c.gx) - o.x) * d.x + (toWorldZ(c.gz) - o.z) * d.z) / flat : Infinity) + 0.05;   // 누른 땅까지만
  const meshes = [], walk = n => { if (!n.visible) return; if (n.isMesh && !n.userData.noToon && n.material?.blending !== THREE.AdditiveBlending) meshes.push(n); for (const k of n.children) walk(k); };
  for (const h of holders) if (h) walk(h);
  const bh = meshes.length ? _ttRc.intersectObjects(meshes, false)[0] : null; if (!bh) return false;
  const tm = []; if (treeObj) { const w2 = n => { if (!n.visible) return; if (n.isMesh) tm.push(n); for (const k of n.children) w2(k); }; w2(treeObj); }
  _ttRc.far = Infinity; const th = tm.length ? _ttRc.intersectObjects(tm, false)[0] : null;
  return !th || bh.distance < th.distance;
}
