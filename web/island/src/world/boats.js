// ⛵ 손님 배 시간표(순수 계산: 기기 시계를 직접 모름 · 난수 안 씀).
//  · 배는 실제 하루에 한 척: 기기 시계로 날마다 BOAT_HOUR시에 들어옴. 열쇠 = 그날 날짜 "YYYY-MM-DD".
//  · 시계는 main.js가 1초 고리에서 world.boatClock = { key: 기기 날짜, hour: 기기 시각 }으로 넣어 줌(축제·오늘의 부탁과 같은 길. 시간 배수·계절 바꿔 보기와 상관없음).
//  · 꺼 둔 동안 지나간 배: 다시 열면 그 배는 이미 왔다 갔고 손님은 부두에서 기다림. 사흘을 비워도 한 척(가장 최근 열쇠 하나만).
//  · 시계 되돌리기: 쓴 열쇠(fame.lastSlot)보다 이른 열쇠는 무시. 앞으로 돌려도 한 척.
//  · 첫 배(열쇠 "first"): 시간표와 따로, 처음 안내가 끝나고 첫 갈매미가 있으면 곧 한 번 옴(첫 손님 → ★1).
//  · 손님이 꽉 찼으면 그날 배는 오지 않고 그 열쇠는 쓴 것으로 침(알림·소식 없음).
export const BOAT_HOUR = 9;                 // 배가 들어오는 시각(기기 시계 오전 9시)
export const FIRST_BOAT_WAIT = 20;          // 첫 배: 안내가 끝나고 갈매미가 있는 마을 시간 20초 뒤
export const BOAT_SECS = 8;                 // 켜 둔 채 배가 들어오는 연출 시간(초, 마을 시간). 화질 낮음은 0(바로 닿음)
export const FIRST_SLOT = "first";
/** 한 번에 머무를 수 있는 손님 수: 화질 낮음 2, 그 밖 4(그리기 예산: 갈매미 상한 + 이만큼) */
export const MAX_GUESTS = 4, MAX_GUESTS_LOW = 2;
/** 배 한 척에 타는 손님 수(별 3부터 셋). 첫 배는 하나 */
export const boatSize = (stars = 0) => (stars >= 3 ? 3 : 2);

const btPad = n => String(n).padStart(2, "0");
const BT_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const validKey = k => typeof k === "string" && BT_KEY_RE.test(k);
/** 날짜 열쇠 하루 앞뒤(UTC로 셈 → 기기 시간대와 상관없이 같은 답) */
export function shiftKey(key, days) {
  const [y, m, d] = key.split("-").map(Number), t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${btPad(t.getUTCMonth() + 1)}-${btPad(t.getUTCDate())}`;
}
/** 기기 시각(Date) → 시계 { key, hour } */
export const clockOf = date => ({ key: `${date.getFullYear()}-${btPad(date.getMonth() + 1)}-${btPad(date.getDate())}`, hour: date.getHours() + date.getMinutes() / 60 });
/** 지금 시계로 가장 최근에 지나간 배 열쇠: 오늘 BOAT_HOUR가 지났으면 오늘, 아니면 어제. 시계가 이상하면 null */
export function dueSlot(clock) {
  if (!clock || !validKey(clock.key) || !Number.isFinite(clock.hour)) return null;
  return clock.hour >= BOAT_HOUR ? clock.key : shiftKey(clock.key, -1);
}
/** 올 배 열쇠: 쓴 열쇠보다 늦은 지나간 배가 있으면 그 열쇠, 없으면 null */
export function boatDue(lastSlot, clock) {
  const s = dueSlot(clock); return s && s > (validKey(lastSlot) ? lastSlot : "") ? s : null;
}
/** 쓴 열쇠가 지금 시계보다 하루 넘게 앞(기기 시계를 먼 앞날로 돌렸다가 되돌림): 그 날짜까지 배가 끊기지 않게 지금 지나간 칸을 쓴 것으로 되돌림.
 *  하루 앞까지는 그대로(되돌려서 같은 배를 두 번 받지 못하게). 시계가 이상하면 그대로 */
export function clampSlot(lastSlot, clock) {
  const s = dueSlot(clock); return s && validKey(lastSlot) && lastSlot > shiftKey(s, 1) ? s : lastSlot;
}
/** 다음 배가 오늘인가(부두 카드 글): 쓴 열쇠가 오늘이 아니고 아직 BOAT_HOUR 전이면 오늘 */
export function nextBoatToday(lastSlot, clock) {
  if (!clock || !validKey(clock.key)) return false;
  return lastSlot !== clock.key && clock.hour < BOAT_HOUR;
}
/** 배 시각 글: "오전 9시" */
export const boatTimeText = (h = BOAT_HOUR) => `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}시`;
