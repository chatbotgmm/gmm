// 개편 R1 앱 화면(ui/homeApps.js) + 연결: 📞 전화 연락처 · 💬 메시지 대화방 · 🎒 배낭 · 곧 열리는 앱 · ⚙️ 설정의 저장과 도움말 · 옛 id · 죽은 링크 없음
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { ITEMS, FURNITURE } from "../src/data/catalog.js";
import { NEWS_DAY_SECS, addNews } from "../src/world/news.js";
import * as A from "../src/ui/homeApps.js";
import { msgsFor, postMsg, markSeen, postDigest, logCall, logOutCall } from "../src/world/messages.js";
import { APP_NAMES, DOCK_APPS, GRID_APPS, INNER_APPS, appIdOf } from "../src/ui/phoneHome.js";
import { KEY_LIST } from "../src/ui/keys.js";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const hud = readFileSync(new URL("../src/ui/hud.js", import.meta.url), "utf8");
const coach = readFileSync(new URL("../src/ui/coach.js", import.meta.url), "utf8");
const fresh = () => World.create(7, seededRandom(3), { wild: true });
/** 태그를 뺀 보이는 글 */
const text = h => h.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/g, " ");
/** 새 플레이어 글 규칙: 가운뎃점과 괄호 없음 */
const clean = (h, what) => { const t = text(h); assert.ok(!/[·()（）]/.test(t), `${what}: ${t}`); assert.ok(!/undefined|NaN|null/.test(t), `${what}: ${t}`); };

test("📞 전화(폰 전화 앱 관습): 아래 탭 ⭐ 즐겨찾기 · 🕘 최근 통화 · 👤 연락처(키패드 없음) · 🥚 새 갈매미 부르기 한 줄 · 갈매미가 없으면 빈 상태의 큰 단추 하나", () => {
  assert.deepEqual(A.PHONE_TABS.map(t => t.v), ["fav", "calls", "contacts"]); assert.ok(!A.PHONE_TABS.some(t => /키패드|keypad/.test(t.label + t.v)), "번호가 없는 게임: 키패드 없음");
  const tabs = A.phoneTabsHtml("contacts", { can: true, count: 2 });
  assert.match(tabs, /class="ph-tab on" role="tab" aria-selected="true" data-ptab="contacts"><span class="ph-ti" aria-hidden="true">👤<\/span><span class="ph-tl">연락처<\/span><b class="k-pill ph-tb"[^>]*>2<\/b>/);
  assert.match(tabs, /data-ptab="fav"><span class="ph-ti" aria-hidden="true">⭐/); assert.match(tabs, /data-ptab="calls"><span class="ph-ti" aria-hidden="true">🕘/); clean(tabs, "전화 탭");
  assert.match(A.phoneTabsHtml("없는쪽"), /class="ph-tab on"[^>]*data-ptab="contacts"/, "모르는 쪽이면 연락처");
  const top = A.phoneTopHtml("contacts", { can: true, count: 2, left: 2 }, 3);
  assert.match(top, /class="c-summon" data-call="summon"><span class="c-egg" aria-hidden="true">🥚<\/span><b>새 갈매미 부르기<\/b><b class="k-pill c-cnt" aria-label="지금 2마리 부를 수 있어요">2<\/b>/); clean(top, "연락처 머리");
  assert.match(A.phoneTopHtml("contacts", { can: false, left: 1 }, 3), /aria-label="집을 더 지으면 부를 수 있어요">🏠/);
  assert.match(A.phoneTopHtml("contacts", { can: false, left: 0 }, 3), /꽉 찼어요/);
  assert.equal(A.phoneTopHtml("contacts", { can: true, count: 1 }, 0), "", "갈매미가 없으면 위 줄은 빼고 빈 상태 단추만");
  for (const t of ["calls", "fav"]) assert.equal(A.phoneTopHtml(t, { can: true, count: 1 }, 3), "", `${t} 쪽엔 부르기 줄 없음`);
  const e = A.contactsEmptyHtml(); assert.match(e, /아직 갈매미가 없어요/); assert.match(e, /class="go k-eact" data-call="summon">🥚 첫 갈매미 부르기/); clean(e, "연락처 빈 상태");
  const c = A.callsEmptyHtml(); assert.match(c, /아직 걸려 온 전화가 없어요/); clean(c, "최근 통화"); assert.ok(!/data-/.test(c), "가짜 통화 기록 없음");
  assert.ok(!/다음 업데이트/.test(c), "개편 R2: 전화가 열렸음");
});

