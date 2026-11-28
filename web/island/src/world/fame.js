// 별(마을 평판): 마을 등급을 대신하는 큰 목표(순수 계산: 화면·기기 시계·난수를 모름).
//  · 별 하나 = 평판 문턱 + 이름 붙은 조건 2~4개. 조건을 다 채우고 평판이 문턱을 넘은 순간 오름. 내려가지 않음.
//  · 조건은 한 번 참이 되면 기억함(fame.met). 장식을 치워도 빼앗지 않음.
//  · 평판은 이미 있는 일에서 옴: 주민 소원 +1, 계절 축제 +3, 이야기 고치기 +2, 떠나는 손님(바람마다 +1~2 · 반했어요 +1, world/guests.js).
//  · 해금·물가·축제는 예전 등급 번호로 그대로 돌아감: world.rank = min(3, 별). 저장에도 rank를 계속 씀(옛 클라이언트가 열어도 해금이 같음).
//  · 손님 조건(첫 손님·반했어요·주민이 된 손님·손님 종류)은 GUESTS_READY일 때 들어감. false로 돌리면 빠지고 ★1의 「첫 손님」만 「소원 하나 들어주기」로 대신함.
//  · 「모습 N종」은 우리 마을에 산 모습(world.formsSeen)과 손님으로 만난 모습(fame.forms)을 합쳐 셈(knownForms).
//  · ★1이 되면 섬 이름 간판이 섬(기본 이름 ISLAND_DEFAULT, 부두 카드·별 화면에서 바꿀 수 있음). ★5가 되면 첫 갈매미 동상(fame.statue).
import { BUILDINGS } from "../data/catalog.js";
import { STAR_NAMES, STAR_REQ_TEXT } from "../data/guests.js";
import { formOf, BASE_FORM, FORMS } from "./evolve.js";
import { storyLampLit } from "./story.js";
import { festivalOf } from "./festival.js";
import { newsDay } from "./news.js";

export const FAME_VERSION = 1;
export const MAX_STARS = 5;
/** 손님(배)이 들어왔나(2단계부터 true) */
export const GUESTS_READY = true;
/** 평판이 오는 곳 */
export const REP = { wish: 1, festival: 3, restore: 2 };
/** 꾸민 광장: 장식 PLAZA_DECO개가 한 장식 둘레 PLAZA_RADIUS칸 안에(축제 광장 셈법에서 「축제 장식만」 거름을 뺌) */
export const PLAZA_DECO = 4, PLAZA_RADIUS = 6;
/** 섬 이름: ★1부터 부두 간판에. 아직 안 지었으면 이 이름 */
export const ISLAND_DEFAULT = "갈매미섬";
/** 건물 종류에서 빼는 것: 새 섬에 처음부터 있는 은행 */
const FAME_KIND_SKIP = new Set(["bank"]);

