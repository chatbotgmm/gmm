// 벽 등불(그림): 건물 문 옆 벽에 작게 붙은 랜턴(자리는 data/wallLanterns.js). 섬의 모든 벽 등불을 InstancedMesh 하나로 그림(그리기 호출 1번, 그림자 안 드리움)
// + 밤에 켜진 등불 둘레의 빛 번짐(더하기 색 네모 하나를 화면 쪽으로 돌려 그리는 InstancedMesh, 밤에만 1번 · 성능 우선에선 끔).
//  · 불: 건물 등불과 같은 규칙 — 다 지은 건물에 풍차 전기가 닿으면(world.powered) 밤에 유리가 빛남(세기는 가로등·등불과 같은 0.15 + 2.6 × 밤 곡선).
//    전기가 없으면 낮처럼 은은하게 0.15 × (1 − 밤)만. 켜진 것을 앞쪽 인스턴스에 모아 두고 셰이더가 gl_InstanceID < 켜진 수로 가름(재질 하나·그리기 1번)
//  · 짓는 중·솟는 중인 건물엔 안 보임(아래에서 솟는 동안 공중에 뜨지 않게), 다 솟으면 붙음. 건물이 움직이면(주스 쿵·찌그러짐·옮기기 미리보기) 그 프레임에 다시 채움. 보는 곳에서 그리기 거리(그래픽 설정) 밖의 것은 안 채움
//  · 매 프레임엔 세기만 바꾸고, 자리·켜짐은 0.25초마다 또는 건물이 바뀔 때(놓기·철거·옮기기 미리보기·다 지음)만 다시 채움. 새 객체를 만들지 않음
import * as THREE from "three";
import { rawModel } from "./assets.js";
import { WALL_LANTERN_ASSET, wallLanternsOf, lanternPose } from "../data/wallLanterns.js";
import { lightsOpen } from "../world/hours.js";

const HALO_COL = 0xffb868, HALO_M = 5.5, HALO_A = 0.7;                          // 빛 번짐 색(가로등 LAMP_HALO와 같음) · 지름(랜턴 높이의 배수) · 불투명도
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
let SRC = null;                                                                  // 랜턴 모양·재질(한 번만 받음)

/** 건물 좌표 안의 랜턴 한 개 자리(건물 holder 기준 행렬). 유리 가운데는 glass에(data/wallLanterns.js lanternPose) */
export function lanternLocal(spot, out = new THREE.Matrix4(), glass = null) {
  const p = lanternPose(spot);
  out.compose(_p.fromArray(p.pos), _q.setFromAxisAngle(_up, p.yaw), _s.setScalar(p.scale));
  if (glass) glass.fromArray(p.glass);
  return out;
}

