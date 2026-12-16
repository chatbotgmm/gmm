// 플레이어가 받는 보상을 크게 보여 주는 효과의 순수 로직(DOM·소리·타이머 없음 → tests/rewardfx.test.js). 화면은 ui/rewardView.js.
//  · 단계(tier) 셋:
//    small  = 큰 「+N 🪙」 숫자가 떠올라 금고 칩으로 날아감(세금·숙박비처럼 자주·저절로 들어오는 돈). 같은 곳으로 가는 것은 RF_SUM_MS 안에 합침
//    medium = 화면 위쪽 가운데 띠(큰 아이콘 + 굵은 한 줄 + 짧은 덧말). 위쪽 알림 줄(#msg) 아래에 뜨고, RF_MEDIUM_MS 뒤 저절로 사라지거나 누르면 바로 사라짐
//    big    = 화면 가운데 큰 카드(빛·색종이·통통 튐 + 팡파르). 카드나 화면 어디를 눌러도 받기, 안 눌러도 RF_BIG_MS 뒤 저절로 받음
//  · 한 번에 하나만(띠·카드가 겹치지 않음): 차례(큐)로. 큰 카드가 먼저. 건설 모드·방 안·편지가 떠 있는 동안 큰 카드는 기다렸다가 돌아오면 보여 줌
//    (띠는 그대로 보임 — 작고 저절로 사라짐). 너무 밀리면(RF_MAX_Q) 오래된 띠부터 버림(알림 기록엔 남음)
//  · rewardOf(ev, arg, world): 월드 이벤트 → 보상 모양 { tier, icon, title, line, n?, to, snd, key } 또는 null(플레이어 보상이 아님)
import { BUILDINGS, ITEMS } from "../data/catalog.js";
import { BOND_STAGES } from "../world/bond.js";
import { MEDALS } from "../world/medals.js";
import { josa } from "../util.js";
import { VIEW } from "./viewPrefs.js";
import { DISP_INFO, GROWTH_LABEL, topGrowth, rarityName } from "../world/evolve.js";
import { STAR_CHANGES, STAR_MOMENT, DEX_TEXT } from "../data/guests.js";
/** 모습 아이콘(카드·도감) */
export const FORM_EMOJI = { "기본": "🥚", "물방울": "💧", "그림자": "🌑", "불씨": "🔥", "목수": "🪚", "꽃": "🌼", "황금": "👑", "자이언트": "🗿", "미니": "🐣", "정령": "🪷", "어인": "🐟", "고블린": "🗡️", "노움": "🔧", "도깨비": "👹" };

export const RF_MEDIUM_MS = 2600;   // 띠가 떠 있는 시간
export const RF_BIG_MS = 4200;      // 큰 카드가 저절로 받아지는 시간(그 전에 누르면 바로)
export const RF_BIG_MIN_MS = 450;   // 큰 카드는 이만큼은 보임(뜨자마자 다른 탭에 받아져 버리지 않게)
export const RF_GAP_MS = 180;       // 띠·카드 사이 잠깐 빈 틈
export const RF_SUM_MS = 1200;      // small: 같은 곳으로 가는 +N은 이 안에 들어오면 합쳐서 하나로 날림
export const RF_FLY_MS = 1500;      // small: 떠올랐다 금고 칩까지 날아가는 시간
export const RF_MAX_Q = 6;          // 기다리는 띠·카드 상한
export const RF_STORY_MS = 9000;    // 🗝️ 이야기 카드(조각 글을 읽을 시간)
export const RF_RARE_MS = 3800;     // 🌟 드문 반짝이 띠(보통 띠보다 조금 오래·크게)
export const RF_MERGE_MS = 1400;    // 보이는 띠·카드에 같은 갈래가 더 붙으면 적어도 이만큼 더 보임
export const RF_LIST_MAX = 3;       // 모은 띠·카드에 이름을 늘어놓는 수(나머지는 "외 n개")
export const TIER_RANK = { small: 0, medium: 1, big: 2 };