// ---- 셈(조건 kind → 지금 값)
const fameDone = w => { const out = []; for (const b of w.buildings?.values?.() || []) if (w.isDone(b)) { const d = BUILDINGS[b.defId]; if (d) out.push([d, b]); } return out; };
const fameMid = b => { const xs = b.cells.map(c => c[0]), zs = b.cells.map(c => c[1]); return [xs.reduce((a, c) => a + c, 0) / xs.length + 0.5, zs.reduce((a, c) => a + c, 0) / zs.length + 0.5]; };
/** 장식 무리: 가장 많이 모인 무리부터 하나씩 떼어 냄 → 무리마다 장식 수(큰 순) */
//  장식이 많으면 셈이 무거움(장식 300개에 수십 ms) → 장식 자리가 그대로면 지난 결과를 씀(목표 줄 1초 · 별 판정 2초마다 부름)
const FAME_CLUSTER_MEMO = new WeakMap();
export function decoClusters(w) {
  let pts = fameDone(w).filter(([d]) => d.deco).map(([, b]) => fameMid(b));
  const key = pts.join(";"), memo = FAME_CLUSTER_MEMO.get(w); if (memo && memo.key === key) return memo.out.slice();
  const out = []; FAME_CLUSTER_MEMO.set(w, { key, out });
  while (pts.length) {
    let best = [];
    for (const [cx, cz] of pts) { const near = pts.filter(([x, z]) => Math.hypot(x - cx, z - cz) <= PLAZA_RADIUS); if (near.length > best.length) best = near; }
    out.push(best.length); pts = pts.filter(p => !best.includes(p));
  }
  return out;
}
export const plazaCount = w => decoClusters(w).filter(n => n >= PLAZA_DECO).length;
export const buildingKinds = w => new Set(fameDone(w).filter(([d]) => !d.deco && !FAME_KIND_SKIP.has(d.id)).map(([d]) => d.id)).size;
export const decoCount = w => fameDone(w).filter(([d]) => d.deco).length;
export const evolvedCount = w => (w.units || []).filter(u => formOf(u) !== BASE_FORM).length;
/** 마을이 아는 모습: 우리 마을에 산 모습 + 손님으로 만난 모습(새 Set) */
export const knownForms = w => new Set([...(w.formsSeen || []), ...Object.keys(w.fame?.forms || {})]);

const FAME_COUNT = {
  wishes: w => w.wishDone || 0,
  gulls: w => w.units?.length || 0,
  deco: decoCount,
  kinds: buildingKinds,
  plaza: w => Math.min(PLAZA_DECO, decoClusters(w)[0] || 0),          // 광장 하나: 가장 큰 무리의 장식 수(진행도 3/4가 보이게)
  plazas: plazaCount,
  evolved: evolvedCount,
  forms: w => knownForms(w).size,
  festivals: w => w.fame?.festivals || 0,
  chapter: w => w.story?.chapter || 0,
  lamp: w => (storyLampLit(w.story) ? 1 : 0),
  ended: w => (w.story?.ended ? 1 : 0),
  hosted: w => w.fame?.hosted || 0,
  delighted: w => w.fame?.delighted || 0,
  settled: w => w.fame?.settled || 0,
  guestKinds: w => Object.keys(w.fame?.kinds || {}).length,
};
/** 지금 플레이어가 손쓸 수 있나(목표 줄이 「기다리면 돼요」로 쓸지). 시간·이야기·계절에 묶인 것은 false */
const FAME_ACT = {
  wishes: w => (w.wishes?.length || 0) > 0,
  gulls: w => { const i = w.summonInfo?.(); return !i || i.can || !!i.needHouse; },   // 집이 모자라도 집을 지으면 되니 손쓸 수 있음(상한에 닿았을 때만 false)
  deco: () => true, kinds: () => true, plaza: () => true, plazas: () => true,
  festivals: w => { const f = festivalOf(w.festKey); return !!f && !w.festivals?.[f.key] && (w.rank || 0) >= 1; },
  delighted: w => (w.guests?.length || 0) > 0,                                       // 손님이 있으면 바람을 들어줄 수 있음(없으면 배를 기다림)
};
export const reqAct = (w, r) => !!FAME_ACT[r.kind]?.(w);

