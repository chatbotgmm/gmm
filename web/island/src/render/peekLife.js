// 들여다보기 안 갈매미(순수 계산, three 없이 node로 시험): 시뮬 상태(u.insideAct·u.sick·u.cafeWait·바리스타·당번 의사)로 자리를 정하고,
// 사건 버퍼(world/peekLog.js)의 실제 사건만 짧은 동작·말풍선으로 보여 줌. 화면 연출일 뿐 u·world 값을 바꾸지 않고 world.rnd도 안 씀.
//  · 자리(역할): 바리스타 → 카운터 뒤 · 줄 선 손님 → 줄 칸 · 아픈 갈매미 → 병원 침대(병원) 또는 의자 · 당번 의사 → 가운데 · 그 밖 → 의자·소파·선 자리
//  · 사건 → 동작: cocoa → 카운터 앞에서 컵 받기(바리스타가 없으면 스스로) → 자리 · serve → 바리스타가 한 잔 내림 · clinicVisit → 접수대 앞 → 침대 ·
//    medicine → 의사가 약장 → 그 환자 침대 옆 · healed → ✨ (나가는 건 시뮬이 정함) · doctorIn·baristaIn·cafeQueue·nightOut·faintCarried → 말풍선
//  · 🛒🏦 시장·은행(2단계): 상인·은행원 → 창구 뒤(상인이 다듬는 중이면 작업대) · 줄 선 손님(u.deal) → 줄 칸 · dealServe → 일꾼이 창구에서 한 명 받음 ·
//    손님의 거래 알림(market·stashSale·bank·fetch·bankSave) → 창구 앞에서 잠깐(시뮬은 거래하자마자 밖으로 나가므로, 창구 동작을 마친 뒤 문으로 걸어 나감)
//  · 🧑‍🍳 당번(staff)은 근무 내내 제자리(spots.staff[0], 카운터·창구 뒤)에 서서 손님 쪽을 봄: 서 있는 Idle만(앉기·돌아다니기·제멋대로 돌기 없음).
//    손님이 들어오거나 줄 맨 앞이 바뀌면 그 손님 쪽으로 잠깐 고개를 돌렸다가(LOOK_T, 제자리 방향 ±LOOK_MAX 안) 돌아옴 · 내리기·창구 받기는 사건(serve·dealServe)대로
//  · 좌표: 방 칸 단위(칸 가운데 = x + 0.5). yaw: 모델이 (sin yaw, cos yaw) 쪽을 봄
import { walkMap, pathOn, entrySpot } from "../world/interiors.js";
import { WARM_DONE as CLIM_WARM_DONE, BODY_NORMAL } from "../world/climate.js";
import { dealLook } from "../world/counter.js";
import { DEAL_DONE } from "../world/peekLog.js";

