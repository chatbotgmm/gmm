// 들여다보기 사건 버퍼(순수, 메모리만 · 저장 안 함): 건물 안에서 실제로 일어난 일(World 알림)을 건물마다 최근 PEEK_KEEP개만 쌓음.
//  · 들여다보는 화면(render/peek.js)은 여기 있는 사건만 동작·말풍선으로 보여 줌(가짜 활동 없음). 알림이 없는 일은 표에 넣지 않음
//  · 안 볼 때 비용: 알림 한 번에 배열 push 하나. 다시 불러오면 비어 있음(첫 화면이 빌 수 있음)
//  · 어느 건물인지: 알림에 b가 있으면 그것, 없으면 그 갈매미가 지금 들어가 있는 건물(heal은 안에 있을 때 불림)
import { josa } from "../util.js";

export const PEEK_KEEP = 8;
/** 듣는 알림 → 사건 하나(누가 u, 상대 to, 말 say, 그 건물에서만). null이면 버림 */
export const PEEK_EVENTS = {
  cafeQueue: ({ u }) => ({ u, say: "☕ 코코아 한 잔이요" }),
  cocoa: ({ u, price, barista }) => ({ u, say: `☕ 코코아 🪙${price}`, by: barista || null }),
  serve: ({ u, to }) => ({ u, to, say: "☕ 나왔어요" }),
  baristaIn: ({ u }) => ({ u, say: "☕ 카운터 맡을게" }),
  clinicVisit: ({ u, fee }) => ({ u, say: fee ? `🏥 진료비 🪙${fee}` : "🏥 접수했어요" }),
  doctorIn: ({ u }) => ({ u, say: "🩺 진료 시작" }),
  medicine: ({ u, price }) => ({ u, say: price > 0 ? `💊 약값 🪙${price}` : "💊 약 먹었어요" }),
  healed: ({ u, where }) => where === "clinic" || where === "doctor" ? { u, say: "✨ 다 나았다" } : null,
  faintCarried: ({ u }) => ({ u, say: "😵 실려 왔어요" }),
  nightOut: ({ u, spot }) => spot === "cafe" ? { u, say: "🌙 밤 카페" } : null,
};
/** 사건 한 줄(머리 판 「방금」): 갈매미 이름이 앞 */
export function peekLine(e) {
  const n = e.name || "갈매미";
  switch (e.ev) {
    case "cocoa": return e.by ? `${josa(n, "이", "가")} ${e.by}에게 코코아를 받았어요` : `${josa(n, "이", "가")} 코코아를 마셨어요`;
    case "serve": return `${josa(n, "이", "가")} 코코아를 내렸어요`;
    case "cafeQueue": return `${josa(n, "이", "가")} 줄을 섰어요`;
    case "baristaIn": return `${josa(n, "이", "가")} 카운터에 섰어요`;
    case "clinicVisit": return `${josa(n, "이", "가")} 접수하고 누웠어요`;
    case "doctorIn": return `${josa(n, "이", "가")} 진료를 시작했어요`;
    case "medicine": return `${josa(n, "이", "가")} 약을 먹었어요`;
    case "healed": return `${josa(n, "이", "가")} 다 나았어요`;
    case "faintCarried": return `${josa(n, "이", "가")} 쓰러져 실려 왔어요`;
    case "nightOut": return `${josa(n, "이", "가")} 밤 나들이를 왔어요`;
    default: return "";
  }
}

export class PeekLog {
  constructor() { this.by = new Map(); this.seen = new WeakSet(); this.seq = 0; }
  /** 이 마을의 알림을 들음(같은 마을은 한 번만). 새 마을(불러오기)이면 버퍼를 비움 */
  attach(world) {
    if (!world || this.seen.has(world)) return; this.seen.add(world); this.by.clear(); this.world = world;
    for (const ev of Object.keys(PEEK_EVENTS)) world.on(ev, arg => this.note(world, ev, arg));
  }
  note(world, ev, arg) {
    if (world !== this.world) return null;
    const e = PEEK_EVENTS[ev]?.(arg || {}); if (!e?.u) return null;
    const b = arg.b || (e.u.insideBuildingId && world.buildings.get(e.u.insideBuildingId)); if (!b) return null;
    const rec = { ev, id: ++this.seq, t: world.time || 0, b: b.id, uId: e.u.unitId, name: e.u.name, toId: e.to?.unitId ?? null, say: e.say, by: e.by || null };
    let list = this.by.get(b.id); if (!list) this.by.set(b.id, list = []);
    list.push(rec); while (list.length > PEEK_KEEP) list.shift(); return rec;
  }
  /** 이 건물의 최근 사건(오래된 것 먼저) */
  of(bId) { return this.by.get(bId) || []; }
  /** since 번호 뒤에 생긴 사건 */
  after(bId, since) { return this.of(bId).filter(e => e.id > since); }
}
