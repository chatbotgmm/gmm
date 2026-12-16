// 방 화면(집 꾸미기) 판의 글·단추·자리 계산(순수: DOM·three를 모름 → tests/roomui.test.js). 그리는 쪽은 render/room.js.
//  · 머리 줄: 집 이름 + 주인·같이 사는 갈매미 한 줄(세로 폰은 툴팁으로만) + 알약(아늑함). 글에 가운뎃점·괄호를 쓰지 않음(가독성 규칙)
//  · 행동: 고른 가구 = 옮기기(주요) · 돌리기 · 치우기(위험), 놓는 중 = 놓기(주요) · 돌리기 · 취소. 그림 + 낱말
//  · 가구 카드: 이름, 개수, 크기, 아늑함 값을 따로 칸에
//  · 빈 화면 칸: 판(머리·아래 판·옆 판)이 덮지 않는 가장 큰 네모 — 카메라가 방을 그 안에 맞춤(문·계단 글씨가 판 뒤로 숨지 않게)
import { josa } from "../util.js";
import * as M from "../units/mind.js";

/** 머리 줄. who = { owner: 이름|null, mates: [이름], count, cap }, comfort = 아늑함 합 */
export function roomHeadOf(name, who, comfort) {
  const sub = [who.owner ? `주인 ${who.owner}` : "주인 없음", ...(who.mates?.length ? [`같이 사는 ${who.mates.join(", ")}`] : [])].join(", ");
  const pills = [{ key: "comfort", icon: "🛋️", text: String(comfort), label: `아늑함 ${comfort}` }];   // 👥 주민 n/m 알약은 없앰(2026-12-08): 방 안 갈매미가 보임
  return { title: name, sub, pills };
}

/** 행동 단추 목록. st = { ghost: bool, ghostOk: bool, sel: bool, hasAuto: bool }. kind: main(주황 채움) | danger(빨간 테) | plain */
export function roomActsOf(st) {
  if (st.ghost) return [
    { key: "cancel", icon: "✕", label: "취소", kind: "plain" },
    { key: "rotate", icon: "", label: "돌리기", kind: "plain" },
    { key: "commit", icon: "✅", label: "놓기", kind: st.ghostOk ? "main" : "plain" },
  ];
  if (st.sel && st.use) return [                                               // 옮기기 모드가 아닐 때 가구를 누르면 그 가구의 쓰임이 먼저(2026-12-11)
    { key: "use", icon: st.use === "sleep" ? "💤" : st.use === "read" ? "📖" : "🪑", label: st.use === "sleep" ? "재우기" : "쓰게 하기", kind: "main" },
    { key: "move", icon: "↔", label: "옮기기", kind: "plain" },
    { key: "rotate", icon: "", label: "돌리기", kind: "plain" },
    { key: "stow", icon: "📦", label: "치우기", kind: "danger" },
  ];
  if (st.sel) return [
    { key: "move", icon: "↔", label: "옮기기", kind: "main" },
    { key: "rotate", icon: "", label: "돌리기", kind: "plain" },
    { key: "stow", icon: "📦", label: "치우기", kind: "danger" },
  ];
  return st.hasAuto ? [{ key: "tidy", icon: "🪄", label: "정리하기", kind: "plain" }] : [];
}

/** 고른 가구가 하는 일 한 줄. user = 지금 그 가구를 쓰는 갈매미(없으면 null). 침대 배수 = M.SLEEP_GAIN.bed ÷ out(0.16 ÷ 0.08 = 2) */
export function furniFnOf(f, user) {
  const k = f?.use, by = user ? ` · 지금 ${josa(user.name, "이", "가")} ${k === "sleep" ? "자는" : "쓰는"} 중` : "";
  if (k === "sleep") return `💤 여기서 자면 밖에서 잘 때보다 피로가 ${Math.round(M.SLEEP_GAIN.bed / M.SLEEP_GAIN.out * 10) / 10}배 빨리 풀려요${by}`;
  if (k === "sit") return `🪑 앉아 쉬면 재미가 차요. 피로는 잠과 카페로만 풀려요${by}`;
  if (k === "read") return `📖 책을 보면 재미가 차요${by}`;
  return `🛋️ 놓아 두면 집이 아늑해져요(아늑함 +${f?.comfort || 0})`;
}

/** 가구 카드. f = FURNITURE 한 줄, n = 개수, bag = 마을 가방에서 옴 */
export const furniCardOf = (f, n, bag) => ({ name: f.name, count: `${n}개`, size: `${f.footprint.w}×${f.footprint.d}칸`, comfort: `+${f.comfort || 0}`, bag: !!bag });

/** 고른 가구·놓는 가구 줄의 안내 */
export const roomSelLine = (name, placing) => placing ? `${name}: 놓을 칸을 눌러요` : `${name}을 골랐어요`;

/** 판이 덮지 않는 가장 큰 네모. rects = [{ left, top, right, bottom }](화면 px), 넓은 것부터 하나씩 네 방향 중 남는 넓이가 가장 큰 쪽으로 잘라 냄 */
export function roomFreeRect(W, H, rects) {
  let f = { left: 0, top: 0, right: W, bottom: H };
  const area = r => Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);
  const list = (rects || []).filter(r => r && r.right > r.left && r.bottom > r.top).sort((a, b) => area(b) - area(a));
  for (const r of list) {
    if (r.right <= f.left || r.left >= f.right || r.bottom <= f.top || r.top >= f.bottom) continue;   // 이미 밖
    const opts = [{ ...f, right: Math.min(f.right, r.left) }, { ...f, left: Math.max(f.left, r.right) }, { ...f, bottom: Math.min(f.bottom, r.top) }, { ...f, top: Math.max(f.top, r.bottom) }];
    f = opts.reduce((a, b) => area(b) > area(a) ? b : a);
  }
  return { ...f, width: f.right - f.left, height: f.bottom - f.top };
}

/** 카메라 맞추기 한 걸음: 투영한 점들의 상자(box, 화면 px)를 빈 네모(free) 안 여백(pad)에 넣는 배율(>1 = 더 멀리)과 화면 밀기(px) */
export function roomFitStep(box, free, pad) {
  const fw = Math.max(40, free.width - 2 * pad), fh = Math.max(40, free.height - 2 * pad);
  const bw = Math.max(1, box.right - box.left), bh = Math.max(1, box.bottom - box.top);
  return { scale: Math.max(bw / fw, bh / fh), dx: (free.left + free.right) / 2 - (box.left + box.right) / 2, dy: (free.top + free.bottom) / 2 - (box.top + box.bottom) / 2 };
}

/** 방 이름 → 그림(2026-12-08 「UI가 화면을 너무 가림」: 층 탭과 문 위 글씨 「1층 부엌」 「⬆ 위층」 대신). 이름은 읽어 주기·툴팁으로만 */
export function levelIcon(name = "") {   // 거실은 📺: 🛋️는 아늑함 알약이라 같은 머리 줄에서 두 뜻이 되지 않게
  const s = String(name);
  return /부엌/.test(s) ? "🍳" : /침실/.test(s) ? "🛏️" : /거실/.test(s) ? "📺" : /욕실|목욕/.test(s) ? "🛁" : /큰 방|원룸/.test(s) ? "🏠" : /작은 방/.test(s) ? "🧸" : "🚪";
}
/** 방 이름의 층 번호(「2층 침실」 → 2, 없으면 0) */
export const levelFloor = name => { const m = /(\d+)층/.exec(String(name || "")); return m ? +m[1] : 0; };
