"""
Packs rendered frames for the web (needs Pillow).

    python pack.py <render dir> <public/build/v1> [wide|tall]

Writes wide.seq / tall.seq (see src/sequence.js for the format) and the seven
chapter stills per cut used for first paint, reduced motion, and Save-Data.
"""

import io
import json
import os
import struct
import sys

from PIL import Image

BG = (6, 7, 12)
CUTS = {"wide": ("desktop", 121, 52), "tall": ("mobile", 73, 52)}


def encode(path, quality):
    frame = Image.open(path).convert("RGBA")
    flat = Image.new("RGBA", frame.size, BG + (255,))
    flat.alpha_composite(frame)
    out = io.BytesIO()
    flat.convert("RGB").save(out, "WEBP", quality=quality, method=6)
    return out.getvalue()


def coarse_to_fine(n):
    seen, order = set(), []
    for step in (16, 8, 4, 2, 1):
        for i in [*range(0, n, step), n - 1]:
            if i not in seen:
                seen.add(i)
                order.append(i)
    return order


src, dst = sys.argv[1:3]
os.makedirs(dst, exist_ok=True)
only = sys.argv[3:]
for cut, (folder, n, quality) in CUTS.items():
    if only and cut not in only:
        continue
    frames = [encode(os.path.join(src, folder, f"{i:03d}.png"), quality) for i in range(n)]
    order = coarse_to_fine(n)
    head = json.dumps([[i, len(frames[i])] for i in order], separators=(",", ":")).encode()
    with open(os.path.join(dst, cut + ".seq"), "wb") as f:
        f.write(struct.pack("<I", len(head)) + head)
        for i in order:
            f.write(frames[i])
    for k in range(7):
        with open(os.path.join(dst, f"{cut}-{k}.webp"), "wb") as f:
            f.write(encode(os.path.join(src, folder, f"{round(k * (n - 1) / 6):03d}.png"), 70))
    print(cut, n, "frames", os.path.getsize(os.path.join(dst, cut + ".seq")) // 1024, "KB; first still",
          os.path.getsize(os.path.join(dst, cut + "-0.webp")) // 1024, "KB")
