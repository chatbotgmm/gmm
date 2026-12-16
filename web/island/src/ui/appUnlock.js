// 갈매폰 앱이 필요할 때 생기게(순수: DOM을 모름 → tests/appunlock.test.js).
// 개편 R1: 처음 섬에는 독의 📞 전화, 💬 메시지, 📸 끼룩과 🎯 할 일, 📷 카메라, ⚙️ 설정만. 나머지는 쓸 일이 생기면 나타나고 「새 앱」 표시가 붙음.
//  · 처음 안내가 가리키는 길(📞 전화 → 🥚 새 갈매미 부르기, 🎯 할 일)은 숨기지 않음. 🗝️ 비밀은 이야기를 시작하면(hud가 따로 봄)
//  · 숨긴 앱도 다른 길(금고 칩 → 은행, 별 칩 → 마을 별)로 열 수 있고, 한 번 열면 그 뒤로 늘 보임(hud.appOpened)
//  · 소환, 저장, 도움말은 홈 아이콘이 없음(phoneHome.js INNER_APPS): 연락처와 설정 안에서 엶
//  · ⚙️ 설정 → 🔧 자세히 보기를 켜면 모든 앱이 보임
import { BUILDINGS } from "../data/catalog.js";
import { appIdOf } from "./phoneHome.js";

/** 처음부터 늘 보이는 앱 */
export const APPS_ALWAYS = ["phone", "msg", "kiruk", "wish", "camera", "settings"];
/** 나중에 생기는 앱 → 생기는 때(사람이 읽는 글: 도움말·시험용) */
export const APP_WHEN = {
  dex: "물고기나 물건을 처음 모으면",
  bag: "갈매미가 둘이 되거나 가방에 물건이 생기면",
  bank: "처음 공사를 하거나 금고가 모자라면",
  town: "첫 별을 받거나 갈매미가 셋이 되면",
  market: "시장을 지으면",
  parcel: "비행선 승강장을 지으면",
  nb: "외교대사관을 지으면",
  wx: "기상 관측소를 지으면",
  ship: "무역 항구를 지으면",
};
const anyPos = o => Object.values(o || {}).some(v => (typeof v === "number" ? v > 0 : !!v));

/** 지금 보여야 하는 앱 id 묶음(Set). opened = 이미 한 번 연 앱(늘 보임), adv = 자세히 보기 */
export function appsVisible(w, { opened = null, adv = false } = {}) {
  const on = new Set(APPS_ALWAYS);
  if (opened) for (const a of opened) { const id = appIdOf(a); if (id in APP_WHEN) on.add(id); }   // 옛 id(꾸미기 → 배낭)도 새 id로 · 홈 아이콘이 없는 화면은 넣지 않음
  if (adv) { for (const a of Object.keys(APP_WHEN)) on.add(a); return on; }
  if (!w) return on;
  const n = w.units?.length || 0, blds = [...(w.buildings?.values?.() || [])];
  if (anyPos(w.collection) || anyPos(w.items) || anyPos(w.skySeen) || anyPos(w.donated) || anyPos(w.treasures)) on.add("dex");
  if (n >= 2 || anyPos(w.items)) on.add("bag");
  const L = w.bank?.ledger || [];
  if (w.economy && (L.some(e => (e.fees || 0) + (e.wages || 0) + (e.custom || 0) > 0) || (w.vaultState && w.vaultState() !== "ok"))) on.add("bank");
  if ((w.rank || 0) > 0 || (w.fame?.stars || 0) > 0 || n >= 3) on.add("town");
  if (blds.some(b => BUILDINGS[b.defId]?.market)) on.add("market");
  const done = id => blds.some(b => b.defId === id && (typeof w.isDone !== "function" || w.isDone(b)));   // 🎈·🕊️ 다 지어야(짓는 중엔 아직)
  if (done("airshipDock")) on.add("parcel");
  if (done("embassy")) on.add("nb");
  if (done("weatherStation")) on.add("wx");
  if (done("tradePort")) on.add("ship");
  return on;
}
