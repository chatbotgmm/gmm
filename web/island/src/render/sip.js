// ☕ 코코아 한 모금(갈매미 동작 클립 + 몸에 합친 컵 + 장면 하나의 김). 화면 연출만 — 시뮬 값은 안 바꿈.
//  · 컵: 갈매미 몸 지오메트리에 합쳐 넣음(그리기 호출 0). 손 뼈(prop.R) 아래 새 뼈 「sipCup」에 무게 100%.
//    쉬는 동안 sipCup 크기 = 0(꼭짓점이 손 안 한 점으로 모여 안 보임). 마시는 클립이 크기·자리·방향을 키프레임으로 줌.
//    색은 꼭짓점 색(몸은 흰색 1 → 텍스처 그대로) — 원래 재질에 vertexColors를 켜 두어 그림체(툰·클레이)를 바꿔도 그대로.
//  · 동작: 한 모금 = 들기 → 들어 올리기 → 부리 담그기 → 홀짝 → 고개 젖혀 꿀꺽 → 내리기(SIP.MOVE초) + 손에 들고 쉬기.
//    불러올 때 한 번 뼈를 풀어(날개 3마디 CCD + 짧은 날개 늘이기 + 머리·몸 숙이기) 바탕 자세(서기·앉기)마다 덧셈 클립으로 구움.
//    → 매 프레임 비용은 믹서가 트랙 몇 개 더 섞는 것뿐. 걷는 동안은 「들고 다니기」 한 자세 클립(SipHold).
//  · 김: 장면마다 Points 하나(SipSteam) — 마시는 갈매미가 몇이든 그리기 호출 1.
import * as THREE from "three";

export const SIP = { MOVE: 3.2, PERIOD: 5.2, FADE: 0.35, KEYS: 24 };   // 한 모금 움직임(초) · 클립 한 바퀴(나머지는 들고 쉬기) · 섞기 · 구울 때 키 수
export const SIP_BONE = "sipCup";
/** 모습별 컵: 높이 = 갈매미 키 × ratio(키 smallH m 아래인 미니는 smallRatio, 그래도 min m 이상) · 손 앞으로 내미는 거리(컵 높이 배) — 사람형(자이언트)은 주먹이 컵을 가려서 더 앞 */
export const CUP_FIT = { ratio: 0.12, smallRatio: 0.15, smallH: 0.4, min: 0.05, fwd: 0.45, fwdHuman: 0.95 };

const sipEase = t => t * t * (3 - 2 * t), sip_seg = (f, a, b) => sipEase(Math.min(1, Math.max(0, (f - a) / (b - a))));
/** 한 모금 진행(f = 0..1, SIP.MOVE 동안): reach 컵을 부리로(0~0.2 올림, 0.72~0.88 내림) · dip 부리를 컵에(0.18~0.6) · swallow 고개 젖혀 꿀꺽(0.52~0.8) */
export function sipCurve(f) {
  const reach = sip_seg(f, 0, 0.2) * (1 - sip_seg(f, 0.72, 0.88)), dip = sip_seg(f, 0.18, 0.34) * (1 - sip_seg(f, 0.48, 0.6)), swallow = sip_seg(f, 0.52, 0.62) * (1 - sip_seg(f, 0.68, 0.8));
  return { reach, dip, swallow, tilt: dip };
}
/** 클립 시각(초) → 한 모금 진행 */
export const sipAt = t => sipCurve(Math.min(1, ((t % SIP.PERIOD) + SIP.PERIOD) % SIP.PERIOD / SIP.MOVE));

// ---- 컵 모양: 높이 1, 가운데가 원점, 손잡이 +X. 부분마다 꼭짓점 색(색인 그대로 → 꼭짓점 약 170개)
const CUP_COL = { mug: 0xf3e6d0, band: 0xd9604a, cocoa: 0x6b3f22 };
function painted(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g;
}
let cupParts = null;
function cupGeometryParts() {
  if (cupParts) return cupParts;
  const prof = [[0, -0.5], [0.36, -0.5], [0.42, -0.42], [0.44, 0], [0.42, 0.45], [0.4, 0.5], [0.36, 0.5], [0.37, 0], [0.3, -0.38], [0, -0.38]].map(([x, y]) => new THREE.Vector2(x, y));
  cupParts = [
    painted(new THREE.LatheGeometry(prof, 12), CUP_COL.mug),
    painted(new THREE.CylinderGeometry(0.447, 0.447, 0.14, 12, 1, true).translate(0, 0.05, 0), CUP_COL.band),
    painted(new THREE.TorusGeometry(0.2, 0.065, 5, 8, Math.PI * 1.2).rotateZ(-Math.PI * 0.6).translate(0.48, 0.02, 0), CUP_COL.mug),
    painted(new THREE.CircleGeometry(0.37, 12).rotateX(-Math.PI / 2).translate(0, 0.36, 0), CUP_COL.cocoa),
  ];
  return cupParts;
}