const G = [{ id: 1, name: "뽀득", icon: "🔨", bond: 20, stage: 2, hungry: true, sick: "" }, { id: 2, name: "김밥", icon: "🐟", bond: 0, stage: 0, hungry: false, sick: "" },
  { id: 3, name: "까치", icon: "🪓", bond: 30, stage: 3, hungry: false, sick: "🤧" }, { id: 4, name: "Zed", icon: "🐦", bond: 5, stage: 1, hungry: false, sick: "" },
  { id: 5, name: "나비", icon: "🐦", bond: 5, stage: 1, hungry: false, sick: "" }, { id: 6, name: "다래", icon: "🐦", bond: 1, stage: 0, hungry: false, sick: "" },
  { id: 7, name: "<b>", icon: "🐦", bond: 2, stage: 0, hungry: false, sick: "" }, { id: 8, name: "라면", icon: "🐦", bond: 3, stage: 0, hungry: false, sick: "" }];
test("👤 연락처: 이름 가나다 순 + 머리글(된소리는 예사소리 칸, 한글 아닌 이름은 끝 #) · 줄 = 얼굴 + 이름 + 손쓸 일 그림 + ♥ · 돈·숫자·하는 일 글 없음 · 오른쪽 📞", () => {
  assert.equal(A.nameIndex("까치"), "ㄱ"); assert.equal(A.nameIndex("뽀득"), "ㅂ"); assert.equal(A.nameIndex("호떡"), "ㅎ"); assert.equal(A.nameIndex("Zed"), "#"); assert.equal(A.nameIndex(""), "#");
  const h = A.contactsHtml(G, { follow: 3 });
  const names = [...h.matchAll(/class="c-name">([^<]*)</g)].map(m => m[1]);
  assert.deepEqual(names, ["김밥", "까치", "나비", "다래", "라면", "뽀득", "&lt;b&gt;", "Zed"], "가나다 순, 한글이 아닌 이름은 끝");
  assert.deepEqual([...h.matchAll(/class="c-idx" aria-hidden="true">([^<]*)</g)].map(m => m[1]), ["ㄱ", "ㄴ", "ㄷ", "ㄹ", "ㅂ", "#"]);
  assert.match(h, /<div class="c-row on" role="listitem"><button type="button" class="c-main" data-gull="3" aria-label="까치, 소중한 사이, 아파요"><span class="m-av"/, "따라가는 갈매미 줄 · 읽어 주는 이름에 정 단계와 손쓸 일");
  assert.match(h, /data-gull="1" aria-label="뽀득, 정든 사이, 배고파요">.*?<span class="c-name">뽀득<\/span><span class="c-care" aria-hidden="true">😣<\/span><span class="c-heart" data-s="2"/);
  assert.match(h, /<span class="c-name">까치<\/span><span class="c-care" aria-hidden="true">🤧<\/span><span class="c-heart" data-s="3"/);
  assert.match(h, /<span class="c-name">김밥<\/span><\/button><button type="button" class="c-dial" data-dial="2" aria-label="김밥에게 전화"><svg/, "정 0단계는 ♥ 없음, 줄 오른쪽 📞 둥근 단추");
  assert.equal((h.match(/class="c-dial"/g) || []).length, G.length);
  for (const r of h.split('class="c-row').slice(1)) assert.equal((r.match(/<button/g) || []).length, 2, "줄 하나 = 나란한 단추 둘(단추 안에 단추 없음)");
  assert.ok(!/🪙|🍗|🏠|중|›|ⓘ/.test(text(h)), "돈·포만감·집·하는 일 글·ⓘ는 목록에서 뺌"); clean(h, "연락처");
  assert.ok(!h.includes("<b>") || h.indexOf("&lt;b&gt;") > 0, "이름은 이스케이프"); assert.ok(!/class="c-name"><b>/.test(h));
  const perRow = h.split('<div class="c-row').slice(1).map(r => text(`<div class="c-row${r}`).replace(/\s/g, ""));
  for (const r of perRow) assert.ok([...r].length <= 12, `한 줄 글자 수: ${r}`);
});

