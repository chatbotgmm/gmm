#!/usr/bin/env bash
# 갈매미맨 배낭 원정대 고도(Godot 4.7.2) 웹판을 서버에 올리기 (EC2에서 실행). 쓰는 법:
#   curl -fsSL https://raw.githubusercontent.com/chatbotgmm/gmm/backpack-godot-deploy/backpack-godot/deploy.sh | sudo bash
# 기존 HTML 판(/backpack)과 따로, https://gmm.dpdns.org/backpack-godot/ 에 올린다. /backpack, /luciddream 등 다른 경로는 건드리지 않는다.
# 하는 일 (다시 실행해도 괜찮음):
#   1. GitHub의 backpack-godot/ 파일 9개를 받아 하나하나 지문(sha256)을 확인한다. 하나라도 다르면 아무것도 안 바꾸고 멈춘다.
#      .wasm·.js는 gzip 판(.gz)도 만들어 둔다(브라우저가 gzip을 받으면 그쪽을 보냄. 39MB → 약 10MB).
#   2. 서버의 public/backpack-godot/ 를 새 파일로 통째로 바꾼다. 예전 폴더는 .backpack-godot-deploy/files.prev 로 남긴다.
#   3. /backpack-godot/ 가 아직 안 열리면(처음 한 번), 서버 코드에서 /luciddream 경로 문장 바로 아래에
#      /backpack-godot 경로 묶음(파일 이름 검사, .wasm=application/wasm 등 형식 지정)을 더하고, 문법 확인 → 재시작 → 확인한다.
#      다른 주소의 응답이 바뀌었거나 /backpack-godot/ 가 제대로 안 열리면 서버 코드를 바로 되돌리고 다시 켠다.
#   이 빌드는 스레드를 안 써서(GODOT_THREADS_ENABLED=false) COOP/COEP 머리글이 꼭 필요하진 않지만, 나중을 위해 같이 보낸다.
# 되돌리기: curl -fsSL <위 주소> | sudo bash -s -- --rollback
#   (이 스크립트가 고친 서버 코드가 있으면 되돌리고 재시작, 파일은 예전 폴더로, 예전 폴더가 없으면 지움)
set -euo pipefail
cd /tmp
BASE=https://raw.githubusercontent.com/chatbotgmm/gmm/backpack-godot-deploy/backpack-godot
PORT=3000
FILES=(
  "8ad5fb21214fb6d75d93f6d6b01a0ec382f7ad960b9f963bc45920204affbd97 index.apple-touch-icon.png"
  "be33985bc7160d6bf9646f259cd86b259cd67b02ccb297ee5c44f8ac84327bc8 index.audio.position.worklet.js"
  "5b476a9c9ce642c0ee4256436d1bc31d9c38f868aca0f9a8e2a57c18d2dec2a3 index.audio.worklet.js"
  "9057fd16146f5f0f1f87d50cc21f58877cb90a2d3710b2aae7b8e99aba0bb6b2 index.html"
  "e314c96a8134f7e55f3f70f68ee9e40a65ec709b6d71743e69dca70c7cce55c8 index.icon.png"
  "33c94cb3175f3333b82e2a3be5e8e86f77986f0aa2042b1631f6367a4e5bb6ba index.js"
  "fd1667c21e84dff11b231beff7bbb3bab50a2e8763b75e4395796e414a4281d4 index.pck"
  "3cb4495c0b98dfbe4b663cbf2b6836473572339beb66d902367893162a70be0e index.png"
  "fc74679e3b97f76878947fcd4fbe1268cbfa6188182a2e33bbc3f5dc9bfa57d0 index.wasm"
)
WD=$(systemctl show gmm-server -p WorkingDirectory --value)
[ -n "$WD" ] && [ -d "$WD/public" ] || { echo "서버 폴더를 못 찾았어요(gmm-server WorkingDirectory: '$WD')"; exit 1; }
D="$WD/public/backpack-godot"
BK="$WD/.backpack-godot-deploy"
OWN=$(stat -c '%U:%G' "$WD/public")
code(){ curl -s -o /dev/null -m 20 -w '%{http_code}' "http://127.0.0.1:$PORT$1" || true; }
restart_and_wait(){
  systemctl restart gmm-server
  for _ in $(seq 1 30); do sleep 1; c=$(code /health); [ "$c" != "000" ] && return 0; done
  return 1
}
sha_of(){ for f in "${FILES[@]}"; do [ "${f#* }" = "$1" ] && { echo "${f%% *}"; return; }; done; }
HTML_SHA=$(sha_of index.html); WASM_SHA=$(sha_of index.wasm)
served_ok(){   # /backpack-godot/ 가 이 판을 제대로 보내는지
  [ "$(code /backpack-godot/)" = "200" ] || return 1
  curl -s -m 20 "http://127.0.0.1:$PORT/backpack-godot/" | sha256sum | grep -q "^$HTML_SHA" || return 1
  local t; t=$(curl -s -o /dev/null -m 60 -w '%{http_code} %{content_type}' "http://127.0.0.1:$PORT/backpack-godot/index.wasm" || true)
  [ "$t" = "200 application/wasm" ] || { echo "index.wasm 응답: $t"; return 1; }
  curl -s -m 120 --compressed "http://127.0.0.1:$PORT/backpack-godot/index.wasm" | sha256sum | grep -q "^$WASM_SHA" || { echo "index.wasm 내용이 달라요"; return 1; }
}

