#!/usr/bin/env python3
"""Kenney 장식 모델 가져오기(assets/deco/*.glb). 사용: python3 -I tools/import_kenney.py <받은 묶음을 푼 폴더>

받은 폴더 안에 이 이름으로 풀어 둠(OpenGameArt에서 받은 zip 그대로):
  x_kenney_pirate-kit_2.1/  x_kenney_fantasy-town-kit_2.0/  x_kenney_holiday-kit/  x_nature/
하는 일(파일은 데이터로만 읽음 — 안의 것을 실행하지 않음):
  - 면 수는 그대로(모델당 44~608삼각형). 쓰는 정점 속성만 남김: 위치·노멀(+텍스처 묶음은 UV). 접선(TANGENT, 노멀맵이 없어 안 씀)·애니메이션(보물 상자 열기)은 뺌
  - 텍스처 묶음(해적·판타지 마을·홀리데이)은 묶음마다 하나인 colormap.png(512px, 32px 폭 색 띠 16줄)를 128px로 줄여(띠 8px — 색·세로 그러데이션 유지)
    glb 안에 넣음(Textures/ 폴더 없이 한 파일). 모델마다 텍스처를 따로 올리므로 GPU 메모리를 모델당 약 1.4 MB → 0.09 MB로
  - Nature Kit는 텍스처 없이 재질 색만 씀(UV도 뺌). 재질 색(sRGB로 적힘)은 선형으로 바꿈. extensionsUsed의 KHR_materials_unlit은 실제로 쓰는 재질이 없어 지움(밤에 혼자 밝게 빛나지 않게)
  - 금속도는 0(render/assets.js normalize도 0으로 둠)
"""
import io, json, os, struct, sys
from PIL import Image

KITS = {
    "pirate": ("x_kenney_pirate-kit_2.1", "Models/GLB format"),
    "town": ("x_kenney_fantasy-town-kit_2.0", "Models/GLB format"),
    "holiday": ("x_kenney_holiday-kit", "Models/GLB format"),
    "nature": ("x_nature", "Models/GLTF format"),
}
# 게임 id → (묶음, 원본 파일). catalog.js의 asset 경로 assets/deco/<id>.glb
MODELS = {
    "barrel": ("pirate", "barrel.glb"),
    "crate": ("pirate", "crate.glb"),
    "crateBottles": ("pirate", "crate-bottles.glb"),
    "treasureChest": ("pirate", "chest.glb"),
    "rowboat": ("pirate", "boat-row-small.glb"),
    "seaFlag": ("pirate", "flag.glb"),
    "stallRed": ("town", "stall-red.glb"),
    "stallGreen": ("town", "stall-green.glb"),
    "handcart": ("town", "cart.glb"),
    "woodFence": ("town", "fence.glb"),
    "hedge": ("town", "hedge-large.glb"),
    "lanternPost": ("holiday", "lantern.glb"),
    "signpost": ("nature", "sign.glb"),
    "tent": ("nature", "tent_detailedOpen.glb"),
    "woodpile": ("nature", "log_stackLarge.glb"),
    "mushrooms": ("nature", "mushroom_redGroup.glb"),
    "stoneColumn": ("nature", "statue_column.glb"),
    "obelisk": ("nature", "statue_obelisk.glb"),
    "stoneRing": ("nature", "statue_ring.glb"),
    "stoneHead": ("nature", "statue_head.glb"),
}
COMP = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
NUM = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def read_glb(path):
    b = open(path, "rb").read()
    assert b[:4] == b"glTF", path
    jl = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    off = 20 + jl
    bl, bt = struct.unpack("<II", b[off:off + 8])
    assert bt == 0x004E4942
    return j, b[off + 8:off + 8 + bl]


