import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorBanner, LoadingState } from "../components/Feedback";
import { apiRequest, requireData } from "../lib/api";
import type { AuditListResponse, Supervision, UserListResponse } from "../types";

interface OverviewState {
  users: number;
  supervisions: number;
  auditLogs: number;
}

export function AdminOverviewPage() {
  const [stats, setStats] = useState<OverviewState | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [access, usersResponse, supervisionResponse, auditResponse] = await Promise.all([
          apiRequest<{ scope: string; accessLevel: string }>("/api/admin/overview"),
          apiRequest<UserListResponse>("/api/admin/users?limit=1"),
          apiRequest<{ supervisions: Supervision[] }>("/api/admin/supervisions"),
          apiRequest<AuditListResponse>("/api/audit/logs?limit=1"),
        ]);
        if (requireData(access).scope !== "ADMIN") throw new Error("Respons hak akses admin tidak valid.");
        const users = requireData(usersResponse);
        const supervisions = requireData(supervisionResponse);
        const auditLogs = requireData(auditResponse);
        if (active) {
          setStats({
            users: users.pagination.total,
            supervisions: supervisions.supervisions.length,
            auditLogs: auditLogs.pagination.total,
          });
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Ringkasan gagal dimuat.");
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  return (
    <section>
      <div className="page-heading">
        <div>
          <span className="eyebrow">RUANG KERJA ADMIN</span>
          <h1>Ringkasan</h1>
          <p>Kelola data pengguna, penetapan pembimbing, dan jejak aktivitas SITA.</p>
        </div>
        <span className="date-chip">{new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date())}</span>
      </div>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {!stats && !error && <LoadingState label="Memuat ringkasan dari API..." />}
      {stats && (
        <div className="stats-grid">
          <Link to="/dashboard/admin/users" className="stat-card">
            <span className="stat-icon icon-blue">U</span>
            <span className="stat-label">Pengguna terdaftar</span>
            <strong>{stats.users}</strong>
            <small>Lihat dan kelola akun <span>→</span></small>
          </Link>
          <Link to="/dashboard/admin/supervisions" className="stat-card">
            <span className="stat-icon icon-violet">B</span>
            <span className="stat-label">Penetapan bimbingan</span>
            <strong>{stats.supervisions}</strong>
            <small>Kelola pembimbing dan judul <span>→</span></small>
          </Link>
          <Link to="/dashboard/admin/audit" className="stat-card">
            <span className="stat-icon icon-amber">A</span>
            <span className="stat-label">Catatan audit</span>
            <strong>{stats.auditLogs}</strong>
            <small>Telusuri aktivitas terbaru <span>→</span></small>
          </Link>
        </div>
      )}
      {!error && (
        <div className="callout-card">
          <div className="callout-mark">✦</div>
          <div>
            <strong>Selamat datang di ruang kerja SITA</strong>
            <p>Informasi pada ringkasan ini dimuat langsung dari layanan backend. Hak akses tetap divalidasi oleh API.</p>
          </div>
        </div>
      )}
      {error && !stats && <EmptyState title="Ringkasan tidak tersedia">Periksa koneksi backend, lalu muat ulang halaman.</EmptyState>}
    </section>
  );
}
