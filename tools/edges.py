"""Takes the flat, straight-cut backing off the rock patches and gives the wall falls a stone spout. Run after slice2.py, once."""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
P = "assets/build/props/"
rng = np.random.default_rng(4)
def ragged(im, lo, hi, protect):
    """Wears the outline away by an uneven amount; plants and water stay whole."""
    a = np.asarray(im).astype(float); h, w = a.shape[:2]
    pad = np.pad(a[..., 3] > 30, 1); depth = nd.distance_transform_edt(pad)[1:-1, 1:-1]
    n = nd.gaussian_filter(rng.random((h, w)), 7); n = (n - n.min()) / (n.max() - n.min())
    k = np.clip((depth - (lo + (hi - lo) * n)) / 3, 0, 1)
    a[..., 3] *= np.maximum(k, nd.gaussian_filter(protect.astype(float), 1.2) > 0.35)
    return Image.fromarray(a.astype(np.uint8))
for n in ("rockivy1", "rockivy2", "rockivy3", "j_fall1", "j_fall2"):
    im = Image.open(P + n + ".png").convert("RGBA"); r, g, b, al = (np.asarray(im).astype(int)[..., i] for i in range(4))
    green = (g > r + 12) & (g > b + 14) & (al > 60); water = (b > r + 45) & (g > r + 35) & (al > 40)
    fall = n.startswith("j_fall")
    # The backing is a smooth grey; real stones have lit and dark facets
    grey = (r + g + b) / 3; flat = nd.generic_gradient_magnitude(grey, nd.sobel); rough = nd.uniform_filter(np.minimum(flat, 90.0), 11)
    out = ragged(im, 5, 22, green | (nd.binary_dilation(water, iterations=3) if fall else False))
    arr = np.asarray(out).copy(); smooth = (nd.gaussian_filter(rough, 2) < 13) & ~nd.binary_dilation(green | water, iterations=3)
    arr[..., 3] = (arr[..., 3] * np.where(smooth, 0.0, 1.0)).astype(np.uint8); arr[..., 3] = np.minimum(arr[..., 3], nd.gaussian_filter(arr[..., 3].astype(float), 1).astype(np.uint8))
    out = Image.fromarray(arr)
    if fall:
        lab, k = nd.label(water); big = lab == 1 + np.argmax(nd.sum(water, lab, range(1, k + 1))); cols = np.where(big.sum(0) > im.height * 0.25)[0]
        top = np.array([np.argmax(big[:, c]) for c in cols]); m, q = np.polyfit(cols, top, 1); x0, x1 = cols[0] - 9, cols[-1] + 9; y = lambda x: m * x + q
        d = ImageDraw.Draw(out)
        d.polygon([(x0, y(x0) + 7), (x1, y(x1) + 7), (x1, y(x1) + 17), (x0, y(x0) + 17)], fill=(4, 30, 36, 120))
        d.polygon([(x0, y(x0) - 6), (x1, y(x1) - 6), (x1, y(x1) + 9), (x0, y(x0) + 9)], fill=(58, 104, 102, 255), outline=(12, 40, 44, 255))
        d.polygon([(x0, y(x0) - 13), (x1, y(x1) - 13), (x1, y(x1) - 5), (x0, y(x0) - 5)], fill=(142, 196, 184, 255), outline=(12, 40, 44, 255))
        for t in (0.33, 0.66): x = x0 + (x1 - x0) * t; d.line([(x, y(x) - 5), (x, y(x) + 9)], fill=(20, 56, 60, 255), width=2)
    out.save(P + n + ".png")
# The ship's cut-out also caught the corner of another plank
ship = np.asarray(Image.open(P + "c_hull.png").convert("RGBA")).copy()
ship[228:, :92, 3] = 0
Image.fromarray(ship).save(P + "c_hull.png")
