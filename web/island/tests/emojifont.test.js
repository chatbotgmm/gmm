// 이모지가 옛 기기에서 네모(□)·흑백으로 나오지 않게(Windows 10 Segoe UI Emoji 등): tools/emoji_font.py · index.html @font-face "GMM Emoji"
//  1) src·index.html에 쓴 새 이모지(Emoji 12.0 이후, 🪙 등)는 모두 GMM Emoji 글꼴에 있어야 함 — 새 글자를 쓰면 python3 tools/emoji_font.py
//  2) 기본이 글자 모양인 그림(🖨 🗝 🛋 ⚙ ☀ …)은 뒤에 U+FE0F(컬러로)를 붙임 — 일부러 글자로 쓰는 기호(♥ ↔ ▶ ⬆ …)만 예외
//  3) 글꼴을 적는 곳(body·font: 줄임·캔버스)마다 이모지 글꼴 줄이 들어 있어야 함
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { UI_FONT_FAMILY } from "../src/ui/fontStack.js";

const root = new URL("../", import.meta.url);
const read = p => readFileSync(new URL(p, root), "utf8");
const data = JSON.parse(read("tools/emoji_data.json"));
const font = JSON.parse(read("assets/fonts/gmm-emoji.json"));
const html = read("index.html");
const inR = (c, rs) => rs.some(([a, b]) => c >= a && c <= b);
const TEXT_OK = new Set([..."♥↔▶⬆⬇⤴〰☑⏸"].map(c => c.codePointAt(0)));   // 글자(흑백)로 쓰는 기호: 화살표·체크·하트 글자

function files(dir, out = []) {
  for (const f of readdirSync(new URL(dir, root))) {
    const p = dir + f;
    if (statSync(new URL(p, root)).isDirectory()) files(p + "/", out);
    else if (/\.(js|json)$/.test(f)) out.push(p);
  }
  return out;
}
const SOURCES = ["index.html", ...files("src/")];

/** woff2 → cmap의 글자들(format 4·12). cmap은 woff2에서 변환되지 않으므로 풀어서 그대로 읽음 */
function woff2Cmap(buf) {
  assert.equal(buf.toString("latin1", 0, 4), "wOF2");
  const num = buf.readUInt16BE(12), TAGS = ["cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post", "cvt ", "fpgm", "glyf", "loca", "prep", "CFF ", "VORG", "EBDT", "EBLC", "gasp", "hdmx", "kern", "LTSH", "PCLT", "VDMX", "vhea", "vmtx", "BASE", "GDEF", "GPOS", "GSUB", "EBSC", "JSTF", "MATH", "CBDT", "CBLC", "COLR", "CPAL", "SVG ", "sbix", "acnt", "avar", "bdat", "bloc", "bsln", "cvar", "fdsc", "feat", "fmtx", "fvar", "gvar", "hsty", "just", "lcar", "mort", "morx", "opbd", "prop", "trak", "Zapf", "Silf", "Glat", "Gloc", "Feat", "Sill"];
  let o = 48;
  const u128 = () => { let v = 0; for (let i = 0; i < 5; i++) { const b = buf[o++]; v = v * 128 + (b & 127); if (!(b & 128)) return v; } throw new Error("UIntBase128"); };
  const dir = [];
  for (let i = 0; i < num; i++) {
    const fl = buf[o++], tag = (fl & 63) === 63 ? buf.toString("latin1", o, (o += 4)) : TAGS[fl & 63], tv = fl >> 6;
    const orig = u128(), transformed = (tag === "glyf" || tag === "loca") ? tv === 0 : tv !== 0;
    dir.push({ tag, len: transformed ? u128() : orig });
  }
  const comp = buf.readUInt32BE(20), raw = brotliDecompressSync(buf.subarray(o, o + comp));
  let at = 0, cmap = null;
  for (const t of dir) { if (t.tag === "cmap") cmap = raw.subarray(at, at + t.len); at += t.len; }
  const cps = new Set();
  for (let i = 0, n = cmap.readUInt16BE(2); i < n; i++) {
    const sub = cmap.readUInt32BE(4 + i * 8 + 4), fmt = cmap.readUInt16BE(sub);
    if (fmt === 12) for (let g = 0, ng = cmap.readUInt32BE(sub + 12); g < ng; g++) {
      const s = cmap.readUInt32BE(sub + 16 + g * 12), e = cmap.readUInt32BE(sub + 20 + g * 12);
      for (let c = s; c <= e; c++) cps.add(c);
    }
    if (fmt === 4) { const seg = cmap.readUInt16BE(sub + 6) / 2;
      for (let k = 0; k < seg; k++) { const e = cmap.readUInt16BE(sub + 14 + k * 2), s = cmap.readUInt16BE(sub + 16 + seg * 2 + k * 2); if (s !== 0xffff) for (let c = s; c <= e; c++) cps.add(c); } }
  }
  return cps;
}

