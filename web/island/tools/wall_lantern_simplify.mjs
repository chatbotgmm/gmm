// 벽 등불(wall_lantern.glb)용 면 줄이기: lantern2 모델의 위치·인덱스를 받아 meshoptimizer로 면 수를 줄인 인덱스를 JSON으로 출력.
// tools/wall_lantern.py가 부름. 필요: npm의 meshoptimizer(사용: node tools/wall_lantern_simplify.mjs <meshoptimizer 폴더> <입력.json> <목표 면 수>)
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const [dir, input, target] = process.argv.slice(2);
const { MeshoptSimplifier } = await import(pathToFileURL(dir + "/meshoptimizer/index.module.js").href);
await MeshoptSimplifier.ready;
const { pos, idx } = JSON.parse(readFileSync(input, "utf8"));
const P = new Float32Array(pos), I = new Uint32Array(idx);
const [out, err] = MeshoptSimplifier.simplify(I, P, 3, Math.min(I.length, (+target) * 3), 0.05, []);
process.stdout.write(JSON.stringify({ idx: Array.from(out), err }));
