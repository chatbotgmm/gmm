// 🫧 꿈방울 재화(할 일 #47, 순수 계산: 화면·기기 시계·월드 난수를 모름). 월드 연결은 World.js(dreamPurse · addDream · buyDream · dreamSwapWish · dreamPeekWish ·
//  dreamEvoPeek · dreamEvoTilt · dreamCallBoat · mintPurse · mintSpend), 화면은 ui/dreamShopView.js.
//  · 얻기: 밤에 자는 갈매미 위 꿈방울(world/dreams.js)을 톡 터뜨리면 +DREAM_GAIN. 그 밖에는 생기지 않음. 난수를 쓰지 않음 → 마을 진행 순서가 그대로
//  · 쓰기: ① 꿈 가게(꿈 가구, ITEMS의 dream = 값 → 배낭) ② 변신 힌트 보기와 살짝 기울이기(evolve.js evoScores에 DREAM_TILT)
//          ③ 지금 소원 바꾸기와 다음 소원 미리보기 ④ 손님 배 한 척 더(실제 하루에 한 번) ⑤ 🖨️ 긴급 발행(rate.js EMERG_DREAM개, monetary.js mintCost 훅)
//  · 옷은 꺼 둔 상태(render/characters.js SHOW_WEAR = false)라 꿈 가게에 넣지 않음. 옷은 켜지면 추가
//  값은 모두 여기서 바꿈(긴급 발행 값만 rate.js EMERG_DREAM — 그 파일이 금리 규칙과 같이 들고 있음).
import { ITEMS } from "../data/catalog.js";
import { validKey } from "./boats.js";

export const DREAM_GAIN = 1;          // 꿈방울 하나 터뜨리면 지갑에 +1
export const DREAM_PURSE_MAX = 999;   // 지갑 상한(잘못된 저장 값 막기)
export const WISH_SWAP_COST = 2;      // 💭 지금 소원 하나를 다른 소원으로 바꾸기
export const WISH_PEEK_COST = 1;      // 💭 다음에 빌 소원 꿈에서 미리 보기
export const EVO_PEEK_COST = 2;       // 🌱 변신 쪽 힌트 보기(갈매미마다 변신 전에 한 번)
export const EVO_TILT_COST = 3;       // 🌱 변신 쪽 살짝 기울이기(힌트를 본 뒤, 갈매미마다 변신 한 번에 한 번)
export const DREAM_TILT = 0.08;       // 기울이기가 모습 점수에 더하는 값(성향 덤 DISP_BONUS 0.25의 ⅓쯤 — 앞선 두 모습이 비슷할 때만 바뀜)
export const BOAT_CALL_COST = 8;      // ⛵ 오늘 손님 배 한 척 더(실제 하루에 한 번)

/** 꿈 가게 물건(ITEMS의 dream = 꿈방울 값). 모두 꿈 가구 → 사면 내 가방(world.items) → 🎒 배낭에서 아무 집에나 */
export const DREAM_SHOP = ITEMS.filter(i => i.dream > 0);
/** 꿈 가게 물건 하나의 값(모르는 것은 0) */
export const dreamCost = item => (item?.dream > 0 ? item.dream : 0);
/** 저장에서 읽은 지갑: 0 이상 정수, 상한 DREAM_PURSE_MAX. 없거나 이상하면 0(옛 저장 호환) */
export const purseFromSave = v => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(DREAM_PURSE_MAX, Math.floor(v)) : 0);   // 수만 받음(true·[3]·"7"은 0)
/** 낼 수 있나 */
export const canPay = (purse, cost) => cost > 0 && (purse || 0) >= cost;
/** 저장에서 읽은 꿈 가게에서 산 것 { 물건 id: 개수 }(아는 것만) */
export const dreamBoughtFromSave = j => Object.fromEntries(DREAM_SHOP.map(s => [s.id, Math.max(0, (j && typeof j === "object" ? j[s.id] : 0) | 0)]).filter(([, n]) => n > 0));
/** 저장에서 읽은 마지막 손님 부르기 날짜 열쇠(없으면 null) */
export const boatDayFromSave = v => (validKey(v) ? v : null);
/** 오늘 손님 배를 더 부를 수 있나(날짜만 봄: 실제 하루에 한 번) */
export const boatCallFree = (lastKey, clock) => !!clock && validKey(clock.key) && lastKey !== clock.key;
/** 꿈으로 부른 배 열쇠(시간표 열쇠 fame.lastSlot과 섞이지 않게 앞에 dream-) */
export const dreamSlot = key => `dream-${key}`;

/** 글자 → 32비트 수(FNV-1a): 난수 대신 고르기 */
export function dreamKeyHash(s) { let h = 0x811c9dc5; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193); } return h >>> 0; }
/** 열쇠로 목록에서 하나(같은 열쇠면 늘 같은 것). 빈 목록이면 null */
export const dreamPickKey = (list, key) => (list?.length ? list[dreamKeyHash(key) % list.length] : null);
/** 변신 힌트: 모습 점수 { 모습: 점수 } → 기본을 뺀 앞선 모습 n개(점수 높은 순, 같으면 이름 순).
 *  evolve.js pickForm처럼 기본 점수보다 낮은 모습은 빼고(그러면 기본으로 남음), 빈 목록 = 아직 흐릿함 */
export const evoLeads = (scores, base = "기본", n = 2) => Object.entries(scores || {}).filter(([f, v]) => f !== base && !(v < (scores[base] ?? -Infinity)))
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([f]) => f);
/** 기울인 모습에 DREAM_TILT를 더한 점수(새 객체, 순수) */
export function tiltScores(scores, tilt) { if (!tilt || !(tilt in (scores || {}))) return scores; return { ...scores, [tilt]: scores[tilt] + DREAM_TILT }; }
