// 시작점: 장면·카메라·빛을 만들고 월드, 뷰, 도구, 화면 UI를 잇는다.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { World, SPEED_BOOST } from "./world/World.js";
import { GRID_W, toWorldX, toWorldZ, toGridX, toGridZ } from "./config.js";
import { GroundChunks } from "./render/groundChunks.js";
import { ViewGrid } from "./render/viewGrid.js";
import { SOFT } from "./world/chunkGrid.js";
import { defOf } from "./world/sizedDef.js";
import { ChunkStream } from "./render/chunkStream.js";
import { WaterWindow } from "./render/waterWindow.js";
import { terrainHeight } from "./world/terrain.js";
import { createWater } from "./render/water.js";
import { setFountainQuality, tickFountains } from "./render/fountain.js";
import { skyBackground, createClouds } from "./render/sky.js";
import { Daylight } from "./render/daylight.js";
import { sunPosition } from "./world/sun.js";
import { PowerRange } from "./render/powerRange.js";
import { NoPowerBadges } from "./render/noPower.js";
import { SiteSpendFx } from "./render/spendFx.js";
import { MintFx } from "./render/mintFx.js";
import { mintPlan, mintFirstToday } from "./ui/mintMoment.js";
import { roleTapApp } from "./ui/bldView.js";
import { bankCalm } from "./ui/bankPhone.js";
import { Toon } from "./render/toon.js";
import { BuildingViews, UnitViews, ModuleViews, setGroundShade } from "./render/views.js";
import { BoatViews } from "./render/boats.js";
import { PierDress } from "./render/pierDress.js";
import { Fireworks } from "./render/fireworks.js";
import { STAR_MOMENT } from "./data/guests.js";
import { clockOf, MAX_GUESTS } from "./world/boats.js";
import { awayGuestLines, takeMail, findHarbor, postcardLine } from "./world/guests.js";
import { awayLetterOf, awayCtxOf } from "./ui/awayTiles.js";
import { LifeViews } from "./render/life.js";
import { GullTags } from "./render/nameTags.js";
import { Decor } from "./render/decor.js";
import { WeatherViews } from "./render/weather.js";
import { SkyShow } from "./render/skyshow.js";
import { SKY_EVENTS, winterYearOf } from "./world/skywatch.js";
import { FestaView } from "./render/festa.js";
import { festivalKey } from "./world/festival.js";
import { SeasonLook, FallingLeaves } from "./render/seasons.js";
import { Footprints } from "./render/footprints.js";
import { SEASONS, WEATHER, seasonOf } from "./world/season.js";
import { WISH_BY_ID, wishText } from "./world/wishes.js";
import { newsFor, awayLetter, newsPages, newsDay } from "./world/news.js";
import { lighthouseNote } from "./world/story.js";
import { dailyKey } from "./world/daily.js";
import { stampBuyText } from "./ui/gullView.js";
import { dreamActText } from "./ui/dreamShopView.js";
import { SEARCH_TIP } from "./ui/summonView.js";
import { PROPS, JOBS, BUILDINGS, MODULES, ITEMS, FURNITURE } from "./data/catalog.js";
import { Tools } from "./systems/tools.js";
import { UnitControl } from "./systems/unitControl.js";
import { josa } from "./util.js";
import { TwoFinger } from "./systems/twoFinger.js";
import { BuildingThumbs } from "./render/thumbs.js";
import { Hud } from "./ui/hud.js";
import { tempNote } from "./ui/hudParts.js";
import { indoorTemp } from "./world/climate.js";
import { Quality } from "./render/quality.js";
import { shadowRadius, snapToTexels, needsRecenter, ahead } from "./render/sunShadow.js";
import { PROP_LOD } from "./render/assets.js";
import { poolFor } from "./render/instances.js";
import { RoomView } from "./render/room.js";
import { PeekView, doorHit, doorPoint, doorFaces, doorHidden } from "./render/peek.js";
import { PeekLog } from "./world/peekLog.js";
import { canPeek } from "./world/interiors.js";
import { ROOM_EXPOSURE } from "./render/roomLight.js";
import { Minimap } from "./ui/minimap.js";
import { HOME_OFF, HOME_TARGET, showOverviewBtn } from "./systems/camAssist.js";
import { ViewCam, readViewPref, saveViewPref, viewFov, viewHomeLen } from "./systems/viewCam.js";
import { installKeys } from "./ui/keys.js";
import { createEdition, simSteps } from "./systems/edition.js";
import { shiftSteps } from "./world/shift.js";
import { ShiftPanel } from "./ui/shiftPanel.js";
import { ShiftFx } from "./ui/shiftFx.js";
import { ShiftFx3d } from "./render/shiftFx3d.js";
import { FarmPanel } from "./ui/farmPanel.js";
import { shiftKindOf, SHIFT_KINDS } from "./world/shift.js";
import { Sfx } from "./audio/sfx.js";
import { stepSurface } from "./audio/steps.js";
import { SparkleView } from "./render/sparkles.js";
import { DreamView } from "./render/dreamView.js";
import { Dreams } from "./world/dreams.js";
import { Poke } from "./units/poke.js";
import { Fuss } from "./units/fuss.js";
import { ALERTS, BATCH_MS, batchText, makeGate, alertLine, makeBudget, quietAlert, advOnlyAlert, routeOf } from "./ui/newsAlerts.js";
import { msgsFor, callFor, canCall, postMsg, roomMeta, postDigest, logOutCall, gullRoom, markSeen } from "./world/messages.js";
import { TalkView } from "./ui/talkView.js";
import { TalkFocus, modelH } from "./render/talkFocus.js";
import { isAsleep } from "./world/dreams.js";
import { VIEW } from "./ui/viewPrefs.js";
import { setTerrainDetail } from "./render/groundChunks.js";
import { plazaSlots, setPlazas } from "./render/groundPattern.js";
import { stepGridLines } from "./render/gridLines.js";
import { gridShown } from "./ui/gridView.js";
import { loadCharacterSet, loadCharacter, loadTools, playAnim, WALK_SCALE, RUN_SCALE, loadProgress } from "./render/characters.js";
import { GullPool, loadingView, failReason } from "./render/gullLoad.js";
import { EvolveFx } from "./render/evolveFx.js";
import { installCloud } from "./ui/cloudView.js";
import { RewardView } from "./ui/rewardView.js";
import { rewardOf, REWARD_EVENTS } from "./ui/rewardFx.js";
import { noteTarget } from "./ui/qolViews.js";
import { SparkleEdge } from "./render/sparkleEdge.js";
import { StoryFx } from "./render/storyFx.js";
import { Juice } from "./render/juice.js";
import { pickTree, buildingInFront } from "./render/treeTap.js";
import { SHAKE_CAP_LINE } from "./world/treeShake.js";
import { CELL, GRID_H } from "./config.js";
import { GullPhotos } from "./render/gullPhotos.js";
import { setAvPhoto } from "./ui/homeApps.js";
import { KR_POST_PX, KR_PROF_PX } from "./ui/kirukView.js";
import { bondStage } from "./world/bond.js";
import { KR } from "./world/kiruk.js";

const SAVE_KEY = "galmaemiman-island-v1";
const TOUCH = matchMedia("(pointer: coarse)").matches;

// ---------- 렌더러·장면
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.5 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.background = skyBackground(); scene.fog = new THREE.Fog(0xdceff4, 110, 230);   // 위는 파랗고 수평선은 밝은 하늘, 안개는 멀리서만
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 260);   // 안개 너머(230 m)는 그리지 않음
const portrait = () => innerWidth < innerHeight;
let viewCam = null; const viewPref = readViewPref(k => localStorage.getItem(k));   // 평소 시점: 가까운 비스듬히(기본) · 자유 회전(예전) — systems/viewCam.js
function fitView() { camera.fov = viewFov(viewCam?.mode ?? viewPref, portrait()); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }   // 세로 화면은 넓은 렌즈(자유 회전 62°·45°, 가까운 비스듬히 50°·40°)
fitView();
{ const h = portrait() ? HOME_OFF.portrait : HOME_OFF.wide; camera.position.set(HOME_TARGET.x + h.x, HOME_TARGET.y + h.y, HOME_TARGET.z + h.z); }   // 처음엔 섬 전체가 보이게 높고 넓게(참고 그림처럼 비스듬히)
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 1.5;   // 낮게(거의 눈높이)·가까이(1.5 m)까지 볼 수 있게. 땅속으로는 못 들어감(아래 keepCameraAboveGround)
 controls.maxDistance = 110;
controls.screenSpacePanning = false; controls.target.set(HOME_TARGET.x, HOME_TARGET.y, HOME_TARGET.z);
const hemi = new THREE.HemisphereLight(0xdcefff, 0x8a8f5a, 0.85); scene.add(hemi);   // 하늘빛(위)·땅빛(아래)
const sun = new THREE.DirectionalLight(0xffe2b8, 3.3);   // 따뜻한 햇빛
 sun.position.set(-26, 24, 14); sun.castShadow = true;   // 해를 조금 낮춰 언덕·비탈에 음영
sun.shadow.mapSize.set(TOUCH ? 2048 : 4096, TOUCH ? 2048 : 4096);
// 그림자는 보는 곳 둘레 ±26 m만(넓은 섬 전체를 한 장에 담으면 흐리고 무거움). 해와 그림자 범위가 화면 중심을 따라감(frame)
const SUN_OFF = new THREE.Vector3(-26, 24, 14), SHADOW_R = 26;
Object.assign(sun.shadow.camera, { left: -SHADOW_R, right: SHADOW_R, top: SHADOW_R, bottom: -SHADOW_R, near: 1, far: 100 }); scene.add(sun.target);
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; scene.add(sun);
const water = createWater(); scene.add(water);
const clouds = createClouds(18, 80, 150); scene.add(clouds);   // 넓은 지도(192 m)를 덮게
// 현실 시간대(기기 시계): 해·하늘·안개·바다·구름·등대 / 툰 셰이딩(재질을 단계 명암으로)
const daylight = new Daylight({ scene, renderer, sun, hemi, water, clouds, skyTex: scene.background });
const toon = new Toon(scene); let lastToon = 0;
// 계절·날씨: 계절은 기기 날짜(설정에서 바꿔 볼 수 있음), 날씨는 마을 안에서 바뀜 → 비·눈·번개·땅 색
const weatherViews = new WeatherViews(scene, daylight), skyShow = new SkyShow(scene);
const evolveFx = new EvolveFx(scene);                                                    // 🌟 변신 연출(빛 공 · 반짝이, render/evolveFx.js)
const storyFx = new StoryFx({ scene, daylight, camera });                                  // 🗝️ 메인 스토리 장면: 등대 불(꺼짐·다시 켜짐) · 수평선 깜빡임 · 엔딩 연출(render/storyFx.js)   // + 드문 하늘(무지개·유성우)
const festaView = new FestaView(scene);                                           // 축제 색종이
let seasonPick = null;                                                            // null = 실제 날짜
const seasonNow = () => seasonPick || seasonOf(daylight.now());
const seasonLook = new SeasonLook(toon), leaves = new FallingLeaves(scene), footprints = new Footprints(scene);   // 눈·모래 위 발자국
// 발소리(audio/steps.js 규칙): 바닥 재질마다 다른 소리. 따라가는 갈매미는 늘 · 둘레 갈매미는 가까이 볼 때 화면 중심 가까운 것만(동시 2~3개 · 초당 3개). 방을 보는 동안 섬 발소리는 끔
footprints.onStep = (u, surf) => {
  if (inRoom()) return; const fol = unitControl.follow === u, pos = { x: toWorldX(u.x), z: toWorldZ(u.z) };
  sfx.step(surf, pos, { followed: fol, night: world.isNight === true });
};
weatherViews.onBolt = () => sfx.thunder(0.9);
let moduleObjs = null, moduleViews = null;                                        // 나무 등 모듈 물체(계절 잎 색·거리 숨기기) · 그것을 꾸미기에 맞춰 만들고 빼는 것(views.js)
function tintGround() {                                                           // 나무 잎·덤불을 지금 계절로(땅은 셰이더가 천천히 바꿈)
  if (!world?.season) return;
  if (moduleObjs) seasonLook.applyTrees(world, moduleObjs, world.season);
  seasonLook.applyDecor(decor, world.season);
}
const SEASON_NOTE = { spring: "밭이 빨리 자라요", summer: "밭이 조금 빨리 자라요", autumn: "거둘 때 곡식이 하나 더", winter: "밭이 느리게 자라고, 배가 빨리 고프고, 음식 값이 올라요" };
const WEATHER_NOTE = { clear: "", cloudy: "", rain: "밭이 빨리 자라고 물고기가 잘 잡혀요", storm: "낚시를 못 하고 배가 빨리 고파요", snow: "밭이 천천히 자라요" };

const overlay = document.getElementById("overlay");
const spendFx = new SiteSpendFx({ camera, overlay, getWorld: () => world, getViews: () => buildingViews });   // 건축에서 금고 돈이 나감: 공사장 위 🪙−n·설계비·품삯 밀림 + 칩에서 날아가는 🪙
const mintFx = new MintFx({ camera, overlay, getViews: () => buildingViews });   // 🖨️ 찍을 때 은행이 보이면 지붕 빛 + 첫 찍기면 문으로 떨어지는 동전(카메라는 그대로)

