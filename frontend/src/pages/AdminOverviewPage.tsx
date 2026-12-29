import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../auth/SessionContext";
import { EmptyState, ErrorBanner, LoadingState } from "../components/Feedback";
import { apiRequest, requireData } from "../lib/api";
import type {
  AuditListResponse,
  AuditLog,
  Supervision,
  SupervisionTimeline,
  UserListResponse,
} from "../types";

interface OverviewState {
  students: number;
  supervisors: number;
  supervisions: Supervision[];
  timelines: SupervisionTimeline[];
  recentLogs: AuditLog[];
  auditLogs: number;
}

export function AdminOverviewPage() {
  const { user } = useSession();
  const [stats, setStats] = useState<OverviewState | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [access, studentsResponse, supervisorsResponse, supervisionResponse, auditResponse, timelineResponse] = await Promise.all([
          apiRequest<{ scope: string; accessLevel: string }>("/api/admin/overview"),
          apiRequest<UserListResponse>("/api/admin/users?role=STUDENT&limit=1"),
          apiRequest<UserListResponse>("/api/admin/users?role=SUPERVISOR&isActive=true&limit=1"),
          apiRequest<{ supervisions: Supervision[] }>("/api/admin/supervisions"),
          apiRequest<AuditListResponse>("/api/audit/logs?limit=5"),
          apiRequest<SupervisionTimeline[]>("/api/admin/supervisions/timeline").catch(() => ({
            statusCode: 200,
            data: [] as SupervisionTimeline[],
          })),
        ]);
        if (requireData(access).scope !== "ADMIN") throw new Error("Respons hak akses admin tidak valid.");
        const students = requireData(studentsResponse);
        const supervisors = requireData(supervisorsResponse);
        const supervisions = requireData(supervisionResponse);
        const auditLogs = requireData(auditResponse);
        const timelines = timelineResponse.data ?? [];
        if (active) {
          setStats({
            students: students.pagination.total,
            supervisors: supervisors.pagination.total,
            supervisions: supervisions.supervisions,
            timelines,
            recentLogs: auditLogs.logs,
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
      <div className="dashboard-welcome">
        <div>
          <span className="eyebrow">RINGKASAN · RUANG KERJA ADMIN</span>
          <h1>Selamat datang kembali, {user?.fullName.split(/\s+/)[0]}</h1>
          <p>Pantau aktivitas akademik dan kelola operasional tugas akhir dari satu tempat.</p>
        </div>
        <div className="welcome-date">
          <span className="date-icon" aria-hidden="true">▦</span>
          <span><small>HARI INI</small><strong>{new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date())}</strong></span>
        </div>
      </div>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {!stats && !error && <LoadingState label="Memuat ringkasan dari API..." />}
      {stats && (
        <>
          <div className="overview-stats">
            <OverviewStat to="/dashboard/admin/users" icon="♙" tone="blue" label="Total Mahasiswa" value={stats.students} detail="Akun mahasiswa terdaftar" />
            <OverviewStat to="/dashboard/admin/users" icon="♧" tone="violet" label="Dosen Aktif" value={stats.supervisors} detail="Pembimbing tersedia" />
            <OverviewStat to="/dashboard/admin/supervisions" icon="▣" tone="amber" label="Penetapan Bimbingan" value={stats.supervisions.length} detail="Relasi pembimbing tercatat" />
            <OverviewStat to="/dashboard/admin/audit" icon="✓" tone="green" label="Log Aktivitas" value={stats.auditLogs} detail="Catatan audit tersimpan" />
          </div>
          <div className="dashboard-panels">
            <section className="table-card recent-card">
              <div className="section-card-heading">
                <div><h2>Tugas Akhir Terbaru</h2><p>Aktivitas pengajuan dan bimbingan terkini</p></div>
                <Link className="text-button" to="/dashboard/admin/supervisions">Lihat semua <span aria-hidden="true">→</span></Link>
              </div>
              <div className="table-scroll">
                <table>
                  <thead><tr><th>Mahasiswa</th><th>Judul tugas akhir</th><th>Pembimbing</th><th>Status</th></tr></thead>
                  <tbody>
                    {stats.supervisions.slice(0, 5).map((item) => (
                      <tr key={item.id}>
                        <td><div className="table-person"><span className="avatar avatar-table">{item.student?.fullName.slice(0, 1) || "M"}</span><span><strong>{item.student?.fullName || "Mahasiswa"}</strong><small>{item.student?.identifierNumber || item.student?.email || item.studentId}</small></span></div></td>
                        <td className="overview-title-cell">{item.thesisTitle || <span className="muted">Judul belum dicatat</span>}</td>
                        <td>{item.supervisor?.fullName || "—"}</td>
                        <td>
                          <span className={`overview-status status-${item.thesisTitle ? item.thesisTitleStatus.toLowerCase() : "missing"}`}>
                            {item.thesisTitle ? titleStatusLabel(item.thesisTitleStatus) : "Judul belum dicatat"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!stats.supervisions.length && <EmptyState title="Belum ada penetapan tugas akhir">Penetapan yang dibuat melalui API akan muncul di sini.</EmptyState>}
            </section>
            <section className="activity-card">
              <div className="section-card-heading">
                <div><h2>Aktivitas Terbaru</h2><p>Catatan audit terbaru dari sistem</p></div>
              </div>
              <div className="activity-list">
                {stats.recentLogs.map((log) => (
                  <article className="activity-item" key={log.id}>
                    <span className="activity-marker" aria-hidden="true" />
                    <div><strong>{log.action.replaceAll("_", " ")}</strong><p>{log.entityType} · {log.actorId ? `Aktor ${log.actorId.slice(0, 8)}` : "Sistem"}</p><small>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(log.createdAt))}</small></div>
                  </article>
                ))}
                {!stats.recentLogs.length && <EmptyState title="Belum ada aktivitas audit">Aktivitas yang direkam backend akan tampil di sini.</EmptyState>}
              </div>
              <Link className="activity-link" to="/dashboard/admin/audit">Lihat semua aktivitas <span aria-hidden="true">→</span></Link>
            </section>
          </div>

          {stats.timelines.length > 0 && (
            <section className="table-card admin-progress-card">
              <div className="section-card-heading">
                <div>
                  <h2>Monitoring Progres Tugas Akhir (CP-2..CP-5)</h2>
                  <p>Ringkasan progres checkpoint nyata, sesi terverifikasi, dan revisi terbuka per mahasiswa</p>
                </div>
                <span className="count-chip">{stats.timelines.length} bimbingan</span>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Mahasiswa</th>
                      <th>Pembimbing</th>
                      <th>Checkpoint aktif</th>
                      <th>Progres</th>
                      <th>Sesi terverifikasi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.timelines.map((item) => (
                      <tr key={item.supervisionId}>
                        <td>
                          <strong>{item.student.fullName}</strong>
                          <div><small>{item.student.identifierNumber || item.student.id}</small></div>
                        </td>
                        <td>{item.supervisor.fullName}</td>
                        <td>{item.activeCheckpoint ? `Tahap ${item.activeCheckpoint}` : "Seluruh CP-2..CP-5 tercapai"}</td>
                        <td>
                          <span className={`status-pill ${item.progressPercent === 100 ? "compliance-pill-ok" : "compliance-pill-warn"}`}>
                            <i />
                            {item.completedCheckpoints}/{item.totalCheckpoints} ({item.progressPercent}%)
                          </span>
                        </td>
                        <td>{item.eligibility.verifiedSessions} / {item.eligibility.minVerifiedSessions} sesi</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
      {error && !stats && <EmptyState title="Ringkasan tidak tersedia">Periksa koneksi backend, lalu muat ulang halaman.</EmptyState>}
    </section>
  );
}

function OverviewStat({
  to,
  icon,
  tone,
  label,
  value,
  detail,
}: {
  to: string;
  icon: string;
  tone: "blue" | "violet" | "amber" | "green";
  label: string;
  value: number;
  detail: string;
}) {
  return (
    <Link to={to} className="overview-stat">
      <span className={`overview-stat-icon tone-${tone}`} aria-hidden="true">{icon}</span>
      <span className="overview-stat-copy"><span>{label}</span><strong>{value.toLocaleString("id-ID")}</strong><small>{detail}</small></span>
    </Link>
  );
}

function titleStatusLabel(status: Supervision["thesisTitleStatus"]): string {
  const labels = {
    PROVISIONAL: "Judul sementara",
    REVISED: "Judul revisi",
    APPROVED: "Disetujui",
  };
  return labels[status];
}
