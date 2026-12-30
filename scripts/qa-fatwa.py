"""QA for the Dec feedback (Playwright's bundled Chromium, never Edge).

    python scripts/qa-fatwa.py BASE_URL [--out DIR]

At 390 and 1440 px, English (root) and Indonesian (/id), on every page in PAGES plus each product page:
- no price in the rendered text, the page source or JSON-LD (Rp / IDR / USD / $ amounts, "price", priceCurrency);
- no contact number as visible text;
- product pages: a WhatsApp link with a prefilled message naming the product, and a mailto with a subject;
- no CSS halftone (radial-gradient dot backgrounds) on any element;
- the tiyoouw credit appears once (footer);
- no "placeholder" text;
- no console errors.
Prints one line per check and exits 1 if anything fails.
"""
import json, re, sys
from pathlib import Path
from urllib.parse import unquote, urlsplit
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")
args = sys.argv[1:]
BASE = args[0].rstrip("/")
OUT = Path(args[args.index("--out") + 1]) if "--out" in args else None
PAGES = ["", "/shop", "/work", "/about", "/custom-order", "/faq", "/journal"]
PRICE = re.compile(r"(\bRp\.?\s?\d)|(\bIDR\s?\d)|(\bUSD\s?\d)|(\$\s?\d)|(priceCurrency)|(\"price\")|(\"offers\")", re.I)
NUMBER = re.compile(r"(\+?62|08)[\d\s-]{8,}")
fails = []

def check(ok, what):
    print(("PASS " if ok else "FAIL ") + what)
    if not ok:
        fails.append(what)

with sync_playwright() as p:
    b = p.chromium.launch()
    for width in (390, 1440):
        ctx = b.new_context(viewport={"width": width, "height": 900})
        page = ctx.new_page()
        errors = []
        def on_console(message):
            if message.type != "error":
                return
            # Vercel injects this endpoint only on hosted deployments.
            if (urlsplit(BASE).hostname in ("localhost", "127.0.0.1")
                    and message.location.get("url") == BASE + "/_vercel/insights/script.js"
                    and "404" in message.text):
                return
            errors.append(message.text)

        page.on("console", on_console)
        page.on("pageerror", lambda e: errors.append(str(e)))
        for loc in ("", "/id"):
            urls = [BASE + loc + x for x in PAGES]
            page.goto(BASE + loc + "/shop", wait_until="load", timeout=90000)
            prods = sorted(set(page.eval_on_selector_all("a[href*='/shop/']", "els => els.map(e => e.getAttribute('href'))")))
            urls += [BASE + h for h in prods if h.count("/") >= (3 if loc else 2)]
            for url in urls:
                errors.clear()
                resp = page.goto(url, wait_until="load", timeout=90000)
                page.wait_for_timeout(2500)  # intro animations
                tag = f"[{width} {loc or 'en'}] {url[len(BASE):] or '/'}"
                html = page.content()
                text = page.inner_text("body")
                ld = " ".join(page.eval_on_selector_all("script[type='application/ld+json']", "els => els.map(e => e.textContent)"))
                check(resp is not None and resp.status < 400, f"{tag} status {resp.status if resp else '?'}")
                m = PRICE.search(text) or PRICE.search(ld)
                check(not m, f"{tag} no price in text/JSON-LD" + (f" (found {m.group(0)!r})" if m else ""))
                src = re.sub(r"<script[^>]*>.*?</script>", "", html, flags=re.S)
                m = PRICE.search(src)
                check(not m, f"{tag} no price in page source" + (f" (found {m.group(0)!r})" if m else ""))
                check(not NUMBER.search(text), f"{tag} no phone number as text")
                check("placeholder" not in text.lower(), f"{tag} no placeholder text")
                dots = page.evaluate("""() => [...document.querySelectorAll('*')].filter(e => {
                    const s = getComputedStyle(e), s2 = getComputedStyle(e, '::before');
                    return /radial-gradient\\(circle/.test(s.backgroundImage + s2.backgroundImage) && e.offsetParent !== null;
                  }).map(e => e.id || e.className).slice(0, 5)""")
                check(not dots, f"{tag} no halftone backgrounds" + (f" {dots}" if dots else ""))
                credits = page.eval_on_selector_all("a[href^='https://tiyoouw.com']", "els => els.length")
                check(credits == 1, f"{tag} tiyoouw credit once (found {credits})")
                if "/shop/" in url:
                    wa = page.eval_on_selector_all("#p-actions a[href*='wa.me']", "els => els.map(e => e.href)")
                    ml = page.eval_on_selector_all("#p-actions a[href^='mailto:']", "els => els.map(e => e.href)")
                    name = page.inner_text("#p-name").strip().lower()
                    check(len(wa) == 1 and name.split()[0] in unquote(wa[0]).lower(), f"{tag} WhatsApp link names the product")
                    check(len(ml) == 1 and "subject=" in ml[0] and name.split()[0] in unquote(ml[0]).lower(), f"{tag} mailto with subject naming the product")
                check(not errors, f"{tag} no console errors" + (f" {errors[:2]}" if errors else ""))
                if OUT:
                    OUT.mkdir(parents=True, exist_ok=True)
                    page.screenshot(path=str(OUT / f"{width}{loc.replace('/', '_') or '_en'}{url[len(BASE + loc):].replace('/', '_') or '_home'}.png"), full_page=False)
        ctx.close()
    b.close()

print(f"\n{len(fails)} failed")
sys.exit(1 if fails else 0)
