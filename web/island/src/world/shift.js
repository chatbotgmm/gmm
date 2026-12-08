// 🙋 옆에서 거들기 한 판(미니게임 1단계: 🩺 병원 「숨결 맞추기」 · ♨️ 목욕탕 「탕 온도 맞추기」, 2단계: ☕ 카페 「주문 맞추기」 · 🥐 빵집 「굽기 타이밍」). 순수 계산만(숫자·판단). 굴림 없음.
//  설계: 미니게임 설계 검토 문서 3장(공통 뼈대)·4장(1단계) + 사용자 결정(2026-12-06).
//  · 들어가기: 들여다보기 머리 판 「🙋 내가 맡아 볼래요」 · 건물 카드 data-act="help". 나가기: 그만하기 · Esc · 문 · 시간 끝.
//    당번이 있어도 옆에서 거들 수 있음(사용자 결정). 그래서 "당번이 오면 교대"로 끝나는 길은 없음.
//  · 판 길이: 실제 초. 판 동안 마을 배속은 ×1로 묶음(shiftSteps) — 유료판 ×2·×3이어도. 일시정지는 없음(마을 긴장감은 그대로).
//    그래서 World.update의 dt(마을 초)로 판 시계를 세도 실제 시간과 같음.
//  · 손님은 실제 갈매미뿐(가짜를 만들지 않음). 0마리면 "준비하기"(침대 정리 · 물 데워 두기): 별은 1개까지.
//  · 손님 붙잡기: 판 동안 그 건물 안 손님은 SHIFT_HOLD_MAX초까지 나가지 않고 기다려 줌. 배고프면(HUNGRY 아래) 바로 놓아줌(먹으러 나감).
//  · 실패는 없음: 별 0개여도 "괜찮아요 ♪"와 작은 수고비. 벌은 없음.
//  · 보상(사용자 원문 "긴장감 해소용으로 하는거니까 돈으로 보상을 주자. 많이 주지는 말고"):
//    금고 돈(World.vaultBonus — 새로 찍는 돈, 곧바로 밀린 품삯부터 갚음. 이것은 의도된 효과).
//    한 판에 별 0~3 → SHIFT_PAY 2·4·6·8🪙, 마을 하루(실제 날짜 열쇠, World.petKey) SHIFT_DAY_CAP 36🪙까지.
//    물가 반영: 중앙은행이 켜진 섬은 scaleP(값 × 물가 P) — 품삯(round(2 × P))과 같은 길. 물가가 올라도 한 판의 몫이 품삯 한두 번 정도로 유지됨.
//    너무 짧은 판(SHIFT_PAY_MIN 15초 아래)은 수고비 없음(문 열고 닫기만 되풀이해 돈을 모으지 않게). 정도 없음.
//  · 정: 쓰다듬기 하루 상한(PET_BOND_DAILY)과 따로, 도와준 손님 갈매미마다 한 판에 SHIFT_BOND, 하루 SHIFT_BOND_DAILY 1.5까지.
//  · 저장: 판 상태는 저장하지 않음(닫히면 그냥 끝). 하루 상한 장부 shiftBook { day, coins, bond: { unitId: 오른 정 } }만 저장(예전 저장엔 없음 → 빈 장부).
import { BUILDINGS } from "../data/catalog.js";
import { scaleP } from "./monetary.js";
import { HUNGRY } from "./jobs.js";
import { BODY_NORMAL } from "./climate.js";

export const SHIFT_MIN_SECS = 30, SHIFT_MAX_SECS = 90;
export const SHIFT_PAY = [2, 4, 6, 8];          // 별 0~3개(물가 1 기준). 별 0개도 수고비 조금(벌 없음)
export const SHIFT_DAY_CAP = 36;                // 마을 하루 상한(물가 1 기준) — 별 3개 네 판 반쯤
export const SHIFT_PAY_MIN = 15;                // 이만큼(초) 해야 수고비·정이 나옴
export const SHIFT_BOND = 0.5, SHIFT_BOND_DAILY = 1.5;
export const SHIFT_HOLD_MAX = 30;               // 손님을 붙잡아 두는 최대 초(그 손님이 판 동안 이 건물에서 더 머문 시간)
export const PREP_STARS = 1;                    // 손님 없이 준비만 한 판의 별 상한

