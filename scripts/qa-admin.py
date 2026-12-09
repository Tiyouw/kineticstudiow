"""Admin QA against a site running in production mode on the QA database (never the real one).

    python scripts/qa-admin.py BASE [--out DIR]

Reads QA_ADMIN_PASSWORD from .env.qa.local (password-only login, one admin). Checks the auth gate, then at 390 and 1440 the flows:
add an illustration with a photo (a >4.5 MB JPEG, uploaded straight to R2), reorder, hide/show, check/edit a client,
a Journal post, a page text, the contact email, and that each publish is live on the public site within a minute.
Bundled Playwright Chromium only.
"""
import html, io, os, re, sys, time, urllib.request, urllib.error, json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
args = sys.argv[1:]
BASE = args[0].rstrip("/")
OUT = Path(args[args.index("--out") + 1]) if "--out" in args else ROOT / "qa-admin"
OUT.mkdir(parents=True, exist_ok=True)
env = (ROOT / ".env.qa.local").read_text(encoding="utf-8")
PW = re.search(r'^QA_ADMIN_PASSWORD="(.*)"', env, re.M).group(1)
assert "kinetic-api-qa" in env, "QA must run on the QA database"

# start clean: no test product left by an earlier (failed) run, no sessions or login locks
os.environ["KINETIC_ENV_FILE"] = str(ROOT / ".env.qa.local")
sys.path.insert(0, str(ROOT / "scripts" / "cms"))
import kapi  # noqa: E402
_left = [r["id"] for r in kapi.q("select id from docs where type = 'product' and (coalesce(data,'') like '%QA TEST ILLUSTRATION%' or coalesce(draft,'') like '%QA TEST ILLUSTRATION%')", ())]
for _id in _left:
    kapi.q("delete from docs where id = ?", (_id,))
    for _col in ("data", "draft"):
        kapi.q(f"update docs set {_col} = (select json_set({_col}, '$.ids', json((select json_group_array(value) from json_each({_col}, '$.ids') where value <> ?)))) where id = 'order-product' and {_col} is not null", (_id,))
# promo docs of products that no longer exist, and an unpublished order change left by an aborted run
kapi.q("delete from docs where id like 'promo-product-%' and substr(id, 7) not in (select id from docs where type = 'product')", ())
kapi.q("update docs set draft = null where id = 'order-product'", ())
kapi.q("delete from sessions", ())
kapi.q("delete from login_fails", ())
print(f"QA DB: removed {len(_left)} leftover test product(s); sessions and login locks cleared", flush=True)

results = []
def check(name, ok, detail=""):
    results.append((ok, name, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" ({detail})" if detail else ""), flush=True)

