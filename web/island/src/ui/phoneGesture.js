// 갈매폰 몸짓 규칙(순수, DOM 없음 — 폰 개편 #46 P2). phoneShell.js가 손가락 자리를 넘겨 주고 여기서 뜻을 정함.
//  · 위쪽(상태 막대 · 앱 머리 막대 · 위 손잡이 둘레 · 홈의 빈 곳 · 맨 위까지 올라간 목록 안)에서 아래로 끌기 → 폰 닫기(phoneHome.dragCloses). 목록이 내려가 있으면 스크롤
//  · 아래 홈 막대를 밀어 올리거나 누르기 → 홈 화면으로(실제 폰처럼. 화면 아래 끝은 닫기에 쓰지 않음)
//  · 화면 왼쪽 가장자리(EDGE_PX)에서 오른쪽으로 밀기 → 뒤로 한 단계(hud.phoneBackStep: 앱 → 홈, 쪽 → 목록)
//  · 움직임 줄이기 · 효과 끄기: 손가락을 따라 움직이지 않고, 열고 닫기와 화면 바꾸기는 120 ms 투명도만
import { dragCloses } from "./phoneHome.js";

/** 왼쪽 가장자리 칸(px): 화면 안쪽 왼쪽 끝에서 이만큼 안에서 시작한 끌기만 「뒤로」 */
export const EDGE_PX = 24;
/** 이만큼 움직여야 몸짓으로 봄(그 전엔 누르기일 수 있음) */
export const SLOP_PX = 10;
/** 움직임 줄이기 · 효과 끄기일 때 투명도 시간(ms) · 보통 닫기 시간 */
export const CALM_MS = 120, CLOSE_MS = 200;

/** 시작 자리 → 할 수 있는 몸짓들. at: { top 위쪽 잡는 곳인가, edge 왼쪽 가장자리인가, homeBar 홈 막대인가 }, canBack: 뒤로 갈 곳이 있나(앱 · 설정 쪽) */
export function zonesOf(at, canBack) {
  const z = new Set();
  if (at?.top) z.add("close");
  if (at?.edge && canBack) z.add("back");
  if (at?.homeBar) z.add("home");
  return z;
}
/** 가장자리 안인가: x(화면 좌표)가 화면 안쪽 왼쪽 끝(left)에서 EDGE_PX 안 */
export const inEdge = (x, left) => x - left >= 0 && x - left <= EDGE_PX;

/** 처음 SLOP_PX를 넘게 움직였을 때 몸짓을 정함. "wait"(아직) · "close" · "back" · "home" · null(몸짓 아님: 스크롤이나 누르기에 맡김) */
export function gestureOf(zones, dx, dy) {
  if (Math.abs(dx) < SLOP_PX && Math.abs(dy) < SLOP_PX) return "wait";
  const across = Math.abs(dx) > Math.abs(dy);
  if (zones.has("back") && across && dx > 0) return "back";
  if (zones.has("close") && !across && dy > 0) return "close";
  if (zones.has("home") && !across && dy < 0) return "home";
  return null;
}

/** 놓을 때: 뒤로 — 화면 폭의 30% 넘게 밀었거나, 빠르게(0.5 px/ms 넘게) 40px 넘게 */
export const backGoes = (dx, vx, w) => dx > 0.3 * (w || 0) || (vx > 0.5 && dx > 40);
/** 놓을 때: 홈 — 40px 넘게 밀어 올렸거나, 빠르게(0.5 px/ms 넘게) 16px 넘게 */
export const homeGoes = (dy, vy) => -dy > 40 || (vy < -0.5 && -dy > 16);
/** 놓을 때 몸짓이 이뤄지나 */
export function releaseDoes(kind, d, size) {
  if (kind === "close") return dragCloses(d.dy, d.vy, size.h);
  if (kind === "back") return backGoes(d.dx, d.vx, size.w);
  if (kind === "home") return homeGoes(d.dy, d.vy);
  return false;
}

/** 놓을 때 속도(px/ms): 최근 100 ms 창(마지막 두 점만 보면 몰려 온 이벤트 1 ms 사이에 느린 끌기도 「빠름」이 됨). 창이 짧으면 16 ms로 봄. hist: [[t, x, y], ...] */
export function velocityOf(hist, now) {
  const h = (hist || []).filter(p => now - p[0] <= 100); if (h.length < 2) return { vx: 0, vy: 0 };
  const a = h[0], b = h[h.length - 1], dt = Math.max(16, b[0] - a[0]);
  return { vx: (b[1] - a[1]) / dt, vy: (b[2] - a[2]) / dt };
}

/** 손가락을 따라 움직일 모양(calm이면 null: 따라가지 않음). 닫기는 아래로만, 뒤로는 오른쪽으로만, 홈은 위로 조금만(최대 40px, 실제 폰처럼 살짝) */
export function followOf(kind, dx, dy, calm) {
  if (calm) return null;
  if (kind === "close") return { x: 0, y: Math.max(0, dy) };
  if (kind === "back") return { x: Math.max(0, dx), y: 0 };
  if (kind === "home") return { x: 0, y: Math.max(-40, Math.min(0, dy)) * 0.5 };
  return null;
}
/** 움직임 시간: calm이면 투명도만 CALM_MS, 아니면 닫기 CLOSE_MS(미끄러짐 + 투명도) */
export const motionOf = calm => calm ? { ms: CALM_MS, slide: false } : { ms: CLOSE_MS, slide: true };