export class WallLanterns {
  /** root: 섬 뿌리(worldRoot). world: 전기 확인용 */
  constructor(root, world) {
    this.root = root; this.world = world; this.items = new Map(); this.list = []; this.dirty = true; this.t = 0; this.cap = 0; this.lit = 0; this.n = 0;
    this.U = { litN: { value: 0 }, off: { value: 1 } };                          // 켜진 인스턴스 수 · 꺼진 것의 세기 비율(재질 세기에 곱함)
    this.ready = (SRC ? Promise.resolve(SRC) : rawModel(WALL_LANTERN_ASSET).then(o => { let m = null; o.traverse(x => { if (x.isMesh && !m) m = x; }); return (SRC = m && { geo: m.geometry, mat: m.material }); }))
      .then(src => { if (src && !this.gone) this.build(src); }).catch(e => console.warn("벽 등불 모델을 못 받았어요", e));
  }
  build(src) {
    const mat = this.mat = src.mat.clone(), U = this.U; mat.name = "wallLantern";
    mat.onBeforeCompile = sh => {                                                 // 그림체(툰·클레이)로 바뀌어도 이 수정은 따라감(toon.js가 onBeforeCompile을 옮김)
      sh.uniforms.uWlLitN = U.litN; sh.uniforms.uWlOff = U.off;
      sh.vertexShader = "uniform float uWlLitN;\nvarying float vWlLit;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vWlLit = float(gl_InstanceID) < uWlLitN ? 1.0 : 0.0;");
      sh.fragmentShader = "uniform float uWlOff;\nvarying float vWlLit;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance *= mix(uWlOff, 1.0, vWlLit);");
    };
    mat.customProgramCacheKey = () => "wallLantern";
    this.geo = src.geo; this.alloc(16);
  }
  alloc(cap) {
    for (const k of ["body", "halo"]) { const o = this[k]; if (o) { this.root.remove(o); o.dispose(); } }
    const body = this.body = new THREE.InstancedMesh(this.geo, this.mat, cap);
    body.name = "wallLanterns"; body.count = 0; body.frustumCulled = false; body.castShadow = false; body.receiveShadow = true; body.raycast = () => {};
    const halo = this.halo = new THREE.InstancedMesh(haloGeo(), haloMat(), cap);
    halo.name = "wallLanternHalo"; halo.count = 0; halo.frustumCulled = false; halo.renderOrder = 3; halo.visible = false; halo.raycast = () => {}; halo.userData.noToon = true;
    this.root.add(body, halo); this.cap = cap; this.dirty = true;
  }
  /** 건물 하나의 뷰(views.js의 v)를 올림. 자리가 없는 건물이면 아무것도 안 함 */
  add(v, def) {
    const spots = wallLanternsOf(def); if (!spots.length) return;
    const old = this.items.get(v); if (old) this.list.splice(this.list.indexOf(old), 1);
    const it = { v, local: spots.map(sp => lanternLocal(sp)), glass: spots.map(sp => { const g = new THREE.Vector3(); lanternLocal(sp, _m, g); return g; }), on: false, show: false };
    this.items.set(v, it); this.list.push(it);
    this.dirty = true;
  }
  remove(v) { const it = this.items.get(v); if (!it) return; this.items.delete(v); this.list.splice(this.list.indexOf(it), 1); this.dirty = true; }
  /** 이 뷰의 건물에 전기가 들어오나: 건물마다 world.powerRev가 바뀔 때만 다시 셈(daylight.hasPower와 같은 방식) */
  powered(it) {
    const w = this.world, b = it.v.building; if (!w?.powered) return true;
    if (it.rev !== w.powerRev || it.w !== w) { it.rev = w.powerRev; it.w = w; it.pw = !!w.powered(b); }
    return it.pw && lightsOpen(w, b);                                      // 🕘 문 닫은 공공건물은 벽 등불도 끔(world/hours.js)
  }
  /** 매 프레임. glow: 밤 곡선(daylight.glow, 0 낮 ~ 1 밤) · focus: 보는 곳 · far: 그리기 거리(m) · halo: 빛 번짐을 그릴지(그래픽 설정) */
  update(dt, glow, focus, far = 120, halo = true) {
    if (!this.body) return;
    const n = glow || 0, v = 0.15 + 2.6 * n, mat = this.body.material, src = mat.userData?.src;
    mat.emissiveIntensity = v; if (src) src.emissiveIntensity = v;              // 툰 재질이면 원래 재질도(toon.syncEmissive와 맞게)
    this.U.off.value = 0.15 * (1 - n) / v;
    const hm = this.halo.material; hm.uniforms.uOpacity.value = HALO_A * n; this.halo.visible = halo && n > 0.005 && this.lit > 0;
    // 보이는 건물이 움직이면(주스 쿵·찌그러짐, 옮기기 미리보기) 바로 다시 채움: 0.25초 늦게 따라가 뜨거나 묻히지 않게. 배열로 훑어 매 프레임 새 객체가 없음
    const L = this.list; if (!this.dirty) for (let i = 0; i < L.length; i++) {
      const it = L[i];
      if (!it.show) continue; const h = it.v.holder, q = h.position, s = h.scale;
      if (q.x !== it.px || q.y !== it.py || q.z !== it.pz || s.x !== it.sx || s.y !== it.sy || h.rotation.y !== it.ry) { this.dirty = true; break; }
    }
    if ((this.t -= dt) > 0 && !this.dirty) return; this.t = 0.25; this.dirty = false;
    this.fill(focus, far);
  }
  fill(focus, far) {
    let total = 0; for (const it of this.list) total += it.local.length;
    if (total > this.cap) { let c = this.cap; while (c < total) c *= 2; this.alloc(c); }
    const body = this.body, halo = this.halo, f2 = far * far; let k = 0;
    for (let pass = 0; pass < 2; pass++) {                                         // 켜진 것 먼저(셰이더가 앞쪽 litN개를 켬), 그다음 꺼진 것
      for (const it of this.list) {
        const vw = it.v, b = vw.building, h = vw.holder;
        if (pass === 0) { it.show = !!vw.model && b.hits >= b.need && (vw.shown ?? 1) >= 0.97 && !!h.parent && h.visible; it.on = it.show && this.powered(it); it.px = h.position.x; it.py = h.position.y; it.pz = h.position.z; it.sx = h.scale.x; it.sy = h.scale.y; it.ry = h.rotation.y; }
        if (!it.show || it.on !== (pass === 0)) continue;
        if (focus) { const dx = h.position.x - focus.x, dz = h.position.z - focus.z; if (dx * dx + dz * dz > f2) continue; }
        h.updateWorldMatrix(true, false);
        for (let i = 0; i < it.local.length; i++) {
          body.setMatrixAt(k, _m.multiplyMatrices(h.matrixWorld, it.local[i]));
          if (pass === 0) { _p.copy(it.glass[i]).applyMatrix4(h.matrixWorld); _m.makeScale(1, 1, 1).setPosition(_p); const s = HALO_M * (it.local[i].getMaxScaleOnAxis()); _m.scale(_s.setScalar(s)); halo.setMatrixAt(k, _m); }
          k++;
        }
      }
      if (pass === 0) { this.lit = k; this.U.litN.value = k; halo.count = k; halo.instanceMatrix.needsUpdate = true; }
    }
    body.count = this.n = k; body.instanceMatrix.needsUpdate = true; body.visible = k > 0;
  }
  dispose() { this.gone = true; for (const k of ["body", "halo"]) { const o = this[k]; if (o) { this.root.remove(o); o.dispose(); } } this.items.clear(); this.list.length = 0; }
}

