from PIL import Image, ImageChops
import numpy as np, glob, os

D = os.path.dirname(os.path.abspath(__file__)) + "/port-pics/"
for k in sorted(glob.glob(D + "*-kit.png")):
    a = Image.open(k).convert("RGB")
    b = Image.open(k.replace("-kit", "-app")).convert("RGB")
    n = os.path.basename(k)[:-8]
    note = ""
    if a.size != b.size:
        note = f"SIZES DIFFER {a.size} {b.size}"
        w, h = min(a.size[0], b.size[0]), min(a.size[1], b.size[1])
        a, b = a.crop((0, 0, w, h)), b.crop((0, 0, w, h))
    d = np.asarray(ImageChops.difference(a, b)).max(axis=2)
    print(n, a.size, "differ:", int((d > 0).sum()), "by more than 24:", int((d > 24).sum()), note)
