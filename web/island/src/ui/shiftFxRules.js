// 🙋 거들기 미니게임 효과 층의 순수 규칙(DOM·three 없음 → tests/shiftfx.test.js). 판 효과는 ui/shiftFx.js, 들여다보기 3D 효과는 render/shiftFx3d.js.
//  규칙·점수·보상은 world/shift.js 그대로 — 여기는 판(run)을 읽기만 하고 "무슨 일이 있었나"를 효과 사건으로 바꿈.
//
//  ■ 사건(효과 통로 shiftFxBus로 나감, 받는 쪽은 판 효과 · 3D 효과 · 소리)
//    start { kind, bId }                 판 시작
//    judge { kind, grade, src, id }      판정 한 번. grade: "good" | "ok" | "miss" | "early"(너무 일찍, 셈 안 하는 톡)
//                                        src: 어디서 왔나(beat · cup · bake · wrong · late · burnt · lost · zone · hot …), id: 그 손님(없으면 null)
//    combo { kind, n, tier }             좋아요가 이어짐(n ≥ 2). tier 0~3 = 글자 크기·색 단계
//    star  { kind, n }                   별이 하나 더 찼음(지금 점수로 셈한 별 수 n)
//    happy { kind, id }                  이 손님이 이번 판에 처음 흡족함(정이 오를 손님)
//    zone  { kind, id, state }           ♨️ 손님 구간: "in" | "cold" | "hot"
//    end   { kind, res }                 판 끝(결과 카드). res = world.shiftResult
//
//  ■ 새 미니게임 붙이는 법(도서관 · 공연장 · 은행 · 우체국 …)
//    1) 아무것도 안 해도 됨: 판(run)의 셈 칸 good · ok · miss(그리고 burnt · late · early · taps)를 늘리면 ShiftFxWatch가 프레임마다 차이를 보고
//       judge · combo · star · happy를 저절로 냄. 손님 id는 run.guests[id].good이 오른 손님, 또는 run.order.id(주문형)로 찾음.
//    2) 셈 칸으로 안 되는 일만 한 줄:  import { shiftFxBus } from "./shiftFxRules.js";  shiftFxBus.emit("judge", { kind, grade: "good", src: "page", id });
//       (같은 판정을 셈 칸과 emit 둘 다로 내면 두 번 보임 — 하나만)
//       주의: taps 칸은 "판정받는 누름"에만 올릴 것: taps가 good+ok+miss보다 많이 오르면 그 차이를 miss(🩺 박자 놓침)로 봄 → 판정 없는 누름에 올리면 거짓 💦
//       출처 이름(src)을 판마다 달리 하고 싶으면 SFX_SRC[kind] = { good, ok, miss }에 한 줄(없으면 "beat" · "miss")
//    3) 그림을 바꾸고 싶으면 SFX_POP_KIND[kind]에 한 줄(판정 그림·글), 3D는 render/shiftFx3d.js의 FX3D_KINDS[kind]에 한 줄(없으면 기본: 손님 머리 위 반짝·물방울·하트).
//
//  ■ 성능 상한: SFX_CAP(판 입자 · 팝 · 동전 · 하트 · 3D 입자 · 3D 그림 수). 넘치면 새 것을 건너뜀(오래된 것을 끊지 않음). 끝난 것은 FxPool이 돌려받음.
//  ■ 움직임 줄이기: sfxMode — 기기 설정(prefers-reduced-motion) · 설정 「움직임 줄이기」 · 효과 「끄기」면 calm(날아가는 입자 없이 제자리에서 나타났다 옅어짐).
import { SHIFT_KINDS, BATH_HELPED, BATH_PREP_BAND, bathBand, scoreRun } from "../world/shift.js";
import { formOf } from "../world/evolve.js";

