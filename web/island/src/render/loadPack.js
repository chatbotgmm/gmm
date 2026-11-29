// 등짐: 일 몰아 하기(units/batch.js packOf)로 모은 것이 등에 쌓여 보임 — 나무는 통나무, 돌은 돌덩이, 낚시는 물고기, 밭일은 채소.
//  2개마다 한 조각(batch.js packPieces, 최대 PACK_MAX)이라 나무꾼이 한 그루씩 벨 때마다 짐이 커지고, 시장·저장고로 가는 길에도 지고 감.
//  예전엔 가방에 얼마나 들었는지 화면에서 알 길이 없었음(갈매미 카드 글자뿐). 손 도구(inHand)와 따로, 갈매미 Group(g)에 붙임.
//  지오메트리·재질은 모두가 함께 씀(갈매미마다 Group 하나 + 작은 메시 PACK_MAX개, 처음 질 때 한 번 만듦). 그림자는 안 드리움(가벼움).
import * as THREE from "three";
import { packOf, packPieces, PACK_MAX } from "../units/batch.js";

let PACK_LOOK = null;
/** 종류마다 조각 모양·색(처음 쓸 때 한 번) */
function packLooks() {
  if (PACK_LOOK) return PACK_LOOK;
  const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
  const log = new THREE.CylinderGeometry(0.05, 0.05, 0.42, 7).rotateZ(Math.PI / 2);          // 옆으로 누운 통나무(몸보다 길어 앞에서도 양 끝이 보임)
  const rock = new THREE.DodecahedronGeometry(0.07, 0);
  const fish = new THREE.SphereGeometry(0.055, 8, 6).scale(1.9, 0.7, 0.8);                   // 납작한 물고기
  const crop = new THREE.SphereGeometry(0.06, 8, 6);
  PACK_LOOK = { chop: { geo: log, mat: mat(0x8a5a2b) }, mine: { geo: rock, mat: mat(0x8d8f93) }, fish: { geo: fish, mat: mat(0x7fb3d5) }, farm: { geo: crop, mat: mat(0xe0892f) } };
  return PACK_LOOK;
}
/** 조각 자리(몸 크기 1 기준, 등 쪽 평면 위 x 좌우 · y 위로): 아래 두 개부터 쌓아 올림 */
const PACK_SLOTS = [[-0.055, 0], [0.055, 0], [0, 0.085], [-0.055, 0.17], [0.055, 0.17]];

/** 한 프레임: 지금 질 짐이 있으면 보이고(종류가 바뀌면 다시 꾸밈), 없으면 숨김. v = UnitViews의 갈매미 한 마리 보기 */
export function packLook(v, u) {
  const p = v.g.visible ? packOf(u) : null, n = p ? packPieces(p.n) : 0;
  if (!n) { if (v.pack) v.pack.g.visible = false; return; }
  if (!v.pack) { const g = new THREE.Group(); g.name = "loadPack"; v.g.add(g); v.pack = { g, kind: null, meshes: [], shown: -1 }; }
  const pk = v.pack, s = u.scale || 1, h = u.height ?? 0.8 * s;
  if (pk.kind !== p.kind) {
    const L = packLooks()[p.kind] || packLooks().chop;
    for (const m of pk.meshes) pk.g.remove(m);
    pk.meshes = PACK_SLOTS.slice(0, PACK_MAX).map(([x, y]) => { const m = new THREE.Mesh(L.geo, L.mat); m.position.set(x, y, 0); m.castShadow = false; m.visible = false; pk.g.add(m); return m; });
    pk.kind = p.kind; pk.shown = -1;
  }
  if (pk.shown !== n) { pk.meshes.forEach((m, i) => { m.visible = i < n; }); pk.shown = n; }
  pk.g.position.set(0, h * 0.45, -0.22 * s); pk.g.scale.setScalar(s); pk.g.rotation.x = -0.18;   // 등 가운데쯤, 살짝 뒤로 기울임(몸 크기만큼)
  pk.g.visible = true;
}
