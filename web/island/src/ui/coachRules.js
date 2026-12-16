// 「처음이에요」 말풍선(상호작용을 처음 만날 때 한 번) 규칙 — DOM 없이 계산만(node --test로 시험). 편의성 점검 13번:
// 몇 초 뒤 한 줄로 접히고(위쪽 100 px를 오래 가리지 않게), 건설 모드·방 안에서는 숨김(방 안내만 방 안에서).

/** 처음 보인 뒤 이만큼(ms) 지나면 한 줄로 접음(「펼치기」로 다시 펼치면 그 안내는 더 안 접음) */
export const COACH_FOLD_MS = 6000;

/** 이 안내를 지금 보여도 되나: 방 안내는 방 안에서만, 나머지(선물·입질·첫 밤)는 둘러보기에서만(건설 모드·방 안이면 기다림).
 *  첫 밤 안내는 처음 안내 3단계가 도는 동안(stepping)에도 기다림(한 번에 하나만) */
export function momentShowable(kind, { inRoom = false, editMode = false, stepping = false } = {}) {
  if (kind === "night" && stepping) return false;
  return kind === "room" ? inRoom : !inRoom && !editMode;
}

/** 첫 밤 안내(🌙 밤이 깜깜하죠? 풍차를 지으면…)를 띄울 만한가: 풍차를 지어 줄 목수가 있고(없으면 고칠 길이 없음), 풍차를 하나도 안 놓았음(짓는 중 포함).
 *  밤인지·이미 봤는지는 부르는 쪽(coach.js night)이 봄. isPower: 건물 def → 풍차인가(data/catalog.js power) */
export function nightTipFits(w, isPower) {
  if (!w?.units?.some(u => u.job === "carpenter")) return false;
  for (const b of w.buildings?.values?.() || []) if (isPower(b.defId)) return false;
  return true;
}

/** 처음 안내 3단계(집 한 채 짓기) 앞에서 건축가부터 불러야 하나: 첫 갈매미는 목수(population.js, 사용자 결정 「첫 갈매미는 목수」)라
 *  집을 지을 건축가가 아직 없음 → 「짓기」를 가리키면 집 카드가 잠겨 있어 막힘. 건축가는 빈 집이 없어도 구제 규칙으로 부를 수 있으니(summonInfo().can) 소환을 먼저 가리킴.
 *  부를 수 없으면(상한 등) false: 예전처럼 짓기 안내(건설 화면이 까닭을 알려 줌) */
export function builderFirst(w) {
  if (!w?.units?.length || w.units.some(u => u.job === "builder")) return false;
  return !!w.summonInfo?.().can;
}

/** 대기열에서 지금 보일 안내(보일 수 없는 것은 건너뜀 — 앞의 선물 안내 때문에 방 안내가 막히지 않게). 없으면 null */
export function pickMoment(queue, ctx) { return queue.find(k => momentShowable(k, ctx)) ?? null; }

/** 접을까: 처음 보인 때(since)에서 COACH_FOLD_MS가 지났고 펼쳐 두기(keep)를 안 눌렀으면 */
export function momentFolded(since, now, keep = false, ms = COACH_FOLD_MS) { return !keep && since != null && now - since >= ms; }

/** 접힌 알약에 쓰는 주제(가독성 개편 #31): 「처음이에요」만으로는 무슨 안내인지 몰라서. 모르는 안내는 글 맨 앞 그림 + 「안내」 */
export const COACH_TOPIC = Object.freeze({ room: "🛋️ 방 꾸미기 안내", tug: "🎣 낚시 안내", gift: "🎁 선물 안내", done: "🔨 첫 공사 안내", night: "🌙 첫 밤 안내" });
export function coachTopic(kind, text = "") {
  if (COACH_TOPIC[kind]) return COACH_TOPIC[kind];
  const m = /^\p{Extended_Pictographic}️?/u.exec(String(text || "").trim());
  return m ? `${m[0]} 안내` : "처음이에요";
}

const coachHit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
/** 말풍선(box)이 따라가기 카드·선물 판·건물 카드(avoid)를 가리면: 접힌 알약은 숨기고, 펼친 안내는 그 위로 올려 봄(minTop 밑으로는 안 감).
 *  올린 자리가 다른 카드나 block(위쪽 칩·알림·🏝️ 전체 보기)을 덮으면 올리지 않고 제자리에 둠 — 가로 폰에서 올린 안내가 금고·시간 칩을 덮던 것.
 *  펼친 안내는 숨기지 않음: 처음 안내 단계는 꼭 보여야 하고, 접힌 알약의 「펼치기」를 눌렀는데 사라지면 안 되니까(「알겠어요」로 닫힘).
 *  box·avoid·block: { left, top, right, bottom }(화면 px). 결과 { top, hide } — 겹치지 않게 되면 다시 보임(부르는 쪽이 0.4초마다 다시 셈) */
export function coachDodge(box, avoid, folded, minTop = 8, block = []) {
  const rs = avoid.filter(Boolean), bs = block.filter(Boolean);
  if (!rs.some(r => coachHit(box, r))) return { top: box.top, hide: false };
  if (folded) return { top: box.top, hide: true };
  const h = box.bottom - box.top, col = rs.filter(r => r.left < box.right - 1 && box.left < r.right - 1);   // 위아래로 겹칠 수 있는 것(같은 세로 띠)
  const top = Math.min(...col.map(r => r.top)) - h - 8, up = { left: box.left, right: box.right, top, bottom: top + h };   // { ...box }는 안 됨: 브라우저의 DOMRect는 left·right가 제 속성이 아니라 펼치면 빠짐(올린 자리가 무엇과 겹치는지 못 셌음)
  return top >= minTop && ![...rs, ...bs].some(r => coachHit(up, r)) ? { top, hide: false } : { top: box.top, hide: false };
}
