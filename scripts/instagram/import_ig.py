"""Read and classify public Instagram posts for local review.

    python scripts/instagram/import_ig.py fetch            # read the public profile logged-out (Playwright Chromium)
    python scripts/instagram/import_ig.py list             # what was read, and how each post is classified

Rules
- Logged out only: no login, follow, like or message. One page at a time, 8-12 s apart; it stops at a login wall,
  a challenge or HTTP 429. Logged out, Instagram shows only the newest 12 posts of a profile.
- Title and description come from the caption, with status lines, hashtags, DM prompts and any price removed.
  Names that the caption does not give (it is on the artwork) come from titles.json next to this file.

Files: scripts/instagram/data/ (raw pages and parsed posts, git-ignored).
"""
import json, random, re, sys, time
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
HERE = Path(__file__).parent
DATA = HERE / "data"
DATA.mkdir(exist_ok=True)
USER = "kinetic.studiow"

# ---------------------------------------------------------------- fetch

def fetch():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(headless=False)
        page = b.new_context(locale="en-US", viewport={"width": 1280, "height": 900}).new_page()
        bad = []
        page.on("response", lambda r: bad.append(r.status) if "instagram.com" in r.url and r.status in (401, 429) else None)
        page.goto(f"https://www.instagram.com/{USER}/", wait_until="domcontentloaded", timeout=60000)
        time.sleep(6)
        html = page.content()
        (DATA / "profile.html").write_text(html, encoding="utf-8")
        codes = list(dict.fromkeys(re.findall(rf'href="/(?:{re.escape(USER)}/)?(?:p|reel)/([A-Za-z0-9_-]+)/', html)))
        print("profile:", len(codes), "posts visible logged-out")
        for code in codes:
            if (DATA / f"item_{code}.json").exists():
                continue
            if bad or "accounts/login" in page.url or "challenge" in page.url:
                print("stop: login wall / rate limit", bad[:3]); break
            time.sleep(random.uniform(8, 12))
            page.goto(f"https://www.instagram.com/p/{code}/", wait_until="domcontentloaded", timeout=60000)
            time.sleep(6)
            (DATA / f"post_{code}.html").write_text(page.content(), encoding="utf-8")
            it = parse(code)
            print(code, "ok" if it else "no data", len(it["images"]) if it else "")
        b.close()

def walk(o, code):
    if isinstance(o, dict):
        if o.get("code") == code and ("image_versions2" in o or "carousel_media" in o):
            yield o
        for v in o.values():
            yield from walk(v, code)
    elif isinstance(o, list):
        for v in o:
            yield from walk(v, code)

def parse(code):
    h = (DATA / f"post_{code}.html").read_text(encoding="utf-8")
    items = []
    for m in re.finditer(r'<script type="application/json"[^>]*>(.*?)</script>', h, re.S):
        if code in m.group(1):
            try:
                items += list(walk(json.loads(m.group(1)), code))
            except Exception:
                pass
    if not items:
        return None
    it = max(items, key=lambda x: len(json.dumps(x)))
    imgs = []
    for m in it.get("carousel_media") or [it]:
        c = sorted((m.get("image_versions2") or {}).get("candidates") or [], key=lambda x: x.get("width", 0) * x.get("height", 0), reverse=True)
        if c:
            imgs.append({"url": c[0]["url"], "video": bool(m.get("video_versions"))})
    out = {"code": code, "url": f"https://www.instagram.com/p/{code}/", "taken_at": it.get("taken_at"),
           "caption": (it.get("caption") or {}).get("text") or "", "images": imgs}
    (DATA / f"item_{code}.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    return out

# ---------------------------------------------------------------- classify + clean

SALE = re.compile(r"available for purchase|design for sale|for sale(?! ?❌)|design available|ready to buy|tersedia untuk dibeli|dijual", re.I)
NOT_SALE = re.compile(r"not for sale|done work|commission work done|done for|art for zine", re.I)
PRICE = re.compile(r"(rp\.?\s?\d|idr\s?\d|\$\s?\d|usd\s?\d|\d+\s?(k|rb|ribu|jt|juta)\b|harga|price|pricelist)", re.I)
DROP_LINE = re.compile(r"(^\s*\W*\s*(available for (purchase|sale)|design (available|for sale)|not for sale|sold))|\bDM\b|📩|\bemail\b|@\w+\.com|commissions?\b|discount|shop now|whatsapp in bio|special pric|grab it fast|available now|available for sale|^[-*.\s]+$|^—+$|^\W*thanks?\b|thank you", re.I)
EMOJI = re.compile("[\U0001F000-\U0001FAFF☀-➿⬀-⯿️‍]")

def classify(it):
    if picks():
        return "product" if it["code"] in picks() else "skipped"
    c = it["caption"]
    if NOT_SALE.search(c):
        return "not-product"
    if SALE.search(c):
        return "product"
    return "doubtful"

def clean(caption):
    out = []
    for line in caption.splitlines():
        t = line.strip()
        if not t or t in {".", "..."} or t.startswith("#") or DROP_LINE.search(t) or PRICE.search(t):
            continue
        t = re.sub(r"\s*\((?:[^)]*available[^)]*)\)", "", t, flags=re.I)   # "( Design Available✅✨)"
        t = re.sub(r"#\w+", "", EMOJI.sub("", t)).strip(" -·|")
        if t:
            out.append(t)
    return out

def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:60]

def picks():
    """picks.json: the posts that are products (decided by reading each post), with the name on the artwork."""
    f = HERE / "picks.json"
    d = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    return {k: v for k, v in d.items() if not k.startswith("_")}

def plan(it):
    lines = clean(it["caption"])
    pk = picks().get(it["code"], {})
    name = pk.get("name") or (lines[0] if lines else it["code"])
    key = lambda t: re.sub(r"[^a-z0-9]", "", t.lower())
    drop = [key(x) for x in pk.get("drop", [])]
    body = [l for l in lines if key(l) != key(name) and not any(key(l).startswith(x) for x in drop)]
    return {"name": name.upper(), "description": "\n".join(body), "sold": bool(pk.get("sold"))}

def items():
    """Posts read logged out (item_*.json, the newest 12) plus those read in the owner's logged-in browser
    (login_posts.json, recorded from the page's own responses: highest-resolution candidate per image)."""
    out = {}
    for f in sorted(DATA.glob("item_*.json")):
        it = json.loads(f.read_text(encoding="utf-8")); out[it["code"]] = it
    lf = DATA / "login_posts.json"
    for p in json.loads(lf.read_text(encoding="utf-8")) if lf.exists() else []:
        if p["code"] in out or p.get("owner") not in (None, USER):
            continue
        car = p.get("car") or []
        imgs = [{"url": c["img"], "video": c["t"] == 2} for c in car if c.get("img")] or [{"url": p["img"], "video": p["type"] == 2}]
        out[p["code"]] = {"code": p["code"], "url": f"https://www.instagram.com/p/{p['code']}/", "taken_at": p["at"], "caption": p.get("caption") or "", "images": imgs}
    return sorted(out.values(), key=lambda x: x.get("taken_at") or 0)

def cmd_list():
    for it in items():
        k = classify(it)
        p = plan(it)
        print(f"{it['code']}  {time.strftime('%Y-%m-%d', time.gmtime(it['taken_at'] or 0))}  {k:12} imgs={len(it['images'])}  {p['name'] if k == 'product' else it['caption'][:70].replace(chr(10), ' / ')}")

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "list"
    {"fetch": fetch, "list": cmd_list}[cmd]()
