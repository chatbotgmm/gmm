// 📸 끼룩(갈매미들의 사진 SNS). 순수 규칙만(DOM·three.js·소리 없음). 그림은 render/gullPhotos.js가 「사진 쪽지」대로 다시 찍음.
//  · 갈매미가 스스로 사진을 찍어 올림: 지내다가 가끔(실제 시간 KR_SNAP_MIN~MAX마다 마을에서 한 장) + 월드가 낸 큰일(귀한 물고기, 변신, 친구, 무지개 …)
//  · 사진은 그림 파일로 저장하지 않음: 모습·자세·도구·배경 건물·땅·때·날씨·씨앗만 적은 쪽지(ph)를 저장 → 저장 크기가 작고 계정 올리기에도 가벼움
//  · 프로필 사진: 갈매미마다 세 장(가까이, 점프, 배경까지)을 찍고 성향대로 하나를 고름. 모습이 바뀌면 다시, 마을 KR_PROF_DAYS일마다 가끔 바꿈
//  · 좋아요와 댓글: 친구(사이 단계 1 이상)가 먼저, 실제 시간으로 조금씩 늦게 달림. 플레이어 ♥는 보기만(게임 값은 안 바뀜)
//  · 상한: 글 KR_CAP개(넘치면 오래된 것부터) · 한 갈매미가 실제 한 시간에 KR_GULL_HOUR장. 마을의 난수(world.rnd)는 쓰지 않음(rnd를 따로 받음)
//  · 플레이어 글: 가운뎃점과 괄호를 쓰지 않음. 짧고 쉬운 말
import { BUILDINGS, CLOTHES, JOBS } from "../data/catalog.js";
import { affinity, friendStage } from "../units/mind.js";
import { josa } from "../util.js";
import { formOf } from "./evolve.js";
import { newsDay } from "./news.js";

const KR_CAP = 60;                                 // 글 60개까지
const KR_GULL_HOUR = 3, KR_SNAP_HOUR = 2, KR_HOUR_MS = 3_600_000;    // 한 갈매미가 실제 한 시간에 3장까지. 일상 사진은 그중 2장까지(큰일 사진 자리를 늘 1장 남김)
const KR_FIRST_MS = 40_000;                        // 켠 뒤 첫 일상 사진까지(실제 시간)
const KR_SNAP_MIN = 150_000, KR_SNAP_MAX = 330_000;   // 일상 사진 간격(마을 전체, 실제 2분 반~5분 반)
const KR_PROF_GAP = 20_000, KR_PROF_NEW_GAP = 3_000;   // 프로필 다시 찍기는 20초에 한 마리씩 · 아직 프로필이 없는 갈매미는 3초에 한 마리씩(자는 중이어도)
const KR_PROF_DAYS = 3, KR_PROF_RETAKE = 0.3;      // 마을 3일이 지나면 하루에 한 번 30%로 새 프로필
const KR_LIKE_MAX = 6;                             // 친구 좋아요 6개까지(+ 친구 아닌 갈매미 0~2)
const KR_LIKE_MIN_MS = 15_000, KR_LIKE_MAX_MS = 240_000;   // 좋아요가 달리는 때: 15초~4분 뒤
const KR_CM_CHANCE = 0.45;                         // 가장 친한 친구가 댓글을 달 확률
const KR_PEND_MAX = 200;

const KR_SHOTS = ["full", "wide", "face", "duo", "jump", "self"];
const KR_GROUNDS = ["grass", "sand", "water", "dirt", "snow", "floor"];
const KR_PROPS = ["tree", "rock", "sprout", "flower", "fish", "cup", "food", "shell", "dock", "bench"];
const KR_TODS = ["dawn", "day", "dusk", "night"];
const KR_POSES = ["Idle", "Walk", "Run", "Jump", "Chop", "Mine", "Build", "FishCast", "FishWait", "FishReel", "Swim", "Sit", "Hoe", "Pave"];
const KR_TOOLS = ["rod", "axe", "pickaxe", "hammer", "hoe", "can"];
const KR_WX = { clear: "맑음", cloudy: "흐림", rain: "비", storm: "폭풍", snow: "눈" };
/** 배경으로 안 쓰는 건물(작은 소품·길) */
const KR_NO_BACK = new Set(["stairs", "bridge", "woodFence", "hedge", "streetlamp", "lanternPost", "signpost", "crate", "crateBottles", "barrel", "field", "seasonDeco", "bunting", "festLantern", "mushrooms", "woodpile"]);

const krPick = (list, rnd = Math.random) => list[Math.floor(rnd() * list.length) % list.length];
const krTod = (hour, night) => (night ? "night" : !Number.isFinite(hour) ? "day" : hour < 9 ? "dawn" : hour >= 17 ? "dusk" : "day");
const krStr = (v, n = 80) => (typeof v === "string" ? v.slice(0, n) : "");