// ---------- 월드와 뷰(새 섬 / 불러오기 때 통째로 바꿈)
let world, view, stream, waterWin, chunks, buildingViews, unitViews, lifeViews, gullTags, sparkleView, boatViews = null, pierDress = null, fireworks = null, dreams, dreamView, poke, fuss, fussMs = null, worldRoot, waterDirty = false, lastWater = 0;
// 화질(자동·높음·낮음): 해상도·그림자·지형 조각 수. 자동이면 느릴 때 해상도를 낮춤.
// 효과음(Kenney RPG sounds CC0 + 합성). 화면 중심에서 가까운 일만 들림
const sfx = new Sfx();
const at = o => o ? { x: toWorldX((o.x ?? 0) + 0.5), z: toWorldZ((o.z ?? 0) + 0.5) } : null;
// 소리 크기 줄(크기 0.7에서 50 ms RMS): 갈매미 혼자 하는 일 −20~−24 dB · 손 동작(짓기 놓기) −14~−18 · 보상 종 −16~−20(효과음 검토 D3)
const CHOP_VOL = 0.35, MINE_VOL = 0.17, HAMMER_VOL = 0.55, CREAK_VOL = 0.6, PLACE_VOL = 0.55;
// 알림 줄 표(ui/newsAlerts.js)의 소리 이름 → 효과음
const ALERT_SND = {
  coins: p => sfx.play("coins", { pos: p, vol: 0.6 }), bag: p => sfx.play("bag", { pos: p, vol: 0.7 }),
  bell: () => sfx.chime([784, 1175], 0.1, 0.16), low: () => sfx.chime([392, 330], 0.16, 0.16),   // 종 · 낮은 종(금고 바닥)
  glint: () => sfx.chime([1319, 1760, 2093], 0.05, 0.13), sneeze: p => sfx.sneeze(p),               // 반짝(줍기) · 에취(합성)
};
function hookSounds(w) {
  w.on("treeHit", t => sfx.play("chop", { pos: at(t), vol: CHOP_VOL }));
  w.on("treeFell", e => sfx.play("creak", { pos: at(e.tree), vol: CREAK_VOL, rate: 0.8 }));
  w.on("oreHit", o => sfx.play("mine", { pos: at(o), vol: MINE_VOL, rate: 0.75 }));
  w.on("buildingProgress", b => sfx.play("hammer", { pos: at(b.door), vol: HAMMER_VOL, rate: juice.on ? 1 + 0.25 * Math.min(1, b.hits / b.need) : 1.1 }));   // 주스: 다 지어 갈수록 망치 음이 오름(1.0 → 1.25)
  w.on("buildingAdded", b => { if (ready) sfx.play("place", { pos: at(b.door), vol: PLACE_VOL }); if (b.door) w.grid.markDirty(b.door.x, b.door.z); });   // 문 앞 밟힌 땅 색(groundChunks.js)
  w.on("buildingRemoved", b => { if (b.door) w.grid.markDirty(b.door.x, b.door.z); });
  w.on("buildingMoved", ({ b, from }) => { sfx.play("place", { pos: at(b.door), vol: PLACE_VOL }); for (const d of [b.door, from.door]) w.grid.markDirty(d.x, d.z); for (const [x, z] of [...from.cells, ...b.cells]) w.grid.markDirty(x, z); });   // ↔ 옮기기: 문 앞 밟힌 땅 색 · 건물 밑 땅
  w.on("buildingDone", b => { sfx.play("done", { pos: at(b.door), vol: 0.4 }); sfx.chime([659, 784], 0.08, 0.2, { delay: 0.25 }); });   // 완공: 문 소리는 작게, 종은 0.25초 뒤(문에 묻히지 않게)
  w.on("fish", e => { sfx.splash(at(e.u), 0.8); if (e.fish.rarity !== "common" || e.fish.season) sfx.chime([880, 1175], 0.08, 0.15); });
  for (const ev of ["market", "bank", "foodSale", "granary"]) w.on(ev, e => sfx.play("coins", { pos: at(e.u || e.buyer), vol: 1, pri: 1 }));   // 마을 동전: 배경 일(최소 간격 × 배속)
  w.on("furnitureBought", e => sfx.play("bag", { pos: at(e.u) }));
  w.on("beachcomb", e => sfx.chime([1047, 1319], 0.07, 0.14));
  w.on("guestArrive", e => { if (e.n && !e.away) sfx.chime([196, 196, 262], 0.35, 0.16); });   // ⛵ 뱃고동 한 번(배가 들어올 때 · 화질 낮음처럼 연출 없이 닿아도). 다녀온 사이 편지에 적은 배는 조용 · 알림 줄 종(bell)은 겹치지 않게 안 씀
  w.on("wishDone", () => { if (!rewards) sfx.chime([784, 988, 1175, 1568], 0.1, 0.2); });   // 보상 화면(rewards)이 있으면 그쪽이 소리도 냄
  w.on("starUp", () => { if (!rewards) sfx.fanfare(); });
  w.on("unitAdded", () => { if (ready) sfx.summon(); });
  w.on("custom", e => { if (e.op === "undo") return; const p = at(e); if (e.op === "dig" || e.op === "fill") sfx.splash(p, e.op === "dig" ? 0.6 : 0.35);   // 꾸미기: 파기·메우기 첨벙, 놓기·옮기기 툭, 치우기 도끼(되돌리기는 tools.onUndoSound가 한 번만 냄)
    else sfx.play(e.op === "remove" ? "chop" : "place", { pos: p, vol: 0.55 }); });
}
// 사용자 제공 소품(가로등·야자수): 최고 품질·높음은 원래 모양, 그 아래는 가벼운 판(새로 만들어지는 것부터)
function applyAssetTier(c) {
  PROP_LOD.level = c.lod ?? 0;                                                    // 소품 텍스처 단계(4k·2k·1k)
  PROP_LOD.aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), [4, 4, 2, 1][c.lod ?? 0] ?? 1);   // 텍스처 이방성 필터(새로 받는 모델부터)
  drawDist = c.drawDist ?? 200; lastCull = 0; waterWin?.setSize(waterSize());   // 그리기 거리(보는 곳 둘레 반지름 = drawDist × 0.7), 끝은 안개로 가림(fitFog)
}
// 그리기 거리: 0.3초마다 나무·바위·건물·소품을 카메라와의 거리로 보이기/숨기기(멀리 있는 것은 그리지도, 그림자도 만들지 않음).
// 다른 코드가 쓰는 visible(쓰러진 나무 등)과 겹치지 않게 레이어로: 멀면 메쉬를 레이어 3으로 옮김(카메라·그림자는 레이어 0만 봄)
let drawDist = 200, lastCull = 0;
/** 물 깊이 창 크기(칸): 안개 끝(그리기 반지름 × 1.05)과 창 옮기는 단위(32칸)까지 덮게. 낮음 192 · 보통 256 · 높음 320 · 최고 448 */
const waterSize = () => Math.max(192, Math.ceil(2 * (drawDist * 0.7 * 1.05 + 32) / 32) * 32);
const farState = new WeakMap(), _cp = new THREE.Vector3();
function setFar(obj, far) {                                                       // 바뀔 때만 그 아래 메쉬 전부(모델이 늦게 붙어도 됨)
  if ((farState.get(obj) ?? false) === far) return; farState.set(obj, far);
  obj.traverse(o => { if (o.isMesh || o.isSprite || o.isPoints || o.isLineSegments) o.layers.set(far ? 3 : 0); });
}
/** 안개·카메라 먼 거리: 카메라에서 보는 곳까지 거리 + 그리기 반지름(멀리서 내려다봐도 보는 곳 둘레는 보이게) */
function fitFog() {
  const R = drawDist * 0.7, cd = camera.position.distanceTo(controls.target);
  scene.fog.near = cd + R * 0.45; scene.fog.far = cd + R * 1.05; const far = cd + R * 1.3 + 20; if (Math.abs(camera.far - far) > 2) { camera.far = far; camera.updateProjectionMatrix(); }
}
function cullFar(now) {
  fitFog();
  if (now - lastCull < 300 || !worldRoot) return; lastCull = now;
  // 보는 곳(화면 가운데) 둘레 R 안 + 카메라에서 너무 먼 작은 것은 뺌(멀리서 보면 점처럼 작아 보여도 그리기 호출은 같음): 소품·나무 1.3배, 건물 1.6배, 갈매미 1배
  const t = controls.target, cam = camera.position, R = drawDist * 0.7;
  const check = (obj, k) => { obj.getWorldPosition(_cp); const dt2 = (_cp.x - t.x) ** 2 + (_cp.z - t.z) ** 2, dc2 = _cp.distanceToSquared(cam), L = drawDist * k; setFar(obj, dt2 > R * R || dc2 > L * L); };
  if (moduleObjs) for (const o of moduleObjs.values()) check(o, 1.3);
  for (const v of buildingViews.views.values()) if (v.model) { check(v.holder, 1.6); if (v.ground) setFar(v.ground, farState.get(v.holder)); }   // 밑동 그늘 판은 장면에 따로 붙어 있어 건물과 같이 숨김(건물만 숨고 빈 땅에 그늘이 남지 않게)
  for (const v of unitViews.views || []) if (v?.g) check(v.g, 1.0);
}
// 그래픽 설정 5단계: 바뀌면 땅 상세도·소품·갈매미 그림자 거리를 다시 맞춤
let decor = null;
const quality = new Quality(renderer, sun, c => {
  applyAssetTier(c);
  daylight?.setLampLights(c.lampLights);
  if (setTerrainDetail(c.terrainSub, c.lodScale, c.farDrop) && world) world.grid.markAllDirty();
  unitViews?.setShadowDist(c.shadows ? c.gullShadowDist : 0);
  if (decor && worldRoot) { decor.dispose(); decor = new Decor(worldRoot, world, c.decor); seasonLook?.applyDecor(decor, world.season); }
  weatherViews?.setAmount(c.decor.density); leaves?.setAmount(c.decor.density); festaView?.setAmount(c.decor.density); footprints?.setCapacity(c.footprints);
  water.userData.setLite(c.waterLite);                                           // 낮음·성능 우선: 가벼운 물
  setFountainQuality(c);                                                         // 분수 물방울 수 · 가벼운 분수 물
});
setFountainQuality(quality.cfg);
const juice = new Juice({ scene, camera, renderer, sfx, quality, overlay });     // ✨ 게임 주스(render/juice.js): 들기·놓기·톡·짓기 쿵·완공·알 깨기의 손맛 · 효과 세기는 설정(html[data-juice])
water.userData.setLite(quality.cfg.waterLite); weatherViews.setAmount(quality.cfg.decor.density); leaves.setAmount(quality.cfg.decor.density); festaView.setAmount(quality.cfg.decor.density); footprints.setCapacity(quality.cfg.footprints);
let plazaKey = "";                                                            // 분수 둘레 둥근 돌길: 마지막으로 고른 분수 목록 열쇠(아래 loop)
function mount(w) {
  plazaKey = "";
  if (worldRoot) { scene.remove(worldRoot); chunks.dispose(); stream.dispose(); poolFor(worldRoot).dispose(); overlay.innerHTML = ""; }
  world = w; world.animateShape = false; worldRoot = new THREE.Group(); scene.add(worldRoot);   // 높이는 누르는 대로 바로 바뀜(스르르 효과는 끔)
  view = new ViewGrid(world.grid, world.seed);                                  // 끝없는 보기 격자: 시작 섬 안은 world.grid 그대로, 밖은 씨앗으로 생성(시뮬은 world.grid만 봄)
  chunks = new GroundChunks(worldRoot, view); chunks.sync(); stream = new ChunkStream(worldRoot, chunks, view);   // 바깥 땅 조각은 보는 곳 둘레만 올리고 내림
  waterWin = new WaterWindow(water, view, waterSize()); waterWin.update(controls.target, true); world.on("ground", () => { waterDirty = true; });   // 물 깊이 창(얕은 물빛·물거품): 보는 곳을 따라감
  buildingViews?.dispose(); buildingViews = new BuildingViews(worldRoot, world, overlay);
  world.maxGulls = quality.cfg.maxGulls ?? 20;                                  // 갈매미 상한은 화질 설정(population.js)
  world.maxGuests = quality.cfg.maxGuests ?? MAX_GUESTS; world.boatSkip = !!quality.cfg.boatLite;   // ⛵ 손님 상한·배 연출 생략도 화질 설정(boats.js)
  boatViews?.dispose(); boatViews = new BoatViews(worldRoot, world, overlay, charPool, { playAnim, walkScale: WALK_SCALE, speedBoost: SPEED_BOOST }); boatViews.setLite(world.boatSkip);   // ⛵ 손님 배·손님 갈매미·부두 배지
  pierDress?.dispose(); pierDress = new PierDress(worldRoot, world, charPool);    // ⭐ 별마다 부두가 바뀜(매인 배·간판·등불·아치·동상)
  fireworks?.dispose(); fireworks = new Fireworks(worldRoot, { lite: !!quality.cfg.boatLite }); fireworks.onBurst = e => { if (e.first) return sfx.chime([392, 523], 0.05, 0.05); sfx.play("fwPop", { pos: e.pos, vol: 0.4, rate: 0.6 + Math.random() * 0.3, rateVar: 0, delay: 0.1 + Math.random() * 0.3 }); };   // 🎆 ★5가 된 날 밤: 종은 그 밤 첫 불꽃에만(소리가 켜지기 전 불꽃이면 다음 불꽃에), 그 뒤는 부두에서 작은 펑
  unitViews = new UnitViews(worldRoot, world, charPool); unitViews.setShadowDist(quality.cfg.shadows ? quality.cfg.gullShadowDist : 0);
  lifeViews = new LifeViews(worldRoot, world, overlay); lifeViews.canTip = u => unitViews.canTip(u);
  lifeViews.onSay = (u, t, x, z) => sfx.gullVoice(u, t, { x, z });              // 🐣 말풍선이 새로 뜨면 「매앰」(가까이 볼 때만 · audio/sfx.js)
  gullTags = new GullTags(overlay); lifeViews.tagTop = i => gullTags.topOf(i); lifeViews.tagBlock = (i, x0, y0, x1, y1) => gullTags.block(i, x0, y0, x1, y1);   // 🏷️ 갈매미 이름표(render/nameTags.js) · 말풍선·🤧은 이름표 위로   // 물 줄 때 물방울은 손의 물뿌리개 끝에서
  sparkleView?.dispose(); sparkleView = new SparkleView(worldRoot);             // ✨ 반짝이(world.sparkles) · 주운 것은 위로 떠오르며 사라짐
  world.on("sparkleGone", s => { if (s.picked) sparkleView?.pop(s.id); });
  for (const ev of ["pet", "sparkleGone", "shiftStart", "shiftEnd", "dailyDone"]) world.on(ev, () => { if (hud) hud.nextAt = 0; });   // 👉 목표 줄 「다음 한 가지」: 한 일이 끝나면 다음 1초 갱신에서 바로 다시 고름(묵은 안내가 3초 남지 않게)
  storyFx.mount(world, worldRoot);
  dreams = new Dreams(world); poke = new Poke(world, 77); fuss = makeFuss(world);   // 👉 톡톡 콕 찌르기(units/poke.js: 성격별 반응·연타·삐침, 저장 안 함) · 🆘 깜짝 소동·착지 반응(units/fuss.js)
  dreamView?.dispose(); dreamView = new DreamView(worldRoot, overlay, () => buildingViews);   // 💤 꿈방울(밤에 자는 갈매미 위 · 톡 터뜨리면 잠꼬대, world/dreams.js)
  decor?.dispose(); decor = new Decor(worldRoot, world, quality.cfg.decor);   // 덤불·꽃·자갈(보기만, 양·모양은 그래픽 설정) + 꾸미기로 놓은 덤불·꽃(world.decor)
  // 나무·바위·광석·지형지물: 불러올 때 다 그리고, 꾸미기로 심기·치우기·옮기기·파기를 하면 그 하나만 만들고 뺌(다시 열지 않아도 보임)
  moduleViews?.dispose(); const mv = moduleViews = new ModuleViews(worldRoot, world), lv = lifeViews, mw = world; moduleObjs = mv.objs; lv.attachModules(moduleObjs);
  mv.onAdd = (m, o) => { lv.attachModule(m.id, o); if (mw.season) seasonLook.applyTree(m, o, mw.season); };   // 흔들기·쓰러지기 기준 + 지금 계절 잎 색
  mv.onRemove = id => lv.detachModule(id);                                        // 그루터기·움직임도 같이
  const waits = [buildingViews.ready, mv.ready.then(() => tintGround())];
  { const w = world, apply = s => { if (world === w) w.applyCharacterProfiles(s.chars, WALK_SCALE, RUN_SCALE); };   // 갈매미 몸 크기·걸음(목록을 받은 뒤 · 마을 시간은 갈매미를 다 받은 뒤에야 흐름)
    if (charPool.set) apply(charPool.set); else charPool.setReady.then(apply); }
  world.on("unitAdded", u => { hud?.setWorld(world); hud?.setSummon(world); if (tools?.mode === "build") hud.showMode("build", hud.lastBuild);
    if (!u.came) { const t = `🥚 ${josa(u.name, "이", "가")} 마을에 왔어요. ${u.tribe} 종족 ${josa(JOBS[u.job]?.name ?? u.job, "이에요", "예요")}`; if (juice.claim("summon") && juice.quiet("summon")) hud?.logNote(t, "good", noteTarget(u)); else hud?.status(t, { kind: "good", queue: true, at: noteTarget(u) }); }   // 손님에서 주민이 된 갈매미는 손님 카드 [좋아요]가 상태 줄로 대답 · 주스: 플레이어가 누른 소환만 알 깨기 + 카드가 보여 줌
    if (world.units.length <= 1) hud?.status(`🔍 ${SEARCH_TIP}`, { queue: true }); });
  world.winterYear = winterYearOf(daylight.now());                              // 첫 프레임의 마을 계산보다 먼저(첫눈을 본 겨울과 견줄 해)
  world.festKey = festivalKey(new Date());                                      // 계절 축제 열쇠: 진짜 기기 날짜로(설정의 계절 바꿔 보기·시간 배수와 상관없음)
  world.setSeason(seasonNow()); tintGround(); hookSounds(world);
  juice.mount(world, worldRoot, { buildingViews, unitViews, lifeViews, ui: () => ({ unitControl, tools, hud }), ready: () => ready });
  { const d0 = daylight.now(); if (world.isNight == null) world.isNight = (2 - sunPosition(d0).elev) / 8 > 0.5; world.hour ??= d0.getHours() + d0.getMinutes() / 60; }   // 첫 프레임 전에 밤인지·몇 시인지(tickClock과 같은 규칙): 저녁에 고른 부탁엔 밤 부탁이 낄 수 있음
  if (!world.units.length) world.greetDay = dailyKey(new Date());               // 갓 만든 섬: 첫 인사는 다음 날부터(첫날 안내를 가리지 않게)
  world.setDay(dailyKey(new Date()));                                           // 오늘의 부탁: 진짜 기기 날짜로(설정의 시간 배수·계절 바꿔 보기와 상관없음). 계절이 정해진 뒤에 고름
  // 알림 줄: 소식지와 같은 문장(news.js) + 알림에만 붙는 덧말. 차례로 보여 주는 알림(앞 알림·버튼 안내를 덮지 않음), 종류 = 색 띠
  // 플레이어 보상(ui/rewardFx.js rewardOf): 띠·큰 카드·+N이 크게 보여 주고 소리도 냄 → 알림 줄에는 안 띄우고 지난 알림에만(같은 소식 두 번 아님). small(세금·숙박비)은 알림 줄도 그대로
  rewards?.reset(); const mineR = world, big = (ev, arg) => !!rewards && !!hud && (rewardOf(ev, arg, world)?.tier ?? "small") !== "small";
  for (const ev of REWARD_EVENTS) world.on(ev, arg => { if (world !== mineR || !rewards) return;
    if (ev === "storyEnd" || (ev === "storyPiece" && arg?.id === "c4_reply")) return;   // 🗝️ 엔딩: 등대 연출 → 보름의 답장 편지를 닫은 뒤 큰 카드 하나(storyFx.onLetter)
    const r = rewardOf(ev, arg, world); if (r) rewards.push(r); });
  // 하루 알림 예산(newsAlerts.js makeBudget): 이야기 > 관계 > 소원 > 나머지. 넘친 소식은 지난 알림에만(소식지는 world가 그대로 실음)
  const budget = makeBudget();
  const post = (ev, text, kind, at) => { if (!hud) return; if (budget(ev, world.time)) hud.status(text, { kind, queue: true, at }); else hud.logNote(text, kind, at); };
  // 💬📞 개편 R2(설계 3-2): 손쓸 일·부탁·고마움은 그 갈매미·은행장이 1인칭 메시지로(대화방에 쌓임 + 예전에 알림 줄로 보이던 것만 섬 위 얼굴 띠 한 줄, 하루 예산 그대로),
  //  정말 급한 일과 이야기의 큰 순간은 📞 전화(실제 하루 2통, hud.ringCall). 글감은 월드가 낸 이벤트뿐(world/messages.js)
  const face = u => JOBS[u.job]?.icon ?? "🐦", mineM = world;
  /** 메시지 감을 대화방에 넣음. kind가 있으면 얼굴 띠(예산 안), 없으면 지난 알림에만. 감이 있었으면 true → 알림 줄은 안 띄움 */
  const sendMsg = (ev, arg, kind, text = null, quiet = false) => { if (!hud || world !== mineM) return false; const list = msgsFor(ev, arg, world); if (!list.length) return false;
    const now = Date.now(); let first = null; for (const m of list) { if (postMsg(world.msgs, m.room, m, now) && !first) first = m; }
    hud.drawBadges();
    if (quiet) return true;                                                        // 묶음 소식: 대화방에만(지난 알림은 아래 묶음 줄 하나가 맡음 — 갈매미마다 두 줄씩 쌓이지 않게)
    if (!first) { if (text) hud.logNote(text, kind || "info", noteTarget(arg)); return true; }   // 한 갈매미가 한 시간에 2통을 넘김: 대화방·띠엔 안 넣고 지난 알림에만(소식지엔 world가 실음)
    const meta = roomMeta(world, first.room, face), who = { room: first.room, face: meta.icon, name: meta.name };
    if (kind && budget(ev, world.time)) hud.status(first.text, { kind, queue: true, who }); else hud.logNote(`${meta.name}: ${first.text}`, kind || "info", { thread: first.room });
    return true; };
  /** 📞 전화를 맡김(오늘 2통이 남았을 때만). 맡겼으면 true */
  const tryCall = (ev, arg) => { if (!hud?.ringCall || world !== mineM) return false; const c = callFor(ev, arg, world); if (!c || !canCall(world.msgs, dailyKey(new Date()), ev)) return false; return hud.ringCall({ ...c, ev, arg }); };
  callSkip = call => { if (world === mineM) sendMsg(call.ev, call.arg, call.ev === "vaultShort" ? "warn" : "good"); };   // 바빠서 못 울린 전화·오늘 2통을 다 씀 → 할 말을 메시지로(hud.onCallSkip)
  // ☀️ 아침 모임 3줄: 그날(실제 날짜) 처음 첫 인사 때 은행장이 한 번(금고 · 물가나 주민 · 지금 손쓸 일 하나). 띠는 안 띄우고 💬 안 읽은 수만
  world.on("greet", () => { if (world === mineM && postDigest(world.msgs, world, dailyKey(new Date()), Date.now())) hud?.drawBadges(); });
  // 한 줄에 일 하나: 길안내·조언 덧말 없이 소식 문장만(누르면 그 갈매미·건물로 — 편의성 점검 5번). 선물 반응은 플레이어가 한 일의 대답 → 예산 밖
  const say = (ev, arg) => { if (quietAlert(ev, arg)) return; const n = newsFor(ev, arg, world); if (!n || !hud) return; const text = `${n.icon} ${n.text}`, at = noteTarget(arg);
    const kind = ev === "weather" ? (arg?.kind === "storm" ? "warn" : "info") : ev === "gift" ? (arg?.delta < 0 ? "warn" : "info") : ev === "season" || ev === "bondFade" ? "info" : "good";
    const r = routeOf(ev);                                                         // 개편 R2: 메시지·전화로 가는 소식은 알림 줄 대신
    if (r?.via === "call" && tryCall(ev, arg)) { hud.logNote(text, kind, at); return; }
    if (r && sendMsg(ev, arg, big(ev, arg) ? null : kind, text)) return;
    if (big(ev, arg)) { hud.logNote(text, "good", at); return; }
    if (ev === "gift") hud.status(text, { kind, queue: true, at }); else post(ev, text, kind, at); };
  for (const ev of ["vaultLow", "vaultShort", "vaultOk"]) world.on(ev, () => hud?.bumpVault());   // 금고 얼마 안 남음·바닥·다시 참: 위쪽 금고 칩을 한 번 흔듦
  // 섬 꾸미기: 낸 값·돌려받은 값은 금고 칩 옆에 잠깐(−6 · +2) · 높이 도구가 땅↔물 경계에서 막히면 까닭을 상태 줄에(한 획에 칸마다 오므로 같은 글은 1.5초에 한 번)
  world.on("custom", e => hud?.customSpent(e));
  world.on("monPrint", e => { hud?.vaultSpent(e.n, { count: true });
    const ph = document.getElementById("phone"), cover = ph && !ph.hidden ? ph.querySelector(".card")?.getBoundingClientRect() : null, at = document.body.classList.contains("inroom") ? null : mintFx.screenOf(world.bankB(), cover);
    mintFx.play(at, mintPlan({ n: e.n, first: mintFirstToday(e), calm: bankCalm(), onScreen: !!at, sinceLast: mintFx.sinceLast() })); });   // 🖨️ 찍어내기: 금고 칩 옆 +n(초록) + 숫자가 늘어남
  // 건축에서 금고 돈이 나감: 설계비(놓는 순간)·공사 한 바퀴 품삯 → 금고 칩 −n(합침)·숫자 줄어듦·빨간 글 + 공사장 위 표시. 밀리면 공사장 위 「💸 품삯 밀림」. 주문 공사(갈매미 돈)는 이벤트가 없어 안 뜸
  world.on("wage", e => { if (!e.b) return; hud?.vaultSpent(-e.n, { count: true }); spendFx.push(e.b, "wage", e.n); });   // b 없음 = 의원 진료 품삯(건축 아님)
  { const owed = "wageOwed"; world.on(owed, e => { if (e.b) spendFx.push(e.b, "owed", e.n); }); }   // 알림 줄 글은 ALERTS 표가 그대로 냄(여기는 공사장 위 표시만 — 같은 알림 두 번 아님)
  { let last = "", at = 0; world.on("customRefused", e => { const t = `🚫 ${e.reason}`, now = performance.now(); if (t === last && now - at < 1500) return; last = t; at = now; hud?.status(t); }); }
  // 금고·품삯·대출·세금·소환·반짝이·소지품·추위·옷·병·의원 알림: 표 하나(ui/newsAlerts.js ALERTS)로. 문장은 news.js, 색·덧말·소리·거르기는 표
  const gate = makeGate(), batches = new Map(), mine = world;
  const ring = (a, arg) => { const f = a.snd && ALERT_SND[a.snd]; if (f) f(arg?.u ? at(arg.u) : null); };
  for (const [ev, a] of Object.entries(ALERTS)) world.on(ev, arg => {
    if (world !== mine || !hud || quietAlert(ev, arg) || !gate(ev, arg, world.time)) return;   // quietAlert: 다녀온 사이 편지에 이미 적은 배(⛵ guestArrive away)는 줄을 안 띄우고 하루 한 줄도 안 씀
    const text = alertLine(ev, arg, world); if (!text) return;
    if (a.via === "call" && tryCall(ev, arg)) { hud.logNote(text, a.kind, a.app ? { app: a.app } : noteTarget(arg)); return; }   // 📞 개편 R2: 그날 처음 금고 바닥 = 은행장 전화
    if (a.via && a.batch) sendMsg(ev, arg, null, null, true);                                  // 묶음 소식(밀린 품삯 받음): 대화방엔 갈매미마다, 띠는 아래 묶음 한 줄 그대로
    else if (a.via) { const show = !big(ev, arg) && !advOnlyAlert(ev, VIEW.adv); if (sendMsg(ev, arg, show ? a.kind : null, text)) { if (show) ring(a, arg); return; } }   // 💬 그 갈매미·은행장 메시지 + 얼굴 띠(예전에 줄이 뜨던 때만)
    if (big(ev, arg)) { hud.logNote(text, a.kind, noteTarget(arg)); return; }                     // ✨ 반짝이 줍기 등: 보상 띠가 대신 보여 주고 소리도 냄
    if (advOnlyAlert(ev, VIEW.adv)) { hud.logNote(text, a.kind, a.app ? { app: a.app } : noteTarget(arg)); return; }   // 쉬운 보기: 물가·대출·품삯 속사정은 지난 알림에만(⚙️ 🔧 자세히 보기면 알림 줄에)
    if (!a.batch) { const at = a.app ? { app: a.app } : noteTarget(arg); if (a.now) hud.status(text, { kind: a.kind, at }); else post(ev, text, a.kind, at); ring(a, arg); return; }
    let b = batches.get(ev); if (!b) { b = { list: [], first: text }; batches.set(ev, b);
      setTimeout(() => { batches.delete(ev); if (world !== mine) return; const m = b.list.length > 1 && batchText(ev, b.list);
        post(ev, m ? `${m.icon} ${m.text}` : b.first, a.kind, m ? null : noteTarget(b.list[0])); ring(a, b.list[0]); }, BATCH_MS); }
    b.list.push(arg); });
  world.on("season", s => { tintGround(); say("season", s); });
  world.on("weather", e => say("weather", e));
  // 드문 하늘: 무지개·유성우가 시작될 때, 겨울 첫눈, 유성우 밤에 주운 별조각
  world.on("sky", e => { say("sky", e); sfx.chime(e.kind === "meteor" ? [988, 1319, 1568] : [659, 784, 988, 1175], 0.1, 0.14); });
  world.on("firstSnow", e => { say("firstSnow", e); sfx.chime([1175, 988, 784], 0.14, 0.12); });
  world.on("starPiece", e => { say("starPiece", e); sfx.chime([1319, 1568], 0.08, 0.14); });
  world.on("wish", e => { const { wish, u } = e, d = WISH_BY_ID[wish.id], text = `💭 ${u.name}: "${wishText(d, world, u, wish)}"`; if (!sendMsg("wish", e, "info", text)) post("wish", text, "info", noteTarget(u)); });   // 개편 R2: 소원은 그 갈매미 메시지 + 🎯 할 일 보기
  { const mineK = world;                                                         // 📸 끼룩: 큰일이 생기면 그 갈매미가 사진을 올림(world/kiruk.js, 한 마리가 실제 한 시간에 3장까지)
    for (const ev of KR.KR_EVENTS) world.on(ev, a => { if (world !== mineK || !ready || !world.kiruk) return; const now = Date.now(); let n = 0;
      const got = []; for (const c of KR.kirukFor(ev, a, world)) { const p = KR.kirukPost(world.kiruk, world, c, now); if (p) { n++; got.push(p); } } if (n) { kirukShootNow(got); hud?.drawBadges(); } }); }
  world.on("friendship", e => { say("friendship", e); if (e.stage >= 2) sfx.chime([659, 784, 988], 0.09, 0.16); });
  world.on("wishLost", ({ wish, u, def }) => post("wishLost", `💭 ${u.name}: "${wishText(def, world, u, wish)}" 소원은 접었어요`, "warn", noteTarget(u)));
  world.on("starUp", e => { say("starUp", e); if (tools?.mode === "build") hud.showMode("build", hud.lastBuild);
    // ⭐ 큰 순간: 부두에 그 별의 것이 하나씩 솟아남 + 상태 줄 「[보러 가기]」(카메라를 억지로 끌지 않음) · ★1은 섬 이름 바꾸는 법 한 줄
    pierDress?.grow(e.stars); const h = world.harbor?.();
    hud?.status(STAR_MOMENT.line, { kind: "good", at: h ? { x: h.x, z: h.z } : null, now: true });
    if (e.stars === 1) hud?.status(STAR_MOMENT.name, { kind: "info", queue: true, at: h ? { x: h.x, z: h.z } : null }); });
  world.on("beachcomb", e => say("beachcomb", e));
  // 🌟 변신: 시작하면 상태 줄 "[보러 가기]"(누르면 그 갈매미를 따라감 · 카메라를 억지로 끌고 가지 않음) · 끝나면 큰 카드(rewardFx)와 소식 · 자이언트 이사·집 기다림
  world.on("evolveStart", e => { if (unitControl?.follow !== e.u) hud?.status(`✨ ${e.u.name}에게 무슨 일이…? [보러 가기]`, { kind: "good", at: noteTarget(e.u), now: true }); sfx.chime([784, 988, 1319, 1568], 0.08, 0.12); });
  world.on("evolve", e => say("evolve", e));
  world.on("giantMove", e => say("giantMove", e));
  world.on("giantWait", e => say("giantWait", e));
  world.on("rename", e => say("rename", e));
  // 🗝️ 메인 스토리: 이야기 반짝이(누르면 그곳으로) · 조각·별씨·고침·엔딩·엽서(보상 카드가 크게, 알림은 지난 알림에) · 깜빡이는 대답
  world.on("storySpark", e => { say("storySpark", e); sfx.chime([988, 1319, 1760], 0.07, 0.14); });
  world.on("storyPiece", e => say("storyPiece", e));
  world.on("storySeed", e => say("storySeed", e)); world.on("storyPostcard", e => say("storyPostcard", e));
  world.on("storyRestore", e => say("storyRestore", e)); world.on("storyEnd", e => say("storyEnd", e));
  world.on("storyBlink", e => { if (e.first) say("storyBlink", e); });
  world.on("fish", e => { if (e.fish.season) say("fish", e); });
  // 수족관: 크기 기록(흔한 물고기의 첫 기록은 조용히) · 기증 · 기념 선물
  world.on("fishRecord", e => { if (!e.first || e.fish.rarity !== "common" || (e.up && e.medal >= 2)) say("fishRecord", e); if (e.up && e.medal >= 3 && !big("fishRecord", e)) sfx.chime([988, 1175, 1568], 0.09, 0.15); });
  world.on("medalGift", e => { say("medalGift", e); if (!big("medalGift", e)) sfx.chime([784, 988, 1175, 1568], 0.1, 0.18); });
  world.on("donate", e => { say("donate", e); if (!big("donate", e)) sfx.chime([784, 988, 1319], 0.09, 0.16); });
  world.on("donateGift", e => say("donateGift", e));
  // 선물 반응 · 하트 단계가 올라 받은 답례(답례가 뒤에 와서 알림 줄에 남음)
  world.on("gift", e => { say("gift", e); const warm = e.delta > 0 || e.item?.cat === "warm";
    if (e.tier || warm) sfx.chime(e.tier >= 2 ? [784, 988, 1175] : warm ? [784, 988] : [523], 0.08, 0.14);
    else sfx.chime([392, 330], 0.16, 0.14, { pri: 2 }); });   // 좋아하지 않는 선물: 낮게 내려가는 두 음(금고 바닥 low와 같은 가족 · 맑은 보상 종이 아님 · 고개 저음은 hud.onGift). 목도리는 정이 가득 차 더 안 올라도 반가운 선물이라 밝은 두 음
  // 🧳 떠나는 갈매미(world/leaving.js): 떠날 마음(까닭 + 누르면 그 갈매미로) · 마음을 고쳐 먹음 · 떠남(따라가던 갈매미면 카드·대화를 닫음)
  world.on("leaveWorry", e => { if (!e.away) { hud.status(`😟 ${josa(e.u.name, "이", "가")} 떠날까 고민 중이에요. ${e.text} [보러 가기]`, { kind: "warn", at: noteTarget(e.u), now: true }); sfx.chime([523, 440], 0.14, 0.12, { pri: 2 }); } });
  world.on("leaveStay", e => { if (!e.away) hud.status(`😊 ${josa(e.u.name, "이", "가")} 조금 더 지내 보기로 했어요`, { kind: "good", at: noteTarget(e.u), queue: true }); });
  world.on("unitRemoved", e => { gullTags?.reset?.(); if (!e.away) { if (unitControl.follow === e.u) unitControl.setFollow(null, true); if (talkView.cur?.u === e.u) talkView.close(true); } hud?.setWorld(world); hud?.setSummon(world); });   // 다녀온 사이(away)는 불러오는 중이라 카드·대화가 없음 · 이름표는 units 번호가 열쇠라 한 칸씩 당겨지므로 새로 만듦(떠난 자리에 옛 이름이 남지 않게)
  world.on("gullLeft", e => { if (!e.away) { hud.status(`🧳 ${e.text}`, { kind: "warn", now: true }); sfx.chime([659, 523, 392], 0.16, 0.14, { pri: 2 }); } });
  world.on("bondFade", e => say("bondFade", e)); world.on("bondBack", e => say("bondBack", e));   // 정이 옅어져 하트가 줄었음 · 다시 닿음(답례 없음)
  world.on("bondStage", e => { say("bondStage", e); if (!big("bondStage", e)) sfx.chime([659, 784, 988, 1319], 0.09, 0.16); });
  // 계절 축제의 날: 열림(색종이·팡파르) · 끝남(기념 가구)
  world.on("festival", e => { say("festival", e); sfx.fanfare(); });
  world.on("festivalEnd", e => { say("festivalEnd", e); if (!big("festivalEnd", e)) sfx.chime([784, 988, 1175, 1568], 0.1, 0.18); });
  world.on("wishDone", e => say("wishDone", e));
  // 오늘의 부탁: 하나 끝날 때마다 알림(같은 일의 다른 알림에 묻히지 않게 한 박자 늦게), 모두 끝나면 도장
  world.on("dailyDone", e => { const w = world; setTimeout(() => { if (world !== w) return;
    if (big("dailyDone", e)) { hud.logNote(e.all ? `📋 오늘의 부탁 세 개를 다 들어줬어요. 도장이 ${e.stamps}개가 됐어요` : `📋 오늘의 부탁 완료: ${e.req.text}`, "good"); return; }
    post("dailyDone", e.all ? "📋 오늘의 부탁을 다 들어주고 도장을 받았어요" : `📋 오늘의 부탁 완료: ${e.req.text}`, "good", null);
    sfx.chime(e.all ? [784, 988, 1175, 1568] : [880, 1175], 0.09, 0.15); }, 60); });
  if (tools) { Object.assign(tools, { world, chunks, stream, buildingViews }); tools.history = []; tools.redoStack = []; tools.onHistory?.(); tools.setMode("view"); hud.setWorld(world); unitControl.setFollow(null, true); world.instantBuild = hud.instantBuild; }   // 되돌리기 목록은 섬마다(다른 섬의 칸·꾸미기를 되돌리지 않게)
  return Promise.allSettled(waits);                 // 건물·나무를 다 그린 때(갈매미는 charPool.ready가 따로)
}
let callSkip = null;   // 📞 못 울린 전화를 메시지로(섬마다 mount가 새로 정함)
let tools = null, hud = null, rewards = null;   // rewards: 플레이어 보상 화면(ui/rewardView.js)
// 첫 화면: 모델을 다 받을 때까지 「불러오는 중」 화면(진행 막대)을 보여 주고, 그동안 마을 시간은 멈춤
//  · 갈매미(목록 chars.json + 9종)는 다 받을 때까지 기다림(90초에 포기하지 않음). 실패하면 1.5·4·10초 뒤 자동으로 다시 받고(gullLoad.js),
//    그래도 안 되면 까닭 한 줄 + [다시 시도](못 받은 것만 다시 받음, 새로고침 없이 이어서 시작)
//  · 건물·나무 등 다른 모델은 예전처럼 늦어도 90초면 넘어감(못 받은 것은 임시 모양)
const loadingEl = document.getElementById("loading"), loadBar = document.getElementById("loadBar"), loadText = document.getElementById("loadText");
const loadErr = document.getElementById("loadErr"), loadWhy = document.getElementById("loadWhy"), loadRetry = document.getElementById("loadRetry");
let ready = false, assetsOver = false;
// 갈매미 모델은 여기서 한 번만 받아 메모리(charPool.map)에 둠 — 섬(views.js)·방(room.js)은 이것만 씀(다시 받지 않음)
const propTools = loadTools(PROPS);
const charPool = new GullPool({ loadSet: loadCharacterSet,
  loadChar: (set, c) => loadCharacter(set.dir, c, propTools, set.dir.includes("gulls") ? quality.cfg.liteModel : quality.cfg.model) });
