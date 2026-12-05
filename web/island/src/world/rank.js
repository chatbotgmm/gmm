// 예전 마을 등급 자리: 이제 별(fame.js)이 큰 목표다. 등급 점수는 없앴고, 해금 번호(def.rank)와 축하금만 남음.
//  world.rank = min(3, 별) → 건물 해금(def.rank)·물가 배수·축제 조건은 예전 등급 번호를 그대로 읽음.
import { BUILDINGS } from "../data/catalog.js";
import { STARS } from "./fame.js";

/** 해금 표(별 0~3 = 예전 등급 0~3): { n, name, icon, need(평판), unlock: [건물 id] } */
export const RANKS = STARS.slice(0, 4);
export const RANK_REWARD = 5;                                                     // 별이 오르면 갈매미마다 축하금(중앙은행이 켜진 섬은 금고에서, World.issue)
/** 해금 목록에 보일 이름: 업그레이드로만 생기는 건물은 '일반병원 → 종합병원' */
export const unlockName = id => { const d = BUILDINGS[id]; return !d ? id : d.upgradeFrom ? `${BUILDINGS[d.upgradeFrom]?.name || d.upgradeFrom} → ${d.name}` : d.name; };
/** 이 건물을 지으려면 필요한 별(= 예전 등급 번호, 없으면 0) */
export const rankNeed = def => def.rank || 0;
