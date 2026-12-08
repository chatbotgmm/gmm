// ✏️ 여기만 고치면 됨: 별 이름, 별 조건 글, 목표 줄 글, 손님 글은 모두 이 파일에 모아 둠.
//  초안이라 사람이 다듬는다. 고칠 때 지킬 것
//  · 한 줄에 괄호는 쓰지 않고 가운뎃점은 되도록 적게
//  · 조건 글은 18자 안쪽, 숫자는 진행도에만 씀 → 글에는 숫자를 넣지 않음
//  · 화폐는 동전 🪙
//  · 갈매미 말풍선은 반말, 화면 안내는 해요체
// 1단계: 별과 목표 줄 글. 2단계: 손님 종류, 고향, 바라는 것, 말풍선, 부두 카드 글. 3단계: 주민 되기, 엽서, 도감 표시. 4단계: 별이 오를 때 세상 변화.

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
  "s2.kinds": { icon: "🏘️", label: "여러 가지 건물 짓기" },
  "s2.plaza": { icon: "⛲", label: "장식이 모인 광장 꾸미기" },
  "s2.wishes": { icon: "💭", label: "갈매미 소원 들어주기" },
  "s2.evolved": { icon: "🌱", label: "변신한 갈매미 만나기" },
  "s3.forms": { icon: "📖", label: "여러 모습의 갈매미 만나기" },
  "s3.festival": { icon: "🎪", label: "계절 축제 열기" },
  "s3.chapter": { icon: "🗝️", label: "비밀 수첩 둘째 장 열기" },
  "s3.delight": { icon: "💗", label: "손님이 반하게 하기" },
  "s4.kinds": { icon: "🏘️", label: "더 많은 건물 짓기" },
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
  repGuests: "손님을 더 맞이해요",          // 별 조건은 다 됐고 평판만 모자랄 때
  repWishes: "소원을 더 들어줘요",          // 손님이 아직 없을 때
  ready: "준비됐어요",                     // ★2 준비됐어요
  wait: "기다리면 돼요",
  waitEvolve: "변신을 기다리는 중",            // 변신한 갈매미·여러 모습 조건
  waitWish: "소원을 기다리는 중",            // 소원 조건인데 지금 빈 소원이 없을 때
  waitStory: "비밀 수첩 조각을 찾는 중",
  waitFestival: "다음 축제를 기다리는 중",
  waitBoat: "배를 기다리는 중",              // 첫 손님·손님 종류 조건
  waitGuest: "손님을 기다리는 중",           // 반했어요 조건인데 손님이 없을 때
  waitSettle: "손님이 눌러살기를 기다리는 중",
  top: "유명한 마을이 됐어요",
  storyFix: "고치기",                      // 「등대 문 고치기」
};

// ---------------------------------------------------------------- 손님(2단계)
//  손님은 배를 타고 와서 빈 집에 묵거나 당일로 둘러보고 떠남. 종류마다 좋아하는 바람과 말버릇이 다름.
//  likes: 이 종류가 자주 바라는 것(바람 id, 건물을 보는 바람은 "see:카페 id"처럼). gifts: 떠날 때 두고 가는 선물 물건 id(catalog ITEMS의 gift 물건 → 내 주머니)
//  arrive · happy · leave: 머리 위 말풍선(반말). {home}은 고향 이름으로 바뀜

