"""발소리 파일 만들기(assets/sfx/steps/*.mp3). 사용: python3 -I tools/make_footsteps.py <받은 원본을 모은 폴더> [출력 폴더]

원본(모두 CC0, OpenGameArt — assets/sfx/steps/README.md):
  kdd/wood01~03.ogg · kdd/leaves01~02.ogg · kdd/mud02.ogg · kdd/gravel.ogg · kdd/stone01.ogg   ("Different steps on wood, stone, leaves, gravel and mud")
  snow/SnowWalk/SnowWalk.ogg · SnowWalk2.ogg                                                   ("Walking on snow sound")
  sand_footsteps_0.mp3 · splash1.wav · splash2.wav                                             ("Water Splash and sand footsteps")
처리: 48 kHz 모노로 풀기 → 한 발 구간 자르기 → (필요하면) 저역 통과·고역 통과·높낮이(재표본) → 앞 무음 자르기(−50 dBFS 5 ms 앞)
      → 3 ms 페이드 인 · 25 ms 페이드 아웃 → 50 ms 최대 RMS를 −22 dBFS로 맞춤(꼭대기는 −3 dBFS 넘지 않게 더 줄임) → mp3 모노 64 kbps 48 kHz.
      다른 효과음과 같은 「−6 dB로 만들어 sfx.js가 ×2로 되돌리는」 약속을 따름(FILE_DB 기본값).
"""
import os
import subprocess
import sys

import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

SR = 48000
TARGET_RMS = -22.0      # dBFS, 50 ms 최대 RMS
PEAK_MAX = -3.0         # dBFS

# 이름: (원본, 시작 초, 끝 초, 처리 {lp: Hz, hp: Hz, pitch: 배율, mix: (원본, 시작, 끝, dB)})
RECIPE = {
    # 풀: 마른 잎 밟는 소리를 부드럽게(저역 통과) + 낮춘 변형 둘
    "grass1": ("kdd/leaves01.ogg", 0.0, 0.39, {"lp": 2600}),
    "grass2": ("kdd/leaves02.ogg", 0.0, 0.40, {"lp": 2600}),
    "grass3": ("kdd/leaves01.ogg", 0.0, 0.39, {"lp": 1800, "pitch": 0.86}),
    "grass4": ("kdd/leaves02.ogg", 0.0, 0.40, {"lp": 1800, "pitch": 0.9}),
    # 모래: 긴 녹음에서 한 발씩
    "sand1": ("sand_footsteps_0.mp3", 0.19, 0.47, {"lp": 7000}),
    "sand2": ("sand_footsteps_0.mp3", 0.83, 1.10, {"lp": 7000}),
    "sand3": ("sand_footsteps_0.mp3", 2.03, 2.31, {"lp": 7000}),
    "sand4": ("sand_footsteps_0.mp3", 5.66, 5.94, {"lp": 7000}),
    # 젖은 모래·진흙(물가 모래, 비 오는 날 모래·흙): 진흙 + 모래 한 발에 작은 물 튐을 섞음
    "wet1": ("kdd/mud02.ogg", 0.0, 0.26, {"lp": 4000}),
    "wet2": ("kdd/mud02.ogg", 0.0, 0.26, {"lp": 3000, "pitch": 0.88}),
    "wet3": ("sand_footsteps_0.mp3", 2.65, 2.92, {"lp": 2400, "mix": ("splash2.wav", 0.67, 0.94, -14)}),
    # 흙(밭·흙길): 자갈 한 줌을 둘로 나눔 + 모래 한 발을 낮게
    "dirt1": ("kdd/gravel.ogg", 0.0, 0.30, {"lp": 3200}),
    "dirt2": ("kdd/gravel.ogg", 0.16, 0.46, {"lp": 3200}),
    "dirt3": ("sand_footsteps_0.mp3", 6.22, 6.50, {"lp": 2200, "pitch": 0.85}),
    # 나무(나무 바닥 길·다리·부두·낚시터): 저음을 조금 덜어 폰 스피커(400 Hz 아래가 거의 안 나옴)에서도 들리게
    "wood1": ("kdd/wood01.ogg", 0.0, 0.24, {"hp": 260}),
    "wood2": ("kdd/wood02.ogg", 0.0, 0.24, {"hp": 260}),
    "wood3": ("kdd/wood03.ogg", 0.0, 0.30, {"hp": 260}),
    "wood4": ("kdd/wood02.ogg", 0.0, 0.24, {"hp": 260, "pitch": 1.15}),
    # 눈: 두 녹음의 첫 뽀드득과 뒤쪽 뽀드득
    "snow1": ("snow/SnowWalk/SnowWalk.ogg", 0.0, 0.36, {"lp": 9000}),
    "snow2": ("snow/SnowWalk/SnowWalk2.ogg", 0.0, 0.34, {"lp": 9000}),
    "snow3": ("snow/SnowWalk/SnowWalk2.ogg", 0.22, 0.52, {"lp": 9000}),
    "snow4": ("snow/SnowWalk/SnowWalk.ogg", 0.30, 0.62, {"lp": 7000, "pitch": 0.92}),
    # 돌(바위·계단): 돌 한 발 + 낮춘·높인 변형(돌길은 원래 발소리 footstep00~03을 그대로 씀)
    "stone1": ("kdd/stone01.ogg", 0.03, 0.29, {}),
    "stone2": ("kdd/stone01.ogg", 0.03, 0.29, {"pitch": 0.85, "lp": 5000}),
    "stone3": ("kdd/stone01.ogg", 0.03, 0.29, {"pitch": 1.12, "lp": 6000}),
    # 물(헤엄치는 물장구): 물 튐의 짧은 조각
    "water1": ("splash1.wav", 0.54, 0.80, {"lp": 5000}),
    "water2": ("splash1.wav", 0.88, 1.12, {"lp": 5000}),
    "water3": ("splash2.wav", 0.67, 0.93, {"lp": 4500}),
    # 집 안(방 바닥): 같은 나무 발소리를 낮추고 먹먹하게(저역 통과) — 바깥 나무 길보다 부드러운 「톡」.
    #  (처음엔 「Steps in wood floor」 녹음을 썼으나 에너지의 98%가 400 Hz 아래라 폰 스피커 흉내에서 −17 ~ −22 dB 작아져 뺌)
    "room1": ("kdd/wood01.ogg", 0.0, 0.24, {"hp": 320, "lp": 2200, "pitch": 0.9}),
    "room2": ("kdd/wood03.ogg", 0.0, 0.30, {"hp": 320, "lp": 2200, "pitch": 0.9}),
    "room3": ("kdd/wood02.ogg", 0.0, 0.24, {"hp": 320, "lp": 2000, "pitch": 0.85}),
}


