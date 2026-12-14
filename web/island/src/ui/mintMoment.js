// 🖨️ 동전 찍기 순간(폰 개편 #46 P8, 순수 규칙 → tests/bankapp.test.js). 그리기는 ui/bankPhone.js(폰 안)·render/mintFx.js(섬).
//  · 폰 안: 잔액 숫자가 세며 오름. 그날(마을 하루) 첫 찍기면 600 ms + 동전 셋이 카드로 떨어짐, 두 번째부터는 300 ms 숫자만
//  · 섬: 은행이 화면에 보이면 지붕이 한 번 빛남. 첫 찍기면 동전 n/50개(2~4)가 지붕에서 문으로 떨어짐. 카메라는 옮기지 않음
//  · 효과 끄기·움직임 줄이기면 숫자만 바뀜. 섬 연출은 MINT_GAP_MS에 한 번까지(빨리 연달아 찍어도 겹치지 않게)
export const MINT_COUNT_MS = 600, MINT_COUNT_SHORT_MS = 300, MINT_GAP_MS = 1500, MINT_COIN_MIN = 2, MINT_COIN_MAX = 4, MINT_DROP = 3;

/** 찍은 이벤트(World 'monPrint' { n, today })가 그날 첫 찍기인가: 그날 찍은 합이 이번 양과 같음 */
export const mintFirstToday = e => !!e && e.n > 0 && e.today === e.n;
/** 지붕에서 떨어질 동전 수: n/50을 2~4로 */
export const mintCoins = n => Math.max(MINT_COIN_MIN, Math.min(MINT_COIN_MAX, Math.round((n || 0) / 50)));

/** 이번 찍기 연출. calm = 효과 끄기 또는 움직임 줄이기 · onScreen = 은행이 화면에 보임(폰 판에 가리지 않음) · sinceLast = 지난 섬 연출 뒤 ms
 *  → { count: 숫자 세는 ms(0 = 바로 바꿈), drop: 폰 카드로 떨어질 동전 수, glow: 지붕 빛, coins: 지붕에서 떨어질 동전 수 } */
export function mintPlan({ n = 0, first = false, calm = false, onScreen = false, sinceLast = Infinity } = {}) {
  if (calm || !(n > 0)) return { count: 0, drop: 0, glow: false, coins: 0 };
  const island = onScreen && sinceLast >= MINT_GAP_MS;
  return { count: first ? MINT_COUNT_MS : MINT_COUNT_SHORT_MS, drop: first ? MINT_DROP : 0, glow: island, coins: island && first ? mintCoins(n) : 0 };
}
/** 숫자 세기 한 칸: from → to를 k(0~1)만큼, 끝이 느려지는 꼴(ease-out) */
export const mintCountAt = (from, to, k) => Math.round(from + (to - from) * (1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3)));