// ---- 뼈 찾기(three가 이름의 점을 지움: prop.R → propR)
const norm = n => n.replace(/[._]/g, "").toLowerCase();
export function sipRig(root) {
  const B = {}; let mesh = null;
  root.traverse(o => { if (o.isBone) B[norm(o.name)] ??= o; if (o.isSkinnedMesh && !mesh) mesh = o; });
  const pick = (...ns) => ns.map(n => B[n]).find(Boolean);
  return { mesh, B, head: pick("head"), hips: pick("hips", "pelvis"), spine: pick("chest", "spine"), hand: pick("propr"), human: !!B.handr,
    chain: [pick("wingupperr", "upperarmr"), pick("winglowerr", "forearmr"), pick("wingtipr", "handr")].filter(Boolean), cup: B[norm(SIP_BONE)] || null };
}

const sip__q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _bq = new THREE.Quaternion(), sip__v = new THREE.Vector3(), _w = new THREE.Vector3();
/** 뼈 o를 월드 회전 dq만큼 돌림(부모 그대로) */
function rotWorld(o, dq) {
  o.parent.getWorldQuaternion(_pq); o.getWorldQuaternion(_bq);
  o.quaternion.copy(_pq.invert().multiply(dq).multiply(_bq)); o.updateMatrixWorld(true);
}

/** 서 있기 자세에서 잼(몸 좌표 = root 좌표): 부리 끝(머리 뼈에 가장 크게 묶인 꼭짓점 중 가장 앞) · 키 · 컵 크기·내미는 거리 */
function measureForm(root, rig) {
  const { mesh, head } = rig; root.updateMatrixWorld(true);
  const g = mesh.geometry, sk = g.attributes.skinIndex, sw = g.attributes.skinWeight, hi = mesh.skeleton.bones.indexOf(head), n = g.userData.cupStart ?? g.attributes.position.count;
  const inv = root.matrixWorld.clone().invert(), p = new THREE.Vector3(), b = new THREE.Vector3(); let best = null, bz = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    mesh.getVertexPosition(i, p); p.applyMatrix4(mesh.matrixWorld); b.copy(p).applyMatrix4(inv);
    y0 = Math.min(y0, b.y); y1 = Math.max(y1, b.y);
    let dom = 0, dw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > dw) { dw = w; dom = sk.getComponent(i, k); } }
    if (dom === hi && b.z > bz) { bz = b.z; best = p.clone(); }
  }
  const s = root.getWorldScale(new THREE.Vector3()).x, H = (y1 - y0) * s;   // 월드 키(m)
  const small = H < CUP_FIT.smallH, cupW = Math.max(CUP_FIT.min, H * (small ? CUP_FIT.smallRatio : CUP_FIT.ratio));
  return { beakLocal: head.worldToLocal(best), height: H, cupW, cupH: cupW / s, fwd: rig.human ? CUP_FIT.fwdHuman : CUP_FIT.fwd };
}

