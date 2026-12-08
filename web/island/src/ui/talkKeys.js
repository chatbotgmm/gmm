// 🔑 대사 핵심 낱말 강조(순수 함수: DOM을 모름 → tests/talkkeys.test.js).
//  대사 600줄 넘게 손으로 표시를 다는 대신, 사전에 있는 낱말을 저절로 찾아 굵게 + 강조색(.kw)으로.
//  · 사전: 갈매미 이름(지금 마을) · 보름 할머니 · 건물 · 가구 · 물건과 선물 · 물고기 · 작물 · 이야기 고칠 곳 · 🪙 금액 · 「」 안 말 · **표시**
//    손 목록이 아니라 데이터에서 만듦: 건물(BUILDINGS) · 가구 · 물건(ITEMS · 배낭 그림 BAG_ICON 품목) · 물고기 · 작물 · 옷 · 직업(JOBS) · 계절 축제(FESTIVALS)
//    · 손님 고향 섬(HOMETOWNS) · 이야기 고칠 곳(restore) · 이야기 이름 · 게임 낱말(반짝이 · 꿈방울 · 축제) · 🪙 / 🫧 꿈방울 금액
//  · 너무 흔해 강조가 소음이 되는 일반어는 뺌(kwCommonWord): 한 글자 낱말 전부 + KW_STOP(몸 · 기본 가구 종류) + KW_COMMON(바다 · 나무 · 마을 같은 두 글자 일반어)
//  · 한 줄에 강조는 많아야 2개(다 굵으면 강조가 아님). 고르는 차례: 표시(**·「」) → 🪙 금액 → 이름 → 그 밖 낱말, 같으면 앞에 나온 것
//  · 조사는 강조 밖(<b>등대 문</b>을). 낱말 앞이 한글이거나 뒤에 조사가 아닌 한글이 붙으면 다른 낱말의 한 조각이라 건너뜀(보름달 · 진주알)
//  · 글은 그대로: 「」는 남기고 안쪽만 강조, ** 표시만 걷어 냄. 화면 읽기 프로그램에는 같은 글이 읽힘(<b>는 소리 내어 읽는 글을 바꾸지 않음)
import { BUILDINGS, FURNITURE, ITEMS, FISH, MATERIAL_ITEMS, JOBS, CLOTHES } from "../data/catalog.js";
import { CROPS } from "../world/farmHand.js";
import { STORY_CHAPTERS, STORY_TITLE } from "../data/story.js";
import { FESTIVALS } from "../world/festival.js";
import { HOMETOWNS } from "../data/guests.js";
import { BAG_ICON, bagName } from "./bagView.js";
import { TOPIC_LINES as KW_TOPIC_LINES, SAY_LINES as KW_SAY_LINES } from "../world/talk.js";

export const KW_MAX = 2;
/** 흔한 말과 겹쳐 강조가 엉뚱해지는 사전 낱말(다리 = 몸의 다리 · 기본 가구 종류 이름) */
const KW_STOP = new Set(["다리", "계단", "의자", "테이블", "침대", "소파", "책장", "옷장", "깔개", "화분", "스탠드", "오븐", "텐트", "랜턴"]);
/** 데이터에서 오지만 두 글자 일반어라 강조하면 소음인 낱말(물 · 집 · 돈 같은 한 글자는 길이로 이미 빠짐) */
const KW_COMMON = new Set(["바다", "나무", "마을", "하늘", "모래", "바위", "동굴", "음식", "목재", "돌길", "흙길", "잔디", "친구", "선물", "편지", "엽서", "꽃잎", "별빛", "달빛", "구름", "보름"]);
/** 사전에 넣지 않을 일반어인가: 두 글자보다 짧거나 KW_STOP · KW_COMMON */
export const kwCommonWord = n => { n = String(n || "").trim(); return [...n].length < 2 || KW_STOP.has(n) || KW_COMMON.has(n); };
/** 데이터 목록에는 없지만 게임에 정의된 체계 이름(✨ 반짝이 줍기 · 🫧 꿈방울 · 계절 축제)
 *  「소원」은 뺌: 써 둔 대사 43번 대부분이 「소원을 빌어」 같은 일상어라 강조가 소음. 소원 내용({wish})에 건물 이름이 있으면 그쪽이 강조됨(시장 · 카페 · 가로등 …) */