if [ "${1:-}" = "--rollback" ]; then
  if [ -f "$BK/app.path" ] && [ -f "$BK/app.js.bak" ]; then
    APP=$(cat "$BK/app.path")
    cp -p "$BK/app.js.bak" "$APP"; rm -f "$BK/app.path" "$BK/app.js.bak"
    restart_and_wait || true
    echo "서버 코드를 되돌리고 다시 켰어요: $APP"
  fi
  if [ -d "$BK/files.prev" ]; then
    rm -rf "$WD/public/.backpack-godot-old"; [ -d "$D" ] && mv "$D" "$WD/public/.backpack-godot-old"
    mv "$BK/files.prev" "$D"; rm -rf "$WD/public/.backpack-godot-old"
    echo "파일을 예전 판으로 되돌렸어요: $D"
  elif [ -d "$D" ]; then rm -rf "$D"; echo "$D 를 지웠어요(예전 판 없음)"; fi
  exit 0
fi

# 1. 받기·지문 확인 (서버와 같은 디스크의 임시 폴더에)
NEWD="$WD/public/.backpack-godot-new"
rm -rf "$NEWD"; mkdir -p "$NEWD"; trap 'rm -rf "$NEWD"' EXIT
for f in "${FILES[@]}"; do
  s=${f%% *}; n=${f#* }
  curl -fsSL --retry 3 "$BASE/$n" -o "$NEWD/$n"
  echo "$s  $NEWD/$n" | sha256sum -c --quiet || { echo "받은 $n 지문이 달라요. 아무것도 바꾸지 않았어요."; exit 1; }
done
for n in index.wasm index.js index.audio.worklet.js index.audio.position.worklet.js; do gzip -9 -n -k "$NEWD/$n"; done
chown -R "$OWN" "$NEWD"; chmod 755 "$NEWD"; chmod 644 "$NEWD"/*
echo "받았어요: 파일 ${#FILES[@]}개, 지문 모두 일치"

# 2. 파일 넣기 (같은 판이면 그대로)
install -d -m 700 "$BK"
same=1
for f in "${FILES[@]}"; do n=${f#* }; [ -f "$D/$n" ] && echo "${f%% *}  $D/$n" | sha256sum -c --quiet >/dev/null 2>&1 || { same=0; break; }; done
if [ $same = 1 ]; then
  echo "public/backpack-godot 은 이미 이 판이에요."
else
  if [ -d "$D" ]; then rm -rf "$BK/files.prev"; mv "$D" "$BK/files.prev"; fi
  mv "$NEWD" "$D"
  echo "넣었어요: $D"
fi

# 3. 주소가 이미 열리면 끝
if served_ok 2>/dev/null; then
  echo "다 됐어요. https://gmm.dpdns.org/backpack-godot/ 이 서버 안에서 열려요(응답 200, index.wasm 형식 application/wasm)."
  echo "1분쯤 뒤(Cloudflare 캐시) 휴대폰에서 새로고침해 보세요."; exit 0
fi

# 4. 처음 한 번: 서버 코드에 /backpack-godot 경로 더하기 (/luciddream 문장 바로 아래)
mapfile -t CANDS < <(find "$WD" -maxdepth 3 -name '*.js' -not -path '*/node_modules/*' -not -path '*/public/*' \
  -exec grep -lE "public/luciddream|['\"\`]/luciddream" {} + 2>/dev/null || true)
if [ "${#CANDS[@]}" -ne 1 ]; then
  echo "파일은 넣었지만 /backpack-godot/ 주소가 아직 안 열려요."
  echo "/luciddream 경로가 든 서버 파일을 하나로 정하지 못해 자동으로 경로를 더하지 않았어요(찾은 수: ${#CANDS[@]})."
  printf '  %s\n' "${CANDS[@]:-}"; exit 1
fi
APP=${CANDS[0]}
if grep -q "backpack-godot" "$APP"; then
  echo "서버 코드($APP)에 backpack-godot 경로가 이미 있는데 /backpack-godot/ 가 제대로 안 열려요(응답 $(code /backpack-godot/)). 바꾸지 않았어요."
  served_ok || true; exit 1
fi
NODE=$(systemctl show gmm-server -p ExecStart --value | sed -n 's/.*path=\([^ ;]*\).*/\1/p')
case "$NODE" in */node) ;; *) NODE=$(command -v node || true) ;; esac
PATHS="/ /health /luciddream/ /backpack/ /village3d/ /defense /play"
declare -A BEFORE; for p in $PATHS; do BEFORE[$p]=$(code "$p"); done
cp -p "$APP" "$BK/app.js.bak"; echo "$APP" > "$BK/app.path"
NEW="${APP%.js}.backpack-godot-check.js"   # 같은 폴더·같은 확장자라야 문법 확인이 서버와 같은 방식(ESM/CommonJS)으로 됨
BPG_DIR="$D" perl -e '
  my ($f) = @ARGV; open(my $h, "<", $f) or die "$f: $!"; my @L = <$h>; close $h;
  sub depth { my $t = shift; $t =~ s/\x27(?:\\.|[^\x27\\])*\x27//g; $t =~ s/"(?:\\.|[^"\\])*"//g; $t =~ s/`(?:\\.|[^`\\])*`//g;
              $t =~ s{/\*.*?\*/}{}g; $t =~ s{//.*}{}; my $o = () = $t =~ /[\(\[\{]/g; my $c = () = $t =~ /[\)\]\}]/g; return $o - $c }
  my ($last, $app) = (-1, "");
  my $i = 0;
  while ($i < @L) {
    if ($L[$i] =~ /luciddream/) { my $s = $i; my $d = depth($L[$i]); while ($d > 0 && $i + 1 < @L) { $i++; $d += depth($L[$i]) }
      my $txt = join("", @L[$s..$i]);
      if (!$app && $txt =~ /(?<![\w\$.])([A-Za-z_\$][\w\$]*)\s*\.\s*(?:get|route)\s*\(/) { $app = $1 }
      $last = $i if $txt =~ /(?<![\w\$.])[A-Za-z_\$][\w\$]*\s*\.\s*(?:get|route|register)\s*\(/ || $last < 0 }
    $i++;
  }
  die "luciddream 경로 문장을 못 찾음\n" if $last < 0 || !$app;
  my $all = join("", @L);
  die "$app 가 Fastify(...)로 만든 이름이 아님\n" unless $all =~ /\b(?:const|let|var)\s+\Q$app\E\s*=\s*(?:await\s+)?Fastify\s*\(/;
  my ($ind) = $L[$last] =~ /^(\s*)/; $ind = "    " if $ind eq "";
  my $dir = $ENV{BPG_DIR}; $dir =~ s/\\/\\\\/g; $dir =~ s/"/\\"/g;
  my $blk = <<"JS";
{ // 고도 배낭 원정대(/backpack-godot) - backpack-godot-deploy/deploy.sh 가 더함
    const bpgDir = "$dir";
    const bpgTypes = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".wasm": "application/wasm", ".pck": "application/octet-stream", ".png": "image/png", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".ico": "image/x-icon" };
    const bpgServe = async (req, reply) => {
        const { readFile } = await import("node:fs/promises");
        const path = String(req.url).split("?")[0];
        if (path === "/backpack-godot") return reply.redirect("/backpack-godot/");
        const name = path.slice("/backpack-godot/".length) || "index.html";
        const ext = ((name.match(/\\.[A-Za-z0-9]+\$/) || [""])[0]).toLowerCase();
        if (!/^[A-Za-z0-9_-][A-Za-z0-9._-]*\$/.test(name) || !bpgTypes[ext]) return reply.code(404).send({ error: "Not Found", statusCode: 404 });
        let gz = /\\.(wasm|pck|js)\$/.test(name) && /\\bgzip\\b/.test(String(req.headers["accept-encoding"] || ""));
        let body;
        try { body = await readFile(bpgDir + "/" + name + (gz ? ".gz" : "")); }
        catch { if (!gz) return reply.code(404).send({ error: "Not Found", statusCode: 404 }); gz = false;
            try { body = await readFile(bpgDir + "/" + name); } catch { return reply.code(404).send({ error: "Not Found", statusCode: 404 }); } }
        reply.type(bpgTypes[ext]).header("Cache-Control", name === "index.html" ? "no-cache" : "public, max-age=300")
            .header("Cross-Origin-Opener-Policy", "same-origin").header("Cross-Origin-Embedder-Policy", "require-corp").header("Vary", "Accept-Encoding");
        if (gz) reply.header("Content-Encoding", "gzip");
        return reply.send(body);
    };
    APP.get("/backpack-godot", bpgServe);
    APP.get("/backpack-godot/", bpgServe);
    APP.get("/backpack-godot/*", bpgServe);
}
JS
  $blk =~ s/\bAPP\.get/$app.get/g;
  $blk = join("", map { "$ind$_\n" } split(/\n/, $blk));
  for my $k (0 .. $#L) { print $L[$k]; print $blk if $k == $last }
' "$BK/app.js.bak" > "$NEW" || { rm -f "$BK/app.path" "$BK/app.js.bak" "$NEW"; echo "서버 코드에 경로를 더할 자리를 못 찾아 서버 코드는 그대로 두었어요."; exit 1; }
undo(){ cp -p "$BK/app.js.bak" "$APP"; rm -f "$BK/app.path" "$BK/app.js.bak" "$NEW"; }
if [ -n "$NODE" ] && ! "$NODE" --check "$NEW" 2>/tmp/backpack-godot-check.txt; then
  rm -f "$BK/app.path" "$BK/app.js.bak" "$NEW"
  echo "더한 코드가 문법 확인을 못 넘어서 서버 코드는 그대로 두었어요."; head -5 /tmp/backpack-godot-check.txt; exit 1
fi
cat "$NEW" > "$APP"; rm -f "$NEW"
echo "서버 코드에 /backpack-godot 경로를 더했어요: $APP. 서버를 다시 켜요…"
OK=1; restart_and_wait || OK=0
if [ $OK = 1 ]; then for p in $PATHS; do [ "$(code "$p")" = "${BEFORE[$p]}" ] || { echo "$p 응답이 ${BEFORE[$p]} → $(code "$p") 로 바뀌었어요"; OK=0; }; done; fi
[ $OK = 1 ] && ! served_ok && { echo "/backpack-godot/ 가 제대로 안 열려요(응답 $(code /backpack-godot/))"; OK=0; }
if [ $OK = 0 ]; then
  undo; restart_and_wait || true
  echo "확인에 실패해서 서버 코드를 되돌리고 다시 켰어요. 파일은 $D 에 남아 있어요."; exit 1
fi
echo "다 됐어요. https://gmm.dpdns.org/backpack-godot/ 이 서버 안에서 열려요(응답 200, index.wasm 형식 application/wasm)."
echo "1분쯤 뒤(Cloudflare 캐시) 휴대폰에서 새로고침해 보세요. 되돌리기는 같은 명령 끝에 --rollback."