/** 판 종류: 건물마다 이름 · 판 길이(실제 초) · 조작. 글에 가운뎃점·괄호 없음 */
export const SHIFT_KINDS = {
  clinic: { icon: "🩺", name: "숨결 맞추기", secs: 45, how: "숨결 방울이 가장 클 때 톡 눌러요", prep: "누운 환자가 없어요. 침대를 톡톡 정리해 둬요", guest: "환자" },
  bath: { icon: "♨️", name: "탕 온도 맞추기", secs: 60, how: "불 지피기를 꾹 누르면 물이 데워지고 떼면 식어요", prep: "손님이 없어요. 물을 알맞게 데워 둬요", guest: "손님" },
  cafe: { icon: "☕", name: "주문 맞추기", secs: 50, how: "주문 그림을 보고 맞는 잔을 톡 눌러요", prep: "손님이 없어요. 컵을 톡톡 닦아 둬요", guest: "손님" },
  bakery: { icon: "🥐", name: "굽기 타이밍", secs: 50, how: "오븐 막대가 노릇한 칸에 오면 꺼내기를 톡 눌러요", prep: "손님이 없어요. 빵 굽기를 연습해 둬요", guest: "손님" },
  library: { icon: "📚", name: "책 제자리 꽂기", secs: 50, how: "책 색을 보고 맞는 책장 칸을 톡 눌러요", prep: "손님이 없어요. 수레에 쌓인 책을 제자리에 꽂아 둬요", guest: "손님" },
  stage: { icon: "🎭", name: "박자 맞추기", secs: 50, how: "내려오는 음표가 줄에 닿을 때 톡 눌러요", prep: "노래하는 손님이 없어요. 무대에서 혼자 박자를 연습해 둬요", guest: "가수" },
  bank: { icon: "🏦", name: "동전 세기", secs: 50, how: "손님이 내민 돈만큼 동전을 톡톡 모아요. 넘치면 처음부터 다시 세요", prep: "손님이 없어요. 동전 묶음을 세어 둬요", guest: "손님" },
  post: { icon: "📮", name: "편지 나누기", secs: 45, how: "편지 받는 갈매미 이름을 보고 그 집 칸에 톡 넣어요", prep: "편지 칸을 나눌 집이 아직 모자라요. 편지에 우표를 톡톡 붙여 둬요", guest: "받는 갈매미", island: true },
};
/** 이 건물에서 할 수 있는 판 종류(없으면 null) */
export const shiftKindOf = defId => BUILDINGS[defId]?.clinic ? "clinic" : defId === "bathhouse" ? "bath" : defId === "cafe" ? "cafe" : defId === "bakery" ? "bakery" : SHIFT_DEF_KIND[defId] ?? SHIFT_KIND_BY_DEF[defId] ?? null;
/** 판 길이(초): 30~90 */
export const shiftSecs = kind => Math.max(SHIFT_MIN_SECS, Math.min(SHIFT_MAX_SECS, SHIFT_KINDS[kind]?.secs ?? 60));
/** 판 동안 마을 배속: 한 프레임 걸음 수를 1로 묶음 */
export const shiftSteps = (steps, run) => run ? 1 : steps;

/** 새 판(저장 안 함) */
export function newRun(kind, bId) {
  return { kind, bId, t: 0, secs: shiftSecs(kind), guests: {}, prep: 0, taps: 0, good: 0, ok: 0, water: BATH_START, heat: false, bandT: 0, guestT: 0, prepT: 0,
    miss: 0, late: 0, order: null, orderN: 0, orderGap: ORDER_GAP, cupLock: 0,   // ☕ 지금 주문(없으면 null) · 낸 주문 수 · 다음 주문까지 남은 초 · 틀린 뒤 잔 단추가 다시 풀리는 판 시각
    oven: 0, tray: 0, burnt: 0, ovenGap: 0, early: 0,              // 🥐 오븐 막대 0~ · 꺼낸 판 수 · 탄 판 · 다음 판까지 남은 초 · 반죽일 때 일찍 누른 수
    done: false };
}

// ---- 🩺 숨결 맞추기: 남은 회복 점수(sick.left)가 클수록 숨이 빠름 → 나아 갈수록 느긋해짐(숫자 없이 손끝으로)
export const BREATH_SLOW = 3.0, BREATH_FAST = 1.8;   // 한 번 숨 쉬는 초(다 나아 갈 때 · 막 걸렸을 때)
export const BEAT_GOOD = 0.85, BEAT_OK = 0.6, BEAT_GAP = 0.5;   // 방울 크기(0~1) 판정 · 같은 환자를 다시 누를 수 있는 간격(초)
export const CLINIC_GOAL = 8;                        // 한 판에 맞추면 좋은 숨 수(설계 6~8번)
/** 숨 한 번의 길이(초): left/max 비율이 클수록 짧음 */
export const breathPeriod = (left, max = 300) => BREATH_SLOW - (BREATH_SLOW - BREATH_FAST) * Math.max(0, Math.min(1, (left || 0) / (max || 1)));
/** 갈매미마다 숨 박자가 겹치지 않게 미는 몫(0~1, id 글자로) */
export const breathOffset = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 997; return h / 997; };
/** 방울 크기 0~1: 0에서 시작해 반 박자에 가장 큼 */
export const breathSize = (t, period, off = 0) => (1 - Math.cos(2 * Math.PI * (t / period + off))) / 2;
/** 누른 때의 판정: "good" | "ok" | "miss" */
export const judgeBeat = size => size >= BEAT_GOOD ? "good" : size >= BEAT_OK ? "ok" : "miss";

