import { useEffect, useState, type FormEvent } from "react";
import { EmptyState, ErrorBanner, LoadingState } from "../components/Feedback";
import { apiRequest, requireData } from "../lib/api";
import type { AuditListResponse, AuditLog, Pagination } from "../types";

const PAGE_SIZE = 25;

export function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, limit: PAGE_SIZE, offset: 0 });
  const [filters, setFilters] = useState({ entityType: "", entityId: "", actorId: "" });
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
        Object.entries(appliedFilters).forEach(([key, value]) => {
          if (value.trim()) params.set(key, value.trim());
        });
        const response = await apiRequest<AuditListResponse>(`/api/audit/logs?${params.toString()}`);
        const data = requireData(response);
        if (active) {
          setLogs(data.logs);
          setPagination(data.pagination);
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Audit log gagal dimuat.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [appliedFilters, offset]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOffset(0);
    setAppliedFilters(filters);
  }

  return (
    <section>
      <div className="page-heading">
        <div><span className="eyebrow">KEAMANAN & KETERLACAKAN</span><h1>Audit log</h1><p>Riwayat aktivitas sistem bersifat baca-saja dan dicatat oleh backend.</p></div>
        <span className="read-only-badge"><span /> Append-only · Baca saja</span>
      </div>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <div className="table-card">
        <form className="audit-filters" onSubmit={applyFilters}>
          <label className="field"><span>Jenis entitas</span><input value={filters.entityType} onChange={(event) => setFilters({ ...filters, entityType: event.target.value })} placeholder="Contoh: user" /></label>
          <label className="field"><span>ID entitas</span><input value={filters.entityId} onChange={(event) => setFilters({ ...filters, entityId: event.target.value })} placeholder="UUID entitas" /></label>
          <label className="field"><span>ID aktor</span><input value={filters.actorId} onChange={(event) => setFilters({ ...filters, actorId: event.target.value })} placeholder="UUID pengguna" /></label>
          <button className="button button-secondary" type="submit">Terapkan filter</button>
        </form>
        {loading ? <LoadingState label="Memuat audit log..." /> : (
          <>
            <div className="table-scroll">
              <table className="audit-table">
                <thead><tr><th>Waktu</th><th>Aktor</th><th>Aksi</th><th>Entitas</th><th>Perubahan</th></tr></thead>
                <tbody>
                  {logs.map((log) => <AuditRow key={log.id} log={log} />)}
                </tbody>
              </table>
            </div>
            {!logs.length && <EmptyState title="Belum ada catatan audit">Aktivitas yang direkam backend akan tampil di sini.</EmptyState>}
            <div className="table-pagination">
              <span>Menampilkan {logs.length ? offset + 1 : 0}–{Math.min(offset + logs.length, pagination.total)} dari {pagination.total} catatan</span>
              <div>
                <button className="button button-quiet" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))} type="button">Sebelumnya</button>
                <button className="button button-quiet" disabled={offset + PAGE_SIZE >= pagination.total || loading} onClick={() => setOffset(offset + PAGE_SIZE)} type="button">Berikutnya</button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function AuditRow({ log }: { log: AuditLog }) {
  return (
    <tr>
      <td className="nowrap">{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(log.createdAt))}</td>
      <td>{log.actorId ? <code className="id-code">{log.actorId}</code> : <span className="muted">Sistem</span>}</td>
      <td><span className="action-pill">{log.action}</span></td>
      <td><span className="entity-name">{log.entityType}</span><code className="id-code">{log.entityId}</code></td>
      <td><pre className="change-json">{log.changes === null ? "—" : JSON.stringify(log.changes, null, 2)}</pre></td>
    </tr>
  );
}
