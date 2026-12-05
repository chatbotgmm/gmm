// 알림 미루기(사용자 결정 「알림 미루기」 #70): 플레이어가 읽는 카드·판이 열려 있으면 저절로 오는 알림은 그 위에 그리지 않고 기다렸다가, 닫힌 뒤 차례로 보여 줌.
// 순수 로직(DOM·타이머 없음 → tests/overlaygate.test.js). 무엇이 「읽는 판」인지는 probe(화면이 주는 함수: hud.readingSurface)가 알려 줌.
//  · 읽는 판: 건물·집·손님·부두 카드(#houseCard) · 갈매폰과 앱(은행·역할 앱 포함) · 방 안 · 편지·묻는 창·불러오기 · 선물 판 · 휴대폰에서 펼친 갈매미 카드 · 건설 갤러리
//  · 미루는 것(저절로 오는 것): 알림 줄의 마을 소식(hud.status queue) · 보상 띠(medium) · 처음 안내 말풍선(단계·첫 밤) · 저절로 오는 바로 알림(누른 지 오래면)
//  · 안 미루는 것: 큰 보상 카드(big) · 플레이어가 방금 누른 것의 대답(바로 알림 · 판 안 단추를 누른 직후의 보상 띠) · 처음 만나는 상호작용 안내(방·낚시·선물)
//  · 닫힌 뒤: 잠깐(GATE_CALM_MS) 쉬었다가 저마다의 차례(알림 줄 4~6초씩, 띠 2.6초씩)로 하나씩. 같은 글은 ×2로 묶고, 주의(warn·error)는 버리지 않음
//  · 오래(GATE_BADGE_MS) 열려 있으면 기다리는 수만 작은 🔔 n 표로(카드와 겹치지 않는 자리 — badgeSpot)
export const GATE_TAP_MS = 2000;     // 이 안에 누른 것의 대답은 「방금 누른 것」
export const GATE_CALM_MS = 350;     // 판이 닫힌 뒤 기다리던 알림을 꺼내기 전 쉼
export const GATE_BADGE_MS = 20000;  // 판이 이만큼 열려 있으면 🔔 n 표
export const GATE_MAX = 8;           // 판이 열린 동안 알림 줄이 기다리게 하는 수(평소 3)
export const GATE_GAP_MS = 600;      // whenFree로 맡긴 일을 하나씩 꺼내는 틈
/** 닫힌 뒤 갈래마다 조금씩 늦게(한꺼번에 셋이 뜨지 않게): 알림 줄 → 보상 띠 → 처음 안내 */
export const GATE_STAGGER = Object.freeze({ toast: 0, reward: 1200, coach: 4000 });   // 처음 안내는 보상 띠(1.2초 + 2.6초)가 지나간 뒤

/** 판 하나. probe() = 지금 열린 읽는 판 이름(없으면 null). hold(이름)/release(이름) = 화면에 없는 이유로 붙잡기 */
export function makeOverlayGate({ probe = () => null, tapMs = GATE_TAP_MS, calmMs = GATE_CALM_MS, badgeMs = GATE_BADGE_MS, gap = GATE_GAP_MS } = {}) {
  const holds = new Set(), waiting = [], counters = new Map();
  let since = null, freeSince = -Infinity, lastTap = -Infinity, lastTapIn = -Infinity, nextAt = 0;
  /** 열린 때·닫힌 때 적기(누가 먼저 묻든 — tick을 기다리지 않음: 닫히자마자 ready가 옛 닫힌 때를 보지 않게) */
  const sync = now => { const b = api.isBusy();
    if (b) { if (since == null) since = now; }
    else if (since != null) { since = null; freeSince = now; nextAt = Math.max(nextAt, now + calmMs); }
    return b; };
  const api = {
    /** 지금 읽는 판(이름) 또는 null */
    isBusy() { if (holds.size) return holds.values().next().value; return probe() || null; },
    hold(name) { holds.add(name); }, release(name) { holds.delete(name); },
    /** 누름 적기. inPanel = 열린 판 안의 단추를 누름(그 대답 보상 띠는 바로 보여 줌) */
    tap(now, inPanel = false) { lastTap = now; if (inPanel) lastTapIn = now; },
    /** 방금 누른 것의 대답인가(아무 데나 누름) */
    fresh(now) { return now - lastTap < tapMs; },
    /** 방금 판 안 단추를 누른 것의 대답인가 */
    freshIn(now) { return now - lastTapIn < tapMs; },
    /** 기다리던 것을 꺼내도 되나: 판이 없고, 닫힌 지 calmMs(+ 갈래마다 늦춤 extra)가 지남 */
    ready(now, extra = 0) { return !sync(now) && now - freeSince >= calmMs + extra; },
    /** 주기적으로(0.25초): 열린 때·닫힌 때를 적고, 맡긴 일을 하나 꺼냄. 돌려주는 값 = 지금 한 일(없으면 null) */
    tick(now) {
      const b = sync(now);
      if (b || !waiting.length || now < nextAt || now - freeSince < calmMs) return null;
      const it = waiting.shift(); nextAt = now + gap; it.fn(it.n); return it;
    },
    /** 판이 없으면 바로 fn(1), 있으면 맡겨 둠(같은 key는 하나로 묶고 n을 셈). 돌려주는 값 "now" | "held" */
    whenFree(fn, { key = null, now = 0 } = {}) {
      if (!sync(now) && now - freeSince >= calmMs && !waiting.length) { fn(1); return "now"; }
      const same = key != null && waiting.find(x => x.key === key);
      if (same) { same.n++; same.fn = fn; } else waiting.push({ fn, key, n: 1 });
      return "held";
    },
    /** 저마다 차례를 가진 곳(알림 줄·보상 띠)이 기다리는 수를 알려 줌 */
    count(name, f) { counters.set(name, f); },
    pending() { let n = waiting.length; for (const f of counters.values()) n += Math.max(0, f() | 0); return n; },
    /** 열린 지 얼마나(ms). 안 열렸으면 0 */
    openFor(now) { sync(now); return since == null ? 0 : now - since; },
    /** 🔔 n 표: 오래 열려 있고 기다리는 것이 있을 때만 */
    badge(now) { sync(now); const n = api.pending(); return { show: since != null && now - since >= badgeMs && n > 0, n }; },
    get waiting() { return waiting; },
  };
  return api;
}

