"""Parity: every public page of the old (Sanity) build and the new (own CMS) build must say and link the same.

    python scripts/qa-parity.py OLD_BASE NEW_BASE [--out DIR]

Pages come from both sitemaps (EN and /id). At 1440 each page is compared on: title, meta description, canonical,
visible text, links (WhatsApp/email decoded), image count and alt texts, JSON-LD (image URLs left out: they move
from Sanity's CDN to our own). At 390 the new build is checked for horizontal scroll and page errors.
Bundled Playwright Chromium only.
"""
import json, re, sys, urllib.parse, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

args = sys.argv[1:]
OLD, NEW = args[0].rstrip("/"), args[1].rstrip("/")
OUT = Path(args[args.index("--out") + 1]) if "--out" in args else Path("qa-parity")
OUT.mkdir(parents=True, exist_ok=True)

def sitemap(base):
    x = urllib.request.urlopen(base + "/sitemap.xml", timeout=60).read().decode()
    return {urllib.parse.urlparse(u).path or "/" for u in re.findall(r"<loc>([^<]+)</loc>", x)}

paths = sorted(sitemap(OLD) | sitemap(NEW))
paths += ["/shop/life-s-better", "/id/shop/life-s-better", "/this-page-does-not-exist"]  # a hidden product and a 404

EXTRACT = """() => {
  const norm = (s) => (s || "").replace(/\\s+/g, " ").trim();
  const meta = (n) => document.querySelector(`meta[name="${n}"],meta[property="${n}"]`)?.content || "";
  const links = [...document.querySelectorAll("a[href]")].map((a) => {
    let h = a.getAttribute("href");
    try { if (h.startsWith("https://wa.me/") || h.startsWith("mailto:")) h = decodeURIComponent(h); } catch (e) {}
    return h;
  }).filter((h) => !h.startsWith("/_next"));
  const imgs = [...document.querySelectorAll("img")].filter((i) => !i.closest("[aria-hidden=true]"));
  const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent);
  return {
    title: document.title, desc: meta("description"), canonical: document.querySelector('link[rel=canonical]')?.href || "",
    text: norm(document.body.innerText), links, imgCount: imgs.length, alts: imgs.map((i) => i.alt), ld,
  };
}"""

def clean_ld(ld):
    out = []
    for s in ld:
        try:
            out.append(json.dumps(json.loads(re.sub(r'"https://(cdn\.sanity\.io|kinetic-api[^"]*\.workers\.dev)/[^"]*"', '"IMG"', s)), sort_keys=True))
        except Exception:
            out.append(s)
    return out

def grab(page, url):
    r = page.goto(url, wait_until="load", timeout=90000)
    page.wait_for_timeout(600)
    d = page.evaluate(EXTRACT)
    d["status"] = r.status if r else 0
    d["ld"] = clean_ld(d["ld"])
    return d

fails, passes = [], 0
report = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    mob = b.new_context(viewport={"width": 390, "height": 844}).new_page()
    errs = []
    mob.on("pageerror", lambda e: errs.append(str(e)))
    for path in paths:
        o, n = grab(page, OLD + path), grab(page, NEW + path)
        diffs = []
        for k in ("status", "title", "desc", "imgCount"):
            if o[k] != n[k]:
                diffs.append(f"{k}: {o[k]!r} != {n[k]!r}")
        if o["canonical"].replace(OLD, "") != n["canonical"].replace(NEW, ""):
            diffs.append(f"canonical: {o['canonical']} != {n['canonical']}")
        if o["text"] != n["text"]:
            ow, nw = o["text"].split(" "), n["text"].split(" ")
            i = next((i for i, (x, y) in enumerate(zip(ow, nw)) if x != y), min(len(ow), len(nw)))
            diffs.append(f"text differs at word {i}: old …{' '.join(ow[max(0, i - 6):i + 8])}… / new …{' '.join(nw[max(0, i - 6):i + 8])}…")
        if o["links"] != n["links"]:
            diffs.append(f"links: only old {sorted(set(o['links']) - set(n['links']))[:5]} / only new {sorted(set(n['links']) - set(o['links']))[:5]}")
        if o["alts"] != n["alts"]:
            diffs.append(f"img alts differ: {[a for a in o['alts'] if a not in n['alts']][:3]} / {[a for a in n['alts'] if a not in o['alts']][:3]}")
        if o["ld"] != n["ld"]:
            diffs.append("JSON-LD differs")
        errs.clear()
        mob.goto(NEW + path, wait_until="load", timeout=90000)
        mob.wait_for_timeout(400)
        sw = mob.evaluate("document.documentElement.scrollWidth")
        if sw > 390:
            diffs.append(f"390: page is {sw}px wide (horizontal scroll)")
        if errs:
            diffs.append(f"390: page errors {errs[:2]}")
        line = f"{'FAIL' if diffs else 'PASS'} {path} [{n['status']}]" + ("".join(f"\n    - {d}" for d in diffs))
        print(line, flush=True)
        report.append(line)
        if diffs:
            fails.append(path)
        else:
            passes += 1
    b.close()

(OUT / "parity.txt").write_text("\n".join(report), encoding="utf-8")
print(f"\n{passes} pages identical, {len(fails)} with differences (of {len(paths)})")
sys.exit(1 if fails else 0)