/** 물건 아이콘(ITEMS에는 아이콘이 없어 여기서). 모르는 것은 🎁 */
export const REWARD_ITEM_ICON = {
  bottle: "💌", pearl: "🦪", chair: "🪑", table: "🪸", bookshelf: "📚", bed: "🛏️", petal: "🌸", conch: "🐚", maple: "🍁", iceshell: "🧊", stardust: "🌠",
  festSpring: "🌸", festSummer: "🌊", festAutumn: "🏮", festWinter: "🛋️", stampRug: "🧶", stampLamp: "🪔", stampShelf: "📚", stampBed: "🛏️",
  shell: "🐚", seaglass: "💎", goby: "🐟", postcard: "📮", blossom: "🌸", clover: "🍀", acorn: "🌰", pinecone: "🌲", icicle: "🧊",
  fireflyJar: "✨", starNote: "⭐", moonShell: "🌙", glowWeed: "🌿",
  pinkShell: "🐚", heartGlass: "💗", rainbowGoby: "🐠", farPostcard: "💌", doubleBlossom: "🌸", fiveClover: "🍀", goldAcorn: "🌰", snowCone: "❄️", starIcicle: "🌟",
  blueFirefly: "💫", wishNote: "🌠", crescentShell: "🌙", rainbowWeed: "🌈",
  goldLetter: "💌", starBrooch: "⭐", bouquet: "💐", rainbowShell: "🌈", snowGlobe: "❄️", fishTin: "🥫", crownCookie: "👑", knitScarf: "🧣", babyCarrot: "🥕", babyCabbage: "🥬", babyOnion: "🧅", babyStrawberry: "🍓", babyPumpkin: "🎃", balloonLamp: "🎈", skyMapRug: "🗺️", propChair: "🛩️", pinePot: "🎍", pebbleTable: "🗿", coralSofa: "🦐", anchorLamp: "⚓", captainChair: "🧭", shipWheelRug: "🎡",
  firewood: "🪵",
  medalRug: "🏅", medalLamp: "🎣", medalShelf: "🏆", plant: "🪴", bormChair: "🪑",
  dreamRug: "🧶", moonLamp: "🌙", starPot: "🪴", cloudSofa: "☁️", starShelf: "📚", dreamBed: "🛏️",
};
export const itemIcon = it => REWARD_ITEM_ICON[typeof it === "string" ? it : it?.id] || "🎁";
const isFurni = it => !!(it && (it.furniture || it.kind === "furniture"));
const nameOf = it => it?.name || ITEMS.find(i => i.id === it?.id)?.name || "선물";
const got = name => `${name} 획득!`;
const FURNI_LINE = "🎒 배낭에서 집을 골라 놓아요";

