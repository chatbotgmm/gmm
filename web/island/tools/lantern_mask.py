# lantern2: 유리판(밝은 회백색, 채도 낮음)만 발광 마스크로 → 재질 lampBody(가로등과 같은 규칙) + extras.lamp(빛 번짐 자리, 모델 좌표)
import sys, io; sys.path.insert(0, sys.argv[1])
import glow_mask as G, numpy as np
from PIL import Image
G.PROPS = sys.argv[2].rstrip("/") + "/"; WORK = 1024
j, b = G.read_glb(G.PROPS + "lantern2_4k.glb"); pr = j["meshes"][0]["primitives"][0]
pos, uv = (G.accessor(j, b, pr["attributes"][k]) for k in ("POSITION", "TEXCOORD_0")) ; idx = G.accessor(j, b, pr["indices"]).reshape(-1, 3).astype(int)
rgb = np.asarray(G.base_image(j, b).resize((WORK, WORK), Image.LANCZOS)).astype("f8") / 255
pm = G.position_map(pos, uv, idx, WORK, [np.array([0, 0, 0, 99])])
v = rgb.max(2); sat = (v - rgb.min(2)) / np.maximum(v, 1e-6); y = np.nan_to_num(pm[..., 1], nan=9)
k = G.smooth(0.5, 0.62, v) * (1 - G.smooth(0.12, 0.2, sat)) * (y > -0.43) * (y < 0.13)
mask = Image.fromarray((k * 255).round().astype("u1")).resize((512, 512), Image.BOX)
buf = io.BytesIO(); mask.save(buf, "PNG", optimize=True); png = buf.getvalue()
sel = k > 0.5; p = pm[sel]; print("lit texels", int(sel.sum()), "png", len(png), "y range", p[:, 1].min().round(3), p[:, 1].max().round(3))
Image.fromarray(((rgb * 0.6 * (1 - k[..., None]) + np.array([1, 0, 1]) * k[..., None]) * 255).astype("u1")).save(sys.argv[3])
lamp = [0.04, -0.15, 0.0]
for t in ("4k", "2k", "1k"):
    path = f"{G.PROPS}lantern2_{t}.glb"; G.embed(path, png, [])
    jj, bb = G.read_glb(path); m = jj["materials"][0]; m["name"] = "lampBody"; m["extras"] = {"lamp": lamp}; G.write_glb(path, jj, bb)