/** 한 모금 자세 풀이(구울 때만 씀): 뼈를 바로 바꿈. 길이 단위는 월드(m) */
class SipSolver {
  constructor(root, rig, m) { Object.assign(this, { root, rig, ...m }); this.maxStretch = 1.6; }
  /** 컵 가운데(root 좌표의 방향: +Z 앞, +Y 위) = 손 + 앞으로 fwd·컵높이 + 위로 0.15·컵높이 */
  cupOffset() { return new THREE.Vector3(0, 0.15 * this.cupW, this.fwd * this.cupW).applyQuaternion(this.root.getWorldQuaternion(sip__q)); }
  targets() {
    const { head, hips } = this.rig, root = this.root, beak = head.localToWorld(this.beakLocal.clone()), q = root.getWorldQuaternion(new THREE.Quaternion());
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q), up = new THREE.Vector3(0, 1, 0).applyQuaternion(q), side = new THREE.Vector3(-1, 0, 0).applyQuaternion(q), c = this.cupW;
    const mouth = beak.clone().addScaledVector(up, -c * 0.55).addScaledVector(fwd, c * 0.25).addScaledVector(side, c * 0.15);   // 컵 가운데가 올 곳(입 바로 아래)
    const hp = hips.getWorldPosition(new THREE.Vector3()), hold = hp.clone().lerp(beak, 0.45);                                  // 쉬는 동안 가슴 앞
    hold.addScaledVector(fwd, c * 1.6 + beak.clone().sub(hp).dot(fwd) * 0.6).addScaledVector(side, c * 0.6);
    return { mouth, hold, up };
  }
  /** 손이 가야 할 곳(컵 가운데 목표 − 손에서 컵까지) */
  handGoal(reach) { const { mouth, hold } = this.targets(); return hold.lerp(mouth, reach).sub(this.cupOffset()); }
  reachTo(T) {
    const { chain, hand } = this.rig;
    for (let it = 0; it < 5; it++) for (let j = chain.length - 1; j >= 0; j--) {
      const o = chain[j], e = hand.getWorldPosition(sip__v), b = o.getWorldPosition(_w);
      rotWorld(o, new THREE.Quaternion().setFromUnitVectors(e.sub(b).normalize(), T.clone().sub(b).normalize()));
    }
  }
  apply(f) {
    const { head, spine, chain, hand } = this.rig, root = this.root, cv = sipCurve(f);
    root.updateMatrixWorld(true);
    const q = root.getWorldQuaternion(new THREE.Quaternion()), ax = new THREE.Vector3(1, 0, 0).applyQuaternion(q), up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    if (spine) rotWorld(spine, _q2.setFromAxisAngle(ax, 0.18 * cv.dip)); rotWorld(head, _q2.setFromAxisAngle(ax, 0.3 * cv.dip));   // 1. 컵 쪽으로 살짝 숙임
    this.reachTo(this.handGoal(cv.reach));                                                                                       // 2. 날개 3마디로 컵을 입 아래로
    if (cv.reach > 0.01) {                                                                                                        // 2b. 짧은 날개는 못 닿음: 윗·아랫마디를 뼈 길이 쪽으로 늘임(만화식, 앉기의 다리 1.6배처럼)
      const T = this.handGoal(cv.reach), gap = hand.getWorldPosition(new THREE.Vector3()).distanceTo(T);
      const L = chain.slice(1).concat([hand]).reduce((a, o) => a + o.getWorldPosition(new THREE.Vector3()).distanceTo(o.parent.getWorldPosition(_w)), 0);
      const k = Math.min(this.maxStretch, 1 + gap / Math.max(L, 1e-4));
      if (k > 1.001) { for (const o of chain.slice(0, 2)) o.scale.y *= k; root.updateMatrixWorld(true); this.reachTo(this.handGoal(cv.reach)); }
    }
    if (cv.dip > 0.001) {                                                                                                         // 3. 날개가 못 닿은 만큼 부리를 컵 입구로(머리·몸, 한도 있음)
      const pre = [head.quaternion.clone(), spine?.quaternion.clone()], rim = this.cupCentre().addScaledVector(up, this.cupW * 0.5);
      for (let it = 0; it < 3; it++) for (const [o, lim] of [[head, 0.9], [spine, 0.45]]) { if (!o) continue;
        const e = head.localToWorld(this.beakLocal.clone()), b = o.getWorldPosition(_w), dq = new THREE.Quaternion().setFromUnitVectors(e.sub(b).normalize(), rim.clone().sub(b).normalize());
        const ang = 2 * Math.acos(Math.min(1, Math.abs(dq.w))); if (ang > lim) dq.slerp(new THREE.Quaternion(), 1 - lim / ang); rotWorld(o, dq); }
      head.quaternion.slerpQuaternions(pre[0], head.quaternion.clone(), cv.dip); if (spine) spine.quaternion.slerpQuaternions(pre[1], spine.quaternion.clone(), cv.dip);
      root.updateMatrixWorld(true);
    }
    if (cv.swallow > 0.001) rotWorld(head, _q2.setFromAxisAngle(ax, -0.55 * cv.swallow));                                        // 4. 꿀꺽: 고개 젖힘
    return cv;
  }
  cupCentre() { return this.rig.hand.getWorldPosition(new THREE.Vector3()).add(this.cupOffset()); }
  /** 지금 손 자리에서 컵 뼈의 자기 변환(손 뼈 기준): 컵은 몸 기준으로 똑바로, 마실 때 부리 쪽으로 기울임. 크기는 root 단위(컵 지오메트리 = root 단위) */
  cupLocal(tilt) {
    const root = this.root, hand = this.rig.hand, rq = root.getWorldQuaternion(new THREE.Quaternion()), rs = root.getWorldScale(new THREE.Vector3());
    const ax = new THREE.Vector3(1, 0, 0).applyQuaternion(rq);
    const q = new THREE.Quaternion().setFromAxisAngle(ax, -0.7 * tilt).multiply(rq).multiply(_q2.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 2.3));
    const world = new THREE.Matrix4().compose(this.cupCentre(), q, rs);
    const local = hand.matrixWorld.clone().invert().multiply(world), p = new THREE.Vector3(), lq = new THREE.Quaternion(), s = new THREE.Vector3();
    local.decompose(p, lq, s); return { p, q: lq, s };
  }
  /** 부리 끝 ↔ 컵 입구 거리(m, 시험용) */
  rimToBeak() { return this.cupCentre().addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(this.root.getWorldQuaternion(sip__q)), this.cupW * 0.5).distanceTo(this.rig.head.localToWorld(this.beakLocal.clone())); }
}