export const SFX_CAP = { dom: 24, pops: 3, coins: 6, hearts: 4, pts3d: 96, sprites: 12, steam: 8, cups: 3, breads: 3 };
export const SFX_EVENTS = ["start", "judge", "combo", "star", "happy", "zone", "end"];
/** 판정 그림(큰 글자 대신). 판마다 덮어쓰기: SFX_POP_KIND[kind][grade 또는 src] */
export const SFX_POP = { good: { icon: "✨", text: "좋아요", col: "gold" }, ok: { icon: "👍", text: "좋아", col: "sage" }, miss: { icon: "💦", text: "아이고", col: "sky" }, early: { icon: "⏳", text: "아직", col: "dust" } };
export const SFX_POP_KIND = {
  clinic: { good: { icon: "😌", text: "후우", col: "gold" } },
  bath: { good: { icon: "♨️", text: "딱 좋아요", col: "gold" }, hot: { icon: "💦", text: "앗 뜨거", col: "coral" } },
  cafe: { good: { icon: "😋", text: "이거예요", col: "gold" }, wrong: { icon: "🤔", text: "다른 잔", col: "sky" }, late: { icon: "⌛", text: "넘겼어요", col: "dust" } },
  bakery: { good: { icon: "🥐", text: "노릇노릇", col: "gold" }, ok: { icon: "🍞", text: "하얘요", col: "sage" }, burnt: { icon: "💨", text: "탔어요", col: "dust" }, lost: { icon: "💨", text: "깜빡 탔어요", col: "dust" } },
};
/** 판마다 셈 칸 판정의 출처 이름(그림·3D 고르기용). 없으면 good·ok = "beat", miss = "miss" */
export const SFX_SRC = { cafe: { good: "cup", ok: "cup", miss: "wrong" }, bakery: { good: "bake", ok: "bake" } };
/** 판정 그림 고르기: 판·출처 > 판·판정 > 공통 판정 */
export const popOf = (kind, grade, src) => SFX_POP_KIND[kind]?.[src] || SFX_POP_KIND[kind]?.[grade] || SFX_POP[grade] || SFX_POP.ok;
/** 콤보 단계 0~3(2~3 · 4~5 · 6~8 · 9 넘게) */
export const comboTier = n => n >= 9 ? 3 : n >= 6 ? 2 : n >= 4 ? 1 : 0;
export const COMBO_COL = ["ochre", "coral", "rose", "lilac"];   // 배지 바탕색(글자는 진한 갈색) — 크림 바탕에 크림 글자는 안 보였음
/** 시간 막대 맥박: 남은 초가 이만큼 아래면 0~1(끝에 가까울수록 1) */
export const hurryOf = (t, secs) => { const left = (secs || 0) - (t || 0), lim = Math.max(8, (secs || 0) * 0.15); return left > lim || !(secs > 0) ? 0 : Math.max(0, Math.min(1, 1 - left / lim)); };

/** 효과 모드: { on, calm }. ds = html dataset({ juice, motion }), os = 기기 「동작 줄이기」 */
export function sfxMode(ds = {}, os = false) {
  const off = ds.juice === "off", reduce = ds.motion === "reduce" || (ds.motion !== "full" && !!os);
  return { on: !off, calm: off || reduce };
}
/** 입자 수: 끄기 0 · 움직임 줄이기 0(날지 않음) · 강하게 ×1.5 · 상한 cap */
export const sfxCount = (n, mode, cap = SFX_CAP.dom, strong = false) => !mode?.on || mode.calm ? 0 : Math.max(0, Math.min(cap, Math.round(n * (strong ? 1.5 : 1))));

/** 결과 카드 차례(ms): 별이 하나씩 떨어져 박히고 → 동전이 금고로 → 하트가 손님 얼굴로. 움직임 줄이기면 모두 0ms(날지 않고 바로) */
export const RES_STAR_GAP = 380, RES_STAR0 = 260;
export function resultSteps(res, mode = { on: true, calm: false }) {
  if (!res) return [];
  const calm = !mode.on || mode.calm, out = [], at = i => calm ? 0 : i;
  for (let i = 0; i < 3; i++) out.push({ at: at(RES_STAR0 + i * RES_STAR_GAP), type: "star", i, on: i < (res.stars | 0) });
  let t = RES_STAR0 + 3 * RES_STAR_GAP;
  if (res.coins > 0) { out.push({ at: at(t), type: "coin", n: res.coins }); t += 500; }
  (res.bonds || []).filter(b => b.amt > 0).slice(0, SFX_CAP.hearts).forEach((b, i) => out.push({ at: at(t + i * 160), type: "heart", name: b.name, i }));
  return out;
}