/** 월드 이벤트 → 보상 모양. 플레이어 몫이 아니면 null */
export function rewardOf(ev, a, world) {
  a = a || {};
  switch (ev) {
    case "sparkle": { const it = a.item; if (!it) return null;   // 직접 주운 반짝이 → 내 주머니. 같은 때 여러 개면 한 띠로(group)
      if (it.rareOf) return { tier: "medium", rare: true, icon: itemIcon(it), title: got(nameOf(it)), line: `🌟 드문 반짝이! ${nameOf(ITEMS.find(i => i.id === it.rareOf))}의 귀한 모습`, to: "bag", snd: "glint", key: `sparkleRare:${it.id}`, ms: RF_RARE_MS };   // 🌟 드문 반짝이: 조금 더 큰 띠, 따로 보임
      return { tier: it.rarity && it.rarity !== "common" ? "big" : "medium", icon: itemIcon(it), title: got(nameOf(it)), line: "🎁 내 주머니에 쏙!", to: "bag", snd: "glint", key: `sparkle:${it.id}`, group: "sparkle", gift: { id: it.id, name: nameOf(it) } }; }
    case "treeDrop": { const it = a.item; if (!it) return null;   // 🌲 나무를 흔들어 떨어진 것 → 내 주머니(장작은 오늘 몇 개째인지)
      const line = a.kind === "wood" ? `🪵 오늘 ${a.today ?? 1}/${a.cap ?? 8} · 🎒 배낭에서 저장고에 넣어요` : a.kind === "cone" ? `🌲 나무에서 툭! 아주 드물게 떨어져요` : "🌳 나무에서 떨어졌어요 · 🎁 내 주머니에 쏙!";
      return { tier: "medium", ...(it.rareOf ? { rare: true, ms: RF_RARE_MS } : {}), icon: itemIcon(it), title: got(nameOf(it)), line, to: "bag", snd: "glint", key: `tree:${it.id}` }; }
    case "farmGift": { const it = a.item; if (!it) return null;   // 🌱 내 손으로 거둔 밭에서 가끔 나온 꼬마 작물 → 내 주머니(오늘 몇 개째인지)
      return { tier: "medium", icon: itemIcon(it), title: got(nameOf(it)), line: `🌱 밭에서 쏙 오늘 ${a.today ?? 1}/${a.cap ?? 2}개 내 주머니로`, to: "bag", snd: "glint", key: `farm:${it.id}`, gift: { id: it.id, name: nameOf(it) } }; }
    case "greet": { const it = a.item, u = a.u; if (!it || !u) return null;   // 오늘의 첫 인사: 실제 날짜마다 한 번 갈매미가 문 앞으로 달려와 준 작은 물건
      const n = a.meet?.length || 0;   // ☀️ 아침 모임(World.morningMeet): 모인 수
      return { tier: "medium", icon: itemIcon(it), title: got(nameOf(it)), line: n > 1 ? `💛 오늘의 첫 인사 ☀️ 은행 앞에 ${n}마리가 모였어요` : `💛 ${u.name}의 오늘의 첫 인사 🎁 내 주머니로`, to: "bag", snd: "glint", key: "greet" }; }
    case "parcelUnload": { const g = a.got || []; if (!g.length) return null;   // 🎈 하늘 택배 짐(#104): 가구는 배낭, 재료는 마을 재료, 씨앗은 따로(parcelSeed)
      const f = g.find(x => x.kind === "furn") || g[0];
      return { tier: "big", icon: f.icon || "📦", title: g.length > 1 ? `하늘 택배 ${g.length}개 도착!` : got(f.name), line: g.map(x => `${x.icon} ${x.name}`).join(" · "), to: "bag", snd: "fanfare", key: `parcel:${f.id}` }; }
    case "parcelSeed": return { tier: "big", icon: a.icon || "🌱", title: `새 작물 ${a.name} 열림!`, line: "🌱 밭 가꾸기에서 고를 수 있어요", to: "bag", snd: "fanfare", key: `seed:${a.crop}` };
    case "nbLevel": { const u = a.unlock || {}; if (!a.isl) return null;   // 🕊️ 이웃 섬 우정 단계(#104): 단계마다 새 기능
      return { tier: "big", icon: a.item ? itemIcon(a.item) : u.icon || "🕊️", title: `${a.isl.name} ${a.name}!`, line: a.item ? `${u.icon} ${a.item.name} 선물 · ${FURNI_LINE}` : `${u.icon} ${u.text}`, to: "bag", snd: "fanfare", key: `nb:${a.isl.id}:${a.lv}` }; }
    case "nbSister": if (!a.isl) return null; return { tier: "medium", icon: "💞", title: `자매섬 ${a.isl.name}의 선물`, line: `🫧 꿈방울 ${a.dream}개 · 🏅 도장 1개`, to: "bag", snd: "glint", key: `nbs:${a.isl.id}` };
    case "shipDeliver": { const r = a.reward || {}; if (a.item) return { tier: "big", icon: itemIcon(a.item), title: got(a.item.name), line: `🚢 큰 무역선 수입 가구 · ${FURNI_LINE}`, to: "bag", snd: "fanfare", key: `ship:${a.item.id}` };   // ⚓ 무역선(#104)
      return { tier: "medium", icon: r.icon || "⚓", title: `무역선 보상 ${r.name || ""}`, line: "⚓ 남는 재료를 귀한 것으로 바꿨어요", to: "bag", snd: "glint", key: `shipd:${r.kind}` }; }
    case "shipRank": { const u = a.unlock || {}; return { tier: "big", icon: u.icon || "🚢", title: `${a.name} 입항!`, line: `${u.icon || ""} ${u.text || ""}`, to: "bag", snd: "fanfare", key: `shipr:${a.rank}` }; }
    case "stampBuy": { const it = a.item; if (!it) return null;   // 도장 가게: 도장으로 바꾼 한정 가구·귀한 선물
      return { tier: "big", icon: itemIcon(it), title: got(it.name), line: it.furniture ? `🏪 도장 가게 한정 가구 · ${FURNI_LINE}` : "🏪 도장 가게 귀한 선물 · 🎁 내 주머니로", to: "bag", snd: "fanfare", key: `stamp:${it.id}` }; }
    case "dreamBuy": { const it = a.item; if (!it) return null;   // 🫧 꿈 가게: 꿈방울로 바꾼 꿈 가구
      return { tier: "big", icon: itemIcon(it), title: got(it.name), line: `🫧 꿈 가게 가구 · ${FURNI_LINE}`, to: "bag", snd: "fanfare", key: `dream:${it.id}` }; }
    case "medalGift": case "donateGift": { const it = a.item; if (!it) return null;   // 수족관 금메달·기증 기념 가구
      const why = ev === "medalGift" ? `🥇 물고기 ${a.gift?.label ?? "금메달"} 기념` : `🐠 수족관 기증 ${a.gift?.label ?? ""} 기념`.replace(/\s+기념$/, " 기념");
      return { tier: "big", icon: itemIcon(it), title: got(it.name), line: `${why} · ${FURNI_LINE}`, to: "bag", snd: "fanfare", key: `${ev}:${it.id}` }; }
    case "festivalEnd": { const it = a.item; if (!it) return null;
      return { tier: "big", icon: itemIcon(it), title: got(it.name), line: `🎉 ${a.def?.name ?? "축제"} 기념 · ${FURNI_LINE}`, to: "bag", snd: "fanfare", key: `fest:${it.id}` }; }
    case "starUp": { const def = a.def; if (!def) return null;   // 큰 카드: 별 이름 + 세상에 생긴 것(간판·돛단배·여객선·아치·동상) + 새 건물
      const unlock = (a.unlock || def.unlock || []).map(id => BUILDINGS[id]?.name).filter(Boolean), change = (STAR_CHANGES[a.stars] || "").replace("{name}", world?.fame?.statue?.name ?? "갈매미");
      const line = [change || "⭐ 소문이 더 멀리 퍼졌어요", unlock.length ? `🔓 새 건물 ${unlock.join(", ")}` : ""].filter(Boolean).join(". ");
      return { tier: "big", icon: a.stars >= 5 ? "🗿" : "⭐", ...(a.stars >= 5 ? { kick: `${STAR_MOMENT.top} 🌟` } : {}), title: `★${a.stars} ${def.name}`, line, to: null, snd: "fanfare", key: `star:${a.stars}` }; }
    case "dailyDone": {
      if (a.all) return { tier: "big", icon: "💮", title: "도장 획득!", line: a.coins > 0 ? `📋 모은 도장 ${a.stamps ?? 1}개 · 금고에 🪙${a.coins}` : `📋 오늘의 부탁 모두 완료 · 모은 도장 ${a.stamps ?? 1}개`, to: "bag", snd: "fanfare", key: "dailyAll" };
      return { tier: "medium", icon: a.req?.icon || "📋", title: "오늘의 부탁 완료!", line: `${a.req?.text ?? ""}${a.left ? ` · ${a.left}개 남음` : ""}`.trim(), to: null, snd: "chime", key: `daily:${a.req?.id ?? ""}` }; }
    case "bondStage": { const u = a.u, g = a.gift, st = BOND_STAGES[a.stage]; if (!u || !st) return null;
      const title = `${josa(u.name, "과", "와")} ${st.name}!`, key = `bond:${u.unitId ?? u.name}:${a.stage}`, group = `bond:${a.stage}`;   // 같은 단계에 같은 때 닿은 갈매미들은 한 장으로(group)
      if (!g) return { tier: "medium", icon: "💝", title, line: "♥ 정이 깊어졌어요", to: null, snd: "chime", key, group, stage: a.stage };
      const furni = g.kind === "furniture";
      return { tier: furni || a.stage >= 3 ? "big" : "medium", icon: itemIcon(g.id), title: got(g.name), line: `💝 ${title} 답례 · ${furni ? `${u.name}네 ${g.where ?? "집"}에 들여놨어요` : "🎁 내 주머니로"}`, to: furni ? null : "bag", snd: furni || a.stage >= 3 ? "fanfare" : "chime", key, group, stage: a.stage, gift: { id: g.id, name: g.name, furni } }; }
    case "evolve": { const u = a.u; if (!u) return null;   // 🌟 변신(딱 한 번): 큰 카드 — 타고난 성향 공개 · 이렇게 자랐어요 · 도감 · 천직 · 성향 맞히기
      const disp = DISP_INFO[a.disp], grew = topGrowth(u.growth), bits = [], tags = [];
      if (disp) bits.push(`타고난 성향은 ${disp.icon} ${disp.name}`);
      if (grew) bits.push(GROWTH_LABEL[grew]);
      if (a.calling) tags.push("천직 ✓"); if (a.first && !a.stayed) tags.push("📖 도감에 새 모습"); if (a.guessHit) tags.push("🎯 성향을 맞혀서 도장을 받았어요");
      const line = (head, extra = []) => [[...head, ...bits].join(". "), [...tags, ...extra].join(", ")].filter(Boolean).join(". ");
      if (a.stayed) return { tier: "big", icon: "🪨", kick: "✨ 변신의 날 ✨", title: `${josa(u.name, "은", "는")} 든든한 기본 갈매미!`, line: line(["변신하지 않고 단단해졌어요. 정이 깊어졌어요"]), to: null, snd: "fanfare", key: `evolve:${u.unitId}` };
      return { tier: "big", icon: FORM_EMOJI[a.to] || "🌟", kick: "🌟 변신! 🌟", title: `${josa(u.name, "이", "가")} ${a.to} 갈매미가 됐어요!`, line: line([], [`✦ ${rarityName(u.rarity)} 등급`]), to: null, snd: "fanfare", key: `evolve:${u.unitId}` }; }
    case "giantMove": { const u = a.u; if (!u) return null;
      return { tier: "medium", icon: "🗿", title: `${josa(u.name, "이", "가")} 자이언트의 집으로!`, line: "딱 맞는 집으로 이사했어요", to: null, snd: "chime", key: `giantMove:${u.unitId}` }; }
    case "wishDone": { const u = a.u; if (!u) return null;
      return { tier: "medium", icon: "💖", title: "소원 성취!", line: a.rescue > 0 ? `${u.name}의 소원이 이루어져 금고에 🪙${a.rescue}` : `${u.name}의 소원이 이루어졌어요`, to: a.rescue > 0 ? "vault" : null, snd: a.rescue > 0 ? "coins" : "chime", key: `wish:${u.unitId ?? u.name}`, group: "wish", who: u.name, coins: Math.max(0, a.rescue || 0) }; }
    case "fussSolved": { const u = a.u; if (!u) return null;
      return { tier: "medium", icon: "💕", title: `${josa(u.name, "이", "가")} 고마워해요!`, line: a.kind === "perch" ? "바위에서 내려 줬어요" : "포근한 곳으로 옮겨 줬어요", to: null, snd: "chime", key: `fuss:${u.unitId}` }; }
    case "donate": { const f = a.fish; if (!f) return null;
      return { tier: "medium", icon: "🐠", title: `${f.name} 기증!`, line: "📖 수족관 도감에 새로 올랐어요", to: null, snd: "chime", key: `donate:${f.id}` }; }
    case "fishRecord": { if (!a.up || !(a.medal >= 2) || !a.fish) return null; const m = MEDALS[a.medal];   // 은·금메달로 오를 때만(흔한 첫 기록은 조용히)
      return { tier: "medium", icon: m?.icon || "🏅", title: `${a.fish.name} ${m?.name ?? "메달"}!`, line: a.size ? `📏 ${a.size}cm 새 기록` : "📏 새 기록", to: null, snd: "chime", key: `medal:${a.fish.id}` }; }
    // 🗝️ 메인 스토리: 조각·고칠 곳·엔딩은 큰 카드(내 갈매폰 비밀 수첩으로 쏙), 별씨·엽서는 띠
    case "storyPiece": { const p = a.piece; if (!p) return null;
      return { tier: "big", icon: p.icon, kick: p.bonus ? "🗝️ 덤 조각 발견! 🗝️" : "🗝️ 비밀 조각 발견! 🗝️", title: p.title, line: a.text || p.text, to: "bag", snd: "fanfare", key: `story:${a.id}`, story: true, ms: RF_STORY_MS }; }
    case "storyRestore": { const r = a.restore; if (!r) return null;
      return { tier: "big", icon: r.icon, kick: "🔧 고쳤어요! 🔧", title: `${r.title} 완성!`, line: r.outro, to: null, snd: "fanfare", key: `storyFix:${r.id}`, story: true, ms: RF_STORY_MS }; }
    case "storyEnd":
      return { tier: "big", icon: "💌", kick: "🌟 이야기 완결 🌟", title: "보름의 답장", line: `🏮 등불지기 도장 · 🪑 ${josa(a.item?.name ?? "보름의 흔들의자", "을", "를")} 받았어요`, to: "bag", snd: "fanfare", key: "storyEnd", story: true, ms: RF_STORY_MS };
    case "storySeed": return { tier: "medium", icon: "🌟", title: `별씨 ${a.n ?? 1}/3`, line: "🗝️ 비밀 수첩에 모아 둬요", to: "bag", snd: "glint", key: "storySeed" };
    case "storyPostcard": return { tier: "medium", icon: "📮", title: "할머니 엽서가 왔어요", line: "🗝️ 비밀 수첩 → 엽서함", to: "bag", snd: "chime", key: `postcard:${a.key ?? ""}` };
    // ⛵ 손님: 숙박비는 금고로 날아가는 +N · ③ 꿈 ✨과 반했어요는 띠 · 떠나며 두고 간 선물은 띠(내 주머니로). ①② ✓는 머리 위 ✨만(보상이 겹치지 않게)
    case "guestPay": { const n = Math.floor(a.n || 0); if (!(n > 0) || !world?.economy) return null;
      return { tier: "small", icon: "🪙", n, title: `+${n}`, line: VIEW.adv ? "손님 숙박비" : "금고에 들어온 돈", to: "vault", snd: "coins", key: "vault" }; }
    case "guestWish": { const g = a.g, x = a.wish; if (!g || !x || x.slot !== 3 || a.away || (g.wishes?.length && g.wishes.every(o => o.done))) return null;   // ③이 마지막 바람이면 곧 뜨는 반했어요 띠 하나로(같은 손님 띠 두 장 겹침 막기)
      return { tier: "medium", icon: "✨", title: `${g.name}의 꿈이 이뤄졌어요!`, line: "소문이 더 멀리 퍼져요", to: null, snd: "chime", key: `gwish:${g.gid}` }; }
    case "guestDelight": { const g = a.g; if (!g || a.away) return null;   // away: 다녀온 사이 편지에 적은 떠남(띠 없이)
      return { tier: "medium", icon: "💗", title: `${josa(g.name, "이", "가")} 반했어요!`, line: "바라는 것을 모두 들어줬어요", to: null, snd: "chime", key: `gdelight:${g.gid}` }; }
    case "guestSettle": { const u = a.u; if (!u) return null;   // 손님이 주민이 됨(중간 보상: ★3과 ★4 사이 빈자리를 채움)
      return { tier: "medium", icon: "🏠", title: `${josa(u.name, "이", "가")} 주민이 됐어요!`, line: "손님으로 왔다가 눌러살기로 했어요", to: null, snd: "chime", key: `gsettle:${u.unitId}` }; }
    case "guestMeet": { const g = a.g; if (!g || a.away) return null;   // 처음 보는 모습의 손님(도감 「만남」)
      return { tier: "medium", icon: FORM_EMOJI[a.form] || "⛵", title: `처음 보는 ${a.form} 손님!`, line: `📖 ${DEX_TEXT.newForm}`, to: null, snd: "glint", key: `gmeet:${a.form}` }; }
    case "guestLeave": { const it = a.item, g = a.g; if (!it || !g || a.away) return null;
      return { tier: "medium", icon: itemIcon(it), title: got(nameOf(it)), line: `👋 ${josa(g.name, "이", "가")} 두고 간 선물 · 🎁 내 주머니로`, to: "bag", snd: "glint", key: `gleave:${g.gid}` }; }
    case "tax": case "lodging": { const n = Math.floor(a.total || 0); if (!(n > 0) || !world?.economy) return null;   // 금고로 들어오는 돈: 작게(마을 하루에 한 번씩이라 잦지 않지만 늘 들어오는 돈)
      return { tier: "small", icon: "🪙", n, title: `+${n}`, line: VIEW.adv ? (ev === "tax" ? "세금" : "숙박비") : "금고에 들어온 돈", to: "vault", snd: "coins", key: "vault" }; }
    default: return null;
  }
}
/** 이 이벤트들은 보상 화면이 알림을 맡음(알림 줄에는 안 띄우고 지난 알림에만 남김). small(세금·숙박비)은 알림 줄 한 줄도 그대로 */
export const REWARD_EVENTS = ["greet", "storyPiece", "storyRestore", "storyEnd", "storySeed", "storyPostcard", "sparkle", "stampBuy", "medalGift", "donateGift", "festivalEnd", "starUp", "dailyDone", "bondStage", "wishDone", "fussSolved", "donate", "fishRecord", "tax", "lodging", "evolve", "giantMove", "guestPay", "guestWish", "guestDelight", "guestLeave", "guestSettle", "guestMeet", "treeDrop", "farmGift", "parcelUnload", "parcelSeed", "nbLevel", "nbSister", "shipDeliver", "shipRank"];

