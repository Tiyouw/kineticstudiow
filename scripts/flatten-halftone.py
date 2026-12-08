"""Remove the halftone dot pattern from the flat two-colour brand rasters, without redrawing anything.

Halftone = many tiny, isolated specks: ink dots on the paper/transparent side, or paper dots punched into ink.
Every connected speck smaller than MAX_AREA (scaled to the image width) is filled with the colour around it.
Larger shapes (eyes, cheek dots, outlines, lettering) are left exactly as they are.

Usage: python scripts/flatten-halftone.py IN.png OUT.png [--max-area N]
The originals stay in git history; run it on the PNG masters, then regenerate the WebP sizes.
"""
import argparse
import numpy as np
from PIL import Image
from scipy import ndimage

ap = argparse.ArgumentParser()
ap.add_argument("src"); ap.add_argument("dst")
ap.add_argument("--max-area", type=float, default=None, help="speck area limit in px at 900 px width (default 60)")
a = ap.parse_args()

im = Image.open(a.src).convert("RGBA")
px = np.array(im).astype(np.int32)
h, w = px.shape[:2]
lim = (a.max_area or 60) * (w / 900) ** 2

alpha = px[..., 3]
rgb = px[..., :3]
opaque = alpha > 127
# the ink is the most common opaque colour that is darker / more saturated than the light fill
cols, counts = np.unique(rgb[opaque].reshape(-1, 3) // 8 * 8, axis=0, return_counts=True)
order = np.argsort(-counts)
top = [cols[i] for i in order[:6]]
lum = lambda c: 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
# two-colour art: ink + (transparent or a fill). Ink = the most frequent opaque colour that differs from the fill.
light = [c for c in top if lum(c) > 200]
# one-colour art (the white versions) has no fill: everything drawn is ink
fill = light[0] if light and len(light) < len(top) and lum(top[0]) < 200 or (light and any(lum(c) < 200 for c in top[:2])) else None
ink_col = next(c for c in top if fill is None or np.abs(c.astype(int) - fill.astype(int)).sum() > 60)
# anything visibly drawn counts, including the faint anti-aliased edge of a dot
drawn = alpha > 25
ink = drawn & (np.abs(rgb - fill).sum(-1) > 90) if fill is not None else drawn

def small(mask):
    lab, n = ndimage.label(mask, structure=np.ones((3, 3)))
    if n == 0:
        return np.zeros_like(mask)
    sizes = ndimage.sum(mask, lab, index=np.arange(1, n + 1))
    keep = np.zeros(n + 1, bool); keep[1:] = sizes < lim
    return keep[lab]

dots_on_paper = small(ink)          # ink specks -> paper
# paper specks punched into ink: judge them against solid ink only, so half-transparent dot centres count as holes
solid = (alpha > 200) & ((np.abs(rgb - fill).sum(-1) > 90) if fill is not None else True)
holes_in_ink = small(~solid) & ndimage.binary_fill_holes(solid)

out = px.copy()
grow = lambda m: ndimage.binary_dilation(m, iterations=1)
# paper side: copy the nearest non-ink pixel (keeps transparent or fill as it was around the dot)
m = grow(dots_on_paper) & ~(ink & ~dots_on_paper & ~grow(dots_on_paper))
src = ~(ink | m)
idx = ndimage.distance_transform_edt(~src, return_distances=False, return_indices=True)
out[m] = px[idx[0][m], idx[1][m]]
# ink side: fill holes with the ink colour, fully opaque
m2 = grow(holes_in_ink) & ndimage.binary_fill_holes(solid)
srci = solid & ~m2
idx = ndimage.distance_transform_edt(~srci, return_distances=False, return_indices=True)
out[m2] = px[idx[0][m2], idx[1][m2]]

Image.fromarray(out.astype(np.uint8), "RGBA").save(a.dst, optimize=True)
print(f"{a.src}: ink {tuple(ink_col)}, specks removed {int(dots_on_paper.sum())} px on paper, {int(holes_in_ink.sum())} px in ink, limit {lim:.0f}px")
