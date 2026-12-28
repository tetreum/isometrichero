"""Cut the 2x sheets into animation strips (8 frames of 336 px) and trimmed props."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

root = Path(__file__).parent.parent
src, out = root / "assets/sheets2x", root / "assets/build"
ROWS = {  # row bounds in original sheet pixels
    "characters": ([0, 155, 312, 448, 615, 756], ["hero_walk", "hero_attack", "hero_react", "brute_walk", "skel_walk"]),
    "enemies": ([0, 170, 339, 438, 544, 660, 756], ["brute_idle", "brute_attack", "skel_idle", "skel_attack", "caster_idle", "bones"]),
    "woman": ([0, 258, 508, 756], ["woman_idle", "woman_walk", "woman_laugh"]),
}
for sheet, (ys, names) in ROWS.items():
    im = Image.open(src / f"{sheet}.png")
    for i, n in enumerate(names):
        strip = im.crop((0, ys[i] * 2, im.width, ys[i + 1] * 2))
        strip.save(out / "chars" / f"{n}.png")
        a = np.array(strip)[..., 3] > 128
        feet = [int(max(np.flatnonzero(a[:, k * 336:(k + 1) * 336].any(1)), default=0)) for k in range(8)]
        print(n, strip.size, "feet", feet)

# The get-up sheet is not on an even grid: cut between figures and centre each on its body.
up = Image.open(src / "hero_lying_down_getting_up.png")
strip = Image.new("RGBA", (336 * 16, 400))
for row, (y0, y1) in enumerate(((210, 385), (385, 590))):
    part = up.crop((0, y0 * 2, up.width, y1 * 2))
    solid = np.array(part)[..., 3] > 150
    lab, n = nd.label(nd.binary_closing(solid, iterations=2))
    size = nd.sum(solid, lab, range(1, n + 1))
    boxes = sorted((o[1].start, o[1].stop, o[0].stop) for o, z in zip(nd.find_objects(lab), size) if z > 3000)
    assert len(boxes) == 8, len(boxes)
    for k, (x0, x1, bottom) in enumerate(boxes):
        lo = (boxes[k - 1][1] + x0) // 2 if k else 0
        hi = (x1 + boxes[k + 1][0]) // 2 if k < 7 else part.width
        fig = part.crop((lo, 0, hi, part.height))
        cx = (x0 + x1) // 2 - lo
        fig = fig.crop((cx - 167, 0, cx + 167, fig.height))
        strip.paste(fig, ((row * 8 + k) * 336 + 1, 370 - bottom))
strip.crop((0, 0, 336 * 8, 400)).save(out / "chars/hero_fall.png")
strip.crop((336 * 8, 0, 336 * 16, 400)).save(out / "chars/hero_rise.png")

PROPS = {  # name: x, y, w, h in original sheet pixels
    "temple": (22, 23, 241, 323), "column": (285, 28, 43, 166), "post": (491, 96, 52, 114), "post2": (279, 203, 56, 133),
    "stump": (348, 235, 56, 101), "stump2": (417, 106, 57, 96), "fence": (572, 154, 86, 99), "head": (769, 371, 83, 72),
    "rubble": (774, 439, 102, 79), "rubble2": (865, 457, 71, 57), "sword_stone": (30, 362, 98, 156),
    "chest_green": (144, 368, 73, 73), "chest_red": (152, 456, 63, 61), "armor": (486, 378, 79, 46), "blades": (578, 450, 72, 68),
    "skull_altar": (670, 355, 82, 165), "arch": (1076, 360, 91, 159), "fire_blue": (1181, 368, 59, 147), "fire_orange": (1260, 368, 60, 147),
    "bush": (31, 550, 92, 80), "ivy": (144, 550, 78, 93), "vine": (235, 554, 56, 174), "ivy2": (32, 645, 85, 66), "ivy3": (103, 663, 107, 65),
    "planter": (303, 651, 91, 83), "fern": (316, 551, 68, 80), "ruin": (874, 374, 67, 65),
}
OUTSIDE = {
    "rock_top": (901, 34, 122, 122), "rock_block": (1045, 34, 119, 122), "rock_pile": (1181, 34, 132, 119), "rock_ivy": (733, 542, 89, 76),
    "bushes": (500, 546, 95, 69), "bushes2": (619, 548, 92, 70), "climber": (841, 532, 59, 88), "palm": (1261, 539, 54, 78), "pot": (1204, 560, 50, 57),
    "grapes1": (26, 541, 135, 92), "grapes2": (179, 542, 138, 93), "grapes3": (338, 542, 135, 100),
    "bust": (35, 660, 122, 72), "ruin2": (312, 663, 102, 67), "ruin3": (438, 646, 119, 82), "torch_blue": (588, 631, 47, 105), "torch_orange": (724, 661, 47, 75),
    "crystal": (853, 643, 57, 93), "arch_wall": (428, 367, 95, 152), "arch_wall2": (319, 370, 89, 149), "column2": (542, 345, 49, 172), "column3": (661, 378, 49, 139),
    "trident": (789, 678, 47, 57), "rail": (965, 429, 103, 88), "rail2": (845, 429, 102, 88),
}
for sheet, items in (("scenario", PROPS), ("outside_enviroment", OUTSIDE)):
  im = Image.open(src / f"{sheet}.png")
  full = np.array(im)
  lab, _ = nd.label(full[..., 3] > 100)
  for n, (x, y, w, h) in items.items():
      p = 8
      box = (max(0, x * 2 - p), max(0, y * 2 - p), (x + w) * 2 + p, (y + h) * 2 + p)
      crop = full[box[1]:box[3], box[0]:box[2]].copy()
      l = lab[box[1]:box[3], box[0]:box[2]]
      ids = np.bincount(l[l > 0])
      # Drop bits of neighbouring props: components that mostly live outside this box.
      for k in np.nonzero(ids)[0]:
          if ids[k] < 0.5 * (lab == k).sum():
              crop[nd.binary_dilation(l == k, iterations=3)] = 0
      Image.fromarray(crop, "RGBA").save(out / "props" / f"{n}.png")
# Hanging vines: drop the stone beam they are painted on.
for n in ("grapes1", "grapes2", "grapes3"):
    g = Image.open(out / f"props/{n}.png")
    v = np.array(g).astype(int)
    v[(np.arange(v.shape[0])[:, None] < 78) & (np.ptp(v[..., :3], axis=2) < 48) & (v[..., :3].sum(2) > 170)] = 0
    Image.fromarray(v.astype("uint8"), "RGBA").save(out / f"props/{n}.png")

# The stone after the sword is pulled: remove the blade and its glow.
st = np.array(Image.open(out / "props/sword_stone.png")).astype(int)
r, g, b = st[..., 0], st[..., 1], st[..., 2]
yy = np.arange(st.shape[0])[:, None]
xx = np.arange(st.shape[1])[None, :]
st[(yy < 205) & ((xx > 92) | (yy < 172)) & (xx > 70) & (xx < 165) & (b > r + 28)] = 0
st[yy[:, 0] < 158] = 0
lab2, _ = nd.label(st[..., 3] > 60)
st[lab2 != np.bincount(lab2[lab2 > 0]).argmax()] = 0
solid = nd.binary_closing(st[..., 3] > 60, iterations=5)
hole = nd.binary_fill_holes(solid) & (st[..., 3] < 200) & (yy < 215)
near = nd.distance_transform_edt(st[..., 3] < 200, return_distances=False, return_indices=True)
deep = nd.binary_erosion(hole, iterations=3)
st[hole] = np.concatenate([st[near[0], near[1]][hole][:, :3] * np.where(deep, 0.5, 0.8)[hole][:, None], np.full((hole.sum(), 1), 255)], 1).astype(int)
soft = np.stack([nd.gaussian_filter(st[..., i].astype(float), 1.6) for i in range(3)], -1)
edge = nd.binary_dilation(hole, iterations=2) & (st[..., 3] > 200)
st[edge, :3] = soft[edge].astype(int)
Image.fromarray(st.clip(0, 255).astype("uint8"), "RGBA").save(out / "props/stone_empty.png")

# Temple frieze: replace two gold glyphs with laurel sprays that follow the beam.
tp = Image.open(out / "props/temple.png").convert("RGBA")
pad = Image.new("RGBA", tp.size)
for quad in (((78, 130), (122, 146), (122, 175), (78, 160)), ((319, 221), (371, 241), (371, 273), (319, 256))):
    ImageDraw.Draw(pad).polygon(quad, fill=(34, 46, 63, 255))
pad = pad.filter(ImageFilter.GaussianBlur(0.8))
tp.alpha_composite(pad)
spray = Image.new("RGBA", (400, 400))
d = ImageDraw.Draw(spray)
for side in (-1, 1):
    d.line([(200, 270), (200 + side * 70, 225), (200 + side * 110, 150)], fill=(150, 98, 34), width=9)
    for k in range(6):
        u = k / 5
        x, y = 200 + side * (25 + 88 * u ** 0.8), 262 - 118 * u
        for up in (-1, 1):
            leaf = Image.new("RGBA", (400, 400))
            ImageDraw.Draw(leaf).ellipse((x - 9, y - 24, x + 9, y + 10), fill=(226, 172, 74), outline=(96, 58, 20), width=3)
            spray.alpha_composite(leaf.rotate(-side * (30 - 40 * u) + up * 42, Image.BICUBIC, center=(x, y + 8)))
for cx, cy, slope in ((100, 153, 0.36), (345, 248, 0.36)):
    m = spray.transform((400, 400), Image.AFFINE, (1, 0, 0, -slope, 1, slope * 200), Image.BICUBIC).resize((50, 50), Image.LANCZOS)
    tp.alpha_composite(m, (cx - 25, cy - 26))
tp.save(out / "props/temple.png")

# The get-up sheet has bluer hair than the walking hero: bring it closer.
for n in ("hero_fall", "hero_rise"):
    h = np.array(Image.open(out / f"chars/{n}.png")).astype(float)
    navy = (h[..., 2] > h[..., 0] + 6) & (h[..., 2] > h[..., 1] + 8) & (h[..., :3].max(2) < 175) & (h[..., 2] > 1.35 * h[..., 1])
    h[navy, :3] = h[navy, :3] * (0.66, 0.68, 0.62)
    Image.fromarray(h.astype("uint8"), "RGBA").save(out / f"chars/{n}.png")
print(len(PROPS) + len(OUTSIDE), "props")
