#!/usr/bin/env bash
# 배낭 원정대를 서버에 올리기 (EC2에서 실행). 쓰는 법:
#   curl -fsSL https://raw.githubusercontent.com/chatbotgmm/gmm/backpack-deploy/backpack/deploy.sh | sudo bash
# 하는 일:
#   다시 실행해도 괜찮다(같은 파일이면 그대로 두고, 이미 경로가 있으면 서버를 건드리지 않음).
#   1. GitHub의 backpack/index.html을 받아 지문(sha256)을 확인한 뒤 서버의 public/backpack/index.html에 넣는다.
#      예전 파일이 있으면 같은 폴더에 index.backup-날짜.html로 남긴다.
#   2. https://gmm.dpdns.org/backpack/ 이 아직 안 열리면(처음 한 번), 서버 코드에서 /luciddream 경로 줄을 찾아
#      같은 문장을 /backpack 으로 하나씩 더하고(여러 줄 문장은 통째로, 그 안에서 만든 변수 이름은 backpack_이름으로 바꿈), 문법 확인 → 서버 재시작 → 확인한다.
#      확인에 실패하면(다른 주소의 응답이 바뀌었거나 /backpack/이 안 열리면) 서버 코드를 바로 되돌리고 다시 켠다.
#   그림·글꼴은 index.html 한 파일에 다 들어 있어서 다른 파일은 필요 없다.
# 되돌리기: curl -fsSL <위 주소> | sudo bash -s -- --rollback
#   (이 스크립트가 고친 서버 코드가 있으면 되돌리고 재시작, index.html은 가장 최근 백업으로, 백업이 없으면 지움)
set -euo pipefail
cd /tmp
SHA=afe81ac5427e71163ac281ab1316f872316228441ee7fbe774ef7d1085e73d36
URL=https://raw.githubusercontent.com/chatbotgmm/gmm/backpack-deploy/backpack/index.html
PORT=3000
WD=$(systemctl show gmm-server -p WorkingDirectory --value)
[ -n "$WD" ] && [ -d "$WD/public" ] || { echo "서버 폴더를 못 찾았어요(gmm-server WorkingDirectory: '$WD')"; exit 1; }
D="$WD/public/backpack"
BK="$WD/.backpack-deploy"
code(){ curl -s -o /dev/null -m 10 -w '%{http_code}' "http://127.0.0.1:$PORT$1" || true; }
restart_and_wait(){
  systemctl restart gmm-server
  for _ in $(seq 1 30); do sleep 1; c=$(code /luciddream/); [ "$c" != "000" ] && return 0; done
  return 1
}

if [ "${1:-}" = "--rollback" ]; then
  if [ -f "$BK/app.path" ] && [ -f "$BK/app.js.bak" ]; then
    APP=$(cat "$BK/app.path")
    cp -p "$BK/app.js.bak" "$APP"; rm -f "$BK/app.path" "$BK/app.js.bak"
    restart_and_wait || true
    echo "서버 코드를 되돌리고 다시 켰어요: $APP"
  fi
  B=$(ls -1t "$D"/index.backup-*.html 2>/dev/null | head -n 1 || true)
  if [ -n "$B" ]; then install -o ubuntu -g ubuntu -m 644 "$B" "$D/index.html"; echo "index.html을 되돌렸어요: $B"
  elif [ -f "$D/index.html" ]; then rm -f "$D/index.html"; echo "index.html을 지웠어요(백업 없음)"; fi
  exit 0
fi

# 1. 파일 받기·넣기
T=$(mktemp); trap 'rm -f "$T"' EXIT
curl -fsSL "$URL" -o "$T"
echo "$SHA  $T" | sha256sum -c --quiet || { echo "받은 파일 지문이 달라요. 바꾸지 않았어요."; exit 1; }
install -d -o ubuntu -g ubuntu -m 755 "$D"
if [ -f "$D/index.html" ] && echo "$SHA  $D/index.html" | sha256sum -c --quiet >/dev/null 2>&1; then
  echo "index.html은 이미 최신 판이에요."
else
  [ -f "$D/index.html" ] && cp -p "$D/index.html" "$D/index.backup-$(date -u +%Y%m%d-%H%M%S).html"
  install -o ubuntu -g ubuntu -m 644 "$T" "$D/index.html"
  echo "넣었어요: $D/index.html"
fi

# 2. 주소가 이미 열리면 끝
if [ "$(code /backpack/)" = "200" ] && curl -s -m 20 "http://127.0.0.1:$PORT/backpack/" | sha256sum | grep -q "^$SHA"; then
  echo "https://gmm.dpdns.org/backpack/ 이 서버 안에서 열려요(응답 200)."
  echo "1분쯤 뒤(Cloudflare 캐시) 휴대폰에서 새로고침해 보세요."; exit 0
fi

# 3. 처음 한 번: 서버 코드에 /backpack 경로 더하기 (/luciddream 줄을 본뜸)
mapfile -t CANDS < <(find "$WD" -maxdepth 3 -name '*.js' -not -path '*/node_modules/*' -not -path '*/public/*' \
  -exec grep -lE "public/luciddream|['\"\`]/luciddream" {} + 2>/dev/null || true)
