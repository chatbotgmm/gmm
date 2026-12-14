# 발소리(바닥 재질마다)

사용자 요청(2026-12-05) 「발자국 소리는 안 들리네, 바닥 재질마다 다른 소리 나게」. 게임 규칙은 `src/audio/steps.js`, 소리 내기는 `src/audio/sfx.js`의 `step`.

- 라이선스: 원본 모두 **CC0 1.0**(퍼블릭 도메인, 출처 표기 의무 없음). 원문 안내: `LICENSE-cc0-footsteps.txt`
- 받은 곳: OpenGameArt(2026-12-05). 페이지마다 License 칸 「CC0」, Author 칸을 확인함. kenney.nl은 이 네트워크에서 403이라 Kenney 「Impact Sounds」는 받지 못함.

| 묶음(OpenGameArt 페이지) | 작가 | 받은 파일 | 크기 · sha256 |
|---|---|---|---|
| Different steps on wood, stone, leaves, gravel and mud — https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud | TinyWorlds | `[kdd]DifferentSteps_0.zip` | 77,711 B · 987d072b…9c39b33b |
| Walking on snow sound — https://opengameart.org/content/walking-on-snow-sound | IgnasD | `SnowWalk.zip` | 21,081 B · b5c04e03…2e616ee0 |
| Water Splash and sand footsteps — https://opengameart.org/content/water-splash-and-sand-footsteps | Peludo | `sand_footsteps_0.mp3` · `splash1_0.wav` · `splash2_0.wav` | 333,321 · 225,378 · 150,572 B |

## 만든 방법

`python3 -I tools/make_footsteps.py <원본 폴더>` — 한 발 구간을 잘라(긴 녹음은 한 발씩) 필요하면 저역·고역 통과·재표본(높낮이),
앞 무음을 자르고(−50 dBFS 5 ms 앞) 3 ms 페이드 인 · 25 ms 페이드 아웃, 50 ms 최대 RMS를 −22 dBFS로 맞춤(꼭대기 −3 dBFS 넘지 않게).
mp3 모노 64 kbps 48 kHz. 다른 효과음처럼 「−6 dB로 만들고 sfx.js가 ×2로 되돌림」(FILE_DB 기본값). 어느 원본의 어느 구간인지는 그 파일의 `RECIPE` 표.

## 파일(31개, 합계 88,947 B)

| 재질 | 파일 | 원본 |
|---|---|---|
| 풀(grass) | grass1~4 | leaves01·02(저역 통과), 3·4는 낮춘 변형 |
| 모래(sand) | sand1~4 | sand_footsteps 한 발씩 |
| 젖은 모래·진흙(wet: 물가 모래, 비 오는 날 모래·흙) | wet1~3 | mud02(2는 낮춤) · 모래 한 발 + 물 튐 조금 |
| 흙(dirt: 흙·밭) | dirt1~3 | gravel 두 조각 · 모래 한 발을 낮춤 |
| 나무(wood: 나무 바닥 길·다리·선착장·낚시터·나무 부두) | wood1~4 | wood01~03(고역 통과 260 Hz — 폰 스피커에서도 들리게), 4는 wood02를 높임 |
| 눈(snow) | snow1~4 | SnowWalk·SnowWalk2 앞·뒤 뽀드득 |
| 돌(stone: 바위 땅·계단) | stone1~3 | stone01(2는 낮춤, 3은 높임) |
| 물(water: 헤엄 물장구) | water1~3 | splash1·2 짧은 조각 |
| 방 안(room) | room1~3 | wood01·03·02를 낮추고 먹먹하게(저역 통과). 「Steps in wood floor」(mikeask, CC0)도 받아 봤으나 에너지 98%가 400 Hz 아래라 폰에서 −17 ~ −22 dB 작아져 쓰지 않음 |
| 돌길(cobble) | ../footstep00~03 | 예전 Kenney RPG sounds(새 파일 없음) |