/** 몸 지오메트리에 컵을 붙임: 꼭짓점을 끝에 덧붙이고(색인 포함) 손 뼈 아래 sipCup 뼈 100%. 컵은 root 단위 크기 h로 sipCup 뼈 좌표에 놓임.
 *  몸 꼭짓점은 흰색(1) 꼭짓점 색, 컵 꼭짓점의 uv는 텍스처에서 가장 흰 곳(whiteUV) → 꼭짓점 색 그대로 보임 */
function mergeCup(mesh, cupBone, hand, h, whiteUV) {
  const g = mesh.geometry, n = g.attributes.position.count, sk = mesh.skeleton;
  const handInv = sk.boneInverses[sk.bones.indexOf(hand)], cupInv = handInv.clone();                      // 묶을 때의 컵 뼈 = 손 뼈 자리(자기 변환 0·크기 1)
  const toBind = mesh.bindMatrix.clone().invert().multiply(cupInv.clone().invert());                       // 컵 뼈 좌표 → 몸 묶음 좌표
  const parts = cupGeometryParts().map(x => { const c = x.clone(); c.scale(h, h, h); return c; });
  const m = parts.reduce((a, x) => a + x.attributes.position.count, 0), out = new THREE.BufferGeometry(), ci = sk.bones.length;
  const nrm = new THREE.Matrix3().getNormalMatrix(toBind), P = new THREE.Vector3();
  for (const [k, a] of Object.entries(g.attributes)) {
    const isz = a.itemSize, arr = new (a.array.constructor)((n + m) * isz), b = new THREE.BufferAttribute(arr, isz, a.normalized);
    for (let i = 0; i < n; i++) for (let c = 0; c < isz; c++) b.setComponent(i, c, a.getComponent(i, c));
    let o = n;
    for (const x of parts) {
      const xp = x.attributes.position, xn = x.attributes.normal, xc = x.attributes.color;
      for (let i = 0; i < xp.count; i++, o++) {
        if (k === "position") { P.fromBufferAttribute(xp, i).applyMatrix4(toBind); b.setXYZ(o, P.x, P.y, P.z); }
        else if (k === "normal") { P.fromBufferAttribute(xn, i).applyMatrix3(nrm).normalize(); b.setXYZ(o, P.x, P.y, P.z); }
        else if (k === "skinIndex") b.setXYZW(o, ci, 0, 0, 0);
        else if (k === "skinWeight") b.setXYZW(o, 1, 0, 0, 0);
        else if (k === "uv") b.setXY(o, whiteUV[0], whiteUV[1]);
        else if (k === "color") b.setXYZ(o, xc.getX(i), xc.getY(i), xc.getZ(i));
        else for (let c = 0; c < isz; c++) b.setComponent(o, c, 0);
      }
    }
    out.setAttribute(k, b);
  }
  if (!out.attributes.color) {                                                                            // 몸 = 흰색, 컵 = 색
    const col = new Float32Array((n + m) * 3).fill(1); let o = n * 3;
    for (const x of parts) { col.set(x.attributes.color.array, o); o += x.attributes.color.array.length; }
    out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  }
  const bi = g.index ? Array.from(g.index.array) : [...Array(n).keys()]; let base = n;
  for (const x of parts) { for (const i of x.index.array) bi.push(i + base); base += x.attributes.position.count; }
  out.setIndex(n + m > 65535 ? new THREE.Uint32BufferAttribute(bi, 1) : new THREE.Uint16BufferAttribute(bi, 1));
  for (const gr of g.groups) out.addGroup(gr.start, gr.count, gr.materialIndex);
  if (g.groups.length) out.groups.at(-1).count += bi.length - g.index.count;                               // 컵 삼각형은 마지막 재질 묶음에
  out.userData = { ...g.userData, cupStart: n };                                                          // 옷·잼 코드가 컵 꼭짓점을 건너뛸 수 있게
  if (g.boundingSphere) out.boundingSphere = g.boundingSphere.clone();
  if (g.boundingBox) out.boundingBox = g.boundingBox.clone();
  out.name = g.name; mesh.geometry = out;
  mesh.skeleton = new THREE.Skeleton([...sk.bones, cupBone], [...sk.boneInverses, cupInv]);
  mesh.bind(mesh.skeleton, mesh.bindMatrix);
}
/** 몸 텍스처에서 가장 흰 칸의 uv(컵 꼭짓점이 쓰는 곳: 꼭짓점 색 × 흰색 = 꼭짓점 색). 그림을 못 읽으면 가운데 */
function whiteTexel(mat) {
  const img = mat?.map?.image; if (!img || typeof document === "undefined") return [0.5, 0.5];
  try {
    const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); x.drawImage(img, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data; let best = -1, bi = 0;
    for (let i = 0; i < 64 * 64; i++) { const v = Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); if (v > best) { best = v; bi = i; } }
    const u = ((bi % 64) + 0.5) / 64, v = (Math.floor(bi / 64) + 0.5) / 64;
    return [u, mat.map.flipY === false ? v : 1 - v];
  } catch { return [0.5, 0.5]; }
}

