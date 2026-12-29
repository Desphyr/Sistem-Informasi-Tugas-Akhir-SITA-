import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { DocumentsCommentsPanel } from "../components/DocumentsCommentsPanel";
import { EmptyState, ErrorBanner, LoadingState, SuccessBanner } from "../components/Feedback";
import { RevisionsPanel } from "../components/RevisionsPanel";
import { TimelinePanel } from "../components/TimelinePanel";
import { apiRequest, jsonBody, requireData } from "../lib/api";
import type {
  DocumentVersion,
  RevisionItem,
  SessionNote,
  SessionVerificationStatus,
  SupervisionTimeline,
} from "../types";

type DetailTab = "timeline" | "sessions" | "documents" | "revisions";

const verificationLabels: Record<SessionVerificationStatus, string> = {
  MENUNGGU_VERIFIKASI: "Menunggu verifikasi",
  TERVERIFIKASI: "Terverifikasi",
  PERLU_PERBAIKAN: "Perlu perbaikan",
};

export function SupervisorStudentDetailPage() {
  const { studentId = "" } = useParams();
  const [timeline, setTimeline] = useState<SupervisionTimeline | null>(null);
  const [sessions, setSessions] = useState<SessionNote[]>([]);
  const [documents, setDocuments] = useState<DocumentVersion[]>([]);
  const [revisions, setRevisions] = useState<RevisionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [activeTab, setActiveTab] = useState<DetailTab>("sessions");
  const [feedbackBySession, setFeedbackBySession] = useState<Record<string, string>>({});
  const [busySessionId, setBusySessionId] = useState("");

  const loadAll = useCallback(async () => {
    if (!studentId) return;
    setLoading(true);
    setError("");
    try {
      const [timelineRes, sessionsRes, documentsRes, revisionsRes] = await Promise.all([
        apiRequest<SupervisionTimeline>(`/api/lecturer/students/${studentId}/timeline`),
        apiRequest<SessionNote[]>(`/api/lecturer/students/${studentId}/sessions`),
        apiRequest<DocumentVersion[]>(`/api/lecturer/students/${studentId}/documents`),
        apiRequest<RevisionItem[]>(`/api/lecturer/students/${studentId}/revisions`),
      ]);
      setTimeline(requireData(timelineRes));
      setSessions(requireData(sessionsRes));
      setDocuments(requireData(documentsRes));
      setRevisions(requireData(revisionsRes));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Detail mahasiswa gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function reviewSession(
    sessionId: string,
    decision: "TERVERIFIKASI" | "PERLU_PERBAIKAN",
  ) {
    setError("");
    setSuccess("");
    const feedback = (feedbackBySession[sessionId] || "").trim();
    if (decision === "PERLU_PERBAIKAN" && !feedback) {
      setError("Isi feedback penjelasan saat mengembalikan catatan untuk perbaikan.");
      return;
    }
    setBusySessionId(sessionId);
    try {
      const response = await apiRequest<SessionNote>(`/api/lecturer/sessions/${sessionId}/verify`, {
        method: "PATCH",
        body: jsonBody({
          decision,
          ...(feedback ? { supervisorFeedback: feedback } : {}),
        }),
      });
      setSuccess(response.message || "Keputusan verifikasi catatan berhasil disimpan.");
      setFeedbackBySession((current) => ({ ...current, [sessionId]: "" }));
      await loadAll();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal memverifikasi catatan sesi.");
    } finally {
      setBusySessionId("");
    }
  }

  const pendingCount = sessions.filter(
    (item) => item.verificationStatus === "MENUNGGU_VERIFIKASI",
  ).length;
  const openRevisionCount = revisions.filter((item) => item.status !== "COMPLETED").length;

  return (
    <section>
      <div className="page-heading">
        <div>
          <span className="eyebrow">PORTAL DOSEN PEMBIMBING · DETAIL PERKEMBANGAN</span>
          <h1>{timeline?.student.fullName || "Detail mahasiswa bimbingan"}</h1>
          <p>
            {timeline?.thesisTitle || "Periksa catatan bimbingan, dokumen draf, revisi, dan progres tahapan mahasiswa."}
          </p>
        </div>
        <Link className="button button-secondary" to="/dashboard/lecturer">
          ← Kembali ke daftar
        </Link>
      </div>

      {error && <ErrorBanner>{error}</ErrorBanner>}
      {success && <SuccessBanner>{success}</SuccessBanner>}

      {loading && !timeline ? (
        <LoadingState label="Memuat perkembangan mahasiswa..." />
      ) : !timeline ? (
        <EmptyState title="Data mahasiswa tidak ditemukan">
          Pastikan mahasiswa tersebut terdaftar dalam bimbingan Anda.
        </EmptyState>
      ) : (
        <>
          <div className="assignment-summary">
            <div>
              <span className="summary-icon summary-students">P</span>
              <span>
                <small>Progres checkpoint ({timeline.scope})</small>
                <strong>{timeline.progressPercent}% ({timeline.completedCheckpoints}/{timeline.totalCheckpoints})</strong>
              </span>
            </div>
            <div>
              <span className="summary-icon summary-supervisors">S</span>
              <span>
                <small>Sesi terverifikasi (US-06)</small>
                <strong>
                  {timeline.eligibility.verifiedSessions} / {timeline.eligibility.minVerifiedSessions}
                </strong>
              </span>
            </div>
            <div>
              <span className="summary-icon summary-assignments">R</span>
              <span>
                <small>Menunggu review / Revisi aktif</small>
                <strong>{pendingCount} sesi · {openRevisionCount} revisi</strong>
              </span>
            </div>
          </div>

          <div className="tabs-bar" role="tablist" aria-label="Area kerja pembimbing">
            <button
              role="tab"
              type="button"
              aria-selected={activeTab === "sessions"}
              className={`tab-button${activeTab === "sessions" ? " active" : ""}`}
              onClick={() => setActiveTab("sessions")}
            >
              Verifikasi Bimbingan ({pendingCount} baru / {sessions.length})
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={activeTab === "documents"}
              className={`tab-button${activeTab === "documents" ? " active" : ""}`}
              onClick={() => setActiveTab("documents")}
            >
              Dokumen &amp; Komentar ({documents.length})
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={activeTab === "revisions"}
              className={`tab-button${activeTab === "revisions" ? " active" : ""}`}
              onClick={() => setActiveTab("revisions")}
            >
              Revisi ({openRevisionCount} aktif / {revisions.length})
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={activeTab === "timeline"}
              className={`tab-button${activeTab === "timeline" ? " active" : ""}`}
              onClick={() => setActiveTab("timeline")}
            >
              Progres &amp; Timeline
            </button>
          </div>

          {activeTab === "sessions" && (
            <article className="form-card">
              <div className="card-heading-inline">
                <div>
                  <span className="eyebrow">US-11 &amp; US-12 · VERIFIKASI CATATAN</span>
                  <h2>Catatan bimbingan mahasiswa</h2>
                </div>
                <span className="count-chip">{sessions.length} sesi</span>
              </div>
              {sessions.length > 0 ? (
                <div className="compact-list">
                  {sessions.map((session) => {
                    const isPending = session.verificationStatus === "MENUNGGU_VERIFIKASI";
                    const isBusy = busySessionId === session.id;
                    return (
                      <article className="session-card" key={session.id}>
                        <div className="session-card-head">
                          <div>
                            <div className="supervision-badges">
                              <span
                                className={`status-pill ${
                                  session.verificationStatus === "TERVERIFIKASI"
                                    ? "compliance-pill-ok"
                                    : session.verificationStatus === "PERLU_PERBAIKAN"
                                      ? "compliance-pill-warn"
                                      : ""
                                }`}
                              >
                                <i />
                                {verificationLabels[session.verificationStatus]}
                              </span>
                              <span className="provisional-pill">{session.modality}</span>
                            </div>
                            <h3>{session.topic}</h3>
                            <small>
                              Pelaksanaan: {formatDateTime(session.scheduledAt)} · Dikirim:{" "}
                              {formatDateTime(session.submittedAt)}
                            </small>
                          </div>
                        </div>

                        <div className="session-notes-grid">
                          <div>
                            <span className="eyebrow">HASIL DISKUSI</span>
                            <p>{session.discussionSummary || "—"}</p>
                          </div>
                          <div>
                            <span className="eyebrow">ARAHAN DOSEN</span>
                            <p>{session.supervisorGuidance || "—"}</p>
                          </div>
                          <div>
                            <span className="eyebrow">TINDAK LANJUT</span>
                            <p>{session.followUp || "—"}</p>
                          </div>
                        </div>

                        {isPending ? (
                          <div className="verify-box">
                            <label className="field" htmlFor={`verify-feedback-${session.id}`}>
                              <span>Feedback dosen (wajib jika meminta perbaikan)</span>
                              <textarea
                                id={`verify-feedback-${session.id}`}
                                rows={2}
                                maxLength={5000}
                                value={feedbackBySession[session.id] ?? ""}
                                onChange={(event) =>
                                  setFeedbackBySession((current) => ({
                                    ...current,
                                    [session.id]: event.target.value,
                                  }))
                                }
                                placeholder="Tuliskan catatan verifikasi atau bagian yang perlu diperbaiki mahasiswa..."
                              />
                            </label>
                            <div className="row-actions">
                              <button
                                className="button button-secondary"
                                type="button"
                                disabled={isBusy}
                                onClick={() => void reviewSession(session.id, "PERLU_PERBAIKAN")}
                              >
                                Minta perbaikan
                              </button>
                              <button
                                className="button button-primary"
                                type="button"
                                disabled={isBusy}
                                onClick={() => void reviewSession(session.id, "TERVERIFIKASI")}
                              >
                                {isBusy ? "Menyimpan..." : "Verifikasi catatan"}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            className={`feedback-box${
                              session.verificationStatus === "PERLU_PERBAIKAN" ? " warn" : " ok"
                            }`}
                          >
                            <strong>Feedback Dosen:</strong>
                            <p>{session.supervisorFeedback || "Diverifikasi tanpa catatan tambahan."}</p>
                            {session.verifiedAt && (
                              <small>Ditinjau pada {formatDateTime(session.verifiedAt)}</small>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <EmptyState title="Belum ada catatan bimbingan">
                  Mahasiswa belum mengirimkan catatan hasil bimbingan untuk ditinjau.
                </EmptyState>
              )}
            </article>
          )}

          {activeTab === "documents" && (
            <DocumentsCommentsPanel
              role="SUPERVISOR"
              documents={documents}
              sessions={sessions}
              onRefresh={loadAll}
            />
          )}

          {activeTab === "revisions" && (
            <RevisionsPanel
              role="SUPERVISOR"
              studentId={studentId}
              revisions={revisions}
              sessions={sessions}
              documents={documents}
              onRefresh={loadAll}
            />
          )}

          {activeTab === "timeline" && <TimelinePanel timeline={timeline} />}
        </>
      )}
    </section>
  );
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
