"""Upscale the source sheets 2x, keeping clean alpha. Needs Python 3.12 with
realesrgan-ncnn-py, pillow, numpy, scipy.  Usage: python tools/upscale.py"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from realesrgan_ncnn_py import Realesrgan

root = Path(__file__).parent.parent
engine = Realesrgan(gpuid=0, model=0)
for name in sys.argv[1:] or ("characters", "enemies", "scenario", "woman", "hero_lying_down_getting_up", "outside_enviroment"):
    im = Image.open(root / f"{name}.png").convert("RGBA")
    a = np.array(im)
    alpha = a[..., 3]
    # Bleed edge colours outward so transparent pixels do not cause halos.
    i = nd.distance_transform_edt(alpha < 40, return_distances=False, return_indices=True)
    size = (im.width * 2, im.height * 2)
    up = lambda arr: engine.process_pil(Image.fromarray(arr)).resize(size, Image.LANCZOS)
    rgb = np.array(up(a[..., :3][i[0], i[1]]).convert("RGB"))
    m = np.array(up(np.repeat(alpha[..., None], 3, 2)).convert("L"))
    m[m < 6] = 0
    Image.fromarray(np.dstack([rgb, m]), "RGBA").save(root / "assets/sheets2x" / f"{name}.png")