/** 처음 안내(coach)를 미룰까: 읽는 판이 열려 있거나 닫힌 지 얼마 안 됨(GATE_STAGGER.coach). 단 건설 갤러리는 아님 —
 *  처음 안내 3단계(집 고르고 땅 누르기)가 바로 건설 모드 안에서 하는 일이고, 「첫 공사장이 섰어요」는 방금 놓은 것의 대답이라서 */
export function coachQuiet(gate, now) { return !!gate && gate.isBusy() !== "build" && !gate.ready(now, GATE_STAGGER.coach); }

/** 누름을 「방금 누른 것」으로 셀까(gate.tap에 넘길 값). 판이 없으면 모두 셈. 판이 열려 있으면 단추(판 안 대답 · inPanel)와 3D 화면(판 밖 섬을 누름)만 셈 —
 *  판의 글을 읽거나 끌어 내리며 누른 것은 안 셈(그 사이에 저절로 온 바로 알림이 카드 위에 뜨지 않게). 돌려주는 값 null = 안 셈 | { inPanel } */
export function tapKind(busy, { button = false, canvas = false } = {}) {
  if (!busy) return { inPanel: false };
  if (button) return { inPanel: true };
  return canvas ? { inPanel: false } : null;
}

const importantKind = k => k === "warn" || k === "error";
/** 알림 줄 대기열에 넣기(같은 글은 ×n으로 묶음 · 넘치면 주의가 아닌 오래된 것부터 버림). 돌려주는 값 = 버린 것들
 *  q: [{ text, kind, n, at? }] · held: 판이 열려 있나(그때는 대기열 전체에서 같은 글을 찾음 · 더 많이 기다림) */
export function queueToast(q, it, { held = false, max = held || q.length > 3 ? GATE_MAX : 3 } = {}) {   // 판이 닫힌 뒤 아직 다 못 꺼낸 것(3개 넘게 남음)도 버리지 않음
  const same = held ? q.find(x => x.q && x.text === it.text) : (q[q.length - 1]?.q && q[q.length - 1].text === it.text ? q[q.length - 1] : null);
  if (same) { same.n = (same.n || 1) + (it.n || 1); if (it.full) same.full = true; if (JSON.stringify(same.at ?? null) !== JSON.stringify(it.at ?? null)) same.at = null; return []; }
  q.push(it); const out = [];
  while (q.length > max) { let i = q.findIndex(x => !importantKind(x.kind)); if (i < 0) { if (q.length <= max * 2) break; i = 0; } out.push(...q.splice(i, 1)); }   // 주의(warn·error)는 버리지 않음
  return out;
}
/** 판이 열렸을 때 보이던 마을 소식을 대기열 맨 앞으로 되돌림(닫힌 뒤 처음부터 다시) */
export function requeueToast(q, cur) { if (cur && cur.q) { q.unshift(cur); return true; } return false; }

/** 🔔 n 표 글 */
export const badgeText = n => `🔔 ${n}`;
export const badgeLabel = n => `기다리는 알림 ${n}개, 창을 닫으면 차례로 보여요`;
const hits = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
/** 표 자리 고르기: 후보 네모(cands, 앞에서부터) 중 피할 것(avoid)과 안 겹치고 화면(view) 안인 첫 것. 없으면 null(표를 안 띄움) */
export function badgeSpot(cands, avoid, view = { left: 0, top: 0, right: Infinity, bottom: Infinity }) {
  for (const c of cands) {
    if (!c || c.left < view.left || c.top < view.top || c.right > view.right || c.bottom > view.bottom) continue;
    if (!avoid.some(a => a && hits(c, a))) return c;
  }
  return null;
}