// ---- ♨️ 탕 온도 맞추기: 물 온도 하나, 갈매미마다 좋아하는 구간이 다름(체질 — 불씨는 뜨겁게, 그림자·물방울은 미지근하게)
export const BATH_MIN = 30, BATH_MAX = 50, BATH_START = 36;
export const BATH_HEAT = 3, BATH_COLD_TAP = 2;       // 꾹 누르는 동안 초당 오름 · 찬물 한 번에 내림
export const BATH_BAND = [40, 44];
export const BATH_BANDS = { "불씨": [43, 47], "그림자": [36, 40], "물방울": [37, 41], "자이언트": [41, 45] };
export const BATH_PREP_BAND = [38, 44];              // 손님이 없을 때 "알맞게 데워 둔" 물
export const BATH_WARM_MUL = 1.6;                    // 구간 안 손님의 몸 녹는 빠르기(목욕탕 warm 0.05 → 0.08)
export const BATH_HELPED = 3;                        // 구간 안에 이만큼(초) 있었던 손님 = 도와준 손님
/** 식는 빠르기(초당): 바깥이 추울수록 빨리 식음 */
export const bathCool = air => 0.8 + Math.max(0, 15 - (air ?? 15)) * 0.04;
/** 물 온도 한 걸음 */
export const stepWater = (T, heat, dt, air) => Math.max(BATH_MIN, Math.min(BATH_MAX, T + (heat ? BATH_HEAT : -bathCool(air)) * dt));
/** 이 갈매미가 좋아하는 구간 [아래, 위] — form은 EV.formOf(u) */
export const bathBand = form => BATH_BANDS[form] || BATH_BAND;
export const inBand = (T, band) => T >= band[0] && T <= band[1];
/** 몸 녹는 배수: 판 동안 구간 안에 있고 체온이 아직 보통 아래일 때만(그 밖엔 1 — 판이 없으면 늘 1) */
export const warmMul = (T, band, bodyT) => inBand(T, band) && (bodyT ?? BODY_NORMAL) < BODY_NORMAL ? BATH_WARM_MUL : 1;

// ---- ☕ 주문 맞추기(2단계): 판 안 주문 칸과 들여다보기 손님 머리 위 말풍선의 주문 그림을 보고 아래 잔 단추 셋 중 맞는 것을 톡.
//  장르 메커닉(보고 고르기)만 빌림. 처음 설계안 「체온 맞춤 잔」 대신 이것을 고른 까닭: 바리스타가 없으면 코코아 손님은 문에서 바로 사서
//  줄이 안 생기고(World.cafeArrive), 판이 코코아 값·체온을 바꾸면 바리스타 있음보다 마을 값이 커짐. 그래서 이 판은 쉬러 온 손님에게 내는
//  "한 잔 대접"이고 돈과 체온은 그대로 둠(보람은 별·수고비·정). 주문 그림은 손님 체질 취향(CAFE_FAV)을 다시 씀.
//  다만 판 동안엔 1단계처럼 붙잡기(shiftHolds)로 손님이 더 머물러서 머문 시간·재미·친구는 조금 늘 수 있음(돈·체온은 그대로). 판이 없으면 영향 0.
//  주문이 뜨면 손님 머리 위에 💭 주문 그림 말풍선(emote, 보이기만)을 띄움.
//  · 당번 바리스타가 있을 때: 바리스타는 예전처럼 코코아 줄을 받고(serveCocoa 그대로), 플레이어는 옆에서 쉬러 온 손님 주문만 받음. 바리스타는 손님이 아님.
//  · 바리스타가 없을 때: 코코아 손님은 예전처럼 바로 사 마시고, 플레이어 주문 판만 따로 돎. 둘 다 마을 값은 같음.
export const DRINKS = { cocoa: { icon: "🍫", name: "코코아" }, tea: { icon: "🍵", name: "보리차" }, milk: { icon: "🥛", name: "따끈 우유" } };
export const DRINK_IDS = Object.keys(DRINKS);
export const CAFE_FAV = { "불씨": "cocoa", "자이언트": "cocoa", "그림자": "tea", "물방울": "milk", "미니": "milk" };   // 체질마다 자주 고르는 잔(없으면 골고루)
export const ORDER_SECS = 6, ORDER_GOOD = 3, ORDER_GAP = 0.8;   // 한 주문을 기다려 주는 초 · 이 안에 맞추면 good · 다음 주문까지 쉬는 초
export const CAFE_GOAL = 8;                                       // 한 판에 맞추면 좋은 잔 수
// 잔 단추 셋을 돌려 누르기만 해도 별 2개가 나오지 않게(검토 2번): 틀린 잔은 분모에 MISS_WEIGHT만큼 들고, 틀린 뒤 CUP_LOCK초 잔 단추가 잠김(그동안 기다림 줄은 흐름)
export const MISS_WEIGHT = 2, CUP_LOCK = 0.6;
const hashOf = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; };
/** n번째 주문 잔: 같은 손님·같은 차례면 늘 같음(난수 안 씀). 취향이 있으면 반쯤 그 잔 */
export function orderOf(id, n, form) { const h = hashOf(`${id}#${n}`), fav = CAFE_FAV[form]; return fav && h % 2 === 0 ? fav : DRINK_IDS[Math.floor(h / 2) % DRINK_IDS.length]; }
/** 다음 주문을 받을 손님: 손님 목록(unitId 순)을 차례로 돎 */
export const nextGuest = (ids, n) => ids.length ? [...ids].sort()[n % ids.length] : null;
/** 잔을 낸 판정: 맞으면 기다린 초에 따라 "good"|"ok", 틀리면 "wrong"(주문은 그대로 — 다시 고르면 됨) */
export const judgeCup = (want, got, waited) => want !== got ? "wrong" : waited <= ORDER_GOOD ? "good" : "ok";

