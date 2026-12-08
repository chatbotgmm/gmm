// 💌 다녀온 사이 편지를 「큰 그림 타일」로(순수: DOM·three 없음 → node 시험).
//  글을 읽게 하지 않고, 한 일마다 큰 그림 하나 + 숫자/짧은 말 하나(2~6자)만 보여 줌. 타일을 누르면 그 자리로 데려감(hud.gotoAt).
//  · 차례(중요도): 기다리는 갈매미 → 떠날까 고민 → 떠난 갈매미 → 금고 → 공사 멈춤 → 공사 → 밭 → 배 손님 → 선물 → 소원 → 비밀 수첩 → 물고기 → 보고 싶대 → 떠난 손님 → 엽서
//  · 한 화면에 TILE_CAP(8)개까지. 넘치면 앞 7개 + 「+N」 타일(누르면 나머지를 펼침)
//  · 갈매미가 하는 말(문 앞 부탁·소원)은 글 대신 갈매미 얼굴 + 이름표 + 💭 그림 하나(gull 타일)
//    얼굴은 모두 같은 🐦(밭 🌾·물고기 🎣·공사 🔨 타일과 헷갈리지 않게) + 직업 그림은 얼굴 아래 작은 배지(badge)
//  · 📮 우체국 특전은 그대로: 우체국이 없으면(ctx.post === false) 소원 갈매미 타일 대신 📮🔒 타일 하나(소원 수만). 기다리는 갈매미는 우체국과 상관없이 나옴(예전 편지와 같음)
//  · 「떠나기 전 마을 소식」 같은 글 목록은 넣지 않음(💬 소식지에 이미 있음)
// 타일 하나: { key, icon, big, small, go, label, gull? = { face, name, bubble, badge } }
//  go = hud.gotoAt가 받는 곳({ app } · { u } · { b } · { x, z } · { thread }) 또는 null(누를 곳 없음)
//  label = 화면 읽기 프로그램·툴팁용 짧은 문장(눈에는 안 보임)
import { awaySpan, AWAY_CAP_HOURS, countNames } from "../world/news.js";
import { itemIcon } from "./rewardFx.js";

export const TILE_CAP = 8;
const NEWS = { thread: "news" };
const cut = (s, n = 5) => { const t = [...String(s ?? "")]; return t.length > n ? t.slice(0, n - 1).join("") + "…" : t.join(""); };   // 한 타일 큰 글자는 짧게
const many = (list, name = x => x) => list.length === 1 ? cut(name(list[0])) : `×${list.length}`;
const FACE = "🐦";
/** 돈 숫자를 짧게: 12345 → "1.2만"(타일 글자 6자 안에 들게) */
export const coin = n => { n = Math.round(Math.abs(n || 0)); return n >= 10000 ? `${(n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, "")}만` : String(n); };

/** 다녀온 사이 보고(world.applyAway) → 중요도 차례의 타일 목록(자르지 않음).
 *  ctx: { wishes: [{ uid, who, icon }], came: [{ name }](배로 온 손님), left: [{ g: { name } }](떠난 손님), mail(엽서 | null), post(우체국 있음, 기본 true),
 *         badgeOf(uid) → 직업 그림 글자(얼굴 배지), uidOf(name) → unitId | null, at: { plot, door, dock }(각 { x, z } | null) } */
