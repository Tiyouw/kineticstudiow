"""Sets the one admin password from the enowX vault. Reads $PASSWORD, never prints it; only the PBKDF2 hash leaves.

    enowx creds use kinetic-admin -- python scripts/cms/set_admin_password.py            # kinetic-db (.env.local)
    KINETIC_ENV_FILE=.env.qa.local enowx creds use ... -- python scripts/cms/set_admin_password.py   # QA database

Same format as src/cms/auth.ts hashPassword: pbkdf2-sha256$210000$<salt hex>$<hash hex>. Replaces the hash of the
"admin" row, removes any other account, and signs every device out (sessions cleared).
"""
import datetime, hashlib, os, secrets, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import kapi

pw = os.environ.get("PASSWORD", "")
if len(pw) < 5:
    sys.exit("needs $PASSWORD (5+ characters), e.g. via: enowx creds use kinetic-admin -- python scripts/cms/set_admin_password.py")
salt = secrets.token_hex(16)
h = "pbkdf2-sha256$210000$%s$%s" % (salt, hashlib.pbkdf2_hmac("sha256", pw.encode(), salt.encode(), 210000, 32).hex())
now = datetime.datetime.now(datetime.UTC).isoformat().replace("+00:00", "Z")
kapi.q("insert into users (email, pass_hash, created_at) values ('admin', ?, ?) on conflict(email) do update set pass_hash = excluded.pass_hash", (h, now))
kapi.q("delete from users where email <> 'admin'", ())
kapi.q("delete from sessions", ())
print("admin password set; accounts:", kapi.q("select count(*) n from users", ())[0]["n"], "| sessions cleared")