// ---- 🥐 굽기 타이밍(2단계): 오븐 막대가 차오르다 노릇한 칸에서 톡. 타면 실패, 덜 익으면 ok, 너무 일찍이면 아직(셈 안 함).
//  빵집은 당번 자리가 없음(catalog bakery는 들르는 곳 visit) → 당번 있음·없음 갈래가 없고 늘 플레이어 혼자.
//  구운 빵은 점수일 뿐 진열대·저장고·지갑에 넣지 않음(돈·빵 수 그대로 — 판 동안 붙잡기로 손님이 더 머무는 것은 1단계와 같음). 까닭: buyBread는 밥값 확인이 없어서(검토 7번) 빵을 늘리거나 손님을 더 끌면
//  가난한 갈매미 끼니 돈이 빠질 수 있음. 빵 사 먹기는 예전 그대로(문에서 한 번, World.buyBread).
export const BAKE_OK = 0.45, BAKE_GOLD = 0.75, BAKE_BURN = 0.95, BAKE_LOST = 1.15;   // 막대 0~: 이 아래는 아직 · ok · 노릇 · 탐 · 그냥 두면 타서 버림
export const BAKE_PERIOD = 3.2, BAKE_FAST = 0.12, BAKE_MIN = 2.0, BAKE_GAP = 0.6;     // 막대가 1까지 차는 초(첫 판) · 판마다 빨라짐 · 가장 빠름 · 다음 판까지
export const BAKE_GOAL = 10;                                                       // 한 판에 노릇하게 구우면 좋은 빵 수
// 반죽일 때 일찍 누르면 그 판은 꺼내지 않지만 분모(early)에 하나 듦: 꺼내기를 마구 누르기만 해서 덜 익은 빵을 쌓는 길을 막음(검토 1번). 꺼낸 뒤 쉬는 틈의 톡은 셈 안 함
/** 이번 판 막대가 1까지 차는 초: 꺼낸 판이 늘수록 조금씩 빨라짐(바닥 BAKE_MIN) */
export const trayPeriod = tray => Math.max(BAKE_MIN, BAKE_PERIOD - BAKE_FAST * (tray || 0));
/** 꺼낸 때의 판정: "wait"(너무 일찍, 셈 안 함) | "ok"(덜 익음) | "good"(노릇) | "burnt" */
export const judgeBake = f => f < BAKE_OK ? "wait" : f < BAKE_GOLD ? "ok" : f <= BAKE_BURN ? "good" : "burnt";

// ---- 3단계 갈래 가: 📚 도서관 「책 제자리 꽂기」 · 🎭 야외공연장 「박자 맞추기」
//  두 건물 모두 들르는 곳(catalog visit: 도서관 재미 1 · 혼자 크기, 공연장 재미 2 · 친구 1.5 · 어울려 크기)이고 당번 자리가 없음 → 늘 플레이어 혼자 거듦.
//  마을 값은 바꾸지 않음(카페·빵집처럼): 책·노래는 점수일 뿐, 재미·친구·돈은 그대로. 판 동안 붙잡기(shiftHolds)로 손님이 조금 더 머무는 것만 1단계와 같음 →
//  머문 만큼 들르는 곳 값(visit)이 그대로 조금 더 쌓일 수 있음(판이 없으면 영향 0). 공연장 손님 재미를 따로 올리는 안은 쓰지 않음: 당번이 없는 건물이라
//  "당번 있음의 값"이라는 기준이 없고, 이미 visit 재미 2가 붙잡기로 더 쌓이므로 새 마을 수치를 만들지 않음(사용자 결정 — 플레이어 결과·보상 위주).
/** 이 건물 → 판 종류(3단계 갈래 가). shiftKindOf가 마지막에 읽음 */
export const SHIFT_DEF_KIND = { library: "library", stage: "stage" };

