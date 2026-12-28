"""Split the hero strips for layered gear, using content/hero-rig.json:
  <strip>_front.png  head and crossing arm, drawn over armour
  hero_attack.png    with the painted sword removed (weapons are separate images)
Also cuts the steel and violet swords as upright images with the grip at a known point."""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

root = Path(__file__).parent.parent
chars, gear = root / "assets/build/chars", root / "assets/build/gear"
gear.mkdir(exist_ok=True)
rig = json.loads((root / "content/hero-rig.json").read_text())
F = 336

for name in ("hero_walk", "hero_attack", "hero_react"):
    body = Image.open(chars / f"{name}.png").convert("RGBA")
    base, front = Image.new("RGBA", body.size), Image.new("RGBA", body.size)
    for k, p in enumerate(rig[name]):
        a = np.array(body.crop((k * F, 0, k * F + F, body.height)))
        yy, xx = np.mgrid[:a.shape[0], :F]
        rgb = a[..., :3].astype(int)
        r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        grey = (rgb.max(2) - rgb.min(2) < 62) & (rgb.sum(2) > 300) & (b >= r - 12)
        if "grip" in p:
            x, y, tx, ty = p["grip"]
            L = np.hypot(tx - x, ty - y)
            t = ((xx - x) * (tx - x) + (yy - y) * (ty - y)) / L
            off = np.abs((xx - x) * (ty - y) - (yy - y) * (tx - x)) / L
            if k == 0:  # keep one clean copy as the steel sword
                m = (t > 10) & (t < L + 16) & (off < 21)
                c = a.copy(); c[~m] = 0
                ang = np.degrees(np.arctan2(-(ty - y), tx - x)) - 90
                big = Image.new("RGBA", (400, 400)); big.paste(Image.fromarray(c), (200 - x, 280 - y))
                big = big.rotate(-ang, Image.BICUBIC, center=(200, 280))
                ImageDraw.Draw(big).rounded_rectangle((195, 262, 205, 296), 4, fill=(120, 74, 40), outline=(48, 26, 14), width=2)
                big.crop((150, 120, 250, 310)).save(gear / "sword-steel.png")
            gold = (r > 95) & (b < 0.36 * r) & (g > 0.45 * r) & (g < 0.92 * r)
            a[(t > 24) & (t < L + 18) & (off < 16)] = 0
            a[(t > 2) & (t <= 26) & (off < 30) & (grey | nd.binary_dilation(gold, iterations=2))] = 0
            a[(t < -8) & (t > -34) & (off < 13) & gold & (off < 12) & ~((yy > p["belt"][1] - 10) & (np.abs(xx - p["belt"][0]) < 26))] = 0
        base.paste(Image.fromarray(a), (k * F, 0))
        mask = Image.new("L", (F, a.shape[0]))
        d = ImageDraw.Draw(mask)
        hx, hy, tilt = p["head"]
        d.ellipse((hx - 44, hy - 42, hx + 42, hy + 47), fill=255)
        for arm in p["arms"]:
            pts = [tuple(q) for q in arm]
            d.line(pts, fill=255, width=25, joint="curve")
            for (x, y) in pts:
                d.ellipse((x - 13, y - 13, x + 13, y + 13), fill=255)
            x, y = pts[-1]
            d.ellipse((x - 17, y - 17, x + 17, y + 17), fill=255)
        rgb = a[..., :3].astype(int)
        cloth = (rgb.max(2) - rgb.min(2) < 45) & (rgb.sum(2) > 360)
        cloth &= ((xx - hx) / 36) ** 2 + ((yy - hy) / 48) ** 2 > 1  # eyes and teeth are not cloth
        f = a.copy()
        keep = (np.array(mask) > 0) & ~nd.binary_dilation(cloth, iterations=1)
        f[..., 3] = (f[..., 3] * keep).astype("uint8")
        front.paste(Image.fromarray(f), (k * F, 0))
    base.save(chars / f"{name}.png")
    front.save(chars / f"{name}_front.png")

# Violet sword from the stone art
st = np.array(Image.open(root / "assets/build/props/sword_stone.png")).astype(int)
yy, xx = np.mgrid[:st.shape[0], :st.shape[1]]
v = (st[..., 2] > st[..., 1] + 14) & (st[..., 3] > 200) & (yy < 180) & (xx > 55) & (xx < 155) & (st[..., :3].sum(2) < 560)
lab, _ = nd.label(nd.binary_closing(v, iterations=3))
keep = nd.binary_fill_holes(lab == np.bincount(lab[lab > 0]).argmax())
st[~keep] = 0
ys, xs = np.where(keep)
blade = Image.fromarray(st.astype("uint8"), "RGBA").crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)).resize((42, 136), Image.LANCZOS)
im = Image.new("RGBA", (100, 190))
im.alpha_composite(blade, (29, 2))
hilt = Image.new("RGBA", (400, 760))
d = ImageDraw.Draw(hilt)
d.rounded_rectangle((180, 568, 220, 712), 16, fill=(74, 48, 96), outline=(30, 18, 44), width=8)
guard = [(80, 520), (200, 556), (320, 520), (296, 580), (200, 606), (104, 580)]
d.polygon(guard, fill=(233, 176, 62))
d.line(guard + guard[:1], fill=(70, 38, 14), width=9, joint="curve")
d.line([(104, 540), (200, 570), (296, 540)], fill=(255, 226, 140), width=7)
im.alpha_composite(hilt.resize((100, 190), Image.LANCZOS))
im.save(gear / "sword-violet.png")
