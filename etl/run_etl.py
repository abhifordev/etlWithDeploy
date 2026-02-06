import os
import requests
from pathlib import Path
from dotenv import load_dotenv
from supabase import create_client, Client

# load etl/.env
env_path = Path(__file__).parent / ".env"
load_dotenv(env_path)

SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_SERVICE_ROLE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]

print("URL:", SUPABASE_URL)
print("KEY PREFIX:", SUPABASE_SERVICE_ROLE_KEY[:10])


USERS_URL = "https://dummyjson.com/users?limit=200"
CARTS_URL = "https://dummyjson.com/carts?limit=50"

def supa() -> Client:
    return create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

def fetch_json(url: str) -> dict:
    r = requests.get(url, timeout=30)
    r.raise_for_status()
    return r.json()

def upsert_customers(sb: Client, users: list[dict]):
    rows = [{
        "id": int(u["id"]),
        "name": f'{u.get("firstName","")} {u.get("lastName","")}'.strip() or "Unknown",
        "email": u.get("email"),
        "phone": u.get("phone"),
    } for u in users]

    if rows:
        sb.table("customers").upsert(rows).execute()

def upsert_orders(sb: Client, carts: list[dict], valid_customer_ids: set[int]):
    rows = []
    skipped = 0

    for c in carts:
        uid = c.get("userId")
        if not uid or int(uid) not in valid_customer_ids:
            skipped += 1
            continue

        rows.append({
            "id": int(c["id"]),
            "customer_id": int(uid),
            "total": float(c.get("total") or 0),
            "status": "imported",
        })

    if rows:
        sb.table("orders").upsert(rows).execute()

    print(f"orders prepared={len(rows)} skipped={skipped}")

def main():
    sb = supa()

    users = fetch_json(USERS_URL).get("users", [])
    carts = fetch_json(CARTS_URL).get("carts", [])

    upsert_customers(sb, users)

    valid_ids = {int(u["id"]) for u in users if "id" in u}
    upsert_orders(sb, carts, valid_ids)

    print(f"OK: upserted customers={len(users)} carts_fetched={len(carts)}")

if __name__ == "__main__":
    main()