export function awayTiles(report, ctx = {}) {
  const r = report || {}, at = ctx.at || {}, badgeOf = ctx.badgeOf || (() => ""), uidOf = ctx.uidOf || (() => null);
  const gull = (id, name, bubble) => ({ face: FACE, name, bubble, badge: badgeOf(id) || "" });
  const follow = name => { const id = uidOf(name); return id != null ? { u: id } : null; };
  const out = [], put = t => out.push({ go: null, small: "", ...t });
  const money = r.money || {}, built = r.built || [], gifts = r.gifts || [], catches = r.catches || [];
  const waiter = r.waiter || null, worry = r.worry || [], left = r.left || [], missed = r.missed || [], story = r.story || [];
  const wishes = ctx.wishes || [], came = ctx.came || [], gLeft = ctx.left || [];
  if (waiter) {                                                                    // 🏦 은행 앞에서 기다리는 갈매미: 얼굴 + 이름 + 무슨 일인지 그림 하나
    const say = String(waiter.say || ""), wish = wishes.find(x => x.uid === waiter.id);
    const bubble = say.startsWith("💭") ? `💭${wish?.icon || say.replace(/^💭\s*/, "").split(" ")[0] || ""}` : /지었어/.test(say) ? "🔨" : "♥";
    put({ key: "waiter", icon: FACE, big: cut(waiter.who, 6), small: "", go: { u: waiter.id }, label: `은행 앞에서 ${waiter.who} 기다려요: ${say}`,
      gull: gull(waiter.id, waiter.who, bubble) });
  }
  if (worry.length) put({ key: "worry", icon: "😟", big: many(worry, g => g.name), small: "떠날까…", go: follow(worry[0].name), label: `${worry.map(g => g.name).join(", ")} 떠날까 고민 중` });
  if (left.length) put({ key: "left", icon: "🧳", big: many(left, g => g.name || "×1"), small: "떠났어요", go: NEWS, label: left.map(g => g.text).join(" · ") || "떠난 갈매미" });
  const inc = (money.tax || 0) + (money.repay || 0) + (money.lodging || 0), wages = money.wages || 0;
  if (inc || wages) put({ key: "money", icon: "🪙", big: inc ? `+${coin(inc)}` : `−${coin(wages)}`, small: inc && wages ? `🔨−${coin(wages)}` : inc ? "금고" : "품삯", go: { app: "bank" },   // 품삯은 🔨 + 숫자만(좁은 화면에서 안 잘리게)
    label: `금고 ${inc ? `+${inc}` : ""}${wages ? ` 품삯 −${wages}` : ""}`.trim() });
  if (r.buildStop) put({ key: "stop", icon: "🏦", big: "부족", small: "공사 쉼", go: { app: "bank" }, label: "금고가 모자라 공사가 쉬어요" });
  if (built.length) {
    const done = built.filter(b => b.done), b0 = done[0] || built[0];
    put({ key: "built", icon: "🔨", big: done.length ? many(done, b => b.name) : built.length > 1 ? `×${built.length}` : `${b0.to}%`, small: done.length ? "완성!" : built.length > 1 ? "공사" : cut(b0.name, 6),
      go: b0.id != null ? { b: b0.id } : null, label: built.map(b => b.done ? `${b.name} 완성` : `${b.name} ${b.from}→${b.to}%`).join(" · ") });
  }
  if (r.ripened) put({ key: "plot", icon: "🌾", big: `×${r.ripened}`, small: "밭", go: at.plot || null, label: `밭 ${r.ripened}칸이 익었어요` });
  if (came.length) put({ key: "boat", icon: "⛵", big: "🐦".repeat(Math.min(3, came.length)) + (came.length > 3 ? `+${came.length - 3}` : ""), small: "부두", go: at.dock || null,
    label: `배 손님: ${came.map(g => g.name).join(", ")}` });
  if (gifts.length) {
    const door = gifts.filter(g => !g.pocket);   // 그림은 첫 선물의 물건 그림(모르면 🎁) · 하나면 이름, 여럿이면 ×N(이름은 읽기용 label에 묶어서)
    put({ key: "gift", icon: gifts[0].k ? itemIcon(gifts[0].k) : "🎁", big: many(gifts, g => g.name),
      small: door.length ? "문 앞" : "주머니", go: door.length ? at.door || null : { app: "bag" }, label: `선물: ${countNames(gifts.map(g => g.name))}` });
  }
  const wishOthers = wishes.filter(x => !(waiter && x.uid === waiter.id));          // 기다리는 갈매미의 소원은 그 타일에 이미 있음
  if (ctx.post === false) {                                                         // 📮 우체국이 없으면 소원은 자물쇠 타일 하나(우체국을 지을 까닭)
    if (wishOthers.length) put({ key: "post", icon: "📮", big: "🔒", small: `💭×${wishOthers.length}`, go: null, label: `우체국이 생기면 소원 ${wishOthers.length}개를 편지로 알려 줘요` });
  } else for (const x of wishOthers)                                                // 💭 소원: 갈매미 얼굴 + 이름 + 소원 그림
    put({ key: `wish:${x.uid}`, icon: FACE, big: cut(x.who, 6), go: x.uid != null ? { u: x.uid } : null, label: `${x.who}의 소원${x.text ? `: ${x.text}` : ""}`,
      gull: gull(x.uid, x.who, `💭${x.icon || ""}`) });
  if (story.length) put({ key: "story", icon: "🔑", big: "새 쪽", small: "비밀", go: { app: "story" }, label: story.join(" ") });
  if (catches.length) { const rare = catches.some(c => c.fish?.rarity && c.fish.rarity !== "common");
    put({ key: "fish", icon: "🎣", big: `×${catches.length}`, small: rare ? "귀한 것!" : "물고기", go: { app: "dex" }, label: `물고기 ${catches.length}마리` }); }
  if (missed.length) put({ key: "missed", icon: "💗", big: many(missed), small: "보고 싶대", go: follow(missed[0]), label: `${missed.join(", ")} 보고 싶었대요` });
  if (gLeft.length) put({ key: "gleft", icon: "👋", big: many(gLeft, x => x.g?.name), small: "소문 내 줘", go: NEWS, label: `떠난 손님: ${gLeft.map(x => x.g?.name).join(", ")}` });
  if (ctx.mail) put({ key: "mail", icon: "💌", big: "엽서", small: cut(ctx.mail.name || "손님", 6), go: NEWS, label: ctx.mailText || "손님 엽서" });
  if (!out.length) put({ key: "calm", icon: "😴", big: "조용", small: "별일 없음", go: null, label: "별일 없이 조용한 시간이었어요" });
  return out;
}

