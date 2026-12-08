"""Move everything from Sanity to Kinetic's own CMS (D1 + R2). Repeatable: documents are upserted, images that are
already in R2 are skipped. Ends with a count check per type; exits 1 if anything is missing.

    python scripts/cms/migrate_sanity.py --fetch DIR      # export the Sanity dataset to DIR/production.ndjson, then migrate it
    python scripts/cms/migrate_sanity.py --export FILE    # migrate an existing export (ndjson)
    python scripts/cms/migrate_sanity.py --check FILE     # only the count check

Images: the original goes to img/<id>/orig.<ext>, WebP copies to img/<id>/w<N>.webp for N in SIZES (never wider
than the original). <id> is the Sanity asset's hash, so documents keep pointing at the same picture.
Image fields become {"_type": "image", "id", "w", "h", "ext", "hotspot"?, "crop"?} instead of a Sanity asset reference.
"""
import argparse, io, json, re, sys, urllib.request
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import kapi  # noqa: E402

SIZES = [480, 960, 1600]
SKIP_TYPES = ("system.", "sanity.")          # Sanity internals: groups, retention, preview secrets, asset docs
NOW = datetime.now(timezone.utc).isoformat()

def sanity_token():
    sys.path.insert(0, str(kapi.ROOT / "scripts" / "instagram"))
    from import_ig import token, PROJECT, DATASET  # noqa
    return token(), PROJECT, DATASET

def fetch_export(out_dir):
    tok, project, dataset = sanity_token()
    url = f"https://{project}.api.sanity.io/v2021-06-07/data/export/{dataset}"
    data = urllib.request.urlopen(urllib.request.Request(url, headers={"Authorization": "Bearer " + tok}), timeout=300).read()
    out = Path(out_dir); out.mkdir(parents=True, exist_ok=True)
    f = out / "production.ndjson"; f.write_bytes(data)
    print(f"export: {len(data.splitlines())} lines -> {f}")
    return f

def load(f):
    return [json.loads(l) for l in Path(f).read_text(encoding="utf-8").splitlines() if l.strip()]

def asset_id(ref):
    """image-<hash>-<w>x<h>-<ext> -> (hash, w, h, ext)"""
    m = re.match(r"image-([0-9a-f]+)-(\d+)x(\d+)-(\w+)$", ref)
    return (m.group(1), int(m.group(2)), int(m.group(3)), m.group(4)) if m else None

def convert(v):
    """Sanity image objects -> our image objects, recursively. Everything else is kept as is."""
    if isinstance(v, list):
        return [convert(x) for x in v]
    if not isinstance(v, dict):
        return v
    a = v.get("asset")
    if isinstance(a, dict) and str(a.get("_ref", "")).startswith("image-"):
        h, w, hh, ext = asset_id(a["_ref"])
        img = {"_type": "image", "id": h, "w": w, "h": hh, "ext": ext}
        for k in ("hotspot", "crop", "alt", "caption", "_key"):
            if k in v:
                img[k] = convert(v[k]) if k not in ("hotspot", "crop") else {x: y for x, y in v[k].items() if not x.startswith("_")}
        return img
    return {k: convert(x) for k, x in v.items()}

def sizes_for(w):
    out = []
    for n in SIZES:
        if n > w and out:
            break
        out.append(min(n, w))
    return out

def webp_sizes(raw, w):
    from PIL import Image
    im = Image.open(io.BytesIO(raw))
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGBA" if "A" in im.getbands() or im.mode == "P" else "RGB")
    out = {}
    for n in SIZES:
        if n > w and out:
            break
        t = im.copy(); t.thumbnail((n, n * 10), Image.LANCZOS)
        b = io.BytesIO(); t.save(b, "WEBP", quality=82, method=5); out[min(n, w)] = b.getvalue()
    return out

def share_jpg(raw):
    """A JPEG copy at most 1440 wide: Threads and share cards take JPEG/PNG, not WebP."""
    from PIL import Image
    im = Image.open(io.BytesIO(raw))
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA"); bg = Image.new("RGB", im.size, (244, 238, 223)); bg.paste(im, mask=im.split()[-1]); im = bg
    else:
        im = im.convert("RGB")
    im.thumbnail((1440, 14400), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, "JPEG", quality=88, optimize=True); return b.getvalue()

