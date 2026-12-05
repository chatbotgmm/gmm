// ☀️ 아침 모임(갈매폰 개편 #46 P9): 「오늘의 첫 인사」(World.greetToday)를 여러 마리 모임으로 키운 것. 순수 규칙만(three.js·DOM 없음).
//  · 언제: 첫 인사와 같은 때(실제 날짜 열쇠 greetDay, 그날 처음 켠 뒤 편지를 닫은 다음). 밤이면 모이지 않고 한 마리 인사만(예전처럼)
//  · 누가: 한가한 갈매미만(공사를 맡지 않음 · 자거나 쓰러지지 않음 · 아프지 않음 · 배고프거나 졸리지 않음 · 밖에 있음 · 일하는 중이 아님), 많아야 MEET_MAX마리
//  · 어디: 은행 문 앞 반원(이야기 모임 startStoryGather의 자리 나누기를 빌림: 차례 i로 각도를 고르게 나눔, 줄을 두 겹으로). 걸어오지 않고 그 자리에 세움(meetAtDoor처럼)
//  · 얼마나: 모임 MEET_SECS(마을 40초). 걸어오지 않고 바로 서므로 설계 4-4의 「도착 뒤 20~40초 머묾」만 남김: i번째는 meetStay(i)초(40 → 26초).
//    다 같이 90초를 붙잡으면 하루 15분만 켜는 섬에서 한가한 갈매미 여럿의 일 시간이 눈에 띄게 줆(famesim light). 말풍선은 차례로 하나씩(한꺼번에 여덟 개가 뜨지 않게)
//  · 사이 점수는 주지 않음(설계 비평 D: 사이 단계 → 진화 → 별 속도). 고르기는 첫 인사의 따로 난수(날짜 열쇠 + 섬 씨앗)를 이어 씀 — 마을 난수를 쓰지 않음
import { UnitState } from "../data/types.js";
import { HUNGRY } from "./jobs.js";
import { SLEEP_BELOW } from "../units/chrono.js";

export const MEET_MAX = 8, MEET_SECS = 40;
/** i번째 갈매미가 문 앞에 서 있는 초: 인사꾼(0번) 40초, 뒤로 갈수록 2초씩 짧게(먼저 온 차례로 흩어짐). 말 차례(MEET_FIRST + (i-1)·MEET_GAP)보다 늘 김 */
export const meetStay = i => MEET_SECS - 2 * Math.min(Math.max(0, i), MEET_MAX - 1);
/** 말풍선 사이(초) · 처음 인사(선물 말) 뒤 첫 말까지 */
export const MEET_GAP = 3.5, MEET_FIRST = 4;
/** 이 상태일 때만 「한가함」: 일·공사·잠·먹기·집 안 일을 하는 중이면 끌어오지 않음 */
export const MEET_FREE_STATES = new Set([UnitState.Idle, UnitState.Wander, UnitState.Greet, UnitState.Zoomies, UnitState.Curious, UnitState.GoShore, UnitState.GoSit, UnitState.Sit]);

/** 모임에 올 수 있는 한가한 갈매미인가 */
export function meetFree(u) {
  if (!u || !MEET_FREE_STATES.has(u.state)) return false;
  if (u.committed || u.sick || u.insideBuildingId || u.sailing || u.swimming || u.evoFx || u.activity === "rest") return false;
  if ((u.full ?? 100) < HUNGRY || (u.needs?.energy ?? 100) <= SLEEP_BELOW) return false;
  return true;
}

/** 모일 갈매미: 인사하는 갈매미(한가하면 맨 앞) + 한가한 다른 갈매미를 rnd로 섞어 많아야 max마리. pool은 unitId 차례(같은 날·같은 섬이면 같은 모임) */
export function meetPick(pool, greeter, rnd, max = MEET_MAX) {
  const others = pool.filter(u => u !== greeter && meetFree(u));
  for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
  const head = greeter && meetFree(greeter) ? [greeter] : [];
  return [...head, ...others].slice(0, Math.max(0, max));
}