// ---- 상자(월드에 저장되는 값)
const krEmpty = () => ({ posts: [], prof: {}, seen: 0, next: 1, snapAt: 0, profAt: 0, hour: {} });
/** 사진 쪽지를 저장 모양으로 거름(모르는 값은 버림) */
function krPhOk(p) {
  if (!p || typeof p !== "object" || typeof p.f !== "string") return null;
  const o = { f: p.f.slice(0, 20), p: KR_POSES.includes(p.p) ? p.p : "Idle", sh: KR_SHOTS.includes(p.sh) ? p.sh : "full", g: KR_GROUNDS.includes(p.g) ? p.g : "grass",
    s: krStr(p.s, 10) || "spring", tod: KR_TODS.includes(p.tod) ? p.tod : "day", w: KR_WX[p.w] ? p.w : "clear", sd: Number.isFinite(p.sd) ? Math.floor(p.sd) % 1e9 : 1 };
  if (KR_TOOLS.includes(p.t)) o.t = p.t;
  if (typeof p.b === "string" && BUILDINGS[p.b]) o.b = p.b;
  if (Array.isArray(p.x)) { const x = p.x.filter(k => KR_PROPS.includes(k)).slice(0, 4); if (x.length) o.x = x; }
  if (p.sky === "rainbow" || p.sky === "meteor") o.sky = p.sky;
  if (p.fest) o.fest = 1;
  if (Array.isArray(p.wr)) { const wr = [...new Set(p.wr.filter(k => typeof k === "string" && CLOTHES[k]))].slice(0, 3); if (wr.length) o.wr = wr; }   // 입은 옷(목도리·외투)
  if (typeof p.fr === "string") o.fr = p.fr.slice(0, 20);
  if (typeof p.ui === "string" || typeof p.ui === "number") o.ui = String(p.ui).slice(0, 24);   // 찍힌 갈매미(찍는 동안 섬의 그 갈매미를 잠깐 숨김)
  if (typeof p.fi === "string" || typeof p.fi === "number") o.fi = String(p.fi).slice(0, 24);
  if (Array.isArray(p.at) && p.at.length === 4 && p.at.every(Number.isFinite)) o.at = p.at.map(v => Math.round(v * 100) / 100);   // 섬의 진짜 자리 [x, z, 높이, 보는 쪽]
  return o;
}
function krPostOk(p) {
  if (!p || !Number.isFinite(p.id) || !Number.isFinite(p.at) || typeof p.text !== "string") return null;
  const ph = krPhOk(p.ph); if (!ph) return null;
  const id = v => (typeof v === "string" || Number.isFinite(v) ? v : null);
  return { id: Math.floor(p.id), at: p.at, day: Number.isFinite(p.day) ? p.day : 1, u: id(p.u), n: krStr(p.n, 24), j: krStr(p.j, 8), kind: krStr(p.kind, 16) || "snap",
    text: p.text.slice(0, 120), tags: Array.isArray(p.tags) ? p.tags.filter(t => typeof t === "string").slice(0, 4).map(t => t.slice(0, 16)) : [], pl: krStr(p.pl, 24), ph,
    lk: Array.isArray(p.lk) ? p.lk.map(id).filter(v => v != null).slice(0, 20) : [], me: !!p.me,
    cm: Array.isArray(p.cm) ? p.cm.filter(c => c && typeof c.t === "string").slice(0, 4).map(c => ({ u: id(c.u), n: krStr(c.n, 24), t: c.t.slice(0, 60) })) : [],
    pend: Array.isArray(p.pend) ? p.pend.filter(q => q && Number.isFinite(q.at) && id(q.u) != null).slice(0, 12).map(q => (typeof q.t === "string" ? { u: q.u, at: q.at, t: q.t.slice(0, 60) } : { u: q.u, at: q.at })) : [] };
}
/** 저장에서 읽기: 모양이 맞는 것만, 상한 안으로. 예전 저장(없음) → 빈 상자 */
function kirukFromSave(s) {
  const b = krEmpty(); if (!s || typeof s !== "object") return b;
  b.posts = (Array.isArray(s.posts) ? s.posts : []).map(krPostOk).filter(Boolean).slice(-KR_CAP);
  for (const [k, v] of Object.entries(s.prof || {})) {
    const ph = krPhOk(v?.ph); if (!ph) continue;
    b.prof[k] = { v: Number.isFinite(v.v) ? v.v : 1, at: Number.isFinite(v.at) ? v.at : 0, day: Number.isFinite(v.day) ? v.day : 1, chk: Number.isFinite(v.chk) ? v.chk : 0, f: krStr(v.f, 20) || ph.f, ph,
      k: krStr(v.k, 12), why: krStr(v.why, 60), alts: (Array.isArray(v.alts) ? v.alts : []).map(a => ({ k: krStr(a?.k, 12), ph: krPhOk(a?.ph) })).filter(a => a.ph).slice(0, 2) };
  }
  b.seen = Number.isFinite(s.seen) ? s.seen : 0;
  b.next = Math.max(Number.isFinite(s.next) ? Math.floor(s.next) : 1, 1 + b.posts.reduce((m, p) => Math.max(m, p.id), 0));
  for (const [k, list] of Object.entries(s.hour || {})) if (Array.isArray(list)) { const ok = list.filter(Number.isFinite).slice(-KR_GULL_HOUR); if (ok.length) b.hour[k] = ok; }
  return b;
}
/** 저장 모양(타이머 값 snapAt·profAt은 저장 안 함: 켤 때마다 처음부터) */
const kirukToSave = b => (b ? { posts: b.posts, prof: b.prof, seen: b.seen, next: b.next, hour: b.hour } : undefined);

