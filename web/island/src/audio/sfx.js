// 효과음: Kenney "RPG sounds"(CC0, assets/sfx/, mp3로 바꿈) + 그 묶음에 없는 소리(물, 종소리, 천둥, 바람, 주스 소리)는 Web Audio로 합성.
// 파일은 페이지를 열 때 미리 받아 두고(실패하면 3번까지 다시) 첫 손가락·클릭 뒤에 소리를 켜며 해독(브라우저 규칙). 손길마다 멈춘 소리를 다시 깨우고, 탭이 숨으면 멈춤.
// 화면 중심에서 먼 곳의 소리는 작게, 30 m 넘게 멀면 안 냄. 같은 소리를 너무 자주 내지 않게(소리마다 최소 간격 · 배경 일 소리는 배속만큼 길게). 설정: 켜기/끄기 · 크기(이 브라우저에 저장).
// 연결: 소리 하나(호출 하나)마다 목소리 gain → 버스(ui · sfx · amb) → master(크기) → 리미터 → 스피커. 날씨 배경음도 마지막 리미터를 거침(크기 100%에서도 0 dBFS를 넘지 않게).
// 동시 소리 상한(폰 14 · PC 24)은 호출 단위로 셈: 넘치면 우선순위가 낮은 것(발소리 < 배경 < 손 < 보상)부터, 같으면 오래된 것부터 0.03초에 걸쳐 끔.
// 발소리는 따로(step): 바닥 재질마다 다른 파일(assets/sfx/steps/, CC0), 규칙(크기·반경·동시 상한)은 audio/steps.js
import { STEP_FILES, STEP_LOOK, STEP_RULE, stepGain, stepPick } from "./steps.js";
const FILES = {
  chop: ["chop"], mine: ["metalPot1", "metalPot2"], hammer: ["metalPot3", "metalClick"], coins: ["handleCoins", "handleCoins2"],
  place: ["bookPlace1"], done: ["doorOpen_1"], doorIn: ["doorOpen_2"], doorOut: ["doorClose_2"], click: ["bookPlace3"], undo: ["bookFlip2"],
  phoneOpen: ["bookOpen"], phoneClose: ["bookClose"], paint: ["cloth1", "cloth2", "cloth3"], dig: ["dropLeather"], furniture: ["bookPlace2", "bookPlace3"],
  bag: ["handleSmallLeather"], creak: ["creak1"],
  ...Object.fromEntries(Object.entries(STEP_FILES).map(([k, v]) => ["step_" + k, v])),   // 발소리: step_grass · step_sand … (sfx.step이 냄)
};
// 폴더에 있지만 받지 않는 파일: metalLatch(부르는 곳 없음 — 단추 소리는 bookPlace3) · bookFlip1(예전 단추, 0.58초 늦음) · doorClose_1
// 파일마다 이득: 원본 OGG에서 다시 만들 때 −6 dB로 줄여 둠(mp3가 0 dBFS를 넘어 해독할 때 잘리던 것) → 여기서 되돌림. 쇠 소리 셋은 −6 dB로도 mp3 꼭대기가
//  0 dBFS에 닿아 −8 dB로 만듦. FILE_EQ: 같은 이름 안 변형끼리 50 ms RMS를 맞추는 보정(dB, 변형들의 dB 평균으로) — 망치는 22 dB, 동전은 12 dB 차이 나던 것
const FILE_DB = { metalPot2: -8, metalPot3: -8, metalLatch: -8 };
const FILE_EQ = { metalPot1: 1.6, metalPot2: -1.6, metalPot3: -12.2, metalClick: 12.2, handleCoins: -6, handleCoins2: 6, cloth1: -3.2, cloth2: 0.6, cloth3: 2.6,
  footstep00: -0.4, footstep01: -2.1, footstep02: 3.9, footstep03: -1.4 };
export const juFileGain = f => 10 ** ((-(FILE_DB[f] ?? -6) + (FILE_EQ[f] ?? 0)) / 20);
// 소리마다 최소 간격(초). 불꽃 펑은 0.6초(발소리는 sfx.step이 따로: 갈매미마다 걸음대로 + 둘레 갈매미 발소리끼리 0.1초 · 초당 3개). 우선순위 1(배경 일)은 배속을 곱함 — 간격이 0.08초라 ⏩×3에서 줄어드는 몫은 작음(바쁜 섬 10분 두 번씩 잼: 찍기·캐기 분당 수가 ×1의 2.3~2.8배 → 1.9~2.7배)
const GAP = { chop: 0.08, mine: 0.08, hammer: 0.08, paint: 0.09, coins: 0.15, click: 0.04, fwPop: 0.6, no: 0.25,
  thud: 0.05, pop: 0.04, whoop: 0.06, plink: 0.025, twinkle: 0.08, bonk: 0.08, crumble: 0.15, whoosh: 0.08, tick: 0.03, maem: 0.32, maem1: 0.25 };