/** 바탕 클립 첫 프레임 자세로(회전·자리·크기) */
function setBasePose(root, clip) {
  for (const t of clip.tracks) {
    const dot = t.name.lastIndexOf("."), o = root.getObjectByName(t.name.slice(0, dot)), prop = t.name.slice(dot + 1);
    if (o && (prop === "quaternion" || prop === "position" || prop === "scale")) o[prop].fromArray(t.values, 0);
  }
}

/** 갈매미 원본(loadCharacter)에 컵을 붙이고 한 모금 클립을 구움. 돌려줌: { SipIdle, SipSit, SipHold } (AnimationClip, 덧셈) · 잰 값.
 *  바탕 클립이 없거나 뼈가 모자라면 null(그 모습은 컵 없이 — 예전처럼 머리 ☕ 아이콘만) */
export function addSip(root, bases) {
  const t0 = performance.now(), rig = sipRig(root);
  if (!rig.mesh || !rig.head || !rig.hips || !rig.hand || rig.chain.length < 2 || !bases.Idle || rig.cup) return null;
  const mats = [].concat(rig.mesh.material);
  const saved = new Map(); root.traverse(o => { if (o.isBone) saved.set(o, [o.quaternion.clone(), o.position.clone(), o.scale.clone()]); });
  const restore = () => { for (const [o, [q, p, s]] of saved) { o.quaternion.copy(q); o.position.copy(p); o.scale.copy(s); } root.updateMatrixWorld(true); };
  setBasePose(root, bases.Idle); root.updateMatrixWorld(true);
  const m = measureForm(root, rig);
  // 컵 뼈: 손 뼈 아래, 쉬는 동안 크기 0
  const cup = new THREE.Bone(); cup.name = SIP_BONE; cup.userData.h = m.cupH; rig.hand.add(cup);
  mergeCup(rig.mesh, cup, rig.hand, m.cupH, whiteTexel(mats[0]));
  for (const mt of mats) { mt.vertexColors = true; mt.needsUpdate = true; }                              // 원래 재질에 켬 → 그림체를 바꿔도(toon.js가 원래 재질에서 다시 만듦) 컵 색 그대로
  rig.cup = cup;
  const sol = new SipSolver(root, rig, m), bones = [...rig.chain, rig.head, rig.spine].filter(Boolean), stretch = rig.chain.slice(0, 2);
  const clips = {}, check = {};
  const bake = (name, base, hold) => {
    const N = hold ? 0 : SIP.KEYS, times = [], Q = bones.map(() => []), S = stretch.map(() => []), CP = [], CQ = [], CS = [];
    const keyAt = (f, i) => {
      restore(); setBasePose(root, base); root.updateMatrixWorld(true);
      const cv = sol.apply(f), c = sol.cupLocal(cv.tilt);
      bones.forEach((o, k) => o.quaternion.toArray(Q[k], i * 4)); stretch.forEach((o, k) => o.scale.toArray(S[k], i * 3));
      c.p.toArray(CP, i * 3); c.q.toArray(CQ, i * 4); c.s.toArray(CS, i * 3);
      return cv;
    };
    let near = Infinity;
    for (let i = 0; i <= N; i++) { const f = N ? i / N : 0, cv = keyAt(f, i); times.push(f * SIP.MOVE); if (cv.dip > 0.99) near = Math.min(near, sol.rimToBeak()); }
    if (!hold) {                                                                                         // 남은 시간은 들고 쉬기(첫 키와 같음) → 한 바퀴 SIP.PERIOD
      times.push(SIP.PERIOD);
      bones.forEach((o, k) => Q[k].push(...Q[k].slice(0, 4))); stretch.forEach((o, k) => S[k].push(...S[k].slice(0, 3)));
      CP.push(...CP.slice(0, 3)); CQ.push(...CQ.slice(0, 4)); CS.push(...CS.slice(0, 3));
    }
    const tracks = [...bones.map((o, k) => new THREE.QuaternionKeyframeTrack(o.name + ".quaternion", times, Q[k])),
      ...stretch.map((o, k) => new THREE.VectorKeyframeTrack(o.name + ".scale", times, S[k])),
      new THREE.VectorKeyframeTrack(SIP_BONE + ".position", times, CP), new THREE.QuaternionKeyframeTrack(SIP_BONE + ".quaternion", times, CQ), new THREE.VectorKeyframeTrack(SIP_BONE + ".scale", times, CS)];
    const clip = new THREE.AnimationClip(name, hold ? 0.5 : SIP.PERIOD, tracks);
    // 기준 = 바탕 클립 첫 프레임 + 바탕에 없는 트랙(날개 크기 1, 컵 뼈 쉬는 값: 자리 0·회전 0·크기 0)
    restore(); const restTracks = tracks.filter(t => !base.tracks.some(b => b.name === t.name)).map(t => {
      const dot = t.name.lastIndexOf("."), o = root.getObjectByName(t.name.slice(0, dot)), prop = t.name.slice(dot + 1);
      const v = o === cup ? (prop === "quaternion" ? [0, 0, 0, 1] : [0, 0, 0]) : o[prop].toArray();
      return new t.constructor(t.name, [0], v);
    });
    THREE.AnimationUtils.makeClipAdditive(clip, 0, new THREE.AnimationClip("ref", base.duration, [...base.tracks, ...restTracks]), 30);
    clips[name] = clip; if (!hold) check[name] = +near.toFixed(3);
  };
  bake("SipIdle", bases.Idle, false);
  if (bases.Sit) bake("SipSit", bases.Sit, false);
  bake("SipHold", bases.Idle, true);
  restore(); cup.position.set(0, 0, 0); cup.quaternion.identity(); cup.scale.set(0, 0, 0); root.updateMatrixWorld(true);
  return { clips, fit: { height: +m.height.toFixed(3), cup: +m.cupW.toFixed(3), rimToBeak: check, ms: Math.round(performance.now() - t0) } };   // 잰 값(시험·측정용): 키·컵 높이(m) · 홀짝 순간 부리 끝 ↔ 컵 입구(m) · 붙이고 굽는 데 걸린 시간
}