let HALO_GEO = null, HALO_MAT = null;
function haloGeo() { return HALO_GEO || (HALO_GEO = new THREE.PlaneGeometry(1, 1)); }
/** 빛 번짐: 네모를 화면 쪽으로 돌려(빌보드) 가운데가 밝고 가장자리로 사라지는 둥근 빛을 더하기 색으로. 크기는 인스턴스 행렬의 배율 */
function haloMat() {
  if (HALO_MAT) return HALO_MAT;
  return (HALO_MAT = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 }, uColor: { value: new THREE.Color(HALO_COL) } },
    vertexShader: `varying vec2 vUv;
      void main() { vUv = uv; float s = length(instanceMatrix[0].xyz);
        vec4 c = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0); c.xy += position.xy * s; c.z += s * 0.3;   // 카메라 쪽으로 조금: 바로 뒤 벽에 반쯤 묻혀 잘리지 않게
        gl_Position = projectionMatrix * c; }`,
    fragmentShader: `uniform float uOpacity; uniform vec3 uColor; varying vec2 vUv;
      void main() { float r = length(vUv - 0.5) * 2.0; float a = clamp(1.0 - r, 0.0, 1.0); a = a * a * (0.35 + 0.65 * a);
        gl_FragColor = vec4(uColor * a * uOpacity, 1.0); }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
  }));
}
