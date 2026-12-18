# 야간 순찰 시험판 (브라우저)

새 전투 규칙 0.1(`docs/new-rules.md`)을 직접 눌러 보는 화면이다. 고도 프로젝트를 만들기 전에 규칙이 재미있는지 먼저 본다.

- `rules.js` 규칙만 있다. 화면을 모른다. node에서도 돈다.
- `app.js`, `style.css`, `index.html` 화면.
- `data/` `docs/battle-data/new-units.json`, `new-skills.json`의 사본.
- `art/` 저장소에 넣지 않는다. 열어 보려면 `datafiles/`에서 `u??-front.png`, `black-u??.png`, `ui-bg-harbor.png`, `font-workbench.otf`를 `art/`로 복사한다.

열기: 이 폴더에서 `python3 -m http.server` 를 띄우고 브라우저로 연다.

들어 있지 않은 것: 증강, 가게, 사건, 합체, 도구, 이야기.
