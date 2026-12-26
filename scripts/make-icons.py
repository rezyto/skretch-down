#!/usr/bin/env python3
"""Gera o ícone original do Skretch Down (casinha isométrica laranja sobre branco)
e os ecrãs de arranque (splash) para o Android. Requer Pillow.

Uso: python3 scripts/make-icons.py
"""
import math
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")

ORANGE_TOP = (255, 146, 43)    # telhado
ORANGE_LEFT = (232, 89, 12)    # parede da frente (cor de acento da app)
ORANGE_RIGHT = (191, 64, 0)    # parede lateral
EDGE = (23, 24, 26)
WHITE = (255, 255, 255)
CREAM = (246, 244, 239)        # fundo da app (--bg claro)


def house(draw, cx, cy, s, edge_w):
    """Desenha a casinha isométrica centrada em (cx, cy) com escala s (px por unidade)."""
    c30 = math.cos(math.radians(30))

    def P(x, y, z):
        return (cx + (x - z) * c30 * s, cy + (x + z) * 0.5 * s - y * s)

    H, R = 0.8, 1.35  # altura das paredes e da cumeeira
    front = [P(0, 0, 1), P(1, 0, 1), P(1, H, 1), P(0, H, 1)]
    side = [P(1, 0, 1), P(1, 0, 0), P(1, H, 0), P(1, R, 0.5), P(1, H, 1)]
    roof = [P(0, H, 1), P(1, H, 1), P(1, R, 0.5), P(0, R, 0.5)]
    door = [P(0.38, 0, 1), P(0.62, 0, 1), P(0.62, 0.48, 1), P(0.38, 0.48, 1)]
    win = [P(1, 0.3, 0.68), P(1, 0.3, 0.32), P(1, 0.58, 0.32), P(1, 0.58, 0.68)]
    for poly, col in ((front, ORANGE_LEFT), (side, ORANGE_RIGHT), (roof, ORANGE_TOP)):
        draw.polygon(poly, fill=col)
        draw.line(poly + [poly[0]], fill=EDGE, width=edge_w, joint="curve")
    for poly in (door, win):
        draw.polygon(poly, fill=WHITE)
        draw.line(poly + [poly[0]], fill=EDGE, width=max(1, edge_w * 2 // 3), joint="curve")


def render(size, bg, shape, scale):
    """shape: 'square' (cantos redondos), 'circle', ou None (transparente)."""
    k = 4  # sobre-amostragem para suavizar
    S = size * k
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if shape == "square":
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.2), fill=bg)
    elif shape == "circle":
        d.ellipse([0, 0, S - 1, S - 1], fill=bg)
    s = S * scale
    # a casa ocupa ~1.73 s de largura e 2.1 s de altura (de -1.1 s a +1.0 s); centrar
    house(d, S / 2, S / 2 + 0.05 * s, s, max(2, int(S * 0.018)))
    return img.resize((size, size), Image.LANCZOS)


def main():
    dens = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
    for name, f in dens.items():
        d = os.path.join(RES, f"mipmap-{name}")
        os.makedirs(d, exist_ok=True)
        n = int(48 * f)
        render(n, WHITE, "square", 0.34).save(os.path.join(d, "ic_launcher.png"))
        render(n, WHITE, "circle", 0.30).save(os.path.join(d, "ic_launcher_round.png"))
        # ícone adaptável: 108dp, conteúdo dentro da zona segura (66dp)
        render(int(108 * f), None, None, 0.26).save(os.path.join(d, "ic_launcher_foreground.png"))
    # splash: casinha ao centro sobre o creme da app
    for folder in sorted(os.listdir(RES)):
        p = os.path.join(RES, folder, "splash.png")
        if os.path.exists(p):
            w, h = Image.open(p).size
            img = Image.new("RGB", (w, h), CREAM)
            m = min(w, h) // 3
            ic = render(m, None, None, 0.42)
            img.paste(ic, ((w - m) // 2, (h - m) // 2), ic)
            img.save(p)
    # ícone grande para o README / loja
    os.makedirs(os.path.join(ROOT, "docs"), exist_ok=True)
    render(512, WHITE, "square", 0.34).save(os.path.join(ROOT, "docs", "icon-512.png"))
    print("ícones e splash gerados")


if __name__ == "__main__":
    main()