function drawLoading() {
  if (ready) return;
  const g = charPool.progress(), v = loadingView(g, loadProgress, assetsOver);
  loadBar.style.width = `${Math.round(v.frac * 100)}%`; loadText.textContent = v.text;
  if (v.failed) loadWhy.textContent = failReason(g, navigator.onLine);
  if (loadErr.hidden === v.failed) { loadErr.hidden = !v.failed; if (v.failed) loadRetry.focus({ preventScroll: true }); }   // 단추가 나오면 바로 Enter로 누를 수 있게
}
loadProgress.onChange = drawLoading; charPool.onChange(drawLoading);
loadRetry.onclick = () => charPool.retry();
addEventListener("keydown", e => { if ((e.key === "Enter" || e.code === "NumpadEnter") && !ready && !loadErr.hidden) { e.preventDefault(); e.stopPropagation(); charPool.retry(); } }, true);   // Enter = 다시 시도(초점이 어디든 · keys.js보다 먼저 받음 — keys.js는 키보드로 옮기지 않은 초점의 Enter를 막음)
charPool.start(); drawLoading();
// 저장: 이 브라우저에 1분마다·화면을 떠날 때 자동 저장, 다시 열면 이어서(저장이 없거나 망가졌으면 새 섬)
let lastSaved = 0, resumed = false, cloud = null;   // cloud: 계정 저장(ui/cloudView.js · systems/cloudClient.js)
function saveNow(quiet = true) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(world.serialize(Date.now()))); lastSaved = Date.now(); cloud?.touch(); if (!quiet) hud?.status("💾 이 브라우저에 저장했어요"); return true; }
  catch (e) { console.warn("저장 실패", e); if (!quiet) hud?.status("💾 저장하지 못했어요", { kind: "warn" }); return false; }   // 오류 글(e.message)은 콘솔에만(개발용 글이 알림에 보이지 않게)
}
let oldMap = false;
/** 갈매미 이름·모습을 나누기 전(gulls 표시 없음) 저장을 한 번만 따로 둠(<saveKey>.preGulls) — 옛 코드 기기와 섞여 잘못되면 되살릴 수 있게 */
function backupPreGulls(s, j) { try { if (j && !j.gulls && j.units?.length && !localStorage.getItem(SAVE_KEY + ".preGulls")) localStorage.setItem(SAVE_KEY + ".preGulls", s); } catch {} }
function loadSaved() { try { const s = localStorage.getItem(SAVE_KEY); if (!s) return null; const j = JSON.parse(s); backupPreGulls(s, j); if (j.grid?.kind !== "chunks" && j.grid?.w !== GRID_W) { oldMap = true; return null; } const w = World.fromJSON(j); return w.wild ? w : null; } catch (e) { console.warn("저장을 못 읽어 새 섬으로 시작", e); return null; } }   // 지도 크기가 바뀐 예전 저장은 새 섬으로
const savedWorld = loadSaved(); resumed = !!savedWorld;
/** 다녀온 사이 편지: 저장한 때부터 지금까지 지난 실제 시간(기기 시계 그대로 → 설정의 시간 배수와 상관없음)을 월드에 넘겨 가볍게 쳐 주고, 편지 글을 만듦.
 *  섬을 올린(mount) 뒤에 부름(계절이 정해진 뒤). 10분이 안 지났거나 예전 저장(시각 없음)이면 null. */