// ---- 별 표(문턱과 조건). 글은 data/guests.js
//  문턱 2 · 20 · 90 · 180 · 300은 tools/famesim.mjs로 맞춤(배는 실제 하루 한 척): 가볍게 하는 플레이어(하루 15분) ★1 첫날 5~7분 · ★3 약 2주 · ★5 6~8주,
//  열심히 하는 플레이어(하루 35분) ★3 약 10일 · ★5 4주 남짓. ★4·★5는 평판보다 조건(건물 종류·이야기·모습·주민)이 늦게 차는 일이 많음
const fameReq = (id, kind, need, extra = {}) => ({ id, kind, need, ...extra });
const FAME_STAR_DEFS = [
  { need: 0, reqs: [] },
  { need: 2, reqs: [fameReq("s1.guest", "hosted", 1, { guest: true, stand: fameReq("s1.guest.p", "wishes", 1) }), fameReq("s1.gulls", "gulls", 2), fameReq("s1.deco", "deco", 1)] },
  { need: 20, reqs: [fameReq("s2.kinds", "kinds", 6), fameReq("s2.plaza", "plaza", PLAZA_DECO), fameReq("s2.wishes", "wishes", 3), fameReq("s2.evolved", "evolved", 1)] },
  { need: 90, reqs: [fameReq("s3.forms", "forms", 4), fameReq("s3.festival", "festivals", 1), fameReq("s3.chapter", "chapter", 2), fameReq("s3.delight", "delighted", 3, { guest: true })] },
  { need: 180, reqs: [fameReq("s4.kinds", "kinds", 10), fameReq("s4.plazas", "plazas", 2), fameReq("s4.settled", "settled", 2, { guest: true }), fameReq("s4.lamp", "lamp", 1)] },
  { need: 300, reqs: [fameReq("s5.forms", "forms", 7), fameReq("s5.gulls", "gulls", 12), fameReq("s5.ended", "ended", 1), fameReq("s5.kinds", "guestKinds", 6, { guest: true })] },
];
/** 별 n에서 새로 지을 수 있는 건물(def.rank = n, 건설 메뉴에 있는 것·업그레이드로 생기는 것). ★4·5는 건물 해금 없음 */
export const unlockOf = n => (n >= 1 && n <= 3 ? Object.values(BUILDINGS).filter(d => (d.rank || 0) === n && (d.menu !== false || d.upgradeFrom)).map(d => d.id) : []);
export const STARS = FAME_STAR_DEFS.map((s, n) => ({ n, name: STAR_NAMES[n], icon: "⭐", need: s.need, reqs: s.reqs, unlock: unlockOf(n) }));
/** 옛 저장 옮기기: 등급 번호 → 평판(그 별의 문턱. ★1만 3: 옛 등급 문턱) */
export const MIGRATE_REP = [0, 3, STARS[2].need, STARS[3].need];
/** 별 줄: ★★☆☆☆ */
export const starsText = n => "★".repeat(Math.max(0, Math.min(MAX_STARS, n | 0))) + "☆".repeat(MAX_STARS - Math.max(0, Math.min(MAX_STARS, n | 0)));
/** 「별 2개 마을이 되면」 같은 잠금 글의 앞부분 */
export const starNeedText = n => `⭐ 별 ${n}개 마을이`;

/** 지금 쓰는 조건(손님이 아직 없으면 손님 조건은 빼고, 대신할 것이 있으면 그것으로) + 글 */
export function liveReqs(n, ready = GUESTS_READY) {
  const s = STARS[n]; if (!s) return [];
  return s.reqs.map(r => (!r.guest || ready ? r : r.stand || null)).filter(Boolean).map(r => ({ ...r, ...(STAR_REQ_TEXT[r.id] || { icon: "⭐", label: r.id }) }));
}
/** 조건 하나의 지금 값 */
export const reqHave = (w, r) => FAME_COUNT[r.kind]?.(w) ?? 0;

// ---- 상태
export function newFame() {
  return { v: FAME_VERSION, rep: 0, stars: 0, starDay: [], met: {}, festivals: 0, hosted: 0, delighted: 0, settled: 0, kinds: {}, islandName: null,
    lastSlot: "", firstBoat: false, firstWait: 0, nextGuest: 0,   // 배(boats.js): 마지막으로 쓴 배 열쇠 · 첫 배가 왔나 · 첫 배를 기다린 마을 시간 · 손님 번호
    forms: {}, dry: 0, mail: [], settleDay: "", statue: null };   // 손님으로 만난 모습 · 못 본 모습 손님이 안 온 수 · 보낼 엽서 · 손님이 주민이 된 날(기기 날짜) · ★5 동상 { name, form }
}
const fameInt = v => Math.max(0, Math.floor(+v || 0));
const FAME_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
/** 저장에서 읽은 엽서(guests.js postcardOf 모양): 모양이 맞는 것만, 6장까지 */
const mailOf = list => (Array.isArray(list) ? list : []).filter(m => m && typeof m.line === "string" && typeof m.name === "string").slice(-6).map(m => ({
  gid: String(m.gid || "").slice(0, 12), name: m.name.slice(0, 12), home: typeof m.home === "string" ? m.home.slice(0, 12) : "", kind: typeof m.kind === "string" ? m.kind.slice(0, 16) : "traveler",
  line: m.line.slice(0, 80), after: FAME_KEY_RE.test(m.after || "") ? m.after : "", ...(m.delight ? { delight: 1 } : {}), ...(m.bundle ? { bundle: 1 } : {}) }));