// ---- 갈매미 둘레 읽기
const krAlive = (w, id) => (w?.units || []).find(o => String(o.unitId) === String(id)) || null;
const krBusy = u => !u || u.state === "Held" || u.state === "Sleep" || u.state === "Faint" || !!u.evoFx || u.leaving;
/** 이 갈매미가 있는 곳의 건물(안이면 그 건물, 밖이면 가까운 건물 하나). { b, def } 또는 null */
function krPlaceOf(w, u, { want = null, max = 7 } = {}) {
  const bs = w?.buildings; if (!bs) return null;
  if (u?.insideBuildingId != null) { const b = bs.get(u.insideBuildingId); if (b && BUILDINGS[b.defId]) return { b, def: BUILDINGS[b.defId], inside: true }; }
  let best = null, bd = Infinity;
  for (const b of bs.values()) {
    const def = BUILDINGS[b.defId]; if (!def || KR_NO_BACK.has(b.defId) || (typeof w.isDone === "function" && !w.isDone(b))) continue;
    if (want && !want.includes(b.defId)) continue;
    const fp = def.footprint || { w: 1, d: 1 }, d = Math.hypot(b.x + fp.w / 2 - (u?.x ?? 0), b.z + fp.d / 2 - (u?.z ?? 0));
    if (d < bd && (want || d <= max)) { bd = d; best = { b, def }; }
  }
  return best;
}
/** 지금 마을의 때·날씨·계절을 쪽지에 */
function krSkyOf(w) {
  const o = { s: w?.season || "spring", tod: krTod(w?.hour, !!w?.isNight), w: KR_WX[w?.weather?.kind] ? w.weather.kind : "clear" };
  if (w?.sky?.kind === "rainbow" || w?.sky?.kind === "meteor") o.sky = w.sky.kind;
  if (w?.festival) o.fest = 1;
  return o;
}
const krGround = (w, g) => (g === "grass" && (w?.snow ?? 0) > 0.35 ? "snow" : g);
/** 사진 쪽지 하나 */
/** 사진 찍을 섬 자리 [x, z, 높이, 보는 쪽]: 건물(bAt) 앞이면 정문 칸에서 바깥으로 한 걸음(건물을 등지고 섬), 건물 안이면 그 건물 정문 앞, 밖이면 지금 선 자리·보는 쪽 */
function krSpot(w, u, bAt = null) {
  const b = bAt || (u?.insideBuildingId != null ? w?.buildings?.get?.(u.insideBuildingId) : null);
  if (b?.door && Array.isArray(b.cells) && b.cells.length) {
    const cx = b.cells.reduce((s, c) => s + c[0], 0) / b.cells.length + 0.5, cz = b.cells.reduce((s, c) => s + c[1], 0) / b.cells.length + 0.5;
    let dx = b.door.x + 0.5 - cx, dz = b.door.z + 0.5 - cz; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
    const x = b.door.x + 0.5 + dx * 0.9, z = b.door.z + 0.5 + dz * 0.9, y = w?.grid?.walkHeight?.(Math.floor(x), Math.floor(z)) ?? w?.grid?.walkHeight?.(b.door.x, b.door.z) ?? 0;
    return [x, z, y, Math.atan2(dx, dz)];
  }
  if (u && u.insideBuildingId == null && Number.isFinite(u.x) && Number.isFinite(u.z)) return [u.x, u.z, Number.isFinite(u.y) ? u.y : 0, Number.isFinite(u.heading) ? u.heading : 0];
  return null;
}
function krShot(w, u, extra = {}, rnd = Math.random, bAt = null) {
  const at = krSpot(w, u, bAt);
  const wr = Object.values(u?.wear || {}).filter(id => id && CLOTHES[id]);
  const ph = { f: formOf(u), p: "Idle", sh: "full", g: "grass", ...krSkyOf(w), sd: Math.floor(rnd() * 1e9), ...(wr.length ? { wr } : {}), ...(u?.unitId != null ? { ui: String(u.unitId) } : {}), ...(at ? { at } : {}), ...extra };
  ph.g = krGround(w, ph.g);
  return krPhOk(ph);
}