const JU_SFX_RANGE = { fwPop: 60, maem: 20, maem1: 20 }, JU_SFX_VOL = {};   // 🐣 갈매미 목소리는 20 m 안(가까이 볼 때만)   // 불꽃 펑은 부두가 멀어도 60 m까지
// 우선순위: 0 발소리·배경음 · 1 배경(갈매미 혼자 하는 일) · 2 손(단추·놓기·쿵) · 3 보상(종소리)
const JU_SFX_PRI = { chop: 1, mine: 1, hammer: 1, creak: 1, splash: 1, thunder: 0, fwPop: 1, maem: 1, maem1: 1 };
// 보상 종(우선순위 3 chime: 팡파르·소원·알림·완공 종 등)은 +3.5 dB — 배경 일 소리보다 크게 들리게(결정 D3)
const JU_REWARD_GAIN = 1.5;
/** 안전 클리퍼 곡선(입력 ±JU_CLIP_K를 ±1로 줄여 받음): |x| ≤ 0.75면 그대로, 넘으면 0.97로 부드럽게 다가감(tanh) */
const JU_CLIP_K = 4;
export function juClipCurve(n = 4097, T = 0.75, C = 0.97) {
  const c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * JU_CLIP_K, a = Math.abs(x); c[i] = Math.sign(x) * (a <= T ? a : T + (C - T) * Math.tanh((a - T) / (C - T))) / JU_CLIP_K; }
  return c;
}
/** 크기 막대(0~1) → master 이득: 제곱(귀에 고르게 줄어듦). 기본 0.7에서 예전 크기(0.7)와 같게 0.7로 나눔 → 100%는 +3.1 dB(마지막 리미터가 받음) */
export const juVolGain = v => (v * v) / 0.7;
const JU_PHONE = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches, JU_VOICE_CAP = JU_PHONE ? 14 : 24, JU_STEP_CAP = JU_PHONE ? STEP_RULE.capPhone : STEP_RULE.cap;
const SFX_KEY = "galmaemiman-sfx";

/** 동시 소리 고르기(순수): voices = [{ end, pri, t0 }](끝난 것은 미리 뺌). 상한 안이면 -2(그냥 냄), 넘치면 끌 칸(새 소리보다 우선순위가 낮거나 같은 것 중
 *  가장 낮은 것, 같으면 가장 오래된 것), 끌 것이 없으면 -1(새 소리를 안 냄) */
export function juVoicePick(voices, cap, pri) {
  if (voices.length < cap) return -2;
  let best = -1;
  for (let i = 0; i < voices.length; i++) { const v = voices[i]; if (v.pri > pri) continue; if (best < 0 || v.pri < voices[best].pri || (v.pri === voices[best].pri && v.t0 < voices[best].t0)) best = i; }
  return best;
}

