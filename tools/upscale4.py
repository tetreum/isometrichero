"""Second 2x pass on the few figures that are shown larger than they were painted."""
from pathlib import Path
from PIL import Image
from realesrgan_ncnn_py import Realesrgan
root = Path(__file__).parent.parent
(root / "assets/sheets4x").mkdir(exist_ok=True)
net = Realesrgan(gpuid=0, model=0)
im = Image.open(root / "assets/build/chars/caster_idle.png").convert("RGBA")
rgb = Image.new("RGB", im.size, (20, 20, 30)); rgb.paste(im, (0, 0), im)
big = net.process_pil(rgb).convert("RGB")
a = im.getchannel("A").resize(big.size, Image.BICUBIC)
big.putalpha(a)
big.save(root / "assets/sheets4x/caster_idle.png")
# The skull king fills half the screen, so his strip is enlarged in place
im = Image.open(root / "assets/build/chars/skullking.png").convert("RGBA")
if im.width == 336 * 8:
    rgb = Image.new("RGB", im.size, (30, 60, 80)); rgb.paste(im, (0, 0), im)
    big = net.process_pil(rgb).convert("RGB").resize((504 * 8, 585 * 4), Image.LANCZOS)  # at most 4096 wide, the largest texture some phones take
    big.putalpha(im.getchannel("A").resize(big.size, Image.BICUBIC))
    big.save(root / "assets/build/chars/skullking.png")
print("4x done")