/** 갈매미 한 마리(acts에 SipIdle·SipSit·SipHold)의 마시기 모드: null(안 마심) · "idle"(서서) · "sit"(앉아서) · "hold"(걸으며 들고) */
const SIP_KEY = { idle: "SipIdle", sit: "SipSit", hold: "SipHold" };
export function setSip(ch, mode, fade = SIP.FADE) {
  const acts = ch?.acts; if (!acts?.SipIdle) return false;
  let key = mode ? SIP_KEY[mode] : null; if (key && !acts[key]) key = "SipIdle";
  if (ch.sipKey === key) return !!key;
  const prev = ch.sipKey && acts[ch.sipKey];
  if (prev) prev.fadeOut(fade);
  if (key) { const a = acts[key]; a.reset(); a.setEffectiveWeight(1); a.fadeIn(fade); a.play();
    if (prev && key !== "SipHold" && ch.sipKey !== "SipHold") a.time = prev.time; else if (!prev) a.time = (ch.sipPhase ??= Math.random()) * SIP.PERIOD; }
  ch.sipKey = key; return !!key;
}
/** 지금 마시는 중인 갈매미의 김 세기(0~1): 컵이 손에 있고 부리에서 먼 동안 진함 */
export function steamOf(ch) {
  const a = ch?.sipKey && ch.acts[ch.sipKey]; if (!a) return 0;
  const w = a.getEffectiveWeight(); if (w < 0.05) return 0;
  return w * (ch.sipKey === "SipHold" ? 0.8 : 1 - 0.8 * sipAt(a.time).reach);
}