if [ "${#CANDS[@]}" -ne 1 ]; then
  echo "index.html은 넣었지만 /backpack/ 주소가 아직 안 열려요."
  echo "/luciddream 경로가 든 서버 파일을 하나로 정하지 못해 자동으로 경로를 더하지 않았어요(찾은 수: ${#CANDS[@]})."
  printf '  %s\n' "${CANDS[@]:-}"; exit 1
fi
APP=${CANDS[0]}
if grep -q "public/backpack" "$APP"; then
  echo "서버 코드($APP)에 backpack이 이미 있는데 /backpack/ 응답이 $(code /backpack/)이에요. 바꾸지 않았어요."; exit 1
fi
NODE=$(systemctl show gmm-server -p ExecStart --value | sed -n 's/.*path=\([^ ;]*\).*/\1/p')
case "$NODE" in */node) ;; *) NODE=$(command -v node || true) ;; esac
PATHS="/ /luciddream/ /village3d/ /defense /play"
declare -A BEFORE; for p in $PATHS; do BEFORE[$p]=$(code "$p"); done
install -d -o ubuntu -g ubuntu -m 700 "$BK"
cp -p "$APP" "$BK/app.js.bak"; echo "$APP" > "$BK/app.path"
NEW="${APP%.js}.backpack-check.js"   # 같은 폴더·같은 확장자라야 문법 확인이 서버와 같은 방식(ESM/CommonJS)으로 됨
# /luciddream 이 든 문장을 본떠 바로 아래에 더한다. 문장이 여러 줄이면(괄호가 닫힐 때까지) 통째로 복사한다.
# 그 문장들이 만든 이름(const lucidDir 같은)은 복사본에서 backpack_lucidDir처럼 새 이름으로 바꿔,
# 같은 이름을 두 번 만들지 않게 한다.
perl -e '
  my ($f) = @ARGV; open(my $h, "<", $f) or die "$f: $!"; my @L = <$h>; close $h;
  sub depth { my $t = shift; $t =~ s/\x27(?:\\.|[^\x27\\])*\x27//g; $t =~ s/"(?:\\.|[^"\\])*"//g; $t =~ s/`(?:\\.|[^`\\])*`//g;
              $t =~ s{/\*.*?\*/}{}g; $t =~ s{//.*}{}; my $o = () = $t =~ /[\(\[\{]/g; my $c = () = $t =~ /[\)\]\}]/g; return $o - $c }
  my @chunks; my $i = 0;
  while ($i < @L) {
    if ($L[$i] =~ /luciddream/) { my $s = $i; my $d = depth($L[$i]); while ($d > 0 && $i + 1 < @L) { $i++; $d += depth($L[$i]) } push @chunks, [$s, $i] }
    $i++;
  }
  my %ids;
  for my $c (@chunks) { for my $k ($c->[0] .. $c->[1]) { my $l = $L[$k]; while ($l =~ /\b(?:const|let|var|function)\s+([A-Za-z_\$][\w\$]*)/g) { $ids{$1} = 1 } } }
  my %end; $end{$_->[1]} = $_ for @chunks;
  for my $k (0 .. $#L) {
    print $L[$k];
    next unless $end{$k};
    for my $j ($end{$k}->[0] .. $k) {
      my $c = $L[$j]; $c =~ s/luciddream/backpack/g;
      for my $id (keys %ids) { $c =~ s/(?<![\w\$.])\Q$id\E(?![\w\$])/backpack_$id/g }
      print $c;
    }
  }' "$BK/app.js.bak" > "$NEW"
undo(){ cp -p "$BK/app.js.bak" "$APP"; rm -f "$BK/app.path" "$BK/app.js.bak" "$NEW"; }
if [ -n "$NODE" ] && ! "$NODE" --check "$NEW" 2>/tmp/backpack-check.txt; then
  rm -f "$BK/app.path" "$BK/app.js.bak" "$NEW"
  echo "/luciddream 줄을 본뜬 코드가 문법 확인을 못 넘어서 서버 코드는 그대로 두었어요."; head -5 /tmp/backpack-check.txt; exit 1
fi
cat "$NEW" > "$APP"; rm -f "$NEW"
echo "서버 코드에 /backpack 경로를 더했어요: $APP ($(grep -c 'backpack' "$APP")줄). 서버를 다시 켜요…"
OK=1; restart_and_wait || OK=0
if [ $OK = 1 ]; then for p in $PATHS; do [ "$(code "$p")" = "${BEFORE[$p]}" ] || { echo "$p 응답이 ${BEFORE[$p]} → $(code "$p") 로 바뀌었어요"; OK=0; }; done; fi
[ $OK = 1 ] && [ "$(code /backpack/)" != "200" ] && { echo "/backpack/ 응답이 $(code /backpack/)이에요"; OK=0; }
[ $OK = 1 ] && ! curl -s -m 20 "http://127.0.0.1:$PORT/backpack/" | sha256sum | grep -q "^$SHA" && { echo "/backpack/이 열리지만 배낭 원정대 파일이 아니에요"; OK=0; }
if [ $OK = 0 ]; then
  undo; restart_and_wait || true
  echo "확인에 실패해서 서버 코드를 되돌리고 다시 켰어요. index.html은 $D 에 남아 있어요."; exit 1
fi
echo "다 됐어요. https://gmm.dpdns.org/backpack/ 이 서버 안에서 열려요(응답 200)."
echo "1분쯤 뒤(Cloudflare 캐시) 휴대폰에서 새로고침해 보세요. 되돌리기는 같은 명령 끝에 --rollback."