test("⭐ 즐겨찾기: 나와의 정이 있는 갈매미만 정 높은 순(같으면 이름 순) 6마리까지 · 저장 필드 없이 자동 · 큰 원형 얼굴, 누르면 바로 전화 · 없으면 빈 상태", () => {
  assert.equal(A.FAV_MAX, 6);
  assert.deepEqual(A.favPick(G).map(g => g.name), ["까치", "뽀득", "Zed", "나비", "라면", "<b>"], "정 0인 김밥은 빼고, 같은 정 5는 이름 코드 순");
  const h = A.favHtml(G);
  assert.equal((h.match(/class="fv-tile"/g) || []).length, 6);
  assert.match(h, /<button type="button" class="fv-tile" role="listitem" data-dial="3" aria-label="까치, 소중한 사이, 아파요, 누르면 전화"><span class="fv-av"><span class="m-av lg"/);
  assert.match(h, /<span class="fv-name"><span class="c-heart"[^>]*>♥<\/span><span class="fv-nm">까치<\/span><\/span>/);   // 긴 이름은 fv-nm 칸에서 「…」로 줄임(flex 익명 글자엔 ellipsis가 안 먹음)
  assert.ok(!/data-gull/.test(h), "타일은 전화(상세는 연락처에서)"); clean(h, "즐겨찾기");
  const none = A.favHtml(G.map(g => ({ ...g, bond: 0 }))); assert.match(none, /아직 즐겨찾기가 없어요/); assert.ok(!/data-dial/.test(none)); clean(none, "즐겨찾기 빈 상태");
  assert.ok(!hud.includes("favorites") && !/u\.fav\b|\.favs\b/.test(hud), "저장 필드를 새로 만들지 않음");
});

test("💬 이름 찾기: 낱말로 나온 이름만(「꽃」이 「벚꽃이」·「꽃잎」에 걸리지 않음)", () => {
  assert.equal(A.mentions("🌸 벚꽃이 폈어요", "꽃"), false); assert.equal(A.mentions("꽃잎 하나", "꽃"), false);
  assert.equal(A.mentions("꽃이 웃어요", "꽃"), true); assert.equal(A.mentions("🐦 미니, 대패와 친구가 됐어요", "대패"), true);
  assert.equal(A.mentions("🎉 김밥!", "김밥"), true); assert.equal(A.mentions("김밥에게 선물", "김밥"), true); assert.equal(A.mentions("", "김밥"), false); assert.equal(A.mentions("김밥", ""), false);
});