def convert(src, png, out):
    j, binb = read_glb(src)
    textured = png is not None
    keep_attr = {"POSITION", "NORMAL"} | ({"TEXCOORD_0"} if textured else set())
    used = []
    for m in j["meshes"]:
        for p in m["primitives"]:
            p["attributes"] = {k: v for k, v in p["attributes"].items() if k in keep_attr}
            used += list(p["attributes"].values()) + ([p["indices"]] if "indices" in p else [])
    used = sorted(set(used))
    new_bin, views, accs, remap = bytearray(), [], [], {}
    for i in used:
        a = j["accessors"][i]; bv = j["bufferViews"][a["bufferView"]]
        es = COMP[a["componentType"]] * NUM[a["type"]]
        assert bv.get("byteStride", es) == es, "stride"
        start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
        data = binb[start:start + es * a["count"]]
        while len(new_bin) % 4: new_bin.append(0)
        v = {"buffer": 0, "byteOffset": len(new_bin), "byteLength": len(data)}
        if "target" in bv: v["target"] = bv["target"]
        views.append(v); new_bin += data
        na = {k: a[k] for k in ("componentType", "count", "type", "min", "max", "normalized") if k in a}
        na["bufferView"] = len(views) - 1; remap[i] = len(accs); accs.append(na)
    for m in j["meshes"]:
        for p in m["primitives"]:
            p["attributes"] = {k: remap[v] for k, v in p["attributes"].items()}
            if "indices" in p: p["indices"] = remap[p["indices"]]
    j["accessors"], j["bufferViews"] = accs, views
    j.pop("animations", None)
    for mt in j.get("materials", []):
        pb = mt.setdefault("pbrMetallicRoughness", {}); pb["metallicFactor"] = 0.0; pb["roughnessFactor"] = 0.9
        mt.pop("extensions", None)
        if not textured:
            pb.pop("baseColorTexture", None)
            # Nature Kit 재질 색은 sRGB 값이 그대로 적혀 있음(glTF는 선형으로 읽음) → 그대로 두면 빨간 텐트가 분홍, 돌이 하얗게 바램. 선형으로 바꿔 원본 미리보기 색에 맞춤
            f = pb.get("baseColorFactor")
            if f: pb["baseColorFactor"] = [round(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4, 5) for c in f[:3]] + [f[3]]
    if textured:
        while len(new_bin) % 4: new_bin.append(0)
        views.append({"buffer": 0, "byteOffset": len(new_bin), "byteLength": len(png)}); new_bin += png
        j["images"] = [{"bufferView": len(views) - 1, "mimeType": "image/png", "name": "colormap"}]
    else:
        for k in ("images", "textures", "samplers"): j.pop(k, None)
    ext = [e for e in j.get("extensionsUsed", []) if e != "KHR_materials_unlit" and (textured or e != "KHR_texture_transform")]
    if ext: j["extensionsUsed"] = ext
    else: j.pop("extensionsUsed", None)
    j["asset"] = {"version": "2.0", "generator": "gmm tools/import_kenney.py (Kenney CC0)"}
    while len(new_bin) % 4: new_bin.append(0)
    j["buffers"] = [{"byteLength": len(new_bin)}]
    js = json.dumps(j, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(new_bin)
    with open(out, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack("<II", len(new_bin), 0x004E4942)); f.write(new_bin)
    return total


def main():
    root = sys.argv[1]
    out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "deco")
    os.makedirs(out_dir, exist_ok=True)
    total = 0
    for gid, (kit, name) in MODELS.items():
        d, sub = KITS[kit]
        src = os.path.join(root, d, sub, name)
        png = None
        if kit != "nature":
            im = Image.open(os.path.join(root, d, sub, "Textures", "colormap.png")).convert("RGB").resize((128, 128), Image.LANCZOS)
            buf = io.BytesIO(); im.save(buf, "PNG", optimize=True); png = buf.getvalue()
        n = convert(src, png, os.path.join(out_dir, gid + ".glb"))
        total += n
        print(f"{gid}.glb {n} bytes  ← {d}/{sub}/{name}")
    print("합계", total, "bytes")


if __name__ == "__main__":
    main()