/** small 합치기: add(r, now) → 새로 띄울 것인지 합친 것인지. due(now) → 합치기가 끝나 날릴 것들 [{ to, n, icon, line }] */
export function makeSmallSum(win = RF_SUM_MS) {
  const open = new Map();
  return {
    open,
    add(r, now) { const k = r.to || "vault", p = open.get(k);
      if (p && now - p.t0 < win) { p.n += r.n || 0; if (r.line && !p.lines.includes(r.line)) p.lines.push(r.line); return { act: "merge", p }; }
      const q = { to: k, n: r.n || 0, icon: r.icon, lines: r.line ? [r.line] : [], t0: now }; open.set(k, q); return { act: "new", p: q }; },
    due(now) { const out = []; for (const [k, p] of open) if (now - p.t0 >= win) { open.delete(k); out.push({ to: p.to, n: p.n, icon: p.icon, line: p.lines.join(" · ") }); } return out; },
    clear() { open.clear(); },
  };
}
export const smallText = n => `+${Math.max(0, Math.round(n || 0))}`;

/** 모은 보상(같은 key ×n 또는 같은 group 여럿)을 화면에 쓸 글로: { icon, title, line }.
 *  · 같은 key만 모였으면 예전처럼 「제목 ×n」
 *  · 정 단계(group bond:N): 「5마리와 아는 사이가 됐어요!」 + 답례 물건 이름(앞 RF_LIST_MAX개, 나머지 외 n개)
 *  · 반짝이(group sparkle): 두 가지면 「도토리와 바다 유리 획득!」, 셋 넘으면 「반짝이 3개 획득!」 + 주운 것 이름
 *  · 소원(group wish): 「소원 2개 성취!」 + 누구의 소원인지와 축하금 합 */