// ---- 일상 사진: 하는 일마다 자세·도구·땅·소품과 글
const KR_STATE = {
  Fish:    { w: 3, ph: { p: "FishWait", t: "rod", g: "water", x: ["dock"] }, back: ["dock", "pier"], tags: ["낚시", "바다"], say: ["낚시하는 중 🎣 오늘은 뭐가 잡힐까", "찌만 보고 있어. 조용히 해 줘", "바다 냄새 좋다 🌊"] },
  Swim:    { w: 3, ph: { p: "Swim", g: "water" }, tags: ["수영"], say: ["헤엄치기 딱 좋은 날 🌊", "물이 시원해!", "첨벙첨벙 🐦"] },
  Zoomies: { w: 3, ph: { p: "Run", sh: "wide" }, tags: ["달리기"], say: ["달린다아 💨", "신나서 못 멈춰", "뛰는 게 제일 좋아"] },
  Visit:   { w: 2.5, duo: true, tags: ["친구"], say: ["{f} 만났어 👋", "{f}랑 수다 떠는 중", "오늘의 친구 {f}"] },
  Greet:   { w: 2.5, duo: true, tags: ["인사"], say: ["{f}한테 인사했어 👋", "{f} 안녕!", "길에서 {f} 만났다"] },
  Sit:     { w: 2, ph: { p: "Sit", x: ["bench"] }, tags: ["쉬는중"], say: ["잠깐 쉬는 중 ☁️", "앉아서 멍하니", "바람 좋다"] },
  Farm:    { w: 2, ph: { p: "Hoe", t: "hoe", g: "dirt", x: ["sprout"] }, tags: ["텃밭"], say: ["밭 가꾸는 중 🌱", "쑥쑥 자라라", "흙 냄새 좋아"] },
  Water:   { w: 2, ph: { p: "Idle", t: "can", g: "dirt", x: ["sprout"] }, tags: ["텃밭"], say: ["물 주는 중 💧", "목마르지? 많이 마셔", "새싹이 올라왔어 🌱"] },
  Build:   { w: 2, ph: { p: "Build", t: "hammer" }, tags: ["건설"], say: ["집 짓는 중 🔨", "망치질 탕탕", "다 지으면 보러 와"] },
  Chop:    { w: 1.5, ph: { p: "Chop", t: "axe", x: ["tree", "tree"] }, tags: ["나무꾼"], say: ["나무 하는 중 🪓", "통나무 모으기", "땀 좀 흘렸어"] },
  Mine:    { w: 1.5, ph: { p: "Mine", t: "pickaxe", x: ["rock", "rock"] }, tags: ["돌캐기"], say: ["돌 캐는 중 ⛏️", "반짝이는 거 나와라", "광산 출근"] },
  Eat:     { w: 1.5, ph: { p: "Idle", x: ["food"] }, tags: ["밥"], say: ["밥 먹는 중 🍙", "오늘 밥 맛있다", "배부르다"] },
  Inside:  { w: 1.5, tags: [], say: ["{p} 왔어", "{p}서 쉬는 중", "{p}서 한 장 📸"] },
  Wander:  { w: 1, ph: { p: "Walk" }, tags: ["산책"], say: ["산책 중 🚶", "마을 구경", "오늘 날씨 {wx}"] },
  Idle:    { w: 1, tags: ["일상"], say: ["그냥 한 장 📸", "오늘 날씨 {wx}", "멍"] },
};
const KR_TIME_SAY = { night: ["밤 산책 🌙", "별이 보여 ✨", "밤에도 안 졸려"], dawn: ["아침 공기 상쾌해", "일찍 일어났다 🌅"], dusk: ["노을 예쁘다 🌇", "하루 끝"] };
const KR_WX_SAY = { rain: ["비 온다 ☔", "빗소리 좋아"], storm: ["바람 엄청 분다 🌪️"], snow: ["눈이다 ❄️", "발이 시려"] };
/** 성향마다 사진 버릇: 무게 곱, 잘 찍는 장면 */
const KR_DISP = {
  shiny: { w: 1.8, self: 0.5, tag: "셀카" }, timid: { w: 0.5, wide: 0.6, tag: "몰래한장" }, sea: { w: 1, likes: ["Fish", "Swim"] }, night: { w: 1, night: 2 },
  craft: { w: 1, likes: ["Build", "Chop", "Mine"] }, green: { w: 1, likes: ["Farm", "Water"] }, big: { w: 1, likes: ["Eat"] }, easy: { w: 1, likes: ["Sit"] },
};
/** 사진 찍을 마음(무게). 0이면 안 찍음 */
function krSnapWeight(u, w) {
  if (krBusy(u)) return 0;
  const st = u.state === "Inside" ? KR_STATE.Inside : KR_STATE[u.state]; if (!st) return 0;
  const d = KR_DISP[u.disp] || { w: 1 }; let k = st.w * (d.w ?? 1);
  if (d.likes?.includes(u.state)) k *= 2;
  if (d.night && w?.isNight) k *= d.night;
  return k;
}
const krFill = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");
/** 지금 하는 일로 일상 사진 한 장(글 + 쪽지). 못 찍으면 null */
function krSnapOf(w, u, rnd = Math.random) {
  const st = u.state === "Inside" ? KR_STATE.Inside : KR_STATE[u.state]; if (!st) return null;
  const d = KR_DISP[u.disp] || {}, ex = { ...(st.ph || {}) }, tags = [...st.tags];
  let pl = null, fr = null;
  if (st.duo) { const f = u.focus && (w.units || []).includes(u.focus) ? u.focus : null; if (f) fr = f; else return krSnapOf(w, { ...u, state: "Idle" }, rnd); }
  const place = krPlaceOf(w, u, st.back ? { want: st.back } : {});
  if (place && !(st.back && !place.def)) { ex.b = place.b.defId; pl = place.def.name; }
  if (u.state === "Inside" && !place?.inside) return null;
  if (u.state === "Inside") { ex.sh = "full"; tags.push(place.def.name.replace(/\s+/g, "")); if (place.def.id === "cafe") ex.x = ["cup"]; }
  if (fr) { ex.fr = formOf(fr); ex.fi = String(fr.unitId); ex.sh = "duo"; }
  else if (d.self && rnd() < d.self && !ex.sh) { ex.sh = "self"; tags.push(d.tag); }
  else if (d.wide && rnd() < d.wide) { ex.sh = "wide"; tags.push(d.tag); }
  const ph = krShot(w, u, ex, rnd);
  const tod = ph.tod, wx = ph.w;
  let pool = st.say;
  if (["Idle", "Wander"].includes(u.state) && KR_TIME_SAY[tod] && rnd() < 0.5) pool = KR_TIME_SAY[tod];
  if (KR_WX_SAY[wx] && rnd() < 0.4) pool = KR_WX_SAY[wx];
  if (ph.sky === "rainbow") pool = ["무지개 떴어! 🌈"]; else if (ph.sky === "meteor") pool = ["별똥별 쏟아진다 🌠"];
  const text = krFill(krPick(pool, rnd), { f: fr ? josa(fr.name, "이", "") : "", p: pl ? josa(pl, "에", "에") : "", wx: KR_WX[wx] });
  if (ph.sky) tags.push(ph.sky === "rainbow" ? "무지개" : "유성우");
  return { kind: fr ? "duo" : "snap", text: text.replace(/\{f\}/g, ""), tags: [...new Set(tags.filter(Boolean))].slice(0, 3), pl, ph, with: fr };
}

