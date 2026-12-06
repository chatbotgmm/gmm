// 🌲 나무 누르기 판정(world/treeShake.js의 화면 쪽): 화면에서 누른 자리에 가장 가까운 「흔들 수 있는 나무」.
//  · 땅 칸: 누른 땅 자리(연속 격자 좌표)가 나무 칸 가운데에서 TREE_TAP_CELLS칸 안
//  · 화면: 나무 밑동~꼭대기 선분까지의 화면 거리가 max(TREE_TAP_PX, 나무 반폭의 화면 크기) 안(나뭇잎을 눌러도 뒤쪽 땅이 잡히는 쿼터뷰)
//  갈매미·반짝이·건물 누르기가 먼저(main.js가 그 뒤에 부름)
import * as THREE from "three";
import { toWorldX, toWorldZ } from "../config.js";
import { canShake } from "../world/treeShake.js";

export const TREE_TAP_CELLS = 0.8;   // 땅 칸 판정 반지름(칸)
export const TREE_TAP_PX = 26;       // 화면 판정 최소 반지름(px, 손가락 지름 52px)
const _ttA = new THREE.Vector3(), _ttB = new THREE.Vector3(), _ttBox = new THREE.Box3();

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
