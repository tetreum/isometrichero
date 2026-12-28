"""Cut the later sheets (dungeon2_env, env3, env4, env5, skull_enemy): props, floor and wall textures, the skull king strip.
Boxes are x, y, w, h in original sheet pixels and come from the parts themselves, so shadows and loose bits are kept by padding."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

root = Path(__file__).parent.parent
src, out = root / "assets/sheets2x", root / "assets/build"
NAMES = {
    "dungeon2_env": {10: "g_wallgate", 11: "g_wallspike", 12: "g_wall", 13: "g_arch", 15: "g_wall2", 16: "g_pillar1", 17: "g_pillar2", 18: "g_pillar3", 19: "g_pillar4", 20: "g_spike_l", 21: "g_spike_r", 22: "g_corner",
        23: "g_garg1", 24: "g_garg2", 25: "g_garg3", 26: "g_garg4", 27: "g_fountain", 30: "g_basin", 31: "g_garg5", 34: "g_altar", 35: "g_candle", 46: "g_brazier", 38: "g_bowl", 39: "g_tripod", 50: "g_hang", 40: "g_cage", 45: "g_cage2",
        43: "g_grate", 52: "g_chest", 53: "g_chest_green", 54: "g_skulls", 55: "g_skel1", 56: "g_skel2", 49: "g_axe", 57: "g_shield", 58: "g_bones1", 59: "g_bones2", 60: "g_fence_r", 61: "g_fence_l", 62: "g_gate"},
    "env3": {7: "w_stairs", 10: "j_rail", 11: "j_rail2", 13: "j_parapet", 8: "j_fence_l", 9: "j_fence_r", 16: "j_gate", 17: "j_wall", 18: "j_arches", 20: "j_room", 21: "w_col1", 22: "w_col2", 23: "w_col3", 24: "j_pillar", 12: "j_pillar2",
        25: "j_fall1", 26: "j_fall2", 27: "j_falls", 28: "j_fall3", 29: "j_fall4", 30: "j_heart", 31: "j_brazier", 32: "j_brazier2", 33: "w_brazier", 34: "w_firebox", 35: "j_firebox", 36: "j_demon", 37: "j_skull", 38: "j_bowl",
        41: "w_ivy1", 42: "w_ivy2", 43: "w_ivy3", 47: "w_ivy4", 49: "w_ivy5", 39: "moss1", 40: "moss2", 50: "fern2", 51: "rockivy1", 52: "rockivy2", 53: "rockivy3", 54: "treasure", 55: "gold1", 57: "chest_ruby", 59: "gold2",
        60: "w_temple", 61: "w_ruin", 64: "w_stump", 65: "j_block", 66: "j_block2"},
    "env4": {27: "windmill", 28: "mill", 29: "sails", 30: "mine", 31: "tent", 24: "v_fence", 32: "v_fence2", 25: "v_fence_c", 33: "v_fence_v", 35: "v_shrine", 36: "v_warn", 37: "v_sign", 38: "v_sign2", 39: "v_fire", 40: "v_campfire",
        47: "pine1", 48: "pine2", 49: "pine3", 50: "pine4", 51: "v_flowers", 41: "v_bush", 43: "v_plant", 44: "v_grass1", 45: "v_grass2", 52: "tree1", 46: "sapling", 53: "v_barrels", 54: "v_crates", 55: "v_cart", 56: "v_cart2",
        57: "v_lamp", 58: "v_lamp2", 59: "v_tools", 60: "v_rope", 7: "v_rock1", 8: "v_rock2", 9: "v_rock3", 19: "v_rock4", 20: "v_rock5", 21: "v_rock6"},
    "env5": {8: "c_rock1", 9: "c_rock2", 19: "c_ship", 10: "c_gold", 11: "c_wreck", 14: "c_hull", 18: "c_hull2", 13: "c_planks", 20: "c_planks2", 28: "tentacle1", 29: "tentacle2", 30: "tentacle3", 24: "c_orb", 45: "obelisk", 31: "c_post",
        32: "c_sign", 33: "c_chest", 34: "c_chest2", 35: "c_chest_open", 36: "c_crate_gold", 37: "c_crate", 38: "c_barrels", 39: "c_anchor", 40: "c_anchor2", 41: "c_cannon", 42: "c_cannon2", 43: "c_rope", 44: "c_logs", 46: "c_fern",
        47: "c_leaf", 48: "c_shrub", 49: "c_grass1", 50: "c_grass2", 51: "c_grass3", 52: "c_bloom1", 53: "c_bloom2", 54: "c_bloom3", 55: "c_bones", 56: "c_stone", 57: "c_ribs", 59: "c_stones"},
}
WIDE = {"g_skulls": (-3, 0, 14, 28), "gold1": (-1, -1, 9, 4), "c_gold": (-2, -2, 6, 14), "v_grass2": (0, 0, 42, 12), "mine": (0, 0, 10, 6), "w_ruin": (0, 0, 22, 10), "g_brazier": (-4, -10, 8, 10), "g_bowl": (-4, -12, 8, 14), "g_tripod": (-4, -12, 8, 14),
        "g_hang": (-4, -4, 8, 8), "v_campfire": (-4, -18, 8, 20), "v_fire": (-4, -14, 8, 16), "tentacle1": (-12, 0, 20, 6), "tentacle2": (-20, 0, 24, 8), "tentacle3": (-14, 0, 20, 6), "windmill": (0, 0, 0, 0)}


def boxes(name):
    a = np.array(Image.open(root / f"{name}.png"))[..., 3] > 110
    lab, n = nd.label(a)
    size, found = nd.sum(a, lab, range(1, n + 1)), nd.find_objects(lab)
    b = [(o[1].start, o[0].start, o[1].stop - o[1].start, o[0].stop - o[0].start) for o, s in zip(found, size) if s > 250]
    return sorted(b, key=lambda r: ((r[1] + r[3]) // 90, r[0]))


count = 0
for sheet, names in NAMES.items():
    full = np.array(Image.open(src / f"{sheet}.png"))
    lab, _ = nd.label(full[..., 3] > 100)
    total = np.bincount(lab.ravel())
    b = boxes(sheet)
    for i, n in names.items():
        x, y, w, h = b[i]
        dx, dy, dw, dh = WIDE.get(n, (0, 0, 0, 0))
        x, y, w, h = x + dx, y + dy, w - dx * (dx < 0) + dw, h - dy * (dy < 0) + dh
        p = 8
        bx = (max(0, x * 2 - p), max(0, y * 2 - p), min(full.shape[1], (x + w) * 2 + p), min(full.shape[0], (y + h) * 2 + p))
        crop, l = full[bx[1]:bx[3], bx[0]:bx[2]].copy(), lab[bx[1]:bx[3], bx[0]:bx[2]]
        ids = np.bincount(l[l > 0])
        for k in np.nonzero(ids)[0]:
            if ids[k] < 0.5 * total[k]:
                crop[nd.binary_dilation(l == k, iterations=3)] = 0
        Image.fromarray(crop, "RGBA").save(out / "props" / f"{n}.png")
        count += 1

# Waterfalls: teal like the temple, and the cut edges of the water fade out instead of ending in a straight line
for n in ("j_fall1", "j_fall2", "j_fall3", "j_fall4", "j_falls"):
    f = out / "props" / f"{n}.png"
    a = np.array(Image.open(f)).astype(float)
    r, g, bl = a[..., 0].copy(), a[..., 1].copy(), a[..., 2].copy()
    a[..., 0], a[..., 1], a[..., 2] = r * 0.92, g * 0.95, np.clip(bl + (g - bl) * 0.85, 0, 255)
    h, w = a.shape[:2]
    yy = np.arange(h)[:, None] / h
    if n in ("j_fall1", "j_fall2"):
        # Keep only what falls: the flat water above the lip goes, so the fall begins at the edge of the floor
        xx = np.arange(w)[None, :]
        across = xx if n == "j_fall1" else w - 1 - xx
        lip = np.clip((yy * h - (118 - 0.5 * across)) / 7, 0, 1)
        side = np.clip(np.minimum(across, w - 1 - across) / 16, 0, 1)
        fade = np.clip((0.97 - yy) / 0.42, 0, 1) * lip * side
    else:
        edge = nd.distance_transform_edt(np.pad(a[..., 3] > 60, 1))[1:-1, 1:-1]
        soft = np.clip(edge / 34, 0, 1)
        k = np.clip((yy - 0.62) / 0.12, 0, 1)  # only the pool and the foot of the rock
        fade = 1 - k * (1 - soft)
    a[..., 3] *= fade
    Image.fromarray(a.astype("uint8"), "RGBA").save(f)

# Cast shadows that the sheet itself cuts off with a straight edge
for n in ("windmill", "mill", "v_shrine"):
    f = out / "props" / f"{n}.png"
    a = np.array(Image.open(f))
    flat = nd.binary_opening((a[..., 3] > 8) & (a[..., 3] < 170) & (a[..., :3].max(-1) < 90), iterations=2)
    a[nd.binary_dilation(flat, iterations=3) & (a[..., 3] < 200)] = 0
    Image.fromarray(a, "RGBA").save(f)

# Textures: the top and the two sides of an isometric block, flattened to rectangles.
(out / "tex").mkdir(exist_ok=True)


def quad(im, pts, size):
    """Affine crop of a parallelogram given by its origin, x end and y end."""
    (ox, oy), (ax, ay), (bx, by) = pts
    w, h = size
    return im.transform(size, Image.AFFINE, ((ax - ox) / w, (bx - ox) / h, ox, (ay - oy) / w, (by - oy) / h, oy), Image.BICUBIC)


for sheet, i, n, trim in (("dungeon2_env", 0, "gothic", 3), ("dungeon2_env", 6, "gothicwall", 2), ("env3", 0, "jade", 4), ("env3", 1, "jade2", 4), ("env5", 0, "cliff", 5), ("env5", 1, "cliff2", 5), ("env5", 2, "sand", 6)):
    im = Image.open(src / f"{sheet}.png")
    x, y, w, h = (v * 2 for v in boxes(sheet)[i])
    q, t = w / 4, trim
    top, left, right, bottom = (x + w / 2, y + t), (x + 2 * t, y + q), (x + w - 2 * t, y + q), (x + w / 2, y + 2 * q - t)
    quad(im, (top, right, left), (384, 384)).convert("RGB").save(out / f"tex/{n}_top.png")
    side = h - 2 * q - 4
    quad(im, (left, bottom, (left[0], left[1] + side)), (192, round(side))).save(out / f"tex/{n}_l.png")
    quad(im, (bottom, right, (bottom[0], bottom[1] + side)), (192, round(side))).save(out / f"tex/{n}_r.png")

# Skull king: 8 columns, 4 uneven rows (idle, slam, fire, roar) on even 384 px cells.
sk = Image.open(src / "skull_enemy.png")
rows = [0, 190, 383, 570, 756]
strip = Image.new("RGBA", (336 * 8, 390 * 4))
for r in range(4):
    strip.paste(sk.crop((0, rows[r] * 2, sk.width, rows[r + 1] * 2)), (0, r * 390 + 390 - (rows[r + 1] - rows[r]) * 2))
strip.save(out / "chars/skullking.png")
print(count, "props")