function welcomeBack(w) {
  if (!w.savedAt) return null;
  const news = newsPages(w.newsLog, 3)[0]?.heads ?? [], r = w.applyAway(Date.now() - w.savedAt); w.savedAt = null;   // 같은 저장으로 두 번 쳐 주지 않게
  if (!r) return null;
  w.boatClock = clockOf(new Date()); w.awayLeft = [];                              // ⛵ 꺼 둔 동안 지나간 배·떠날 준비가 된 손님: 편지에 적고 알림 줄엔 다시 안 띄움
  const came = w.stepBoats(0, { away: true }), left = w.awayLeft; w.awayLeft = null;
  const mail = takeMail(w.fame, w.boatClock.key);                                 // 💌 손님 엽서: 다음 날 이후 편지에 한 장(밀린 것은 다음 편지로)
  saveNow();                                       // 쳐 준 것을 바로 저장: 저장 전에 다시 불러와도 편지·낚은 물고기를 또 받지 않게
  const wishes = w.wishes.map(x => { const u = w.units.find(o => o.unitId === x.unitId), d = WISH_BY_ID[x.id]; return u && d ? { uid: u.unitId, who: u.name, icon: d.icon || "", text: wishText(d, w, u, x) } : null; }).filter(Boolean);
  const letter = awayLetter(r, { post: !!w.postB(), news, wishes }), extra = awayGuestLines(came, left, mail, w.fame.islandName);
  if (extra.length) { letter.lines = letter.lines.filter(l => !/^별일 없이/.test(l)); letter.lines.splice(1, 0, ...extra); }   // 손님 소식이 있으면 「조용했어요」 줄은 뺌
  // 🖼️ 화면엔 글 대신 큰 그림 타일(ui/awayTiles.js) — 글 줄(lines)은 화면 읽기 프로그램용으로만 남김
  const tiles = awayLetterOf(r, { ...awayCtxOf(w, { jobIcon: u => JOBS[u.job]?.icon ?? "", harbor: findHarbor(w) }), wishes, came, left, mail, mailText: mail ? postcardLine(mail, w.fame.islandName) : "" });
  return { ...letter, ...tiles, onClose: greetSoon };                             // 편지를 닫으면 오늘의 첫 인사
}
/** 💛 오늘의 첫 인사(World.greetToday): 실제 날짜마다 한 번, 갈매미가 은행 문 앞으로 와서 작은 물건을 줌. 보상 띠(rewardFx greet)가 알림을 맡음 */
function greetSoon() { const w = world, hi = ready && w.doorHello?.(); setTimeout(() => { if (ready && world === w) { w.greetToday(dailyKey(new Date())); w.doorGull = null; } }, hi ? 3500 : 600); }   // 기다리던 갈매미가 먼저 한마디(doorHello) → 첫 인사
const firstLoad = mount(savedWorld || World.create(7, Math.random, { wild: true }));   // 넓은 섬: 자연 + 공식은행 + 다 지은 작은 집 한 채(갈매미 0) → 🥚 소환으로 첫 갈매미 목수(집 한 채) → 건축가는 구제 규칙으로 집이 없어도 둘째로(population.js)
const backLetter = savedWorld ? welcomeBack(world) : null;                        // 다 불러온 뒤에 보여 줌
setInterval(() => { if (ready && !document.hidden) saveNow(); }, 60000);
addEventListener("visibilitychange", () => { if (document.hidden && ready) saveNow(); });
addEventListener("pagehide", () => { if (ready) saveNow(); });
tools = new Tools({ world, scene, camera, dom: renderer.domElement, controls, chunks, buildingViews, onStatus: (t, opt) => hud?.status(t, opt || undefined) });
const twoFinger = new TwoFinger({ dom: renderer.domElement, camera, controls });   // 두 손가락: 비틀면 돌리기, 벌리면 확대
viewCam = new ViewCam({ camera, controls, mode: viewPref, portrait }); viewCam.init(); fitView();   // 가까운 비스듬히: 35°·30 m(가로 26 m)·90° 돌리기, 확대 9~55 m
twoFinger.onTurn = dir => { if (viewCam.turn(dir)) hud?.turnFx(dir); };         // 가까운 비스듬히(둘러보기·건설 모드 같음)에서 두 손가락을 45° 넘게 비틀면 90° 돌리기(화면 돌리기 알약의 화살표도 살짝 돎)
const lockView = () => { tools.viewLock = twoFinger.lock = viewCam.locked; tools.applyControls(); };
const buildingThumbs = new BuildingThumbs(renderer);                            // 건설 갤러리의 건물 사진
tools.stream = stream; lockView();                                         // 처음부터 조작 배치 적용(터치: 한 손가락 = 옮기기, 두 손가락 = 돌리기·확대 · 가까운 비스듬히는 왼쪽 끌기도 옮기기)
hud = new Hud({ tools, world,
  onSave: () => saveNow(false),
  onLoad: () => { try { const s = localStorage.getItem(SAVE_KEY); if (!s) return hud.status("저장한 섬이 없어요"); mount(World.fromJSON(JSON.parse(s))); hud.status("불러왔어요"); const L = welcomeBack(world); hud.showLetter(L); if (!L) greetSoon(); } catch (e) { console.warn("불러오기 실패", e); hud.status("💾 불러오지 못했어요", { kind: "warn" }); } },
  onReset: () => { mount(World.create(Math.floor(Math.random() * 1e6), Math.random, { wild: true })); cloud?.markReplace(); saveNow(); hud.setSummon(world); hud.status("새 섬을 만들었어요. 📞 전화에서 🥚 새 갈매미를 불러 보세요"); },
});
hud.onCallSkip = c => callSkip?.(c);   // 📞 개편 R2
// 건설 모드에 들어가고 나와도 카메라는 그대로(플레이 시점 하나): 조작 배치만 tools.applyControls가 도구에 맞춤. 화면(HUD)은 hud.showMode가 맡음
hud.onViewTurn = dir => viewCam.turn(dir); hud.thumbs = buildingThumbs;
const gullPhotos = new GullPhotos(renderer, charPool); gullPhotos.styleOf = () => toon.style; hud.photos = gullPhotos;
setAvPhoto(uid => {                                                               // 📸 메시지·연락처 얼굴도 끼룩 프로필 사진: 찍어 둔 게 있으면 바로, 없으면 찍어 달라 하고 다 되면 그 자리 얼굴만 바꿈
  const p = world?.kiruk?.prof?.[uid]; if (!p) return null; const key = KR.krProfKey(uid, p), url = gullPhotos.peek(key); if (url) return url;
  gullPhotos.request(key, p.ph, KR_PROF_PX).then(src => avSwap(uid, key, src));
  return null; });
function avSwap(uid, key, src) {                                                  // 📸 찍힌 프로필 사진으로 지금 보이는 얼굴을 바꿈(그 사이 프로필이 또 바뀌었으면 그대로 둠)
  const p = world?.kiruk?.prof?.[uid]; if (!src || !p || KR.krProfKey(uid, p) !== key) return;
  for (const el of document.querySelectorAll(`[data-avu="${CSS.escape(uid)}"]`)) { const old = el.querySelector(":scope > svg, :scope > img.m-avimg"); if (!old) continue;
    if (old.tagName === "IMG") { old.src = src; continue; } const im = document.createElement("img"); im.className = "m-avimg"; im.alt = ""; im.src = src; old.replaceWith(im); } }
gullPhotos.env = {                                                               // 📸 끼룩 사진은 진짜 섬에서 찍음(render/gullPhotos.js shootReal)
  get scene() { return scene; }, get toon() { return toon; }, ok: () => !!ready && !!world,
  hide: ids => { const hid = []; if (unitViews?.views && world) world.units.forEach((u, i) => { if (ids.includes(String(u.unitId))) { const g = unitViews.views[i]?.g; if (g?.visible) { g.visible = false; hid.push(g); } } }); return () => { for (const g of hid) g.visible = true; }; },
  open: (wx, wz, wy) => { const g = world?.grid; if (!g) return true; const x = Math.floor(wx / CELL + GRID_W / 2), z = Math.floor(wz / CELL + GRID_H / 2); if (!g.inBounds(x, z)) return true;
    const c = g.get(x, z); if (!c) return true; if (c.occupiedId) { const o = g.occupants.get(c.occupiedId); if (!o?.walkable) return false; } return (c.elevation ?? 0) < wy - 0.25; } };
const kirukShootNow = (posts, profIds) => {                                       // 📸 올린 그 순간의 섬을 바로 찍어 둠(그림은 메모리에만: 다시 열면 같은 자리에서 다시 찍음)
  for (const p of posts || []) gullPhotos.request(KR.krPostKey(p), p.ph, KR_POST_PX);
  for (const id of profIds || []) { const uid = String(id), pf = world?.kiruk?.prof?.[uid]; if (!pf) continue; const key = KR.krProfKey(uid, pf); gullPhotos.request(key, pf.ph, KR_PROF_PX).then(src => avSwap(uid, key, src)); } };   // 📸 끼룩 사진(render/gullPhotos.js): 섬과 같은 갈매미 모델·그림체   // 화면 돌리기 알약 · Z X: 가까운 비스듬히(둘러보기·건설 모드)에서 90°
hud.onCamMode = m => { if (!viewCam.setMode(m)) return viewCam.mode; saveViewPref((k, v) => localStorage.setItem(k, v), m); fitView(); lockView(); hud.setCamMode(m);
  hud.status(m === "near" ? "시점: 가까운 비스듬히 · 아래 화면 돌리기 단추나 Z X 키로 90°씩 돌려요" : "시점: 자유 회전 · 끌어서 돌리고 기울여요", { kind: "info" }); return m; };
hud.setCamMode(viewCam.mode);
const unitControl = new UnitControl({ dom: renderer.domElement, camera, controls, tools, getWorld: () => world, getUnitViews: () => unitViews,
  onStatus: t => hud.status(t), onFollow: u => { hud.showFollow(u); world.watchId = u ? u.unitId : null; } });
unitControl.restLen = () => viewCam.restLen(portrait());                        // 따라가기를 그만두면: 가까운 비스듬히는 기본 거리(30 m·26 m)로, 자유 회전은 다가가기 전 거리로
// 찌 당기기(같이 낚시하기): 따라가는 갈매미에게 입질(❗)이 왔을 때 🎣 당기기! 버튼이나 스페이스 키
const tugNow = () => { const u = unitControl.follow; if (!u || !world.tugFloat(u)) return false; hud.showTug(false); hud.status(`영차! ${josa(u.name, "과", "와")} 같이 당겼어요`); return true; };
hud.onTug = tugNow;
// 선물 · 쓰다듬기(선물 알림은 월드가 알려 줌: gift · bondStage). 간직하기 단추는 없앰(내 주머니는 상인이 팔지 않음 — 옛 섬 규칙 world.toggleKeep은 그대로)
hud.onGift = (u, id) => { const r = world.giveGift(u, id); if (r && !(r.delta > 0) && r.tier < 2 && r.item?.cat !== "warm") juice.giftNo(u, r.tier === 0); return r; };   // 좋아하지 않는 선물: 고개 저음(꺼리는 것은 bonk도) — 주스는 world.on 줄에서 부르지 않음(juicerules 정적 검사).
// 목도리는 정이 가득(BOND_MAX)이라 더 안 올라도 "따뜻해, 고마워!"라서 고개를 젓지 않음(말과 몸짓이 엇갈리지 않게)
// 도장 가게(오늘의 부탁을 모두 들어주고 받은 도장으로 한정 가구나 귀한 선물 사기)
hud.onStampBuy = id => { const ok = world.buyStamp(id);   // 산 물건은 보상 카드(stampBuy → rewards)가 크게 보여 줌 · 알림은 지난 알림에만
  if (ok) hud.logNote(stampBuyText(id, ok, josa), "good"); else hud.status(stampBuyText(id, ok, josa)); return ok; };   // 가구·귀한 선물 둘 다(예전엔 가구 표만 찾아 선물을 사면 TypeError)
// 🫧 꿈 가게(ui/dreamShopView.js · world/dreamShop.js): 꿈 가구 · 소원 바꾸기·미리보기 · 손님 배 부르기 / 갈매미 상세의 변신 엿보기·기울이기
hud.onDream = (act, arg) => {
  const r = act === "buy" ? world.buyDream(arg) : act === "swap" ? world.dreamSwapWish(arg) : act === "peek" ? world.dreamPeekWish() : act === "boat" ? world.dreamCallBoat() : null;
  const ok = act === "buy" ? !!r : !!r?.ok, t = dreamActText(act, r, { id: arg, josa, w: world }); if (!t) return ok;
  if (ok && act === "buy") hud.logNote(t, "good"); else hud.status(t, { kind: ok ? "good" : "info" });   // 산 가구는 보상 카드(dreamBuy → rewards)가 크게 보여 줌
  if (ok) sfx.chime([659, 784, 988], 0.1, 0.08); return ok;
};
hud.onDreamEvo = (u, act, form) => { const r = act === "peek" ? world.dreamEvoPeek(u.unitId) : act === "tilt" ? world.dreamEvoTilt(u.unitId, form) : null;
  const t = dreamActText(act === "peek" ? "evoPeek" : "evoTilt", r, { josa, w: world }); if (t) hud.status(t, { kind: r?.ok ? "good" : "info" }); if (r?.ok) sfx.chime([659, 784, 988], 0.1, 0.08); return !!r?.ok; };
// 쓰다듬기는 횟수 제한 없이 짧은 쉬는 시간(bond.js PET_COOL_MS, 실제 시간): 안내 글에도 남은 횟수·초 같은 숫자는 없음(♥ 둘레 동그라미로 보여 줌)
hud.onPet = u => { const r = world.pet(u), j = juice.pet(u, r, !!poke?.sulking(u)); if (r.ok && !j) sfx.chime([880, 1047], 0.06, 0.1);
  if (r.ok) unitViews?.blushOn(u, bondStage(u.bond) >= 2 ? 3.5 : 2.5);          // ☺️ 쓰다듬으면 볼이 발그레(정이 ♥♥ 넘으면 더 오래)   // 주스: 몸 출렁·하트·pat 진동·나무 종이 「쓰다듬었어요」를 대신함
  if (r.ok && !r.thanks.length) { if (r.bond && r.bondLeft === 0) hud.status(j ? "♥ 오늘 정은 가득 들었어요. 그래도 쓰다듬으면 좋아해요" : `♥ ${josa(u.name, "을", "를")} 쓰다듬었어요. 오늘 정은 가득 들었어요. 그래도 쓰다듬으면 좋아해요`); else if (!j) hud.status(`♥ ${josa(u.name, "을", "를")} 쓰다듬었어요`); }
  else if (!r.ok) hud.status(r.reason === "cool" ? `${josa(u.name, "은", "는")} 잠깐 쉬는 중이에요. 하트 둘레 동그라미가 다 차면 또 쓰다듬어 줘요` : `지금은 ${josa(u.name, "을", "를")} 쓰다듬을 수 없어요`);
  return r; };
addEventListener("keydown", e => { if (e.code !== "Space" || e.repeat || e.target?.tagName === "INPUT" || inRoom()) return; if (tugNow()) e.preventDefault(); });
// 집 꾸미기(방 화면): 섬 화면 대신 방을 그림. 마을 시간은 계속 흐름
const roomView = new RoomView({ renderer, onExit: () => hud.status("집에서 나왔어요") });
// 🚪 카페·병원 들여다보기(render/peek.js): 섬에서 그 건물의 문을 톡 → 안을 3D로(아래 판 없음 · 머리 아이콘·말풍선). 안 모양은 world/interiors.js(저장 안 함)
const peekLog = new PeekLog();
const peekView = new PeekView({ renderer, log: peekLog, onExit: () => hud.status("🚪 밖으로 나왔어요") });
function inRoom() { return roomView.isOpen || peekView.isOpen; }
roomView.onShop = () => hud.openStampShop();                                     // 가구 없는 방: 🏵️ 도장 가게 바로가기(편의성 점검 10번)
hud.leaveRoom = () => { if (roomView.isOpen) roomView.close(); if (peekView.isOpen) peekView.close(); };                 // 알림 눌러 그곳으로: 방 안이면 먼저 나옴
// ✨ 화면 밖 반짝이 방향 표시(편의성 점검 11번): 가장자리 화살표 · 누르면 그쪽으로(따라가기는 풀되 거리는 그대로)
const sparkleEdge = new SparkleEdge({ box: document.getElementById("sparkEdge"), camera, controls, getWorld: () => world,
  onGo: () => { unitControl.setFollow(null, true); hud.houseCard(null); hud.status("✨ 반짝이 쪽으로 왔어요 · 반짝이를 톡 눌러 주워요", { kind: "info" }); } });
