// 효과음: Kenney "RPG sounds"(CC0, assets/sfx/, mp3로 바꿈) + 그 묶음에 없는 소리(물, 종소리, 천둥, 바람, 주스 소리)는 Web Audio로 합성.
// 첫 손가락·클릭 뒤에 소리를 켬(브라우저 규칙). 화면 중심에서 먼 곳의 소리는 작게, 30 m 넘게 멀면 안 냄.
// 같은 소리를 너무 자주 내지 않게(소리마다 최소 간격). 설정: 켜기/끄기 · 크기(이 브라우저에 저장).
// 연결: 소리 하나(호출 하나)마다 목소리 gain → 버스(ui · sfx) → 리미터 → master → 스피커. 날씨 배경음(amb)은 리미터를 거치지 않고 master로(클릭마다 빗소리가 꿀렁이지 않게).
// 동시 소리 상한(폰 14 · PC 24)은 호출 단위로 셈: 넘치면 우선순위가 낮은 것(발소리 < 배경 < 손 < 보상)부터, 같으면 오래된 것부터 0.03초에 걸쳐 끔.
const FILES = {
  chop: ["chop"], mine: ["metalPot1", "metalPot2"], hammer: ["metalPot3", "metalClick"], coins: ["handleCoins", "handleCoins2"],
  place: ["bookPlace1"], done: ["doorOpen_1"], doorIn: ["doorOpen_2"], doorOut: ["doorClose_2"], click: ["bookFlip1"], undo: ["bookFlip2"],
  phoneOpen: ["bookOpen"], phoneClose: ["bookClose"], paint: ["cloth1", "cloth2", "cloth3"], dig: ["dropLeather"], furniture: ["bookPlace2", "bookPlace3"],
  bag: ["handleSmallLeather"], step: ["footstep00", "footstep01", "footstep02", "footstep03"], creak: ["creak1"], latch: ["metalLatch"],
};
// 소리마다 최소 간격(초). 발소리는 0.2초(새 쿵·톡 소리가 설 자리를 남김)
const GAP = { step: 0.2, chop: 0.08, mine: 0.08, hammer: 0.08, paint: 0.09, coins: 0.15, click: 0.04,
  thud: 0.05, pop: 0.04, whoop: 0.06, plink: 0.025, twinkle: 0.08, bonk: 0.08, crumble: 0.15, whoosh: 0.08, tick: 0.03 };