/** 반원 자리 n개: 문(door)에서 바깥쪽(out, 은행 가운데 → 문)을 향한 반원. 이야기 모임처럼 차례 i로 각도를 고르게(±0.6π) 나누고, 줄은 두 겹(1.6칸 · 2.5칸).
 *  ok(x, z): 서도 되는 칸인가. 못 찾은 차례는 문 둘레(1~4칸) 빈칸에서. 돌려주는 값: [[x, z] | null] (칸 좌표, 겹치지 않음) */
export function meetSpots(door, out, n, ok) {
  const len = Math.hypot(out?.x || 0, out?.z || 0), ox = len ? out.x / len : 0, oz = len ? out.z / len : 1, base = Math.atan2(oz, ox), used = new Set(), spots = [];
  const take = (x, z) => { const k = `${x},${z}`; if (used.has(k) || (x === door.x && z === door.z) || !ok(x, z)) return false; used.add(k); spots.push([x, z]); return true; };
  for (let i = 0; i < n; i++) {
    let got = false;
    for (let k = 0; k < 4 && !got; k++) {
      const a = base + ((i + 0.5) / n - 0.5) * Math.PI * 1.2 + (k ? (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.35 : 0), d = 1.6 + (i % 2) * 0.9 + k * 0.4;
      got = take(Math.round(door.x + Math.cos(a) * d), Math.round(door.z + Math.sin(a) * d));
    }
    for (let r = 1; r <= 4 && !got; r++) for (let dz = -r; dz <= r && !got; dz++) for (let dx = -r; dx <= r && !got; dx++)
      if (Math.max(Math.abs(dx), Math.abs(dz)) === r && (dx * ox + dz * oz) >= 0) got = take(door.x + dx, door.z + dz);   // 문 앞쪽 반만
    if (!got) spots.push(null);
  }
  return spots;
}

/** 모임 말: 오전(기기 시계 12시 전, 시각을 모르면 오전으로 봄)이면 아침 말, 그 뒤면 반가운 말. 끝날 때 흩어지는 말 */
export const MEET_SAYS = {
  morning: ["좋은 아침!", "잘 잤어?", "안녕 ♪", "오늘도 힘내자!", "아침이다!", "모두 모였네", "햇살 좋다 ☀️"],
  later: ["왔다!", "반가워 ♪", "안녕!", "오늘 뭐 할까?", "모두 모였네", "같이 있으니 좋다"],
  bye: ["이제 일하러 가자!", "또 보자 ♪", "오늘도 잘 부탁해!"],
};
export const meetMorning = hour => !Number.isFinite(hour) || hour < 12;

/** 말풍선 차례표: 인사하는 갈매미(0번)는 이미 선물 말을 했으니 1번부터 MEET_GAP초마다 한 마리씩, 끝나기 8초 전부터 0번과 1번이 흩어지는 말(둘 다 아직 서 있을 때).
 *  rnd로 미리 다 고름(뒤에 난수를 쓰지 않음). 돌려주는 값: [{ at 모임 시작부터 초, i 몇 번째, say }] (at 차례) */
export function meetPlan(n, hour, rnd, secs = MEET_SECS) {
  const say = MEET_SAYS[meetMorning(hour) ? "morning" : "later"], plan = [], bag = [...say];
  for (let i = 1; i < n; i++) { if (!bag.length) bag.push(...say); plan.push({ at: MEET_FIRST + (i - 1) * MEET_GAP, i, say: bag.splice(Math.floor(rnd() * bag.length), 1)[0] }); }
  if (n >= 2) for (let j = 0; j < 2; j++) plan.push({ at: secs - 8 + j * 2.5, i: j, say: MEET_SAYS.bye[Math.floor(rnd() * MEET_SAYS.bye.length)] });
  return plan.sort((a, b) => a.at - b.at);
}
