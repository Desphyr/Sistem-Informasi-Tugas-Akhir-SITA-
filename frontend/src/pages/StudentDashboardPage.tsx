import { useEffect, useState } from "react";
import { EmptyState, ErrorBanner, LoadingState } from "../components/Feedback";
import { apiRequest, requireData } from "../lib/api";
import type { Supervision } from "../types";

interface StudentSupervision {
  scope: string;
  supervision: Supervision | null;
}

const statusLabels = {
  PROVISIONAL: "Judul sementara",
  REVISED: "Judul revisi",
  APPROVED: "Disetujui",
} as const;

export function StudentDashboardPage() {
  const [supervision, setSupervision] = useState<Supervision | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<StudentSupervision>("/api/student/supervision")
      .then(requireData)
      .then((result) => { if (active) setSupervision(result.supervision); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Data bimbingan gagal dimuat."); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, []);

  return (
    <section>
      <div className="page-heading"><div><span className="eyebrow">PORTAL MAHASISWA</span><h1>Perjalanan tugas akhir</h1><p>Informasi pembimbing dan judul tugas akhir Anda.</p></div></div>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {!loaded && !error && <LoadingState label="Memuat data bimbingan..." />}
      {loaded && !error && !supervision && <EmptyState title="Belum ada penetapan pembimbing">Data akan tersedia setelah Admin menetapkan dosen pembimbing Anda.</EmptyState>}
      {loaded && supervision && (
        <article className="student-supervision-card">
          <div className="student-card-top"><div><span className="eyebrow">STATUS BIMBINGAN</span><h2>Penetapan pembimbing</h2></div><span className="status-pill status-active"><i />Aktif</span></div>
          <div className="student-card-rule" />
          <div className="student-supervision-grid">
            <div className="student-supervision-item"><span className="eyebrow">DOSEN PEMBIMBING</span><div className="supervisor-profile"><span className="avatar avatar-large avatar-violet">{(supervision.supervisor?.fullName || "D").slice(0, 1)}</span><span><strong>{supervision.supervisor?.fullName || "Data dosen tidak tersedia"}</strong><small>{supervision.supervisor?.email || supervision.supervisorId}</small></span></div></div>
            <div className="student-supervision-item"><span className="eyebrow">JUDUL TUGAS AKHIR</span><strong className="student-title">{supervision.thesisTitle || "Judul belum dicatat"}</strong>{supervision.thesisTitle && <span className="provisional-pill">{statusLabels[supervision.thesisTitleStatus] || supervision.thesisTitleStatus}</span>}</div>
            <div className="student-supervision-item"><span className="eyebrow">MULAI BIMBINGAN</span><strong>{new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(supervision.startedAt))}</strong></div>
          </div>
        </article>
      )}
    </section>
  );
}
