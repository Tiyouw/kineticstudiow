"""Put the clients read from Instagram (clients.json) into Sanity as 'Logo klien' drafts, name only, marked
'Belum dikonfirmasi' so Fatwa confirms (untick + Publish) or deletes each in /studio. Re-runnable: an id that
already exists (draft or published) is left alone.

    python scripts/instagram/import_clients.py          # create the drafts
    python scripts/instagram/import_clients.py --dry    # only print what it would do
"""
import json, re, sys
from import_ig import DATASET, HERE, sanity, query

def main(dry):
    rows = json.loads((HERE / "clients.json").read_text(encoding="utf-8"))["clients"]
    have = set(query('*[_type == "clientMark"]._id'))
    tx = []
    for i, c in enumerate(rows, 1):
        slug = re.sub(r"[^a-z0-9]+", "-", c["name"].lower()).strip("-")
        pid = f"clientMark-ig-{slug}"
        if pid in have or f"drafts.{pid}" in have:
            print("exists ", pid); continue
        doc = {"_id": f"drafts.{pid}", "_type": "clientMark", "name": c["name"], "variant": c["variant"], "order": 100 + i,
               "unconfirmed": True, "sources": [f"https://www.instagram.com/p/{p}/" for p in c["posts"]],
               "sourceNote": c["from"] + (f" (unclear: {c['unclear']})" if c.get("unclear") else "")}
        print("create ", pid, c["name"]); tx.append({"createIfNotExists": doc})
    if tx and not dry:
        print(sanity("POST", f"data/mutate/{DATASET}", {"mutations": tx}).get("results") and f"{len(tx)} drafts created")

if __name__ == "__main__":
    main("--dry" in sys.argv)
