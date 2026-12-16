// 공공 건물 안(들여다보기) 배치: 건물 종류마다 정해진 읽기 전용 데이터(순수, node로 시험).
//  · 저장에 넣지 않음: 집 방(world/furniture.js room)은 b.interior를 고쳐 쓰지만, 공공 건물은 여기 표만 읽음(b.interior·저장 그대로). F.room(b)를 공공 건물에 부르지 않음
//  · 크기는 catalog interior와 같음(카페 8×6 · 일반병원 7×5 · 종합병원 8×6 · 시장 6×5 · 은행 8×6). 1칸 = 1 m. 좌표: x 오른쪽, z 앞(카메라 쪽), 칸 (x, z)의 가운데 = x + 0.5
//  · 현관은 왼쪽 벽(W) 앞쪽(집 방과 같음), 카메라는 앞·오른쪽에서 봄 → 카운터·침대는 뒤 벽(N)을 따라
//  · fixtures: 그림 전용 붙박이(카운터·약장·접수대 …) — 걷지 못하는 칸(block)과 높이(h, m). 앞쪽 높은 것은 그리지 않거나 반투명(render/peek.js)
//  · furniture: 기존 가구 모양(FURNITURE id) 재사용. rot: 앞면 0 = +z, 1 = −x, 2 = −z, 3 = +x
//  · text "@prices"·"@stock" 판·상자: 열 때 마을 값으로 그림(render/peek.js — 지금 사는 값 · 상인·은행 창고 수, 지어낸 값 없음)
//  · spots: 갈매미가 서는 자리 [x, z, yaw] (yaw: 모델이 (sin yaw, cos yaw) 쪽을 봄 — 0 = 앞(+z), π = 뒤(−z))
import { BUILDINGS, FURNITURE } from "../data/catalog.js";

const IN_N = Math.PI, IN_E = Math.PI / 2, IN_W = -Math.PI / 2, IN_S = 0;   // 바라보는 쪽: 뒤 · 오른쪽 · 왼쪽 · 앞
const IN_DOOR = -0.7;   // 앞과 왼쪽 사이(왼쪽 벽 앞쪽 현관을 비스듬히 봄 — 카메라에서 얼굴이 보이고 손님 오는 쪽을 봄)
const inFsize = (id, rot = 0) => { const f = FURNITURE[id].footprint; return rot % 2 ? { w: f.d, d: f.w } : { w: f.w, d: f.d }; };
/** 의자에 앉을 자리(의자 가운데, 의자 앞면 쪽을 봄) */
const inSeatOf = (x, z, rot) => [x + 0.5, z + 0.5, -rot * Math.PI / 2, "chair"];