// 📚 책 제자리 꽂기: 손님이 다 읽은 책을 수레에 반납 → 책 색과 그림을 보고 맞는 책장 칸 셋 중 하나를 톡. 손님이 없으면 수레에 쌓인 책을 꽂아 둠(준비하기, 별 1개까지).
//  카페 「주문 맞추기」와 같은 보고 고르기 틀이지만, 도서관은 "조용히 책 읽는 곳"이라 기다림이 끝나도 손님이 실망하지 않고 책은 "나중에 꽂을 책"으로 넘어감.
//  손님이 나가도 반납한 책은 수레에 남음(다 읽고 돌려준 책이니까). 마구 누르기 막기는 카페와 같음: 틀린 칸은 분모에 MISS_WEIGHT, 틀린 뒤 SHELF_LOCK초 잠김.
export const BOOKS = { sea: { icon: "📘", mark: "🐚", name: "바다 책" }, forest: { icon: "📗", mark: "🌿", name: "숲 책" }, star: { icon: "📙", mark: "⭐", name: "별 책" } };
export const BOOK_IDS = Object.keys(BOOKS);
export const LIB_FAV = { "그림자": "star", "물방울": "sea", "미니": "forest", "자이언트": "forest" };   // 체질마다 자주 읽는 책(없으면 골고루)
export const BOOK_SECS = 6, BOOK_GOOD = 3, BOOK_GAP = 0.7;   // 한 권을 수레에 두는 초 · 이 안에 꽂으면 good · 다음 책까지 쉬는 초
export const LIB_GOAL = 10, SHELF_LOCK = 0.6;               // 한 판에 꽂으면 좋은 책 수 · 틀린 뒤 칸 단추가 잠기는 초
/** n번째 반납 책: 같은 손님·같은 차례면 늘 같음(난수 안 씀). 취향이 있으면 셋에 하나는 그 책(나머지는 골고루라 모두 합쳐 반쯤). 손님이 없으면 id "@cart"
 *  취향 몫을 반에서 셋에 하나로 낮춘 까닭(검토 2번): 책을 보지 않고 "손님 체질 취향 칸부터 누르기"만 해도 점수가 별 2개 문턱(0.5)에 걸쳤음.
 *  셋에 하나면 그 꾀의 가장 높은 점수가 0.46쯤(id 2000가지 탐침, 시험이 지킴). 카페 CAFE_FAV는 2단계 그대로 둠 */
export const LIB_FAV_EVERY = 3;
export function bookOf(id, n, form) { const h = hashOf(`책${id}#${n}`), fav = LIB_FAV[form]; return fav && h % LIB_FAV_EVERY === 0 ? fav : BOOK_IDS[Math.floor(h / LIB_FAV_EVERY) % BOOK_IDS.length]; }
/** 칸을 고른 판정: 맞으면 기다린 초에 따라 "good"|"ok", 틀리면 "wrong"(책은 그대로 — 다시 고르면 됨) */
export const judgeShelf = (want, got, waited) => want !== got ? "wrong" : waited <= BOOK_GOOD ? "good" : "ok";

// 🎭 박자 맞추기: 무대 위에서 노래하는 손님 갈매미(들여다보기의 🎵 노래하는 중)의 노래에 맞춰 반주하듯 음표 줄 하나로 음표가 내려옴 → 판정 줄에 닿을 때 톡(한 손 한 단추).
//  노래는 마디(STAGE_HALF초 반 박자 8칸)마다 음표 4개 — 정박 둘과 엇박 둘, 쉬는 정박 둘. 그래서 한 박마다 똑같이 누르기 · 반 박마다 누르기 · 마구 누르기는
//  빈 톡(분모에 EMPTY_WEIGHT)과 놓친 음표(분모에 PASS_WEIGHT)가 쌓여 별 1개 이하(시험이 증명). 음표 사이가 반 박(0.45초) > 판정 폭 두 배라 한 톡은 음표 하나에만 닿음.
export const STAGE_HALF = 0.45, STAGE_LEAD = 2.0, NOTE_FALL = 1.6;   // 반 박자 초 · 첫 음표가 줄에 닿는 판 시각 · 음표가 보이기 시작해 줄까지 내려오는 초
export const NOTE_GOOD = 0.12, NOTE_OK = 0.2;                        // 줄과의 어긋남(초): 이 안이면 good · ok, 그 밖의 톡은 빈 톡
export const EMPTY_WEIGHT = 2, PASS_WEIGHT = 0.5, STAGE_GOAL = 30;   // 빈 톡 · 놓친 음표가 분모에 드는 몫 · 한 판에 맞히면 좋은 음표 수
export const STAGE_CHEER = 8;                                        // 연속으로 이만큼 맞히면 노래하던 손님이 🎶 신나요(보이기만)
export const STAGE_BARS = [[0, 3, 4, 7], [0, 2, 5, 7], [1, 2, 4, 7], [0, 3, 5, 6], [0, 1, 4, 5], [2, 3, 6, 7]];   // 마디 무늬(반 박 칸 0~7) — 모두 정박 둘 · 엇박 둘
const STAGE_ORDER = [0, 2, 1, 4, 3, 5];   // 마디 무늬 차례(같은 무늬가 붙어 나오지 않게)
/** 노래의 음표 시각들(판 초, 오름차순): 마디마다 무늬 하나(마디 번호로 정해짐). 판 끝 0.3초 전까지 */
export function songNotes(secs, bars = STAGE_BARS) {
  const out = [], bar = 8 * STAGE_HALF;
  for (let k = 0; STAGE_LEAD + k * bar < secs; k++) for (const s of bars[STAGE_ORDER[k % STAGE_ORDER.length] % bars.length]) { const t = STAGE_LEAD + k * bar + s * STAGE_HALF; if (t <= secs - 0.3) out.push(+t.toFixed(3)); }
  return out;
}
/** 줄을 지나 판정 폭 밖으로 간(놓친) 음표 수: ni부터 */
export function notesPassed(notes, ni, t) { let n = 0; while (ni + n < notes.length && t - notes[ni + n] > NOTE_OK) n++; return n; }
/** 톡 판정: 다음 음표 시각 at과 지금 t의 어긋남 → "good"|"ok"|"empty"(음표가 없거나 멀면 빈 톡) */
export const judgeNote = (at, t) => at == null ? "empty" : Math.abs(t - at) <= NOTE_GOOD ? "good" : Math.abs(t - at) <= NOTE_OK ? "ok" : "empty";

