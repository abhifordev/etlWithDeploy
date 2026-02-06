import { useEffect, useMemo, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

function StatCard({ title, value, sub }) {
  return (
    <div style={{
      background: "rgba(16,24,39,0.7)",
      border: "1px solid rgba(255,255,255,0.08)",
      borderRadius: 18,
      padding: 18,
      boxShadow: "0 10px 40px rgba(0,0,0,.35)",
      backdropFilter: "blur(10px)",
      minHeight: 92
    }}>
      <div style={{ fontSize: 13, opacity: 0.75, marginBottom: 10 }}>{title}</div>
      <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: 0.2 }}>{value}</div>
      {sub ? <div style={{ marginTop: 8, fontSize: 12, opacity: 0.7 }}>{sub}</div> : null}
    </div>
  );
}

function Panel({ title, right, children }) {
  return (
    <div style={{
      background: "rgba(16,24,39,0.55)",
      border: "1px solid rgba(255,255,255,0.08)",
      borderRadius: 18,
      padding: 18,
      boxShadow: "0 10px 40px rgba(0,0,0,.35)",
      backdropFilter: "blur(10px)",
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 12 }}>
        <div style={{ fontSize: 14, fontWeight: 800, opacity: 0.9 }}>{title}</div>
        {right}
      </div>
      {children}
    </div>
  );
}