// ---- 큰일 사진: 월드 이벤트 → 글감(여기서는 고르기만, 올리기는 kirukPost)
const KR_EVENTS = ["fish", "fishRecord", "evolve", "friendship", "sky", "firstSnow", "festival", "cooked", "cocoa", "buyClothes", "beachcomb", "healed", "jobUp", "unitAdded"];
/** 밖에서 깨어 있는 아무 갈매미 하나(하늘 사진용) */
const krOutside = (w, rnd) => { const l = (w?.units || []).filter(u => !krBusy(u) && u.insideBuildingId == null); return l.length ? krPick(l, rnd) : null; };
/** 이벤트 하나 → [{ u, kind, text, tags, pl, ph, with? }] (없으면 빈 배열). chance는 rnd로 굴림 */
function kirukFor(ev, a, w, rnd = Math.random) {
  const one = (u, kind, text, tags, ex = {}, pl = null, extra = {}) => (u ? [{ u, kind, text, tags, pl, ph: krShot(w, u, ex, rnd), ...extra }] : []);
  const placeName = (u, want) => { const p = krPlaceOf(w, u, want ? { want } : {}); return p ? { b: p.b.defId, name: p.def.name } : null; };
  switch (ev) {
    case "fish": {
      if (!a?.u || !a.fish || a.fish.rarity === "common") return [];
      const cm = Number.isFinite(a.size) ? ` ${Math.round(a.size)}cm` : "";
      return one(a.u, "fish", krPick([`${a.fish.name} 잡았다!${cm} 🎣`, `오늘의 월척 ${a.fish.name}${cm}`, `세상에 ${josa(a.fish.name, "이", "가")} 걸렸어${cm}`], rnd), ["낚시", "월척"], { p: "FishReel", t: "rod", g: "water", x: ["dock", "fish"] });
    }
    case "fishRecord": {
      if (!a?.u || !a.fish || !a.up || a.fish.rarity !== "common") return [];
      const cm = Number.isFinite(a.size) ? `${Math.round(a.size)}cm` : "";
      return one(a.u, "fish", `${a.fish.name} 내 기록 새로 세웠어 ${cm} 🏅`.replace(/\s+/g, " ").trim(), ["낚시", "기록"], { p: "FishReel", t: "rod", g: "water", x: ["dock", "fish"] });
    }
    case "evolve": {
      if (!a?.u || a.stayed || a.from === a.to) return [];
      return one(a.u, "evolve", krPick([`짠! ${a.to} 모습이 됐어 ✨`, `새 모습 어때? ${a.to}!`, `${a.to} 모습으로 첫 사진 📸`], rnd), ["변신", "새모습"], { p: "Jump", sh: "jump" });
    }
    case "friendship": {
      if (!a?.a || !a?.b || !(a.stage >= 1)) return [];
      const two = a.stage >= 2, f = a.b;
      return one(a.a, "duo", two ? krPick([`${josa(f.name, "이랑", "랑")} 단짝 됐어 💞`, `내 단짝 ${f.name} 소개할게 💞`], rnd) : krPick([`${josa(f.name, "이랑", "랑")} 친구 됐어 🧡`, `새 친구 ${f.name}! 🧡`], rnd),
        [two ? "단짝" : "친구"], { sh: "duo", fr: formOf(f), fi: String(f.unitId) }, null, { with: f });
    }
    case "sky": {
      const k = a?.kind; if (k !== "rainbow" && k !== "meteor") return [];
      const u = krOutside(w, rnd);
      return one(u, "sky", k === "rainbow" ? krPick(["무지개 떴어! 🌈 다들 봐", "비 그치니까 무지개다 🌈"], rnd) : krPick(["별똥별이 쏟아져 🌠 소원 빌었어", "하늘에서 별이 떨어져 🌠"], rnd),
        [k === "rainbow" ? "무지개" : "유성우"], { sh: "wide", sky: k });
    }
    case "firstSnow": {
      const u = krOutside(w, rnd);
      return one(u, "sky", krPick(["첫눈이다! ❄️", "올해 첫눈 왔어 ❄️ 눈사람 만들자"], rnd), ["첫눈", "겨울"], { sh: "wide", w: "snow", g: "snow" });
    }
    case "festival": {
      const u = krOutside(w, rnd), name = a?.def?.name || "축제";
      return one(u, "fest", krPick([`${name} 시작! ${a?.def?.icon || "🎉"}`, `${name} 왔다 다들 모여 ${a?.def?.icon || "🎉"}`], rnd), ["축제"], { sh: "wide", fest: 1 });
    }
    case "cooked": {
      if (!a?.u || rnd() > 0.25) return [];
      const p = placeName(a.u);
      return one(a.u, "food", krPick(["직접 만든 요리 🍲", "오늘 요리 성공", "맛있게 됐다 냠"], rnd), ["요리"], { x: ["food"], ...(p ? { b: p.b } : {}) }, p?.name || null);
    }
    case "cocoa": {
      if (!a?.u || rnd() > 0.35) return [];
      const b = a.b && BUILDINGS[a.b.defId] ? a.b : null, nm = b ? BUILDINGS[b.defId].name : "카페";
      return one(a.u, "cafe", krPick([`${nm}에서 코코아 한 잔 ☕`, "따뜻한 코코아 최고 ☕", "코코아 마시면서 쉬는 중"], rnd), ["코코아", "카페"], { x: ["cup"], ...(b ? { b: b.defId } : {}) }, nm);
    }
    case "buyClothes": {
      if (!a?.u) return [];
      const c = CLOTHES[a.id]; if (!c) return [];
      const p = placeName(a.u, ["shop", "market"]);
      return one(a.u, "style", krPick([`새로 산 ${c.name} ${c.icon}`, `${c.name} 샀어! 따뜻하다 ${c.icon}`], rnd), ["새옷"], { wr: [...Object.values(a.u.wear || {}).filter(id => id && CLOTHES[id]), a.id], ...(p ? { b: p.b } : {}) }, p?.name || null);
    }
    case "beachcomb": {
      if (!a?.u || !a.first || !a.item) return [];
      return one(a.u, "find", `바닷가에서 ${a.item.name} 주웠어 ${a.item.icon || "🐚"}`, ["바닷가", "보물"], { g: "sand", x: ["shell"] });
    }
    case "healed": {
      if (!a?.u || rnd() > 0.6) return [];
      const p = placeName(a.u, ["clinic", "hospital"]);
      return one(a.u, "heal", krPick(a.kind === "cold" ? ["감기 다 나았어! 💪", "감기 뚝! 고마워요 🏥"] : ["푹 쉬었더니 기운이 났어 💪", "다시 힘이 나 🏥"], rnd), ["건강"], p ? { b: p.b } : {}, p?.name || null);
    }
    case "jobUp": {
      if (!a?.u) return [];
      const j = JOBS[a.job]; if (!j) return [];
      return one(a.u, "job", `오늘부터 ${josa(j.name, "이야", "야")} ${j.icon || "💼"}`, ["새일"], { p: "Jump", sh: "jump" });
    }
    case "unitAdded": {   // 손님이 눌러앉을 때도 unitAdded가 옴(guestSettle 뒤) → 한 번만
      const u = a; if (!u?.unitId) return [];
      return one(u, "hello", krPick(["마을에 왔어요! 잘 부탁해 👋", "첫 사진 📸 여기 바다 예쁘다", "안녕! 오늘 이사 왔어"], rnd), ["첫사진"], { sh: "self" });
    }
  }
  return [];
}

