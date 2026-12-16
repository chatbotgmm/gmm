#!/usr/bin/env bash
# 루시드드림 최신 판으로 바꾸기 (EC2에서 실행). 쓰는 법:
#   curl -fsSL https://raw.githubusercontent.com/chatbotgmm/gmm/luciddream-deploy/luciddream/deploy.sh | sudo bash
# 하는 일: GitHub의 luciddream/index.html을 받아 지문(sha256)을 확인한 뒤, 서버의 public/luciddream/index.html만 바꾼다.
#          예전 파일은 같은 폴더에 index.backup-날짜.html로 남긴다. 글꼴·서버 코드·재시작은 건드리지 않는다.
# 되돌리기: sudo bash deploy.sh --rollback (가장 최근 백업으로)
set -euo pipefail
cd /tmp
SHA=a9858834f2b988be54efb4ba431bd7821c7f845845de192241c9bf5674745004
URL=https://raw.githubusercontent.com/chatbotgmm/gmm/luciddream-deploy/luciddream/index.html
WD=$(systemctl show gmm-server -p WorkingDirectory --value)
D="$WD/public/luciddream"
[ -f "$D/index.html" ] || { echo "루시드드림 폴더를 못 찾았어요: $D"; exit 1; }
if [ "${1:-}" = "--rollback" ]; then
  B=$(ls -1t "$D"/index.backup-*.html 2>/dev/null | head -n 1)
  [ -n "$B" ] || { echo "백업이 없어요"; exit 1; }
  install -o ubuntu -g ubuntu -m 644 "$B" "$D/index.html"; echo "되돌렸어요: $B"; exit 0
fi
T=$(mktemp); trap 'rm -f "$T"' EXIT
curl -fsSL "$URL" -o "$T"
echo "$SHA  $T" | sha256sum -c --quiet || { echo "받은 파일 지문이 달라요. 바꾸지 않았어요."; exit 1; }
if echo "$SHA  $D/index.html" | sha256sum -c --quiet >/dev/null 2>&1; then echo "이미 최신 판이에요."; exit 0; fi
cp -p "$D/index.html" "$D/index.backup-$(date -u +%Y%m%d-%H%M%S).html"
install -o ubuntu -g ubuntu -m 644 "$T" "$D/index.html"
C=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/luciddream/ || true)
echo "바꿨어요: $D/index.html (서버 안 응답 $C)"
echo "1분쯤 뒤(Cloudflare 캐시) https://gmm.dpdns.org/luciddream/ 를 새로고침해 보세요."