/** 손님 종류. from = 이 별부터 배에 섞임(처음부터 넷) */
export const GUEST_KINDS = [
  { id: "traveler", icon: "🧳", name: "여행객", from: 0, likes: ["seeSea", "newBuild", "decoNear", "see:fountain", "see:stairs"],
    gifts: ["postcard", "seaglass", "shell"],
    arrive: ["안녕! 구경 좀 할게", "{home}에서 왔어", "여기가 소문난 섬이구나"], happy: ["오길 잘했다!", "여기 좋다~", "와, 멋지다"], leave: ["잘 놀다 간다!", "또 올게!"] },
  { id: "gourmet", icon: "🍙", name: "미식가", from: 0, likes: ["harvest", "cocoa", "fishCatch", "see:market", "see:cafe", "build:cafe", "build:market"],
    gifts: ["acorn", "clover", "goby"],
    arrive: ["맛있는 냄새가 나는데?", "배고파서 왔어", "{home}보다 맛있을까?"], happy: ["맛있다~", "이 맛이야!", "한 그릇 더!"], leave: ["그 맛 잊지 않을게", "배불러, 고마워!"] },
  { id: "angler", icon: "🎣", name: "낚시 손님", from: 0, likes: ["fishCatch", "seasonFish", "see:dock", "see:aquarium", "build:dock", "build:aquarium", "seeSea"],
    gifts: ["shell", "goby", "moonShell"],
    arrive: ["입질 좋은 데 어디야?", "낚싯대 챙겨 왔어", "물 냄새 좋다"], happy: ["손맛 최고!", "월척이다!", "물이 맑네"], leave: ["다음엔 더 큰 걸 낚을래", "손맛 잊지 않을게"] },
  { id: "photographer", icon: "📷", name: "사진가", from: 0, likes: ["night", "plaza", "decoNear", "newDeco", "see:fountain", "see:windmill", "see:flowerbed", "build:fountain", "build:streetlamp"],
    gifts: ["starNote", "fireflyJar", "postcard"],
    arrive: ["어디부터 찍을까", "빛이 좋다", "{home}에 보여 줄 사진 찍을래"], happy: ["찰칵! 예쁘다", "이건 꼭 찍어야 해", "한 장 더!"], leave: ["사진 잔뜩 찍었어", "이 섬 자랑하러 갈래"] },
  { id: "gardener", icon: "🌷", name: "꽃 손님", from: 1, likes: ["decoNear", "newDeco", "harvest", "see:flowerbed", "see:field", "build:flowerbed", "build:field", "plaza"],
    gifts: ["blossom", "clover", "acorn"],
    arrive: ["꽃 냄새 맡으러 왔어", "흙 냄새 좋다", "꽃밭 있어?"], happy: ["꽃 예쁘다~", "향기 좋다", "잘 자랐네"], leave: ["꽃씨 두고 갈게", "꽃처럼 예쁜 섬이야"] },
  { id: "storyteller", icon: "📖", name: "이야기꾼", from: 2, likes: ["greet", "night", "seeLight", "see:post", "build:post", "newBuild"],
    gifts: ["starNote", "postcard", "glowWeed"],
    arrive: ["재밌는 이야기 없어?", "{home} 이야기 들려줄까", "옛날 옛적에…"], happy: ["좋은 이야깃거리야", "적어 둬야지", "오, 그렇구나"], leave: ["이 섬 이야기 퍼뜨릴게", "다음 이야기도 기대해"] },
];

/** 고향: 「조개섬에서 온 몽돌」. 섬 이름만 적음 */
export const HOMETOWNS = ["조개섬", "솔바람섬", "몽돌섬", "등대섬", "해무리섬", "갯바위섬", "노을섬", "산호섬", "버들섬", "달맞이섬", "파도섬", "소금섬"];

/** 바라는 것 글: 손님 카드와 목표 줄에 그대로 나옴. 18자 안쪽, 숫자 없이. say = 이뤄질 때 머리 위 말풍선(반말)
 *  {name}: 건물 이름 · 갈매미 이름 · 모습 이름 · 묵는 곳 이름으로 바뀜 */
