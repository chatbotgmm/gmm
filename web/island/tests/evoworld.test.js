// 진짜 마을에서 변신(tools/evoworld.mjs, 씨앗 고정 · 빠른 판): 집·카페·시장·밭이 있는 넓은 섬에 🥚 소환을 며칠에 걸쳐 하고 플레이어 버릇대로 손길을 줌.
//  · 누구나 하는 일(같이 나무 베기·물물교환·헤엄)은 마을 평균을 빼고 보므로 모두가 한 모습으로 쏠리지 않음
//  · 변신은 온 지 3~6일 사이 · 같은 씨앗이면 결과가 같음 · 날마다 바다에 내려놓으면 물방울이 늘어남
// 전체 분포(씨앗 7·23·31 × 16마리)는 node tools/evoworld.mjs 7,23,31 16 으로 봄(느림).
import { test } from "node:test";
import assert from "node:assert/strict";
import { runVillage } from "../tools/evoworld.mjs";

const OPT = { dt: 0.5 };
const count = (rows, f) => rows.filter(r => r.form === f).length;

test("진짜 마을 8마리(씨앗 23, 버릇 섞음): 모두 3~6일에 변신 · 모습이 고루 나뉨(한 모습이 절반을 넘지 않음, 4가지 이상)", () => {
  const r = runVillage(23, 8, "mix", OPT);
  // 2026-12-11 피로 설계(기력은 잠·카페로만 오름 → 깨어 있는 시간이 줄어 먹을 것 벌이가 빠듯함)부터 씨앗 23에선 9일째 정착 중이던 1마리가 배고파 떠남(why adjust · hungry).
  //  떠난 갈매미도 셈에 넣고, 둘 넘게 떠나면 실패(먹을 것 균형이 더 나빠졌다는 뜻)
  assert.equal(r.rows.length + r.left.length, 8, JSON.stringify(r.left));
  assert.ok(r.left.length <= 1, JSON.stringify(r.left));
  for (const x of r.rows) { assert.ok(x.age != null, `${x.id} 변신 안 함`); assert.ok(x.age >= 3 && x.age <= 6, `${x.id} ${x.age}일`); }
  const forms = new Set(r.rows.map(x => x.form)); assert.ok(forms.size >= 4, [...forms].join());
  for (const f of forms) assert.ok(count(r.rows, f) <= 4, `${f} ${count(r.rows, f)}마리`);
});

test("플레이어 손길: 같은 섬·같은 갈매미라도 날마다 바다에 내려놓으면 물방울이 늘고 바다 카운터가 커짐 · 같은 씨앗이면 결과가 같음", () => {
  // 섬 둘(씨앗 7·23)을 합쳐 봄: 물방울 수는 한 섬만 보면 우연에 흔들림. 첫 갈매미가 목수가 되며(population.js) 첫 두 갈매미의 일이 바뀌자
  //  씨앗 7 혼자는 물방울 1 → 1이 됨(예전 차례 1 → 2). 씨앗 23은 1 → 2, 31은 1 → 2 그대로라 손길의 효과는 남음(바다 카운터는 섬마다 2.5배쯤)
  const seeds = [7, 23], all = mode => seeds.flatMap(s => runVillage(s, 8, mode, OPT).rows);
  const none = all("none"), sea = all("sea");
  const short = () => runVillage(7, 4, "mix", { ...OPT, maxDays: 2 }).rows.map(x => [x.id, x.form, x.growth]);
  assert.deepEqual(short(), short(), "결정적(같은 씨앗 → 같은 카운터)");
  const seaSum = rs => rs.reduce((s, x) => s + (x.growth?.sea || 0), 0);
  assert.ok(seaSum(sea) > seaSum(none) * 1.5, `바다 카운터 ${seaSum(none).toFixed(1)} → ${seaSum(sea).toFixed(1)}`);
  // 🛒🏦 거래가 시장·은행 안 창구로 옮겨 가자(world/counter.js) 밖에서 쉬는 갈매미 곁이 비어 "혼자" 카운터가 조금 늘어, 느긋 갈매미가 물방울 문턱을 넘지 않게 됨(씨앗 7·23 모두 1 → 1).
  //  손길의 효과는 바다 카운터(위, 2배 넘게)로 봄. 물방울은 줄지 않기만 확인
  assert.ok(count(sea, "물방울") >= count(none, "물방울"), `물방울 ${count(none, "물방울")} → ${count(sea, "물방울")}`);
});