function edgeBox(W, H) {                                                          // 화살표를 둘 네모: 위 칩 묶음 아래 ~ 아래 🔨·📱 줄 위
  const chipR = document.getElementById("chips").getBoundingClientRect(), phoneR = document.getElementById("phoneBtn").getBoundingClientRect();
  return { l: 26, r: W - 26, t: Math.min(H / 2, chipR.bottom + 26), b: Math.max(H / 2, (phoneR.height ? phoneR.top : H - 70) - 26) };
}
roomView.daylight = daylight; peekView.daylight = daylight;                                                   // 방 조명이 바깥 시간대(daylight.glow)를 따름
sfx.listener = { target: controls.target, camera };
tools.onEdit = kind => { if (kind !== "nature") sfx.play(kind === "height" ? "dig" : "paint", { vol: 0.5 }); };   // 자연·지형은 월드 custom 이벤트가 소리를 냄
tools.onUndoSound = () => sfx.play("undo", { vol: 0.6 });
tools.seedAt = (x, z) => decor ? decor.seedAt(x, z) : true;                   // 🪓 치우기: 씨앗 소품이 보이는 칸만
peekView.onSound = n => sfx.play(n, { vol: 0.6 });
roomView.onSound = n => n === "no" ? sfx.no() : n === "step" ? sfx.step("room", null, { night: world.isNight === true }) : sfx.play(n, { vol: 0.6 });   // step: 방 안 갈매미 발소리(방 바닥)
hud.sfx = sfx; hud.initSound?.();
addEventListener("pointerdown", e => { if (e.target.closest?.("button")) sfx.play("click", { vol: 0.18 }); }, true);   // 버튼 누를 때 작은 소리
const minimap = new Minimap({ getWorld: () => world, camera, controls });   // 넓은 지도: 미니맵(누르면 그곳으로)
// 키보드·포인터 층(Esc 단계 닫기 · 열린 창 뒤로 키 안 새게 · 단축키 · 툴팁) + 새 섬·불러오기 확인창은 hud.confirm
hud.hasSave = () => { try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; } };
// ☁️ 계정 저장: 💾 저장 앱 맨 위 카드. 받은 계정 섬은 여기서 올림(다녀온 사이 편지는 계정 판마다 한 번만 — cloudSync.awayFor)
cloud = installCloud({ hud, saveKey: SAVE_KEY, gridW: GRID_W, getWorld: () => world, saveLocal: () => saveNow(), fromJSON: j => World.fromJSON(j),
  mountPulled: (w, awayBase) => { mount(w); world.savedAt = awayBase; hud.setSummon(world); const L = welcomeBack(world); hud.showLetter(L); if (!L) greetSoon(); saveNow(); } });   // 받은 섬을 바로 이 기기에도(savedAt 새로 → 다시 열어도 보상 두 번 없음)
// 🎟️ 판(무료·유료)과 ⏩ 배속(유료판 전용, 마을 진행 ×1·×2·×3). 판은 systems/edition.js 한 곳에서만 읽고 씀(지금은 설정에서 고름, 나중엔 계정 값이 우선)
const edition = createEdition();
sfx.speedOf = () => edition.speed;                                                 // 배경 일 소리의 최소 간격 × 배속
hud.edition = edition; hud.syncEdition();
edition.onChange(() => hud.syncEdition());
roomView.chars = charPool; peekView.chars = charPool;                                                      // 방 안 갈매미 모델(같은 메모리 캐시를 복제해 씀)
hud.onDecorate = (b, furn = null) => { unitControl.setFollow(null, true); roomView.open(world, b); if (furn && FURNITURE[furn] && roomView.isOpen) roomView.startPlace(furn); };   // 🎒 배낭에서 가구를 골라 왔으면 그 가구를 놓을 자리 고르기부터
// 💬 이야기(개편 R11, 설계 3-10): 카드 💬 이야기 · 대화방 👋 만나러 가기 · 📞 전화 걸기 · 집 방과 들여다보기 안에서 갈매미 누르기 → 같은 대화 화면(ui/talkView.js).
//  섬은 그대로 그리고 카메라만 갈매미 앞으로(render/talkFocus.js), 끝나면 보던 시점으로. 이야기하는 갈매미만 제자리에 서서 카메라를 봄(u.talkHold, 저장 안 함)
const islandTalk = new TalkFocus(camera, controls.target, { roots: () => (worldRoot ? [worldRoot] : []) });   // 가림 살피기: 땅·건물·나무·소품·다른 갈매미(이야기하는 갈매미만 self로 뺌)
islandTalk.onDone = () => { controls.enabled = true; fitView(); };
const talkView = new TalkView({ getWorld: () => world, gate: hud.gate, sfx,
  onClose: k => { const u = k.u; if (u) { u.talkHold = false; if (k.anim !== undefined) { u.anim = k.anim; } }
    if (k.prevFollow !== undefined && unitControl.follow === u && k.prevFollow !== u) unitControl.setFollow(k.prevFollow && world.units.includes(k.prevFollow) ? k.prevFollow : null, true);
    if (k.mode === "call" && world.msgs && u && world.units.includes(u)) { const meta = { room: gullRoom(u), name: u.name, icon: "📞", topic: "내가 건 전화" }, now = Date.now();
      if (k.c.asleep) logOutCall(world.msgs, meta, false, now, "쿨쿨… 자느라 전화를 못 받았어. 일어나면 이야기하자");
      else { logOutCall(world.msgs, meta, true, now, `통화했어요. ${k.log.find(t => t && !t.startsWith("여"))?.replace(/[.!?~]+$/, "") || "반가웠어"}`); markSeen(world.msgs, gullRoom(u)); }
      hud.badgeKey = null; hud.drawBadges?.(); } } });
hud.talkView = talkView;
const gullFeet = u => new THREE.Vector3(toWorldX(u.x), u.y, toWorldZ(u.z));
/** 섬 위 카메라 맡기기: 갈매미가 카메라 쪽을 봄(앉았거나 자면 그대로) */
const islandCam = { start(u, o = {}) {
  const p = gullFeet(u), dir = camera.position.clone().sub(p).setY(0), far = dir.length() > 30, turn = !o.asleep && u.state !== "Sit";
  if (!turn && u.state === "Sit") dir.set(Math.sin(u.heading || 0), 0, Math.cos(u.heading || 0));
  const uv = unitViews?.views.find(v => v.g.userData.unitId === u.unitId), root = uv?.ch?.root;   // 보이는 모델 키(큰 모습도 머리까지)
  unitControl.zoom = null; controls.enabled = false;
  const d = islandTalk.start(p, root ? modelH(root, u.height ?? 0.8) : u.height ?? 0.8, dir, { snap: far, still: u.state === "Sit", self: uv?.g || null });   // 가리지 않는 자리를 고름
  if (turn) u.heading = Math.atan2(d.x, d.z); },                                // 서 있으면 고른 카메라 쪽을 봄
  end() { islandTalk.end(); } };
/** 방·들여다보기 안 카메라 맡기기 */
const viewCamOf = rv => ({ start(u) { rv.talkStart(u.unitId); }, end() { rv.talkEnd(); } });
let talkWait = null;                                                              // 방을 막 열었을 때: 그 갈매미 모델이 방에 붙을 때까지 기다렸다 시작
/** 이야기 열기. mode: "face" 마주 보기 · "call" 📞 내가 건 전화 · "room"·"peek" 방 안에서 누름 */
function startTalk(u, mode = "face") {
  if (!u || !world.units.includes(u) || !ready) return false;
  if (!hud.phone.hidden) hud.closePhone(); hud.houseCard?.(null);
  if (talkView.isOpen) talkView.close(true);   // 앞 이야기를 먼저 닫음: 같은 갈매미에게 다시 걸 때 open() 안의 close가 새로 건 talkHold를 풀지 않게
  const b = u.insideBuildingId != null ? world.buildings.get(u.insideBuildingId) : null, asleep = isAsleep(u), bname = b ? BUILDINGS[b.defId]?.name || "건물" : "";
  const hold = () => { if (!asleep) { u.talkHold = true; } };
  // 📞 내가 건 전화(사용자 요청): 카메라를 움직이지 않고 걸려 온 전화와 같은 통화 카드로(ui/talkView.js #talkCall). 대사·고르기·정·자는 갈매미 규칙은 같은 talkView
  //  걸려 온 전화 띠가 떠 있으면 먼저 정리(받던 중이면 받은 전화로, 울리던 중이면 못 받은 전화로) → 같은 자리에 카드 두 장이 겹치지 않음. 그 뒤로는 talkView가 판(gate)을 잡아 새 전화가 기다림
  if (mode === "call") {
    if (hud.callCur) hud.callEnd(true);
    const where = asleep ? (bname ? `💤 ${bname} 안에서 자는 중` : "💤 자는 중") : bname ? `${bname} 안에서 받았어요` : inRoom() ? "밖에서 받았어요" : "";
    if (!asleep) u.talkHold = true;
    const ok = talkView.open(u, { mode: "call", cam: null, where }); if (!ok) u.talkHold = false; return ok;
  }
  const open = (cam, where = "") => { const prev = u.anim; hold(); if (cam === islandCam && !asleep && u.state !== "Sit") u.anim = "Idle";
    const ok = talkView.open(u, { mode: "face", cam, where }); if (ok && talkView.cur) talkView.cur.anim = cam === islandCam && !asleep && u.state !== "Sit" ? prev : undefined; else u.talkHold = false; return ok; };
  if (b) {
    const inThis = (roomView.isOpen && roomView.b === b) ? roomView : (peekView.isOpen && peekView.b === b) ? peekView : null;
    if (inThis) return open(viewCamOf(inThis));
    // 마주 보러 가기: 그 건물 안으로 들어가 이야기(집 = 방, 공공 건물 = 들여다보기). 못 들어가는 건물이면 얼굴 판
    hud.leaveRoom(); if (tools.mode !== "view") tools.setMode("view");
    if (BUILDINGS[b.defId]?.house && world.isDone(b)) { unitControl.setFollow(null, true); roomView.open(world, b); talkWait = { u, rv: roomView, t: 0 }; return true; }
    if (canPeek(world, b) && openPeek(b)) { talkWait = { u, rv: peekView, t: 0 }; return true; }
    return open(null, `${bname} 안에 있어요`);
  }
  if (inRoom()) hud.leaveRoom();
  if (tools.mode !== "view") tools.setMode("view");
  const prevFollow = unitControl.follow;                                          // 끝나면 따라가기도 전처럼(전화·만나러 가기 뒤 카메라가 그 갈매미 쪽으로 다시 끌려가지 않게 — R11 검토)
  if (prevFollow !== u) unitControl.setFollow(u, true);
  const ok = open(islandCam); if (ok && talkView.cur) talkView.cur.prevFollow = prevFollow; else if (prevFollow !== u) unitControl.setFollow(prevFollow, true);
  return ok;
}
/** 방을 연 뒤 매 프레임: 갈매미가 그 층에 보이면 이야기 시작(2초 안에 안 보이면 얼굴 판으로) */
function stepTalkWait(dt) {
  const w = talkWait; if (!w) return; if (!w.rv.isOpen || !world.units.includes(w.u)) { talkWait = null; return; }
  const v = w.rv.gulls.get(w.u.unitId); w.t += dt;
  if (v?.root?.parent) { talkWait = null; if (w.rv === roomView && roomView.life.get(w.u.unitId)?.li !== roomView.li) roomView.setLevel(roomView.life.get(w.u.unitId).li); startTalk(w.u, "face"); return; }
  if (w.rv === roomView && w.t > 0.3) { const G = roomView.life.get(w.u.unitId); if (G && G.li !== roomView.li) roomView.setLevel(G.li); }   // 다른 층에 있으면 그 층으로
  if (w.t > 2) { talkWait = null; const u = w.u, bd = world.buildings.get(u.insideBuildingId); if (!isAsleep(u)) u.talkHold = true;   // 안 보이면 얼굴 판(만나러 가기라 통화 카드가 아님)
    if (!talkView.open(u, { mode: "face", cam: null, where: bd ? `${BUILDINGS[bd.defId]?.name || "건물"} 안에 있어요` : "" })) u.talkHold = false; }
}
hud.onTalk = (u, mode) => startTalk(u, mode);
roomView.onTalk = id => { const u = world.units.find(o => o.unitId === id); if (!u) return; if (isAsleep(u)) { const r = poke?.poke(u, null); const m = rouseMsg(u, r); roomView.status(m || r?.line || ""); return; } startTalk(u, "face"); };   // 💤 자는 갈매미를 누르면 깨우기(2026-12-11)
peekView.onTalk = id => { const u = world.units.find(o => o.unitId === id); if (!u) return; if (isAsleep(u)) { unitControl.onPoke(u, false); return; } startTalk(u, "face"); };
const roomExit = roomView.onExit, peekExit = peekView.onExit;
roomView.onExit = () => { talkWait = null; if (talkView.isOpen && talkView.cur?.mode !== "call" && talkView.cur?.u?.insideBuildingId != null) talkView.close(true); roomExit?.(); };
peekView.onExit = () => { talkWait = null; if (talkView.isOpen && talkView.cur?.mode !== "call" && talkView.cur?.u?.insideBuildingId != null) talkView.close(true); if (world.shift && !SHIFT_KINDS[world.shift.kind]?.island) world.shiftEnd("leave"); peekExit?.(); };   // 🙋 나가기·Esc·문 = 거들기 판도 끝(결과 카드는 섬에서 보임). 섬 화면 판(📮)은 들여다보기와 상관없어 그대로 둠
// 🙋 옆에서 거들기 한 판(world/shift.js · ui/shiftPanel.js): 입구 둘 = 들여다보기 머리 판 「🙋 내가 맡아 볼래요」 · 건물 카드 data-act="help". 판 동안 배속 ×1(frameBody shiftSteps)
const shiftPanel = new ShiftPanel({ sfx });
const shiftFx3d = new ShiftFx3d({ peek: peekView, renderer }), shiftFx = new ShiftFx({ panel: shiftPanel, sfx, hud: () => hud, faceOf: name => shiftFx3d.faceOf(name) });   // ✨ 거들기 효과 층(ui/shiftFxRules.js 머리 글): 판 효과(DOM) + 들여다보기 3D 효과
function startShift(b) {
  if (!b || !world.canShift(b) || world.shift) return false;   // 판이 도는 중엔 새 판을 열지 않음(앞 판이 결과 카드 없이 사라지지 않게 — 섬 판 도중 다른 건물 카드)
  if (SHIFT_KINDS[shiftKindOf(b.defId)]?.island) { if (inRoom() || tools.mode !== "view") return false; return !!world.shiftStart(b); }   // 📮 들여다보기 방이 없는 건물: 섬 화면에서 판(나가기는 그만하기 · Esc)
  if (!(peekView.isOpen && peekView.b === b)) { if (inRoom() || tools.mode !== "view" || !openPeek(b)) return false; }
  const run = world.shiftStart(b); if (run) { peekView.head(); peekView.fitT = 0; } return !!run;
}
peekView.canHelp = b => world.canShift(b) && !world.shift && !shiftPanel.res;   // 결과 카드가 떠 있으면 카드의 「한 판 더」 하나만
peekView.onHelp = b => startShift(b);
peekView.extraRects = () => shiftPanel.rects();
shiftPanel.onAgain = () => { if (peekView.isOpen) { startShift(peekView.b); return; } const r = shiftPanel.res, b = r && SHIFT_KINDS[r.kind]?.island ? world.buildings.get(r.bId) : null; if (b) startShift(b); };   // 📮 섬 판은 섬에서 한 판 더
hud.onHelp = b => startShift(b);
// 🌱 밭 가꾸기(world/farmHand.js · ui/farmPanel.js): 밭 카드 「🙋 내가 가꿔 볼래요」 · 목표 줄 「밭」. 섬 위 칸마다 그림 단추, 가꾸는 동안 배속 ×1(frameBody)
//  카메라: 보던 방향 그대로 밭이 화면 가운데에 들게 거리만 맞춤(가까운 비스듬히는 각도를 viewCam이 지킴). 가까이 볼 수 있게 가까운 한계만 잠깐 4 m로, 끝나면 처음 시점으로 되돌림
const farmPanel = new FarmPanel({ sfx });
let farmCam = null;
const _fv = new THREE.Vector3();
/** 격자 (gx, gz) → 화면 자리 { x, y, ok } (밭 칸 단추용) */
function farmProj(gx, gz) {
  const r = renderer.domElement.getBoundingClientRect(); _fv.set(toWorldX(gx), world.standHeight(gx, gz) + 0.2, toWorldZ(gz)).project(camera);
  const x = r.left + (_fv.x * 0.5 + 0.5) * r.width, y = r.top + (-_fv.y * 0.5 + 0.5) * r.height;
  return { x, y, ok: _fv.z < 1 && x > -40 && x < innerWidth + 40 && y > -40 && y < innerHeight + 40 };
}
/** 밭이 화면에 들게 카메라 맞추기(검토 반영 — 폰 가로에서 위 알림·안내가 위쪽 줄 칸을 덮지 않게):
 *  쓸 수 있는 네모 = 위쪽 HUD(#chips · #top · 떠 있는 알림 #msg) 아래, 밭 띠(#farmBar, 폰 가로는 오른쪽 · 그 밖은 아래) 위·옆, 칸 단추 반 크기만큼 안쪽.
 *  보던 방향 그대로 거리와 자리를 몇 번 고쳐 잼: 칸 네 귀퉁이가 네모의 가로 90% · 세로 85% 안에 들고, 밭 가운데가 네모 가운데에 오게(땅 위로만 옮김) */