const FAME_KNOWN_REQ = new Set(FAME_STAR_DEFS.flatMap(s => s.reqs.flatMap(r => [r.id, r.stand?.id].filter(Boolean))));
/** 저장에서 읽은 별 기록. fame이 없는 옛 저장(등급만 있음): 별 = 등급, 평판 = MIGRATE_REP, 연 축제 수 = 축제 도장 수, 기억한 조건은 비움(지금 참인 것은 첫 판정에서 기억) */
export function fameFromSave(j, { rank = 0, festivals = null } = {}) {
  const f = newFame(), r = Math.max(0, Math.min(3, rank | 0));
  if (!j || typeof j !== "object") {
    f.stars = r; f.rep = MIGRATE_REP[r]; f.festivals = Object.keys(festivals && typeof festivals === "object" ? festivals : {}).length;
    if (r >= 1) f.islandName = ISLAND_DEFAULT;                                    // 이미 ★1 이상: 기본 이름 간판(부두 카드에서 바꿀 수 있음)
    return f;
  }
  f.rep = fameInt(j.rep); f.stars = Math.min(MAX_STARS, fameInt(j.stars));
  f.starDay = (Array.isArray(j.starDay) ? j.starDay : []).slice(0, MAX_STARS + 1).map(v => (v == null ? null : fameInt(v)));
  for (const k of Object.keys(j.met && typeof j.met === "object" ? j.met : {})) if (j.met[k] === true && FAME_KNOWN_REQ.has(k)) f.met[k] = true;
  for (const k of ["festivals", "hosted", "delighted", "settled"]) f[k] = fameInt(j[k]);
  for (const k of Object.keys(j.kinds && typeof j.kinds === "object" ? j.kinds : {})) if (j.kinds[k]) f.kinds[k] = true;
  f.islandName = typeof j.islandName === "string" && j.islandName.trim() ? j.islandName.trim().slice(0, 8) : null;
  f.lastSlot = typeof j.lastSlot === "string" ? j.lastSlot.slice(0, 16) : ""; f.firstBoat = !!j.firstBoat; f.firstWait = Math.max(0, +j.firstWait || 0); f.nextGuest = fameInt(j.nextGuest);   // 1단계 저장엔 없음 → 곧 첫 배
  for (const k of Object.keys(j.forms && typeof j.forms === "object" ? j.forms : {})) if (j.forms[k] && FORMS.includes(k)) f.forms[k] = true;   // 2단계 저장엔 없음 → 빈 것
  f.dry = fameInt(j.dry); f.settleDay = typeof j.settleDay === "string" ? j.settleDay.slice(0, 16) : "";
  f.mail = mailOf(j.mail);
  f.statue = j.statue && typeof j.statue === "object" && typeof j.statue.name === "string" && FORMS.includes(j.statue.form) ? { name: j.statue.name.slice(0, 12), form: j.statue.form } : null;
  if (f.stars >= 1 && !f.islandName) f.islandName = ISLAND_DEFAULT;               // 옛 저장(이미 ★1 이상): 기본 이름 간판
  return f;
}
/** 저장할 모양 */
export const fameToSave = f => ({ v: FAME_VERSION, rep: f.rep, stars: f.stars, starDay: f.starDay.slice(), met: { ...f.met }, festivals: f.festivals, hosted: f.hosted, delighted: f.delighted, settled: f.settled, kinds: { ...f.kinds }, islandName: f.islandName,
  lastSlot: f.lastSlot || "", firstBoat: !!f.firstBoat, firstWait: Math.round((f.firstWait || 0) * 10) / 10, nextGuest: f.nextGuest || 0,
  forms: { ...(f.forms || {}) }, dry: f.dry || 0, mail: (f.mail || []).map(m => ({ ...m })), settleDay: f.settleDay || "", statue: f.statue ? { ...f.statue } : null });