/** 판 시작 때 더할 칸(3단계 갈래 가 · World.shiftStart가 newRun 뒤에 붙임). 그 밖의 판은 null */
export const runExtra3a = (kind, secs) => kind === "library" ? { book: null, bookN: 0, bookGap: BOOK_GAP, shelfLock: 0 }
  : kind === "stage" ? { notes: songNotes(secs), ni: 0, empty: 0, pass: 0, combo: 0 } : null;
/** 판 점수(0~1) — scoreRun이 읽음. 손님이 없어도 같은 셈(별은 scoreRun이 PREP_STARS까지로 묶음) */
export const SCORE3A = {
  // 꽂은 몫(빨리 1 · 늦게 0.5, 틀린 칸은 분모에 MISS_WEIGHT, 넘긴 책은 분모에 1) × 꽂은 책이 LIB_GOAL에 얼마나 닿았나
  library: run => { const made = run.good + run.ok, tries = made + MISS_WEIGHT * run.miss + run.late; return (tries ? (run.good + 0.5 * run.ok) / tries : 0) * Math.min(1, made / LIB_GOAL); },
  // 맞힌 몫(good 1 · ok 0.5, 빈 톡은 분모에 EMPTY_WEIGHT, 놓친 음표는 PASS_WEIGHT) × 맞힌 음표가 STAGE_GOAL에 얼마나 닿았나
  stage: run => { const made = run.good + run.ok, tries = made + EMPTY_WEIGHT * (run.empty || 0) + PASS_WEIGHT * (run.pass || 0); return (tries ? (run.good + 0.5 * run.ok) / tries : 0) * Math.min(1, made / STAGE_GOAL); },
};
/** 결과 카드에 쓸 셈: 꽂은 책 · 맞힌 음표(그 밖의 판은 0) */
export const count3a = run => SCORE3A[run.kind] ? run.good + run.ok : 0;

// ---- 붙잡기
/** 손님을 더 붙잡아도 되나: 배고프지 않고 SHIFT_HOLD_MAX초 안 */
export const holdOk = (heldSecs, full) => (full ?? 80) >= HUNGRY && (heldSecs || 0) < SHIFT_HOLD_MAX;

// ---- 점수
/** 별 0~3: score 0~1 */
export const starsOf = score => score >= 0.8 ? 3 : score >= 0.5 ? 2 : score >= 0.25 ? 1 : 0;
/** 판 점수(0~1)와 별. 손님이 없었으면(준비만) 별은 PREP_STARS까지 */
export function scoreRun(run) {
  const guests = Object.keys(run.guests).length; let score = 0;
  if (run.kind === "clinic") {
    if (guests) { const hit = run.good + 0.5 * run.ok; score = (run.taps ? hit / run.taps : 0) * Math.min(1, (run.good + run.ok) / CLINIC_GOAL); }
    else score = Math.min(1, run.prep / 6);
  } else if (run.kind === "bath") score = run.guestT > 0 ? run.bandT / run.guestT : run.t > 0 ? run.prepT / run.t : 0;
  else if (run.kind === "cafe") {
    // 맞춘 몫(빨리 맞춘 잔 1, 늦게 맞춘 잔 0.5, 틀린 톡은 분모에 MISS_WEIGHT, 놓친 주문은 분모에 1) × 잔 수가 CAFE_GOAL에 얼마나 닿았나. 손님이 없으면 컵 닦기 톡 수
    if (guests) { const made = run.good + run.ok, tries = made + MISS_WEIGHT * run.miss + run.late; score = (tries ? (run.good + 0.5 * run.ok) / tries : 0) * Math.min(1, made / CAFE_GOAL); }
    else score = Math.min(1, run.prep / 8);
  } else if (run.kind === "bakery") {
    // 노릇 1, 덜 익음 0.5, 탄 판·일찍 누른 톡은 분모에만 × 구운 빵 수가 BAKE_GOAL에 얼마나 닿았나. 손님이 없어도 같은 셈(별은 아래에서 PREP_STARS까지)
    const made = run.good + run.ok, tries = made + run.burnt + (run.early || 0); score = (tries ? (run.good + 0.5 * run.ok) / tries : 0) * Math.min(1, made / BAKE_GOAL);
  }
  else if (SCORE3A[run.kind]) score = SCORE3A[run.kind](run);   // 📚 도서관 · 🎭 공연장(3단계 갈래 가)
  else if (TASK_KINDS.has(run.kind)) score = taskScore(run);   // 🏦📮 3단계(아래 블록)
  const stars = guests ? starsOf(score) : Math.min(PREP_STARS, starsOf(score));
  return { score: Math.max(0, Math.min(1, score)), stars, guests };
}