const KW_GAME = ["보름 할머니", "등대", "메아리 굴", "반딧불호", "별씨", "반짝이", "꿈방울", "축제", "갈매미섬"];
/** 낱말마다 뒤에 오면 안 되는 글자: 반짝이는 · 반짝이네는 움직씨(반짝이다), 「다 반짝이야」 · 「쉬는 것도 축제야」는 빗대는 말이라 강조 안 함 */
const KW_BAD_TAIL = { "반짝이": ["는", "네", "야"], "축제": ["야"] };
/** 낱말 바로 뒤에 붙어도 되는 조사·어미(긴 것 먼저 맞춤) */
const KW_JOSA = ["이라고", "이에요", "에서는", "이랑", "이야", "이네", "이지", "이라", "이었", "에서", "에선", "에게", "에도", "한테", "까지", "부터", "처럼", "보다", "마다", "으로", "라고", "예요", "였", "랑", "로", "을", "를", "이", "가", "은", "는", "에", "엔", "의", "와", "과", "도", "만", "들"];
/** 한 글자 끝말(요·네·야·아 · 이름엔 씨·님): 뒤에 한글이 또 붙으면 다른 낱말(등대지기 · 진주요리)이라 그 뒤가 한글이 아닐 때만 */
const KW_TAIL1 = ["요", "네", "야", "아"], KW_TAIL1_NAME = ["씨", "님"];
const KW_HANGUL = /[가-힣ㄱ-ㆎ]/;

let kwStatic = null;
/** 늘 같은 사전(건물·가구·물건·물고기·작물·이야기). 처음 쓸 때 한 번만 만듦 */
export function kwStaticWords() {
  if (kwStatic) return kwStatic;
  const s = new Set();
  const add = n => { n = String(n || "").trim(); if (!kwCommonWord(n)) s.add(n); };
  KW_GAME.forEach(add); add(STORY_TITLE);
  for (const b of Object.values(BUILDINGS)) add(b.name);
  for (const f of Object.values(FURNITURE)) add(f.name);
  for (const x of [...ITEMS, ...FISH, ...MATERIAL_ITEMS]) add(x.name);
  for (const id of Object.keys(BAG_ICON)) add(bagName(id));
  for (const c of Object.values(CROPS)) add(c.name);
  for (const c of Object.values(CLOTHES)) add(c.name);
  for (const j of Object.values(JOBS)) add(j.name);
  for (const f of Object.values(FESTIVALS)) add(f.name);
  for (const h of HOMETOWNS || []) add(h);
  for (const ch of STORY_CHAPTERS || []) add(ch.restore?.title);
  return kwStatic = s;
}
/**
 * 지금 마을의 사전: { names: 갈매미 이름, words: 그 밖 낱말, sure: 이름이 확실한 것 }
 * 이름 풀 대부분이 흔한 낱말(파도 · 바람 · 만두 …)이라, 써 둔 대사에 낱말로 나오는 이름(kwPlainWordName)과 한 글자 이름은 names에서 빼고
 * 이름이 코드로 들어간 줄(소문 · 단짝)에서만 sure로 받아 강조함
 */