export const PL = {
  SPEED: 0.95,          // 걷기(칸/초)
  STAFF_HURRY: 2.6,     // 일꾼(바리스타·당번 의사)은 이만큼 빨리 걸음: 시뮬에선 들어오자마자 카운터 뒤라 2.5초에 첫 잔을 내림(문 → 카운터 뒤 7칸)
  SAY_T: 2.6,           // 말풍선 시간(초)
  LEAVE_MAX: 4,         // 나간 갈매미(시뮬에선 이미 밖)가 문까지 걸어가는 최대 시간
  WAIT_MAX: 8,          // 의사가 침대 옆에서 환자를 기다리는 최대 시간(초)
  CUP_T: 1.4, DESK_T: 1.5, CAB_T: 0.8, MED_T: 1.8, DEAL_T: 1.3,   // 카운터에서 컵 받기 · 접수 · 약장 · 침대 옆 약 주기(초)
  SHELF_T: 1.2, SING_HOP: 2.4,                    // 📚 책장에서 책 고르기 · 🎵 노래 폴짝 사이(초)
  PHONE_MAX: 8, WIDE_MAX: 12,                     // 보이는 갈매미 상한(폰 · 넓은 화면). 나머지는 머리 판에 「+n마리」
  // 🐦 서로 안 겹치기(섬의 units/crowd.js와 같은 생각, 화면 연출만): 걷다가 다른 갈매미 자리(두 몸 반지름 합 × SPACE)로 들어가면
  //  같은 쪽 앞 갈매미는 뒤따르고(기다림), 서 있거나 마주 오면 옆으로 비켜 감(걸을 수 있는 칸 안에서만), 못 비키면 차례(일꾼 → 먼저 기다리던 쪽 → 번호)
  SPACE: 1.05, SIDE: 1.1,
  WAIT_PASS: 1.6,       // 서로 기다리면 이만큼 뒤 차례인 쪽이 먼저 지나감(초)
  WAIT_SPOT: 6,         // 가려는 자리(창구 앞·접수대·책장)에 누가 있으면 비킬 때까지 이만큼까지 기다림(초) — 그 자리 동작은 1~2초라 곧 빔
  PASS_T: 1.2,          // 지나가기로 한 뒤 그 상대를 안 보는 시간(초)
  STEP_SHOW: 0.32, STEP_MAX: 0.62,                // 🧑‍🍳 작은 당번(미니 등)은 카운터 뒤 발판에 올라섬: 머리가 카운터 위로 이만큼(m) 보이게 · 발판 최대 높이
  LOOK_T: 2.2, LOOK_MAX: 1.0, LOOK_TURN: 4,       // 🧑‍🍳 당번: 손님이 들어오거나 줄 맨 앞이 바뀌면 그 손님 쪽으로 잠깐 고개를 돌림(초 · 제자리 방향에서 최대 각 · 도는 빠르기). 벽 쪽으로는 안 돎
};
/** 몸 반지름(칸): 섬(World.separate · units/crowd.js)과 같은 식 */
const plR = G => 0.16 * (G.scale || 1) + 0.08;
const PL_SICK_ICON = { cold: "🤒", flu: "🤒", exhaust: "😵‍💫" };
/** 3단계 들르는 곳·수족관(시뮬 상태만 봄): 베이커리 빵(사건 bread가 있었던 갈매미) · 도서관 책 · 목욕탕 체온(visit.warm이 실제로 올림) · 공연장 둘 이상이면 노래 · 박물관·수족관 기증 물고기 구경 */
export const VISIT_KINDS = new Set(["bakery", "library", "bath", "stage", "museum", "aquarium"]);
function visitRole(u, ctx) {
  const { kind } = ctx;
  if (kind === "bath") { const t = u.bodyT ?? BODY_NORMAL;
    return t < CLIM_WARM_DONE ? { role: "tub", icon: "🥶", label: "탕에서 몸 녹이는 중" } : t < BODY_NORMAL - 0.05 ? { role: "tub", icon: "♨️", label: "따끈하게 데우는 중" } : { role: "tub", icon: "♨️", label: "탕에서 기운 차리는 중" }; }
  if (kind === "stage") return (ctx.n || 0) >= 2 ? { role: "sing", icon: "🎵", label: "노래하는 중" } : { role: "seat", icon: "🪑", label: "친구 기다리는 중" };
  if (kind === "library") return { role: "seat", icon: "📖", label: "책 읽는 중", shelf: true };
  if (kind === "bakery") return ctx.ate?.has(u.unitId) ? { role: "seat", icon: "🥐", label: "빵 먹는 중" } : { role: "seat", icon: "😊", label: "빵 구경하는 중" };
  if (kind === "museum" || kind === "aquarium") return ctx.exhibits?.length ? { role: "view", icon: "👀", label: "구경하는 중" } : { role: "seat", icon: "😊", label: kind === "museum" ? "빈 전시실 둘러보는 중" : "빈 수조 둘러보는 중" };
  return null;
}
/** 🥐 이번에 들어와 빵을 실제로 산 갈매미(건물 사건 버퍼 순서대로: bread면 넣고, 그 뒤 빵 없이 다시 들어온 visitIn이면 뺌) */
export function ateOf(events) { const s = new Set(); for (const e of events) if (e.ev === "bread") s.add(e.uId); else if (e.ev === "visitIn") s.delete(e.uId); return s; }
/** ☕ 처음 열 때 이미 코코아를 받아 둔 갈매미(건물 사건 버퍼의 cocoa) — 컵을 들고 시작 */
export const cocoaOf = events => new Set(events.filter(e => e.ev === "cocoa").map(e => e.uId));
/** ☕ 컵을 든 갈매미의 마시기 모드(render/sip.js setSip): 앉아서 · 서서 · 걸으며 들고. 한 번 하는 동작(파닥 등) 동안은 내려놓음 */
export const sipModeOf = G => !G.cup || G.leaving ? null : G.anim === "Sit" ? "sit" : G.anim === "Idle" ? "idle" : G.anim === "Walk" ? "hold" : null;
/** 🧑‍🍳 당번 발판 높이(m): 제자리 바로 앞 카운터·창구·접수대보다 키가 작아 얼굴이 가리면 그만큼 올라섬(없으면 0). 유리 칸막이는 비쳐 보이므로 안 셈 */
export function staffStepH(L, home, height) {
  if (!L || !home) return 0;
  const c = (L.fixtures || []).find(f => (f.k === "counter" || f.k === "desk") && home[0] >= f.x && home[0] <= f.x + (f.w || 1) && f.z >= home[1] && f.z - home[1] < 1.2);
  if (!c) return 0; const need = (c.y || 0) + c.h + PL.STEP_SHOW - (height || 0.9);
  return need > 0.04 ? Math.min(PL.STEP_MAX, Math.round(need * 100) / 100) : 0;
}
/** 한 갈매미의 자리 종류·머리 아이콘·한 줄(시뮬 상태만 봄) */
export function peekRole(u, ctx) {
  const { kind, bar, doc } = ctx;
  if (VISIT_KINDS.has(kind) && !u.sick && (kind === "bath" || u.insideAct !== "warm")) { const r = visitRole(u, ctx); if (r) return r; }
  if (kind === "market" || kind === "bank") {
    if (bar && u === bar) return { role: "staff", icon: kind === "bank" ? "🏦" : "🛒", label: kind === "bank" ? "은행원" : "시장 당번" };
    if (u.deal) { const l = dealLook(u.deal); return { role: "queue", icon: l.icon, label: l.label }; }
  } else if (kind === "cafe") {
    if (bar && u === bar) return { role: "staff", icon: "☕", label: "바리스타" };
    if (u.cafeWait != null) return { role: "queue", icon: "⏳", label: "코코아 기다리는 중" };
  } else if (kind === "clinic") {
    if (doc && u === doc) return { role: "staff", icon: "🩺", label: "당번 의사" };
    if (u.sick || u.carried) return { role: "bed", icon: u.sick?.med ? "💊" : u.sick ? PL_SICK_ICON[u.sick.kind] || "🤒" : "😵", label: u.sick?.med ? "약 먹고 쉬는 중" : u.sick ? "누워 쉬는 중" : "쓰러져 쉬는 중" };
  }
  if (u.sick) return { role: "seat", icon: PL_SICK_ICON[u.sick.kind] || "🤒", label: "아파서 쉬는 중" };
  if (u.insideAct === "warm") return (u.bodyT ?? 40) < CLIM_WARM_DONE ? { role: "seat", icon: "🥶", label: "몸 녹이는 중" } : { role: "seat", icon: "😌", label: "몸이 다 녹았어요" };
  if (u.insideAct === "nightOut") return { role: "seat", icon: "🌙", label: "밤 나들이", sofa: true };
  if (u.insideAct === "barista" || u.insideAct === "doctor") return { role: "stand", icon: "😊", label: "잠깐 들름" };
  return { role: "seat", icon: "😊", label: kind === "cafe" ? "쉬어 가는 중" : "잠깐 쉬는 중" };
}
const PL_PRI = { staff: 0, work: 0, queue: 1, sing: 1, bed: 2, tub: 2, view: 3, seat: 3, stand: 4 };

