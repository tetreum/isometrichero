"""Recoloured people and enemy variants: drowned (teal fire), cursed (violet fire), townsfolk, extra swords."""
from pathlib import Path
import numpy as np
from PIL import Image
root = Path(__file__).parent.parent / "assets/build"
ch, gear = root / "chars", root / "gear"
F = 336

def hsv(c):
    mx, mn = c.max(-1), c.min(-1); d = mx - mn + 1e-6
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, np.where(mx > 0, d / (mx + 1e-6), 0), mx
def rgb(h, s, v):
    k = lambda n: (n + h / 60) % 6
    f = lambda n: v - v * s * np.clip(np.minimum(k(n), 4 - k(n)), 0, 1)
    return np.stack([f(5), f(3), f(1)], -1)
def shift(path, out, move, sat=1.0, val=1.0, lo=335, hi=65, floor=.28):
    a = np.array(Image.open(path).convert("RGBA")).astype(float)
    h, s, v = hsv(a[..., :3])
    warm = ((h >= lo) | (h <= hi)) & (s > floor)
    new = rgb((h + move) % 360, np.clip(s * sat, 0, 1), np.clip(v * val, 0, 255))
    a[warm, :3] = new[warm]
    Image.fromarray(a.clip(0, 255).astype("uint8"), "RGBA").save(out)

for name, move, sat, val in (("drowned", 145, .85, 1.0), ("cursed", 262, .8, 1.05)):
    for n in ("skel_idle", "skel_attack", "caster_idle", "brute_idle", "brute_attack", "bones", "reaper"):
        shift(ch / f"{n}.png", ch / f"{n}_{name}.png", move, sat, val)

def ramp(l, dark, light, gain=1.0):
    t = np.clip(l * gain, 0, 1)[..., None]
    return np.array(dark) * (1 - t) + np.array(light) * t
# Townsmen from the standing hero: white tunic and navy hair change colour
hero = np.array(Image.open(ch / "hero_walk.png").convert("RGBA"))[:, F:2 * F].astype(float)
yy, xx = np.mgrid[:hero.shape[0], :F]
for n, hair, cloth in (("miller", ((60, 26, 8), (214, 132, 60)), ((38, 52, 14), (164, 186, 84))), ("captain", ((96, 100, 110), (246, 246, 240)), ((10, 24, 58), (74, 128, 200)))):
    a = hero.copy(); c = a[..., :3]
    mx, mn = c.max(-1), c.min(-1)
    top = yy < 120
    dark = top & (c[..., 2] >= c[..., 0] - 4) & (mx < 150) & ((yy < 92) | (xx < 150))
    white = (mx - mn < 60) & (mx > 88) & (c[..., 2] >= c[..., 0] - 14) & (yy > 112)
    c[dark] = ramp(mx / 255, *hair, 2.2)[dark]; c[white] = ramp(mx / 255, *cloth)[white]
    Image.fromarray(a.clip(0, 255).astype("uint8"), "RGBA").save(ch / f"{n}.png")
# Oracle: silver hair, sea green dress
a = np.array(Image.open(ch / "woman_idle.png").convert("RGBA")).astype(float)
yy, _ = np.mgrid[:a.shape[0], :a.shape[1]]
c = a[..., :3]; mx, mn = c.max(-1), c.min(-1)
hair = (mx < 96) & (mx - mn < 46) & (yy < 390)
red = (c[..., 0] > 40) & (c[..., 1] < .46 * c[..., 0]) & (c[..., 2] < .46 * c[..., 0]) & (yy > 160)
# Only whole locks change: thin dark lines (brows, lashes, outlines) stay dark, and the border blends
import scipy.ndimage as ndi
core = ndi.binary_dilation(ndi.binary_opening(hair, iterations=3), iterations=4) & hair
soft = ndi.gaussian_filter(core.astype(float), 1.1)[..., None] * (mx < 130)[..., None]
silver = ramp(mx / 255, (74, 84, 112), (240, 246, 255), 2.5)
c[:] = c * (1 - soft) + silver * soft
hair = np.zeros_like(hair)
c[hair] = ramp(mx / 255, (74, 84, 112), (240, 246, 255), 2.5)[hair]; c[red] = ramp(mx / 255, (4, 40, 48), (70, 206, 190), 1.1)[red]
Image.fromarray(a.clip(0, 255).astype("uint8"), "RGBA").save(ch / "oracle.png")
# Swords: the violet blade in other metals
for n, move in (("tide", -95), ("ember", 90), ("crown", 130)):
    a = np.array(Image.open(gear / "sword-violet.png").convert("RGBA")).astype(float)
    h, s, v = hsv(a[..., :3]); cool = (h > 180) & (h < 330) & (s > .15)
    new = rgb((h + move) % 360, np.clip(s * 1.05, 0, 1), np.clip(v * 1.12, 0, 255)); a[cool, :3] = new[cool]
    Image.fromarray(a.clip(0, 255).astype("uint8"), "RGBA").save(gear / f"sword-{n}.png")
print("folk done")

