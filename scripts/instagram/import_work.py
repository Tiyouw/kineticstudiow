"""Put the Work projects read from Instagram (work.json) into Sanity as 'Karya' drafts with the posts' images,
marked 'Belum dikonfirmasi' so Fatwa confirms (untick + Publish) or deletes each in /studio. Re-runnable: a project
that already exists (draft or published) is left alone.

    python scripts/instagram/import_work.py [--dry]
"""
import datetime, json, re, sys
from import_ig import DATASET, HERE, clean, items, query, sanity, upload

CTA = re.compile(r"^(got a |if you|want |looking for|thanks|thank you|let.s work|stay tuned)", re.I)
MAX_IMAGES = 6

def main(dry):
    rows = json.loads((HERE / "work.json").read_text(encoding="utf-8"))["projects"]
    posts = {i["code"]: i for i in items()}
    have = set(query('*[_type == "project"]._id'))
    for n, p in enumerate(rows, 2):
        slug = re.sub(r"[^a-z0-9]+", "-", p["name"].lower()).strip("-")
        pid = f"project-ig-{slug}"
        if pid in have or f"drafts.{pid}" in have:
            print("exists ", pid); continue
        src = [posts[c] for c in p["posts"]]
        year = str(datetime.date.fromtimestamp(max(s["taken_at"] for s in src)).year)
        desc = "\n".join(l for s in src for l in clean(s["caption"]) if not CTA.match(l))
        imgs = [i["url"] for s in src for i in s["images"] if not i["video"]][:MAX_IMAGES]
        print("create ", pid, p["name"], p["category"], year, len(imgs), "images")
        if dry: continue
        refs = [upload(u, f"{slug}-{k + 1}.jpg") for k, u in enumerate(imgs)]
        im = lambda r: {"_type": "image", "asset": {"_type": "reference", "_ref": r}}
        doc = {"_id": f"drafts.{pid}", "_type": "project", "id": f"{n:02d}", "slug": {"_type": "slug", "current": slug},
               "title": {"en": p["name"], "id": p["name"]}, "client": {"en": p["name"], "id": p["name"]},
               "category": p["category"], "year": {"en": year, "id": year},
               "services": {"en": p["services"][0], "id": p["services"][1]},
               "description": {"en": desc, "id": desc}, "image": im(refs[0]),
               "gallery": [dict(im(r), _key=f"g{k}") for k, r in enumerate(refs)], "tone": "", "real": True,
               "unconfirmed": True, "sources": [f"https://www.instagram.com/p/{c}/" for c in p["posts"]],
               "sourceNote": "Instagram done-work post" + (f" (unclear: {p['unclear']})" if p.get("unclear") else "")}
        sanity("POST", f"data/mutate/{DATASET}", {"mutations": [{"createIfNotExists": doc}]})

if __name__ == "__main__":
    main("--dry" in sys.argv)