export const INTERIORS = {
  cafe: {
    name: "카페", w: 8, d: 6, wallpaper: "mint", floor: "wood", door: { wall: "W", at: 5 },
    fixtures: [
      { k: "counter", x: 1, z: 1, w: 4, d: 1, h: 0.62, color: 0x8a5a36, top: 0xe9d8b8 },          // 카운터(낮게 0.62 m: 뒤의 바리스타가 가리지 않게)
      { k: "machine", x: 3.6, z: 1.1, w: 0.5, d: 0.45, h: 0.42, y: 0.62, color: 0x3a3a3a, solid: false },   // 커피 기계(카운터 위)
      { k: "pot", x: 1.25, z: 1.25, r: 0.17, h: 0.24, y: 0.62, color: 0xc8643c, solid: false },      // 코코아 주전자(카운터 위)
      { k: "shelf", x: 1, z: 0, w: 4, d: 0.25, h: 0.06, y: 1.55, color: 0xa8774a, solid: false },   // 뒤 벽 컵 선반(머리 위라 길을 안 막음)
      { k: "menu", x: 2, z: 0, w: 2, d: 0.05, h: 0.55, y: 1.75, text: "☕ 코코아 🪙2", solid: false },
    ],
    furniture: [
      { id: "table", x: 4, z: 3, rot: 0 }, { id: "chair", x: 3, z: 3, rot: 3 }, { id: "chair", x: 5, z: 3, rot: 1 },
      { id: "table", x: 6, z: 4, rot: 0 }, { id: "chair", x: 7, z: 4, rot: 1 }, { id: "chair", x: 6, z: 5, rot: 2 },
      { id: "sofa", x: 7, z: 1, rot: 1 }, { id: "floorLamp", x: 7, z: 0, rot: 0 }, { id: "plant", x: 6, z: 0, rot: 0 }, { id: "rug", x: 3, z: 4, rot: 0 },
    ],
    spots: {
      staff: [[2.5, 0.5, IN_S], [3.6, 0.5, IN_S]],                   // 바리스타(카운터 뒤, 손님 쪽을 봄)
      serve: [2.5, 2.35, IN_N],                                   // 카운터 앞(한 잔 받는 자리 = 줄 맨 앞)
      queue: [[2.5, 2.35, IN_N], [1.55, 2.9, IN_N], [0.75, 3.6, IN_E], [0.75, 4.45, IN_N]],
      seats: [inSeatOf(3, 3, 3), inSeatOf(5, 3, 1), inSeatOf(7, 4, 1), inSeatOf(6, 5, 2), [7.5, 1.95, IN_W, "sofa"], [7.5, 1.05, IN_W, "sofa"]],
      stand: [[5.6, 2.2, IN_N], [1.6, 4.4, IN_E], [4.6, 5.3, IN_N], [2.6, 5.3, IN_N]],   // 자리가 모자라면 서 있는 곳
    },
    key: [[0.5, 0], [5.5, 3]],                                // 사람이 없을 때 카메라가 맞출 곳(카운터 둘레)
  },
  clinic: {
    name: "일반병원", w: 7, d: 5, wallpaper: "sky", floor: "tile", door: { wall: "W", at: 4 },
    fixtures: [
      { k: "desk", x: 1, z: 3, w: 1, d: 1, h: 0.62, color: 0xf3ead8, top: 0x9fd3e6 },              // 접수대
      { k: "cross", x: 3, z: 0, w: 0.6, d: 0.05, h: 0.6, y: 1.65, text: "➕", color: 0xe05a5a, solid: false },
    ],
    furniture: [
      { id: "bed", x: 2, z: 0, rot: 0 }, { id: "bed", x: 4, z: 0, rot: 0 }, { id: "bed", x: 6, z: 0, rot: 0 },
      { id: "wardrobe", x: 0, z: 0, rot: 0 }, { id: "chair", x: 5, z: 4, rot: 2 }, { id: "chair", x: 6, z: 4, rot: 2 }, { id: "plant", x: 0, z: 3, rot: 0 },
    ],
    spots: {
      beds: [[2, 0], [4, 0], [6, 0]],                          // 침대 칸(왼쪽 위). 환자 i → 침대 i
      bedside: [[3.25, 1.2, IN_W], [5.25, 1.2, IN_W], [5.75, 2.3, IN_N]],   // 의사가 약을 주러 서는 곳(침대 i 옆)
      staff: [[3.5, 2.5, IN_DOOR]],                               // 당번 의사 기본 자리(방 가운데, 침대 쪽 보다 앞) · 문(왼쪽 앞) 쪽을 보고 섬(들어오는 환자를 맞음)
      cabinet: [0.5, 1.3, IN_N],                                  // 약장 앞(약을 꺼냄)
      desk: [1.5, 2.3, IN_S],                                     // 접수대 앞(진료비)
      seats: [inSeatOf(5, 4, 2), inSeatOf(6, 4, 2)],
      stand: [[3.5, 3.6, IN_N], [2.5, 3.6, IN_N], [4.5, 3.0, IN_N]],
    },
    key: [[1.5, 0], [6.5, 2.5]],
  },
  hospital: {
    name: "종합병원", w: 8, d: 6, wallpaper: "sky", floor: "tile", door: { wall: "W", at: 5 },
    fixtures: [
      { k: "desk", x: 1, z: 4, w: 2, d: 1, h: 0.62, color: 0xf3ead8, top: 0x9fd3e6 },
      { k: "cross", x: 3.7, z: 0, w: 0.6, d: 0.05, h: 0.6, y: 1.75, text: "➕", color: 0xe05a5a, solid: false },
    ],
    furniture: [
      { id: "bed", x: 1, z: 0, rot: 0 }, { id: "bed", x: 2, z: 0, rot: 0 }, { id: "bed", x: 3, z: 0, rot: 0 },
      { id: "bed", x: 5, z: 0, rot: 0 }, { id: "bed", x: 6, z: 0, rot: 0 }, { id: "bed", x: 7, z: 0, rot: 0 },
      { id: "wardrobe", x: 0, z: 0, rot: 0 }, { id: "chair", x: 6, z: 5, rot: 2 }, { id: "chair", x: 7, z: 5, rot: 2 }, { id: "plant", x: 0, z: 4, rot: 0 },
    ],
    spots: {
      beds: [[1, 0], [2, 0], [3, 0], [5, 0], [6, 0], [7, 0]],
      bedside: [[1.5, 2.35, IN_N], [2.5, 2.35, IN_N], [3.5, 2.35, IN_N], [5.5, 2.35, IN_N], [6.5, 2.35, IN_N], [7.5, 2.35, IN_N]],
      staff: [[4.5, 2.8, IN_DOOR]],                               // 당번 의사(문 쪽을 보고 섬)
      cabinet: [0.5, 1.3, IN_N],
      desk: [2, 3.35, IN_S],
      seats: [inSeatOf(6, 5, 2), inSeatOf(7, 5, 2)],
      stand: [[4.5, 4.2, IN_N], [3.5, 4.4, IN_N], [5.5, 3.6, IN_N]],
    },
    key: [[0.5, 0], [7.5, 3]],
  },
  market: {                                                   // 🛒 시장: 뒤 벽 판매대(시장 당번 자리) · 사는 값 판 · 오른쪽 오늘 산 재료 상자 · 앞 오른쪽 작업대(예전 상인 다듬기, 지금은 꾸밈)
    name: "시장", w: 6, d: 5, wallpaper: "cream", floor: "wood", door: { wall: "W", at: 4 },
    fixtures: [
      { k: "counter", x: 1, z: 1, w: 4, d: 1, h: 0.6, color: 0x9a6a3e, top: 0xe8cf9e },             // 판매대(낮게: 뒤의 상인이 가리지 않게)
      { k: "awning", x: 1, z: 0, w: 4, d: 0.55, h: 0.08, y: 2.05, color: 0xd9574a, solid: false },   // 차양(머리 위)
      { k: "board", x: 1.4, z: 0, w: 3.2, d: 0.05, h: 0.5, y: 1.42, text: "@prices", solid: false },   // 사는 값 판(지금 시장 값)
      { k: "crates", x: 5, z: 0, w: 1, d: 2, h: 0.25, color: 0xb98a55, stock: "today", solid: true },   // 오늘 창구에서 산 재료 상자(상인 B안, World.rawTodayInfo 수만큼 쌓임)
      { k: "bench", x: 5, z: 3, w: 1, d: 1, h: 0.58, color: 0x7a5232, top: 0xc49a6c },              // 작업대(상인이 다듬는 곳)
    ],
    furniture: [
      { id: "chair", x: 3, z: 4, rot: 2 }, { id: "chair", x: 4, z: 4, rot: 2 }, { id: "plant", x: 5, z: 4, rot: 0 },
    ],
    spots: {
      staff: [[2.5, 0.5, IN_S]],                                  // 시장 당번(판매대 뒤, 손님 쪽을 봄)
      work: [4.5, 3.5, IN_E],                                     // 작업대 앞(다듬기)
      serve: [2.5, 2.35, IN_N],                                   // 판매대 앞(줄 맨 앞)
      queue: [[2.5, 2.35, IN_N], [1.55, 2.95, IN_N], [0.7, 3.55, IN_E], [1.7, 3.75, IN_N]],
      seats: [inSeatOf(3, 4, 2), inSeatOf(4, 4, 2)],
      stand: [[3.7, 3.1, IN_N], [4.5, 2.3, IN_W], [0.6, 1.4, IN_E]],
    },
    key: [[0.5, 0], [5.5, 3.5]],
  },
  bank: {                                                     // 🏦 공식은행: 유리 칸막이 창구(은행원 자리) · 뒤 벽 금고 문 · 오른쪽 창고 선반(은행 창고 재료 수만큼) · 앞 오른쪽 소파(몸 녹이는 갈매미)
    name: "공식은행", w: 8, d: 6, wallpaper: "cream", floor: "tile", door: { wall: "W", at: 5 },
    fixtures: [
      { k: "counter", x: 1, z: 1, w: 5, d: 1, h: 0.62, color: 0xd9cdb8, top: 0x6f8fa8 },              // 창구
      { k: "glass", x: 1, z: 1.45, w: 5, d: 0.04, h: 0.5, y: 0.62, color: 0xbfe3f2, opacity: 0.35, solid: false },   // 유리 칸막이
      { k: "sign", x: 2.2, z: 0, w: 2.4, d: 0.05, h: 0.5, y: 1.6, text: "🏦 창구", solid: false },
      { k: "vault", x: 6.1, z: 0, w: 1.3, d: 0.15, h: 1.5, color: 0x8c8f99, top: 0xd8b84a },          // 둥근 금고 문 자리(뒤 벽)
      { k: "stock", x: 7, z: 1, w: 1, d: 3, h: 0.25, color: 0xa8774a, stock: "bank", solid: true },  // 은행 창고 선반(나무·돌·철 수만큼 상자)
    ],
    furniture: [
      { id: "sofa", x: 5, z: 5, rot: 2 }, { id: "plant", x: 7, z: 5, rot: 0 }, { id: "plant", x: 7, z: 0, rot: 0 }, { id: "floorLamp", x: 4, z: 5, rot: 0 },
    ],
    spots: {
      staff: [[3.0, 0.5, IN_S], [4.6, 0.5, IN_S]],               // 은행원(창구 뒤)
      serve: [3.0, 2.35, IN_N],                                   // 창구 앞(줄 맨 앞)
      queue: [[3.0, 2.35, IN_N], [2.1, 2.95, IN_N], [1.3, 3.55, IN_N], [0.7, 4.3, IN_E]],
      seats: [[5.5, 5.5, IN_N, "sofa"], [6.5, 5.5, IN_N, "sofa"]],
      stand: [[5.5, 3.2, IN_N], [4.5, 3.9, IN_N], [6.4, 2.6, IN_N]],
    },
    key: [[0.5, 0], [7.5, 3.5]],
  },
  // ---- 3단계: 들르는 곳(catalog visit) + 수족관. 일꾼 자리 없음(직업이 없음). 갈매미 자리는 시뮬 상태만 봄(render/peekLife.js)
  bakery: {                                                   // 🥐 베이커리: 뒤 벽 오븐 · 빵 진열대(빵 한 조각 = 실제 buyBread 알림 bread) · 작은 탁자
    name: "베이커리", w: 6, d: 5, wallpaper: "cream", floor: "wood", door: { wall: "W", at: 4 },
    fixtures: [
      { k: "counter", x: 1, z: 1, w: 3, d: 1, h: 0.62, color: 0xb07a4a, top: 0xf3e3c3 },             // 빵 진열대
      { k: "glass", x: 1, z: 1.05, w: 3, d: 0.9, h: 0.3, y: 0.62, color: 0xd8f0f7, opacity: 0.3, solid: false },   // 유리 덮개
      { k: "loaves", x: 1.2, z: 1.3, w: 2.6, d: 0.4, y: 0.62, color: 0xd99a4e, solid: false },         // 진열대 안 빵(그림)
      { k: "menu", x: 2.6, z: 0, w: 2.2, d: 0.05, h: 0.5, y: 1.65, text: "@bread", solid: false },     // 빵 값(World BREAD_PRICE)
    ],
    furniture: [
      { id: "oven", x: 1, z: 0, rot: 0 }, { id: "oven", x: 2, z: 0, rot: 0 }, { id: "plant", x: 0, z: 0, rot: 0 },
      { id: "table", x: 3, z: 3, rot: 0 }, { id: "chair", x: 2, z: 3, rot: 3 }, { id: "chair", x: 4, z: 3, rot: 1 },
      { id: "table", x: 5, z: 2, rot: 0 }, { id: "chair", x: 5, z: 3, rot: 2 }, { id: "plant", x: 0, z: 1, rot: 0 },
    ],
    spots: {
      serve: [2.5, 2.35, IN_N],                                   // 진열대 앞(빵 한 조각 받는 자리)
      seats: [inSeatOf(2, 3, 3), inSeatOf(4, 3, 1), inSeatOf(5, 3, 2)],
      stand: [[1.5, 2.6, IN_N], [3.5, 4.4, IN_N], [4.5, 2.2, IN_W], [1.4, 3.6, IN_E]],
    },
    key: [[0.5, 0], [5.5, 3.5]],
  },
  library: {                                                  // 📚 도서관: 뒤 벽 책장 네 개 · 읽는 탁자 둘
    name: "도서관", w: 8, d: 6, wallpaper: "cream", floor: "wood", door: { wall: "W", at: 5 },
    fixtures: [
      { k: "sign", x: 3, z: 0, w: 2, d: 0.05, h: 0.45, y: 1.85, text: "📚 쉿", solid: false },
    ],
    furniture: [
      { id: "bookshelf", x: 0, z: 0, rot: 0 }, { id: "bookshelf", x: 2, z: 0, rot: 0 }, { id: "bookshelf", x: 4, z: 0, rot: 0 }, { id: "bookshelf", x: 6, z: 0, rot: 0 },
      { id: "table", x: 2, z: 3, rot: 0 }, { id: "chair", x: 1, z: 3, rot: 3 }, { id: "chair", x: 3, z: 3, rot: 1 },
      { id: "table", x: 5, z: 3, rot: 0 }, { id: "chair", x: 4, z: 3, rot: 3 }, { id: "chair", x: 6, z: 3, rot: 1 },
      { id: "rug", x: 2, z: 4, rot: 0 }, { id: "floorLamp", x: 7, z: 3, rot: 0 }, { id: "plant", x: 7, z: 5, rot: 0 },
    ],
    spots: {
      shelf: [[1, 1.35, IN_N], [3, 1.35, IN_N], [5, 1.35, IN_N], [7, 1.35, IN_N]],   // 책장 앞(책 고르기)
      seats: [inSeatOf(1, 3, 3), inSeatOf(3, 3, 1), inSeatOf(4, 3, 3), inSeatOf(6, 3, 1)],
      stand: [[2.5, 2.2, IN_N], [5.5, 2.2, IN_N], [3.5, 5.3, IN_N], [5.5, 5.3, IN_N]],
    },
    key: [[0.5, 0], [7.5, 3.5]],
  },
  bathhouse: {                                                // ♨️ 목욕탕: 가운데 둥근 탕(들어간 갈매미는 물에 잠김) · 사물함 · 쉬는 긴 의자
    name: "목욕탕", w: 8, d: 6, wallpaper: "sky", floor: "tile", door: { wall: "W", at: 5 },
    fixtures: [
      { k: "tub", x: 4.5, z: 2.5, r: 1.75, h: 0.42, color: 0xb9b2a6, solid: false },              // 탕 둘레(돌)
      { k: "water", x: 4.5, z: 2.5, r: 1.55, h: 0.03, y: 0.42, color: 0x6fc3dc, opacity: 0.85, solid: false },
      { k: "steam", x: 4.5, z: 2.5, r: 1.2, solid: false },                                     // 김(그림)
      { k: "sign", x: 3.4, z: 0, w: 2.2, d: 0.05, h: 0.5, y: 1.8, text: "♨️ 목욕탕", solid: false },
    ],
    furniture: [
      { id: "wardrobe", x: 0, z: 0, rot: 0 }, { id: "wardrobe", x: 1, z: 0, rot: 0 }, { id: "plant", x: 7, z: 0, rot: 0 },
      { id: "sofa", x: 6, z: 5, rot: 2 }, { id: "plant", x: 0, z: 3, rot: 0 },
    ],
    spots: {
      tub: [0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * Math.PI * 2 + 0.5; return [4.5 + Math.sin(a) * 0.95, 2.5 + Math.cos(a) * 0.95, a + Math.PI]; }),   // 탕 안(가운데를 봄)
      seats: [[6.5, 5.5, IN_N, "sofa"], [7.5, 5.5, IN_N, "sofa"]],
      stand: [[1.5, 2.5, IN_E], [1.5, 4.4, IN_E], [4.5, 5.3, IN_N]],
    },
    key: [[2.5, 0.5], [6.5, 4.5]],
  },
  stage: {                                                    // 🎵 야외공연장(지붕·벽 없음): 뒤쪽 무대 단 · 앞쪽 객석. 안에 둘 이상 있을 때만 무대에서 노래
    name: "야외공연장", w: 8, d: 6, wallpaper: "cream", floor: "wood", floorColor: 0x9cc77a, door: { wall: "W", at: 5 }, open: true,
    fixtures: [
      { k: "platform", x: 1, z: 0, w: 6, d: 2, h: 0.3, color: 0xa8743f, top: 0xcf9f68 },          // 무대 단(위에 서면 0.3 m 높이)
      { k: "curtain", x: 1, z: 0, w: 6, d: 0.12, h: 2.0, y: 0.3, color: 0xb8443c, solid: false },  // 뒤 막
      { k: "sign", x: 2.9, z: 0.15, w: 2.2, d: 0.05, h: 0.45, y: 2.0, text: "🎵 노래 무대", solid: false },
    ],
    furniture: [
      { id: "chair", x: 2, z: 4, rot: 2 }, { id: "chair", x: 3, z: 4, rot: 2 }, { id: "chair", x: 4, z: 4, rot: 2 }, { id: "chair", x: 5, z: 4, rot: 2 }, { id: "chair", x: 6, z: 4, rot: 2 },
      { id: "plant", x: 0, z: 0, rot: 0 }, { id: "plant", x: 7, z: 0, rot: 0 },
    ],
    raise: { x: 1, z: 0, w: 6, d: 2, h: 0.3 },                  // 무대 위 높이(갈매미 y)
    spots: {
      sing: [[3.5, 1.3, IN_S], [4.5, 1.3, IN_S], [2.5, 1.3, IN_S], [5.5, 1.3, IN_S], [1.5, 1.3, IN_S], [6.5, 1.3, IN_S]],   // 무대 위(객석을 봄)
      seats: [inSeatOf(4, 4, 2), inSeatOf(3, 4, 2), inSeatOf(5, 4, 2), inSeatOf(2, 4, 2), inSeatOf(6, 4, 2)],
      stand: [[3.5, 2.6, IN_N], [4.5, 5.3, IN_N], [6.5, 2.6, IN_N]],
    },
    key: [[0.5, 0], [7.5, 4.5]],
  },
  museum: {                                                   // 🖼️ 박물관: 벽을 따라 진열대 자리 16개 — 실제로 기증한 물고기(world.donated)만 올림(render/peek.js)
    name: "박물관", w: 8, d: 8, wallpaper: "cream", floor: "tile", door: { wall: "W", at: 7 },
    fixtures: [
      ...[1, 2, 3, 4, 5, 6].map(x => ({ k: "pedestal", x, z: 0, w: 1, d: 1, h: 0.9, color: 0xe8e0d0, top: 0xc9b98f, face: "S" })),
      ...[1, 2, 3, 4, 5].map(z => ({ k: "pedestal", x: 7, z, w: 1, d: 1, h: 0.9, color: 0xe8e0d0, top: 0xc9b98f, face: "W" })),
      ...[1, 2, 3, 4, 5].map(z => ({ k: "pedestal", x: 0, z, w: 1, d: 1, h: 0.9, color: 0xe8e0d0, top: 0xc9b98f, face: "E" })),
      { k: "sign", x: 2.6, z: 0, w: 2.8, d: 0.05, h: 0.45, y: 2.0, text: "@donated", solid: false },
    ],
    furniture: [
      { id: "sofa", x: 3, z: 4, rot: 0 }, { id: "plant", x: 0, z: 0, rot: 0 }, { id: "plant", x: 7, z: 0, rot: 0 }, { id: "plant", x: 7, z: 7, rot: 0 }, { id: "rug", x: 3, z: 2, rot: 0 },
    ],
    spots: {
      seats: [[3.5, 4.5, IN_S, "sofa"], [4.5, 4.5, IN_S, "sofa"]],
      stand: [[2.5, 6.2, IN_N], [5.5, 6.2, IN_N], [4.5, 6.6, IN_N]],
    },
    key: [[0.5, 0], [7.5, 5.5]],
  },
  aquarium: {                                                 // 🐠 수족관: 뒤 벽 큰 수조 — 실제로 기증한 물고기(world.donated)만 헤엄침 · 앞쪽 긴 의자
    name: "수족관", w: 7, d: 5, wallpaper: "sky", floor: "tile", door: { wall: "W", at: 4 },
    fixtures: [
      { k: "tankBase", x: 1, z: 0, w: 5, d: 1, h: 0.35, color: 0x3d5a73 },
      { k: "tank", x: 1, z: 0.05, w: 5, d: 0.9, h: 1.45, y: 0.35, color: 0xbfe9f5, opacity: 0.22, solid: false },
      { k: "sign", x: 2.3, z: 0, w: 2.4, d: 0.05, h: 0.4, y: 2.0, text: "@donated", solid: false },
    ],
    furniture: [
      { id: "sofa", x: 3, z: 3, rot: 2 }, { id: "plant", x: 0, z: 0, rot: 0 }, { id: "plant", x: 6, z: 0, rot: 0 }, { id: "plant", x: 6, z: 4, rot: 0 },
    ],
    view: [[1.6, 1.5, IN_N], [2.6, 1.6, IN_N], [3.6, 1.5, IN_N], [4.6, 1.6, IN_N], [5.5, 1.5, IN_N], [3.1, 2.4, IN_N]],   // 수조 앞 구경 자리
    spots: {
      seats: [[3.5, 3.5, IN_N, "sofa"], [4.5, 3.5, IN_N, "sofa"]],
      stand: [[1.5, 2.6, IN_N], [5.5, 2.6, IN_N], [2.5, 4.4, IN_N]],
    },
    key: [[0.5, 0], [6.5, 3.5]],
  },
};
// 박물관 진열대 앞 구경 자리(진열대 하나 앞 칸): 뒤 벽 → 뒤를 봄 · 오른쪽 벽 → 오른쪽 · 왼쪽 벽 → 왼쪽
INTERIORS.museum.view = INTERIORS.museum.fixtures.filter(f => f.k === "pedestal").map(f => f.face === "S" ? [f.x + 0.5, 1.7, IN_N] : f.face === "W" ? [6.3, f.z + 0.5, IN_E] : [1.7, f.z + 0.5, IN_W]);
/** 전시(박물관 진열대 · 수족관 수조): 기증한 물고기만(fishList 순서) → [{ fish, slot, spot 구경 자리 }]. 박물관은 진열대 하나에 한 종, 수족관은 수조 앞 자리를 돌려 씀 */
export function exhibitsOf(defId, donated, fishList) {
  const L = INTERIORS[defId]; if (!L?.view) return [];
  const got = fishList.filter(f => donated?.[f.id]);
  if (defId === "museum") return got.slice(0, L.view.length).map((fish, i) => ({ fish, slot: i, spot: L.view[i] }));
  return got.map((fish, i) => ({ fish, slot: i, spot: L.view[i % L.view.length] }));
}
/** 들여다볼 수 있는 건물 종류(카페·일반병원·종합병원 · 2단계 시장·은행 · 3단계 베이커리·도서관·목욕탕·야외공연장·박물관·수족관) */
export const PEEKABLE = new Set(Object.keys(INTERIORS));
export const interiorOf = defId => INTERIORS[defId] || null;
/** 들여다볼 수 있나: 표에 있고 다 지은 건물 */
export const canPeek = (w, b) => !!b && PEEKABLE.has(b.defId) && !!w?.isDone?.(b);
/** 문 앞 칸(현관 안쪽 첫 칸) */
export function peekDoorCell(L) { const { wall, at } = L.door; return wall === "W" ? [0, at] : wall === "E" ? [L.w - 1, at] : wall === "N" ? [at, 0] : [at, L.d - 1]; }
/** 들어오고 나가는 자리(문 앞 칸 가운데, 방 안쪽을 봄) */
export function entrySpot(L) { const [x, z] = peekDoorCell(L), yaw = { W: IN_E, E: IN_W, N: IN_S, S: IN_N }[L.door.wall]; return [x + 0.5, z + 0.5, yaw]; }