export function rewardText(r) {
  const ms = r?.members || [], n = ms.length || 1;
  if (n < 2 || ms.every(m => m.key === ms[0].key)) return { icon: r.icon, title: r.title + (n > 1 ? ` ×${n}` : ""), line: r.line || "" };
  const names = [], icons = [];
  for (const m of ms) { if (m.gift && !names.includes(m.gift.name)) names.push(m.gift.name); if (m.icon && !icons.includes(m.icon)) icons.push(m.icon); }
  const list = names.length ? names.slice(0, RF_LIST_MAX).join(", ") + (names.length > RF_LIST_MAX ? ` 외 ${names.length - RF_LIST_MAX}개` : "") : "";
  const icon = icons[0] || r.icon;                                                // 동그라미 안에는 그림 하나(첫 것)
  if (r.group?.startsWith("bond:")) { const st = BOND_STAGES[r.stage] || BOND_STAGES[1], furni = ms.every(m => m.gift?.furni);
    return { icon: "💝", title: `${n}마리와 ${josa(st.name, "이", "가")} 됐어요!`,
      line: !names.length ? "♥ 정이 깊어졌어요" : furni ? `💝 답례로 ${josa(list, "을", "를")} 저마다 집에 들여놨어요` : `💝 답례로 ${josa(list, "을", "를")} 받았어요` }; }
  if (r.group === "sparkle") return { icon, title: n === 2 && names.length === 2 ? `${josa(names[0], "과", "와")} ${names[1]} 획득!` : `반짝이 ${n}개 획득!`, line: `🎁 ${josa(list, "이", "가")} 내 주머니에 쏙!` };   // 두 가지면 이름으로(같은 「반짝이 2개」가 되풀이되지 않게)
  if (r.group === "wish") { const who = [...new Set(ms.map(m => m.who).filter(Boolean))], coins = ms.reduce((t, m) => t + (m.coins || 0), 0);
    const wl = who.slice(0, RF_LIST_MAX).join(", ") + (who.length > RF_LIST_MAX ? ` 외 ${who.length - RF_LIST_MAX}마리` : "");
    return { icon: "💖", title: `소원 ${n}개 성취!`, line: coins > 0 ? `${wl}의 소원이 이루어져 금고에 🪙${coins}` : `${wl}의 소원이 이루어졌어요` }; }
  return { icon: r.icon, title: `${r.title} 외 ${n - 1}개`, line: r.line || "" };
}