export function kwDict(w, { sure = [] } = {}) {
  const names = new Set(), sureSet = new Set(), all = new Set();
  for (const u of w?.units || []) { const n = String(u?.name || "").trim(); if (n) all.add(n); }
  for (const n of all) if (!kwAmbigName(n)) names.add(n);
  for (const x of sure || []) { const n = String(x || "").trim(); if (n && all.has(n)) sureSet.add(n); }
  return { names, words: kwStaticWords(), sure: sureSet };
}
let kwCorpus = null;
const kwAmbigCache = new Map();
/** 이 이름이 흔한 낱말인가: 한 글자이거나, 미리 써 둔 대사(이름이 들어 있지 않은 글)에 낱말로 나옴 */
export function kwAmbigName(n) {
  n = String(n || "").trim(); if (!n) return true; if ([...n].length < 2) return true;
  if (kwAmbigCache.has(n)) return kwAmbigCache.get(n);
  if (!kwCorpus) { const out = []; const walk = v => { if (typeof v === "string") out.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") Object.values(v).forEach(walk); };
    walk(KW_TOPIC_LINES); walk(KW_SAY_LINES); kwCorpus = out.join("\n"); }
  let hit = false, i = -1;
  while (!hit && (i = kwCorpus.indexOf(n, i + 1)) >= 0) hit = kwStartOk(kwCorpus, i) && kwEndOk(kwCorpus, i + n.length);
  if (kwAmbigCache.size > 512) kwAmbigCache.clear(); kwAmbigCache.set(n, hit);
  return hit;
}

const kwReEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const kwReCache = new Map();
function kwWordRe(list) {
  const key = list.join("\u0001"); let re = kwReCache.get(key);
  if (!re) { re = list.length ? new RegExp(list.map(kwReEsc).join("|"), "g") : null; if (kwReCache.size > 32) kwReCache.clear(); kwReCache.set(key, re); }
  return re;
}
/** s[i..]가 조사로 시작하거나 한글이 아니면 낱말 끝으로 봐도 됨(한 글자 끝말은 그 뒤가 한글이 아닐 때만) */
const kwEndOk = (s, i, name = false) => i >= s.length || !KW_HANGUL.test(s[i]) || KW_JOSA.some(j => s.startsWith(j, i))
  || [...KW_TAIL1, ...(name ? KW_TAIL1_NAME : [])].some(j => s[i] === j && (i + 1 >= s.length || !KW_HANGUL.test(s[i + 1])));
const kwStartOk = (s, i) => i === 0 || !KW_HANGUL.test(s[i - 1]);

/**
 * 글을 조각으로: [{ t, k }] (k = 강조). 조각을 이으면 ** 표시만 빠진 원래 글.
 * dict = kwDict(w) 또는 { names, words }(Set 또는 배열). opts.max = 한 줄 강조 수(기본 2)
 */
export function kwSegs(text, dict = {}, { max = KW_MAX } = {}) {
  const raw = String(text ?? ""); if (!raw) return [];
  // ① ** 표시를 걷어 내며 자리를 적어 둠
  let s = "", marks = [];
  { const re = /\*\*([^*]+?)\*\*/g; let last = 0, m;
    while ((m = re.exec(raw))) { s += raw.slice(last, m.index); marks.push({ a: s.length, b: s.length + m[1].length, p: 0 }); s += m[1]; last = m.index + m[0].length; }
    s += raw.slice(last); }
  const cand = [...marks];
  // ② 「」 안 말(괄호는 강조 밖)
  for (const m of s.matchAll(/「([^「」]+)」/g)) cand.push({ a: m.index + 1, b: m.index + 1 + m[1].length, p: 0 });
  // ③ 금액: 「🪙 30」 「30🪙」 「동전 30」 「30닢」 · 꿈방울 「🫧 3」 「🫧 꿈방울 3개」 「꿈방울 3개」
  for (const m of s.matchAll(/🪙\s?\d[\d,]*|\d[\d,]*\s?(?:🪙|닢)|동전\s?\d[\d,]*(?:개|닢)?|🫧\s?(?:꿈방울\s?)?\d[\d,]*개?|꿈방울\s?\d[\d,]*개?/gu)) cand.push({ a: m.index, b: m.index + m[0].length, p: 1 });
  // ④ 이름 → ⑤ 그 밖 낱말(긴 낱말 먼저: 황금 도토리 > 도토리)
  const pick = (set, p) => { const list = [...(set || [])].filter(Boolean).map(String).sort((x, y) => y.length - x.length), re = kwWordRe(list); if (!re) return;
    re.lastIndex = 0; let m; while ((m = re.exec(s))) { const a = m.index, b = a + m[0].length;
      if (kwStartOk(s, a) && kwEndOk(s, b, p === 2) && !(KW_BAD_TAIL[m[0]] || []).includes(s[b])) cand.push({ a, b, p }); else re.lastIndex = a + 1; } };
  const n0 = cand.length; pick(new Set([...(dict.names || []), ...(dict.sure || [])]), 2); const n1 = cand.length; pick(dict.words, 3);
  // 이름이 더 긴 사전 낱말 안에 들면(이름 꼬마 · 「꼬마 당근」) 이름 대신 긴 낱말
  { const words = cand.slice(n1); for (let i = n1 - 1; i >= n0; i--) { const c = cand[i]; if (words.some(w => w.a <= c.a && c.b <= w.b && w.b - w.a > c.b - c.a)) cand.splice(i, 1); } }
  // 겹치면 먼저 고른 것(차례 → 앞 → 긴 것)만, 그중 max개
  cand.sort((x, y) => x.p - y.p || x.a - y.a || (y.b - y.a) - (x.b - x.a));
  const keep = [];
  for (const c of cand) { if (keep.length >= Math.max(0, max | 0)) break; if (c.b <= c.a || keep.some(k => c.a < k.b && k.a < c.b)) continue; keep.push(c); }
  keep.sort((x, y) => x.a - y.a);
  const out = []; let at = 0;
  for (const k of keep) { if (k.a > at) out.push({ t: s.slice(at, k.a), k: false }); out.push({ t: s.slice(k.a, k.b), k: true }); at = k.b; }
  if (at < s.length) out.push({ t: s.slice(at), k: false });
  return out;
}
const kwEsc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
/** 이스케이프한 HTML(강조는 <b class="kw">) */
export const kwHtml = (text, dict, opts) => kwSegs(text, dict, opts).map(g => (g.k ? `<b class="kw">${kwEsc(g.t)}</b>` : kwEsc(g.t))).join("");
/** ** 표시만 걷어 낸 글(aria-label·글자 수 세기용) */
export const kwPlain = (text, dict, opts) => kwSegs(text, dict, opts).map(g => g.t).join("");
/** 조각을 앞에서 n글자(코드 포인트)만: 한 글자씩 나오는 말에 씀. n = Infinity면 전부 */
export function kwCut(segs, n = Infinity) {
  const out = []; let left = n;
  for (const g of segs) { if (left <= 0) break; const ch = [...g.t]; if (ch.length <= left) { out.push(g); left -= ch.length; } else { out.push({ t: ch.slice(0, left).join(""), k: g.k }); left = 0; } }
  return out;
}
/** DOM에 조각을 채움(브라우저에서만 부름). 글은 textContent로만 넣어 태그로 읽히지 않음 */
export function kwFill(el, segs) {
  const doc = el.ownerDocument;
  el.replaceChildren(...segs.map(g => { if (!g.k) return doc.createTextNode(g.t); const b = doc.createElement("b"); b.className = "kw"; b.textContent = g.t; return b; }));
}