export const WISH_TEXT = {
  see: { icon: "👀", label: "{name} 구경", say: "와, {name}다!" },
  seeGull: { icon: "🐦", label: "{name} 갈매미 만나기", say: "{name} 갈매미다!" },
  seeSea: { icon: "🌊", label: "바다 구경", say: "바다 냄새 좋다~" },
  seeLight: { icon: "🗼", label: "등대 불빛 보기", say: "등대 불빛이다…" },
  newDeco: { icon: "🌷", label: "새 장식 구경", say: "새 장식 예쁘다!" },
  decoNear: { icon: "🌼", label: "{name} 둘레 꾸미기", say: "여기 예뻐졌다!" },
  harvest: { icon: "🥕", label: "갓 딴 채소 맛보기", say: "아삭아삭 맛있다!" },
  fishCatch: { icon: "🎣", label: "낚시 구경", say: "잡았다!" },
  seasonFish: { icon: "🐟", label: "제철 물고기 보기", say: "제철 물고기다!" },
  greet: { icon: "👋", label: "{name}와 인사하기", say: "안녕, 반가워!" },
  cocoa: { icon: "☕", label: "카페 코코아 마시기", say: "코코아 따뜻하다~" },
  bedFurni: { icon: "🛋️", label: "묵는 집에 가구 놓기", say: "푹신하다~" },
  newBuild: { icon: "🔨", label: "새 건물 짓는 구경", say: "뚝딱뚝딱 멋지다!" },
  night: { icon: "🌙", label: "밤바다 보기", say: "밤바다 반짝인다…" },
  build: { icon: "🏗️", label: "{name}", say: "와, {name}다!" },
  plaza: { icon: "⛲", label: "장식 가득한 광장 걷기", say: "광장 예쁘다!" },
};
/** 건물을 새로 바라는 글(build). 없으면 「건물 이름 보고 싶어요」 꼴로 */
export const BUILD_TEXT = {
  bench: "벤치에 앉아 쉬기", flowerbed: "화단 꽃 보기", streetlamp: "가로등 아래 걷기", fountain: "분수 보기", stairs: "높은 데서 바다 보기",
  cafe: "카페에서 쉬기", market: "시장 구경", windmill: "풍차 구경", aquarium: "수족관 구경", post: "우체국에서 엽서 쓰기", shop: "잡화점 구경",
  dock: "낚시터에서 낚시하기", storehouse: "저장고 구경", field: "밭 구경",
};
/** 장식 둘레 바람의 자리 이름 */
export const SPOT_TEXT = { bed: "묵는 집", harbor: "부두", center: "광장" };

/** 손님 말풍선(반말)과 카드 글 */
export const GUEST_TEXT = {
  dayGuest: "묵을 데가 있으면 더 있을 텐데…",
  delight: "💗 여기 반했어!",
  wishSpark: "✨",
  homeOf: "{home}에서 온 {kind}",              // 손님 카드 둘째 줄
  stayBed: "{house}에 묵어요",
  stayDay: "묵을 집이 없어 오늘만 둘러봐요",
  leaveSoon: "곧 떠나요",
  leaveLater: "조금 더 있어요",
  leaving: "배 타러 가는 중이에요",
  onBoat: "배에서 내리는 중이에요",
  delighted: "이 섬에 반했어요",
};
/** 부두 카드 글 */
export const BOAT_TEXT = {
  title: "부두",
  nextToday: "다음 배는 오늘 {time}쯤 와요",
  nextTomorrow: "오늘 배는 왔어요. 다음 배는 내일 {time}쯤",
  firstSoon: "첫 배가 곧 들어와요",
  beds: "빈 집 {n}채에 손님이 묵을 수 있어요",
  bedsInn: "손님이 {n}명 더 묵을 수 있어요",   // 게스트하우스가 있으면 집 수가 아니라 침대 수로 셈(guests.js bedsFree = 빈 집 + 게스트하우스 빈 침대)
  noBeds: "빈 집이 없어 손님이 당일로 둘러봐요",
  bedsFull: "빈 집마다 손님이 묵고 있어요",
  bedsFullInn: "손님 침대가 모두 찼어요",
  none: "지금은 손님이 없어요",
  full: "손님이 꽉 찼어요. 자리가 나면 다음 배로 손님이 와요",   // 꽉 찬 날의 배는 오지 않고 그날 몫은 지나감 → 다음 날 배
  bedTip: "집을 비워 두면 손님이 묵고 숙박비를 내요",
};

// ---------------------------------------------------------------- 주민 되기·엽서(3단계)
//  반한 손님은 「여기 살고 싶대요」를 물음. [좋아요]를 누르면 그 모습과 이름 그대로 주민이 됨. 실제 하루에 한 명까지.
//  떠난 손님 가운데 평판을 넉넉히 준 손님은 다음 날 이후 「다녀온 사이 편지」에 엽서를 한 장 보냄. 편지 한 통에 엽서는 한 장.

