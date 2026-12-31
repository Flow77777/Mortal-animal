#!/usr/bin/env python3
"""Gera ícone do app (Leorion) e splash (arena) nos tamanhos do projeto Android."""
import os
from PIL import Image, ImageEnhance

ROOT = os.path.join(os.path.dirname(__file__), "..")
RES = os.path.join(ROOT, "android/app/src/main/res")
LION = Image.open(os.path.join(ROOT, "www/assets/img/leao.png")).convert("RGBA")
ARENA = Image.open(os.path.join(ROOT, "www/assets/img/arena.jpg")).convert("RGB")


def icon(size, foreground=False):
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0) if foreground else (22, 6, 7, 255))
    lion_h = int(size * (0.72 if foreground else 0.96))
    lion_w = int(LION.width * lion_h / LION.height)
    lion = LION.resize((lion_w, lion_h), Image.LANCZOS)
    canvas.alpha_composite(lion, ((size - lion_w) // 2, size - lion_h - (0 if foreground else int(size * 0.01))))
    return canvas


def cover(img, w, h):
    scale = max(w / img.width, h / img.height)
    resized = img.resize((int(img.width * scale) + 1, int(img.height * scale) + 1), Image.LANCZOS)
    x = (resized.width - w) // 2
    y = (resized.height - h) // 2
    return resized.crop((x, y, x + w, y + h))


for density in ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]:
    d = os.path.join(RES, f"mipmap-{density}")
    if not os.path.isdir(d):
        continue
    for name in ["ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"]:
        p = os.path.join(d, name)
        if not os.path.exists(p):
            continue
        size = Image.open(p).width
        icon(size, foreground=name == "ic_launcher_foreground").save(p)
        print("ícone:", p, size)

for dirpath, _, files in os.walk(RES):
    for fn in files:
        if fn in ("splash.png", "splash.jpg"):
            p = os.path.join(dirpath, fn)
            w, h = Image.open(p).size
            img = ImageEnhance.Brightness(cover(ARENA, w, h)).enhance(0.82)
            out = os.path.join(dirpath, "splash.jpg")  # JPG: mesmo recurso @drawable/splash, bem mais leve
            if out != p and os.path.exists(p):
                os.remove(p)
            img.save(out, quality=80, optimize=True)
            print("splash:", out, (w, h))
print("OK")