/** 띠·카드 차례. push(r, now) · step(now, { hold }) → { show: r | null, end: r | null }
 *  같은 key나 같은 group(같은 단계)이면 기다리는 것에 합침(members). 이미 보이는 띠·카드(cur)도 아직 떠 있으면 거기에 합치고 조금 더 보임
 *  → push가 "cur"를 돌려주면 화면은 보이는 글을 rewardText로 다시 씀(5마리가 한꺼번에 아는 사이가 돼도 띠 한 장)
 *  hold = 큰 카드를 지금 띄우면 안 됨(건설 모드·방 안·편지). 띄운 것은 cur, 끝나는 때는 cur.until(큰 카드는 collect로 앞당김) */
export function makeRewardQueue({ mediumMs = RF_MEDIUM_MS, bigMs = RF_BIG_MS, bigMin = RF_BIG_MIN_MS, gap = RF_GAP_MS, maxQ = RF_MAX_Q } = {}) {
  const q = []; let cur = null, freeAt = 0;
  const api = {
    get cur() { return cur; }, get q() { return q; },
    push(r, now) {
      if (!r || r.tier === "small") return false;
      const fits = x => x && x.tier === r.tier && ((r.key && x.key === r.key) || (r.group && x.group === r.group));   // 같은 보상(×2) 또는 같은 갈래(여러 마리·여러 개)
      const join = x => { x.members.push(r); x.count = x.members.length; };
      if (fits(cur) && now != null && now < cur.until) { join(cur); cur.until = Math.max(cur.until, now + RF_MERGE_MS); return "cur"; }   // 보이는 것에 붙음
      const same = q.find(fits);
      if (same) { join(same); return true; }
      q.push({ ...r, count: 1, members: [r] });
      q.sort((a, b) => TIER_RANK[b.tier] - TIER_RANK[a.tier]);                    // 큰 카드가 먼저(같은 단계는 온 차례 — sort는 안정적)
      for (const cap = maxQ * (api.roomy || q.length > maxQ + 1 ? 2 : 1); q.length > cap;) { let i = q.map(x => x.tier).lastIndexOf("medium"); if (i < 0) i = q.length - 1; q.splice(i, 1); }   // 넘치면 맨 뒤 띠부터 버림 · 판이 닫힌 뒤 아직 다 못 꺼낸 띠(maxQ 넘게 남음)는 버리지 않음
      return true;
    },
    /** 큰 카드 받기(누름). 너무 빨리 누르면(bigMin 전) 무시(force면 언제나) */
    collect(now, force = false) { if (!cur || cur.tier !== "big" || (!force && now - cur.t0 < bigMin)) return false; cur.until = now; return true; },   // force: 건설 모드·방에 들어가면 보이던 카드는 바로 받음
    /** 띠 닫기(누름): 보이는 띠를 바로 끝냄. 큰 카드는 collect로 */
    dismiss(now) { if (!cur || cur.tier === "big") return false; cur.until = now; return true; },
    /** 알림 미루기(overlayGate.js): 읽는 판이 열려 있는 동안 roomy = 띠를 더 많이 기다리게(넘쳐 버리는 일이 없게) */
    roomy: false,
    /** 판이 열릴 때 보이던 띠를 대기열 맨 앞으로 되돌림(닫힌 뒤 다시). 돌려주는 값 = 되돌린 띠(화면은 숨김) 또는 null */
    requeue() { if (!cur || cur.tier === "big") return null; const r = cur; cur = null; q.unshift(r); return r; },
    /** quiet = 읽는 판이 열려 있음: 큰 카드와 방금 누른 것의 띠(now)만 꺼냄. hold = 건설 모드·방 안 등: 큰 카드는 기다림 */
    step(now, { hold = false, quiet = false } = {}) {
      let end = null;
      if (cur && now >= cur.until) { end = cur; cur = null; freeAt = now + gap + (end.tier === "big" ? 380 : 0); }   // 큰 카드는 날아가는 동안 조금 더 비움
      if (!cur && now >= freeAt && q.length) {
        const ok = x => (x.tier === "big" ? !hold : !quiet || !!x.now);
        const i = q.findIndex(ok);                                                 // 건설 모드 등에선 큰 카드를 건너뛰고 띠만 · 판이 열려 있으면 띠를 건너뛰고 큰 카드만
        if (i >= 0) { cur = q.splice(i, 1)[0]; cur.t0 = now; cur.until = now + (cur.ms || (cur.tier === "big" ? bigMs : mediumMs)); return { show: cur, end }; }   // ms: 읽을 글이 긴 카드(이야기)는 더 오래
      }
      return { show: null, end };
    },
    clear() { q.length = 0; cur = null; freeAt = 0; },
  };
  return api;
}

/** 색종이 조각 자리(결정적: 같은 seed면 같은 모양 — 화면은 이것을 CSS 변수로). n개 { dx, dy, rot, delay, hue } (px·deg·ms) */
export function confetti(n = 24, seed = 1, spread = 220) {
  let s = seed >>> 0 || 1; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: n }, (_, i) => { const ang = (i / n) * Math.PI * 2 + r() * 0.5, d = spread * (0.55 + r() * 0.45);
    return { dx: Math.round(Math.cos(ang) * d), dy: Math.round(Math.sin(ang) * d * 0.8 - spread * 0.15), rot: Math.round(r() * 720 - 360), delay: Math.round(r() * 120), hue: [42, 8, 330, 200, 140, 270][i % 6] }; });
}
