// 「처음이에요」 말풍선(상호작용을 처음 만날 때 한 번) 규칙 — DOM 없이 계산만(node --test로 시험). 편의성 점검 13번:
// 몇 초 뒤 한 줄로 접히고(위쪽 100 px를 오래 가리지 않게), 건설 모드·방 안에서는 숨김(방 안내만 방 안에서).

/** 처음 보인 뒤 이만큼(ms) 지나면 한 줄로 접음(「펼치기」로 다시 펼치면 그 안내는 더 안 접음) */
export const COACH_FOLD_MS = 6000;

/** 이 안내를 지금 보여도 되나: 방 안내는 방 안에서만, 나머지(선물·입질)는 둘러보기에서만(건설 모드·방 안이면 기다림) */
export function momentShowable(kind, { inRoom = false, editMode = false } = {}) {
  return kind === "room" ? inRoom : !inRoom && !editMode;
}

/** 대기열에서 지금 보일 안내(보일 수 없는 것은 건너뜀 — 앞의 선물 안내 때문에 방 안내가 막히지 않게). 없으면 null */
export function pickMoment(queue, ctx) { return queue.find(k => momentShowable(k, ctx)) ?? null; }

/** 접을까: 처음 보인 때(since)에서 COACH_FOLD_MS가 지났고 펼쳐 두기(keep)를 안 눌렀으면 */
export function momentFolded(since, now, keep = false, ms = COACH_FOLD_MS) { return !keep && since != null && now - since >= ms; }

/** 접힌 알약에 쓰는 주제(가독성 개편 #31): 「처음이에요」만으로는 무슨 안내인지 몰라서. 모르는 안내는 글 맨 앞 그림 + 「안내」 */
export const COACH_TOPIC = Object.freeze({ room: "🛋 방 꾸미기 안내", tug: "🎣 낚시 안내", gift: "🎁 선물 안내", done: "🔨 첫 공사 안내" });
export function coachTopic(kind, text = "") {
  if (COACH_TOPIC[kind]) return COACH_TOPIC[kind];
  const m = /^\p{Extended_Pictographic}️?/u.exec(String(text || "").trim());
  return m ? `${m[0]} 안내` : "처음이에요";
}

const coachHit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
/** 말풍선(box)이 따라가기 카드·선물 판·건물 카드(avoid)를 가리면: 펼친 안내는 그 위로 올려 보고(minTop 밑으로는 안 감), 그래도 가리거나 접힌 알약이면 숨김.
 *  box·avoid: { left, top, right, bottom }(화면 px). 결과 { top, hide } — 겹치지 않게 되면 다시 보임(부르는 쪽이 0.4초마다 다시 셈) */
export function coachDodge(box, avoid, folded, minTop = 8) {
  const rs = avoid.filter(Boolean);
  if (!rs.some(r => coachHit(box, r))) return { top: box.top, hide: false };
  if (!folded) {
    const h = box.bottom - box.top, col = rs.filter(r => r.left < box.right - 1 && box.left < r.right - 1);   // 위아래로 겹칠 수 있는 것(같은 세로 띠)
    const top = Math.min(...col.map(r => r.top)) - h - 8;
    if (top >= minTop && !rs.some(r => coachHit({ ...box, top, bottom: top + h }, r))) return { top, hide: false };
  }
  return { top: box.top, hide: true };
}