// ---- 하루 장부(저장)
export const emptyBook = day => ({ day: day ?? null, coins: 0, bond: {} });
/** 날짜가 바뀌었으면 새 장부 */
export const bookFor = (book, day) => book && book.day === day ? book : emptyBook(day);
/** 저장에서 읽기(예전 저장엔 없음 → 빈 장부) */
export function bookFromSave(j) {
  if (!j || typeof j !== "object") return emptyBook(null);
  const bond = {}; for (const [k, v] of Object.entries(j.bond && typeof j.bond === "object" ? j.bond : {})) { const n = +v; if (n > 0) bond[k] = Math.min(SHIFT_BOND_DAILY, n); }
  return { day: typeof j.day === "string" || Number.isFinite(j.day) ? j.day : null, coins: Math.max(0, Math.floor(+j.coins || 0)), bond };
}
/** 오늘 더 받을 수 있는 돈(물가 P) */
export const payCap = (P = 1) => scaleP(SHIFT_DAY_CAP, P || 1);
export const payLeft = (book, P = 1) => Math.max(0, payCap(P) - (book?.coins || 0));
/** 이 판의 수고비: 별에 따라 · 물가 반영 · 오늘 남은 몫까지 · 짧은 판은 0 */
/** 별 수에 맞는 한 판 값(물가 반영, 하루 상한 전) */
export const payFor = (stars, P = 1) => scaleP(SHIFT_PAY[Math.max(0, Math.min(3, stars | 0))], P || 1);
export function shiftPay(stars, played, book, P = 1) {
  if (!(played >= SHIFT_PAY_MIN)) return 0;
  return Math.min(payFor(stars, P), payLeft(book, P));
}
/** 이 갈매미에게 오늘 더 오를 수 있는 정 */
export const bondLeft = (book, id) => Math.max(0, SHIFT_BOND_DAILY - (book?.bond?.[id] || 0));

/** 판 결과 한마디(별 수마다, 실패해도 다정하게). 글에 가운뎃점·괄호 없음 */
export const RESULT_SAY = ["괜찮아요 ♪ 와 줘서 고마워요", "고마워요 ♪ 손이 따뜻했어요", "잘했어요 ♪ 다들 편안해 보여요", "최고예요 ♪ 오늘의 일등 일손이에요"];

