// 게임 주스 규칙(순수: DOM·three 없음 → node 시험). 연출 자체는 render/juice.js, 여기는 숫자와 판단만.
//  · JU_RECIPES: 순간마다 처방(찌그러짐 키·떨어짐·파편 수 L/M/H·고리·소리·진동·카메라·무대 시간)
//  · juRecipe(key, ctx): 세기 × 움직임 줄이기 × 화질 × 금지 조건으로 숫자를 확정(끄기면 null)
//  · juRate(초당 예산) · juCombo(이어지는 행동) · juRamp(오음 음계) · juFatigue(같은 처방 되풀이 피로)
//  · JuSlots(파편 링 버퍼) · JuQueue(사건 링 큐) · juBind(world 사건 → 큐에 쌓기만, 리스너마다 try)
//  · 월드 값은 읽기만 하고 월드 난수·emit·몸짓 값(once·anim·heading 등)은 건드리지 않음(시험이 이 파일의 글자를 봄)

import { juCurve, juCurveAt } from "./juiceEase.js";

export const JU_LEVEL = { off: 0, normal: 1, strong: 1.5 };
/** 설정(prefs.juice: off|normal|strong, 모르는 값은 normal) + 움직임 줄이기. 기기 설정(osCalm)은 늘 따름 */
export function juLevelOf(prefs, osCalm = false) {
  const name = prefs && Object.hasOwn(JU_LEVEL, prefs.juice) ? prefs.juice : "normal";
  return { name, level: JU_LEVEL[name], calm: !!osCalm || prefs?.motion === "reduce" };
}
// 화질(quality.mode 이름)마다 상한 — quality.js의 QUALITY 줄은 고치지 않음
export const JU_TIER = {
  ultra:  { points: 768, rings: 16, bursts: 12, px: 64, punch: true,  shake: true,  coins: 8, scale: 1.25, col: 2, dist: 60 },
  high:   { points: 512, rings: 12, bursts: 10, px: 56, punch: true,  shake: true,  coins: 8, scale: 1,    col: 2, dist: 60 },
  medium: { points: 256, rings: 10, bursts: 6,  px: 48, punch: true,  shake: true,  coins: 6, scale: 1,    col: 1, dist: 40 },
  low:    { points: 128, rings: 8,  bursts: 4,  px: 40, punch: true,  shake: false, coins: 5, scale: 1,    col: 0, dist: 30 },
  perf:   { points: 48,  rings: 4,  bursts: 2,  px: 32, punch: false, shake: false, coins: 3, scale: 0.4,  col: 0, dist: 30 },
};
export const juTierOf = mode => JU_TIER[mode] || JU_TIER.medium;
/** 따뜻한 수채 팔레트(이 표 밖의 색은 쓰지 않음) */
export const JU_PAL = { cream: "#fff3d6", ochre: "#e8b86b", coral: "#f08a6c", rose: "#f2a7b5", sage: "#9cc59a", sky: "#9fd3e6", lilac: "#c9b8e8", dust: "#c9a98a", gold: "#f2c46b" };
export const juRgb = hex => { const n = parseInt(String(hex).slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };   // sRGB 0~1 그대로(셰이더가 바꾸지 않음)
export const JU_PUNCH = { mid: 1.5, big: 2, strong: 2.5 };   // 줌 펀치 %(강하게는 모두 2.5)

// 처방: sq = [키, 스프링] (값 + 눌림, − 늘임 · ms), drop/fall = 화면 높이만, bursts n = [낮음, 보통, 높음], ring r = m 또는 "foot"(발자국 반지름)
// tier: bg 배경 · hand 손 · small 작은 보상 · mid 중간(완공·소환) · big 큰(J2)
export const JU_RECIPES = {
  flinch:  { tier: "hand", sq: [[[0, 0], [70, 0.06]], [260, 0.55]] },                                       // 누르는 순간 움찔
  hop:     { tier: "hand", sq: [[[0, 0], [70, 0.08], [150, -0.14, "outBack"]], [240, 0.5]] },              // 톡 폴짝(hop·flee만, 이륙에 맞춤)
  sulk:    { tier: "hand", sq: [[[0, 0], [160, 0.05]], [220, 0.6]] },
  select:  { tier: "hand", ring: { r0: 0.3, r1: 0.6, ms: 220, hold: 180, fade: 220, col: "cream", a: 0.85, thick: 0.18 } },
  combo5:  { tier: "small", bursts: [{ kind: "star", n: [4, 6, 8] }], sfx: [["pop", { vol: 0.9 }], ["twinkle", { at: 60 }]], haptic: ["pop", 0], combo: true },
  lift:    { tier: "hand", sq: [[[0, 0], [120, -0.14, "outBack"]], [160, 0.5]], sfx: [["whoop", { rateVar: 0.06 }]], haptic: ["lift", 0] },
  land:    { tier: "hand", fall: { ms: 160, ease: "inQuad" }, sq: [[[0, 0], [45, 0.18]], [260, 0.45]], freeze: 60,
             ring: { r0: 0.15, r1: 0.7, ms: 320, fade: 320, col: "cream", a: 0.6, thick: 0.2 }, bursts: [{ kind: "chip", n: [4, 6, 10] }],   // 크림 고리 0.7 m: 흙색 0.5 m는 발밑 그림자 안에 묻혀 풀밭에서 거의 안 보였음
             sfx: [["thud", { vol: 0.35, rateVar: 0.08 }]], haptic: ["thud", 0], shake: 0.2 },
  landFail: { tier: "hand", sq: [[[0, 0], [50, 0.1], [100, 0], [150, 0.1], [200, 0], [250, 0.1], [300, 0]], null], sfx: [["bonk"]], haptic: ["warn", 0] },
  splash:  { tier: "hand", bursts: [{ kind: "drop", n: [6, 8, 12] }], ring: { r0: 0.15, r1: 0.7, ms: 420, fade: 420, col: "sky", a: 0.6, thick: 0.16 } },
  place:   { tier: "hand", drop: { dy: 0.35, ms: 180, ease: "inQuad" }, sq: [[[0, 0], [50, 0.12]], [220, 0.5]],
             ring: { r: "foot", k: 1, r0k: 0.55, ms: 300, fade: 300, col: "dust", a: 0.5, thick: 0.14 },
             bursts: [{ kind: "puff", n: [8, 14, 20], at: "edge" }, { kind: "chip", n: [0, 4, 6] }],
             sfx: [["thud", { at: 180, vol: 0.8, rateVar: 0.06 }]], haptic: ["thud", 180], shake: 0.2 },
  done:    { tier: "mid", sq: [[[0, 0], [70, 0.1], [210, -0.12, "outBack"]], [200, 0.42]],
             ring: { r: "foot", k: 1.2, r0k: 0.5, ms: 500, fade: 500, col: "gold", a: 0.75, thick: 0.12 },
             bursts: [{ kind: "star", n: [12, 20, 28] }, { kind: "puff", n: [4, 6, 10], at: "edge" }],
             sfx: [["twinkle", {}]], haptic: ["success", 0], cam: "mid", busy: 900 },
  crack:   { tier: "mid", bursts: [{ kind: "shell", n: [6, 10, 14] }, { kind: "star", n: [6, 10, 14] }],
             ring: { r0: 0.15, r1: 0.6, ms: 360, fade: 360, col: "cream", a: 0.7, thick: 0.18 },
             sfx: [["pop", {}], ["twinkle", { at: 80 }]], haptic: ["success", 0], cam: "mid", busy: 1600, keep: true },
  arrive:  { tier: "small", sq: [[[0, 0], [70, 0.08], [150, -0.1, "outBack"]], [240, 0.5]], bursts: [{ kind: "puff", n: [3, 4, 6] }] },
  pet:     { tier: "hand", sq: [[[0, 0], [100, 0.12, "outQuad"], [240, -0.06]], [200, 0.5]], bursts: [{ kind: "heart", n: [3, 5, 7] }],   // ♥ 쓰다듬기: 몸 출렁 + 부비 기울임 ±6° 2번(500 ms) + 하트
             wig: { deg: 6, n: 2, ms: 500 }, sfx: [["chime", { family: "wood" }], ["paint", { rate: 1.3, vol: 0.25 }]], haptic: ["pat", 0] },
  petNo:   { tier: "hand", wig: { deg: 5, n: 2, ms: 300 }, sfx: [["bonk", { vol: 0.6 }]] },                                    // 쉬는 중: 고개 저음 + 작은 bonk(글은 하나만)
  demolish: { tier: "mid", bursts: [{ kind: "cloud", n: [10, 18, 26], at: "edge" }, { kind: "chip", n: [4, 6, 8] }],         // 🧹 철거: 건물은 바로 떼고 먼지 펑으로 가림(늦게 떼지 않음 — 옮기기·되돌리기가 같은 remove를 지남)
             ring: { r: "foot", k: 1.25, r0k: 0.6, ms: 420, fade: 420, col: "dust", a: 0.55, thick: 0.2 },
             sfx: [["crumble", { vol: 1 }], ["creak", { rate: 0.7, vol: 0.5 }], ["thud", { at: 220 }]], haptic: ["thud", 0], shake: 0.2 },
  unbuild: { tier: "hand", bursts: [{ kind: "puff", n: [2, 3, 4], at: "edge" }], sfx: [["whoosh", {}]] },                    // 기대하지 않은 철거(↶ 되돌리기 등): 작은 whoosh + 먼지 3
  saw:     { tier: "bg", bursts: [{ kind: "saw", n: [3, 4, 5] }, { kind: "spark", n: [0, 1, 2] }] },                         // 🔨 망치질 톱밥(화면 중심 20 m 안, 초당 4번)
};
/** 🪙 동전 연속(+N → 금고 칩): 금액에 따라 1~7개(1, 2~3, 4~7, 8~15 … 64 이상 7), 화질 칸 L/M/H 3·5·7과 JU_TIER.coins로 자름. 강하게 ×1.5 */
export const JU_COINS = [3, 5, 7];
export function juCoinCount(amount, { tier = "medium", level = 1 } = {}) {
  const T = juTierOf(tier), cap = Math.max(1, Math.min(T.coins, Math.floor(JU_COINS[T.col] * (level > 1 ? 1.5 : 1))));
  const n = Math.max(1, Math.floor(+amount || 0)); return Math.max(1, Math.min(cap, 1 + Math.floor(Math.log2(n))));
}
// 쿵 종류만 「강하게」 흔들기(트라우마 ≤ 0.3 → 화면 짧은 변의 0.6 %: 폰 약 2 px · PC 약 5 px. 0.1~0.15는 1 px도 안 돼 보이지 않았음)
const JU_SQ_MAX = 0.22;

/** 금지 조건 → 펀치 %(못 쓰면 null). ctx: { level, calm, tier, touching, buildMode, room, following, onScreen } */
export function juCam(kind, ctx) {
  if (!kind || !ctx || !(ctx.level > 0) || ctx.calm || ctx.touching || ctx.buildMode || ctx.room || ctx.onScreen === false || !juTierOf(ctx.tier).punch) return null;
  const pct = ctx.level > 1 ? JU_PUNCH.strong : JU_PUNCH[kind] ?? JU_PUNCH.mid;
  return ctx.following ? pct * 0.5 : pct;
}
/** 처방 하나의 숫자를 확정. 끄기·모르는 처방이면 null. 돌려주는 값은 새 객체(세기·화질이 바뀔 때 juice.js가 표로 미리 풀어 둠) */
export function juRecipe(key, ctx = {}) {
  const r = JU_RECIPES[key], level = ctx.level ?? 1; if (!r || !(level > 0)) return null;
  const T = juTierOf(ctx.tier), calm = !!ctx.calm;
  const amp = calm ? 0.35 : level > 1 ? 1.5 : 1;
  let sq = null;
  if (r.sq) {
    const one = juCurve(r.sq[0], r.sq[1]); let peak = 0; for (let ms = 0; ms <= one.end; ms += 4) peak = Math.max(peak, Math.abs(juCurveAt(one, ms)));   // 넘침까지 잰 실제 꼭대기
    const a = calm ? amp : Math.min(amp, peak > 0 ? Math.max(1, JU_SQ_MAX / peak) : amp);   // 강하게: ×1.5, 그래도 0.22를 넘지 않게
    sq = juCurve(r.sq[0], r.sq[1], { amp: a, calm }); sq.amp = a;   // juCurveAt(sq, ms)로 값(움직임 줄이기면 넘침 없이)
  }
  const col = T.col, mult = (level > 1 ? 1.5 : 1) * T.scale * (calm ? 0.5 : 1);
  const bursts = (r.bursts || []).map(b => ({ kind: b.kind, at: b.at || null, n: Math.min(T.points, Math.round(b.n[col] * mult)) })).filter(b => b.n > 0);
  const cam = juCam(r.cam, { ...ctx, level, calm, tier: ctx.tier });
  const shake = r.shake && level > 1 && T.shake && !calm && !ctx.touching && !ctx.buildMode && !ctx.room ? Math.min(0.3, r.shake * 1.5) : 0;
  return {
    key, tier: r.tier, sq, drop: calm || !r.drop ? null : { ...r.drop }, fall: calm || !r.fall ? null : { ...r.fall }, tilt: calm ? 0 : 1,
    freeze: calm ? 0 : r.freeze || 0, bursts, ring: r.ring ? { ...r.ring, a: (r.ring.a ?? 0.7) * (calm ? 0.8 : 1) } : null,
    sfx: r.sfx || [], haptic: r.haptic || null, cam, shake, busy: r.busy || 0, combo: !!r.combo, keep: !!r.keep, calm, wig: calm || !r.wig ? null : { ...r.wig },
  };
}

/** 초당 예산: limits = { 종류: [횟수, 창 ms] } → (종류, 지금 ms) => 통과 여부. 표에 없는 종류는 늘 통과. 할당 없음(종류마다 시각 링) */
export const JU_RATES = { dust: [6, 1000], chip: [4, 1000], saw: [4, 1000], plink: [10, 1000], heart: [2, 1000], star: [3, 1000], punch: [1, 1500], vignette: [1, 2000], haptic: [8, 1000] };
export function juRate(limits = JU_RATES) {
  const st = {}; for (const [k, [n, ms]] of Object.entries(limits)) st[k] = { n: Math.max(1, n), ms, t: new Float64Array(Math.max(1, n)).fill(-1e15), i: 0 };
  return (kind, now) => { const s = st[kind]; if (!s) return true; if (now - s.t[s.i] < s.ms) return false; s.t[s.i] = now; s.i = (s.i + 1) % s.n; return true; };
}
/** 이어지는 행동: winMs 안에 다음이 오면 n + 1(최대 max), 끊기면 0 */
export function juCombo(winMs = 1200, max = 7) {
  const m = new Map();
  return (key, now) => { let s = m.get(key); if (!s) m.set(key, s = { n: -1, t: -1e15 }); s.n = now - s.t <= winMs ? Math.min(max, s.n + 1) : 0; s.t = now; return s.n; };
}
/** 오음 음계(도·레·미·솔·라) n칸 위 배율, 7칸에서 멈춤 */
export const JU_SCALE = [0, 2, 4, 7, 9];
export const juRamp = n => { const k = Math.max(0, Math.min(7, Math.floor(n) || 0)); return 2 ** ((12 * Math.floor(k / 5) + JU_SCALE[k % 5]) / 12); };
/** 같은 처방이 winMs 안에 되풀이되면 ×step씩(바닥 floor), winMs 쉬면 1로 */
export function juFatigue({ winMs = 8000, step = 0.7, floor = 0.4 } = {}) {
  const m = new Map();
  return (key, now) => { let s = m.get(key); if (!s) m.set(key, s = { k: 1, t: -1e15 }); s.k = now - s.t <= winMs ? Math.max(floor, s.k * step) : 1; s.t = now; return s.k; };
}

/** 링 버퍼 빈 칸 관리: 가득 차면 가장 오래된 칸을 다시 씀(배열 길이는 그대로) */
export class JuSlots {
  constructor(cap) { this.cap = Math.max(1, cap | 0); this.live = new Uint8Array(this.cap); this.next = 0; this.alive = 0; }
  alloc() { const i = this.next; this.next = (i + 1) % this.cap; if (!this.live[i]) { this.live[i] = 1; this.alive++; } return i; }
  free(i) { if (this.live[i]) { this.live[i] = 0; this.alive--; } }
  clear() { this.live.fill(0); this.alive = 0; this.next = 0; }
}
/** 사건 링 큐: 미리 만든 칸에 { key, id, x, z, s, h, t }만(s·h: 크기 — 철거한 건물의 큰 변 칸 수·높이 m). 넘치면 가장 오래된 것을 버림(dropped). shift()가 돌려준 칸은 다음 push 전까지만 씀 */
export class JuQueue {
  constructor(cap = 64) { this.cap = cap; this.buf = Array.from({ length: cap }, () => ({ key: "", id: null, x: 0, z: 0, s: 0, h: 0, t: 0 })); this.head = 0; this.size = 0; this.dropped = 0; }
  push(key, id, x, z, t, s = 0, h = 0) {
    if (this.size === this.cap) { this.head = (this.head + 1) % this.cap; this.size--; this.dropped++; }
    const r = this.buf[(this.head + this.size) % this.cap]; r.key = key; r.id = id; r.x = +x || 0; r.z = +z || 0; r.s = +s || 0; r.h = +h || 0; r.t = t; this.size++; return r;
  }
  shift() { if (!this.size) return null; const r = this.buf[this.head]; this.head = (this.head + 1) % this.cap; this.size--; return r; }
  clear() { this.head = 0; this.size = 0; }
}

// world 사건 → (key, id, x, z). 리스너는 쌓기만 하고(합치기·예산·처방은 juice.update가 프레임에 한 번), 예외는 삼킴(World.emit 뒤 noteDaily·storyEvent가 끊기지 않게)
export const JU_EVENTS = {
  buildingAdded: b => [b.id, b.x, b.z],
  buildingMoved: e => [e.b.id, e.b.x, e.b.z],
  buildingDone: b => [b.id, b.x, b.z],
  buildingRemoved: b => juCellsBox(b),                                             // 철거(뷰는 이미 떼어짐): 칸 가운데(격자)와 큰 변 칸 수
  buildingProgress: b => [b.id, b.door?.x ?? b.x, b.door?.z ?? b.z],               // 망치질: 문 칸
  unitAdded: u => [u.unitId, u.x, u.z],
};
/** 건물 칸들의 가운데(격자 좌표)와 큰 변 칸 수 → [id, x, z, s]. 칸이 없으면 앵커 한 칸 */
export function juCellsBox(b) {
  const c = b.cells; if (!c?.length) return [b.id, (+b.x || 0) + 0.5, (+b.z || 0) + 0.5, 1];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of c) { const x = p[0] ?? p.x, z = p[1] ?? p.z; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  return [b.id, (x0 + x1 + 1) / 2, (z0 + z1 + 1) / 2, Math.max(x1 - x0, z1 - z0) + 1];
}
/** push(key, id, x, z, s, h). 돌려줌: 구독 해제 함수 */
export function juBind(world, push, events = JU_EVENTS) {
  const fns = [];
  for (const [ev, pick] of Object.entries(events)) {
    const fn = a => { try { const p = pick(a); push(ev, p[0], p[1], p[2], p[3], p[4]); } catch (e) { try { console.warn("주스 사건 처리 실패(계속 진행):", ev, e?.message || e); } catch { /* 무시 */ } } };
    world.on(ev, fn); fns.push([ev, fn]);
  }
  return () => { for (const [ev, fn] of fns) { const L = world.listeners?.[ev]; if (L) { const i = L.indexOf(fn); if (i >= 0) L.splice(i, 1); } } };
}
