// 들여다보기 사건 버퍼(순수, 메모리만 · 저장 안 함): 건물 안에서 실제로 일어난 일(World 알림)을 건물마다 최근 PEEK_KEEP개만 쌓음.
//  · 들여다보는 화면(render/peek.js)은 여기 있는 사건만 동작·말풍선으로 보여 줌(가짜 활동 없음). 알림이 없는 일은 표에 넣지 않음
//  · 안 볼 때 비용: 알림 한 번에 배열 push 하나. 다시 불러오면 비어 있음(첫 화면이 빌 수 있음)
//  · 어느 건물인지: 알림에 b가 있으면 그것, 없으면 그 갈매미가 지금 들어가 있는 건물(heal은 안에 있을 때 불림).
//    inside: 알림의 b가 다른 건물(집 사기의 집)이면 그 갈매미가 있는 건물로만 셈 → 시장·은행 창구 거래는 안에서 했을 때만(건물이 없어져 문 앞에서 한 거래는 안 셈)
import { josa } from "../util.js";
import { BUILDINGS } from "../data/catalog.js";
import { dealLook } from "./counter.js";
import { DRINKS } from "./shift.js";
import { BOOKS } from "./shift.js";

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
  // 🛒🏦 시장·은행 창구(world/counter.js)
  dealQueue: ({ u, kind, n }) => ({ u, say: dealLook({ kind, n }).say, inside: true }),
  dealServe: ({ u, to, b }) => ({ u, to, say: BUILDINGS[b?.defId]?.bank ? "🏦 다음 손님 오세요" : "🛒 다음 손님 오세요" }),
  market: ({ u, kind, coins, loan, down }) => kind === "sell" ? { u, say: coins > 0 ? `🪵 재료 팔았어요 🪙${coins}` : "🪵 오늘은 못 팔았어요", inside: true }
    : kind === "house" ? { u, say: loan > 0 ? `🏠 대출 🪙${loan} 받아 집 샀어요` : `🏠 집 샀어요 🪙${down}`, inside: true }
    : kind === "share" ? { u, say: "🏡 같이 살게 됐어요", inside: true } : null,
  stashSale: ({ u, coins, cut }) => ({ u, say: `🎒 소지품 팔았어요 🪙${coins - cut}`, inside: true }),
  bank: ({ u, coins }) => ({ u, say: coins > 0 ? `🪵 재료 팔았어요 🪙${coins}` : "🪵 오늘은 못 팔았어요", inside: true }),
  fetch: ({ u, n }) => ({ u, say: `🧱 자재 ${n}개 받았어요`, inside: true }),
  bankSave: ({ u, n }) => ({ u, say: n > 0 ? `🪙${n} 맡겼어요` : `🪙${-n} 찾았어요`, inside: true }),
  keeperIn: ({ u }) => ({ u, say: "🛒 창구 열게요" }),
  bankerIn: ({ u }) => ({ u, say: "🏦 창구 열게요" }),
  // 🥐📚♨️🎵🖼️🐠 들르는 곳·수족관(3단계): 들어옴(enterBuilding의 visitIn) · 빵 한 조각(World.buyBread의 bread)
  visitIn: ({ u, b, act, bread }) => bread ? null : { u, say: act === "warm" ? "🥶 몸 녹이러 왔어요" : act === "sick" ? "🤧 따뜻한 데서 쉴래요" : VISIT_SAY[b?.defId] || "😊 들렀어요" },
  bread: ({ u, price }) => ({ u, say: `🥐 빵 한 조각 🪙${price}` }),
  // 🙋 카페 거들기 판(World.stepShift·shiftAct, 판이 있을 때만 알림): 주문 그림 · 받은 잔 · 늦어서 넘김
  shiftOrder: ({ u, drink }) => ({ u, say: `💭 ${DRINKS[drink]?.icon || "☕"}` }),
  shiftCup: ({ u, drink }) => ({ u, say: `${DRINKS[drink]?.icon || "☕"} 고마워요` }),
  shiftPass: ({ u }) => ({ u, say: "괜찮아요 ♪" }),
  // 📚 도서관 · 🎭 공연장 거들기 판(3단계 갈래 가, 판이 있을 때만 알림): 반납한 책 · 제자리에 꽂힌 책 · 연속 박자에 신난 손님
  shiftBook: ({ u, book }) => ({ u, say: `${BOOKS[book]?.icon || "📚"} 다 읽었어요` }),
  shiftShelf: ({ u }) => ({ u, say: "📖 고마워요" }),
  shiftCheer: ({ u }) => ({ u, say: "🎶 신나요" }),
  // 🏦 은행 거들기 판(3단계, World.stepShiftTask·shiftTask): 손님이 내민 금액 · 딱 맞게 셈(📮 편지는 받는 갈매미가 우체국 밖이라 이 버퍼에 남지 않음 — inside)
  shiftTaskAsk: ({ u, kind, n }) => kind === "bank" ? { u, say: `🪙 ${n} 세어 주세요` } : null,
  shiftTaskDone: ({ u, kind }) => kind === "bank" ? { u, say: "🪙 딱 맞아요 ♪" } : { u, say: "💌 편지 왔다 ♪", inside: true },
};
/** 들르는 곳에 들어올 때 말(그 건물에서 실제로 하는 일: catalog visit) */
export const VISIT_SAY = { bakery: "🥐 빵 사러 왔어요", library: "📚 책 읽으러 왔어요", bathhouse: "♨️ 몸 담그러 왔어요", stage: "🎵 노래하러 왔어요", museum: "🖼️ 구경하러 왔어요", aquarium: "🐠 물고기 보러 왔어요" };
/** 손님이 창구에서 한 거래(들여다보기에서 창구 앞에 서서 보여 줌) */
export const DEAL_DONE = new Set(["market", "stashSale", "bank", "fetch", "bankSave"]);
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
    case "dealQueue": return `${josa(n, "이", "가")} 창구에 줄을 섰어요`;
    case "dealServe": return `${josa(n, "이", "가")} 손님을 받았어요`;
    case "market": return (e.say || "").startsWith("🪵 재료 팔") ? `${josa(n, "이", "가")} 재료를 팔았어요` : (e.say || "").startsWith("🏡") ? `${josa(n, "이", "가")} 같이 살 집을 구했어요` : (e.say || "").startsWith("🏠") ? `${josa(n, "이", "가")} 집을 샀어요` : `${josa(n, "이", "가")} 창구에 들렀어요`;
    case "stashSale": return `${josa(n, "이", "가")} 소지품을 팔았어요`;
    case "bank": return `${josa(n, "이", "가")} 재료를 팔았어요`;
    case "fetch": return `${josa(n, "이", "가")} 자재를 받아 갔어요`;
    case "bankSave": return (e.say || "").includes("맡겼") ? `${josa(n, "이", "가")} 예금을 맡겼어요` : `${josa(n, "이", "가")} 예금을 찾았어요`;
    case "keeperIn": return `${josa(n, "이", "가")} 시장 창구에 섰어요`;
    case "bankerIn": return `${josa(n, "이", "가")} 창구에 섰어요`;
    case "visitIn": return `${josa(n, "이", "가")} 들어왔어요`;
    case "bread": return `${josa(n, "이", "가")} 빵을 한 조각 샀어요`;
    case "shiftOrder": return `${josa(n, "이", "가")} 주문했어요`;
    case "shiftCup": return `${josa(n, "이", "가")} 잔을 받았어요`;
    case "shiftPass": return `${josa(n, "이", "가")} 주문을 넘겼어요`;
    case "shiftBook": return `${josa(n, "이", "가")} 책을 반납했어요`;
    case "shiftShelf": return `${josa(n, "이", "가")} 책을 꽂아 줘서 고맙대요`;
    case "shiftCheer": return `${josa(n, "이", "가")} 신나게 노래했어요`;
    case "shiftTaskAsk": return `${josa(n, "이", "가")} 동전을 내밀었어요`;
    case "shiftTaskDone": return (e.say || "").startsWith("💌") ? `${josa(n, "이", "가")} 편지를 받았어요` : `${josa(n, "이", "가")} 동전을 맞게 받았어요`;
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
    const b = (e.inside ? null : arg.b) || (e.u.insideBuildingId && world.buildings.get(e.u.insideBuildingId)); if (!b) return null;
    const rec = { ev, id: ++this.seq, t: world.time || 0, b: b.id, uId: e.u.unitId, name: e.u.name, toId: e.to?.unitId ?? null, say: e.say, by: e.by || null };
    let list = this.by.get(b.id); if (!list) this.by.set(b.id, list = []);
    list.push(rec); while (list.length > PEEK_KEEP) list.shift(); return rec;
  }
  /** 이 건물의 최근 사건(오래된 것 먼저) */
  of(bId) { return this.by.get(bId) || []; }
  /** since 번호 뒤에 생긴 사건 */
  after(bId, since) { return this.of(bId).filter(e => e.id > since); }
}