function farmFitBox() {
  const W = innerWidth, H = innerHeight, rect = id => { const el = document.getElementById(id); if (!el || el.hidden) return null; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? r : null; };
  let T = 8; for (const id of ["chips", "top", "msg"]) { const r = rect(id); if (r && r.top < H * 0.4) T = Math.max(T, r.bottom + 6); }
  const bar = rect("farmBar"), side = bar && bar.left > W * 0.4;   // 폰 가로: 띠가 오른쪽 아래 → 밭은 그 왼쪽
  const pad = 26, L = 8 + pad, R = (side ? bar.left - 8 : W - 8) - pad, B = (bar && !side ? bar.top - 6 : H - 64) - pad;
  return { L, R, T: T + pad, B: Math.max(T + pad + 40, B) };
}
function fitFarmCam(b) {
  const xs = b.cells.map(q => q[0]), zs = b.cells.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, z0 = Math.min(...zs), z1 = Math.max(...zs) + 1;
  const c = new THREE.Vector3(toWorldX((x0 + x1) / 2), world.standHeight((x0 + x1) / 2, (z0 + z1) / 2), toWorldZ((z0 + z1) / 2)), dir = camera.position.clone().sub(controls.target).normalize();
  const box = farmFitBox(), bw = box.R - box.L, bh = box.B - box.T, bcx = (box.L + box.R) / 2, bcy = (box.T + box.B) / 2;
  const fwd = new THREE.Vector3(-dir.x, 0, -dir.z).normalize(), sinE = Math.max(0.2, Math.abs(dir.y)), right = new THREE.Vector3(), t = c.clone();
  let dist = 10;
  const place = () => { controls.target.copy(t); camera.position.copy(t).addScaledVector(dir, dist); camera.lookAt(t); camera.updateMatrixWorld(); };
  const measure = () => { place(); let ax = Infinity, bx = -Infinity, ay = Infinity, by = -Infinity;
    for (const [gx, gz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const q = farmProj(gx, gz); ax = Math.min(ax, q.x); bx = Math.max(bx, q.x); ay = Math.min(ay, q.y); by = Math.max(by, q.y); }
    return { ax, bx, ay, by }; };
  for (let k = 0; k < 8; k++) {                                                   // 옮기기와 거리 맞추기를 따로 재며 번갈아(한꺼번에 하면 출렁임)
    let m = measure(); const mpp = 2 * dist * Math.tan(camera.fov * Math.PI / 360) / innerHeight; right.setFromMatrixColumn(camera.matrixWorld, 0); right.y = 0; right.normalize();
    t.addScaledVector(right, ((m.ax + m.bx) / 2 - bcx) * mpp).addScaledVector(fwd, -((m.ay + m.by) / 2 - bcy) * mpp / sinE);   // 밭 가운데 → 네모 가운데
    m = measure(); dist = Math.max(4, Math.min(40, dist * Math.max((m.bx - m.ax) / (bw * 0.9), (m.by - m.ay) / (bh * 0.85), 0.05)));
  }
  controls.target.copy(t); camera.position.copy(t).addScaledVector(dir, dist); camera.lookAt(t); camera.updateMatrixWorld();
}
function startFarm(b) {
  if (!b || !world.canFarm(b) || inRoom() || tools.mode !== "view") return false;
  if (!world.farmStart(b)) return false;
  hud.houseCard(null); unitControl.setFollow(null, true);
  if (!farmCam) farmCam = { p: camera.position.clone(), t: controls.target.clone(), min: controls.minDistance };
  controls.minDistance = Math.min(controls.minDistance, 4); farmPanel.open(world, b); fitFarmCam(b); return true;   // 띠를 먼저 띄워야 맞출 네모를 잼
}
function endFarm() {
  if (world.farmHand) world.farmEnd("stop"); farmPanel.close();
  if (farmCam) { controls.minDistance = farmCam.min; if (!inRoom()) { controls.target.copy(farmCam.t); camera.position.copy(farmCam.p); } farmCam = null; }
}
farmPanel.onExit = endFarm;
hud.onFarm = b => startFarm(b);
installKeys({ hud, tools, roomView: { get isOpen() { return inRoom(); } } });   // 💬 이야기 판(#talk)이 생긴 뒤에 — Esc·뒤로·단축키 막기가 이야기도 「열린 창」으로 봄(R11 검토). 집 방·들여다보기 둘 다 「방」(Esc는 각자 닫음)

const powerRange = new PowerRange({ scene, camera, controls, getWorld: () => world, card: document.getElementById("houseCard") });   // 풍차 전기 범위 고리(풍차를 누르거나 풍차·가로등 자리를 고를 때)
// 땅을 한 번 누름: ✨ 반짝이가 있으면 먼저 줍고(손가락 판정 지름 48px 이상 또는 1.2칸 안) 카드는 안 엶. 갈매미를 누른 것은 unitControl이 먼저 받음
// 건물이면 카드: 집·공사장·밭·의원·잡화점은 hud(bldView.js), 풍차는 powerRange, 전기 없는 가로등·가게는 noPower(열린 카드면 까닭만 덧붙임)
// 🗼 등대(모델이나 문 앞 🗝️ 열쇠 표)를 누르면: 왜 꺼져 있고 무엇을 하면 켜지는지 한 줄(world/story.js lighthouseNote), 비밀 수첩이 생긴 뒤면 알림을 눌러 수첩으로
unitControl.onTapGround = (c, e) => {
  if (farmPanel.isOpen) { farmPanel.closePick(); hud.houseCard(null); return; }   // 🌱 밭 가꾸기 중: 땅을 누르면 작물 고르기 줄만 닫음(카드·흔들기 없음 — 칸 단추로만 손을 씀)
  const s = (e && sparkleView?.hit(e.clientX, e.clientY, camera, renderer.domElement)) || world.sparkleNear(c.gx, c.gz);
  if (s && world.pickSparkle(s.id)) { hud.houseCard(null); powerRange.tap(null); noPower.tap(null); return; }   // 빈 땅을 누른 것처럼 열린 카드는 닫음
  const id = world.grid.get(c.x, c.z)?.occupiedId, b = id && world.buildings.get(id), hb = !b && world.harbor?.();
  if (!b && e && storyFx.hit(e.clientX, e.clientY, renderer.domElement)) {
    hud.houseCard(null); powerRange.tap(null); noPower.tap(null);
    const n = lighthouseNote(world.storyOff ? null : world.story, world, newsDay(world.time)); hud.status(n.text, { kind: "info", at: n.app ? { app: n.app } : null }); return;
  }
  if (!b && !inRoom() && shakeTreeAt(c, e)) { hud.houseCard(null); powerRange.tap(null); noPower.tap(null); return; }   // 🌲 다 자란 나무를 누르면 흔들기(world/treeShake.js) — 갈매미·반짝이·건물이 먼저
  if (hb && (world.modules.some(m => m.id === id && m.defId === "pier") || Math.hypot(c.x - hb.x, c.z - hb.z) <= 1.5)) { hud.guestCard(null); powerRange.tap(null); noPower.tap(null); return; }   // ⛵ 부두(지형지물 부두나 손님이 내리는 바닷가)를 누르면 부두 카드
  const roleApp = roleTapApp(b, world, tools.mode); if (roleApp) { hud.houseCard(null); powerRange.tap(null); noPower.tap(null); hud.openRoleApp(roleApp); return; }   // 🏵️ 도장가게 · 🥚 소환의 광장 → 그 화면 바로
  // 광선으로 먼저 고름: 키 큰 풍차 몸통을 누르면 뒤쪽 땅 칸(시장·저장고 등)이 잡혀도 풍차. 고른 건물 하나로만 카드를 열어 풍차 제목 + 다른 건물 내용이 섞이지 않게
  const pick = powerRange.pickOnRay(tools.ray.ray, c, b || null) || null;
  hud.houseCard(pick); powerRange.tap(pick); if (powerRange.sel) hud.moveBtnFor(powerRange.sel); noPower.tap(powerRange.sel ? null : pick); };   // 풍차 카드에도 ↔ 옮기기
/** 🌲 나무 흔들기: 누른 곳의 나무를 흔들고(실제 시각으로 쉬는 시간) 소리 · 오늘 장작 몫을 다 채웠으면 한 줄. 흔든 나무가 있으면 true */
function shakeTreeAt(c, e) {
  const t = pickTree(world, moduleObjs, c, e, camera, renderer.domElement); if (!t) return false;
  if (buildingInFront(tools.ray?.ray, c, [...buildingViews.views.values()].map(v => v.holder), moduleObjs?.get(t.id))) return false;   // 나무 앞을 가린 건물 모델을 누른 것
  const r = world.shakeTree(t.id, performance.now() / 1000); if (!r) return false;
  sfx.play("chop", { pos: at(t), vol: r.light ? 0.12 : 0.22, rate: 1.5 });                   // 톡(도끼질보다 작고 높게)
  if (r.capped) hud.status(SHAKE_CAP_LINE, { kind: "info" });
  return true;
}
const noPower = new NoPowerBadges({ camera, overlay, getWorld: () => world, getViews: () => buildingViews, card: document.getElementById("houseCard") });   // 전기 범위 밖 가로등·등불 건물 위 「전기 없음」 말풍선
// 첫 탭 규칙(갈매미·땅보다 먼저): 💤 꿈방울을 누르면 터뜨려 잠꼬대 → ✨ 반짝이를 누르면 줍기. 아니면 unitControl이 하던 대로(갈매미 따라가기·땅 누르기)
unitControl.onTapFirst = e => {
  if (farmPanel.isOpen) { farmPanel.closePick(); return true; }   // 🌱 밭 가꾸기 중: 섬(갈매미·반짝이·땅)을 눌러도 따라가거나 카드를 열지 않음 — 카메라가 밭을 떠나 칸 단추가 사라지지 않게(손은 칸 단추로만)
  const dom = renderer.domElement, id = dreamView?.hit(e.clientX, e.clientY, camera, dom), u = id != null && world.units.find(o => o.unitId === id), r = u && dreams.pop(u);
  if (r) { dreamView.pop(id, r.talk, r.gain); hud.status(r.gain > 0 ? `${r.line}, 🫧 +${r.gain} 꿈방울 ${r.purse}개` : r.line, { kind: "info" }); sfx.chime([523, 659, 784], 0.12, 0.08); return true; }   // 🫧 꿈방울 +1(world/dreamShop.js): 방울 자리에 +1 🫧 말풍선 + 알림 줄 꼬리
  const s = sparkleView?.hit(e.clientX, e.clientY, camera, dom);
  if (s && world.pickSparkle(s.id)) { hud.houseCard(null); powerRange.tap(null); noPower.tap(null); return true; }
  if (peekDoor(e)) return true;                                                   // 🚪 카페·병원 문을 누르면 안을 들여다봄(문 밖 다른 곳은 하던 대로 건물 카드)
  const gid = boatViews?.hitGuest(e.clientX, e.clientY, camera, dom);             // 🧳 손님을 누르면 손님 카드 · ⛵ 부두 배지를 누르면 부두 카드
  if (gid || boatViews?.hitBadge(e.clientX, e.clientY, dom)) { powerRange.tap(null); noPower.tap(null); hud.guestCard(gid || null); return true; }
  return false;
};
/** 🚪 문 누르기: 둘러보기 모드에서 다 지은 카페·병원의 문(화면 지름 44px 이상) */
function peekDoor(e) {
  if (tools.mode !== "view" || inRoom()) return false;
  const list = [...world.buildings.values()].filter(b => canPeek(world, b)); if (!list.length) return false;
  const others = [...world.buildings.values()].filter(b => world.isDone(b));       // 다른 건물에 가려진 문은 안 열림(doorHidden)
  const hit = doorHit(list, camera, renderer.domElement.getBoundingClientRect(), e.clientX, e.clientY, toWorldX, toWorldZ, others); if (!hit) return false;
  return openPeek(hit.b);
}
hud.onPeek = b => { if (b && canPeek(world, b) && tools.mode === "view" && !inRoom()) openPeek(b); };   // 건물 카드의 🚪 안 들여다보기 단추
function openPeek(b) {
  hud.houseCard(null); powerRange.tap(null); noPower.tap(null); unitControl.setFollow(null, true);
  peekHint.hidden = true; markPeekSeen(); return peekView.open(world, b);
}
// 처음 한 번 안내: 섬에 카페·병원이 있고 아직 들여다본 적이 없으면 화면에 보이는 문 위에 「👆 문을 톡」(누르면 바로 들여다봄 · 한 번 열면 다시 안 나옴)
const peekHint = document.createElement("button"); peekHint.type = "button"; peekHint.className = "pkHint"; peekHint.textContent = "👆 문을 톡"; peekHint.hidden = true;
peekHint.setAttribute("aria-label", "문을 누르면 안을 들여다봐요"); peekHint.style.position = "fixed"; peekHint.style.zIndex = "5"; document.body.appendChild(peekHint);
let peekSeen = (() => { try { return localStorage.getItem("galmaemiman-peekSeen") === "1"; } catch { return false; } })();
function markPeekSeen() { if (peekSeen) return; peekSeen = true; peekHint.hidden = true; try { localStorage.setItem("galmaemiman-peekSeen", "1"); } catch {} }   // 한 번 들여다보면 안내는 다시 안 나옴(안내가 건물 몸통을 덮어 카드 대신 안이 열리지 않게 · 다시 열어도 그대로)
function stepPeekHint() {
  if (peekSeen || peekView.isOpen) { peekSeen ||= peekView.isOpen; peekHint.hidden = true; return; }
  if (tools.mode !== "view" || unitControl.follow || roomView.isOpen) { peekHint.hidden = true; return; }   // 방 안에선 섬 안내가 방 그림을 덮지 않게
  const W = innerWidth, H = innerHeight, v = new THREE.Vector3(); let best = null, bd = 1e9;
  const others = [...world.buildings.values()].filter(o => world.isDone(o));
  for (const b of world.buildings.values()) { if (!canPeek(world, b) || !doorFaces(b, camera)) continue; const dp = doorPoint(b, toWorldX, toWorldZ); if (doorHidden(b, dp, camera, others, toWorldX, toWorldZ)) continue; v.copy(dp).project(camera); if (v.z > 1 || Math.abs(v.x) > 0.85 || Math.abs(v.y) > 0.75) continue; const d = Math.hypot(v.x, v.y); if (d < bd) { bd = d; best = { b, x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H }; } }
  peekHint.hidden = !best; if (best) { peekHint.style.left = `${best.x}px`; peekHint.style.top = `${best.y - 26}px`; peekHint.onclick = () => openPeek(best.b); }
}
// 👉 톡: 성격별 반응(units/poke.js). 정·돈은 안 바뀜 · 소리만 반응 종류마다
const POKE_SFX = { poke: [784, 988], sleep: [392, 330], groggy: [392, 330], forced: [330, 294, 262], rouse: [523, 659, 784], banned: [330], sulkStart: [440, 349, 294], zoom: [659, 880, 1175] };   // banned = 1분 찌르기 금지 중 톡(소리는 1초에 한 번)
/** 💤 깨운 결과 알림 한 줄(없으면 null). 피로 = 100 − 기력 */
const rouseMsg = (u, r) => { const tired = Math.round(100 - (r?.energy ?? 100));
  return r?.kind === "groggy" ? `😪 ${josa(u.name, "이", "가")} 더 자고 싶어해요(피로 ${tired}). 곧바로 한 번 더 누르면 억지로 깨워요`
    : r?.kind === "forced" ? `😫 ${josa(u.name, "을", "를")} 억지로 깨웠어요(피로 ${tired}). 지친 채로 계속 일하면 쓰러져 병원에 가요`
    : r?.kind === "rouse" ? `☀️ ${josa(u.name, "이", "가")} 일어나 일하러 가요(피로 ${tired})` : null; };
unitControl.onPoke = (u, first) => { if (fuss?.nudge(u)) { hud.status(`🆘 ${josa(u.name, "을", "를")} 꾹 눌러 옮겨 주세요`, { kind: "info" }); return; } const r = poke?.poke(u, { x: toGridX(camera.position.x), z: toGridZ(camera.position.z) }); if (r && !juice.poke(u, r, first) && !r.quiet) sfx.chime(POKE_SFX[r.kind] || POKE_SFX.poke, 0.07, 0.07); const m = rouseMsg(u, r); if (m) hud.status(m, { kind: r.kind === "forced" ? "warn" : "info" }); return r; };
// 🆘 깜짝 소동(units/fuss.js): 시작하면 알림 줄 · 풀면 소리 · 내려놓은 곳이 눈·모래면 쿵 자국(footprints.thud)
function makeFuss(w) {
  const f = new Fuss(w, 91), at = u => ({ pos: { x: toWorldX(u.x), z: toWorldZ(u.z) } });
  f.near = () => ({ x: toGridX(controls.target.x), z: toGridZ(controls.target.z) });   // 화면 중심 가까이에서만 소동(FUSS_SEE칸) — 안 보이는 곳의 🆘는 하루 상한만 씀
  f.onStart = (u, kind, road) => hud.status(kind === "perch" ? `🆘 ${josa(u.name, "이", "가")} 바위 위에서 못 내려와요. 꾹 눌러 내려 주세요` : `🆘 ${josa(u.name, "이", "가")} ${road ? "길 한가운데서" : "낮에"} 꾸벅 졸아요. 꾹 눌러 옮겨 주세요`, { kind: "info", at: { u: u.unitId } });   // at: 알림을 누르면 그 갈매미를 따라가며 가까이(편의성 점검 5번)
  world.on("fussSolved", ({ u }) => { if (rewards) { hud.logNote(`💕 ${josa(u.name, "이", "가")} 고마워해요`, "good", { u: u.unitId }); return; } hud.status(`💕 ${josa(u.name, "이", "가")} 고마워해요`, { kind: "good" }); sfx.chime([659, 784, 1047], 0.1, 0.08); });   // 보상 띠(rewards)가 크게 보여 줌   // 알림 줄에 직접 연결(newsAlerts 표 밖)
  f.onLand = (u, shook) => { const k = footprints.thud(world, u); sfx.step(stepSurface(world, u.x, u.z, u), at(u), { followed: true, vol: 1.5, rate: 0.75, pri: 2 }); juice.land(u, k, shook); return k; };   // 쿵: 내려놓은 바닥 재질의 발소리를 크고 낮게(플레이어가 한 일이라 늘 들림)   // 주스: 떨어져 닿는 순간 찌그러짐·먼지·쿵
  return f;
}
// 🎁 플레이어 보상 화면: 반짝이·선물·기념 가구·등급·부탁·소원·소동은 띠나 큰 카드로, 세금·숙박비는 금고 칩으로 날아가는 +N(ui/rewardFx.js · rewardView.js)
rewards = new RewardView({ sfx, hud }); rewards.isBusy = () => juice.busy; rewards.coins = (n, to, amt, hit) => juice.coins(n, to, amt, hit);   // 완공·알 깨기를 보여 주는 동안 새 큰 카드는 잠깐 미룸 · +N은 동전 연속으로
hud.onUnitClick = u => unitControl.setFollow(unitControl.follow === u ? null : u);   // 카드 ✕·키보드(Esc): 같은 갈매미면 그만(다가갔으면 원래 거리로)
hud.dreamSleepers = () => dreams?.sleepers || [];                                   // 👉 목표 줄 「다음 한 가지」: 꿈방울이 떠 있는 갈매미(world/nextGoal.js)
hud.onUnitFollow = u => unitControl.followClose(u);                                   // 목록 줄·건물 카드 「따라가기」·배고픔 칩: 늘 따라가기 + 10 m로 가까이(편의성 점검 1·2번)
// 🏝️ 마을 전체 보기(편의성 점검 9번): 오른쪽 위 단추(가까이 보거나 따라갈 때만 보임) · ⚙️ 설정 빠른 설정. 처음 시점의 높이·거리·중심으로(보던 방향은 그대로)
hud.onOverview = () => { if (tools.mode !== "view" || inRoom()) { hud.status("🏝️ 전체 보기는 둘러보기에서 써요 · ✓ 완료를 누른 뒤 다시 눌러요", { kind: "info" }); return; }
  hud.houseCard(null); unitControl.overview(portrait(), viewCam.locked ? (off, p) => viewCam.overviewGoal(HOME_TARGET, p) : undefined); };   // 가까운 비스듬히: 55 m·58°(위에서 보는 쪽)
const homeBtn = document.getElementById("homeBtn"); homeBtn.onclick = () => hud.onOverview();
// 🏠 집 보기(따라가기 카드): 따라가기를 풀고 보던 각도 그대로 그 집으로 화면을 옮김 + 집 카드
hud.onGoto = b => { const f = defOf(b).footprint, tw = b.rot % 2 ? f.d : f.w, td = b.rot % 2 ? f.w : f.d, off = camera.position.clone().sub(controls.target);
  unitControl.setFollow(null, true); controls.target.set(toWorldX(b.x + tw / 2), controls.target.y, toWorldZ(b.z + td / 2)); camera.position.copy(controls.target).add(off);
  hud.houseCard(tools.mode === "view" ? b : null); };
// 🗝️ 칸 자리로 화면 옮기기(이야기 반짝이·등대·동굴 알림을 누름) · 수첩 [고치기]·[고치러 가기]
hud.onGotoXZ = (x, z) => { const off = camera.position.clone().sub(controls.target); unitControl.setFollow(null, true);
  controls.target.set(toWorldX(x + 0.5), controls.target.y, toWorldZ(z + 0.5)); camera.position.copy(controls.target).add(off); hud.houseCard(null); };
hud.onStoryRestore = n => { const r = world.storyRestore(n); if (!r.ok) hud.status(`🔧 ${r.reason}`, { kind: "warn" }); hud.drawBadges(); return r; };
hud.onStoryGo = (where, build) => { const f = world.landmarkFront(where); if (!f) { hud.status("이 섬에서는 그곳을 못 찾았어요", { kind: "info" }); return; }
  if (tools.mode !== "view") tools.setMode("view"); hud.onGotoXZ(f.x, f.z);
  if (build) { tools.setMode("build", build); hud.status("💡 동굴 입구 6칸 안에 가로등 2개를 지어요", { kind: "info" }); } else hud.status(`📍 ${where === "cave" ? "동굴" : "등대"}에 왔어요`, { kind: "info" }); };
storyFx.onGo = (x, z) => { hud.closePhone(); if (tools.mode !== "view") tools.setMode("view"); hud.onGotoXZ(x, z); };
storyFx.onSound = () => sfx.chime([1319, 1568, 1319, 1568, 1976], 0.12, 0.14);
storyFx.onLetter = () => { const w = world; hud.showStoryLetter(() => { if (world !== w || !rewards) return; rewards.push(rewardOf("storyEnd", { item: ITEMS.find(i => i.id === "bormChair") }, w)); }); };
hud.onSummon = () => { juice.expect("summon", null, 300); if (world.summon()) return; const i = world.summonInfo(); if (!i.left) hud.status("모두 모였어요", { kind: "info" }); hud.setSummon(world); };   // 인구 = 집 수(population.js): 집이 모자라면 그 까닭은 summonBlocked 알림(ALERTS)이 바로 띄움
hud.setSummon(world);
hud.onZones = on => { lifeViews.showZones = on; };
hud.onInstant = on => { world.instantBuild = on; if (on) world.finishAll(); hud.status(on ? "이제 건물이 바로 완공돼요" : "이제 갈매미가 나무·돌로 건물을 지어요"); };
// 건물·나무는 다 받으면(늦어도 90초), 갈매미는 9종을 다 받으면 보여 줌. 못 받은 건물·나무 모델은 임시 모양으로 남음
const assetsLoad = Promise.race([firstLoad, new Promise(r => setTimeout(r, 90000))]).then(() => { assetsOver = true; drawLoading(); });
Promise.all([assetsLoad, charPool.ready]).then(() => {
  loadProgress.onChange = null; ready = true; clock.getDelta();
  if (oldMap) hud.status("🗺️ 지도가 넓어져서 새 섬으로 시작했어요. 예전 섬은 이 지도와 맞지 않아요", { queue: true, full: true });
  else if (resumed) hud.status(`💾 지난 섬에서 이어서 해요. 갈매미 ${world.units.length}마리가 기다렸어요`, { queue: true, full: true });
  else if (!world.units.length) hud.status("🥚 아직 갈매미가 없어요. 📱 → 📞 전화에서 불러 주세요", { queue: true, full: true });
  else if (world.wild) hud.status(`🏦 은행 앞에 첫 갈매미 ${josa(world.units[0].name, "이", "가")} 왔어요. ${world.units.some(u => u.job === "builder") ? "아래 🔨 건설에서 집을 지어 주세요" : "집은 🔨 건축가가 지어요. 📞 전화에서 🥚 새 갈매미를 불러 주세요"}`, { queue: true, full: true });   // 첫 갈매미는 목수(population.js): 건축가가 없으면 소환부터
  if (world.renamed?.length) hud.status(`🏷️ 갈매미들이 이름을 갖게 됐어요. ${world.renamed.map(r => `${josa(r.form, "은", "는")} ${r.to}`).join(", ")}. 카드에서 이름을 누르면 바꿀 수 있어요`, { kind: "good", queue: true, full: true });
  if (loadProgress.failed) console.warn(`모델 ${loadProgress.failed}개를 못 불러와 임시 모양으로 보여요`);   // 개발용 안내: 콘솔에만(사용자 알림 줄에 띄우지 않음 · 정신없음 정리)
  else if (loadProgress.done < loadProgress.total) hud.status("아직 그림을 받고 있어요. 받는 대로 바뀌어요", { queue: true, full: true });
  hud.showLetter(backLetter); if (!backLetter && resumed) greetSoon();          // 편지가 없으면 바로 오늘의 첫 인사(편지가 있으면 닫은 뒤)
  cloud.start();                                   // 계정 확인(같은 출처 /village3d/에서만 · 아니면 요청 없이 꺼짐)
  hud.coach.start({ fresh: !resumed });           // 처음 안내 3단계(새 섬일 때 · 편지·처음 알림이 지나간 뒤 말풍선이 뜸)
  loadingEl.classList.add("done"); setTimeout(() => { loadingEl.hidden = true; }, 450);
});

// ---------- 매 프레임
const sunAt = new THREE.Vector3();
const clock = new THREE.Clock(); let simT = 0, lastSync = 0, lastHud = 0, lastSeason = 0;
// 키보드로 화면: Q 올리기 · E 내리기(카메라 높이), W·A·S·D·방향키 옮기기(입력창이 아닐 때)
const keys = new Set();
const WASD = { KeyW: "ArrowUp", KeyS: "ArrowDown", KeyA: "ArrowLeft", KeyD: "ArrowRight" };   // W·A·S·D = 방향키
addEventListener("keydown", e => { if (e.target?.tagName === "INPUT" || inRoom() || e.ctrlKey || e.metaKey) return; const code = WASD[e.code] || e.code; if (/^(KeyQ|KeyE|Arrow(Up|Down|Left|Right))$/.test(code)) { keys.add(code); if (code.startsWith("Arrow")) e.preventDefault(); } if (e.shiftKey) keys.add("Fast"); });
addEventListener("keyup", e => { keys.delete(WASD[e.code] || e.code); if (!e.shiftKey) keys.delete("Fast"); });
addEventListener("blur", () => keys.clear());
/** 카메라가 땅(또는 물) 아래로 내려가지 않게: 낮은 각도·가까운 거리에서 언덕 뒤로 돌아가도 땅을 뚫지 않음 */
function keepCameraAboveGround() {
  const p = camera.position, gx = toGridX(p.x), gz = toGridZ(p.z), h = world?.grid.inBounds(Math.floor(gx), Math.floor(gz)) || !view ? world?.standHeight?.(gx, gz) : terrainHeight(view, gx, gz);   // 섬 밖은 보기 격자 땅 높이
  const floor = (Number.isFinite(h) ? Math.max(0, h) : 0) + 0.35;
  if (p.y < floor) p.y = floor;
}
function keyCamera(dt) {
  if (!keys.size || (keys.size === 1 && keys.has("Fast"))) return;
  const t = controls.target, off = camera.position.clone().sub(t);
  const lift = (keys.has("KeyE") ? 1 : 0) - (keys.has("KeyQ") ? 1 : 0);              // PC: Q = 카메라를 아래로, E = 위로(보는 각도는 그대로, 카메라와 보는 점을 함께 올리고 내림)
  if (lift) t.y = THREE.MathUtils.clamp(t.y + lift * Math.max(3, off.length() * 0.3) * dt * (keys.has("Fast") ? 2.2 : 1), 0, 40);
  const fwd = new THREE.Vector3(-off.x, 0, -off.z).normalize(), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const mv = new THREE.Vector3().addScaledVector(fwd, (keys.has("ArrowUp") ? 1 : 0) - (keys.has("ArrowDown") ? 1 : 0))
    .addScaledVector(right, (keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0)).multiplyScalar(Math.max(4, off.length() * 0.6) * dt * (keys.has("Fast") ? 2.2 : 1));   // Shift = 빠르게
  t.add(mv); camera.position.copy(t).add(off);
}
// 한 프레임에서 오류가 나도 게임이 통째로 멈추지 않게: 오류는 기록하고(같은 오류는 5초에 한 번) 다음 프레임을 이어 감
let frameErrAt = 0, frameErrMsg = "";
// 해 그림자 범위가 보는 곳을 따라감(sunShadow.js): 반경은 카메라 거리에 맞춰(±26 ~ 36 m, 중심은 시선 쪽으로 반경의 30%까지 앞당김. 높음에서 ±48 m는 원경 프레임이 2배로 느려져서 36 m까지만), 중심은 보는 곳이 반경의 8%(2 m 이상) 넘게
// 벗어날 때만 옮기고 그림자 지도 한 칸 단위로 맞춤 → 옮겨도 그림자 가장자리가 떨리지 않음. 텍셀이 커지면 법선 밀기(normalBias)도 같이 키워 줄무늬(그림자 여드름)를 막음
let shadowR = SHADOW_R, shadowC = null;
const _sd = [0, 0, 0], _st = [0, 0, 0];
function followSun() {
  const sc = sun.shadow.camera, R = shadowRadius(camera.position.distanceTo(controls.target)), texel = 2 * R / sun.shadow.mapSize.x;
  if (R !== shadowR) {
    shadowR = R; shadowC = null; const back = 40 + R * 0.4;
    Object.assign(sc, { left: -R, right: R, top: R, bottom: -R, far: back * 2 + 20 }); sc.updateProjectionMatrix(); quality.kickShadow();
  }
  sun.shadow.normalBias = Math.max(0.04, texel * 1.5);
  const t = controls.target, cp = camera.position; ahead([t.x, t.y, t.z], [cp.x, cp.y, cp.z], R, 0.3, _st);   // 비스듬히 볼수록 중심을 화면 위쪽(먼 쪽)으로
  if (needsRecenter(shadowC, _st, Math.max(2, R * 0.08))) shadowC = [_st[0], 0, _st[2]];
  const d = daylight.dir; _sd[0] = d.x; _sd[1] = d.y; _sd[2] = d.z;
  const p = snapToTexels(shadowC, _sd, texel);
  sun.target.position.set(p[0], p[1], p[2]); sun.position.set(p[0], p[1], p[2]).addScaledVector(d, 40 + R * 0.4);
}
function frame() {
  try { frameBody(); }
  catch (e) {
    const now = performance.now(), msg = String(e?.message || e);
    if (msg !== frameErrMsg || now - frameErrAt > 5000) { frameErrMsg = msg; frameErrAt = now; console.error("프레임 오류(계속 진행):", e); }   // 콘솔에만(사용자 알림에 개발용 오류를 띄우지 않음)
    requestAnimationFrame(frame);
  }
}
let fastDays = 0, fastPrevH = -1;                                              // '빠르게(1분=1시간)'는 날짜가 오늘에 고정된 채 시각만 돌아서, 자정을 넘길 때마다 하루씩 더한 시계를 숙박 키에 넘김
function tickClock() {
  world.isNight = (daylight.night ?? 0) > 0.5;                                 // 밤(해가 진 뒤): 잠은 기력으로(chrono.js) — 밤엔 아침형이, 낮엔 야행성이 피로가 1.5배로 쌓임
  if (world.isNight && ready) hud?.coach?.night(world);                        // 첫 밤 안내(목수가 있고 풍차가 없을 때 한 번, coach.js)
  if (daylight.time) {
    const t = daylight.time, h = t.getHours() + t.getMinutes() / 60, fast = daylight.mode === "fast";
    if (fast && fastPrevH >= 0 && h < fastPrevH - 12) fastDays++; fastPrevH = fast ? h : -1;
    world.hour = h;                                                            // 기기 시각(소수, 0.5초마다 바뀜) → 기온이 하루 동안 오르내림(오후 3시가 가장 따뜻, climate.js)
    world.clock = fast && fastDays ? new Date(t.getFullYear(), t.getMonth(), t.getDate() + fastDays, t.getHours(), t.getMinutes()) : t;   // 숙박비 하룻밤 키(BK.stayKey): 빠르게 모드면 넘긴 자정 수만큼 날짜를 더함
  }
}
let kirukAt = 0;                                                                 // 📸 끼룩 1초 틱(실제 시간)
function frameBody() {
  if (quality.skip(performance.now())) { requestAnimationFrame(frame); return; }   // 성능 우선: 30fps 상한
  const dt = Math.min(clock.getDelta(), 0.05); simT += dt;
  const steps = shiftSteps(simSteps(simSpeed, edition.speed), world.shift || world.farmHand);   // 🌱 밭 가꾸기도 거들기 판처럼 ×1                                // ⏩ 배속(유료판 ×1·×2·×3) × 시간 배수(시험) — 프레임당 최대 12번, 한 번의 dt는 그대로(0.05초 이하)
  world.showNumbers = !!tools && tools.mode !== "view";                           // 건설 모드에서만 갈매미 말풍선에 자원·돈 숫자(나무+2 · 🪙+12)
  if (ready) for (let k = 0; k < steps; k++) world.update(dt);
  if (ready && world.kiruk) { const ms = performance.now(); if (ms - kirukAt > 1000) { kirukAt = ms; const r = KR.kirukTick(world.kiruk, world, Date.now()); if (r.posts.length || r.prof.length) kirukShootNow(r.posts, r.prof); if (r.posts.length || r.likes || r.prof.length) hud.drawBadges(); } }   // 📸 늦게 오는 좋아요·프로필·일상 사진                    // 불러오는 동안은 멈춤(탭이 숨으면 프레임 자체가 멈춤 + dt 상한 0.05초)
  if (world.shift && SHIFT_KINDS[world.shift.kind]?.island && (tools.mode !== "view" || inRoom())) world.shiftEnd("leave");   // 📮 섬 판 도중 건설 도구나 집 방으로 가면 판을 끝냄(결과 카드는 보임)
  shiftPanel.update(world, dt, peekView.isOpen);                                   // 🙋 거들기 판·결과 카드(판 동안 위 steps는 1 — 배속 ×1로 묶음, 일시정지 없음)
  shiftFx.update(world, dt, peekView.isOpen);                                      // ✨ 거들기 효과: 판정 팝·입자·콤보·별 막대·결과 카드 별·동전·하트(판 바깥에선 쉼)
  if (!peekView.isOpen) shiftFx3d.update(world, dt);                              // ✨ 들여다보기를 닫으면 3D 효과를 비우고 떼어냄(한 번만 일하고 그다음은 바로 돌아감)
  if (farmPanel.isOpen && (inRoom() || tools.mode !== "view" || !world.farmHand)) endFarm();   // 🌱 방·건설 모드로 가거나 다른 섬을 불러오면 가꾸기 끝
  else if (farmPanel.isOpen) farmPanel.update(world, dt, farmProj);                                   // 🌱 밭 가꾸기 띠·칸 단추
  stepGridLines(dt, gridShown({ mode: tools?.mode, on: hud?.gridOn, room: inRoom() }));   // 건설 모드 격자선(▦, 땅 셰이더 세기만)
  peekLog.attach(world); if (peekView.isOpen && peekView.world !== world) peekView.close();                                                          // 들여다보기 사건 버퍼(안 볼 때도 카페·병원 사건만 쌓음 · 저장 안 함)
  if (talkView.isOpen && !world.units.includes(talkView.cur.u)) talkView.close(true);   // 💬 이야기하던 갈매미가 섬을 떠났거나 다른 섬을 불러옴: 이야기를 닫고 카메라를 되돌림(R11 검토)
  if (inRoom()) {                                                          // 방 화면: 섬은 그리지 않음
    daylight.world = world; storyFx.update(dt); daylight.update(dt, performance.now()); tickClock();  // 방 안에서도 바깥 시간이 흐름(방 조명·갈매미 잠자기가 따라감)
    const rv = peekView.isOpen ? peekView : roomView; rv.update(dt); stepTalkWait(dt); quality.frame(dt, performance.now());   // 🚪 카페·병원 들여다보기(peek.js)도 같은 길
    shiftFx3d.update(world, dt);                                               // ✨ 거들기 3D 효과(들여다보기 안만 — peek.update가 갈매미 자리를 정한 다음)
    const ex = renderer.toneMappingExposure; renderer.toneMappingExposure = ROOM_EXPOSURE;   // 방 밝기는 방 조명이 정함(섬 노출과 따로)
    if (rv.isOpen) { gullPhotos.pump(); renderer.render(rv.scene, rv.camera); } renderer.toneMappingExposure = ex; requestAnimationFrame(frame); return;   // 📸 방 안에서도 끼룩 사진을 찍음(이어서 그리는 방이 덮음)
  }
  // 바뀐 청크만 다시 만듦. 높이가 스르르 바뀌는 동안은 60 ms에 한 번만(매 프레임 다시 그리면 무거움)
  const now = performance.now(); if (!world.shaping.size || now - lastSync > 60) { chunks.sync(controls.target, 4, camera.position.distanceTo(controls.target)); lastSync = now; }   // + 거리별 상세도(프레임당 4 ms만큼만 나눠 만듦)
  world.grid.visit?.(Math.floor(toGridX(controls.target.x)) >> 5, Math.floor(toGridZ(controls.target.z)) >> 5);   // 지나온 청크(저장 visited — 미니맵 「가 본 곳」용, 시뮬에는 안 쓰임)
  stream.update(controls.target, drawDist * 0.7, 3);                             // 바깥 땅: 그리기 반경 안 조각만(프레임당 3 ms만큼 나눠 만듦)
  cullFar(now);
  daylight.focus = controls.target; daylight.world = world; storyFx.update(dt); daylight.update(dt, now); powerRange.update(tools);   // world: 가로등·등불이 풍차 전기를 확인
  world.winterYear = winterYearOf(daylight.now());                              // 첫눈은 겨울마다 한 번(어느 해 겨울인지는 화면이 알려 줌)
  skyShow.update(dt, world.sky, controls.target, camera);
  festaView.update(dt, world.festival, world.festival ? world.standHeight(world.festival.x, world.festival.z) : 0);
  setGroundShade(1 - 0.8 * (daylight.glow ?? 0), world.snow ?? 0);           // 건물 밑동 그늘은 밤에 옅게(등불과 같은 부드러운 곡선), 눈 위에서는 푸르스름하게
  tickClock();
  weatherViews.update(dt, world.weather.kind, controls.target); sfx.ambience(world.weather.kind, dt);
  seasonLook.update(dt, world.season, world.weather.kind, world.snow); footprints.update(dt, world); leaves.update(dt, world.season, world.weather.kind, controls.target);
  if (now - lastSeason > 1000) { lastSeason = now; world.setSeason(seasonNow()); world.festKey = festivalKey(new Date()); if (world.setDay(dailyKey(new Date())) && ready) greetSoon();   // 켜 둔 채 날짜가 바뀌어도 첫 인사
    world.boatClock = clockOf(new Date()); world.boatHold = !!hud.coach?.step; }   // ⛵ 배 시계: 진짜 기기 날짜·시각(시간 배수·계절 바꿔 보기와 상관없음) · 처음 안내 중엔 첫 배를 미룸
  followSun();                                                                  // 해(달) 방향은 시간대에 따라, 그림자 범위는 보는 곳을 따라
  if (now - lastToon > 700) { toon.sweep(); lastToon = now; }   // 새로 생긴 모델도 툰으로
  const talking = islandTalk.active;                                             // 💬 이야기 중: 카메라는 talkFocus가 맡음(키·따라가기·궤도 조작은 쉼)
  if (!talking) keyCamera(dt);
  unitViews.sync(ready ? dt * steps : dt, playAnim, WALK_SCALE, RUN_SCALE, SPEED_BOOST, simT, camera);
  buildingViews.updateConstruction(dt, controls.target);
  juice.update();                                                                // 주스: 몸·건물 찌그러짐·떨어짐을 이번 프레임 자리에 더함(이름표·말풍선이 그 자리를 봄)
  buildingViews.lanterns.update(dt, daylight.glow, controls.target, drawDist * 0.7, quality.cfg.lampLights > 0);   // 문 옆 벽 등불: 밤·전기 세기(매 프레임), 자리·켜짐은 0.25초마다 또는 건물이 움직일 때(render/wallLanterns.js), 주스가 건물을 움직인 뒤에 불러야 같은 프레임에 따라감 · 빛 번짐은 성능 우선에서 끔
  { const fx = Math.round(toGridX(controls.target.x) / 8), fz = Math.round(toGridZ(controls.target.z) / 8), key = `${world.powerRev},${world.buildings.size},${fx},${fz}`;   // 분수 둘레 둥근 돌길(groundPattern.js): 건물이 바뀌거나 보는 곳이 8칸 옮겨질 때만 다시 고름
    if (key !== plazaKey) { plazaKey = key; const fs = [];
      for (const b of world.buildings.values()) if (BUILDINGS[b.defId]?.fountainFx && b.cells?.length) { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of b.cells) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } fs.push({ x: x0, z: z0, w: x1 - x0 + 1, d: z1 - z0 + 1 }); }
      setPlazas(plazaSlots(fs, { x: fx * 8, z: fz * 8 })); } }
  tickFountains(dt, renderer.domElement.height);                                 // 분수 물·물방울 시간(셰이더가 움직임) · 물방울 크기는 그리는 화면 높이로
  evolveFx.update(world, dt);
  unitViews.setNight(daylight.night ?? 0);                                      // 🌙 밤 발밑 빛(이름표를 숨겨도 갈매미 자리가 보이게 · 정신없음 정리)
  gullTags.update(dt, world, unitViews, camera, innerWidth, innerHeight, { mode: hud.uiPrefs?.tags, build: tools.mode !== "view", follow: unitControl.follow, form: document.documentElement.dataset.form, night: (daylight.night ?? 0) > 0.5 });   // 말풍선보다 먼저(말풍선이 이름표 위로)
  lifeViews.update(dt, camera, innerWidth, innerHeight);
  sparkleView.update(dt, world, camera, innerHeight);
  boatViews.update(dt, camera, innerWidth, innerHeight);                         // ⛵ 손님·배·부두 배지
  pierDress.update(dt, { hideBoat: !!boatViews.incoming }); fireworks.update(dt, world, world.harbor?.() || world.center);   // ⭐ 부두 꾸밈 · 🎆 ★5 밤 불꽃
  sparkleEdge.update(dt, ready && tools.mode === "view" && !inRoom(), edgeBox);
  dreams.step(); poke.stepReal(performance.now()); dreamView.update(dt, world, dreams, camera, innerWidth, innerHeight);
  water.userData.tick(simT); water.userData.setRain(world.weather.kind === "rain" || world.weather.kind === "storm", dt); clouds.userData.tick(dt); clouds.position.set(controls.target.x, 0, controls.target.z);   // 구름은 보는 곳을 따라감
  if (waterDirty && now - lastWater > 300) { waterWin.dirty = true; waterDirty = false; lastWater = now; }   // 땅을 바꾸면 물가 자료(깊이·파도·쓸려 오는 물)도 다시
  waterWin.update(controls.target);                                              // 보는 곳이 32칸 넘게 옮겨지면 창을 옮김
  if (!talking) unitControl.update(dt);             // 따라가기
  { const ms = performance.now(); fuss.step(ready ? dt * steps : 0, fussMs == null ? dt : Math.min(0.25, (ms - fussMs) / 1000)); fussMs = ms; }   // 🆘 깜짝 소동(마을 시간)·흔들기·어질어질(실제 초)·착지 — 들고 있는 위치가 정해진 뒤
  hud.showTug(!inRoom() && world.canTug(unitControl.follow), unitControl.follow?.fishT);   // 입질 동안만 당기기 버튼
  minimap.update(dt); tools.tick();                  // 십자선 모드: 화면 가운데 칸
  const lim = SOFT - GRID_W; controls.target.x = THREE.MathUtils.clamp(controls.target.x, -lim, lim); controls.target.z = THREE.MathUtils.clamp(controls.target.z, -lim, lim);   // 섬 밖 바다로도 감(끝없는 세계). 아주 먼 곳(소프트 한계)만 막음
  if (talking || islandTalk.active) { const tu = talkView.cur?.u; if (tu && talkView.cur.cam === islandCam) islandTalk.follow(gullFeet(tu)); islandTalk.step(dt, document.documentElement.dataset.motion === "reduce"); }
  else { controls.update(); viewCam.tick(now); }   // 가까운 비스듬히: 90° 방향·거리별 각도 지킴(건설 모드도 같음)
  hud.setHeading(viewCam.orbit().yaw);    // 화면 돌리기 알약의 나침반(바뀔 때만 DOM을 고침)
  keepCameraAboveGround();
  buildingViews.updateBadges(camera, innerWidth, innerHeight); noPower.update(innerWidth, innerHeight); spendFx.update(innerWidth, innerHeight);
  if (now - lastHud > 200) { const hb = showOverviewBtn({ len: camera.position.distanceTo(controls.target), following: !!unitControl.follow, portrait: portrait(), homeLen: viewHomeLen(viewCam.mode, portrait()), mode: tools.mode, inRoom: inRoom(), away: Math.hypot(controls.target.x - HOME_TARGET.x, controls.target.z - HOME_TARGET.z) }); if (homeBtn.hidden === hb) homeBtn.hidden = !hb; }
  if (now - lastHud > 200) stepPeekHint();
  if (now - lastHud > 200) { lastHud = now; hud.update({ count: chunks.meshes.size, rebuilt: chunks.rebuilt, fps: quality.fps, tris: chunks.triangles }); }   // 글자판은 1초에 5번만
  // 그림자 지도: 해·그림자 범위가 옮겨지면 바로, 그림자를 드리우는 것이 움직이면 설정 간격대로, 아무것도 안 움직이면 20프레임에 한 번만 다시 그림
  if (Math.abs(sun.position.x - sunAt.x) + Math.abs(sun.position.y - sunAt.y) + Math.abs(sun.position.z - sunAt.z) > 0.05) { sunAt.copy(sun.position); quality.kickShadow(); }
  quality.hold = !ready;                            // 불러오는 동안 느린 것은 자동 낮추기에 세지 않음
  quality.frame(dt, now, unitViews.casting > 0 || lifeViews.anims.length > 0 || buildingViews.animating || juice.animating);
  poolFor(worldRoot).sync(camera, sun);             // 묶어 그리는 나무·바위·밭 틀: 화면·그림자 범위에 든 것만 인스턴스로
  buildingThumbs.pump();                             // 기다리는 건물 사진이 있으면 한 장(이어서 그리는 섬이 덮음)
  gullPhotos.pump();                                 // 📸 기다리는 끼룩 사진이 있으면 한 장(같은 방법)
  juice.preRender(); renderer.render(scene, camera); juice.postRender(); requestAnimationFrame(frame);   // 줌 펀치는 그리는 동안만
}
addEventListener("resize", () => { fitView(); renderer.setSize(innerWidth, innerHeight); });
// 시간 배수(테스트용): 시각·날짜·계절이 빨리 감 + 마을 진행(눈 쌓임·갈매미 하루)도 simSpeed배. 실제 시간 모드에서만 날짜가 바뀜
const TIME_MULTS = [[1, 1, "×1"], [60, 2, "×60, 1분에 한 시간"], [1440, 4, "×1440, 1분에 하루"], [86400, 8, "×86400, 1초에 하루"]];   // [시계 배수, 마을 진행 배수, 라벨] — 게임 ⏩ 배속(edition.js)과 따로, 둘이 겹치면 곱(프레임당 최대 12번)
let simSpeed = 1;
hud.onTimeMult = to => { const j = TIME_MULTS.findIndex(m => m[0] === to), i = j >= 0 ? j : (TIME_MULTS.findIndex(m => m[0] === daylight.mult) + 1) % TIME_MULTS.length, [m, sp, l] = TIME_MULTS[i];   // to = 고른 배수(없으면 다음 값)
  if (m > 1 && daylight.mode !== "real") { daylight.mode = "real"; document.getElementById("timeMode").textContent = "시간: 실제 시간"; }
  daylight.setMult(m); simSpeed = sp; return l; };