export class Sfx {
  constructor() {
    let s = null; try { s = JSON.parse(localStorage.getItem(SFX_KEY) || "null"); } catch { /* 무시 */ }
    this.on = s?.on ?? true; this.volume = s?.volume ?? 0.7; this.buf = new Map(); this.last = new Map(); this.listener = null; this.voices = []; this.raw = new Map(); this.dec = new Map();
    if (typeof addEventListener !== "function") return;
    // 손길마다: 처음이면 켜고, 멈춰 있으면(iOS 잠금·전화·탭 전환 뒤) 다시 깨움 — 한 번만 듣고 빠지면 멈춘 소리가 새로 고칠 때까지 돌아오지 않았음
    const wake = () => { if (!this.ctx) this.start(); else if (this.ctx.state !== "running" && !(typeof document !== "undefined" && document.hidden)) this.ctx.resume?.()?.catch?.(() => {}); };
    for (const ev of ["pointerdown", "touchend", "keydown"]) addEventListener(ev, wake, true);
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => { const c = this.ctx; if (!c) return; (document.hidden ? c.suspend?.() : c.resume?.())?.catch?.(() => {}); });   // 숨으면 멈춤(배경 잡음이 뒤에서 돌지 않게)
      if (typeof fetch === "function") { for (const n of new Set(Object.values(FILES).flat())) this.fetchRaw(n);   // 파일은 지금 미리 받음(해독은 소리를 켤 때)
        // 단추 파일 하나만은 지금 해독(손길이 필요 없는 오프라인 컨텍스트): 첫 손길에 해독하면 게임이 그리는 중엔 0.25초 창을 넘겨 첫 단추 소리가 빠졌음(헤드리스 매번)
        const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (OAC) try { this.load(FILES.click[0], new OAC(1, 1, 48000)); } catch { /* 소리를 켤 때 해독 */ } }
    }
  }
  save() { try { localStorage.setItem(SFX_KEY, JSON.stringify({ on: this.on, volume: this.volume })); } catch { /* 무시 */ } }
  setOn(on) { this.on = on; this.save(); if (this.master) this.master.gain.value = on ? juVolGain(this.volume) : 0; }
  setVolume(v) { this.volume = v; this.save(); if (this.master) this.master.gain.value = this.on ? juVolGain(v) : 0; }
  start() {
    if (this.ctx) { this.ctx.resume?.()?.catch?.(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.raw ??= new Map(); this.dec ??= new Map(); this.bornAt = typeof performance !== "undefined" ? performance.now() : 0;
    const c = this.ctx = new AC(); this.master = c.createGain(); this.master.gain.value = this.on ? juVolGain(this.volume) : 0;
    const lim = this.limiter = c.createDynamicsCompressor();                       // 마지막 리미터(−4 dB부터 8:1): 버스 → master → 여기 → 스피커. −10 dB면 브라우저가 붙이는 보정 이득(약 +5 dB)으로 작은 종소리는 커지고 큰 파일 소리는 눌렸음
    lim.threshold.value = -4; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.2;
    // 안전 클리퍼: −2.5 dBFS까지는 그대로, 그 위는 부드럽게 눌러 −0.3 dBFS를 넘지 않게(앞 리미터는 공격 3 ms·8:1이라 쿵 같은 날카로운 꼭대기가 0 dBFS를 넘었음).
    //  브라우저 압축기를 하나 더 두면 보정 이득(+0.6 dB)이 모든 소리에 붙고 꼭대기는 그래도 넘어서 파형 곡선으로 함. ±4(+12 dBFS)까지 받음
    const pre = c.createGain(), ws = c.createWaveShaper(), post = c.createGain(); pre.gain.value = 1 / JU_CLIP_K; post.gain.value = JU_CLIP_K; ws.curve = juClipCurve();
    this.master.connect(lim); lim.connect(pre); pre.connect(ws); ws.connect(post); post.connect(c.destination); this.out = post;
    this.bus = { ui: c.createGain(), sfx: c.createGain(), amb: c.createGain() };
    for (const b of Object.values(this.bus)) b.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const an = Math.round(c.sampleRate * (5 + Math.random() * 2)); this.ambNoise = c.createBuffer(1, an, c.sampleRate); const e = this.ambNoise.getChannelData(0); for (let i = 0; i < an; i++) e[i] = Math.random() * 2 - 1;   // 배경 잡음 고리 5~7초(1초 고리는 되풀이가 들렸음)
    // 단추 소리를 먼저 해독하고 끝나면 나머지: 27개를 한꺼번에 걸면 단추 파일도 맨 끝과 같이 끝나(빈 창 크롬 150~200 ms, 혼자면 4~13 ms) 첫 단추 소리가 0.25초 창을 놓쳤음
    Promise.resolve(this.load(FILES.click[0])).finally(() => { for (const n of new Set(Object.values(FILES).flat())) this.load(n); });
  }
  /** 파일 받기(ArrayBuffer 약속): mp3 → 안 되면 base64 json(아티팩트), 둘 다 안 되면 0.5 · 1초 쉬고 다시(모두 3번). 끝내 못 받으면 null */
  fetchRaw(n) {
    let p = this.raw.get(n); if (p) return p;
    p = (async () => {
      for (let i = 0; i < 3; i++) {
        if (i) await new Promise(r => setTimeout(r, 500 * i));
        for (const url of [`assets/sfx/${n}.mp3`, `assets/sfx/${n}.mp3.json`]) {     // 아티팩트는 .mp3 그대로 받음(혹시 못 받으면 base64 json)
          try { const r = await fetch(url); if (!r.ok) continue; return url.endsWith(".json") ? Uint8Array.from(atob((await r.json()).data), c => c.charCodeAt(0)).buffer : await r.arrayBuffer(); } catch { /* 다음 */ }
        }
      }
      return null;
    })();
    this.raw.set(n, p); return p;
  }
  /** 해독해서 buf에 넣음(ac: 해독할 컨텍스트 — AudioBuffer는 다른 컨텍스트에서도 씀. 받은 ArrayBuffer는 한 번 쓰면 비워짐). 실패하면 받은 것을 지우고 실패 수·시각을 적음 → play가 그 소리를 낼 때 5초 넘게 지났으면
   *  다시 받음(이름마다 두 번 더까지). start는 컨텍스트를 한 번만 만들어 다시 부르지 않음. 경고는 한 번만 */
  load(n, ac = this.ctx) {
    if (this.buf.get(n) || this.dec.has(n)) return this.dec.get(n); if (!this.buf.has(n)) this.buf.set(n, null);
    const p = (async () => {
      try { const ab = await this.fetchRaw(n); this.raw.delete(n); if (!ab) throw new Error("받기 실패"); const b = await new Promise((res, rej) => { const q = ac.decodeAudioData(ab, res, rej); q?.then?.(res, rej); }); this.buf.set(n, b); return b; }   // 콜백도 넘김: 옛 사파리(webkitAudioContext)는 약속을 돌려주지 않음
      catch (e) { const f = (this.fails ??= new Map()).get(n); this.fails.set(n, { k: (f?.k || 0) + 1, at: performance.now() }); if (!this.warned) { this.warned = true; try { console.warn(`효과음 파일을 못 불러왔어요(${n}: ${e?.message || e}) — 그 소리만 빠짐`); } catch { /* 무시 */ } } return null; }
      finally { this.dec.delete(n); }
    })();
    this.dec.set(n, p); return p;
  }
  /** 이 위치(월드 m)의 소리 크기 배율: 화면 중심에서 멀수록 작게, range(기본 30 m) 넘으면 0 */
  gainAt(pos, range = 30) {
    if (!pos || !this.listener) return 1; const t = this.listener.target, cam = this.listener.camera;
    const d = Math.hypot(pos.x - t.x, pos.z - t.z), zoom = Math.max(0.35, 1 - (cam.position.distanceTo(t) - 10) / 90);   // 멀리서 보면 전체를 조금 작게
    return d > range ? 0 : Math.max(0, 1 - d / range) * zoom;
  }
  alive() { if (!this.ctx || !this.on) return false; const st = this.ctx.state; return st === "running" || (st === "suspended" && performance.now() - this.bornAt < 500); }   // 소리를 낼 수 있는 상태(켜짐 · 막 만든 컨텍스트는 잠깐 suspended — 첫 손길의 소리도 내게)
  /** 낼 수 있나 + 최소 간격(낼 때만 시각을 적음 — 멀어서 안 나는 소리는 부르기 전에 걸러서 가까운 소리를 막지 않게). pri 1(배경 일)은 간격 × 배속 */
  ok(name, pri = 2) {
    if (!this.alive()) return false;
    const now = this.ctx.currentTime, g = (GAP[name] ?? 0.05) * (pri === 1 ? Math.max(1, +this.speedOf?.() || 1) : 1);
    if (now - (this.last.get(name) ?? -9) < g) return false; this.last.set(name, now); return true;
  }
  /** 목소리 하나(호출 하나)를 엶: 상한을 넘으면 낮은 우선순위부터 끄고, 끌 것이 없으면 null(안 냄). 돌려줌: 이 소리가 이어질 gain */
  voice(pri, t0, dur, bus = "sfx") {
    const now = this.ctx.currentTime, V = this.voices;
    for (let i = V.length - 1; i >= 0; i--) if (V[i].end <= now) V.splice(i, 1);
    const k = juVoicePick(V, JU_VOICE_CAP, pri); if (k === -1) return null;
    if (k >= 0) { const g = V[k].g.gain; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + 0.03); V.splice(k, 1); }
    const g = this.ctx.createGain(); g.connect(this.bus[bus] || this.bus.sfx); V.push({ end: t0 + dur + 0.06, pri, t0, g }); return g;
  }
  /** 소리 하나: 파일 소리(FILES) 또는 합성 소리(JU_SYNTH). vol 0~1, rate(높낮이·빠르기). 되풀이 소리는 높낮이 ±rateVar·크기 ±volVar로 흔듦. delay 초 뒤에 */
  play(name, { pos = null, vol = 1, rate = 1, volVar = 0.1, rateVar = 0.08, delay = 0, bus = null, pri = null, f = null } = {}) {
    if (!this.ctx) return; const P = pri ?? JU_SFX_PRI[name] ?? 2;
    const k = this.gainAt(pos, JU_SFX_RANGE[name] ?? 30) * vol * (JU_SFX_VOL[name] ?? 1) * (1 - volVar + Math.random() * 2 * volVar); if (k < 0.02) return;
    if (!this.ok(name, P)) return;
    const r = rate * (1 - rateVar + Math.random() * 2 * rateVar), t = this.ctx.currentTime + Math.max(0, delay);
    const syn = JU_SYNTH[name];
    if (syn) { const out = this.voice(P, t, syn.dur, bus || "sfx"); if (out) syn.make(this, t, k, r, out, f); return; }
    const names = FILES[name], file = names && names[Math.floor(Math.random() * names.length)], b = file && this.buf.get(file);
    if (b) { this.playFile(b, file, P, t, k, r, bus); return; }
    const wait = file && this.dec.get(file);
    if (!wait) { const f = file && this.fails?.get(file); if (f && f.k < 3 && performance.now() - f.at > 5000) this.load(file); return; }   // 받기·해독에 실패한 파일: 다음에 낼 때 다시(이번 소리는 빠짐)
    // 첫 손길: 미리 받은 파일을 아직 해독하는 중 — 0.25초 안에 끝나면 그때 냄
    const t0 = performance.now(); wait.then(b2 => { if (b2 && performance.now() - t0 < 250) this.playFile(b2, file, P, this.ctx.currentTime + Math.max(0, delay), k, r, bus); });
  }
  playFile(b, file, P, t, k, r, bus) {
    const out = this.voice(P, t, b.duration / r, bus || "sfx"); if (!out) return null;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = b; src.playbackRate.value = r;
    g.gain.value = k * juFileGain(file); src.connect(g).connect(out); src.start(t); return out;
  }
  /** 발소리 하나(규칙: audio/steps.js). surf: 바닥 재질, pos: 월드 m(null = 바로 앞 — 방 안), followed: 따라가는 갈매미(멀리 봐도 들리고 간격·초당 상한을 받지 않음),
   *  vol·rate: 더 곱함(쿵 착지), pri: 동시 소리 우선순위(기본 0 = 가장 낮음), night: 조금 작게. 돌려줌: 냈으면 true. 거른 까닭은 stepStat에 셈 */
  step(surf, pos = null, { followed = false, vol = 1, rate = 1, pri = 0, night = false } = {}) {
    const S = this.stepStat ??= { calls: 0, quiet: 0, gap: 0, rate: 0, cap: 0, voice: 0, played: 0 }; S.calls++;
    if (!this.alive()) return false;
    const L = this.listener, t = L?.target, R = STEP_RULE, look = STEP_LOOK[surf] || STEP_LOOK.grass;
    const len = pos && L ? L.camera.position.distanceTo(t) : R.near, d = pos && t ? Math.hypot(pos.x - t.x, pos.z - t.z) : 0;
    const g = stepGain({ d, len, followed: followed || !pos, night }) * vol * look.vol * (0.9 + Math.random() * 0.2); if (!g) { S.quiet++; return false; }
    const now = this.ctx.currentTime;
    if (!followed) {                                                                // 둘레 갈매미·방 안 갈매미: 발소리끼리 0.1초 · 초당 3개까지(20마리가 걸어도 다다닥 하지 않게. 방 안 6마리가 초당 5.2개 · 1초에 14개 나던 것)
      if (now - (this.stepAt ?? -9) < R.gap) { S.gap++; return false; }
      this.stepTok = Math.min(R.rate, (this.stepTok ?? R.rate) + (now - (this.stepTokAt ?? now)) * R.rate); this.stepTokAt = now;
      if (this.stepTok < 1) { S.rate++; return false; }
    }
    const live = this.steps = (this.steps || []).filter(v => v.end > now), k = stepPick(live, JU_STEP_CAP, g);   // 동시 발소리 2~3개: 꽉 차면 가장 작은(먼) 것을 끄고 큰(가까운) 것을 냄
    if (k === -1) { S.cap++; return false; }
    const names = FILES["step_" + surf] || FILES.step_grass, last = (this.stepFile ??= {})[surf];
    let i = Math.floor(Math.random() * names.length); if (names.length > 1 && i === last) i = (i + 1) % names.length;   // 같은 파일을 두 번 잇지 않게
    const file = names[i], b = this.buf.get(file); if (!b) { S.nobuf = (S.nobuf || 0) + 1; return false; }   // 아직 해독 전(첫 손길 직후) — 이번 한 발만 빠짐
    const r = rate * look.rate * (0.94 + Math.random() * 0.12);                      // 높낮이 ±6%
    const out = this.playFile(b, file, pri, now, g * R.base, r, "sfx"); if (!out) { S.voice++; return false; }
    if (k >= 0) { const o = live[k].out.gain; o.cancelScheduledValues(now); o.setValueAtTime(o.value, now); o.linearRampToValueAtTime(0, now + 0.03); live.splice(k, 1); }
    live.push({ g, t0: now, end: now + b.duration / r, out }); this.stepFile[surf] = i; if (!followed) { this.stepAt = now; this.stepTok -= 1; }
    S.played++; this.stepLog?.push({ surf, file, g, k: g * R.base, followed, d: +d.toFixed(2), len: +len.toFixed(1) });
    return true;
  }
  /** 공용 「안 돼요」: 작은 bonk(ui 버스) — 못 짓는 자리·못 놓는 가구·업그레이드·당번 실패. 효과 설정과 상관없이 남(소리 끔·크기만 따름) */
  no() { this.play("no", { vol: 0.5, bus: "ui", rateVar: 0.03, volVar: 0 }); }
  // ---- 합성 소리
  env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  tone(freq, t, dur, peak, type = "sine", out = null) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.value = freq; this.env(g, t, 0.01, peak, dur); o.connect(g).connect(out || this.bus.ui); o.start(t); o.stop(t + dur + 0.05); }
  /** 높낮이가 미끄러지는 음(f0 → f1, 지수) */
  sweep(f0, f1, t, dur, peak, type = "sine", out = null, a = 0.005) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); this.env(g, t, a, peak, dur); o.connect(g).connect(out || this.bus.sfx); o.start(t); o.stop(t + dur + 0.05); }
  noiseBurst(t, dur, peak, f0, f1, q = 1, out = null, type = "bandpass") { const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); this.env(g, t, 0.01, peak, dur); s.connect(f).connect(g).connect(out || this.bus.sfx); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05); }
  splash(pos, vol = 1) { if (!this.ctx) return; const k = this.gainAt(pos) * vol; if (k < 0.02 || !this.ok("splash", 1)) return; const t = this.ctx.currentTime, out = this.voice(1, t, 0.4); if (!out) return; this.noiseBurst(t, 0.35, 0.5 * k, 2400, 500, 0.8, out); this.noiseBurst(t + 0.05, 0.25, 0.25 * k, 900, 300, 1.2, out); }
  /** 종소리: 음마다 겹 두 개. family: bell(보상) · glass(반짝) · wood(톡·쓰다듬기) · soft(배경). cents: 한 번에 ±만큼 높낮이를 흔듦. 최소 간격 키는 음 전부(첫 음만 보면 다른 종이 막혔음). 돌려줌: 실제로 냈으면 true */
  chime(notes = [784, 988, 1175], gap = 0.09, vol = 0.22, { family = "bell", cents = 0, bus = "ui", delay = 0, pri = 3 } = {}) {
    if (!this.ok("chime" + notes.join())) return false; const t = this.ctx.currentTime + delay, d = 2 ** ((cents ? (Math.random() * 2 - 1) * cents : 0) / 1200);
    const F = JU_CHIME[family] || JU_CHIME.bell, out = this.voice(pri, t, gap * notes.length + F.dur, bus); if (!out) return false; if (pri >= 3) vol *= JU_REWARD_GAIN;
    notes.forEach((f, i) => { const at = t + i * gap, ff = f * d; this.tone(ff, at, F.dur, vol * F.a, F.t1, out); this.tone(ff * F.h, at, F.dur2, vol * F.b, F.t2, out); });
    return true;
  }
  /** 에취(합성): 짧게 들이쉬는 소리 + 터지는 숨. pos가 멀면 작게 */
  sneeze(pos, vol = 1) { if (!this.ctx) return; const k = this.gainAt(pos) * vol; if (k < 0.02 || !this.ok("sneeze", 1)) return; const t = this.ctx.currentTime, out = this.voice(1, t, 0.6, "sfx"); if (!out) return;
    this.noiseBurst(t, 0.18, 0.08 * k, 900, 1800, 1.5, out); this.noiseBurst(t + 0.24, 0.32, 0.45 * k, 4200, 1100, 1.1, out); this.tone(520, t + 0.24, 0.12, 0.05 * k, "triangle", out); }
  /** 🐣 갈매미 목소리 「매앰」(합성, 이야기의 「아기 새들이 매미처럼 '매앰' 하고 운다」): 말풍선이 새로 뜰 때(render/life.js onSay). 생각(💭)·잠(zZ)·말없음(…)·입질(❗)은 소리 없음.
   *  몸이 클수록 낮게(자이언트) · 작을수록 높게(미니), 갈매미마다 목소리 높이가 조금씩 다름(번호로 정함 — 월드 난수는 안 씀). 짧은 말(그림 하나·두 글자)은 「맴」 한 번 */
  gullVoice(u, text, pos = null) {
    if (!this.ctx || !u || text == null) return; const t = String(text).trim(); if (!t) return;
    if (t.startsWith("💭") || /^(…|\.{2,}|z+Z|Z+z|zZ)/i.test(t) || t === "❗") return;
    const s = Math.max(0.25, u.scale || 1), id = String(u.unitId ?? ""); let hsh = 7; for (const ch of id) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
    const rate = Math.min(1.45, Math.max(0.7, 1 / Math.sqrt(s))) * (0.93 + (hsh % 15) / 100);
    this.play([...t].length <= 2 ? "maem1" : "maem", { pos, vol: 0.8, rate, rateVar: 0.04, volVar: 0.08 });
  }
  fanfare() { this.chime([523, 659, 784, 1047], 0.12, 0.25); }
  /** 소환 종. defer(이름) → true면 지금은 안 냄(render/juice.js: 플레이어가 누른 소환은 알이 깨지는 순간에 force로 냄) */
  summon(force = false) { if (!force && this.defer?.("summon")) return; this.chime([659, 880, 1319], 0.07, 0.2); }
  thunder(vol = 1) { if (!this.ok("thunder")) return; const t = this.ctx.currentTime + 0.15 + Math.random() * 0.4, out = this.voice(0, t, 1.9, "amb"); if (!out) return; this.noiseBurst(t, 1.8, 0.6 * vol, 180, 40, 0.6, out); this.noiseBurst(t, 0.25, 0.4 * vol, 900, 200, 0.7, out); }
  // ---- 날씨 배경음(빗소리·바람): 끊기지 않는 잡음(5~7초 고리)을 날씨에 맞춰 키우고 줄임(amb 버스)
  ambience(kind, dt) {
    if (!this.ctx || this.ctx.state !== "running") return;
    if (!this.amb) { const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.ambNoise || this.noise; s.loop = true; f.type = "lowpass"; f.frequency.value = 1200; g.gain.value = 0; s.connect(f).connect(g).connect(this.bus.amb); s.start(); this.amb = { f, g }; }
    const want = kind === "storm" ? 0.16 : kind === "rain" ? 0.09 : kind === "snow" ? 0.025 : 0.03, cut = kind === "storm" || kind === "rain" ? 2600 : 600;   // 맑은 날은 아주 작은 파도·바람
    const g = this.amb.g.gain; g.value += (want - g.value) * Math.min(1, dt * 0.8); this.amb.f.frequency.value += (cut - this.amb.f.frequency.value) * Math.min(1, dt);
  }
}

