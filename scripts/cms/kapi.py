"""Client for the kinetic-api Worker (D1 + R2). Reads KINETIC_API_URL / KINETIC_API_KEY from env or .env.local
(KINETIC_ENV_FILE=.env.qa.local for the QA database)."""
import json, os, re, time, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

def _env(k):
    if os.environ.get(k):
        return os.environ[k]
    f = ROOT / os.environ.get("KINETIC_ENV_FILE", ".env.local")   # e.g. .env.qa.local for the QA database
    m = re.search(rf'^{k}="?([^"\n]*)"?', f.read_text(encoding="utf-8"), re.M) if f.exists() else None
    if not m:
        raise SystemExit(f"{k} is not set (env or .env.local)")
    return m.group(1)

URL = _env("KINETIC_API_URL").rstrip("/")
KEY = _env("KINETIC_API_KEY")

def call(method, path, body=None, raw=None, ctype="application/json", tries=4):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    for i in range(tries):
        req = urllib.request.Request(URL + path, data=data, method=method,
                                     headers={"x-kinetic-key": KEY, "content-type": ctype, "user-agent": "kinetic-cms/1"})
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                b = r.read()
                return json.loads(b) if r.headers.get("content-type", "").startswith("application/json") else b
        except urllib.error.HTTPError as e:
            msg = e.read()[:300]
            if e.code in (404, 429, 500, 502, 503) and i < tries - 1 and not (e.code == 404 and path.startswith("/o/") and method == "GET"):
                time.sleep(1.5 * (i + 1)); continue
            raise RuntimeError(f"{method} {path}: {e.code} {msg!r}")

def q(sql, params=()):
    r = call("POST", "/q", {"sql": sql, "params": list(params)})
    if "error" in r: raise RuntimeError(r["error"])
    return r["results"]

def batch(stmts):
    r = call("POST", "/batch", {"stmts": [{"sql": s, "params": list(p)} for s, p in stmts]})
    if "error" in r: raise RuntimeError(r["error"])
    return r["results"]

def put(key, data, ctype):
    return call("PUT", "/o/" + key, raw=data, ctype=ctype)

def get(key):
    return call("GET", "/o/" + key)

def listing(prefix=""):
    return call("GET", "/list?prefix=" + prefix)["objects"]