/** 걸을 수 있는 칸 지도: 1 = 걸음. 가구(깔개 빼고)·막는 붙박이(solid가 false가 아닌 것)는 막힘 */
export function walkMap(L) {
  const walk = new Uint8Array(L.w * L.d).fill(1), block = (x0, z0, w, d) => { for (let z = Math.floor(z0); z < Math.ceil(z0 + d); z++) for (let x = Math.floor(x0); x < Math.ceil(x0 + w); x++) if (x >= 0 && z >= 0 && x < L.w && z < L.d) walk[z * L.w + x] = 0; };
  for (const f of L.fixtures) if (f.solid !== false) block(f.x, f.z, f.w || 1, f.d || 1);
  for (const o of L.furniture) { if (FURNITURE[o.id]?.layer === "floor") continue; const s = inFsize(o.id, o.rot); block(o.x, o.z, s.w, s.d); }
  return { w: L.w, d: L.d, walk, ok: (x, z) => x >= 0 && z >= 0 && x < L.w && z < L.d && walk[z * L.w + x] === 1 };
}
/** 칸 길찾기(4방향 BFS). 시작·끝 칸이 막혀 있으면(의자 자리·침대) 그 옆 칸까지 찾고 마지막에 그 자리로 들어감. 칸 가운데 목록(끝 = 목적 자리) 또는 null */
export function pathOn(m, fx, fz, tx, tz) {
  const sx = Math.min(m.w - 1, Math.max(0, Math.floor(fx))), sz = Math.min(m.d - 1, Math.max(0, Math.floor(fz))), gx = Math.min(m.w - 1, Math.max(0, Math.floor(tx))), gz = Math.min(m.d - 1, Math.max(0, Math.floor(tz)));
  const goalOk = (x, z) => (x === gx && z === gz) || (!m.ok(gx, gz) && Math.abs(x - gx) + Math.abs(z - gz) === 1 && m.ok(x, z));
  const prev = new Int32Array(m.w * m.d).fill(-2), q = [sz * m.w + sx]; prev[q[0]] = -1; let end = -1;
  for (let i = 0; i < q.length; i++) {
    const c = q[i], x = c % m.w, z = (c - x) / m.w; if (goalOk(x, z)) { end = c; break; }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz, n = nz * m.w + nx; if (nx < 0 || nz < 0 || nx >= m.w || nz >= m.d || prev[n] !== -2) continue; if (!m.ok(nx, nz) && !(nx === gx && nz === gz)) continue; prev[n] = c; q.push(n); }
  }
  if (end < 0) return null;
  const cells = []; for (let c = end; c >= 0; c = prev[c]) cells.push(c); cells.reverse();
  const pts = cells.slice(1).map(c => { const x = c % m.w; return [x + 0.5, (c - x) / m.w + 0.5]; });
  if (pts.length && Math.floor(tx) === Math.floor(pts.at(-1)[0] - 0.5) && Math.floor(tz) === Math.floor(pts.at(-1)[1] - 0.5)) pts.pop();
  pts.push([tx, tz]); return pts;
}
/** 시험·화면용: 이 건물 종류의 칸 수가 catalog interior와 같은가 */
export const sizeMatches = defId => { const L = INTERIORS[defId], c = BUILDINGS[defId]?.interior; return !!L && !!c && c.w === L.w && c.d === L.d; };