/** 효과 통로(사건 하나에 받는 쪽 여럿). 받는 쪽 예외는 삼킴(판이 끊기지 않게) */
export class ShiftFxBus {
  constructor() { this.fns = new Set(); this.n = 0; }
  on(fn) { this.fns.add(fn); return () => this.fns.delete(fn); }
  emit(type, data = {}) { this.n++; for (const fn of [...this.fns]) { try { fn(type, data); } catch (e) { try { console.warn("거들기 효과 실패(계속 진행):", type, e?.message || e); } catch { /* 무시 */ } } } }
  clear() { this.fns.clear(); }
}
/** 하나뿐인 효과 통로: 새 미니게임은 이것만 가져다 emit */
export const shiftFxBus = new ShiftFxBus();

/** 고정 칸 풀: alloc → 칸 번호(가득 차면 -1, 오래된 것을 끊지 않음) · free. 수명이 있으면 step(dt)이 돌려받음 */
export class FxPool {
  constructor(cap) { this.cap = Math.max(1, cap | 0); this.live = new Uint8Array(this.cap); this.left = new Float32Array(this.cap); this.alive = 0; }
  alloc(life = 0) { for (let i = 0; i < this.cap; i++) if (!this.live[i]) { this.live[i] = 1; this.left[i] = life; this.alive++; return i; } return -1; }
  free(i) { if (i >= 0 && i < this.cap && this.live[i]) { this.live[i] = 0; this.alive--; } }
  /** 수명(초)이 있는 칸만 줄이고 다 되면 돌려받음. 돌려받은 칸 번호 목록 */
  step(dt) { const out = []; for (let i = 0; i < this.cap; i++) if (this.live[i] && this.left[i] > 0 && (this.left[i] -= dt) <= 0) { this.free(i); out.push(i); } return out; }
  clear() { this.live.fill(0); this.alive = 0; }
}

// ---- 판 지켜보기: 셈 칸 차이 → 사건
const SFX_CNT = ["good", "ok", "miss", "burnt", "late", "early", "taps", "lost", "prep"];
/** 판 셈 칸 사진(비교용) */
export function sfxSnap(run) {
  const s = {}; for (const k of SFX_CNT) s[k] = run?.[k] || 0;
  s.order = run?.order?.id ?? null; s.guests = {};
  for (const [id, g] of Object.entries(run?.guests || {})) s.guests[id] = { good: g.good || 0, last: g.last ?? null, inT: g.inT || 0 };
  return s;
}
const sfxPlus = (a, b, k) => Math.max(0, (b[k] || 0) - (a[k] || 0));
/** 두 사진 차이 → judge 목록(순서: 나쁜 것 먼저, 좋은 것 나중 — 콤보가 좋은 것으로 끝나게). 손님 id를 찾음 */
export function sfxJudges(kind, a, b) {
  const out = [], dg = sfxPlus(a, b, "good"), dok = sfxPlus(a, b, "ok"), dm = sfxPlus(a, b, "miss"), dl = sfxPlus(a, b, "late"), dlost = sfxPlus(a, b, "lost"), db = sfxPlus(a, b, "burnt"), de = sfxPlus(a, b, "early");
  const dtap = sfxPlus(a, b, "taps"), tapMiss = Math.max(0, dtap - dg - dok - dm);          // 🩺처럼 miss 칸이 없는 판: 누른 수 − 맞춘 수
  let who = null;                                                                     // 이번에 판정받은 손님: 좋아요가 오른 손님 · 숨 시각이 바뀐 손님 · 주문 손님
  for (const [id, g] of Object.entries(b.guests)) { const p = a.guests[id]; if ((g.good || 0) > (p?.good || 0) || (g.last != null && g.last !== (p?.last ?? null))) { who = id; break; } }
  if (who == null && a.order != null) who = a.order;
  const push = (n, grade, src) => { for (let i = 0; i < n; i++) out.push({ kind, grade, src, id: who }); };
  const src = SFX_SRC[kind] || {};
  push(dm, "miss", src.miss || "miss"); push(tapMiss, "miss", "beat"); push(dl, "miss", "late");
  push(dlost, "miss", "lost"); push(Math.max(0, db - dlost), "miss", "burnt"); push(de, "early", "early");
  push(dok, "ok", src.ok || "beat"); push(dg, "good", src.good || "beat");
  return out;
}
/** ♨️ 구간 상태: "in" | "cold" | "hot" */
export const zoneOf = (T, band) => T < band[0] ? "cold" : T > band[1] ? "hot" : "in";
export const BATH_KEEP = 2;   // ♨️ 모두 구간 안에 이만큼(초) 더 있을 때마다 콤보 하나
export const BATH_GOOD_GAP = 2;   // ♨️ 같은 손님의 「구간 들어옴」 good은 이만큼(초)에 한 번만(불을 꾹 눌러 구간을 지나칠 때 good·miss가 깜박이지 않게)