export class PeekLife {
  constructor(L, kind) { this.L = L; this.kind = kind; this.map = walkMap(L); this.g = new Map(); this.since = 0; this.seats = new Map(); this.beds = new Map(); this.slots = { tub: new Map(), sing: new Map(), view: new Map() }; this.max = PL.PHONE_MAX; this.hidden = 0; this.seq = 0; }
  get(id) { return this.g.get(id); }
  clear() { this.g.clear(); this.seats.clear(); this.beds.clear(); for (const m of Object.values(this.slots)) m.clear(); this.since = 0; this.hidden = 0; }
  /** 처음 열 때: 버퍼의 지난 사건은 동작으로 다시 하지 않음(말풍선도 없음) */
  skipTo(events) { this.since = events.length ? events.at(-1).id : this.since; }
  /** 시뮬에 맞춤(1초마다·사건이 오면 바로): inside = 이 건물 안 갈매미, events = 이 건물 사건 버퍼 */
  sync(inside, ctx, events = []) {
    const L = this.L, sp = L.spots, live = new Set(), first = this.g.size === 0 && !this.opened; this.opened = true;
    const had = first && ctx.kind === "cafe" ? cocoaOf(events) : null;
    // 보일 갈매미 고르기(상한): 일꾼 → 줄 → 침대 → 자리 순, 같은 순위는 먼저 와 있던 갈매미
    const roles = inside.map(u => ({ u, r: peekRole(u, ctx) })).sort((a, c) => PL_PRI[a.r.role] - PL_PRI[c.r.role] || (this.g.has(c.u.unitId) - this.g.has(a.u.unitId)));
    const shown = roles.slice(0, this.max); this.hidden = roles.length - shown.length;
    // 자리 나누기(자리를 지키는 동안 같은 자리): 줄은 시뮬 순서대로
    const queue = ctx.queue || [];
    for (const id of [...this.seats.keys()]) if (!shown.some(s => s.u.unitId === id && (s.r.role === "seat" || s.r.role === "stand"))) this.seats.delete(id);
    for (const id of [...this.beds.keys()]) if (!shown.some(s => s.u.unitId === id && s.r.role === "bed")) this.beds.delete(id);
    const seatList = (sp.seats || []).concat((sp.stand || []).map(p => [p[0], p[1], p[2], "stand"]));
    const takeSeat = (id, sofa) => { if (this.seats.has(id)) return this.seats.get(id); const used = new Set(this.seats.values());
      let i = sofa ? seatList.findIndex((p, k) => p[3] === "sofa" && !used.has(k)) : -1; if (i < 0) i = seatList.findIndex((p, k) => !used.has(k)); if (i < 0) i = this.floorSpot(id, seatList, used); this.seats.set(id, i); return i; };   // 자리가 다 차면 빈 바닥(예전엔 앉은 갈매미와 같은 자리에 겹쳐 섬)
    for (const [k, m] of Object.entries(this.slots)) for (const id of [...m.keys()]) if (!shown.some(s => s.u.unitId === id && s.r.role === k)) m.delete(id);
    const takeSlot = (k, id, n) => { const m = this.slots[k]; if (m.has(id) && m.get(id) < n) return m.get(id); const used = new Map(); for (const i of m.values()) used.set(i, (used.get(i) || 0) + 1);
      let best = -1; for (let i = 0; i < n; i++) if (best < 0 || (used.get(i) || 0) < (used.get(best) || 0)) best = i; m.set(id, best); return best; };   // 빈 자리부터(다 차면 가장 덜 붐비는 자리)
    const takeBed = id => { if (this.beds.has(id)) return this.beds.get(id); const used = new Set(this.beds.values()); let i = (sp.beds || []).findIndex((_, k) => !used.has(k)); if (i < 0) i = -1; this.beds.set(id, i); return i; };
    for (const { u, r } of shown) {
      const id = u.unitId; live.add(id); let G = this.g.get(id);
      if (!G) { const e = first ? null : entrySpot(L); G = { id, x: 0, z: 0, yaw: 0, path: null, goal: null, pose: "stand", anim: "Idle", acts: [], sayT: 0, say: "", leaving: false, onceT: 0, animSeq: 0 }; this.g.set(id, G);
        if (e) { const k = this.atDoor(e, G); G.x = e[0] - Math.sin(e[2]) * 0.6 * k; G.z = e[1] - Math.cos(e[2]) * 0.6 * k; G.yaw = e[2]; G.fresh = true; } else G.place = true; if (had?.has(id)) G.cup = true; }   // 처음 열 때 이미 안에 있던 갈매미는 제자리에서 시작 · 🐦 문 앞에 누가 있으면 문 밖에서 차례로 들어옴(같은 자리에 겹쳐 나타나지 않게)
      G.leaving = false; G.exitAfter = false; G.role = r.role; G.icon = r.icon; G.label = r.label; G.name = u.name; G.height = u.height || 0.9; G.scale = u.scale || 1;
      if (G.cup && (r.role === "seat" || r.role === "stand")) G.label = "코코아 마시는 중";
      // 기본 자리
      let home = null, pose = "stand";
      if (r.role === "staff") home = (sp.staff || [])[0];
      else if (r.role === "work") home = sp.work || (sp.staff || [])[0];
      else if (r.role === "queue") { const i = Math.max(0, queue.indexOf(u)), q = sp.queue || []; home = q[Math.min(i, q.length - 1)]; if (i >= q.length) home = this.queueExtra(i - q.length) || [home[0], home[1] + 0.85 * (i - q.length + 1), home[2]]; }   // 🐦 줄 칸이 모자라면 줄 끝에서 가까운 빈 바닥 칸(예전엔 0.85칸씩 뒤로 → 문 자리·벽 밖에 겹쳐 섬)
      else if (r.role === "tub") { const i = takeSlot("tub", id, (sp.tub || []).length); home = sp.tub[i]; pose = "tub"; }
      else if (r.role === "sing") { const i = takeSlot("sing", id, (sp.sing || []).length); home = sp.sing[i]; if (G.role0 !== "sing") { if (G.role0 && !first) this.sayOn(G, "🎵 같이 노래해요"); G.singT = i * 0.8; } }   // 둘째가 들어와 노래를 시작함(상태가 바뀐 때만)
      else if (r.role === "view") { const ex = ctx.exhibits, i = takeSlot("view", id, ex.length), e = ex[i]; home = e.spot; G.icon = "👀"; G.label = `${e.fish.name} 구경 중`; G.ex = e.slot; }
      else if (r.role === "bed") { const i = takeBed(id); if (i >= 0) { const [bx, bz] = sp.beds[i]; home = [bx + 0.5, bz + 1, 0]; pose = "bed"; G.bed = i; } else home = (sp.stand || [])[0]; }
      else { const i = takeSeat(id, r.sofa), p = (typeof i === "number" ? seatList[i] : i) || entrySpot(L); home = p; pose = p[3] === "chair" || p[3] === "sofa" ? p[3] : "stand"; }
      G.home = home; G.homePose = pose; G.homeAnim = r.role === "work" ? "Build" : r.role === "sing" ? "Sing" : null; G.role0 = r.role;
      if (G.fresh && r.shelf && sp.shelf?.length) { G.fresh = false; G.acts.push({ at: sp.shelf[(typeof this.seats.get(id) === "number" ? this.seats.get(id) : 0) % sp.shelf.length], t: PL.SHELF_T, icon: "📖" }); }   // 📚 막 들어온 갈매미: 책장에서 책을 골라 자리로
      if (G.place) { G.place = false; G.x = home[0]; G.z = home[1]; G.yaw = home[2]; G.pose = pose; }
    }
    // 🧑‍🍳 당번이 손님을 봄: 막 들어온 손님(문에서 걸어옴) · 줄 맨 앞이 바뀜(처음 열 때는 안 함)
    const staff = [...this.g.values()].find(G => G.role === "staff" && !G.leaving && live.has(G.id));
    const front = queue.find(u => live.has(u.unitId))?.unitId ?? null;
    let hi = null; for (const { u, r } of shown) { const G = this.g.get(u.unitId); if (r.role !== "staff" && G.fresh && !G.greeted) { G.greeted = true; hi = u.unitId; } }   // 당번이 없을 때 들어온 손님도 표시만(나중에 온 당번이 뒤늦게 보지 않게)
    if (staff && !first) { if (hi != null) staff.look = { id: hi, t: PL.LOOK_T }; else if (front != null && front !== this.front) staff.look = { id: front, t: PL.LOOK_T }; }
    this.front = front;
    // 새 사건 → 동작(그 사건의 갈매미가 보일 때만)
    for (const e of events) {
      if (e.id <= this.since) continue; this.since = e.id; if (first) continue;
      const G = this.g.get(e.uId); if (!G) continue;
      if (e.ev !== "serve" && e.ev !== "dealServe") this.sayOn(G, e.say);                                // 내림은 카운터 뒤에 닿은 뒤 말함(아래)
      if (e.ev === "cocoa") { const s = sp.serve; if (s) G.acts.push({ at: s, t: PL.CUP_T, icon: "☕", cup: true }); else G.cup = true; }   // 카운터에서 컵을 받은 뒤부터 손에 컵(render/sip.js)
      else if (e.ev === "bread") { const s = sp.serve; if (s) G.acts.unshift({ at: s, t: PL.CUP_T, icon: "🥐" }); }   // 🥐 진열대 앞에서 빵 한 조각 받고 자리로
      else if (e.ev === "dealServe") { G.acts.push({ at: G.role === "staff" ? G.home : (sp.staff || [])[0], t: 0.9, once: "Attack", say: e.say }); }   // 일꾼이 창구 뒤에서 한 명 받음(다듬던 상인은 창구로 갔다가 돌아감)
      else if (DEAL_DONE.has(e.ev)) { const s = sp.serve; if (s) G.acts.push({ at: s, t: PL.DEAL_T, icon: G.icon, deal: true }); }   // 손님: 창구 앞에서 거래 → (시뮬에선 이미 나감) 문으로
      else if (e.ev === "serve") { G.acts.push({ at: G.role === "staff" ? G.home : null, t: 0.9, once: "Attack", say: e.say }); }   // 막 들어온 바리스타는 카운터 뒤까지 걸어간 뒤 「나왔어요」(시뮬은 들어온 뒤 바로 내림)
      else if (e.ev === "clinicVisit") { if (sp.desk) G.acts.push({ at: sp.desk, t: PL.DESK_T }); }
      else if (e.ev === "healed") { G.flash = { icon: "✨", t: 4 }; }
      else if (e.ev === "medicine") {                                            // 약: 의사가 약장 → 이 환자 침대 옆(의사가 안에 보일 때만)
        const doc = ctx.doc && this.g.get(ctx.doc.unitId), bi = G.bed;
        if (doc && bi != null && bi >= 0) { doc.acts.push({ at: sp.cabinet, t: PL.CAB_T }, { at: sp.bedside[bi], t: PL.MED_T, say: "💊 이 약 먹어요", waitFor: G.id }); }
      }
    }
    for (const [id, G] of this.g) if (!live.has(id) && !G.leaving && !G.exitAfter && G.acts.some(a => a.deal)) { G.exitAfter = true; G.exitT = PL.LEAVE_MAX + 3; G.icon = "✅"; G.label = "볼일 마치는 중"; }   // 창구 거래를 보여 준 뒤 나감
    for (const [id, G] of this.g) if (!live.has(id) && !G.leaving && !G.exitAfter) { const left = G.acts.find(a => a.say && !a.said); if (left) this.sayOn(G, left.say); G.leaving = true; G.leaveT = PL.LEAVE_MAX; G.acts = []; G.pose = "stand"; G.flash = null; G.icon = "👋"; G.label = "나가는 중"; this.goTo(G, entrySpot(L)); }
    this.seq++;
  }
  /** 자리(의자·소파·선 자리)가 다 찼을 때: 다른 갈매미의 자리·몸에서 떨어진 빈 바닥 칸 가운데(문 칸 빼고, 입구에서 가까운 것부터). 없으면 입구 */
  floorSpot(id, seatList, used) {
    const L = this.L, m = this.map, [ex, ez, eyaw] = entrySpot(L), taken = [];
    for (const k of used) if (seatList[k]) taken.push(seatList[k]);
    for (const [oid, v] of this.seats) if (oid !== id && typeof v !== "number") taken.push(v);
    for (const G of this.g.values()) if (G.id !== id) taken.push([G.x, G.z]);
    for (const q of L.spots.queue || []) taken.push(q);
    const s = L.spots.serve; if (s) taken.push(s);
    let best = null, bd = Infinity;
    for (let z = 0; z < m.d; z++) for (let x = 0; x < m.w; x++) {
      if (!m.ok(x, z) || (Math.abs(x + 0.5 - ex) < 0.01 && Math.abs(z + 0.5 - ez) < 0.01)) continue;
      const cx = x + 0.5, cz = z + 0.5; if (taken.some(p => Math.hypot(p[0] - cx, p[1] - cz) < 0.9)) continue;
      const dd = Math.hypot(cx - ex, cz - ez); if (dd < bd) { bd = dd; best = [cx, cz, eyaw, "stand"]; }
    }
    return best || [ex, ez, eyaw, "stand"];
  }
  /** 줄 칸(spots.queue)이 모자랄 때 k번째 덧줄 자리: 줄 끝 칸에서 걸어서 가까운 빈 바닥 칸들을 줄처럼 이은 것(카운터 뒤 빼고 · 문 칸·줄 칸·창구·당번·의자/선 자리에서 0.8칸 넘게 떨어진 곳), 줄 앞쪽을 봄. 방 모양이 그대로라 한 번만 셈 */
  queueExtra(k) {
    if (!this._qx) {
      const L = this.L, m = this.map, sp = L.spots, q = sp.queue || [], out = []; this._qx = out; if (!q.length) return null;
      const avoid = [...q, ...(sp.staff || []), ...(sp.seats || []), ...(sp.stand || [])]; if (sp.serve) avoid.push(sp.serve);
      const [ex, ez] = entrySpot(L), last = q[q.length - 1], prev = q[q.length - 2] || last, zMin = Math.min(...q.map(p => p[1])) - 0.5;   // 줄보다 안쪽(카운터·창구 뒤 당번 자리)으로는 안 감
      const s0 = Math.floor(last[0]) + Math.floor(last[1]) * m.w, seen = new Set([s0]), Q = [s0];
      for (let i = 0; i < Q.length; i++) { const c = Q[i], x = c % m.w, z = (c - x) / m.w, cx = x + 0.5, cz = z + 0.5;
        if (m.ok(x, z) && cz > zMin && Math.hypot(cx - ex, cz - ez) > 0.9 && !avoid.some(p => Math.hypot(p[0] - cx, p[1] - cz) < 0.8) && !out.some(p => Math.hypot(p[0] - cx, p[1] - cz) < 0.8)) out.push([cx, cz, Math.atan2(prev[0] - cx, prev[1] - cz)]);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz, n = nz * m.w + nx; if (nx < 0 || nz < 0 || nx >= m.w || nz >= m.d || seen.has(n) || !m.ok(nx, nz)) continue; seen.add(n); Q.push(n); } }
      // 줄처럼 이어지게: 앞 자리에서 가장 가까운 칸을 차례로(줄이 한 칸씩 당겨질 때 서로 엇갈려 지나가지 않고 바로 앞 자리로 감)
      const chain = []; let at = last;
      while (out.length) { let bi = 0; for (let i = 1; i < out.length; i++) if (Math.hypot(out[i][0] - at[0], out[i][1] - at[1]) < Math.hypot(out[bi][0] - at[0], out[bi][1] - at[1]) - 1e-6) bi = i;
        const c = out.splice(bi, 1)[0]; c[2] = Math.atan2(at[0] - c[0], at[1] - c[1]); chain.push(c); at = c; }
      this._qx = chain;
    }
    return this._qx.length ? this._qx[k % this._qx.length] : null;
  }
  /** 입구 자리(e) 둘레에 이미 있는 갈매미 수(새로 들어오는 갈매미를 문 밖으로 그만큼 물려 세움) */
  atDoor(e, me) { let k = 0; for (const o of this.g.values()) if (o !== me && Math.hypot(o.x - e[0], o.z - e[1]) < 0.55 + 0.6 * k) k++; return k; }
  /** 걷는 G가 (nx, nz)로 가면 들어가게 되는 다른 갈매미(가장 깊이). 누운·탕 속 갈매미는 안 봄 */
  blockerOf(G, nx, nz) {
    let best = null, bd = Infinity; const rG = plR(G);
    for (const o of this.g.values()) {
      if (o === G || o.pose === "bed" || o.pose === "tub" || (G.passT > 0 && G.passId === o.id)) continue;
      const need = (rG + plR(o)) * PL.SPACE, dn = Math.hypot(nx - o.x, nz - o.z); if (dn >= need) continue;
      if (dn >= Math.hypot(G.x - o.x, G.z - o.z) - 1e-4) continue;               // 멀어지거나 옆으로 지나가는 걸음은 괜찮음
      if (dn < bd) { bd = dn; best = o; }
    }
    return best;
  }
  /** 다른 갈매미에 막힌 걸음: [x, z](비켜 간 자리) · "go"(그대로 감) · null(기다림) */
  dodge(G, o, nx, nz, s, dt) {
    const fx = (nx - G.x) / s, fz = (nz - G.z) / s, rx = o.x - G.x, rz = o.z - G.z, oMove = !!o.path && !o.hold;
    const ofx = Math.sin(o.yaw || 0), ofz = Math.cos(o.yaw || 0), same = oMove && fx * ofx + fz * ofz > 0.5, ahead = rx * fx + rz * fz > 0;
    const wait = limit => { G.waitT = (G.waitT || 0) + dt; if (G.waitT > limit) { G.passT = PL.PASS_T; G.passId = o.id; G.waitT = 0; return "go"; } return null; };
    if (same && ahead) return wait(PL.WAIT_SPOT);
    const goal = G.path[G.path.length - 1], atGoal = !oMove && goal && Math.hypot(goal[0] - o.x, goal[1] - o.z) < (plR(G) + plR(o)) * PL.SPACE;
    if (atGoal && G.path.length <= 1) return wait(PL.WAIT_SPOT);                 // 가려는 자리에 누가 있음: 비킬 때까지(곧 빔)
    const lx = fz, lz = -fx, side0 = rx * lx + rz * lz, d0 = Math.hypot(rx, rz), need = (plR(G) + plR(o)) * PL.SPACE, close = d0 < need * 0.9;
    for (const sd of Math.abs(side0) > 0.05 ? [-Math.sign(side0), Math.sign(side0)] : [1, -1]) {
      let vx = fx * (close ? 0.25 : 1) + lx * sd * PL.SIDE, vz = fz * (close ? 0.25 : 1) + lz * sd * PL.SIDE; const vl = Math.hypot(vx, vz); vx /= vl; vz /= vl;
      const qx = G.x + vx * s, qz = G.z + vz * s;
      if (!this.map.ok(Math.floor(qx), Math.floor(qz)) || Math.hypot(qx - o.x, qz - o.z) < Math.min(d0, need) - 1e-4) continue;
      if (this.blockerOf(G, qx, qz) && this.blockerOf(G, qx, qz) !== o) continue;
      G.waitT = 0; return [qx, qz];
    }
    if (!oMove) return wait(atGoal ? PL.WAIT_SPOT : PL.WAIT_PASS);
    const pri = X => (X.role === "staff" && !X.leaving ? 2 : 0) + (X.waitT > 0 ? 0 : 1);   // 일꾼이 먼저 · 아직 안 기다리던 쪽이 먼저
    const mine = pri(G) !== pri(o) ? pri(G) > pri(o) : String(G.id) < String(o.id);
    if (mine) { G.waitT = 0; return "go"; }
    return wait(PL.WAIT_PASS + 1.2);
  }
  /** 이 갈매미가 아직 걸어가거나 할 동작이 남았나(침대에 닿기 전) */
  busy(id) { const P = this.g.get(id); return !!P && !P.leaving && (!!P.path || P.acts.length > 0 || P.pose !== P.homePose); }
  sayOn(G, text) { if (!text) return; G.say = text; G.sayT = PL.SAY_T; }
  /** 이 자리로 걸어감(칸 길찾기) */
  goTo(G, p) {
    if (!p) return; if (Math.hypot(G.x - p[0], G.z - p[1]) < 0.05) { G.path = null; G.goal = p; return; }
    if (G.pose !== "stand") G.pose = "stand";
    G.path = pathOn(this.map, G.x, G.z, p[0], p[1]) || [[p[0], p[1]]]; G.goal = p;
  }
  /** 매 프레임: 동작 차례 → 걷기 → 자리에 닿으면 앉기·눕기. 나가는 갈매미는 문에 닿으면 사라짐 */
  step(dt, calm = false) {
    const sp = PL.SPEED * (calm ? 0.75 : 1);
    for (const [id, G] of this.g) {
      if (G.talk) { if (G.talkYaw != null) G.yaw = G.talkYaw; G.anim = G.pose === "chair" || G.pose === "sofa" || G.pose === "tub" ? "Sit" : "Idle"; continue; }   // 💬 이야기 중(개편 R11): 제자리에서 카메라를 봄
      if (G.sayT > 0) G.sayT -= dt; if (G.onceT > 0) G.onceT -= dt; if (G.flash && (G.flash.t -= dt) <= 0) G.flash = null;
      if (G.exitAfter && !G.leaving && (((G.exitT -= dt) <= 0) || (!G.path && !G.acts.length))) { G.exitAfter = false; G.leaving = true; G.leaveT = PL.LEAVE_MAX; G.acts = []; G.pose = "stand"; G.flash = null; G.icon = "👋"; G.label = "나가는 중"; this.goTo(G, entrySpot(this.L)); }
      if (G.leaving) { G.leaveT -= dt; if (!G.path || G.leaveT <= 0) { this.g.delete(id); continue; } }
      else if (G.path && !G.acts.length && G.home && G.goal && Math.hypot(G.goal[0] - G.home[0], G.goal[1] - G.home[1]) > 0.05) this.goTo(G, G.home);   // 🐦 걷는 동안 자리가 바뀜(줄이 당겨짐): 옛 자리로 가던 길을 버리고 새 자리로(예전엔 옛 자리까지 갔다 돌아와 좁은 문 앞 줄에서 서로 엇갈림)
      else if (!G.path) {
        const a = G.acts[0];
        if (a && !a.started) { a.started = true; if (a.at) this.goTo(G, a.at); }
        else if (a && a.started && !G.path && a.waitFor && this.busy(a.waitFor) && (a.waited = (a.waited || 0) + dt) < PL.WAIT_MAX) { if (a.at) G.yaw = plTurn(G.yaw, a.at[2], dt * 8); }   // 약: 환자가 침대에 누울 때까지 침대 옆에서 기다림(바삐 걷는 의사가 빈 침대에 말하지 않게)
        else if (a && a.started && !G.path) { if (a.say && !a.said) { a.said = true; this.sayOn(G, a.say); } if (a.once && !a.played) { a.played = true; G.onceT = a.t; G.animSeq++; G.once = a.once; } if (a.at) G.yaw = plTurn(G.yaw, a.at[2], dt * 8); if ((a.t -= dt) <= 0) { G.acts.shift(); if (a.cup) G.cup = true; } }
        else if (G.home && (Math.hypot(G.x - G.home[0], G.z - G.home[1]) > 0.05 || G.pose !== G.homePose)) { if (Math.hypot(G.x - G.home[0], G.z - G.home[1]) > 0.05) this.goTo(G, G.home); else G.pose = G.homePose; }
        else if (G.home) G.yaw = G.role === "staff" ? plTurn(G.yaw, this.staffYaw(G, dt), dt * PL.LOOK_TURN) : plTurn(G.yaw, G.home[2], dt * 8);
      }
      G.hold = false; if (G.passT > 0) G.passT -= dt;
      if (G.path) {
        const t = G.path[0], dx = t[0] - G.x, dz = t[1] - G.z, d = Math.hypot(dx, dz), s = sp * dt * (G.role === "staff" && !G.leaving ? PL.STAFF_HURRY : 1);
        const step = Math.min(d, s), nx = d > 1e-6 ? G.x + dx / d * step : t[0], nz = d > 1e-6 ? G.z + dz / d * step : t[1];
        const o = step > 1e-6 ? this.blockerOf(G, nx, nz) : null, av = o ? this.dodge(G, o, nx, nz, step, dt) : "go";
        if (!o) G.waitT = 0;
        if (av === null) G.hold = true;                                          // 🐦 이번엔 기다림(제자리에서 상대 쪽을 봄)
        else if (av !== "go") { const mx = av[0] - G.x, mz = av[1] - G.z; G.yaw = plTurn(G.yaw, Math.atan2(mx, mz), dt * 10); G.x = av[0]; G.z = av[1]; }   // 옆으로 비켜 감(길 점은 다음 걸음에 다시 겨눔)
        else {
          if (d > 1e-4) G.yaw = plTurn(G.yaw, Math.atan2(dx, dz), dt * 10);
          if (d <= s) { G.x = t[0]; G.z = t[1]; G.path.shift(); if (!G.path.length) { G.path = null; if (!G.leaving && G.goal === G.home) G.pose = G.homePose; } }
          else { G.x += dx / d * s; G.z += dz / d * s; }
        }
      }
      if (G.homeAnim === "Sing" && !G.path && !G.acts.length && G.home && Math.hypot(G.x - G.home[0], G.z - G.home[1]) < 0.05 && (G.singT = (G.singT || 0) + dt) >= PL.SING_HOP) { G.singT = 0; G.onceT = 0.9; G.once = "Jump"; G.animSeq++; }   // 🎵 노래: 박자 맞춰 폴짝(갈매미마다 엇갈림)
      G.anim = G.path && !G.hold ? "Walk" : G.onceT > 0 ? G.once : G.pose === "chair" || G.pose === "sofa" || G.pose === "tub" ? "Sit" : G.homeAnim && !G.acts.length && G.home && Math.hypot(G.x - G.home[0], G.z - G.home[1]) < 0.05 ? G.homeAnim : "Idle";
      G.sip = sipModeOf(G);
    }
  }
  /** 🧑‍🍳 제자리 당번이 볼 쪽: 손님을 보는 동안은 그 손님 쪽(제자리 방향 ±LOOK_MAX 안), 아니면 제자리 방향 */
  staffYaw(G, dt) {
    const home = G.home[2], L = G.look; if (!L) return home;
    const T = this.g.get(L.id); if ((L.t -= dt) <= 0 || !T || T.leaving) { G.look = null; return home; }
    let d = Math.atan2(T.x - G.x, T.z - G.z) - home; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    return home + Math.max(-PL.LOOK_MAX, Math.min(PL.LOOK_MAX, d));
  }
  /** 화면에 보이는 머리 아이콘: 잠깐 뜨는 아이콘(✨ 다 나음 · 동작 중 ☕)이 먼저, 아니면 자리 아이콘 */
  iconOf(G) { return G.leaving ? "👋" : G.flash?.icon || G.acts[0]?.icon || (G.cup && (G.role === "seat" || G.role === "stand") ? "☕" : G.icon) || ""; }
}
const plTurn = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * Math.min(1, k); };
