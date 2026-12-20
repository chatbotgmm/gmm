# 갈매미맨 배낭 원정대: 고도(Godot 4.7.2) 웹판

기존 HTML 한 파일 판(`backpack-deploy` 브랜치, `/backpack`)과 따로 `/backpack-godot/` 에 올리는 배포 브랜치예요.

- 빌드: Godot 4.7.2-stable 웹 내보내기, 스레드 끔(`GODOT_THREADS_ENABLED=false`), 릴리스 템플릿(nothreads).
- `index.wasm` 은 공식 4.7.2-stable 내보내기 템플릿(`web_nothreads_release.zip`)의 `godot.wasm` 과 같은 파일이에요(내보낸 index.js 가 그 템플릿의 godot.js 와 바이트까지 같고, 크기 39,514,754바이트도 같음).
- EC2에서: `curl -fsSL https://raw.githubusercontent.com/chatbotgmm/gmm/backpack-godot-deploy/backpack-godot/deploy.sh | sudo bash`
- 되돌리기: 같은 명령 끝에 `-s -- --rollback` (`sudo bash -s -- --rollback`)