test("새 이모지(Emoji 12.0 이후)는 모두 GMM Emoji 글꼴 목록에 있음 — 빠지면 python3 tools/emoji_font.py", () => {
  const missing = new Map();
  for (const f of SOURCES) for (const ch of read(f)) {
    const c = ch.codePointAt(0);
    if (c > 0x2000 && inR(c, data.new) && !font.codepoints.includes(c)) missing.set(ch, f);
  }
  assert.deepEqual([...missing].map(([ch, f]) => `${ch} U+${ch.codePointAt(0).toString(16)} (${f})`), []);
  assert.ok(font.codepoints.includes(0x1fa99), "🪙 동전");
});

test("글꼴 파일(woff2 cmap)에 목록의 글자가 다 들어 있고, index.html unicode-range가 목록과 같음", () => {
  const cps = woff2Cmap(readFileSync(new URL("assets/fonts/gmm-emoji.woff2", root)));
  assert.deepEqual(font.codepoints.filter(c => !cps.has(c)).map(c => c.toString(16)), []);
  const ms = [...html.matchAll(/\/\* gmm-emoji-range \*\/ unicode-range: ([^;]+);/g)];
  assert.equal(ms.length, 2, "@font-face 둘(GMM 기기 이모지 · GMM Emoji)의 unicode-range 줄");
  for (const m of ms) assert.deepEqual(m[1].split(/,\s*/).map(s => parseInt(s.slice(2), 16)), font.codepoints);
  assert.match(html, /@font-face \{ font-family: "GMM 기기 이모지"; src: local\("Apple Color Emoji"\)[^}]*local\("Segoe UI Emoji"\)[^}]*local\("Noto Color Emoji"\)/);
  assert.match(html, /@font-face \{ font-family: "GMM Emoji";[^}]*url\("assets\/fonts\/gmm-emoji\.woff2"\) format\("woff2"\) tech\(color-COLRv1\)/);
});

test("기본이 글자 모양인 그림 이모지는 뒤에 U+FE0F(컬러) — Windows에서 흑백 Segoe UI Symbol로 안 나오게", () => {
  const bare = [];
  for (const f of SOURCES) {
    const cs = [...read(f)];
    cs.forEach((ch, i) => {
      const c = ch.codePointAt(0);
      if (inR(c, data.text) && !TEXT_OK.has(c) && cs[i + 1] !== "️" && cs[i + 1] !== "︎") bare.push(`${ch} U+${c.toString(16)} ${f}`);
    });
  }
  assert.deepEqual([...new Set(bare)], []);
});

test("글꼴을 적는 곳마다 이모지 글꼴 줄: body(--ff-ui) · font 줄임 · 캔버스(UI_FONT_FAMILY)", () => {
  const css = html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
  const ffEmoji = css.match(/--ff-emoji: ([^;]+);/)[1], ffUi = css.match(/--ff-ui: ([^;]+);/)[1];
  assert.equal(ffEmoji, `"GMM 기기 이모지", "GMM Emoji"`, "기기 이모지(local(), 새 글자만) 뒤에 GMM Emoji(기기에 그림이 있으면 기기 것)");
  // 기기 이모지 글꼴을 글꼴 줄에 이름으로 바로 적으면 ☑ ⏸ ⬇ 〰 ⤴ 같은 글자 기호(TEXT_OK)까지 컬러 그림으로 바뀜 → @font-face local()로만
  for (const v of [css.replace(/@font-face \{[^}]*\}/g, ""), UI_FONT_FAMILY])
    assert.doesNotMatch(v, /"(Apple Color Emoji|Segoe UI Emoji|Noto Color Emoji)"/, "글꼴 줄에 기기 이모지 글꼴 이름을 바로 적지 않음");
  assert.equal(ffUi.replace("var(--ff-emoji)", ffEmoji), UI_FONT_FAMILY, "캔버스 글꼴 줄 = --ff-ui");
  assert.match(css, /html, body \{[^}]*font-family: var\(--ff-ui\)/);
  const decls = [...css.matchAll(/(?:^|[;{\s])(font-family|font)\s*:\s*([^;}]+)/g)].map(m => m[2].trim()).filter(v => v !== "inherit" && !/^var\(--ff-(ui|emoji)\)$/.test(v));
  assert.deepEqual(decls.filter(v => /sans-serif|serif|system-ui|monospace/.test(v) && !v.includes("var(--ff-emoji)") && !v.includes("var(--ff-ui)")), []);
  for (const f of files("src/")) {
    const s = read(f);
    assert.doesNotMatch(s, /\.font\s*=\s*`[^`]*px (?:sans-serif|system-ui)/, `${f}: 캔버스 글씨는 UI_FONT_FAMILY`);
  }
});
