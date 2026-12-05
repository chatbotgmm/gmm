"""새 이모지(🪙 등)가 옛 기기에서 네모(□)로 나오지 않게 하는 'GMM Emoji' 글꼴을 만든다.

  python3 tools/emoji_font.py            # src/·index.html을 훑어 새 이모지를 찾고 → 글꼴 받기 → index.html unicode-range 고침
  python3 tools/emoji_font.py --check    # 받지 않고 무엇이 빠졌는지만 출력(빠지면 종료 코드 1)
  python3 tools/emoji_font.py --data emoji-data.txt   # tools/emoji_data.json 다시 만들기(유니코드 새 판이 나왔을 때)

왜: Windows 10의 Segoe UI Emoji·옛 안드로이드/iOS 글꼴에는 Emoji 12.0 이후 그림(🪙 동전 E13, 🪵 통나무 E13, 🧊 E12 …)이
없다. 그래서 그 글자들만(unicode-range) 담은 작은 컬러 글꼴(Noto Color Emoji, SIL OFL 1.1, COLRv1)을 assets/fonts/에 두고,
index.html에서 같은 글자만 담은 "GMM 기기 이모지"(local()로 기기 이모지 글꼴) '뒤'에 둔다 — 기기에 그림이 있으면 기기 것, 없으면 이 글꼴. bundle.py가 한 파일에 넣는다.
글꼴은 Google Fonts의 text= 부분 글꼴(Chrome 기준 COLRv1 woff2)을 그대로 받는다(fontTools 없이).
"""
import json
import os
import re
import sys
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "tools", "emoji_data.json")
FONT = os.path.join(ROOT, "assets", "fonts", "gmm-emoji.woff2")
LIST = os.path.join(ROOT, "assets", "fonts", "gmm-emoji.json")
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
RANGE = re.compile(r"(/\* gmm-emoji-range \*/ unicode-range: )[^;]*;")


def build_data(path):
    """유니코드 emoji-data.txt → {new: Emoji 12.0 이후 글자 범위, text: 기본이 글자 모양(VS16 없으면 흑백일 수 있는) 범위}."""
    new, text, emoji, pres = set(), set(), {}, set()
    for line in open(path, encoding="utf8"):
        m = re.match(r"([0-9A-F]+)(?:\.\.([0-9A-F]+))?\s*;\s*(\w+)\s*#\s*E(\d+\.\d+)", line)
        if not m:
            continue
        a = int(m.group(1), 16); b = int(m.group(2) or m.group(1), 16)
        for c in range(a, b + 1):
            if m.group(3) == "Emoji":
                emoji[c] = float(m.group(4))
            elif m.group(3) == "Emoji_Presentation":
                pres.add(c)
    for c, v in emoji.items():
        if v >= 12:
            new.add(c)
        if c not in pres and c > 0xA9:
            text.add(c)

    def ranges(s):
        out = []
        for c in sorted(s):
            if out and out[-1][1] == c - 1:
                out[-1][1] = c
            else:
                out.append([c, c])
        return out
    json.dump({"source": os.path.basename(path) + " (Unicode 15.1)", "new": ranges(new), "text": ranges(text)},
              open(DATA, "w", encoding="utf8"), separators=(",", ":"))
    print(f"→ {DATA}: 새 {len(new)}자, 글자 모양 기본 {len(text)}자")


def in_ranges(c, rs):
    return any(a <= c <= b for a, b in rs)


def scan():
    """src/(js·json)·index.html에서 Emoji 12.0 이후 글자."""
    rs = json.load(open(DATA, encoding="utf8"))["new"]
    files = [os.path.join(ROOT, "index.html")]
    for d, _, fs in os.walk(os.path.join(ROOT, "src")):
        files += [os.path.join(d, f) for f in fs if f.endswith((".js", ".json"))]
    found = set()
    for f in files:
        found |= {ord(ch) for ch in open(f, encoding="utf8").read() if ord(ch) > 0x2000 and in_ranges(ord(ch), rs)}
    return sorted(found)


def unicode_range(cps):
    return ", ".join(f"U+{c:x}" for c in cps)


def main():
    if "--data" in sys.argv:
        return build_data(sys.argv[sys.argv.index("--data") + 1])
    cps = scan()
    have = json.load(open(LIST, encoding="utf8"))["codepoints"] if os.path.exists(LIST) else []
    missing = [c for c in cps if c not in have]
    print(f"새 이모지 {len(cps)}자: {''.join(map(chr, cps))}")
    if "--check" in sys.argv:
        print("글꼴에 없는 것: " + ("".join(map(chr, missing)) or "없음"))
        sys.exit(1 if missing else 0)
    keep = sorted(set(cps) | set(have))   # 예전에 넣은 글자는 빼지 않음(쓰던 곳을 지워도 해 없음)
    q = urllib.parse.urlencode({"family": "Noto Color Emoji", "text": "".join(map(chr, keep))})
    css = urllib.request.urlopen(urllib.request.Request("https://fonts.googleapis.com/css2?" + q, headers={"User-Agent": UA})).read().decode()
    url = re.search(r"url\((https://fonts\.gstatic\.com/[^)]+)\)\s*format\('woff2'\)", css).group(1)
    data = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA})).read()
    os.makedirs(os.path.dirname(FONT), exist_ok=True)
    open(FONT, "wb").write(data)
    json.dump({"font": "Noto Color Emoji (Google Fonts text= subset, COLRv1) — SIL Open Font License 1.1, https://github.com/googlefonts/noto-emoji",
               "chars": "".join(map(chr, keep)), "codepoints": keep}, open(LIST, "w", encoding="utf8"), ensure_ascii=False)
    html_path = os.path.join(ROOT, "index.html")
    html = open(html_path, encoding="utf8").read()
    assert len(RANGE.findall(html)) == 2, "index.html에 /* gmm-emoji-range */ 줄이 둘(GMM 기기 이모지·GMM Emoji) 있어야 함"
    open(html_path, "w", encoding="utf8").write(RANGE.sub(lambda m: m.group(1) + unicode_range(keep) + ";", html))
    print(f"→ {FONT} ({len(data):,} bytes), {len(keep)}자, index.html unicode-range 고침")


if __name__ == "__main__":
    main()