function Table({ columns, rows }) {
  return (
    <div style={{ overflow: "auto", borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 520 }}>
        <thead>
          <tr style={{ background: "rgba(255,255,255,0.04)" }}>
            {columns.map((c) => (
              <th key={c.key} style={{
                textAlign: "left",
                padding: "12px 12px",
                fontSize: 12,
                letterSpacing: 0.2,
                opacity: 0.85
              }}>
                {c.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} style={{ padding: 14, opacity: 0.7 }}>
                No rows yet.
              </td>
            </tr>
          ) : (
            rows.map((r, idx) => (
              <tr key={r.id ?? idx} style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                {columns.map((c) => (
                  <td key={c.key} style={{ padding: "12px 12px", fontSize: 13, opacity: 0.92 }}>
                    {c.render ? c.render(r) : String(r[c.key] ?? "—")}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function Pager({ page, totalPages, total, pageSize, setPage, setPageSize, loading }) {
  const canPrev = page > 1;
  const canNext = page < totalPages;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <span style={{ fontSize: 12, opacity: 0.75 }}>
        Total: <span style={{ opacity: 0.95, fontWeight: 800 }}>{total}</span>
      </span>

      <span style={{ fontSize: 12, opacity: 0.75 }}>
        Page <span style={{ opacity: 0.95, fontWeight: 800 }}>{page}</span> /{" "}
        <span style={{ opacity: 0.95, fontWeight: 800 }}>{totalPages || 1}</span>
      </span>

      <select
        value={pageSize}
        disabled={loading}
        onChange={(e) => { setPage(1); setPageSize(Number(e.target.value)); }}
        style={{
          background: "rgba(255,255,255,0.06)",
          color: "white",
          border: "1px solid rgba(255,255,255,0.12)",
          borderRadius: 10,
          padding: "7px 10px",
          fontSize: 12,
          outline: "none"
        }}
      >
        {[10, 25, 50, 100].map((s) => (
          <option key={s} value={s} style={{ color: "black" }}>{s} / page</option>
        ))}
      </select>

      <button
        disabled={!canPrev || loading}
        onClick={() => setPage((p) => Math.max(1, p - 1))}
        style={{
          background: (!canPrev || loading) ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.10)",
          color: "white",
          border: "1px solid rgba(255,255,255,0.12)",
          padding: "8px 10px",
          borderRadius: 12,
          cursor: (!canPrev || loading) ? "not-allowed" : "pointer",
          fontWeight: 800,
          fontSize: 12
        }}
      >
        Prev
      </button>

      <button
        disabled={!canNext || loading}
        onClick={() => setPage((p) => p + 1)}
        style={{
          background: (!canNext || loading) ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.10)",
          color: "white",
          border: "1px solid rgba(255,255,255,0.12)",
          padding: "8px 10px",
          borderRadius: 12,
          cursor: (!canNext || loading) ? "not-allowed" : "pointer",
          fontWeight: 800,
          fontSize: 12
        }}
      >
        Next
      </button>
    </div>
  );
}

export default function App() {
  // Summary stats (we’ll compute using totals returned by backend)
  const [customerTotal, setCustomerTotal] = useState(0);
  const [orderTotal, setOrderTotal] = useState(0);

  // Customers pagination state
  const [customerPage, setCustomerPage] = useState(1);
  const [customerPageSize, setCustomerPageSize] = useState(10);
  const [customerTotalPages, setCustomerTotalPages] = useState(1);
  const [customers, setCustomers] = useState([]);

  // Orders pagination state
  const [orderPage, setOrderPage] = useState(1);
  const [orderPageSize, setOrderPageSize] = useState(10);
  const [orderTotalPages, setOrderTotalPages] = useState(1);
  const [orders, setOrders] = useState([]);

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  async function fetchPaged(path, page, pageSize) {
    const url = `${API_BASE}/api/${path}/?page=${page}&page_size=${pageSize}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${path} API failed: ${res.status}`);
    const json = await res.json();
    // expected: { items, page, page_size, total, total_pages }
    return json;
  }

  async function load() {
    setErr("");
    setLoading(true);
    try {
      const [cJson, oJson] = await Promise.all([
        fetchPaged("customers", customerPage, customerPageSize),
        fetchPaged("orders", orderPage, orderPageSize),
      ]);

      setCustomers(Array.isArray(cJson.items) ? cJson.items : []);
      setCustomerTotal(Number(cJson.total || 0));
      setCustomerTotalPages(Number(cJson.total_pages || 1));

      setOrders(Array.isArray(oJson.items) ? oJson.items : []);
      setOrderTotal(Number(oJson.total || 0));
      setOrderTotalPages(Number(oJson.total_pages || 1));
    } catch (e) {
      setErr(e?.message || "Failed to load data");
      setCustomers([]);
      setOrders([]);
      setCustomerTotal(0);
      setOrderTotal(0);
      setCustomerTotalPages(1);
      setOrderTotalPages(1);
    } finally {
      setLoading(false);
    }
  }

  // Reload whenever any paging changes
  useEffect(() => { load(); }, [customerPage, customerPageSize, orderPage, orderPageSize]);

  // Revenue: we only have current page totals; that’s misleading.
  // Better: show revenue for current page OR remove it.
  // Here: revenue for current page (label it clearly).
  const pageRevenue = useMemo(
    () => orders.reduce((s, x) => s + Number(x.total || 0), 0),
    [orders]
  );

  return (
    <div style={{
      minHeight: "100vh",
      background:
        "radial-gradient(900px 420px at 15% 12%, rgba(99,102,241,0.55) 0%, transparent 60%)," +
        "radial-gradient(900px 420px at 85% 18%, rgba(14,165,233,0.55) 0%, transparent 60%)," +
        "radial-gradient(700px 420px at 50% 95%, rgba(34,197,94,0.22) 0%, transparent 60%)," +
        "#070b14",
      color: "white",
      fontFamily: "Inter, system-ui, Arial",
      padding: 20
    }}>
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        {/* Header */}
        <div style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 14,
          flexWrap: "wrap"
        }}>
          <div>
            <div style={{ fontSize: 34, fontWeight: 950, letterSpacing: 0.2 }}>Orders ETL Dashboard</div>
            <div style={{ opacity: 0.78, marginTop: 6, fontSize: 13 }}>
              Supabase DB ← ETL (GitHub Actions) ← DummyJSON API
            </div>
            <div style={{ opacity: 0.6, marginTop: 6, fontSize: 12 }}>
              API Base: <span style={{ opacity: 0.9 }}>{API_BASE}</span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button onClick={load} disabled={loading} style={{
              background: loading ? "rgba(255,255,255,0.08)" : "rgba(34,197,94,0.95)",
              color: "white",
              border: "1px solid rgba(255,255,255,0.12)",
              padding: "10px 14px",
              borderRadius: 14,
              cursor: loading ? "not-allowed" : "pointer",
              fontWeight: 800
            }}>
              {loading ? "Refreshing…" : "Refresh"}
            </button>
          </div>
        </div>

        {err ? (
          <div style={{
            marginTop: 14,
            padding: 12,
            borderRadius: 14,
            background: "rgba(239,68,68,0.15)",
            border: "1px solid rgba(239,68,68,0.25)",
            color: "rgba(255,255,255,0.95)"
          }}>
            <div style={{ fontWeight: 800 }}>Couldn’t load data</div>
            <div style={{ opacity: 0.85, marginTop: 6, fontSize: 13 }}>{err}</div>
          </div>
        ) : null}

        {/* Stats */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
          gap: 14,
          marginTop: 16
        }}>
          <div style={{ gridColumn: "span 4" }}>
            <StatCard title="Customers" value={customerTotal} sub="Total customers in DB" />
          </div>
          <div style={{ gridColumn: "span 4" }}>
            <StatCard title="Orders" value={orderTotal} sub="Total orders in DB" />
          </div>
          <div style={{ gridColumn: "span 4" }}>
            <StatCard title="Revenue (this page)" value={`$${pageRevenue.toFixed(2)}`} sub="Sum of current orders page" />
          </div>
        </div>

        {/* Tables */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
          gap: 14,
          marginTop: 14
        }}>
          <div style={{ gridColumn: "span 6" }}>
            <Panel
              title="Customers"
              right={
                <Pager
                  page={customerPage}
                  totalPages={customerTotalPages}
                  total={customerTotal}
                  pageSize={customerPageSize}
                  setPage={setCustomerPage}
                  setPageSize={setCustomerPageSize}
                  loading={loading}
                />
              }
            >
              <Table
                columns={[
                  { key: "id", title: "ID" },
                  { key: "name", title: "Name" },
                  { key: "email", title: "Email", render: (r) => r.email || "—" },
                ]}
                rows={customers}
              />
            </Panel>
          </div>

          <div style={{ gridColumn: "span 6" }}>
            <Panel
              title="Orders"
              right={
                <Pager
                  page={orderPage}
                  totalPages={orderTotalPages}
                  total={orderTotal}
                  pageSize={orderPageSize}
                  setPage={setOrderPage}
                  setPageSize={setOrderPageSize}
                  loading={loading}
                />
              }
            >
              <Table
                columns={[
                  { key: "id", title: "Order ID" },
                  { key: "customer_id", title: "Customer ID", render: (r) => r.customer_id ?? "—" },
                  { key: "total", title: "Total", render: (r) => `$${Number(r.total || 0).toFixed(2)}` },
                  { key: "status", title: "Status" },
                ]}
                rows={orders}
              />
            </Panel>
          </div>
        </div>

        <div style={{ opacity: 0.55, marginTop: 14, fontSize: 12 }}>
          Tip: Pagination is backend-driven (Supabase range queries), so you can browse all rows.
        </div>
      </div>

      {/* Simple responsiveness for small screens */}
      <style>{`
        @media (max-width: 980px) {
          div[style*="gridColumn: span 6"] { grid-column: span 12 !important; }
          div[style*="gridColumn: span 4"] { grid-column: span 12 !important; }
        }
      `}</style>
    </div>
  );
}