// 판·배속 고르기(설정 칸 · 시간 칩 · F 키가 모두 이리로)
hud.onEdition = v => { const r = edition.setLocal(v); if (!r.ok && r.reason === "account") hud.status("🎟️ 이용권은 계정에 맞춰 정해져요", { kind: "warn" });
  else if (r.ok) hud.status(edition.isPaid ? "🎟️ 유료 이용권: 이제 ⏩ 배속을 쓸 수 있어요" : "🎟️ 무료로 바꿨어요. 배속은 ×1로 돌아갔어요", { kind: edition.isPaid ? "good" : "info" }); };
hud.onSpeed = v => { const r = v === "next" ? edition.cycleSpeed() : edition.setSpeed(+v); if (!r.ok && r.reason === "locked") { hud.speedLocked(); return; }
  if (r.ok) hud.status(r.speed > 1 ? `⏩ 배속 ×${r.speed}` : "▶ 보통 빠르기"); };
const TIME_MODES = [["real", "실제 시간"], ["noon", "낮 고정"], ["fast", "빠르게, 1분에 한 시간"]];
hud.onTimeMode = to => { const j = TIME_MODES.findIndex(m => m[0] === to), i = j >= 0 ? j : (TIME_MODES.findIndex(m => m[0] === daylight.mode) + 1) % TIME_MODES.length; daylight.mode = TIME_MODES[i][0]; daylight.last = -1; return TIME_MODES[i][1]; };
const STYLES = [["toon", "툰"], ["clay", "클레이"], ["basic", "기본"]];
function applyStyle(s) { toon.setStyle(s); roomView.toon.setStyle(s); peekView.toon.setStyle(s); tintGround(); try { localStorage.setItem("galmaemiman-style", s); } catch { /* 무시 */ } return STYLES.find(x => x[0] === s)[1]; }
hud.onToon = to => applyStyle(STYLES.some(x => x[0] === to) ? to : STYLES[(STYLES.findIndex(x => x[0] === toon.style) + 1) % STYLES.length][0]);   // 그림체: 툰 → 클레이 → 기본
{ let s0 = null; try { s0 = localStorage.getItem("galmaemiman-style"); } catch { /* 무시 */ } if (s0 && s0 !== "toon" && STYLES.some(x => x[0] === s0)) document.getElementById("toonBtn").textContent = `그림체: ${applyStyle(s0)}`; }
hud.savedLabel = () => lastSaved ? `마지막 저장 ${new Date(lastSaved).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}` : "아직 저장 안 함";
hud.timeLabel = () => daylight.label(); hud.today = () => daylight.now();
hud.weatherLabel = () => `${SEASONS[world.season]?.icon ?? ""} ${SEASONS[world.season]?.name ?? ""} · ${WEATHER[world.weather.kind].icon} ${WEATHER[world.weather.kind].name}${world.sky ? ` · ${SKY_EVENTS[world.sky.kind].icon} ${SKY_EVENTS[world.sky.kind].name}` : ""}`;
hud.weatherNow = () => ({ kind: world.weather.kind, icon: WEATHER[world.weather.kind].icon, name: WEATHER[world.weather.kind].name });   // 🧭 위 네비 ☀️ 칸 작은 줄(개편 R3)
hud.onWeatherInfo = () => hud.status(`${hud.weatherLabel()} · ${[SEASON_NOTE[world.season], WEATHER_NOTE[world.weather.kind]].filter(Boolean).join(" · ")} · ${tempNote(world.air, indoorTemp(world.air), world.units)}`);
const SEASON_PICKS = [null, "spring", "summer", "autumn", "winter"];
const seasonText = () => seasonPick ? SEASONS[seasonPick].name : `${SEASONS[seasonOf(daylight.now())].name}, 실제 날짜대로`;
hud.onSeasonMode = to => { seasonPick = to !== undefined && SEASON_PICKS.includes(to) ? to : SEASON_PICKS[(SEASON_PICKS.indexOf(seasonPick) + 1) % SEASON_PICKS.length]; world.setSeason(seasonNow()); return seasonText(); };
hud.setSeasonLabel(seasonText());
hud.settingNow = () => ({ season: seasonPick || "real", time: daylight.mode, mult: daylight.mult, toon: toon.style, edition: edition.edition, speed: edition.speed });   // 설정 고르기 칸의 ✓
hud.onQuality = mode => { quality.set(mode); world.maxGulls = quality.cfg.maxGulls ?? 20; world.maxGuests = quality.cfg.maxGuests ?? MAX_GUESTS; world.boatSkip = !!quality.cfg.boatLite; boatViews?.setLite(world.boatSkip); hud.setSummon(world); hud.status(`그래픽: ${quality.cfg.name} · 갈매미 모델 정밀도는 다음에 열 때부터`); return quality.mode; };
hud.setQuality(quality.mode);
requestAnimationFrame(frame);