def migrate_images(docs):
    assets = [d for d in docs if d["_type"] == "sanity.imageAsset"]
    have = {r["id"] for r in kapi.q("select id from images")}
    keys = {o["key"] for o in kapi.listing("img/")}
    done = 0
    for a in assets:
        h, w, hh, ext = asset_id(a["_id"])
        if h in have:
            if f"img/{h}/j1440.jpg" not in keys:      # images moved before the JPEG copy existed
                kapi.put(f"img/{h}/j1440.jpg", share_jpg(kapi.get(f"img/{h}/orig.{ext}")), "image/jpeg")
                print(f"  jpg added: {h[:10]}")
            continue
        if f"img/{h}/orig.{ext}" in keys and f"img/{h}/j1440.jpg" in keys and any(k.startswith(f"img/{h}/w") for k in keys):
            # already in R2 (another database shares the bucket): only record it
            kapi.q("insert or replace into images (id, ext, mime, w, h, bytes, sizes, source, created_at) values (?,?,?,?,?,?,?,?,?)",
                   (h, ext, a.get("mimeType") or f"image/{ext}", w, hh, a.get("size") or 0, json.dumps(sorted(n for n in sizes_for(w))), a["_id"], a.get("_createdAt") or NOW))
            done += 1
            continue
        raw = urllib.request.urlopen(urllib.request.Request(a["url"], headers={"user-agent": "kinetic-cms/1"}), timeout=120).read()
        kapi.put(f"img/{h}/orig.{ext}", raw, a.get("mimeType") or f"image/{ext}")
        sizes = webp_sizes(raw, w)
        for n, b in sizes.items():
            kapi.put(f"img/{h}/w{n}.webp", b, "image/webp")
        kapi.put(f"img/{h}/j1440.jpg", share_jpg(raw), "image/jpeg")
        kapi.q("insert or replace into images (id, ext, mime, w, h, bytes, sizes, source, created_at) values (?,?,?,?,?,?,?,?,?)",
               (h, ext, a.get("mimeType") or f"image/{ext}", w, hh, len(raw), json.dumps(sorted(sizes)), a["_id"], a.get("_createdAt") or NOW))
        done += 1
        print(f"  image {done}: {h[:10]} {w}x{hh} {ext} -> {sorted(sizes)}")
    print(f"images: {done} new, {len(assets) - done} already there")

def migrate_docs(docs):
    rows = {}
    for d in docs:
        t = d["_type"]
        if t.startswith(SKIP_TYPES):
            continue
        is_draft = d["_id"].startswith("drafts.")
        pid = d["_id"][7:] if is_draft else d["_id"]
        body = convert({k: v for k, v in d.items() if k not in ("_rev",)})
        body["_id"] = pid
        r = rows.setdefault(pid, {"id": pid, "type": t, "data": None, "draft": None, "created": d.get("_createdAt") or NOW, "updated": d.get("_updatedAt") or NOW})
        r["draft" if is_draft else "data"] = body
        r["created"] = min(r["created"], d.get("_createdAt") or NOW)
        r["updated"] = max(r["updated"], d.get("_updatedAt") or NOW)
    stmts = [("insert or replace into docs (id, type, data, draft, created_at, updated_at, published_at) values (?,?,?,?,?,?,?)",
              (r["id"], r["type"], json.dumps(r["data"]) if r["data"] else None, json.dumps(r["draft"]) if r["draft"] else None,
               r["created"], r["updated"], (r["data"] or {}).get("_updatedAt"))) for r in rows.values()]
    for i in range(0, len(stmts), 40):
        kapi.batch(stmts[i:i + 40])
    print(f"docs: {len(rows)} upserted")

def check(docs):
    want = {}
    for d in docs:
        t = d["_type"]
        if t == "sanity.imageAsset":
            want[("image", "")] = want.get(("image", ""), 0) + 1
        elif not t.startswith(SKIP_TYPES):
            k = (t, "draft" if d["_id"].startswith("drafts.") else "published")
            want[k] = want.get(k, 0) + 1
    got = {}
    for r in kapi.q("select type, sum(data is not null) p, sum(draft is not null) d from docs group by type"):
        got[(r["type"], "published")] = r["p"]; got[(r["type"], "draft")] = r["d"]
    got[("image", "")] = kapi.q("select count(*) n from images")[0]["n"]
    keys = {o["key"] for o in kapi.listing("img/")}
    ids = [r["id"] for r in kapi.q("select id, ext from images")]
    exts = {r["id"]: r["ext"] for r in kapi.q("select id, ext from images")}
    missing_orig = [i for i in ids if f"img/{i}/orig.{exts[i]}" not in keys]
    missing_webp = [i for i in ids if not any(k.startswith(f"img/{i}/w") for k in keys) or f"img/{i}/j1440.jpg" not in keys]
    bad = 0
    print(f"{'type':<22}{'kind':<11}{'Sanity':>7}{'D1':>6}")
    for k in sorted(want):
        g = got.get(k, 0); mark = "" if g == want[k] else "  <-- MISMATCH"
        bad += bool(mark)
        print(f"{k[0]:<22}{k[1]:<11}{want[k]:>7}{g:>6}{mark}")
    print(f"R2: {len(ids) - len(missing_orig)}/{len(ids)} originals, {len(ids) - len(missing_webp)}/{len(ids)} with WebP + share JPEG")
    bad += len(missing_orig) + len(missing_webp)
    print("COUNT CHECK:", "OK" if not bad else f"{bad} problem(s)")
    return bad == 0

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--fetch"); g.add_argument("--export"); g.add_argument("--check")
    a = ap.parse_args()
    f = fetch_export(a.fetch) if a.fetch else Path(a.export or a.check)
    docs = load(f)
    if not a.check:
        migrate_images(docs)
        migrate_docs(docs)
    sys.exit(0 if check(docs) else 1)