// ---- 올리기
const krHourOk = (box, uid, now, max = KR_GULL_HOUR) => ((box.hour[uid] || []).filter(t => now - t < KR_HOUR_MS).length < max);
/** 좋아요·댓글을 미리 정해 둠(실제 시간으로 늦게 달림). 친구가 먼저 */
function krPlanLikes(w, u, post, now, rnd, mate = null) {
  const others = (w?.units || []).filter(o => o !== u);
  const friends = others.filter(o => friendStage(affinity(u, o)) >= 1).sort((x, y) => affinity(u, y) - affinity(u, x)).slice(0, KR_LIKE_MAX);
  const rest = others.filter(o => !friends.includes(o)), extra = Math.min(rest.length, Math.floor(rnd() * 3));
  const likers = [...friends]; for (let i = 0; i < extra; i++) { const o = rest.splice(Math.floor(rnd() * rest.length), 1)[0]; if (o) likers.push(o); }
  if (mate && !likers.includes(mate)) likers.unshift(mate);
  const at = () => now + KR_LIKE_MIN_MS + Math.floor(rnd() * (KR_LIKE_MAX_MS - KR_LIKE_MIN_MS));
  post.pend = likers.map(o => ({ u: o.unitId, at: at() }));
  const best = mate || friends[0];
  if (best && rnd() < (mate ? 0.8 : KR_CM_CHANCE)) {
    const t = krPick(KR_CM[post.kind] || KR_CM.any, rnd), q = post.pend.find(p => p.u === best.unitId);
    if (q) q.t = t; else post.pend.push({ u: best.unitId, at: at(), t });
  }
}
const KR_CM = {
  any: ["우와 멋지다!", "나도 갈래!", "사진 잘 나왔다", "부럽다", "최고야", "같이 가자"],
  fish: ["몇 cm야?", "나도 낚고 싶다", "대박!"], duo: ["우리 또 놀자", "사진 고마워!", "나 잘 나왔지?"], evolve: ["완전 달라졌다!", "새 모습 멋져", "누군지 못 알아봤어"],
  food: ["한 입만!", "냄새가 여기까지 나", "나도 해 줘"], cafe: ["나도 코코아!", "다음엔 같이 가"], hello: ["어서 와!", "반가워!", "환영해"], prof: ["프사 멋지다", "잘 나왔다!"],
  sky: ["나도 봤어!", "소원 빌었어?"], fest: ["축제 가자!", "같이 놀자"], heal: ["다행이다!", "푹 쉬어"], job: ["축하해!", "멋지다!"],
};
/** 글 하나를 올림. 상한을 넘으면 null */
function kirukPost(box, w, c, now = Date.now(), rnd = Math.random) {
  const u = c?.u; if (!box || !u || !c.ph) return null;
  const uid = String(u.unitId); if (!c.free && !krHourOk(box, uid, now)) return null;   // free: 프로필 바꾼 글(장수 셈 밖)
  const post = { id: box.next++, at: now, day: newsDay(w?.time || 0), u: u.unitId, n: u.name, j: JOBS[u.job]?.icon || "🐦", kind: c.kind || "snap",
    text: c.text, tags: c.tags || [], pl: c.pl || "", ph: c.ph, lk: [], me: false, cm: [], pend: [] };
  krPlanLikes(w, u, post, now, rnd, c.with || null);
  box.posts.push(post); if (box.posts.length > KR_CAP) box.posts.splice(0, box.posts.length - KR_CAP);
  if (!c.free) (box.hour[uid] = (box.hour[uid] || []).filter(t => now - t < KR_HOUR_MS)).push(now);
  return post;
}