// 자동 시험용 손잡이
window.__island = { peekView, peekLog, openPeek, camera, islandTalk, talkView, startTalk, controls, storyFx, sfx, juice, edition, footprints, roomView, festaView, daylight, toon, quality, weatherViews, seasonLook, skyShow,
  sky: kind => kind === "firstSnow" ? world.firstSnow(true) : world.startSky(kind, true),   // 드문 하늘을 바로 띄워 보기: "rainbow" | "meteor" | "firstSnow"
  setSeason: s => { seasonPick = s; world.setSeason(seasonNow()); }, get world() { return world; }, get chunks() { return chunks; }, get view() { return view; }, get stream() { return stream; }, get waterWin() { return waterWin; }, get tools() { return tools; }, get unitControl() { return unitControl; }, get sparkleView() { return sparkleView; }, get dreams() { return dreams; }, get dreamView() { return dreamView; }, get poke() { return poke; }, get fuss() { return fuss; }, get lifeViews() { return lifeViews; }, get moduleViews() { return moduleViews; }, get decor() { return decor; }, get unitViews() { return unitViews; }, get buildingViews() { return buildingViews; }, get boatViews() { return boatViews; }, get pierDress() { return pierDress; }, get fireworks() { return fireworks; }, get hud() { return hud; }, get rewards() { return rewards; }, reward: (ev, arg) => { const r = rewardOf(ev, arg, world); if (r) rewards.push(r); return r; }, get cloud() { return cloud; }, camera, controls, renderer, scene, viewCam, twoFinger, thumbs: buildingThumbs, photos: gullPhotos,
  run(seconds) { for (let i = 0, n = Math.round(seconds * 30); i < n; i++) world.update(1 / 30); } };
Object.assign(window.__island, { shiftFx, shiftFx3d });   // ✨ 거들기 효과 층(시험·스크린샷용)
