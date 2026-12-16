# 효과음

- 파일: Kenney "RPG sounds"(Kenney Vleugels, www.kenney.nl) — **CC0**(퍼블릭 도메인, 출처 표기 의무 없음). 라이선스 원문: `LICENSE-kenney-rpg-sounds.txt`
- 받은 곳: OpenGameArt "50 RPG sound effects" (https://opengameart.org/content/50-rpg-sound-effects, 라이선스 표기 CC0, 작성자 Kenney)
- 원본 OGG를 휴대폰 사파리에서도 재생되게 mp3(모노 64kbps, 48 kHz)로 바꿈. 29개, 합계 136,089바이트(약 133KB).
- 2026-11 다시 만듦(29개 모두, 원본 OGG에서): 앞 무음 잘라내기(−50 dBFS를 처음 넘는 곳 5 ms 앞부터), 3 ms 페이드 인 · 5 ms 페이드 아웃, 크기 −6 dB
  (metalPot2·metalPot3·metalLatch는 −6 dB로도 mp3 꼭대기가 0 dBFS에 닿아 −8 dB). 원본과 예전 mp3는 꼭대기가 0 dBFS를 넘어 해독할 때 잘렸음.
  줄인 만큼은 `src/audio/sfx.js`의 `FILE_DB`가 되돌림(×2 · ×2.5). 소리 내용은 원본 그대로(잘라낸 앞 무음과 끝 5 ms 페이드만 다름) — CC0라 바꿔 써도 됨.
- 폴더에 두지만 게임이 받지 않는 파일: `metalLatch`(부르는 곳 없음), `bookFlip1`(예전 단추 소리), `doorClose_1`. 배포에는 함께 복사됨(29개 합계에 들어 있음).
- 묶음에 없는 소리(물 튀김, 종소리·팡파르, 천둥, 빗소리·바람)는 `src/audio/sfx.js`에서 Web Audio로 합성.

- 발소리(바닥 재질마다 31개)는 `steps/` 폴더: OpenGameArt의 CC0 녹음 3묶음에서 만듦. 출처·만든 방법은 `steps/README.md`.
