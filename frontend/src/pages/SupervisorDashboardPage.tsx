import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorBanner, LoadingState } from "../components/Feedback";
import { apiRequest, requireData } from "../lib/api";
import type { Supervision, SupervisionParameter } from "../types";

interface LecturerSupervisionsResponse {
  scope: string;
  totalStudents: number;
  eligibleCount?: number;
  notEligibleCount?: number;
  parameters?: SupervisionParameter;
  supervisions: Supervision[];
}

const statusLabels = {
  PROVISIONAL: "Judul sementara",
  REVISED: "Judul revisi",
  APPROVED: "Disetujui",
} as const;

export function SupervisorDashboardPage() {
  const [data, setData] = useState<LecturerSupervisionsResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<LecturerSupervisionsResponse>("/api/lecturer/students")
      .then(requireData)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Data bimbingan gagal dimuat.");
      });
    return () => { active = false; };
  }, []);

  const minRequired = data?.parameters?.minVerifiedSessions ?? 8;
  const eligibleCount = data?.eligibleCount ?? data?.supervisions.filter((s) => s.eligibility?.eligible).length ?? 0;
  const notEligibleCount = data?.notEligibleCount ?? ((data?.supervisions.length ?? 0) - eligibleCount);

  return (
    <section>
      <div className="page-heading">
        <div>
          <span className="eyebrow">PORTAL DOSEN PEMBIMBING</span>
          <h1>Mahasiswa bimbingan</h1>
          <p>Daftar relasi bimbingan resmi dan indikator kelayakan administrasi mahasiswa Anda.</p>
        </div>
      </div>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {!data && !error && <LoadingState label="Memuat data mahasiswa bimbingan..." />}
      {data && (
        <>
          <div className="stats-grid">
            <div className="stat-card stat-card-static">
              <span className="stat-icon icon-violet">M</span>
              <span className="stat-label">Mahasiswa bimbingan</span>
              <strong>{data.totalStudents}</strong>
              <small>Relasi aktif yang tersedia</small>
            </div>
            <div className="stat-card stat-card-static">
              <span className="stat-icon icon-green">✓</span>
              <span className="stat-label">Memenuhi syarat sidang</span>
              <strong>{eligibleCount}</strong>
              <small>Minimal {minRequired} sesi terverifikasi</small>
            </div>
            <div className="stat-card stat-card-static">
              <span className="stat-icon icon-amber">!</span>
              <span className="stat-label">Belum memenuhi kuota</span>
              <strong>{notEligibleCount}</strong>
              <small>Perlu kelengkapan bimbingan / logbook</small>
            </div>
          </div>

          <div className="card-list">
            {data.supervisions.map((item) => {
              const eligibility = item.eligibility;
              return (
                <article className="supervision-card" key={item.id}>
                  <div className="supervision-person">
                    <span className="avatar avatar-large">
                      {(item.student?.fullName || "M").slice(0, 1)}
                    </span>
                    <div>
                      <span className="eyebrow">MAHASISWA</span>
                      <h2>{item.student?.fullName || "Data mahasiswa tidak tersedia"}</h2>
                      <p>{item.student?.identifierNumber || item.student?.email || item.studentId}</p>
                    </div>
                  </div>
                  <div className="supervision-title">
                    <span className="eyebrow">JUDUL TUGAS AKHIR</span>
                    <strong>{item.thesisTitle || "Judul belum dicatat"}</strong>
                    <div className="supervision-badges">
                      {item.thesisTitle && (
                        <span className="provisional-pill">
                          {statusLabels[item.thesisTitleStatus] || item.thesisTitleStatus}
                        </span>
                      )}
                      {eligibility && (
                        <span className={`status-pill ${eligibility.eligible ? "compliance-pill-ok" : "compliance-pill-warn"}`}>
                          <i />
                          {eligibility.eligible
                            ? `Memenuhi (${eligibility.verifiedSessions}/${eligibility.minVerifiedSessions})`
                            : `Belum memenuhi (${eligibility.verifiedSessions}/${eligibility.minVerifiedSessions} sesi)`}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="supervision-start">
                    <small>Mulai bimbingan</small>
                    <strong>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(item.startedAt))}</strong>
                    <Link
                      className="button button-secondary supervision-detail-link"
                      to={`/dashboard/lecturer/students/${item.studentId}`}
                    >
                      Detail &amp; verifikasi →
                    </Link>
                  </div>
                </article>
              );
            })}
            {!data.supervisions.length && (
              <EmptyState title="Belum ada mahasiswa bimbingan">
                Penetapan pembimbing akan muncul di sini setelah dicatat oleh Admin.
              </EmptyState>
            )}
          </div>
        </>
      )}
    </section>
  );
}
