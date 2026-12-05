#!/usr/bin/env python3
"""벽 등불 모델(assets/props/wall_lantern.glb): 건물 문 옆에 작게 붙여 밤에 빛나는 등(render/wallLanterns.js).
lantern2_1k.glb(사용자 랜턴, 발광 마스크는 tools/lantern_mask.py)에서 만듦:
 - 면 수 18,732 → 약 1,600(meshoptimizer, 위치·UV·노멀은 남은 꼭짓점 그대로). 벽에 0.4 m쯤으로 작게 붙으니 원본 면 수가 필요 없음
 - 기본색 1024 → 512px JPEG 90, 발광 마스크 512 → 256px PNG. 재질 이름 wallLantern(가로등 lampBody 규칙에 안 걸리게), extras.lamp = 유리 가운데(모델 좌표)
 - 품질 단계 없이 한 파일(작아서 1k·2k·4k를 나눌 까닭이 없음)
사용: python3 tools/wall_lantern.py <meshoptimizer가 든 node_modules 폴더> [목표 면 수=1600]
필요: numpy, Pillow, node"""
import io, json, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from import_prop import read_glb, acc, write

HERE = os.path.dirname(os.path.abspath(__file__)); PROPS = os.path.join(HERE, "..", "assets", "props")

def image_bytes(j, b, i):
    bv = j["bufferViews"][j["images"][i]["bufferView"]]; o = bv.get("byteOffset", 0); return bytes(b[o:o + bv["byteLength"]])

def main():
    mods, target = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 1600
    j, b = read_glb(os.path.join(PROPS, "lantern2_1k.glb")); pr = j["meshes"][0]["primitives"][0]
    pos, uv, nrm = (acc(j, b, pr["attributes"][k]) for k in ("POSITION", "TEXCOORD_0", "NORMAL")); idx = acc(j, b, pr["indices"]).ravel().astype(int)
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f: json.dump({"pos": pos.ravel().tolist(), "idx": idx.tolist()}, f); tmp = f.name
    r = json.loads(subprocess.run(["node", os.path.join(HERE, "wall_lantern_simplify.mjs"), mods, tmp, str(target)], check=True, capture_output=True, text=True).stdout); os.unlink(tmp)
    new = np.array(r["idx"], int); used = np.unique(new); remap = np.full(len(pos), -1); remap[used] = np.arange(len(used)); new = remap[new]
    pos, uv, nrm = pos[used], uv[used], nrm[used]
    print("tris", len(idx) // 3, "->", len(new) // 3, "verts", len(used), "error", round(r["err"], 4))
    base = Image.open(io.BytesIO(image_bytes(j, b, 0))).convert("RGB").resize((512, 512), Image.LANCZOS); jb = io.BytesIO(); base.save(jb, "JPEG", quality=90)
    mask = Image.open(io.BytesIO(image_bytes(j, b, 1))).convert("L").resize((256, 256), Image.BOX); mb = io.BytesIO(); mask.save(mb, "PNG", optimize=True)
    n8 = np.clip(np.round(nrm * 127), -127, 127).astype("i1"); n8 = np.concatenate([n8, np.zeros((len(n8), 1), "i1")], 1)
    views = [(jb.getvalue(), None, None), (pos.astype("<f4").tobytes(), 12, 34962), (n8.tobytes(), 4, 34962), (uv.astype("<f4").tobytes(), 8, 34962), (new.astype("<u2").tobytes(), None, 34963), (mb.getvalue(), None, None)]
    mat = j["materials"][0]
    jj = {"asset": {"version": "2.0", "generator": "gmm wall_lantern.py"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"],
          "accessors": [{"bufferView": 1, "componentType": 5126, "count": len(pos), "type": "VEC3", "min": pos.min(0).tolist(), "max": pos.max(0).tolist()},
                        {"bufferView": 2, "componentType": 5120, "count": len(pos), "type": "VEC3", "normalized": True},
                        {"bufferView": 3, "componentType": 5126, "count": len(pos), "type": "VEC2"},
                        {"bufferView": 4, "componentType": 5123, "count": len(new), "type": "SCALAR"}],
          "images": [{"mimeType": "image/jpeg", "bufferView": 0}, {"mimeType": "image/png", "bufferView": 5}], "textures": [{"sampler": 0, "source": 0}, {"sampler": 0, "source": 1}],
          "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}],
          "materials": [{"pbrMetallicRoughness": {"metallicFactor": 0.1, "roughnessFactor": 0.8, "baseColorTexture": {"index": 0, "texCoord": 0}}, "name": "wallLantern",
                         "emissiveFactor": mat["emissiveFactor"], "emissiveTexture": {"index": 1, "texCoord": 0}, "extras": mat.get("extras", {})}],
          "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2}, "indices": 3, "material": 0}]}],
          "nodes": [{"name": "wallLantern", "mesh": 0}], "scenes": [{"nodes": [0]}], "scene": 0}
    out = os.path.join(PROPS, "wall_lantern.glb"); write(out, jj, views); print(out, os.path.getsize(out), "bytes")

if __name__ == "__main__":
    main()
