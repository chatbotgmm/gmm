// ✏️ 여기만 고치면 됨: 별 이름, 별 조건 글, 목표 줄 글, 손님 글은 모두 이 파일에 모아 둠.
//  초안이라 사람이 다듬는다. 고칠 때 지킬 것
//  · 한 줄에 괄호는 쓰지 않고 가운뎃점은 되도록 적게
//  · 조건 글은 18자 안쪽, 숫자는 진행도에만 씀 → 글에는 숫자를 넣지 않음
//  · 화폐는 동전 🪙
//  · 갈매미 말풍선은 반말, 화면 안내는 해요체
// 1단계에서는 별과 목표 줄 글만 있다. 손님 고향, 바라는 것, 엽서 글은 2단계에서 여기에 더한다.

/** 별 이름: 별 화면 제목과 큰 카드 제목. 0번은 별이 없을 때 */
export const STAR_NAMES = [
  "이름 없는 섬",
  "소문이 나기 시작한 마을",
  "바다 건너까지 소문난 마을",
  "손님이 끊이지 않는 마을",
  "엽서가 쌓이는 마을",
  "유명한 마을",
];

/** 별 조건 글: 조건 id → { icon, label }. 별 화면과 목표 목록, 목표 줄에 그대로 나옴 */
export const STAR_REQ_TEXT = {
  "s1.guest": { icon: "⛵", label: "첫 손님 맞이하기" },
  "s1.guest.p": { icon: "💭", label: "갈매미 소원 들어주기" },
  "s1.gulls": { icon: "🐦", label: "갈매미 식구 늘리기" },
  "s1.deco": { icon: "🌷", label: "장식 짓기" },
  "s2.kinds": { icon: "🏘", label: "여러 가지 건물 짓기" },
  "s2.plaza": { icon: "⛲", label: "장식이 모인 광장 꾸미기" },
  "s2.wishes": { icon: "💭", label: "갈매미 소원 들어주기" },
  "s2.evolved": { icon: "🌱", label: "변신한 갈매미 만나기" },
  "s3.forms": { icon: "📖", label: "여러 모습의 갈매미 만나기" },
  "s3.festival": { icon: "🎪", label: "계절 축제 열기" },
  "s3.chapter": { icon: "🗝", label: "비밀 수첩 둘째 장 열기" },
  "s3.delight": { icon: "💗", label: "손님이 반하게 하기" },
  "s4.kinds": { icon: "🏘", label: "더 많은 건물 짓기" },
  "s4.plazas": { icon: "⛲", label: "꾸민 광장 늘리기" },
  "s4.settled": { icon: "🏠", label: "손님이 주민이 되기" },
  "s4.lamp": { icon: "🗼", label: "등대에 불 켜기" },
  "s5.forms": { icon: "📖", label: "더 많은 모습 만나기" },
  "s5.gulls": { icon: "🐦", label: "주민 늘리기" },
  "s5.ended": { icon: "📜", label: "섬의 비밀 끝까지 읽기" },
  "s5.kinds": { icon: "🧳", label: "모든 손님 만나기" },
};

/** 목표 줄 글 */
export const GOAL_TEXT = {
  repGuests: "손님을 더 맞이해요",          // 별 조건은 다 됐고 평판만 모자랄 때 → 2단계부터
  repWishes: "소원을 더 들어줘요",          // 손님이 아직 없을 때
  ready: "준비됐어요",                     // ★2 준비됐어요
  wait: "기다리면 돼요",
  waitEvolve: "변신을 기다리는 중",            // 변신한 갈매미·여러 모습 조건
  waitWish: "소원을 기다리는 중",            // 소원 조건인데 지금 빈 소원이 없을 때
  waitStory: "비밀 수첩 조각을 찾는 중",
  waitFestival: "다음 축제를 기다리는 중",
  top: "유명한 마을이 됐어요",
  storyFix: "고치기",                      // 「등대 문 고치기」
};
