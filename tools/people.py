"""Recolours painted figures into new people: the prisoner's body and the rival (100) with his bronze armour."""
import json, math
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

root = Path(__file__).parent.parent
chars, gear = root / "assets/build/chars", root / "assets/build/gear"
F = 336

def ramp(lum, dark, light, gain=1.0):
    t = np.clip(lum * gain, 0, 1)[..., None]
    return np.array(dark) * (1 - t) + np.array(light) * t

# Prisoner: short chestnut hair, undyed dress, no jewellery
im = Image.open(chars / "woman_idle.png").convert("RGBA")
a = np.array(im).astype(float)
yy, x = np.mgrid[:a.shape[0], :a.shape[1]]
xx = x % F
r, g, b, al = (a[..., i] for i in range(4))
mx, mn = a[..., :3].max(2), a[..., :3].min(2)
lum = mx / 255
hairy = (mx < 92) & (mx - mn < 44) & (al > 30)
thick = nd.binary_dilation(nd.binary_opening(hairy, iterations=4), iterations=6) & hairy
bob = ((xx - 170) / 60) ** 2 + ((yy - 118) / 66) ** 2 < 1
tail = thick & (yy > 60) & (yy < 385) & (xx < 172) & ~bob
al[nd.binary_dilation(tail, iterations=2) & ((mx < 105) | (xx < 100)) & (xx < 172) & (yy < 385)] = 0
al[(yy < 380) & (xx < 104)] = 0
al[~bob & (yy < 165) & (xx < 150)] = 0
hair = hairy & (yy < 180)
gold = (r > 120) & (b < 0.55 * r) & (g > 0.5 * r) & (mx - mn > 80)
laurel = gold & (yy < 165) & (xx < 166)
red = (r > 40) & (g < 0.46 * r) & (b < 0.46 * r) & (yy > 165) & (yy < 325)
c = a[..., :3]
c[hair] = ramp(lum, (30, 14, 10), (150, 86, 48), 2.6)[hair]
c[laurel] = ramp(lum, (60, 30, 18), (164, 98, 56))[laurel]
c[red] = ramp(lum, (66, 60, 62), (206, 196, 178), 1.15)[red]
trim = gold & (b < 0.36 * r) & (yy >= 165) & (yy < 335)
c[trim] = ramp(lum, (70, 50, 34), (160, 126, 88))[trim]
# keep the main figure only
lab, n = nd.label(al > 60)
size = nd.sum(al > 60, lab, range(n + 1))
al[(al > 0) & (lab > 0) & (size[lab] < 900)] = 0
Image.fromarray(np.dstack([c, al]).clip(0, 255).astype("uint8"), "RGBA").save(root / "assets/sheets2x/prisoner_body.png")

# Rival: the hero's build with brown hair, crimson cloth and ember armour
rig = json.loads((root / "content/hero-rig.json").read_text())
def recolour(path, name):
    im = np.array(Image.open(path).convert("RGBA")).astype(float)
    yy, x = np.mgrid[:im.shape[0], :im.shape[1]]
    for k, p in enumerate(rig[name]):
        hx, hy, _ = p["head"]
        s = np.s_[:, k * F:k * F + F]
        c, xx = im[s], x[s] - k * F
        mx, mn = c[..., :3].max(2), c[..., :3].min(2)
        head = ((xx - hx) / 48) ** 2 + ((yy[s] - hy) / 50) ** 2 < 1
        hair = head & (c[..., 2] >= c[..., 0] - 6) & (mx < 150) & ((yy[s] < hy - 2) | (xx < hx - 24))
        c[hair, :3] = ramp(mx / 255, (28, 12, 8), (168, 92, 46), 2.0)[hair]
        cloth = (mx - mn < 60) & (mx > 88) & (c[..., 2] >= c[..., 0] - 14) & ~head & (yy[s] < p["belt"][1] + 48)
        c[cloth, :3] = ramp(mx / 255, (40, 4, 8), (206, 52, 34))[cloth]
    return Image.fromarray(im.clip(0, 255).astype("uint8"), "RGBA")

def put(cv, path, ox, oy, s, x, y, ang, sy=1.0):
    im = Image.open(path).convert("RGBA")
    k = im.width
    im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s * sy))), Image.LANCZOS)
    big = Image.new("RGBA", (500, 500))
    big.paste(im, (round(250 - ox * s), round(250 - oy * s * sy)))
    big = big.rotate(-ang, Image.BICUBIC, center=(250, 250))
    t = Image.new("RGBA", cv.size)
    t.paste(big, (round(x - 250), round(y - 250)))
    cv.alpha_composite(t)

for out, name, frames in (("rival_idle", "hero_react", [3, 4, 5, 6, 7, 6, 5, 4]), ("rival_attack", "hero_attack", [0, 1, 2, 4, 3, 6, 7, 0])):
    body, front = recolour(chars / f"{name}.png", name), recolour(chars / f"{name}_front.png", name)
    strip = Image.new("RGBA", (F * 8, body.height))
    for i, k in enumerate(frames):
        p, box = rig[name][k], (k * F, 0, k * F + F, body.height)
        cv = Image.new("RGBA", (F, body.height))
        (nx, ny), (fx, fy), (bx, by) = p["near"], p["far"], p["belt"]
        mx, my = (nx + fx) / 2, (ny + fy) / 2
        lean = -math.degrees(math.atan2(bx - mx, by - my))
        cv.alpha_composite(body.crop(box))
        put(cv, gear / "ember-chest.png", 72, 28, .5, mx, my, lean, math.hypot(bx - mx, by - my) / 45)
        put(cv, gear / "ember-pauldron.png", 72, 100, .4, fx, fy, lean)
        if "grip" in p:
            x, y, tx, ty = p["grip"]
            put(cv, gear / "sword-steel.png", 50, 160, 1, x, y, math.degrees(math.atan2(tx - x, y - ty)))
        cv.alpha_composite(front.crop(box))
        put(cv, gear / "ember-pauldron.png", 72, 100, .5, nx, ny, lean)
        strip.paste(cv, (i * F, 0))
    strip.save(chars / f"{out}.png")
