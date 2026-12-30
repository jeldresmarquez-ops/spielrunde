# App-Symbole erzeugen: python scripts/make_icons.py
from pathlib import Path
from PIL import Image, ImageDraw
OUT = Path(__file__).parent.parent / 'icons'
S = 2048
def art(scale):
    im = Image.new('RGB', (S, S), '#0e2629')
    d = ImageDraw.Draw(im)
    p = lambda v: S / 2 + (v - 50) * S / 100 * scale
    def disc(x, y, r, c): d.ellipse([p(x - r), p(y - r), p(x + r), p(y + r)], fill=c)
    disc(31, 31, 17, '#ea4f3b'); disc(31, 31, 11, '#ff7159')
    disc(69, 69, 17, '#ffd042'); disc(69, 69, 11, '#ffe07d')
    def pawn(x, y, c):
        disc(x, y - 9, 8, c)
        d.rounded_rectangle([p(x - 9), p(y - 2.5), p(x + 9), p(y + 1.5)], radius=S * .015, fill=c)
        d.polygon([(p(x - 4.5), p(y)), (p(x + 4.5), p(y)), (p(x + 10), p(y + 13)), (p(x - 10), p(y + 13))], fill=c)
        d.rounded_rectangle([p(x - 14), p(y + 11), p(x + 14), p(y + 17)], radius=S * .02, fill=c)
    pawn(69, 31, '#f0e4ca'); pawn(31, 69, '#6a998c')
    return im
for name, size, scale in [('favicon-64', 64, 1.15), ('icon-192', 192, 1), ('icon-512', 512, 1), ('apple-touch-icon', 180, 1), ('icon-maskable-512', 512, .8)]:
    art(scale).resize((size, size), Image.LANCZOS).save(OUT / f'{name}.png', optimize=True)