const JU_SFX_RANGE = { step: 12 }, JU_SFX_VOL = { step: 0.64 };   // 발소리: 화면 중심 12 m 안만, 크기 .22 → .14
// 우선순위: 0 발소리·배경음 · 1 배경(갈매미 혼자 하는 일) · 2 손(단추·놓기·쿵) · 3 보상(종소리)
const JU_SFX_PRI = { step: 0, chop: 1, mine: 1, hammer: 1, creak: 1, splash: 1, thunder: 0 };
const JU_VOICE_CAP = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches ? 14 : 24;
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
    this.on = s?.on ?? true; this.volume = s?.volume ?? 0.7; this.buf = new Map(); this.last = new Map(); this.listener = null; this.voices = [];
    const unlock = () => { this.start(); removeEventListener("pointerdown", unlock, true); removeEventListener("keydown", unlock, true); };
    addEventListener("pointerdown", unlock, true); addEventListener("keydown", unlock, true);
  }
  save() { try { localStorage.setItem(SFX_KEY, JSON.stringify({ on: this.on, volume: this.volume })); } catch { /* 무시 */ } }
  setOn(on) { this.on = on; this.save(); if (this.master) this.master.gain.value = on ? this.volume : 0; }
  setVolume(v) { this.volume = v; this.save(); if (this.master) this.master.gain.value = this.on ? v : 0; }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC(); this.master = c.createGain(); this.master.gain.value = this.on ? this.volume : 0; this.master.connect(c.destination);
    const lim = this.limiter = c.createDynamicsCompressor();                       // 겹친 소리가 터지지 않게(−4 dB부터 8:1). −10 dB면 브라우저가 붙이는 보정 이득(약 +5 dB)으로 작은 종소리는 커지고 큰 파일 소리는 눌려 효과 끄기의 소리 균형이 예전과 달라졌음
    lim.threshold.value = -4; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.2; lim.connect(this.master);
    this.bus = { ui: c.createGain(), sfx: c.createGain(), amb: c.createGain() };
    this.bus.ui.connect(lim); this.bus.sfx.connect(lim); this.bus.amb.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const names of Object.values(FILES)) for (const n of names) this.load(n);
  }
  async load(n) {
    if (this.buf.has(n)) return; this.buf.set(n, null);
    for (const url of [`assets/sfx/${n}.mp3`, `assets/sfx/${n}.mp3.json`]) {     // 아티팩트는 .mp3 그대로 받음(혹시 못 받으면 base64 json)
      try { const r = await fetch(url); if (!r.ok) continue; let ab = url.endsWith(".json") ? Uint8Array.from(atob((await r.json()).data), c => c.charCodeAt(0)).buffer : await r.arrayBuffer();
        this.buf.set(n, await this.ctx.decodeAudioData(ab)); return; } catch { /* 다음 */ }
    }
  }
  /** 이 위치(월드 m)의 소리 크기 배율: 화면 중심에서 멀수록 작게, range(기본 30 m) 넘으면 0 */
  gainAt(pos, range = 30) {
    if (!pos || !this.listener) return 1; const t = this.listener.target, cam = this.listener.camera;
    const d = Math.hypot(pos.x - t.x, pos.z - t.z), zoom = Math.max(0.35, 1 - (cam.position.distanceTo(t) - 10) / 90);   // 멀리서 보면 전체를 조금 작게
    return d > range ? 0 : Math.max(0, 1 - d / range) * zoom;
  }
  ok(name) { if (!this.ctx || !this.on || this.ctx.state !== "running") return false; const now = this.ctx.currentTime, g = GAP[name] ?? 0.05; if (now - (this.last.get(name) ?? -9) < g) return false; this.last.set(name, now); return true; }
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
    if (!this.ok(name)) return; const k = this.gainAt(pos, JU_SFX_RANGE[name] ?? 30) * vol * (JU_SFX_VOL[name] ?? 1) * (1 - volVar + Math.random() * 2 * volVar); if (k < 0.02) return;
    const r = rate * (1 - rateVar + Math.random() * 2 * rateVar), t = this.ctx.currentTime + Math.max(0, delay), P = pri ?? JU_SFX_PRI[name] ?? 2;
    const syn = JU_SYNTH[name];
    if (syn) { const out = this.voice(P, t, syn.dur, bus || "sfx"); if (out) syn.make(this, t, k, r, out, f); return; }
    const names = FILES[name], b = names && this.buf.get(names[Math.floor(Math.random() * names.length)]); if (!b) return;
    const out = this.voice(P, t, b.duration / r, bus || "sfx"); if (!out) return;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = b; src.playbackRate.value = r;
    g.gain.value = k; src.connect(g).connect(out); src.start(t);
  }
  // ---- 합성 소리
  env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  tone(freq, t, dur, peak, type = "sine", out = null) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.value = freq; this.env(g, t, 0.01, peak, dur); o.connect(g).connect(out || this.bus.ui); o.start(t); o.stop(t + dur + 0.05); }
  /** 높낮이가 미끄러지는 음(f0 → f1, 지수) */
  sweep(f0, f1, t, dur, peak, type = "sine", out = null, a = 0.005) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); this.env(g, t, a, peak, dur); o.connect(g).connect(out || this.bus.sfx); o.start(t); o.stop(t + dur + 0.05); }
  noiseBurst(t, dur, peak, f0, f1, q = 1, out = null, type = "bandpass") { const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); this.env(g, t, 0.01, peak, dur); s.connect(f).connect(g).connect(out || this.bus.sfx); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05); }
  splash(pos, vol = 1) { if (!this.ok("splash")) return; const k = this.gainAt(pos) * vol; if (k < 0.02) return; const t = this.ctx.currentTime, out = this.voice(1, t, 0.4); if (!out) return; this.noiseBurst(t, 0.35, 0.5 * k, 2400, 500, 0.8, out); this.noiseBurst(t + 0.05, 0.25, 0.25 * k, 900, 300, 1.2, out); }
  /** 종소리: 음마다 겹 두 개. family: bell(보상) · glass(반짝) · wood(톡·쓰다듬기) · soft(배경). cents: 한 번에 ±만큼 높낮이를 흔듦. 최소 간격 키는 음 전부(첫 음만 보면 다른 종이 막혔음) */
  chime(notes = [784, 988, 1175], gap = 0.09, vol = 0.22, { family = "bell", cents = 0, bus = "ui", delay = 0, pri = 3 } = {}) {
    if (!this.ok("chime" + notes.join())) return; const t = this.ctx.currentTime + delay, d = 2 ** ((cents ? (Math.random() * 2 - 1) * cents : 0) / 1200);
    const F = JU_CHIME[family] || JU_CHIME.bell, out = this.voice(pri, t, gap * notes.length + F.dur, bus); if (!out) return;
    notes.forEach((f, i) => { const at = t + i * gap, ff = f * d; this.tone(ff, at, F.dur, vol * F.a, F.t1, out); this.tone(ff * F.h, at, F.dur2, vol * F.b, F.t2, out); });
  }
  /** 에취(합성): 짧게 들이쉬는 소리 + 터지는 숨. pos가 멀면 작게 */
  sneeze(pos, vol = 1) { if (!this.ok("sneeze")) return; const k = this.gainAt(pos) * vol; if (k < 0.02) return; const t = this.ctx.currentTime, out = this.voice(1, t, 0.6, "sfx"); if (!out) return;
    this.noiseBurst(t, 0.18, 0.08 * k, 900, 1800, 1.5, out); this.noiseBurst(t + 0.24, 0.32, 0.45 * k, 4200, 1100, 1.1, out); this.tone(520, t + 0.24, 0.12, 0.05 * k, "triangle", out); }
  fanfare() { this.chime([523, 659, 784, 1047], 0.12, 0.25); }
  /** 소환 종. defer(이름) → true면 지금은 안 냄(render/juice.js: 플레이어가 누른 소환은 알이 깨지는 순간에 force로 냄) */
  summon(force = false) { if (!force && this.defer?.("summon")) return; this.chime([659, 880, 1319], 0.07, 0.2); }
  thunder(vol = 1) { if (!this.ok("thunder")) return; const t = this.ctx.currentTime + 0.15 + Math.random() * 0.4, out = this.voice(0, t, 1.9, "amb"); if (!out) return; this.noiseBurst(t, 1.8, 0.6 * vol, 180, 40, 0.6, out); this.noiseBurst(t, 0.25, 0.4 * vol, 900, 200, 0.7, out); }
  // ---- 날씨 배경음(빗소리·바람): 끊기지 않는 잡음을 날씨에 맞춰 키우고 줄임(amb 버스: 리미터 밖)
  ambience(kind, dt) {
    if (!this.ctx || this.ctx.state !== "running") return;
    if (!this.amb) { const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); s.buffer = this.noise; s.loop = true; f.type = "lowpass"; f.frequency.value = 1200; g.gain.value = 0; s.connect(f).connect(g).connect(this.bus.amb); s.start(); this.amb = { f, g }; }
    const want = kind === "storm" ? 0.16 : kind === "rain" ? 0.09 : kind === "snow" ? 0.025 : 0.012, cut = kind === "storm" || kind === "rain" ? 2600 : 600;   // 맑은 날은 아주 작은 파도·바람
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
//  크기는 파일 소리(place·click −14~−21 dB)보다 작고 종소리(−28~−33 dB)와 같은 줄에 맞춤(폰 스피커 흉내 = 400 Hz 고역 통과로 잰 50 ms RMS).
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