/** 예전 등급 번호(해금·물가·축제가 읽음) */
export const rankOfStars = stars => Math.min(3, Math.max(0, stars | 0));
/** 평판 더하기(음수는 무시: 평판은 내려가지 않음) */
export function addRep(f, n) { if (n > 0) f.rep += n; return f.rep; }

/** 판정: 아직 안 오른 별의 조건 가운데 지금 참인 것을 기억하고, 오를 수 있는 만큼 별을 올림. 새로 오른 별 번호 목록 */
export function judgeStars(w, ready = GUESTS_READY) {
  const f = w.fame, memo = {};
  const have = r => (memo[r.kind] ??= reqHave(w, r));
  for (let n = f.stars + 1; n <= MAX_STARS; n++) for (const r of liveReqs(n, ready)) if (!f.met[r.id] && have(r) >= r.need) f.met[r.id] = true;
  const ups = [];
  while (f.stars < MAX_STARS) {
    const n = f.stars + 1;
    if (f.rep < STARS[n].need || !liveReqs(n, ready).every(r => f.met[r.id])) break;
    f.stars = n; ups.push(n);
  }
  return ups;
}

/** 다음 별 조건의 줄: [{ id, kind, icon, label, have, need, done, act }]. 다 오른 섬은 빈 목록 */
export function nextStarRows(w, ready = GUESTS_READY) {
  const f = w.fame, n = f.stars + 1; if (n > MAX_STARS) return [];
  return liveReqs(n, ready).map(r => { const done = !!f.met[r.id], h = reqHave(w, r);
    return { id: r.id, kind: r.kind, icon: r.icon, label: r.label, have: done ? r.need : Math.min(h, r.need), need: r.need, done, act: !done && reqAct(w, r) }; });
}
/** 다음 별까지: { n, def, rows, repHave, repNeed, repOk, ready(조건과 평판이 다 참) } · 다 오른 섬은 null */
export function nextStarInfo(w, ready = GUESTS_READY) {
  const n = w.fame.stars + 1; if (n > MAX_STARS) return null;
  const rows = nextStarRows(w, ready), repNeed = STARS[n].need, repHave = w.fame.rep;
  return { n, def: STARS[n], rows, repHave, repNeed, repOk: repHave >= repNeed, ready: repHave >= repNeed && rows.every(r => r.done) };
}

// ---- 별마다 부두가 바뀜(그림은 render/pierDress.js · render/fireworks.js)
/** 이 별의 부두 꾸밈: 매인 배 모델 단계(0 쪽배 · 2 돛단배 · 3 여객선) · 간판 · 등불 줄과 말뚝 · 밤 불빛 · 아치 · 동상 */
export const starDress = (stars = 0) => ({ boat: stars >= 3 ? 3 : stars >= 2 ? 2 : 0, sign: stars >= 1, lanterns: stars >= 2, glow: stars >= 3, arch: stars >= 4, statue: stars >= 5 });
/** 불꽃을 켤 때인가: ★5 · 밤 · ★5가 된 마을 날이나 그다음 날 */
export function fireworksOn(w) {
  const f = w?.fame; if (!f || (f.stars || 0) < 5 || !w.isNight) return false;
  const d = f.starDay?.[5]; return Number.isFinite(d) && newsDay(w.time) - d <= 1;
}
