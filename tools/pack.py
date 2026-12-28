"""Pack every built image as WebP into public/assets. Run last; the game only reads the packed files."""
import shutil
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
root = Path(__file__).parent.parent
src, dst = root / "assets/build", root / "public/assets"
def one(p):
    q = dst / p.relative_to(src).with_suffix(".webp")
    q.parent.mkdir(parents=True, exist_ok=True)
    if q.exists() and q.stat().st_mtime > p.stat().st_mtime: return 0
    Image.open(p).save(q, quality=90, method=4)
    return 1
def overview(d):
    """One small picture of a whole map, shown under the tiles while they load."""
    t = {tuple(map(int, p.stem.split("_"))): p for p in d.glob("*.jpg")}
    im = Image.new("RGB", ((max(x for x, _ in t) + 1) * 128, (max(y for _, y in t) + 1) * 128))
    for (x, y), p in t.items(): im.paste(Image.open(p).resize((128, 128), Image.LANCZOS), (x * 128, y * 128))
    im.save(dst / "maps" / d.name / "overview.webp", quality=82)
files = [p for d in ("chars", "gear", "props", "maps") for p in (src / d).rglob("*.*")] + list(src.glob("*.jpg"))
with ThreadPoolExecutor(8) as ex: n = sum(ex.map(one, files))
for d in (src / "maps").iterdir(): overview(d)
print(n, "packed,", round(sum(p.stat().st_size for p in dst.rglob("*.webp")) / 1e6, 1), "MB in total")
