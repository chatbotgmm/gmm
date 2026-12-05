// 캔버스 글씨용 글꼴 줄 — index.html의 --ff-ui와 같은 순서(한글 → 시스템 → 기기 컬러 이모지 → GMM Emoji(새 이모지 🪙 등, tools/emoji_font.py)).
// 캔버스 font에는 CSS 변수를 못 써서 여기 한 번 적고 room.js·pierDress.js가 같이 씀. tests/emojifont.test.js가 index.html과 같은지 봄.
export const UI_FONT_FAMILY = `"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "GMM Emoji", sans-serif`;
