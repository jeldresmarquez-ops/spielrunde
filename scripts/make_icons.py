# App-Icons aus dem Steuerkreuz-Bild: python scripts/make_icons.py
# Neue Dateinamen (kreuz-…), damit Handys nicht das alte Icon aus dem Speicher nehmen.
from pathlib import Path
from PIL import Image
here = Path(__file__).parent
src = Image.open(here / 'steuerkreuz.webp').convert('RGB')
W = src.width
def icon(name, size, zoom=1.0):
    c = round(W / zoom); o = (W - c) // 2
    src.crop((o, o, o + c, o + c)).resize((size, size), Image.LANCZOS).save(here.parent / 'icons' / f'{name}.png', optimize=True)
icon('kreuz-64', 64, 1.3)
icon('kreuz-180', 180)
icon('kreuz-192', 192)
icon('kreuz-512', 512)
icon('kreuz-maskable-512', 512)  # Kreuz liegt schon in der sicheren Mitte