// ---- 🏦 동전 세기 · 📮 편지 나누기(3단계): 한 번에 일감 하나(run.task)가 뜨고 단추 몇 개 중에서 골라 맞추는 판. 둘 다 돈·물건 흐름은 건드리지 않음(점수·말풍선뿐).
//  · 은행은 마을 돈의 한가운데라(monconserve 시험) 판은 창구 연출과 플레이어 수고비만: 손님 지갑 · 예금 · 은행 창고 · 창구 차례(stepCounters)는 그대로.
//    은행원이 있으면 은행원은 예전처럼 창구에서 손님을 받고, 플레이어는 옆에서 그 손님이 내민 동전을 세어 줌(같은 손님을 둘이 나눠 맡는 연출). 은행원은 손님이 아님.
//    손님이 차례를 마치고 나가도 세던 일감은 끝까지 셈(동전은 이미 창구에 내밀었으니) — 카페 주문처럼 지우지 않는 까닭. 정은 그 갈매미가 마을에 있을 때만.
//    셀 금액은 손님 지갑을 읽지 않고 손님·차례로 정함(난수 없음). 지갑 숫자를 보여 주면 돈이 바뀌는 것처럼 보이고 큰 금액은 한 손으로 세기 힘듦.
//    금액은 늘 5의 배수가 아님(6~29): 🔟나 5️⃣만 마구 눌러서는 딱 맞출 수 없고, 1️⃣만 마구 누르면 맞기는 해도 느려서 "괜찮아요"(ok)뿐.
//  · 우체국은 손님이 들르는 건물이 아니라(몸 녹이러만 옴) 받는 갈매미가 손님: 마을 실제 집 칸(주민이 사는 집)과 실제 주민 이름으로 편지가 옴(가짜 갈매미 없음).
//    처음 설계안 「택배 무게 재기」 대신 이것을 고른 까닭: 우체국의 실제 일(소원 편지 · 다녀온 사이 편지)이 갈매미 이름 앞으로 가는 편지라 그림이 바로 이어짐.
//    집 칸은 늘 3개(주민 사는 집 셋, 둘뿐이면 「⛵ 다른 섬」 칸을 더함). 집이 둘보다 적으면 칸을 나눌 수 없어 준비하기(우표 붙이기, 별 1개까지).
//    맞게 넣으면 받는 갈매미 머리 위에 💌 말풍선(보이기만). 우체국은 들여다보기 방이 없어서 섬 화면에서 판을 띄움(island: true).
export const TASK_KINDS = new Set(["bank", "post"]);
/** 건물 → 판 종류(3단계 표. shiftKindOf가 앞 갈래 다음에 봄) */
export const SHIFT_KIND_BY_DEF = { bank: "bank", post: "post" };
export const TASK_GAP = 0.6, TASK_LOCK = 0.6, TASK_MISS = 2;   // 다음 일감까지 쉬는 초 · 틀린 뒤 단추가 잠기는 초 · 틀린 톡이 분모에 드는 몫(카페 MISS_WEIGHT와 같음)
// 🏦 동전
export const COINS = [10, 5, 1];
export const COIN_SECS = 9, COIN_GOOD = 5, COIN_SLACK = 1, COIN_OK = 0.4, COIN_GOAL = 8;   // 한 손님을 기다려 주는 초 · 이 안에 · 가장 적은 톡 + 이만큼까지면 good · 느리거나 톡이 많으면 ok 몫 · 한 판에 세면 좋은 수
// 섞는 해시(FNV-1a + 마무리 섞기): 차례 n만 1씩 바뀌어도 칸·금액이 고르게 흩어짐. 단순 31배 해시는 n이 1 늘면 값도 1 늘어 칸이 0 1 2 차례로 돌아서 돌려 누르기에 딱 맞아 버림
const taskHash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16; return (h >>> 0) % 1000003; };
/** n번째로 셀 금액(6~29, 5의 배수 아님): 같은 손님·같은 차례면 늘 같음 */
export function coinTarget(id, n) { const h = taskHash(`${id}#${n}`), tens = h % 3, five = Math.floor(h / 3) % 2, ones = 1 + Math.floor(h / 6) % 4; return 10 * tens + 5 * (tens || five ? five : 1) + ones; }
/** 가장 적은 톡 수(🔟 5️⃣ 1️⃣를 큰 것부터) */
export const coinBest = v => { let n = 0; for (const c of COINS) { n += Math.floor(v / c); v %= c; } return n; };
/** 딱 맞췄을 때의 판정: 빨리 · 적은 톡이면 "good", 아니면 "ok" */
export const judgeCoins = (taps, target, waited) => waited <= COIN_GOOD && taps <= coinBest(target) + COIN_SLACK ? "good" : "ok";
// 📮 편지
export const LETTER_SECS = 6, LETTER_GOOD = 3, POST_GOAL = 10, POST_SLOTS = 3, POST_AWAY = "away";   // 한 통을 기다려 주는 초 · 이 안에 넣으면 good · 한 판에 넣으면 좋은 수 · 칸 수 · 다른 섬 칸 열쇠
export const POST_PREP_GOAL = 8;
/** 편지 칸: houses = [{ id, icon, names: [이름], ids: [unitId] }](주민이 사는 집). 날마다 다른 집 셋(난수 없음). 둘이면 ⛵ 다른 섬을 더함, 둘보다 적으면 [] */
export function postSlots(houses, day) {
  const hs = houses.filter(h => h.ids?.length).sort((a, b) => taskHash(`${day}|${a.id}`) - taskHash(`${day}|${b.id}`) || String(a.id).localeCompare(String(b.id)));
  if (hs.length < 2) return [];
  const slots = hs.slice(0, POST_SLOTS).map(h => ({ key: h.id, icon: h.icon, names: h.names, ids: h.ids }));
  if (slots.length < POST_SLOTS) slots.push({ key: POST_AWAY, icon: "⛵", names: ["다른 섬"], ids: [] });
  return slots;
}
/** n번째 편지: { slot 맞는 칸 번호, to 받는 갈매미 unitId(다른 섬이면 null), name } — 같은 판 · 같은 차례면 늘 같음 */
export function letterOf(slots, seed, n) {
  if (!slots.length) return null; const h = taskHash(`${seed}#${n}`), slot = h % slots.length, s = slots[slot];
  if (!s.ids.length) return { slot, to: null, name: s.names[0] };
  const i = Math.floor(h / slots.length) % s.ids.length; return { slot, to: s.ids[i], name: s.names[i] };
}
/** 편지를 넣은 판정: 맞는 칸이면 기다린 초에 따라 "good"|"ok", 틀리면 "wrong"(편지는 그대로 — 다시 고르면 됨) */
export const judgeLetter = (want, got, waited) => want !== got ? "wrong" : waited <= LETTER_GOOD ? "good" : "ok";
/** 일감 판 점수 0~1: 맞춘 몫(good 1 · ok COIN_OK 또는 0.5, 틀린 톡은 분모에 TASK_MISS, 놓친 일감은 분모에 1) × 맞춘 수가 목표에 얼마나 닿았나. 준비하기(우표)는 톡 수 */
export function taskScore(run) {
  if (run.kind === "post" && !run.slots?.length) return Math.min(1, (run.prep || 0) / POST_PREP_GOAL);
  const okW = run.kind === "bank" ? COIN_OK : 0.5, goal = run.kind === "bank" ? COIN_GOAL : POST_GOAL;
  const made = run.good + run.ok, tries = made + TASK_MISS * run.miss + run.late;
  return (tries ? (run.good + okW * run.ok) / tries : 0) * Math.min(1, made / goal);
}
/** 결과 카드 「무엇을 몇 번」 한 줄(글에 가운뎃점·괄호 없음) */
export const TASK_ROW = { bank: n => `🪙 동전 ${n}번을 딱 맞게 셌어요`, post: n => `💌 편지 ${n}통을 맞는 칸에 넣었어요` };