test("💬 메시지 목록(메신저 관습): 대화방은 실제로 온 메시지만, 최근 순 · 안 읽은 수 · 📰 소식 채널은 목록 끝 · 쉬운 보기는 살림 속사정을 거름 · 📌 아침 모임 고정 방", () => {
  const w = fresh(); w.summon(); w.summon(); const [a, b] = w.units; w.newsLog = []; w.time = NEWS_DAY_SECS * 2 + 5; const T = 1_700_000_000_000;
  assert.deepEqual(A.msgRoomsOf(w), [], "메시지가 없으면 대화방 없음(가짜 대화 없음)");
  const empty = A.msgListHtml(w, { now: T }); assert.match(empty, /아직 메시지가 없어요/); assert.match(empty, /🐦 부탁과 고마움, 🏦 금고 소식/); assert.match(empty, /data-thread="news"/); clean(empty, "빈 메시지 목록");
  addNews(w.newsLog, 10, { icon: "🏠", text: `${a.name}의 작은 집이 다 지어졌어요`, weight: 3 });
  assert.deepEqual(A.msgRoomsOf(w), [], "소식지에 이름이 나와도 대화방은 안 생김");
  for (const m of msgsFor("sick", { u: a, first: true }, w)) postMsg(w.msgs, m.room, m, T);
  for (const m of msgsFor("loanRefused", { u: b }, w)) postMsg(w.msgs, m.room, m, T + 1000);
  for (const m of msgsFor("vaultLow", { vault: 12 }, w)) postMsg(w.msgs, m.room, m, T + 2000);
  assert.deepEqual(A.msgRoomsOf(w).map(r => r.id), ["bank", `u:${a.unitId}`], "쉬운 보기: 대출 거절 eco 방은 숨김, 최근 순");
  assert.deepEqual(A.msgRoomsOf(w, { adv: true }).map(r => r.id), ["bank", `u:${b.unitId}`, `u:${a.unitId}`]);
  const list = A.msgListHtml(w, { now: T + 5 * 60000 });
  assert.match(list, /data-thread="bank"/); assert.match(list, new RegExp(`data-thread="u:${a.unitId}"`)); assert.match(list, /5분 전/); assert.match(list, /안 읽은 메시지 1개/);
  assert.ok(list.indexOf('data-thread="bank"') < list.indexOf('data-thread="news"'), "소식 채널은 목록 끝"); clean(list, "메시지 목록");
  markSeen(w.msgs, "bank"); assert.ok(!/안 읽은 메시지 1개<\/b>.*data-thread="u:/.test(A.msgListHtml(w, { now: T }).split('data-thread="bank"')[1]?.split("</button>")[0] || ""), "읽은 방은 숫자 없음");
  assert.equal(A.msgRoomsOf(w).find(r => r.id === "bank").unread, 0);
  // 메신저 관습으로 바꾼 계약: 목록 머리의 ☀️ 아침 모임 띠와 「대화」 「마을」 소제목을 없애고, 오늘 아침 모임이 오면 은행장 방을 📌 고정(맨 위) + 미리보기 ☀️
  assert.ok(!/m-dig|class="k-h"/.test(list), "띠와 소제목 없음"); assert.ok(!/class="m-room[^"]*pin/.test(A.msgListHtml(w, { now: T, dayKey: "2026-12-05" })), "오늘 아침 모임이 없으면 고정 없음");
  for (const m of msgsFor("sick", { u: a, first: true }, w)) postMsg(w.msgs, m.room, m, T + 8000);
  postDigest(w.msgs, w, "2026-12-05", T + 9000); for (const m of msgsFor("faint", { u: a }, w)) postMsg(w.msgs, m.room, m, T + 9500);
  const dl = A.msgListHtml(w, { now: T + 9600, dayKey: "2026-12-05" });
  assert.ok(dl.indexOf('class="m-room new pin" data-thread="bank"') >= 0 && dl.indexOf('data-thread="bank"') < dl.indexOf(`data-thread="u:${a.unitId}"`), "더 최근 갈매미 방보다 위에 📌 은행장");
  assert.match(dl.split('data-thread="bank"')[1].split("</button>")[0], /☀️ 아침 모임 소식이에요/); clean(dl, "고정한 은행장 방");
  assert.match(dl.split('data-thread="bank"')[1].split("</button>")[0], /aria-label="고정한 대화">📌/, "안 읽음이 있어도 이름 줄에 📌");
  // 아침 모임 뒤에 금고 소식이 더 와도, 아침 모임을 안 읽었으면 고정 줄 미리보기는 ☀️(왜 맨 위인지 보이게)
  postMsg(w.msgs, "bank", { icon: "🪙", text: "금고에 동전이 늘고 있어요", who: "은행장" }, T + 9550);
  const dl2 = A.msgListHtml(w, { now: T + 9600, dayKey: "2026-12-05" }).split('data-thread="bank"')[1].split("</button>")[0];
  assert.match(dl2, /☀️ 아침 모임 소식이에요/); assert.match(dl2, /aria-label="고정한 대화">📌/); assert.match(dl2, /안 읽은 메시지 \d+개/);
  markSeen(w.msgs, "bank"); const seenRow = A.msgListHtml(w, { now: T + 9600, dayKey: "2026-12-05" }).split('data-thread="bank"')[1].split("</button>")[0];
  assert.match(seenRow, /aria-label="고정한 대화">📌/, "다 읽어도 📌"); assert.doesNotMatch(seenRow, /☀️/, "다 읽으면 미리보기는 마지막 말");
  assert.match(dl, /class="m-room chan" data-thread="news">.*<span class="m-tag">소식<\/span>/, "📰 소식지는 같은 목록 끝의 소식 채널");
  // 통화 기록 미리보기: 「통화했어요.」 같은 시스템 머리말 없이 📞 + 마지막 말 · 못 받은 전화는 📵 부재중 전화
  logCall(w.msgs, { room: `u:${b.unitId}`, icon: "⭐", name: b.name, topic: "별", lines: ["나야", "별이 늘었대"], ev: "starUp" }, true, T + 9700);
  const cl = A.msgRoomsOf(w).find(r => r.id === `u:${b.unitId}`); assert.equal(cl.last, "📞 별이 늘었대");
  logCall(w.msgs, { room: "post", icon: "👵", name: "보름 할머니", topic: "등대", lines: ["여보세요", "등대 문을 고쳤다며?"], ev: "storyRestore" }, false, T + 9800);
  assert.equal(A.msgRoomsOf(w).find(r => r.id === "post").last, "📵 부재중 전화");
  logCall(w.msgs, { room: "post", icon: "👵", name: "보름 할머니", topic: "인사", lines: ["여보세요"], ev: "storyRestore" }, true, T + 9850);
  assert.equal(A.msgRoomsOf(w).find(r => r.id === "post").last, "📞 음성 통화", "남은 말이 없는 통화는 빈 📞 대신 음성 통화");
  assert.doesNotMatch(A.msgThreadHtml(w, "post", { now: T + 9900 }).split('class="m-sys ok"').pop(), /class="m-row/, "남은 말 없는 통화는 빈 말풍선 없이 가운데 줄만"); assert.doesNotMatch(A.msgListHtml(w, { now: T + 9900 }), /통화했어요|못 받은 전화예요/);
  // 프로필: 갈매미는 갈매기 얼굴 + 직업 표, 은행장과 우체국은 계정 그림
  assert.match(dl, new RegExp(`data-thread="u:${a.unitId}"><span class="m-av" style="background:#[0-9a-f]{6}" aria-hidden="true" data-avu="${a.unitId}"><svg`));   // data-avu: 📸 끼룩 프로필 사진이 찍히면 그 자리 얼굴만 바꿈(main.js avSwap) assert.match(dl, /data-thread="bank"><span class="m-av org"[^>]*><span class="m-avi">🏦/);
});

test("💬 대화방 안(메신저 관습): 묶음 말풍선 · 아침 모임 3줄 · 가운데 통화 줄 · 아래 빠른 행동 칩(자유 입력 칸 없음) · 소식지는 날짜 구분선 · 이스케이프", () => {
  const w = fresh(); w.summon(); const u = w.units[0]; w.newsLog = []; w.time = NEWS_DAY_SECS * 2 + 5; const T = 1_700_000_000_000;
  assert.match(A.msgThreadHtml(w, "news"), /아직 온 소식이 없어요/);
  addNews(w.newsLog, 5, { icon: "📰", text: "1일 작은 소식", weight: 1 }); addNews(w.newsLog, 6, { icon: "⭐", text: "1일 큰 소식", weight: 5 });
  addNews(w.newsLog, NEWS_DAY_SECS * 2 + 1, { icon: "🚑", text: `${u.name}이 병원에 실려 가 누웠어요. 진료비 🪙6`, weight: 1 });
  const h = A.msgThreadHtml(w, "news");
  assert.ok(h.indexOf("1일 작은 소식") < h.indexOf("1일 큰 소식") && h.indexOf("1일 큰 소식") < h.indexOf("실려 가"), "오래된 것부터, 아래가 최신");
  assert.match(h, /class="m-day" role="separator">2일 전, 마을 1일째/); assert.match(h, /class="m-bub top"><span class="m-ic" aria-hidden="true">⭐<\/span><span>1일 큰 소식/);
  assert.ok(!/<input|<textarea/.test(h), "읽기만"); assert.doesNotMatch(h, /진료비/); assert.match(A.msgThreadHtml(w, "news", { adv: true }), /진료비 🪙6/); clean(h, "소식지 대화방");
  const none = A.msgThreadHtml(w, u.unitId, { jobIcon: () => "🪚", jobName: () => "🪚 목수" }); assert.match(none, /아직 .+에게 온 메시지가 없어요/); assert.match(none, /data-mgo="contact"/); clean(none, "빈 갈매미 방");
  for (const m of msgsFor("faint", { u }, w)) postMsg(w.msgs, m.room, m, T);
  const g = A.msgThreadHtml(w, u.unitId, { jobIcon: () => "🪚", jobName: () => "🪚 목수", now: T });
  assert.equal(g, A.msgThreadHtml(w, `u:${u.unitId}`, { jobIcon: () => "🪚", jobName: () => "🪚 목수", now: T }), "unitId만 줘도 같은 방");
  assert.match(g, /data-mgo="meet"[^>]*>👋 만나러 가기/); assert.match(g, /data-mgo="call"[^>]*>📞 전화/); assert.doesNotMatch(g, /data-mgo="follow"/); assert.match(g, /너무 지쳐서 쓰러졌어/); assert.match(g, new RegExp(`data-mact="u:${u.unitId}">📍 보러 가기`)); assert.match(g, /class="m-day" role="separator">오늘/);
  assert.ok(!/<input|<textarea/.test(g)); clean(g, "갈매미 대화방");
  postDigest(w.msgs, w, "2026-12-05", T + 1); const bk = A.msgThreadHtml(w, "bank", { now: T + 2 });
  assert.match(bk, /class="m-bub m-digest"/); assert.equal((bk.match(/<li>/g) || []).length, 3, "아침 모임은 3줄"); assert.match(bk, /data-mact="a:bank">🏦 은행 열기/); clean(bk, "은행장 대화방");
  logCall(w.msgs, { room: "bank", icon: "🏦", name: "은행장", topic: "금고가 바닥났어요", lines: ["여보세요", "금고가 바닥났어요", "동전을 찍어요"], ev: "vaultShort" }, false, T + 3);
  const bc = A.msgThreadHtml(w, "bank", { now: T + 4 });
  assert.match(bc, /class="m-bub m-call missed"/);
  // 메신저 관습: 통화는 가운데 작은 줄(📵 부재중 전화 + 시각), 말풍선엔 옛 머리말 없이 할 말만 · 묶음 첫 말에만 얼굴과 이름 · 아래 빠른 행동 칩
  assert.match(bc, /<div class="m-sys missed"><span>📵 부재중 전화<\/span><time>/); assert.doesNotMatch(bc, /못 받은 전화예요/); assert.match(bc, /<span>금고가 바닥났어요\. 동전을 찍어요<\/span>/);
  assert.match(bc, /class="m-compose"[^>]*><button type="button" class="go" data-mact="a:bank">🏦 은행 열기/); clean(bc, "통화 기록 대화방");
  for (const m of msgsFor("sick", { u, first: true }, w)) postMsg(w.msgs, `u:${u.unitId}`, m, T + 60000);
  const gg = A.msgThreadHtml(w, u.unitId, { jobIcon: () => "🪚", jobName: () => "🪚 목수", now: T + 70000 });
  assert.equal((gg.match(/class="m-row first"/g) || []).length, 1, "5분 안에 이어진 말은 한 묶음"); assert.equal((gg.match(/class="m-row cont"/g) || []).length, 1);
  assert.equal((gg.match(/class="m-name"/g) || []).length, 1, "이름은 묶음 첫 말에만"); assert.equal((gg.match(/class="m-time"/g) || []).length, 1, "시각은 묶음 끝 말에만");
  assert.match(gg, /class="m-compose" role="group" aria-label="빠른 행동"><button type="button" class="go" data-mgo="meet"/);
  assert.match(A.msgThreadHtml(w, "post", { now: T + 4 }), /data-mact="a:story">🗝️ 비밀 수첩 열기/);
  assert.match(A.msgThreadHtml(w, "없는갈매미"), /대화방을 찾을 수 없어요/);
  assert.equal(A.msgTitleOf(w, "news"), "마을 소식지"); assert.equal(A.msgTitleOf(w, u.unitId), u.name); assert.equal(A.msgTitleOf(w, "bank"), "은행장"); assert.equal(A.msgTitleOf(w, "post"), "우체국");
  const esc = fresh(); esc.summon(); esc.units[0].name = "<b>"; postMsg(esc.msgs, `u:${esc.units[0].unitId}`, { icon: "💬", text: "<i>안녕", who: "<b>" }, T);
  const eh = A.msgThreadHtml(esc, esc.units[0].unitId, { now: T }); assert.ok(!eh.includes("<i>안녕") && eh.includes("&lt;i&gt;안녕") && eh.includes("<b>&lt;b&gt;</b>"), "이름과 글은 이스케이프");
});

test("🕘 최근 통화: 실제로 울린 전화와 내가 건 전화만 · 들어옴·나감·못 받음 화살표, 못 받음은 빨간 줄 · 같은 상대 같은 종류가 이어지면 수 알약 · 마을에 있는 갈매미만 📞 다시 걸기 · 줄을 누르면 그 대화방", () => {
  const w = fresh(); w.summon(); const T = 1_700_000_000_000, u = w.units[0], room = `u:${u.unitId}`;
  assert.match(A.callsHtml(w.msgs, T), /아직 걸려 온 전화가 없어요/);
  logCall(w.msgs, { room: "bank", icon: "🏦", name: "은행장", topic: "금고가 바닥났어요", lines: ["a", "b"], ev: "vaultShort" }, true, T);
  for (let i = 0; i < 3; i++) logOutCall(w.msgs, { room, name: u.name, icon: "📞", topic: "내가 건 전화" }, i < 2, T + 10000 + i);
  logCall(w.msgs, { room, icon: "🐦", name: u.name, topic: "배고파요", lines: ["a", "b"], ev: "hungry" }, false, T + 20000);
  logCall(w.msgs, { room: "post", icon: "👵", name: "보름 할머니", topic: "등대 문 이야기", lines: ["a", "b"], ev: "storyRestore" }, false, T + 60000);
  assert.deepEqual(A.callGroups(w.msgs.calls.log).map(g => [g.c.name, g.kind, g.n]), [["보름 할머니", "missed", 1], [u.name, "missed", 1], [u.name, "out", 3], ["은행장", "in", 1]], "새 것부터, 못 받은 전화는 나간 전화 묶음에 안 섞임");
  const h = A.callsHtml(w.msgs, T + 120000, { w, jobIcon: () => "🔨" });
  assert.ok(h.indexOf("보름 할머니") < h.indexOf("은행장"), "새 것부터");
  assert.match(h, /<div class="cl-row missed" role="listitem"><button type="button" class="cl-main" data-thread="post" aria-label="보름 할머니, 부재중 전화, /);
  assert.match(h, new RegExp(`<div class="cl-row out" role="listitem"><button type="button" class="cl-main" data-thread="${room}" aria-label="${u.name}, 건 전화 3번, [^"]*">.*?<span class="cl-top"><span class="cl-name">${u.name}</span><b class="cl-n" aria-hidden="true">3</b></span><span class="cl-sub"><span class="cl-dir out"`));
  assert.equal((h.match(new RegExp(`data-dial="${u.unitId}"`, "g")) || []).length, 2, "마을에 있는 갈매미 줄만 📞 다시 걸기");
  assert.ok(!/data-dial="(bank|post)"/.test(h), "은행장·우체국은 다시 걸기 없음(누르면 대화방)");
  assert.match(h, /data-thread="bank"/); clean(h, "최근 통화"); assert.ok(!/[()]/.test(text(h)), "묶음 수는 괄호 대신 알약");
  const gone = fresh(); gone.msgs.calls.log.push({ at: T, room: "u:999", name: "떠난이", icon: "📞", topic: "x", ok: true, out: true });
  assert.ok(!/data-dial/.test(A.callsHtml(gone.msgs, T, { w: gone })), "떠난 갈매미는 다시 걸기 없음");
  assert.match(A.callsHtml(w.msgs, T + 120000), /data-thread="post"/, "w 없이 불러도 그림");
});

test("📷 카메라: 꾸민 자료 없이 「곧 열려요」만(📸 끼룩은 2026-12-11에 열림 — ui/kirukView.js)", () => {
  const h = A.soonHtml("camera"); assert.match(h, /곧 열려요/); assert.match(h, /다음 업데이트에 열려요/); clean(h, "camera");
  assert.ok(!/data-/.test(h)); assert.equal(A.SOON_TEXT.kiruk, undefined, "끼룩은 「곧 열려요」가 아님");
});

test("연결: 새 화면의 누르는 곳(data-*)마다 hud에 받는 곳이 있음 · ⚙️ 설정의 💾 저장 · ❓ 도움말 · 편지 단추 · 단축키 · 옛 안내 기록", () => {
  for (const sel of ["[data-ptab]", '[data-call="summon"]', "[data-dial]", "[data-gull]", "[data-thread]", "#callsBody [data-thread]", "[data-mact]", "[data-mgo]", "[data-bag-house]", "[data-open]"]) assert.ok(hud.includes(`closest?.(${sel.includes('"') ? `'${sel}'` : `"${sel}"`})`), `hud가 ${sel}를 받음`);
  const set = html.slice(html.indexOf('<div id="pageSettings"'), html.indexOf('<div class="spanel col" data-stab="screen">'));
  assert.match(set, /data-open="files" class="k-row"[^>]*><span class="k-ic" aria-hidden="true">💾<\/span><span class="k-tx"><b>저장<\/b>/);
  assert.match(set, /data-open="help" class="k-row"[^>]*><span class="k-ic" aria-hidden="true">❓<\/span><span class="k-tx"><b>도움말<\/b>/);
  clean(set.slice(set.indexOf("저장과 도움말")), "설정의 저장과 도움말");
  assert.match(html, /<button id="letterNews">💬 소식지 보기<\/button>/); assert.match(hud, /alt = letter\.alt \|\| \{ label: tiled \? "💬 소식지" : "💬 소식지 보기", thread: "news" \}/);   // 그림 타일 편지(다녀온 사이)는 짧게 「💬 소식지」
  for (const k of KEY_LIST.filter(x => x.app)) assert.equal(appIdOf(k.app), k.app, `단축키 ${k.key}는 새 id(${k.app})`);
  for (const k of KEY_LIST.filter(x => x.app)) assert.ok([...DOCK_APPS, ...GRID_APPS, ...Object.keys(INNER_APPS)].includes(k.app), `단축키 ${k.key} 앱이 있음`);
  assert.ok(KEY_LIST.some(k => k.app === "msg") && KEY_LIST.some(k => k.app === "phone") && KEY_LIST.some(k => k.app === "bag"));
  assert.match(coach, /COACH_HINT_ALIAS = \{ news: "msg", decor: "bag" \}/); assert.ok(!/^\s+(rel|news|decor): "/m.test(coach), "옛 앱 안내 글 없음");
  for (const id of ["callBand", "pageMsg", "pageKiruk", "pageCamera", "pageBag", "phoneTop", "callsBody", "msgList", "msgThread", "msgBody", "bagBody", "kirukBody", "cameraBody"]) assert.match(html, new RegExp(`id="${id}"`), id);
});

test("이름 바꾸기 grep: 플레이어 글에 옛 앱 길(📱 → 🥚 소환, 💞 관계도, 🐦 갈매미 앱, 💬 소식 보기, ❓ 도움말 앱)이 남지 않음", () => {
  const files = ["index.html", "src/ui/hud.js", "src/ui/coach.js", "src/main.js", "src/world/World.js", "src/world/wishes.js", "src/ui/appViews.js", "src/ui/bldView.js", "src/ui/keys.js"];
  for (const f of files) {
    const s = readFileSync(new URL(`../${f}`, import.meta.url), "utf8").split("\n").map(l => (/^\s*(\/\*\*|\*)/.test(l) ? "" : l.replace(/\/\/.*$|\/\*.*?\*\/|<!--.*?-->/g, ""))).join("\n");   // 주석은 뺌
    for (const re of [/🥚 소환으로/, /📱 소환/, /💞 관계도/, /💞 관계"/, /💬 소식 보기/, /📱 ❓ 도움말/, /📷 도감/, /"🐦 갈매미"/]) assert.ok(!re.test(s), `${f}: ${re}`);
  }
  assert.equal(APP_NAMES.market, "갈매마켓");
});