// 종소리 가족: [겹1 파형·크기·길이, 겹2 배음·파형·크기·길이]
const JU_CHIME = {
  bell:  { t1: "sine", a: 1, dur: 0.5, h: 2, t2: "triangle", b: 0.25, dur2: 0.3 },
  glass: { t1: "triangle", a: 0.9, dur: 0.25, h: 3, t2: "sine", b: 0.3, dur2: 0.2 },
  wood:  { t1: "sine", a: 1.35, dur: 0.18, h: 4, t2: "sine", b: 0.27, dur2: 0.06 },
  soft:  { t1: "sine", a: 0.8, dur: 0.5, h: 1.5, t2: "sine", b: 0.08, dur2: 0.3 },
};
// 합성 소리(play 이름으로 부름): make(sfx, 시각, 크기 k, 배율 r, 나갈 gain, f)
//  크기(크기 막대 0.7, 1초 예열 뒤 50 ms 최대 RMS dB, full / 폰 = 400 Hz 고역 통과 2단): thud(놓기 .8) −15.0 / −18.5 · thud(착지) −13.7 / −17.2 · pop −20.1 / −18.0 ·
//  whoop −22.3 / −22.2 · bonk −20.0 / −21.1 · tick −22.5 / −21.8 · plink −22.6 / −21.8. 손 동작 줄(−14~−18)·보상 종(−16~−20)과 같은 높이.
//  예전 주석의 「종소리 −28~−33 dB」는 리미터가 막 켜진 0.2초 안에서 잰 잘못된 값이었음
//  thud는 저음(150 → 52 Hz)만으로는 폰 스피커에서 안 들려서 중음 노크(380 → 170 Hz 삼각파)와 닿는 소리(잡음 1.1 kHz → 260 Hz)를 겹침
const JU_SYNTH = {
  pop:     { dur: 0.09, make: (s, t, k, r, o) => { s.sweep(1000 * r, 320 * r, t, 0.07, 0.63 * k, "sine", o); s.noiseBurst(t, 0.02, 0.28 * k, 2200, 2600, 1.2, o); } },
  thud:    { dur: 0.16, make: (s, t, k, r, o) => { s.sweep(150 * r, 52 * r, t, 0.15, 0.7 * k, "sine", o, 0.004); s.sweep(380 * r, 170 * r, t, 0.09, 1.05 * k, "triangle", o, 0.003); s.noiseBurst(t, 0.06, 1.12 * k, 1100 * r, 260 * r, 0.9, o); } },
  whoop:   { dur: 0.12, make: (s, t, k, r, o) => s.sweep(300 * r, 760 * r, t, 0.12, 0.45 * k, "triangle", o, 0.02) },
  plink:   { dur: 0.1, make: (s, t, k, r, o, f) => { const F = (f || 1319) * r; s.tone(F, t, 0.09, 0.53 * k, "triangle", o); s.tone(2 * F, t, 0.05, 0.17 * k, "sine", o); } },
  twinkle: { dur: 0.3, make: (s, t, k, r, o) => { [1319, 1568, 1760].forEach((f, i) => s.tone(f * r, t + i * 0.045, 0.18, 0.21 * k, "triangle", o)); } },
  bonk:    { dur: 0.12, make: (s, t, k, r, o) => { s.sweep(430 * r, 260 * r, t, 0.1, 0.42 * k, "triangle", o); s.sweep(220 * r, 150 * r, t, 0.11, 0.35 * k, "sine", o); } },
  crumble: { dur: 0.4, make: (s, t, k, r, o) => { s.noiseBurst(t, 0.38, 0.3 * k, 700, 120, 0.8, o, "lowpass"); for (const at of [0.06, 0.14, 0.23]) s.sweep(110 * r, 50 * r, t + at, 0.1, 0.12 * k, "sine", o); } },
  whoosh:  { dur: 0.19, make: (s, t, k, r, o) => s.noiseBurst(t, 0.18, 1.68 * k, 500 * r, 1800 * r, 1, o) },
  tick:    { dur: 0.04, make: (s, t, k, r, o, f) => s.tone((f || 1568) * r, t, 0.035, 0.84 * k, "triangle", o) },
};
// 🐣 「매앰」: 톱니파 → 입 다문 「ㅁ」(낮은 거름)에서 「애」(거름을 열고 두 모음 봉우리 950·2100 Hz를 키움)로, 끝에 다시 「ㅁ」.
//  높낮이는 살짝 올라갔다 내려오고, 중간부터 떨림(8 Hz). 「매앰」은 가운데서 한 번 숨을 고름(두 마디), 「맴」은 짧게 한 마디
function juMaem(s, t, k, r, o, len, two) {
  const c = s.ctx, f0 = 540 * r, end = t + len, osc = c.createOscillator(), vib = c.createOscillator(), vg = c.createGain(), lp = c.createBiquadFilter(), p1 = c.createBiquadFilter(), p2 = c.createBiquadFilter(), g = c.createGain();
  osc.type = "sawtooth"; osc.frequency.setValueAtTime(f0 * 0.9, t); osc.frequency.exponentialRampToValueAtTime(f0 * 1.16, t + len * 0.4); osc.frequency.exponentialRampToValueAtTime(f0 * 0.98, end);
  vib.frequency.value = 8; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f0 * 0.03, t + len * 0.55); vib.connect(vg).connect(osc.frequency);
  lp.type = "lowpass"; lp.Q.value = 0.7; lp.frequency.setValueAtTime(420 * r, t); lp.frequency.exponentialRampToValueAtTime(3400 * r, t + 0.06); lp.frequency.setValueAtTime(3400 * r, end - len * 0.3); lp.frequency.exponentialRampToValueAtTime(520 * r, end);
  p1.type = "peaking"; p1.frequency.value = 950 * r; p1.Q.value = 2.5; p1.gain.value = 9; p2.type = "peaking"; p2.frequency.value = 2100 * r; p2.Q.value = 3; p2.gain.value = 6;
  const peak = 0.42 * k; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.025);
  if (two) { g.gain.linearRampToValueAtTime(peak * 0.55, t + len * 0.42); g.gain.linearRampToValueAtTime(peak, t + len * 0.56); }
  g.gain.setValueAtTime(peak * 0.95, end - len * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(lp).connect(p1).connect(p2).connect(g).connect(o); osc.start(t); vib.start(t); osc.stop(end + 0.05); vib.stop(end + 0.05);
}
JU_SYNTH.maem = { dur: 0.4, make: (s, t, k, r, o) => juMaem(s, t, k, r, o, 0.38, true) };
JU_SYNTH.maem1 = { dur: 0.24, make: (s, t, k, r, o) => juMaem(s, t, k, r, o, 0.22, false) };
JU_SYNTH.fwPop = JU_SYNTH.thud;   // 🎆 불꽃 펑(이름만 다름: 최소 간격 0.6초 · 배경 우선순위 · 부두 자리)
JU_SYNTH.no = JU_SYNTH.bonk;      // 공용 「안 돼요」(sfx.no)
