// 🖨️ 동전 찍기 순간의 섬 쪽(폰 개편 #46 P8): 은행이 화면에 보이면 지붕이 한 번 빛나고, 그날 첫 찍기면 동전 2~4개가 지붕에서 문으로 떨어짐.
//  · HTML 오버레이(#overlay)라 그리기 호출이 늘지 않고 재질·빛을 건드리지 않음(빛을 더하면 셰이더를 다시 엮어 멈칫함). 카메라는 옮기지 않음
//  · 화면 밖이거나 갈매폰 판에 가린 은행이면 아무것도 안 함. 규칙(언제·몇 개·간격)은 ui/mintMoment.js mintPlan
import * as THREE from "three";
import { toWorldX, toWorldZ } from "../config.js";

const MFX_FAR = 120, MFX_LIFE_MS = 1400;

export class MintFx {
  constructor({ camera, overlay, getViews }) {
    this.camera = camera; this.overlay = overlay; this.getViews = getViews; this.tmp = new THREE.Vector3(); this.lastAt = -1e9;
  }
  /** 지난 섬 연출 뒤 지난 ms */
  sinceLast(now = performance.now()) { return now - this.lastAt; }
  /** 은행 b의 화면 자리 { roof, door } (화면 밖·너무 멀면 null). cover = 가리는 판의 화면 네모(갈매폰 기기), 지붕이 그 안이면 null */
  screenOf(b, cover = null, vw = innerWidth, vh = innerHeight) {
    const v = b && this.getViews()?.views.get(b.id); if (!v?.holder) return null;
    const hp = v.holder.position, p = this.tmp.set(hp.x, hp.y + Math.max(1, (v.height || 3) - 0.6), hp.z);
    if (p.distanceTo(this.camera.position) > MFX_FAR) return null; p.project(this.camera);
    if (p.z > 1 || Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.95) return null;
    const roof = { x: (p.x * 0.5 + 0.5) * vw, y: (-p.y * 0.5 + 0.5) * vh };
    if (cover && roof.x >= cover.left && roof.x <= cover.right && roof.y >= cover.top && roof.y <= cover.bottom) return null;
    const d = b.door || { x: b.x, z: b.z }; p.set(toWorldX(d.x + 0.5), hp.y + 0.3, toWorldZ(d.z + 0.5)).project(this.camera);
    return { roof, door: { x: (p.x * 0.5 + 0.5) * vw, y: (-p.y * 0.5 + 0.5) * vh } };
  }
  /** plan = mintPlan(...) 결과 · at = screenOf 결과 */
  play(at, plan) {
    if (!at || !plan?.glow) return; this.lastAt = performance.now();
    const add = (cls, x, y, text = "", vars = {}) => { const e = document.createElement("i"); e.className = cls; e.setAttribute("aria-hidden", "true"); e.textContent = text;
      e.style.left = `${Math.round(x)}px`; e.style.top = `${Math.round(y)}px`; for (const [k, val] of Object.entries(vars)) e.style.setProperty(k, val);
      this.overlay.appendChild(e); setTimeout(() => e.remove(), MFX_LIFE_MS); };
    add("mfx-glow", at.roof.x, at.roof.y);
    const dx = at.door.x - at.roof.x, dy = at.door.y - at.roof.y;
    for (let i = 0; i < plan.coins; i++) { const spread = (i - (plan.coins - 1) / 2) * 16;
      add("mfx-coin", at.roof.x + spread, at.roof.y, "🪙", { "--dx": `${Math.round(dx - spread)}px`, "--dy": `${Math.round(dy)}px`, "--i": String(i) }); }
  }
}
