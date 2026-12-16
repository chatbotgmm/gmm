// 섬 전체 상태: 격자, 해안 모듈, 자원(나무·광석·씨앗·낚시 자리), 건물, 유닛.
// 그림과 입력은 모르고, 바뀐 일을 이벤트(on/emit)로 알린다. 뷰가 이벤트와 매 프레임 상태를 읽어 그린다.
import * as MSG from "./messages.js";
import { BUILDINGS, MODULES, UNITS, RARITY, JOBS, FISH, ITEMS, PRICES, FURNITURE, CLOTHES, BUILD_SPEED } from "../data/catalog.js";
import { WATER_Y, SEA_LEVEL, MAX_STEP } from "../config.js";
import * as J from "./jobs.js";
import * as GR from "./granary.js";
import { createBuildingData, createUnitAIState, UnitState } from "../data/types.js";
import { Grid } from "./Grid.js";
import { ChunkGrid } from "./chunkGrid.js";
import { CompLabels, FrozenComps } from "./chunkComps.js";
import * as SD from "./saveDelta.js";
import { generateIsland, generateWildIsland } from "./islandGen.js";
import { checkPlacement, footprint } from "./placement.js";
import { smallDef } from "./sizedDef.js";
import * as FSZ from "./fountainSize.js";
import { terrainHeight } from "./terrain.js";
import { nearestWalkable, findPath } from "./pathfinding.js";
import { Crowd, CROWD, bodyR } from "../units/crowd.js";
import { updateUnit, exitBuilding, enterBuilding, setIdle, emote, uncommit, interactNear, startSwimHere } from "../units/unitBrain.js";
import { isNocturnal, nightOwl } from "../units/chrono.js";
import * as EV from "./evolve.js";
import { pickName, validName, tidyName, NAME_RE, BANNED_NAMES } from "../data/gullNames.js";
import { initMind, befriend, FRIEND_STAGES, friendStage, affinity, friendsToNames, friendsFromNames, friendsToIds, friendsFromIds } from "../units/mind.js";
import { seededRandom, josa } from "../util.js";
import * as E from "./economy.js";
import * as S from "./season.js";
import { WISHES, WISH_BY_ID, WISH_REWARD, WISH_RESCUE } from "./wishes.js";
import { dreamWishId } from "./dreams.js";
import * as DS from "./dreamShop.js";
import { RANK_REWARD, rankNeed } from "./rank.js";
import * as FA from "./fame.js";
import * as GU from "./guests.js";
import * as BT from "./boats.js";
import { stepGuest, guestBody } from "../units/guestBrain.js";
import { SETTLE_TEXT } from "../data/guests.js";
import * as F from "./furniture.js";
import * as RD from "./roads.js";
import * as PW from "./power.js";
import { sizeNoise, fishSize, donatable, giftsEarned, DONATE_GIFTS, donatedFromSave, recordsFromSave } from "./aquarium.js";
import { fishMedal, grantMedalGifts, medalGiftsFromSave } from "./medals.js";
import { newsFor, addNews, newsFromSave, awayHours, awayCasts, newsDay, awayBuildCycles, awayDuesDays, awayGiftCount } from "./news.js";
import { SKY_EVENTS, skySeed, RAINBOW_CHANCE, METEOR_CHECK_SECS, METEOR_CHANCE, STAR_CHECK_SECS, STAR_CHANCE, STAR_MAX, STAR_ITEM, SKY_LOOK_CHANCE, skySeenFromSave } from "./skywatch.js";
import * as MM from "./morningMeet.js";
import { FESTIVAL_RANK, FESTIVAL_SECS, FESTIVAL_CHEER_SECS, festivalOf, festivalGift, festivalPlaza, festiveCount, festivalFromSave, festivalsFromSave } from "./festival.js";
import { paintableUnder, matchGround } from "./groundMatch.js";
import { rollDaily, dailyNote, dailyAllDone, dailyFromSave, stampBoughtFromSave, STAMP_SHOP, STAMP_GIFTS, stampCost, hashText, STAMP_COINS, DAILY_COUNT, DAILY_GROUP, DAILY_POOL } from "./daily.js";
import { BOND_MAX, BOND_STAGES, bondStage, bondReached, GIFT_CAT_NAME, giftDef, giftReaction, learnTaste, tasteFromSave, fadeBond, careBond, missesYou, FADE_CHECK_MS, MISS_SAY_MS, MISS_SAYS, PET_BOND, PET_FUN, PET_COOL_MS, petBondsLeft, petCoolLeft, thanksFor, keepFromSave } from "./bond.js";
import { STASH_CUT, stashDef, stashPrice, stashFurniture, stashSellable, stashFromSave, stashAdd } from "./belongings.js";
import * as BK from "./bank.js";
import { undoBlock } from "./buildUndo.js";
import * as RL from "./relocate.js";
import * as MON from "./monetary.js";
import * as RT from "./rate.js";
import * as PJ from "./projects.js";
import * as FEAST from "./feast.js";
const YOUNG_GULLS = 5;                                                           // 🚩·🎪 갈매미가 이보다 적은 새 섬은 남는 돈 쓰기 멈춤선에 처음 돈(VAULT_START)을 더함(World.rewardFloor)
import * as P from "./population.js";
import * as HM from "./homes.js";
import * as CK from "./cooking.js";
import * as FM from "./farming.js";
import * as CU from "./customize.js";
import * as CLIM from "./climate.js";
import * as CLO from "./clothes.js";
import * as HL from "./health.js";
import * as CF from "./cafe.js";
import * as CT from "./counter.js";
import * as DU from "./duty.js";
import * as SH from "./shift.js";
const SH_HOUSE_ICON = { house: "🏠", cottage: "🏡", manor: "🏘️", giantHouse: "🏛️" };   // 📮 편지 칸 집 그림
import * as ST from "./story.js";
import * as NL from "./nightLight.js";
import * as TK from "./talk.js";
import * as TS from "./treeShake.js";
import * as FH from "./farmHand.js";
import * as LV from "./leaving.js";
import { STORY_PIECES, STORY_CHAPTERS, STORY_CHAIR, STORY_WAVE_SECS } from "../data/story.js";
import { SPARKLE_EVERY, SPARKLE_FIRST, SPARKLE_PICK_R, SPARKLE_WHERE, SPARKLE_FIRST_WHERE, sparkleNextWhere, sparkleSeed, sparkleCells, sparkleCellFree, rollSparkles, sparklesFromSave, sparkleRoom, sparkleLife, sparkleDusk, sparkleKinds, rareSparkleOf } from "./sparkles.js";
import { AGD, AG_EVENTS, agentOnEvent, agentStep } from "../agents/agentDirector.js";
import { AGR } from "../agents/residentAgent.js";
import { LEGACY_UNITS } from "../data/catalog.js";
import { WORK_DROP, furniUse } from "../units/unitBrain.js";
import { KR } from "./kiruk.js";
import { roadWant } from "./roadAsk.js";
import * as SKYP from "./skyPost.js";
import * as NB from "./neighbors.js";
import * as WXD from "./weatherDesk.js";
import * as TSHIP from "./tradeShip.js";
import * as CH from "../units/chrono.js";
import * as HR from "./hours.js";

/**
 * 새 넓은 섬에 공식은행을 놓음(예전 저장을 불러올 땐 쓰지 않음). 난수를 쓰지 않아 같은 섬 → 같은 자리.
 * 1) 지도 한가운데(예전 자리)에 놓이면 그대로(이미 은행이 있던 섬은 하나도 안 바뀜).
 * 2) 아니면 가운데에서 가까운 순(거리², z, x)으로 반지름 R칸 안에서: 바닥이 높이 0으로 평평하고, 문으로 걸어 들어가며,
 *    은행이 서도 섬의 다른 땅(고지대 비탈 포함)으로 가는 길이 끊기지 않는 자리.
 * 3) 그래도 없으면 같은 순서로 자리를 골라 은행 칸·문 앞 칸의 땅을 높이 0으로 고른 뒤 같은 조건을 봄(안 되면 되돌림).
 * @returns 놓은 은행 건물(끝내 못 놓으면 null)
 */
/** 예전 저장 갈매미에게 새 이름을 주지 않고 모습 이름을 그대로 둘지(사용자가 고를 거리) */
export const KEEP_OLD_NAMES = false;
/** 들어서 내려놓은 자리가 그 갈매미 카운터에 더하는 값(60초에 한 번, 플레이어 몫 하루 상한 6) */
export const DROP_GROWTH = 2;
/** 나무 베기·돌 캐기 한 번의 먹보 카운터(×0.4 직업 일): 나무꾼·광부 0.5, 거드는 갈매미 0.2(모두가 거드는 일이라 누구에게나 쌓이지 않게) */
const bigWork = u => u?.job === "lumberjack" || u?.job === "miner" ? 0.5 : 0.2;
/** 밤에 따뜻함이 쌓이는 불빛 거리(칸) */
const NEAR_LIGHT = 3;
/** 내려놓은 자리가 '조용한 곳'인 거리(칸): 갈매미·건물이 이만큼 안에 없음 */
const QUIET_R = 8;
/** 변신 연출 길이(초): 빙글 → 흰 빛이 커짐 → 가장 밝을 때(절반) 모습이 바뀜 → 반짝 */
export const EVO_FX_SECS = 2.2;

export function placeTownBank(w, R = 16) {
  const def = BUILDINGS.bank, g = w.grid, B = g.box, mid = { x: (B.x0 + B.x1) / 2, z: (B.z0 + B.z1) / 2 }, ax0 = mid.x - Math.floor(def.footprint.w / 2), az0 = mid.z - Math.floor(def.footprint.d / 2);
  const first = w.placeBuilding("bank", ax0, az0, 0, null, 1e9); if (first.ok) return first.building;
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const reach = (sx, sz) => {                                                     // 걸어서 닿는 칸(4방향, grid.canStep)
    const seen = new Set([g.index(sx, sz)]), st = [[sx, sz]];                     // 칸 번호 모음(넓은 섬의 칸 번호는 시작 섬 상자 밖까지 이어짐)
    while (st.length) { const [x, z] = st.pop(); for (const [dx, dz] of N4) { const nx = x + dx, nz = z + dz;
      if (!g.inBounds(nx, nz) || seen.has(g.index(nx, nz)) || !g.canStep(x, z, nx, nz)) continue; seen.add(g.index(nx, nz)); st.push([nx, nz]); } }
    return seen;
  };
  const anchors = []; for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dz * dz <= R * R) anchors.push([dx, dz]);
  anchors.sort((a, b) => (a[0] * a[0] + a[1] * a[1]) - (b[0] * b[0] + b[1] * b[1]) || a[1] - b[1] || a[0] - b[0]);
  const start = anchors.map(([dx, dz]) => [mid.x + dx, mid.z + dz]).find(([x, z]) => !g.get(x, z)?.occupiedId && g.get(x, z)?.elevation === 0 && g.isWalkable(x, z));
  if (!start) return null;
  const base = reach(start[0], start[1]);                                          // 가운데 평지에서 걸어 닿는 섬 땅
  const fits = (ax, az) => {
    const fp = footprint(def, ax, az, 0);
    if (!fp.cells.every(([x, z]) => g.get(x, z)?.elevation === 0)) return false;
    if (!checkPlacement(g, def, ax, az, 0, w.units).ok) return false;
    const tmp = "__bankSpot"; g.occupants.set(tmp, { kind: "building", walkable: false, surface: 0 }); for (const [x, z] of fp.cells) g.get(x, z).occupiedId = tmp;
    const after = reach(fp.door.x, fp.door.z);
    for (const [x, z] of fp.cells) g.get(x, z).occupiedId = null; g.occupants.delete(tmp);
    const inFp = new Set(fp.cells.map(([x, z]) => g.index(x, z)));
    for (const i of base) if (!after.has(i) && !inFp.has(i)) return false;   // 은행 때문에 못 가게 되는 땅이 없어야 함
    return true;
  };
  const put = (ax, az) => w.placeBuilding("bank", ax, az, 0, null, 1e9).building;
  for (const [dx, dz] of anchors) if (fits(ax0 + dx, az0 + dz)) return put(ax0 + dx, az0 + dz);
  for (const [dx, dz] of anchors) {                                                // 땅 고르기
    const ax = ax0 + dx, az = az0 + dz, fp = footprint(def, ax, az, 0), cells = [...fp.cells, [fp.door.x, fp.door.z]];
    if (!cells.every(([x, z]) => g.inBounds(x, z) && !g.isWater(x, z) && !g.get(x, z).occupiedId && !g.doorOwner(x, z))) continue;
    const undo = cells.map(([x, z]) => [x, z, g.get(x, z).elevation]);
    for (const [x, z] of cells) g.get(x, z).elevation = 0;
    if (fits(ax, az)) { for (const [x, z] of cells) g.markDirty(x, z); g.version++; return put(ax, az); }
    for (const [x, z, e] of undo) g.get(x, z).elevation = e;
  }
  return null;
}

/** 이야기(story.js)가 듣는 월드 알림: 반짝이 줍기 · 하트 단계 · 쓰다듬기 · 기증 · 축제 끝 · 첫눈 · 무지개·유성우 */
/** ★1부터 주민 대신 손님이 바라는 건물 소원(첫 시장·밭은 주민에게 남김: 처음 15분의 「소원 → 축하금」 고리) */
export const BREAD_PRICE = 1, BREAD_FULL = 8;   // 베이커리 빵 한 조각(🪙 → 금고) · 배부름(끼니 한 번의 일부)
export const GUEST_TAKES = new Set(["dock", "stairs", "storehouse", "cafe", "lamp", "bench", "power"]);
const STORY_EVENTS = new Set(["sparkle", "bondStage", "pet", "donate", "festivalEnd", "firstSnow", "sky"]);
export const SPEED_BOOST = 1.6;        // 섬은 마을보다 넓어서 걷기·달리기를 이만큼 빠르게(애니메이션도 같은 배율로 빨라짐)
const START_WOOD = 6, START_STONE = 6;
// 소원 다시 알림 말풍선(💭 아이콘): 소원이 생기고 WISH_NAG_AFTER초가 지난 뒤, 마을 전체에서 하루(마을 하루 600초)에 WISH_NAG_DAY번 · 사이 WISH_NAG_GAP초.
// 예전엔 소원마다 20초마다 떠서 마을 열흘에 294번 → 소원 앱·알림 줄이 이미 알려 주니 가끔 떠올리게만
export const WISH_NAG_AFTER = 60, WISH_NAG_DAY = 2, WISH_NAG_GAP = 120, WISH_NAG_DAY_SECS = 600;

const clampIn = (v, a, b) => Math.min(b, Math.max(a, v));

/** 계단 디딤판: 단 수는 높이 0.12 m에 한 단(3~12단), t(0 입구 → 1 위쪽)에서 밟는 높이. 그림(views.js)과 같은 식. */
/** 갈매미 차례(unitId 번호 순): 떠남 판정처럼 난수 없이 늘 같은 차례로 돌 때 */
const byUnitId = (a, b) => String(a.unitId).localeCompare(String(b.unitId), "en", { numeric: true });
export const stairCount = r => Math.max(3, Math.min(12, Math.round((r.h1 - r.h0) / 0.12)));
export const stairStep = (r, t) => { const n = stairCount(r), i = Math.min(n - 1, Math.max(0, Math.floor(t * n))); return r.h0 + (r.h1 - r.h0) * (i + 1) / n; };

export class World {
  constructor(grid, modules, rnd = Math.random, extra = {}) {
    this.grid = grid; this.modules = modules; this.rnd = rnd; this.time = 0;
    this.buildings = new Map(); this.powerRev = 0; this.units = []; this.nextId = 1; this.listeners = {}; this.timers = [];
    // 자원: 나무·돌·철(자재), 음식(물고기·작물), 동전(돈). collection: 도감(종류별로 잡은 수, 마을 기록)
    // items: 내 가방(플레이어 몫: 가구 + 선물거리 = 주운 반짝이·도장 선물·답례 물건). 갈매미가 잡은 것은 각자 u.stash(belongings.js)
    // treasures: 예전 저장에 남은 보물 물고기 칸(새로 들어오는 것 없음. 예전 저장은 불러올 때 갈매미들에게 나눔 → migrateOwnership)
    this.res = { wood: START_WOOD, stone: START_STONE, iron: 0, food: 10, coins: 0, fish: 0, eaten: 0 };
    this.treasures = {}; this.collection = {}; this.items = {};
    this.bank = BK.newBank();                            // 공식은행: 찍은 돈 · 돌아온 돈 · 금고(플레이어 돈) · 세금·설계비·품삯·대출 누계(bank.js)
    this.instantBuild = false;                         // true면 건물을 놓자마자 완공(갈매미 공사 없음)
    this.heightStep = 0.5;                                // 올리기·내리기 한 번에 바뀌는 높이(m). 걸어 오르는 한 단(MAX_STEP)은 0.25
    this.animateShape = false; this.shaping = new Map(); // 높이 바꾸기를 스르르(화면에서만 켬)
    this.spots = (extra.spots || []).map(s => ({ ...s, claimed: null }));
    this.zones = extra.zones || [];
    this.plots = (extra.plots || []).map(p => ({ x: p.x, z: p.z, stage: p.stage || "empty", t: p.t || 0, grow: p.grow || 40, claimed: null, moisture: p.moisture ?? 1, ...(FH.CROPS[p.crop] ? { crop: p.crop, cropN: Math.max(1, Math.floor(p.cropN) || FH.cropPlan(p.crop).n) } : {}) }));   // crop·cropN: 플레이어가 심은 작물과 거둘 양(farmHand.js, 없으면 농부가 심은 칸) · moisture: 밭 촉촉함 0~1(farming.js, 예전 저장은 다 젖은 것으로)
    this.stall = extra.stall || null;
    this.trees = []; this.ores = []; this.seeds = []; this.seedId = 1;
    // 계절(화면이 기기 날짜로 정해 줌, 없으면 효과 없음)·날씨(따로 굴리는 난수라 다른 일의 순서를 바꾸지 않음)
    this.season = null; this.wrnd = seededRandom(((extra.seed ?? 7) * 7919 + 13) >>> 0);
    this.weather = extra.weather?.kind ? { ...extra.weather } : { kind: "clear", t: 150 };
    // 소원: { id, unitId, base, age } 최대 2개 · 이룬 수
    // 갈매미 성장·변신(evolve.js): 다음 갈매미 번호(u1~u9는 옛 저장 몫) · 지금까지 부른 수(성향 덱 차례) · 도감(본 모습) · 마지막으로 변신을 판정한 날(불러온 직후 날이 바뀐 것처럼 판정하지 않게 저장)
    this.nextGullNo = Math.max(10, extra.nextGullNo | 0); this.gullsMade = Math.max(0, extra.gullsMade | 0);
    this.formsSeen = new Set((Array.isArray(extra.formsSeen) ? extra.formsSeen : []).filter(f => UNITS.some(d => d.name === f)));
    this.evoDay = Number.isFinite(extra.evoDay) ? extra.evoDay : null; this.evoPending = (Array.isArray(extra.evoPending) ? extra.evoPending : []).filter(id => typeof id === "string"); this.renamed = null;   // 오늘 변신 차례(판정은 하루 한 번이라 저장해 둠 · 불러온 뒤 마을에 있고 아직 변신 안 한 갈매미만 남김: fromJSON)
    this.wishes = (extra.wishes || []).map(x => ({ ...x })); this.wishT = 45; this.wishDone = extra.wishDone || 0; this.wishClock = 0;
    // 시세: 상인이 사는 원자재 값·음식 값(5초마다 다시 셈) · 지난 값(20초마다 하나, 48개)
    this.prices = { ...E.MARKET_BUY, food: E.FOOD_PRICE }; this.priceHist = extra.priceHist || []; this.priceClock = 0; this.histClock = 0;
    this.snow = extra.snow || 0;                                                  // 쌓인 눈(0~1): 겨울에 눈이 오면 늘고 봄·비에 녹음
    // ⭐ 별(fame.js): 평판·별·기억한 조건(예전 저장엔 없음 → 등급에서 옮김) · rank = 예전 등급 번호 = min(3, 별)(해금·물가·축제가 읽음, 오르기만 함)
    this.fame = FA.fameFromSave(extra.fame, { rank: extra.rank || 0, festivals: extra.festivals });
    this.rank = Math.max(extra.rank || 0, FA.rankOfStars(this.fame.stars)); this.rankClock = 0;
    // ⛵ 손님(guests.js · boats.js): 머무는 손님(units와 따로) · 배 시계(main.js가 기기 날짜·시각을 넣어 줌, 없으면 배가 안 옴 → 시험은 직접 넣음) · 안내 중이면 첫 배를 미룸 ·
    //   화질 낮음이면 배 연출 없이 바로 닿음 · 손님 상한(화질) · 들어오는 배 연출 { slot, t } · 지난번 본 배 열쇠(불러온 뒤 처음이면 undefined → 지나간 배는 기다리는 손님으로) · 부두 자리 기억
    this.guests = GU.guestsFromSave(extra.guests); this.boatClock = null; this.boatHold = false; this.boatSkip = false; this.maxGuests = BT.MAX_GUESTS;
    this.boat = null; this.boatPrev = undefined; this.harborAt = null; this.guestClock = 0;
    this.granary = extra.granary || 0;                                            // 저장고에 쌓인 음식
    this.granaryStab = GR.stabFromSave(extra.granaryStab);                        // 저장고 물가 안정 세기 0 끄기 · 1 보통 · 2 강하게(예전 저장엔 없음 → 보통, granary.js)
    this.foodIdx0 = null;                                                         // 저장고가 풀기 전 음식 값 지수(물가 P 곱하기 전, updatePrices가 5초마다 셈. 저장 안 함)
    this.granaryLog = GR.granaryLogFromSave(extra.granaryLog);                    // 저장고 오늘 기록 { day, stock 맡긴 개수, buy 사 먹은 수, free 나눠 받은 수 } — 날이 바뀌면 0부터(granary.js)
    // 소식지: 기억할 만한 일 { day, t, icon, text, weight } · 마지막으로 알린 계절 · 저장한 실제 시각(밖에서 넣어 줌, 다녀온 사이 편지용)
    this.msgs = MSG.boxFromSave(extra.msgs);
    this.agents = AGD.agentsFromSave(extra.agents);                                // 🧠 주민 에이전트(agents/): 세율 · 마을 게시판 · 오늘 퍼진 소문 · 항의. 갈매미 기억은 fromJSON 끝에서
    this.kiruk = KR.kirukFromSave(extra.kiruk);                                    // 📸 끼룩 사진 글과 프로필(world/kiruk.js): 사진은 쪽지만 저장, 그림은 화면이 다시 찍음                                       // 💬 메시지·📞 통화 기록(개편 R2, world/messages.js): 화면이 받아 적기만 함 — 마을 규칙과 난수는 안 씀. 예전 저장엔 없음 → 빈 상자
    this.newsLog = newsFromSave(extra.newsLog); this.newsSeason = extra.newsSeason ?? null; this.savedAt = Number.isFinite(extra.savedAt) ? extra.savedAt : null;
    // 수족관: 기증한 물고기 종류 { id: true } · 종류별 가장 큰 크기(cm) · 받은 기증 기념 선물 수(예전 저장엔 없음 → 처음부터)
    this.donated = donatedFromSave(extra.donated); this.fishRecord = recordsFromSave(extra.fishRecord); this.donateGifts = Math.max(0, Math.min(DONATE_GIFTS.length, extra.donateGifts | 0));
    this.medalGifts = medalGiftsFromSave(extra.medalGifts);                       // 받은 금메달 기념 가구 수(메달은 fishRecord에서 셈 — medals.js)
    this.beachSeen = Object.fromEntries(Object.keys(extra.beachSeen && typeof extra.beachSeen === "object" ? extra.beachSeen : {}).map(k => [k, 1]));   // 바닷가에서 주워 본 물건 { id: 1 }(예전 저장엔 없음 → 처음부터: 한 번씩 다시 "처음" 알림)
    this.keep = keepFromSave(extra.keep);                                         // 간직하기: { 물건·보물 id: true } → 상인이 팔지 않음(예전 저장엔 없음)
    // 드문 하늘: 지금 떠 있는 것 { kind, t 남은 초 }(저장하지 않음 → 불러오면 끝난 것으로) · 본 횟수 · 첫눈을 본 겨울(해, 화면이 winterYear를 넣어 줌)
    this.sky = null; this.skySeen = skySeenFromSave(extra.skySeen); this.firstSnowYear = extra.firstSnowYear ?? null; this.winterYear = null;
    this.skyRnd = seededRandom(skySeed(extra.seed ?? 7, extra.time)); this.skyClock = 0; this.starClock = 0;   // 하늘만 쓰는 난수(다른 일의 순서를 바꾸지 않음. 불러올 때마다 같은 순서로 되풀이되지 않게 마을 시간을 섞음)
    // 계절 축제의 날: 이번 축제 열쇠 "해-계절"(화면이 기기 날짜로 넣어 줌, 저장 안 함) · 열리는 중인 축제 { id, t 남은 초, x, z 광장, who 함께한 갈매미 id } · 지난 축제 도장 { 열쇠: true }
    this.festKey = null; this.festival = festivalFromSave(extra.festival); this.festivals = festivalsFromSave(extra.festivals); this.festClock = 0;
    // 오늘의 부탁: 그날의 부탁 { key 실제 날짜, reqs, stamped }(화면이 setDay로 날짜를 넣어 줄 때 고름. 그 전엔 null) · 모은 도장 · 도장 가게에서 산 것 { id: 개수 }
    this.daily = null; this.stamps = Math.max(0, extra.stamps | 0); this.stampBought = stampBoughtFromSave(extra.stampBought);
    // 🫧 꿈방울 지갑(dreamShop.js, #47): 가진 꿈방울(예전 저장엔 없음 → 0, 이상한 값도 0) · 꿈 가게에서 산 것 { id: 개수 } · 꿈으로 손님 배를 부른 실제 날짜 열쇠
    this.skyp = SKYP.skyFromSave(extra.parcel); this.nb = NB.nbFromSave(extra.nb); this.wxd = WXD.wxFromSave(extra.wx); this.ship = TSHIP.shipFromSave(extra.ship);   // ☁️ 날씨 부탁(기상 관측소) · ⚓ 무역선(무역 항구)   // 🎈 하늘 택배(비행선 승강장) · 🕊️ 이웃 섬(외교대사관) — 건물이 열어 주는 새 기능(#104)
    this.dreamPurse = DS.purseFromSave(extra.dreamPurse); this.dreamBought = DS.dreamBoughtFromSave(extra.dreamBought); this.dreamBoat = DS.boatDayFromSave(extra.dreamBoat);
    // 🙋 옆에서 거들기(world/shift.js): 지금 판(저장 안 함 — 닫히면 그냥 끝) · 마지막 판 결과(저장 안 함, 결과 카드용) · 하루 상한 장부(저장, 예전 저장엔 없음 → 빈 장부)
    //  helper: 플레이어 표시 객체(careIn이 돌려줌). 이름·unitId가 갈매미와 겹치지 않게 — 기존 doctorIn·baristaIn은 그대로 두고 careIn만 이것을 씀
    this.shift = null; this.shiftResult = null; this.shiftBook = SH.bookFromSave(extra.shiftBook); this.helper = { unitId: "@me", name: "나", isPlayer: true };
    this.farmHand = null; this.farmBook = FH.farmBookFromSave(extra.farmBook);   // 🌱 밭 가꾸기(farmHand.js): 지금 가꾸는 밭 { bId }(저장 안 함) · 하루 장부 { day, n, gifts }(저장)
    //  shiftHeld: 손님마다 붙잡아 둔 초(저장 안 함). 판 바깥에 두어 「한 판 더」를 이어 해도 손님마다 SHIFT_HOLD_MAX초까지만 — 그 건물을 나가면 지움
    this.shiftHeld = {};
    // 오늘의 첫 인사(greetToday): 마지막으로 인사받은 실제 날짜 열쇠(예전 저장엔 없음 → 다음 접속에 인사) · 다녀온 사이 문 앞에서 기다리는 갈매미 id(저장 안 함)
    this.greetDay = typeof extra.greetDay === "string" ? extra.greetDay : null; this.doorGull = null; this.doorSay = null; this.meet = null;   // meet: ☀️ 아침 모임(저장 안 함, 90초)
    // ✨ 반짝이(sparkles.js): 지도에 있는 것 [{ id, k 물건 id, x, z, t 남은 초 }] · 다음 회차까지 쌓는 시계(SPARKLE_EVERY) · 다음 회차가 먼저 찾을 곳(바닷가·마을 번갈아) ·
    //  이야기 차례 시계(STORY_WAVE_SECS — 반짝이 회차와 따로, 예전 200초 그대로) · 반짝이만 쓰는 난수(다른 일의 순서를 바꾸지 않음)
    this.sparkles = []; this.sparkId = 1; this.sparkClock = SPARKLE_EVERY - SPARKLE_FIRST; this.sparkNext = SPARKLE_FIRST_WHERE; this.waveClock = STORY_WAVE_SECS - SPARKLE_FIRST;
    this.showNumbers = false;                                                     // 건설 모드인지(화면이 넣어 줌): 그때만 갈매미 말풍선에 "나무+2"·"🪙+12" 같은 숫자를 보임. 저장 안 함
    this.sparkRnd = seededRandom(sparkleSeed(extra.seed ?? 7, extra.time));
    // 🌲 나무 흔들기(treeShake.js): 기록 { day, wood 그날 주운 장작, gave 그날 저장고에 넣은 장작 }(예전 저장엔 없음 → 0) · 나무마다 마지막으로 떨군 실제 시각(초, 저장 안 함) · 흔들기만 쓰는 난수(처음 흔들 때 만듦)
    this.shake = TS.shakeFromSave(extra.shake); { const tt = TK.talkTodayFromSave(extra.talkToday); if (tt) this.talkToday = tt; } this.shakeAt = new Map(); this.shakeRnd = null;
    // 🗝️ 메인 스토리(story.js): 기록(예전 저장엔 없음 → 0장부터) · 1초 시계 · 이야기 모임(엔딩 연출·노을 모임 { id, x, z, lx, lz, t }, 저장 안 함) · storyOff: 이야기를 끔(시험 비교용)
    this.story = ST.storyFromSave(extra.story); this.storyClock = 0; this.storyBlinkClock = 0; this.gather = null; this.gatherSeq = 0; this.storyOff = false; this.storyLitAt = -1;
    // 섬 꾸미기(customize.js): 놓은 덤불·꽃과 치운 소품 자리(불러오기는 fromJSON이 건물을 다시 놓은 뒤 채움) · 플레이어가 판 물 칸 · 되돌리기 표(저장 안 함)
    this.decor = CU.newDecor(); this.dug = CU.dugFromSave(extra.dug); this.undo = new Map(); this.undoSeq = 0;
    // 기온(climate.js): 지금 바깥 공기 °C(update마다 셈, 저장 안 함) · 기기 시각(화면이 넣어 주면 하루 변화를 시각으로, 없으면 낮밤만)
    this.air = CLIM.NEUTRAL_AIR; this.hour = null; this.clock = null;           // clock: 화면 시계(daylight.time, Date) — 숙박비 하룻밤 키(BK.stayKey). 없으면 기기 시계
    // 병(health.js): 병만 쓰는 난수(다른 일의 순서를 바꾸지 않음, 저장 안 함) · 30초 굴림 시계 · 기록 { sick: 마을에서 걸린 병 수 }
    this.hrnd = seededRandom(((extra.seed ?? 7) * 104729 + 31 + Math.floor(extra.time || 0)) >>> 0); this.healthClock = 0;
    this.healthStats = { sick: Math.max(0, extra.healthStats?.sick | 0) };
    // 🧳 떠나는 갈매미(leaving.js): 떠난 기록 { id, name, form, day, why, detail }(예전 저장엔 없음 → 빈 목록, 불러온 갈매미는 하루 쉼) · 부두로 걸어가는 작별 갈매미(저장 안 함, 손님 머리로 걸음) · 판정 시계
    this.leftLog = LV.leftLogFromSave(extra.leftLog); this.leavers = []; this.leaveClock = 0; this.leftDay = 0; this.leftToday = 0;
    for (const m of modules) {
      const def = MODULES[m.defId];
      grid.occupy(m.cells, m.id, { kind: "module", walkable: def.walkable, surface: def.surface ?? 0 });
      this.trackModule(m);
    }
  }
  /** empty: 갈매미 없이 시작. wild: 넓은 섬(자연만 + 가운데 공식은행 + 다 지은 작은 집 한 채, 갈매미 없음 → 첫 갈매미는 📞 전화의 🥚 새 갈매미 부르기로. 게임 화면).
   *  firstGull: 넓은 섬에 기본 갈매미를 미리 불러 둠(시험 받침 · 소환이 아니라 addUnitByName이라 직업은 모습 표대로 건축가. 플레이어가 부르는 첫 갈매미는 목수, population.js). 시험은 기본값(예전 섬, 8마리 모두). */
  static create(seed = 7, rnd = Math.random, { empty = false, wild = false, firstGull = false } = {}) {
    const g = wild ? generateWildIsland(seed) : generateIsland(seed), grid = wild ? ChunkGrid.fromStart(seed, g.grid) : g.grid;   // 넓은 섬 = 끝없는 시뮬 격자(시작 섬 192칸은 고정 청크), 옛 64칸 섬은 그대로 Grid
    const w = new World(grid, g.modules, rnd, g);
    w.seed = seed; w.wild = wild; w.sparkRnd = seededRandom(sparkleSeed(seed, 0));   // 반짝이 난수는 섬 씨앗으로(생성 결과 g에는 seed가 없음)
    w.hrnd = seededRandom((seed * 104729 + 31) >>> 0);                            // 병 난수도 섬 씨앗으로
    if (wild) {
      Object.assign(w.res, { wood: 0, stone: 0, iron: 0, food: 0, fish: 0 });     // 은행 창고는 비어서 시작
      w.hungerScale = 0.48; w.seedFood = 20;                                       // 넓은 지도: 오가는 길이 멀어 배고픔을 늦춤(본섬 지름 1.3배 → 0.6 × 0.8)
      placeTownBank(w);                                                           // 가운데가 울퉁불퉁하면 가까운 평평한 자리(없으면 땅을 고름)
      const zb = w.zones.find(z => z.id === "bank"); if (zb) { const c = w.center; zb.x = c.x; zb.z = c.z - 3; }   // 이름표도 은행을 따라감
      w.placeStarterHouse();                                                       // 인구 = 집 수: 첫 갈매미가 올 집 한 채(다 지은 작은 집, 설계비 없음)
      if (firstGull) w.addUnitByName("기본");
    } else if (!empty) w.spawnUnits();
    return w;
  }
  /** 새 섬의 첫 집: 은행 옆(문이 은행 문과 같은 줄)에 가장 가까운 빈 평지에, 은행 문에서 걸어갈 수 있는 자리(난수 안 씀 → 섬 씨앗마다 같은 자리). 못 찾으면 null */
  placeStarterHouse() {
    const bank = this.bankB(), def = BUILDINGS.house; if (!bank) return null;
    const px = bank.x + BUILDINGS.bank.footprint.w + 2, pz = bank.door.z - def.footprint.d, cands = [];   // 바라는 자리: 은행 오른쪽으로 두 칸 띄움
    for (let dz = -14; dz <= 14; dz++) for (let dx = -18; dx <= 14; dx++) cands.push([Math.hypot(dx, dz), px + dx, pz + dz]);
    cands.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
    for (const [, x, z] of cands) {
      const r = checkPlacement(this.grid, def, x, z, 0, this.units); if (!r.ok || Math.abs(r.elevation - bank.elevation) > 1e-6) continue;
      if (r.cells.some(([cx, cz]) => Math.abs(cx - bank.door.x) <= 1 && Math.abs(cz - bank.door.z) <= 1)) continue;   // 은행 문 앞은 비워 둠
      const b = this.placeBuilding("house", x, z, 0, null, 1e9).building; b.hits = b.need;
      if (findPath(this.grid, bank.door.x, bank.door.z, b.door.x, b.door.z)) return b;                               // 은행 문에서 집 문까지 걸어갈 수 있어야 함
      this.removeBuilding(b.id);
    }
    return null;
  }
  /** 마을 가운데: 지도 한가운데. 넓은 섬에서 은행이 가운데에 못 놓여 옆으로 비켜 섰으면 그만큼 옮긴 곳(은행 앞 광장·소환 자리가 은행을 따라감) */
  get center() {
    const B = this.grid.box, mx = (B.x0 + B.x1) / 2, mz = (B.z0 + B.z1) / 2, c = { x: mx, z: mz }; if (!this.wild) return c;   // 시작 섬 상자 가운데
    for (const b of this.buildings.values()) { const def = BUILDINGS[b.defId]; if (!def.bank) continue;
      c.x += b.x - (mx - Math.floor(def.footprint.w / 2)); c.z += b.z - (mz - Math.floor(def.footprint.d / 2)); break; }
    return c;
  }
  /** 이름으로 갈매미 하나를 가운데(은행 앞) 근처에 부름. */
  addUnitByName(name) {
    const i = UNITS.findIndex(u => u.name === name); if (i < 0 || this.units.some(o => EV.formOf(o) === name && o.name === name)) return null;   // 시험·개발용: 이름 = 모습(옛 받침). 같은 모습 여럿은 addGullOfForm
    const c = this.center, spot = nearestWalkable(this.grid, Math.floor(c.x), Math.floor(c.z) + 4, 8) || nearestWalkable(this.grid, Math.floor(c.x), Math.floor(c.z));
    const id = this.units.some(o => o.unitId === `u${i + 1}`) ? `u${this.nextGullNo++}` : `u${i + 1}`;
    const u = this.addUnit(UNITS[i], i, spot[0] + 0.5, spot[1] + 0.5, this.rnd, { id }); u.y = this.standHeight(u.x, u.z); this.formsSeen.add(name);
    this.migrateLate(); this.emit("unitAdded", u); return u;
  }
  /** 시험·개발용: 이 모습의 갈매미 하나(같은 모습이 여럿이어도 됨, 이름은 풀에서). 기본이 아니면 이미 변신한 셈. opts: { disp, job, near:{x,z} } */
  addGullOfForm(form, opts = {}) {
    const i = UNITS.findIndex(u => u.name === form); if (i < 0) return null;
    const c = opts.near || this.center, spot = nearestWalkable(this.grid, Math.floor(c.x), Math.floor(c.z) + (opts.near ? 0 : 4), 8) || nearestWalkable(this.grid, Math.floor(c.x), Math.floor(c.z)); if (!spot) return null;
    const day = newsDay(this.time), base = form === EV.BASE_FORM;
    const u = this.addUnit(UNITS[i], i, spot[0] + 0.5, spot[1] + 0.5, this.rnd, { id: `u${this.nextGullNo++}`, name: this.newName(), job: opts.job, rarity: opts.rarity,
      disp: opts.disp ?? (base ? EV.dispFor(this.seed ?? 7, this.gullsMade) : EV.FORM_DISP[form]), evo: base ? null : { day, from: EV.BASE_FORM, to: form } });
    this.gullsMade++; u.y = this.standHeight(u.x, u.z); this.formsSeen.add(form);
    this.migrateLate(); this.emit("unitAdded", u); return u;
  }
  /** 마을에 없는 새 이름(섬 씨앗으로 섞은 풀, gullNames.js) */
  newName() { return pickName(this.seed ?? 7, this.units.map(u => u.name).concat((this.guests || []).map(g => g.name))); }   // 머무는 손님 이름도 피함(손님이 주민이 되어도 이름이 겹치지 않게)
  /** 이름 바꾸기: 규칙(gullNames.validName) + 마을 안에서 겹치지 않음. { ok, reason, name } */
  renameGull(unitId, name) {
    const u = this.units.find(o => o.unitId === unitId); if (!u) return { ok: false, reason: "그런 갈매미가 없어요" };
    const v = validName(name, this.units.filter(o => o !== u).map(o => o.name)); if (!v.ok) return v;
    if (v.name === u.name) return { ok: true, reason: "", name: v.name };
    const from = u.name; u.name = v.name; this.emit("rename", { u, from, to: v.name }); return { ok: true, reason: "", name: v.name };
  }
  // ---- 성장·변신(evolve.js)
  /** 자란 방식 카운터 올리기: src = "job"(제 직업 일, ×0.4) | "free"(스스로) | "player"(플레이어 손길). 하루 상한은 evolve.growthAdd */
  noteGrowth(u, key, n, src = "free") { return u ? EV.growthAdd(u, key, n, src, newsDay(this.time)) : 0; }
  /** 알린 일 → 카운터(이벤트 인자에 갈매미가 있는 일만. 직접 부르는 곳: 벌목·채광·밭·망치질) */
  growthOf(ev, a) {
    if (!a || !this.units.length) return;
    const job = (u, j) => (u?.job === j ? "job" : "free");
    switch (ev) {
      case "fish": if (a.u) this.noteGrowth(a.u, "sea", 2, job(a.u, "fisher")); break;
      case "beachcomb": this.noteGrowth(a.u, "sea", 1); break;
      case "ate": { const fb = a.fullBefore; a.fullBefore = null; if ((fb ?? 0) >= 80) this.noteGrowth(a, "big", 0.5); break; }   // 포만감 80 넘는데 더 먹음(먹보의 "한 그릇 더") · 누구나 먹는 끼니는 안 셈
      case "trade": this.noteGrowth(a.u, "shiny", 1); break;
      case "barter": this.noteGrowth(a.a, "shiny", 1); this.noteGrowth(a.b, "shiny", 1); break;
      case "stashSale": this.noteGrowth(a.u, "shiny", 1); break;
      case "friendship": this.noteGrowth(a.a, "social", 1); this.noteGrowth(a.b, "social", 1); break;
      case "pet": if (a.bond === false) break; this.noteGrowth(a.u, "social", 0.5, "player"); if (this.isNight) this.noteGrowth(a.u, "night", 0.5, "player"); break;   // 정이 오르는 쓰다듬기(하루 PET_BOND_DAILY번)만 성장에 셈 — 쉬는 시간마다 끝없이 쌓이지 않게
      case "cocoa": this.noteGrowth(a.u, "warm", 2); break;
      case "nightOut": for (const k of NL.NIGHT_SPOTS[a.spot]?.grow || []) this.noteGrowth(a.u, k, NL.NIGHT_OUT_GROW); break;   // 🌙 밤 나들이 장소에 닿음(nightLight.js 표의 키, 하루 상한 그대로)
      case "starPiece": this.noteGrowth(a.u, "night", 3); break;
      case "fussSolved": this.noteGrowth(a.u, a.kind === "perch" ? "timid" : "night", 2); break;
      case "festivalEnd": for (const u of this.units) if (u.cheer > 0) this.noteGrowth(u, "warm", 2); break;
      case "gift": { const cat = giftDef(a.item?.id ?? a.item)?.cat, key = { sea: "sea", fish: "big", plant: "green", shiny: "shiny", warm: "warm", letter: "alone", ice: "alone" }[cat];
        if (key) this.noteGrowth(a.u, key, cat === "fish" ? 2 : 3, "player"); if (cat === "fish") this.noteGrowth(a.u, "sea", 1, "player"); break; }
    }
  }
  /** 플레이어가 들어서 내려놓은 자리 → 카운터 +DROP_GROWTH(60초에 한 번): 바다 sea · 밭 green · 공사장 craft · 카페 warm · 시장 shiny · 나무·광석 곁 big · 다른 갈매미 곁 social · 아무도 없는 조용한 곳 timid. 오른 키(없으면 null) */
  dropGrowth(u, x = u?.x, z = u?.z) {
    if (!u || u.evo || !u.disp || (this.time - (u.dropAt ?? -1e9)) < 60) return null;
    const near = (b, r) => Math.hypot(b.door.x + 0.5 - x, b.door.z + 0.5 - z) <= r, bs = [...this.buildings.values()];
    let key = null;
    const cx = Math.floor(x), cz = Math.floor(z), sea = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dz]) => this.grid.isWater?.(cx + dx, cz + dz));
    if (sea || u.swimming) key = "sea";
    else if (this.plots.some(p => Math.hypot(p.x + 0.5 - x, p.z + 0.5 - z) < 2.5) || bs.some(b => BUILDINGS[b.defId].field && near(b, 3))) key = "green";
    else if (bs.some(b => !this.isDone(b) && near(b, 3.5))) key = "craft";
    else if (bs.some(b => b.defId === "cafe" && near(b, 3.5))) key = "warm";
    else if (bs.some(b => BUILDINGS[b.defId].market && near(b, 3.5))) key = "shiny";
    else if (this.trees.concat(this.ores).some(t => t.alive !== false && Math.hypot(t.x + 0.5 - x, t.z + 0.5 - z) < 2.5)) key = "big";   // 나무·광석 곁(힘쓰는 일)
    else if (this.units.some(o => o !== u && !o.insideBuildingId && Math.hypot(o.x - x, o.z - z) < 2)) key = "social";
    else if (!this.units.some(o => o !== u && !o.insideBuildingId && Math.hypot(o.x - x, o.z - z) < QUIET_R) && !bs.some(b => near(b, QUIET_R))) key = "timid";   // 아무도 없는 조용한 곳
    if (!key || !this.noteGrowth(u, key, DROP_GROWTH, "player")) return null;
    u.dropAt = this.time; emote(u, "✨", 1.6); return key;
  }
  /** 시간으로 쌓이는 카운터(30초마다): 밤에 깨어 있음 · 혼자 쉬기 · 추운 날 안에서 쉬기 · 헤엄 */
  growTick(st, day) {
    for (const u of this.units) {
      if (!u.disp || u.evo || u.evoFx) continue;
      const asleep = u.state === UnitState.Sleep, resting = [UnitState.Idle, UnitState.Sit].includes(u.state) && !u.path;
      if (this.isNight && !asleep) { this.noteGrowth(u, "night", st / 60);
        if (this.nearLight(u)) this.noteGrowth(u, "warm", st / 30); }               // 밤에 깨어 불빛(등불 켜진 건물·가로등) 곁에서 지냄 → 따뜻함(밤 성향이 불씨로 갈 길). 어두운 데서 혼자면 그림자 쪽
      if (resting && !u.insideBuildingId && !this.units.some(o => o !== u && !o.insideBuildingId && Math.hypot(o.x - u.x, o.z - u.z) < 4)) this.noteGrowth(u, "alone", st / 60);
      if (u.insideBuildingId && !asleep && (this.air ?? 15) < 10) this.noteGrowth(u, "warm", st / 60);
      if (u.swimming) this.noteGrowth(u, "sea", st / 30);
      const key = EV.DISP_KEY[u.disp];                                         // 타고난 끌림: 한가할 때(쉬기·산책) 성향대로 지냄 → 그쪽이 조금씩 쌓임
      if (key && !asleep && !u.insideBuildingId && [UnitState.Idle, UnitState.Wander, UnitState.Sit, UnitState.Swim, UnitState.Curious].includes(u.state)) this.noteGrowth(u, key, st / 60);
      if (u.evoSoon === day && !asleep && !u.insideBuildingId && this.skyRnd && (u.itchT = (u.itchT ?? 0) - st) <= 0) { u.itchT = 90; emote(u, "몸이 근질근질…", 2.4); }   // 전날 예고
    }
  }
  /** 불빛 곁인가: 등불이 있는 다 지은 건물(lit) 안이거나, 그 문·가로등에서 NEAR_LIGHT칸 안 */
  nearLight(u) {
    if (u.insideBuildingId) return !!BUILDINGS[this.buildings.get(u.insideBuildingId)?.defId]?.lit;
    for (const b of this.buildings.values()) { const d = BUILDINGS[b.defId]; if (!(d.lit || d.lamp || b.defId === "streetlamp") || !this.isDone(b)) continue;
      if (Math.hypot((b.door?.x ?? b.x) + 0.5 - u.x, (b.door?.z ?? b.z) + 0.5 - u.z) <= NEAR_LIGHT) return true; }
    return false;
  }
  /** 매 프레임: 날이 바뀌면 한 번 판정(마지막 판정 날 evoDay는 저장 → 불러온 직후 가짜로 날이 바뀐 것처럼 보지 않음) · 차례인 갈매미가 한가해지면 연출 시작 */
  stepEvolve(dt) {
    if (!this.units.length) return;
    const day = newsDay(this.time);
    if (this.evoDay == null) this.evoDay = day;
    else if (day > this.evoDay) { this.evoDay = day; this.evoJudge(day); }
    if ((this.growClock = (this.growClock || 0) + dt) >= 30) { const st = this.growClock; this.growClock = 0; this.growTick(st, day); }
    if (this.evoPending.length && !this.units.some(u => u.evoFx)) {
      for (const id of this.evoPending) { const u = this.units.find(o => o.unitId === id); if (u && !u.evo && this.evoFree(u)) { this.startEvolve(u); break; } }
    }
  }
  /** 그날 변신할 차례를 정함(evoQueue: 하루 한 마리, 밀리면 두 마리) · 내일 차례 예고 · 집을 기다리는 자이언트 이사 */
  evoJudge(day = newsDay(this.time)) {
    const stage = u => bondReached(u);                                          // 아는 사이에 한 번 닿았으면 빠른 길 그대로(정이 옅어져도 변신 날이 오락가락하지 않게)
    this.evoPending = EV.evoQueue(this.units, day, stage).map(u => u.unitId);
    for (const u of EV.evoSoon(this.units, day, stage)) u.evoSoon = day;
    this.moveGiantsHome();
    return this.evoPending;
  }
  /** 연출해도 되는 때: 깨어 있고, 건물 밖이고, 한가하고(일·길 가는 중 아님), 들려 있지 않음 */
  evoFree(u) { return !u.insideBuildingId && !u.swimming && !u.sailing && !u.once && !(u.path && u.pathIndex < u.path.length) && [UnitState.Idle, UnitState.Wander].includes(u.state); }
  /** 변신 연출 시작(2.2초): 무엇이 될지는 지금 정함(evolve.pickForm, 난수 안 씀). 빛이 가장 밝을 때(1.1초) 모습이 바뀜 */
  startEvolve(u, to = null) {
    if (!u || u.evo || u.evoFx) return false;
    const pick = to ? { form: to, stayed: to === EV.BASE_FORM } : EV.pickForm(u, this.seed ?? 7, EV.villageRef(this.units, u, newsDay(this.time)));
    u.path = null; u.heading0 = u.heading; u.evoFx = { t: EVO_FX_SECS, dur: EVO_FX_SECS, from: EV.formOf(u), to: pick.form, stayed: pick.stayed, swapped: false };
    this.evoPending = this.evoPending.filter(id => id !== u.unitId);
    this.emit("evolveStart", { u, to: pick.form }); return true;
  }
  stepEvoFx(u, dt) {
    const f = u.evoFx; f.t -= dt; u.heading += dt * 9 * Math.min(1, f.t / f.dur * 2);
    if (!f.swapped && f.t <= f.dur / 2) { f.swapped = true; this.evolve(u, f.to); }
    if (f.t <= 0) { u.evoFx = null; u.heading = u.heading0 ?? u.heading; emote(u, f.stayed ? "든든!" : "짠!", 2.4); this.emit("evolve", { u, from: f.from, to: f.to, disp: u.disp, stayed: f.stayed, calling: EV.isCalling(f.to, u.job), first: u.evoFirst, guessHit: u.guessHit }); }
  }
  /** 변신(딱 한 번, 난수 안 씀): 모습 → 몸 크기·속도(applyProfile) · 성격 · 희귀도(rarityAfter). 직업은 그대로. 기본으로 남으면 칭호 "든든한" + 정 +3(addBond: 하트 단계에 닿으면 답례도).
   *  알게 된 취향(u.taste)은 비움: 모습이 바뀌면 취향도 바뀜(bond.js giftKnown). 이벤트는 연출 끝(stepEvoFx) */
  evolve(u, to) {
    if (!u || u.evo) return false;
    const from = EV.formOf(u), day = newsDay(this.time), stayed = to === EV.BASE_FORM;
    u.evo = { day, from, to, ...(stayed ? { stayed: true } : {}) }; u.form = to; u.evoSoon = null; u.dreamPeek = false; u.dreamTilt = null;
    u.evoFirst = !this.formsSeen.has(to); this.formsSeen.add(to);
    u.taste = {};
    if (stayed) { u.title = "든든한"; this.addBond(u, 3); }
    else { const r = EV.rarityAfter(to, u.job, u.rarity); if (r) u.rarity = r; const i = UNITS.findIndex(d => d.name === to); if (i >= 0) u.scale = UNITS[i].scale; }
    if (this.profiles) this.applyProfile(u);
    u.guessHit = !!u.guess && u.guess === u.disp; if (u.guessHit) this.stamps++;
    if (P.SPECIAL_HOME[to]) this.giantArrived(u);
    return true;
  }
  /** 자이언트가 됨: 빈 자이언트의 집이 있으면 바로 이사, 없으면 giant 소원(상한을 넘어서라도) + 소식 */
  giantArrived(u) {
    if (this.moveGiantsHome().includes(u)) return;
    if (!this.wishes.some(x => x.unitId === u.unitId && x.id === "giant")) { const def = WISH_BY_ID.giant; if (def) { const wish = { id: "giant", unitId: u.unitId, base: this.units.length, age: 0 }; this.wishes.push(wish); this.emit("wish", { wish, u }); } }
    this.emit("giantWait", { u });
  }
  /** 다 지은 빈 전용 집(자이언트의 집)으로, 아직 이사 못 한 그 모습 갈매미를 옮김. 옮긴 갈매미들 */
  moveGiantsHome() {
    const moved = [];
    for (const u of this.units) {
      const want = P.SPECIAL_HOME[EV.formOf(u)]; if (!want) continue;
      const cur = u.home && this.buildings.get(u.home); if (cur?.defId === want) continue;
      const b = [...this.buildings.values()].find(x => x.defId === want && this.isDone(x) && !x.owner);
      if (b && this.moveToSpecialHome(u, b)) moved.push(u);
    }
    return moved;
  }
  /** 전용 집으로 이사(돈 안 냄 · 남은 대출은 그대로 · 소지품 창고는 그대로): 옛 집 주인이었으면 같이 사는 갈매미를 주인으로, 없으면 빈 집 · 같이 살던 집이면 mates에서 뺌 */
  moveToSpecialHome(u, b) {
    if (!u || !b || b.owner) return false;
    const old = u.home && this.buildings.get(u.home);
    if (old) {
      if (old.owner === u.unitId) { const next = (old.mates || [])[0] ?? null; old.owner = next; old.mates = (old.mates || []).filter(id => id !== next); if (next) { const m = this.units.find(o => o.unitId === next); if (m) m.home = old.id; } }
      else old.mates = (old.mates || []).filter(id => id !== u.unitId);
    }
    if (u.insideBuildingId === old?.id) exitBuilding(u, this);
    b.owner = u.unitId; b.mates = []; u.home = b.id;
    this.wishes = this.wishes.filter(x => !(x.unitId === u.unitId && x.id === "giant"));
    emote(u, "🗿 딱 맞는 집이다!", 2.6); this.emit("giantMove", { u, b, from: old || null }); return true;
  }
  /** 성향 맞히기(카드 칩): 변신할 때 맞혔으면 도장 하나 */
  guessDisp(unitId, disp) { const u = this.units.find(o => o.unitId === unitId); if (!u || u.evo || !EV.DISPS.includes(disp)) return false; u.guess = disp; return true; }
  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, arg) { this.growthOf(ev, arg); this.fameOf(ev, arg); this.noteNews(ev, arg); for (const fn of this.listeners[ev] || []) fn(arg); this.noteDaily(ev, arg); if (STORY_EVENTS.has(ev)) this.storyEvent(ev, arg); if (AG_EVENTS.has(ev)) agentOnEvent(this, ev, arg); }
  // ---- 오늘의 부탁(daily.js)
  /** 실제 날짜 열쇠(YYYY-MM-DD)를 받음: 날짜가 바뀌었으면(처음이면) 새 부탁을 고름 → 나아간 것은 처음부터, 못 끝낸 부탁은 사라짐. 새로 골랐으면 true */
  setDay(key) { if (!key) return false; if (this.daily?.key === key) { this.topUpDaily(); return false; } this.daily = rollDaily(key, this); this._dailyN = this.units.length; this.winterHint(key); return true; }
  /** ❄️ 가을 알림: 겨울(12월 1일)까지 WINTER_HINT_DAYS일 안쪽이면 새 날마다 한 번 소식 { days 겨울까지, has 저장고가 있나, food 저장고 음식, hold 겨울에 버틸 날 } */
  winterHint(key) {
    const d = GR.dateOfKey(key), days = d ? GR.daysToWinter(d, this.season) : 0; if (!(days > 0 && days <= GR.WINTER_HINT_DAYS)) return null;
    const e = { days, has: !!this.granaryB(), food: this.granary || 0, hold: GR.winterDaysOf(this) }; this.emit("winterSoon", e); return e;
  }
  /** 부탁 채우기: 고를 때 할 수 있는 게 모자라 DAILY_COUNT개가 안 됐고(갈매미가 없던 새 섬의 첫날 등) 아직 도장 전이면, 갈매미 수가 바뀔 때 같은 날짜 열쇠로 다시 골라
   *  모자란 만큼 뒤에 덧붙임(이미 있는 부탁·나아간 것은 그대로, 난수는 날짜 열쇠로만). 덧붙였으면 true */
  topUpDaily() {
    const d = this.daily; if (!d || d.stamped || d.reqs.length >= DAILY_COUNT || this._dailyN === this.units.length) return false;
    this._dailyN = this.units.length; const have = new Set(d.reqs.map(r => r.id)), groups = new Set(d.reqs.map(r => DAILY_GROUP[r.id]).filter(Boolean)), n0 = d.reqs.length;
    for (const r of rollDaily(d.key, this, DAILY_POOL.length).reqs) { if (d.reqs.length >= DAILY_COUNT) break; const g = DAILY_GROUP[r.id]; if (have.has(r.id) || (g && groups.has(g))) continue; d.reqs.push(r); if (g) groups.add(g); }
    return d.reqs.length > n0;
  }
  /** 알린 일을 부탁에 셈(듣는 쪽이 다 들은 뒤에 → 부탁 알림이 그 일의 알림 뒤에 옴). 모두 끝나면 도장 하나(하루 한 번) */
  noteDaily(ev, arg) {
    const d = this.daily; if (!d) return;
    for (const req of dailyNote(d, ev, arg, this)) {
      const all = !d.stamped && dailyAllDone(d), coins = all ? this.vaultBonus(STAMP_COINS) : 0; if (all) { d.stamped = true; this.stamps++; }   // 도장과 함께 금고에 동전(금고가 말라도 손쓸 길)
      this.emit("dailyDone", { req, all, stamps: this.stamps, left: d.reqs.filter(r => r.have < r.need).length, coins });
    }
  }
  /** 도장 가게: 도장으로 한정 가구(STAMP_SHOP)나 귀한 선물(STAMP_GIFTS)을 사서 내 가방에 넣음
   *  (가구 → 🎒 배낭의 집에 놓기에서 아무 집에나, 선물 → 내 주머니). 샀으면 true */
  buyStamp(id) {
    const item = STAMP_SHOP.concat(STAMP_GIFTS).find(s => s.id === id), cost = stampCost(item); if (!item || !cost || this.stamps < cost) return false;
    this.stamps -= cost; this.items[id] = (this.items[id] || 0) + 1; this.stampBought[id] = (this.stampBought[id] || 0) + 1;
    this.emit("stampBuy", { item }); return true;
  }
  // ---- 🫧 꿈방울 재화(dreamShop.js, #47). 얻기는 밤 꿈방울 터뜨리기뿐(dreams.js Dreams.pop → addDream). 쓰는 곳은 모두 플레이어가 누를 때만 → 마을 진행·난수 순서는 그대로
  /** 긴급 발행 비용 훅(monetary.js mintCost): 가진 꿈방울 */
  mintPurse() { return { dream: this.dreamPurse }; }
  /** 긴급 발행 비용을 냄(World.print이 낼 수 있나 본 뒤에 부름) */
  mintSpend(cost) { const n = Math.max(0, cost?.dream | 0); this.dreamPurse = Math.max(0, this.dreamPurse - n); return n; }
  // ---- 🎈 하늘 택배(비행선 승강장, world/skyPost.js) · 🕊️ 이웃 섬(외교대사관, world/neighbors.js): 건물을 지으면 열리는 새 기능(#104). 마을 날(newsDay)로 셈
  /** 그 건물을 다 지었나 */
  hasDone(defId) { for (const b of this.buildings.values()) if (b.defId === defId && this.isDone(b)) return true; return false; }
  /** 🎈 화면용: { built, goods[{ ...g, price, taken }], order, parcel, eta, seeds } */
  parcelInfo() {
    const s = this.skyp, day = newsDay(this.time), mult = this.priceMult();
    return { built: this.hasDone("airshipDock"), max: SKYP.SKY_MAX, goods: SKYP.SKY_GOODS.map(g => ({ ...g, price: SKYP.skyPrice(g.id, mult, this.economy), taken: SKYP.seedTaken(s, g) })),
      order: s.order, parcel: s.parcel, eta: SKYP.skyEtaText(s, day), seeds: s.seeds, n: s.n, vault: this.economy ? this.bank.vault : Infinity };
  }
  /** 🎈 주문: ids 물건들 → 금고에서 값을 냄(장부 sky) · 다음 마을 날 도착. { ok, why, cost } */
  parcelOrder(ids, { dry = false } = {}) {
    const mult = this.priceMult(), list = (ids || []).filter(id => SKYP.SKY_BY_ID[id]), cost = list.reduce((a, id) => a + SKYP.skyPrice(id, mult, this.economy), 0);
    const why = SKYP.skyOrderWhy(this.skyp, list, { built: this.hasDone("airshipDock"), vault: this.economy ? this.bank.vault : Infinity, mult, economy: this.economy });
    if (why) return { ok: false, why, cost }; if (dry) return { ok: true, why: "", cost };
    if (cost > 0) { const bk = this.bank; bk.vault -= cost; bk.sky = (bk.sky || 0) + cost; this.led("sky", cost); this.checkLow(); }   // 섬 밖으로 나가는 돈(장터 stall처럼)
    const o = SKYP.skyPlace(this.skyp, list, newsDay(this.time), cost); this.emit("parcelOrder", { ids: o.ids, cost, due: o.due }); return { ok: true, why: "", cost };
  }
  /** 🎈 하루 한 번: 주문한 짐이 비행선으로 도착 */
  stepParcel() { const ids = SKYP.skyArriveDue(this.skyp, newsDay(this.time)); if (ids) this.emit("parcelArrive", { ids, n: ids.length }); }
  /** 🎈 짐 받기: 가구 → 내 배낭, 씨앗 → 새 작물이 열림, 재료 → 마을 재료. { ok, why, got[{ id, icon, name, kind }] } */
  parcelUnload() {
    if (!this.skyp.parcel?.length) return { ok: false, why: "받을 짐이 없어요", got: [] };
    const got = SKYP.skyTake(this.skyp);
    for (const g of got) {
      if (g.kind === "furn") this.items[g.item] = (this.items[g.item] || 0) + 1;
      else if (g.kind === "res") this.res[g.res] = (this.res[g.res] || 0) + g.n;
      else if (g.kind === "seed") this.emit("parcelSeed", { crop: g.crop, icon: g.icon, name: FH.CROPS[g.crop]?.name || g.name });
    }
    const list = got.map(g => ({ id: g.id, icon: g.icon, name: g.name, kind: g.kind })); this.emit("parcelUnload", { got: list, first: this.skyp.n === 1 }); return { ok: true, why: "", got: list };
  }
  /** 🕊️ 화면용: { built, met, islands[{ isl, st, lv, pts, next, ask, sendWhy, tradeWhy, have }] } */
  nbInfo() {
    const day = newsDay(this.time), s = this.nb;
    return { built: this.hasDone("embassy"), day, islands: NB.NB_ISLANDS.map(isl => { const st = s.isl[isl.id], ask = NB.askOf(isl, st, day), have = this.res[ask.res] || 0;
      return { isl, st, lv: st.lv, pts: st.pts, next: NB.toNext(st.pts), ask, have, sendWhy: NB.sendWhy(st, ask, day, have), tradeWhy: NB.tradeWhy(st, isl, day, this.res[isl.want] || 0) }; }) };
  }
  /** 🕊️ 오늘 부탁한 재료를 보냄(마을 재료에서 빠짐) → 우정 +1, 단계가 오르면 그 단계 선물. { ok, why, up[] } */
  nbSend(id) {
    const isl = NB.NB_BY_ID[id]; if (!isl || !this.hasDone("embassy")) return { ok: false, why: "외교대사관을 먼저 지어요", up: [] };
    const day = newsDay(this.time), st = this.nb.isl[id], ask = NB.askOf(isl, st, day), why = NB.sendWhy(st, ask, day, this.res[ask.res] || 0);
    if (why) return { ok: false, why, up: [] };
    this.res[ask.res] -= ask.n; const r = NB.sendDone(st, day); this.emit("nbSend", { isl, n: ask.n, res: ask.res, pts: r.pts });
    for (const lv of r.up) this.nbLevelUp(isl, lv);
    return { ok: true, why: "", up: r.up };
  }
  /** 🕊️ 우정 단계가 오름: 1 특산 가구 · 2 새 모습 손님(guests.js가 nb를 봄) · 3 교역 · 4 자매섬 */
  nbLevelUp(isl, lv) {
    let item = null; if (lv === 1) { item = ITEMS.find(i => i.id === isl.gift) || null; if (item) this.items[item.id] = (this.items[item.id] || 0) + 1; }
    if (lv === 4) this.nb.isl[isl.id].sister = newsDay(this.time);               // 자매섬 선물은 SISTER_EVERY일 뒤부터
    this.emit("nbLevel", { isl, lv, item, unlock: NB.NB_UNLOCK[lv], name: NB.NB_LEVEL_NAME[lv] });
  }
  /** 🕊️ 교역(3단계부터 하루 한 번): 우리 재료(그 섬이 좋아하는 것) TRADE_GIVE개 → 그 섬 재료 TRADE_GET개 */
  nbTrade(id) {
    const isl = NB.NB_BY_ID[id]; if (!isl) return { ok: false, why: "섬이 없어요" };
    const day = newsDay(this.time), st = this.nb.isl[id], why = NB.tradeWhy(st, isl, day, this.res[isl.want] || 0); if (why) return { ok: false, why };
    this.res[isl.want] -= NB.TRADE_GIVE; this.res[isl.give] = (this.res[isl.give] || 0) + NB.TRADE_GET; st.traded = day;
    this.emit("nbTrade", { isl, give: isl.want, get: isl.give }); return { ok: true, why: "" };
  }
  /** 🕊️ 하루 한 번: 대사관이 있으면 첫 편지 알림 · 자매섬 선물(꿈방울 + 도장) */
  stepNb() {
    const day = newsDay(this.time), s = this.nb; if (s.day === day) return; s.day = day;
    if (!this.hasDone("embassy")) return;
    if (!s.met) { s.met = day; this.emit("nbMeet", { n: NB.NB_ISLANDS.length }); }
    for (const isl of NB.NB_ISLANDS) { const st = s.isl[isl.id]; if (!NB.sisterDue(st, day)) continue;
      st.sister = day; this.addDream(NB.SISTER_DREAM); this.stamps++; this.emit("nbSister", { isl, dream: NB.SISTER_DREAM }); }
  }
  // ---- ☁️ 날씨 부탁(기상 관측소, world/weatherDesk.js) · ⚓ 무역선(무역 항구, world/tradeShip.js) (#104)
  /** ☁️ 화면용 */
  wxInfo() {
    const s = this.wxd, day = newsDay(this.time), built = this.hasDone("weatherStation"), price = WXD.wxPrice(this.priceMult(), this.economy), vault = this.economy ? this.bank.vault : Infinity;
    const now = this.weather.kind, show = WXD.showKindOf(this.isNight === true);
    return { built, day, now, price, vault, n: s.n, season: this.season,
      kinds: WXD.WX_KINDS.map(k => ({ ...k, why: WXD.wxCallWhy(s, k.id, { built, day, season: this.season, now, vault, price }) })),
      show, showLeft: WXD.showLeft(s, day), showWhy: WXD.wxShowWhy(s, { built, day, dream: this.dreamPurse, busy: !!this.sky, clear: now === "clear" }), dream: this.dreamPurse };
  }
  /** ☁️ 날씨 부르기: 금고에서 값을 내고 지금 날씨를 바로 바꿈(하루 한 번). { ok, why } */
  wxCall(kind) {
    const i = this.wxInfo(), k = i.kinds.find(x => x.id === kind); if (!k) return { ok: false, why: "부를 수 없는 날씨예요" }; if (k.why) return { ok: false, why: k.why };
    if (i.price > 0) { const bk = this.bank; bk.vault -= i.price; bk.sky = (bk.sky || 0) + i.price; this.led("sky", i.price); this.checkLow(); }   // 섬 밖으로 나가는 돈(하늘 택배와 같은 칸)
    this.wxd.call = i.day; this.wxd.n++; this.setWeather(kind); this.emit("wxCall", { kind, icon: k.icon, name: k.name, price: i.price }); return { ok: true, why: "" };
  }
  /** ☁️ 하늘 쇼: 꿈방울로 밤엔 유성우, 낮엔 무지개를 바로 띄움(SHOW_EVERY일마다). { ok, why } */
  wxShow() {
    const i = this.wxInfo(); if (i.showWhy) return { ok: false, why: i.showWhy };
    if (!this.spendDream(WXD.SHOW_DREAM)) return { ok: false, why: `꿈방울 ${WXD.SHOW_DREAM}개가 있어야 해요` };
    this.wxd.show = i.day; this.startSky(i.show); this.emit("wxShow", { kind: i.show, name: WXD.SHOW_NAME[i.show] }); return { ok: true, why: "" };
  }
  /** ⚓ 하루 한 번: 무역선이 새 의뢰를 냄(항구가 있을 때만) */
  stepShip() { if (this.ship.day === newsDay(this.time) || !this.hasDone("tradePort")) return; if (TSHIP.rollDay(this.ship, newsDay(this.time), this.res) && this.ship.orders.some(o => o.big)) this.emit("shipBig", {}); }
  /** ⚓ 화면용 */
  shipInfo() {
    const built = this.hasDone("tradePort"); if (built) this.stepShip(); const s = this.ship, rank = TSHIP.rankOf(s.done);
    return { built, rank, done: s.done, next: TSHIP.toNextRank(s.done), res: this.res,
      orders: s.orders.map((o, i) => ({ ...o, i, reward: TSHIP.shipRewardOf(o), why: TSHIP.deliverWhy(o, this.res, built) })) };
  }
  /** ⚓ 의뢰 하나를 채움: 재료를 실어 보내고 보상을 받음. 단계가 오르면 알림. { ok, why, reward } */
  shipDeliver(i) {
    const built = this.hasDone("tradePort"); if (built) this.stepShip();
    const o = this.ship.orders[i], why = TSHIP.deliverWhy(o, this.res, built); if (why) return { ok: false, why };
    this.res[o.res] -= o.n; if (o.res2) this.res[o.res2] -= o.n2; o.got = true;
    const rw = TSHIP.shipRewardOf(o), before = TSHIP.rankOf(this.ship.done); let item = null;
    if (rw.kind === "iron") this.res.iron = (this.res.iron || 0) + rw.n;
    else if (rw.kind === "dream") this.addDream(rw.n);
    else if (rw.kind === "stamp") this.stamps += rw.n;
    else if (rw.kind === "import") { item = ITEMS.find(x => x.id === rw.id) || null; if (item) this.items[item.id] = (this.items[item.id] || 0) + 1; this.ship.imp++; }
    this.ship.done++; this.emit("shipDeliver", { res: o.res, n: o.n, reward: rw, item, big: o.big });
    const after = TSHIP.rankOf(this.ship.done); if (after > before) this.emit("shipRank", { rank: after, name: TSHIP.SHIP_RANK_NAME[after], unlock: TSHIP.SHIP_UNLOCK[after] });
    return { ok: true, why: "", reward: rw, item };
  }
  /** 꿈방울 얻기(+n, 상한 DREAM_PURSE_MAX). 지금 가진 수 */
  addDream(n = DS.DREAM_GAIN) { n = Math.max(0, Math.floor(n || 0)); this.dreamPurse = Math.min(DS.DREAM_PURSE_MAX, this.dreamPurse + n); return this.dreamPurse; }
  /** 꿈방울 내기: 모자라면 false(그대로) */
  spendDream(cost) { if (!DS.canPay(this.dreamPurse, cost)) return false; this.dreamPurse -= cost; return true; }
  /** 🫧 꿈 가게: 꿈 가구를 사서 내 가방에(🎒 배낭에서 아무 집에나). 샀으면 true */
  buyDream(id) {
    const item = DS.DREAM_SHOP.find(s => s.id === id), cost = DS.dreamCost(item); if (!item || !this.spendDream(cost)) return false;
    this.items[id] = (this.items[id] || 0) + 1; this.dreamBought[id] = (this.dreamBought[id] || 0) + 1;
    this.emit("dreamBuy", { item, cost }); return true;
  }
  /** 이 갈매미가 지금 빌 만한 소원들(makeWish와 같은 거르기, 축제·자이언트 소원 빼고). except = 뺄 소원 id */
  wishCands(u, except = null) {
    return WISHES.filter(d => d.id !== except && d.id !== "festival" && d.id !== "giant" && !this.wishes.some(x => x.id === d.id) && d.ok(this, u) && !((this.fame?.stars || 0) >= 1 && GUEST_TAKES.has(d.id)));
  }
  /** 바꿀 수 있는 소원인가(축제·자이언트 소원은 못 바꿈) */
  wishSwappable(wish) { return !!wish && wish.id !== "festival" && wish.id !== "giant"; }
  /** 💭 지금 소원 하나를 꿈방울로 다른 소원으로(난수 없이 갈매미·마을 날·이룬 수로 고름). { ok, why: "none" 소원 없음 | "fixed" 못 바꿈 | "other" 다른 소원 없음 | "dream" 꿈방울 모자람, wish, from, u } */
  dreamSwapWish(unitId) {
    const u = this.units.find(o => o.unitId === unitId), wish = u && this.wishOf(u);
    if (!wish) return { ok: false, why: "none" }; if (!this.wishSwappable(wish)) return { ok: false, why: "fixed" };
    const d = DS.dreamPickKey(this.wishCands(u, wish.id), `${u.unitId}|${newsDay(this.time)}|${this.wishDone}|${wish.id}`); if (!d) return { ok: false, why: "other" };
    if (!this.spendDream(DS.WISH_SWAP_COST)) return { ok: false, why: "dream" };
    const from = wish.id; wish.id = d.id; wish.base = d.base ? d.base(this, u) : this.units.length; wish.age = 0; delete wish.had;
    emote(u, `💭 ${d.icon}`, 3); this.emit("wishSwap", { wish, u, from }); return { ok: true, wish, from, u };
  }
  /** 다음에 빌 소원(꿈에서 본 소원 u.dreamWish가 있는, 아직 소원이 없는 첫 갈매미 — makeWish가 먼저 고르는 차례). 없으면 null */
  nextDreamWish() {
    for (const u of this.units) { if (this.wishOf(u)) continue; const id = dreamWishId(u, this.time), d = id && WISH_BY_ID[id]; if (d && this.wishCands(u).includes(d)) return { u, def: d }; }   // 지금 빌 수 없는 소원(남이 빌고 있음 등)은 makeWish도 안 고르니 보여 주지 않음
    return null;
  }
  /** 💭 다음 소원 미리보기: 꿈방울로 소원 없는 갈매미 하나의 꿈속 소원을 봄(u.dreamWish → 다음 소원이 그것). 이미 본 게 있으면 그대로(공짜).
   *  { ok, why: "full" 모두 소원이 있음 | "none" 빌 만한 소원 없음 | "dream", u, def, seen: 이미 본 것 } */
  dreamPeekWish() {
    const had = this.nextDreamWish(); if (had) return { ok: true, ...had, seen: true };
    const free = this.units.filter(u => !this.wishOf(u)); if (!free.length) return { ok: false, why: "full" };
    const day = newsDay(this.time), order = free.slice().sort((a, b) => DS.dreamKeyHash(`${a.unitId}|${day}`) - DS.dreamKeyHash(`${b.unitId}|${day}`));
    for (const u of order) {
      const d = DS.dreamPickKey(this.wishCands(u), `${u.unitId}|${day}|peek`); if (!d) continue;
      if (!this.spendDream(DS.WISH_PEEK_COST)) return { ok: false, why: "dream" };
      u.dreamWish = { id: d.id, t: this.time }; return { ok: true, u, def: d, seen: false };
    }
    return { ok: false, why: "none" };
  }
  /** 🌱 변신 쪽 힌트(꿈으로 본 뒤에만): 앞선 두 모습 · 기울인 모습 · blur(아직 흐릿함: pickForm 문턱 EVO_MIN_GROWTH·EVO_MIN_REL 밑이거나 기본보다 앞선 모습이 없음 → 지금 변신하면 기본). 볼 수 없으면 null */
  evoHintOf(u) {
    if (!u || u.evo || !u.disp) return null;
    const { scores, total, rel } = EV.evoScores({ ...u, dreamTilt: null }, EV.villageRef(this.units, u, newsDay(this.time)));
    const leads = total < EV.EVO_MIN_GROWTH || rel < EV.EVO_MIN_REL ? [] : DS.evoLeads(scores, EV.BASE_FORM);
    return { leads, blur: !leads.length, tilt: u.dreamTilt || null, seen: !!u.dreamPeek };
  }
  /** 🌱 꿈방울로 변신 힌트 보기(갈매미마다 변신 전에 한 번). { ok, why: "gone" 변신했거나 없음 | "seen" 이미 봄 | "dream", leads } */
  dreamEvoPeek(unitId) {
    const u = this.units.find(o => o.unitId === unitId); if (!u || u.evo || !u.disp || u.evoFx) return { ok: false, why: "gone" };
    if (u.dreamPeek) return { ok: false, why: "seen" }; const h = this.evoHintOf(u); if (h.blur) return { ok: false, why: "blur" };   // 흐릿하면 꿈방울을 받지 않음
    if (!this.spendDream(DS.EVO_PEEK_COST)) return { ok: false, why: "dream" };
    u.dreamPeek = true; return { ok: true, u, leads: h.leads };
  }
  /** 🌱 꿈방울로 변신 쪽 살짝 기울이기: 힌트로 본 앞선 두 모습 가운데 하나에 DREAM_TILT(변신 한 번에 한 번). { ok, why: "gone" | "peek" 힌트 먼저 | "done" 이미 기울임 | "form" 고를 수 없는 모습 | "dream", form } */
  dreamEvoTilt(unitId, form) {
    const u = this.units.find(o => o.unitId === unitId); if (!u || u.evo || !u.disp || u.evoFx) return { ok: false, why: "gone" };
    if (!u.dreamPeek) return { ok: false, why: "peek" }; if (u.dreamTilt) return { ok: false, why: "done" };
    if (!this.evoHintOf(u).leads.includes(form)) return { ok: false, why: "form" };
    if (!this.spendDream(DS.EVO_TILT_COST)) return { ok: false, why: "dream" };
    u.dreamTilt = form; return { ok: true, u, form };
  }
  /** ⛵ 꿈방울로 오늘 손님 배를 한 척 더 부를 수 있나: { ok, why: "clock" 시계 모름 | "first" 첫 배 전 | "today" 오늘 이미 부름 | "sail" 배가 들어오는 중 |
   *  "full" 손님 꽉 참 | "wait" 아직 안 온 오늘 정기 배 손님 자리 | "dream", cost, size: 내릴 손님 수 } */
  dreamBoatInfo() {
    const clock = this.boatClock, cost = DS.BOAT_CALL_COST, no = why => ({ ok: false, why, cost, size: 0 });
    if (!clock || !BT.validKey(clock.key)) return no("clock"); if (!this.fame?.firstBoat) return no("first");
    if (!DS.boatCallFree(this.dreamBoat, clock)) return no("today");
    if (this.boat?.t > 0) return no("sail");                                          // 들어오는 배 연출을 끊지 않게(guestBrain이 slot을 봄)
    const room = (this.maxGuests ?? BT.MAX_GUESTS) - this.guests.length; if (room <= 0) return no("full");
    const keep = BT.nextBoatToday(this.fame.lastSlot, clock) ? BT.boatSize(this.fame.stars) : 0, size = Math.min(BT.boatSize(this.fame.stars), room - keep);   // 오늘 아침 배가 아직이면 그 손님 자리는 남김
    if (size <= 0) return no("wait");
    if (!DS.canPay(this.dreamPurse, cost)) return { ...no("dream"), size };
    return { ok: true, why: null, cost, size };
  }
  /** ⛵ 꿈방울로 손님 배 한 척 더(실제 하루에 한 번, 시간표 배 fame.lastSlot과 따로). 손님이 내리면 그때 냄. { ok, why, guests } */
  dreamCallBoat() {
    const info = this.dreamBoatInfo(); if (!info.ok) return info;
    const key = this.boatClock.key, list = this.boatArrive(DS.dreamSlot(key), info.size, { live: true });
    if (!list.length) return { ok: false, why: "full", cost: info.cost };
    this.spendDream(info.cost); this.dreamBoat = key; return { ok: true, why: null, cost: info.cost, guests: list };
  }
  /** 소식지에 적기(news.js가 고른 일만). 계절은 바뀔 때만: 처음 정해질 때·불러온 뒤 같은 계절은 소식이 아님. */
  noteNews(ev, arg) {
    const n = newsFor(ev, arg, this); if (!n) return;
    if (ev === "season") { const was = this.newsSeason; this.newsSeason = arg; if (!was || was === arg) return; }
    addNews(this.newsLog, this.time, n);
  }
  after(secs, fn) { this.timers.push({ t: secs, fn }); }
  /** 근처 갈매미들이 알아차릴 일(호기심): kind = building | tree | fish | drop | site */
  notice(x, z, kind, src = null) {
    const chance = { building: 0.7, tree: 0.35, fish: 0.6, drop: 0.7, site: 0.5 }[kind] ?? 0.4;
    for (const u of this.units) if (u !== src && !u.insideBuildingId && Math.hypot(u.x - x, u.z - z) < 9 && this.rnd() < chance) u.curious = { x, z, kind };
  }

  /** 옛 섬·옛 저장: 모습 이름마다 한 마리(UNITS 차례 · seededRandom(99) 차례를 그대로 지켜 옛 섬의 다음 진행이 같음). id = u{UNITS 차례+1}, 이름 = 모습 이름(옮기기가 나중에 새 이름을 줌) */
  spawnUnits(names = LEGACY_UNITS.map(u => u.name)) { return this.spawnLegacy(names); }
  spawnLegacy(names = LEGACY_UNITS.map(u => u.name)) {
    const r = seededRandom(99);
    LEGACY_UNITS.forEach((u, i) => {
      if (!names.includes(u.name)) return;
      const a = i / LEGACY_UNITS.length * Math.PI * 2, c = this.center, spot = nearestWalkable(this.grid, Math.floor(c.x + Math.cos(a) * 5), Math.floor(c.z + Math.sin(a) * 5));
      this.addUnit(u, i, spot[0] + 0.5, spot[1] + 0.5, r); this.formsSeen.add(u.name);
    });
  }
  /** 새 저장(gulls: 1)의 갈매미를 저장 차례대로 되살림: 저장된 id·이름·모습·직업·자리. seededRandom(99)는 저장 차례로 씀 · 상인 창업금은 다시 주지 않음 */
  spawnSaved(list) {
    const r = seededRandom(99), n = list.length, taken = [];
    list.forEach((s, k) => {
      const i = Math.max(0, UNITS.findIndex(d => d.name === s.form)), def = UNITS[i], c = this.center, a = k / Math.max(1, n) * Math.PI * 2;
      const ok = Number.isFinite(s.x) && Number.isFinite(s.z) && this.grid.isWalkable?.(Math.floor(s.x), Math.floor(s.z));
      const spot = ok ? [s.x - 0.5, s.z - 0.5] : nearestWalkable(this.grid, Math.floor(c.x + Math.cos(a) * 5), Math.floor(c.z + Math.sin(a) * 5));
      const t = tidyName(s.name), name = NAME_RE.test(t) && !taken.includes(t) ? t : pickName(this.seed ?? 7, taken.concat(list.map(o => o.name))); taken.push(name);   // 허용 글자만(이름에 태그가 들어간 저장은 새 이름) · 모습 이름(옛 이름 그대로 둔 갈매미)은 괜찮음
      const id = typeof s.id === "string" && /^u\d+$/.test(s.id) && !this.units.some(o => o.unitId === s.id) ? s.id : `u${this.nextGullNo++}`;
      const u = this.addUnit(def, i, spot[0] + 0.5, spot[1] + 0.5, r, { id, name, restoring: true, job: s.job, rarity: s.rarity, tribe: s.tribe, disp: EV.DISPS.includes(s.disp) ? s.disp : null,
        bornDay: Number.isFinite(s.born) ? s.born : 0, evo: s.evo && typeof s.evo === "object" && s.evo.to ? { day: s.evo.day | 0, from: String(s.evo.from || EV.BASE_FORM), to: String(s.evo.to), ...(s.evo.stayed ? { stayed: true } : {}), ...(s.evo.via === "guest" ? { via: "guest" } : {}) } : null });
      for (const k2 of EV.GROWTH_KEYS) if (Number.isFinite(+s.growth?.[k2]) && +s.growth[k2] > 0) u.growth[k2] = +s.growth[k2];
      for (const k2 of EV.GROWTH_KEYS) if (Number.isFinite(+s.gp?.[k2]) && +s.gp[k2] > 0) (u.growthP ||= {})[k2] = Math.min(+s.gp[k2], u.growth[k2] || 0);   // 그중 플레이어 몫
      u.title = typeof s.title === "string" ? s.title : null; u.guess = EV.DISPS.includes(s.guess) ? s.guess : null; u.guessHit = !!s.guessHit;
      if (s.dw && typeof s.dw === "object" && WISH_BY_ID[s.dw.id] && Number.isFinite(s.dw.t)) u.dreamWish = { id: s.dw.id, t: s.dw.t };   // 💭 꿈에서 본 다음 소원(꿈방울로 본 것도, 마을 이틀 동안)
      if (!u.evo) { u.dreamPeek = !!s.dPeek; u.dreamTilt = s.dTilt && EV.FORM_WEIGHTS[s.dTilt] && u.dreamPeek ? s.dTilt : null; }   // 🫧 꿈으로 본 변신 힌트 · 기울인 모습(변신하면 지움)
      if (s.came && typeof s.came === "object" && typeof s.came.home === "string") u.came = { home: s.came.home.slice(0, 12), kind: typeof s.came.kind === "string" ? s.came.kind.slice(0, 16) : "traveler" };   // 손님에서 주민이 된 갈매미
      const no = +String(u.unitId).slice(1); if (no >= this.nextGullNo) this.nextGullNo = no + 1;
      this.formsSeen.add(def.name);
    });
  }
  addUnit(def, i, x, z, r = this.rnd, opts = {}) {
    const s = createUnitAIState(opts.id ?? `u${i + 1}`, opts.name ?? def.name, x, z, 0.5 + r() * 2, def.name); s.scale = def.scale;
    J.assignJob(s); if (opts.job && JOBS[opts.job]) { s.job = opts.job; s.rarity = opts.rarity && RARITY[opts.rarity] ? opts.rarity : "common"; if (opts.tribe) s.tribe = opts.tribe; }   // 직업은 저장값(필요에 따라 맡긴 직업은 모습에서 다시 셀 수 없음) · 없으면 모습에서
    else if (opts.rarity && RARITY[opts.rarity]) s.rarity = opts.rarity;
    s.full = 55 + r() * 35; initMind(s, r);                                    // 직업·희귀도, 처음 포만감, 욕구·취향·친구
    if (!opts.restoring) this.evoDay ??= newsDay(this.time);                   // 변신 판정 날짜의 시작점(첫 갈매미가 온 날)
    s.disp = opts.disp ?? null; s.growth = {}; s.bornDay = opts.bornDay ?? newsDay(this.time); s.evo = opts.evo ?? null; s.title = null; s.guess = null;   // 숨은 성향 · 자란 방식 · 온 날 · 변신(evolve.js)
    s.coins = 0; s.inv = E.newBag(); s.home = null; s.stash = {};              // 돈·가방·내 집·소지품(잡거나 주운 것, belongings.js)
    s.dutyLog = DU.newDutyLog();                                                // 🎓 역할별 근무일 · 오늘 자리 초(world/duty.js 전직)
    s.loan = null; s.wageOwed = 0; s.loanRefused = false;                       // 집 대출 { left, per } · 밀린 품삯 · 금고가 비어 대출을 거절당함(bank.js)
    s.bond = 0; s.bondGifts = 0; s.petDay = 0; s.petN = 0; s.petAt = 0; s.cheer = 0;        // 나와의 정 · 받은 답례 수 · 쓰다듬은 날(실제 날짜 열쇠, petKey)과 그날 횟수 · 마지막으로 쓰다듬은 실제 시각(ms)
    s.careAt = null; s.fadeN = 0; s.taste = {};                                 // 마지막으로 돌본 실제 시각(없으면 처음 볼 때부터 셈) · 옅어진 번 수 · 알게 된 취향(bond.js)
    s.lv = LV.newLeave();                                                       // 🧳 떠남 상태(적응 기간은 소환·정착 때만 startAdjust)
    s.raw = { wood: 0, stone: 0, iron: 0 }; s.goods = { wood: 0, stone: 0, iron: 0 };   // 예전 상인 가방(상인 B안 뒤로는 늘 비어 있음, 옛 저장을 읽을 때만 retireMerchants가 가방으로 옮김)
    s.clothes = []; s.wear = CLO.emptyWear();                                   // 가진 옷 · 입은 옷(clothes.js)
    if (this.profiles) this.applyProfile(s);
    this.units.push(s); return s;
  }
  // ---- 인구 = 집 수(population.js): 공식은행이 있는 섬에서는 다 지은 집 한 채당 갈매미 한 마리까지만 부를 수 있음
  /** 화면용: 지금 🥚 소환할 수 있는가와 까닭(난수 안 씀).
   *  { can, count(지금 부를 수 있는 마릿수), reason(못 부를 때 한국어 글, 부를 수 있으면 ""), houses(다 지은 보통 집), gulls(보통 갈매미), free(남은 집 자리), left(아직 안 온 갈매미 수),
   *    next(다음에 올 갈매미 이름, 무작위면 null), candidates(올 수 있는 이름들), needHouse, needGiantHouse, gated(집 수 규칙이 켜진 섬인가) } */
  summonInfo() { return P.summonInfoFor(this.units, [...this.buildings.values()].filter(b => this.isDone(b)), this.economy, this.maxGulls ?? P.MAX_GULLS); }
  /** 🥚 소환: 지금 올 수 있으면(집 자리가 있으면) 🥚 기본 갈매미 하나를 광장 근처에 부름. 숨은 성향은 섬 씨앗의 덱 차례(evolve.js dispFor), 직업은 필요한 것부터, 이름은 풀에서.
   *  못 부르면 null(집이 모자라면 "summonBlocked"를 알리고, 밖에 있는 갈매미 하나가 말풍선으로 알려 줌) */
  summon() {
    const info = this.summonInfo();
    if (!info.can) {
      if (info.left) { const who = this.units.find(u => !u.insideBuildingId); if (who) emote(who, "🏠 집이 더 있어야 친구가 올 텐데", 2.6); this.emit("summonBlocked", info); }
      return null;
    }
    const def = UNITS[0];                                                            // 언제나 🥚 기본 모습(evolve.js) · 직업은 필요한 것부터(population.js jobForSummon)
    let spot = null;
    const c = this.center, d0 = this.wild ? 4 : 1;                                   // 넓은 섬은 은행 앞쪽
    for (let k = 0; k < 20 && !spot; k++) { const a = this.rnd() * Math.PI * 2, d = d0 + this.rnd() * 3; spot = nearestWalkable(this.grid, Math.floor(c.x + Math.cos(a) * d), Math.floor(c.z + 3 + Math.sin(a) * d), 4); }
    if (!spot) return null;
    const u = this.addUnit(def, 0, spot[0] + 0.5, spot[1] + 0.5, this.rnd, { id: `u${this.nextGullNo++}`, name: this.newName(), job: info.nextJob, rarity: "common", tribe: "태초", disp: EV.dispFor(this.seed ?? 7, this.gullsMade) });
    this.gullsMade++; this.formsSeen.add(def.name); LV.startAdjust(u);           // 🧳 새로 온 갈매미: 적응 기간
    u.y = this.standHeight(u.x, u.z); emote(u, "안녕!", 2.2);
    for (const o of this.units) if (o !== u && !o.insideBuildingId && Math.hypot(o.x - u.x, o.z - u.z) < 9) o.curious = { x: u.x, z: u.z, kind: "drop" };   // 둘레 갈매미가 쳐다봄
    this.migrateLate(); this.emit("unitAdded", u); return u;
  }

  /** 모델 정보(web/village/models/chars.json)로 몸 크기와 걷기·달리기 속도(칸/초)를 맞춘다. */
  applyCharacterProfiles(chars, walkScale, runScale) {
    this.profiles = { chars, walkScale, runScale };                              // 나중에 소환되는 갈매미에도 씀
    this.units.forEach(u => this.applyProfile(u));
  }
  applyProfile(u) {
    const { chars, walkScale, runScale } = this.profiles, f = EV.formOf(u), i = UNITS.findIndex(d => d.name === f);
    const c = chars.find(c => c.name === f) || chars[Math.max(0, i) % chars.length]; if (!c) return;   // 모습으로 찾음(이름은 덮어쓰지 않음 · 직업도 그대로)
    u.scale = c.scale; u.height = c.height * c.scale;
    u.walkSpeed = c.walk * walkScale * c.scale * SPEED_BOOST; u.runSpeed = c.run * runScale * c.scale * SPEED_BOOST;
  }

  // ---- 씨앗(잔디밭에서 쪼아 먹음)
  addSeed(x = null, z = null) {
    return null;                                                                  // 씨앗은 없앰(음식은 농부·어부·바닷가). 아래는 예전 코드
    for (let k = 0; k < 40 && x === null; k++) {                         // 가운데 평야의 빈 잔디 칸
      const span = this.grid.w * (this.wild ? 0.8 : 0.32), gx = Math.floor(this.grid.w / 2 - span / 2 + this.rnd() * span), gz = Math.floor(this.grid.h / 2 - span / 2 + this.rnd() * span), c = this.grid.get(gx, gz);   // 넓은 섬은 섬 전체 잔디밭
      if (c && !c.occupiedId && !this.grid.isWater(gx, gz) && c.elevation === 0 && !this.seeds.some(s => s.x === gx && s.z === gz)) { x = gx; z = gz; }
    }
    if (x === null) return null;
    const s = { id: this.seedId++, x, z, ox: 0.2 + this.rnd() * 0.6, oz: 0.2 + this.rnd() * 0.6, claimed: null };
    this.seeds.push(s); this.emit("seedAdded", s); return s;
  }
  eatSeed(s, u = null) {
    const i = this.seeds.indexOf(s); if (i < 0) return false;
    if (u) u.full = Math.min(J.FULL_MAX, (u.full ?? 80) + (this.seedFood ?? 12));
    this.seeds.splice(i, 1); this.res.eaten++; this.emit("seedRemoved", s);
    return true;
  }

  // ---- 밥: 음식 1을 먹으면 포만감 +35(음식이 넉넉하면 배가 덜 고파도 먹어서 너무 부를 수 있음)
  eatFood(u) {
    if (this.economy && u.inv) {                                                     // 경제가 있으면 자기 가방에서(음식 +35, 물고기 +30)
      const k = u.inv.food > 0 ? "food" : u.inv.fish > 0 ? "fish" : null; if (!k) return false;
      u.fullBefore = u.full ?? 80; u.inv[k]--; u.full = Math.min(J.FULL_MAX, (u.full ?? 80) + (k === "food" ? E.FOOD_FULL : E.FISH_FULL)); this.emit("ate", u); return true;
    }
    if (this.res.food < 1) return false;
    u.fullBefore = u.full ?? 80; this.res.food--; u.full = Math.min(J.FULL_MAX, (u.full ?? 80) + E.FOOD_FULL); this.emit("ate", u); return true;
  }

  // ---- 🍳 요리(world/cooking.js): 가방의 날것 하나를 조리해 먹음(같은 재료로 포만감 × COOK_MULT). 돈은 안 움직임. 먹었으면 요리(DISHES 줄), 아니면 null
  cookMeal(u) {
    if (!this.economy || !u?.inv) return null;
    const k = CK.rawPick(u); if (!k) return null; const dish = CK.DISHES[k];
    u.fullBefore = u.full ?? 80; u.inv[k]--; u.full = Math.min(J.FULL_MAX, (u.full ?? 80) + dish.full);
    this.emit("ate", u); this.emit("cooked", { u, dish, raw: k }); return dish;
  }
  /** 이 갈매미가 쓸 수 있는 부엌: 내 집(오븐 가구가 있으면, home: true) · 다 지은 카페·베이커리. 가까운 차례 */
  kitchensFor(u) {
    const out = [];
    for (const b of this.buildings.values()) {
      if (!this.isDone(b) || !b.door) continue;
      if (BUILDINGS[b.defId]?.house && HM.livesIn(b, u) && F.allFurniture(b).some(o => o.id === "oven")) out.push({ b, home: true });
      else if (CK.KITCHEN_DEFS.has(b.defId)) out.push({ b, home: false });
    }
    const d = k => Math.hypot(k.b.door.x + 0.5 - u.x, k.b.door.z + 0.5 - u.z);
    return out.sort((a, b) => d(a) - d(b));
  }

  // ---- 경제: 공식은행(발행)·시장(회수)·물물교환
  get economy() { return !!this.bankB(); }
  bankB() { for (const b of this.buildings.values()) if (BUILDINGS[b.defId].bank && this.isDone(b)) return b; return null; }
  marketB() { for (const b of this.buildings.values()) if (BUILDINGS[b.defId].market && this.isDone(b)) return b; return null; }
  /** 얻은 물건: 경제가 있으면 그 갈매미 가방, 없으면(예전 섬) 마을 창고 */
  gain(u, item, n) {
    if (this.economy && u && u.inv) { u.inv[item] = (u.inv[item] || 0) + n; if (n > 0 && MON.MADE_VAL[item] && this.bank.mon) this.bank.mon.made += MON.MADE_VAL[item] * n; }   // 만든 물건(물가 식의 분모, monetary.js)
    else this.res[item] = (this.res[item] || 0) + n;
  }
  /** 은행이 갈매미에게 주는 돈. 중앙은행이 켜진 섬은 새로 찍지 않고 금고에서(있는 만큼, 장부 grant), 꺼진 예전 규칙만 새 돈. 실제로 준 돈을 돌려줌 */
  issue(u, coins) {
    if (this.monOn()) return this.payOut(u, coins, "grant");
    u.coins = (u.coins || 0) + coins; this.bank.issued += coins; return coins;
  }
  /** 금고 → 갈매미. key: 장부 칸 "buy"(물건을 사 줌) | "grant"(축하금 등). keep: 금고에 품삯·설계비 몫(BUY_KEEP × P)을 남기고 그 위로만(플레이어가 누르는 🎁 나눠주기만 false). 실제로 낸 돈 */
  payOut(u, coins, key = "grant", keep = true) {
    const bk = this.bank, n = Math.max(0, Math.min(Math.floor(coins || 0), Math.floor(bk.vault - (keep ? this.vaultKeep() : 0)))); if (!(n > 0)) return 0;
    bk.vault -= n; if (key === "buy") bk.bought += n; else bk.granted += n; this.led(key, n); u.coins = (u.coins || 0) + n; this.checkLow(); return n;
  }
  /** 공사 웃돈 품삯(값 없는 건설): 놓을 때 금고에서 아무것도 안 나감. 예전 설계비만큼(b.bonus)을 공사가 나아간 만큼 실제로 망치질한 갈매미에게 품삯에 얹어 줌.
   *  지금까지 줄 몫 = 다 지었으면 전부, 아니면 floor(bonus × hits ÷ need) → 이번 몫 = 그 값 − 이미 준 몫(b.bonusPaid). 금고가 모자라면 기본 품삯과 함께 밀림(payWage) */
  bonusDue(b, hits = b?.hits) {
    if (!(b?.bonus > 0)) return 0;
    const to = hits >= b.need ? b.bonus : Math.floor(b.bonus * hits / b.need);
    return Math.max(0, to - (b.bonusPaid || 0));
  }
  takeBonus(b) { const n = this.bonusDue(b); if (n) b.bonusPaid = (b.bonusPaid || 0) + n; return n; }
  /** 예전 저장(값 없는 건설 전): 금고가 맡아 둔 설계비(feeHeld, 아직 아무 갈매미에게도 안 감)는 돈의 합에 들어 있던 돈 → 사라지거나 두 번 나가지 않게.
   *  · 짓는 중: 금고로 되돌리고 같은 값을 웃돈 품삯(b.bonus)으로 → 결국 짓는 갈매미에게 한 번만 감
   *  · 다 지음(예전 ⚡ 완공 저장): 예전 규칙대로 그 건물을 짓는 직업 갈매미에게(없으면 금고로)
   *  이미 건축가에게 간 설계비(feeTo)는 그대로 두고 웃돈도 없음(두 번 주지 않음) · 철거 환불도 없음 */
  heldFeesFromSave(list) {
    for (const [b, fee] of list) {
      if (!(fee > 0)) continue;
      if (!this.isDone(b)) { this.bank.vault += fee; this.bank.fees = Math.max(0, this.bank.fees - fee); b.bonus = (b.bonus || 0) + fee; continue; }
      const job = BUILDINGS[b.defId]?.builtBy || "builder", t = this.units.find(u => u.job === job) || this.units.find(u => u.job === "builder" || u.job === "carpenter") || this.units[0];
      if (t) t.coins = (t.coins || 0) + fee; else this.bank.vault += fee;
    }
  }
  // ---- 🪵 원자재 매입(상인 B안): 상인 직업 없음. 나무·돌·철을 든 갈매미가 은행 창구(시장 당번이 근무 중이면 시장 창구)에서 바로 팖 → 은행 창고(공사 재료)로.
  //  · 값: 원자재 기본값(2·3·6) × 물가 × 창고 배수(E.marketPrice: 은행 창고에 많이 쌓인 것은 싸게, 모자라면 비싸게) = this.prices[k](5초마다 updatePrices)
  //  · 중앙은행이 켜진 섬: 금고에서, 오늘 매입 예산(monLeft)과 금고 여윳돈(금고 − BUY_KEEP × P) 안에서만(buyLeft). 못 산 것은 가방에 남고 다음 날 팖(벌점 없음)
  //  · 중앙은행이 없는 섬(bank.mon == null, 옛 규칙): 예전 은행 팔기처럼 원자재 값(E.BANK_BUY 2·3·6)을 새 돈으로(issue)
  //  · 다듬기(원자재 → 가공품)는 없음: 산 그대로 공사 재료
  /** 지금 원자재를 받는 창구: 시장 당번이 근무 중인 시장이 있으면 그 시장, 아니면 은행(은행이 없으면 시장). 없으면 null */
  rawCounter() {
    for (const b of this.markets()) { const k = this.keeperOf(b); if (k && this.onShiftNow(k)?.b === b) return b; }
    const bk = this.bankB(), mk = this.marketB(); return [bk, mk].find(b => b && this.isOpen(b)) || null;   // 🕘 닫힌 창구는 안 씀(hours.js)
  }
  /** 원자재 1개 매입 값(물가·창고 배수를 곱한 오늘 값) */
  rawPrice(k) { return this.prices[k] ?? this.rawBase(k); }
  /** 갈매미 AI: 원자재를 팔러 가도 될까 = 가방의 원자재 중 오늘 남은 예산·금고 여윳돈으로 1개라도 살 수 있는 게 있음(없으면 헛걸음하지 않고 다음 날 팖) */
  rawCanSell(u) {
    if (!(E.total(E.rawOf(u)) > 0)) return false; if (!this.monOn()) return true;
    const left = this.buyLeft(); return E.RAW.some(k => (u.inv[k] || 0) > 0 && this.rawPrice(k) <= left);
  }
  /** 원자재 팔기(은행·시장 창구): 은행 창고에 적은 것부터 산다. { items, coins } */
  sellRaw(u) {
    const items = { wood: 0, stone: 0, iron: 0 }; let coins = 0;
    const at = (u.insideBuildingId && this.buildings.get(u.insideBuildingId)) || this.rawCounter();
    if (this.monOn()) {
      const mon = this.bank.mon, left0 = this.monLeft(); let left = this.buyLeft();
      for (const k of [...E.RAW].sort((a, b) => (this.res[a] || 0) - (this.res[b] || 0))) {   // 창고에 적은 것부터(예산이 작은 날에도 돌·철이 들어오게)
        const price = this.rawPrice(k), can = Math.min(u.inv[k] || 0, Math.floor(left / price)); if (!(can > 0)) continue;
        items[k] = can; coins += can * price; left -= can * price; u.inv[k] -= can; this.res[k] = (this.res[k] || 0) + can;
      }
      mon.left = left0 - coins; mon.used += coins;
      if (coins) this.payOut(u, coins, "buy");
      if (!mon.flags.cap && left < Math.min(...E.RAW.map(k => this.rawPrice(k)))) { mon.flags.cap = 1; this.emit("capFull", { cap: mon.cap }); }
    } else {
      for (const k of E.RAW) { const n = u.inv[k] || 0; if (!n) continue; items[k] = n; coins += n * E.BANK_BUY[k]; u.inv[k] = 0; this.res[k] = (this.res[k] || 0) + n; }
      if (coins) this.issue(u, coins);
    }
    this.noteRaw(u, items, coins, at);
    const o = at?.door || u, dist = b => Math.hypot(b.door.x - o.x, b.door.z - o.z);
    const st = E.total(items) > 0 ? this.storeBs().filter(b => this.matRoom(b) > 0).sort((a, b) => dist(a) - dist(b) || String(a.id).localeCompare(String(b.id)))[0] : null;   // 🏚️ 산 재료는 창구에서 가장 가까운 자리 있는 저장고로(자리만큼, 나머지는 은행 창고) → 건축가가 가까운 창고에서 꺼내 감
    const put = st ? this.matPut(st, items) : null; if (put && Object.keys(put).length) this.emit("storeMat", { u, b: st, items: put });
    this.emit("market", { u, kind: "sell", items, coins, wh: true, b: at || null, at: at ? CT.counterKind(BUILDINGS[at.defId]) : null }); return { items, coins };
  }
  /** 오늘 원자재 매입 기록(시장·은행 카드 「오늘 산 재료」, 저장 안 함: 다시 열면 그날 0부터) */
  noteRaw(u, items, coins, at) {
    const d = newsDay(this.time); let t = this.rawToday; if (!t || t.d !== d) t = this.rawToday = { d, n: 0, coins: 0, items: { wood: 0, stone: 0, iron: 0 }, who: [], at: { bank: 0, market: 0 } };
    const n = E.total(items); if (!(n > 0)) return;
    for (const k of E.RAW) t.items[k] += items[k] || 0; t.n += n; t.coins += coins;
    const kind = at ? CT.counterKind(BUILDINGS[at.defId]) : null; if (kind) t.at[kind] += n;
    const w = t.who.find(x => x.id === u.unitId); if (w) { w.n += n; w.coins += coins; } else t.who.push({ id: u.unitId, name: u.name, n, coins });
  }
  /** 오늘 원자재 매입 { n, coins, items, who: [{ name, n, coins }], at: { bank, market } }(없으면 0) */
  rawTodayInfo() { const d = newsDay(this.time), t = this.rawToday; return t && t.d === d ? t : { d, n: 0, coins: 0, items: { wood: 0, stone: 0, iron: 0 }, who: [], at: { bank: 0, market: 0 } }; }
  /** 옛 저장의 상인 갈매미(상인 B안): 갈매미는 그대로 두고 직업만 바꿈(가장 적은 직업, population.js jobForMerchant). 상인 가방의 원자재·가공품은 그 갈매미 가방(원자재)으로 → 창구에서 팖 */
  retireMerchants() {
    const done = [...this.buildings.values()].filter(b => this.isDone(b)), out = [];
    for (const u of this.units) {
      if (u.job !== "merchant") continue;
      u.job = P.jobForMerchant(this.units, P.placesOf(done), EV.formJob(EV.formOf(u)));
      for (const k of E.RAW) { const n = (u.raw?.[k] || 0) + (u.goods?.[k] || 0); if (n) u.inv[k] = (u.inv[k] || 0) + n; }
      u.raw = { wood: 0, stone: 0, iron: 0 }; u.goods = { wood: 0, stone: 0, iron: 0 };
      if (u.insideAct === "merchant" || u.insideAct === "process") { u.insideAct = null; u.timer = 0; }   // 시장 안에서 일하던 채로 저장됨 → 그냥 나옴
      if (u.state === UnitState.Trade || u.state === UnitState.GoTrade) { u.state = UnitState.Idle; u.timer = 0; u.path = null; }
      u.processing = false; out.push(u);
    }
    return out;
  }
  /** 금고가 저절로 나가는 돈(매입·이자·축하금)을 내고도 남기는 돈 = BUY_KEEP × P(중앙은행이 꺼졌으면 0) */
  vaultKeep() { return this.monOn() ? MON.BUY_KEEP * this.bank.mon.P : 0; }
  /** 지금 가공품을 살 수 있는 돈 = min(오늘 남은 예산, 금고 − BUY_KEEP × P) */
  buyLeft() { return MON.payableOf(this.monLeft(), this.bank.vault, this.bank.mon.P); }
  /** 농부·어부에게서 음식 1개 사기(파는 쪽은 먹을 것 FOOD_KEEP개는 남김) */
  buyFoodFrom(buyer, seller) {
    const price = this.foodPrice();
    if (!E.isProducer(seller) || seller === buyer || E.meals(seller) <= E.FOOD_KEEP || (buyer.coins || 0) < price) return false;
    const k = seller.inv.food > 0 ? "food" : "fish"; seller.inv[k]--; buyer.inv[k]++;
    buyer.coins -= price; seller.coins = (seller.coins || 0) + price;
    this.emit("foodSale", { buyer, seller, k, price }); return true;
  }
  /** (예전 방식) 공식은행에 팔기: 자재 전부 + 남는 먹을 것 → 새 돈, 물건은 은행 창고로 */
  sellToBank(u) {
    const items = E.sellable(u), coins = E.valueOf(items);
    for (const k of E.ITEMS_ORDER) { if (!items[k]) continue; u.inv[k] -= items[k]; this.res[k] = (this.res[k] || 0) + items[k]; }
    if (coins) this.issue(u, coins);
    this.emit("bank", { u, items, coins }); return { items, coins };
  }
  /** 공사 한 바퀴 품삯: 금고에서(새로 찍지 않음). 금고가 모자라거나 이미 밀린 게 있으면 밀림(일은 계속) → 금고에 돈이 들어오면 나눠 갚음.
   *  b가 갈매미 주문 공사(b.order)면 금고가 아니라 주문한 갈매미 돈에서(payOrder), 다 지었으면 남은 돈을 돌려줌. site: 공사 한 바퀴(웃돈 몫을 얹음, unitBrain) */
  payWage(u, b = null, site = false) {
    if (!this.economy || !u) return;
    if (b?.order || b?.orderBy != null) { const n = this.payOrder(b, this.wage()); u.coins = (u.coins || 0) + n; if (b.order && this.isDone(b)) this.settleOrder(b); return; }   // 이미 정산된 주문 공사(orderBy)의 마지막 품삯도 금고가 아니라 주문한 갈매미 지갑에서(주문 공사엔 웃돈 없음)
    const WG = this.wage() + (site ? this.takeBonus(b) : 0);                      // 품삯 = round(2 × 물가) + 공사 웃돈 몫(공사 바퀴만)
    this.settleOwed();
    if (this.bank.vault >= WG && !(u.wageOwed > 0)) { this.bank.vault -= WG; this.bank.wages += WG; this.led("wages", WG); u.coins = (u.coins || 0) + WG; this.emit("wage", { u, b, n: WG }); this.checkLow(); return; }   // wage: 금고 칩 −n·공사장 위 🪙−n(ui/vaultFx.js · 밀린 품삯 갚기는 wagePaid)
    u.wageOwed = (u.wageOwed || 0) + WG; this.bank.owed += WG;
    emote(u, "품삯이 밀렸어…", 2); this.emit("wageOwed", { u, n: WG, b }); this.vaultShort("wage", u);
  }
  /** 시장에서 낸 돈: 모두 금고로(회수). 상인 몫은 없음(상인 B안, 시장 당번은 자리에 있는 시간으로 품삯) */
  pay(u, price, part = null) { u.coins -= price; this.deposit(price, "returned", part); }

  // ---- 갈매미 주문 공사(improve.js orderDeco): 주문한 갈매미가 놓을 때 맡긴 돈(b.order.left)으로 품삯·자재값을 냄. 금고는 품삯을 내지 않음
  /** 주문 열기: 갈매미 돈에서 cost를 떼어 공사장에 맡김 */
  openOrder(b, u, cost) { cost = Math.max(0, Math.min(cost, u.coins || 0)); u.coins -= cost; b.order = { by: u.unitId, left: cost }; }
  /** 주문 공사에서 n을 냄: 맡긴 돈 먼저, 모자라면 주문한 갈매미 지갑에서(있는 만큼). 실제로 낸 돈을 돌려줌 */
  payOrder(b, n) {
    const o = b.order || (b.orderBy != null ? { by: b.orderBy, left: 0 } : null); if (!o || !(n > 0)) return 0;   // 정산이 끝난 주문(orderBy)은 맡긴 돈 0 → 지갑에서
    let paid = Math.min(n, o.left); o.left -= paid;
    if (paid < n) { const by = this.units.find(x => x.unitId === o.by), more = by ? Math.min(n - paid, Math.max(0, by.coins || 0)) : 0; if (more) { by.coins -= more; paid += more; } }
    if (paid < n) o.unpaid = (o.unpaid || 0) + (n - paid);                    // 거의 안 생김(맡긴 돈에 여유를 둠): 그만큼 덜 받음, 금고는 대신 내지 않음
    return paid;
  }
  /** 주문 공사의 자재값(시장 값 MARKET_BUY): 은행 창고에서 쓴 것은 금고로, 짓는 갈매미 가방에서 쓴 것은 그 갈매미에게 */
  orderMaterials(b, builder, mine = {}, ware = {}) {
    if (!b?.order || !this.economy) return;
    const val = o => E.RAW.reduce((s, k) => s + (o[k] || 0) * E.MARKET_BUY[k], 0);
    const w = this.payOrder(b, val(ware)); if (w) this.deposit(w);
    const m = this.payOrder(b, val(mine)); if (m && builder) builder.coins = (builder.coins || 0) + m;
  }
  /** 주문 끝(다 지음·철거): 남은 맡긴 돈을 주문한 갈매미에게 돌려줌(그 갈매미가 없으면 금고로) */
  settleOrder(b) {
    const o = b.order; if (!o) return; b.order = null; b.orderBy = o.by;       // orderBy: 정산 뒤에 치르는 품삯(다 짓고 마지막 바퀴가 끝나기 전에 날이 바뀐 경우)도 금고가 내지 않게
    if (!(o.left > 0)) return; const by = this.units.find(x => x.unitId === o.by);
    if (by) by.coins = (by.coins || 0) + o.left; else this.deposit(o.left);
  }

  // ---- 은행 금고(bank.js): 금고 = 플레이어 돈
  /** 오늘 장부 칸에 더함(최근 LEDGER_DAYS일) */
  led(key, n) {
    const d = newsDay(this.time), L = this.bank.ledger; let e = L[L.length - 1];
    if (!e || e.day !== d) { e = BK.ledgerDay(d); L.push(e); while (L.length > BK.LEDGER_DAYS) L.shift(); }
    e[key] = (e[key] || 0) + n;
  }
  /** 금고에 돈이 들어옴: kind "returned"(갈매미가 낸 돈) | "tax". part: returned 안의 몫 칸(BK.LEDGER_PARTS — house·repay·clinic·clothes·shop, 없으면 '그 밖'),
   *  장부 화면이 나눠 보이려고 적을 뿐 금고·returned 합은 몫과 상관없이 같음. 들어올 때마다 밀린 품삯부터 갚음 */
  deposit(n, kind = "returned", part = null) {
    if (!(n > 0)) return;
    this.bank.vault += n; if (kind === "tax") { this.bank.taxed += n; this.led("tax", n); } else { this.bank.returned += n; this.led("returned", n); if (BK.LEDGER_PARTS.includes(part)) this.led(part, n); }
    if (this.bank.vault >= BK.VAULT_REARM) this.bank.low = 0;
    this.settleOwed();
  }
  /** 밀린 품삯 갚기: 갈매미 순서대로 금고가 허락하는 만큼(나눠 갚기). 다 갚고 금고가 차면 바닥 사태가 끝남 */
  settleOwed() {
    const bk = this.bank; let paid = 0;
    for (const u of this.units) {
      const n = Math.min(u.wageOwed || 0, Math.floor(bk.vault)); if (!(n > 0)) continue; paid += n;
      bk.vault -= n; bk.wages += n; bk.owed -= n; this.led("wages", n); u.coins = (u.coins || 0) + n; u.wageOwed -= n;
      if (!u.insideBuildingId) emote(u, `밀린 품삯 받았다! 🪙${n}`, 2); this.emit("wagePaid", { u, n });
    }
    if (paid) this.checkLow();                                                     // 밀린 품삯을 갚아 30 아래로 내려가도 알림
    if (bk.need && (bk.vault >= bk.need || !this.units.some(u => u.loanRefused))) { bk.need = 0; for (const u of this.units) u.loanRefused = false; }   // 거절한 대출만큼 차면 다시 빌려줄 수 있음
    if (bk.short && bk.owed <= 0 && bk.vault >= BK.VAULT_LOW) { bk.short = 0; this.emit("vaultOk", { vault: Math.floor(bk.vault) }); }
  }
  /** 금고 바닥 사태(품삯 밀림, 또는 금고가 VAULT_LOW 아래일 때 대출 거절). 소식지는 사태마다 한 번. 밀린 품삯이 없고 금고가 VAULT_LOW만큼 차면 끝남 */
  vaultShort(kind, u = null) {
    const bk = this.bank;
    if (bk.short) return; bk.short = 1; this.emit("vaultShort", { kind, u });
  }
  /** 금고가 줄었을 때: VAULT_LOW 아래로 처음 내려가면 알림(VAULT_REARM만큼 차면 다시 알림) */
  checkLow() { const bk = this.bank; if (this.economy && !bk.low && bk.vault < BK.VAULT_LOW) { bk.low = 1; this.emit("vaultLow", { vault: Math.floor(bk.vault) }); } }
  /** 화면용: "ok" | "low" | "empty" */
  vaultState() { const bk = this.bank; return bk.short || bk.vault < E.WAGE ? "empty" : bk.vault < BK.VAULT_LOW ? "low" : "ok"; }
  /** 값 없는 건설: 이 건물 공사의 웃돈 품삯 = 예전 설계비(기본값 × 성장 배수 × 물가, 경제가 없으면 0). 놓을 때 금고에서 안 나가고 짓는 갈매미에게 바퀴마다 나눠 감(takeBonus) */
  bonusFor(defId) { return this.economy ? BK.scaled(BK.feeOf(defId), this.priceMult()) : 0; }
  /** 공사 남은 기본 품삯 어림: 남은 바퀴(보통 건축가 망치 힘) × 지금 품삯 */
  baseWagesLeft(need, hits = 0) { return Math.ceil(Math.max(0, need - hits) / (3 * BUILD_SPEED.common) - 1e-9) * this.wage(); }
  /** 화면용: 이 건물 공사가 끝까지 줄 품삯 합(기본 + 웃돈) */
  siteWageFor(defId) { if (!this.economy) return 0; const def = BUILDINGS[defId]; return this.baseWagesLeft(3 * (def.work ?? def.footprint.w * def.footprint.d)) + this.bonusFor(defId); }
  /** 짓는 중인 공사장들이 앞으로 금고에서 줄 품삯 합(갈매미 주문 공사는 빼고) */
  siteWagesLeft() {
    let n = 0; for (const b of this.buildings.values()) if (!this.isDone(b) && !b.order && b.orderBy == null && !BUILDINGS[b.defId].fixed) n += this.baseWagesLeft(b.need, b.hits) + Math.max(0, (b.bonus || 0) - (b.bonusPaid || 0));
    return n;
  }
  /** 금고가 앞으로 댈 품삯 = 밀린 품삯 + 짓는 중 공사 품삯 */
  wagePending() { return this.bank.owed + this.siteWagesLeft(); }
  /** 화면용 경고: 금고가 앞으로 댈 품삯 + 이번 공사 품삯(extra)이 금고보다 많음 → 품삯이 밀릴 수 있음(놓기는 막지 않음) */
  wageShort(extra = 0, pend = this.wagePending()) { return !!this.economy && pend + extra > this.bank.vault; }
  /** 물가에 세는 다 지은 집·시설 수(bank.js growthCounts) */
  growthCount() { let n = 0; for (const b of this.buildings.values()) if (this.isDone(b) && BK.growthCounts(BUILDINGS[b.defId])) n++; return n; }
  /** 지금 물가 배수(경제가 없으면 1). 설계비·집값에 곱함 */
  priceMult() { if (!this.economy) return 1; const g = this.growthMult(); return this.monOn() ? Math.round(g * this.bank.mon.P * 100) / 100 : g; }
  /** 마을 성장 배수(등급·집·시설 수)만: 화면의 '마을 성장'(priceInfo). 설계비·집값은 이것 × 물가 P(priceMult) */
  growthMult() { return this.economy ? BK.priceMult(this.rank, this.growthCount()) : 1; }
  /** 화면용 물가 정보: { mult, rank, n, free, rankPart, buildPart, cap, nextAt }. nextAt = 다음 집·시설 몇 채째부터 오르는지(최대면 null) */
  priceInfo() {
    const rank = this.rank || 0, n = this.growthCount(), mult = this.growthMult();
    return { mult, rank, n, free: BK.PRICE_FREE, rankPart: +BK.rankPartOf(rank).toFixed(2), buildPart: +BK.buildPartOf(n).toFixed(2),
      cap: BK.PRICE_CAP, nextAt: mult >= BK.PRICE_CAP ? null : Math.max(n, BK.PRICE_FREE) + 1 };
  }
  /** 지금 집값(물가를 곱한 값). b는 건물 또는 defId */
  housePrice(b) { const def = BUILDINGS[typeof b === "string" ? b : b?.defId]; return BK.scaled(def?.price || 30, this.priceMult()); }
  /** 집 거래 판단 { ok, price, down, loan, reason }(난수 안 씀). 값은 지금 물가로 */
  houseDeal(u, b) {
    if (this.monOn()) return BK.houseDealFor(this.housePrice(b), (u.coins || 0) + (u.saved || 0), this.bank.vault, true, MON.downShare(this.rateNow() / 100));   // 예금도 집값에 씀 · 계약금 비율은 오늘 기준금리를 따라감(공사 수요 길, rate.js downShareOf)
    return BK.houseDealFor(this.economy ? this.housePrice(b) : BUILDINGS[b.defId].price || 30, u.coins, this.bank.vault, this.economy);
  }
  /** 화면용: 갈매미 대출 { left, per, days } 또는 null */
  loanInfo(u) { const l = u?.loan; return l && l.left > 0 ? { left: l.left, per: l.per, days: Math.ceil(l.left / l.per) } : null; }
  /** 대출 거절 표시(금고가 거절한 대출만큼 찰 때까지 한 마리 한 번): 말풍선 · 만족도(roads.js). 금고가 VAULT_LOW보다 적을 때만 바닥 사태(금고가 넉넉한데 비싼 집 하나가 거절된 건 사태가 아님) */
  refuseLoan(u, deal) {
    if (u.loanRefused) return; u.loanRefused = true; const bk = this.bank; bk.need = Math.max(bk.need || 0, deal.loan + BK.LOAN_RESERVE);
    emote(u, "은행에 돈이 없대…", 2.5); this.emit("loanRefused", { u, loan: deal.loan }); if (bk.vault < BK.VAULT_LOW) this.vaultShort("loan", u);
  }
  /** 마을 날이 바뀔 때 한 번(난수 안 씀): 대출 상환을 먼저 받고(이자는 collectDues가 다 갚은 날에만), 남은 돈으로 세금 */
  stepBank() {
    const bk = this.bank, d = newsDay(this.time); if (d === bk.day) return;
    const prev = bk.day; bk.day = d; if (!this.economy) return;
    const mon = this.monOn() ? bk.mon : null;
    for (const b of this.buildings.values()) if (b.order && this.isDone(b)) this.settleOrder(b);   // 다 지었는데 마지막 품삯 전에 일이 끊긴 주문 공사: 남은 돈 돌려줌
    const { total, n } = this.collectDues(true);
    this.emit("tax", { total, n });
    if (mon) this.stepMon(d);
  }
  /** 마을 하루치 집값 갚기와 세금(stepBank · 다녀온 사이 applyAway가 같이 씀, 난수 안 씀). talk: 밖에 있는 갈매미가 말풍선으로 알림.
   *  돌려주는 값: { total 세금, n 낸 갈매미 수, repaid 갚은 집값 } */
  collectDues(talk = true) {
    const bk = this.bank; let total = 0, n = 0, repaid = 0;
    for (const u of this.units) {
      const out = talk && !u.insideBuildingId; let said = false;
      if (u.loan) {
        u.loan = BK.loanDay(u.loan, this.monOn() ? this.rateNow() : null);    // 이자(밀린 몫이 없을 때만, 처음 빚의 LOAN_CAP배까지) + 오늘 몫을 밀린 몫에(bank.js)
        const k = u.loan ? BK.repayOf(u.loan, u.coins, u.saved, this.repayKeep(u)) : 0;   // 주머니(REPAY_KEEP · 옷값은 남김, repayKeep) → 모자라면 예금에서
        if (k) { this.takeRepay(u, k); repaid += k; }
        if (!u.loan) { if (talk) emote(u, "🏠 집값 다 갚았다!", 2.4); said = true; this.emit("loanPaid", { u }); }
        else if (!k && out) { emote(u, "집값은 다음에 갚을게…", 2); said = true; }
      }
      const t = BK.taxOf(u.coins, this.taxRate()); if (!t) continue;
      u.coins -= t; this.deposit(t, "tax"); total += t; n++;
      if (out && !said) emote(u, `🏦 -${t}`, 1.6);
    }
    return { total, n, repaid };
  }

  /** 대출을 갚고도 주머니에 남길 돈: REPAY_KEEP과 밥값 두 번어치 중 큰 것, 추웠던 적이 있어 다음 옷을 사야 하는 갈매미는 옷값 + 밥값 두 번어치(unitBrain이 옷을 사러 가는 문턱).
   *  낮 동안 갚기가 REPAY_KEEP 위를 5초마다 다 가져가 빚진 갈매미가 겨우내 목도리·외투를 못 사던 것을 막음(밥과 같이 옷도 빚보다 먼저) */
  repayKeep(u) {
    const cw = (u.feltCold || 0) >= 1 && this.shopB() ? CLO.nextClothes(u) : null, meals = 2 * this.foodPrice();   // 밥값 두 번어치: 물가 P가 2까지 오르면 음식 값이 10까지 → REPAY_KEEP 10이 한 끼뿐이라 늘 둘 중 큰 쪽
    return Math.max(BK.REPAY_KEEP, meals, cw ? CLOTHES[cw].price + meals : 0);
  }
  /** 대출 k 갚기(repayOf가 정한 돈): 주머니(repayKeep 위) → 모자라면 예금에서 → 금고(장부 repay) */
  takeRepay(u, k) {
    const c = Math.min(k, Math.max(0, (u.coins || 0) - this.repayKeep(u))); u.coins -= c; if (k > c) u.saved = Math.max(0, (u.saved || 0) - (k - c));
    u.loan = BK.loanPay(u.loan, k); this.bank.repaid += k; this.deposit(k, "returned", "repay");
  }
  /** 낮 동안 갚기(5초마다, 난수 안 씀): 밀린 몫이 있는 갈매미가 주머니에 repayKeep보다 많이 가지면 그만큼 바로 갚음(예금은 안 건드림).
   *  번 돈을 날이 바뀌기 전에 다 써 버려 늘 0~10닢으로 날을 넘기던 일을 막음. 다 갚으면 날이 바뀔 때처럼 말풍선 · loanPaid */
  payDueLoans() {
    if (!this.economy) return;
    for (const u of this.units) {
      const l = u.loan, keep = l && l.due > 0 ? this.repayKeep(u) : 0; if (!l || !(l.due > 0) || (u.coins || 0) <= keep) continue;
      const k = BK.repayOf(l, u.coins, 0, keep); if (!k) continue; this.takeRepay(u, k);
      if (!u.loan) { if (!u.insideBuildingId) emote(u, "🏠 집값 다 갚았다!", 2.4); this.emit("loanPaid", { u }); }
    }
  }

  // ---- 중앙은행(monetary.js): 물가 P · 🖨️ 하루 발행(가공품 매입 한도) · 🏦 금리(예금·대출) · 🎁 축하 나눠주기 · 🤖 자동
  /** 중앙은행 규칙이 켜졌나(경제 마을) */
  monOn() { return !!(this.economy && this.bank?.mon); }
  /** 지금 물가(경제가 없으면 1) */
  monP() { return this.monOn() ? this.bank.mon.P : 1; }
  /** 가공품 1개 매입 값(× 물가, 최소 2) */
  procPrice(k) { return this.monOn() ? MON.scaleP(E.BANK_PROCESSED[k], this.bank.mon.P, 2) : E.BANK_PROCESSED[k]; }
  /** 상인이 원자재를 사는 기본값(× 물가) — 시세(E.marketPrice)의 기준 */
  rawBase(k) { return this.monOn() ? MON.scaleP(E.MARKET_BUY[k], this.bank.mon.P, 1) : E.MARKET_BUY[k]; }
  /** 공사·의사 품삯(× 물가) */
  wage() { return this.monOn() ? MON.scaleP(E.WAGE, this.bank.mon.P, 1) : E.WAGE; }
  /** 오늘 남은 매입 한도(처음이면 단계 × 마릿수로 채움) */
  monLeft() { const m = this.bank.mon; if (m.left == null) { m.cap = MON.capOf(m.step, this.units.length); m.left = m.cap; m.used = 0; } return m.left; }
  /** 마을 날이 바뀔 때(stepBank 끝, 난수 안 씀): 예금 이자·옮기기 → 저녁 장보기 → 물가 → (자동이면) 발행 단계 → 오늘 한도 채우기 */
  stepMon(d) {
    const bk = this.bank, mon = bk.mon, n = this.units.length;
    mon.days++;
    this.applyRate(d);                                                             // 🏛️ 기준금리(R4): 은행장은 어제 물가로 귀띔만 하고, 플레이어가 고른 다음 날 금리를 오늘부터 듦
    const r = mon.rateOn / 100, V = RT.demandOf(mon.rateOn), P = mon.P;
    const usedShare = mon.cap > 0 ? mon.used / mon.cap : 1;                        // 어제 한도 중 쓴 몫(자동 와인드업 방지)
    // 예금: 이자(금고에서, 한 마리 ICAP × P까지. 금고 여윳돈이 모자라면 같은 비율로 줄임) → 목표 쪽으로 하루에 절반씩
    const want = this.units.map(u => MON.interestOf(u.saved, r, P)), wantSum = want.reduce((a, x) => a + x, 0), pay = MON.payableOf(wantSum, bk.vault, P);
    let interest = 0;
    this.units.forEach((u, i) => {
      const it = wantSum > 0 ? Math.floor(want[i] * pay / wantSum) : 0; if (it > 0) { u.saved = (u.saved || 0) + it; interest += it; u.intDay = d; }
      u.saveDue = MON.saveMove(u.coins, u.saved, r, P);          // 🏦 예금 옮기기: 오늘 몫을 정해 두면(저장 안 함) 갈매미가 은행 창구에 와서 맡기거나 찾음(world/counter.js · bankSave)
    });
    if (interest) { bk.vault -= interest; bk.interest += interest; this.led("interest", interest); this.checkLow(); }
    // 저녁 장보기: 여윳돈의 SHOP → 은행 가게(창고 재료를 WARE_KEEP개 넘게 있으면 그것부터)에서 → 금고(장부 evening). 상인이 없어 예전 60% 상인 몫(SHOP_MERCHANT)도 모두 금고로
    let toVault = 0;
    for (const u of this.units) {
      const s = MON.shopOf((u.coins || 0) - Math.max(0, u.saveDue || 0), P, false, false, V); if (!(s.x > 0)) continue;   // V: 금리가 높으면 덜 씀(rate.js demandOf)   // 맡기기로 정한 몫은 쓰지 않음(예전엔 장보기 전에 이미 예금으로 옮김)
      let rest = s.rest, burn = 0;
      for (const k of ["wood", "stone"]) { const price = this.procPrice(k), can = Math.min(Math.floor(rest / price), Math.max(0, (this.res[k] || 0) - MON.WARE_KEEP)); if (can > 0) { this.res[k] -= can; burn += can * price; rest -= can * price; } }
      burn += rest; u.coins -= burn; toVault += burn; u.shopDay = d;
    }
    this.deposit(toVault, "returned", "evening");
    // 물가: 주머니 돈 ÷ (RREF × 만든 물건)을 천천히 따라감(적응 기간엔 그대로)
    const A = this.moneySupply() - this.units.reduce((a, u) => a + Math.max(0, u.saveDue || 0), 0); mon.Yd.push(mon.made); mon.made = 0; while (mon.Yd.length > 3) mon.Yd.shift();
    const Ybar = Math.max(1, mon.Yd.reduce((a, x) => a + x, 0) / mon.Yd.length);
    mon.Pstar = MON.targetP(A, MON.yEff(Ybar, n)) * V * (1 + (mon.push || 0)); mon.push = 0;   // MV = PY: 금리가 돈이 도는 빠르기 V를 바꿈 · 🖨️ 긴급 발행 다음 날 +3%
    const adapting = mon.adapt > 0; if (adapting) mon.adapt--;
    mon.pi = adapting ? 0 : MON.piOf(mon.Pstar, mon.P); mon.P = MON.nextP(mon.P, mon.pi);
    if (!mon.started) { mon.started = 1; this.emit("monStart", {}); }
    // 자동: 하루 한 칸. 금고가 남아돎이면(띠 vaultBand, 저녁 장보기를 넣은 뒤) 물가 대신 금고를 봄: 내리지 않고 한 칸 올림(출구인 원자재 매입을 엶).
    //  손으로 고른 단계(setIssue → auto 꺼짐)는 이 블록을 안 거치므로 그대로 지킴
    if (mon.auto && !adapting) {   // vw = 금고 한 낱말(vaultLook: 띠 + 얼마 안 남음이면 모자람) — 화면 낱말과 같은 판정
      const vw = this.vaultLook().key, i = Math.max(0, MON.STEPS.indexOf(mon.step)), k = MON.autoStep(i, mon.pi, mon.P, usedShare, vw);
      if (k !== i) { this.emit("monAuto", { from: mon.step, to: MON.STEPS[k], up: k > i, why: vw === "idle" ? "idle" : null }); mon.step = MON.STEPS[k]; }
    }
    mon.cap = MON.capOf(mon.step, n); mon.left = mon.cap; mon.used = 0; mon.flags.cap = 0; mon.printed = 0;
    // 소식(사태마다 한 번)
    const f = mon.flags;
    if (mon.pi > MON.PRICEUP_AT) { if (!f.infl) { f.infl = 1; this.emit("inflation", { pi: mon.pi, P: mon.P }); } } else if (mon.pi <= MON.STABLE_PI) f.infl = 0;
    mon.downRun = mon.pi <= MON.PI_DN + 1e-9 ? mon.downRun + 1 : 0;
    if (mon.downRun >= 3) { if (!f.defl) { f.defl = 1; this.emit("deflation", { P: mon.P }); } } else if (!mon.downRun) f.defl = 0;
    mon.stableRun = !adapting && MON.stableDay(mon.pi) ? mon.stableRun + 1 : 0;
    if (mon.stableRun >= MON.STABLE_DAYS) { if (!f.stable) { f.stable = 1; this.emit("priceStable", { P: mon.P }); } } else if (!mon.stableRun) f.stable = 0;
    this.checkIdle();                                                              // 금고 「남아돎」: 은행장 한 줄(사태마다 한 번)
    mon.hist.push({ d, P: Math.round(mon.P * 1000) / 1000, pi: Math.round(mon.pi * 10000) / 10000, step: mon.step, rate: mon.rateOn, A, saved: this.units.reduce((a, u) => a + (u.saved || 0), 0) });
    while (mon.hist.length > MON.HIST_DAYS) mon.hist.shift();
  }
  /** 🖨️ 하루 발행 단계를 고름(STEPS 값). 고르면 자동은 꺼짐. 다음 마을 날부터 한도에 들어감 */
  setIssue(step) {
    const mon = this.bank.mon; if (!this.monOn() || !MON.STEPS.includes(step)) return false;
    const from = mon.step; mon.step = step; mon.auto = false; if (from !== step) this.emit("monIssue", { from, to: step }); return true;
  }
  /** 🏛️ 기준금리(%) 0~RATE_MAX, 0.5%p 눈금. 다음 마을 날부터 듦(저금·장보기·집 사기·이자). 금리는 플레이어만 바꿈(은행장은 조언만, rateAdvice) */
  setRate(rate) {
    const mon = this.bank?.mon; if (!this.monOn() || !(+rate >= RT.RATE_MIN && +rate <= RT.RATE_MAX)) return false;
    rate = RT.rateFix(rate); const from = mon.rate; mon.rate = rate;
    if (from !== rate) this.emit("monRate", { from, to: rate }); return true;
  }
  /** 🧾 세율(0~0.1): 마을 세율(%) ÷ 100. 기본 5% */
  taxRate() { return (this.agents?.tax ?? 5) / 100; }
  /** 🧾 세율(%) 0~10, 1%p 눈금(은행 앱 기준금리 옆). 다음 세금 걷기부터 듦. 바꾸면 "taxPolicy" 일 → 주민 에이전트가 반응(agents/agentDirector.js) */
  setTax(pct) {
    pct = Math.round(+pct); if (!this.agents || !(pct >= 0 && pct <= 10)) return false;
    const from = this.agents.tax; this.agents.tax = pct; if (from !== pct) this.emit("taxPolicy", { from, to: pct }); return true;
  }
  /** 다음 마을 날 들 기준금리(%): 플레이어가 고른 값(은행장 자동은 없앰, 2026-12-08) */
  rateNext() { return this.monOn() ? this.bank.mon.rate : null; }
  /** 🏛️ 지금 보여 줄 은행장 조언 { to, why, d } | null: 플레이어가 이미 그 값으로 정해 뒀으면 숨김 */
  rateAdvice() { const mon = this.monOn() ? this.bank.mon : null, a = mon?.radv; return a && a.to !== mon.rate ? a : null; }
  /** 오늘 들고 있는 기준금리(%). 중앙은행이 없으면 null */
  rateNow() { return this.monOn() ? this.bank.mon.rateOn : null; }
  /** 금리가 씀씀이에 주는 배수 V(rate.js demandOf, 2%에서 1). 경제가 없으면 1 */
  demandNow() { return this.monOn() ? RT.demandOf(this.bank.mon.rateOn) : 1; }
  /** 마을 날이 바뀔 때(stepMon 처음): 은행장이 어제 물가로 조언(rateAdvice, 금리는 안 바꿈)하고, 플레이어가 고른 다음 날 금리(rate)를 오늘 금리(rateOn)로. 바뀌면 rateMove.
   *  조언은 오늘 금리를 들기 전에 냄: 같은 걸음에서 듣고 setRate하면(famesim RATE=auto) 예전 은행장 자동과 같은 날 듦. 플레이어가 이미 금리를 바꿔 뒀으면 조언하지 않음.
   *  같은 조언은 ADVICE_GAP일 안에 다시 하지 않음(무시해도 날마다 조르지 않게) */
  applyRate(d) {
    const mon = this.bank.mon; let why = null;
    mon.rquiet = (mon.rquiet || 0) + 1;
    if (mon.adapt <= 0 && mon.rate === mon.rateOn) { const a = RT.autoRate(mon.rateOn, mon.P, mon.pi, mon.rquiet), old = mon.radv;
      if (a.why && !(old && old.to === a.to && old.why === a.why && d - old.d < RT.ADVICE_GAP)) { mon.radv = { to: a.to, why: a.why, d }; why = a.why; this.emit("rateAdvice", { from: mon.rateOn, to: a.to, why: a.why, P: mon.P, d }); }
      else if (!a.why) mon.radv = null; }
    else if (mon.adapt > 0) mon.radv = null;                                       // 적응 기간엔 조언 없음: 지난 귀띔도 지움
    const from = mon.rateOn; mon.rateOn = mon.rate; if (from !== mon.rateOn) { mon.rquiet = 0; mon.radv = null; }   // 플레이어가 금리를 바꿨으면(조언과 달라도) 지난 귀띔은 끝: 다음 마을 날 새 물가로 다시 셈
    if (from !== mon.rateOn) this.emit("rateMove", { from, to: mon.rateOn, why, P: mon.P, d });
  }
  /** 금고 알맞음 띠 { need, lo, hi, word }(rate.js vaultBand): 최근 3일(오늘 빼고) 금고가 낸 설계비·품삯·예금 이자·축하금 */
  vaultBand() {
    const d = newsDay(this.time), outs = (this.bank?.ledger || []).filter(e => e.day < d).map(e => (e.fees || 0) + (e.wages || 0) + (e.interest || 0) + (e.grant || 0));
    const b = RT.vaultBand(outs, this.units.length), v = Math.floor(this.bank?.vault || 0); let word = RT.vaultWord(v, b);
    if (word === "idle" && v < this.vaultKeep()) word = "ok";   // 띠 윗선이 품삯 몫(BUY_KEEP × P)보다 낮은 작은 섬: 경고 얼굴은 「빠듯함」인데 판정이 「남아돎」(자동 매입 한 칸 올림·남는 돈 알림)이 되지 않게
    return { ...b, word };
  }
  /** 금고 한 낱말(rate.js vaultLook): 위 칸·은행 앱 머리·띠 카드·자세히 보기가 모두 이것을 씀 → { key: empty|short|ok|idle, text } */
  vaultLook() { return RT.vaultLook(this.economy ? this.vaultState() : "ok", this.monOn() ? this.vaultBand().word : null); }
  /** 금고가 띠 위(남아돎)로 처음 올라가면 vaultIdle 한 번(띠 안으로 돌아오면 다시 알림) */
  checkIdle() {
    const mon = this.bank.mon, f = mon.flags, b = this.vaultBand();
    if (this.vaultLook().key === "idle") { if (!f.idle) { f.idle = 1; this.emit("vaultIdle", { vault: Math.floor(this.bank.vault), hi: b.hi, tip: this.idleMode() }); } } else f.idle = 0;
  }
  /** 금고 남아돎 안내 갈래(rate.js idleTip): 손으로 정함 · 적응 중 · 맨 위 단계 · 자동 */
  idleMode() {
    const mon = this.bank?.mon; if (!mon) return "auto";
    return !mon.auto ? "hand" : mon.adapt > 0 ? "adapt" : mon.step >= MON.STEPS[MON.STEPS.length - 1] ? "top" : "auto";
  }
  /** 금고 경고 얼굴(rate.js vaultFace): 위 칸·칩·은행 앱 잔액 카드·KPI가 씀. 경고 색·「!」는 금고 VAULT_LOW 미만이거나 품삯 몫(BUY_KEEP × P) 아래일 때만(「빠듯함」),
   *  띠 「모자람」은 은행 앱 띠 카드에만(vaultLook). 판정(자동 매입·남아돎 알림)은 vaultLook 그대로 → { key: empty|tight|ok|idle, text } */
  vaultFace() { const bk = this.bank || {}; return RT.vaultFace(this.economy ? this.vaultState() : "ok", this.monOn() ? this.vaultBand().word : null, this.economy && Math.floor(bk.vault || 0) < this.vaultKeep()); }

  // ---- 🚩 마을 사업 · 🎪 잔치(보상 1단계 경제 코어, world/projects.js · world/feast.js). 플레이어가 부를 때만 돎(저절로 쓰지 않음 → 기본 판 경제는 그대로)
  /** 남는 돈 쓰기의 멈춤선: 띠 가운데 · 품삯 몫(BUY_KEEP × P) · 경고선(VAULT_LOW) 중 큰 것, 갈매미가 YOUNG_GULLS마리 전인 새 섬은 처음 돈(VAULT_START)도.
   *  품삯 몫·경고선: 붓기·잔치가 금고 경고를 스스로 켜지 않게. 새 섬: 갈매미가 한두 마리인 첫날엔 띠가 아주 작아(바닥 4 × 마릿수) 처음 받은 돈 300이
   *  「남아돎」이 됨 → famesim(FAMESIM_SPEND)에서 첫날 그 돈을 써 버려 마을이 덜 자람(씨앗2 갈매미 19 → 9). 넘친 큰 섬에는 걸지 않음(돈 빠짐길을 막지 않게) */
  rewardFloor() { const b = this.vaultBand(); return Math.max((b.lo + b.hi) / 2, this.vaultKeep(), BK.VAULT_LOW, this.units.length < YOUNG_GULLS ? BK.VAULT_START : 0); }
  /** 사업 상태(옛 받침 은행에도) */
  bizState() { const bk = this.bank; if (!bk.biz) bk.biz = PJ.newBiz(); return bk.biz; }
  /** 잔치 상태(옛 받침 은행에도) */
  feastState() { const bk = this.bank; if (!bk.feast) bk.feast = FEAST.newFeast(); return bk.feast; }
  /** 🚩 지금 부을 수 있는 돈: 금고가 띠 윗선을 넘었을 때(남아돎)만, 멈춤선까지 · 지금 사업의 남은 값까지(0 = 못 부음) */
  pourMax() {
    if (!this.monOn() || this.vaultState() !== "ok" || this.vaultBand().word !== "idle") return 0;
    const bk = this.bank; return Math.max(0, Math.floor(Math.min(bk.vault - this.rewardFloor(), PJ.bizLeft(this.bizState(), bk.mon.P))));
  }
  /** 갈매미 가방의 원자재 k를 n개까지, 돈 budget 안에서 삼(많이 가진 갈매미부터, 값 rawPrice). 금고 → 판 갈매미 주머니(이동). 금고·장부는 부른 쪽이 고침.
   *  은행 창구 매입 길(sellRaw: 오늘 한도·만든 물건·창고)은 거치지 않음: 산 원자재는 사업·모닥불에 들어가 없어짐 → { n 산 개수, paid } */
  buyBagRaw(k, n, budget) {
    const price = this.rawPrice(k); let got = 0, paid = 0; if (!(n > 0) || !(price > 0) || !(budget >= price)) return { n: 0, paid: 0 };
    for (const u of [...this.units].sort((a, b) => (b.inv?.[k] || 0) - (a.inv?.[k] || 0))) {
      if (got >= n || budget - paid < price) break;
      const can = Math.min(u.inv?.[k] || 0, n - got, Math.floor((budget - paid) / price)); if (!(can > 0)) continue;
      u.inv[k] -= can; got += can; paid += can * price; u.coins = (u.coins || 0) + can * price;
    }
    return { n: got, paid };
  }
  /** 🚩 사업 정보(화면·famesim용) { step, lap, cost, paid, left, max 지금 부을 수 있는 돈, levels, poured 누계 } · 중앙은행이 없으면 null */
  projectInfo() {
    if (!this.monOn()) return null; const biz = this.bizState(), P = this.bank.mon.P, step = PJ.bizStep(biz);
    return { step: { id: step.id, icon: step.icon, name: step.name }, lap: PJ.bizLap(biz), cost: PJ.bizCost(biz, P), paid: Math.floor(biz.paid), left: PJ.bizLeft(biz, P), max: this.pourMax(), levels: PJ.bizLevels(biz), poured: Math.floor(biz.poured || 0), done: biz.done.length };
  }
  /** 🚩 지금 사업에 금고 돈 x를 부음(없으면 부을 수 있는 만큼 다, pourMax까지). 붓는 돈의 절반까지 갈매미 가방 원자재를 사고(이동, 장부 bizbuy),
   *  모자란 원자재는 은행 창고에서(공사용 WARE_KEEP개는 남김, 돈 안 움직임), 나머지 돈은 섬 밖 품삯(사라짐, 장부 works) → { ok, reason, poured, bag, works, raw, ware, finished } */
  pourProject(x = null) {
    const max = this.pourMax();
    if (!(max > 0)) return { ok: false, reason: !this.monOn() ? "중앙은행이 있어야 사업에 부을 수 있어요" : "금고가 남아돎이고 짓기와 품삯 몫을 남기고도 돈이 남을 때 부을 수 있어요", poured: 0 };
    x = Math.floor(x == null ? max : Math.min(max, Math.max(0, +x || 0))); if (!(x > 0)) return { ok: false, reason: "부을 돈이 없어요", poured: 0 };
    const bk = this.bank, P = bk.mon.P, biz = this.bizState(), step = PJ.bizStep(biz), want = PJ.bizRawWant(step, x), cap = Math.floor(x * PJ.BIZ_BAG_SHARE);
    let bag = 0; const raw = {}, ware = {};
    for (const [k, n] of Object.entries(want)) {
      const r = this.buyBagRaw(k, n, cap - bag); bag += r.paid; if (r.n) raw[k] = r.n;
      const w = Math.max(0, Math.min(n - r.n, Math.floor((this.res[k] || 0) - MON.WARE_KEEP))); if (w > 0) { this.res[k] -= w; ware[k] = w; }
    }
    const works = x - bag; bk.vault -= x;
    if (bag) { bk.bizbuy = (bk.bizbuy || 0) + bag; this.led("bizbuy", bag); }
    if (works) { bk.works = (bk.works || 0) + works; this.led("works", works); }
    const d = newsDay(this.time), r = PJ.bizPay(biz, x, P, d); bk.biz = r.biz;
    this.emit("bizPour", { x, bag, works, raw, ware, step: step.id });
    if (r.finished) this.emit("bizDone", { ...r.finished, name: step.name, icon: step.icon });
    this.checkLow(); return { ok: true, reason: null, poured: x, bag, works, raw, ware, finished: r.finished };
  }
  /** 노점을 여는 섬 밖 상인 갈래(feast.js stallVendor: 비행선 승강장 → 무역 항구 → 배 → 손님). 그림·소식용 */
  stallVendorNow() {
    const built = id => [...this.buildings.values()].some(b => b.defId === id && this.isDone(b));
    return FEAST.stallVendor({ airship: built("airshipDock"), port: built("tradePort"), boat: !!this.boat || this.guests.length > 0, guest: true });
  }
  /** 🎪 잔치 정보(화면·famesim용) { ok, why, reason, size 잔치 크기, stall 장터에서 나갈 돈 어림, n 연 횟수, vendor } · 중앙은행이 없으면 null */
  feastInfo(kind = "mix") {
    if (!this.monOn()) return null; const bk = this.bank, f = this.feastState(), floor = this.rewardFloor(), P = bk.mon.P;
    const can = FEAST.feastCan({ mon: true, day: newsDay(this.time), lastDay: f.day, emDay: bk.mon.emDay, vault: bk.vault, floor, kind });
    return { ...can, reason: can.why ? FEAST.FEAST_WHY[can.why] : null, size: FEAST.feastSize(bk.vault, floor, P, this.units.length), stall: this.units.reduce((a, u) => a + FEAST.stallSpend(u.coins, P), 0), n: f.n, vendor: this.stallVendorNow() };
  }
  /** 🎪 잔치를 엶(마을 하루 한 번, 금고가 멈춤선 위, 그날 긴급 발행을 안 했으면). kind: "mix" 섞음(기본) · "fire" 불꽃 · "bonfire" 모닥불.
   *  🛍️ 장터: 갈매미가 주머니 여윳돈(20P 넘는 몫) × 0.15를 섬 밖 상인 노점에서 씀(주머니 → 섬 밖, 장부 stall) · 🔥 모닥불: 가방 원자재를 사서 태움(금고 → 갈매미, 장부 feast) ·
   *  🎆 불꽃: 나머지가 섬 밖으로(장부 fete) → { ok, why, reason, kind, size, fire, bonfire, raw, stall, vendor } */
  openFeast(kind = "mix") {
    const info = this.feastInfo(kind); if (!info) return { ok: false, why: "mon", reason: FEAST.FEAST_WHY.mon };
    if (!info.ok) return { ok: false, why: info.why, reason: info.reason };
    const bk = this.bank, P = bk.mon.P, S = info.size, f = this.feastState(), d = newsDay(this.time);
    let stall = 0; for (const u of this.units) { const x = FEAST.stallSpend(u.coins, P); if (x > 0) { u.coins -= x; stall += x; } }
    if (stall) { bk.stallOut = (bk.stallOut || 0) + stall; this.led("stall", stall); }
    const bonBudget = Math.floor(S * FEAST.bonfireShare(kind)); let bon = 0, raw = 0;
    if (bonBudget > 0) {
      const rawOf = u => E.RAW.reduce((a, k) => a + (u.inv?.[k] || 0), 0);
      for (const u of [...this.units].sort((a, b) => rawOf(b) - rawOf(a))) {
        for (const k of E.RAW) { const price = this.rawPrice(k), can = price > 0 ? Math.min(u.inv?.[k] || 0, Math.floor((bonBudget - bon) / price)) : 0;
          if (can > 0) { u.inv[k] -= can; u.coins = (u.coins || 0) + can * price; bon += can * price; raw += can; } }
        if (bonBudget - bon < 1) break;
      }
      if (bon) { bk.vault -= bon; bk.feastBuy = (bk.feastBuy || 0) + bon; this.led("feast", bon); }
    }
    const fire = kind === "bonfire" ? 0 : S - bon;
    if (fire > 0) { bk.vault -= fire; bk.fete = (bk.fete || 0) + fire; this.led("fete", fire); }
    const vendor = info.vendor, e = { d, kind, fire: Math.max(0, fire), bonfire: bon, raw, stall, vendor };
    bk.feast = { day: d, n: (f.n || 0) + 1, log: [...(f.log || []), e].slice(-FEAST.FEAST_LOG) };
    this.emit("feast", { ...e, size: S }); this.checkLow();
    return { ok: true, why: null, reason: null, kind, size: S, fire: e.fire, bonfire: bon, raw, stall, vendor };
  }
  /** 🖨️ 긴급 발행 상태 { ready, wait 남은 마을 날, short 금고가 모자람, cost, max } */
  emergInfo() {
    if (!this.monOn()) return null; const mon = this.bank.mon, d = newsDay(this.time), st = this.vaultState(), short = st !== "ok" || this.vaultBand().word === "short", wait = RT.emergWait(mon.emDay, d);
    const cost = MON.mintCost(RT.EMERG_MAX, this);
    return { ready: wait === 0 && short, wait, short, cost, pay: MON.mintPayable(cost, this.mintPurse()), have: this.dreamPurse | 0, max: RT.EMERG_MAX };   // pay: 꿈방울 비용을 낼 수 있나 · have: 가진 꿈방울(#47)
  }
  /** 🏛️ 내일 예상(rate.js forecastDay): 기준금리 pct(%)로 다음 마을 날 하루치. 지금 금리 그대로일 때(base)와 함께 */
  rateForecast(pct = this.rateNext()) {
    if (!this.monOn()) return null; const mon = this.bank.mon;
    const sale = this.housesForSale().map(b => this.housePrice(b)).sort((a, b) => a - b)[0] || 0;
    const s = { P: mon.P, n: this.units.length, vault: this.bank.vault, adapt: mon.adapt, push: mon.push || 0, hasMerchant: false, pocket: this.moneySupply(),
      Ybar: Math.max(1, mon.Yd.length ? mon.Yd.reduce((a, x) => a + x, 0) / mon.Yd.length : mon.made || 1),
      gulls: this.units.map(u => ({ coins: u.coins || 0, saved: u.saved || 0, merchant: false, homeless: !u.home, price: sale })) };
    const K = { saveMove: MON.saveMove, interestOf: MON.interestOf, shopOf: (c, P, me, hm, V) => MON.shopOf(c, P, me, hm && !me, V), payableOf: MON.payableOf, targetP: MON.targetP, yEff: MON.yEff, piOf: MON.piOf, nextP: MON.nextP };
    return { pct: RT.rateFix(pct), now: mon.rateOn, at: RT.forecastDay(s, RT.rateFix(pct), K), base: RT.forecastDay(s, mon.rateOn, K), P: mon.P };
  }
  /** 🤖 자동 모드 켜기·끄기 */
  setAuto(on) { if (!this.monOn()) return false; this.bank.mon.auto = !!on; return true; }
  /** 🎁 축하 나눠주기(하루 한 번): 모든 갈매미에게 round(GIFT_PER × P)씩 금고에서(새로 찍지 않음). 금고가 모자라면 안 함. 나눠 준 합계(못 하면 0) */
  giftAll() {
    const mon = this.bank.mon, d = newsDay(this.time); if (!this.monOn() || mon.giftDay === d || !this.units.length) return 0;
    const per = MON.scaleP(MON.GIFT_PER, mon.P); if (this.bank.vault < per * this.units.length) return 0;
    for (const u of this.units) this.payOut(u, per, "grant", false);
    mon.giftDay = d; this.emit("monGift", { per, n: this.units.length }); return per * this.units.length;
  }
  /** 🖨️ 긴급 발행(유일한 새 돈, 개편 R4): n(PRINT_STEPS 50·100)만큼 금고에. 마을 3일에 한 번, 금고가 모자랄 때만(rate.js emergOk). 다음 날 목표 물가 +3%. 찍은 양(못 하면 0) */
  print(n) {
    const bk = this.bank, mon = bk?.mon, d = newsDay(this.time); if (!this.monOn()) return 0;
    if (mon.printDay !== d) { mon.printDay = d; mon.printed = 0; }
    const ei = this.emergInfo(), cost = MON.mintCost(n, this);
    if (!RT.emergOk(n, mon.emDay, d, ei.short) || !MON.mintPayable(cost, this.mintPurse?.())) return 0;   // 🫧 꿈방울 비용 훅(#47): 지갑(mintPurse)이 생기면 3개, 지금은 0
    if (cost.dream > 0) this.mintSpend?.(cost);
    mon.emDay = d; mon.push = Math.min(0.2, (mon.push || 0) + RT.EMERG_PUSH); mon.printed += n; bk.vault += n; bk.issued += n; bk.printed += n; this.led("printed", n);
    if (bk.vault >= BK.VAULT_REARM) bk.low = 0;
    this.emit("monPrint", { n, today: mon.printed, left: 0, wait: RT.EMERG_GAP }); this.settleOwed(); return n;
  }
  /** 보상으로 금고에 넣는 새 돈(도장 · 금고가 바닥일 때 소원 축하금): 중앙은행이 켜진 섬은 찍은 돈 장부(printed)에 — 찍기 하루 한도와는 따로.
   *  돈의 합 M은 찍은 돈만큼만 바뀜(monconserve). 경제가 없으면 0. 넣은 양 */
  vaultBonus(n) {
    const bk = this.bank; n = Math.floor(n || 0); if (!this.economy || !(n > 0)) return 0;
    bk.vault += n; bk.issued += n; if (this.monOn()) { bk.printed += n; this.led("printed", n); }
    if (bk.vault >= BK.VAULT_REARM) bk.low = 0;
    this.settleOwed(); return n;
  }
  /** 오늘 더 찍을 수 있는 양 */
  printLeft() { const ei = this.emergInfo(); return ei?.ready ? ei.max : 0; }   // 🖨️ 지금 긴급 발행할 수 있는 양(못 하면 0)
  /** 화면용 중앙은행 숫자 */
  monInfo() {
    if (!this.monOn()) return null; const mon = this.bank.mon;
    return { P: mon.P, index: MON.priceIndex(mon.P), pi: mon.pi, Pstar: mon.Pstar, step: mon.step, rate: mon.rate, rateOn: mon.rateOn, next: this.rateNext(), advice: this.rateAdvice(), auto: mon.auto, cap: mon.cap, left: this.monLeft(), used: mon.used, adapt: mon.adapt,
      pocket: this.moneySupply(), saved: this.units.reduce((a, u) => a + (u.saved || 0), 0), giftDone: mon.giftDay === newsDay(this.time), stable: mon.stableRun >= MON.STABLE_DAYS,
      buyLeft: this.buyLeft(), printLeft: this.printLeft(), printed: this.bank.printed, guestIn: this.bank.guestIn || 0, leftOut: this.bank.leftOut || 0 };   // guestIn: 손님 숙박비(섬 밖 돈) 누계 · leftOut: 떠난 갈매미가 들고 간 돈 누계
  }
  /** 밤이 끝나면(아침, 숙박 키가 바뀜) 그 밤(+ 그날 낮잠) 숙박비 합계 소식 한 줄. 들어온 돈이 0(모두 공짜)이면 조용 — 동전 없는 첫 갈매미가 손님이면 매일 "🪙0" 줄이 뜸. 합계는 저장 안 함 */
  stepLodging() {
    const t = this.lodgeTally; if (!t || t.key === this.stayKey()) return;
    this.lodgeTally = null; if (t.coins > 0) this.emit("lodging", { total: t.coins, n: t.n, free: t.free });
  }
  canBuyFood() { return false; }                                                   // 음식은 이제 농부·어부에게서 삼(buyFoodFrom)
  buyFood(u) {
    if (!this.canBuyFood(u)) return false;
    const k = (this.res.food || 0) > 0 ? "food" : "fish"; this.res[k]--; u.inv[k]++; this.pay(u, E.MARKET_FOOD);
    this.emit("market", { u, kind: "food" }); return true;
  }
  /** 이 갈매미 몸에 맞는 집인가(자이언트는 자이언트의 집, 다른 갈매미는 일반 집) */
  canFit(u, b) { const only = BUILDINGS[b.defId].forUnit, f = EV.formOf(u); return only ? only === f : !Object.values(BUILDINGS).some(d => d.forUnit === f); }
  housesForSale(u = null) { return [...this.buildings.values()].filter(b => BUILDINGS[b.defId].house && this.isDone(b) && !b.owner && (!u || this.canFit(u, b))); }
  /** 집 사기: 집값을 다 가졌으면 현금, 아니면 계약금 + 금고 대출(houseDeal). 금고가 모자라 거절되면 표시하고 false */
  buyHouse(u, b) {
    if (!this.marketB() || b.owner || u.home || !this.canFit(u, b)) return false;
    const deal = this.houseDeal(u, b);
    if (!deal.ok) { if (deal.reason === "vault") this.refuseLoan(u, deal); return false; }
    if (u.saved > 0) { u.coins = (u.coins || 0) + u.saved; u.saved = 0; }             // 집 살 때는 예금을 다 꺼내 씀(중앙은행)
    this.pay(u, deal.down, "house");                                                    // 빌려준 돈은 곧바로 집값으로 돌아오므로 금고에는 계약금만큼 늘어남
    if (deal.loan) { u.loan = { left: deal.loan, per: BK.perOf(deal.loan), orig: deal.loan, due: 0 }; this.bank.lent += deal.loan; this.led("lent", deal.loan); }
    u.loanRefused = false; b.owner = u.unitId; u.home = b.id;
    for (const [id, n] of Object.entries(u.stash || {})) { const fid = stashFurniture(id); if (!fid || !(n > 0)) continue; const it = F.room(b); it.stash[fid] = (it.stash[fid] || 0) + n; delete u.stash[id]; }   // 들고 다니던 낚시 가구는 새 집 창고로
    this.emit("market", { u, kind: "house", b, down: deal.down, loan: deal.loan }); return true;
  }
  /** 같이 살 수 있는 집(homes.js): 다 지었고 주인이 있고 자리가 남은 집(2층집). u를 주면 그 갈매미 몸에 맞고 아직 집이 없을 때만 */
  housesToShare(u = null) { return u?.home ? [] : [...this.buildings.values()].filter(b => BUILDINGS[b.defId].house && this.isDone(b) && b.owner != null && HM.roomLeft(b) > 0 && (!u || (this.canFit(u, b) && !HM.livesIn(b, u)))); }
  /** 같이 살기 거래 판단(난수 안 씀): { ok, share, reason: "coins" | null }. 지금 집값의 절반(HM.shareOf)을 현금으로(대출 없음) */
  shareDeal(u, b) { const share = HM.shareOf(this.economy ? this.housePrice(b) : BUILDINGS[b.defId].price || 30), has = (u.coins || 0) + (this.monOn() ? u.saved || 0 : 0); return { ok: has >= share, share, reason: has >= share ? null : "coins" }; }   // 중앙은행: 예금도 씀(집 사기와 같음)
  /** 같이 살러 들어감: 같이 살기 값을 갈매미 돈에서 주인 돈으로(금고를 안 거침 → 돈이 생기거나 사라지지 않음). 들고 다니던 낚시 가구는 그 집 창고로 */
  moveIn(u, b) {
    if (!this.marketB() || !b || u.home || b.owner == null || HM.roomLeft(b) <= 0 || !this.canFit(u, b) || !this.isDone(b)) return false;
    const deal = this.shareDeal(u, b); if (!deal.ok) return false;
    const owner = this.units.find(o => o.unitId === b.owner);
    if (u.saved > 0 && (u.coins || 0) < deal.share) { u.coins = (u.coins || 0) + u.saved; u.saved = 0; }   // 현금이 모자라면 예금을 꺼내 씀(집 사기와 같음 · 돈의 합은 그대로)
    u.coins -= deal.share; if (owner) owner.coins = (owner.coins || 0) + deal.share; else this.deposit(deal.share, "returned", "house");   // 주인이 없을 리 없지만(위에서 봄) 그래도 돈은 사라지지 않게
    (b.mates ||= []).push(u.unitId); u.home = b.id;
    for (const [id, n] of Object.entries(u.stash || {})) { const fid = stashFurniture(id); if (!fid || !(n > 0)) continue; const it = F.room(b); it.stash[fid] = (it.stash[fid] || 0) + n; delete u.stash[id]; }
    if (owner) befriend(u, owner, 1);
    this.emit("market", { u, kind: "share", b, share: deal.share, owner }); return true;
  }
  /** 물물교환: 배고픈데 먹을 게 없는 쪽이 자재(없으면 돈)를 내고 상대의 먹을 것 하나를 받음. 일어난 일을 글로 돌려줌. */
  barter(a, b) {
    for (const [x, y] of [[a, b], [b, a]]) {
      if (!x.inv || !y.inv || E.meals(x) > 0 || (x.full ?? 80) > 70 || E.meals(y) <= E.FOOD_KEEP - 1) continue;
      const give = E.spare(x), food = y.inv.food > 0 ? "food" : "fish";
      if (give) { x.inv[give]--; y.inv[give]++; }
      else if ((x.coins || 0) >= E.MARKET_FOOD) { x.coins -= E.MARKET_FOOD; y.coins = (y.coins || 0) + E.MARKET_FOOD; }
      else continue;
      y.inv[food]--; x.inv[food]++;
      const msg = `🔁 ${give ? E.ITEM_NAME[give] : "🪙" + E.MARKET_FOOD}↔${E.ITEM_NAME[food]}`;
      this.emit("barter", { a: x, b: y, give, food }); return msg;
    }
    return null;
  }
  /** 마을 돈 합계(갈매미들이 가진 돈) */
  moneySupply() { return this.units.reduce((s, u) => s + (u.coins || 0), 0); }
  avgFull() { return this.units.reduce((a, u) => a + (u.full ?? 80), 0) / Math.max(1, this.units.length); }

  /** 바닷가에서 먹이를 잡다가 가끔 계절 물건을 주움(그 갈매미 소지품). 주운 물건을 돌려줌 */
  beachcomb(u) {
    if (this.rnd() >= 0.2 * this.fx.item) return null;                               // 무지개가 뜨면 조금 더 잘 주움
    const list = ITEMS.filter(i => i.season && i.season === this.season && !i.gift); if (!list.length) return null;
    const it = list[Math.floor(this.rnd() * list.length)]; stashAdd(u, it.id);
    const first = !this.beachSeen[it.id]; this.beachSeen[it.id] = 1;               // 마을에서 처음 주운 물건인지(알림 줄은 처음 것만)
    this.emit("beachcomb", { u, item: it, first }); this.notice(u.x, u.z, "fish", u); return it;
  }
  // ---- 계절·날씨
  /** 계절 × 날씨 효과 + 드문 하늘(item: 물건을 찾을 확률 배수, 무지개가 떠 있으면 1보다 큼) */
  get fx() { const f = S.effects(this.season, this.weather.kind); if (this.sky) f.item *= SKY_EVENTS[this.sky.kind].item; return f; }
  /** 지금 바깥 공기 기온(°C): 계절·날씨·쌓인 눈·시각(world.hour, 없으면 world.isNight) */
  airNow() { return CLIM.airTemp(this.season, this.weather.kind, this.snow, this.hour, this.isNight ?? null); }
  /** 실내 기온(°C, 화면용): 전기 들어온 집은 난방 +3. 규칙(체온)은 난방과 상관없이 늘 쾌적 범위 */
  indoorTempOf(b) { return CLIM.indoorTemp(this.air, b && this.powered(b) ? CLIM.HEAT_POWER : 0); }
  /** 갈매미가 처음 추워짐(체온이 39.0 아래로): feltCold +1(옷을 살 까닭), 마을 하루에 한 번 chill 알림 */
  noteChill(u) {
    u.feltCold = (u.feltCold || 0) + 1; const day = newsDay(this.time);
    if (u.chillDay !== day) { u.chillDay = day; this.emit("chill", { u }); }
  }
  /** 카페 코코아: 2🪙(금고로) → 체온 즉시 +0.6(40까지). 돈이 모자라면 그냥 몸만 녹임. 샀으면 true */
  buyCocoa(u, bar = null, b = null) {
    const price = CLIM.COCOA_PRICE; if ((u.coins || 0) < price) return false;
    u.coins -= price; this.deposit(price, "returned", "shop"); u.bodyT = Math.min(CLIM.BODY_NORMAL, (u.bodyT ?? CLIM.BODY_NORMAL) + CLIM.COCOA_WARM);
    if (CH.cafeLift(u, this.time) > 0) emote(u, "☕ 기운 난다!", 2.2);             // ☕ 한 잔 = 잠깐 기운(chrono.js CAFE_*, 끝나면 도로 빠짐)
    this.emit("cocoa", { u, price, b: b || (u.insideBuildingId && this.buildings.get(u.insideBuildingId)) || null, barista: bar?.name || null }); return true;   // b·barista: 들여다보기(render/peek.js)가 카운터에서 받는 모습으로
  }
  // ---- ☕ 바리스타(cafe.js): 카페 당번. 플레이어가 카페 카드에서 정함(당번 의사와 같은 방식)
  cafes() { return [...this.buildings.values()].filter(b => b.defId === "cafe" && this.isDone(b)); }
  baristaOf(b) { return b?.barista ? this.units.find(o => o.unitId === b.barista) || null : null; }
  /** 바리스타가 지금 카운터 뒤에 있나(있으면 그 갈매미) */
  baristaIn(b) { const d = this.baristaOf(b); return d && d.insideBuildingId === b.id && d.insideAct === "barista" && !d.sick ? d : null; }
  /** 이 갈매미가 맡은 카페(다 지은 것, 없으면 null) */
  dutyCafe(u) { return this.cafes().find(b => b.barista === u.unitId) || null; }
  /** 바리스타 정하기(플레이어가 카페 카드에서): unitId가 null이면 비움. 한 마리는 한 카페만, 당번 의사와 겸하지 않음(맡으면 의사 당번은 풀림). { ok, reason } */
  setBarista(cafeId, unitId) {
    const b = this.buildings.get(cafeId); if (!b || b.defId !== "cafe") return { ok: false, reason: "카페가 아니에요" };
    if (unitId == null) { const was = this.baristaOf(b); b.barista = null; if (was) { this.cafeLeft(b); if (!DU.isDutyJob(was.job)) this.emit("barista", { b, u: null, was: was.name }); } this.freeDutyJobs(); return { ok: true, reason: "" }; }   // 전직한 갈매미면 끝남 소식 대신 새 일 소식 하나(jobFound)
    const u = this.units.find(o => o.unitId === unitId); if (!u) return { ok: false, reason: "그런 갈매미가 없어요" };
    for (const o of this.buildings.values()) { if (o !== b && o.barista === u.unitId) { o.barista = null; this.cafeLeft(o); } if (o.doctor === u.unitId) o.doctor = null; }
    this.dropBanker(u); this.dropKeeper(u); b.barista = u.unitId; emote(u, "☕ 오늘은 내가 바리스타!", 2.4); this.emit("barista", { b, u }); this.freeDutyJobs(); return { ok: true, reason: "" };
  }
  /** 코코아 손님이 카페에 들어옴: 바리스타가 정해져 있고 아프지 않으면 카운터 줄에 섬(바리스타가 내려 줌), 아니면 예전처럼 바로 삼 */
  cafeArrive(u, b) {
    const bar = this.baristaOf(b);
    if (bar && bar !== u && (this.baristaIn(b) || this.onShiftNow(bar)?.b === b)) { u.cafeWait = this.time; u.cocoaQ = true; this.emit("cafeQueue", { u, b }); return; }
    this.buyCocoa(u, null, b);
  }
  /** 바리스타가 안에 있을 때 들른 손님(밤 나들이·들르기): 밥값 두 번어치가 남으면 한 잔 주문(줄에 섬) */
  cafeOrder(u, b) {
    if (u.cafeWait != null || u.sick || !this.baristaIn(b) || this.baristaIn(b) === u || !CF.wantsCup(u, this.foodPrice?.() ?? 0)) return false;
    u.cafeWait = this.time; this.emit("cafeQueue", { u, b }); return true;
  }
  /** 바리스타가 일하러 들어옴: 안에 쉬는 손님 중 주문할 만한 갈매미가 줄에 섬 */
  baristaArrived(bar, b) { this.emit("baristaIn", { u: bar, b }); for (const o of CF.cafeGuestsOf(this.units, b, bar)) this.cafeOrder(o, b); }
  /** 바리스타가 없어짐(비움·다른 카페): 줄 선 손님은 예전처럼 스스로 사 마심 */
  cafeLeft(b) { for (const o of CF.cafeQueueOf(this.units, b)) { o.cafeWait = null; const self = o.cocoaQ; o.cocoaQ = false; if (self) this.buyCocoa(o, null, b); } }
  /** 한 잔 내림: 맨 앞 손님 → 값(손님 돈 → 금고). 바리스타 품삯은 잔 수가 아니라 자리에 있는 시간으로(stepDuty, duty.js) */
  serveCocoa(bar, b) {
    const c = CF.cafeQueueOf(this.units, b)[0]; if (!c) return false;
    c.cafeWait = null; c.cocoaQ = false; if (!this.buyCocoa(c, bar, b)) return false;
    b.cups = (b.cups || 0) + 1; this.emit("serve", { u: bar, to: c, b });
    return true;
  }
  /** 매 걸음: 바리스타가 있으면 SERVE_SECS마다 한 잔 · 바리스타를 CAFE_WAIT_MAX초 넘게 기다린 손님은 스스로 삼(예전 규칙) */
  stepCafes(dt) {
    for (const b of this.buildings.values()) {
      if (b.defId !== "cafe") continue; const q = this.units.some(u => u.cafeWait != null && u.insideBuildingId === b.id); if (!q) { b.serveT = CF.SERVE_SECS; continue; }
      const bar = this.baristaIn(b);
      if (bar) { if ((b.serveT = (b.serveT ?? CF.SERVE_SECS) - dt) <= 0) { b.serveT = CF.SERVE_SECS; this.serveCocoa(bar, b); } continue; }
      for (const u of CF.cafeQueueOf(this.units, b)) if (this.time - u.cafeWait >= CF.CAFE_WAIT_MAX || !this.baristaOf(b) || this.onShiftNow(this.baristaOf(b))?.b !== b) { u.cafeWait = null; const self = u.cocoaQ; u.cocoaQ = false; if (self) this.buyCocoa(u, null, b); }
    }
  }
  // ---- 🛒🏦 시장·은행 창구(counter.js): 거래는 건물 안 카운터에서. 손님은 줄을 서고, 안에 있는 상인·은행원이 받거나(없으면 스스로) 거래하고 나감
  banks() { return [...this.buildings.values()].filter(b => BUILDINGS[b.defId].bank && this.isDone(b)); }
  bankerOf(b) { return b?.banker ? this.units.find(o => o.unitId === b.banker) || null : null; }
  /** 은행원이 지금 창구 뒤에 있나(있으면 그 갈매미) */
  bankerIn(b) { const d = this.bankerOf(b); return d && d.insideBuildingId === b.id && d.insideAct === "banker" && !d.sick ? d : null; }
  /** 이 갈매미가 맡은 은행(다 지은 것, 없으면 null) */
  dutyBank(u) { return this.banks().find(b => b.banker === u.unitId) || null; }
  /** 은행원 정하기(플레이어가 은행 앱에서): unitId가 null이면 비움. 한 마리는 한 역할만(바리스타·당번 의사는 풀림). { ok, reason } */
  setBanker(bankId, unitId) {
    const b = this.buildings.get(bankId); if (!b || !BUILDINGS[b.defId]?.bank) return { ok: false, reason: "은행이 아니에요" };
    if (unitId == null) { const was = this.bankerOf(b); b.banker = null; if (was && !DU.isDutyJob(was.job)) this.emit("banker", { b, u: null, was: was.name }); this.freeDutyJobs(); return { ok: true, reason: "" }; }
    const u = this.units.find(o => o.unitId === unitId); if (!u) return { ok: false, reason: "그런 갈매미가 없어요" };
    for (const o of this.buildings.values()) { if (o !== b && o.banker === u.unitId) o.banker = null; if (o.doctor === u.unitId) o.doctor = null; if (o.barista === u.unitId) { o.barista = null; this.cafeLeft(o); } }
    this.dropKeeper(u); b.banker = u.unitId; emote(u, "🏦 오늘은 내가 은행원!", 2.4); this.emit("banker", { b, u }); this.freeDutyJobs(); return { ok: true, reason: "" };
  }
  /** 다른 역할(바리스타·당번 의사)을 맡으면 은행원은 풀림 */
  dropBanker(u) { for (const o of this.buildings.values()) if (o.banker === u.unitId) o.banker = null; }
  /** 은행원이 일하러 들어옴 */
  bankerArrived(u, b) { this.emit("bankerIn", { u, b }); }
  // ---- 🛒 시장 당번(상인 B안, duty.js): 바리스타·은행원처럼 플레이어가 시장 카드에서 정함. 근무 시간 내내 시장 창구에 상주(원자재 사기·집 팔기·소지품 사기), 품삯은 있는 시간으로
  markets() { return [...this.buildings.values()].filter(b => BUILDINGS[b.defId].market && this.isDone(b)); }
  keeperOf(b) { return b?.keeper ? this.units.find(o => o.unitId === b.keeper) || null : null; }
  /** 시장 당번이 지금 창구 뒤에 있나(있으면 그 갈매미) */
  keeperIn(b) { const d = this.keeperOf(b); return d && d.insideBuildingId === b.id && d.insideAct === "keeper" && !d.sick ? d : null; }
  /** 이 갈매미가 맡은 시장(다 지은 것, 없으면 null) */
  dutyMarket(u) { return this.markets().find(b => b.keeper === u.unitId) || null; }
  /** 시장 당번 정하기(플레이어가 시장 카드에서): unitId가 null이면 비움. 한 마리는 한 역할만(바리스타·은행원·당번 의사는 풀림). { ok, reason } */
  setKeeper(marketId, unitId) {
    const b = this.buildings.get(marketId); if (!b || !BUILDINGS[b.defId]?.market) return { ok: false, reason: "시장이 아니에요" };
    if (unitId == null) { const was = this.keeperOf(b); b.keeper = null; if (was && !DU.isDutyJob(was.job)) this.emit("keeper", { b, u: null, was: was.name }); this.freeDutyJobs(); return { ok: true, reason: "" }; }
    const u = this.units.find(o => o.unitId === unitId); if (!u) return { ok: false, reason: "그런 갈매미가 없어요" };
    for (const o of this.buildings.values()) { if (o !== b && o.keeper === u.unitId) o.keeper = null; if (o.doctor === u.unitId) o.doctor = null; if (o.barista === u.unitId) { o.barista = null; this.cafeLeft(o); } }
    this.dropBanker(u); b.keeper = u.unitId; emote(u, "🛒 오늘은 내가 시장 당번!", 2.4); this.emit("keeper", { b, u }); this.freeDutyJobs(); return { ok: true, reason: "" };
  }
  /** 다른 역할을 맡으면 시장 당번은 풀림 */
  dropKeeper(u) { for (const o of this.buildings.values()) if (o.keeper === u.unitId) o.keeper = null; }
  /** 시장 당번이 일하러 들어옴 */
  keeperArrived(u, b) { this.emit("keeperIn", { u, b }); }
  /** 창구 일꾼: 은행 = 은행원, 시장 = 시장 당번 */
  counterServer(b) { const k = CT.counterKind(BUILDINGS[b.defId]); return k === "bank" ? this.bankerIn(b) : k === "market" ? this.keeperIn(b) : null; }
  /** 손님이 창구 건물 안으로 들어와 줄에 섬(unitBrain이 문에서 부름). 줄 시각은 들어온 때 */
  dealArrive(u, b, deal) {
    u.deal = deal; u.dealAt = this.time; u.dealTo = null; u.dealGo = null;
    this.emit("dealQueue", { u, b, kind: deal.kind, n: deal.n ?? null });
  }
  /** 매 걸음: 창구마다 맨 앞 손님 차례 정하기(난수 안 씀). 차례가 온 손님은 u.dealGo = { by }(다음 걸음에 unitBrain이 거래하고 나감) */
  stepCounters(dt) {
    for (const b of this.buildings.values()) {
      const kind = CT.counterKind(BUILDINGS[b.defId]); if (!kind) continue;
      if (!this.units.some(u => u.deal && u.insideBuildingId === b.id)) { b.serveT = CT.DEAL_SERVE_SECS; b.frontId = null; continue; }
      const q = CT.dealQueueOf(this.units, b).filter(u => !u.dealGo), front = q[0]; if (!front) continue;
      if (b.frontId !== front.unitId) { b.frontId = front.unitId; b.frontAt = this.time; }
      const srv = this.counterServer(b), want = kind === "bank" ? this.bankerOf(b) : this.keeperOf(b);
      if (srv) b.serveT = (b.serveT ?? CT.DEAL_SERVE_SECS) - dt;
      const turn = CT.frontTurn({ srv, waitFor: CT.bankerMayCome(want) && this.onShiftNow(want)?.b === b, front, t: this.time, at: b.frontAt, T: b.serveT ?? 0 });
      if (!turn.go) continue;
      front.dealGo = { by: turn.by ? turn.by.unitId : null }; b.serveT = CT.DEAL_SERVE_SECS; b.frontId = null;
      if (turn.by) {
        this.emit("dealServe", { u: turn.by, to: front, b, kind: front.deal.kind });
        b.deals = (b.deals || 0) + 1;                                            // 은행원·시장 당번 품삯은 받은 손님 수가 아니라 자리에 있는 시간으로(stepDuty, duty.js)
      }
    }
  }
  /** 🏦 예금 맡기기·찾기(은행 창구에서): 날이 바뀔 때 정해 둔 몫(u.saveDue)을 지금 가진 만큼만 옮김. 옮긴 돈(+ 맡김, − 찾음) */
  bankSave(u) {
    const due = u.saveDue || 0; u.saveDue = 0; if (!due) return 0;
    const n = Math.max(-(u.saved || 0), Math.min(due, Math.max(0, u.coins || 0))); if (!n) return 0;
    u.saved = (u.saved || 0) + n; u.coins = (u.coins || 0) - n;
    this.emit("bankSave", { u, n, b: (u.insideBuildingId && this.buildings.get(u.insideBuildingId)) || this.bankB() }); return n;
  }
  // ---- 옷(clothes.js): 잡화점에서 자기 돈으로 사거나(금고로) 도장 가게 선물 "손뜨개 목도리"로 받음
  /** 입은 옷의 보온(°C, 체감에 더함) */
  warmthOf(u) { return CLO.warmthOf(u); }
  /** 베이커리 빵 한 조각: 🪙BREAD_PRICE가 있으면 → 금고(가게 몫), 배부름 +BREAD_FULL. 끼니는 아니라 조금만(장보기·농부 수입을 건너뛰지 않게). 먹었으면 true */
  buyBread(u) {
    if (!u || (u.coins || 0) < BREAD_PRICE || (u.full ?? 80) >= 95) return false;
    u.coins -= BREAD_PRICE; this.deposit(BREAD_PRICE, "returned", "shop"); u.full = Math.min(100, (u.full ?? 80) + BREAD_FULL); emote(u, "🥐 냠", 2);
    this.emit("bread", { u, price: BREAD_PRICE, b: (u.insideBuildingId && this.buildings.get(u.insideBuildingId)) || null }); return true;   // 🚪 들여다보기(world/peekLog.js): 진열대에서 한 조각 받는 동작
  }
  /** 지금 기온에 맞게 갈아입힘(난수 안 씀). 바꿨으면 dress 알림, 새로 입은 옷이 있으면 말풍선. 바꿨으면 true */
  dressUnit(u) {
    if (!u.clothes?.length && !u.wear) return false;
    const r = CLO.dress(u, this.air); if (!r.changed) return false;
    this.emit("dress", { u, put: r.put }); if (r.put.length && !u.insideBuildingId) emote(u, CLOTHES[r.put[0]].say, 2); return true;
  }
  /** 잡화점에서 옷 사기: 잡화점이 있고 아직 없는 옷이고 돈이 있으면 → 낸 돈은 금고로(돌아온 돈), 추웠던 횟수는 0으로(다음 옷은 다시 추워 봐야 삼), 바로 갈아입음. 샀으면 true */
  buyClothes(u, id) {
    const def = CLOTHES[id]; if (!def || !this.shopB() || (u.clothes || []).includes(id) || (u.coins || 0) < def.price) return false;
    u.coins -= def.price; this.deposit(def.price, "returned", "clothes"); (u.clothes ||= []).push(id); u.feltCold = 0;
    this.emit("buyClothes", { u, id, price: def.price }); this.dressUnit(u); return true;
  }
  /** 옷 선물(손뜨개 목도리): 옷장에 넣고 그 자리에 바로 입혀 줌(날이 따뜻하면 다음 갈아입기 때 벗음). 새로 받았으면 true */
  giveClothes(u, id) {
    const def = CLOTHES[id]; if (!def) return false;
    const fresh = !(u.clothes ||= []).includes(id); if (fresh) u.clothes.push(id);
    u.wear ||= CLO.emptyWear(); u.wear[def.slot] = id; u.dressT = CLO.DRESS_EVERY; this.emit("dress", { u, put: [id], gift: true }); return fresh;
  }
  // ---- 🧑‍🍳 당번(duty.js): 근무 시간 동안 맡은 건물에 상주, 자리에 있는 시간만큼 품삯
  /** 이 갈매미가 맡은 당번 { role, b }(다 지은 건물, 없으면 null) */
  dutyOf(u) {
    if (!u) return null; let b;
    if ((b = this.dutyCafe(u))) return { role: "barista", b };
    if ((b = this.dutyBank(u))) return { role: "banker", b };
    if ((b = this.dutyClinic(u))) return { role: "doctor", b };
    if ((b = this.dutyMarket(u))) return { role: "keeper", b };
    return null;
  }
  /** 지금 근무 중이면 { role, b }(근무 시간 · 아프지·배고프지·지치지 않음), 아니면 null */
  onShiftNow(u) { const d = this.dutyOf(u); return d && DU.onShift(u, this, d.role) && this.isOpen(d.b) ? d : null; }   // 🕘 건물이 문 연 동안만(hours.js)
  /** 당번이 맡은 건물 자리(카운터 뒤)에 있나 */
  atPost(u, d = this.dutyOf(u)) { return !!d && !u.sick && u.insideBuildingId === d.b.id && u.insideAct === DU.DUTY_ROLES[d.role].act; }
  /** 매 걸음: 자리에 있는 당번마다 근무일을 세고(전직, duty.js) 품삯 시계(b.dutyT)를 돌려 DUTY_PAY_SECS초마다 금고에서 품삯(payWage, 모자라면 밀림).
   *  그 역할로 전직한 갈매미는 PRO_PAY_SECS(60초)마다 → 같은 시간에 1.25배. 근무일은 경제가 없는 섬에서도 셈(품삯만 경제 섬) */
  stepDuty(dt) {
    this.freeDutyJobs();                                                         // 🔄 자리를 잃은 전직 갈매미는 새 일을 찾음(철거 등 어느 길로 풀렸든)
    for (const b of this.buildings.values()) {
      const id = b.barista || b.banker || b.doctor || b.keeper; if (!id) continue;
      for (const role of ["barista", "banker", "doctor", "keeper"]) {
        const uid = b[role]; if (!uid) continue; const u = this.units.find(o => o.unitId === uid);
        if (!u || !this.isDone(b) || !this.atPost(u, { role, b }) || !DU.onShift(u, this, role) || !this.isOpen(b)) continue;   // 근무 시간 밖(체질에 안 맞는 때 · 배고픔 · 지침)은 자리에 남아 있어도 세지 않음(머리가 곧 데리고 나가지만 늦어져도 날·품삯이 새지 않게)
        this.notePost(u, role, dt);
        if (!this.economy) continue;
        const c = DU.dutyClock(b.dutyT, dt, DU.paySecsFor(u, role)); b.dutyT = c.t;
        for (let i = 0; i < c.pay; i++) this.payWage(u, b);
      }
    }
  }
  /** 🎓 근무일 세기(duty.js notePost): 그날 자리 POST_DAY_SECS초를 넘으면 그 역할 근무일 +1(dutyDay) → JOB_DAYS일이면 전직.
   *  섬에 하나뿐인 건축가·목수는 미룸(duty.js holdJob): 날만 쌓이고, 같은 직업이 또 생기면 다음 근무일에 바뀜 */
  notePost(u, role, dt) {
    const log = (u.dutyLog ||= DU.newDutyLog());
    if (!DU.notePost(log, newsDay(this.time), role, dt)) return;
    this.emit("dutyDay", { u, role, n: DU.dutyDays(u, role) });
    if (DU.readyToChange(u, role) && !DU.holdJob(u, this.units)) this.changeJob(u, role);
  }
  /** 🎓 전직: 직업이 그 역할의 당번 직업으로(원래 직업은 사라짐). 맡은 공사·몰아 하던 일은 내려놓음(다른 건축가가 이어 지음). 당번 자리는 그대로.
   *  굶음·밀린 품삯은 건드리지 않음. 바꿨으면 true */
  changeJob(u, role) {
    const job = DU.DUTY_JOB[role]; if (!u || !JOBS[job] || u.job === job) return false;
    const from = u.job; u.job = job;
    if (u.committed) uncommit(u, this);
    u.batch = null;
    emote(u, DU.jobUpSay(job), 3);                                              // 방 보기에서는 바로 보임
    if (u.insideBuildingId) u.sayLater = DU.jobUpSay(job);                       // 섬 화면은 건물 안 말풍선을 안 그림(render/life.js) → 나올 때 한 번 더(unitBrain stepOut)
    this.emit("jobUp", { u, role, from, job }); return true;
  }
  /** 🔄 당번 자리를 모두 잃은 전직 갈매미(duty.js): 마을에 가장 모자란 생산 직업을 새로 찾음. 자리는 건물의 당번 칸만 봄(duty.js heldDutyIds).
   *  매 걸음(stepDuty) · 당번 정하기 직후 · 불러오기(quiet: 소식·말풍선 없이)에서 부름. 바꾼 갈매미 목록 */
  freeDutyJobs({ quiet = false } = {}) {
    if (!this.units.some(u => DU.isDutyJob(u.job))) return [];
    const held = DU.heldDutyIds(this.buildings.values()), out = [];
    for (const u of this.units) if (DU.isDutyJob(u.job) && !held.has(u.unitId)) { this.findJobAfterDuty(u, quiet); out.push(u); }
    return out;
  }
  /** 🔄 새 일 찾기(population.js jobAfterDuty, 난수 없음): 직업만 바꿈. 이제 그 직업처럼 일을 고름(품삯 없음). 굶음·밀린 품삯·근무 기록은 그대로 */
  findJobAfterDuty(u, quiet = false) {
    const done = [...this.buildings.values()].filter(b => this.isDone(b)), from = u.job, job = P.jobAfterDuty(u, this.units, P.placesOf(done));
    u.job = job; u.batch = null;
    if (quiet) return job;
    emote(u, DU.jobFoundSay(job), 3);
    if (u.insideBuildingId) u.sayLater = DU.jobFoundSay(job);                    // 건물 안이면 나올 때 섬 화면에 한 번 더(unitBrain stepOut)
    this.emit("jobFound", { u, from, job }); return job;
  }
  // ---- 병과 갈매미 의원(health.js)
  /** 🚑 응급실: 쓰러지거나 자다 꽁꽁 언 갈매미를 실어 갈 병원(빈 침대가 있는 가장 가까운 곳). 영업시간과 상관없이 받음(2026-12-14 사용자: "응급실행 되는건 자연스러운 것") */
  erFor(u) { const d = b => Math.hypot(b.door.x + 0.5 - u.x, b.door.z + 0.5 - u.z); return this.clinics().filter(b => this.bedsFree(b, u) > 0).sort((a, b) => d(a) - d(b))[0] || null; }
  clinics() { return [...this.buildings.values()].filter(b => BUILDINGS[b.defId].clinic && this.isDone(b)); }
  /** 의원에 누워 있는 환자 수 */
  patientsIn(b) { return this.units.filter(o => o.insideBuildingId === b.id && o.sick).length; }
  /** 빈 침대: 침대 수 − (누운 환자 + 가는 중인 환자 + 쓰러져 실려 온 갈매미) */
  bedsFree(b, except = null) { return (BUILDINGS[b.defId].beds || 0) - this.units.filter(o => o !== except && (o.sick || o.carried) && (o.insideBuildingId === b.id || (o.sick && o.targetBuildingId === b.id && o.goFor === "sick"))).length; }
  /** 이 갈매미가 갈 의원: 빈 침대가 있는 것 중 가장 가까운 것(없으면 null) */
  clinicFor(u) {
    const d = b => Math.hypot(b.door.x + 0.5 - u.x, b.door.z + 0.5 - u.z);
    return this.clinics().filter(b => this.bedsFree(b, u) > 0 && this.isOpen(b)).sort((a, b) => d(a) - d(b))[0] || null;
  }
  /** 당번 의사 갈매미(없으면 null) */
  doctorOf(b) { return b?.doctor ? this.units.find(o => o.unitId === b.doctor) || null : null; }
  /** 당번 의사가 지금 의원 안에 있나(있으면 그 갈매미) */
  doctorIn(b) { const d = this.doctorOf(b); return d && d.insideBuildingId === b.id && !d.sick ? d : null; }
  /** 돌봄이 있나: 당번 의사가 안에 있거나(그 갈매미) 플레이어가 이 병원에서 거드는 중(this.helper). 회복 빠르기(unitBrain healthTick)에만 씀(약 주기는 아래 medIn).
   *  당번 의사가 있을 때 거들어도 돌려주는 것은 의사 → 회복은 의사가 있을 때의 4.5를 넘지 않음(사용자 결정: 플레이어 몫이 당번 몫과 겹치지 않게 —
   *  의사가 있으면 마을 값은 그대로이고 판 결과와 보상만 받음. 의사가 없으면 의사가 있을 때와 같은 값을 채움. 새 수치를 만들지 않음) */
  careIn(b) { return this.doctorIn(b) || (b && this.shift?.kind === "clinic" && this.shift.bId === b.id ? this.helper : null); }
  /** 약을 줄 사람이 있나: 당번 의사, 또는 SHIFT_PAY_MIN초 넘게 거든 플레이어. 열었다 닫기만으로 약(판 뒤까지 남는 효과)을 돌리지 않게 — 회복 값(careIn)은 판 동안만 */
  medIn(b) { return !!this.doctorIn(b) || (!!this.careIn(b) && this.shift.t >= SH.SHIFT_PAY_MIN); }
  /** 이 갈매미가 당번인 의원(다 지은 것, 없으면 null) */
  dutyClinic(u) { return this.clinics().find(b => b.doctor === u.unitId) || null; }
  /** 당번 의사 정하기(플레이어가 의원 카드에서): unitId가 null이면 당번을 비움. 한 갈매미는 한 의원만(다른 의원 당번은 풀림).
   *  돌려주는 값: { ok, reason } */
  setDoctor(clinicId, unitId) {
    const b = this.buildings.get(clinicId); if (!b || !BUILDINGS[b.defId].clinic) return { ok: false, reason: "병원이 아니에요" };
    if (unitId == null) { const d = this.doctorOf(b); b.doctor = null; if (d && !DU.isDutyJob(d.job)) this.emit("doctor", { b, u: null, was: d.name }); this.freeDutyJobs(); return { ok: true, reason: "" }; }   // was = 이름(b.doctor는 unitId). 전직한 갈매미면 새 일 소식 하나(jobFound)
    const u = this.units.find(o => o.unitId === unitId); if (!u) return { ok: false, reason: "그런 갈매미가 없어요" };
    for (const o of this.buildings.values()) { if (o !== b && o.doctor === u.unitId) o.doctor = null; if (o.barista === u.unitId) { o.barista = null; this.cafeLeft(o); } } this.dropBanker(u); this.dropKeeper(u);   // 바리스타·은행원·시장 당번과 겸하지 않음
    b.doctor = u.unitId; emote(u, "🩺 오늘은 내가 당번!", 2.4); this.emit("doctor", { b, u }); this.freeDutyJobs(); return { ok: true, reason: "" };
  }
  /** 병에 걸림(한 번에 하나). from: 옮긴 갈매미(전염) · why: 까닭("freeze" 꽁꽁 · "wet" 젖음 · "overwork" 과로 · "spread" 옮음) */
  makeSick(u, kind = "cold", from = null, why = from ? "spread" : null) {
    if (!HL.canCatch(u)) return false;
    u.sick = HL.newSick(kind); this.healthStats.sick++;
    if (!u.insideBuildingId) emote(u, "🤧 에취!", 2.4);
    this.emit("sick", { u, kind, from, why, first: this.healthStats.sick === 1 }); return true;
  }
  /** 😵‍💫 탈진(쓰러짐 — unitBrain faintNow): 면역·동시 환자 상한과 상관없이 걸림(옮지 않음). 이미 앓는 중이면 그대로. 걸렸으면 true */
  exhaust(u) {
    if (!u || u.sick) return false;
    u.sick = HL.newSick("exhaust"); this.healthStats.sick++;
    this.emit("sick", { u, kind: "exhaust", from: null, why: "faint", first: false }); return true;
  }
  /** 다 나음: 면역(IMMUNE_SECS). 당번 의사 품삯은 환자 수가 아니라 자리에 있는 시간으로(stepDuty, duty.js) */
  heal(u, where = "out") {
    const s = u.sick; if (!s) return false; u.sick = null; if (s.kind !== "exhaust") u.immune = HL.IMMUNE_SECS;   // 탈진은 면역을 주지 않음(감기에 안 걸리는 시간이 생기지 않게)
    const b = u.insideBuildingId && this.buildings.get(u.insideBuildingId), doc = b && BUILDINGS[b.defId].clinic ? this.doctorIn(b) : null;
    if (!u.insideBuildingId) emote(u, "다 나았다! ♪", 2.4);
    this.emit("healed", { u, kind: s.kind, where, doctor: doc?.name || null }); return true;
  }
  /** 지금 숙박 키(BK.stayKey): 화면 시계 · 밤인지(world.isNight, 모르면 18시~6시를 밤으로) */
  stayKey() { const d = this.clock || new Date(), h = d.getHours(); return BK.stayKey(d, this.isNight ?? (h < 6 || h >= 18)); }
  /** 손님 숙박비: 집 없는 갈매미가 주인 없는 다 지은 빈 집(BUILDINGS.house, 자기 집 아님)에 자러 들어옴 → 하룻밤(stayKey)에 한 번 BK.LODGING_FEE를
   *  갈매미 돈에서 금고로(가진 만큼, 없으면 무료 — 진료비와 같음). 같은 밤 깼다 다시 자도 한 번만(u.lodgeNight). 경제 없는 섬·자기 집은 무료. 낸 돈(안 걷으면 −1) */
  lodge(u, b) {
    if (!this.economy || !u || !b || b.owner || b.id === u.home || !BUILDINGS[b.defId]?.house) return -1;
    const key = this.stayKey(); if (u.lodgeNight === key) return -1; u.lodgeNight = key;
    const fee = Math.min(BK.LODGING_FEE, Math.max(0, Math.floor(u.coins || 0))); if (fee) { u.coins -= fee; this.deposit(fee, "returned", "lodging"); }
    const t = this.lodgeTally?.key === key ? this.lodgeTally : (this.lodgeTally = { key, n: 0, free: 0, coins: 0 }); t.n++; t.coins += fee; if (!fee) t.free++;
    // 말풍선: 건설 모드(showNumbers)에서만 숫자 · 평소엔 나올 때 기분 한마디(들어갈 땐 "신세 좀 질게"를 이미 말함)
    if (this.showNumbers) { u.lodgeSay = fee ? `🏠 숙박비 🪙${fee}` : "🏠 숙박비 공짜"; emote(u, u.lodgeSay, 2.4); }
    else u.lodgeSay = fee ? "잘 잤다, 고마워" : "공짜로 재워 줬다 ♪";
    return fee;
  }
  /** 의원 접수: 진료비(가진 만큼, 없으면 무료) → 금고, 당번 의사가 있으면 약 */
  clinicCheckIn(u, b) {
    if (!u.sick || !b) return;
    const fee = Math.min(HL.CLINIC_FEE, Math.max(0, Math.floor(u.coins || 0))); if (fee) { u.coins -= fee; this.deposit(fee, "returned", "clinic"); }
    const med = this.medIn(b) ? this.giveMedicine(u) : 0;
    this.emit("clinicVisit", { u, fee, medicine: med });
  }
  /** 쓰러져 병원에 실려 옴(unitBrain afterFaint): 진료비는 접수와 같은 규칙(가진 만큼, 없으면 무료) → 금고 · 감기도 앓고 당번 의사가 있으면 약. 낸 진료비 */
  faintCarried(u, b) {
    const fee = Math.min(HL.CLINIC_FEE, Math.max(0, Math.floor(u.coins || 0))); if (fee) { u.coins -= fee; this.deposit(fee, "returned", "clinic"); }
    const med = u.sick && this.medIn(b) ? this.giveMedicine(u) : -1;
    this.emit("faintCarried", { u, b, fee, medicine: med }); return fee;
  }
  /** 약(당번 의사가 있을 때, 한 번 앓을 때 한 번): 값은 가진 만큼(없으면 무료) → 금고. 낸 값을 돌려줌(못 먹였으면 −1) */
  giveMedicine(u) {
    if (!u.sick || u.sick.med) return -1;
    const price = Math.min(HL.MEDICINE_PRICE, Math.max(0, Math.floor(u.coins || 0))); if (price) { u.coins -= price; this.deposit(price, "returned", "clinic"); }
    HL.takeMedicine(u.sick); this.emit("medicine", { u, price, b: (u.insideBuildingId && this.buildings.get(u.insideBuildingId)) || null }); return price;   // medicine: 들여다보기(render/peek.js)의 💊
  }
  /** 당번 의사가 의원에 들어옴: 누운 환자 중 약을 안 먹은 갈매미에게 약 */
  doctorArrived(doc, b) { this.emit("doctorIn", { u: doc, b }); for (const o of this.units) if (o.insideBuildingId === b.id && o.sick && !o.sick.med) this.giveMedicine(o); emote(doc, "🩺", 2); }
  /** 30초마다(hrnd만 씀): 꽁꽁인 갈매미 감기 굴림 → 밖에 있는 감기 갈매미 둘레 전염 굴림. 동시 환자는 sickCap까지 */
  stepHealth(dt) {
    if ((this.healthClock += dt) < HL.HEALTH_EVERY) return; this.healthClock = 0;
    const cap = HL.sickCap(this.units.length); let n = this.units.filter(u => u.sick).length;
    for (const u of this.units) {
      if (n >= cap) return;
      if (u.insideBuildingId || u.state === UnitState.Held || !HL.canCatch(u)) continue;
      if ((u.bodyT ?? CLIM.BODY_NORMAL) <= CLIM.FREEZE_AT) { if (this.hrnd() < HL.FREEZE_CHANCE && this.makeSick(u, "cold", null, "freeze")) n++; }
      else if (!u.sailing) { const r = HL.chillRisk(u, CLIM.COLD_AT); if (r && this.hrnd() < r.p && this.makeSick(u, "cold", null, r.why)) n++; }   // 젖은 채 · 오래 일해서(추운 날 밖)
    }
    for (const src of this.units.filter(u => u.sick && u.insideBuildingId)) {                      // 같은 건물 안(의원 빼고)에서 조금 옮음
      const b = this.buildings.get(src.insideBuildingId); if (!b || BUILDINGS[b.defId].clinic) continue;
      for (const o of this.units) {
        if (n >= cap) return;
        if (o === src || o.insideBuildingId !== src.insideBuildingId || !HL.canCatch(o)) continue;
        if (this.hrnd() < HL.INDOOR_P && this.makeSick(o, src.sick.kind, src)) n++;
      }
    }
    const out = u => !u.insideBuildingId && !u.sailing && u.state !== UnitState.Held;
    for (const src of this.units.filter(u => u.sick && out(u))) for (const o of this.units) {
      if (n >= cap) return;
      if (o === src || !out(o) || !HL.canCatch(o) || Math.hypot(o.x - src.x, o.z - src.z) > HL.CONTAGION_R) continue;
      if (this.hrnd() < HL.CONTAGION_P * (o.wear?.neck ? HL.SCARF_GUARD : 1) && this.makeSick(o, src.sick.kind, src)) n++;
    }
  }
  setSeason(s) { if (s === this.season) return; if (s !== "winter") this.firstSnowYear = null; this.season = s; this.emit("season", s); }   // 겨울이 지나가면 다음 겨울의 눈이 다시 첫눈
  setWeather(kind) {
    const prev = this.weather.kind; this.weather = { kind, t: S.weatherDuration(kind, this.wrnd) }; this.emit("weather", this.weather);
    if (kind === "snow" && this.season === "winter") this.firstSnow();
    if (kind === "clear" && (prev === "rain" || prev === "storm") && !this.isNight && this.skyRnd() < RAINBOW_CHANCE) this.startSky("rainbow");   // 낮에 비가 갠 뒤
  }
  // ---- 드문 하늘(무지개·유성우·첫눈)
  /** 이번 겨울 첫눈이면 기록하고 알림(겨울마다 한 번). force: 시험용으로 다시 알림. 알렸으면 true */
  firstSnow(force = false) {
    const year = this.winterYear ?? 0;
    if (this.firstSnowYear === "?") this.firstSnowYear = year;                      // 눈이 쌓인 채 넘어온 예전 저장: 이번 겨울 첫눈은 이미 본 것으로
    if (!force && this.firstSnowYear === year) return false;
    this.firstSnowYear = year; this.skySeen.firstSnow++; this.emit("firstSnow", { def: SKY_EVENTS.firstSnow }); this.skyLook(SKY_EVENTS.firstSnow.emote); return true;
  }
  /** 무지개·유성우를 띄움. forced(시험용 손잡이): 낮밤·날씨와 상관없이 시간이 다 될 때까지 떠 있음 */
  startSky(kind, forced = false) {
    const def = SKY_EVENTS[kind]; if (!def?.secs) return false;
    this.sky = { kind, t: def.secs, found: 0 }; if (forced) this.sky.forced = true; this.starClock = 0; this.skyClock = 0;
    this.skySeen[kind]++; this.emit("sky", { kind, def }); this.skyLook(def.emote); return true;
  }
  /** 하늘 일이 시작되면 밖에서 깨어 있는 갈매미가(마리마다 SKY_LOOK_CHANCE) 올려다봄: 쉬거나 산책하던 갈매미는 잠깐 멈춰 서고, 일하던 갈매미는 말풍선만 */
  skyLook(text) {
    for (const u of this.units) {
      if (u.insideBuildingId || u.swimming || u.sailing || [UnitState.Sleep, UnitState.Held].includes(u.state) || this.skyRnd() >= SKY_LOOK_CHANCE) continue;
      if (u.state === UnitState.Idle) u.timer = Math.max(u.timer || 0, 2.5);
      else if (u.state === UnitState.Wander) { u.activity = null; setIdle(u, this.skyRnd, this, 2.5); }   // 산책은 그만둬도 나쁜 경험이 아님
      emote(u, text, 2.5);
    }
  }
  stepSky(dt) {
    const s = this.sky;
    if (!s) {                                                                       // 맑은 밤이 이어지면 가끔 유성우
      if (this.isNight !== true || this.weather.kind !== "clear") { this.skyClock = 0; return; }
      if ((this.skyClock += dt) >= METEOR_CHECK_SECS) { this.skyClock = 0; if (this.skyRnd() < METEOR_CHANCE) this.startSky("meteor"); }
      return;
    }
    const fits = s.forced || this.weather.kind === "clear" && (s.kind === "meteor" ? this.isNight === true : !this.isNight);
    if ((s.t -= dt) <= 0 || !fits) { this.sky = null; this.emit("skyEnd", s); return; }   // 시간이 다 됐거나 날이 흐려짐·낮밤이 바뀜
    if (s.kind !== "meteor" || (this.starClock += dt) < STAR_CHECK_SECS) return;
    this.starClock = 0; const item = ITEMS.find(i => i.id === STAR_ITEM);
    for (const u of this.units) {                                                   // 깨어서 밖에 있는 야행성 갈매미가 별조각을 주움
      if (s.found >= STAR_MAX || !nightOwl(u) || u.insideBuildingId || [UnitState.Sleep, UnitState.Held].includes(u.state) || this.skyRnd() >= STAR_CHANCE) continue;
      s.found++; stashAdd(u, item.id); emote(u, "⭐", 2.5); this.emit("starPiece", { u, item });   // 주운 갈매미의 소지품
    }
  }
  /** 눈 깊이: 겨울 눈 오는 날 약 80초에 가득, 겨울 맑은 날은 0.55까지 천천히, 비·다른 계절엔 녹음 */
  stepSnow(dt) {
    // 눈은 눈이 올 때만 쌓임(눈 1.0까지 80초, 겨울 폭풍 0.7까지 400초). 맑거나 흐린 겨울날엔 쌓인 눈이 아주 천천히 녹고(1.0이 다 녹는 데 1800초 = 마을 사흘),
    // 겨울비엔 300초, 다른 계절엔 비 30초 · 그 밖 60초에 1.0씩 녹음
    const k = this.weather.kind, winter = this.season === "winter";
    const goal = !winter ? 0 : k === "snow" ? 1 : k === "storm" ? Math.max(0.7, this.snow) : 0;
    const rate = goal > this.snow ? (k === "snow" ? 1 / 80 : 1 / 400) : !winter ? (k === "rain" ? 1 / 30 : 1 / 60) : k === "rain" ? 1 / 300 : 1 / 1800;
    this.snow += Math.sign(goal - this.snow) * Math.min(Math.abs(goal - this.snow), rate * dt);
  }
  stepWeather(dt) { if ((this.weather.t -= dt) <= 0) this.setWeather(S.pickWeather(this.season || "autumn", this.wrnd, this.weather.kind)); }

  // ---- 다리·선착장·배
  /** 공사할 때 서는 칸: 보통은 문 앞, 다리는 이미 걸을 수 있는 이웃 칸(땅이나 다 지은 다리). 없으면 null(아직 못 지음) */
  workSpot(b) {
    if (!BUILDINGS[b.defId].bridge) return b.door;
    const [x, z] = b.cells[0]; for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) if (this.grid.isWalkable(x + dx, z + dz)) return { x: x + dx, z: z + dz };
    return null;
  }
  /** 걸어서 이어진 땅 덩어리 번호: at(x, z)로 물음(chunkComps.js). 땅·건물이 바뀔 때만(grid.version) 새로 셈. 청크를 올리고 내리는 일은 version을 안 바꿈 */
  comps() {
    const g = this.grid; if (this._comp && this._compV === g.version && this._comp.g === g) return this._comp;
    this._comp = new CompLabels(g); this._compV = g.version; return this._comp;
  }
  /** 칸의 덩어리 번호. 걸을 수 없으면 −1. 넓은 섬은 안 가 본 곳도 처음 물을 때 만들어 셈(−1 = 못 닿음이 아님) */
  compAt(x, z) { return this.comps().at(x, z); }
  piers() { return [...this.buildings.values()].filter(b => BUILDINGS[b.defId].pier && this.isDone(b)); }
  /** 🆘 갇힌 배고픈 갈매미 데려오기: 걸어서도 배로도 은행 쪽 땅에 못 가는 곳(건물·물에 둘러싸인 빈터, 다리가 없어진 작은 섬)에서
   *  먹을 것을 못 구하면(unitBrain "eat"이 다 실패하고 포만감이 RATION_FULL 밑) 은행 앞 빈칸으로 옮김 → 저장고에서 나눠 받을 수 있게.
   *  (famesim 열심히 씨앗 1, 28일째: 나무꾼이 은행과 다른 덩어리에 혼자 남아 포만감 0으로 1,000초 넘게 돌아다님) 옮겼으면 true */
  rescueTrapped(u) {
    const bk = this.bankB(); if (!bk || !u || u.insideBuildingId || u.sailing || u.swimming) return false;
    const sx = Math.floor(u.x), sz = Math.floor(u.z), a = this.compAt(sx, sz), b = this.compAt(bk.door.x, bk.door.z);
    if (a < 0 || b < 0 || a === b || this.ferryRoute(sx, sz, bk.door.x, bk.door.z)) return false;
    const spot = nearestWalkable(this.grid, bk.door.x, bk.door.z, 6); if (!spot || this.compAt(spot[0], spot[1]) !== b) return false;
    u.x = spot[0] + 0.5; u.z = spot[1] + 0.5; u.y = this.standHeight?.(u.x, u.z) ?? u.y; u.path = null; u.pathIndex = 0; u.goal = null;
    emote(u, "🆘 살았다!", 2.4); this.emit("rescued", { u, x: u.x, z: u.z }); return true;
  }
  /** 배 길: 출발 칸 덩어리의 선착장 → 도착 칸 덩어리의 선착장(가장 가까운 것끼리). 없으면 null */
  ferryRoute(sx, sz, gx, gz) {
    const a0 = this.compAt(sx, sz), b0 = this.compAt(gx, gz); if (a0 < 0 || b0 < 0 || a0 === b0) return null;
    const ps = this.piers(), near = (list, x, z) => list.sort((p, q) => Math.hypot(p.door.x - x, p.door.z - z) - Math.hypot(q.door.x - x, q.door.z - z))[0];
    const A = near(ps.filter(p => this.compAt(p.door.x, p.door.z) === a0), sx, sz), B = near(ps.filter(p => this.compAt(p.door.x, p.door.z) === b0), gx, gz);
    return A && B ? { A, B } : null;
  }
  /** 선착장 앞 물 칸(배를 대는 곳) */
  berth(p) { const [x, z] = p.cells[0]; return { x: 2 * x - p.door.x, z: 2 * z - p.door.z }; }
  /** 두 물 칸 사이 뱃길(물 칸만, 8방향 A*). 못 찾으면 곧은 줄 */
  seaPath(a, b) {
    const g = this.grid, open = [[a.x, a.z, 0]], dist = new Map([[g.index(a.x, a.z), 0]]), from = new Map();
    const water = (x, z) => g.inBounds(x, z) && g.isWater(x, z) && (!g.get(x, z).occupiedId || BUILDINGS[this.buildings.get(g.get(x, z).occupiedId)?.defId]?.bridge);
    const h = (x, z) => Math.hypot(x - b.x, z - b.z); let n = 0;
    while (open.length && n++ < 40000) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][2] + h(open[i][0], open[i][1]) < open[bi][2] + h(open[bi][0], open[bi][1])) bi = i;
      const [x, z, d] = open.splice(bi, 1)[0];
      if (x === b.x && z === b.z) { const out = []; let k = g.index(x, z); while (k !== undefined) { out.push([g.xOf(k), g.zOf(k)]); k = from.get(k); } return out.reverse().filter((_, i, arr) => i % 3 === 0 || i === arr.length - 1); }
      for (const [dx, dz, c] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]]) {
        const nx = x + dx, nz = z + dz; if (!water(nx, nz) && !(nx === b.x && nz === b.z)) continue;
        const k = g.index(nx, nz), nd = d + c; if (nd < (dist.get(k) ?? Infinity)) { dist.set(k, nd); from.set(k, g.index(x, z)); open.push([nx, nz, nd]); }
      }
    }
    return [[a.x, a.z], [b.x, b.z]];
  }

  // ---- 실내 꾸미기: 잡화점(별 2개 마을)에서 집주인이 자기 돈으로 가구를 사서 자기 집에 놓음(낸 돈은 은행으로 = 회수)
  shopB() { for (const b of this.buildings.values()) if (b.defId === "shop" && this.isDone(b)) return b; return null; }
  /** 가구를 파는 곳(다 지은 잡화점·가구가게 가운데 집에서 가까운 것). 가구가게는 잡화점과 같이 팖: 잡화점만 있는 예전 섬은 그대로, 옷은 잡화점에서만 */
  furnShopB(u = null) {
    const home = u?.home && this.buildings.get(u.home), d = b => home ? Math.hypot(b.door.x - home.door.x, b.door.z - home.door.z) : 0; let best = null;
    for (const b of this.buildings.values()) if ((b.defId === "shop" || BUILDINGS[b.defId]?.furnShop) && this.isDone(b) && (!best || d(b) < d(best))) best = b;
    return best;
  }
  buyFurniture(u, id) {
    const def = FURNITURE[id], home = u.home && this.buildings.get(u.home);
    if (!def?.price || !home || !this.furnShopB(u) || (u.coins || 0) < def.price) return false;
    u.coins -= def.price; this.deposit(def.price, "returned", "shop");
    if (!F.autoPlace(this, home, id)) { const it = F.room(home); it.stash[id] = (it.stash[id] || 0) + 1; emote(u, F.NO_ROOM_SAY, 2.4); }   // 자리가 없으면 억지로 안 놓고 창고에
    this.emit("furnitureBought", { u, id, b: home }); return true;
  }

  // ---- 전기(다 지은 풍차 발전소 둘레 POWER_RANGE칸 — 규칙은 world/power.js 한 곳). 가로등·건물 등불·집 창가 불빛·만족도 ⚡가 모두 이것을 봄
  powered(b) { return PW.powered(this, b); }
  poweredAt(x, z) { return PW.poweredAt(this, x, z); }
  aquariumB() { for (const b of this.buildings.values()) if (b.defId === "aquarium" && this.isDone(b)) return b; return null; }
  /** 수족관 기증(알림 없이): 수족관이 있고 아직 기증 안 한 희귀 이상 종류면 한 마리를 기증하고, 기념 선물(낚시 가구)이 있으면 마을 가방에 넣음.
   *  돌려주는 값: 기증했으면 이번에 받은 선물들 [{ item, gift }](없으면 빈 배열), 기증하지 않았으면 null */
  donateFish(f) {
    if (!donatable(f) || this.donated[f.id] || !this.aquariumB()) return null;
    this.donated[f.id] = true; const gifts = [];
    for (const n = giftsEarned(this.donated); this.donateGifts < n; this.donateGifts++) {
      const gift = DONATE_GIFTS[this.donateGifts], item = ITEMS.find(i => i.id === gift.item); if (!item) continue;
      this.items[item.id] = (this.items[item.id] || 0) + 1; gifts.push({ item, gift });
    }
    return gifts;
  }
  /** 🎒 배낭의 이 물건을 수족관에 기증할 수 있나: 예전 저장에 남은 보물 물고기(world.treasures) 가운데 donateFish와 같은 규칙(희귀 이상 · 아직 안 한 종류 · 다 지은 수족관) */
  canDonate(id) { const f = FISH.find(o => o.id === id); return !!f && (this.treasures[id] || 0) > 0 && donatable(f) && !this.donated[id] && !!this.aquariumB(); }
  /** 🎒 배낭에서 기증(canDonate일 때): 한 마리를 donateFish로 기증하고 알림(tellDonation). 받은 기념 선물들을 돌려줌, 못 하면 null */
  donateTreasure(id) {
    if (!this.canDonate(id)) return null; const f = FISH.find(o => o.id === id), gifts = this.donateFish(f); if (!gifts) return null;
    if (!--this.treasures[id]) { delete this.treasures[id]; delete this.keep[id]; }
    this.tellDonation(null, f, gifts); return gifts;
  }
  /** 기증 알림(알림 줄·소식지): 기증 한 줄 + 선물마다 한 줄. kept: 갈매미가 아껴 둔(소지품의) 물고기를 기증 */
  tellDonation(u, fish, gifts, size = null, kept = false) { this.emit("donate", { u, fish, size, kept }); for (const g of gifts) this.emit("donateGift", { ...g, count: Object.keys(this.donated).length }); }
  /** 이 갈매미가 아껴 둔(소지품의) 아직 기증 안 한 희귀 이상 물고기를 종류마다 한 마리씩 기증(수족관이 있을 때). 기증한 물고기들을 돌려줌 */
  donateFromStash(u) {
    const out = []; if (!u?.stash || !this.aquariumB()) return out;
    for (const f of FISH) {
      if (!(u.stash[f.id] > 0) || this.donated[f.id]) continue;
      const gifts = this.donateFish(f); if (!gifts) continue;
      if (!--u.stash[f.id]) delete u.stash[f.id];
      this.tellDonation(u, f, gifts, null, true); out.push(f);
    }
    return out;
  }
  /** 모든 갈매미가 아껴 둔 물고기를 기증(수족관이 다 지어졌을 때) */
  donateStashes() { for (const u of this.units) this.donateFromStash(u); }
  /** 갈매미 AI: 시장에 소지품을 팔러 가도 될까. 중앙은행이 켜진 섬은 금고 − BUY_KEEP × P로 팔 것 하나라도 살 수 있을 때만(못 사는데 가면 0개 팔고 돌아와 또 가는 헛걸음이 되풀이되어 공사를 안 맡음. 60일 시뮬 찍지 않음 씨앗 3·5·7: 이 조건이 없으면 다 지은 건물 29·짓는 중 26·물가 2.20, 있으면 60·0.67·0.70) */
  stashCanSell(u) { if (!this.monOn()) return true; const budget = this.bank.vault - this.vaultKeep(); return Object.keys(stashSellable(u)).some(id => stashPrice(id) <= budget); }
  /** 갈매미가 스스로 소지품을 팖: 먼저 수족관 기증, 그다음 팔 것(belongings.js stashSellable)을 카탈로그 값에 팖.
   *  상인 B안: 은행 창구(시장 당번이 근무 중이면 시장 창구)에서 팖. 창구 몫 STASH_CUT/개는 금고에 남음(갈매미는 값 − 몫을 받음).
   *  경제 마을이면 은행이 사들임(중앙은행이 켜진 섬은 금고 돈으로, 금고가 허락하는 만큼; 꺼진 예전 규칙은 새 돈)(물건은 마을 밖으로).
   *  창구(은행·시장, 경제가 없으면 가판대)가 없으면 아무 일 없음. 돌려주는 값: { n 판 개수, coins 판 값, cut 창구 몫, items [{ id, n }], donated [물고기] } */
  sellStash(u) {
    const place = this.rawCounter();                                           // 은행 창구(시장 당번이 근무 중이면 시장 창구). 은행도 시장도 없으면 못 팖
    if (!u || !place) return { n: 0, coins: 0, cut: 0, items: [], donated: [] };
    const donated = this.donateFromStash(u), items = []; let n = 0, coins = 0;
    const mon = this.monOn(); let budget = mon ? Math.max(0, Math.floor(this.bank.vault - this.vaultKeep())) : Infinity;   // 중앙은행: 은행이 금고 돈으로 사 줌(금고 − BUY_KEEP × P 만큼만, 나머지는 소지품에 남음)
    for (const [id, k0] of Object.entries(stashSellable(u))) { const p = stashPrice(id), k = Math.min(k0, p > 0 ? Math.floor(budget / p) : k0); if (!(k > 0)) continue; budget -= p * k; coins += p * k; n += k; if (!(u.stash[id] -= k)) delete u.stash[id]; items.push({ id, n: k }); }
    const cut = Math.min(coins, STASH_CUT * n), paid = coins - cut;              // 창구 몫은 금고에 남음(금고가 내는 돈 = 값 − 몫)
    if (mon) { const bk = this.bank; bk.vault -= paid; bk.bought += paid; if (paid) this.led("buy", paid); this.checkLow(); }
    u.coins = (u.coins || 0) + paid; if (this.economy && !mon) this.bank.issued += paid;
    if (n) this.emit("stashSale", { u, m: null, items, coins, cut, b: (u.insideBuildingId && this.buildings.get(u.insideBuildingId)) || place });
    return { n, coins, cut, items, donated };
  }
  postB() { for (const b of this.buildings.values()) if (b.defId === "post" && this.isDone(b)) return b; return null; }
  // ---- 포장도로·만족도(2초마다 다시 셈)
  updateRoads() {
    const net = RD.roadNet(this); this.roads = { net };
    for (const u of this.units) { const s = RD.satisfaction(this, u, net); u.sat = s.value; u.satParts = s.parts; }

    // 길이 이어져 더 바랄 게 없으면 부탁을 바로 지움(갈매미가 오래 자는 동안 지난 부탁이 남지 않게 — 잠은 askRoad를 부르지 않음)
    if (this.roadAsks) for (const [k, a] of [...this.roadAsks]) if (!a.u || !roadWant(this, a.u)) { this.roadAsks.delete(k); if (a.u) a.u.roadAskAt = null; }
  }
  avgSat() { return this.units.reduce((a, u) => a + (u.sat ?? 50), 0) / Math.max(1, this.units.length); }
  // ---- ⭐ 별(fame.js): 평판은 이미 있는 일에서(주민 소원 · 축제 · 이야기 고치기). 난수를 쓰지 않음
  fameOf(ev, a) {
    const f = this.fame; if (!f) return;
    if (ev === "wishDone") { if (a?.wish?.id !== "festival") FA.addRep(f, FA.REP.wish); }   // 축제 소원은 축제가 끝날 때 +3으로 한 번만 셈
    else if (ev === "festivalEnd") { FA.addRep(f, FA.REP.festival); f.festivals++; }
    else if (ev === "storyRestore") FA.addRep(f, FA.REP.restore);
  }
  /** 별 판정(2초마다): 조건 기억 → 오를 수 있으면 오름. 오를 때마다 rank 맞추기 · 갈매미마다 축하금 · "starUp" */
  stepStars() {
    for (const n of FA.judgeStars(this)) {
      this.fame.starDay[n] = newsDay(this.time); this.rank = Math.max(this.rank, FA.rankOfStars(n));
      if (n >= 1 && !this.fame.islandName) this.fame.islandName = FA.ISLAND_DEFAULT;   // ★1: 부두에 섬 이름 간판(기본 이름, 부두 카드에서 바꿈)
      if (n >= 5 && !this.fame.statue) { this.fame.statue = GU.statueOf(this); GU.queueMail(this.fame, GU.bundleMail(this)); }   // ★5: 첫 갈매미 동상 · 그동안 다녀간 손님들의 축하 엽서 묶음
      if (this.economy) for (const u of this.units) this.issue(u, RANK_REWARD);
      this.emit("starUp", { stars: n, def: FA.STARS[n], unlock: FA.STARS[n].unlock });
    }
  }
  stepRank() { this.stepStars(); }

  // ---- ⛵ 배와 손님(boats.js · guests.js · units/guestBrain.js). 월드 난수를 쓰지 않음
  /** 배: 첫 배(안내가 끝나고 곧) · 날마다 한 척(기기 시계 BOAT_HOUR시). 꺼 둔 동안 지나간 배는 손님만 부두에 남아 기다림.
   *  away: 다녀온 사이 편지가 이 배를 이미 적음(알림 줄에 다시 안 띄움). 새로 온 손님 목록 */
  stepBoats(dt, { away = false } = {}) {
    if (this.boat && this.boat.t > 0) this.boat.t = Math.max(0, this.boat.t - dt);
    const clock = this.boatClock, f = this.fame; if (!clock || !f) return [];
    const came = [];
    if (this.boatPrev === undefined) for (const g of this.guests.filter(o => o.ready)) this.guestDepart(g, { away });   // 떠날 준비가 된 채 저장한 손님: 새 손님보다 먼저 떠남(편지가 없는 짧은 비움이면 away=false → 쪽배·선물 띠가 보임)
    const due = BT.dueSlot(clock);
    if (!f.lastSlot) f.lastSlot = due || "";                                         // 새 섬·옛 저장: 오늘 배는 첫 배가 대신함
    else { f.lastSlot = BT.clampSlot(f.lastSlot, clock); const slot = BT.boatDue(f.lastSlot, clock);   // clampSlot: 먼 앞날로 돌렸던 시계를 되돌려도 배가 몇 년씩 끊기지 않게
      if (slot) { const live = this.boatPrev !== undefined; f.lastSlot = slot; came.push(...this.boatArrive(slot, BT.boatSize(f.stars), { live, away })); } }
    if (!f.firstBoat && this.units.length && !this.boatHold) {
      f.firstWait = (f.firstWait || 0) + dt;
      if (f.firstWait >= BT.FIRST_BOAT_WAIT) { f.firstBoat = true; came.push(...this.boatArrive(BT.FIRST_SLOT, 1, { live: true, first: true, away })); }
    }
    this.boatPrev = due; return came;
  }
  /** 배 한 척이 닿음: 손님 n명(손님 상한까지) → 숙소 → 바라는 것 → 숙박비. 꽉 찼으면 아무도 안 내림 */
  boatArrive(slot, n, { live = false, first = false, away = false } = {}) {
    n = Math.min(n, Math.max(0, (this.maxGuests ?? BT.MAX_GUESTS) - this.guests.length)); if (!(n > 0)) return [];
    const list = GU.makeGuests(this, slot, n), sail = live && !this.boatSkip && !!GU.findHarbor(this);
    for (const g of list) { g.onBoat = sail; this.guests.push(g); }
    GU.assignBeds(this);
    const known = FA.knownForms(this), fresh = [];                                 // 처음 보는 모습의 손님(도감 「만남」)
    for (const g of list) if (g.form !== EV.BASE_FORM && !known.has(g.form)) { known.add(g.form); fresh.push(g); }
    for (const g of list) { g.wishes = GU.pickWishes(this, g, GU.wishRng(this, g), { first }); this.fame.hosted++; this.fame.kinds[g.kind] = true; this.fame.forms[g.form] = true; this.guestPay(g); }
    if (sail) this.boat = { slot, t: BT.BOAT_SECS, n: list.length, stars: this.fame.stars };
    const h = GU.findHarbor(this); this.emit("guestArrive", { slot, guests: list, n: list.length, live: sail, first, away, go: h ? { x: h.x, z: h.z } : null });   // go: 알림을 누르면 부두로
    for (const g of fresh) this.emit("guestMeet", { g, form: g.form, away });   // 도감에 「만남」 표시가 처음 생김(중간 보상 띠 · 다녀온 사이면 소식지에만)
    return list;
  }
  /** 손님 숙박비: 묵는 손님이 하룻밤(stayKey)에 한 번 GUEST_FEE → 금고. 섬 밖 돈(장부 'guest' · bank.guestIn — 돈의 합 보존 규칙의 예외). 낸 돈 */
  guestPay(g) {
    if (!g?.bed || !this.economy) return 0; const key = this.stayKey(); if (g.paid === key) return 0; g.paid = key;
    const n = GU.GUEST_FEE, bk = this.bank; bk.vault += n; bk.guestIn = (bk.guestIn || 0) + n; this.led("guest", n);
    if (bk.vault >= BK.VAULT_REARM) bk.low = 0;
    this.settleOwed(); this.emit("guestPay", { g, n, total: n }); return n;
  }
  /** 손님 한 프레임: 머리 → 켜 둔 시간 → 떠날 준비. 1초마다 바람 판정(✨) · 다 이루면 반했어요 · 새 밤이면 숙박비 */
  stepGuests(dt) {
    if (!this.guests.length) return;
    for (const g of [...this.guests]) {
      stepGuest(g, dt, this); this.crowd?.move(g); if (!this.guests.includes(g) || g.state === "boat") continue;
      g.stayed += dt;
      if (!g.ready && g.stayed >= GU.stayNeed(g)) { g.ready = true; g.readyAt = g.stayed; if (!(g.sayT > 0.5)) { const say = GU.kindLine(g, "leave", g.rng); if (say) { g.say = say; g.sayT = 2.6; } } }   // 떠날 준비: 종류마다 다른 작별 말(반말)
      else if (g.ready && g.readyAt == null) g.readyAt = g.stayed;                  // 준비된 채 저장한 손님(readyAt은 저장 안 함): 불러온 때부터 LEAVE_WAIT를 셈
      if (g.ready && g.stayed - (g.readyAt ?? g.stayed) >= GU.LEAVE_WAIT) this.guestDepart(g);   // 부두에 못 닿아도 떠남
    }
    if ((this.guestClock += dt) < 1) return; this.guestClock = 0;
    for (const g of [...this.guests]) {
      if (g.state === "boat") continue;
      for (const x of GU.checkWishes(this, g)) { const say = GU.wishLabel(this, g, x).say; g.say = say ? `✨ ${say}` : "✨"; g.sayT = 2.6; this.emit("guestWish", { g, wish: x }); }   // ✓는 머리 위 ✨ 말풍선(알림 줄 없음)
      if (!g.delight && g.wishes.length && g.wishes.every(x => x.done)) { g.delight = true; g.askAt = g.stayed + 4; this.fame.delighted++; g.say = GU.delightSay(g); g.sayT = 3; this.emit("guestDelight", { g }); }
      if (g.delight && !g.asked && g.stayed >= (g.askAt ?? 0) && !(g.sayT > 0.3) && GU.settleCheck(this, g).ok) { g.asked = true; g.say = `🏠 ${SETTLE_TEXT.bubble}`; g.sayT = 3.2; }   // 반한 뒤 한 번: 「여기 살고 싶어…」(손님 카드에 [좋아요])
      this.guestPay(g);
    }
  }
  /** 손님이 떠남: 평판(이룬 바람 · 반했어요) · 작은 선물(내 주머니) · 숙소 비움. { rep, item } */
  guestDepart(g, { away = false } = {}) {
    const i = this.guests.indexOf(g); if (i < 0) return null;
    for (const x of GU.checkWishes(this, g)) this.emit("guestWish", { g, wish: x, away });   // 떠나기 직전 한 번 더 판정(1초 판정 사이에 떠나도 이룬 것은 셈) · away: 편지가 적는 떠남이면 띠 없이
    if (!g.delight && g.wishes.length && g.wishes.every(x => x.done)) { g.delight = true; this.fame.delighted++; this.emit("guestDelight", { g, away }); }
    this.guests.splice(i, 1);
    const rep = GU.guestRep(g); FA.addRep(this.fame, rep);
    const item = GU.guestGift(this, g); if (item) this.items[item.id] = (this.items[item.id] || 0) + 1;
    const b = g.bed && this.buildings.get(g.bed); if (b && b.guest === g.gid) b.guest = null;
    GU.queueMail(this.fame, GU.postcardOf(this, g, rep));                         // 💌 평판을 넉넉히 준 손님: 다음 날 이후 다녀온 사이 편지에 엽서
    this.emit("guestLeave", { g, rep, item, x: g.x, z: g.z, away });
    if (away && this.awayLeft) this.awayLeft.push({ g, rep, item });              // 다녀온 사이 편지가 모아 감(main.js welcomeBack)
    return { rep, item };
  }
  /** 🏠 반한 손님이 주민이 됨(손님 카드 [좋아요]): 모습·이름 그대로. 기본 모습이면 소환처럼 숨은 성향(같은 덱, gullsMade 차례)을 받고 자라서 변신하고,
   *  변신한 모습이면 이미 변신한 셈(evo.via = "guest" · 성향은 그 모습의 것). 집 없는 주민으로 시작(돈 0 · 묵던 빈 집에서 계속 잠 · 품삯이 모이면 보통 규칙대로 집을 삼).
   *  직업은 필요한 것부터 · 실제 하루에 한 명(settleCheck). 월드 난수를 쓰지 않음(자리는 손님이 서 있던 곳, 몸·마음은 손님 번호 난수). 주민이 된 갈매미 · 못 하면 null */
  guestSettle(gid) {
    const g = this.guests.find(o => o.gid === gid); if (!GU.settleCheck(this, g).ok) return null;
    for (const x of GU.checkWishes(this, g)) this.emit("guestWish", { g, wish: x });
    const form = g.form, i = Math.max(0, UNITS.findIndex(d => d.name === form)), base = form === EV.BASE_FORM, day = newsDay(this.time), c = this.center;
    const done = [...this.buildings.values()].filter(b => this.isDone(b)), job = P.jobForSummon(this.units, P.placesOf(done));
    const at = Number.isFinite(g.x) ? [Math.floor(g.x), Math.floor(g.z)] : [Math.floor(c.x), Math.floor(c.z) + 4];
    const spot = nearestWalkable(this.grid, at[0], at[1], 6) || nearestWalkable(this.grid, Math.floor(c.x), Math.floor(c.z)); if (!spot) return null;
    this.guests.splice(this.guests.indexOf(g), 1);
    const b = g.bed && this.buildings.get(g.bed); if (b && b.guest === g.gid) b.guest = null;
    const rep = GU.guestRep(g); FA.addRep(this.fame, rep);                       // 이룬 바람의 평판은 떠날 때처럼(선물·엽서는 없음: 손님이 남으니까)
    const name = this.units.some(u => u.name === g.name) ? this.newName() : g.name;
    const u = this.addUnit(UNITS[i], i, spot[0] + 0.5, spot[1] + 0.5, GU.guestRng(this.seed ?? 7, g.gid, 0x5e77), { id: `u${this.nextGullNo++}`, name, job,
      rarity: base ? "common" : (EV.rarityAfter(form, job, "common") || "common"), tribe: "태초",
      disp: base ? EV.dispFor(this.seed ?? 7, this.gullsMade) : EV.FORM_DISP[form], evo: base ? null : { day, from: EV.BASE_FORM, to: form, via: "guest" } });
    if (base) this.gullsMade++;                                                    // 성향 덱 차례는 기본 모습만 씀(소환과 같은 덱 → 진화 분포가 그대로)
    u.came = { home: g.home, kind: g.kind }; LV.startAdjust(u); u.y = this.standHeight(u.x, u.z); u.heading = g.heading || 0;
    this.formsSeen.add(form); this.fame.settled++; this.fame.settleDay = GU.settleDayKey(this);
    emote(u, SETTLE_TEXT.hello, 2.8);
    if (P.SPECIAL_HOME[form]) this.moveGiantsHome();                               // 자이언트 손님: 묵던 자이언트의 집으로 이사
    this.migrateLate(); GU.assignBeds(this);
    this.emit("guestSettle", { g, u, rep });
    this.emit("unitAdded", u); return u;
  }
  /** 섬 이름 바꾸기(★1부터 부두 간판): 갈매미 이름과 같은 글자 규칙, 8자까지. { ok, reason, name } */
  renameIsland(s) {
    if ((this.fame?.stars || 0) < 1) return { ok: false, reason: "별 하나 마을이 되면 지을 수 있어요", name: "" };
    const r = validName(s); if (!r.ok && !BANNED_NAMES.has(r.name)) return r;     // 갈매미 이름 규칙(허용 글자 · 8자) · 모습·직업 이름을 막는 규칙은 섬 이름엔 안 씀
    this.fame.islandName = r.name; this.emit("islandName", { name: r.name }); return { ok: true, reason: "", name: r.name };
  }
  /** 부두 자리(손님이 내리고 떠나는 곳) */
  harbor() { return GU.findHarbor(this); }

  // ---- 저장고(겨울 대비): 은행이 남는 음식을 사서 쌓아 두고, 배고픈 갈매미에게 시세대로 팔거나(돈 없고 아주 배고프면) 나눠 줌
  granaryB() { for (const b of this.buildings.values()) if (BUILDINGS[b.defId].storehouse && this.isDone(b)) return b; return null; }
  /** 다 지은 저장고 모두(여러 채 가능) */
  storeBs() { const a = []; for (const b of this.buildings.values()) if (BUILDINGS[b.defId].storehouse && this.isDone(b)) a.push(b); return a; }
  /** 저장고 음식 칸: 한 채에 GRANARY_MAX개 × 채 수(음식은 마을 저장고 모두가 같이 씀) */
  granaryCap() { return E.GRANARY_MAX * this.storeBs().length; }
  /** (x, z)에서 가장 가까운 저장고(ok(b)를 만족하는 것만). 없으면 null */
  nearStore(x, z, ok = null) { let best = null, bd = Infinity; for (const b of this.storeBs()) { if (ok && !ok(b)) continue; const d = Math.hypot(b.door.x - x, b.door.z - z); if (d < bd) { bd = d; best = b; } } return best; }
  /** 🏚️ 공용 창고: 저장고 b에 놓인 재료 { wood, stone, iron } (마을 재료 res의 일부) */
  matOf(b) { return (b.mat ||= { wood: 0, stone: 0, iron: 0 }); }
  /** 저장고 b에 더 둘 수 있는 재료 수(E.MAT_CAP − 지금) */
  matRoom(b) { return Math.max(0, E.MAT_CAP - GR.matSum(b.mat)); }
  /** 은행 창고 몫 = 마을 재료 − 저장고들에 놓인 것 */
  bankMat(k) { let n = Math.floor(this.res[k] || 0); for (const b of this.storeBs()) n -= b.mat?.[k] || 0; return Math.max(0, n); }
  /** 재료 개수 맞추기: 다른 곳(공사·되팔기·옛 규칙)이 마을 재료 res를 바로 줄여 저장고 몫 합이 res보다 커지면, 저장고 몫을 줄임(뒤 저장고부터). 다 짓지 않은·없어진 저장고 몫은 은행으로 */
  matFix() {
    for (const b of this.buildings.values()) if (b.mat && !(BUILDINGS[b.defId].storehouse && this.isDone(b))) b.mat = null;
    const sb = this.storeBs();
    for (const k of GR.MATS) { let over = sb.reduce((s, b) => s + (b.mat?.[k] || 0), 0) - Math.max(0, Math.floor(this.res[k] || 0));
      for (let i = sb.length - 1; i >= 0 && over > 0; i--) { const m = sb[i].mat; if (!m?.[k]) continue; const t = Math.min(m[k], over); m[k] -= t; over -= t; } }
  }
  /** 재료를 저장고 b에 둠(이미 마을 재료 res에 든 것 중 은행 창고 몫에서 옮김): 둔 개수 { k: n } */
  matPut(b, items) {
    const m = this.matOf(b), put = {};
    for (const k of GR.MATS) { const n = Math.min(items[k] || 0, this.matRoom(b), this.bankMat(k)); if (n > 0) { m[k] += n; put[k] = n; } }
    return put;
  }
  /** 갈매미 AI: 저장고에 음식을 팔러 가도 될까. 중앙은행이 켜진 섬은 금고 − BUY_KEEP × P로 1개(GRANARY_BUY)라도 살 수 있을 때만(못 사는데 가면 0개 팔고 문 앞에서 또 가기를 되풀이: MON-5 검토 60일 찍지 않음 씨앗 11·13·17에서 stockFood 호출 약 7만 번 중 99.9%가 0개) */
  granaryCanBuy() { return this.stabBuyOk() && (!this.monOn() || this.bank.vault - this.vaultKeep() >= E.GRANARY_BUY); }
  /** 물가 안정: 지금 음식 값(저장고가 풀기 전)이 사 모으는 값 이하인가. 끄기면 늘 사 모음. 저장고가 STAB_FLOOR(반)도 안 찼으면 값과 상관없이 겨울 몫부터 모음
   *  (famesim 무겁게 씨앗 4: 겨울에 값이 비싸 안 사 모으자 저장고가 닷새 0개 → 돈 없는 갈매미 둘이 굶음) */
  stabBuyOk() { const b = this.stabBand(); return !Number.isFinite(b.buy) || (this.granary || 0) < this.granaryCap() * GR.STAB_FLOOR || (this.foodIdx0 ?? E.FOOD_PRICE) <= b.buy; }
  /** 지금 계절의 물가 안정 띠 { n 평소 값, buy 사 모으는 값, cap 푸는 값 } (지수, 물가 P를 곱하기 전) */
  stabBand() { const n = E.FOOD_PRICE + (this.fx.foodPrice || 0); return { n, ...GR.stabBand(this.granaryStab, n, E.FOOD_PRICE) }; }
  /** 저장고가 풀 때 값(지수, 물가 P 곱하기 전): 보통은 지금 값보다 한 칸 싸게, 강하게는 평소 값 */
  stabPrice() { return GR.stabPrice(this.granaryStab, this.stabBand().n, this.foodIdx0 ?? E.FOOD_PRICE, E.FOOD_PRICE); }
  /** 물가 안정 세기 바꾸기(저장고 카드): 0 끄기 · 1 보통 · 2 강하게. 바뀌었으면 true(음식 값을 바로 다시 셈) */
  setGranaryStab(v) { if (![0, 1, 2].includes(v) || v === this.granaryStab) return false; this.granaryStab = v; this.updatePrices(); this.emit("granaryStab", { v }); return true; }
  /** 저장고가 지금 음식을 풀고 있나(값이 평소 값보다 비싸고 음식이 STAB_MIN개 이상) */
  stabSelling() { return !!this.granaryB() && (this.granary || 0) >= GR.STAB_MIN && (this.foodIdx0 ?? 0) > this.stabBand().sell; }
  /** 농부·어부: 먹을 것 FOOD_KEEP+2개를 남기고 나머지를 저장고에 팖(1개 🪙GRANARY_BUY, 중앙은행이 켜진 섬은 금고에서·꺼진 예전 규칙은 새로 찍음) */
  stockFood(u) {
    let n = Math.min(E.meals(u) - (E.FOOD_KEEP + 2), this.granaryCap() - this.granary); if (!this.stabBuyOk()) n = 0;   // 물가 안정: 값이 비싼 때는 사 모으지 않음(저장고가 반도 안 찼으면 그래도 모음)
    if (this.monOn()) n = Math.min(n, Math.floor(Math.max(0, this.bank.vault - this.vaultKeep()) / E.GRANARY_BUY));   // 중앙은행: 금고 돈으로 삼(금고 − BUY_KEEP × P 만큼)
    if (!this.granaryB() || n <= 0) return 0;
    const sold = n;
    for (const k of ["fish", "food"]) { const t = Math.min(u.inv[k], n); u.inv[k] -= t; n -= t; }
    this.granary += sold; GR.granaryTally(this.granaryLog, newsDay(this.time), "stock", sold); if (this.monOn()) this.payOut(u, sold * E.GRANARY_BUY, "buy"); else this.issue(u, sold * E.GRANARY_BUY); this.emit("granary", { u, kind: "stock", n: sold }); return sold;
  }
  /** 저장고에서 음식 하나: 돈이 있으면 시세대로 사고(은행으로 돌아감), 없고 아주 배고프면(포만감 E.RATION_FULL 아래) 나눠 받음 */
  takeFood(u) {
    if (!this.granaryB() || this.granary <= 0) return null;
    const price = this.foodPrice();
    if ((u.coins || 0) >= price) { u.coins -= price; this.deposit(price, "returned", "shop"); this.granary--; u.inv.food++; GR.granaryTally(this.granaryLog, newsDay(this.time), "buy"); this.emit("granary", { u, kind: "buy" }); return "buy"; }
    if ((u.full ?? 80) < E.RATION_FULL) { this.granary--; u.inv.food++; GR.granaryTally(this.granaryLog, newsDay(this.time), "free"); this.emit("granary", { u, kind: "free" }); return "free"; }
    return null;
  }

  // ---- 시세
  foodPrice() { return this.prices.food; }
  updatePrices() {
    for (const k of E.RAW) this.prices[k] = E.marketPrice(k, this.bankMat(k), this.rawBase(k), this.procPrice(k));   // 원자재 매입 값: 은행 창고(저장고 몫 빼고)에 많으면 싸게, 모자라면 비싸게
    const spare = this.units.filter(E.isProducer).reduce((s, u) => s + Math.max(0, E.meals(u) - E.FOOD_KEEP), 0);
    const hungry = this.units.filter(u => (u.full ?? 80) < J.HUNGRY + 10).length / Math.max(1, this.units.length);
    this.prices.food = this.foodIdx0 = E.foodPriceFor(spare, hungry, this.fx.foodPrice);
    if (this.stabSelling()) this.prices.food = this.stabPrice();                // 🏚️ 물가 안정: 저장고가 모은 음식을 푸는 값 위로는 안 오름(사 먹는 갈매미가 저장고로 감)
    if (this.monOn()) this.prices.food = MON.scaleP(this.prices.food, this.bank.mon.P);   // 음식 값 × 물가
  }

  // ---- 친구 사이
  /** 서로 친해짐(amt만큼). 사이 단계가 오르면(친해지는 중 → 친구 → 단짝) 둘 다 말풍선을 띄우고 알림. */
  befriend(a, b, amt) {
    const top = (this.palTop ??= {}), key = [a.unitId, b.unitId].sort().join("|"), was = Math.max(top[key] ?? 0, friendStage(affinity(a, b)));
    const stage = befriend(a, b, amt); top[key] = Math.max(was, stage);
    if (stage <= was) return 0;                                                 // 겁먹어 잠깐 멀어졌다 다시 친해진 사이는 또 알리지 않음
    const d = FRIEND_STAGES[stage]; emote(a, `${d.icon} ${d.name}!`, 3); emote(b, `${d.icon} ${d.name}!`, 3);
    this.emit("friendship", { a, b, stage }); return stage;
  }

  // ---- 🙋 옆에서 거들기 한 판(world/shift.js 머리 글): 시작 · 손 하나 · 한 걸음 · 끝(보상). 판 상태는 저장 안 함
  /** 이 건물에서 거들 수 있나(다 지은 병원·목욕탕·카페·빵집). 당번이 있어도 됨(옆에서 거들기, 사용자 결정) */
  canShift(b) { return !!b && !!SH.shiftKindOf(b.defId) && this.buildings.get(b.id) === b && this.isDone(b); }
  /** 판 시작(약은 여기서 주지 않음 — stepShift가 SHIFT_PAY_MIN초를 넘긴 뒤에 줌). 판(없으면 null) */
  shiftStart(b) {
    if (!this.canShift(b)) return null; if (this.shift) this.shiftEnd("leave");
    const kind = SH.shiftKindOf(b.defId), run = this.shift = SH.newRun(kind, b.id); this.shiftResult = null;
    Object.assign(run, SH.runExtra3a(kind, run.secs));   // 📚 도서관 · 🎭 공연장 칸(그 밖의 판은 그대로)
    this.pruneShiftHeld(b.id);
    this.emit("shiftStart", { b, kind }); return run;
  }
  /** 판 손님: 그 건물 안의 실제 갈매미(병원은 누운 환자, 목욕탕·카페·빵집은 들른 갈매미). 당번(바리스타 등)은 손님이 아님 */
  shiftGuests(run = this.shift) {
    if (!run) return []; const duty = new Set(Object.values(DU.DUTY_ROLES).map(r => r.act));
    return this.units.filter(u => u.insideBuildingId === run.bId && !duty.has(u.insideAct) && (run.kind !== "clinic" || !!u.sick));
  }
  /** 판에서 손 하나. clinic: "beat"(arg = 환자 unitId) · "prep"(환자가 없을 때 침대 정리). bath: "heat"(arg = 누르는 중 true/false) · "cold"(찬물 한 번).
   *  돌려주는 값: beat → { judge: "good"|"ok"|"miss"|"wait", size } · 그 밖 → true · 못 함 → null */
  shiftAct(type, arg) {
    const run = this.shift; if (!run || run.done) return null;
    if (run.kind === "clinic") {
      if (type === "beat") {
        const u = this.shiftGuests(run).find(o => o.unitId === arg); if (!u) return null;
        const g = run.guests[u.unitId] ||= { good: 0, last: -9 }; if (run.t - g.last < SH.BEAT_GAP) return { judge: "wait", size: 0 };
        const max = (HL.SICK[u.sick.kind] || HL.SICK.cold).left, size = SH.breathSize(run.t, SH.breathPeriod(u.sick.left, max), SH.breathOffset(u.unitId)), judge = SH.judgeBeat(size);
        g.last = run.t; run.taps++; if (judge === "good") { run.good++; g.good++; } else if (judge === "ok") run.ok++;
        return { judge, size };
      }
      if (type === "prep") { if (this.shiftGuests(run).length) return null; run.prep++; return true; }
      return null;
    }
    if (run.kind === "bath") {
      if (type === "heat") { run.heat = !!arg; return true; }
      if (type === "cold") { run.water = Math.max(SH.BATH_MIN, run.water - SH.BATH_COLD_TAP); return true; }
    }
    // ☕ 주문 맞추기: "cup"(arg = 잔 id) · "prep"(손님이 없을 때 컵 닦기). 돈과 체온은 바꾸지 않음 — 손님 말풍선(emote, 보이기만)과 판 점수뿐
    //  당번 바리스타가 있어도 그대로: 바리스타는 코코아 줄(stepCafes·serveCocoa)을 예전처럼 받고, 이 주문은 쉬러 온 손님 대접이라 겹치지 않음
    if (run.kind === "cafe") {
      if (type === "prep") { if (this.shiftGuests(run).length) return null; run.prep++; return true; }
      if (type !== "cup" || !run.order) return null;
      if (run.t < (run.cupLock || 0)) return { judge: "lock" };   // 틀린 뒤 잠깐 잠김: 셈 안 함
      const o = run.order, judge = SH.judgeCup(o.drink, arg, run.t - o.t0);
      if (judge === "wrong") { run.miss++; run.cupLock = run.t + SH.CUP_LOCK; return { judge }; }
      const u = this.units.find(x => x.unitId === o.id); run[judge]++; (run.guests[o.id] ||= { good: 0 }).good++;
      if (u) { emote(u, `${SH.DRINKS[o.drink].icon} 고마워요`, 2); this.emit("shiftCup", { u, b: this.buildings.get(run.bId), drink: o.drink }); }
      run.order = null; run.orderGap = SH.ORDER_GAP; return { judge, drink: o.drink };
    }
    // 🥐 굽기 타이밍: "bake"(꺼내기). 빵집엔 당번 자리가 없어 늘 플레이어 혼자. 구운 빵은 점수뿐(진열대·지갑·저장고 그대로)
    if (run.kind === "bakery") {
      if (type !== "bake") return null;
      if (run.ovenGap > 0) return { judge: "wait" };
      const judge = SH.judgeBake(run.oven); if (judge === "wait") { run.early = (run.early || 0) + 1; return { judge }; }   // 반죽일 때 일찍: 분모에만
      run[judge]++; for (const u of this.shiftGuests(run)) { const g = run.guests[u.unitId] ||= { good: 0 }; if (judge === "good") g.good++; }   // 그때 안에 있던 손님 = 갓 구운 냄새를 맡은 손님
      run.tray++; run.oven = 0; run.ovenGap = SH.BAKE_GAP; return { judge };
    }
    // 📚 책 제자리 꽂기: "shelf"(arg = 책장 칸 id). 당번 자리가 없어 늘 플레이어 혼자. 꽂은 책은 점수뿐(마을 값 그대로)
    if (run.kind === "library") {
      if (type !== "shelf" || !run.book) return null;
      if (run.t < (run.shelfLock || 0)) return { judge: "lock" };   // 틀린 뒤 잠깐 잠김: 셈 안 함
      const bk = run.book, judge = SH.judgeShelf(bk.kind, arg, run.t - bk.t0);
      if (judge === "wrong") { run.miss++; run.shelfLock = run.t + SH.SHELF_LOCK; return { judge }; }
      run[judge]++; if (bk.id) (run.guests[bk.id] ||= { good: 0 }).good++;
      const u = bk.id && this.units.find(x => x.unitId === bk.id && x.insideBuildingId === run.bId);
      if (u) { emote(u, "📖 고마워요", 2); this.emit("shiftShelf", { u, b: this.buildings.get(run.bId), book: bk.kind }); }
      run.book = null; run.bookGap = SH.BOOK_GAP; return { judge, book: bk.kind };
    }
    // 🎭 박자 맞추기: "note"(톡). 다음 음표와의 어긋남으로 판정. 노래하던 손님(그때 안에 있던 손님)은 good 음표에 정 셈. 연속 STAGE_CHEER번마다 손님 🎶 신나요(보이기만)
    if (run.kind === "stage") {
      if (type !== "note") return null;
      const n = SH.notesPassed(run.notes, run.ni, run.t); if (n) { run.pass += n; run.ni += n; run.combo = 0; }
      const judge = SH.judgeNote(run.notes[run.ni], run.t);
      if (judge === "empty") { run.empty++; run.combo = 0; return { judge }; }
      run.ni++; run[judge]++; run.combo++; const gs = this.shiftGuests(run);
      for (const u of gs) { const g = run.guests[u.unitId] ||= { good: 0 }; if (judge === "good") g.good++; }
      if (run.combo % SH.STAGE_CHEER === 0) { for (const u of gs) emote(u, "🎶 신나요", 1.5); if (gs.length) this.emit("shiftCheer", { u: gs[0], b: this.buildings.get(run.bId), combo: run.combo }); }
      return { judge, combo: run.combo };
    }
    if (SH.TASK_KINDS.has(run.kind)) return this.shiftTask(run, type, arg);   // 🏦📮 3단계(아래 shiftTask)
    return null;
  }
  /** 숨결 방울 크기(화면용): 이 환자의 지금 방울 0~1 */
  shiftBreath(u) { const run = this.shift; if (!run || !u?.sick) return 0; const max = (HL.SICK[u.sick.kind] || HL.SICK.cold).left; return SH.breathSize(run.t, SH.breathPeriod(u.sick.left, max), SH.breathOffset(u.unitId)); }
  /** 판 한 걸음(World.update, 판 동안 배속 ×1이라 마을 초 = 실제 초): 시계 · 손님이 머문 초 · 물 온도와 점수 · 시간이 다 되면 끝 */
  stepShift(dt) {
    const run = this.shift; if (!run) return; const b = this.buildings.get(run.bId);
    if (!b || !this.isDone(b)) { this.shiftEnd("gone"); return; }
    const t0 = run.t; run.t += dt; const gs = this.shiftGuests(run);
    // 병원: 의사가 없으면 SHIFT_PAY_MIN초를 넘긴 순간 한 번, 의사가 들어올 때(doctorArrived)처럼 누운 환자에게 약(값은 가진 만큼 → 금고). 그 뒤 접수한 환자는 clinicCheckIn이 medIn으로 줌
    if (run.kind === "clinic" && t0 < SH.SHIFT_PAY_MIN && run.t >= SH.SHIFT_PAY_MIN && !this.doctorIn(b)) for (const u of gs) if (!u.sick.med) this.giveMedicine(u);
    this.pruneShiftHeld(run.bId); for (const u of gs) this.shiftHeld[u.unitId] = (this.shiftHeld[u.unitId] || 0) + dt;
    if (run.kind === "bath") {
      run.water = SH.stepWater(run.water, run.heat, dt, this.air);
      if (gs.length) for (const u of gs) { const g = run.guests[u.unitId] ||= { inT: 0 }; run.guestT += dt; if (SH.inBand(run.water, SH.bathBand(EV.formOf(u)))) { g.inT += dt; run.bandT += dt; } }
      else if (SH.inBand(run.water, SH.BATH_PREP_BAND)) run.prepT += dt;
    }
    if (run.kind === "cafe") {
      // 주문: 손님이 나가면 그 주문은 셈 없이 지움 · ORDER_SECS 안에 못 맞추면 "괜찮아요 ♪"로 넘김(late, 벌 없음) · 쉬는 틈 뒤 다음 손님 차례로 새 주문
      const o = run.order;
      if (o && !gs.some(u => u.unitId === o.id)) { run.order = null; run.orderGap = SH.ORDER_GAP; }
      else if (o && run.t - o.t0 >= SH.ORDER_SECS) { run.late++; const u = gs.find(x => x.unitId === o.id); if (u) { emote(u, "괜찮아요 ♪", 2); this.emit("shiftPass", { u, b }); } run.order = null; run.orderGap = SH.ORDER_GAP; }
      else if (!o && gs.length && (run.orderGap -= dt) <= 0) {
        const id = SH.nextGuest(gs.map(u => u.unitId), run.orderN), u = gs.find(x => x.unitId === id);
        run.order = { id, drink: SH.orderOf(id, run.orderN, EV.formOf(u)), t0: run.t }; run.orderN++; run.guests[id] ||= { good: 0 };
        emote(u, `💭 ${SH.DRINKS[run.order.drink].icon}`, SH.ORDER_SECS); this.emit("shiftOrder", { u, b, drink: run.order.drink });   // 손님 머리 위 주문 그림(보이기만 — 판이 있을 때만 돎 · 들여다보기 말풍선은 peekLog가 이 알림으로 띄움)
      }
    }
    if (run.kind === "bakery") {
      // 오븐: 쉬는 틈 뒤 막대가 trayPeriod초에 1까지 참. BAKE_LOST까지 그냥 두면 타서 버림(burnt) → 다음 판
      if (run.ovenGap > 0) run.ovenGap = Math.max(0, run.ovenGap - dt);
      else if ((run.oven += dt / SH.trayPeriod(run.tray)) >= SH.BAKE_LOST) { run.burnt++; run.tray++; run.oven = 0; run.ovenGap = SH.BAKE_GAP; run.lost = (run.lost || 0) + 1; }
    }
    if (run.kind === "library") {
      // 수레: 쉬는 틈 뒤 다음 책. 손님이 있으면 차례로 돌며 그 손님이 다 읽은 책(머리 위 책 그림), 없으면 수레에 쌓인 책. BOOK_SECS 안에 못 꽂으면 나중에 꽂을 책(late, 벌 없음)
      const bk = run.book;
      if (bk && run.t - bk.t0 >= SH.BOOK_SECS) { run.late++; run.book = null; run.bookGap = SH.BOOK_GAP; }
      else if (!bk && (run.bookGap -= dt) <= 0) {
        const id = gs.length ? SH.nextGuest(gs.map(u => u.unitId), run.bookN) : null, u = id && gs.find(x => x.unitId === id);
        run.book = { id, kind: SH.bookOf(id ?? "@cart", run.bookN, u ? EV.formOf(u) : null), t0: run.t }; run.bookN++;
        if (u) { run.guests[id] ||= { good: 0 }; emote(u, `${SH.BOOKS[run.book.kind].icon} 다 읽었어요`, 2); this.emit("shiftBook", { u, b, book: run.book.kind }); }
      }
    }
    if (run.kind === "stage") { const n = SH.notesPassed(run.notes, run.ni, run.t); if (n) { run.pass += n; run.ni += n; run.combo = 0; } }   // 줄을 지나간 음표 = 놓친 음표
    if (SH.TASK_KINDS.has(run.kind)) this.stepShiftTask(run, gs, b, run.t - t0);
    if (run.t >= run.secs) this.shiftEnd("time");
  }
  /** 손님을 붙잡아 두나(unitBrain keepInside): 판 건물 안 손님이 SHIFT_HOLD_MAX초 안이고 배고프지 않을 때 */
  //  판 손님(shiftGuests와 같은 기준)만: 병원의 아프지 않은 갈매미는 붙잡지 않음. 📮 섬 판은 손님이 집 주민이라 우체국 안 갈매미를 붙잡지 않음
  shiftHolds(u) { const run = this.shift; if (!run || SH.SHIFT_KINDS[run.kind]?.island || u.insideBuildingId !== run.bId || u.insideAct === "sleep" || (run.kind === "clinic" && !u.sick)) return false; if (Object.values(DU.DUTY_ROLES).some(r => r.act === u.insideAct)) return false; return SH.holdOk(this.shiftHeld[u.unitId], u.full); }
  /** 붙잡은 초 장부에서 그 건물을 나간 갈매미를 지움(다시 들어오면 0부터) */
  pruneShiftHeld(bId) { for (const id of Object.keys(this.shiftHeld)) { const u = this.units.find(o => o.unitId === id); if (!u || u.insideBuildingId !== bId) delete this.shiftHeld[id]; } }
  /** 몸 녹는 배수(unitBrain visitTick): 목욕탕 판 동안 좋아하는 구간 안 손님만 BATH_WARM_MUL, 그 밖엔 1 */
  shiftWarmMul(u) { const run = this.shift; return run?.kind === "bath" && u.insideBuildingId === run.bId ? SH.warmMul(run.water, SH.bathBand(EV.formOf(u)), u.bodyT) : 1; }
  /** 판 끝: 별 → 금고 수고비(vaultBonus — 곧바로 밀린 품삯부터 갚음, 의도된 효과) · 도와준 손님 정. 하루 상한 장부(shiftBook, petKey 날짜)에 적음.
   *  reason: "time" 시간 끝 | "stop" 그만하기 | "leave" 나가기·Esc·문 | "gone" 건물이 없어짐. 결과(없으면 null) */
  shiftEnd(reason = "stop") {
    const run = this.shift; if (!run) return null; this.shift = null; run.done = true;
    // 판이 끝나면 손님 머리 위에 남은 주문·금액 말풍선을 지움(그만하기·Esc 뒤 9초씩 남지 않게) — 그 말풍선 그대로일 때만
    const ask = run.kind === "bank" && run.task?.id != null ? [run.task.id, `🪙 ${run.task.target}`] : run.kind === "cafe" && run.order ? [run.order.id, `💭 ${SH.DRINKS[run.order.drink].icon}`] : null;
    if (ask) { const u = this.units.find(o => o.unitId === ask[0]); if (u && u.emoteText === ask[1]) u.emoteT = 0; }
    const sc = SH.scoreRun(run), book = this.shiftBook = SH.bookFor(this.shiftBook, this.petKey()), P = this.monOn() ? this.bank.mon.P || 1 : 1;
    const want = this.economy ? SH.shiftPay(sc.stars, run.t, book, P) : 0, coins = want ? this.vaultBonus(want) : 0; book.coins += coins;
    const bonds = [], played = run.t >= SH.SHIFT_PAY_MIN;
    if (played) for (const [id, g] of Object.entries(run.guests)) {
      if (run.kind === "bath" ? !(g.inT >= SH.BATH_HELPED) : !(g.good > 0)) continue;   // 병원 좋은 숨 · 카페 맞게 낸 잔 · 빵집 노릇한 빵 냄새 · 목욕탕 구간 안 3초
      const u = this.units.find(o => o.unitId === id), amt = u ? Math.min(SH.SHIFT_BOND, SH.bondLeft(book, id)) : 0; if (!(amt > 0)) { if (u) bonds.push({ name: u.name, amt: 0 }); continue; }
      book.bond[id] = (book.bond[id] || 0) + amt; careBond(u, this.nowMs()); const thanks = this.addBond(u, amt); bonds.push({ name: u.name, amt, thanks });
    }
    const res = this.shiftResult = { kind: run.kind, bId: run.bId, reason, stars: sc.stars, score: sc.score, guests: sc.guests, played: run.t, short: !played, coins, full: this.economy && played && coins < SH.payFor(sc.stars, P), economy: !!this.economy, bonds, say: SH.RESULT_SAY[sc.stars], made: run.kind === "cafe" || run.kind === "bakery" ? run.good + run.ok : 0 };
    res.count = SH.count3a(run);   // 📚 꽂은 책 · 🎭 맞힌 음표(그 밖의 판은 0)
    if (SH.TASK_KINDS.has(run.kind)) res.tasks = run.good + run.ok;   // 🏦📮 결과 카드 「동전 n번 · 편지 n통」(SH.TASK_ROW)
    this.emit("shiftEnd", res); return res;
  }
  // ---- 🏦 동전 세기 · 📮 편지 나누기(3단계, world/shift.js 아래 블록): 일감 하나씩. 돈·예금·은행 창고·창구 차례·편지함은 건드리지 않음(점수 · 말풍선 · 알림뿐)
  /** 편지 칸에 쓸 집: 다 지은 집 중 주민이 사는 집(마을에 있는 주민만) → [{ id, icon, names, ids }] */
  postHouses() {
    const out = [];
    for (const b of this.buildings.values()) {
      if (!BUILDINGS[b.defId]?.house || !this.isDone(b)) continue;
      const us = HM.residentsOf(b).map(id => this.units.find(o => o.unitId === id)).filter(Boolean); if (!us.length) continue;
      out.push({ id: b.id, icon: SH_HOUSE_ICON[b.defId] || "🏠", names: us.map(u => u.name), ids: us.map(u => u.unitId) });
    }
    return out;
  }
  /** 일감 판 첫 준비(판마다 한 번): 일감 · 차례 · 잠김 · 📮 오늘의 편지 칸 */
  taskInit(run) {
    if (run.taskReady) return; run.taskReady = true; run.task = null; run.taskN = 0; run.taskGap = SH.ORDER_GAP; run.lock = 0;
    if (run.kind === "post") { run.slots = SH.postSlots(this.postHouses(), this.petKey()); run.seed = `${this.petKey()}|${run.bId}|${Math.round(this.time)}`; }
  }
  /** 손 하나. bank: "coin"(arg = 10 · 5 · 1). post: "slot"(arg = 칸 번호) · "prep"(칸이 없을 때 우표 붙이기).
   *  돌려주는 값: { judge: "add"|"over"|"good"|"ok"|"wrong"|"lock", sum? } · prep → true · 못 함 → null */
  shiftTask(run, type, arg) {
    this.taskInit(run);
    if (run.kind === "post" && type === "prep") { if (run.slots.length) return null; run.prep++; return true; }
    const o = run.task; if (!o) return null;
    if (run.t < run.lock) return { judge: "lock" };   // 틀린 뒤 잠깐 잠김: 셈 안 함
    let judge;
    if (run.kind === "bank") {
      if (type !== "coin" || !SH.COINS.includes(arg)) return null;
      o.sum += arg; o.taps++;
      if (o.sum < o.target) return { judge: "add", sum: o.sum };
      if (o.sum > o.target) { run.miss++; o.sum = 0; o.taps = 0; run.lock = run.t + SH.TASK_LOCK; return { judge: "over", sum: 0 }; }   // 넘치면 처음부터 다시
      judge = SH.judgeCoins(o.taps, o.target, run.t - o.t0);
    } else {
      if (type !== "slot") return null;
      judge = SH.judgeLetter(o.slot, arg, run.t - o.t0);
      if (judge === "wrong") { run.miss++; run.lock = run.t + SH.TASK_LOCK; return { judge }; }
    }
    run[judge]++; const u = o.id != null ? this.units.find(x => x.unitId === o.id) : null;
    if (o.id != null) (run.guests[o.id] ||= { good: 0 }).good++;
    if (u) { emote(u, run.kind === "bank" ? "🪙 딱 맞아요 ♪" : "💌 편지 왔다 ♪", 2); this.emit("shiftTaskDone", { u, b: this.buildings.get(run.bId), kind: run.kind }); }
    run.task = null; run.taskGap = SH.TASK_GAP; return { judge, sum: o.sum };
  }
  /** 한 걸음: 일감이 오래되면 "괜찮아요 ♪"로 넘김(late, 벌 없음) · 쉬는 틈 뒤 새 일감. 🏦 손님은 안에 있는 갈매미 차례(없으면 준비 묶음) · 📮 오늘의 칸 주민 앞 편지 */
  stepShiftTask(run, gs, b, dt) {
    this.taskInit(run); const o = run.task, limit = run.kind === "bank" ? SH.COIN_SECS : SH.LETTER_SECS;
    if (o && run.t - o.t0 >= limit) { run.late++; const u = run.kind === "bank" && o.id != null ? gs.find(x => x.unitId === o.id) : null; if (u) emote(u, "괜찮아요 ♪", 2); run.task = null; run.taskGap = SH.TASK_GAP; return; }
    if (o || (run.taskGap -= dt) > 0) return;
    const n = run.taskN++;
    if (run.kind === "bank") {
      const id = gs.length ? SH.nextGuest(gs.map(u => u.unitId), n) : null, u = id != null ? gs.find(x => x.unitId === id) : null;
      run.task = { id, target: SH.coinTarget(id ?? `prep|${run.bId}`, n), sum: 0, taps: 0, t0: run.t };
      if (u) { run.guests[id] ||= { good: 0 }; emote(u, `🪙 ${run.task.target}`, SH.COIN_SECS); this.emit("shiftTaskAsk", { u, b, kind: "bank", n: run.task.target }); }   // 손님 머리 위 셀 금액(보이기만)
    } else if (run.slots.length) {
      const L = SH.letterOf(run.slots, run.seed, n); run.task = { id: L.to, slot: L.slot, name: L.name, t0: run.t };
      // 받는 이는 맞는 칸에 넣었을 때 shiftTask가 손님으로 셈(놓치거나 틀린 편지의 받는 이는 「거든 갈매미」가 아님)
    }
  }

  // ---- 나와의 정: 간직하기 · 선물 · 쓰다듬기 · 답례(bond.js)
  /** 간직하기 켜고 끄기(선물할 수 있는 물건·보물만). 켜 두면 상인이 팔지 않음. 바뀐 뒤의 값을 돌려줌 */
  toggleKeep(id) { if (!giftDef(id)) return false; if (this.keep[id]) delete this.keep[id]; else this.keep[id] = true; return !!this.keep[id]; }
  /** 정을 더함(amt가 음수면 줄임, 0~BOND_MAX). 하트 단계에 처음 닿았으면 답례를 남김(단계마다 한 번 — u.bondGifts).
   *  줄었다가 같은 단계에 다시 닿으면 답례 없이 bondBack 알림만. 돌려주는 값: 이번에 받은 답례들 [{ stage, gift }] */
  addBond(u, amt) {
    const s0 = bondStage(u.bond); u.bond = Math.max(0, Math.min(BOND_MAX, (u.bond || 0) + (+amt || 0))); const got = [];
    for (const top = bondStage(u.bond); (u.bondGifts || 0) < top;) {
      const stage = u.bondGifts = (u.bondGifts || 0) + 1, home = u.home && this.buildings.get(u.home), gift = thanksFor(stage, !!home, u);   // 취향 답례: 그 갈매미의 취향(personaOf — 변신 전이면 숨은 성향의 취향)
      if (gift?.kind === "furniture") { const it = F.room(home); it.stash[gift.id] = (it.stash[gift.id] || 0) + 1; gift.where = BUILDINGS[home.defId].name; }
      else if (gift) { this.items[gift.id] = (this.items[gift.id] || 0) + 1; if (giftDef(gift.id)) this.keep[gift.id] = true; }   // 답례로 받은 물건은 팔리지 않게 간직
      got.push({ stage, gift }); this.emit("bondStage", { u, stage, gift });
    }
    const s1 = bondStage(u.bond); if (s1 > s0 && !got.length) this.emit("bondBack", { u, stage: s1 });
    return got;
  }
  /** 선물 주기: 내 주머니의 선물거리(가구 빼고)나 예전 저장에 남은 보물 물고기 하나를 건넴 → 취향에 따라 세 가지 반응(bond.js giftReaction).
   *  좋아하는 것만 정·재미가 오르고(도장 선물은 STAMP_GIFT_BOND배) 돌봄으로 셈 · 보통은 정이 조금, 꺼리는 것은 더 줄어듦 · 목도리는 조금 오름.
   *  반응은 알게 된 취향(u.taste)에 적음 → 선물 판이 다음부터 미리 알려 줌.
   *  돌려주는 값: { item, tier(0 꺼림 · 1 보통 · 2 좋아함), say, bond, delta(실제로 바뀐 정), thanks } 또는 null(줄 수 없음) */
  giveGift(u, id) {
    const item = giftDef(id), bag = item?.kind === "fish" ? this.treasures : this.items;
    if (!u || !item || !this.units.includes(u) || !((bag[id] || 0) > 0)) return null;
    bag[id]--; if (!bag[id]) delete this.keep[id];                            // 마지막 하나를 건넸으면 간직 표시도 지움(가방에 없으면 끌 단추가 안 보이므로)
    const rx = giftReaction(u, id), tier = rx.tier, before = u.bond || 0, delta = Math.max(0, Math.min(BOND_MAX, before + rx.bond)) - before;
    if (u.needs) u.needs.fun = Math.max(0, Math.min(100, u.needs.fun + rx.fun));
    learnTaste(u, item.cat, tier); if (rx.care) careBond(u, this.nowMs()); if (tier !== 1) LV.noteCare(u, tier === 2 ? "gift" : "badGift", newsDay(this.time));
    emote(u, rx.say, 2.4); if (!u.evo && u.disp && tier !== 1 && GIFT_CAT_NAME[item.cat]) EV.addNote(u, tier === 2 ? `♥ ${josa(GIFT_CAT_NAME[item.cat], "을", "를")} 좋아했어요` : `${josa(GIFT_CAT_NAME[item.cat], "은", "는")} 별로래요`);   // 변신 전 선물 반응 = 단서(관찰 노트)
    this.emit("gift", { u, item, tier, say: rx.say, delta, drop: bondStage(before + delta) < bondStage(before) });
    if (item.clothes) this.giveClothes(u, item.clothes);                        // 손뜨개 목도리: 그 갈매미 옷이 되어 바로 둘러 줌
    const thanks = this.addBond(u, rx.bond);
    return { item, tier, say: rx.say, bond: u.bond, delta, thanks };
  }
  /** 쓰다듬기 날짜 열쇠: 실제 날짜(오늘의 부탁과 같은 daily.key, 화면이 기기 날짜로 넣어 줌). 날짜를 모르면(시험 받침) 마을 날짜 */
  petKey() { return this.daily?.key ?? newsDay(this.time); }
  /** 실제 시각(ms, 0보다 큼): 쓰다듬기 쉬는 시간용. 마을 시간·배속·프레임과 상관없음(기본 Date.now). 시험·헤드리스 도구는 w.realNow = () => t 로 바꿔 끼움 */
  nowMs() { return this.realNow ? this.realNow() : Date.now(); }
  /** 쓰다듬기: 재미가 조금 오르고 그 갈매미가 기뻐함. 횟수 제한 없이, 한 번 쓰다듬으면 PET_COOL_MS(실제 시간) 동안 쉼.
   *  정은 하루(실제 날짜, petKey)에 처음 PET_BOND_DAILY번만 오름(bond.js 머리 글) — 그 뒤엔 기뻐하고 재미만 오름.
   *  돌려주는 값: { ok, bond: 정이 올랐는지, bondLeft: 오늘 정이 더 오를 횟수, wait: 이제 쉬는 ms, thanks } · 못 했으면 { ok: false, reason: "cool"(wait = 남은 ms) | "away" } */
  pet(u) {
    if (!u || !this.units.includes(u) || u.insideBuildingId || u.state === UnitState.Held || u.sailing) return { ok: false, reason: "away" };
    const now = this.nowMs(), wait = petCoolLeft(u, now);
    if (wait > 0) return { ok: false, reason: "cool", wait };
    const day = this.petKey(); if (u.petDay !== day) { u.petDay = day; u.petN = 0; }
    const bond = petBondsLeft(u, day) > 0;
    u.petAt = now; u.petN++; if (u.needs) u.needs.fun = Math.min(100, u.needs.fun + PET_FUN); careBond(u, now);   // 쓰다듬기는 늘 돌봄(오늘 정이 가득 차도 옅어지기는 멈춤)
    emote(u, bondStage(u.bond) >= 2 ? "♥ 좋아" : "♥", 1.6);
    LV.noteCare(u, "pet", newsDay(this.time));                                // 🧳 적응 기간이면 마음이 놓임
    const thanks = bond ? this.addBond(u, PET_BOND) : []; this.emit("pet", { u, bond });
    return { ok: true, bond, bondLeft: petBondsLeft(u, day), wait: PET_COOL_MS, thanks };
  }
  // ---- 💬 이야기(개편 R11, world/talk.js): 고르기의 결과만 여기서(정 · 취향 · 소문). 갈매미마다 하루(petKey) 한 번씩, 저장은 u.talk 작은 표시만
  /** 오늘 이야기 표시(없으면 새로, 아직 적지는 않음) */
  talkFlags(u) { return TK.talkDay(u, this.petKey()); }
  /** 이야기를 하나 시작함(오늘 몇 번째인지 셈, 말 고르기 차례에 씀) */
  talkBegin(u) { if (!u || !this.units.includes(u)) return 0; const f = u.talk = TK.talkDay(u, this.petKey()); f.n = Math.min(99, (f.n | 0) + 1); return f.n; }
  /** 대꾸(warm 맞장구 · play 장난): 오늘 처음이면 정이 오름(좋아하는 쪽 TALK_BOND_LIKED, 아니면 TALK_BOND) + 돌봄(옅어지기 시계를 처음부터) + 재미 조금.
   *  쓰다듬기 쉬는 시간·하루 쓰다듬기 정 상한과는 따로(이야기 몫은 하루 한 번뿐). 돌려주는 값 { liked, bond: 올랐나, amt, thanks } 또는 null */
  talkReply(u, kind) {
    if (!u || !this.units.includes(u) || (kind !== "warm" && kind !== "play")) return null;
    const f = u.talk = TK.talkDay(u, this.petKey()), liked = TK.LIKES_REPLY[TK.voiceOf(u)] === kind;
    if (f.b) return { liked, bond: false, amt: 0, thanks: [] };
    f.b = 1; const amt = liked ? TK.TALK_BOND_LIKED : TK.TALK_BOND; careBond(u, this.nowMs()); LV.noteCare(u, "talk", newsDay(this.time));
    if (u.needs) u.needs.fun = Math.min(100, u.needs.fun + TK.TALK_FUN);
    const thanks = this.addBond(u, amt); this.emit("talk", { u, amt }); return { liked, bond: true, amt, thanks };
  }
  /** 🎁 취향 단서: 오늘 처음이면 아직 모르는 진짜 취향 하나를 알려 주고 알게 된 취향에 적음. { clue | null, done: 오늘 이미 들음 } */
  talkClue(u) {
    if (!u || !this.units.includes(u)) return null; const f = u.talk = TK.talkDay(u, this.petKey());
    if (f.c) return { clue: null, done: true }; f.c = 1;
    const clue = TK.pickClue(u); if (clue) learnTaste(u, clue.cat, clue.tier); return { clue, done: false };
  }
  /** 👂 마을 소식: 오늘 처음이면 진짜 일 하나 */
  talkRumor(u) {
    if (!u || !this.units.includes(u)) return null; const f = u.talk = TK.talkDay(u, this.petKey());
    if (f.r) return { fact: null, done: true }; f.r = 1; return { fact: TK.pickRumor(this, u, this.petKey()), done: false };
  }
  /** 정이 옅어지기(bond.js fadeBond, 난수 안 씀): 모든 갈매미를 지금(now, 실제 ms)까지 따라잡음.
   *  돌려주는 값: 정이 준 갈매미들 [{ u, lost, from, to }](from·to = 하트 단계). 답례 수(bondGifts)·별·이야기 조각은 그대로 */
  fadeAll(now = this.nowMs()) {
    const out = [];
    for (const u of this.units) { const from = bondStage(u.bond), lost = fadeBond(u, now); if (lost > 0) out.push({ u, lost, from, to: bondStage(u.bond) }); }
    return out;
  }
  /** 켜 둔 동안(update): 실제 FADE_CHECK_MS마다 옅어지기를 따라잡고, 하트가 준 갈매미가 있으면 bondFade 알림 하나(화면이 한 줄로) ·
   *  보고 싶어하는 갈매미(missesYou)가 있으면 MISS_SAY_MS에 한 번 한 마리가 말풍선(가장 오래 말 안 한 갈매미부터, 밖에 있고 깨어 있을 때만) */
  stepFade() {
    const now = this.nowMs(); if (this.fadeAt != null && now >= this.fadeAt && now - this.fadeAt < FADE_CHECK_MS) return;
    this.fadeAt = now; this.missAt ??= now;                                       // 첫 말풍선은 켠 지 MISS_SAY_MS 뒤(편지·첫 인사와 겹치지 않게)
    const drop = this.fadeAll(now).filter(x => x.to < x.from); if (drop.length) this.emit("bondFade", { u: drop[0].u, drop });   // u: 알림 줄을 누르면 그 갈매미로
    if (now - this.missAt < MISS_SAY_MS && now >= this.missAt) return;
    const awake = u => !u.insideBuildingId && !u.sailing && !u.evoFx && ![UnitState.Held, UnitState.Sleep, UnitState.Faint].includes(u.state);
    const u = this.units.filter(o => missesYou(o) && awake(o)).sort((a, b) => (a.missSaid || 0) - (b.missSaid || 0) || String(a.unitId).localeCompare(String(b.unitId)))[0];
    if (!u) return; this.missAt = now; u.missSaid = now;
    emote(u, MISS_SAYS[(u.fadeN | 0) % MISS_SAYS.length], 4); this.emit("missYou", { u });
  }

  // ---- 🧳 떠나는 갈매미(leaving.js): 적응 기간 · 정이 멀어짐 · 살기 힘듦 → 떠날 마음(알림·하루 틈) → 작별 · 부두 · 배
  /** 판정 조건: 오늘(마을 날) 떠난 수를 세고 { day, worry: 새 떠날 마음을 먹어도 되나(갈매미가 MIN_GULLS마리보다 많음), leave: 떠나도 되나(+ 오늘 LEAVE_PER_DAY마리 안쪽) } */
  leaveCtx() {
    const d = newsDay(this.time); if (this.leftDay !== d) { this.leftDay = d; this.leftToday = 0; }
    const many = this.units.length > LV.MIN_GULLS; return { day: d, worry: many, leave: many && this.leftToday < LV.LEAVE_PER_DAY };
  }
  /** 걱정 말풍선을 띄울 수 있나(밖에서 깨어 있음) */
  leaveCanSay(u) { return !u.insideBuildingId && !u.sailing && !u.evoFx && ![UnitState.Held, UnitState.Sleep, UnitState.Faint].includes(u.state); }
  /** 지금 걸어서 떠날 수 있나(밖 · 들려 있지 않음 · 배·헤엄·변신 연출 중이 아님). 아니면 다음 판정까지 기다림 */
  leaveCanGo(u) { return !u.insideBuildingId && !u.sailing && !u.swimming && !u.evoFx && u.state !== UnitState.Held && u.state !== UnitState.Faint; }
  /** 켜 둔 동안: 마을 시간 LV.LEAVE_STEP초마다 갈매미마다 판정(unitId 차례, 난수 없음). 떠날 마음인 갈매미는 WORRY_SAY_SECS마다 걱정 말풍선 */
  stepLeaving(dt) {
    if ((this.leaveClock += dt) < LV.LEAVE_STEP) return; const step = this.leaveClock; this.leaveClock = 0;
    for (const u of [...this.units].sort(byUnitId)) {
      if (!this.units.includes(u)) continue;
      const ev = LV.stepLeave(u, step, this.leaveCtx());
      if (ev) this.leaveEvent(u, ev);
      else if (u.lv?.warn && this.time - u.lv.said >= LV.WORRY_SAY_SECS && this.leaveCanSay(u)) { u.lv.said = this.time; emote(u, LV.WORRY_SAY, 3.5); }
    }
  }
  /** 판정 결과 하나를 마을에: worry 떠날 마음(말풍선·소식·알림) · stay 마음을 고쳐 먹음 · go 떠남. away = 다녀온 사이(말풍선 없음, 바로 떠남).
   *  돌려줌 { kind, name, text } 또는 null(떠나야 하는데 지금은 못 걸어 다음 판정으로 미룸) */
  leaveEvent(u, ev, away = false) {
    if (ev.kind === "worry") {
      const text = LV.worryText(u.lv.warn), help = LV.helpText(u.lv.warn);
      if (!away && this.leaveCanSay(u)) { emote(u, LV.WORRY_SAY, 4); u.lv.said = this.time; }
      this.noteNews("leaveWorry", { u, text }); this.emit("leaveWorry", { u, why: ev.why, text, help, away });
      return { kind: "worry", name: u.name, text };
    }
    if (ev.kind === "stay") {
      if (!away && this.leaveCanSay(u)) emote(u, LV.STAY_SAY, 3);
      this.noteNews("leaveStay", { u }); this.emit("leaveStay", { u, why: ev.why, away });
      return { kind: "stay", name: u.name, text: "" };
    }
    if (!away && !this.leaveCanGo(u)) return null;
    const r = this.gullLeave(u, ev.why, ev.detail, { away }); return r ? { kind: "go", name: r.name, text: r.text } : null;
  }
  /** 갈매미가 섬을 떠남: 집(주인이면 같이 사는 갈매미가 주인) · 당번 자리 · 맡은 공사·찜 · 소원 · 변신 차례를 비우고, 남은 대출은 금고가 떠안음(bank.forgiven에 더함 + 기록 debt) ·
   *  밀린 품삯은 못 받은 채 떠남(bank.owed에서 뺌) · 주머니·예금·소지품·옷은 들고 감(마을 돈이 그만큼 줄어듦, 기록 took) · 친구는 재미·친구 욕구가 조금 줄고 가장 친한 갈매미가 한마디 ·
   *  별·정착 기록(fame.settled)은 그대로. 다녀온 사이가 아니면 부두로 걸어가는 작별 갈매미를 남김(leavers, 손님 머리로 걸음 → 닿으면 쪽배 "leaverSail").
   *  알림: unitRemoved { u, index }(화면이 그 갈매미 모습을 뺌) → gullLeft { u, why, detail, text, away, debt, took, friend }. 돌려줌 { name, text, entry } 또는 null */
  gullLeave(u, why = "hard", detail = null, { away = false } = {}) {
    const i = this.units.indexOf(u); if (i < 0) return null;
    const id = u.unitId, name = u.name, form = EV.formOf(u), day = newsDay(this.time), text = LV.goneText(name, why, detail);
    const inB = u.insideBuildingId && this.buildings.get(u.insideBuildingId), x = inB?.door ? inB.door.x + 0.5 : u.x, z = inB?.door ? inB.door.z + 0.5 : u.z;
    uncommit(u, this); setIdle(u, this.rnd, this, 1);                              // 맡은 공사(들고 온 은행 짐은 창고로)·찜한 나무·낚시 자리를 내려놓음
    for (const b of this.buildings.values()) {
      if (b.owner === id) { const next = (b.mates || [])[0] ?? null; b.owner = next; b.mates = (b.mates || []).filter(m => m !== next); }   // 같이 살던 갈매미가 주인이 됨(homes.js)
      else if (b.mates?.includes(id)) b.mates = b.mates.filter(m => m !== id);
      if (b.barista === id) { b.barista = null; this.cafeLeft(b); }                // 당번 자리는 빈 자리가 됨(플레이어가 다시 정함)
      if (b.banker === id) b.banker = null; if (b.doctor === id) b.doctor = null; if (b.keeper === id) b.keeper = null;
      if (b.busy === id) b.busy = null; if (b.guest === id) b.guest = null;
    }
    for (const list of [this.trees, this.ores, this.spots, this.plots, this.seeds]) for (const o of list || []) if (o.claimed === id) o.claimed = null;
    const debt = Math.max(0, u.loan?.left || 0), owed = Math.max(0, u.wageOwed || 0), took = (u.coins || 0) + (u.saved || 0);   // 반올림하지 않음(돈의 합 보존: 금고 + 주머니 + 예금 − 들고 간 돈이 정확히 맞게)
    if (debt) this.bank.forgiven = (this.bank.forgiven || 0) + debt;               // 남은 집 대출은 금고가 떠안음(없애 준 빚)
    if (owed) this.bank.owed = Math.max(0, (this.bank.owed || 0) - owed);          // 밀린 품삯은 받지 못한 채
    if (took) this.bank.leftOut = (this.bank.leftOut || 0) + took;                 // 들고 간 돈 = 섬 밖으로 나간 돈(돈의 합 보존의 예외)
    u.loan = null; u.wageOwed = 0; u.home = null;
    this.wishes = this.wishes.filter(x => x.unitId !== id); this.evoPending = this.evoPending.filter(x => x !== id);
    if (this.meet?.ids) this.meet.ids = this.meet.ids.map(x => (x === id ? null : x));   // 모임 말 차례(plan.i)는 ids 번호를 가리키므로 빼지 않고 비움
    if (this.doorGull === id) { this.doorGull = null; this.doorSay = null; } if (this.watchId === id) this.watchId = null;
    let friend = null, best = 0;                                                    // 친구들: 조금 쓸쓸해짐(친구 단계 이상)
    for (const o of this.units) {
      if (o === u || !o.friends) continue; const a = o.friends[id] || 0; delete o.friends[id];
      if (a < FRIEND_STAGES[1].min) continue;
      if (o.needs) { o.needs.fun = Math.max(0, o.needs.fun - LV.FRIEND_FUN); o.needs.social = Math.max(0, o.needs.social - LV.FRIEND_SOCIAL); }
      if (a > best || (a === best && friend && byUnitId(o, friend) < 0)) { best = a; friend = o; }
    }
    this.units.splice(i, 1);
    const entry = { id, name, form, day, why, ...(detail ? { detail } : {}), ...(debt >= 0.5 ? { debt: Math.round(debt) } : {}), ...(took >= 0.5 ? { took: Math.round(took) } : {}) };   // 기록엔 반올림한 값
    this.leftLog.push(entry); if (this.leftLog.length > LV.LOG_MAX) this.leftLog.splice(0, this.leftLog.length - LV.LOG_MAX);
    this.leaveCtx(); this.leftToday++;
    if (GU.assignBeds) GU.assignBeds(this);
    this.emit("unitRemoved", { u, index: i, away });
    if (!away) {
      if (friend && this.leaveCanSay(friend)) emote(friend, `💧 ${name}, 보고 싶을 거야…`, 3.5);
      const body = guestBody(this, form), g = { gid: `lv-${id}`, leaver: true, name, form, x, z, y: this.standHeight(x, z), heading: u.heading || 0, scale: body.scale, height: body.height, speed: body.speed,
        rng: GU.guestRng(this.seed ?? 7, id, 0x1ea7), state: "idle", t: 1.2, think: 0, path: null, pi: 0, been: {}, met: {}, went: {}, wishes: [], ready: true, stayed: 0, say: LV.BYE_SAY, sayT: 3 };
      if (this.harbor()) this.leavers.push(g);
    }
    this.noteNews("gullLeft", { name, text, friend: friend?.name || null });
    this.emit("gullLeft", { u, why, detail, text, away, debt, took, friend: friend?.name || null, entry });
    return { name, text, entry };
  }
  /** 부두로 걸어가는 작별 갈매미 한 프레임(손님 머리 guestBrain을 그대로 씀 → 닿으면 leaverGone). 너무 오래 걸리면 그 자리에서 배를 탐 */
  stepLeavers(dt) {
    if (!this.leavers.length) return;
    for (const g of [...this.leavers]) { stepGuest(g, dt, this); g.stayed += dt; if (this.leavers.includes(g) && g.stayed > LV.WALK_MAX) this.leaverGone(g); }
  }
  /** 작별 갈매미가 부두에 닿음: 쪽배를 타고 떠남(화면 render/boats.js가 "leaverSail"로 쪽배를 띄움) */
  leaverGone(g) { const i = this.leavers.indexOf(g); if (i < 0) return; this.leavers.splice(i, 1); this.emit("leaverSail", { g, x: g.x, z: g.z }); }
  /** 다녀온 사이(applyAway): awayDuesDays일 몫으로 떠남 판정(unitId 차례, 난수 없음). { gone: [{ name, text }], worry: [{ name, text }] } */
  awayLeaving(hours) {
    const days = awayDuesDays(hours), gone = [], worry = []; if (!days) return { gone, worry };
    for (const u of [...this.units].sort(byUnitId)) {
      if (!this.units.includes(u)) continue;
      const ev = LV.awayLeave(u, days, this.leaveCtx()); if (!ev) continue;
      const r = this.leaveEvent(u, ev, true); if (r?.kind === "go") gone.push(r); else if (r?.kind === "worry") worry.push(r);
    }
    return { gone, worry };
  }

  // ---- 계절 축제의 날(festival.js)
  /** 축제 소원을 올림: 이번 계절 축제를 아직 안 열었고 마을 등급이 되면 한 번(소원 2개 제한과 따로). 난수를 쓰지 않음(소원이 없는 갈매미 중, 없으면 모두 중에서 마을 시간으로 고름) */
  wishFestival() {
    const key = this.festKey;
    if (!festivalOf(key) || this.festivals[key] || this.festival || this.rank < FESTIVAL_RANK || this.wishes.some(x => x.id === "festival")) return null;
    const idle = this.units.filter(u => !this.wishOf(u)), free = idle.length ? idle : this.units; if (!free.length) return null;   // 모두 소원이 있으면(갈매미가 한두 마리뿐인 마을) 아무나 하나 더 빎
    const u = free[Math.floor(this.time) % free.length], wish = { id: "festival", unitId: u.unitId, base: key, had: festiveCount(this), age: 0 };
    this.wishes.push(wish); emote(u, "💭 🎉", 3); this.emit("wish", { wish, u }); return wish;
  }
  /** 축제를 엶(광장이 있어야 함). 밖에서 깨어 있는 갈매미가 환호함. 열었으면 true */
  startFestival(key = this.festKey) {
    const f = festivalOf(key), plaza = festivalPlaza(this); if (!f || this.festival || plaza.x === null) return false;
    this.festival = { id: key, t: FESTIVAL_SECS, x: plaza.x, z: plaza.z, who: [] };
    for (const u of this.units) if (!u.insideBuildingId && ![UnitState.Sleep, UnitState.Held].includes(u.state)) emote(u, `🎉 ${f.def.icon}`, 3);
    this.emit("festival", { key, def: f.def, festival: this.festival }); return true;
  }
  /** 축제를 마침: 함께한 갈매미는 여운(만족도 덤)이 남고, 마을 가방에 그 계절 기념 가구 하나. 그 계절 도장을 찍어 다시 열리지 않음 */
  endFestival() {
    const fest = this.festival, f = fest && festivalOf(fest.id); if (!f) { this.festival = null; return false; }
    this.festival = null; this.festivals[fest.id] = true;
    const joined = this.units.filter(u => fest.who.includes(u.unitId));
    for (const u of joined) { u.cheer = FESTIVAL_CHEER_SECS; if (!u.insideBuildingId && u.state !== UnitState.Sleep) emote(u, "♥ 즐거웠어!", 3); }
    const item = festivalGift(fest.id); if (item) this.items[item.id] = (this.items[item.id] || 0) + 1;
    this.emit("festivalEnd", { key: fest.id, def: f.def, item, n: joined.length, who: joined.map(u => u.name) }); return true;
  }
  stepFestival(dt) {
    if (this.festival && (this.festival.t -= dt) <= 0) this.endFestival();
    if ((this.festClock += dt) < 1) return; const step = this.festClock; this.festClock = 0;
    for (const u of this.units) if (u.cheer > 0) u.cheer = Math.max(0, u.cheer - step);
    // 빈 뒤에 장식을 치웠으면 그만큼 낮춰 둠 → 흩어진 장식을 옮겨 모으거나 치웠다 다시 놓아도 "새 장식"으로 침
    const fw = this.wishes.find(x => x.id === "festival"); if (fw) fw.had = Math.min(fw.had ?? 0, festiveCount(this));
    this.wishFestival();
  }

  // ---- 소원
  wishOf(u) { return this.wishes.find(x => x.unitId === u.unitId) || null; }
  makeWish() {
    if (this.wishes.filter(x => x.id !== "festival").length >= 2 || !this.units.length) return null;   // 축제 소원은 2개 제한에 세지 않음
    const free = this.units.filter(u => !this.wishOf(u));
    for (let k = 0; k < 6 && free.length; k++) {
      const ru = free[Math.floor(this.wrnd() * free.length)], u = (k === 0 && free.find(o => dreamWishId(o, this.time))) || ru;   // 꿈속 소원(dreams.js)을 본 갈매미가 먼저 · 난수 쓰는 순서는 그대로
      const cands = WISHES.filter(d => !this.wishes.some(x => x.id === d.id) && d.ok(this, u) && !((this.fame?.stars || 0) >= 1 && GUEST_TAKES.has(d.id)));   // ★1부터 건물 소원은 손님이 바람(첫 시장·밭은 주민에게 남김)
      if (!cands.length) continue;
      const rd = cands[Math.floor(this.wrnd() * cands.length)], d = cands.find(c => c.id === dreamWishId(u, this.time)) || rd; u.dreamWish = null;
      const wish = { id: d.id, unitId: u.unitId, base: d.base ? d.base(this, u) : this.units.length, age: 0 };
      this.wishes.push(wish); emote(u, `💭 ${d.icon}`, 3); this.emit("wish", { wish, u }); return wish;
    }
    return null;
  }
  stepWishes(dt) {
    if ((this.wishT -= dt) <= 0) { this.wishT = (80 + this.wrnd() * 70) * (this.postB() ? 0.6 : 1); this.makeWish(); }   // 우체국: 소원이 더 자주
    if ((this.wishClock += dt) < 1) return; const step = this.wishClock; this.wishClock = 0;
    for (const wish of [...this.wishes]) {
      const u = this.units.find(o => o.unitId === wish.unitId), d = WISH_BY_ID[wish.id];
      if (!u || !d) { this.wishes.splice(this.wishes.indexOf(wish), 1); continue; }
      wish.age += step;
      if (!d.done(this, u, wish) && d.lost?.(this, u, wish)) { this.wishes.splice(this.wishes.indexOf(wish), 1); this.emit("wishLost", { wish, u, def: d }); continue; }   // 이제 이룰 수 없는 소원은 접음
      if (d.done(this, u, wish)) {
        this.wishes.splice(this.wishes.indexOf(wish), 1); this.wishDone++;
        const low = this.economy && this.bank.vault < BK.VAULT_LOW;
        if (this.economy) this.issue(u, WISH_REWARD * (this.postB() ? 2 : 1));   // 우체국이 있으면 축하 편지와 함께 두 배
        const rescue = low ? this.vaultBonus(WISH_RESCUE) : 0;                    // 금고가 바닥이면 중앙은행이 금고에도 축하금(구제 — 갈매미 몫은 금고에서 나가 금고를 못 채움)
        u.full = Math.min(J.FULL_MAX, (u.full ?? 80) + 10); emote(u, "♥ 소원 이뤘다!", 3);
        this.emit("wishDone", { wish, u, def: d, rescue });
        if (wish.id === "festival") this.startFestival(wish.base);                // "축제 하자!"가 이루어지면 바로 축제가 열림
      } else if (wish.age >= WISH_NAG_AFTER && !u.insideBuildingId && this.wishNagOk()) emote(u, `💭 ${d.icon}`, 2.5);   // 다시 알림 말풍선: 마을 전체에서 하루 WISH_NAG_DAY번까지
    }
  }

  /** 소원 다시 알림 말풍선을 지금 띄워도 되나(띄우면 셈함): 마을 하루에 WISH_NAG_DAY번 · 사이 WISH_NAG_GAP초 이상. 저장 안 함(화면 표시만) */
  wishNagOk() {
    const day = Math.floor((this.time || 0) / WISH_NAG_DAY_SECS), n = this.wishNag?.day === day ? this.wishNag.n : 0;
    if (n >= WISH_NAG_DAY || (this.time || 0) - (this.wishNag?.at ?? -1e9) < WISH_NAG_GAP) return false;
    this.wishNag = { day, n: n + 1, at: this.time || 0 }; return true;
  }

  // ---- 벌목·채광(나무꾼은 도끼질이 세서 덜 하고 많이 얻음, 광부는 돌을 많이 얻고 철이 잘 나옴)
  hitTree(t, who) {
    if (!t.alive) return;
    t.hp -= who ? 3 / J.chopsNeeded(who) : 1; this.emit("treeHit", t);
    if (t.hp > 1e-6) return;
    t.alive = false; const got = who ? J.woodYield(who) : 2; this.gain(who, "wood", got); t.lastYield = got; this.noteGrowth(who, "big", bigWork(who), "job");   // 벌목은 모두가 돕는 일(helpJobs)이라 직업 일처럼 ×0.4
    this.emit("treeFell", { tree: t, dir: [t.x + 0.5 - who.x, t.z + 0.5 - who.z] }); this.notice(t.x + 0.5, t.z + 0.5, "tree", who);
    this.after(25 + this.rnd() * 15, () => { if (t.removed) return; t.alive = true; t.hp = 3; this.emit("treeGrow", t); });   // 그사이 치운 나무(꾸미기)는 되살리지 않음
  }
  hitOre(o, who = null) {
    if (!o.alive) return;
    o.hp--; this.emit("oreHit", o);
    if (o.hp > 0) return;
    o.alive = false; const got = who ? J.stoneYield(who) : 2; this.gain(who, "stone", got); o.lastYield = got;
    o.lastIron = who && this.rnd() < J.ironChance(who) ? 1 : 0; if (o.lastIron) this.gain(who, "iron", o.lastIron); this.noteGrowth(who, "big", bigWork(who), "job");
    this.emit("oreBroke", o);
    this.after(20 + this.rnd() * 12, () => { if (o.removed) return; o.alive = true; o.hp = 3; this.emit("oreGrow", o); });
  }
  /** 낚시 결과: 못 낚음 / 물고기(흔하면 음식, 희귀 이상이면 보물) + 가끔 물건. 도감에 기록. */
  /** bonus: 찌 당기기 배율(희귀 이상 비중에 곱함, 기본 1 = 예전 그대로) */
  catchFish(u, bonus = 1) {
    const fishFx = this.fx.fish; if (fishFx <= 0) return null;                       // 폭풍: 못 낚음
    if (this.rnd() >= Math.min(0.95, J.catchChance(u) * fishFx)) return null;
    const got = this.landFish(u, this.rnd, bonus), { fish: f, item, size } = got;
    this.emit("fish", { u, fish: f, item, size }); if (f.rarity !== "common" || item) this.notice(u.x, u.z, "fish", u);
    if (got.record) this.emit("fishRecord", { u, fish: f, size, first: got.first, medal: got.medal, up: got.medal > got.prevMedal });
    for (const g of got.medalGifts) this.emit("medalGift", g);   // 크기 기록 → 기증 → 선물 순서로 알림(뒤의 것이 알림 줄에 남음)
    if (got.gifts) this.tellDonation(u, f, got.gifts, size);
    return got;
  }
  /** 찌 당기기: 입질이 온(u.bite) 갈매미와 같이 당김 → 바로 낚아 올리고 이번 한 번만 희귀 보너스. 입질이 아니면 아무 일도 없음(false) */
  /** 지금 같이 당길 수 있는지(입질 중이고 아직 안 당김). 당기기 버튼도 이것으로 보임 */
  canTug(u) { return !!u && !!u.bite && !u.tugged && u.state === UnitState.Fish && u.fishT > 0; }
  tugFloat(u) {
    if (!this.canTug(u)) return false;
    u.tugged = true; u.fishT = 0;
    if (u.needs) u.needs.fun = Math.min(100, u.needs.fun + J.TUG_FUN);
    emote(u, "영차! ♪", 1.2); this.emit("tug", { u });
    return true;
  }
  /** 낚은 것을 챙김(알림 없이): 물고기를 뽑아 도감에 적고(흔하면 음식, 희귀 이상이면 낚은 갈매미의 소지품), 가끔 물건도(그 갈매미 소지품,
   *  가구는 집이 있으면 그 집에 놓거나 창고로). 크기(cm)는 난수를 쓰지 않고 정해(aquarium.js) 종류별 기록을 고치고,
   *  수족관이 있으면 처음 낚은 희귀 이상 한 마리는 소지품 대신 기증.
   *  돌려주는 값: { fish, item, size, record: 새 기록인지, first: 그 종류 첫 기록인지, donated, gifts: 기증했으면 받은 선물들(아니면 null), medal·prevMedal: 메달 단계(지금·전), medalGifts: 금메달 기념 가구들 } */
  landFish(u, rnd, bonus = 1) {
    const f = J.rollFish(u, rnd, this.season, bonus); if (!this.economy) this.res.fish++;
    const size = fishSize(f, sizeNoise(this.time, u.unitId, Object.values(this.collection).reduce((a, b) => a + b, 0)));
    const prev = this.fishRecord[f.id] || 0, record = size > prev; if (record) this.fishRecord[f.id] = size;
    const medal = fishMedal(f, this.fishRecord[f.id]), prevMedal = fishMedal(f, prev), medalGifts = grantMedalGifts(this);   // 기록이 아니어도 셈(예전 저장의 밀린 가구가 다음 기록까지 기다리지 않게)
    this.collection[f.id] = (this.collection[f.id] || 0) + 1;
    const gifts = this.donateFish(f);
    if (f.rarity === "common") { if (this.economy) this.gain(u, "fish", 1); else this.res.food += f.food; } else if (!gifts) stashAdd(u, f.id);
    let item = null;
    if (rnd() < J.itemChance(u) * this.fx.item) { item = J.rollItem(u, rnd, this.season, bonus); this.keepCatch(u, item); }
    return { fish: f, item, size, record, first: !prev, donated: !!gifts, gifts, medal, prevMedal, medalGifts };
  }
  /** 낚시로 건진 물건을 그 갈매미가 챙김: 가구는 집이 있으면 그 집에 놓고(자리가 없으면 창고), 집이 없으면 들고 있다가 집을 사면 옮김. 나머지는 소지품 */
  keepCatch(u, item) {
    const home = item.furniture && u.home && this.buildings.get(u.home);
    if (home) { if (!F.autoPlace(this, home, item.furniture)) { const it = F.room(home); it.stash[item.furniture] = (it.stash[item.furniture] || 0) + 1; emote(u, F.NO_ROOM_SAY, 2.4); } return; }
    stashAdd(u, item.id);
  }
  /** 다녀온 사이: 게임을 꺼 둔 실제 시간(ms, 밖에서 재서 넘겨줌)만큼 가볍게 쳐 줌(8시간까지). 마을을 돌리지 않고:
   *  자라던 밭이 익고(10분이면 어느 계절·날씨에도 다 익음), 어부가 낚싯대를 몇 번(awayCasts) 던지고(rnd — 예전과 같은 순서),
   *  짓는 갈매미가 공사를 해 두고(awayBuild: 품삯은 금고에서, 모자라면 멈춤 — 새 돈 없음), 세금·집값·숙박비를 걷고(awayDues),
   *  문 앞에 반짝이 선물을 두고(awayGifts), 한 마리가 은행 앞에서 기다림(awayWaiter). 뒤의 넷은 rnd를 쓰지 않음(선물만 따로 만든 난수).
   *  now: 지금 시각(숙박비 하룻밤을 가림, 없으면 화면 시계·기기 시계).
   *  정이 옅어지기(fadeAll)도 여기서 따라잡음(한 번에 FADE_CATCHUP_MAX번까지) → missed: 보고 싶어한 갈매미 이름(정이 준 순서대로, 편지 한 줄).
   *  돌려주는 값: { ms, hours, ripened, catches: [{ who, fish, item }], built, buildStop, money, gifts, waiter, story, missed } 또는 null(10분 안쪽·이상한 시각) */
  applyAway(ms, rnd = this.rnd, now = this.clock || new Date()) {
    const hours = awayHours(ms); if (!hours) return null;
    const missed = this.fadeAll().sort((a, b) => b.lost - a.lost || String(a.u.unitId).localeCompare(String(b.u.unitId))).map(x => x.u.name);   // 난수 안 씀(낚시 순서 그대로)
    this.fadeAt = this.nowMs();
    const leave = this.awayLeaving(hours);                                      // 🧳 떠날 마음·떠남(정이 옅어진 뒤에, 난수 안 씀)
    let ripened = 0; const catches = [], made = this.bank.mon?.made;                 // 다녀온 사이 낚은 것은 물가 식의 '만든 물건'에 세지 않음
    for (const p of this.plots) if (p.stage === "growing") { p.stage = "ripe"; p.t = 0; ripened++; this.emit("plot", p); }
    this.stepCustom(Infinity);                                                    // 심은 묘목·빈 광석 바위도 다 자람(밭과 같은 규칙)
    const fishers = this.spots.length ? this.units.filter(u => u.job === "fisher") : [];
    for (let i = 0, n = fishers.length ? awayCasts(hours) : 0; i < n; i++) {
      const u = fishers[i % fishers.length]; if (rnd() >= J.catchChance(u) * (S.SEASONS[this.season]?.fish ?? 1)) continue;   // 겨울엔 덜 묾(season.js fish)
      const got = this.landFish(u, rnd); catches.push({ who: u.name, fish: got.fish, item: got.item, size: got.size, donated: got.donated });
      if (got.gifts) { this.noteNews("donate", { u, fish: got.fish }); for (const g of got.gifts) this.noteNews("donateGift", g); }   // 그동안의 기증은 소식지에만
      for (const g of got.medalGifts) this.noteNews("medalGift", g);               // 그동안 받은 금메달 기념 가구도 소식지에(가방에만 조용히 들어가던 것)
    }
    if (this.bank.mon) this.bank.mon.made = made;
    const { built, stop: buildStop, wages } = this.awayBuild(hours), money = { wages, ...this.awayDues(hours, ms, now) };
    const gifts = this.awayGifts(hours, ms), waiter = this.awayWaiter(built);
    const fished = catches.length ? `물고기 ${catches.length}마리를 낚았어요` : "", did = ripened ? `밭 ${ripened}칸이 ${fished ? `익고 ${fished}` : "익었어요"}` : fished;
    if (did) addNews(this.newsLog, this.time, { icon: "💌", text: `다녀온 사이에 ${did}`, weight: 3 });
    for (const b of built) if (b.done) addNews(this.newsLog, this.time, { icon: "🔨", text: `다녀온 사이에 ${josa(b.who, "이", "가")} ${josa(b.name, "을", "를")} 다 지었어요`, weight: 2 });
    this.storyLines = []; this.storyEvent("away"); const story = this.storyLines; this.storyLines = null;   // 🗝️ 엽서·깜빡임 소식(편지에 한 줄씩)
    return { ms, hours, ripened, catches, built, buildStop, money, gifts, waiter, story, missed, left: leave.gone, worry: leave.worry };
  }
  /** 다녀온 사이 공사: 짓는 갈매미마다 awayBuildCycles 바퀴. 한 바퀴 = 재료(가방 → 들고 온 짐 → 은행 창고, 모자라면 모으러 다녀온 셈으로 바퀴 둘 몫) +
   *  망치질 3번(hammerPower) + 품삯(금고에서 payWage와 같은 값 — 금고가 모자라거나 밀린 품삯이 있으면 그 갈매미는 멈춤, 새로 밀리지 않음).
   *  맡은 공사(committed)를 먼저, 다음은 오래된 공사장부터. 갈매미 주문 공사(b.order)는 품삯·자재값을 주문한 갈매미가 냄(금고 아님). 난수·말풍선·호기심(notice) 없음.
   *  돌려주는 값: { built: [{ id, name, who, from, to, done }], stop: 금고 때문에 멈췄나, wages: 낸 품삯 } */
  awayBuild(hours) {
    const out = new Map(), WG = this.economy ? this.wage() : 0; let stop = false, wages = 0;
    const sites = () => [...this.buildings.values()].filter(b => !this.isDone(b) && !BUILDINGS[b.defId].fixed);
    if (!sites().length) return { built: [], stop, wages };
    if (this.economy) this.settleOwed();
    for (const u of this.units) {
      if (!(J.hammerPower(u) > 0)) continue;
      let budget = awayBuildCycles(hours);
      while (budget > 0) {
        const mine = sites().filter(b => J.canBuild(u, BUILDINGS[b.defId])); if (!mine.length) break;
        const b = mine.find(x => x.id === u.committed) || mine[0];
        const ordered = !!b.order || b.orderBy != null;                                // 갈매미 주문 공사: 품삯·자재값은 주문한 갈매미가(payWage·orderMaterials와 같음)
        if (WG && !ordered && (this.bank.vault < WG + this.bonusDue(b, Math.min(b.need, b.hits + 3 * J.hammerPower(u))) || u.wageOwed > 0)) { stop = true; break; }   // 웃돈 몫까지 낼 수 있어야(새로 밀리지 않게)
        const cost = { ...(BUILDINGS[b.defId].cost || { wood: 1, stone: 1 }) }; if ((BUILDINGS[b.defId].tier || 1) >= 3) cost.iron = (cost.iron || 0) + 1;   // unitBrain costOf와 같은 재료
        const has = k => [u.inv, u.load, this.res].reduce((a, bag) => a + Math.max(0, Math.floor(bag?.[k] || 0)), 0);
        const lack = Object.entries(cost).some(([k, n]) => has(k) < n);                 // 모자란 것은 그동안 벌목·채광으로 모아 바로 쓴 셈(바퀴 둘 몫)
        const need = lack ? 2 : 1; if (budget < need && budget < awayBuildCycles(hours)) break; budget -= need;   // 첫 바퀴는 짧게 비워도 함
        const mineUsed = {}, wareUsed = {};
        for (const [k, n] of Object.entries(cost)) {
          let left = n; for (const bag of [u.inv, u.load, this.res]) { const t = Math.min(left, Math.max(0, Math.floor(bag?.[k] || 0))); if (t) { bag[k] -= t; left -= t; const to = bag === u.inv ? mineUsed : wareUsed; to[k] = (to[k] || 0) + t; } }
        }
        if (b.order) this.orderMaterials(b, u, mineUsed, wareUsed);
        const rec = out.get(b.id) || { id: b.id, name: BUILDINGS[b.defId].name, who: u.name, uid: u.unitId, from: Math.floor(100 * b.hits / b.need), to: 0, done: false }; out.set(b.id, rec);
        b.used = true; b.lastBuilder = u.unitId;
        b.hits = Math.min(b.need, b.hits + 3 * J.hammerPower(u)); this.emit("buildingProgress", b);
        if (WG && ordered) u.coins = (u.coins || 0) + this.payOrder(b, WG);
        else if (WG) { const n = WG + this.takeBonus(b); this.bank.vault -= n; this.bank.wages += n; this.led("wages", n); u.coins = (u.coins || 0) + n; wages += n; }   // 품삯 + 웃돈 몫(payWage와 같음)
        rec.to = Math.floor(100 * b.hits / b.need);
        if (this.isDone(b)) { rec.done = true; rec.who = u.name; rec.uid = u.unitId; b.supply = null; if (u.committed === b.id) uncommit(u, this); this.completed(b); this.emit("buildingDone", b); this.builtNow(b); if (b.order) this.settleOrder(b); }
      }
    }
    if (wages) this.checkLow();
    return { built: [...out.values()].filter(r => r.done || r.to > r.from), stop, wages };
  }
  /** 다녀온 사이 세금·집값 갚기(마을 awayDuesDays일치, collectDues와 같은 규칙 · 대출 이자도 그날 몫을 다 갚은 날만)와 숙박비(밤을 넘겼으면 집 없는 갈매미가
   *  주인 없는 빈 집에서 하룻밤 — lodge와 같은 값). 갈매미 돈에서 금고로 옮길 뿐(새 돈 없음). 돌려주는 값: { tax, repay, lodging } */
  awayDues(hours, ms, now) {
    const r = { tax: 0, repay: 0, lodging: 0 }; if (!this.economy) return r;
    for (let d = awayDuesDays(hours); d > 0; d--) {
      const g = this.collectDues(false); r.tax += g.total; r.repay += g.repaid;
    }
    const at = d => BK.stayKey(d, d.getHours() < 6 || d.getHours() >= 18), key = at(now);
    const was = at(new Date(now.getTime() - ms)), inn = [...this.buildings.values()].find(b => BUILDINGS[b.defId].house && !b.owner && this.isDone(b));
    if (was !== key && inn) for (const u of this.units) {
      if (u.home || u.lodgeNight === key) continue; u.lodgeNight = key;
      const fee = Math.min(BK.LODGING_FEE, Math.max(0, Math.floor(u.coins || 0))); if (fee) { u.coins -= fee; this.deposit(fee, "returned", "lodging"); r.lodging += fee; }
    }
    return r;
  }
  /** 문 자리: 공식은행 문(없으면 마을 가운데) */
  doorSpot() { const b = this.bankB(); return b ? { x: b.door.x, z: b.door.z } : { x: Math.floor(this.center.x), z: Math.floor(this.center.z) }; }
  /** 다녀온 사이 문 앞 선물: awayGiftCount개의 낮 반짝이를 은행 문 둘레(1~5칸)에 놓음. 반짝이 한도(SPARKLE_MAX 2개, 지도에 있는 낮 반짝이와 함께 셈)가 차면 남는 것은 바로 내 주머니로.
   *  고르는 난수는 섬 씨앗·마을 시간·비운 분으로 따로 만듦(마을 난수·반짝이 난수를 쓰지 않음 → 같은 저장·같은 시간이면 같은 선물).
   *  돌려주는 값: [{ k, name, pocket }] */
  awayGifts(hours, ms) {
    const n = awayGiftCount(hours), kinds = [...sparkleKinds("beach", this.season), ...sparkleKinds("village", this.season)]; if (!n || !kinds.length) return [];
    const rnd = seededRandom(hashText(`gift:${this.seed ?? 7}:${Math.floor(this.time || 0)}:${Math.floor(ms / 60000)}`)), door = this.doorSpot(), out = [];
    const plain = this.sparkles.filter(s => !s.story), cells = [];
    for (let r = 1; r <= 5; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r) cells.push([door.x + dx, door.z + dz]);
    let room = sparkleRoom(plain, false);
    for (let i = 0; i < n; i++) {
      const k = kinds[Math.floor(rnd() * kinds.length)].id, name = ITEMS.find(it => it.id === k)?.name ?? k;
      const free = room > 0 ? cells.filter(([x, z]) => sparkleCellFree(this, x, z) && this.sparkles.every(s => Math.max(Math.abs(s.x - x), Math.abs(s.z - z)) > 1)).slice(0, 8) : [];
      if (!free.length) { this.items[k] = (this.items[k] || 0) + 1; out.push({ k, name, pocket: true }); continue; }
      const [x, z] = free[Math.floor(rnd() * free.length)], s = { id: this.sparkId++, k, x, z, t: sparkleLife(k) };
      this.sparkles.push(s); this.emit("sparkleSpawn", s); room--; out.push({ k, name, pocket: false });
    }
    return out;
  }
  /** 갈매미 한 마리를 은행 문 앞에 세워 말을 걸게 함(밖에 있을 때만): 문 옆 걸을 수 있는 칸으로 옮기고 secs초 쉬며 말풍선. 세웠으면 true(난수 안 씀) */
  meetAtDoor(u, say, secs = 14) {
    if (!u || u.insideBuildingId || u.sailing || u.state === UnitState.Held) return false;
    const d = this.doorSpot(); let spot = null;
    for (let r = 1; r <= 4 && !spot; r++) for (let dz = -r; dz <= r && !spot; dz++) for (let dx = -r; dx <= r && !spot; dx++) {
      const x = d.x + dx, z = d.z + dz; if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || !this.grid.isWalkable(x, z) || this.grid.doorOwner(x, z) != null || this.sparkles.some(s => s.x === x && s.z === z)) continue;
      spot = [x, z];
    }
    if (!spot) return false;
    setIdle(u, null, this, secs); u.x = spot[0] + 0.5; u.z = spot[1] + 0.5; u.y = this.standHeight(u.x, u.z); emote(u, say, secs - 2);
    return true;
  }
  /** 다녀온 사이 은행 앞에서 기다리는 갈매미(난수 안 씀): 공사를 끝낸 갈매미가 자랑 → 소원이 있는 갈매미가 부탁 → 나와 가장 정든 갈매미가 인사.
   *  돌려주는 값: { id, who, say } 또는 null(밖에 있는 갈매미가 없음) */
  awayWaiter(built) {
    const out = this.units.filter(u => !u.insideBuildingId && !u.sailing && u.state !== UnitState.Held); if (!out.length) return null;
    const fin = built.find(b => b.done && out.some(u => u.unitId === b.uid)), wish = this.wishes.find(x => x.id !== "festival" && out.some(u => u.unitId === x.unitId));
    let u, say;
    if (fin) { u = out.find(o => o.unitId === fin.uid); say = `${fin.name} 다 지었어! 보러 와 ♪`; }
    else if (wish) { u = out.find(o => o.unitId === wish.unitId); say = `💭 ${WISH_BY_ID[wish.id]?.icon ?? ""} 부탁이 있어…`.replace("  ", " "); }
    else { u = [...out].sort((a, b) => (b.bond || 0) - (a.bond || 0) || a.unitId.localeCompare(b.unitId))[0]; say = (u.bond || 0) >= 5 ? "왔구나! 보고 싶었어 ♥" : "어서 와! 기다렸어"; }
    if (!this.meetAtDoor(u, say)) return null;
    this.doorGull = u.unitId; this.doorSay = say; return { id: u.unitId, who: u.name, say };
  }
  /** 편지를 닫은 뒤: 다녀온 사이 문 앞에서 기다리던 갈매미가 같은 말을 다시 함(편지를 읽는 동안 말풍선이 지나가 버리지 않게). 했으면 true(난수 안 씀) */
  doorHello() {
    const say = this.doorSay; this.doorSay = null; if (!say || !this.doorGull) return false;
    return this.meetAtDoor(this.units.find(u => u.unitId === this.doorGull), say, 16);
  }
  /** 오늘의 첫 인사: 실제 날짜 열쇠(YYYY-MM-DD, daily.js dailyKey)마다 한 번, 갈매미 한 마리가 은행 문 앞으로 달려와 작은 반짝이 물건을 줌(내 주머니로).
   *  고르는 것(갈매미·물건)은 날짜 열쇠와 섬 씨앗으로만(마을 난수를 쓰지 않음). 다녀온 사이 문 앞에서 기다리던 갈매미가 있으면 그 갈매미가 줌.
   *  돌려주는 값: { u, item, say } 또는 null(오늘 이미 했거나 갈매미가 없음). 알림: greet({ u, item, say }) */
  greetToday(key) {
    if (!key || this.greetDay === key || !this.units.length) return null;
    const kinds = [...sparkleKinds("beach", this.season), ...sparkleKinds("village", this.season)]; if (!kinds.length) return null;
    this.greetDay = key;
    const rnd = seededRandom(hashText(`greet:${this.seed ?? 7}:${key}`)), pool = [...this.units].sort((a, b) => a.unitId.localeCompare(b.unitId));
    const outside = pool.filter(u => !u.insideBuildingId && !u.sailing && u.state !== UnitState.Held), pick = Math.floor(rnd() * pool.length), k = kinds[Math.floor(rnd() * kinds.length)].id;
    const u = outside.find(o => o.unitId === this.doorGull) || outside[pick % Math.max(1, outside.length)] || pool[pick];
    const item = ITEMS.find(it => it.id === k), says = [MM.meetMorning(this.hour) ? "좋은 아침! 이거 주웠어 ♪" : "반가워! 이거 주웠어 ♪", "오늘 처음 만났네! 선물이야", "히히, 너 주려고 챙겼어", "왔다! 이거 받아 ♪"], say = says[Math.floor(rnd() * says.length)];
    this.items[k] = (this.items[k] || 0) + 1; this.doorGull = null;
    const free = MM.meetFree(u); if (!free && !this.meetAtDoor(u, say, 10)) emote(u, say, 6);   // 바쁜 갈매미는 예전처럼 잠깐(10초)만 문 앞에
    const meet = this.isNight === true || this.festival || this.gather ? [] : this.morningMeet(u, say, rnd);   // ☀️ 아침 모임(밤 · 축제 · 등대 이야기 모임 중이면 한 마리 인사만, 예전처럼: 그 자리의 갈매미를 데려오지 않음)
    if (free && !meet.includes(u) && !this.meetAtDoor(u, say, 10)) emote(u, say, 6);
    this.emit("greet", { u, item, say, meet }); return { u, item, say, meet };
  }
  /** ☀️ 아침 모임(world/morningMeet.js): 첫 인사의 따로 난수(rnd)를 이어 써서 한가한 갈매미 많아야 8마리를 은행 문 앞 반원에 세움(i번째는 meetStay(i)초 쉬며 차례로 말풍선).
   *  둘이 안 되면(한가한 갈매미가 없음) 모이지 않음 → 빈 배열. 사이 점수 없음 · 마을 난수 안 씀. 돌려주는 값: 모인 갈매미들 */
  morningMeet(greeter, say, rnd) {
    const pool = [...this.units].sort((a, b) => a.unitId.localeCompare(b.unitId)), who = MM.meetPick(pool, greeter, rnd);
    const b = this.bankB(); if (who.length < 2 || !b) return [];
    const door = { x: b.door.x, z: b.door.z }, cx = b.cells.reduce((a, c) => a + c[0], 0) / b.cells.length, cz = b.cells.reduce((a, c) => a + c[1], 0) / b.cells.length;
    const spots = MM.meetSpots(door, { x: door.x - cx, z: door.z - cz }, who.length, (x, z) => this.grid.isWalkable(x, z) && this.grid.doorOwner(x, z) == null && !this.sparkles.some(s => s.x === x && s.z === z)
      && (who.includes(greeter) || Math.floor(greeter.x) !== x || Math.floor(greeter.z) !== z));   // 문 앞에 먼저 선 바쁜 인사꾼 자리는 비킴
    const go = who.map((u, i) => [u, spots[i]]).filter(([u, at]) => at && u.state !== UnitState.Held); if (go.length < 2) return [];   // 둘이 안 서면 아무도 옮기지 않음
    const here = go.map(([u, at], i) => {
      setIdle(u, null, this, MM.meetStay(i)); u.x = at[0] + 0.5; u.z = at[1] + 0.5; u.y = this.standHeight(u.x, u.z);
      u.heading = Math.atan2(door.x + 0.5 - u.x, door.z + 0.5 - u.z); return u;
    });
    if (here[0] === greeter) emote(greeter, say, 8);
    this.meet = { t: MM.MEET_SECS, age: 0, ids: here.map(u => u.unitId), morning: MM.meetMorning(this.hour), plan: MM.meetPlan(here.length, this.hour, rnd) };
    return here;
  }
  /** 모임 말풍선 차례(난수 안 씀): 아직 그 자리에서 쉬는 갈매미만 말함(플레이어가 들어 옮겼으면 넘김) */
  stepMeet(dt) {
    const m = this.meet; if (!m) return;
    m.age += dt; if ((m.t -= dt) <= 0) { this.meet = null; return; }
    while (m.plan.length && m.plan[0].at <= m.age) {
      const p = m.plan.shift(), u = this.units.find(o => o.unitId === m.ids[p.i]);
      if (u && u.state === UnitState.Idle && !u.insideBuildingId) emote(u, p.say, 3);
    }
  }

  // ---- 시장(상인만): 남는 자재·음식·보물·물건을 팔고, 공사에 모자란 나무·돌·철을 사 온다. 상인 희귀도만큼 비싸게 팔고 싸게 산다.
  trade(u) {
    const m = J.skillMult(u, "trade"), r = this.res, log = { sold: 0, bought: 0 };
    const sell = (key, keep) => { const n = Math.max(0, r[key] - keep); if (!n) return; r[key] -= n; const c = Math.round(n * PRICES[key] * m); r.coins += c; log.sold += c; };
    sell("wood", 20); sell("stone", 20); sell("iron", 10); sell("food", 30);
    for (const [id, n] of Object.entries(this.treasures)) { const f = FISH.find(f => f.id === id); if (!n || !f || this.keep[id]) continue; const gifts = this.donateFish(f); if (gifts) this.tellDonation(null, f, gifts);   // 수족관이 생기기 전에 아껴 둔 보물: 아직 기증 안 한 종류면 한 마리는 팔지 않고 기증
      const c = Math.round((n - (gifts ? 1 : 0)) * f.price * m); r.coins += c; log.sold += c; this.treasures[id] = 0; }
    for (const [id, n] of Object.entries(this.items)) { const it = ITEMS.find(i => i.id === id); if (!n || !it || it.furniture || it.gift || this.keep[id]) continue; const c = Math.round(n * it.price * m); r.coins += c; log.sold += c; this.items[id] = 0; }   // 가구·간직하는 것·플레이어 몫 선물거리(gift)는 팔지 않음
    const building = [...this.buildings.values()].filter(b => !this.isDone(b));
    const buy = (key, want) => { while (r[key] < want) { const cost = Math.max(1, Math.round(PRICES[key] * 2 / m)); if (r.coins < cost) break; r.coins -= cost; r[key]++; log.bought += cost; } };
    if (building.length) { buy("wood", 4); buy("stone", 4); if (building.some(b => (BUILDINGS[b.defId].tier || 1) >= 3)) buy("iron", 2); }
    if (this.avgFull() < J.HUNGRY + 10) buy("food", 6);
    this.emit("trade", { u, ...log }); return log;
  }

  // ---- 밭(농부만): 빈 밭에 심고, 다 자라면 거둬 음식이 됨
  farmPlot(p, u) {
    if (p.stage !== "growing") this.noteGrowth(u, "green", 1, u?.job === "farmer" ? "job" : "free");
    if (p.stage === "empty") { p.stage = "growing"; p.grow = J.growSeconds(u); p.t = p.grow; this.emit("plot", p); return "plant"; }
    if (p.stage === "ripe") { const n = FH.yieldOf(J.harvestYield(u) + this.fx.harvest, p); this.gain(u, "food", n); p.stage = "empty"; p.t = 0; p.lastYield = n; delete p.crop; delete p.cropN; this.emit("plot", p); return "harvest"; }   // 플레이어가 심은 칸이면 심을 때 정한 양(farmHand.js yieldOf, 농부가 심은 칸은 예전 그대로)
    return null;
  }
  // ---- 🌱 밭 가꾸기(farmHand.js 머리 글): 플레이어가 칸마다 심기·물주기·거두기. 값은 농부와 같음, 돈 보상 없음
  /** 가꿀 수 있는 밭인가: 다 지은 밭 건물이고 칸이 있음 */
  canFarm(b) { return !!b && !!BUILDINGS[b.defId]?.field && this.buildings.get(b.id) === b && this.isDone(b) && this.fieldPlots(b).length > 0; }
  /** 밭 건물의 칸들(칸 좌표로 찾음 — 저장에는 p.field가 없어서) */
  fieldPlots(b) { if (!b) return []; const set = new Set(b.cells.map(([x, z]) => `${x},${z}`)); return this.plots.filter(p => set.has(`${p.x},${p.z}`)); }
  /** 그 밭의 농부: 밭 가운데에서 가장 가까운 농부(떠나는 배에 탄 갈매미 빼고). 없으면 null */
  fieldFarmer(b) {
    if (!b) return null; const xs = b.cells.map(q => q[0]), zs = b.cells.map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs) + 1) / 2, cz = (Math.min(...zs) + Math.max(...zs) + 1) / 2;
    let best = null, bd = Infinity; for (const u of this.units) { if (u.job !== "farmer" || u.sailing) continue; const d = Math.hypot(u.x - cx, u.z - cz); if (d < bd) { bd = d; best = u; } }
    return best ? { u: best, d: bd } : null;
  }
  /** 가꾸기 시작(판 상태는 저장 안 함). 거들기 판이 열려 있으면 먼저 끝냄. { bId } 또는 null */
  farmStart(b) { if (!this.canFarm(b)) return null; if (this.shift) this.shiftEnd("leave"); this.farmHand = { bId: b.id, n: 0 }; this.emit("farmStart", { b }); return this.farmHand; }
  /** 가꾸기 끝: reason "stop" 그만하기 · "gone" 밭이 없어짐 */
  farmEnd(reason = "stop") { const f = this.farmHand; if (!f) return null; this.farmHand = null; for (const p of this.fieldPlots(this.buildings.get(f.bId))) delete p.bug; this.emit("farmEnd", { bId: f.bId, reason, n: f.n }); return f; }   // 남은 🐛는 사라짐(나가 있는 동안 손해 없게)
  /** 그 밭에 이 작물을 심으면: { n 거둘 양, grow 자랄 시간 } — 그 밭 농부(없으면 특기 배율 1)가 심을 때를 기준으로(farmHand.js cropPlan) */
  farmCropPlan(b, crop) { const u = this.fieldFarmer(b)?.u || {}; return FH.cropPlan(crop, { y: J.harvestYield(u) + this.fx.harvest, g: J.growSeconds(u) }); }
  /** 가꾸는 밭의 벌레: 플레이어가 심은 칸이 반쯤 자라면 한 번(결정적, 난수 없음 — farmHand.js bugDue) */
  stepFarmBugs() { for (const p of this.fieldPlots(this.buildings.get(this.farmHand.bId))) if (FH.bugDue(p)) { p.bug = true; p.bugDone = true; this.emit("farmBug", { p }); } }
  /** 손 하나: act "plant"(crop 작물 id) · "water" · "harvest". 가꾸는 밭의 칸만.
   *  돌려주는 값 { ok, act, why(안 될 때 까닭), crop, n 거둔 수, to 간 곳("farmer"|"granary"|"store"), farmer 이름, gift 선물거리 줄, bond 오른 정 } */
  farmAct(p, act, crop = null) {
    const f = this.farmHand, b = f && this.buildings.get(f.bId); if (!b || !p || !this.fieldPlots(b).includes(p)) return { ok: false, act, why: "가꾸는 밭이 아니에요" };
    const why = FH.canHand(p, act, crop, this.season, this.skyp?.seeds); if (why) return { ok: false, act, why };
    const fm = this.fieldFarmer(b), r = { ok: true, act, crop: act === "plant" ? crop : FH.cropOf(p, this.season), n: 0, to: null, farmer: fm?.u.name ?? null, gift: null, bond: 0 };
    if (act === "plant") { const plan = r.plan = this.farmCropPlan(b, crop); FH.plantPlot(p, crop, plan); this.emit("plot", p); }
    else if (act === "water") this.waterPlot(p, null);                             // 농부 물 한 번과 같음(촉촉함 1)
    else if (act === "bug") delete p.bug;                                          // 🐛 쫓기: 제 빠르기로(손해를 막을 뿐)
    else {                                                                          // 거두기: 심을 때 정한 양(농부가 심은 칸은 그 농부 몫) → 간 곳은 farmHand.js 머리 글
      const n = r.n = FH.yieldOf(J.harvestYield(fm?.u || {}) + this.fx.harvest, p), gr = this.granaryB(), room = gr ? Math.max(0, this.granaryCap() - (this.granary || 0)) : 0;
      if (fm && this.monOn()) { this.gain(fm.u, "food", n); r.to = "farmer"; }     // 중앙은행 섬: 농부 가방(농부가 팔면 금고에서 나감)
      else if (room >= n) { this.granary += n; GR.granaryTally(this.granaryLog, newsDay(this.time), "stock", n); r.to = "granary"; }   // 예전 규칙 섬·농부 없음: 돈 없이 저장고로(새 돈을 찍지 않게). granary 알림은 동전 소리라 안 냄
      else { this.gain(null, "food", n); r.to = "store"; }
      p.stage = "empty"; p.t = 0; p.lastYield = n; delete p.crop; delete p.cropN; delete p.bug; this.emit("plot", p); this.emit("plotPulled", { p, crop: r.crop });
      // 선물거리(결정적): 그날 내 손으로 거둔 FARM_GIFT_EVERY번째마다 그 작물의 꼬마 작물, 하루 FARM_GIFT_DAY개까지
      const book = this.farmBook = FH.farmBookFor(this.farmBook, this.petKey()); book.n++;
      if (FH.giftDue(book.n, book.gifts)) { const it = ITEMS.find(i => i.id === FH.CROPS[r.crop].gift); if (it) { book.gifts++; this.items[it.id] = (this.items[it.id] || 0) + 1; r.gift = it; this.emit("farmGift", { item: it, crop: r.crop, today: book.gifts, cap: FH.FARM_GIFT_DAY }); } }
    }
    // 정: 밭 근처(FARM_NEAR칸) 농부만, 거들기 판과 같은 하루 장부(shiftBook.bond)
    if (fm && fm.d <= FH.FARM_NEAR) {
      const sb = this.shiftBook = SH.bookFor(this.shiftBook, this.petKey()), id = fm.u.unitId, amt = Math.min(FH.FARM_BOND, SH.bondLeft(sb, id));
      if (amt > 0) { sb.bond[id] = (sb.bond[id] || 0) + amt; careBond(fm.u, this.nowMs()); this.addBond(fm.u, amt); r.bond = amt; }
    }
    f.n++; this.emit("farmHand", { p, ...r }); return r;
  }
  /** 밭에 물을 줌(농부가 물가에서 떠 온 물): 촉촉함이 다 참 */
  waterPlot(p, u = null) { p.moisture = 1; this.noteGrowth(u, "green", 0.5, u?.job === "farmer" ? "job" : "free"); this.emit("plotWater", { p, u }); return true; }
  /** 격자 좌표(연속)에 서는 높이: 부두처럼 걸을 수 있는 시설 위면 그 높이, 아니면 보이는 땅 높이(경사면 포함). */
  standHeight(gx, gz) {
    const x = Math.floor(gx), z = Math.floor(gz), c = this.grid.get(x, z), o = c?.occupiedId && this.grid.occupants.get(c.occupiedId);
    if (o && o.ramp && o.walkable) {                                             // 계단: 디딤판 높이
      const r = o.ramp, u = gx - x, v = gz - z, t = r.dx ? (r.dx > 0 ? u : 1 - u) : (r.dz > 0 ? v : 1 - v);
      return stairStep(r, t);
    }
    if (o && o.walkable) return o.surface;
    return terrainHeight(this.grid, gx, gz);
  }
  isPlot(x, z) { return this.plots.some(p => p.x === x && p.z === z); }

  /** 이 등급의 건물을 지을 수 있는 건축가가 있나(1등급은 누구나). */
  builderFor(def) { return this.units.find(u => J.canBuild(u, def)) || null; }   // 그 건물을 지을 직업의 갈매미가 있어야 함(집·계단 = 건축가, 시설 = 목수)

  // ---- 바닥 칠하기(지시서 3-B): 땅 칸이고 나무·바위·밭·계단이 없을 때. 건물 밑도 칠함(모델이 차지 칸보다 작아 바닥이 드러남 — 길 연결은 roads.isPaved가 건물 칸을 빼서 그대로)
  canPaint(x, z) { const c = this.grid.get(x, z); return !!c && !this.grid.isWater(x, z) && paintableUnder(this, c.occupiedId) && !this.isPlot(x, z); }
  paint(x, z, type) { if (!this.canPaint(x, z)) return false; const ok = this.grid.setGround(x, z, type); if (ok) this.emit("ground", { x, z, type }); return ok; }

  // ---- 높이(층·경사·계단·연못): 한 단 = MAX_STEP(0.25 m). 한 단 차이는 걸어 다니는 경사, 두 단 이상은 절벽. 올리기 한 번 = heightStep(0.5 m = 두 단).
  //      오르내리는 계단은 계단 건축물(BUILDINGS.stairs)로. 바다 높이 아래로 파면 물이 차서 연못이 됨.
  canReshape(x, z) { const c = this.grid.get(x, z); return !!c && !c.occupiedId && !this.isPlot(x, z) && !this.grid.doorOwner(x, z); }
  /**
   * op: "raise" | "lower" | "flatten"(target 높이로) | "smooth"(이웃과 비슷하게). amount(0~1): 부드러운 붓의 세기(가운데 1, 가장자리로 갈수록 작게).
   * animateShape가 켜져 있으면 높이가 0.2초쯤에 걸쳐 스르르 바뀐다(update). 바뀌면 true.
   */
  reshape(x, z, op, target = 0, amount = 1) {
    if (!this.canReshape(x, z) || amount <= 0) return false;
    const c = this.grid.get(x, z), idx = this.grid.index(x, z), step = this.heightStep;
    const cur = this.shaping.get(idx)?.target ?? c.elevation;
    let e = cur;
    if (op === "raise") e = cur + step * amount;
    else if (op === "lower") e = cur - step * amount;
    else if (op === "flatten") e = cur + (target - cur) * amount;
    else if (op === "smooth") {
      let sum = 0, n = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const o = this.grid.get(x + dx, z + dz); if (o && (dx || dz)) { sum += this.shaping.get(this.grid.index(x + dx, z + dz))?.target ?? o.elevation; n++; } }
      if (n) e = cur + (sum / n - cur) * 0.6 * amount;
    }
    e = Math.max(-1, Math.min(3, Math.round(e * 100) / 100));
    if (op === "raise" && cur < 0 && cur > -step && e > 0 && amount >= 0.99) e = 0;      // 모래사장 비탈(-0.15 등)은 0으로 맞춤
    if (Math.abs(e - cur) < 0.005) return false;
    if (!this.reshapeAllowed(x, z, cur, e)) return false;                            // 땅↔물 경계를 넘으면 꾸미기 값·검사(customize.js), 먼 바다 높이기 금지
    if (this.animateShape) { const prev = this.shaping.get(idx); this.shaping.set(idx, { x, z, target: e, w0: prev ? prev.w0 : this.grid.isWater(x, z) }); return true; }   // w0: 스르르 바뀌기 전 물이었나(중간 높이가 물 높이를 먼저 넘어도 끝에서 땅↔물 정리를 하게)
    return this.applyHeight(x, z, e);
  }
  /** 높이를 실제로 바꾸고, 물에 잠긴 씨앗·갈매미를 정리. was: 바뀌기 전 물이었나(스르르 바뀌기가 넘김, 없으면 지금 칸으로 봄) */
  applyHeight(x, z, e, was = null) {
    const c = this.grid.get(x, z), wasWater = was ?? this.grid.isWater(x, z);
    if (was === null) this.shaping.delete(this.grid.index(x, z));                  // 바로 바꾸면(파기·메우기·되돌리기) 그 칸의 스르르 바뀌기는 그만둠(아니면 낸 값과 달리 예전 목표 높이로 되돌아감)
    if (!this.grid.setElevation(x, z, e) && was === null) return false;
    if (wasWater && !this.grid.isWater(x, z) && c.groundType !== "Sand") c.groundType = "Sand";
    const nowWater = this.grid.isWater(x, z), key = CU.decorKey(x, z);
    if (wasWater !== nowWater) { if (nowWater) this.dug.add(key); else this.dug.delete(key); }   // 플레이어가 판 물 칸(깊어도 다시 메울 수 있음)
    this.dropDecor([[x, z]]);                                                      // 높이가 바뀐 칸의 놓은 덤불·꽃은 지움
    for (const s of [...this.seeds]) if (s.x === x && s.z === z && this.grid.isWater(x, z)) this.eatSeed(s);   // 물에 잠긴 씨앗은 없앰
    for (const u of this.units) if (!u.insideBuildingId && u.state !== UnitState.Held && Math.floor(u.x) === x && Math.floor(u.z) === z && !this.grid.isWalkable(x, z) && !(u.swimming && this.grid.isWater(x, z))) {
      const spot = nearestWalkable(this.grid, x, z); if (spot) { u.x = spot[0] + 0.5; u.z = spot[1] + 0.5; } setIdle(u, this.rnd, this);   // 물에 빠지면 가까운 땅으로
    }
    if (wasWater !== nowWater) this.pruneSpots();                                  // 바라보는 물이 땅이 된 낚시 자리는 지움
    this.emit("ground", { x, z }); return true;
  }
  /** 스르르 바뀌는 중인 칸들을 목표 높이 쪽으로 옮김(초당 1.5 m). */
  stepShaping(dt) {
    for (const [idx, s] of this.shaping) {
      const c = this.grid.get(s.x, s.z), d = s.target - c.elevation, mv = Math.sign(d) * Math.min(Math.abs(d), 1.5 * dt);
      if (Math.abs(d) <= 1.5 * dt + 1e-6) { this.shaping.delete(idx); this.applyHeight(s.x, s.z, s.target, s.w0 ?? null); }
      else this.grid.setElevation(s.x, s.z, Math.round((c.elevation + mv) * 1000) / 1000);
    }
  }

  // ---- 섬 꾸미기(customize.js): 나무·야자수·바위·광석 바위 심기/치우기, 덤불·꽃, 지형지물 옮기기, 연못·물길 파기/메우기.
  //  결과 모양은 건물 놓기와 같음: 실패 { ok: false, reason, cost }, 성공 { ok: true, cost, …, inverse }. opt.dry = 검사·값만(고스트), opt.free = 돈 안 냄(시험 받침·되돌리기).
  //  값은 금고에서 바로(경제가 없으면 0), 금고는 맨 마지막에 봄. 난수를 쓰지 않음(variant·rot = 칸 좌표 해시, 일을 멈춘 갈매미의 쉬는 시간도 고정).
  //  알림: moduleAdded · moduleRemoved · moduleMoved · decorChanged · custom(성공 요약) · customRefused(높이 도구가 막힘) · 기존 treeGrow/oreGrow/ground
  /** 이 일의 값(🪙). op = place | remove | move | dig | fill */
  customCost(op, kind) { return CU.customCostOf(op, kind, this.economy, this.priceMult()); }
  /** 화면 카드용: 지금 수·한도·값표·금고 */
  customInfo() {
    const cost = (op, list) => Object.fromEntries(list.map(k => [k, this.customCost(op, k)]));
    return { trees: this.trees.length, treeMax: CU.LIMITS.trees, ores: this.ores.length, oreMax: CU.LIMITS.ores, rocks: this.modules.filter(m => m.defId === "beachRock").length, rockMax: CU.LIMITS.rocks,
      decor: this.decor.add.size, decorMax: CU.LIMITS.decor, growing: this.trees.concat(this.ores).filter(t => t.grow > 0).length,
      landmarks: CU.LANDMARKS.filter(d => this.landmark(d)), economy: this.economy, vault: Math.floor(this.bank.vault), spent: this.bank.custom || 0,
      costs: { place: cost("place", [...CU.NATURE, ...CU.DECOR]), remove: cost("remove", [...CU.NATURE, ...CU.DECOR]), move: cost("move", CU.LANDMARKS), dig: this.customCost("dig"), fill: this.customCost("fill") } };
  }
  /** 모듈 하나를 나무·광석 목록에 넣음(생성자·심기). grow > 0이면 묘목·빈 바위(alive=false → 갈매미가 찜하지 않음) */
  trackModule(m) {
    const [x, z] = m.cells[0], grow = m.grow > 0 ? m.grow : 0, e = { id: m.id, x, z, alive: !grow, hp: 3, claimed: null };
    if (grow) { e.grow = grow; e.sapling = true; }
    if (m.defId === "tree" || m.defId === "palm") { this.trees.push(e); return { tree: e }; }
    if (m.defId === "ore") { this.ores.push(e); return { ore: e }; }
    return {};
  }
  /** 묘목·빈 바위 자라기(계절·비와 상관없이 마을 시간으로). 다 자라면 기존 treeGrow/oreGrow */
  stepCustom(dt) {
    for (const list of [this.trees, this.ores]) for (const t of list) {
      if (!(t.grow > 0) || (t.grow -= dt) > 0) continue;
      t.grow = 0; delete t.sapling; t.alive = true; t.hp = 3;
      const m = this.modules.find(o => o.id === t.id); if (m) delete m.grow;
      this.emit(list === this.trees ? "treeGrow" : "oreGrow", t);
    }
  }
  /** 저장 전에 모듈의 남은 자람 시간을 맞춤(모듈 목록이 그대로 저장되므로) */
  syncGrow() { for (const t of this.trees.concat(this.ores)) if (t.grow > 0) { const m = this.modules.find(o => o.id === t.id); if (m) m.grow = Math.ceil(t.grow); } }
  /** 금고에서 꾸미기 값을 냄 */
  payCustom(cost) { if (!(cost > 0)) return; const bk = this.bank; bk.vault -= cost; bk.custom = (bk.custom || 0) + cost; this.led("custom", cost); this.checkLow(); }
  /** 되돌리기 환불(방금 낸 값만) */
  refundCustom(n) {
    if (!(n > 0)) return; const bk = this.bank; bk.vault += n; bk.custom = Math.max(0, (bk.custom || 0) - n); this.led("custom", -n);
    if (bk.vault >= BK.VAULT_REARM) bk.low = 0; this.settleOwed();
  }
  /** 되돌리기 표 하나(한 번짜리, 최근 UNDO_KEEP개만, 저장 안 함) */
  undoOf(inv, opt = {}) {
    if (opt.noUndo) return null;
    const token = `u${++this.undoSeq}`; this.undo.set(token, true);
    while (this.undo.size > CU.UNDO_KEEP) this.undo.delete(this.undo.keys().next().value);
    return { ...inv, token };
  }
  /** 선착장·낚시터 앞 물 칸(배를 대는 곳·낚시 방향)이면 그 건물(짓는 중 포함), 아니면 null */
  berthOwner(x, z) {
    for (const b of this.buildings.values()) { const d = BUILDINGS[b.defId]; if (!d.dock && !d.pier) continue; const p = this.berth(b); if (p.x === x && p.z === z) return b; }
    return null;
  }
  /** 이 칸들에 밖에 나와 선(헤엄 포함) 갈매미가 있나(들려 있거나 건물 안은 빼고). 헤엄치는 갈매미가 올라올 땅 칸(u.swim.sx·sz)도 그 갈매미 자리로 봄
   *  (거기에 나무·바위·지형지물을 놓으면 헤엄을 마치고 그 안으로 올라와 갇힘) */
  unitOn(cells) {
    const keys = new Set(cells.map(([x, z]) => CU.decorKey(x, z)));
    return this.units.some(u => !u.insideBuildingId && u.state !== UnitState.Held && (keys.has(CU.decorKey(Math.floor(u.x), Math.floor(u.z))) || (u.swimming && u.swim && keys.has(CU.decorKey(u.swim.sx, u.swim.sz)))));
  }
  /** 땅 칸에 kind(tree·palm·beachRock·ore·bush·flower)를 놓을 수 없는 까닭, 되면 "". self: 비어 있는 것으로 볼 모듈 id(옮기기) */
  landProblem(x, z, kind, self = null) {
    const g = this.grid; if (!g.inBounds(x, z)) return "섬 밖이에요";
    if (g.isWater(x, z)) return kind === "tree" || kind === "palm" ? "물에는 심을 수 없어요" : "물에는 놓을 수 없어요";
    const c = g.get(x, z); if (c.occupiedId && c.occupiedId !== self) return "다른 것과 겹쳐요";
    if (this.isPlot(x, z)) return "밭에는 놓을 수 없어요";
    if (g.doorOwner(x, z)) return "건물 문 앞이에요";
    if (!CU.DECOR.includes(kind) && this.spots.some(s => s.x === x && s.z === z)) return "낚시 자리예요";   // 걷기를 막는 것(나무·바위·지형지물)은 낚시 자리에 못 놓음(덤불·꽃은 됨)
    return kind ? CU.groundReason(kind, c.groundType) : "";
  }
  /** 걸어서 이어진 덩어리 번호(캐시·grid.version을 건드리지 않고 지금 칸 상태로 새로 셈). comps()와 같은 규칙. 물을 때 세므로 칸을 바꾼 채로 물어야 함 */
  floodComps() { return new CompLabels(this.grid); }
  /** 칸 상태를 잠깐 바꿔 pts 점들의 덩어리를 새로 세고 되돌림(grid.version·캐시는 그대로). 돌려주는 것은 pts만 답하는 at(x, z) */
  probeComps(cells, free = [], elev = null, pts = []) {
    const g = this.grid, saved = [], P = "__probe"; g.occupants.set(P, { kind: "module", walkable: false, surface: 0 });
    for (const [x, z] of free) { const c = g.get(x, z); saved.push([c, c.occupiedId, c.elevation]); c.occupiedId = null; }
    for (const [x, z] of cells) { const c = g.get(x, z); saved.push([c, c.occupiedId, c.elevation]); if (elev === null) c.occupiedId = P; else c.elevation = elev; }
    const comp = this.floodComps(), vals = new Map();
    try { for (const [x, z] of pts) if (g.inBounds(x, z)) vals.set(g.index(x, z), comp.at(x, z)); }
    finally { for (let i = saved.length - 1; i >= 0; i--) { const [c, id, e] = saved[i]; c.occupiedId = id; c.elevation = e; } g.occupants.delete(P); }
    return new FrozenComps(g, vals);
  }
  /** 걸을 수 없는 것을 cells에 놓아도(free 칸은 비운 채로) 둘레 8칸의 걸을 수 있는 칸끼리 이어짐이 그대로인가(길 끊김 검사) */
  /** 빠른 길: excl 칸을 빼고도 starts 칸들이 둘레 R칸 창 안에서 서로 걸어서 이어지나(이어지면 섬 전체 이어짐도 그대로라 덩어리를 새로 셀 필요 없음) */
  localLinked(excl, starts, R = 3) {
    if (starts.length < 2) return true;
    const g = this.grid, xs = [...excl].map(i => g.xOf(i)), zs = [...excl].map(i => g.zOf(i));
    const x0 = Math.min(...xs) - R, x1 = Math.max(...xs) + R, z0 = Math.min(...zs) - R, z1 = Math.max(...zs) + R;
    const seen = new Set([starts[0]]), q = [starts[0]];
    while (q.length) { const i = q.pop(), x = g.xOf(i), z = g.zOf(i);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz;
        if (nx < x0 || nx > x1 || nz < z0 || nz > z1 || !g.inBounds(nx, nz)) continue; const ni = g.index(nx, nz);
        if (seen.has(ni) || excl.has(ni) || !g.canStep(x, z, nx, nz)) continue; seen.add(ni); q.push(ni); } }
    return starts.every(i => seen.has(i));
  }
  keepsLinks(cells, free = []) {
    const g = this.grid, own = new Set(cells.map(([x, z]) => g.index(x, z)));
    if (!free.length) {                                                            // 나무·바위 하나: 둘레 걸을 수 있는 칸끼리 가까이에서 이어지면 바로 통과(붓·고스트가 매번 섬 전체를 세지 않게)
      const nb = []; for (const [x, z] of cells) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, nz = z + dz; if (g.inBounds(nx, nz) && !own.has(g.index(nx, nz)) && g.isWalkable(nx, nz)) nb.push(g.index(nx, nz)); }
      if (this.localLinked(own, nb)) return true;
    }
    const cand = [], seenC = new Set();
    for (const [x, z] of cells) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, nz = z + dz; if (!g.inBounds(nx, nz)) continue; const i = g.index(nx, nz); if (own.has(i) || seenC.has(i)) continue; seenC.add(i); cand.push([nx, nz]);
    }
    const before = free.length ? this.probeComps([], free, null, cand) : this.comps(), near = cand.filter(([x, z]) => before.at(x, z) >= 0);
    if (near.length < 2) return true;
    const after = this.probeComps(cells, free, null, near), pair = new Map();
    for (const [x, z] of near) { const b = before.at(x, z), a = after.at(x, z); if (!pair.has(b)) pair.set(b, a); else if (pair.get(b) !== a) return false; }
    return true;
  }
  /** (x, z) 높이를 e로 바꿔도 걸어서 갈 수 있던 땅이 끊기지 않나(마당 고르기, #60). 둘레 3×3에서 큰 땅(cap칸 넘게 이어짐)에 붙어 있던 칸이
   *  바꾼 뒤 작은 조각으로 떨어지면 끊김. 처음부터 작은 조각(울퉁불퉁한 마당 둔덕)이 나뉘는 것은 괜찮음. 큰 조각 둘로 나뉘는 듯하면 섬 전체로 다시 셈 */
  heightKeepsLinks(x, z, e, cap = 48) {
    const g = this.grid, c = g.get(x, z); if (!c) return false;
    const flood = (sx, sz) => { const seen = new Set([g.index(sx, sz)]), q = [[sx, sz]];
      while (q.length && seen.size <= cap) { const [px, pz] = q.pop(); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = px + dx, nz = pz + dz;
        if (!g.inBounds(nx, nz) || seen.has(g.index(nx, nz)) || !g.canStep(px, pz, nx, nz)) continue; seen.add(g.index(nx, nz)); q.push([nx, nz]); } }
      return { seen, big: seen.size > cap }; };
    const before = this.comps(), groups = new Map();
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const px = x + dx, pz = z + dz, k = before.at(px, pz); if (k < 0) continue; if (!groups.has(k)) groups.set(k, []); groups.get(k).push([px, pz]); }
    const todo = [...groups.values()].filter(G => G.length > 1 && flood(G[0][0], G[0][1]).big); if (!todo.length) return true;
    const e0 = c.elevation, wide = []; c.elevation = e;
    try {
      for (const G of todo) { let left = G, pieces = 0;
        while (left.length) { const [px, pz] = left[0]; if (g.walkHeight(px, pz) === null) return false; const f = flood(px, pz); if (!f.big) return false; pieces++; left = left.filter(([qx, qz]) => !f.seen.has(g.index(qx, qz))); }
        if (pieces > 1) wide.push(G); }
    } finally { c.elevation = e0; }
    for (const G of wide) { const after = this.probeComps([[x, z]], [], e, G), a = after.at(G[0][0], G[0][1]); if (!G.every(([px, pz]) => after.at(px, pz) === a)) return false; }
    return true;
  }
  /** 파기: 다 지은 건물 문 → 공식은행 문 이어짐이 끊기지 않나(은행이 없으면 검사 안 함) */
  keepsBankLink(x, z, e) { return !this.digLinkProblem(x, z, e); }
  /** 파기(땅 → 물) 길 검사: 다 지은 건물 문 → 공식은행 문 이어짐, 그리고 밖에 있는 갈매미(헤엄 중이면 올라올 칸)가 물에 둘러싸여 갇히지 않는가.
   *  기준 칸은 공식은행 문(은행이 없는 예전 섬은 섬 가운데). 문제가 있으면 까닭(한국어), 없으면 "" */
  digLinkProblem(x, z, e) {
    const g = this.grid, B = g.box;
    { const nb = [];                                                               // 빠른 길: 이 칸으로 드나들던 이웃끼리 가까이에서 이어지면 아무 길도 안 끊김
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz; if (g.inBounds(nx, nz) && g.canStep(x, z, nx, nz)) nb.push(g.index(nx, nz)); }
      if (this.localLinked(new Set([g.index(x, z)]), nb)) return ""; }
    const bank = this.bankB(); let ref = bank ? bank.door : { x: Math.floor(this.center?.x ?? (B.x0 + B.x1) / 2), z: Math.floor(this.center?.z ?? (B.z0 + B.z1) / 2) };
    if (ref.x === x && ref.z === z) { const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dz]) => g.inBounds(x + dx, z + dz) && g.canStep(x, z, x + dx, z + dz)); if (!n) return ""; ref = { x: x + n[0], z: z + n[1] }; }   // 은행 없는 섬의 가운데 칸을 파면 이웃 칸을 기준으로
    const before = this.comps(), at = p => before.at(p.x, p.z), home = at(ref); if (home < 0) return "";
    const doors = bank ? [...this.buildings.values()].filter(b => b !== bank && this.isDone(b) && !BUILDINGS[b.defId].bridge && at(b.door) === home).map(b => b.door) : [];
    const gulls = this.units.filter(u => !u.insideBuildingId && u.state !== UnitState.Held && !u.sailing)
      .map(u => u.swimming && u.swim ? { x: u.swim.sx, z: u.swim.sz } : { x: Math.floor(u.x), z: Math.floor(u.z) }).filter(p => !(p.x === x && p.z === z) && at(p) === home);
    if (!doors.length && !gulls.length) return "";
    const after = this.probeComps([[x, z]], [], e, [ref, ...doors, ...gulls].map(p => [p.x, p.z])), aid = p => after.at(p.x, p.z), h = aid(ref);
    if (!doors.every(d => aid(d) === h)) return "길이 끊겨요. 다리를 먼저 놓아 주세요";
    if (!gulls.every(p => aid(p) === h)) return "그러면 갈매미가 물에 갇혀요";
    return "";
  }
  /** 놓은 덤불·꽃을 지움(건물·나무·지형지물·높이 바꾸기). 돈은 안 돌려줌 */
  dropDecor(cells) {
    for (const [x, z] of cells) { const key = CU.decorKey(x, z); if (!this.decor.add.has(key)) continue; this.decor.add.delete(key); this.emit("decorChanged", { x, z, k: null, v: 0, off: this.decor.off.has(key) }); }
  }
  /** 바라보는 칸이 땅이 되었거나 서는 칸을 못 쓰게 된 낚시 자리를 지움(낚시터 자리 dock은 빼고). 찜한 갈매미는 그만둠 */
  pruneSpots() {
    for (const s of [...this.spots]) {
      if (s.dock || (this.grid.isWater(s.x + s.dir[0], s.z + s.dir[1]) && this.grid.isWalkable(s.x, s.z))) continue;
      this.spots.splice(this.spots.indexOf(s), 1);
      for (const u of this.units) if (u.focus === s) setIdle(u, this.rnd, this, 0.6);
      this.emit("spotRemoved", s);
    }
  }
  /** 그 칸의 나무·야자수·바위·광석 모듈(지형지물·소품은 null) */
  natureAt(x, z) { const m = this.moduleAt(x, z); return m && CU.NATURE.includes(m.defId) ? m : null; }
  moduleAt(x, z) { const id = this.grid.get(x, z)?.occupiedId; return id ? this.modules.find(m => m.id === id) || null : null; }
  natureLimit(kind) {
    if ((kind === "tree" || kind === "palm") && this.trees.length >= CU.LIMITS.trees) return `나무는 섬에 ${CU.LIMITS.trees}그루까지예요`;
    if (kind === "ore" && this.ores.length >= CU.LIMITS.ores) return `광석 바위는 섬에 ${CU.LIMITS.ores}개까지예요`;
    if (kind === "beachRock" && this.modules.filter(m => m.defId === "beachRock").length >= CU.LIMITS.rocks) return `바위는 섬에 ${CU.LIMITS.rocks}개까지예요`;
    return "";
  }
  /** 심기·놓기: kind = tree | palm | beachRock | ore | auto(모래면 야자수, 아니면 나무). 새 나무는 묘목(TREE_GROW초), 새 광석 바위는 빈 바위(ORE_FILL초).
   *  opt: dry, free, rot, variant(없으면 칸 해시), (되돌리기용) id, grow, by. 성공: { ok, cost, kind, x, z, module, tree?, ore?, inverse } */
  placeNature(kind, x, z, opt = {}) {
    const g = this.grid, fail = (reason, cost = 0, short = false) => ({ ok: false, reason, cost, ...(short ? { short } : {}) });
    if (kind === "auto") kind = g.inBounds(x, z) ? CU.autoKind(g.get(x, z).groundType) : "tree";
    if (!CU.NATURE.includes(kind)) return fail("심을 수 없는 것이에요");
    const cost = opt.free ? 0 : this.customCost("place", kind);
    const why = this.landProblem(x, z, kind); if (why) return fail(why, cost);
    if (this.unitOn([[x, z]])) return fail("갈매미가 서 있어요", cost);
    const lim = this.natureLimit(kind); if (lim) return fail(lim, cost);
    if (!opt.restore && !this.keepsLinks([[x, z]])) return fail("길이 막혀요. 갈매미가 지나갈 틈을 남겨 주세요", cost);   // 되돌리기(restore)는 원래 있던 자리라 길 검사 안 함
    if (cost > this.bank.vault) return fail(CU.customReason(cost, this.bank.vault), cost, true);
    if (opt.dry) return { ok: true, dry: true, cost, kind, x, z };
    const m = { id: opt.id || `${kind}-c${this.nextId++}`, defId: kind, cells: [[x, z]], rot: opt.rot ?? CU.rotAt(x, z), variant: opt.variant ?? CU.variantAt(x, z) };
    const by = "by" in opt ? opt.by : "player"; if (by) m.by = by;
    const grow = opt.grow ?? (kind === "tree" || kind === "palm" ? CU.TREE_GROW : kind === "ore" ? CU.ORE_FILL : 0); if (grow > 0) m.grow = grow;
    const def = MODULES[kind]; g.occupy(m.cells, m.id, { kind: "module", walkable: def.walkable, surface: def.surface ?? 0 });
    this.modules.push(m); const t = this.trackModule(m);
    this.payCustom(cost); this.dropDecor(m.cells);
    this.emit("moduleAdded", { module: m, ...t }); if (!opt.quiet) this.emit("custom", { op: "place", kind, cost, x, z });
    return { ok: true, cost, kind, x, z, module: m, ...t, inverse: this.undoOf({ op: "removeNature", args: { id: m.id }, refund: cost }, opt) };
  }
  /** 치우기·뽑기: 모듈 id 또는 { x, z }. 나무·돌을 주지 않음(공짜 자원 막기). 이 나무·광석을 노리던 갈매미는 찜을 풀고 그만둠.
   *  지형지물은 "옮기기만", 그 밖의 소품은 치울 수 없음. 성공: { ok, cost, module, inverse } */
  removeNature(target, opt = {}) {
    const fail = (reason, cost = 0, short = false) => ({ ok: false, reason, cost, ...(short ? { short } : {}) });
    const m = typeof target === "string" ? this.modules.find(o => o.id === target) : target && this.grid.inBounds(target.x, target.z) ? this.moduleAt(target.x, target.z) : null;
    if (!m) return fail("치울 게 없어요");
    if (CU.LANDMARKS.includes(m.defId)) return fail(`${josa(CU.NAMES[m.defId], "은", "는")} 옮기기만 할 수 있어요`);
    if (!CU.NATURE.includes(m.defId)) return fail("치울 수 없어요");
    const cost = opt.free ? 0 : this.customCost("remove", m.defId);
    if (cost > this.bank.vault) return fail(CU.customReason(cost, this.bank.vault), cost, true);
    const [x, z] = m.cells[0];
    if (opt.dry) return { ok: true, dry: true, cost, kind: m.defId, x, z, module: m };
    const list = m.defId === "ore" ? this.ores : m.defId === "beachRock" ? null : this.trees, e = list?.find(t => t.id === m.id);
    const grow = !e ? 0 : e.grow > 0 ? Math.ceil(e.grow) : e.alive ? 0 : 30;      // 되돌리면: 묘목은 남은 시간 그대로, 다 베인 그루터기는 30초 뒤 다시 자람
    if (e) {
      e.alive = false; e.removed = true;                                           // 다시 자라기 타이머가 되살리지 않게
      for (const u of this.units) if (u.focus === e) setIdle(u, this.rnd, this, 0.6);   // 찜 풀기(도끼질 중이던 갈매미는 나무를 못 얻음)
      list.splice(list.indexOf(e), 1);
    }
    this.modules.splice(this.modules.indexOf(m), 1); this.grid.release(m.id);
    this.payCustom(cost);
    this.emit("moduleRemoved", { module: m }); if (!opt.quiet) this.emit("custom", { op: "remove", kind: m.defId, cost, x, z });
    const args = { kind: m.defId, x, z, id: m.id, rot: m.rot, variant: m.variant, grow, by: m.by ?? null };
    return { ok: true, cost, kind: m.defId, x, z, module: m, inverse: this.undoOf({ op: "placeNature", args, refund: cost }, opt) };
  }
  /** 덤불·꽃 놓기(걷기를 막지 않음, 칸마다 하나). opt.v = 모양(0~3, 없으면 칸 해시). 성공: { ok, cost, x, z, k, v, inverse } */
  placeDecor(kind, x, z, opt = {}) {
    const fail = (reason, cost = 0, short = false) => ({ ok: false, reason, cost, ...(short ? { short } : {}) });
    if (!CU.DECOR.includes(kind)) return fail("놓을 수 없는 것이에요");
    const cost = opt.free ? 0 : this.customCost("place", kind);
    const why = this.landProblem(x, z, kind); if (why) return fail(why, cost);
    const key = CU.decorKey(x, z), had = this.decor.add.get(key);
    if (had) return fail(`이미 ${josa(CU.NAMES[had.k], "이", "가")} 있어요`, cost);
    if (this.decor.add.size >= CU.LIMITS.decor) return fail(`덤불·꽃은 섬에 ${CU.LIMITS.decor}개까지예요`, cost);
    if (cost > this.bank.vault) return fail(CU.customReason(cost, this.bank.vault), cost, true);
    const v = Math.max(0, Math.min(3, (opt.v ?? CU.variantAt(x, z, 4)) | 0));
    if (opt.dry) return { ok: true, dry: true, cost, x, z, k: kind, v };
    this.decor.add.set(key, { k: kind, v }); this.payCustom(cost);
    this.emit("decorChanged", { x, z, k: kind, v, off: this.decor.off.has(key) }); if (!opt.quiet) this.emit("custom", { op: "place", kind, cost, x, z });
    return { ok: true, cost, x, z, k: kind, v, inverse: this.undoOf({ op: "clearDecor", args: { x, z, k: kind }, refund: cost }, opt) };
  }
  /** 덤불·꽃 치우기: 놓은 것이 있으면 그것을, 없으면 그림이 씨앗으로 만든 소품을 숨길 칸(off)에 넣음(잔디·모래·바위·흙 땅). 성공: { ok, cost, x, z, was: { k, v } | "seed", inverse } */
  clearDecor(x, z, opt = {}) {
    const fail = (reason, cost = 0, short = false) => ({ ok: false, reason, cost, ...(short ? { short } : {}) });
    const key = CU.decorKey(x, z), had = this.decor.add.get(key), g = this.grid;
    const kind = had ? had.k : "bush", cost = opt.free ? 0 : this.customCost("remove", kind);
    if (!had) {
      const c = g.get(x, z);
      if (!c || g.isWater(x, z) || c.occupiedId || this.isPlot(x, z) || CU.pavedGround(c.groundType) || this.decor.off.has(key)) return fail("치울 게 없어요");
    }
    if (cost > this.bank.vault) return fail(CU.customReason(cost, this.bank.vault), cost, true);
    const was = had ? { ...had } : "seed";
    if (opt.dry) return { ok: true, dry: true, cost, x, z, was };
    if (had) this.decor.add.delete(key); else this.decor.off.add(key);
    this.payCustom(cost);
    this.emit("decorChanged", { x, z, k: null, v: 0, off: this.decor.off.has(key) }); if (!opt.quiet) this.emit("custom", { op: "remove", kind: had ? had.k : "decor", cost, x, z });
    const inv = had ? { op: "placeDecor", args: { x, z, k: had.k, v: had.v }, refund: cost } : { op: "unhideDecor", args: { x, z }, refund: cost };
    return { ok: true, cost, x, z, was, inverse: this.undoOf(inv, opt) };
  }
  /** 지형지물(cave · lighthouse · pier · breakwater) 모듈, 이 섬에 없으면 null. 지우는 API는 없음(옮기기만) */
  landmark(defId) { return CU.LANDMARKS.includes(defId) ? this.modules.find(m => m.defId === defId) || null : null; }
  /** 옮긴 뒤 차지 칸(고스트용, 아무것도 안 바꿈). 기준 칸 (ax, az) = 돌린 모양의 왼쪽 위 */
  landmarkCells(defId, ax, az, rot = 0) { const m = this.landmark(defId); return m ? CU.landmarkCellsOf(m, ax, az, rot) : null; }
  /** 이야기·화면용 "발치" 칸 { x, z }: 동굴은 입구 앞 걸을 수 있는 칸, 그 밖은 가장 가까운 걸을 수 있는 칸. 좌표를 박지 말고 이것으로 찾음 */
  landmarkFront(defId) {
    const m = this.landmark(defId); if (!m) return null;
    if (defId === "cave") { const f = CU.frontCells(m.cells, m.rot || 0).sort((p, q) => p[1] - q[1] || p[0] - q[0]); const ok = f.find(([x, z]) => this.grid.isWalkable(x, z)) || f[0]; if (ok) return { x: ok[0], z: ok[1] }; }
    const s = nearestWalkable(this.grid, m.cells[0][0], m.cells[0][1], 6); return s ? { x: s[0], z: s[1] } : null;
  }
  /** 지형지물을 cells·rot에 둘 수 없는 까닭, 되면 "" (자기 칸은 비어 있는 것으로 봄) */
  landmarkProblem(m, cells, rot, restore = false) {
    const g = this.grid, self = m.id, def = m.defId;
    if (!cells.every(([x, z]) => g.inBounds(x, z))) return "섬 밖이에요";
    const other = (x, z) => { const id = g.get(x, z).occupiedId; return id && id !== self; };
    if (def === "pier" || def === "breakwater") {
      for (const [x, z] of cells) {
        if (!g.isWater(x, z)) return def === "pier" ? "부두는 물 위에 놓아요" : "방파제는 바다에만 놓아요";
        if (other(x, z)) return "다른 것과 겹쳐요";
        const b = this.berthOwner(x, z); if (b) return `${BUILDINGS[b.defId].name} 앞 물이에요`;
        if (this.spots.some(s => s.x + s.dir[0] === x && s.z + s.dir[1] === z && !(def === "pier" && !s.dock && m.cells.some(([a, c]) => a === s.x && c === s.z)))) return "낚시 자리 앞 물이에요";   // 부두 위 자리는 부두와 같이 옮겨지므로 뺌
      }
      if (def === "pier") for (const [x, z] of CU.backCells(cells, rot)) {
        const c = g.get(x, z), occ = c && c.occupiedId && c.occupiedId !== self ? g.occupants.get(c.occupiedId) : null;
        if (!c || g.isWater(x, z) || (occ && !occ.walkable)) return "부두는 물가에서 바다 쪽으로 놓아요. 돌리기로 방향을 바꿔 봐요";
      }
      if (this.unitOn(cells.filter(([x, z]) => !m.cells.some(([a, b]) => a === x && b === z)))) return "갈매미가 있어요";
      return "";
    }
    for (const [x, z] of cells) { const why = this.landProblem(x, z, null, self); if (why) return why; }
    const e = g.get(cells[0][0], cells[0][1]).elevation;
    if (!restore && cells.some(([x, z]) => Math.abs(g.get(x, z).elevation - e) > 1e-6)) return "바닥이 평평하지 않아요";   // 되돌리기는 원래 자리(섬이 만든 등대 자리는 평평하지 않음)
    if (def === "cave") for (const [x, z] of CU.frontCells(cells, rot)) {
      const c = g.get(x, z); if (!c) return "동굴 입구 앞이 막혀 있어요. 돌리기로 방향을 바꿔 봐요";
      const h = c.occupiedId === self ? (g.isWater(x, z) ? null : c.elevation) : g.walkHeight(x, z);
      if (h === null || Math.abs(h - e) > MAX_STEP + 1e-6 || g.doorOwner(x, z)) return "동굴 입구 앞이 막혀 있어요. 돌리기로 방향을 바꿔 봐요";
    }
    if (def === "lighthouse") {
      const R = CU.LIGHTHOUSE_SEA, sea = cells.some(([x, z]) => { for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) if (g.inBounds(x + dx, z + dz) && g.isWater(x + dx, z + dz)) return true; return false; });
      if (!sea) return `등대는 물에서 ${R}칸 안쪽 바닷가에 세워요`;
    }
    if (this.unitOn(cells)) return "갈매미가 서 있어요";
    if (!restore && !this.keepsLinks(cells, m.cells)) return "길이 막혀요. 갈매미가 지나갈 틈을 남겨 주세요";   // 되돌리기는 원래 있던 자리(섬이 만든 동굴 뒤 비탈처럼 그 자리로만 이어지던 길도 원래대로)
    return "";
  }
  /** 지형지물 옮기기(섬에 하나씩, 지우기 없음). rot = 0~3(동굴 입구·부두가 바다로 뻗는 방향). 부두는 끝 낚시 자리를 같이 옮김, 동굴은 이름표(zones)를 입구 앞으로.
   *  성공: { ok, cost, module, from: { cells, rot }, inverse } */
  moveLandmark(defId, ax, az, rot = null, opt = {}) {
    const fail = (reason, cost = 0, short = false) => ({ ok: false, reason, cost, ...(short ? { short } : {}) });
    if (!CU.LANDMARKS.includes(defId)) return fail("옮길 수 없는 것이에요");
    const m = this.landmark(defId); if (!m) return fail("이 섬에는 없어요");
    rot = (((rot ?? m.rot ?? 0) | 0) % 4 + 4) % 4;
    const cells = opt.cells ? opt.cells.map(c => [c[0], c[1]]) : CU.landmarkCellsOf(m, ax, az, rot);
    const cost = opt.free ? 0 : this.customCost("move", defId);
    const same = cells.length === m.cells.length && cells.every((c, i) => c[0] === m.cells[i][0] && c[1] === m.cells[i][1]) && rot === (m.rot || 0);
    if (same) return fail("지금 자리와 같아요", cost);
    const why = this.landmarkProblem(m, cells, rot, !!opt.restore); if (why) return fail(why, cost);
    if (cost > this.bank.vault) return fail(CU.customReason(cost, this.bank.vault), cost, true);
    if (opt.dry) return { ok: true, dry: true, cost, cells, rot };
    const from = { cells: m.cells.map(c => [c[0], c[1]]), rot: m.rot || 0 }, def = MODULES[defId];
    const riders = defId === "pier" ? this.units.filter(u => !u.insideBuildingId && u.state !== UnitState.Held && from.cells.some(([x, z]) => x === Math.floor(u.x) && z === Math.floor(u.z))) : [];
    this.grid.release(m.id); m.cells = cells; m.rot = rot;
    this.grid.occupy(cells, m.id, { kind: "module", walkable: def.walkable, surface: def.surface ?? 0 });
    if (defId === "pier") {
      for (const s of this.spots) {                                                // 부두 위 낚시 자리(낚시터 자리 아님)는 같은 모양으로 따라감
        const i = s.dock ? -1 : from.cells.findIndex(([x, z]) => x === s.x && z === s.z); if (i < 0) continue;
        s.x = cells[i][0]; s.z = cells[i][1]; s.dir = CU.frontDir(rot);
        for (const u of this.units) if (u.focus === s) setIdle(u, this.rnd, this, 0.6);
      }
      const end = CU.frontCells(cells, rot), fz = this.zones.find(z => z.id === "fishing"), [dx, dz] = CU.frontDir(rot);
      if (fz && end.length) { fz.x = end.reduce((s, c) => s + c[0], 0) / end.length - dx; fz.z = end.reduce((s, c) => s + c[1], 0) / end.length - dz; }
      for (const u of riders) { if (this.grid.isWalkable(Math.floor(u.x), Math.floor(u.z))) continue; const s = nearestWalkable(this.grid, Math.floor(u.x), Math.floor(u.z)); if (s) { u.x = s[0] + 0.5; u.z = s[1] + 0.5; u.y = this.standHeight(u.x, u.z); } setIdle(u, this.rnd, this, 0.6); }
    }
    if (defId === "cave") { const z = this.zones.find(o => o.id === "cave"), at = CU.caveLabelAt(cells, rot); if (z && at) { z.x = at.x; z.z = at.z; } }
    if (defId === "cave" || defId === "lighthouse") this.dropDecor(cells);
    this.pruneSpots(); this.payCustom(cost);
    this.emit("moduleMoved", { module: m, from }); if (!opt.quiet) this.emit("custom", { op: "move", kind: defId, cost, x: cells[0][0], z: cells[0][1] });
    return { ok: true, cost, module: m, from, inverse: this.undoOf({ op: "moveLandmark", args: { defId, cells: from.cells, rot: from.rot, expect: cells.map(c => [c[0], c[1]]) }, refund: cost }, opt) };
  }
  /** 파기 검사(땅 → 물). opt.cur: 지금 높이 대신 볼 높이(높이 도구의 스르르 목표), e: 바뀔 높이 */
  checkDig(x, z, opt = {}, e = CU.POND_DEPTH) {
    const g = this.grid, cost = opt.free ? 0 : this.customCost("dig"), fail = (reason, short = false) => ({ ok: false, reason, cost, ...(short ? { short } : {}) });
    if (!g.inBounds(x, z)) return fail("섬 밖이에요");
    const c = g.get(x, z), cur = opt.cur ?? c.elevation; if (cur < SEA_LEVEL) return fail("이미 물이에요");
    if (c.occupiedId) return fail("건물·나무가 있는 칸은 팔 수 없어요");
    if (this.isPlot(x, z)) return fail("밭은 팔 수 없어요");
    if (g.doorOwner(x, z)) return fail("건물 문 앞은 팔 수 없어요");
    const cut = this.digLinkProblem(x, z, e); if (cut) return fail(cut);
    if (cost > this.bank.vault) return fail(CU.customReason(cost, this.bank.vault), true);
    return { ok: true, cost, x, z };
  }
  /** 메우기 검사(물 → 땅): 다리·부두가 없고, 선착장·낚시터 앞 물이 아니고, 얕은 물(FILL_MIN 이상, 플레이어가 판 칸은 깊어도 됨)이고, 4방향에 땅이 있어야 함 */
  checkFill(x, z, opt = {}) {
    const g = this.grid, cost = opt.free ? 0 : this.customCost("fill"), fail = (reason, short = false) => ({ ok: false, reason, cost, ...(short ? { short } : {}) });
    if (!g.inBounds(x, z)) return fail("섬 밖이에요");
    const c = g.get(x, z), cur = opt.cur ?? c.elevation; if (cur >= SEA_LEVEL) return fail("이미 땅이에요");
    if (c.occupiedId) return fail("다리·부두가 있는 칸은 메울 수 없어요");
    const b = this.berthOwner(x, z); if (b) return fail(`${BUILDINGS[b.defId].name} 앞 물이에요`);
    if (cur < CU.FILL_MIN - 1e-9 && !this.dug.has(CU.decorKey(x, z))) return fail("먼 바다는 메울 수 없어요");
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => g.inBounds(x + dx, z + dz) && !g.isWater(x + dx, z + dz))) return fail("땅에 붙은 물만 메울 수 있어요");
    if (cost > this.bank.vault) return fail(CU.customReason(cost, this.bank.vault), true);
    return { ok: true, cost, x, z };
  }
  /** 높이 도구(reshape)용: 땅↔물 경계를 넘으면 파기·메우기 검사를 거치고 값을 냄, 섬이 만든 먼 바다는 높이지 못함. 막히면 customRefused를 알리고 false */
  reshapeAllowed(x, z, cur, e) {
    const wasW = cur < SEA_LEVEL, willW = e < SEA_LEVEL;
    if (wasW && willW) {
      if (e > cur && cur < CU.FILL_MIN - 1e-9 && !this.dug.has(CU.decorKey(x, z))) { this.emit("customRefused", { op: "fill", reason: "먼 바다는 메울 수 없어요", cost: 0, x, z }); return false; }
      if (e < cur && cur >= CU.FILL_MIN - 1e-9 && e < CU.FILL_MIN - 1e-9) this.dug.add(CU.decorKey(x, z));   // 메울 수 있던 얕은 물을 플레이어가 깊게 팜 → 다시 높이거나 메울 수 있게(먼 바다로 잠기지 않게)
      return true;
    }
    if (wasW === willW) return true;
    const op = willW ? "dig" : "fill", r = willW ? this.checkDig(x, z, { cur }, e) : this.checkFill(x, z, { cur });
    if (!r.ok) { this.emit("customRefused", { op, reason: r.reason, cost: r.cost, x, z }); return false; }
    this.payCustom(r.cost); this.emit("custom", { op, kind: "reshape", cost: r.cost, x, z });
    return true;
  }
  /** 한 칸 파기: 높이를 POND_DEPTH(−0.6 m)로(물·모래 바닥). 선 갈매미는 가까운 땅으로(applyHeight). 성공: { ok, cost, x, z, cell: { x, z, e0, g0, e1 }, inverse } */
  digCell(x, z, opt = {}) {
    const r = this.checkDig(x, z, opt); if (!r.ok || opt.dry) return opt.dry && r.ok ? { ...r, dry: true } : r;
    const c = this.grid.get(x, z), cell = { x, z, e0: c.elevation, g0: c.groundType, e1: CU.POND_DEPTH };
    this.grid.setGround(x, z, "Sand"); this.applyHeight(x, z, CU.POND_DEPTH); this.payCustom(r.cost);
    if (!opt.quiet) this.emit("custom", { op: "dig", kind: "cell", cost: r.cost, x, z });
    return { ok: true, cost: r.cost, x, z, cell, inverse: this.undoOf({ op: "restoreCells", args: { cells: [cell] }, refund: r.cost }, opt) };
  }
  /** 한 칸 메우기: 높이를 FILL_HEIGHT(0 m, 모래)로. 바라보던 물이 땅이 된 낚시 자리는 지워짐. 성공은 digCell과 같은 모양 */
  fillCell(x, z, opt = {}) {
    const r = this.checkFill(x, z, opt); if (!r.ok || opt.dry) return opt.dry && r.ok ? { ...r, dry: true } : r;
    const c = this.grid.get(x, z), cell = { x, z, e0: c.elevation, g0: c.groundType, e1: CU.FILL_HEIGHT };
    this.applyHeight(x, z, CU.FILL_HEIGHT); this.payCustom(r.cost);
    if (!opt.quiet) this.emit("custom", { op: "fill", kind: "cell", cost: r.cost, x, z });
    return { ok: true, cost: r.cost, x, z, cell, inverse: this.undoOf({ op: "restoreCells", args: { cells: [cell] }, refund: r.cost }, opt) };
  }
  /** 여러 칸 파기·메우기(붓·길·네모): 못 하는 칸은 건너뛰고(skipped), 돈이 떨어지면 거기서 멈춤(앞의 칸은 됨). 되돌리기 하나로 묶음.
   *  { ok: 한 칸이라도 됐나, done 칸 수, cost, skipped: [{ x, z, reason }], cells, inverse, reason(아무것도 못 했을 때) } */
  digCells(cells, opt = {}) { return this.cellsOp("dig", cells, opt); }
  fillCells(cells, opt = {}) { return this.cellsOp("fill", cells, opt); }
  cellsOp(op, cells, opt) {
    const done = [], skipped = []; let cost = 0, stop = -1;
    for (let i = 0; i < cells.length; i++) {
      const [x, z] = cells[i];
      if (opt.dry) {                                                               // 미리보기: 칸마다 따로 보고 값은 쌓아서 금고와 비교
        const r = op === "dig" ? this.checkDig(x, z, { free: opt.free }) : this.checkFill(x, z, { free: opt.free });
        if (r.ok && cost + r.cost > this.bank.vault) { skipped.push({ x, z, reason: CU.customReason(cost + r.cost, this.bank.vault) }); stop = i; break; }
        if (r.ok || r.short) { if (!r.ok) { skipped.push({ x, z, reason: r.reason }); stop = i; break; } done.push({ x, z }); cost += r.cost; } else skipped.push({ x, z, reason: r.reason });
        continue;
      }
      const r = op === "dig" ? this.digCell(x, z, { free: opt.free, noUndo: true, quiet: true }) : this.fillCell(x, z, { free: opt.free, noUndo: true, quiet: true });
      if (r.ok) { done.push(r.cell); cost += r.cost; continue; }
      skipped.push({ x, z, reason: r.reason }); if (r.short) { stop = i; break; }
    }
    if (stop >= 0) for (let i = stop + 1; i < cells.length; i++) skipped.push({ x: cells[i][0], z: cells[i][1], reason: "금고가 모자라 멈췄어요" });
    const out = { ok: done.length > 0, done: done.length, cost, skipped, cells: done, reason: done.length ? "" : skipped[0]?.reason || "할 칸이 없어요" };
    if (opt.dry || !done.length) return { ...out, dry: !!opt.dry };
    this.emit("custom", { op, kind: "cells", cost, n: done.length, x: done[0].x, z: done[0].z });
    return { ...out, inverse: this.undoOf({ op: "restoreCells", args: { cells: done }, refund: cost }, opt) };
  }
  /** 높이 도구의 되돌리기·다시하기용(화면이 applyHeight를 바로 부르지 않게): 칸을 바닥 g·높이 e로. canReshape를 보고, 땅↔물 경계를 넘으면 파기·메우기 검사·값 */
  restoreCell(x, z, ground, e, opt = {}) {
    if (!this.canReshape(x, z)) return { ok: false, reason: "건물이나 나무, 밭, 문 앞은 바꿀 수 없어요", cost: 0 };
    const c = this.grid.get(x, z), wasW = c.elevation < SEA_LEVEL, willW = e < SEA_LEVEL; let cost = 0;
    if (wasW !== willW) { const r = willW ? this.checkDig(x, z, opt, e) : this.checkFill(x, z, opt); if (!r.ok) return r; cost = r.cost; }
    if (opt.dry) return { ok: true, dry: true, cost };
    this.applyHeight(x, z, e); if (ground && c.groundType !== ground && !willW) { this.grid.setGround(x, z, ground); this.emit("ground", { x, z }); }
    this.payCustom(cost); return { ok: true, cost };
  }
  /** 되돌리기: 꾸미기 결과의 inverse를 실행하고 낸 값을 돌려줌. 표가 살아 있고 대상이 그대로일 때만(한 번만). 성공: { ok, refund, … } */
  applyInverse(inv) {
    const changed = why => ({ ok: false, reason: `그사이 바뀌어서 되돌릴 수 없어요${why ? ` (${why})` : ""}`, cost: 0 });
    if (!inv || !this.undo.has(inv.token)) return { ok: false, reason: "이미 되돌렸거나 되돌릴 수 없어요", cost: 0 };
    const a = inv.args || {}, free = { free: true, noUndo: true, quiet: true, restore: true }; let r;
    switch (inv.op) {
      case "removeNature": {
        const m = this.modules.find(o => o.id === a.id), e = this.trees.concat(this.ores).find(t => t.id === a.id);
        r = !m ? changed("이미 없어요") : e && (!e.sapling || e.claimed) ? changed("다 자랐거나 갈매미가 쓰는 중") : this.removeNature(a.id, free); break;
      }
      case "placeNature": r = this.placeNature(a.kind, a.x, a.z, { ...free, id: a.id, rot: a.rot, variant: a.variant, grow: a.grow, by: a.by }); break;
      case "moveLandmark": {
        const m = this.landmark(a.defId), same = m && m.cells.length === a.expect.length && m.cells.every((c, i) => c[0] === a.expect[i][0] && c[1] === a.expect[i][1]);
        r = same ? this.moveLandmark(a.defId, 0, 0, a.rot, { ...free, cells: a.cells }) : changed(); break;
      }
      case "restoreCells": {
        const g = this.grid, bad = a.cells.find(c => Math.abs(g.get(c.x, c.z).elevation - c.e1) > 1e-6 || !this.canReshape(c.x, c.z));
        if (bad) { r = changed(); break; }
        for (const c of a.cells) { this.applyHeight(c.x, c.z, c.e0); if (g.get(c.x, c.z).groundType !== c.g0) { g.setGround(c.x, c.z, c.g0); this.emit("ground", { x: c.x, z: c.z }); } }
        r = { ok: true, cells: a.cells }; break;
      }
      case "clearDecor": r = this.decor.add.get(CU.decorKey(a.x, a.z))?.k === a.k ? this.clearDecor(a.x, a.z, free) : changed(); break;
      case "placeDecor": r = this.placeDecor(a.k, a.x, a.z, { ...free, v: a.v }); break;
      case "unhideDecor": {
        const key = CU.decorKey(a.x, a.z); if (!this.decor.off.has(key)) { r = changed(); break; }
        this.decor.off.delete(key); this.emit("decorChanged", { x: a.x, z: a.z, k: this.decor.add.get(key)?.k ?? null, v: this.decor.add.get(key)?.v ?? 0, off: false }); r = { ok: true }; break;
      }
      default: r = { ok: false, reason: "모르는 되돌리기예요" };
    }
    if (!r.ok) return r.reason?.startsWith("그사이") || r.reason === "모르는 되돌리기예요" ? r : changed(r.reason);
    this.undo.delete(inv.token); const refund = Math.max(0, inv.refund || 0); this.refundCustom(refund);
    this.emit("custom", { op: "undo", kind: inv.op, cost: 0, refund, x: a.x ?? a.cells?.[0]?.x ?? a.cells?.[0]?.[0], z: a.z ?? a.cells?.[0]?.z ?? a.cells?.[0]?.[1] });
    return { ...r, refund, inverse: null };
  }

  // ---- 건물(지시서 4-1). 놓으면 공사장이 되고, 갈매미가 나무 1·돌 1을 들고 와서 망치질 3번씩 해서 완공한다.
  /** 놓을 수 있나 → 통과하면 { ...r, bonus }. 값 없는 건설: 금고는 놓기를 막지 않고, 예전 설계비만큼(bonus)을 짓는 갈매미 웃돈 품삯으로 줌. opt.free: 갈매미가 스스로 주문한 공사(웃돈 없음) */
  check(defId, ax, az, rot, opt = {}) {
    const def = BUILDINGS[defId], r = checkPlacement(this.grid, def, ax, az, rot, this.units);
    if (def.retired) return { ...r, ok: false, reason: `${def.name}은 이제 따로 짓지 않고 건물 문 옆에 달려요` };   // 예전 건물(저장에 있던 것만 남음, catalog.js lantern2)
    if (def.upgradeFrom) return { ...r, ok: false, reason: `${def.name}은 다 지은 ${BUILDINGS[def.upgradeFrom].name}을 업그레이드해서 지어요` };   // 업그레이드로만 생기는 건물(startUpgrade)
    if (!r.ok) return r;
    if (r.cells.some(([x, z]) => this.isPlot(x, z))) return { ...r, ok: false, reason: "밭에는 지을 수 없어요" };
    if (def.fixed) return { ...r, ok: false, reason: `${def.name}은 하나뿐이에요` };
    if (def.winterOnly && this.season !== "winter") return { ...r, ok: false, reason: `${def.name}은 겨울에만 만들 수 있어요` };
    if (rankNeed(def) > this.rank) return { ...r, ok: false, reason: `${FA.starNeedText(rankNeed(def))} 되면 지을 수 있어요` };
    const job = def.builtBy || "builder", word = { builder: "건축", carpenter: "목수" }[job] || job;
    if (!this.units.some(u => u.job === job)) return { ...r, ok: false, reason: `${word} 갈매미가 있어야 지을 수 있어요. 📞 전화에서 🥚 새 갈매미를 불러요` };
    if (!this.builderFor(def)) return { ...r, ok: false, reason: `${RARITY[["", "common", "rare", "epic", "legend"][def.tier]].name} 이상 건축가가 있어야 지을 수 있어요` };
    if (opt.order && (opt.order.u?.coins || 0) < opt.order.cost) return { ...r, ok: false, reason: `주문한 갈매미 돈이 모자라요 (🪙${opt.order.cost})` };
    return { ...r, bonus: opt.free ? 0 : this.bonusFor(defId) };
  }
  /** 건물 놓기. hits를 넘기면(불러오기·섬 만들기·시험 받침) 검사·웃돈 없이. 플레이어가 놓으면 웃돈 품삯을 b.bonus에 적음(금고에서는 아직 안 나감) */
  placeBuilding(defId, ax, az, rot, id = null, hits = null, opt = {}) {
    const def = opt.small && BUILDINGS[defId]?.fountainFx ? smallDef(BUILDINGS[defId]) : BUILDINGS[defId], r = hits !== null ? checkPlacement(this.grid, def, ax, az, rot, this.units) : this.check(defId, ax, az, rot, opt);   // opt.small: 불러오기만 — 2×2로 남은 예전 분수(fountainSize.js)
    if (!r.ok) return { ok: false, reason: r.reason };
    const b = createBuildingData(id || `b${this.nextId++}`, def, ax, az, rot, r.cells, r.door);
    if (def.small) b.small = true;
    b.elevation = r.elevation; b.need = 3 * (def.work ?? def.footprint.w * def.footprint.d); b.hits = hits ?? (this.instantBuild ? b.need : 0); b.busy = null;
    b.ramp = r.ramp; if (b.ramp) b.hits = Math.min(b.hits, b.need);
    b.bonus = hits === null ? r.bonus || 0 : 0; b.bonusPaid = 0;
    b.order = null; if (hits === null && opt.order && this.economy) this.openOrder(b, opt.order.u, opt.order.cost);   // 갈매미 주문 공사: 품삯·자재값을 맡김
    if (hits === null && !opt.order) { b.undoable = true; b.placedDay = newsDay(this.time); b.lowWas = this.bank.low || 0; }   // 플레이어가 놓은 공사장: 아직 아무것도 안 썼으면 ↶로 무를 수 있음(undoBuild · 저장 안 함)
    this.grid.occupy(b.cells, b.id, { kind: "building", walkable: (!!b.ramp && this.isDone(b)) || !!def.field || (!!def.bridge && this.isDone(b)), surface: r.elevation, ramp: b.ramp });   // 밭은 처음부터 걸어 다님   // 길찾기 장애물로 반영(grid.version 증가). 계단은 다 지으면 걸을 수 있음
    if (!def.bridge) this.grid.reserveDoor(b.door.x, b.door.z, b.id);            // 다리는 문이 없음(줄로 이어 놓음)
    if (b.ramp) this.grid.reserveDoor(b.ramp.bx, b.ramp.bz, b.id);              // 계단 위쪽 칸도 비워 둠(다른 건물·높이 바꾸기 못 함)
    this.buildings.set(b.id, b); this.powerRev++; this.emit("buildingAdded", b); if (hits === null) this.notice(b.door.x + 0.5, b.door.z + 0.5, "site");
    this.dropDecor(b.cells);                                                     // 지은 칸의 놓은 덤불·꽃은 지움(돈은 안 돌려줌)
    if (hits === null) { const was = b.undoable ? b.cells.map(([x, z]) => this.grid.get(x, z)?.groundType) : null;   // 둘레가 거의 한 가지 길이면 건물 밑 잔디도 그 바닥으로(groundMatch.js, 불러오기는 아님)
      if (matchGround(this, b) && was) b.matched = b.cells.filter(([x, z], i) => this.grid.get(x, z)?.groundType !== was[i]).map(([x, z]) => [x, z, this.grid.get(x, z).groundType, was[b.cells.findIndex(c => c[0] === x && c[1] === z)]]); }   // ↶ 짓기 되돌리기는 맞춘 바닥도 잔디로 되돌림(철거는 그대로 둠)
    if (this.isDone(b)) { this.completed(b); if (hits === null) this.builtNow(b); if (b.order) this.settleOrder(b); }   // ⚡ 바로 완공도 다 지은 것(불러오기·시험 받침은 hits를 넘김 → 아님)
    return { ok: true, building: b };
  }
  /** 짓기 되돌리기(편의성 점검 8번, 규칙은 buildUndo.js): 방금 놓고 아직 망치질·재료 쓰기 전인 공사장을 없앰. 값 없는 건설이라 금고에서 나간 돈이 없어 돌려줄 것도 없음(refund 0) */
  undoBuild(id) {
    const b = this.buildings.get(id), why = undoBlock(b, !!b && this.isDone(b)); if (why) return { ok: false, reason: why, refund: 0 };
    this.removeBuilding(id);
    for (const [x, z, t, was] of b.matched || []) if (this.grid.get(x, z)?.groundType === t && this.grid.setGround(x, z, was)) this.emit("ground", { x, z });   // 자동 맞춤(matchGround)으로 바뀐 칸: 그 뒤 손으로 다시 칠하지 않았으면 놓기 전 바닥으로
    b.matched = null;
    this.emit("buildUndo", { b, refund: 0 });
    return { ok: true, reason: "", refund: 0, building: b };
  }
  // ---- 건물 옮기기(relocate.js): 돈 안 듦, id·주인·실내·공사·전기 범위가 따라감, ↶로 제자리
  moveBlock(b) { return RL.moveBlock(this, b); }
  moveBuilding(id, ax, az, rot, opt = {}) { return RL.moveBuilding(this, id, ax, az, rot, opt); }
  undoMove(rec) { return RL.undoMove(this, rec); }
  isDone(b) { return b.hits >= b.need; }
  /** 저장할 은행 창고: 짓는 갈매미가 공사 재료로 꺼내 들고 있는 짐(u.load, 저장 안 함)을 창고에 되돌려 셈 */
  resWithLoads() { const r = { ...this.res }; for (const u of this.units) for (const [k, n] of Object.entries(u.load || {})) r[k] = (r[k] || 0) + n; return r; }
  hammer(b, u) {
    if (this.isDone(b)) return;
    b.hits = Math.min(b.need, b.hits + (u ? J.hammerPower(u) : 1));       // 건축가는 한 번에 배율만큼
    b.lastBuilder = u ? u.unitId : null; this.noteGrowth(u, "craft", 1); if (u) (b.crew ||= new Set()).add(u.unitId);   // 망치질은 직업 일이어도 ×0.4 하지 않음(짓는 일이 곧 손재주 · 목수로 갈 길)
    if (this.isDone(b) && b.crew) { for (const id of b.crew) this.noteGrowth(this.units.find(o => o.unitId === id), "craft", 2); b.crew = null; }   // 다 지으면 거든 갈매미 모두 +2
    this.emit("buildingProgress", b);
    if (this.isDone(b)) { this.completed(b); this.emit("buildingDone", b); this.builtNow(b); if (!u && b.order) this.settleOrder(b); if (u) emote(u, b.ramp ? "계단 완성!" : "🏠!"); this.notice(b.door.x + 0.5, b.door.z + 0.5, "building", u); }
  }
  finishAll() { for (const b of this.buildings.values()) if (!this.isDone(b)) { b.hits = b.need; this.completed(b); this.emit("buildingDone", b); this.builtNow(b); if (b.order) this.settleOrder(b); } }
  /** 공사가 끝나 다 지어졌을 때(망치질·finishAll·⚡ 바로 완공. 불러오기는 아님): 수족관이면 갈매미들이 아껴 둔 물고기를 기증 */
  builtNow(b) { if (b.defId === "aquarium") this.donateStashes(); if (b.upFrom) { const from = b.upFrom; b.upFrom = null; this.emit("upgraded", { b, from }); } }

  // ---- 건물 업그레이드(일반병원 → 종합병원 등. def.upgradeTo / upgradeFrom으로 일반화)
  //  다 지은 건물을 그 자리에서 더 큰 건물의 공사장으로 바꿈: 문 칸·방향은 그대로, 칸은 옆·뒤로 넓힘(넓힐 칸이 막혀 있으면 안 됨).
  //  설계비(새 건물 설계비, 물가 배수)는 금고에서 · 재료·품삯은 보통 공사처럼(재료를 다 모은 뒤 지음). 공사 중에는 그 건물 기능이 멈추고 안에 있던 갈매미는 나옴.
  //  당번 의사(doctor)는 이어받음. 공사 중 철거하면 보통 공사처럼 설계비를 돌려줌(예전 건물은 돌아오지 않음).
  /** 업그레이드해서 놓일 자리: 같은 방향, 문 칸이 같고 예전 칸을 모두 덮는 앵커. 없으면 null */
  upgradeSpot(b, to = BUILDINGS[BUILDINGS[b.defId]?.upgradeTo]) {
    if (!to) return null; const own = new Set(b.cells.map(([x, z]) => `${x},${z}`)), R = Math.max(to.footprint.w, to.footprint.d);
    for (let az = b.z - R; az <= b.z + R; az++) for (let ax = b.x - R; ax <= b.x + R; ax++) {
      const fp = footprint(to, ax, az, b.rot);
      if (fp.door.x === b.door.x && fp.door.z === b.door.z && b.cells.every(([x, z]) => fp.cells.some(([cx, cz]) => cx === x && cz === z))) return { ax, az, cells: fp.cells, door: fp.door, extra: fp.cells.filter(([x, z]) => !own.has(`${x},${z}`)) };
    }
    return null;
  }
  /** 넓힐 칸 하나를 무엇이 막나(없으면 ""). 무엇이 막는지 이름으로 */
  upgradeBlock(b, x, z, e) {
    const g = this.grid, c = g.get(x, z); if (!c) return "섬 밖이에요";
    if (g.isWater(x, z)) return "옆 칸이 바다예요";
    if (c.occupiedId) { const o = this.buildings.get(c.occupiedId), m = o ? null : this.modules.find(q => q.id === c.occupiedId);
      return `옆 칸에 ${o ? josa(BUILDINGS[o.defId].name, "이", "가") : m ? josa(MODULES[m.defId]?.name || "지형지물", "이", "가") : "무언가가"} 있어요`; }
    const door = g.doorOwner(x, z); if (door && door !== b.id) { const o = this.buildings.get(door); return `옆 칸이 ${o ? BUILDINGS[o.defId].name : "다른 건물"}의 문 앞이에요`; }
    if (this.isPlot(x, z)) return "옆 칸이 밭이에요";
    if (Math.abs(c.elevation - e) > 1e-6) return "옆 칸 바닥 높이가 달라요";
    if (this.units.some(u => !u.insideBuildingId && Math.floor(u.x) === x && Math.floor(u.z) === z)) return "옆 칸에 갈매미가 서 있어요";
    return "";
  }
  /** 업그레이드할 수 있나: { ok, reason, to, bonus, spot }. 업그레이드도 같은 공사(공사장을 짓는 갈매미가 품삯을 받음)라 값 없이, 웃돈 품삯으로. 화면 단추(ui/upgradeView.js)와 startUpgrade가 같은 판정을 씀 */
  upgradeCheck(b) {
    const def = b && BUILDINGS[b.defId], to = def && BUILDINGS[def.upgradeTo];
    const fail = (reason, extra = {}) => ({ ok: false, reason, to: to || null, bonus: to ? this.bonusFor(to.id) : 0, spot: extra.spot || null });
    if (!to) return fail("업그레이드할 수 없는 건물이에요");
    if (!this.isDone(b)) return fail(`${def.name}을 다 지은 뒤에 업그레이드할 수 있어요`);
    if (rankNeed(to) > this.rank) return fail(`${FA.starNeedText(rankNeed(to))} 되면 업그레이드할 수 있어요`);
    const job = to.builtBy || "builder", word = { builder: "건축", carpenter: "목수" }[job] || job;
    if (!this.units.some(u => u.job === job) || !this.builderFor(to)) return fail(`${word} 갈매미가 있어야 지을 수 있어요. 📞 전화에서 🥚 새 갈매미를 불러요`);
    const spot = this.upgradeSpot(b, to); if (!spot) return fail(`${to.name}이 들어갈 자리를 못 찾았어요`);
    for (const [x, z] of spot.extra) { const why = this.upgradeBlock(b, x, z, b.elevation ?? 0); if (why) return fail(`${why}. ${to.name}은 ${to.footprint.w}×${to.footprint.d}칸이라 옆과 뒤로 넓혀요`, { spot }); }
    return { ok: true, reason: "", to, bonus: this.bonusFor(to.id), spot };
  }
  /** 업그레이드 시작: 웃돈 품삯을 적고, 예전 건물 자리(같은 id)에 새 건물 공사장을 놓음. { ok, reason, building } */
  startUpgrade(id) {
    const old = this.buildings.get(id), r = this.upgradeCheck(old); if (!r.ok) return { ok: false, reason: r.reason };
    const from = old.defId, keep = { doctor: old.doctor || null };
    for (const u of this.units) if (u.state === UnitState.GoToBuilding && u.targetBuildingId === id) setIdle(u, this.rnd, this);   // 가던 환자·의사는 그만(공사장에 들어가지 않게)
    this.removeBuilding(id);                                                        // 안에 있던 갈매미는 문 앞으로
    const put = this.placeBuilding(r.to.id, r.spot.ax, r.spot.az, old.rot, id, this.instantBuild ? 1e9 : 0);
    if (!put.ok) {                                                                  // 거의 없음(같은 판정을 앞에서 함): 예전 건물을 그대로 되돌림
      const back = this.placeBuilding(from, old.x, old.z, old.rot, id, 1e9); if (back.ok) Object.assign(back.building, { interior: old.interior, doctor: keep.doctor });
      return { ok: false, reason: put.reason };
    }
    const b = put.building; b.hits = Math.min(b.hits, b.need); b.doctor = keep.doctor; b.upFrom = from; b.bonus = r.bonus; b.bonusPaid = 0;
    this.notice(b.door.x + 0.5, b.door.z + 0.5, "site");
    this.emit("upgradeStart", { b, from, bonus: b.bonus });
    if (this.isDone(b)) this.builtNow(b);                                           // ⚡ 바로 완공
    return { ok: true, reason: "", building: b };
  }
  /** 다 지었을 때: 계단·낚시터는 걸을 수 있게, 밭은 칸마다 밭(심고 거둠), 낚시터는 낚시 자리 */
  completed(b) {
    const def = BUILDINGS[b.defId]; this.powerRev++;                                // 풍차가 다 지어지면 전기 범위를 다시 셈(power.js)
    if (def.house && !b.interior.furnished) { b.interior.furnished = true; for (const id of ["chair", "table"]) F.autoPlace(this, b, id); }   // 새 집엔 의자·테이블이 기본으로
    this.openStairs(b);
    if (def.field) for (const [x, z] of b.cells) if (!this.isPlot(x, z)) {
      this.grid.setGround(x, z, "Dirt"); const p = { x, z, stage: "empty", t: 0, grow: 40, claimed: null, field: b.id, moisture: FM.MOIST_START }; this.plots.push(p); this.emit("plotAdded", p);
    }
    if (def.bridge || def.pier) { const o = this.grid.occupants.get(b.id); if (o && !o.walkable) { o.walkable = true; this.grid.version++; } }
    if (def.dock) {
      const o = this.grid.occupants.get(b.id); if (o && !o.walkable) { o.walkable = true; this.grid.version++; }
      const [x, z] = b.cells[0], had = this.spots.find(s => s.x === x && s.z === z);
      if (had) had.dock = b.id;                                                    // 불러온 예전 저장(낚시 자리에 dock 표시가 빠짐)도 철거하면 같이 지워지게
      else this.spots.push({ x, z, dir: [x - b.door.x, z - b.door.z], claimed: null, dock: b.id });
    }
  }
  /** 다 지은 계단을 걸을 수 있게(길찾기 다시) */
  openStairs(b) { const o = b.ramp && this.grid.occupants.get(b.id); if (o && !o.walkable) { o.walkable = true; this.grid.version++; } }
  isHouse(b) { const d = BUILDINGS[b.defId]; return this.economy ? !!d.house : !d.stairs && !d.field && !d.dock && !d.deco; }   // 들어가 쉬는 건물(경제가 있으면 집만)
  /** 이 갈매미가 이 건물에 들어갈 수 있나: 전용 집(forUnit)은 그 갈매미만, 전용 집이 있는 갈매미(자이언트)는 그 집에만 */
  /** 🕘 지금 문을 열었나(world/hours.js 영업시간 · 시각을 모르면 늘) */
  isOpen(b) { return HR.openAt(b.defId, this.hour); }
  /** 🕘 닫혔어도 들어가도 되나: 몸 녹이기·아파서 쉬기·잠자리(how = goFor 또는 insideAct) */
  mayEnter(b, how) { return this.isOpen(b) || HR.AFTER_HOURS_OK.has(how); }
  canEnter(u, b) {
    if ((b.defId === "cafe" || b.defId === "aquarium" || BUILDINGS[b.defId].visit) && this.isDone(b)) return this.isOpen(b);   // 🕘 영업시간 안에만(hours.js)   // 카페·수족관·들르는 곳(visit: 베이커리·도서관·목욕탕·야외공연장·박물관)은 누구나
    if (BUILDINGS[b.defId].clinic) return this.isDone(b) && (!!u.sick || b.doctor === u.unitId);   // 의원: 아픈 갈매미와 당번 의사만
    if (!this.isHouse(b) || !this.isDone(b)) return false;
    if (this.economy) return HM.livesIn(b, u) && this.canFit(u, b);               // 경제가 있으면 사는 집만(산 주인 + 같이 사는 갈매미, homes.js) · 몸에 맞아야(변신한 자이언트는 작은 집에 못 들어감)
    return this.canFit(u, b);
  }
  removeBuilding(id) {
    const b = this.buildings.get(id); if (!b) return false;
    if (b.order) this.settleOrder(b);                                              // 갈매미 주문 공사를 철거: 남은 맡긴 돈을 주문한 갈매미에게
    for (const u of this.units) if (u.insideBuildingId === id) exitBuilding(u, this, this.rnd);   // 안에 있던 갈매미는 문 앞으로
    for (const u of this.units) { if (u.focus === b) setIdle(u, this.rnd, this); if (u.committed === id) uncommit(u, this); }   // 짓던 갈매미는 그만(은행에서 꺼내 온 짐은 창고로)
    this.grid.release(id); this.buildings.delete(id); this.powerRev++; this.emit("buildingRemoved", b);
    for (const p of this.plots.filter(p => p.field === id)) { this.plots.splice(this.plots.indexOf(p), 1); this.emit("plotRemoved", p); }
    this.spots = this.spots.filter(s => s.dock !== id);
    for (const u of this.units) if (u.home === id) { u.home = null; if (u.loan) { this.bank.forgiven += u.loan.left; u.loan = null; } }   // 플레이어가 부순 집의 남은 빚은 없애 줌
    return true;
  }
  /** 사는 갈매미 정리(불러온 뒤): 마을에 없거나 그 집을 집으로 두지 않은 같이 사는 갈매미는 빼고, 자리보다 많으면 뒤에서부터 집 없음,
   *  주인이 마을에 없으면 같이 사는 갈매미가 주인이 됨(homes.js). 같이 살 수 없는 집(1자리)의 mates는 비움 */
  tidyResidents() {
    const byId = id => this.units.find(u => u.unitId === id);
    for (const b of this.buildings.values()) {
      if (!BUILDINGS[b.defId]?.house) { b.mates = []; continue; }
      let mates = HM.matesFromSave(b.mates).filter((id, i, a) => a.indexOf(id) === i && id !== b.owner && byId(id)?.home === b.id);
      if (b.owner != null && !byId(b.owner) && mates.length) { b.owner = mates.shift(); }
      const keep = Math.max(0, HM.homeCap(b) - (b.owner != null ? 1 : 0));
      for (const id of mates.slice(keep)) { const u = byId(id); if (u) u.home = null; }
      b.mates = mates.slice(0, keep);
    }
  }
  buildingAt(x, z) { const c = this.grid.get(x, z); return c && c.occupiedId ? this.buildings.get(c.occupiedId) || null : null; }

  // ---- 갈매미 들어 옮기기(드래그). 건물 안에 있는 갈매미는 보이지 않으므로 들 수 없다.
  pickUpUnit(u) {
    if (!u || u.insideBuildingId || u.state === UnitState.Held || u.sailing || u.state === UnitState.Faint) return false;   // 배 타는 중엔 못 집음 · 쓰러진 갈매미도(곧 병원으로 실려 가거나 그 자리에서 잠)
    uncommit(u, this); setIdle(u, this.rnd, this);                          // 하던 일(찜한 나무·낚시 자리·맡은 공사)을 내려놓음
    u.heldFrom = { x: u.x, z: u.z, y: u.y }; u.state = UnitState.Held; emote(u, BOND_STAGES[bondStage(u.bond)].held);   // 친해질수록 덜 놀람
    return true;
  }
  /** 내려놓기. 완공된 건물이면 들어가고, 걸을 수 있는 칸이면 거기 서고(나무·광석·공사장 칸이면 바로 옆 땅에),
   *  가까이 있는 것(나무·광석·낚시 자리·공사장·밭·씨앗·친구)과 바로 상호작용한다. 바다 등은 원래 자리로 돌아간다.
   *  돌려주는 값: { ok, building?, act?: { kind, label } } 또는 { ok: false, reason } */
  /** 들어서 내려놓기. 내려놓은 자리가 그 갈매미 자란 방식에 들어감(dropGrowth: 바다·밭·공사장·카페·시장·친구 곁, 60초에 한 번) */
  dropUnit(u, x, z, at = null) {
    const r = this.dropUnitAt(u, x, z, at);
    if (r.ok && u) { if (r.building?.defId === "cafe") { if (!u.evo && u.disp && (this.time - (u.dropAt ?? -1e9)) >= 60 && this.noteGrowth(u, "warm", DROP_GROWTH, "player")) u.dropAt = this.time; } else if (!r.building) { const g = this.dropGrowth(u); if (g) r.grow = g; } }
    return r;
  }
  dropUnitAt(u, x, z, at = null) {                                           // at: 마우스가 가리킨 정확한 점(그 칸 안이면 거기에)
    if (!u || u.state !== UnitState.Held) return { ok: false, reason: "" };
    const b = this.grid.inBounds(x, z) ? this.buildingAt(x, z) : null, back = u.heldFrom; u.heldFrom = null;
    if (b && b.ramp && this.isDone(b) && this.grid.inBounds(x, z)) { u.x = x + 0.5; u.z = z + 0.5; u.y = this.standHeight(u.x, u.z); setIdle(u, this.rnd, this); return { ok: true }; }   // 다 지은 계단 위
    if (b && this.isDone(b) && !this.canEnter(u, b)) { u.x = back.x; u.z = back.z; u.y = back.y; setIdle(u, this.rnd, this);
      const only = BUILDINGS[b.defId].forUnit; return { ok: false, reason: only ? `${only} 전용 집이에요` : !this.isOpen(b) ? `지금은 문을 닫았어요(${HR.hoursLine(b.defId).replace("🕘 ", "")})` : BUILDINGS[b.defId].clinic ? "병원에는 아픈 갈매미와 당번 의사만 들어가요" : `${u.name}에게는 너무 작아요. 전용 집이 따로 있어요` }; }
    if (b && this.isDone(b)) { u.x = b.door.x + 0.5; u.z = b.door.z + 0.5; u.y = this.grid.walkHeight(b.door.x, b.door.z) ?? 0; enterBuilding(u, b, this.rnd, this); return { ok: true, building: b }; }
    let spot = null;
    if (b) spot = this.grid.isWalkable(b.door.x, b.door.z) ? [b.door.x, b.door.z] : null;                 // 공사장: 문 앞에
    else if (this.grid.inBounds(x, z) && !this.grid.isWater(x, z)) { const s = nearestWalkable(this.grid, x, z, 2); if (s && Math.hypot(s[0] - x, s[1] - z) <= 2.5) spot = s; }   // 나무·광석 칸이면 바로 옆 땅
    if (spot) {
      const exact = at && spot[0] === x && spot[1] === z && !b;
      u.x = exact ? clampIn(at.x, x + 0.15, x + 0.85) : spot[0] + 0.5; u.z = exact ? clampIn(at.z, z + 0.15, z + 0.85) : spot[1] + 0.5; u.y = this.standHeight(u.x, u.z); setIdle(u, this.rnd, this);
      const act = interactNear(u, this, this.rnd, 2.6, b);
      if (!act) { emote(u, "휴…"); this.notice(u.x, u.z, "drop", u); return { ok: true }; }
      if (WORK_DROP.has(act.kind) && u.needs && u.needs.energy <= CH.SLEEP_BELOW) { u.pushT = CH.PUSH_SECS; u.grindSaid = true; emote(u, "😫 졸린데…", 2.2); return { ok: true, act, pushed: true }; }   // 😫 지친(잠 문턱 아래) 갈매미에게 일을 시킴: PUSH_SECS초 동안 잠 문턱을 무시하고 일함(쓰러지면 병원)
      return { ok: true, act };
    }
    if (this.grid.inBounds(x, z) && this.grid.isWater(x, z)) {                                          // 물가(땅에서 2칸 안) 물에 놓으면 헤엄
      const land = nearestWalkable(this.grid, x, z, 2);
      if (land && Math.hypot(land[0] - x, land[1] - z) <= 2.5) { u.x = at ? clampIn(at.x, x + 0.15, x + 0.85) : x + 0.5; u.z = at ? clampIn(at.z, z + 0.15, z + 0.85) : z + 0.5; startSwimHere(u, this, this.rnd, land[0], land[1]); return { ok: true, act: { kind: "swim", label: "헤엄쳐요" } }; }
    }
    u.x = back.x; u.z = back.z; u.y = back.y; setIdle(u, this.rnd, this);
    return { ok: false, reason: b ? "공사장 문 앞이 막혀 있어요" : this.grid.isWater(x, z) ? "바다에는 내려놓을 수 없어요" : "거기에는 내려놓을 수 없어요" };
  }

  /** 🛋️ 방 화면 가구 카드의 「쓰게 하기」(unitBrain furniUse). { ok, say, u? } */
  useFurniture(b, o) { return furniUse(this, b, o, this.rnd); }
  update(dt) {
    this.time += dt;
    if (this.shaping.size) this.stepShaping(dt);
    this.stepCustom(dt);
    this.stepWeather(dt); this.stepSnow(dt); this.stepSky(dt); this.stepSparkles(dt); this.stepStory(dt); this.stepMeet(dt);
    const grow = this.fx.grow;                                                   // 계절·비에 따라 밭이 빨리/늦게 자람 × 촉촉함(마른 밭은 1/4 빠르기까지 느려짐, farming.js)
    for (const p of this.plots) { FM.stepMoisture(p, dt, this.season, this.weather.kind); if (p.stage === "growing" && (p.t -= dt * grow * FM.waterFactor(p.moisture) * (p.bug ? FH.BUG_SLOW : 1)) <= 0) { p.stage = "ripe"; delete p.bug; this.emit("plot", p); } }   // 🐛 p.bug는 가꾸는 중인 플레이어 칸에만(farmHand.js)
    if (this.farmHand) this.stepFarmBugs();
    if ((this.priceClock += dt) >= 5) { this.priceClock = 0; this.matFix(); this.updatePrices(); this.payDueLoans(); }
    if ((this.histClock += dt) >= 20) { this.histClock = 0; this.priceHist.push({ t: Math.round(this.time), ...this.prices }); if (this.priceHist.length > 48) this.priceHist.shift(); }
    this.stepWishes(dt); this.stepFestival(dt); this.stepBank(); this.stepParcel(); this.stepNb(); this.stepShip(); this.stepLodging(); this.stepCafes(dt); this.stepCounters(dt); this.stepDuty(dt); if (this.shift) this.stepShift(dt); if (this.farmHand && !this.canFarm(this.buildings.get(this.farmHand.bId))) this.farmEnd("gone");
    (this.crowd ||= new Crowd()).rebuild(this);                                   // 🐦 비켜 가기(units/crowd.js): 보이는 몸을 칸마다 담음 — 손님·갈매미 걸음이 둘레만 봄
    this.stepBoats(dt); this.stepGuests(dt); this.stepLeavers(dt);
    if ((this.rankClock += dt) >= 2) { this.rankClock = 0; this.updateRoads(); if (this.guests.length) GU.assignBeds(this); this.stepRank(); }
    for (let i = this.timers.length - 1; i >= 0; i--) if ((this.timers[i].t -= dt) <= 0) { const f = this.timers[i].fn; this.timers.splice(i, 1); f(); }
    this.air = this.airNow();
    for (const u of this.units) { if (u.evoFx) { this.stepEvoFx(u, dt); this.crowd.move(u); continue; } updateUnit(u, dt, this, this.rnd); this.crowd.move(u); }   // 변신 연출 중(약 2.2초)엔 제자리에서 빙글
    this.stepHealth(dt); this.stepEvolve(dt); this.stepFade(); this.stepLeaving(dt);
    agentStep(this, dt);                                                          // 🧠 주민 에이전트: 0.5초마다 생각 줄 · 사교 거점 소문 · 여론(agents/agentDirector.js)
    this.separate();
  }
  // 겹친 갈매미를 살짝 밀어냄. 밀린 자리가 걸을 수 없는 칸이면 밀지 않는다.
  // 걷는 중인 갈매미는 밀지 않음(걸음은 units/crowd.js가 비켜 감) → 좁은 곳에서 서로 밀다가 제자리에서 떠는 일이 없음.
  // 둘레만 봄(칸 묶음 world.crowd): 예전엔 모든 둘을 다 견줌(갈매미 40마리면 걸음마다 780번)
  separate() {
    const anchored = u => !!this.meet?.ids?.includes(u.unitId) || (!!this.gather && u.gathered === this.gather.id);
    const C = this.crowd, still = u => !u.insideBuildingId && !u.swimming && u.state !== UnitState.Held && !u.sailing && !(u.path && u.pathIndex < u.path.length);
    for (const A of this.units) {
      if (!still(A)) continue;
      C.near(A.x, A.z, B => {
        if (B === A || B.gid != null || !still(B) || String(B.unitId) <= String(A.unitId)) return;   // 둘마다 한 번(번호 순)
        let dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz);
        const ra = bodyR(A), rb = bodyR(B), min = ra + rb;
        if (d >= min || Math.abs((A.y ?? 0) - (B.y ?? 0)) > CROWD.LEVEL) return;
        if (d < 1e-5) { const a = (String(A.unitId).length * 7 + String(B.unitId).length * 3) % 8 * Math.PI / 4; dx = Math.sin(a) * 1e-3; dz = Math.cos(a) * 1e-3; d = 1e-3; }   // 같은 자리(둘이 같은 문으로 같이 나옴): 정해진 쪽으로 떼어 냄(예전엔 영영 겹친 채)
        const push = (min - d) / d, ka = anchored(A), kb = anchored(B); let wa = rb / min, wb = ra / min;
        if (ka !== kb) { wa = ka ? 0 : 1; wb = kb ? 0 : 1; }                       // 모임 자리에 선 갈매미는 그대로, 다른 쪽이 비킴
        const move = (u, mx, mz) => { const nx = u.x + mx, nz = u.z + mz;
          if (this.grid.isWalkable(Math.floor(nx), Math.floor(nz))) { u.x = nx; u.z = nz; } };
        move(A, -dx * push * wa, -dz * push * wa); move(B, dx * push * wb, dz * push * wb);
      });
    }
    for (const u of this.units) C.move(u);
  }

  // ---- ✨ 반짝이(sparkles.js): 마을 하루 두 번 생기고, 플레이어가 주우면 내 주머니로
  /** 수명이 다했거나 그 칸을 이제 못 쓰면(그사이 건물·물) 지우고, SPARKLE_EVERY초마다 한 회차 · STORY_WAVE_SECS초마다 이야기 차례(예전 반짝이 회차와 같은 때) */
  stepSparkles(dt) {
    sparkleDusk(this);   // 🌙 해 뜨면 밤 반짝이 옅어짐 · 해 지면 첫 밤 반짝이를 곧
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      if (s.story) { if (!sparkleCellFree(this, s.x, s.z)) this.storyRelocate(s); continue; }   // 🗝️ 이야기 반짝이는 줍기 전까지 안 사라짐(칸이 막히면 옆 칸으로)
      if ((s.t -= dt) > 0 && sparkleCellFree(this, s.x, s.z)) continue;
      this.sparkles.splice(i, 1); this.emit("sparkleGone", s);
    }
    if ((this.sparkClock += dt) >= SPARKLE_EVERY) { this.sparkClock = 0; this.spawnSparkles(); }
    if ((this.waveClock += dt) >= STORY_WAVE_SECS) { this.waveClock = 0; this.storyEvent("wave"); }   // 🗝️ 이야기 차례: 보통 반짝이 자리가 없어도
  }
  /** 한 회차: 1개(sparkRnd만 씀), 바닷가·마을을 회차마다 번갈아(this.sparkNext). 생긴 반짝이들을 돌려줌(시험 손잡이로도 씀) */
  spawnSparkles() {
    const night = this.isNight === true, plain = this.sparkles.filter(s => !s.story); if (sparkleRoom(plain, night) <= 0) return [];   // 이야기 반짝이는 세지 않음(보통 반짝이가 이야기와 상관없이 똑같이 생김)
    const rolled = rollSparkles(sparkleCells(this), plain, this.season, this.sparkRnd, undefined, night, this.sparkNext); this.sparkNext = sparkleNextWhere(rolled, this.sparkNext);
    const made = rolled.map(s => ({ id: this.sparkId++, k: s.k, x: s.x, z: s.z, t: sparkleLife(s.k), ...(s.rare ? { rare: true } : {}) }));   // rare: 🌟 드문 반짝이(주우면 rareSparkleOf)
    for (const s of made) { this.sparkles.push(s); this.emit("sparkleSpawn", s); }
    return made;
  }
  /** 반짝이 줍기: 내 주머니(world.items)에 하나 넣음. 주운 물건(ITEMS 줄)을 돌려줌, 없으면 null.
   *  알림: sparkleGone({ ...s, picked: true }) → sparkle({ item, s }) */
  pickSparkle(id) {
    const i = this.sparkles.findIndex(s => s.id === id); if (i < 0) return null;
    const s = this.sparkles[i]; if (s.story) return this.pickStory(i, s);
    const item = (s.rare && rareSparkleOf(s.k)) || ITEMS.find(it => it.id === s.k); this.sparkles.splice(i, 1);   // 🌟 드문 반짝이는 드문 물건으로
    if (!item) return null;
    this.items[item.id] = (this.items[item.id] || 0) + 1;
    this.emit("sparkleGone", { ...s, picked: true }); this.emit("sparkle", { item, s }); return item;
  }
  // ---- 🌲 나무 흔들기(treeShake.js): 플레이어가 다 자란 나무를 누르면 흔들리고 가끔 장작·드물게 솔방울·가끔 선물이 내 주머니로
  /** 나무 id를 흔듦. now = 실제 시각(초, 방금 흔든 나무 쉬는 시간 셈). 흔들 수 없는 나무면 null.
   *  돌려주는 값 { t, light: 쉬는 중이라 살짝만, kind, item, capped: 오늘 장작 몫을 다 채움 } · 알림: treeShake(같은 것) → 떨어졌으면 treeDrop({ item, kind, t, today }) */
  shakeTree(id, now = 0) {
    const t = this.trees.find(o => o.id === id); if (!TS.canShake(t)) return null;
    const last = this.shakeAt.get(id);
    if (last != null && now - last < TS.SHAKE_COOLDOWN && now >= last) { const r = { t, light: true, kind: null, item: null, capped: false }; this.emit("treeShake", r); return r; }
    this.shakeAt.set(id, now);
    this.shakeRnd ||= seededRandom(TS.shakeSeed(this.seed ?? 7, this.time));     // 마을 난수와 따로(시뮬 결과가 그대로)
    const day = newsDay(this.time), roll = TS.rollShake(this.shakeRnd, { season: this.season, woodLeft: TS.woodLeft(this.shake, day) }), r = { t, light: false, ...roll };
    if (roll.item) { this.items[roll.item.id] = (this.items[roll.item.id] || 0) + 1; if (roll.kind === "wood") TS.shakeTally(this.shake, day, "wood"); }
    this.emit("treeShake", r);
    if (roll.item) this.emit("treeDrop", { item: roll.item, kind: roll.kind, t, today: TS.shakeToday(this.shake, day).wood, cap: TS.SHAKE_WOOD_DAY });
    return r;
  }
  /** 오늘 흔들기 기록 { wood 주운 장작, gave 저장고에 넣은 장작, left 더 주울 수 있는 장작 } */
  shakeInfo() { const d = newsDay(this.time); return { ...TS.shakeToday(this.shake, d), left: TS.woodLeft(this.shake, d) }; }
  /** 배낭의 장작을 저장고 공사 재료 칸에 넣을 수 있나: { ok, have, room, reason } (저장고가 없거나 칸이 꽉 차면 까닭) */
  firewoodInfo() {
    const have = Math.max(0, Math.floor(+this.items[TS.FIREWOOD] || 0)), sb = this.storeBs(), room = Math.floor(sb.reduce((a, b) => a + this.matRoom(b), 0) / TS.FIREWOOD_WOOD);
    const reason = !sb.length ? "🏚️ 저장고를 지으면 넣을 수 있어요" : !room ? "🏚️ 저장고 재료 칸이 꽉 찼어요" : !have ? "🪵 장작이 없어요" : "";
    return { ok: !reason, have, room, reason };
  }
  /** 장작 n개(기본 모두)를 저장고 공사 재료(나무)로 맡김 — 돈은 받지 않음(기부). 자리 있는 저장고부터(id 차례). { ok, n, reason }
   *  알림: firewoodGive({ n, wood, bs }) */
  depositFirewood(n = Infinity) {
    const f = this.firewoodInfo(); if (!f.ok) return { ok: false, n: 0, reason: f.reason };
    const give = Math.max(0, Math.min(f.have, f.room, Math.floor(n))); if (!give) return { ok: false, n: 0, reason: "🪵 넣을 장작이 없어요" };
    const wood = give * TS.FIREWOOD_WOOD, bs = []; this.res.wood = (this.res.wood || 0) + wood;
    let left = wood; for (const b of this.storeBs().sort((a, c) => String(a.id).localeCompare(String(c.id)))) { if (left <= 0) break; const put = this.matPut(b, { wood: left }).wood || 0; if (put) { left -= put; bs.push(b); } }
    this.items[TS.FIREWOOD] = f.have - give; if (!this.items[TS.FIREWOOD]) delete this.items[TS.FIREWOOD];
    TS.shakeTally(this.shake, newsDay(this.time), "gave", give);
    this.emit("firewoodGive", { n: give, wood, bs }); return { ok: true, n: give };
  }
  /** 이 자리(격자 좌표, 연속값도 됨)에서 r칸 안의 가장 가까운 반짝이(칸 가운데와의 거리). 없으면 null */
  sparkleNear(x, z, r = SPARKLE_PICK_R) {
    let best = null, bd = r;
    for (const s of this.sparkles) { const d = Math.hypot(s.x + 0.5 - x, s.z + 0.5 - z); if (d <= bd) { bd = d; best = s; } }
    return best;
  }

  // ---- 🗝️ 메인 스토리 「갈매미섬의 비밀」(story.js가 정하고, 여기서는 이야기 반짝이를 놓고·알림을 냄). 난수를 쓰지 않음
  /** 월드 알림 하나를 이야기에 넘기고 행동을 함 */
  storyEvent(ev, arg) { if (this.storyOff || !this.story) return; this.storyApply(ST.storyOnEvent(this.story, ev, arg, this, newsDay(this.time))); }
  storyApply(acts) {
    for (const a of acts || []) {
      if (a.grant) this.storyGrant(a.grant, a.who);
      else if (a.spark) this.storySpark(a.spark, a.at);
      else if (a.move) this.storyMove(a.move, a.at);
      else if (a.blink != null) { this.story.blinks++; this.emit("storyBlink", { scene: a.blink, first: true, go: this.landmarkFront("lighthouse") }); if (a.blink) this.storySeeBlink(); }
      else if (a.line && this.storyLines) this.storyLines.push(a.line);
    }
  }
  /** 조각 하나를 얻음 → 수첩에 적고 storyPiece 알림(보상 카드·소식지). 얻었으면 true */
  storyGrant(id, who = null) {
    const s = this.story, p = STORY_PIECES[id]; if (!p || s.found[id]) return false;
    ST.notePiece(s, id, who, newsDay(this.time));
    this.emit("storyPiece", { id, piece: p, who, text: ST.pieceText(id, who), n: ST.foundCount(s), chapter: STORY_CHAPTERS[p.ch - 1] });
    return true;
  }
  /** 이야기 반짝이를 놓을 칸: at = lighthouse(등대 발치) · cave(동굴 입구) · islet(조개섬) · beach(등대에서 가까운 본섬 모래) · ring(등대 둘레, 차례로 자리를 바꿈). 없으면 null */
  storyCell(at) {
    const g = this.grid, lh = this.landmarkFront("lighthouse"), c = this.center, base = lh || { x: Math.floor(c.x), z: Math.floor(c.z) };
    let want = base, R = 8;
    if (at === "cave") want = this.landmarkFront("cave") || base;
    else if (at === "islet") { const z = this.zones.find(o => o.id === "islet-shell"); if (z) { want = { x: Math.round(z.x), z: Math.round(z.z) }; R = 7; } else at = "beach"; }
    if (at === "ring") { const O = [[3, 1], [-2, 3], [-3, -1], [1, -3], [4, -2], [-4, 2]], o = O[(this.story.blinks + this.story.seeds + ST.foundCount(this.story) + this.story.sparks.length) % O.length]; want = { x: base.x + o[0], z: base.z + o[1] }; }
    if (at === "beach") { R = 24; const sand = (x, z) => g.get(x, z)?.groundType === "Sand"; const cell = this.storyNear(base.x, base.z, R, sand); if (cell) return cell; }
    return this.storyNear(want.x, want.z, R) || this.storyNear(base.x, base.z, 16);
  }
  /** (x, z)에서 가까운 반짝이를 둘 수 있는 빈 칸(다른 반짝이가 없는 칸, 거리·z·x 차례 → 늘 같은 칸) */
  storyNear(x, z, R, ok = null) {
    const cand = [];
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const cx = x + dx, cz = z + dz; if (dx * dx + dz * dz <= R * R && this.grid.inBounds(cx, cz)) cand.push([dx * dx + dz * dz, cz, cx]); }
    cand.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    for (const [, cz, cx] of cand) if (sparkleCellFree(this, cx, cz) && (!ok || ok(cx, cz)) && !this.sparkles.some(s => s.x === cx && s.z === cz)) return { x: cx, z: cz };
    return null;
  }
  /** 이야기 반짝이를 놓음(줍기 전까지 사라지지 않음) → storySpark 알림(누르면 그곳으로) */
  storySpark(key, at) {
    const s = this.story; if (s.sparks.some(p => p.p === key)) return null;
    const cell = this.storyCell(at); if (!cell) { if (STORY_PIECES[key]?.how === "spark" && key !== "c1_sign" && !s.queue.includes(key)) s.queue.push(key); return null; }   // 자리가 없으면 다음 차례에 다시
    const day = newsDay(this.time), rec = { p: key, x: cell.x, z: cell.z, day, at }; s.sparks.push(rec);
    if (key === "c4_pole") s.poleDay = day;
    const sp = { id: this.sparkId++, k: "story", story: key, x: cell.x, z: cell.z, t: Infinity }; this.sparkles.push(sp);
    this.emit("storySpark", { key, at, x: cell.x, z: cell.z, s: sp, piece: STORY_PIECES[key] || null }); return sp;
  }
  /** 이야기 반짝이를 다른 곳으로(조개섬 말뚝이 본섬 바닷가로 떠밀려 옴) */
  storyMove(key, at) {
    const rec = this.story.sparks.find(p => p.p === key), sp = this.sparkles.find(o => o.story === key); if (!rec || !sp) return;
    const i = this.sparkles.indexOf(sp); this.sparkles.splice(i, 1);
    const cell = this.storyCell(at); if (cell) { rec.x = sp.x = cell.x; rec.z = sp.z = cell.z; } rec.at = at; this.sparkles.push(sp);
    this.emit("storySpark", { key, at, x: sp.x, z: sp.z, s: sp, piece: STORY_PIECES[key] || null, moved: true });
  }
  /** 칸이 막힌 이야기 반짝이를 가까운 빈 칸으로 */
  storyRelocate(sp) {
    const rec = this.story.sparks.find(p => p.p === sp.story), cell = this.storyNear(sp.x, sp.z, 10) || this.storyCell(rec?.at || "lighthouse"); if (!cell) return;
    sp.x = cell.x; sp.z = cell.z; if (rec) { rec.x = cell.x; rec.z = cell.z; }
  }
  /** 불러온 뒤: 기록의 이야기 반짝이를 지도에 다시 놓음 */
  storyRestoreSparks() {
    for (const rec of this.story.sparks) { const sp = { id: this.sparkId++, k: "story", story: rec.p, x: rec.x, z: rec.z, t: Infinity };
      if (!sparkleCellFree(this, sp.x, sp.z)) { const c = this.storyNear(sp.x, sp.z, 10); if (c) { sp.x = rec.x = c.x; sp.z = rec.z = c.z; } }
      this.sparkles.push(sp); }
  }
  /** 이야기 반짝이를 주움: 조각(또는 별씨)이 수첩으로 바로(주머니를 거치지 않음). 돌려주는 값: { story: 열쇠 } */
  pickStory(i, sp) {
    const s = this.story, key = sp.story, day = newsDay(this.time); this.sparkles.splice(i, 1);
    s.sparks = s.sparks.filter(p => p.p !== key);
    this.emit("sparkleGone", { ...sp, picked: true });
    if (key.startsWith("seed:")) { if (ST.noteSeed(s)) this.storyGrant("c3_seed"); else this.emit("storySeed", { n: s.seeds, route: key === "seed:A" ? "meteor" : "morning" }); }
    else if (key === "c1_sign") { ST.openChapter(s, 1, this, day); this.storyGrant("c1_sign"); this.storyApply(ST.retroActs(s, this)); }   // 이야기 시작: 비밀 수첩이 생김
    else if (key === "c4_reply") { if (this.storyGrant("c4_reply")) this.storyEnd(); }
    else this.storyGrant(key);
    return { story: key };
  }
  /** 고칠 곳 고치기(수첩의 [고치기]): 체크리스트가 다 차면 재료를 내고 고침 → 다음 장. 3장 등불이면 켜진 등대 조각. 돌려주는 값: { ok, reason? } */
  storyRestore(n) {
    const s = this.story, ch = STORY_CHAPTERS[n - 1]; if (!ch || !ST.chapterOpen(s, n)) return { ok: false, reason: "아직 안개 속이에요" };
    const chk = ST.restoreCheck(s, this, n), r = ch.restore; if (chk.done) return { ok: false, reason: "이미 고쳤어요" };
    if (!chk.ok) return { ok: false, reason: chk.locked ? "이야기를 끝까지 읽으면 고칠 수 있어요" : "아직 모자란 게 있어요" };
    const day = newsDay(this.time);
    for (const row of chk.rows) if (row.buy > 0) this.storyBuyRaw(row.k, row.buy);   // 창고가 모자란 만큼 갈매미 가방에서 사 옴(금고 → 그 갈매미)
    for (const [k, v] of Object.entries(r.cost || {})) this.res[k] -= v;
    if (r.seeds) s.seeds -= r.seeds;
    s.restored[r.id] = day; this.emit("storyRestore", { n, restore: r, chapter: ch, go: this.landmarkFront(r.at === "cave" ? "cave" : "lighthouse") });
    if (n === 3) { s.litDay = day; this.storyLitAt = this.time; }
    if (n < STORY_CHAPTERS.length) this.storyApply(ST.openChapter(s, n + 1, this, day));
    if (n === 3) this.storyGrant("c4_lit", null);
    return { ok: true };
  }
  /** 고칠 곳 재료가 창고에 모자랄 때: 가방에 많이 든 갈매미부터(같으면 먼저 온 갈매미) n개를 시장 값으로 사서 창고에 넣음. 난수 안 씀 */
  storyBuyRaw(k, n) {
    const price = ST.storyRawPrice(this, k);
    for (const u of [...this.units].sort((a, b) => (b.inv?.[k] || 0) - (a.inv?.[k] || 0) || this.units.indexOf(a) - this.units.indexOf(b))) {
      if (n <= 0) break; const c = Math.min(n, Math.floor(u.inv?.[k] || 0)); if (c <= 0) continue;
      u.inv[k] -= c; this.res[k] = (this.res[k] || 0) + c; n -= c;
      if (this.economy && this.bank) { const pay = Math.min(c * price, Math.max(0, Math.floor(this.bank.vault))); if (pay > 0) { this.bank.vault -= pay; this.bank.bought += pay; this.led("buy", pay); this.checkLow(); } u.coins = (u.coins || 0) + pay; }
      emote(u, `${({ wood: "🪵", stone: "🪨", iron: "⛓️" })[k] || ""} 등대에 써!`, 2.4);
    }
  }
  /** 엔딩: 보름의 답장 → 등불지기 도장 · 흔들의자 · 갈매미들이 등대 앞에 모여 수평선을 봄 */
  storyEnd() {
    const s = this.story; if (s.ended) return false;
    s.ended = newsDay(this.time); this.items[STORY_CHAIR] = (this.items[STORY_CHAIR] || 0) + 1;
    this.emit("storyEnd", { item: ITEMS.find(i => i.id === STORY_CHAIR) || null });
    this.startGather("ending", 120); return true;
  }
  /** 이야기 모임: 깨어 있는 갈매미들이 등대 앞으로 걸어가 수평선을 보며 "매앰!"(unitBrain.js startStoryGather, 난수 안 씀) */
  startGather(kind = "dusk", secs = 90) {
    const f = this.landmarkFront("lighthouse"), m = this.landmark("lighthouse"); if (!f) return null;
    const c = this.center, mx = m ? m.cells[0][0] : f.x, mz = m ? m.cells[0][1] : f.z, d = Math.hypot(mx - c.x, mz - c.z) || 1;   // 수평선 = 섬 가운데에서 등대를 지나 바다 쪽
    this.gather = { id: ++this.gatherSeq, kind, x: f.x, z: f.z, lx: mx + (mx - c.x) / d * 40, lz: mz + (mz - c.z) / d * 40, t: secs };
    this.emit("storyGather", this.gather); return this.gather;
  }
  /** 수평선 깜빡임을 본 갈매미(밖에서 깨어 있는 첫 갈매미)가 ✨ */
  storySeeBlink() { const u = this.units.find(o => !o.insideBuildingId && ![UnitState.Sleep, UnitState.Held].includes(o.state)); if (u) emote(u, "✨", 2.5); }
  stepStory(dt) {
    if (this.gather && (this.gather.t -= dt) <= 0) this.gather = null;
    if (this.storyOff || !this.story || (this.storyClock += dt) < 1) return;
    const step = this.storyClock; this.storyClock = 0; const s = this.story;
    this.storyEvent("tick");
    if (!s.ended) return;
    const card = ST.postcardDue(s, this.festKey);                                   // 반딧불 우체통: 실제 계절마다 할머니 엽서
    if (card) { s.postcards[card.key] = newsDay(this.time); this.emit("storyPostcard", card); }
    const key = this.daily?.key;                                                   // 노을 모임: 엔딩 뒤 해 질 녘(기기 시각 17:30~19:30)에 하루 한 번
    if (key && Number.isFinite(this.hour) && this.hour >= 17.5 && this.hour < 19.5 && s.duskKey !== key && !this.gather) { s.duskKey = key; this.startGather("dusk", 120); }
    if (this.isNight === true && this.weather.kind === "clear") {                   // 맑은 밤엔 가끔 수평선 불빛이 세 번 깜빡임
      if ((this.storyBlinkClock += step) >= 300) { this.storyBlinkClock = 0; s.blinks++; this.emit("storyBlink", { scene: true, first: false, go: this.landmarkFront("lighthouse") }); this.storySeeBlink(); }
    } else this.storyBlinkClock = 0;
  }

  // ---- 예전 저장 옮기기(소지품 개편 전: 갈매미가 잡은 것이 마을 가방 world.treasures·items에 쌓였음). 난수를 쓰지 않음
  /** 원칙: 갈매미가 잡은 것을 플레이어에게 주지 않고, 플레이어가 받은 것은 말없이 지우지 않음.
   *  보물 물고기 → 낚시꾼(없으면 모두)에게 돌아가며 · 간직 표시 없는 물건 → 갈매미들에게(별조각은 야행성에게) · 간직한 물건·가구 → 내 가방에 그대로.
   *  옮긴 수 { fish, items, kept }를 돌려주고 this.migrated에 적음(저장 안 함) */
  /** 갈매미가 하나도 없어 미뤄 둔 예전 저장 옮기기: 첫 갈매미가 오면(summon·addUnitByName) 그때 옮기고, 수족관이 있으면 기증 */
  migrateLate() { if (!this.ownershipPending) return; this.migrateOwnership(); if (!this.ownershipPending && this.aquariumB()) this.donateStashes(); }
  migrateOwnership() {
    const res = { fish: 0, items: 0, kept: 0 }, units = this.units;
    this.ownershipPending = !units.length; if (!units.length) return res;      // 갈매미가 없으면 미뤄 둠(저장에 ownership 0) → 처음 부르는 갈매미 때 옮김(addUnitByName)
    const fishers = units.filter(u => u.job === "fisher"), night = units.filter(isNocturnal);
    const deal = (list, id, n) => { for (let k = 0; k < n; k++) stashAdd(list[k % list.length], id); };
    for (const f of FISH) {
      const n = Math.floor(+this.treasures[f.id] || 0); if (!(f.id in this.treasures)) continue;
      delete this.treasures[f.id]; delete this.keep[f.id]; if (n <= 0 || !stashDef(f.id)) continue;
      deal(fishers.length ? fishers : units, f.id, n); res.fish += n;
    }
    for (const it of ITEMS) {
      const n = Math.floor(+this.items[it.id] || 0); if (n <= 0 || it.furniture || it.gift) continue;
      if (this.keep[it.id]) { res.kept += n; continue; }
      delete this.items[it.id]; deal(it.id === STAR_ITEM && night.length ? night : units, it.id, n); res.items += n;
    }
    if (res.fish + res.items) addNews(this.newsLog, this.time, { icon: "📦", text: `예전 마을 가방의 ${[res.fish ? `물고기 ${res.fish}마리` : "", res.items ? `물건 ${res.items}개` : ""].filter(Boolean).join("·")}를 갈매미들이 나눠 가졌어요. 선물은 이제 ✨ 반짝이를 주워서!`, weight: 4 });
    this.migrated = res; return res;
  }

  /** 예전 저장 옮기기(이름이 곧 모습이던 때 → unitId·모습·이름 분리). 난수 안 씀.
   *  id는 옛 addUnit이 만들던 u{UNITS 차례+1} 그대로(spawnLegacy) → 집 주인·같이 사는 갈매미·주문·소원·축제는 그대로 맞음.
   *  이름으로 적던 것(당번 의사·설계비 받은 갈매미·옆집 소원 단짝)은 id로 · 이미 다른 모습인 갈매미는 변신한 셈 · 기본은 성향을 받아 이제부터 자람 · 새 이름(KEEP_OLD_NAMES면 그대로) */
  migrateGulls(saved = null, keepNames = KEEP_OLD_NAMES) {
    const day = newsDay(this.time), idOfForm = n => this.units.find(u => EV.formOf(u) === n)?.unitId ?? null, isForm = v => typeof v === "string" && UNITS.some(d => d.name === v);
    for (const b of this.buildings.values()) { if (isForm(b.doctor)) b.doctor = idOfForm(b.doctor); if (isForm(b.barista)) b.barista = idOfForm(b.barista); if (isForm(b.banker)) b.banker = idOfForm(b.banker); }
    for (const x of this.wishes) if (x.id === "neighbor" && isForm(x.base)) x.base = idOfForm(x.base);
    const renamed = [];
    for (const u of this.units) {
      const f = EV.formOf(u); u.form = f;
      if (f === EV.BASE_FORM) { u.evo = null; u.disp = EV.dispFor(this.seed ?? 7, 0); } else { u.evo = { day, from: EV.BASE_FORM, to: f }; u.disp = EV.FORM_DISP[f]; }
      u.bornDay = day; u.growth = {}; u.growthP = null;
      if (!keepNames) { const to = pickName(this.seed ?? 7, this.units.filter(o => o !== u).map(o => o.name).concat(renamed.map(r => r.to))); renamed.push({ form: f, to, id: u.unitId }); }
    }
    for (const r of renamed) { const u = this.units.find(o => o.unitId === r.id); if (u) u.name = r.to; }
    this.nextGullNo = Math.max(10, ...this.units.map(u => +String(u.unitId).slice(1) + 1)); this.gullsMade = this.units.length;
    for (const u of this.units) this.formsSeen.add(EV.formOf(u));
    if (renamed.length) { this.renamed = renamed; addNews(this.newsLog, this.time, { icon: "🏷️", text: `갈매미들이 이름을 갖게 됐어요. ${renamed.map(r => `${josa(r.form, "은", "는")} ${r.to}`).join(", ")}`, weight: 4 }); }
  }

  // ---- 저장/불러오기
  /** savedAt: 저장하는 실제 시각(ms). 월드는 기기 시계를 모르므로 화면이 넣어 줌. */
  serialize(savedAt = null) {
    this.syncGrow();
    const chunked = this.grid instanceof ChunkGrid;                              // 넓은 섬: 씨앗 + 시작 섬 기준 + 바뀐 칸만(saveDelta.js, version 3)
    return { version: chunked ? 3 : 2, ownership: this.ownershipPending ? 0 : 1, seed: this.seed ?? null, nextId: this.nextId, grid: chunked ? SD.gridToSave(this.grid) : this.grid.serialize(), modules: this.modules,
      spots: this.spots.map(({ x, z, dir, dock }) => dock ? { x, z, dir, dock } : { x, z, dir }), zones: this.zones,
      decor: CU.decorToSave(this.decor), dug: [...this.dug].map(k => k.split(",").map(Number)), res: this.resWithLoads(),
      treasures: this.treasures, collection: this.collection, items: this.items, stall: this.stall,
      plots: this.plots.map(({ x, z, stage, t, grow, moisture, crop, cropN }) => ({ x, z, stage, t, grow, moisture: Math.round((moisture ?? 1) * 1000) / 1000, ...(crop ? { crop, cropN } : {}) })),
      gulls: 1, minClient: "gulls1", nextGullNo: this.nextGullNo, gullsMade: this.gullsMade, formsSeen: [...this.formsSeen], evoDay: this.evoDay,
      evoPending: [...new Set(this.evoPending.concat(this.units.filter(u => u.evoFx && !u.evo).map(u => u.unitId)))],   // 연출 첫 절반(모습이 바뀌기 전)에 저장해도 차례를 잃지 않게
      units: this.units.map(u => ({ id: u.unitId, name: u.name, form: EV.formOf(u), disp: u.disp || null, growth: Object.fromEntries(Object.entries(u.growth || {}).filter(([, v]) => v > 0).map(([k, v]) => [k, Math.round(v * 10) / 10])), ...(u.growthP && Object.values(u.growthP).some(v => v > 0) ? { gp: Object.fromEntries(Object.entries(u.growthP).filter(([, v]) => v > 0).map(([k, v]) => [k, Math.round(v * 10) / 10])) } : {}), born: u.bornDay ?? 0, evo: u.evo || null, job: u.job, rarity: u.rarity, tribe: u.tribe, ...(u.title ? { title: u.title } : {}), ...(u.guess ? { guess: u.guess } : {}), ...(u.guessHit ? { guessHit: 1 } : {}), ...(u.dreamPeek && !u.evo ? { dPeek: 1 } : {}), ...(u.dreamTilt && !u.evo ? { dTilt: u.dreamTilt } : {}), ...(dreamWishId(u, this.time) ? { dw: { id: u.dreamWish.id, t: Math.round(u.dreamWish.t) } } : {}), ...(u.came ? { came: u.came } : {}), x: Math.round(u.x * 100) / 100, z: Math.round(u.z * 100) / 100, coins: u.coins || 0, saved: u.saved || 0, inv: u.inv, home: u.home || null, raw: u.raw, goods: u.goods, friends: friendsToIds(u, this.units), bond: u.bond || 0, bondGifts: u.bondGifts || 0, petDay: u.petDay || 0, petN: u.petN || 0, ...(u.petAt ? { petAt: u.petAt } : {}), ...(u.careAt > 0 ? { careAt: u.careAt } : {}), ...(u.fadeN > 0 ? { fadeN: u.fadeN } : {}), ...(u.taste && Object.keys(u.taste).length ? { taste: u.taste } : {}), ...(u.talk?.d ? { talk: u.talk } : {}), ...(u.talkMem?.s?.length ? { tm: u.talkMem } : {}), lodgeNight: u.lodgeNight || null, cheer: Math.round(u.cheer || 0), stash: u.stash || {}, loan: u.loan || null, wageOwed: u.wageOwed || 0, ...(DU.dutyLogToSave(u.dutyLog) ? { dutyLog: DU.dutyLogToSave(u.dutyLog) } : {}), loanRefused: !!u.loanRefused, ...(u.cookKnow ? { cookKnow: 1 } : {}), bodyT: Math.round((u.bodyT ?? CLIM.BODY_NORMAL) * 10) / 10, feltCold: u.feltCold || 0, clothes: u.clothes || [], wear: u.wear || CLO.emptyWear(), sick: u.sick ? { kind: u.sick.kind, left: Math.round(u.sick.left), med: !!u.sick.med } : null, immune: Math.round(u.immune || 0), wet: Math.round((u.wet || 0) * 100) / 100, ...(LV.lvToSave(u) ? { lv: LV.lvToSave(u) } : {}) })), healthStats: this.healthStats, leftLog: this.leftLog, keep: this.keep, bank: this.bank, wild: !!this.wild, weather: this.weather, wishDone: this.wishDone, rank: this.rank, fame: FA.fameToSave(this.fame), guests: this.guests.map(GU.guestToSave), granary: this.granary, granaryLog: { ...this.granaryLog }, shake: { ...this.shake }, ...(this.talkToday?.k?.length ? { talkToday: this.talkToday } : {}), granaryStab: this.granaryStab, wishes: this.wishes, priceHist: this.priceHist, time: this.time, snow: this.snow, newsLog: this.newsLog, newsSeason: this.newsSeason, savedAt, donated: this.donated, fishRecord: this.fishRecord, donateGifts: this.donateGifts, medalGifts: this.medalGifts,
      nightLight: NL.loveToSave(this.units),                                       // 🌙 갈매미마다 불빛 배움(nightLight.js, 0은 안 적음)
      skySeen: this.skySeen, firstSnowYear: this.firstSnowYear, beachSeen: this.beachSeen,
      festival: this.festival, festivals: this.festivals,
      daily: this.daily, stamps: this.stamps, stampBought: this.stampBought, dreamPurse: this.dreamPurse, dreamBought: this.dreamBought, dreamBoat: this.dreamBoat, parcel: SKYP.skyToSave(this.skyp), nb: NB.nbToSave(this.nb), wx: WXD.wxToSave(this.wxd), ship: TSHIP.shipToSave(this.ship), shiftBook: this.shiftBook, farmBook: this.farmBook, greetDay: this.greetDay, msgs: MSG.boxToSave(this.msgs), kiruk: KR.kirukToSave(this.kiruk), agents: AGD.agentsToSave(this),
      sparkles: this.sparkles.filter(s => !s.story).map(({ k, x, z, t, rare }) => rare ? { k, x, z, t, r: 1 } : { k, x, z, t }), sparkClock: this.sparkClock, sparkNext: this.sparkNext, waveClock: this.waveClock, story: ST.storyToSave(this.story),
      buildings: [...this.buildings.values()].map(b => ({ id: b.id, defId: b.defId, x: b.x, z: b.z, rot: b.rot, hits: b.hits, interior: b.interior, owner: b.owner || null, ...(b.mates?.length ? { mates: b.mates } : {}), ...(b.bonus > 0 && !this.isDone(b) ? { bonus: b.bonus, bonusPaid: b.bonusPaid || 0 } : {}), order: b.order ? { by: b.order.by, left: b.order.left } : null, ...(b.doctor ? { doctor: b.doctor } : {}), ...(b.barista ? { barista: b.barista } : {}), ...(b.banker ? { banker: b.banker } : {}), ...(b.keeper ? { keeper: b.keeper } : {}), ...(b.dutyT > 0 ? { dutyT: Math.round(b.dutyT * 10) / 10 } : {}), ...(b.upFrom ? { up: b.upFrom } : {}), ...(b.small ? { small: 1 } : {}), ...(GR.matSum(b.mat) > 0 ? { mat: { ...b.mat } } : {}) })), fount: FSZ.FOUNT_SAVE };   // fount: 3×3 분수를 아는 저장(없으면 예전 2×2 → 불러올 때 넓혀 봄)
  }
  /** 저장의 격자: version 3 = 바뀐 칸만(ChunkGrid) · 넓은 섬 예전 저장(192칸 격자 전체) = 그 격자를 시작 섬 기준으로 옮김 · 옛 작은 섬 = Grid 그대로 */
  static gridFromSave(j) {
    if (j.grid?.kind === "chunks") return SD.gridFromSave(j.grid);
    if (j.wild && j.grid?.w === 192 && j.grid?.h === 192) return SD.migrateGrid(j.seed ?? 7, j.grid);
    return Grid.fromJSON(j.grid);
  }
  static fromJSON(j, rnd = Math.random) {
    if (!j || ![1, 2, 3].includes(j.version)) throw new Error("저장 형식이 달라요");
    const w = new World(World.gridFromSave(j), j.modules, rnd, j);
    w.time = j.time || 0;
    if (j.firstSnowYear === undefined && w.snow > 0.02) w.firstSnowYear = "?";    // 예전 저장(첫눈 기록 없음)인데 눈이 쌓여 있으면 이번 겨울 첫눈은 지난 일
    w.seed = j.seed; if (j.res) Object.assign(w.res, j.res);
    Object.assign(w.treasures, j.treasures || {}); Object.assign(w.collection, j.collection || {}); Object.assign(w.items, j.items || {});
    const oldFount = j.fount !== FSZ.FOUNT_SAVE, grow = [], held = [];            // held: 예전 저장의 맡아 둔 설계비(값 없는 건설 전) — 은행을 읽은 뒤 옮김                       // 예전 저장의 분수는 2×2(fountainSize.js) — 다 불러온 뒤 넓혀 봄
    for (const s of j.buildings) { const small = !!BUILDINGS[s.defId]?.fountainFx && (oldFount || !!s.small), r = w.placeBuilding(s.defId, s.x, s.z, s.rot, s.id, s.hits ?? 1e9, { small }); if (r.ok) { if (small && oldFount) grow.push(r.building); r.building.interior = s.interior; r.building.hits = Math.min(r.building.hits, r.building.need); r.building.owner = s.owner || null; r.building.mates = HM.matesFromSave(s.mates); r.building.bonus = Math.max(0, Math.floor(+s.bonus || 0)); r.building.bonusPaid = Math.min(r.building.bonus, Math.max(0, Math.floor(+s.bonusPaid || 0))); if (s.feeHeld && +s.fee > 0) held.push([r.building, Math.floor(+s.fee)]); r.building.order = s.order && s.order.by != null ? { by: s.order.by, left: Math.max(0, Math.floor(+s.order.left || 0)) } : null; r.building.doctor = BUILDINGS[s.defId]?.clinic && typeof s.doctor === "string" ? s.doctor : null; r.building.barista = s.defId === "cafe" && typeof s.barista === "string" ? s.barista : null; r.building.banker = BUILDINGS[s.defId]?.bank && typeof s.banker === "string" ? s.banker : null; r.building.keeper = BUILDINGS[s.defId]?.market && typeof s.keeper === "string" ? s.keeper : null; r.building.dutyT = Math.max(0, Math.min(DU.DUTY_PAY_SECS, +s.dutyT || 0));
      r.building.upFrom = !w.isDone(r.building) && BUILDINGS[s.defId]?.upgradeFrom === s.up ? s.up : null; if (s.mat) r.building.mat = GR.matFromSave(s.mat); } }   // 업그레이드 공사 중(예전 저장엔 없음 → 보통 공사)
    w.wild = !!j.wild; if (w.wild) { w.hungerScale = 0.48; w.seedFood = 20; }
    w.decor = CU.decorFromSave(j.decor, (x, z, k) => !w.landProblem(x, z, k));      // 덤불·꽃 겹(예전 저장엔 없음 → 빈 겹). 건물을 다시 놓은 뒤에(그사이 못 쓰게 된 칸은 버림)
    const saved = (j.units || null)?.map(u => typeof u === "string" ? { name: u } : u), gulls = !!j.gulls;
    if (gulls) w.spawnSaved(saved || []);                                           // 새 저장: id·이름·모습을 저장한 그대로
    else w.spawnLegacy(saved ? saved.map(u => u.name) : undefined);                 // 예전 저장(이름 = 모습): 옛 차례 그대로(units 없음은 9마리 모두) → 아래 migrateGulls가 id로 옮김
    const byIdx = (s, k) => gulls ? w.units[k] : w.units.find(o => o.name === s.name);
    let loanCut = 0;
    (saved || []).forEach((s, k) => { const u = byIdx(s, k); if (!u) return; u.coins = s.coins || 0; u.saved = Math.max(0, Math.floor(+s.saved || 0)); if (s.inv) u.inv = { ...E.newBag(), ...s.inv }; u.home = s.home || null; if (s.raw) u.raw = { ...u.raw, ...s.raw }; if (s.goods) u.goods = { ...u.goods, ...s.goods }; if (gulls) friendsFromIds(u, s.friends, w.units); else friendsFromNames(u, s.friends, w.units);
      u.bond = Math.max(0, Math.min(BOND_MAX, +s.bond || 0)); u.bondGifts = Math.max(0, Math.min(BOND_STAGES.length - 1, s.bondGifts | 0)); u.lodgeNight = typeof s.lodgeNight === "string" ? s.lodgeNight : null; u.petDay = typeof s.petDay === "string" ? s.petDay : s.petDay | 0; u.petN = Math.max(0, s.petN | 0); u.petAt = Number.isFinite(+s.petAt) ? Math.max(0, +s.petAt) : 0; u.careAt = +s.careAt > 0 ? +s.careAt : null; u.fadeN = Math.max(0, s.fadeN | 0); u.taste = tasteFromSave(s.taste); u.talk = TK.talkFromSave(s.talk); { const tm = TK.talkMemFromSave(s.tm); if (tm) u.talkMem = tm; } u.cheer = Math.max(0, Math.min(FESTIVAL_CHEER_SECS, +s.cheer || 0)); u.stash = stashFromSave(s.stash);
      u.loan = BK.loanFromSave(s.loan); if (u.loan) loanCut += Math.max(0, Math.floor(+s.loan.left || 0) - u.loan.left); u.wageOwed = Math.max(0, Math.floor(+s.wageOwed || 0)); u.loanRefused = !!s.loanRefused; u.cookKnow = s.cookKnow ? 1 : 0; u.dutyLog = DU.dutyLogFromSave(s.dutyLog);   // 🎓 근무 기록(duty.js, 옛 저장엔 없음 → 빈 기록)   // 대출·밀린 품삯(예전 저장엔 없음 → 없음)                       // 정·답례·쓰다듬기(예전 저장엔 없음 → 0)   // 친구 사이는 이름으로(예전 저장엔 없음 → 처음부터)
      u.bodyT = Number.isFinite(+s.bodyT) && s.bodyT != null ? Math.max(35, Math.min(43, +s.bodyT)) : CLIM.BODY_NORMAL; u.feltCold = Math.max(0, s.feltCold | 0);   // 체온·추웠던 횟수(예전 저장엔 없음 → 40.0 · 0)
      u.clothes = CLO.clothesFromSave(s.clothes); u.wear = CLO.wearFromSave(s.wear, u.clothes);   // 가진 옷·입은 옷(예전 저장엔 없음 → 빈 옷장)
      u.lv = LV.lvFromSave(s.lv, !Array.isArray(j.leftLog));                     // 🧳 떠남 상태(예전 저장 → 하루 쉼: 불러오자마자 아무도 안 떠남)
      u.sick = HL.sickFromSave(s.sick); u.immune = Math.max(0, Math.min(HL.IMMUNE_SECS, +s.immune || 0)); u.wet = Math.max(0, Math.min(1, +s.wet || 0)); });   // 병·면역(예전 저장엔 없음 → 건강)
    if (!Array.isArray(j.leftLog)) for (const u of w.units) u.lv.calm = Math.max(u.lv?.calm || 0, LV.CALM_DAYS * LV.DAY);   // 🧳 예전 저장: 모든 갈매미 하루 쉼(저장 목록에 없던 갈매미까지)
    w.evoPending = w.evoPending.filter(id => w.units.some(u => u.unitId === id && !u.evo));   // 저장해 둔 오늘 차례(없는 갈매미·이미 변신한 갈매미는 뺌)
    if (!gulls) w.migrateGulls(saved);                                              // 이름 = 모습이던 예전 저장 → id·모습·성향·새 이름(evolve.js)
    w.bank = BK.bankFromSave(j.bank, w.time);                                     // 갈매미를 다시 만든 뒤에(상인 창업 자금이 두 번 세지지 않게). 금고가 없는 예전 저장은 100 + 돌아온 돈
    w.bank.forgiven += loanCut;                                                   // 옛 저장의 불어난 빚을 줄인 몫(bank.js loanFromSave, 위 갈매미 읽기에서 셈)
    w.bank.owed = w.units.reduce((s, u) => s + (u.wageOwed || 0), 0);
    for (const b of w.buildings.values()) { if (b.doctor && !w.units.some(u => u.unitId === b.doctor)) b.doctor = null; if (b.barista && !w.units.some(u => u.unitId === b.barista)) b.barista = null; if (b.banker && !w.units.some(u => u.unitId === b.banker)) b.banker = null; if (b.keeper && !w.units.some(u => u.unitId === b.keeper)) b.keeper = null; }   // 마을에 없는 바리스타도 비움   // 마을에 없는 당번 의사는 비움
    NL.loveFromSave(w.units, j.nightLight);                                       // 🌙 불빛 배움(예전 저장엔 없음 → 0)
    { const avoid = new Set(sparklesFromSave(j.sparkles).map(s => `${s.x},${s.z}`)); for (const b of grow) FSZ.growFountain(w, b, avoid); }   // 예전 2×2 분수: 둘레가 비어 있으면 3×3으로, 아니면 2×2 그대로(b.small) — 갈매미·덤불·꽃·반짝이를 다 놓은 뒤에 판정
    w.tidyResidents();
    GU.assignBeds(w);                                                             // 손님 숙소(b.guest는 저장 안 함 → 손님 목록에서 다시)
    w.heldFeesFromSave(held);                                                    // 예전 저장의 맡아 둔 설계비: 갈매미를 다시 만든 뒤에
    w.retireMerchants();                                                         // 🪵 상인 B안: 옛 저장의 상인 갈매미는 가장 적은 직업으로(갈매미는 그대로, 가방의 재료는 창구에서 팖)
    w.freeDutyJobs({ quiet: true });                                             // 🔄 옛 저장: 이미 전직했는데 당번 자리가 없는 갈매미는 새 일을 찾음(난수 없음, 한 번만: 바뀌면 더는 당번 직업이 아님)
    w.daily = dailyFromSave(j.daily);                                             // 오늘의 부탁은 다 만든 뒤에(불러오며 다시 놓는 건물을 세지 않게. 예전 저장엔 없음 → 화면이 날짜를 넣어 줄 때 새로 고름)
    // 반짝이: 아는 것만, 그사이 못 쓰게 된 칸은 버림(id는 새로 매김 · 예전 저장의 낮 6·밤 3은 새 상한 2·1로 — sparklesFromSave). 시계가 없으면(아주 예전 저장) 첫 반짝이는 SPARKLE_FIRST초 뒤
    //  이야기 차례 시계(waveClock)가 없는 예전 저장: 그때의 sparkClock이 곧 이야기 차례 시계(200초) → 그 값 그대로(이야기가 같은 때 이어짐), 반짝이 회차도 그 시각부터 셈
    w.sparkles = sparklesFromSave(j.sparkles).filter(s => sparkleCellFree(w, s.x, s.z)).map(s => ({ id: w.sparkId++, ...s }));
    if (Number.isFinite(j.sparkClock)) w.sparkClock = Math.min(SPARKLE_EVERY, Math.max(0, j.sparkClock));
    const wave = Number.isFinite(j.waveClock) ? j.waveClock : j.sparkClock; if (Number.isFinite(wave)) w.waveClock = Math.min(STORY_WAVE_SECS, Math.max(0, wave));
    if (SPARKLE_WHERE.includes(j.sparkNext)) w.sparkNext = j.sparkNext;
    w.storyRestoreSparks();                                                       // 🗝️ 줍지 않은 이야기 반짝이를 다시 놓음(그사이 막힌 칸이면 옆 칸)
    if (!j.ownership) { w.migrateOwnership(); if (!w.ownershipPending && w.aquariumB()) w.donateStashes(); }   // 소지품 개편 전 저장: 한 번만(다시 저장하면 ownership 표시가 붙음). 수족관이 있으면 옮겨 받은 물고기를 바로 기증
    w.matFix();                                                                   // 저장고 재료 몫이 마을 재료보다 많으면 맞춤(예전 저장엔 없음 → 모두 은행 창고)
    AGR.agUnitsFromSave(w.units, j.agents);                                       // 🧠 갈매미 기억 · 여론 몫(예전 저장엔 없음 → 빈 기억)
    w.nextId = j.nextId; return w;
  }
}
