import { useEffect, useState } from "react";
import { EmptyState, ErrorBanner, LoadingState } from "../components/Feedback";
import { apiRequest, requireData } from "../lib/api";
import type { Supervision } from "../types";

interface LecturerSupervisions {
  scope: string;
  totalStudents: number;
  supervisions: Supervision[];
}

const statusLabels = {
  PROVISIONAL: "Judul sementara",
  REVISED: "Judul revisi",
  APPROVED: "Disetujui",
} as const;

export function SupervisorDashboardPage() {
  const [data, setData] = useState<LecturerSupervisions | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<LecturerSupervisions>("/api/lecturer/students")
      .then(requireData)
      .then((result) => { if (active) setData(result); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Data bimbingan gagal dimuat."); });
    return () => { active = false; };
  }, []);

  return (
    <section>
      <div className="page-heading"><div><span className="eyebrow">PORTAL DOSEN PEMBIMBING</span><h1>Mahasiswa bimbingan</h1><p>Daftar relasi bimbingan resmi yang dikembalikan backend untuk akun Anda.</p></div></div>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {!data && !error && <LoadingState label="Memuat data mahasiswa bimbingan..." />}
      {data && (
        <>
          <div className="stats-grid stats-grid-single"><div className="stat-card stat-card-static"><span className="stat-icon icon-violet">M</span><span className="stat-label">Mahasiswa bimbingan</span><strong>{data.totalStudents}</strong><small>Relasi aktif yang tersedia</small></div></div>
          <div className="card-list">
            {data.supervisions.map((item) => (
              <article className="supervision-card" key={item.id}>
                <div className="supervision-person">
                  <span className="avatar avatar-large">{(item.student?.fullName || "M").slice(0, 1)}</span>
                  <div><span className="eyebrow">MAHASISWA</span><h2>{item.student?.fullName || "Data mahasiswa tidak tersedia"}</h2><p>{item.student?.identifierNumber || item.student?.email || item.studentId}</p></div>
                </div>
                <div className="supervision-title">
                  <span className="eyebrow">JUDUL TUGAS AKHIR</span>
                  <strong>{item.thesisTitle || "Judul belum dicatat"}</strong>
                  {item.thesisTitle && <span className="provisional-pill">{statusLabels[item.thesisTitleStatus] || item.thesisTitleStatus}</span>}
                </div>
                <div className="supervision-start"><small>Mulai bimbingan</small><strong>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(item.startedAt))}</strong></div>
              </article>
            ))}
            {!data.supervisions.length && <EmptyState title="Belum ada mahasiswa bimbingan">Penetapan pembimbing akan muncul di sini setelah dicatat oleh Admin.</EmptyState>}
          </div>
        </>
      )}
    </section>
  );
}
