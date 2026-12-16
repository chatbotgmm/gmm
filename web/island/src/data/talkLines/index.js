// 💬 성향 8가지 대사 묶음(world/talk.js가 읽음). 성향마다 파일 하나: <V>_TOPIC(이야깃거리 → 대본 여러 개) · <V>_SAY(한마디들). 한 파일로 합칠 때(tools/bundle.py) 이름이 겹치지 않게 성향 이름을 붙임
import { TALK_SEA_TOPIC, TALK_SEA_SAY } from "./sea.js";
import { TALK_NIGHT_TOPIC, TALK_NIGHT_SAY } from "./night.js";
import { TALK_CRAFT_TOPIC, TALK_CRAFT_SAY } from "./craft.js";
import { TALK_GREEN_TOPIC, TALK_GREEN_SAY } from "./green.js";
import { TALK_SHINY_TOPIC, TALK_SHINY_SAY } from "./shiny.js";
import { TALK_BIG_TOPIC, TALK_BIG_SAY } from "./big.js";
import { TALK_TIMID_TOPIC, TALK_TIMID_SAY } from "./timid.js";
import { TALK_EASY_TOPIC, TALK_EASY_SAY } from "./easy.js";
export const VOICE_LINES = {
  sea: { TOPIC: TALK_SEA_TOPIC, SAY: TALK_SEA_SAY },
  night: { TOPIC: TALK_NIGHT_TOPIC, SAY: TALK_NIGHT_SAY },
  craft: { TOPIC: TALK_CRAFT_TOPIC, SAY: TALK_CRAFT_SAY },
  green: { TOPIC: TALK_GREEN_TOPIC, SAY: TALK_GREEN_SAY },
  shiny: { TOPIC: TALK_SHINY_TOPIC, SAY: TALK_SHINY_SAY },
  big: { TOPIC: TALK_BIG_TOPIC, SAY: TALK_BIG_SAY },
  timid: { TOPIC: TALK_TIMID_TOPIC, SAY: TALK_TIMID_SAY },
  easy: { TOPIC: TALK_EASY_TOPIC, SAY: TALK_EASY_SAY },
};