/** 손님 카드 「살고 싶대요」 줄과 단추, 주민이 된 뒤 글 */
export const SETTLE_TEXT = {
  ask: "🏠 여기 살고 싶대요",
  yes: "좋아요",
  later: "다음에",
  room: "🏠 빈 집이 생기면 여기 살고 싶대요",
  giant: "🏠 빈 자이언트의 집이 있으면 살고 싶대요",
  today: "🏠 오늘은 벌써 이사 온 친구가 있어요. 내일 다시 물어봐요",
  full: "🏠 마을이 꽉 차서 더 살 수는 없어요",
  done: "🏠 {name} 우리 마을 주민이 됐어요",          // {name}에는 「몽돌이」처럼 조사까지 붙음
  bubble: "여기 살고 싶어…",                          // 반한 손님 머리 위(반말)
  hello: "오늘부터 여기 살래!",                       // 주민이 된 순간 머리 위(반말)
  came: "{home}에서 온 손님이었어요",                 // 갈매미 카드 한 줄
};

/** 엽서 글(손님 종류마다). 편지에 「💌 몽돌이 조개섬에서 엽서를 보냈어요. "…"」로 들어감. {island}는 섬 이름 */
export const POSTCARDS = {
  traveler: ["{island} 바다가 자꾸 생각나요", "다음 여행도 {island}로 갈래요", "친구들한테 {island} 자랑했어요"],
  gourmet: ["그 생선 맛이 생각나요", "{island}에서 먹은 게 제일 맛있었어요", "배고플 때마다 {island}가 떠올라요"],
  angler: ["{island}에서 낚은 손맛을 못 잊어요", "다음엔 더 큰 걸 낚으러 갈게요", "낚싯대를 볼 때마다 {island} 생각이 나요"],
  photographer: ["찍은 사진을 벽에 걸어 뒀어요", "{island} 사진이 제일 인기 많아요", "노을 사진을 또 찍으러 갈게요"],
  gardener: ["{island} 꽃 냄새가 아직 나는 것 같아요", "가져온 꽃씨에서 싹이 났어요", "꽃이 피면 {island} 생각이 나요"],
  storyteller: ["{island} 이야기를 들려줬더니 다들 좋아했어요", "등대 이야기를 더 듣고 싶어요", "{island} 이야기책을 쓰고 있어요"],
};
/** 엽서 첫머리(편지 한 줄). {name}에는 조사까지 붙음 */
export const POSTCARD_HEAD = "💌 {name} {home}에서 엽서를 보냈어요.";
/** ★5에 그동안 다녀간 손님들이 보내는 축하 엽서 묶음 */
export const POSTCARD_BUNDLE = { head: "💌 그동안 다녀간 손님들이 축하 엽서를 한 묶음 보냈어요.", line: "유명한 마을이 된 걸 축하해요!" };

/** 도감 표시: 우리 마을에 산 모습 · 손님으로 만난 모습 */
export const DEX_TEXT = { home: "🏠", met: "⛵", legend: "🏠 우리 마을에 산 모습  ⛵ 손님으로 만난 모습", newForm: "처음 보는 모습의 손님이 왔어요" };

// ---------------------------------------------------------------- 별이 오를 때 세상 변화(4단계)
/** 큰 카드 한 줄 · 별 화면 「다음 별이 되면」. 0번은 쓰지 않음. ★5의 {name}은 첫 갈매미 이름 */
export const STAR_CHANGES = [
  "",
  "🪧 부두에 섬 이름 간판과 깃발이 섰어요",
  "⛵ 배가 돛단배로 바뀌고 부두에 등불이 걸렸어요",
  "🚢 큰 여객선이 다녀요. 한 번에 손님이 셋",
  "🎏 부두 앞에 환영 아치가 섰어요",
  "🗿 첫 갈매미 {name} 동상이 섰어요. 오늘 밤엔 불꽃놀이",
];
/** 별이 오를 때 상태 줄(누르면 부두로) */
export const STAR_MOMENT = {
  line: "⭐ 마을에 소문이 퍼졌어요 [보러 가기]",
  name: "🪧 섬 이름은 부두를 눌러 바꿀 수 있어요",
  top: "🌟 유명한 마을",
};