// ---- 프로필 사진: 세 장 찍고 성향대로 고름
const KR_PROF_KINDS = { face: "가까이", jump: "점프", wide: "배경까지" };
/** 성향마다 좋아하는 배경(마을에 있는 것만)과 고르는 사진·까닭 */
const KR_PROF_DISP = {
  shiny: { pick: "face", back: ["fountain", "obelisk", "stoneColumn"], why: "반짝반짝 얼굴이 제일 잘 나와서" },
  timid: { pick: "wide", back: null, why: "얼굴이 크게 나오면 쑥스러워서" },
  sea:   { pick: "wide", back: ["pier", "dock", "rowboat"], g: "water", why: "바다가 같이 나와서" },
  night: { pick: "wide", back: ["stoneRing", "obelisk", "windmill"], why: "조용한 곳이 같이 나와서" },
  craft: { pick: "wide", back: null, home: true, why: "내 집 앞이라서" },
  green: { pick: "wide", back: ["flowerbed", "windmill"], x: ["flower", "flower"], why: "꽃이 나와서" },
  big:   { pick: "jump", back: ["bakery", "cafe", "market"], why: "좋아하는 가게 앞이라서" },
  easy:  { pick: null, back: ["bench", "ornateBench"], why: "그냥 이게 마음에 들어서" },
};
/** 세 장의 쪽지 [{k, ph}] */
function krProfShots(w, u, rnd = Math.random) {
  const d = KR_PROF_DISP[u.disp] || KR_PROF_DISP.easy;
  const home = u.home != null ? w?.buildings?.get?.(u.home) : null;
  const fav = (d.home && home) ? { b: home } : d.back ? krPlaceOf(w, u, { want: d.back }) : null;
  const near = home && BUILDINGS[home.defId] ? { b: home } : krPlaceOf(w, u, { max: 12 });
  const favEx = { ...(fav ? { b: fav.b.defId } : near ? { b: near.b.defId } : {}), ...(d.g ? { g: d.g, x: ["dock"] } : {}), ...(d.x ? { x: d.x } : {}) };
  const base = { ...krSkyOf(w) }; delete base.fest;
  return [
    { k: "face", ph: krShot(w, u, { ...base, sh: "face", ...(near ? { b: near.b.defId } : {}) }, rnd, near?.b || null) },   // 프로필은 고른 건물 앞에 가서 찍음
    { k: "jump", ph: krShot(w, u, { ...base, sh: "jump", p: "Jump", ...favEx }, rnd, (fav || near)?.b || null) },
    { k: "wide", ph: krShot(w, u, { ...base, sh: "wide", ...favEx }, rnd, (fav || near)?.b || null) },
  ];
}
/** 세 장 가운데 하나를 고름 → { k, ph, why, alts } */
function krProfPick(u, shots, rnd = Math.random) {
  const d = KR_PROF_DISP[u.disp] || KR_PROF_DISP.easy;
  const k = d.pick || krPick(["face", "jump", "wide"], rnd), got = shots.find(s => s.k === k) || shots[0];
  return { k: got.k, ph: got.ph, why: d.why, alts: shots.filter(s => s !== got).map(s => ({ k: s.k, ph: s.ph })) };
}
/** 프로필을 새로 찍어야 하나: 없음 · 모습이 바뀜 · 마을 3일이 지나고 하루 한 번 30% */
/** 섬 자리(at) 없이 예전 꾸민 장면에서 찍은 프로필이고, 이번에 켠 뒤 아직 다시 찍어 보지 않음 */
const krOldProf = (box, u) => { const id = String(u.unitId), p = box.prof[id]; return !!p && !p.ph?.at && !(box.realTry ||= {})[id]; };
function krProfDue(box, w, u, rnd = Math.random) {
  const p = box.prof[String(u.unitId)]; if (!p) return "new";
  if (krOldProf(box, u)) { box.realTry[String(u.unitId)] = 1; return "real"; }   // 예전 꾸민 장면에서 찍은 프로필: 진짜 섬에서 한 번 다시
  if (p.f !== formOf(u)) return "form";
  const day = newsDay(w?.time || 0);
  if (day - p.day >= KR_PROF_DAYS && p.chk !== day) { p.chk = day; if (rnd() < KR_PROF_RETAKE) return "again"; }
  return null;
}
/** 프로필을 찍어 바꿈. 처음이 아니면 「프로필 바꿨어」 글도 올림(상한 안에서). 돌려주는 값: { prof, post } */
function kirukRetakeProfile(box, w, u, why, now = Date.now(), rnd = Math.random) {
  const id = String(u.unitId), old = box.prof[id], shots = krProfShots(w, u, rnd), pick = krProfPick(u, shots, rnd);
  const prof = { v: (old?.v || 0) + 1, at: now, day: newsDay(w?.time || 0), chk: newsDay(w?.time || 0), f: formOf(u), ph: pick.ph, k: KR_PROF_KINDS[pick.k], why: pick.why,
    alts: pick.alts.map(a => ({ k: KR_PROF_KINDS[a.k], ph: a.ph })) };
  box.prof[id] = prof;
  let post = null;
  if (old && why !== "real") post = kirukPost(box, w, { u, free: true, kind: "prof", text: why === "form" ? `모습이 바뀌어서 프로필 사진도 새로 찍었어 📸 「${KR_PROF_KINDS[pick.k]}」 사진으로 골랐어` : `프로필 사진 바꿨어 📸 「${KR_PROF_KINDS[pick.k]}」 사진으로. ${pick.why}`, tags: ["프로필"], ph: pick.ph }, now, rnd);
  return { prof, post };
}

