// ☁️ 날씨 부탁(기상 관측소를 지으면 열리는 새 기능, #104). 순수: 월드 연결은 World.js(wxInfo·wxCall·wxShow), 화면은 ui/townWorksView.js
//  · 날씨 부르기: 마을 하루(newsDay)에 한 번, 금고 돈으로 지금 날씨를 바로 바꿈. 폭풍은 못 부름, 눈은 겨울에만
//    비 = 밭이 1.5배 빨리 자라고 물고기가 잘 잡힘(world/season.js WEATHER) · 맑음 = 하늘 일(유성우·무지개)이 뜰 수 있음
//  · 하늘 쇼(맑을 때만): SHOW_EVERY 마을 날마다 한 번, 꿈방울 SHOW_DREAM개로 밤엔 🌠 유성우, 낮엔 🌈 무지개를 바로 띄움(World.startSky)
//  날짜는 마을 날(newsDay)로 셈: 실제 시간이 아니라 게임 시간.
export const WX_KINDS = [
  { id: "clear", icon: "☀️", name: "맑음", line: "하늘 일이 뜰 수 있어요" },
  { id: "cloudy", icon: "☁️", name: "흐림", line: "선선하게 쉬어 가요" },
  { id: "rain", icon: "🌧️", name: "비", line: "밭이 빨리 자라고 물고기가 잘 잡혀요" },
  { id: "snow", icon: "🌨️", name: "눈", line: "겨울에만 불러요. 눈이 쌓여요" },
];
export const WX_BY_ID = Object.fromEntries(WX_KINDS.map(k => [k.id, k]));
export const WX_BASE = 25;                 // 날씨 부르기 기본값(🪙, 물가 배율을 곱함)
export const SHOW_EVERY = 3, SHOW_DREAM = 3;

export const emptyWx = () => ({ call: -1, show: -99, n: 0 });
export function wxFromSave(s) {
  const o = emptyWx(); if (!s || typeof s !== "object") return o;
  if (Number.isFinite(s.call)) o.call = s.call; if (Number.isFinite(s.show)) o.show = s.show; if (Number.isFinite(s.n)) o.n = Math.max(0, s.n | 0);
  return o;
}
export const wxToSave = s => ({ call: s.call, show: s.show, n: s.n });

/** 값(🪙): 경제가 없으면 0 */
export const wxPrice = (mult = 1, economy = true) => (economy ? Math.max(1, Math.round(WX_BASE * (mult || 1))) : 0);
/** 그 날씨를 부를 수 있나: 안 되면 까닭 글, 되면 "" */
export function wxCallWhy(s, kind, { built, day, season, now, vault, price }) {
  if (!built) return "기상 관측소를 먼저 지어요";
  if (!WX_BY_ID[kind]) return "부를 수 없는 날씨예요";
  if (kind === "snow" && season !== "winter") return "눈은 겨울에만 불러요";
  if (kind === now) return "지금 그 날씨예요";
  if (s.call === day) return "오늘은 이미 날씨를 불렀어요. 내일 또 불러요";
  if (price > vault) return "금고 돈이 모자라요";
  return "";
}
/** 오늘 하늘 쇼가 무엇인지: 밤이면 유성우, 낮이면 무지개 */
export const showKindOf = night => (night ? "meteor" : "rainbow");
export const SHOW_NAME = { meteor: "🌠 유성우", rainbow: "🌈 무지개" };
/** 다음 하늘 쇼까지 남은 마을 날(0이면 지금 됨) */
export const showLeft = (s, day) => Math.max(0, SHOW_EVERY - (day - s.show));
export function wxShowWhy(s, { built, day, dream, busy, clear = true }) {
  if (!built) return "기상 관측소를 먼저 지어요";
  if (busy) return "지금 하늘에 다른 일이 떠 있어요";
  if (!clear) return "맑은 날에만 띄워요. 먼저 맑음을 불러 봐요";   // 하늘 일은 맑을 때만 이어짐(World.stepSky)
  const left = showLeft(s, day); if (left > 0) return `${left}일 뒤에 또 불러요`;
  if (dream < SHOW_DREAM) return `꿈방울 ${SHOW_DREAM}개가 있어야 해요`;
  return "";
}
