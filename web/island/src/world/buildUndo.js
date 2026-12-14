// 짓기 되돌리기(편의성 점검 8번): 방금 놓은 건물을 ↶로 무름 = 철거.
// 규칙: 플레이어가 놓은 건물(b.undoable)이고, 아직 아무것도 더 쓰지 않았을 때만 — 망치질 0번(b.hits 0 → 품삯도 아직 안 나감)이고 재료를 하나도 쓰지 않음(b.used 없음).
//   값 없는 건설: 놓을 때 금고에서 나간 돈이 없으니 돌려줄 것도 없음(웃돈 품삯 b.bonus는 아직 아무에게도 안 간 약속일 뿐).
//   공사가 시작된 뒤에는 되돌리기 대신 🧹 철거(쓴 재료·치른 품삯은 그대로 — World.removeBuilding).

/** 되돌릴 수 없는 까닭(되돌릴 수 있으면 ""). b = 건물 자료, done = 다 지었나 */
export function undoBlock(b, done = false) {
  if (!b) return "이미 없어요";
  if (!b.undoable) return "되돌릴 수 없는 건물이에요";
  if (done) return "다 지어져서 되돌릴 수 없어요";
  if (b.hits > 0 || b.used) return "공사가 시작돼서 되돌릴 수 없어요. 🧹 철거는 할 수 있어요";
  return "";
}
