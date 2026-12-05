// 발소리 규칙(순수 — 시험은 tests/steps.test.js): 바닥 재질 고르기 · 재질마다 파일·크기·높낮이 · 거리·확대·따라가기에 따른 크기 · 동시 발소리 고르기.
// 소리를 실제로 내는 것은 audio/sfx.js(step), 부르는 곳은 render/footprints.js(섬 걷기·헤엄) · render/roomLife.js(방 안) · main.js(쿵 착지).
import { BUILDINGS } from "../data/catalog.js";

// 재질 → 파일(assets/sfx/steps/*.mp3, 돌길만 예전 Kenney footstep00~03). 파일과 출처: assets/sfx/steps/README.md
export const STEP_FILES = {
  grass: ["steps/grass1", "steps/grass2", "steps/grass3", "steps/grass4"],
  sand: ["steps/sand1", "steps/sand2", "steps/sand3", "steps/sand4"],
  wet: ["steps/wet1", "steps/wet2", "steps/wet3"],
  dirt: ["steps/dirt1", "steps/dirt2", "steps/dirt3"],
  cobble: ["footstep00", "footstep01", "footstep02", "footstep03"],
  stone: ["steps/stone1", "steps/stone2", "steps/stone3"],
  wood: ["steps/wood1", "steps/wood2", "steps/wood3", "steps/wood4"],
  snow: ["steps/snow1", "steps/snow2", "steps/snow3", "steps/snow4"],
  water: ["steps/water1", "steps/water2", "steps/water3"],
  room: ["steps/room1", "steps/room2", "steps/room3"],
};
export const STEP_SURFACES = Object.keys(STEP_FILES);
// 재질마다 크기(새 파일은 모두 50 ms 최대 RMS −22 dBFS로 맞춤 → 귀에 띄는 정도만 손봄) · 높낮이. 돌길 파일(Kenney)은 이득 보정 뒤 3.7 dB 커서 0.65
export const STEP_LOOK = {
  grass: { vol: 1, rate: 1.05 }, sand: { vol: 0.95, rate: 1 }, wet: { vol: 0.95, rate: 1 }, dirt: { vol: 0.9, rate: 1 },
  cobble: { vol: 0.65, rate: 1.1 }, stone: { vol: 0.8, rate: 1 }, wood: { vol: 1, rate: 1.05 }, snow: { vol: 0.8, rate: 1 },
  water: { vol: 0.8, rate: 1.05 }, room: { vol: 0.85, rate: 1.05 },
};
// 크기 규칙(소리 크기 0.7에서 50 ms 최대 RMS): 따라가는 갈매미 한 발 ≈ −28 dB(보상 종 −16 ~ −26보다 작게 · 맑은 날 배경 −59보다 30 dB 크게)
export const STEP_RULE = {
  base: 0.36,          // 크기 1(따라가는 갈매미·바로 앞)일 때 목소리 이득: 파일 −22 dBFS × 파일 이득 2 × 이것 × master 0.7 → −28 dB
  near: 12,            // 카메라 거리(m) 이 안이면 확대 배율 1
  far: 40,             // 이 밖이면 따라가는 갈매미 말고는 안 남(섬 전체를 볼 때 갈매미 20마리 발소리가 웅성대지 않게)
  followMin: 0.6,      // 따라가는 갈매미는 멀리서 봐도 이만큼은
  r0: 4, rk: 0.25,     // 들리는 반경 = r0 + 카메라 거리 × rk (6 m → 5.5 m · 12 m → 7 m · 30 m → 11.5 m)
  others: 0.75,        // 따라가지 않는 갈매미는 같은 자리여도 −2.5 dB
  night: 0.75,         // 밤(world.isNight)에는 −2.5 dB
  min: 0.08,           // 이보다 작으면 안 냄(따라가는 갈매미보다 22 dB 아래 ≈ −50 dB: 들리지도 않는 먼 발소리로 간격·상한을 쓰지 않게)
  cap: 3,              // 동시에 울리는 발소리 목소리(폰은 2)
  capPhone: 2,
  gap: 0.1,            // 둘레 갈매미 발소리끼리 최소 간격(초): 두 발이 겹쳐 「다닥」 하지 않게(따라가는 갈매미는 빼고)
  rate: 3,             // 둘레 갈매미 발소리는 초당 이만큼까지(토큰 통). 실제 섬 가까이 보기(12 m)에서 초당 5개는 분당 195번이라 줄임
};

/** 이 갈매미가 밟은 바닥 재질(STEP_SURFACES 중 하나). world: grid · snow · weather · buildings · modules. u.swimming이면 'water' */
export function stepSurface(world, x, z, u = null) {
  if (u?.swimming) return "water";
  const g = world.grid, gx = Math.floor(x), gz = Math.floor(z), c = g.get(gx, gz); if (!c) return "water";
  if (c.occupiedId) {                                                              // 걸을 수 있는 건축물·지형지물 위
    const o = g.occupants?.get(c.occupiedId);
    if (o?.kind === "module") return "wood";                                       // 걸을 수 있는 지형지물은 나무 부두뿐(catalog MODULES.pier)
    const def = BUILDINGS[world.buildings?.get?.(c.occupiedId)?.defId];
    if (def) { if (def.bridge || def.pier || def.dock) return "wood"; if (def.stairs || o?.ramp) return "stone"; if (def.field) return "dirt"; }
    return "wood";
  }
  if (g.isWater(gx, gz)) return "water";
  const t = c.groundType;
  if (t === "Cobble") return "cobble";
  if (t === "WoodDeck") return "wood";
  if (world.snow > 0.25 && c.elevation > -0.06) return "snow";                     // 쌓인 눈(발자국과 같은 기준). 포장한 길은 치운 것으로 봄
  const rain = world.weather?.kind === "rain" || world.weather?.kind === "storm";
  if (t === "Sand") return rain || stepShore(g, gx, gz) ? "wet" : "sand";
  if (t === "Dirt") return rain ? "wet" : "dirt";
  if (t === "Rock") return "stone";
  return "grass";
}
const stepShore = (g, x, z) => { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && g.isWater(x + dx, z + dz)) return true; return false; };   // 물에 닿은 모래 = 젖은 모래

/** 발소리 크기(0이면 안 냄): d = 화면 중심에서 m, len = 카메라 거리 m, followed = 따라가는 갈매미, night */
export function stepGain({ d = 0, len = 10, followed = false, night = false }) {
  const R = STEP_RULE, zk = Math.max(0, Math.min(1, (R.far - len) / (R.far - R.near)));
  let g;
  if (followed) g = Math.max(R.followMin, zk);
  else { const r = R.r0 + len * R.rk, a = Math.max(0, 1 - d / r); g = zk * a * a * R.others; }
  if (night) g *= R.night;
  return g < R.min ? 0 : g;
}

/** 동시 발소리 고르기(순수): live = [{ g, t0 }](울리는 중), cap. 자리가 있으면 -2, 꽉 찼으면 새 소리(g)보다 작은 것 중 가장 작은 칸(같으면 오래된 것), 없으면 -1(안 냄) — 가까운(큰) 발소리가 이김 */
export function stepPick(live, cap, g) {
  if (live.length < cap) return -2;
  let best = -1;
  for (let i = 0; i < live.length; i++) { const v = live[i]; if (v.g >= g) continue; if (best < 0 || v.g < live[best].g || (v.g === live[best].g && v.t0 < live[best].t0)) best = i; }
  return best;
}
