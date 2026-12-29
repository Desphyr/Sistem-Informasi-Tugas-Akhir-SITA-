import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorBanner, LoadingState, SuccessBanner } from "../components/Feedback";
import { TimelinePanel } from "../components/TimelinePanel";
import { apiDownload, apiRequest, requireData } from "../lib/api";
import type {
  Supervision,
  SupervisionEligibility,
  SupervisionParameter,
  SupervisionTimeline,
} from "../types";

interface StudentSupervisionResponse {
  scope: string;
  supervision: Supervision | null;
  parameters?: SupervisionParameter;
  eligibility?: SupervisionEligibility | null;
}

const statusLabels = {
  PROVISIONAL: "Judul sementara",
  REVISED: "Judul revisi",
  APPROVED: "Disetujui",
} as const;

export function StudentDashboardPage() {
  const [supervision, setSupervision] = useState<Supervision | null>(null);
  const [eligibility, setEligibility] = useState<SupervisionEligibility | null>(null);
  const [parameters, setParameters] = useState<SupervisionParameter | null>(null);
  const [timeline, setTimeline] = useState<SupervisionTimeline | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<StudentSupervisionResponse>("/api/student/supervision").then(requireData),
      apiRequest<SupervisionTimeline>("/api/student/supervision/timeline")
        .then(requireData)
        .catch(() => null),
    ])
      .then(([result, timelineResult]) => {
        if (active) {
          setSupervision(result.supervision);
          setEligibility(result.eligibility ?? result.supervision?.eligibility ?? null);
          setParameters(result.parameters ?? null);
          setTimeline(timelineResult);
          setLoaded(true);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Data bimbingan gagal dimuat.");
          setLoaded(true);
        }
      });
    return () => { active = false; };
  }, []);

  async function handleExportLogbook() {
    setExporting(true);
    setError("");
    setExportMessage("");
    try {
      const filename = await apiDownload(
        "/api/student/supervision/logbook-export",
        "sita-logbook.pdf",
      );
      setExportMessage(`Berkas logbook (${filename}) berhasil diunduh.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Ekspor logbook PDF gagal.");
    } finally {
      setExporting(false);
    }
  }

  const minRequired = eligibility?.minVerifiedSessions ?? parameters?.minVerifiedSessions ?? 8;
  const verifiedCount = eligibility?.verifiedSessions ?? 0;
  const progressPercent = minRequired > 0 ? Math.min(100, Math.round((verifiedCount / minRequired) * 100)) : 0;

  return (
    <section>
      <div className="page-heading">
        <div>
          <span className="eyebrow">PORTAL MAHASISWA</span>
          <h1>Bimbingan saya</h1>
          <p>Informasi pembimbing, kelayakan administrasi, progres tahapan, dan dokumen pendukung Anda.</p>
        </div>
        {supervision && (
          <div className="row-actions">
            <Link className="button button-secondary" to="/dashboard/student/sessions">
              Catat bimbingan
            </Link>
            <Link className="button button-secondary" to="/dashboard/student/documents">
              Dokumen &amp; revisi
            </Link>
            <button
              className="button button-primary"
              type="button"
              disabled={exporting}
              onClick={() => void handleExportLogbook()}
            >
              {exporting ? "Menyiapkan PDF..." : "Ekspor logbook PDF"}
            </button>
          </div>
        )}
      </div>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {exportMessage && <SuccessBanner>{exportMessage}</SuccessBanner>}
      {!loaded && !error && <LoadingState label="Memuat data bimbingan..." />}
      {loaded && !error && !supervision && (
        <EmptyState title="Belum ada penetapan pembimbing">
          Data akan tersedia setelah Admin menetapkan dosen pembimbing Anda.
        </EmptyState>
      )}
      {loaded && supervision && (
        <div className="student-dashboard-stack">
          <article className="student-supervision-card">
            <div className="student-card-top">
              <div>
                <span className="eyebrow">STATUS BIMBINGAN</span>
                <h2>Penetapan pembimbing</h2>
              </div>
              <span className="status-pill status-active"><i />Aktif</span>
            </div>
            <div className="student-card-rule" />
            <div className="student-supervision-grid">
              <div className="student-supervision-item">
                <span className="eyebrow">DOSEN PEMBIMBING</span>
                <div className="supervisor-profile">
                  <span className="avatar avatar-large avatar-violet">
                    {(supervision.supervisor?.fullName || "D").slice(0, 1)}
                  </span>
                  <span>
                    <strong>{supervision.supervisor?.fullName || "Data dosen tidak tersedia"}</strong>
                    <small>{supervision.supervisor?.email || supervision.supervisorId}</small>
                  </span>
                </div>
              </div>
              <div className="student-supervision-item">
                <span className="eyebrow">JUDUL TUGAS AKHIR</span>
                <strong className="student-title">{supervision.thesisTitle || "Judul belum dicatat"}</strong>
                {supervision.thesisTitle && (
                  <span className="provisional-pill">
                    {statusLabels[supervision.thesisTitleStatus] || supervision.thesisTitleStatus}
                  </span>
                )}
              </div>
              <div className="student-supervision-item">
                <span className="eyebrow">MULAI BIMBINGAN</span>
                <strong>{new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(supervision.startedAt))}</strong>
              </div>
            </div>
          </article>

          {eligibility && (
            <article className="student-supervision-card compliance-card">
              <div className="student-card-top">
                <div>
                  <span className="eyebrow">KELENGKAPAN PARAMETER WAJIB (FR-16)</span>
                  <h2>Status kelayakan administrasi</h2>
                </div>
                <span className={`status-pill ${eligibility.eligible ? "compliance-pill-ok" : "compliance-pill-warn"}`}>
                  <i />{eligibility.eligible ? "Memenuhi syarat" : "Belum memenuhi"}
                </span>
              </div>
              <div className="student-card-rule" />
              <div className="compliance-body">
                <div className="compliance-metrics">
                  <div>
                    <span className="eyebrow">SESI TERVERIFIKASI</span>
                    <strong>{verifiedCount} / {minRequired} sesi</strong>
                  </div>
                  <div>
                    <span className="eyebrow">KELENGKAPAN LOGBOOK</span>
                    <strong>{eligibility.logbookFilledSessions} / {minRequired} sesi terisi</strong>
                  </div>
                  <div>
                    <span className="eyebrow">KEKURANGAN KUOTA</span>
                    <strong>{eligibility.remainingSessions} sesi lagi</strong>
                  </div>
                </div>
                <div className="compliance-progress-wrap">
                  <div className="compliance-progress-header">
                    <span>Progres pemenuhan kuota bimbingan wajib</span>
                    <strong>{progressPercent}%</strong>
                  </div>
                  <div className="compliance-progress-track" role="progressbar" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
                    <div className={`compliance-progress-fill${eligibility.eligible ? " ok" : ""}`} style={{ width: `${progressPercent}%` }} />
                  </div>
                </div>
                {eligibility.reasons.length > 0 && (
                  <ul className="compliance-reasons">
                    {eligibility.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                )}
              </div>
            </article>
          )}

          {timeline && <TimelinePanel timeline={timeline} />}
        </div>
      )}
    </section>
  );
}