def load(path):
    d = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(d, dtype=np.float32).astype(np.float64)


def rms50(x):
    w = int(0.05 * SR)
    if len(x) < w:
        x = np.pad(x, (0, w - len(x)))
    c = np.cumsum(np.concatenate([[0], x ** 2]))
    return 10 * np.log10(((c[w:] - c[:-w]) / w).max() + 1e-15)


def cut(src, a, b, cache):
    if src not in cache:
        cache[src] = load(os.path.join(SRC, src))
    x = cache[src]
    return x[int(a * SR):int(b * SR)].copy()


def shape(x, op):
    if op.get("pitch"):
        p = op["pitch"]                                                 # 재표본: 0.86이면 낮고 길어짐
        x = resample_poly(x, 100, int(round(100 * p)))
    if op.get("hp"):
        x = sosfilt(butter(2, op["hp"], "highpass", fs=SR, output="sos"), x)
    if op.get("lp"):
        x = sosfilt(butter(2, op["lp"], "lowpass", fs=SR, output="sos"), x)
    return x


def make(name, rec, cache):
    src, a, b, op = rec
    x = shape(cut(src, a, b, cache), op)
    if op.get("mix"):
        ms, ma, mb, mdb = op["mix"]
        y = sosfilt(butter(2, 3000, "lowpass", fs=SR, output="sos"), cut(ms, ma, mb, cache))
        y *= 10 ** ((rms50(x) - rms50(y) + mdb) / 20)
        n = max(len(x), len(y)); x = np.pad(x, (0, n - len(x))) + np.pad(y, (0, n - len(y)))
    on = int(np.argmax(np.abs(x) * 10 ** (min(0.0, TARGET_RMS - rms50(x)) / 20) > 10 ** (-50 / 20)))   # 맞춘 크기로 −50 dBFS를 처음 넘는 곳
    x = x[max(0, on - int(0.005 * SR)):]
    fi, fo = int(0.003 * SR), int(0.025 * SR)
    x[:fi] *= np.linspace(0, 1, fi); x[-fo:] *= np.linspace(1, 0, fo)
    g = TARGET_RMS - rms50(x)
    pk = 20 * np.log10(np.abs(x).max()) + g
    if pk > PEAK_MAX:
        g -= pk - PEAK_MAX
    x *= 10 ** (g / 20)
    out = os.path.join(OUT, name + ".mp3")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f64le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "64k", "-ar", str(SR), "-ac", "1", out],
                   input=x.astype(np.float64).tobytes(), check=True)
    y = load(out)
    return {"name": name, "dur": round(len(x) / SR, 3), "rms50": round(rms50(y), 1), "peak": round(20 * np.log10(np.abs(y).max()), 1), "bytes": os.path.getsize(out)}


if __name__ == "__main__":
    SRC = sys.argv[1]
    OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "sfx", "steps")
    os.makedirs(OUT, exist_ok=True)
    cache, total = {}, 0
    for n, r in RECIPE.items():
        s = make(n, r, cache); total += s["bytes"]
        print(f'{s["name"]:8s} {s["dur"]:.3f}s rms50 {s["rms50"]:6.1f} peak {s["peak"]:5.1f} {s["bytes"]} B')
    print("합계", len(RECIPE), "개", total, "B")
