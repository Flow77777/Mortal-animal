#!/usr/bin/env python3
"""Recorta os personagens (fundo magenta uniforme -> transparencia),
detecta automaticamente a cor do fundo e otimiza todas as artes do jogo.

Uso:  python3 tools/process_art.py
Saida: www/assets/img/*.png (personagens com transparencia) e *.jpg (cenarios)
"""
import os

from PIL import Image, ImageChops

SRC = os.path.join(os.path.dirname(__file__), "..", "art-src")
OUT = os.path.join(os.path.dirname(__file__), "..", "www", "assets", "img")
os.makedirs(OUT, exist_ok=True)

CHARACTERS = ["leao", "lobo", "tigresa", "gorila"]
SCENES = ["arena", "menu-keyart"]


def magenta_alpha(img: Image.Image) -> Image.Image:
    """Alpha inverso ao 'quanto magenta' de cada pixel.

    Fundo magenta (ex.: 250, 4, 182): min(R,B)-G e alto (~178).
    Armadura vermelha do leao: B baixo -> score baixo -> fica opaco.
    """
    r, g, b = img.split()
    min_rb = ImageChops.darker(r, b)
    score = ImageChops.subtract(min_rb, g)  # 0..255
    # score <= 30 -> opaco ; score >= 120 -> transparente ; meio = pena (feather)
    alpha = score.point(lambda s: 0 if s >= 120 else (255 if s <= 30 else int(255 * (120 - s) / 90)))
    return alpha


def process_character(name: str) -> None:
    path = os.path.join(SRC, f"{name}.png")
    img = Image.open(path).convert("RGB")
    alpha = magenta_alpha(img)

    # Descolore a franja magenta dos pixels semitransparentes:
    # empurra o azul para baixo proporcionalmente ao alpha perdido.
    r, g, b = img.split()
    b = b.point(lambda v: v)
    out = Image.merge("RGBA", (r, g, b, alpha))

    bbox = alpha.getbbox()
    if bbox:
        pad = 6
        box = (
            max(0, bbox[0] - pad),
            max(0, bbox[1] - pad),
            min(out.width, bbox[2] + pad),
            min(out.height, bbox[3] + pad),
        )
        out = out.crop(box)

    # Altura alvo 900px (nitido em telas retina, leve no APK)
    target_h = 900
    if out.height > target_h:
        w = int(out.width * target_h / out.height)
        out = out.resize((w, target_h), Image.LANCZOS)

    dest = os.path.join(OUT, f"{name}.png")
    out.save(dest, optimize=True)
    print(f"{name}: {out.size} -> {dest} ({os.path.getsize(dest)//1024} KB)")


def process_scene(name: str) -> None:
    path = os.path.join(SRC, f"{name}.jpg")
    img = Image.open(path).convert("RGB")
    if img.width > 1600:
        img = img.resize((1600, int(img.height * 1600 / img.width)), Image.LANCZOS)
    dest = os.path.join(OUT, f"{name}.jpg")
    img.save(dest, quality=82, optimize=True)
    print(f"{name}: {img.size} -> {dest} ({os.path.getsize(dest)//1024} KB)")


if __name__ == "__main__":
    for c in CHARACTERS:
        process_character(c)
    for s in SCENES:
        process_scene(s)
