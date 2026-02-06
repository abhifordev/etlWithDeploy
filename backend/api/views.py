from rest_framework.decorators import api_view
from rest_framework.response import Response
from .supabase_client import sb


def _clamp_int(value, default, min_v, max_v):
    try:
        v = int(value)
    except Exception:
        return default
    return max(min_v, min(max_v, v))


def _paginate(table_name: str, request, order_col: str = "id"):
    """
    Returns:
      {
        "items": [...],
        "page": 1,
        "page_size": 25,
        "total": 200,
        "total_pages": 8
      }
    """
    page = _clamp_int(request.query_params.get("page"), 1, 1, 10_000)
    page_size = _clamp_int(request.query_params.get("page_size"), 25, 1, 200)

    start = (page - 1) * page_size
    end = start + page_size - 1

    client = sb()

    # 1) Get total count (HEAD request behind the scenes)
    # Supabase supports select("*", count="exact") to return count.
    count_res = client.table(table_name).select("id", count="exact").execute()
    total = count_res.count or 0

    # 2) Get page items
    data_res = (
        client.table(table_name)
        .select("*")
        .order(order_col)
        .range(start, end)
        .execute()
    )
    items = data_res.data or []

    total_pages = (total + page_size - 1) // page_size if page_size else 0

    return {
        "items": items,
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": total_pages,
    }


@api_view(["GET"])
def health(_):
    return Response({"ok": True})


@api_view(["GET"])
def customers(request):
    return Response(_paginate("customers", request, order_col="id"))


@api_view(["GET"])
def orders(request):
    return Response(_paginate("orders", request, order_col="id"))



# from rest_framework.decorators import api_view
# from rest_framework.response import Response
# from .supabase_client import sb

# @api_view(["GET"])
# def health(_):
#     return Response({"ok": True})

# @api_view(["GET"])
# def customers(_):
#     data = sb().table("customers").select("*").order("id").limit(200).execute()
#     return Response(data.data)

# @api_view(["GET"])
# def orders(_):
#     data = sb().table("orders").select("*").order("id").limit(200).execute()
#     return Response(data.data)
