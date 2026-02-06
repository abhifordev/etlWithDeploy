import os
import uuid
import requests
from pathlib import Path
from dotenv import load_dotenv
from supabase import create_client, Client
from datetime import datetime, timezone

env_path = Path(__file__).parent / ".env"
load_dotenv(env_path)

SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_SERVICE_ROLE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]

USERS_URL = "https://dummyjson.com/users?limit=200"
CARTS_URL = "https://dummyjson.com/carts?limit=50"

CUSTOMERS_TABLE = "customers_runs"
ORDERS_TABLE = "orders_runs"

def supa() -> Client:
    return create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

def fetch_json(url: str) -> dict:
    r = requests.get(url, timeout=30)
    r.raise_for_status()
    return r.json()

def insert_customers(sb: Client, users: list[dict], run_id: str):
    now = datetime.now(timezone.utc).isoformat()
    rows = [{
        "run_id": run_id,
        "source_customer_id": int(u["id"]),
        "name": f'{u.get("firstName","")} {u.get("lastName","")}'.strip() or "Unknown",
        "email": u.get("email"),
        "phone": u.get("phone"),
        "created_at": now,
    } for u in users if "id" in u]

    if rows:
        sb.table(CUSTOMERS_TABLE).insert(rows).execute()

def insert_orders(sb: Client, carts: list[dict], valid_customer_ids: set[int], run_id: str):
    now = datetime.now(timezone.utc).isoformat()
    rows = []
    skipped = 0

    for c in carts:
        uid = c.get("userId")
        if not uid or int(uid) not in valid_customer_ids:
            skipped += 1
            continue

        rows.append({
            "run_id": run_id,
            "source_order_id": int(c["id"]),
            "customer_source_id": int(uid),
            "total": float(c.get("total") or 0),
            "status": "imported",
            "created_at": now,
        })

    if rows:
        sb.table(ORDERS_TABLE).insert(rows).execute()

    print(f"orders inserted={len(rows)} skipped={skipped}")

def main():
    sb = supa()
    run_id = str(uuid.uuid4())
    print("RUN_ID:", run_id)

    users = fetch_json(USERS_URL).get("users", [])
    carts = fetch_json(CARTS_URL).get("carts", [])

    insert_customers(sb, users, run_id)

    valid_ids = {int(u["id"]) for u in users if "id" in u}
    insert_orders(sb, carts, valid_ids, run_id)

    print(f"OK: inserted customers={len(users)} carts_fetched={len(carts)} run_id={run_id}")

if __name__ == "__main__":
    main()