// ---- 김: 장면 하나의 Points(그리기 호출 1). 컵마다 PER개 알갱이가 컵 입구에서 천천히 오름
const STEAM_VS = `attribute float alpha; attribute float size; varying float vA; uniform float scale;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; vA = alpha; }`;
const STEAM_FS = `varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.2, 1.0, r)) * vA; if (a < 0.01) discard; gl_FragColor = vec4(1.0, 1.0, 1.0, a); }`;
const _sz = new THREE.Vector2(), sip__cp = new THREE.Vector3(), _cu = new THREE.Vector3(), _cs = new THREE.Vector3(), _cq = new THREE.Quaternion();
export class SipSteam {
  constructor(max = 12, per = 6) {
    this.max = max; this.per = per; const n = max * per, g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("alpha", new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute("size", new THREE.BufferAttribute(new Float32Array(n), 1));
    const mat = new THREE.ShaderMaterial({ uniforms: { scale: { value: 400 } }, vertexShader: STEAM_VS, fragmentShader: STEAM_FS, transparent: true, depthWrite: false });
    mat.userData.noSnow = true; const p = this.points = new THREE.Points(g, mat); p.frustumCulled = false; p.renderOrder = 5; p.visible = false; p.name = "sipSteam"; p.userData.noToon = true;
    p.onBeforeRender = (r, s, cam) => { mat.uniforms.scale.value = r.getDrawingBufferSize(_sz).y * 0.5 * cam.projectionMatrix.elements[5]; };
  }
  /** list: [{ root, k }] — root = 갈매미 모델(안의 sipCup 뼈), k = 김 세기(steamOf). t = 시각(초) */
  update(list, t) {
    const g = this.points.geometry, P = g.attributes.position, A = g.attributes.alpha, S = g.attributes.size; let o = 0;
    for (const it of list) {
      if (o >= this.max * this.per || !(it.k > 0.01)) continue;
      const cup = it.cup ??= it.root.getObjectByName(SIP_BONE); if (!cup) continue;
      cup.updateWorldMatrix(true, false); cup.matrixWorld.decompose(sip__cp, _cq, _cs);
      const h = cup.userData.h ?? 0.1, size = _cs.y * h; if (size < 1e-4) continue;                                   // 컵 높이(m) = 뼈 크기 × 컵 지오메트리 높이
      _cu.set(0, 1, 0); sip__cp.addScaledVector(_cu, size * 0.45);                                             // 컵 입구
      for (let i = 0; i < this.per; i++, o++) {
        const a = (t * 0.4 + i / this.per + (it.ph || 0)) % 1;
        P.setXYZ(o, sip__cp.x + Math.sin(a * 7 + i) * size * 0.3 * a, sip__cp.y + a * size * 2.6, sip__cp.z + Math.cos(a * 5 + i * 2) * size * 0.2 * a);
        A.setX(o, 0.5 * it.k * Math.sin(a * Math.PI)); S.setX(o, size * (0.5 + a * 0.7));
      }
    }
    g.setDrawRange(0, o); this.points.visible = o > 0;
    if (o) P.needsUpdate = A.needsUpdate = S.needsUpdate = true;
    return o / this.per;
  }
  dispose() { this.points.parent?.remove(this.points); this.points.geometry.dispose(); this.points.material.dispose(); }
}