def http(path, method="GET", body=None, headers=None):
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode() if body is not None else None, method=method,
                                 headers={"content-type": "application/json", **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, r.read().decode(errors="replace"), r.geturl()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(errors="replace"), e.geturl()

def site_has(path, needle, timeout=60):
    """Seconds until the public page contains `needle` (or doesn't, for a leading '!'), else None."""
    t0 = time.time()
    want = not needle.startswith("!")
    n = needle.lstrip("!")
    while time.time() - t0 < timeout:
        st, body, _ = http(path + ("&" if "?" in path else "?") + f"t={time.time()}")
        if (n in body and st == 200) == want:
            return round(time.time() - t0, 1)
        time.sleep(2)
    return None

def big_jpeg():
    from PIL import Image
    im = Image.effect_noise((3000, 4000), 90).convert("RGB")
    b = io.BytesIO(); im.save(b, "JPEG", quality=97)
    f = OUT / "big-photo.jpg"; f.write_bytes(b.getvalue())
    return f

# ---------- auth gate (no browser) ----------
st, _, url = http("/admin")
check("gate: /admin without a session goes to the login page", url.endswith("/admin/login"), url)
st, _, _ = http("/api/admin/data")
check("gate: admin API refuses without a session (401)", st == 401, str(st))
st, _, _ = http("/api/admin/save", "POST", {"docs": [{"_id": "x", "_type": "product"}]})
check("gate: writes refused without a session (401)", st == 401, str(st))
st, _, _ = http("/api/stats")
check("gate: statistics refused without a session (401)", st == 401, str(st))
st, _, _ = http("/api/threads/status")
check("gate: Threads status refused without a session (401)", st == 401, str(st))
st, body, _ = http("/api/admin/login", "POST", {"password": "wrong-password"})
check("gate: wrong password refused", st == 401 and "salah" in body, str(st))
st, _, url = http("/studio")
check("/studio leads to the admin", url.endswith("/admin/login"), url)
st, body, _ = http("/robots.txt")
check("robots.txt keeps /admin out", "Disallow: /admin" in body)

photo = big_jpeg()
check("test photo is larger than Vercel's 4.5 MB body limit", photo.stat().st_size > 4.5 * 1024 * 1024, f"{photo.stat().st_size / 1e6:.1f} MB")

with sync_playwright() as p:
    b = p.chromium.launch()

    def login(vp):
        ctx = b.new_context(viewport=vp)
        page = ctx.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" and "favicon" not in m.text else None)
        page.goto(BASE + "/admin", wait_until="load")
        check("login page has no email field", page.locator("input[type=email]").count() == 0)
        page.get_by_label("Password", exact=True).fill(PW)
        page.get_by_label("Lihat password").check()
        check("'Lihat password' shows the password", page.get_by_label("Password", exact=True).get_attribute("type") == "text")
        page.get_by_label("Lihat password").uncheck()
        page.get_by_role("button", name="Masuk").click()
        page.wait_for_url(re.compile(r"/admin$"), timeout=30000)
        expect(page.get_by_text("Kinetic Admin").first).to_be_visible()
        return ctx, page, errs

    def publish(page):
        btn = page.locator("#top").get_by_role("button", name=re.compile("Terbitkan"))
        expect(btn).to_be_enabled(timeout=20000)
        btn.click()
        expect(page.locator("#toast")).to_contain_text("sudah tayang", timeout=60000)

    # ---------- phone, 390 ----------
    ctx, page, errs = login({"width": 390, "height": 844})
    check("390: logged in, admin header and bottom tabs show", page.locator("#tabs").is_visible())
    page.screenshot(path=str(OUT / "390-shop.png"))

    # add an illustration with a big photo
    page.get_by_role("button", name="Tambah ilustrasi").click()
    t0 = time.time()
    page.locator('input[type=file]').first.set_input_files(str(photo))
    expect(page.locator(".drop img")).to_be_visible(timeout=90000)
    check("390: big photo uploaded straight to R2 and processed", True, f"{time.time() - t0:.1f}s")
    page.get_by_label("Nama").fill("QA Test Illustration")
    page.get_by_label("Deskripsi (English)").fill("A test item made by the QA script.")
    page.get_by_role("button", name="Simpan draft").click()
    expect(page.get_by_text("QA TEST ILLUSTRATION").first).to_be_visible(timeout=20000)
    check("390: new illustration saved as a draft", True)
    page.screenshot(path=str(OUT / "390-added.png"))
    publish(page)
    secs = site_has("/shop", "QA TEST ILLUSTRATION")
    check("publish → the new illustration is on /shop within a minute", secs is not None, f"{secs}s")
    secs = site_has("/shop/qa-test-illustration", "QA TEST ILLUSTRATION")
    check("publish → its page /shop/qa-test-illustration is live", secs is not None, f"{secs}s")
    time.sleep(2)
    codes = {x: http(x)[0] for x in ("/id", "/id/shop", "/id/work", "/id/shop/qa-test-illustration", "/")}
    check("after a publish the Indonesian pages still load (200)", all(c == 200 for c in codes.values()), str(codes))

    # reorder: move it up one place (a new item is added last)
    row = page.locator(".row", has_text="QA TEST ILLUSTRATION").first
    row.get_by_role("button", name=re.compile("Naikkan")).click()
    expect(page.locator("#top").get_by_text(re.compile(r"^1 (perubahan )?belum terbit"))).to_be_visible(timeout=20000)
    check("390: reorder is one pending change", True)
    publish(page)
    def order():
        _, body, _ = http(f"/shop?t={time.time()}")
        return [html.unescape(x) for x in re.findall(r'aria-label="([^"]+), see details"', body)]
    # the admin's order of the items that are on the site must be the site's order
    admin_order = [t.strip() for t in page.locator("#body .row:not(.off) .nm").all_text_contents()]
    t0 = time.time(); ok = False
    while time.time() - t0 < 60:
        o = order()
        if o and [x for x in admin_order if x in o] == o:
            ok = True; break
        time.sleep(2)
    check("publish → new order is live within a minute", ok, f"{round(time.time() - t0, 1)}s; site: {order()[:4]}")

    # hide / show
    row = page.locator(".row", has_text="QA TEST ILLUSTRATION").first
    row.get_by_role("switch").click()
    expect(row.get_by_text("Disembunyikan")).to_be_visible(timeout=20000)
    publish(page)
    secs = site_has("/shop/qa-test-illustration", "!QA TEST ILLUSTRATION")
    check("publish → hidden illustration is gone (404) within a minute", secs is not None and http("/shop/qa-test-illustration")[0] == 404, f"{secs}s")
    row = page.locator(".row", has_text="QA TEST ILLUSTRATION").first
    row.get_by_role("switch").click()
    publish(page)
    secs = site_has("/shop/qa-test-illustration", "QA TEST ILLUSTRATION")
    check("publish → shown again within a minute", secs is not None, f"{secs}s")

    # clients: check one (option C's flow) and edit another
    page.locator("#tabs").get_by_role("button", name=re.compile("Klien")).click()
    first = page.locator(".rev .big").first.text_content().strip()
    page.get_by_role("button", name="Ya, tampilkan").click()
    expect(page.locator(".rev .big").first).not_to_have_text(first, timeout=20000)
    check("390: 'Cek klien' confirms one and moves to the next", True, first)
    page.screenshot(path=str(OUT / "390-clients.png"))
    publish(page)
    secs = site_has("/", f">{first}<")
    check("publish → confirmed client is in the strip within a minute", secs is not None, f"{first}: {secs}s")
    page.locator(".row .nm", has_text=first).first.click()
    page.get_by_label("Nama klien").fill(first + " QA")
    page.get_by_role("button", name="Simpan", exact=True).click()
    publish(page)
    secs = site_has("/", f">{first} QA<")
    check("390: edited client name is live within a minute", secs is not None, f"{secs}s")
    check("390: no page errors in the admin", not errs, "; ".join(errs[:3]))
    ctx.close()

    # ---------- desktop, 1440 ----------
    ctx, page, errs = login({"width": 1440, "height": 900})
    check("1440: sidebar + list + panel", page.locator("#panel").is_visible())
    page.screenshot(path=str(OUT / "1440-shop.png"))
    # drag the QA item to the top
    rows = page.locator("#body .row")
    rows.filter(has_text="QA TEST ILLUSTRATION").first.drag_to(rows.first)
    expect(page.locator("#panel").get_by_text("Urutan Shop")).to_be_visible(timeout=20000)
    check("1440: drag reorder shows in 'Belum terbit'", True)
    page.locator("#panel").get_by_role("button", name="Buang").first.click()
    expect(page.locator("#panel").get_by_text("Tidak ada perubahan")).to_be_visible(timeout=20000)
    check("1440: 'Buang' drops the unpublished change", True)

    # Journal post
    page.locator("#tabs").get_by_role("button", name="Lainnya").click()
    page.get_by_role("button", name=re.compile("Journal")).click()
    page.get_by_role("button", name="Tambah", exact=True).click()
    page.get_by_label("Judul (English)").fill("QA Journal Post")
    page.get_by_role("radio", name="Draf").click()
    page.get_by_role("button", name=re.compile("Simpan & buka")).click()
    page.locator('input[type=file]').first.set_input_files(str(ROOT / "public/assets/mascot-full.png"))
    expect(page.locator(".drop img").first).to_be_visible(timeout=90000)
    page.locator(".rte").click()
    page.keyboard.type("Hello from the QA script. ")
    page.get_by_role("button", name="Tebal").click()
    page.keyboard.type("Bold words.")
    page.locator("#body").get_by_role("button", name="Terbitkan", exact=True).click()
    expect(page.get_by_text(re.compile("Terbit\\. Tampil"))).to_be_visible(timeout=60000)
    secs = site_has("/journal/qa-journal-post", "Bold words.")
    check("Journal: post with cover and bold text is live within a minute", secs is not None, f"{secs}s")
    _, body, _ = http("/journal/qa-journal-post")
    check("Journal: bold text rendered as <strong>", "<strong>Bold words.</strong>" in body)
    page.screenshot(path=str(OUT / "1440-journal.png"))

    # page text
    page.locator("#tabs").get_by_role("button", name="Lainnya").click()
    page.get_by_role("button", name=re.compile("Teks halaman")).click()
    page.get_by_role("button", name="Beranda").click()
    page.get_by_role("radio", name="English").click()
    RUN = time.strftime("%H%M%S")  # a value new on every run, so there is always a change to publish
    page.get_by_label("Shop Title", exact=True).fill(f"QA Premade Shelf {RUN}")
    page.get_by_role("button", name="Simpan teks").click()
    publish(page)
    secs = site_has("/", f"QA Premade Shelf {RUN}")
    check("Teks halaman: edited EN text is live within a minute", secs is not None, f"{secs}s")

    # contact email
    page.locator("#tabs").get_by_role("button", name="Kontak").click()
    page.get_by_label("Email").fill(f"qa-mailbox-{RUN}@kineticstudiow.com")
    page.get_by_role("button", name="Simpan kontak").click()
    publish(page)
    secs = site_has("/about", f"qa-mailbox-{RUN}@kineticstudiow.com")
    check("Kontak: new email is live within a minute", secs is not None, f"{secs}s")

    # statistics and Threads pages open
    page.locator("#tabs").get_by_role("button", name="Lainnya").click()
    page.get_by_role("button", name=re.compile("Statistik")).click()
    expect(page.get_by_text("Klik WhatsApp")).to_be_visible(timeout=60000)
    check("Statistik loads", True)
    page.locator("#tabs").get_by_role("button", name="Lainnya").click()
    page.get_by_role("button", name=re.compile("Akun Threads")).click()
    expect(page.get_by_text("Sambungkan akun Threads")).to_be_visible()
    check("Akun Threads page loads", True)
    check("1440: no page errors in the admin", not errs, "; ".join(errs[:3]))

    # logout
    page.locator("#tabs").get_by_role("button", name="Lainnya").click()
    page.get_by_role("button", name=re.compile("Keluar")).click()
    page.wait_for_url(re.compile(r"/admin/login"), timeout=20000)
    check("logout ends the session", True)
    ctx.close()
    b.close()

# lockout last: it locks this IP for 15 minutes
locked = False
for i in range(6):
    st, body, _ = http("/api/admin/login", "POST", {"password": f"x{i}"})
    if "Terlalu banyak" in body:
        locked = True
        break
check("gate: repeated wrong passwords lock the login", locked)

fails = [r for r in results if not r[0]]
print(f"\n{len(results) - len(fails)} passed, {len(fails)} failed")
sys.exit(1 if fails else 0)