/** 한 화면에 들어갈 만큼: cap개 넘으면 앞 cap-1개 + 나머지(more). { shown, more } */
export function tileCut(tiles, cap = TILE_CAP) {
  if (tiles.length <= cap) return { shown: tiles, more: [] };
  return { shown: tiles.slice(0, cap - 1), more: tiles.slice(cap - 1) };
}

/** 월드에서 타일이 쓸 자리·얼굴 배지 찾기(읽기만). jobIcon(u) → 직업 그림 글자(없으면 ""), harbor = findHarbor 결과 */
export function awayCtxOf(w, { jobIcon = () => "", harbor = null } = {}) {
  const unit = id => w.units.find(o => o.unitId === id), ripe = (w.plots || []).find(p => p.stage === "ripe");
  return { badgeOf: id => { const u = unit(id); return u ? jobIcon(u) || "" : ""; }, post: !!w.postB?.(),
    uidOf: name => w.units.find(o => o.name === name)?.unitId ?? null,
    at: { plot: ripe ? { x: ripe.x, z: ripe.z } : null, door: w.doorSpot ? w.doorSpot() : null, dock: harbor ? { x: harbor.x, z: harbor.z } : null } };
}

/** 편지 상자에 넘길 것: { title, sub, tiles, more } — 맨 위엔 「💌 1시간 26분」만(8시간 넘게 비웠으면 작은 ⏳ 한 줄) */
export function awayLetterOf(report, ctx = {}) {
  const r = report || {}, { shown, more } = tileCut(awayTiles(r, ctx), ctx.cap ?? TILE_CAP);
  return { title: `💌 ${awaySpan(r.ms || 0)}`, sub: (r.ms || 0) / 3600000 > AWAY_CAP_HOURS ? `⏳ ${AWAY_CAP_HOURS}시간까지만` : "", tiles: shown, more, aria: "다녀온 사이에" };
}