/** 판 지켜보기. step(world, dt)를 프레임마다(판 효과 층이 부름). world는 { shift, shiftResult, shiftGuests(run) }만 씀(읽기만) */
export class ShiftFxWatch {
  constructor(bus = shiftFxBus, { bandOf = u => bathBand(formOf(u)) } = {}) { this.bus = bus; this.bandOf = bandOf; this.reset(); this.seenRes = undefined; }
  reset() { this.run = null; this.snap = null; this.combo = 0; this.best = 0; this.stars = 0; this.happy = new Set(); this.zone = {}; this.keepT = 0; this.clock = 0; this.goodAt = {}; }
  emit(type, data) { this.bus.emit(type, data); }
  step(world, dt = 0) {
    const run = world?.shift || null;
    if (this.seenRes === undefined) this.seenRes = world?.shiftResult || null;      // 처음 본 world: 이미 있던 결과는 다시 띄우지 않음
    if (run !== this.run) {
      this.reset();
      if (run) { this.run = run; this.snap = sfxSnap(run); this.emit("start", { kind: run.kind, bId: run.bId }); }
    }
    if (run) this.stepRun(world, run, dt);
    const r = world?.shiftResult || null;
    if (!run && r && r !== this.seenRes) { this.seenRes = r; this.emit("end", { kind: r.kind, res: r }); }
    else if (r !== this.seenRes && run) this.seenRes = r;
  }
  stepRun(world, run, dt) {
    const kind = run.kind, now = sfxSnap(run);
    for (const j of sfxJudges(kind, this.snap, now)) this.judge(j);
    // 흡족한 손님: 좋아요가 처음 오른 손님(🩺 ☕ 🥐) · ♨️ 구간 안에 BATH_HELPED초(정이 오를 기준과 같음)
    for (const [id, g] of Object.entries(now.guests)) if (!this.happy.has(id) && (kind === "bath" ? g.inT >= BATH_HELPED : g.good > 0)) { this.happy.add(id); this.emit("happy", { kind, id }); }
    if (kind === "bath") this.stepBath(world, run, dt);
    const st = scoreRun(run).stars; if (st > this.stars) for (let n = this.stars + 1; n <= st; n++) this.emit("star", { kind, n }); this.stars = st;
    this.snap = now;
  }
  judge(j) {
    if (j.grade === "good") { this.combo++; this.best = Math.max(this.best, this.combo); } else if (j.grade === "miss") this.combo = 0;
    this.emit("judge", j);
    if (j.grade === "good" && this.combo >= 2) this.emit("combo", { kind: j.kind, n: this.combo, tier: comboTier(this.combo) });
  }
  stepBath(world, run, dt) {
    this.clock += dt;
    const gs = world.shiftGuests?.(run) || [], list = gs.length ? gs.map(u => ({ id: u.unitId, band: this.bandOf(u) })) : [{ id: "@prep", band: BATH_PREP_BAND }];
    let all = true;
    for (const { id, band } of list) {
      const z = zoneOf(run.water, band), was = this.zone[id]; if (z !== "in") all = false;
      if (z === was) continue; this.zone[id] = z; this.emit("zone", { kind: "bath", id, state: z });
      if (was === undefined) continue;                                               // 판 처음 상태는 판정 아님
      if (z === "in") { if (this.clock - (this.goodAt[id] ?? -1e9) >= BATH_GOOD_GAP) { this.goodAt[id] = this.clock; this.judge({ kind: "bath", grade: "good", src: "zone", id }); } }
      else if (z === "hot") this.judge({ kind: "bath", grade: "miss", src: "hot", id });
    }
    for (const id of Object.keys(this.zone)) if (!list.some(o => o.id === id)) delete this.zone[id];
    if (all) { if ((this.keepT += dt) >= BATH_KEEP) { this.keepT -= BATH_KEEP; this.combo++; this.best = Math.max(this.best, this.combo); if (this.combo >= 2) this.emit("combo", { kind: "bath", n: this.combo, tier: comboTier(this.combo) }); } }
    else this.keepT = 0;
  }
}
/** 판 이름(효과 글에서): 모르는 판이면 "" */
export const sfxKindName = kind => SHIFT_KINDS[kind]?.name || "";