// ---- 1초마다(main.js): 늦게 오는 좋아요·댓글, 프로필, 일상 사진
/** 돌려주는 값: { posts: 새 글들, prof: 프로필이 바뀐 갈매미 id들, likes: 좋아요가 달린 수 } */
function kirukTick(box, w, now = Date.now(), rnd = Math.random) {
  const out = { posts: [], prof: [], likes: 0 }; if (!box || !w?.units) return out;
  for (const p of box.posts) {                                                    // 좋아요·댓글: 때가 된 것만(떠난 갈매미 것은 버림)
    if (!p.pend?.length) continue;
    const keep = [];
    for (const q of p.pend) {
      if (q.at > now) { keep.push(q); continue; }
      const o = krAlive(w, q.u); if (!o) continue;
      if (!p.lk.some(v => String(v) === String(q.u))) { p.lk.push(q.u); out.likes++; }
      if (q.t && p.cm.length < 4) p.cm.push({ u: q.u, n: o.name, t: q.t });
    }
    p.pend = keep;
  }
  for (const k of Object.keys(box.prof)) if (!krAlive(w, k)) delete box.prof[k];   // 떠난 갈매미의 프로필(글은 남김)
  for (const k of Object.keys(box.hour)) { const l = box.hour[k].filter(t => now - t < KR_HOUR_MS); if (l.length) box.hour[k] = l; else delete box.hour[k]; }
  if (!box.snapAt) box.snapAt = now + KR_FIRST_MS;
  if (now >= (box.profAt || 0)) {                                                  // 프로필: 한 번에 한 마리
    for (const u of w.units) { if (u.leaving || (box.prof[String(u.unitId)] && krBusy(u) && !(u.state === "Sleep" && krOldProf(box, u)))) continue; const why = krProfDue(box, w, u, rnd); if (!why) continue;   // 첫 프로필은 자거나 바빠도 바로(얼굴이 없으면 메시지 목록도 그림 얼굴)
      const r = kirukRetakeProfile(box, w, u, why, now, rnd); out.prof.push(u.unitId); if (r.post) out.posts.push(r.post); box.profAt = now + (why === "new" || why === "real" ? KR_PROF_NEW_GAP : KR_PROF_GAP); break; }
  }
  if (now >= box.snapAt) {                                                        // 일상 사진: 하는 일·성향의 무게로 한 마리
    box.snapAt = now + KR_SNAP_MIN + Math.floor(rnd() * (KR_SNAP_MAX - KR_SNAP_MIN));
    const cand = w.units.map(u => ({ u, k: krHourOk(box, String(u.unitId), now, KR_SNAP_HOUR) ? krSnapWeight(u, w) : 0 })).filter(c => c.k > 0);
    let sum = cand.reduce((s, c) => s + c.k, 0), r = rnd() * sum;
    for (const c of cand) { r -= c.k; if (r > 0) continue; const s = krSnapOf(w, c.u, rnd); const p = s && kirukPost(box, w, { ...s, u: c.u }, now, rnd); if (p) out.posts.push(p); break; }
  }
  return out;
}
/** 안 본 글 수(배지) */
const kirukUnseen = box => (box ? box.posts.filter(p => p.at > (box.seen || 0)).length : 0);
/** 다 봤음 */
function kirukMarkSeen(box) { if (!box) return false; const last = box.posts.reduce((m, p) => Math.max(m, p.at), 0); if (last <= (box.seen || 0)) return false; box.seen = last; return true; }
/** 플레이어 ♥(보기만) */
function kirukToggleLike(box, id) { const p = box?.posts.find(o => String(o.id) === String(id)); if (!p) return null; p.me = !p.me; return p.me; }
/** 사진 열쇠: 같은 쪽지는 같은 그림(그림 캐시 열쇠) */
const krPostKey = p => `p${p.id}`;
const krProfKey = (uid, prof, alt = -1) => `f${uid}v${prof?.v || 0}${alt >= 0 ? "a" + alt : ""}`;

export const KR = Object.freeze({ krSpot, KR_CAP, KR_GULL_HOUR, KR_SNAP_HOUR, KR_SNAP_MIN, KR_SNAP_MAX, KR_PROF_DAYS, KR_PROF_RETAKE, KR_LIKE_MAX, KR_EVENTS, KR_PROF_KINDS,
  krEmpty, kirukFromSave, kirukToSave, krPhOk, krShot, krSnapOf, krSnapWeight, kirukFor, kirukPost, krProfShots, krProfPick, kirukRetakeProfile, kirukTick, kirukUnseen, kirukMarkSeen, kirukToggleLike, krPostKey, krProfKey, krPlaceOf });

